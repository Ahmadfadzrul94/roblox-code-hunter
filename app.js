
/* =========================================================
   ROBLOX CODE HUNTER
   Compact UI + Source Intelligence
   Free Rules-Based Version
   ========================================================= */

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

/* =========================================================
   1. COMPACT UI STYLES
   ========================================================= */

function injectCardStyles() {
  const oldStyle = document.getElementById("code-hunter-card-styles");
  if (oldStyle) oldStyle.remove();

  const style = document.createElement("style");
  style.id = "code-hunter-card-styles";

  style.textContent = `
    .ch-code-card {
      display:grid;
      grid-template-columns:minmax(0,1fr) auto;
      gap:12px 18px;
      align-items:center;
      padding:15px 18px;
      margin-bottom:10px;
      background:rgba(20,19,31,.96);
      border:1px solid rgba(255,255,255,.09);
      border-radius:12px;
      transition:border-color .2s ease,background .2s ease;
    }

    .ch-code-card:hover {
      border-color:rgba(167,139,250,.4);
      background:rgba(25,23,39,.98);
    }

    .ch-code-main { min-width:0; }

    .ch-code-top {
      display:flex;
      align-items:center;
      flex-wrap:wrap;
      gap:8px;
      margin-bottom:6px;
    }

    .ch-code-name {
      font-size:20px;
      line-height:1.2;
      font-weight:900;
      letter-spacing:1px;
      color:#fff;
      overflow-wrap:anywhere;
    }

    .ch-code-reward {
      font-size:12px;
      line-height:1.45;
      color:#c8c5d6;
      margin-bottom:9px;
    }

    .ch-code-meta {
      display:flex;
      flex-wrap:wrap;
      gap:5px;
    }

    .ch-chip {
      display:inline-flex;
      align-items:center;
      padding:4px 7px;
      border-radius:5px;
      font-size:9px;
      font-weight:800;
      letter-spacing:.4px;
      text-transform:uppercase;
      background:rgba(255,255,255,.055);
      color:#bdb8cc;
    }

    .ch-chip.recent {
      background:rgba(34,197,94,.12);
      color:#86efac;
    }

    .ch-chip.older {
      background:rgba(245,158,11,.12);
      color:#fcd34d;
    }

    .ch-chip.outdated {
      background:rgba(239,68,68,.12);
      color:#fca5a5;
    }

    .ch-chip.unknown {
      background:rgba(148,163,184,.10);
      color:#cbd5e1;
    }

    .ch-intelligence {
      margin-top:9px;
      padding:9px 11px;
      border:1px solid rgba(167,139,250,.14);
      background:rgba(139,92,246,.045);
      border-radius:8px;
    }

    .ch-intelligence-title {
      color:#c4a7ff;
      font-size:9px;
      font-weight:900;
      letter-spacing:1px;
      margin-bottom:7px;
    }

    .ch-intelligence-stats {
      display:flex;
      flex-wrap:wrap;
      gap:5px;
    }

    .ch-source-summary {
      margin-top:6px;
      color:#9994ad;
      font-size:10px;
      line-height:1.4;
    }

    .ch-latest-source {
      margin-top:6px;
      color:#9994ad;
      font-size:10px;
      line-height:1.45;
    }

    .ch-source-links {
      display:flex;
      flex-wrap:wrap;
      gap:7px 12px;
      margin-top:8px;
    }

    .ch-source-links a {
      color:#b9a0ff;
      font-size:10px;
      text-decoration:none;
      border-bottom:1px solid rgba(185,160,255,.2);
    }

    .ch-source-links a:hover {
      color:#fff;
      border-color:#fff;
    }

    .ch-copy-button {
      min-width:88px;
      min-height:36px;
      padding:0 13px;
      border:1px solid rgba(167,139,250,.5);
      border-radius:8px;
      background:rgba(139,92,246,.12);
      color:#d7c6ff;
      font-size:10px;
      font-weight:900;
      letter-spacing:.8px;
      cursor:pointer;
      transition:background .2s ease;
    }

    .ch-copy-button:hover {
      background:rgba(139,92,246,.28);
    }

    .ch-game-heading {
      margin:15px 0 9px;
      color:#c4a7ff;
      font-size:15px;
      font-weight:800;
    }

    .ch-empty {
      padding:16px;
      border:1px solid rgba(255,255,255,.09);
      border-radius:10px;
      color:#aaa5b8;
      background:rgba(255,255,255,.025);
      font-size:12px;
      line-height:1.5;
    }

    .ch-latest-item {
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:12px;
      padding:10px 0;
      border-bottom:1px solid rgba(255,255,255,.07);
    }

    .ch-latest-name {
      color:#fff;
      font-weight:800;
      font-size:13px;
    }

    .ch-latest-detail {
      display:block;
      margin-top:4px;
      color:#9691a8;
      font-size:10px;
      line-height:1.4;
    }

    @media(max-width:640px) {
      .ch-code-card {
        grid-template-columns:1fr;
        gap:10px;
        padding:13px;
      }

      .ch-code-name { font-size:19px; }

      .ch-copy-button { width:100%; }
    }
  `;

  document.head.appendChild(style);
}

