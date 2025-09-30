// Peachy Birthday Gacha — app.js
// Single pull, no-spoilers album, animations, robust delayed completion (10s), repeats every run.

// ---------- Defaults & Storage ----------

const DEFAULT_ROSTER = [
  { id:"peachy", name:"Peachy", rarity:"Epic", tagline:"Boss of Birthdays", color:"#FFB86B", img:"peachy.jpg" },
  { id:"teddy", name:"Teddy", rarity:"Epic", tagline:"Chaos Muncher", color:"#77DD77", img:"teddy.png" },
  { id:"cass", name:"Cass", rarity:"Rare", tagline:"Giggle Dealer", color:"#B388FF", img:"cass.png" },
  { id:"leon", name:"Leon", rarity:"Epic", tagline:"Sausage King", color:"#4CC9F0", img:"leon.png" },
  { id:"meme", name:"Meme", rarity:"Rare", tagline:"Silent but Deadly", color:"#FFD166", img:"meme.png" },
  { id:"panda", name:"Panda", rarity:"Common", tagline:"Ban PandemicStreams", color:"#F28FAD", img:"panda.png" },
  { id:"arbie", name:"Arbie", rarity:"Rare", tagline:"My Arbie lies over the ocean...", color:"#A6E3A1", img:"arbie.png" },
  { id:"kathereal", name:"Kathereal", rarity:"Common", tagline:"Diet of Cheese Strings and Coffee", color:"#DDB892", img:"kathereal.png" },
  { id:"sleepy", name:"Sleepy", rarity:"Common", tagline:"Cactus Lover", color:"#89B4FA", img:"sleepy.png" },
  { id:"modmom", name:"ModMom", rarity:"Common", tagline:"Certified Mother of Moms", color:"#CBA6F7", img:"modmom.png" },
  { id:"collin", name:"Collin", rarity:"Common", tagline:"Employee of the Month", color:"#F2CDCD", img:"collin.png" },
  { id:"rae", name:"Rae", rarity:"Rare", tagline:"Rae Shadow Legends", color:"#FAB387", img:"rae.png" },
  { id:"evilCollin", name:"Evil Collin", rarity:"Legendary", tagline:"Raid Boss", color:"#FAB387", img:"rCollin.png" }
];

const STORAGE_KEYS = {
  roster: "peachy_gacha_roster",
  settings: "peachy_gacha_settings",
  album: "peachy_gacha_album",
  pulls: "peachy_gacha_pulls",
  completeDueAt: "peachy_gacha_complete_dueAt",          // number (ms since epoch)
  completeRunId: "peachy_gacha_complete_run_id",          // number increments on reset
  completeFiredForRun: "peachy_gacha_complete_fired_run"  // "0" or "1" for current run
};

const dom = {
  boxArea: document.getElementById("boxArea"),
  albumGrid: document.getElementById("albumGrid"),
  albumStats: document.getElementById("albumStats"),

  pull1: document.getElementById("pull1"),
  share: document.getElementById("share"),
  resetBtn: document.getElementById("resetBtn"),

  settingsBtn: document.getElementById("settingsBtn"),
  settingsPanel: document.getElementById("settingsPanel"),
  closeSettings: document.getElementById("closeSettings"),
  rosterJson: document.getElementById("rosterJson"),
  saveRoster: document.getElementById("saveRoster"),
  allowDupes: document.getElementById("allowDupes"),
  confettiToggle: document.getElementById("confettiToggle"),
  wCommon: document.getElementById("wCommon"),
  wRare: document.getElementById("wRare"),
  wEpic: document.getElementById("wEpic"),
  wLegendary: document.getElementById("wLegendary"),

  completionMsg: document.getElementById("completionMsg"),
  completionFrom: document.getElementById("completionFrom"),
  completeModal: document.getElementById("completeModal"),
  closeComplete: document.getElementById("closeComplete"),
  completeContent: document.getElementById("completeContent"),

  confettiCanvas: document.getElementById("confetti")
};

