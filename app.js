
const config = window.CODE_HUNTER_SUPABASE || {};
const supabaseUrl = (config.url || "").replace(/\/$/, "");
const publishableKey = config.publishableKey || "";

const form = document.getElementById("searchForm");
const input = document.getElementById("gameSearch");
const results = document.getElementById("results");
const list = document.getElementById("codeList");
const title = document.getElementById("resultsTitle");
const toast = document.getElementById("toast");
const latestUpdatesList = document.getElementById("latestUpdatesList");

const robloxUrlForm = document.getElementById("robloxUrlForm");
const robloxGameUrl = document.getElementById("robloxGameUrl");
const processRobloxUrlButton = document.getElementById("processRobloxUrlButton");
const urlProcessResult = document.getElementById("urlProcessResult");

const URL_PROCESSOR_ENDPOINT = "/functions/v1/swift-task";

let toastTimer;
let processingRobloxUrl = false;

function notify(message) {
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function formatDate(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not recorded";
  }

  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

async function supabaseGet(path) {
  if (!supabaseUrl || !publishableKey) {
    throw new Error("Supabase configuration is missing.");
  }

  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${publishableKey}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(
      `Supabase request failed (${response.status}): ${await response.text()}`
    );
  }

  return response.json();
}

async function copyCode(code) {
  try {
    await navigator.clipboard.writeText(code);
    notify("Code copied to clipboard.");
  } catch {
    notify("Clipboard access is unavailable in this browser.");
  }
}

function codeCard(code) {
  const sources = (code.code_sources || []).map(source =>
    `<a class="source-link" href="${escapeHtml(source.source_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.source_name || source.source_type || "Source")} ↗</a>`
  ).join(" ");

  const firstSeen = formatDate(code.first_seen_at);
  const lastSeen = formatDate(code.last_seen_at);

  const row = document.createElement("div");
  row.className = "code-item";

  row.innerHTML = `
    <div class="code-token">${escapeHtml(code.code)}</div>
    <div class="code-desc">
      ${escapeHtml(code.reward_description || "Reward details not provided")}
      <small class="code-meta">
        Date added: ${escapeHtml(firstSeen)} · Last updated: ${escapeHtml(lastSeen)}
      </small>
      ${sources ? `<div class="source-links">${sources}</div>` : ""}
    </div>
    <button class="copy-button" type="button">COPY</button>
  `;

  row.querySelector(".copy-button").addEventListener("click", () => {
    copyCode(code.code);
  });

  return row;
}

function getGameName(record) {
  if (!record.games) return "Roblox game";

  if (Array.isArray(record.games)) {
    return record.games[0]?.name || "Roblox game";
  }

  return record.games.name || "Roblox game";
}

function latestUpdateCard(record) {
  const gameName = getGameName(record);
  const date = formatDate(record.last_seen_at || record.first_seen_at);

  const row = document.createElement("div");
  row.className = "update-row";

  row.innerHTML = `
    <span class="update-symbol purple">⌕</span>
    <div>
      <b>${escapeHtml(record.code)}</b>
      <small>
        ${escapeHtml(gameName)}
        · Updated ${escapeHtml(date)}
        ${record.reward_description ? ` · ${escapeHtml(record.reward_description)}` : ""}
      </small>
    </div>
    <button class="copy-button update-copy" type="button">COPY</button>
  `;

  row.querySelector(".update-copy").addEventListener("click", () => {
    copyCode(record.code);
  });

  return row;
}