injectCardStyles();

/* =========================================================
   2. GENERAL HELPERS
   ========================================================= */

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
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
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
    day:"2-digit",
    month:"short",
    year:"numeric"
  });
}

async function supabaseGet(path) {
  if (!supabaseUrl || !publishableKey) {
    throw new Error("Supabase configuration is missing.");
  }

  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    headers:{
      apikey:publishableKey,
      Authorization:`Bearer ${publishableKey}`,
      Accept:"application/json"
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
    notify(`${code} copied to clipboard.`);
  } catch {
    notify("Clipboard access is unavailable in this browser.");
  }
}

/* =========================================================
   3. FALSE POSITIVE FILTER
   ========================================================= */

const BLOCKED_CODES = new Set([
  "code","codes","reward","rewards","status",
  "active","expired","working","new","valid",
  "inactive","redeem","click","enter","copy",
  "paste","submit","available","latest",
  "description","screenshot","image","source",
  "official","unknown","unconfirmed","rumoured",
  "rumored","confirmed","developer","roblox",
  "game","games","free","freebies","update",
  "updates","date","table","rewarddescription",
  "notconfirmed","notconfirmedbythedeveloper"
]);

function isDisplayableCode(code) {
  const value = String(code || "").trim();
  const normalized = value.toLowerCase().replace(/[^a-z0-9]/g,"");

  return /^[A-Za-z0-9_]{3,40}$/.test(value) &&
    !BLOCKED_CODES.has(value.toLowerCase()) &&
    !BLOCKED_CODES.has(normalized);
}

/* =========================================================
   4. SOURCE DATE INTELLIGENCE
   ========================================================= */

function uniqueSources(sources) {
  const map = new Map();

  (sources || []).forEach(source => {
    if (!source.source_url) return;

    const key = source.source_url.trim().toLowerCase();

    if (!map.has(key)) {
      map.set(key,source);
    } else {
      const previous = map.get(key);

      if (
        (!previous.published_at && source.published_at) ||
        (!previous.source_name && source.source_name)
      ) {
        map.set(key,{
          ...previous,
          ...source
        });
      }
    }
  });

  return [...map.values()];
}

function getSourceDate(source) {
  const published = parseDate(source.published_at);

  if (published) {
    return {
      date:published,
      label:"Source date",
      type:"published"
    };
  }

  const discovered = parseDate(source.discovered_at);

  if (discovered) {
    return {
      date:discovered,
      label:"Found by Code Hunter",
      type:"discovered"
    };
  }

  return {
    date:null,
    label:"Date unavailable",
    type:"unknown"
  };
}

function getRecency(source) {
  const info = getSourceDate(source);

  if (!info.date || info.type !== "published") {
    return {
      label:"DATE UNAVAILABLE",
      className:"unknown",
      days:null,
      dateInfo:info
    };
  }

  const days = Math.max(
    0,
    Math.floor((Date.now() - info.date.getTime()) / 86400000)
  );

  if (days <= 30) {
    return {
      label:"RECENT",
      className:"recent",
      days,
      dateInfo:info
    };
  }

  if (days <= 90) {
    return {
      label:"OLDER",
      className:"older",
      days,
      dateInfo:info
    };
  }

  return {
    label:"OUTDATED",
    className:"outdated",
    days,
    dateInfo:info
  };
}

