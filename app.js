const demoCodes = {
  "blox fruits": [
    {code:"SAMPLE_CODE_01", reward:"Example reward · 2x EXP", status:"unverified"},
    {code:"SAMPLE_CODE_02", reward:"Example reward · Stat reset", status:"unverified"}
  ],
  "king legacy": [
    {code:"SAMPLE_CODE_03", reward:"Example reward · Gems", status:"unverified"}
  ],
  "pet simulator 99": [
    {code:"SAMPLE_CODE_04", reward:"Example reward · Boost", status:"unverified"}
  ],
  "anime adventures": [
    {code:"SAMPLE_CODE_05", reward:"Example reward · Gems", status:"unverified"}
  ]
};
const form=document.getElementById("searchForm");
const input=document.getElementById("gameSearch");
const results=document.getElementById("results");
const list=document.getElementById("codeList");
const title=document.getElementById("resultsTitle");
const toast=document.getElementById("toast");
let toastTimer;
function notify(message){toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2200)}
function renderSearch(game){
  const key=game.trim().toLowerCase();
  if(!key){notify("Enter a game name to start your search.");input.focus();return}
  const matched=demoCodes[key]||[];
  title.innerHTML=`${escapeHtml(game.toUpperCase())} <span>CODES</span>`;
  list.innerHTML="";
  if(!matched.length){
    list.innerHTML='<div class="code-item"><div class="code-token">NO DEMO RECORDS</div><div class="code-desc">The live AI search service will be connected in a later phase.</div></div>';
  } else {
    matched.forEach(item=>{
      const row=document.createElement("div");row.className="code-item";
      row.innerHTML=`<div class="code-token">${escapeHtml(item.code)}</div><div class="code-desc">${escapeHtml(item.reward)}</div><span class="status ${item.status}">UNVERIFIED DEMO</span><button class="copy-button" type="button">COPY</button>`;
      row.querySelector("button").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(item.code);notify("Sample code copied.")}catch{notify("Clipboard access is unavailable in this browser.")}});
      list.appendChild(row);
    });
  }
  results.hidden=false;results.scrollIntoView({behavior:"smooth",block:"start"});
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
form.addEventListener("submit",e=>{e.preventDefault();renderSearch(input.value)});
document.querySelectorAll(".game-card").forEach(card=>card.addEventListener("click",()=>{input.value=card.dataset.game;renderSearch(card.dataset.game)}));
document.getElementById("clearResults").addEventListener("click",()=>{results.hidden=true;input.value="";window.scrollTo({top:0,behavior:"smooth"})});