const defaultSettings = {
  allowDupes: true,
  confetti: true,
  weights: { Common:60, Rare:25, Epic:12, Legendary:3 },
  completionMsg: "YOU DID IT, PEACHY! You collected every friend card!! \n\n I wish you were real. On the lowkey tho, thank you for all the laughs, games, and schemes. Ever since I got to know you, you've always brought smiles and energy everywhere you roam. So Happy Birthday Kumquat, and cheers to many more 🎂",
  completionFrom: "— TeddyBRB"
};

// ---------- Global State ----------

let settings = loadSettings();
let roster = loadRoster();
let album = new Set(loadAlbum());
let pulls = loadPulls();

// Robust delayed completion state
window.__peachyCompletionTimer = null;
window.__peachyCompletionDueAt = Number(localStorage.getItem(STORAGE_KEYS.completeDueAt) || 0);

// Run ID: increments on reset so the popup can reappear on each “new run”
let __runId = Number(localStorage.getItem(STORAGE_KEYS.completeRunId) || 1);
let __firedForRun = localStorage.getItem(STORAGE_KEYS.completeFiredForRun);
if (__firedForRun !== "0" && __firedForRun !== "1") {
  __firedForRun = "0";
  localStorage.setItem(STORAGE_KEYS.completeFiredForRun, "0");
}

init();

// ---------- Init ----------

function init(){
  dom.pull1.addEventListener("click", ()=> openOne());
  dom.share.addEventListener("click", sharePulls);
  dom.resetBtn.addEventListener("click", resetProgress);

  dom.settingsBtn.addEventListener("click", openSettings);
  dom.closeSettings.addEventListener("click", closeSettings);
  dom.saveRoster.addEventListener("click", saveRosterJson);

  dom.allowDupes.checked = !!settings.allowDupes;
  dom.confettiToggle.checked = !!settings.confetti;
  dom.wCommon.value = settings.weights.Common;
  dom.wRare.value = settings.weights.Rare;
  dom.wEpic.value = settings.weights.Epic;
  dom.wLegendary.value = settings.weights.Legendary;

  dom.completionMsg.value = settings.completionMsg || defaultSettings.completionMsg;
  dom.completionFrom.value = settings.completionFrom || defaultSettings.completionFrom;
  dom.closeComplete.addEventListener("click", ()=> dom.completeModal.classList.add("hidden"));

  [dom.allowDupes, dom.confettiToggle, dom.wCommon, dom.wRare, dom.wEpic, dom.wLegendary, dom.completionMsg, dom.completionFrom].forEach(el=>{
    el.addEventListener("change", saveSettingsFromPanel);
  });

  renderAlbum();
  renderRosterJson();
  drawAlbumStats();
  checkCompletion(); // respects persisted dueAt
}

// ---------- Storage ----------

function loadSettings(){
  try{ return JSON.parse(localStorage.getItem(STORAGE_KEYS.settings)) || structuredClone(defaultSettings); }
  catch{ return structuredClone(defaultSettings); }
}
function saveSettings(data){
  settings = { ...settings, ...data };
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}
function loadRoster(){
  try{
    const r = JSON.parse(localStorage.getItem(STORAGE_KEYS.roster));
    if(Array.isArray(r) && r.length) return sanitizeRoster(r);
  }catch{}
  return sanitizeRoster(DEFAULT_ROSTER);
}
function saveRoster(r){
  roster = sanitizeRoster(r);
  localStorage.setItem(STORAGE_KEYS.roster, JSON.stringify(roster));
}
function loadAlbum(){
  try{
    const a = JSON.parse(localStorage.getItem(STORAGE_KEYS.album));
    if(Array.isArray(a)) return a;
  }catch{}
  return [];
}
function saveAlbum(){ localStorage.setItem(STORAGE_KEYS.album, JSON.stringify(Array.from(album))); }
function loadPulls(){
  try{
    const p = JSON.parse(localStorage.getItem(STORAGE_KEYS.pulls));
    if(Array.isArray(p)) return p;
  }catch{}
  return [];
}
function savePulls(){ localStorage.setItem(STORAGE_KEYS.pulls, JSON.stringify(pulls)); }

