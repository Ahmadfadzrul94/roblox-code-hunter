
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
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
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

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseDate(value);
  if (!date) return "Date unavailable";

  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

/*
 * Source date priority:
 * 1. published_at = date supplied by the source/search provider.
 * 2. discovered_at = date Code Hunter recorded the source.
 *
 * discovered_at is NOT treated as an article update date.
 */
function getSourceDate(source) {
  const published = parseDate(source.published_at);

  if (published) {
    return {
      date: published,
      label: "Source date",
      type: "published"
    };
  }

  const discovered = parseDate(source.discovered_at);

  if (discovered) {
    return {
      date: discovered,
      label: "Found by Code Hunter",
      type: "discovered"
    };
  }

  return {
    date: null,
    label: "Date unavailable",
    type: "unknown"
  };
}

function getRecency(source) {
  const sourceDate = getSourceDate(source);

  if (!sourceDate.date) {
    return {
      label: "Date unavailable",
      className: "recency-unknown",
      days: null,
      dateInfo: sourceDate
    };
  }

  // Only a source-provided date is used to classify article recency.
  if (sourceDate.type !== "published") {
    return {
      label: "Date unavailable",
      className: "recency-unknown",
      days: null,
      dateInfo: sourceDate
    };
  }

  const days = Math.max(
    0,
    Math.floor((Date.now() - sourceDate.date.getTime()) / 86400000)
  );

  if (days <= 30) {
    return {
      label: "Recent",
      className: "recency-recent",
      days,
      dateInfo: sourceDate
    };
  }

  if (days <= 90) {
    return {
      label: "Older",
      className: "recency-older",
      days,
      dateInfo: sourceDate
    };
  }

  return {
    label: "Outdated",
    className: "recency-outdated",
    days,
    dateInfo: sourceDate
  };
}

/*
 * Display policy:
 * - Do not hide a code just because one source says expired.
 * - Show records that have at least one source.
 * - Rank codes using the newest available source date.
 * - Source claims remain evidence, not redemption verification.
 */
function getCodeDecision(sources) {
  const validSources = (sources || []).filter(source => source.source_url);

  if (!validSources.length) {
    return {
      visible: false,
      sources: [],
      newestSource: null,
      recency: null
    };
  }

  const sortedSources = [...validSources].sort((a, b) => {
    const dateA = getSourceDate(a).date;
    const dateB = getSourceDate(b).date;

    if (!dateA && !dateB) return 0;
    if (!dateA) return 1;
    if (!dateB) return -1;

    return dateB.getTime() - dateA.getTime();
  });

  const newestSource = sortedSources[0];

  return {
    visible: true,
    sources: sortedSources,
    newestSource,
    recency: getRecency(newestSource)
  };
}

function formatSourceClaim(claim) {
  const value = String(claim || "unspecified").toLowerCase();

  if (value === "working") return "Source reports working";
  if (value === "expired") return "Source reports expired";

  return "Source status unspecified";
}

function sourceLinksHtml(sources) {
  return (sources || [])
    .filter(source => source.source_url)
    .map(source => {
      const label = source.source_name || "Source";
      const claim = formatSourceClaim(source.source_claim);

      return `
        <a class="source-link"
           href="${escapeHtml(source.source_url)}"
           target="_blank"
           rel="noopener noreferrer"
           title="${escapeHtml(claim)}">
          ${escapeHtml(label)} ↗
        </a>
      `;
    })
    .join(" ");
}

function recencyHtml(decision) {
  if (!decision || !decision.recency) return "";

  const recency = decision.recency;
  const sourceDate = recency.dateInfo;

  let detail = recency.label;

  if (recency.days !== null) {
    detail += ` · ${recency.days} day(s) ago`;
  }

  if (sourceDate.date) {
    detail += ` · ${sourceDate.label}: ${formatDate(sourceDate.date)}`;
  }

  return `
    <span class="recency-label ${recency.className}">
      ${escapeHtml(detail)}
    </span>
  `;
}