/* =========================================================
   5. SOURCE INTELLIGENCE
   ========================================================= */

function getSourceIntelligence(sources) {
  const unique = uniqueSources(sources);

  const summary = {
    total:unique.length,
    working:0,
    expired:0,
    unspecified:0,
    sources:unique,
    newestSource:null,
    recency:null
  };

  unique.forEach(source => {
    const claim = String(
      source.source_claim || "unspecified"
    ).toLowerCase();

    if (claim === "working") {
      summary.working++;
    } else if (claim === "expired") {
      summary.expired++;
    } else {
      summary.unspecified++;
    }
  });

  const sorted = [...unique].sort((a,b) => {
    const dateA = getSourceDate(a).date;
    const dateB = getSourceDate(b).date;

    if (!dateA && !dateB) return 0;
    if (!dateA) return 1;
    if (!dateB) return -1;

    return dateB.getTime() - dateA.getTime();
  });

  summary.newestSource = sorted[0] || null;

  summary.recency = summary.newestSource
    ? getRecency(summary.newestSource)
    : null;

  return summary;
}

function sourceIntelligenceHtml(info) {
  if (!info || !info.total) return "";

  return `
    <div class="ch-intelligence">
      <div class="ch-intelligence-title">
        SOURCE INTELLIGENCE
      </div>

      <div class="ch-intelligence-stats">
        <span class="ch-chip">
          ${info.total} UNIQUE SOURCE${info.total === 1 ? "" : "S"}
        </span>

        <span class="ch-chip recent">
          ${info.working} WORKING CLAIM${info.working === 1 ? "" : "S"}
        </span>

        <span class="ch-chip outdated">
          ${info.expired} EXPIRED CLAIM${info.expired === 1 ? "" : "S"}
        </span>

        <span class="ch-chip unknown">
          ${info.unspecified} UNSPECIFIED
        </span>
      </div>

      <div class="ch-source-summary">
        Website claims only. Redemption has not been verified by Code Hunter.
      </div>

      ${
        info.newestSource
          ? `<div class="ch-latest-source">
              <strong>Latest available source:</strong>
              ${escapeHtml(info.newestSource.source_name || "Web source")}
              · ${escapeHtml(info.recency.label)}
              · ${escapeHtml(formatDate(info.newestSource.published_at))}
            </div>`
          : ""
      }
    </div>
  `;
}

function sourceLinksHtml(sources) {
  return uniqueSources(sources).map(source => `
    <a
      href="${escapeHtml(source.source_url)}"
      target="_blank"
      rel="noopener noreferrer"
    >
      ${escapeHtml(source.source_name || "View source")} ↗
    </a>
  `).join("");
}

function getCodeDecision(sources) {
  const intelligence = getSourceIntelligence(sources);

  return {
    visible:intelligence.total > 0,
    intelligence
  };
}

/* =========================================================
   6. CODE RESULT CARD
   ========================================================= */

function codeCard(code) {
  if (!isDisplayableCode(code.code)) return null;

  const decision = getCodeDecision(code.code_sources);

  if (!decision.visible) return null;

  const info = decision.intelligence;

  const row = document.createElement("article");
  row.className = "ch-code-card";

  row.innerHTML = `
    <div class="ch-code-main">

      <div class="ch-code-top">
        <div class="ch-code-name">
          ${escapeHtml(code.code)}
        </div>

        ${
          info.recency
            ? `<span class="ch-chip ${info.recency.className}">
                ${escapeHtml(info.recency.label)}
                ${info.recency.days !== null
                  ? ` · ${info.recency.days} DAYS`
                  : ""}
              </span>`
            : ""
        }

        <span class="ch-chip unknown">
          ${escapeHtml(code.status || "unverified")}
        </span>
      </div>

      <div class="ch-code-reward">
        ${escapeHtml(
          code.reward_description || "Reward details not provided"
        )}
      </div>

      <div class="ch-code-meta">
        <span class="ch-chip unknown">
          First found: ${escapeHtml(formatDate(code.first_seen_at))}
        </span>

        <span class="ch-chip unknown">
          Last found: ${escapeHtml(formatDate(code.last_seen_at))}
        </span>
      </div>

      ${sourceIntelligenceHtml(info)}

      <div class="ch-source-links">
        ${sourceLinksHtml(info.sources)}
      </div>

    </div>

    <button class="ch-copy-button" type="button">
      COPY CODE
    </button>
  `;

  row.querySelector(".ch-copy-button").addEventListener("click",() => {
    copyCode(code.code);
  });

  return row;
}