// ---------- Helpers ----------

function sanitizeRoster(r){
  const validRarities = new Set(["Common","Rare","Epic","Legendary"]);
  return r.filter(x => x && x.id && x.name && validRarities.has(x.rarity))
          .map(x => ({
            id: String(x.id),
            name: String(x.name),
            rarity: x.rarity,
            tagline: x.tagline ? String(x.tagline) : "",
            color: x.color || pickColor(x.name),
            img: x.img || null
          }));
}
function pickColor(seedStr){
  let h = 0; for(let i=0;i<seedStr.length;i++) h = (h*31 + seedStr.charCodeAt(i)) % 360;
  return `hsl(${h}, 70%, 70%)`;
}
function rarityStars(r){ return ({Common:"★", Rare:"★★", Epic:"★★★", Legendary:"★★★★"})[r] || ""; }
function classForRarity(r){ return r ? r.toLowerCase() : "common"; }
function sleep(ms){ return new Promise(res=> setTimeout(res, ms)); }
function initials(name){ const [a="",b=""] = String(name).split(/\s+/).filter(Boolean); return (a[0]||"").toUpperCase() + (b[0]||"").toUpperCase(); }
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
function slug(s){ return s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,""); }
function escapeXml(s){ return String(s).replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[m])); }

// ---------- Single Pull ----------

async function openOne(){
  // lock arena height to avoid layout jump (CSS also reserves)
  const area = dom.boxArea;
  const prevH = area.getBoundingClientRect().height;
  area.style.minHeight = Math.max(prevH, 560) + "px";

  dom.boxArea.innerHTML = "";
  const box = document.createElement("div");
  box.className = "box";
  box.innerHTML = `<div class="label">Mystery Box</div>`;
  dom.boxArea.appendChild(box);
  await sleep(200);
  box.classList.add("opening"); // fancy CSS animation
  await sleep(260);

  const pick = rollOne();
  const card = buildCard(pick);
  card.classList.add("reveal"); // pop + shimmer + aura
  box.replaceWith(card);

  const prevCount = album.size;
  album.add(pick.id);
  pulls.push({ id: pick.id, ts: Date.now() });
  saveAlbum(); savePulls();

  // If this pull completes the set, start a 10s delay (persisted)
  if (prevCount + 1 === roster.length) {
    window.__peachyCompletionDueAt = Date.now() + 5000;
    localStorage.setItem(STORAGE_KEYS.completeDueAt, String(window.__peachyCompletionDueAt));
    // New completion run (in case user had one before) – allow popup again
    localStorage.setItem(STORAGE_KEYS.completeFiredForRun, "0");
    __firedForRun = "0";

    if (!window.__peachyCompletionTimer) {
      window.__peachyCompletionTimer = setTimeout(()=>{
        window.__peachyCompletionTimer = null;
        checkCompletion(); // respects dueAt & per-run flag
      }, 10000);
    }
  }

  if (settings.confetti && (pick.rarity === "Epic" || pick.rarity === "Legendary")){
    burstConfetti(pick.rarity);
  }

  drawAlbumStats(); // also calls checkCompletion()
}

function rollOne(){
  const w = { ...settings.weights };
  const bucket = {Common:[], Rare:[], Epic:[], Legendary:[]};
  roster.forEach(p => bucket[p.rarity].push(p));

  const rarity = weightedPick([
    ["Common", w.Common],
    ["Rare", w.Rare],
    ["Epic", w.Epic],
    ["Legendary", w.Legendary]
  ]);

  let candidates = bucket[rarity];
  if(!settings.allowDupes){
    const fresh = candidates.filter(c => !album.has(c.id));
    if(fresh.length) candidates = fresh;
  }
  return choice(candidates);
}
function weightedPick(entries){
  const total = entries.reduce((s, [,w])=> s + (w>0? w:0), 0) || 1;
  let r = Math.random()*total;
  for(const [k,w] of entries){
    const ww = w>0? w:0;
    if(r < ww) return k;
    r -= ww;
  }
  return entries[entries.length-1][0];
}
function choice(arr){ return arr[Math.floor(Math.random()*arr.length)] || arr[0]; }

