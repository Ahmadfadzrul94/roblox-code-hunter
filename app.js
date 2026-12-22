
function codeCard(code) {
  const firstSeen = formatDate(code.first_seen_at);
  const lastSeen = formatDate(code.last_seen_at);

  const sources = (code.code_sources || []).map(s =>
    `<a class="source-link" href="${escapeHtml(s.source_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.source_name || s.source_type || "Source")} ↗</a>`
  ).join(" ");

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