function formatDateLabel(value) {
  return formatDate(value);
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
  const decision = getCodeDecision(code.code_sources);

  if (!decision.visible) return null;

  const sources = decision.sources;
  const newestSource = decision.newestSource;
  const sourceLinks = sourceLinksHtml(sources);

  const row = document.createElement("div");
  row.className = "code-item";

  row.innerHTML = `
    <div class="code-token">
      ${escapeHtml(code.code)}
      ${recencyHtml(decision)}
    </div>

    <div class="code-desc">
      ${escapeHtml(code.reward_description || "Reward details not provided")}

      <small class="code-meta">
        Database status: ${escapeHtml(code.status || "unverified")}
      </small>

      <small class="code-meta">
        First discovered: ${escapeHtml(formatDateLabel(code.first_seen_at))}
        · Last discovered: ${escapeHtml(formatDateLabel(code.last_seen_at))}
      </small>

      ${
        newestSource
          ? `<small class="code-meta">
              Latest source: ${escapeHtml(newestSource.source_name || "Web source")}
              · ${escapeHtml(formatSourceClaim(newestSource.source_claim))}
            </small>`
          : ""
      }

      ${sourceLinks ? `<div class="source-links">${sourceLinks}</div>` : ""}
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
  const decision = getCodeDecision(record.code_sources);

  if (!decision.visible) return null;

  const gameName = getGameName(record);
  const newestSource = decision.newestSource;

  const row = document.createElement("div");
  row.className = "update-row";

  row.innerHTML = `
    <span class="update-symbol purple">⌕</span>
    <div>
      <b>${escapeHtml(record.code)}</b>
      <small>
        ${escapeHtml(gameName)}
        · ${escapeHtml(decision.recency.label)}
        ${newestSource
          ? ` · ${escapeHtml(newestSource.source_name || "Source")}`
          : ""}
        ${record.reward_description
          ? ` · ${escapeHtml(record.reward_description)}`
          : ""}
      </small>
    </div>
    <button class="copy-button update-copy" type="button">COPY</button>
  `;

  row.querySelector(".update-copy").addEventListener("click", () => {
    copyCode(record.code);
  });

  return row;
}

function compareCodeRecency(a, b) {
  const decisionA = getCodeDecision(a.code_sources);
  const decisionB = getCodeDecision(b.code_sources);

  const dateA = decisionA.newestSource
    ? getSourceDate(decisionA.newestSource).date
    : null;

  const dateB = decisionB.newestSource
    ? getSourceDate(decisionB.newestSource).date
    : null;

  if (!dateA && !dateB) return 0;
  if (!dateA) return 1;
  if (!dateB) return -1;

  return dateB.getTime() - dateA.getTime();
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
      select: "code,reward_description,first_seen_at,last_seen_at,games(name),code_sources(source_claim,source_name,source_url,published_at,discovered_at)",
      order: "last_seen_at.desc.nullslast,first_seen_at.desc.nullslast",
      limit: "100"
    });

    const records = await supabaseGet(`redeem_codes?${params}`);

    const visibleRecords = records
      .filter(record => getCodeDecision(record.code_sources).visible)
      .sort(compareCodeRecency)
      .slice(0, 8);

    latestUpdatesList.innerHTML = "";

    if (!visibleRecords.length) {
      latestUpdatesList.innerHTML = `
        <div class="update-row">
          <span class="update-symbol purple">⌕</span>
          <div>
            <b>No discoveries available yet</b>
            <small>New records will appear here after research.</small>
          </div>
        </div>
      `;
      return;
    }

    visibleRecords.forEach(record => {
      const card = latestUpdateCard(record);
      if (card) latestUpdatesList.appendChild(card);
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

    let totalVisible = 0;
    let totalHidden = 0;

    for (const game of games) {
      const heading = document.createElement("div");
      heading.className = "game-result-heading";
      heading.textContent = game.name;
      list.appendChild(heading);

      const codeParams = new URLSearchParams({
        select: "id,game_id,code,reward_description,status,first_seen_at,last_seen_at,code_sources(source_type,source_name,source_url,evidence_summary,published_at,discovered_at,source_claim)",
        game_id: `eq.${game.id}`,
        order: "last_seen_at.desc.nullslast,first_seen_at.desc.nullslast"
      });

      const codes = await supabaseGet(`redeem_codes?${codeParams}`);

      const visibleCodes = codes
        .filter(code => getCodeDecision(code.code_sources).visible)
        .sort(compareCodeRecency);

      totalVisible += visibleCodes.length;
      totalHidden += codes.length - visibleCodes.length;

      if (!visibleCodes.length) {
        const empty = document.createElement("div");
        empty.className = "code-item";
        empty.innerHTML = `
          <div class="code-desc">
            No source records are available for this game yet.
          </div>
        `;
        list.appendChild(empty);
      } else {
        visibleCodes.forEach(code => {
          const card = codeCard(code);
          if (card) list.appendChild(card);
        });
      }
    }

    notify(
      `Found ${totalVisible} code(s) with sources. ${totalHidden} record(s) without sources hidden.`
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
          Place ID: ${escapeHtml(data.place_id)}
          · Universe ID: ${escapeHtml(data.universe_id)}
        </small>
      </div>
    </div>

    <div class="code-item">
      <div class="code-desc">
        This game is already available in our database.
        You don't need to submit this URL again.
        <small class="code-meta">No new research was started.</small>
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
          Place ID: ${escapeHtml(data.place_id)}
          · Universe ID: ${escapeHtml(data.universe_id)}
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
        ${escapeHtml(research.note || "New codes remain unverified until redemption is tested.")}
      </div>
    </div>

    <div class="code-item">
      <div class="code-desc">
        Your game has been processed. Search for
        <strong>${escapeHtml(gameName)}</strong> to view discoveries.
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
    showUrlProcessingMessage("Supabase configuration is missing.", "error");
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
      "Unsupported link. Please use a standard Roblox game URL.",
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
        data.error || data.message || `Request failed (${response.status}).`;

      showUrlProcessingMessage(errorMessage, "error");
      notify("Roblox URL processing failed.");
      return;
    }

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