// ---------- Rendering ----------

function buildCard(entry){
  const el = document.createElement("div");
  el.className = `card ${classForRarity(entry.rarity)}`;
  el.innerHTML = `
    <div class="stars">${rarityStars(entry.rarity)}</div>
    <div class="rarity"><span class="badge ${classForRarity(entry.rarity)}">${entry.rarity}</span></div>
    <div class="art" style="background: linear-gradient(135deg, ${entry.color} 0%, rgba(0,0,0,.1) 100%)">
      ${ entry.img ? `<img alt="" src="${entry.img}">` : `<div class="initials" style="color:#fff">${initials(entry.name)}</div>`}
    </div>
    <h3>${escapeHtml(entry.name)}</h3>
    <p>${escapeHtml(entry.tagline || "Friend Card")}</p>
    <div class="actions">
      <button class="btn small outline" data-act="pin">Pin</button>
      <button class="btn small" data-act="download">Save</button>
    </div>
  `;
  el.querySelector('[data-act="download"]').addEventListener("click", () => saveCardAsImage(entry));
  el.querySelector('[data-act="pin"]').addEventListener("click", () => pinToAlbum(entry));
  return el;
}

function renderAlbum(){
  dom.albumGrid.innerHTML = "";
  const collected = Array.from(album).map(id => roster.find(e => e.id===id)).filter(Boolean);
  if(!collected.length){
    const empty = document.createElement("p");
    empty.className = "small muted";
    empty.textContent = "No cards discovered yet. Open some boxes!";
    dom.albumGrid.appendChild(empty);
    return;
  }
  const order = {Legendary:3, Epic:2, Rare:1, Common:0};
  collected.sort((a,b)=> (order[b.rarity]-order[a.rarity]) || a.name.localeCompare(b.name));

  collected.forEach(entry => {
    const card = document.createElement("div");
    card.className = `card ${classForRarity(entry.rarity)}`;
    card.innerHTML = `
      <div class="stars">${rarityStars(entry.rarity)}</div>
      <div class="rarity"><span class="badge ${classForRarity(entry.rarity)}">${entry.rarity}</span></div>
      <div class="art" style="background: linear-gradient(135deg, ${entry.color} 0%, rgba(0,0,0,.1) 100%)">
        ${ entry.img ? `<img alt="" src="${entry.img}">` : `<div class="initials" style="color:#fff">${initials(entry.name)}</div>`}
      </div>
      <h3>${escapeHtml(entry.name)}</h3>
      <p>${escapeHtml(entry.tagline || "Friend Card")}</p>
      <p class="small muted">Collected ✓</p>
    `;
    dom.albumGrid.appendChild(card);
  });
}

function drawAlbumStats(){
  const got = album.size;
  const total = roster.length;
  dom.albumStats.textContent = `${got}/${total} unique collected`;
  renderAlbum();
  checkCompletion(); // safe: respects per-run and dueAt
}

// ---------- Share / Save / Pin ----------

async function sharePulls(){
  const counts = tallyPulls();
  const lines = Object.entries(counts).map(([rarity, n]) => `${rarity}: ${n}`).join(", ");
  const uniques = `${album.size}/${roster.length} unique`;
  const text = `Peachy’s Birthday Gacha pulls → ${lines} | ${uniques} 🎉`;
  try{
    if(navigator.share){ await navigator.share({ title:"Peachy Gacha", text }); toast("Shared!"); }
    else{ await navigator.clipboard.writeText(text); toast("Copied summary to clipboard!"); }
  }catch(e){ console.warn(e); toast("Could not share."); }
}
function tallyPulls(){
  const counts = { Common:0, Rare:0, Epic:0, Legendary:0 };
  for(const p of pulls){
    const r = roster.find(x => x.id===p.id)?.rarity || "Common";
    counts[r] = (counts[r]||0)+1;
  }
  return counts;
}
function pinToAlbum(entry){ album.add(entry.id); saveAlbum(); drawAlbumStats(); toast(`${entry.name} pinned to album.`); }