/* =========================================================
   7. GAME SEARCH
   ========================================================= */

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
    <div class="ch-empty">
      Searching Code Hunter database...
    </div>
  `;

  results.hidden = false;

  results.scrollIntoView({
    behavior:"smooth",
    block:"start"
  });

  try {
    const pattern = `*${term.replace(/[,*()]/g," ").trim()}*`;

    const gameParams = new URLSearchParams({
      select:"id,name,slug,description",
      or:`(name.ilike.${pattern},slug.ilike.${pattern})`,
      limit:"10"
    });

    const games = await supabaseGet(`games?${gameParams}`);

    list.innerHTML = "";

    if (!games.length) {
      list.innerHTML = `
        <div class="ch-empty">
          <strong>NO GAME FOUND</strong><br>
          Paste its Roblox game URL above to register it.
        </div>
      `;
      return;
    }

    let visibleCount = 0;
    let hiddenCount = 0;

    for (const game of games) {
      const heading = document.createElement("div");

      heading.className = "ch-game-heading";
      heading.textContent = game.name;

      list.appendChild(heading);

      const params = new URLSearchParams({
        select:"id,game_id,code,reward_description,status,first_seen_at,last_seen_at,code_sources(source_type,source_name,source_url,evidence_summary,published_at,discovered_at,source_claim)",
        game_id:`eq.${game.id}`,
        order:"last_seen_at.desc.nullslast,first_seen_at.desc.nullslast"
      });

      const codes = await supabaseGet(`redeem_codes?${params}`);

      const validCodes = codes.filter(code =>
        isDisplayableCode(code.code) &&
        getCodeDecision(code.code_sources).visible
      );

      hiddenCount += codes.length - validCodes.length;

      validCodes.sort((a,b) => {
        const ia = getCodeDecision(a.code_sources).intelligence;
        const ib = getCodeDecision(b.code_sources).intelligence;

        const dateA = ia.newestSource
          ? getSourceDate(ia.newestSource).date
          : null;

        const dateB = ib.newestSource
          ? getSourceDate(ib.newestSource).date
          : null;

        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;
        if (!dateB) return -1;

        return dateB.getTime() - dateA.getTime();
      });

      visibleCount += validCodes.length;

      if (!validCodes.length) {
        const empty = document.createElement("div");

        empty.className = "ch-empty";
        empty.textContent =
          "No code records with usable sources are available yet.";

        list.appendChild(empty);
        continue;
      }

      validCodes.forEach(code => {
        const card = codeCard(code);
        if (card) list.appendChild(card);
      });
    }

    notify(
      `Found ${visibleCount} code(s). ${hiddenCount} invalid or source-less record(s) hidden.`
    );

  } catch (error) {
    console.error(error);

    list.innerHTML = `
      <div class="ch-empty">
        <strong>DATABASE CONNECTION ISSUE</strong><br>
        ${escapeHtml(error.message)}
      </div>
    `;

    notify("Could not complete the database search.");
  }
}

/* =========================================================
   8. LATEST UPDATES
   ========================================================= */

function getGameName(record) {
  if (!record.games) return "Roblox game";

  if (Array.isArray(record.games)) {
    return record.games[0]?.name || "Roblox game";
  }

  return record.games.name || "Roblox game";
}

function latestUpdateCard(record) {
  if (!isDisplayableCode(record.code)) return null;

  const info = getSourceIntelligence(record.code_sources);

  if (!info.total) return null;

  const row = document.createElement("div");
  row.className = "ch-latest-item";

  row.innerHTML = `
    <div>
      <span class="ch-latest-name">
        ${escapeHtml(record.code)}
      </span>

      <small class="ch-latest-detail">
        ${escapeHtml(getGameName(record))}
        · ${info.total} source(s)
        · ${info.working} working claim(s)
        · ${escapeHtml(
          record.reward_description || "Reward details unavailable"
        )}
      </small>
    </div>

    <button class="ch-copy-button" type="button">
      COPY
    </button>
  `;

  row.querySelector("button").addEventListener("click",() => {
    copyCode(record.code);
  });

  return row;
}

async function loadLatestUpdates() {
  if (!latestUpdatesList) return;

  latestUpdatesList.innerHTML = `
    <div class="ch-empty">
      Loading latest discoveries...
    </div>
  `;

  try {
    const params = new URLSearchParams({
      select:"code,reward_description,first_seen_at,last_seen_at,games(name),code_sources(source_claim,source_name,source_url,published_at,discovered_at)",
      order:"last_seen_at.desc.nullslast",
      limit:"100"
    });

    const records = await supabaseGet(`redeem_codes?${params}`);

    const validRecords = records
      .filter(record =>
        isDisplayableCode(record.code) &&
        getSourceIntelligence(record.code_sources).total > 0
      )
      .sort((a,b) => {
        const ia = getSourceIntelligence(a.code_sources);
        const ib = getSourceIntelligence(b.code_sources);

        const dateA = ia.newestSource
          ? getSourceDate(ia.newestSource).date
          : null;

        const dateB = ib.newestSource
          ? getSourceDate(ib.newestSource).date
          : null;

        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;
        if (!dateB) return -1;

        return dateB.getTime() - dateA.getTime();
      })
      .slice(0,8);

    latestUpdatesList.innerHTML = "";

    if (!validRecords.length) {
      latestUpdatesList.innerHTML = `
        <div class="ch-empty">
          No discoveries available yet.
        </div>
      `;
      return;
    }

    validRecords.forEach(record => {
      const card = latestUpdateCard(record);
      if (card) latestUpdatesList.appendChild(card);
    });

  } catch (error) {
    console.error("Latest updates error:",error);

    latestUpdatesList.innerHTML = `
      <div class="ch-empty">
        Latest updates unavailable:
        ${escapeHtml(error.message)}
      </div>
    `;
  }
}

/* =========================================================
   9. ROBLOX URL PROCESSING
   ========================================================= */

function showUrlProcessingMessage(message,type="loading") {
  if (!urlProcessResult) return;

  urlProcessResult.hidden = false;

  urlProcessResult.innerHTML = `
    <div class="ch-empty">
      <strong>${type === "error" ? "ERROR" : "PROCESSING"}</strong><br>
      ${escapeHtml(message)}
    </div>
  `;
}

function showAlreadyRegistered(data) {
  if (!urlProcessResult) return;

  const gameName = data.game || "This Roblox game";

  urlProcessResult.hidden = false;

  urlProcessResult.innerHTML = `
    <div class="ch-empty">
      <strong>GAME ALREADY REGISTERED</strong><br>
      ${escapeHtml(gameName)}<br><br>

      Place ID: ${escapeHtml(data.place_id)}<br>
      Universe ID: ${escapeHtml(data.universe_id)}<br><br>

      This game is already in our database.

      <br><br>

      <button class="ch-copy-button" type="button" id="searchExistingGame">
        SEARCH GAME
      </button>
    </div>
  `;

  document.getElementById("searchExistingGame")
    ?.addEventListener("click",() => {
      if (input) input.value = gameName;
      searchGame(gameName);
    });
}

function showUrlProcessingSuccess(data) {
  if (!urlProcessResult) return;

  const research = data.research || {};
  const gameName = data.game || "Roblox game";

  urlProcessResult.hidden = false;

  urlProcessResult.innerHTML = `
    <div class="ch-empty">
      <strong>GAME IDENTIFIED</strong><br>
      ${escapeHtml(gameName)}

      <br><br>

      <strong>RESEARCH COMPLETED</strong><br>

      Sources scanned: ${Number(research.sources_scanned || 0)}<br>
      Codes found: ${Number(research.codes_found || 0)}<br>
      New records: ${Number(research.codes_inserted || 0)}<br>
      Existing records updated: ${Number(research.codes_updated || 0)}<br>
      AI API used: ${research.ai_api_used === true ? "Yes" : "No"}

      <br><br>

      ${escapeHtml(
        research.note ||
        "New codes remain unverified until redemption is tested."
      )}

      <br><br>

      <button class="ch-copy-button" type="button" id="viewProcessedGame">
        VIEW CODES
      </button>
    </div>
  `;

  document.getElementById("viewProcessedGame")
    ?.addEventListener("click",() => {
      if (input) input.value = gameName;
      searchGame(gameName);
    });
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
      "Supabase configuration is missing.",
      "error"
    );
    return;
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(url);
  } catch {
    showUrlProcessingMessage("Invalid Roblox URL.","error");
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
      "Please use a standard Roblox game URL.",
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
    "Identifying Roblox game and searching for codes..."
  );

  try {
    const response = await fetch(
      `${supabaseUrl}${URL_PROCESSOR_ENDPOINT}`,
      {
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          apikey:publishableKey,
          Authorization:`Bearer ${publishableKey}`,
          Origin:window.location.origin
        },
        body:JSON.stringify({url})
      }
    );

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      data = {
        success:false,
        error:responseText || "Unreadable server response."
      };
    }

    if (!response.ok || !data.success) {
      showUrlProcessingMessage(
        data.error ||
        data.message ||
        `Request failed (${response.status}).`,
        "error"
      );

      notify("Roblox URL processing failed.");
      return;
    }

    if (data.already_registered === true) {
      showAlreadyRegistered(data);
      notify(`${data.game} is already registered.`);
      return;
    }

    showUrlProcessingSuccess(data);
    notify(`${data.game} research completed.`);

    await loadLatestUpdates();

  } catch (error) {
    console.error("Roblox URL processing error:",error);

    showUrlProcessingMessage(
      error.message || "Could not connect to URL processor.",
      "error"
    );

    notify("Could not connect to the URL processor.");

  } finally {
    processingRobloxUrl = false;

    if (processRobloxUrlButton) {
      processRobloxUrlButton.disabled = false;
      processRobloxUrlButton.innerHTML =
        'HUNT FOR CODES <span>↗</span>';
    }
  }
}

/* =========================================================
   10. EVENT LISTENERS
   ========================================================= */

if (form) {
  form.addEventListener("submit",event => {
    event.preventDefault();
    searchGame(input.value);
  });
}

if (robloxUrlForm) {
  robloxUrlForm.addEventListener("submit",event => {
    event.preventDefault();
    processRobloxUrl(robloxGameUrl.value);
  });
}

document.querySelectorAll(".game-card").forEach(card => {
  card.addEventListener("click",() => {
    if (input) input.value = card.dataset.game;
    searchGame(card.dataset.game);
  });
});

const clearResultsButton = document.getElementById("clearResults");

if (clearResultsButton) {
  clearResultsButton.addEventListener("click",() => {
    if (results) results.hidden = true;
    if (input) input.value = "";

    window.scrollTo({
      top:0,
      behavior:"smooth"
    });
  });
}

/* =========================================================
   11. APP INITIALIZATION
   ========================================================= */

(async function initializeApp() {
  const status = document.querySelector(".system-status");

  try {
    await supabaseGet("games?select=id&limit=1");

    if (status) {
      status.innerHTML = "<i></i> DATABASE CONNECTED";
    }

    await loadLatestUpdates();

  } catch (error) {
    console.error("Supabase connection check:",error);

    if (status) {
      status.innerHTML = "<i></i> DATABASE SETUP";
    }

    if (latestUpdatesList) {
      latestUpdatesList.innerHTML = `
        <div class="ch-empty">
          Database connection unavailable:
          ${escapeHtml(error.message)}
        </div>
      `;
    }
  }
})();