async function loadLatestUpdates() {
  if (!latestUpdatesList) return;

  latestUpdatesList.innerHTML = `
    <div class="update-row">
      <span class="update-symbol purple">⌕</span>
      <div>
        <b>Loading latest discoveries...</b>
        <small>Fetching the newest records from Supabase.</small>
      </div>
    </div>
  `;

  try {
    const params = new URLSearchParams({
      select: "code,reward_description,first_seen_at,last_seen_at,games(name)",
      order: "last_seen_at.desc.nullslast,first_seen_at.desc.nullslast",
      limit: "8"
    });

    const records = await supabaseGet(`redeem_codes?${params}`);

    latestUpdatesList.innerHTML = "";

    if (!records.length) {
      latestUpdatesList.innerHTML = `
        <div class="update-row">
          <span class="update-symbol purple">⌕</span>
          <div>
            <b>No discoveries yet</b>
            <small>New code discoveries will appear here when available.</small>
          </div>
        </div>
      `;
      return;
    }

    records.forEach(record => {
      latestUpdatesList.appendChild(latestUpdateCard(record));
    });

  } catch (error) {
    console.error("Latest updates error:", error);

    latestUpdatesList.innerHTML = `
      <div class="update-row">
        <span class="update-symbol orange">!</span>
        <div>
          <b>Latest updates temporarily unavailable</b>
          <small>${escapeHtml(error.message)}</small>
        </div>
      </div>
    `;
  }
}

async function searchGame(name) {
  const term = name.trim();

  if (!term) {
    notify("Enter a game name to start your search.");
    if (input) input.focus();
    return;
  }

  if (!results || !list || !title) return;

  title.innerHTML = `${escapeHtml(term.toUpperCase())} <span>CODES</span>`;

  list.innerHTML = `
    <div class="code-item">
      <div class="code-desc">Searching the Code Hunter database...</div>
    </div>
  `;

  results.hidden = false;
  results.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  try {
    const pattern = `*${term.replace(/[,*()]/g, " ").trim()}*`;

    const gameParams = new URLSearchParams({
      select: "id,name,slug,description",
      or: `(name.ilike.${pattern},slug.ilike.${pattern})`,
      limit: "10"
    });

    const games = await supabaseGet(`games?${gameParams}`);

    list.innerHTML = "";

    if (!games.length) {
      list.innerHTML = `
        <div class="code-item">
          <div class="code-token">NO GAME FOUND</div>
          <div class="code-desc">
            This game is not in our database yet. Paste its Roblox URL above to register and research it.
          </div>
        </div>
      `;
      return;
    }

    let total = 0;

    for (const game of games) {
      const heading = document.createElement("div");
      heading.className = "game-result-heading";
      heading.textContent = game.name;
      list.appendChild(heading);

      const codeParams = new URLSearchParams({
        select: "id,game_id,code,reward_description,first_seen_at,last_seen_at,code_sources(source_type,source_name,source_url,evidence_summary,published_at,discovered_at)",
        game_id: `eq.${game.id}`,
        order: "last_seen_at.desc.nullslast,first_seen_at.desc.nullslast"
      });

      const codes = await supabaseGet(`redeem_codes?${codeParams}`);

      if (!codes.length) {
        const empty = document.createElement("div");
        empty.className = "code-item";
        empty.innerHTML = `
          <div class="code-desc">No codes are listed for this game yet.</div>
        `;
        list.appendChild(empty);
      } else {
        codes.forEach(code => {
          list.appendChild(codeCard(code));
          total++;
        });
      }
    }

    notify(
      `Found ${games.length} game record(s) and ${total} code record(s), newest updates first.`
    );

  } catch (error) {
    console.error(error);

    list.innerHTML = `
      <div class="code-item">
        <div class="code-token">DATABASE CONNECTION ISSUE</div>
        <div class="code-desc">
          ${escapeHtml(error.message)}
          <br><br>
          Check Supabase SELECT grants and RLS policies. Never add a service_role key to the website.
        </div>
      </div>
    `;

    notify("Could not complete the database search.");
  }
}

function showUrlProcessingMessage(message, type = "loading") {
  if (!urlProcessResult) return;

  const symbol = type === "error" ? "!" : "⌕";
  const symbolClass = type === "error" ? "orange" : "purple";

  urlProcessResult.hidden = false;
  urlProcessResult.innerHTML = `
    <div class="code-item">
      <span class="update-symbol ${symbolClass}">${symbol}</span>
      <div class="code-desc">${escapeHtml(message)}</div>
    </div>
  `;
}