function saveCardAsImage(entry){
  const w = 640, h = 900;
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${entry.color}"/>
        <stop offset="1" stop-color="#121330"/>
      </linearGradient>
      <style>
        .title{font: 700 48px 'Inter', system-ui}
        .tag{font: 400 26px 'Inter', system-ui; fill:#e4e7ff}
        .rar{font: 700 20px 'Inter', system-ui; fill:#e4e7ff}
      </style>
    </defs>
    <rect width="100%" height="100%" fill="#0f1020"/>
    <rect x="40" y="40" width="${w-80}" height="${h-80}" rx="28" fill="#191c3b" stroke="rgba(255,255,255,.15)"/>
    <rect x="60" y="80" width="${w-120}" height="520" rx="18" fill="url(#g)"/>
    <text x="60" y="670" class="rar">${entry.rarity} ${rarityStars(entry.rarity)}</text>
    <text x="60" y="720" class="title" fill="#ffffff">${escapeXml(entry.name)}</text>
    <text x="60" y="760" class="tag">${escapeXml(entry.tagline || "Friend Card")}</text>
    <text x="${w-60}" y="${h-60}" text-anchor="end" class="tag" fill="#a9add6">Peachy Gacha</text>
  </svg>
  `.trim();
  const blob = new Blob([svg], {type:"image/svg+xml"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${slug(entry.name)}_${entry.rarity}.svg`; a.click();
  setTimeout(()=> URL.revokeObjectURL(url), 3000);
}

// ---------- Confetti ----------

const confetti = (()=>{
  const canvas = dom.confettiCanvas;
  const ctx = canvas.getContext("2d");
  let w=0, h=0, parts=[], running=false, rafId=null;

  function resize(){ w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; }
  window.addEventListener("resize", resize); resize();

  function spawnBurst(color){
    const n = 120;
    for(let i=0;i<n;i++){
      parts.push({
        x: w/2 + (Math.random()*120-60),
        y: h/3,
        vx: (Math.random()-0.5)*6,
        vy: -Math.random()*8-4,
        g: 0.25 + Math.random()*0.15,
        size: Math.random()*6+3,
        rot: Math.random()*Math.PI,
        vr: (Math.random()-0.5)*0.25,
        color
      });
    }
    start();
  }
  function start(){ if(running) return; running = true; loop(); setTimeout(()=> stop(), 1800); }
  function stop(){ running = false; }
  function loop(){
    ctx.clearRect(0,0,w,h);
    parts = parts.filter(p => p.y < h+50);
    for(const p of parts){
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size);
      ctx.restore();
    }
    if(running || parts.length){ rafId = requestAnimationFrame(loop); }
    else if(rafId){ cancelAnimationFrame(rafId); rafId = null; }
  }
  return { spawnBurst };
})();
function burstConfetti(rarity){
  const color = rarity==="Legendary" ? "#FFD166" : rarity==="Epic" ? "#B388FF" : "#4CC9F0";
  confetti.spawnBurst(color);
}

// ---------- Settings / Completion / Toast ----------

function openSettings(){ dom.settingsPanel.classList.remove("hidden"); }
function closeSettings(){ dom.settingsPanel.classList.add("hidden"); }

function renderRosterJson(){ dom.rosterJson.value = JSON.stringify(roster, null, 2); }
function saveRosterJson(){
  try{
    const parsed = JSON.parse(dom.rosterJson.value);
    if(!Array.isArray(parsed) || !parsed.length) throw new Error("Roster must be a non-empty array.");
    saveRoster(parsed); drawAlbumStats(); closeSettings(); toast("Roster saved!");
  }catch(e){ alert("Invalid JSON: " + e.message); }
}
function saveSettingsFromPanel(){
  const data = {
    allowDupes: dom.allowDupes.checked,
    confetti: dom.confettiToggle.checked,
    weights: {
      Common: Number(dom.wCommon.value)||0,
      Rare: Number(dom.wRare.value)||0,
      Epic: Number(dom.wEpic.value)||0,
      Legendary: Number(dom.wLegendary.value)||0
    },
    completionMsg: dom.completionMsg.value || defaultSettings.completionMsg,
    completionFrom: dom.completionFrom.value || defaultSettings.completionFrom
  };
  saveSettings(data); toast("Settings updated.");
}

function resetProgress(){
  if(!confirm("Reset album & pulls?")) return;
  album = new Set(); pulls = []; saveAlbum(); savePulls();

  // New run: increment run id, clear fired flag
  __runId += 1;
  localStorage.setItem(STORAGE_KEYS.completeRunId, String(__runId));
  localStorage.setItem(STORAGE_KEYS.completeFiredForRun, "0");
  __firedForRun = "0";

  // Clear completion timers + due time (persisted)
  if (window.__peachyCompletionTimer) clearTimeout(window.__peachyCompletionTimer);
  window.__peachyCompletionTimer = null;
  window.__peachyCompletionDueAt = 0;
  localStorage.removeItem(STORAGE_KEYS.completeDueAt);

  drawAlbumStats(); toast("Progress reset.");
}

// Show popup after 10s, every run; survives reloads; no duplicates in same run.
function checkCompletion(){
  const got = album.size, total = roster.length;

  // Not complete: clear any queued timer intent
  if (got < total){
    if (window.__peachyCompletionTimer){
      clearTimeout(window.__peachyCompletionTimer);
      window.__peachyCompletionTimer = null;
    }
    return;
  }

  // Complete: if we're still waiting for due time, schedule/check again
  if (window.__peachyCompletionDueAt && Date.now() < window.__peachyCompletionDueAt) {
    if (!window.__peachyCompletionTimer){
      window.__peachyCompletionTimer = setTimeout(()=>{
        window.__peachyCompletionTimer = null;
        checkCompletion();
      }, Math.max(0, window.__peachyCompletionDueAt - Date.now()));
    }
    return;
  }

  // If a timer is queued, let it handle showing
  if (window.__peachyCompletionTimer) return;

  // Avoid duplicate popup within the same run
  if (__firedForRun === "1") return;

  // SHOW MODAL
  const msg = settings.completionMsg || defaultSettings.completionMsg;
  const from = settings.completionFrom || "";
  dom.completeContent.innerHTML = `
    <div class="msg">${escapeHtml(msg).replace(/\n/g,"<br>")}</div>
    ${ from ? `<div class="from">${escapeHtml(from)}</div>` : "" }
    <div style="margin-top:10px; display:flex; gap:8px; justify-content:flex-end">
      <button class="btn" id="closeComplete2">Close</button>
    </div>
  `;
  dom.completeModal.classList.remove("hidden");
  document.getElementById("closeComplete2").addEventListener("click", ()=> dom.completeModal.classList.add("hidden"));
  burstConfetti("Legendary");

  // Mark as fired for this run, clear dueAt
  __firedForRun = "1";
  localStorage.setItem(STORAGE_KEYS.completeFiredForRun, "1");
  window.__peachyCompletionDueAt = 0;
  localStorage.removeItem(STORAGE_KEYS.completeDueAt);
}

let toastId=0;
function toast(msg){
  const el = document.createElement("div");
  el.id = `t${++toastId}`;
  Object.assign(el.style, {
    position:"fixed", left:"50%", transform:"translateX(-50%)",
    bottom:"24px", padding:"10px 14px", background:"rgba(20,22,43,.95)",
    color:"#e8eaff", border:"1px solid rgba(255,255,255,.12)", borderRadius:"10px",
    boxShadow:"0 10px 30px rgba(0,0,0,.3)", zIndex:200, fontSize:"14px"
  });
  el.textContent = msg; document.body.appendChild(el);
  setTimeout(()=>{ el.style.transition="all .3s ease"; el.style.opacity="0"; el.style.transform="translateX(-50%) translateY(6px)"; setTimeout(()=> el.remove(), 350); }, 1600);
}
