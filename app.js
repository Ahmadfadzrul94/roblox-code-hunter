
const config = window.CODE_HUNTER_SUPABASE || {};
const supabaseUrl = (config.url || "").replace(/\/$/, "");
const publishableKey = config.publishableKey || "";
const form = document.getElementById("searchForm");
const input = document.getElementById("gameSearch");
const results = document.getElementById("results");
const list = document.getElementById("codeList");
const title = document.getElementById("resultsTitle");
const toast = document.getElementById("toast");
let toastTimer;

function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}

function formatDate(value) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString(undefined, {
    day: "2-digit", month: "short", year: "numeric"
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
    throw new Error(`Supabase request failed (${response.status}): ${await response.text()}`);
  }

  return response.json();
}

function codeCard(code) {
  const allowed = ["active", "expired", "unverified"];
  const status = allowed.includes(code.status) ? code.status : "unverified";

  const sources = (code.code_sources || []).map(s =>
    `<a class="source-link" href="${escapeHtml(s.source_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.source_name || s.source_type || "Source")} ↗</a>`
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
      ${code.verification_note ? `<small class="code-meta">${escapeHtml(code.verification_note)}</small>` : ""}
    </div>
    <span class="status ${status}">${status.toUpperCase()}</span>
    <button class="copy-button" type="button">COPY</button>
  `;

  row.querySelector("button").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.code);
      notify("Code copied to clipboard.");
    } catch {
      notify("Clipboard access is unavailable in this browser.");
    }
  });

  return row;
}

async function searchGame(name) {
  const term = name.trim();

  if (!term) {
    notify("Enter a game name to start your search.");
    input.focus();
    return;
  }

  title.innerHTML = `${escapeHtml(term.toUpperCase())} <span>CODES</span>`;
  list.innerHTML = `
    <div class="code-item">
      <div class="code-desc">Searching the Code Hunter database...</div>
    </div>
  `;

  results.hidden = false;
  results.scrollIntoView({ behavior: "smooth", block: "start" });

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
            This game is not in our database yet. The game directory will be populated in the next phase.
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
        select: "id,game_id,code,reward_description,status,confidence,first_seen_at,last_seen_at,verification_note,code_sources(source_type,source_name,source_url,evidence_summary,published_at,discovered_at)",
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

    notify(`Found ${games.length} game record(s) and ${total} code record(s), newest updates first.`);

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

form.addEventListener("submit", e => {
  e.preventDefault();
  searchGame(input.value);
});

document.querySelectorAll(".game-card").forEach(card => {
  card.addEventListener("click", () => {
    input.value = card.dataset.game;
    searchGame(card.dataset.game);
  });
});

document.getElementById("clearResults").addEventListener("click", () => {
  results.hidden = true;
  input.value = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
});

(async function checkConnection() {
  const status = document.querySelector(".system-status");
  if (!status) return;

  try {
    await supabaseGet("games?select=id&limit=1");
    status.innerHTML = "<i></i> DATABASE CONNECTED";
  } catch (e) {
    console.warn("Supabase connection check:", e.message);
    status.innerHTML = "<i></i> DATABASE SETUP";
  }
})();