function showAlreadyRegistered(data) {
  if (!urlProcessResult) return;

  const gameName = data.game || "This Roblox game";

  urlProcessResult.hidden = false;

  urlProcessResult.innerHTML = `
    <div class="code-item">
      <div class="code-token">GAME ALREADY REGISTERED</div>
      <div class="code-desc">
        <strong>${escapeHtml(gameName)}</strong>
        <small class="code-meta">
          Place ID: ${escapeHtml(data.place_id)} · Universe ID: ${escapeHtml(data.universe_id)}
        </small>
      </div>
    </div>

    <div class="code-item">
      <div class="code-desc">
        This game is already available in our database. You don't need to submit this URL again.
        <small class="code-meta">
          No new research was started. Existing code records remain available for search.
        </small>
      </div>
      <button class="copy-button" type="button" id="searchExistingGame">
        SEARCH ${escapeHtml(gameName.toUpperCase())}
      </button>
    </div>
  `;

  const searchButton = document.getElementById("searchExistingGame");

  if (searchButton) {
    searchButton.addEventListener("click", () => {
      if (input) input.value = gameName;
      searchGame(gameName);
    });
  }
}

function showUrlProcessingSuccess(data) {
  if (!urlProcessResult) return;

  const research = data.research || {};
  const gameName = data.game || "Roblox game";

  const sourcesScanned = Number(research.sources_scanned || 0);
  const codesFound = Number(research.codes_found || 0);
  const codesInserted = Number(research.codes_inserted || 0);
  const codesUpdated = Number(research.codes_updated || 0);
  const aiUsed = research.ai_api_used === true;

  urlProcessResult.hidden = false;

  urlProcessResult.innerHTML = `
    <div class="code-item">
      <div class="code-token">GAME IDENTIFIED</div>
      <div class="code-desc">
        <strong>${escapeHtml(gameName)}</strong>
        <small class="code-meta">
          Place ID: ${escapeHtml(data.place_id)} · Universe ID: ${escapeHtml(data.universe_id)}
        </small>
      </div>
    </div>

    <div class="code-item">
      <div class="code-token">RESEARCH COMPLETED</div>
      <div class="code-desc">
        <strong>${codesFound} code candidate(s) found</strong>
        <small class="code-meta">
          Sources scanned: ${sourcesScanned}<br>
          New records inserted: ${codesInserted}<br>
          Existing records updated: ${codesUpdated}<br>
          AI API used: ${aiUsed ? "Yes" : "No"}
        </small>
      </div>
    </div>

    <div class="code-item">
      <div class="code-desc">
        ${escapeHtml(research.note || "Research records discoveries and source claims only. Code redemption has not been tested.")}
      </div>
    </div>

    <div class="code-item">
      <div class="code-desc">
        Your game has been processed. You can now search for <strong>${escapeHtml(gameName)}</strong> in the game database.
      </div>
      <button class="copy-button" type="button" id="viewProcessedGame">
        VIEW CODES
      </button>
    </div>
  `;

  const viewButton = document.getElementById("viewProcessedGame");

  if (viewButton) {
    viewButton.addEventListener("click", () => {
      if (input) input.value = gameName;
      searchGame(gameName);
    });
  }
}

async function processRobloxUrl(rawUrl) {
  if (processingRobloxUrl) return;

  const url = rawUrl.trim();

  if (!url) {
    notify("Paste a Roblox game URL first.");
    return;
  }

  if (!supabaseUrl || !publishableKey) {
    showUrlProcessingMessage(
      "Supabase configuration is missing. Please check the website configuration.",
      "error"
    );
    return;
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(url);
  } catch {
    showUrlProcessingMessage(
      "Invalid URL. Please paste a valid Roblox game link.",
      "error"
    );
    return;
  }

  const allowedHosts = [
    "roblox.com",
    "www.roblox.com",
    "m.roblox.com"
  ];

  if (
    !allowedHosts.includes(parsedUrl.hostname.toLowerCase()) ||
    !/^\/games\/\d+/i.test(parsedUrl.pathname)
  ) {
    showUrlProcessingMessage(
      "Unsupported link. Please use a Roblox game URL in the format roblox.com/games/PLACE_ID/...",
      "error"
    );
    return;
  }

  processingRobloxUrl = true;

  if (processRobloxUrlButton) {
    processRobloxUrlButton.disabled = true;
    processRobloxUrlButton.textContent = "PROCESSING...";
  }

  showUrlProcessingMessage(
    "Identifying Roblox game and checking the Code Hunter database..."
  );

  if (urlProcessResult) {
    urlProcessResult.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  try {
    const response = await fetch(
      `${supabaseUrl}${URL_PROCESSOR_ENDPOINT}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: publishableKey,
          Authorization: `Bearer ${publishableKey}`,
          Origin: window.location.origin
        },
        body: JSON.stringify({ url })
      }
    );

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      data = {
        success: false,
        error: responseText || "The server returned an unreadable response."
      };
    }

    if (!response.ok || !data.success) {
      const errorMessage =
        data.error ||
        data.message ||
        `Request failed (${response.status}).`;

      showUrlProcessingMessage(
        `${errorMessage} Please check the Edge Function response.`,
        "error"
      );

      notify("Roblox URL processing failed.");
      return;
    }

    // Duplicate game: show search instruction, never show research statistics.
    if (data.already_registered === true) {
      showAlreadyRegistered(data);
      notify(`${data.game} is already in the database.`);
      return;
    }

    showUrlProcessingSuccess(data);
    notify(`${data.game} research completed.`);

    await loadLatestUpdates();

  } catch (error) {
    console.error("Roblox URL processing error:", error);

    showUrlProcessingMessage(
      error.message || "Could not connect to the Roblox URL processor.",
      "error"
    );

    notify("Could not connect to the URL processor.");

  } finally {
    processingRobloxUrl = false;

    if (processRobloxUrlButton) {
      processRobloxUrlButton.disabled = false;
      processRobloxUrlButton.innerHTML = 'HUNT FOR CODES <span>↗</span>';
    }
  }
}

if (form) {
  form.addEventListener("submit", event => {
    event.preventDefault();
    searchGame(input.value);
  });
}

if (robloxUrlForm) {
  robloxUrlForm.addEventListener("submit", event => {
    event.preventDefault();
    processRobloxUrl(robloxGameUrl.value);
  });
}

document.querySelectorAll(".game-card").forEach(card => {
  card.addEventListener("click", () => {
    if (input) input.value = card.dataset.game;
    searchGame(card.dataset.game);
  });
});

const clearResultsButton = document.getElementById("clearResults");

if (clearResultsButton) {
  clearResultsButton.addEventListener("click", () => {
    if (results) results.hidden = true;
    if (input) input.value = "";

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  });
}

(async function initializeApp() {
  const status = document.querySelector(".system-status");

  try {
    await supabaseGet("games?select=id&limit=1");

    if (status) {
      status.innerHTML = "<i></i> DATABASE CONNECTED";
    }

    await loadLatestUpdates();

  } catch (error) {
    console.error("Supabase connection check:", error);

    if (status) {
      status.innerHTML = "<i></i> DATABASE SETUP";
    }

    if (latestUpdatesList) {
      latestUpdatesList.innerHTML = `
        <div class="update-row">
          <span class="update-symbol orange">!</span>
          <div>
            <b>Database connection unavailable</b>
            <small>${escapeHtml(error.message)}</small>
          </div>
        </div>
      `;
    }
  }
})();
