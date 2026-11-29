"use strict";
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const TOKEN = location.hash.slice(1);
const SUBVIEW = new URLSearchParams(location.search).get("view"); const SUB = !!SUBVIEW;
const NATIVE = () => !!(window.pywebview && window.pywebview.api);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtGB = (b) => (b / 1e9).toFixed(1).replace(".", ",") + " GB";
const de = (n, d = 1) => Number(n).toFixed(d).replace(".", ",");
let S = { cfg: {}, st: null, online: false, logged: null, models: null, ext: null, chats: [], cur: null, busy: false, ctrl: null, pv: [], pvIdx: 0, pvMode: "view" };

async function api(path, body, opts = {}) {
  const r = await fetch(path, { method: body === undefined ? "GET" : "POST", headers: { "X-Token": TOKEN, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), signal: opts.signal });
  if (opts.raw) return r;
  let d = {};
  try { d = await r.json(); } catch (e) { /* leer */ }
  if (r.status === 401 && path.startsWith("/mini/")) { S.logged = false; showGate(); }
  if (!r.ok || d.ok === false) { const e = new Error(d.error || ("Fehler " + r.status)); e.offline = d.offline; throw e; }
  return d;
}
const mini = (p, b, o) => api("/mini" + p, b, o);
const local = (p, b) => api("/local" + p, b);
function toast(t, ms = 2600) { const e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(e._t); e._t = setTimeout(() => (e.hidden = true), ms); }
async function saveCfg(patch) { Object.assign(S.cfg, patch); try { await local("/config", patch); } catch (e) { /* egal */ } }

// ---------------------------------------------------------------- Start / Abschied
const THEMES = [["himmel", "tag", "Himmel", "Blau · Weiß"], ["sonne", "wellen", "Sonne", "Orange · Weiß"], ["minze", "studio", "Minze", "Grün · Weiß"], ["lavendel", "club", "Lavendel", "Lila · Weiß"], ["nacht", "", "Nacht", "Dunkel · Blau"]];
function applyTheme(t) { const th = THEMES.find((x) => x[0] === t) || THEMES[0]; document.body.dataset.theme = th[0]; document.body.dataset.skin = th[1]; renderThemes(); drawAll(); }
function leave() { $("#splash").classList.add("leave"); }
function replay() { const s = $("#splash"); const n = s.cloneNode(true); n.classList.remove("leave"); n.onclick = leave; s.replaceWith(n); setTimeout(leave, 3400); }
let byeRunning = false;
function playBye() {
  if (byeRunning) return; byeRunning = true;
  const done = () => { if (NATIVE()) window.pywebview.api.quit(); else { byeRunning = false; } };
  if (S.cfg.anim_end === false) return done();
  const g = $("#goodbye"); g.hidden = false; requestAnimationFrame(() => g.classList.add("show"));
  setTimeout(() => g.classList.add("closing"), 2600);
  setTimeout(() => { if (NATIVE()) done(); else { g.classList.remove("show", "closing"); g.hidden = true; byeRunning = false; } }, 4300);
}
window.playBye = playBye;
$("#goodbye").onclick = null;
$("#goodbye .sp-skip").textContent = "";

// ---------------------------------------------------------------- Navigation
const TITLES = { cockpit: "Cockpit", models: "Modelle", ext: "Erweiterungen", tokens: "Token-Rechner", music: "Musik" };
function go(v) {
  $$(".side .snav[data-go]").forEach((x) => x.classList.toggle("on", x.dataset.go === v));
  $$(".view").forEach((e) => e.classList.toggle("on", e.id === "v-" + v));
  $("#barTitle").textContent = v === "chat" ? (curChat()?.title || "Neuer Chat") : TITLES[v];
  if (v === "models") loadModels(); if (v === "ext") loadExt(); if (v === "cockpit") { loadHistory(); loadUpdates(true); } if (v === "tokens") renderCmp(); if (v === "music") { if (!S.cfg.mu_guide) setTimeout(() => { if (!$("#muGuide").open) $("#muGuide").showModal(); }, 300); } if (v === "music") { let le = ""; try { le = localStorage.getItem("bks-mu-eng") || ""; } catch (e) { /* */ } if (le === "ace" || le === "yue") muOpen(le); else { $("#muStudio").hidden = true; $("#muLanding").hidden = false; loadMusic(); } }
  requestAnimationFrame(drawAll);
}
$$("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
$("#collBtn").onclick = () => { $("#app").classList.toggle("collapsed"); saveCfg({ sidebar: $("#app").classList.contains("collapsed") ? "closed" : "open" }); };

// ---------------------------------------------------------------- Status
let lastSt = 0;
async function poll() {
  try {
    const d = await local("/state");
    S.gpuReady = d.gpu_ready; S.imgFiles = d.img_files; S.fluxReady = d.flux_ready; S.zimgReady = d.zimage_ready; S.gjob = d.gjob; renderGpu();
    S.appUpd = d.app_update || S.appUpd; updBanner();
    S.cfg = d.config; S.st = d.status && d.status.ok ? d.status : S.st; S.online = d.online; S.logged = d.logged_in; S.waking = d.waking; S.events = d.events; S.gpus = d.gpus; S.fast = d.fast; S.music_ready = d.music_ready; S.yue_ready = d.yue_ready; S.ver = d.version; S.appVer = d.app_version; S.appUpd = d.app_update || {};
    if (d.online && d.logged_in === false) showGate(d.needs_password ? "setup" : "login");
    else if (!d.online && !S.st) showGate("offline");
    else hideGate();
    renderStatus();
  } catch (e) { /* lokaler Server weg */ }
}
function renderStatus() {
  const st = S.st || {}, on = S.online, ll = st.llama || {};
  const cpu = Math.round(st.cpu || 0), mem = st.mem_total ? st.mem_used / st.mem_total * 100 : 0;
  const stateTxt = !on ? (S.waking ? "Mini-PC wird geweckt …" : "Mini-PC schläft") : "Mini-PC wach";
  $("#hdDot").classList.toggle("sleep", !on); $("#sdDot").classList.toggle("sleep", !on);
  $("#hdState").textContent = on ? "Mini-PC wach · " + (st.ip || S.cfg.host) : stateTxt;
  $("#sdState").textContent = stateTxt;
  $("#sdSub").textContent = on ? "Prozessor " + cpu + " % · " + (st.temp ? Math.round(st.temp) + " °C" : "KI: " + (ll.state || "–")) : "weckt sich beim Schreiben";
  $("#sleepBtn span").textContent = on ? "Schlafen" : "Aufwecken";
  $("#app").classList.toggle("offline", !on);
  // Cockpit
  $("#orb").classList.toggle("sleep", !on); $("#orbTxt").textContent = on ? cpu + "%" : "Zz";
  $("#pcState").textContent = on ? "Wach" : (S.waking ? "Wird geweckt" : "Schläft");
  $("#pcSub").textContent = on ? (st.sleep_enabled ? "Schläft nach " + st.sleep_minutes + " Min. ohne Nutzung" : "Ruhezustand ist aus") : "Aufwecken per Wake-on-LAN";
  $("#cpuName").textContent = (st.cpu_name || "–") + (st.cpu_cores ? " · " + (st.cpu_cores / 2) + " Kerne" : "") + (st.mem_total ? " · " + Math.round(st.mem_total / 1.073741824e9) + " GB" : "");
  $("#kvHost2").textContent = st.host || S.cfg.host || ""; $("#kvVer").textContent = (st.version || "–") + (S.updLatest ? " → " + S.updLatest : " · aktuell");
  const net = st.net || {}; const mb = (v) => de(Math.round((v || 0) / 1e5) / 10) + " MB/s";
  $("#nRx").textContent = mb(net.rx); $("#nTx").textContent = mb(net.tx); $("#nDay").textContent = fmtGB(net.today || 0);
  $("#netIf").textContent = (net.iface || "LAN") + (net.speed && +net.speed > 0 ? " · " + (+net.speed >= 1000 ? +net.speed / 1000 + " Gbit/s" : net.speed + " Mbit/s") : "");
  $("#tNet").textContent = mb((net.rx || 0) + (net.tx || 0)); $("#tNetSub").textContent = "↓ " + mb(net.rx).replace(" MB/s", "") + " · ↑ " + mb(net.tx);
  const tc = st.temp || 0; $("#tdTmp").style.background = tc >= 85 ? "#c42b1c" : tc >= 70 ? "#ea6a0c" : tc >= 55 ? "#d4a106" : "#0f8a55";
  const sens = st.sensors || []; const sel = $("#sensorSel");
  if (sens.length && document.activeElement !== sel) { const cur = st.temp_sensor || ""; sel.innerHTML = `<option value="">Automatisch (Prozessor-Kerne)</option>` + sens.map((x) => `<option value="${esc(x.id)}" ${x.id === cur ? "selected" : ""}>${esc(x.name)} – ${x.value} °C</option>`).join(""); }
  $("#tTmpSub").textContent = (sens.find((x) => x.id === st.temp_sensor) || {}).name || "Sensor: Prozessor";
  if (!S.models && on && !S.modelsLoading) { S.modelsLoading = true; loadModels(true).finally(() => { S.modelsLoading = false; }); }
  $("#kvHost").textContent = st.host || S.cfg.host || "–"; $("#kvIp").textContent = st.ip || S.cfg.ip || "–"; $("#kvMac").textContent = (st.mac || S.cfg.mac || "–").toUpperCase();
  $("#kvUp").textContent = st.uptime ? Math.floor(st.uptime / 3600) + " Std. " + Math.floor(st.uptime % 3600 / 60) + " Min." : "–";
  $("#kvDisk").textContent = st.disk_total ? fmtGB(st.disk_total - st.disk_used) + " von " + fmtGB(st.disk_total) : "–";
  if (on) {
    $("#tCpu").textContent = cpu + " %"; $("#tRam").textContent = fmtGB(st.mem_used || 0); $("#tRamSub").textContent = "von " + fmtGB(st.mem_total || 0) + " (" + Math.round(mem) + " %)";
    $("#tTmp").textContent = st.temp ? Math.round(st.temp) + " °C" : "–"; $("#tTps").textContent = ll.tps ? de(ll.tps) : "–";
    $("#tCpuSub").textContent = "KI: " + (ll.state || "–"); $("#watt").textContent = Math.round(15 + cpu * .45) + " W";
  }
  const job = st.job || {};
  const gj = S.gjob || {};
  if (!job.running && gj.running) {      // Aufgabe läuft auf der Grafikkarte dieses PCs
    $("#jobName").textContent = "Auf deiner Grafikkarte: " + (gj.name || "Aufgabe"); $("#jobPct").textContent = (gj.percent || 0) + " %"; $("#jobText").textContent = gj.text || "";
    $("#jobSub").textContent = "1 läuft (dieser PC) ›"; blocks($("#jobBlocks"), gj.percent || 0); S.job = job;
  } else {
    $("#jobName").textContent = job.running ? job.name : (job.error ? "Fehler: " + job.name : "Gerade läuft nichts");
    $("#jobPct").textContent = job.running ? job.percent + " %" : ""; $("#jobText").textContent = job.running ? job.text || "" : job.error || "";
  }
  const qn = (job.queue || []).length; S.job = job;
  if (job.running || !gj.running) { $("#jobSub").textContent = (job.running ? "1 läuft" : "nichts läuft") + (qn ? " · " + qn + " warten" : "") + " ›"; blocks($("#jobBlocks"), job.running ? job.percent : 0); }
  $("#jobMore").innerHTML = qn ? `+ ${qn} wartende Aufgabe${qn > 1 ? "n" : ""} – <u>Warteschlange öffnen</u>` : (job.history && job.history.length ? "<u>Erledigte Aufgaben ansehen</u>" : "");
  if ($("#qDlg").open) renderQueue();
  $("#sleepInfo").textContent = !on ? "Der Mini-PC schläft. Er wacht auf, sobald du etwas schreibst oder auf „Aufwecken“ klickst." : (st.sleep_blockers && st.sleep_blockers.length ? "Schläft gerade nicht, weil: " + st.sleep_blockers.join(", ") : (st.sleep_enabled ? "Schläft nach " + st.sleep_minutes + " Min. ohne Nutzung (" + Math.floor((st.idle_seconds || 0) / 60) + " Min. Leerlauf)." : "Ruhezustand ist ausgeschaltet."));
  $("#events").innerHTML = (S.events || []).slice(0, 8).map((e) => `<li class="${e.kind === "ok" ? "ok" : e.kind === "sleep" ? "sl" : ""}"><time>${new Date(e.t * 1000).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}</time>${esc(e.text)}</li>`).join("");
  renderActive(); renderPicker(false); drawSide();
  if (Date.now() - lastSt > 10000 && $("#v-cockpit").classList.contains("on")) { lastSt = Date.now(); loadHistory(); }
}
function blocks(el, p) { el.innerHTML = Array.from({ length: 20 }, (_, i) => `<i class="${i < Math.round(p / 5) ? "on" : ""}"></i>`).join(""); }

// ---------------------------------------------------------------- Kurven
const css = (n) => getComputedStyle(document.body).getPropertyValue(n).trim();
function hex(c) { if (c.startsWith("#")) return c.length === 4 ? "#" + [...c.slice(1)].map((x) => x + x).join("") : c; return "#888888"; }
function fit(c) { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; if (!r.width) return null; c.width = r.width * d; c.height = r.height * d; const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); return [g, r.width, r.height]; }
function line(g, w, h, arr, col, max, fill) {
  if (arr.length < 2) return; g.beginPath();
  arr.forEach((v, i) => { const x = i / (arr.length - 1) * w, y = h - (Math.min(v, max) / max) * (h - 14) - 6; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = col; g.lineWidth = 2.2; g.lineJoin = "round"; g.stroke();
  if (fill) { g.lineTo(w, h); g.lineTo(0, h); g.closePath(); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, col + "55"); gr.addColorStop(1, col + "00"); g.fillStyle = gr; g.fill(); }
}
let HIST = [], RANGE = 60; const show = [1, 1, 1, 1, 1];
async function loadHistory() { try { HIST = (await local("/history?s=" + RANGE)).points || []; } catch (e) { HIST = []; } drawChart(); }
$$("#range button").forEach((b) => b.onclick = () => { $$("#range button").forEach((x) => x.classList.toggle("on", x === b)); RANGE = +b.dataset.r; loadHistory(); });
$$("#legend input").forEach((i) => i.onchange = () => { show[i.dataset.s] = i.checked ? 1 : 0; drawChart(); });
function drawChart() {
  const c = $("#chart"); const f = fit(c); if (!f) return; const [g, w, h] = f; g.clearRect(0, 0, w, h);
  $("#chartEmpty").hidden = HIST.length > 1;
  g.strokeStyle = css("--line"); g.lineWidth = 1; g.setLineDash([4, 6]); for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, h * i / 4); g.lineTo(w, h * i / 4); g.stroke(); } g.setLineDash([]);
  const cols = [hex(css("--a")), hex(css("--b")), hex(css("--warn")), hex(css("--ok"))];
  [0, 1, 2, 3].forEach((k) => show[k] && line(g, w, h, HIST.map((p) => k === 3 ? p[4] * 4 : p[k + 1]), k === 2 ? "#e0533f" : cols[k], 100, k === 0));
  if (show[4]) { const nm = Math.max(1, ...HIST.map((p) => (p[5] || 0) + (p[6] || 0))); line(g, w, h, HIST.map((p) => ((p[5] || 0) + (p[6] || 0)) / nm * 60), "#7c3aed", 100, false); }
  drawNet();
}
function drawNet() {
  const c = $("#cNet"); if (!c) return; const f = fit(c); if (!f) return; const [g, w, h] = f; g.clearRect(0, 0, w, h);
  const pts = HIST.slice(-200); const m = Math.max(0.5, ...pts.map((p) => Math.max(p[5] || 0, p[6] || 0)));
  g.strokeStyle = css("--line"); g.setLineDash([4, 6]); for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(0, h * i / 3); g.lineTo(w, h * i / 3); g.stroke(); } g.setLineDash([]);
  line(g, w, h, pts.map((p) => (p[5] || 0) / m * 100), "#7c3aed", 100, true); line(g, w, h, pts.map((p) => (p[6] || 0) / m * 100), "#38a5f5", 100, false);
}
function drawSide() { const c = $("#sdSpark"); const f = fit(c); if (!f) return; const [g, w, h] = f; g.clearRect(0, 0, w, h); line(g, w, h, HIST.slice(-60).map((p) => p[1]), hex(css("--a")), 100, true); }
setInterval(async () => { if (!$("#v-cockpit").classList.contains("on")) { try { HIST = (await local("/history?s=180")).points || []; } catch (e) { /* */ } drawSide(); } }, 6000);
function drawAll() { drawChart(); drawSide(); if ($("#v-tokens").classList.contains("on")) renderCmp(); }
addEventListener("resize", drawAll);


// Bestätigung im eigenen Design (statt Browser-Fenster „127.0.0.1 enthält …“)
function ask(text, ok = "OK", danger = false) {
  return new Promise((res) => {
    let d = document.getElementById("askDlg");
    if (!d) {
      d = document.createElement("div"); d.id = "askDlg";
      d.innerHTML = '<div class="ask-box"><div class="ask-ic">?</div><div class="ask-t"></div><div class="ask-b"><button class="btn ask-no">Abbrechen</button><button class="btn pri ask-ok"></button></div></div>';
      const st = document.createElement("style");
      st.textContent = '#askDlg{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(15,30,60,.28);backdrop-filter:blur(3px);animation:askIn .15s}#askDlg[hidden]{display:none}@keyframes askIn{from{opacity:0}}#askDlg .ask-box{background:var(--card,#fff);color:var(--ink,#0f1e3c);border-radius:16px;padding:20px 20px 16px;width:min(340px,88vw);box-shadow:0 20px 50px rgba(15,35,70,.25);text-align:center}#askDlg .ask-ic{width:42px;height:42px;margin:0 auto 10px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;color:#fff;background:linear-gradient(135deg,var(--a,#0067c0),var(--b,#38a5f5))}#askDlg.danger .ask-ic{background:linear-gradient(135deg,#c42b1c,#ef4444)}#askDlg .ask-t{font-size:15px;line-height:1.45;margin-bottom:16px}#askDlg .ask-b{display:flex;gap:8px}#askDlg .ask-b .btn{flex:1;justify-content:center}#askDlg.danger .ask-ok{background:#c42b1c;border-color:#c42b1c;color:#fff}';
      st.textContent += '#askDlg{border:0;padding:0;margin:0;width:100vw;height:100vh;max-width:none;max-height:none;overflow:visible;color:inherit}';
      d.setAttribute('popover', 'manual'); document.head.appendChild(st); document.body.appendChild(d);
    }
    d.querySelector(".ask-t").textContent = text; d.querySelector(".ask-ok").textContent = ok;
    d.classList.toggle("danger", danger); d.hidden = false; (document.querySelector("dialog[open]") || document.body).appendChild(d); try { d.showPopover(); } catch (e) { /* ältere Engine */ }
    const done = (v) => { try { d.hidePopover(); } catch (e) { /* */ } d.hidden = true; document.removeEventListener("keydown", key); res(v); };
    const key = (e) => { if (e.key === "Escape") done(false); if (e.key === "Enter") done(true); };
    document.addEventListener("keydown", key);
    d.querySelector(".ask-ok").onclick = () => done(true); d.querySelector(".ask-no").onclick = () => done(false);
    d.onclick = (e) => { if (e.target === d) done(false); };
    d.querySelector(".ask-ok").focus();
  });
}

// ---------------------------------------------------------------- Mini-PC-Befehle
async function sys(a) {
  if (a === "wake") { await local("/wake", {}); toast("Weck-Signal gesendet – der Mini-PC braucht ca. 10–20 Sekunden."); return; }
  const q = { sleep: "Mini-PC jetzt schlafen legen?", reboot: "Mini-PC neu starten?", shutdown: "Mini-PC herunterfahren? Einschalten geht dann nur per Wake-on-LAN oder am Gerät." }[a];
  if (!(await ask(q, { sleep: "Schlafen legen", reboot: "Neu starten", shutdown: "Herunterfahren" }[a], a !== "sleep"))) return;
  try { await mini("/api/system/" + a, {}); toast("Befehl gesendet."); } catch (e) { toast(e.message); }
}
$$("[data-sys]").forEach((b) => b.onclick = () => sys(b.dataset.sys));
$("#sleepBtn").onclick = () => sys(S.online ? "sleep" : "wake");

// ---------------------------------------------------------------- Anmelden
let gateMode = null;
function showGate(mode = "login") {
  if (gateMode === mode && !$("#gate").hidden) return; gateMode = mode; $("#gate").hidden = false;
  const off = mode === "offline", host = mode === "host";
  $("#gateTitle").textContent = off ? "Mini-PC nicht erreichbar" : host ? "Mini-PC verbinden" : mode === "setup" ? "Passwort festlegen" : "Anmelden";
  $("#gateText").textContent = off ? "Er schläft wahrscheinlich. Ich kann ihn aufwecken – oder gib einen anderen Namen bzw. die IP ein." : host ? "Name oder IP-Adresse des Mini-PCs im Heimnetz." : mode === "setup" ? "Lege das Passwort für dein Studio fest (mind. 8 Zeichen)." : "Gib dein Passwort ein – das gleiche wie im Installer. Danach bleibst du dauerhaft angemeldet.";
  $("#gatePwRow").hidden = off || host; $("#gateHostRow").hidden = !host; $("#gateWake").hidden = !off; $("#gateBtn").hidden = off;
  $("#gateBtn").textContent = host ? "Verbinden" : mode === "setup" ? "Festlegen" : "Anmelden"; $("#gateErr").textContent = "";
  $("#gateHost").value = S.cfg.host || ""; setTimeout(() => (host ? $("#gateHost") : $("#gatePw")).focus(), 50);
}
function hideGate() { if (gateMode === "host") return; $("#gate").hidden = true; gateMode = null; }
$("#gateHostBtn").onclick = () => showGate("host");
$("#changeHost").onclick = () => { $("#setDlg").close(); showGate("host"); };
$("#gateWake").onclick = async () => { await local("/wake", {}); $("#gateText").textContent = "Weck-Signal gesendet – einen Moment …"; };
$("#gateForm").onsubmit = async (e) => {
  e.preventDefault(); $("#gateErr").textContent = "";
  try {
    if (gateMode === "host") { await saveCfg({ host: $("#gateHost").value.trim(), ip: "" }); gateMode = null; $("#gate").hidden = true; toast("Verbinde mit " + S.cfg.host + " …"); return poll(); }
    await mini(gateMode === "setup" ? "/api/setup" : "/api/login", { password: $("#gatePw").value, remember: true });
    $("#gatePw").value = ""; $("#gate").hidden = true; gateMode = null; S.logged = true; toast("Angemeldet – du bleibst auf diesem PC dauerhaft angemeldet."); poll(); loadModels();
  } catch (err) { $("#gateErr").textContent = err.message; }
};

// ---------------------------------------------------------------- Chats
const uid = () => Math.random().toString(36).slice(2, 10);
const curChat = () => S.chats.find((c) => c.id === S.cur);
let saveT;
function saveChats() { clearTimeout(saveT); saveT = setTimeout(() => local("/chats", { chats: S.chats.map((c) => ({ ...c, messages: c.messages.map(({ streaming, ...m }) => m) })) }).catch(() => {}), 600); }
function renderRecent() {
  const q = $("#chatSearch").value.trim().toLowerCase();
  const list = S.chats.filter((c) => !q || c.title.toLowerCase().includes(q) || c.messages.some((m) => (m.content || "").toLowerCase().includes(q)));
  $("#recent").innerHTML = list.slice(0, 60).map((c) => `<div class="citem ${c.id === S.cur ? "on" : ""}" data-id="${c.id}"><span>${esc(c.title)}</span><button class="del" title="Löschen">✕</button></div>`).join("") || `<div class="muted" style="font-size:12.5px;padding:6px 10px">${q ? "Nichts gefunden" : "Noch keine Chats"}</div>`;
  $$("#recent .citem").forEach((el) => {
    el.onclick = async (e) => { if (e.target.classList.contains("del")) { if (await ask("Chat löschen?", "Löschen", true)) { S.chats = S.chats.filter((c) => c.id !== el.dataset.id); if (S.cur === el.dataset.id) S.cur = null; saveChats(); renderRecent(); renderChat(); } return; } S.cur = el.dataset.id; go("chat"); renderChat(); renderRecent(); };
  });
}
$("#chatSearch").oninput = renderRecent;
function newChat() { if (S.busy) stopGen(); S.cur = null; closePreview(); go("chat"); renderChat(); renderRecent(); $("#input").focus(); }
$("#newChat").onclick = newChat;
addEventListener("keydown", (e) => { if (e.ctrlKey && e.key.toLowerCase() === "n") { e.preventDefault(); newChat(); } if (e.ctrlKey && e.key.toLowerCase() === "k") { e.preventDefault(); $("#chatSearch").focus(); } });

// ---------------------------------------------------------------- Markdown
function md(src, live) {
  const blocksOut = []; let s = String(src || "");
  s = s.replace(/```([\w+#.-]*)[^\n]*\n([\s\S]*?)(```|$)/g, (m, lang, code, end) => { blocksOut.push({ lang: lang || "", code: code.replace(/\n$/, ""), open: end !== "```" }); return "\u0000" + (blocksOut.length - 1) + "\u0000"; });
  const inline = (t) => esc(t).replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img class="gen" src="$2" alt="$1">').replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<i>$2</i>").replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const lines = s.split("\n"); let out = "", list = null, para = [];
  const flushP = () => { if (para.length) { out += "<p>" + para.map(inline).join("<br>") + "</p>"; para = []; } };
  const flushL = () => { if (list) { out += `<${list.t}>` + list.items.map((i) => "<li>" + inline(i) + "</li>").join("") + `</${list.t}>`; list = null; } };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let m;
    if (/^\u0000\d+\u0000$/.test(l.trim())) { flushP(); flushL(); out += l.trim(); continue; }
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { flushP(); flushL(); out += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`; continue; }
    if (/^\s*([-*_])\1\1+\s*$/.test(l)) { flushP(); flushL(); out += "<hr>"; continue; }
    if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { flushP(); if (!list || list.t !== "ul") { flushL(); list = { t: "ul", items: [] }; } list.items.push(m[1]); continue; }
    if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { flushP(); if (!list || list.t !== "ol") { flushL(); list = { t: "ol", items: [] }; } list.items.push(m[1]); continue; }
    if ((m = l.match(/^>\s?(.*)/))) { flushP(); flushL(); out += "<blockquote>" + inline(m[1]) + "</blockquote>"; continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] || "")) {
      flushP(); flushL(); const row = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      let t = "<table><tr>" + row(l).map((c) => "<th>" + inline(c) + "</th>").join("") + "</tr>"; i += 2;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { t += "<tr>" + row(lines[i]).map((c) => "<td>" + inline(c) + "</td>").join("") + "</tr>"; i++; }
      i--; out += t + "</table>"; continue;
    }
    if (!l.trim()) { flushP(); flushL(); continue; }
    flushL(); para.push(l);
  }
  flushP(); flushL();
  const dlBtn = (u) => `<button class="btn dlzip" data-dl="${u}"><svg class="ico"><use href="#i-file"/></svg>ZIP herunterladen <small>${u.split("/").pop()}</small></button>`;
  out = out.replace(/<code>(\/api\/dl\/[\w.-]+\.zip)<\/code>/g, (m, u) => dlBtn(u)).replace(/(^|[\s>(])(\/api\/dl\/[\w.-]+\.zip)(?![\w.\-"<])/g, (m, a, u) => a + dlBtn(u));
  return out.replace(/\u0000(\d+)\u0000/g, (m, n) => {
    const b = blocksOut[+n]; const isPage = /^(html|svg)$/i.test(b.lang) || /^\s*<!doctype html|^\s*<html|^\s*<svg/i.test(b.code);
    const card = isPage && !b.open && !live ? `<div class="artifact" data-art="${n}"><div class="ic"><svg class="ico" style="width:20px;height:20px;color:var(--a)"><use href="#i-file"/></svg></div><div><b>${/svg/i.test(b.lang) ? "Grafik" : "Webseite"}</b><small>In der Vorschau öffnen</small></div></div>` : "";
    if (!isPage && isProse(b)) return `<div class="plain"><button class="btn sm pcopy" data-copy="${n}" title="Kopieren"><svg class="ico" style="width:13px"><use href="#i-copy"/></svg>Kopieren</button>${esc(b.code.trim())}</div>`;
    return card + `<div class="code"><div class="ch"><span>${esc(b.lang || "Code")}</span><button class="btn sm cbtn" style="height:24px;color:#ddd;background:none" data-copy="${n}"><svg class="ico" style="width:13px"><use href="#i-copy"/></svg>Kopieren</button></div><pre><code>${esc(b.code)}</code></pre></div>`;
  }) + (live ? "" : "");
}
// Text ohne Programmcode (z. B. ein Suno-Stil-Prompt) als umbrechender Kasten statt Code-Box mit „text“
function isProse(b) {
  if (/^(text|txt|plain|plaintext|prompt|markdown|md)?$/i.test(b.lang || "")) { const c = b.code; return !/[{};=<>]|^\s{2,}\S/m.test(c) || !b.lang; }
  return false;
}
function codeBlocks(src) { const r = []; String(src || "").replace(/```([\w+#.-]*)[^\n]*\n([\s\S]*?)```/g, (m, lang, code) => { r.push({ lang, code }); }); return r; }

// ---------------------------------------------------------------- Chat anzeigen
const STEP = { prepare: ["i-brain", "Auftrag verstanden – plane die Schritte"], search: ["i-globe", "Suche im Internet"], generate: ["i-file", "Schreibe die Antwort"], done: ["i-check", "Fertig"] };
function msgHTML(m, idx) {
  if (m.role === "user") return `<div class="m-user">${(m.images || []).map((i) => `<img src="${i}">`).join("")}${(m.files || []).map((f) => `<div class="att"><svg class="ico"><use href="#i-file"/></svg>${esc(f)}</div>`).join("")}${esc(m.display ?? m.content)}</div>`;
  const live = m.streaming;
  // Denken nur bei komplexen Antworten zeigen – zugeklappt, zum Nachschauen
  const simple = !live && (m.thinkSecs || 0) < 4 && (m.think || "").length < 600;
  const think = (m.think && S.cfg.show_think !== false && !(simple && S.cfg.think_simple_hide !== false)) ? `<details class="think"><summary><svg class="spark"><use href="#i-spark"/></svg>${live && !m.content ? "Denkt nach …" : (Math.round(m.thinkSecs || 1) <= 1 ? "Hat 1 Sekunde nachgedacht" : "Hat " + Math.round(m.thinkSecs) + " Sekunden nachgedacht")}${m.effort ? " · Denken: " + LEVEL_DE[m.effort] : ""}<svg class="ico chev"><use href="#i-chev"/></svg></summary><div class="body">${esc(m.think)}</div></details>` : "";
  const steps = (m.steps || []).length ? `<div class="steps">${m.steps.map((s, i) => { const [ic, tx] = STEP[s.k] || ["i-spark", s.t || s.k]; const run = s.k === "tool" ? (live && s.run) : (live && i === m.steps.length - 1 && s.k !== "done"); return `<div class="step ${run ? "run" : ""}"><svg class="ico"${s.k === "done" ? ' style="color:var(--ok)"' : s.err ? ' style="color:var(--bad)"' : ""}><use href="#${run ? "i-loader" : s.k === "tool" ? "i-bug" : ic}"/></svg>${esc(s.t || tx)}${s.em ? `<em>${esc(s.em)}</em>` : ""}</div>`; }).join("")}</div>` : "";
  const err = m.error ? `<div class="err-msg">${esc(m.error)}${m.offline ? "" : ""}<div><button class="btn sm" data-retry="${idx}">Nochmal versuchen</button></div></div>` : "";
  const sources = (m.sources || []).length ? `<div class="muted" style="font-size:12.5px;margin:-4px 0 10px">Quellen: ${m.sources.map((s, i) => `<a href="${esc(s.url)}" target="_blank" rel="noopener" style="color:var(--a)">[${i + 1}] ${esc(s.title || s.url)}</a>`).join(" · ")}</div>` : "";
  const meta = !live && m.content ? `<div class="actions"><button class="btn sm" data-copymsg="${idx}" title="Kopieren"><svg class="ico"><use href="#i-copy"/></svg></button><button class="btn sm" data-regen="${idx}" title="Neu erzeugen"><svg class="ico"><use href="#i-restart"/></svg></button><span class="muted" style="font-size:12px;margin-left:auto;align-self:center">${esc(m.model || "")}${m.tokens ? " · " + m.tokens.toLocaleString("de-DE") + " Tokens" : ""}${m.tps ? " · " + de(m.tps) + " W/s" : ""}</span></div>` : "";
  return `<div class="m-ai" data-i="${idx}"><div class="av"><svg viewBox="0 0 100 100"><use href="#i-b"/></svg></div><div>${think}${steps}<div class="answer ${live && m.content ? "cursor" : ""}">${md(m.content, live)}</div>${sources}${err}${meta}</div></div>`;
}
function renderChat(onlyLast) {
  const c = curChat(); const box = $("#msgs"); const sc = $("#cscroll");
  sc.classList.toggle("has", !!(c && c.messages.length));
  $("#barTitle").textContent = c ? c.title : "Neuer Chat";
  if (!c) { box.innerHTML = ""; return; }
  const near = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 140;
  if (onlyLast && box.lastElementChild) { const i = c.messages.length - 1; const tmp = document.createElement("div"); tmp.innerHTML = msgHTML(c.messages[i], i); const old = box.lastElementChild.querySelector("details.think"); const userOpen = old && old.dataset.user === "1" ? old.open : null; box.lastElementChild.replaceWith(tmp.firstElementChild); const nw = box.lastElementChild.querySelector("details.think"); if (nw && userOpen !== null) { nw.open = userOpen; nw.dataset.user = "1"; } }
  else box.innerHTML = c.messages.map(msgHTML).join("");
  wireMsgs(); if (near || !onlyLast) sc.scrollTop = sc.scrollHeight;
}
function wireMsgs() {
  const c = curChat(); if (!c) return;
  $$("#msgs details.think summary").forEach((sm) => sm.onclick = () => { sm.parentElement.dataset.user = "1"; });
  $$("#msgs [data-copy]").forEach((b) => b.onclick = () => { const art = b.closest(".m-ai"); const m = c.messages[+art.dataset.i]; const bl = codeBlocks(m.content)[+b.dataset.copy]; navigator.clipboard.writeText(bl ? bl.code : ""); toast("Kopiert"); });
  $$("#msgs [data-copymsg]").forEach((b) => b.onclick = () => { navigator.clipboard.writeText(c.messages[+b.dataset.copymsg].content); toast("Kopiert"); });
  // Nochmal/neu erzeugen: war es ein Bild-Auftrag, wieder zum Bildmodell – nicht zur Text-KI („Ich kann kein Bild erstellen“)
  const redo = (i) => {
    if (S.busy) return;
    const u = c.messages[i - 1];
    if (u && u.role === "user" && /^Bild: /.test(u.content || "")) { c.messages.splice(i - 1); renderChat(); return makeImage(u.content.slice(6)); }
    c.messages.splice(i); send(null, true);
  };
  $$("#msgs [data-regen]").forEach((b) => b.onclick = () => redo(+b.dataset.regen));
  $$("#msgs [data-dl]").forEach((b) => b.onclick = async () => { const t = b.innerHTML; b.disabled = true; b.textContent = "Lädt herunter … (kann bei großen Dateien etwas dauern)"; const r = await local("/download", { url: b.dataset.dl }); b.disabled = false; b.innerHTML = t; toast(r && r.ok ? "Gespeichert in Downloads: " + r.file : (r && r.error) || "Download fehlgeschlagen"); });
  $$("#msgs [data-retry]").forEach((b) => b.onclick = () => redo(+b.dataset.retry));
  $$("#msgs [data-art]").forEach((b) => b.onclick = () => { const art = b.closest(".m-ai"); const m = c.messages[+art.dataset.i]; const pages = codeBlocks(m.content).filter((x) => /^(html|svg)$/i.test(x.lang) || /^\s*<!doctype html|^\s*<html|^\s*<svg/i.test(x.code)); openPreview(pages); });
}

// ---------------------------------------------------------------- Vorschau-Fläche
function openPreview(pages) { if (!pages.length) return; S.pv = pages; S.pvIdx = pages.length - 1; $("#cview").classList.add("split"); renderPreview(); }
function closePreview() { $("#cview").classList.remove("split"); }
function renderPreview() {
  const p = S.pv[S.pvIdx]; if (!p) return; const st = $("#pvStage"); st.classList.toggle("phone", S.pvMode === "phone");
  $("#pvTitle").textContent = /svg/i.test(p.lang) || /^\s*<svg/i.test(p.code) ? "grafik.svg" : "seite.html";
  if (S.pvMode === "code") st.innerHTML = `<pre>${esc(p.code)}</pre>`;
  else { st.innerHTML = ""; const f = document.createElement("iframe"); f.setAttribute("sandbox", "allow-scripts"); f.srcdoc = /^\s*<svg/i.test(p.code) ? `<html><body style="margin:0;display:grid;place-items:center;min-height:100vh">${p.code}</body></html>` : p.code; st.appendChild(f); }
  $("#pvVers").innerHTML = S.pv.map((_, i) => `<span class="vchip ${i === S.pvIdx ? "on" : ""}" data-v="${i}">${i + 1}</span>`).join(" ");
  $$("#pvVers .vchip").forEach((v) => v.onclick = () => { S.pvIdx = +v.dataset.v; renderPreview(); });
}
$("#pvClose").onclick = closePreview;
$$("#pvSeg button").forEach((b) => b.onclick = () => { $$("#pvSeg button").forEach((x) => x.classList.toggle("on", x === b)); S.pvMode = b.dataset.pv; renderPreview(); });
$("#pvCopy").onclick = () => { const p = S.pv[S.pvIdx]; if (p) { navigator.clipboard.writeText(p.code); toast("Code kopiert"); } };
$("#pvSave").onclick = () => { const p = S.pv[S.pvIdx]; if (!p) return; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([p.code], { type: "text/html" })); a.download = /svg/i.test(p.lang) ? "grafik.svg" : "seite.html"; a.click(); };

// ---------------------------------------------------------------- KI-Auswahl + Denken
const LEVEL_DE = { auto: "Auto", low: "Niedrig", medium: "Mittel", high: "Hoch" };
const HINT = { auto: "Automatisch – kurze Fragen schnell, schwierige gründlich.", low: "Schnell – antwortet fast sofort, denkt kaum nach.", medium: "Ausgewogen – denkt kurz nach, antwortet zügig.", high: "Gründlich – denkt länger, für schwierige Aufgaben." };
const MODEL_INFO = [[/qwen3\.6/i, "Neu · denkt gründlich · liest Bilder", "medium"], [/inkling/i, "Allrounder · liest Bilder · ⭐ Empfehlung", "medium"], [/coder/i, "Programmieren · am schnellsten", "low"], [/gpt-oss/i, "Denkt gründlich · gut für Recherche", "high"], [/qwen3.?8b/i, "klein und schnell", "low"]];
const info = (name) => MODEL_INFO.find((x) => x[0].test(name || "")) || [null, "", "medium"];
const levelOf = (file, name) => (S.cfg.levels || {})[file] || "auto";
// „Auto“: Denk-Stufe passend zur Frage
function autoLevel(text, hasFiles) {
  const t = String(text || "");
  if (hasFiles || /```|\b(warum|erkl[aä]r|analys|vergleich|plan|beweis|berechne|debug|fehler|optimier|architektur|strategie)/i.test(t) || t.length > 600) return "high";
  if (t.length > 160 || /\b(code|programm|skript|funktion|schreib|übersetz|zusammenfass)/i.test(t)) return "medium";
  return "low";
}
function activeModel() { const ins = (S.models && S.models.installed) || []; return ins.find((m) => m.active) || ins[0] || { file: (S.st && S.st.llama && S.st.llama.model) || "", name: ((S.st && S.st.llama && S.st.llama.model) || "–").replace(/\.gguf$/, "") }; }
let popFile = null;
function renderPicker(full) {
  const a = activeModel(); const name = S.cfg.use_fast && S.st && S.st.helper && S.st.helper.online ? "Schnell-KI" : (a.name || "–").replace(/-Instruct.*|\.gguf$/i, "");
  $("#mName").textContent = name; $("#mLvl").textContent = S.st && S.st.reasoning_levels && !S.st.reasoning_levels.length ? "" : "· " + LEVEL_DE[levelOf(a.file, a.name)];
  if (!full && $("#pop").hidden) return;
  const ins = (S.models && S.models.installed) || [];
  popFile = popFile || a.file;
  $("#modelList").innerHTML = ins.map((m) => `<div class="mrow ${m.file === popFile ? "on" : ""}" data-f="${esc(m.file)}"><b>${esc(m.name.replace(/-Instruct.*/i, ""))} <span class="lv">${LEVEL_DE[levelOf(m.file, m.name)]}</span>${m.active ? ' <span class="lv" style="background:color-mix(in srgb,var(--ok) 20%,transparent);color:var(--ok)">aktiv</span>' : ""}</b><svg class="ico chk"><use href="#i-check"/></svg><small>${esc(info(m.name)[1] || fmtGB(m.size))}</small></div>`).join("") || `<div class="hint">Noch keine KI installiert – siehe „Modelle“.</div>`;
  const pm = ins.find((m) => m.file === popFile) || a;
  $("#popModel").textContent = (pm.name || "–").replace(/-Instruct.*/i, "");
  const lv = levelOf(pm.file, pm.name); $$("#lvlSeg button").forEach((b) => b.classList.toggle("on", b.dataset.l === lv)); $("#lvlHint").textContent = HINT[lv];
  if (S.st && S.st.helper && S.st.helper.online) { $("#modelList").insertAdjacentHTML("afterbegin", `<div class="mrow ${S.cfg.use_fast ? "on" : ""}" id="fastRow"><b>Schnell-KI (Haupt-PC) <span class="lv">Schnell</span></b><small>gpt-oss-20b auf deiner Grafikkarte</small></div>`); $("#fastRow").onclick = () => { saveCfg({ use_fast: true }); renderPicker(true); }; }
  $$("#modelList .mrow:not(#fastRow)").forEach((r) => r.onclick = async () => {
    if (S.cfg.use_fast) saveCfg({ use_fast: false });
    popFile = r.dataset.f; const m = ins.find((x) => x.file === popFile);
    if (m && !m.active) { try { await mini("/api/models/activate", { file: m.file }); ins.forEach((x) => (x.active = x.file === m.file)); toast(m.name + " wird geladen (ca. 20 s) …"); } catch (e) { toast(e.message); } }
    renderPicker(true);
  });
  $$(".tgl[data-tool]").forEach((t) => t.querySelector(".sw").classList.toggle("on", !!(S.cfg.tools || {})[t.dataset.tool]));
}
$("#mpick").onclick = async (e) => { e.stopPropagation(); const p = $("#pop"); p.hidden = !p.hidden; if (!p.hidden) { popFile = activeModel().file; await loadModels(true); renderPicker(true); } };
$("#pop").onclick = (e) => e.stopPropagation(); document.addEventListener("click", () => ($("#pop").hidden = true));
$$("#lvlSeg button").forEach((b) => b.onclick = () => { const levels = { ...(S.cfg.levels || {}), [popFile]: b.dataset.l }; saveCfg({ levels }); renderPicker(true); renderKiLevels(); });
$$(".tgl[data-tool]").forEach((t) => t.onclick = () => { const tools = { ...(S.cfg.tools || {}), [t.dataset.tool]: !(S.cfg.tools || {})[t.dataset.tool] }; if (t.dataset.tool === "rea" && tools.rea) toast("REA an: Zieh eine .exe, .dll oder .apk in den Chat."); saveCfg({ tools }); renderPicker(true); });

// ---------------------------------------------------------------- Senden
const ATT = []; // {name, image?, text?}
function renderAtt() { $("#attachments").innerHTML = ATT.map((a, i) => `<div class="att">${a.image ? `<img src="${a.image}">` : '<svg class="ico"><use href="#i-file"/></svg>'}${esc(a.name)}<button data-x="${i}">✕</button></div>`).join(""); $$("#attachments [data-x]").forEach((b) => b.onclick = () => { ATT.splice(+b.dataset.x, 1); renderAtt(); }); }
async function addFiles(files) {
  for (const f of files) {
    if (f.type.startsWith("image/")) ATT.push({ name: f.name, image: await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); }) });
    else if (/\.(exe|dll|apk|jar|so|bin|asar|zip|wasm|dylib|sys|msi|aab|dex|elf)$/i.test(f.name)) {
      const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1]); fr.readAsDataURL(f); });
      ATT.push({ name: f.name, bin: b64 });
      if (!(S.cfg.tools || {}).rea) { saveCfg({ tools: { ...(S.cfg.tools || {}), rea: true } }); toast("Programm erkannt – „Programme analysieren (REA)“ ist eingeschaltet."); }
    }
    else ATT.push({ name: f.name, text: await f.text() });
  }
  renderAtt();
}
$("#attachBtn").onclick = () => $("#fileIn").click();
$("#fileIn").setAttribute("accept", $("#fileIn").getAttribute("accept") + ",.exe,.dll,.apk,.jar,.so,.asar,.zip,.wasm,.msi");
$("#fileIn").onchange = (e) => { addFiles([...e.target.files]); e.target.value = ""; };
$("#composer").addEventListener("dragover", (e) => e.preventDefault());
$("#composer").addEventListener("drop", (e) => { e.preventDefault(); addFiles([...e.dataTransfer.files]); });
$("#input").addEventListener("paste", (e) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); addFiles(fs); } });
$("#input").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
$("#input").addEventListener("input", () => { const t = $("#input"); t.style.height = "52px"; t.style.height = Math.min(220, t.scrollHeight) + "px"; });
$("#sendBtn").onclick = () => (S.busy ? stopGen() : send());
$$(".sugg button").forEach((b) => b.onclick = () => { $("#input").value = b.dataset.q; send(); });
function stopGen() { if (S.ctrl) S.ctrl.abort(); }
function setBusy(b) { S.busy = b; $("#sendBtn").innerHTML = b ? '<svg class="ico" viewBox="0 0 24 24" style="width:16px;height:16px"><rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor"/></svg>' : '<svg class="ico" style="width:18px;height:18px"><use href="#i-send"/></svg>'; $("#sendBtn").title = b ? "Stoppen" : "Senden (Enter)"; }

async function send(text, again) {
  if (S.busy) return;
  if (imgMode && !again) { const p = (text ?? $("#input").value).trim(); if (!p) return; $("#input").value = ""; return makeImage(p); }
  let c = curChat();
  if (!again) {
    text = (text ?? $("#input").value).trim(); if (!text && !ATT.length) return;
    if (!c) { c = { id: uid(), title: (text || ATT[0].name).replace(/\s+/g, " ").slice(0, 48), created: Date.now(), messages: [] }; S.chats.unshift(c); S.cur = c.id; }
    const files = ATT.filter((a) => a.text != null), imgs = ATT.filter((a) => a.image).map((a) => a.image), bins = ATT.filter((a) => a.bin);
    let up = "";
    for (const b of bins) {
      try { const r = await mini("/api/upload", { name: b.name, data: b.bin }); up += `Programm-Datei „${b.name}“ liegt auf dem Mini-PC unter: ${r.path}\n`; }
      catch (e) { toast(b.name + ": " + e.message); }
    }
    const content = up + files.map((f) => `Datei „${f.name}“:\n\`\`\`\n${f.text}\n\`\`\`\n`).join("\n") + text;
    c.messages.push({ role: "user", content, display: text, images: imgs, files: [...files, ...bins].map((f) => f.name) });
    $("#input").value = ""; $("#input").style.height = "52px"; ATT.length = 0; renderAtt();
    S.chats = [c, ...S.chats.filter((x) => x !== c)]; renderRecent();
  }
  if (!S.online) { await local("/wake", {}); }
  const am = activeModel(); const lvl = levelOf(am.file, am.name);
  const lastU = [...c.messages].reverse().find((x) => x.role === "user") || {};
  const effort = lvl === "auto" ? autoLevel(lastU.content, (lastU.images || []).length || (lastU.files || []).length) : lvl;
  const m = { role: "assistant", content: "", think: "", steps: [], streaming: true, model: (S.cfg.use_fast && S.st && S.st.helper && S.st.helper.online) ? "Schnell-KI · Haupt-PC" : (am.name || "").replace(/-Instruct.*|\.gguf$/i, "") + " · Mini-PC", effort, t0: Date.now() };
  c.messages.push(m); renderChat(); setBusy(true);
  const lastUser = [...c.messages].reverse().find((x) => x.role === "user");
  const body = { messages: c.messages.filter((x) => !x.streaming && !x.error).map((x) => ({ role: x.role, content: x.content, images: x.images && x.images.length ? x.images : undefined })), bot: "auto", mode: "auto", reasoning_effort: effort };
  const viaFast = !!(S.cfg.use_fast && S.st && S.st.helper && S.st.helper.online); if (viaFast) body.helper = true;
  if ((S.cfg.tools || {}).rea && !viaFast) body.tools_rea = true;
  if ((S.cfg.tools || {}).web && lastUser) body.web_query = (lastUser.display || lastUser.content).slice(0, 400);
  S.ctrl = new AbortController();
  let tries = 0, thinkStart = 0, thinkEnd = 0;
  const redraw = (() => { let raf = 0; return () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; renderChat(true); }); }; })();
  try {
    let r;
    for (;;) {
      r = await api("/mini/api/chat", body, { raw: true, signal: S.ctrl.signal });
      if (r.status === 502 && tries < 12) { tries++; if (tries === 1) { m.steps = [{ k: "wake", t: "Mini-PC wird geweckt …" }]; redraw(); await local("/wake", {}); } await new Promise((ok) => setTimeout(ok, 5000)); continue; }
      if (r.status === 503 && tries < 12 && !body.helper) { tries++; m.steps = [{ k: "load", t: "KI wird geladen …" }]; redraw(); await new Promise((ok) => setTimeout(ok, 4000)); continue; }
      break;
    }
    if (m.steps.length && (m.steps[0].k === "wake" || m.steps[0].k === "load")) m.steps = [];
    if (!r.ok) { let d = {}; try { d = await r.json(); } catch (e) { /* */ } if (r.status === 401) showGate(); throw new Error(d.error || "Fehler " + r.status); }
    const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = "";
    for (;;) {
      const { value, done } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!ln.startsWith("data:")) continue; const p = ln.slice(5).trim(); if (p === "[DONE]") continue;
        let d; try { d = JSON.parse(p); } catch (e) { continue; }
        if (d.studio_error) throw new Error(d.studio_error);
        if (d.studio_tool) {
          const t = d.studio_tool, key = t.name + "|" + (t.args || "");
          let st = m.steps.find((x) => x.key === key && x.run);
          if (!st) { st = { k: "tool", key, t: t.name + (t.args ? " (" + t.args + ")" : ""), run: true }; m.steps.push(st); }
          if (t.state !== "run") { st.run = false; st.em = t.state === "ok" ? (t.secs != null ? de(t.secs) + " s" : "") : "Fehler"; if (t.info) st.t += " – " + t.info; st.err = t.state === "err"; }
        }
        if (d.studio_step) { if (!m.steps.some((s) => s.k === d.studio_step)) m.steps.push({ k: d.studio_step }); }
        if (d.studio_sources) { m.sources = d.studio_sources; m.steps.push({ k: "src", t: d.studio_sources.length + " Quellen gefunden" }); }
        const ch = d.choices && d.choices[0] && d.choices[0].delta;
        if (ch) {
          if (ch.reasoning_content) { if (!thinkStart) thinkStart = Date.now(); m.think += ch.reasoning_content; }
          if (ch.content) { if (thinkStart && !thinkEnd) thinkEnd = Date.now(); m.content += ch.content; }
        }
        if (ch && (ch.content || ch.reasoning_content)) { m.live = (m.live || 0) + 1; if ($("#tokLive")) $("#tokLive").textContent = "Läuft: " + m.live + " Tokens erzeugt" + (S.ctxMax ? " · noch " + Math.max(0, S.ctxMax - m.live) + " bis zur Gedächtnis-Grenze" : ""); }
        if (d.usage) m.tokens = d.usage.completion_tokens;
        if (d.timings) m.tps = d.timings.predicted_per_second;
      }
      // <think>…</think> im Text (manche Modelle) in den Denk-Block verschieben
      const tm = m.content.match(/^\s*<think>([\s\S]*?)(<\/think>|$)/);
      if (tm) { m.think = tm[1]; if (tm[2]) { m.content = m.content.slice(tm[0].length).replace(/^\s+/, ""); if (!thinkEnd) thinkEnd = Date.now(); } else m.content = ""; if (!thinkStart) thinkStart = m.t0; }
      m.thinkSecs = ((thinkEnd || Date.now()) - (thinkStart || Date.now())) / 1000;
      redraw();
    }
    if (m.steps.length && !m.steps.some((s) => s.k === "done")) m.steps.push({ k: "done" });
    if (!m.content && !m.think) throw new Error("Die KI hat nichts geantwortet.");
  } catch (e) {
    if (e.name === "AbortError") { m.steps.push({ k: "stop", t: "Angehalten" }); }
    else { m.error = e.message; }
  } finally {
    delete m.streaming; setBusy(false); S.ctrl = null; renderChat(true); saveChats();
    const pages = codeBlocks(m.content).filter((x) => /^(html|svg)$/i.test(x.lang) || /^\s*<!doctype html|^\s*<html|^\s*<svg/i.test(x.code));
    if (pages.length) openPreview(pages);
    S.lastAnswer = m.content; S.lastTokens = m.tokens || m.live || 0;
    if ($("#tokLive")) $("#tokLive").textContent = "Letzte Antwort: " + S.lastTokens + " Tokens";
  }
}

// ---------------------------------------------------------------- Modelle
const STARS = (n) => "★".repeat(n) + "☆".repeat(5 - n);
async function loadModels(quiet) {
  try { S.models = await mini("/api/models"); } catch (e) { if (!quiet) $("#modelCards").innerHTML = `<div class="card muted">${esc(e.message)}</div>`; return; }
  renderModels(); renderActive(); renderKiLevels();
}
function renderModels() {
  const d = S.models; if (!d) return; const ins = d.installed || [];
  $("#modelCards").innerHTML = (d.catalog || []).map((m) => {
    const have = ins.filter((x) => x.id === m.id);
    const vars = m.variants && m.variants.length ? m.variants : [{ label: m.pattern || "Standard", size_gb: m.size_gb, rec: true }];
    return `<div class="card"><h2>${esc(m.name)}${m.recommended ? ' <span class="tag">⭐ Empfehlung</span>' : ""}</h2><p class="muted" style="font-size:13px;margin:-4px 0 12px">${esc(m.desc || "")}</p>
      ${vars.map((v, i) => `<label class="variant ${v.rec ? "rec" : ""}"><input type="radio" name="v-${esc(m.id)}" value="${i}" ${v.rec ? "checked" : ""}><span>${esc(v.label)}${v.rec ? " – <b>empfohlen</b>" : ""}</span><span class="sz">${v.size_gb ? de(v.size_gb) + " GB" : ""}</span><span class="stars">${v.stars ? STARS(v.stars) : ""}</span></label>`).join("")}
      <div style="display:flex;gap:8px;margin-top:12px;align-items:center">${have.length ? have.map((h) => h.active ? '<span class="tag ok">installiert · aktiv</span>' : `<button class="btn sm pri" data-act="${esc(h.file)}">Aktivieren</button><button class="btn sm" data-del="${esc(h.file)}">Löschen</button>`).join("") : `<button class="btn sm pri" data-dl="${esc(m.id)}"><svg class="ico"><use href="#i-dl"/></svg>Herunterladen</button>`}</div></div>`;
  }).join("") + ins.filter((x) => !(d.catalog || []).some((c) => c.id === x.id)).map((x) => `<div class="card"><h2>${esc(x.name)}</h2><p class="muted" style="font-size:13px">${fmtGB(x.size)} · eigenes Modell</p>${x.active ? '<span class="tag ok">aktiv</span>' : `<button class="btn sm pri" data-act="${esc(x.file)}">Aktivieren</button> <button class="btn sm" data-del="${esc(x.file)}">Löschen</button>`}</div>`).join("");
  $$("[data-dl]").forEach((b) => b.onclick = async () => { const vi = +((document.querySelector(`input[name="v-${b.dataset.dl}"]:checked`) || {}).value || 0); try { await mini("/api/models/download", { id: b.dataset.dl, variant: vi, activate: !ins.length }); toast("Download gestartet – Fortschritt im Cockpit."); } catch (e) { toast(e.message); } });
  $$("[data-act]").forEach((b) => b.onclick = async () => { try { await mini("/api/models/activate", { file: b.dataset.act }); toast("KI wird gewechselt (ca. 20 s) …"); loadModels(); } catch (e) { toast(e.message); } });
  $$("[data-del]").forEach((b) => b.onclick = async () => { if (!(await ask("Modell löschen?", "Löschen", true))) return; try { await mini("/api/models/delete", { file: b.dataset.del }); loadModels(); } catch (e) { toast(e.message); } });
}
$("#customDl").onclick = async () => { try { await mini("/api/models/custom", { url: $("#customUrl").value.trim() }); $("#modelMsg").textContent = "Download gestartet – Fortschritt im Cockpit."; } catch (e) { $("#modelMsg").textContent = e.message; } };
function renderActive() {
  const ins = (S.models && S.models.installed) || [];
  $("#activeModels").innerHTML = ins.map((m) => `<button class="mchip ${m.active ? "on" : ""}" data-f="${esc(m.file)}"><b>${esc(m.name.replace(/-Instruct.*/i, ""))}</b><small>${esc(info(m.name)[1] || "")} · ${fmtGB(m.size)}</small></button>`).join("") || '<span class="muted">Noch keine KI installiert.</span>';
  $$("#activeModels .mchip").forEach((b) => b.onclick = async () => { try { await mini("/api/models/activate", { file: b.dataset.f }); toast("KI wird gewechselt (ca. 20 s) …"); loadModels(true); } catch (e) { toast(e.message); } });
}

// ---------------------------------------------------------------- Erweiterungen
const EXT_ICON = { vision: "i-img", stt: "i-mic", tts: "i-speaker", images: "i-img", yue: "i-music", music: "i-music", rea: "i-bug", video: "i-video" };
async function loadExt() {
  try { S.ext = (await mini("/api/ext")).ext; } catch (e) { $("#extCards").innerHTML = `<div class="card muted">${esc(e.message)}</div>`; return; }
  $("#extCards").innerHTML = S.ext.filter((x) => x.id !== "yue" && x.id !== "vision").map((x) => `<div class="card ext ${x.speed === "coming_soon" ? "soon" : ""}"><div class="eic"><svg><use href="#${EXT_ICON[x.id] || "i-plug"}"/></svg></div><h2>${esc(x.name)}</h2><p>${esc(x.desc || "")}</p><div class="foot">${x.speed === "coming_soon" ? '<span class="tag">Kommt später</span>' : x.installed ? `<span class="tag ok">installiert</span><button class="btn sm" data-rm="${x.id}">Entfernen</button>` : `<button class="btn sm pri" data-in="${x.id}">Installieren</button>`}<span class="muted" style="font-size:12px">${x.size_gb ? de(x.size_gb) + " GB" : ""}</span></div></div>`).join("")
;
  loadGit();
  $$("[data-in]").forEach((b) => b.onclick = async () => { try { await mini("/api/ext/install", { id: b.dataset.in }); toast("Installation gestartet – Fortschritt im Cockpit."); } catch (e) { toast(e.message); } });
  $$("[data-rm]").forEach((b) => b.onclick = async () => { if (!(await ask("Erweiterung entfernen?", "Entfernen", true))) return; try { await mini("/api/ext/remove", { id: b.dataset.rm }); loadExt(); } catch (e) { toast(e.message); } });
}

// ---------------------------------------------------------------- Bilder (Grafikkarte oder Mini-PC)
let imgMode = false;
$("#imgMode").onclick = () => { imgMode = !imgMode; $("#imgMode").classList.toggle("on", imgMode); $("#imgBar").hidden = !imgMode; syncImgBar(); $("#input").placeholder = imgMode ? "Beschreibe das Bild – auf Deutsch, ich übersetze für das Bildmodell. Enter malt es …" : "Wie kann ich helfen? Bilder und Textdateien einfach hineinziehen …"; $("#input").focus(); };
function renderGpu() {
  const g = S.gjob || {}; const box = $("#gpuJob"); if (!box) return;
  const g0 = (S.gpus || []).find((x) => x.dedicated);
  $("#gpuTag").textContent = S.gpuReady ? "bereit" : g0 ? "nicht eingerichtet" : "keine Grafikkarte";
  $("#gpuTag").className = "tag " + (S.gpuReady ? "ok" : "warn");
  { const zb = $("#zimgSetup"); if (zb) zb.hidden = !!S.zimgReady || !!g.running; const fb = $("#fluxSetup"); if (fb) { fb.hidden = !!S.fluxReady || !!g.running; const im = $("#imgModel"); if (im && im.value === "flux" && !S.fluxReady) $("#imgSub").textContent = "FLUX.2 ist noch nicht geladen – erst „FLUX.2 einrichten“ drücken, bis dahin malt SD Turbo."; } }
  $("#gpuSetup").hidden = !!S.gpuReady || !!g.running; $("#gpuSetup").textContent = "Einrichten (ca. 3 GB)";
  box.hidden = !(g.running || g.error) || g.name === "Bild";
  $("#gpuJobName").textContent = g.error ? "Fehler: " + g.error : g.name; $("#gpuJobPct").textContent = g.running ? g.percent + " %" : ""; $("#gpuJobText").textContent = g.text || ""; blocks($("#gpuJobBlocks"), g.percent || 0);
}
$("#fastSetup").onclick = async () => { try { await local("/fast_setup", {}); toast("Schnell-KI wird geladen (ca. 12 GB) – Fortschritt hier."); poll(); } catch (e) { toast(e.message); } };
$("#yueMini").onclick = async () => { try { await mini("/api/ext/install", { id: "yue" }); toast("Einrichtung auf dem Mini-PC gestartet – Fortschritt im Cockpit."); } catch (e) { toast(e.message); } };
$("#yueSetup").onclick = async () => { try { await local("/yue_setup", {}); toast("YuE2 wird geladen (ca. 4,5 GB) – Fortschritt hier."); poll(); } catch (e) { toast(e.message); } };
$("#musSetup").onclick = async () => { try { await local("/music_setup", {}); toast("Musik wird geladen (ca. 6 GB) – Fortschritt hier."); poll(); } catch (e) { toast(e.message); } };
$("#fluxSetup").onclick = async () => { try { await local("/flux_setup", {}); toast("FLUX.2 klein wird geladen (ca. 6 GB) – Fortschritt in den Einstellungen."); poll(); } catch (e) { toast(e.message); } };
$("#zimgSetup").onclick = async () => { try { await local("/zimage_setup", {}); toast("Z-Image Turbo wird geladen (ca. 6 GB) – Fortschritt in den Einstellungen."); poll(); } catch (e) { toast(e.message); } };
$("#gpuSetup").onclick = async () => { try { await local("/gpu_setup", {}); toast("Grafikkarte wird eingerichtet – Fortschritt hier."); poll(); } catch (e) { toast(e.message); } };
async function toEn(text, edit, ms = 20000) {        // höchstens 20 s übersetzen, sonst mit dem deutschen Text weiter
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), ms);
  try { const r = await mini("/api/images/translate", { text, edit: !!edit }, { signal: ac.signal }); return (r && r.text) || text; } catch (e) { return text; } finally { clearTimeout(tm); }
}
async function makeImage(prompt0) {
  let c = curChat();
  if (!c) { c = { id: uid(), title: "Bild: " + prompt0.slice(0, 40), created: Date.now(), messages: [] }; S.chats.unshift(c); S.cur = c.id; }
  c.messages.push({ role: "user", content: "Bild: " + prompt0, display: "🖼 " + prompt0 });
  const wantPc = S.cfg.img_where !== "mini";
  const useGpu = S.gpuReady && S.cfg.gpu_images !== false && wantPc;
  // Warum nicht die PC-Grafikkarte? Klar sagen statt still auf den Mini-PC auszuweichen
  const why = !wantPc ? "" : S.cfg.gpu_images === false ? "„Bilder erzeugen“ auf der Grafikkarte ist in den Einstellungen aus" : !S.gpuReady ? "die PC-Grafikkarte ist für Bilder noch nicht eingerichtet (Einstellungen → Grafikkarte-Helfer → „Einrichten“)" : "";
  const m = { role: "assistant", content: "", steps: [{ k: "img", t: "Übersetze die Beschreibung fürs Bildmodell …" }], streaming: true, model: useGpu ? ((S.cfg.img_model === "flux" && S.fluxReady ? "FLUX.2 klein" : S.cfg.img_model === "zimage" && S.zimgReady ? "Z-Image Turbo" : "SD Turbo") + " · Grafikkarte") : "SD Turbo · Mini-PC" };
  c.messages.push(m); renderRecent(); renderChat(); setBusy(true);
  const t0 = Date.now();
  try {
    const prompt = await toEn(prompt0);
    m.steps[0].t = useGpu ? "Deine Grafikkarte malt …" : why ? "Mini-PC malt, weil " + why : "Der Mini-PC malt …"; renderChat(true);
    let url, gpuErr = "";
    if (useGpu) {
      try { const sz = +S.cfg.img_size || 0; await local("/gpu_image", Object.assign({ prompt }, sz ? { width: sz, height: sz } : {})); } catch (e) { gpuErr = e.message; }
      if (!gpuErr) for (;;) { await new Promise((r) => setTimeout(r, 700)); const d = await local("/state"); const g = d.gjob; m.steps[0].t = "Deine Grafikkarte malt … " + (g.percent || 0) + " %"; renderChat(true); if (!g.running) { if (g.error) { gpuErr = g.error; break; } m.gpuInfo = g.text; url = "/local/bild/" + g.result + "?t=" + TOKEN; break; } }
      if (gpuErr && !/Spiel/.test(gpuErr)) throw new Error(gpuErr);
      if (gpuErr) { m.model = "SD Turbo · Mini-PC (Spiel läuft)"; m.steps[0].t = "Spiel läuft – der Mini-PC malt …"; }
    }
    if (!useGpu || gpuErr) {
      await mini("/api/images/generate", { prompt, engine: "local", steps: 2 });
      for (;;) { await new Promise((r) => setTimeout(r, 2000)); await poll(); const j = (S.st && S.st.job) || {}; m.steps[0].t = "Der Mini-PC malt … " + (j.percent || 0) + " %" + (why ? " · (" + why + ")" : ""); renderChat(true); if (!j.running) { if (j.error) throw new Error(j.error); break; } }
      const list = (await mini("/api/images")).images || []; if (!list.length) throw new Error("Kein Bild erzeugt"); url = "/mini/api/images/file/" + list[0].file + "?t=" + TOKEN;
    }
    m.steps = [{ k: "done", t: m.gpuInfo || "Fertig in " + Math.round((Date.now() - t0) / 1000) + " s auf dem Mini-PC" }];
    m.content = `![${prompt0.replace(/[\[\]]/g, "")}](${url})`;
  } catch (e) { if (why && !useGpu) e.message += " – Hinweis: " + why + "."; m.error = e.message.includes("installieren") || e.message.includes("Bildlaufzeit") ? "Bilder erzeugen ist noch nicht eingerichtet: in Einstellungen → Grafikkarte-Helfer „Einrichten“ (dieser PC) oder unter Erweiterungen „Bilder erzeugen“ (Mini-PC)." : e.message; }
  finally { delete m.streaming; setBusy(false); renderChat(true); saveChats(); }
}

// ---------------------------------------------------------------- Musik
let SONGS = [];
// ---- Tags, Cover, Prompt-Übersetzung, Einzelwiedergabe
let SONGS_ALL = [], SONGTAG = "";
const TAG_EN = { "Deutscher Pop": "German pop", "Schlager": "German schlager", "Pop": "pop", "Synthpop": "synthpop", "Indie Pop": "indie pop", "Rock": "rock", "Hard Rock": "hard rock", "Punk": "punk", "Grunge": "grunge", "Heavy Metal": "heavy metal", "Thrash Metal": "thrash metal", "Death Metal": "death metal", "Black Metal": "black metal", "Power Metal": "power metal", "Metalcore": "metalcore", "Hip-Hop": "hip hop", "Trap": "trap", "Drill": "drill", "Deutschrap": "German rap", "Soul": "soul", "Funk": "funk", "Disco": "disco", "House": "house", "Deep House": "deep house", "Techno": "techno", "Trance": "trance", "Eurodance": "eurodance", "Lo-Fi": "lo-fi", "Chillout": "chillout", "Ambient": "ambient", "Jazz": "jazz", "Swing": "swing", "Blues": "blues", "Country": "country", "Folk": "folk", "Reggae": "reggae", "Reggaeton": "reggaeton", "Klassik": "classical", "Filmmusik": "cinematic", "Orchester": "orchestral", "Volksmusik": "folk music", "Ballade am Klavier": "piano ballad", "Rock mit E-Gitarre": "rock with electric guitar", "Chill Lo-Fi": "chill lo-fi", "E-Gitarre": "electric guitar", "Akustikgitarre": "acoustic guitar", "Klavier": "piano", "Streicher": "strings", "Bass": "bass", "Synthesizer": "synthesizer", "Schlagzeug": "drums", "Orgel": "organ", "Violine": "violin", "Saxofon": "saxophone", "Trompete": "trumpet", "Akkordeon": "accordion", "Flöte": "flute", "Chor": "choir", "Blechbläser": "brass", "808-Bass": "808 bass", "Doublebass-Drums": "double bass drums", "fröhlich": "cheerful", "traurig": "sad", "melancholisch": "melancholic", "energiegeladen": "energetic", "episch": "epic", "düster": "dark", "romantisch": "romantic", "entspannt": "relaxed", "aggressiv": "aggressive", "träumerisch": "dreamy", "hymnisch": "anthemic", "nostalgisch": "nostalgic", "Sommer": "summer", "Party": "party", "Mitsing-Refrain": "singalong chorus", "Frauenstimme": "female vocals", "Männerstimme": "male vocals", "warme Stimme": "warm vocals", "raue Stimme": "raspy vocals", "Falsett": "falsetto", "Duett": "duet", "Sprechgesang": "rap vocals", "Screaming": "screaming vocals", "Growl": "growl vocals", "Kinderchor": "children choir", "langsam": "slow tempo", "mittleres Tempo": "mid tempo", "schnell": "fast tempo", "warme Frauenstimme": "warm female vocals" };
const TAG_DE = Object.assign(Object.fromEntries(Object.entries(TAG_EN).map(([d, e]) => [e.toLowerCase(), d])), { "female singer": "Sängerin", "male singer": "Sänger" });
const MALE = /\b(male|man|men|männer\w*|männlich\w*|mann)\b/i, FEMALE = /\b(female|woman|women|frauen\w*|weiblich\w*|frau)\b/i;

// ---- Suno-Prompts für ACE-Step aufbereiten (nach den offiziellen ACE-Step-1.5-Regeln)
// Struktur-Tags bleiben erhalten ([Pre-Chorus], [Build], [Drop], [Guitar Solo] …), kurze Zusätze nach EINEM Bindestrich bleiben
// im Tag, lange Gesangs-/Klangbeschreibungen wandern in den Stil-Text. BPM/Tonart/Länge gehen nur als Parameter weiter.
const TAGFIX = [[/^pre[- ]?chorus/i, "Pre-Chorus"], [/^(post[- ]?chorus)/i, "Chorus"], [/^chorus|^hook|^refrain/i, "Chorus"], [/^verse|^strophe/i, "Verse"], [/^bridge|^middle 8/i, "Bridge"],
  [/^intro/i, "Intro"], [/^outro|^end(ing)?$/i, "Outro"], [/^build[- ]?up|^riser/i, "Build"], [/^build/i, "Build"], [/^drop/i, "Drop"], [/^break ?down|^breakdown/i, "Breakdown"],
  [/^instrumental( break)?$|^inst$/i, "Instrumental"], [/^fade[- ]?out/i, "Fade Out"], [/^silence/i, "Silence"], [/^interlude/i, "Instrumental"]];
function sunoLyrics(raw) {
  const extra = []; const out = [];
  const tagOf = (inner) => {
    const parts = inner.split(/\s[-–—]\s|\s*[:|]\s*/); const head = parts[0].trim(); const desc = parts.slice(1).join(", ").trim();
    const hit = TAGFIX.find((t) => t[0].test(head));
    let name;
    if (hit) { const num = head.match(/\b(\d)\b/); name = hit[1] + (num && /Verse|Chorus|Bridge/.test(hit[1]) ? " " + num[1] : ""); }
    else name = head.replace(/\b\w/g, (c) => c.toUpperCase());
    let keep = "";
    if (desc) { if (desc.split(/\s+/).length <= 3 && !/,/.test(desc)) keep = " - " + desc.toLowerCase(); else extra.push(desc); }
    return "[" + name + keep + "]";
  };
  String(raw || "").replace(/\r/g, "").split("\n").forEach((ln) => {
    const t = ln.trim(); const m = t.match(/^\[(.+?)\]$/);
    if (m) { out.push(tagOf(m[1])); return; }
    const d = t.match(/^\((.*(guitar|synth|drum|beat|solo|pad|bass|fx|piano|strings|break|build|drop).*)\)$/i);   // Regieanweisung "(guitar solo)" -> Tag
    if (d) { out.push(tagOf(d[1])); return; }
    out.push(ln.replace(/\s+$/, ""));
  });
  return { lyrics: out.join("\n").replace(/\n{3,}/g, "\n\n").trim(), extra };
}
function sunoLang(lyrics, caption) {
  const text = String(lyrics).replace(/\[[^\]]*\]/g, " ").toLowerCase();
  const en = (text.match(/\b(the|you|and|i|my|your|we|love|in|of|to|me|it|is|with|this|all|like|that)\b/g) || []).length;
  const de = (text.match(/\b(und|ich|du|der|die|das|nicht|mit|ein|ist|wir|mein|dein|zu|auf|es|im|den|von)\b/g) || []).length + (/[äöüß]/i.test(text) ? 3 : 0);
  if (en + de < 4) return /german|deutsch/i.test(caption) ? "de" : /english|englisch/i.test(caption) ? "en" : "";
  return en > de * 1.3 ? "en" : de > en * 1.3 ? "de" : "";
}
function sunoPrepare(caption, lyrics) {
  const c = String(caption || ""); const r = { bpm: null, key: "", duration: 0, instrumental: false, timesig: null };
  let m = c.match(/(\d{2,3})\s*bpm/i); if (m && +m[1] >= 30 && +m[1] <= 300) r.bpm = +m[1];
  m = c.match(/\b([A-G][#b♯♭]?)\s*(major|minor|maj|min|dur|moll)\b/i); if (m) r.key = m[1][0].toUpperCase() + m[1].slice(1).replace("♯", "#").replace("♭", "b") + " " + (/min|moll/i.test(m[2]) ? "Minor" : "Major");
  m = c.match(/\b([2-9])\/(4|8)\b/); if (m) r.timesig = +m[1];
  m = c.match(/\b(\d{1,2}):([0-5]\d)\b/); if (m) r.duration = +m[1] * 60 + +m[2];
  else { m = c.match(/(\d+(?:[.,]\d+)?)\s*(?:min(?:ute)?s?|minuten)\b/i); if (m) r.duration = Math.round(parseFloat(m[1].replace(",", ".")) * 60); }
  r.duration = r.duration >= 10 && r.duration <= 600 ? r.duration : 0;
  if (/\b(instrumental|no vocals|without vocals|ohne gesang)\b/i.test(c) && !String(lyrics || "").trim()) r.instrumental = true;
  const L = sunoLyrics(lyrics);
  // Stil-Text bleibt natürlicher Text: nur Metadaten und Anweisungen an die Länge entfernen, nichts zerhacken
  const sentences = c.replace(/\r/g, "").split(/\n|(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean)
    .filter((x) => !/^(strict|target|length|duration|dauer|länge|make sure|keep|ensure|no more than|exactly|the song must|must be)\b/i.test(x) || /\b(vocal|synth|drum|bass|guitar|piano)\b/i.test(x));
  let txt = sentences.join(", ").replace(/\b\d{2,3}\s*bpm\b/gi, "").replace(/\b[A-G][#b♯♭]?\s*(major|minor|maj|min|dur|moll)\b/gi, "").replace(/\b\d{1,2}:[0-5]\d\b/g, "")
    .replace(/\b\d+\s*\/\s*(4|8)\b/g, "").replace(/\b(strict(ly)?\s+)?(target|length|duration)[^,.;]*/gi, "").replace(/[.;]+\s*/g, ", ").replace(/(\s*,){2,}/g, ",").replace(/^[\s,]+|[\s,]+$/g, "").replace(/\s{2,}/g, " ");
  const tags = txt.split(/\s*,\s*/).filter((x) => x.length > 1);
  const seen = new Set(); const out = [];
  [...tags, ...L.extra.flatMap((e) => e.split(/\s*,\s*/))].forEach((s) => { const k = Object.keys(TAG_EN).find((q) => q.toLowerCase() === s.toLowerCase()); const v = k ? TAG_EN[k] : s; if (!seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); out.push(v); } });
  r.caption = out.join(", ").slice(0, 4000); r.extra = L.extra; r.lyrics = L.lyrics; r.language = sunoLang(L.lyrics, c);
  return r;
}
function modelCaption(caption, gender) {
  let tags = String(caption || "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => TAG_EN[Object.keys(TAG_EN).find((k) => k.toLowerCase() === s.toLowerCase())] || s);
  if (gender === "f") tags = tags.filter((s) => !(MALE.test(s) && !FEMALE.test(s))).filter((s) => !/\bmale vocals?\b/i.test(s) || /female/i.test(s)).filter((s) => !/\bfemale vocals?\b/i.test(s));
  if (gender === "m") tags = tags.filter((s) => !FEMALE.test(s)).filter((s) => !/\bmale vocals?\b/i.test(s));
  if (gender === "f") tags.unshift("female vocals", "female singer");
  if (gender === "m") tags.unshift("male vocals", "male singer");
  return tags.join(", ").slice(0, 4000);
}
function songTags(x) { return clean(x.caption).split(",").map((s) => s.trim()).filter((s) => s && s.length < 28).slice(0, 6).map((s) => TAG_DE[s.toLowerCase()] || s); }
const COVERS = {};
function coverUrl(x) {
  const own = JSON.parse(localStorage.getItem("bks-cover") || "{}")[x.id]; if (own) return own + "?t=" + TOKEN;
  if (COVERS[x.id]) return COVERS[x.id];
  let h = 0; for (const c of x.id + (x.caption || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const r = (n) => { h = (h * 1664525 + 1013904223) >>> 0; return (h >>> 8) / 16777216 * n; };
  const cap = (x.caption || "").toLowerCase(), base = /metal|rock|punk/.test(cap) ? 5 : /hip|rap|trap/.test(cap) ? 280 : /lo-?fi|chill|ambient/.test(cap) ? 200 : /pop|dance|disco|schlager/.test(cap) ? 320 : 30 + r(300);
  const c = document.createElement("canvas"); c.width = c.height = 160; const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 160, 160); gr.addColorStop(0, `hsl(${base},75%,52%)`); gr.addColorStop(1, `hsl(${(base + 60 + r(60)) % 360},70%,30%)`); g.fillStyle = gr; g.fillRect(0, 0, 160, 160);
  for (let i = 0; i < 6; i++) { g.beginPath(); g.fillStyle = `hsla(${(base + r(120)) % 360},80%,${60 + r(25)}%,${0.12 + r(0.2)})`; g.arc(r(160), r(160), 20 + r(60), 0, 7); g.fill(); }
  g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; for (let k = 0; k < 3; k++) { g.beginPath(); const y0 = 60 + r(70); for (let px = 0; px <= 160; px += 8) g.lineTo(px, y0 + Math.sin(px / (10 + k * 6) + r(6)) * (8 + r(14))); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,.92)"; g.font = "bold 15px sans-serif"; g.textBaseline = "bottom";
  const words = (x.title || clean(x.caption).split(",")[0] || "Song").split(/\s+/); let ln = "", y = 150; const lines = []; words.forEach((w) => { if ((ln + " " + w).length > 14) { lines.push(ln); ln = w; } else ln = (ln + " " + w).trim(); }); lines.push(ln);
  lines.slice(-3).reverse().forEach((l) => { g.fillText(l, 10, y); y -= 18; });
  return (COVERS[x.id] = c.toDataURL("image/jpeg", 0.85));
}
document.addEventListener("play", (e) => { document.querySelectorAll("audio").forEach((a) => { if (a !== e.target && !a.paused) a.pause(); }); }, true);

const clean = (t) => String(t || "").replace(/```\w*/g, "").trim();
async function loadMusic() {
  let d; try { d = await mini("/api/music"); } catch (e) { $("#muMsg").textContent = e.message; return; }
  const pcMusic = NATIVE() && S.cfg.gpu_music !== false && S.music_ready;
  $("#muGo").disabled = !d.installed && !pcMusic;
  if (!d.installed && !pcMusic) $("#muMsg").innerHTML = 'Erst einmal die Erweiterung installieren (ca. 5,7 GB, baut sich auf dem Mini-PC selbst): <button class="btn sm pri" id="muInst">Musik installieren</button>';
  else if (pcMusic) $("#muMsg").textContent = "Songs entstehen auf deiner Grafikkarte – bei Spielen im Vollbild übernimmt der Mini-PC.";
  if (!d.installed && !pcMusic) $("#muInst").onclick = async () => { try { await mini("/api/ext/install", { id: "music" }); toast("Installation gestartet – Fortschritt im Cockpit."); } catch (e) { toast(e.message); } };
  const isY = document.body.dataset.mu === "yue"; const songs = (d.songs || []).filter((x) => isY === (x.engine === "yue")); $("#muCount").textContent = songs.length ? songs.length + " Songs" : "";
  const favs = JSON.parse(localStorage.getItem("bks-fav") || "[]");
  songs.sort((a, b) => (favs.includes(b.id) - favs.includes(a.id)) || b.created - a.created);
  SONGS_ALL = songs; const tagCount = {}; songs.forEach((x) => songTags(x).forEach((g) => { tagCount[g] = (tagCount[g] || 0) + 1; }));
  const topTags = Object.entries(tagCount).sort((p, q) => q[1] - p[1]).slice(0, 14).map((e) => e[0]);
  if (SONGTAG && !topTags.includes(SONGTAG) && !tagCount[SONGTAG]) SONGTAG = "";
  const shown = SONGTAG ? songs.filter((x) => songTags(x).includes(SONGTAG)) : songs;
  $("#muTagBar").innerHTML = songs.length ? `<button class="${SONGTAG ? "" : "on"}" data-ftag="">Alle</button>` + topTags.map((g) => `<button class="${SONGTAG === g ? "on" : ""}" data-ftag="${esc(g)}">${esc(g)} <small>${tagCount[g]}</small></button>`).join("") : "";
  $$("#muTagBar [data-ftag]").forEach((b) => b.onclick = () => { SONGTAG = b.dataset.ftag; loadMusic(); });
  $("#muList").innerHTML = shown.map((x) => { const u = `${"/mini/api/music/" + x.id}`; return `<div class="song"><div class="st"><img class="cover" data-cover="${x.id}" alt=""><svg class="ico" style="color:var(--a)"><use href="#i-music"/></svg><b title="${esc(x.caption)}">${esc(x.title || clean(x.caption).split(/\s+/).slice(0, 4).join(" "))}</b><span class="muted" style="font-size:12px">${Math.round(x.duration)} s · ${new Date(x.created * 1000).toLocaleDateString("de-DE")} · ${x.gpu ? "gerechnet auf " + esc(x.gpu) : "gerechnet auf dem Mini-PC"}</span><button class="btn sm" data-fav="${x.id}" title="Favorit">${favs.includes(x.id) ? "★" : "☆"}</button><button class="btn sm" data-sren="${x.id}" hidden>✎</button><button class="btn sm" data-sdel="${x.id}" hidden>✕</button><button class="btn sm" data-smenu="${x.id}" title="Mehr">⋯</button></div><div class="sact" hidden>${x.engine === "yue" ? "" : `<button class="btn sm" data-sact="cover" data-id="${x.id}">Cover / neuer Stil</button>`}${x.engine === "yue" ? "" : `<button class="btn sm" data-sact="extend" data-id="${x.id}">Verlängern</button>`}${x.engine === "yue" ? "" : `<button class="btn sm" data-sact="repaint" data-id="${x.id}">Abschnitt neu</button>`}<button class="btn sm" data-sact="reuse" data-id="${x.id}">Stil &amp; Text übernehmen</button></div><div class="stags">${songTags(x).map((g) => `<button data-tag="${esc(g)}">${esc(g)}</button>`).join("")}</div><audio controls preload="none" src="${u}.mp3?t=${TOKEN}"></audio><div class="muted" style="font-size:12px;display:flex;gap:12px;margin-top:4px"><a href="${u}.mp3?t=${TOKEN}" download="${esc((x.title || "Song") + ".mp3")}" style="color:var(--a)">MP3 (320 kbit/s)</a>${x.wav ? `<a href="${u}.wav?t=${TOKEN}" download="${esc((x.title || "Song") + ".wav")}" style="color:var(--a)">WAV (verlustfrei)</a>` : ""}</div></div>`; }).join("");
  $$("#muList [data-tag]").forEach((b) => b.onclick = () => { SONGTAG = b.dataset.tag; loadMusic(); });
  $$("#muList img[data-cover]").forEach((im) => { const x = songs.find((y) => y.id === im.dataset.cover); im.src = coverUrl(x); });

  $$("[data-fav]").forEach((b) => b.onclick = () => { const i = favs.indexOf(b.dataset.fav); i < 0 ? favs.push(b.dataset.fav) : favs.splice(i, 1); localStorage.setItem("bks-fav", JSON.stringify(favs)); loadMusic(); });
  SONGS = songs; const rs = $("#muRef"), cur = rs.value; rs.innerHTML = '<option value="">keine</option>' + songs.map((x) => `<option value="${x.id}">${esc(x.title || clean(x.caption).slice(0, 30))}</option>`).join(""); rs.value = cur;
  $$("[data-sren]").forEach((b) => b.onclick = async () => { const x = songs.find((y) => y.id === b.dataset.sren); const t = prompt("Neuer Name für den Song:", x.title || ""); if (t === null) return; await mini("/api/music/rename", { id: x.id, title: t }); loadMusic(); });
  $$("[data-smenu]").forEach((b) => b.onclick = (e) => { e.stopPropagation(); songMenu(b, songs.find((y) => y.id === b.dataset.smenu)); });
  $$("[data-sact]").forEach((b) => b.onclick = () => songAction(b.dataset.sact, songs.find((y) => y.id === b.dataset.id)));
  $$("[data-sdel]").forEach((b) => b.onclick = async () => { if (!(await ask("Song löschen?", "Löschen", true))) return; await mini("/api/music/delete", { id: b.dataset.sdel }); loadMusic(); });
}
const STYLE_TAGS = {
  Genre: ["Deutscher Pop","Schlager","Pop","Synthpop","Indie Pop","K-Pop","Rock","Hard Rock","Punk","Pop Punk","Grunge","Heavy Metal","Thrash Metal","Death Metal","Black Metal","Power Metal","Metalcore","Hip-Hop","Trap","Drill","Boom Bap","Deutschrap","R&B","Soul","Funk","Disco","House","Deep House","Techno","Trance","Drum and Bass","Dubstep","Hardstyle","Eurodance","Lo-Fi","Chillout","Ambient","Jazz","Swing","Bossa Nova","Blues","Country","Folk","Reggae","Reggaeton","Latin Pop","Salsa","Gospel","Klassik","Filmmusik","Orchester","Volksmusik","Oktoberfest","A-cappella","Ballade am Klavier"],
  Instrument: ["E-Gitarre","Akustikgitarre","Klavier","Streicher","Bass","Synthesizer","Schlagzeug","Orgel","Violine","Saxofon","Trompete","Akkordeon","Flöte","Chor","Blechbläser","808-Bass","Doublebass-Drums"],
  Stimmung: ["fröhlich","traurig","melancholisch","energiegeladen","episch","düster","romantisch","entspannt","aggressiv","träumerisch","hymnisch","nostalgisch","Sommer","Party","Mitsing-Refrain"],
  Stimme: ["Frauenstimme","Männerstimme","warme Stimme","raue Stimme","Falsett","Duett","Sprechgesang","Screaming","Growl","Kinderchor"],
  Tempo: ["langsam","mittleres Tempo","schnell","80 BPM","100 BPM","120 BPM","140 BPM","170 BPM"]
};
const ALL_TAGS = Object.values(STYLE_TAGS).flat();
const tagList = () => $("#muCaption").value.split(",").map((s) => s.trim()).filter(Boolean);
function setTags(l) { $("#muCaption").value = l.join(", "); drawChips(); }
let chipPool = [];
function shuffleChips() { chipPool = ALL_TAGS.slice().sort(() => Math.random() - 0.5); drawChips(); }
function drawChips() {
  const cur = tagList().map((s) => s.toLowerCase());
  const chipShown = [...new Set([...tagList().filter((s) => s.length <= 30), ...chipPool.slice(0, 14)])];
  $("#muChips").innerHTML = chipShown.map((s) => `<button class="${cur.includes(s.toLowerCase()) ? "on" : ""}">${esc(s)}</button>`).join("");
  $$("#muChips button").forEach((b) => b.onclick = () => { const l = tagList(), i = l.findIndex((s) => s.toLowerCase() === b.textContent.toLowerCase()); if (i >= 0) l.splice(i, 1); else l.push(b.textContent); setTags(l); });
}
$("#muShuffle").onclick = shuffleChips;
$("#muClear").onclick = () => { setTags([]); };
$("#muWand").onclick = () => { const p = (k, n) => STYLE_TAGS[k].slice().sort(() => Math.random() - 0.5).slice(0, n); setTags([...p("Genre", 1), ...p("Stimmung", 2), ...p("Instrument", 2), ...p("Stimme", 1), ...p("Tempo", 1)]); };
$("#muCaption").addEventListener("input", drawChips);
shuffleChips();
$("#muGo").onclick = async () => {
  const custom = $("#muMode .on").dataset.m === "custom";
  const body = { caption: $("#muCaption").value, lyrics: $("#muLyrics").value, duration: +$("#muLen").value, language: "de", instrumental: $("#muInstr").classList.contains("on") };
  if (custom) Object.assign(body, { gender: $("#muGender").value, ref: $("#muRef").value, weird: +$("#muWeird").value, influence: +$("#muInfl").value, exclude: $("#muExcl").value.trim() });
  if (custom) Object.assign(body, { title: $("#muTitle").value, bpm: +$("#muBpm").value || null, key: $("#muKey").value, timesig: +$("#muSig").value || null, seed: $("#muSeed").value === "" ? null : +$("#muSeed").value, variants: $("#muVar").classList.contains("on") ? 2 : 1 });
  const rawCap = body.caption; let spExtra = [];
  { const sp = sunoPrepare(body.caption, body.lyrics); body.caption = sp.caption || body.caption; body.lyrics = sp.lyrics; spExtra = sp.extra || []; if (sp.language) body.language = sp.language;
    if (sp.instrumental) body.instrumental = true;
    if (sp.bpm && !body.bpm) body.bpm = sp.bpm; if (sp.key && !body.key) body.key = sp.key; if (sp.timesig && !body.timesig) body.timesig = sp.timesig;
    if (sp.duration) body.duration = sp.duration;
    $("#muMsg").textContent = "Übergeben: " + [sp.bpm && sp.bpm + " BPM", sp.key, Math.floor(body.duration / 60) + ":" + String(body.duration % 60).padStart(2, "0") + " Länge", "Sprache " + (body.language || "de")].filter(Boolean).join(" · "); }
  // KI-Aufbereitung (lokales Sprachmodell auf dem Mini-PC): formt lange Suno-Prompts in saubere ACE-Step-Felder um; Liedtext bleibt unberührt
  if (rawCap.length > 100 && !body.task) {
    $("#muMsg").textContent = "Die KI bereitet deinen Prompt für " + ($("#muEngine").value === "yue" ? "YuE2" : "ACE-Step") + " vor …";
    try {
      const r = await mini("/api/music/prepare", { caption: rawCap, lyrics: body.lyrics, engine: $("#muEngine").value }); const f = r.fields || {};
      if (r.ai && f.caption) {
        const ex = (spExtra || []).filter((e) => !f.caption.toLowerCase().includes(e.toLowerCase()));
        body.caption = f.caption + (ex.length ? ", " + ex.join(", ") : "");
        if (f.influence && $("#muInflAuto").classList.contains("on")) { body.influence = f.influence; $("#muInfl").value = f.influence; $("#muInflV").textContent = String(f.influence); } if (f.bpm) body.bpm = f.bpm; if (f.key) body.key = f.key; if (f.timesig) body.timesig = f.timesig; if (f.duration) body.duration = f.duration;
        if (f.language && !/^(de|en)$/.test(body.language || "")) body.language = f.language;
        if (f.instrumental && !String(body.lyrics).trim()) body.instrumental = true;
        $("#muMsg").textContent = "KI-Aufbereitung: " + [body.bpm && body.bpm + " BPM", body.key, Math.floor(body.duration / 60) + ":" + String(body.duration % 60).padStart(2, "0"), "Sprache " + (body.language || "de")].filter(Boolean).join(" · ");
      }
    } catch (e) { /* ohne KI: Regeln reichen */ }
  }
  body.caption = modelCaption(body.caption, body.gender);
  const eng = $("#muEngine") ? $("#muEngine").value : "ace";
  if (eng === "yue") {   // Suno-Style 1:1 ins YuE2-Format: Sprache zuerst, Tempo/Takt zuletzt, Ausschluss als „no …“-Tags
    const LN = { de: "German", en: "English", es: "Spanish", fr: "French", ja: "Japanese", ko: "Korean", zh: "Mandarin", it: "Italian", pt: "Portuguese", ru: "Russian" };
    let tags = body.caption.split(",").map((x) => x.trim()).filter(Boolean);
    const ex = String(body.exclude || "").toLowerCase().split(/[,;]+/).map((x) => x.trim()).filter((x) => x.length > 1);
    if (ex.length) tags = tags.filter((t) => !ex.some((x) => t.toLowerCase().includes(x)));     // zuerst ausgeschlossene Stile entfernen …
    const ln = LN[body.language || "de"]; if (ln && !tags.some((t) => t.toLowerCase() === ln.toLowerCase())) tags.unshift(ln);
    if (!body.instrumental && !tags.some((t) => /vocal|voice|singer/i.test(t))) tags.push(body.gender === "m" ? "male vocal" : "female vocal");
    ex.forEach((x) => tags.push("no " + x));                                                     // … und zusätzlich als Verbot mitgeben
    if (body.timesig) tags.push(body.timesig + "/4"); if (body.bpm) tags.push(body.bpm + " BPM");
    body.caption = tags.join(", ").slice(0, 4000);
    if (ex.length) $("#muMsg").textContent = "Ausgeschlossen: " + ex.join(", ");
  }
  body.engine = eng;
  const pcMusic = (eng === "yue" && S.cfg.yue_where !== "mini") || eng !== "yue" && NATIVE() && S.cfg.gpu_music !== false && S.music_ready && !body.ref && !body.exclude && (body.weird === undefined || body.weird === 50) && (body.influence === undefined || body.influence === 50);
  if (pcMusic) {
    $("#muGo").disabled = true;
    try {
      for (let v = 0; v < (body.variants || 1); v++) {
        try { await local("/music_song", { caption: body.caption, lyrics: body.lyrics, duration: body.duration, language: body.language, opts: { engine: eng, weird: body.weird, influence: body.influence, title: body.title || "", instrumental: body.instrumental, bpm: body.bpm, key: body.key, timesig: body.timesig, seed: body.seed } }); }
        catch (e) { if (/Spiel/.test(e.message)) { await mini("/api/music/generate", body); $("#muMsg").textContent = "Ein Spiel läuft – der Mini-PC erzeugt den Song (einige Minuten, Fortschritt im Cockpit)."; return; } throw e; }
        for (;;) { await new Promise((r) => setTimeout(r, 1000)); const d = await local("/state"); const g = d.gjob; $("#muMsg").textContent = (body.variants > 1 ? `Variante ${v + 1}: ` : "") + (g.text || "Grafikkarte arbeitet …") + " " + (g.percent || 0) + " %"; if (!g.running) { if (g.error) { if (/Spiel/.test(g.error)) { await mini("/api/music/generate", body); $("#muMsg").textContent = "Ein Spiel läuft – der Mini-PC erzeugt den Song."; return; } throw new Error(g.error); } break; } }
      }
      toast("Song fertig! 🎵"); $("#muMsg").textContent = "Fertig – dein Song steht unten in der Liste."; loadMusic();
    } catch (e) { $("#muMsg").textContent = e.message; } finally { $("#muGo").disabled = false; }
    return;
  }
  try { await mini("/api/music/generate", body); $("#muMsg").textContent = "Song wird erzeugt – das dauert auf dem Mini-PC einige Minuten. Fortschritt im Cockpit unter „Aufgaben“."; }
  catch (e) { $("#muMsg").textContent = e.message; }
};
$$("#muMode button").forEach((b) => b.onclick = () => { $$("#muMode button").forEach((x) => x.classList.toggle("on", x === b)); const c = b.dataset.m === "custom"; $("#muAdv").hidden = !c; $("#muTitleF").hidden = !c; });
$("#muInstr").onclick = () => { $("#muInstr").classList.toggle("on"); $("#muLyrF").hidden = $("#muInstr").classList.contains("on"); };
$("#muVar").onclick = () => $("#muVar").classList.toggle("on");

$("#muWeird").oninput = () => $("#muWeirdV").textContent = $("#muWeird").value; $("#muInflAuto").onclick = () => $("#muInflAuto").classList.toggle("on");
$("#muInfl").oninput = () => { $("#muInflV").textContent = $("#muInfl").value; $("#muInflAuto").classList.remove("on"); };
function songAction(kind, x) {
  const name = x.title || clean(x.caption).slice(0, 30);
  if (kind === "reuse") { $("#muCaption").value = clean(x.caption); drawChips(); $("#muLyrics").value = clean(x.lyrics); $("#muTitle").value = ""; $("#muMsg").textContent = "Stil und Text von „" + name + "“ übernommen – ändere, was du willst, und erzeuge neu."; window.scrollTo(0, 0); return; }
  const d = $("#sgDlg"), body = $("#sgBody"); $("#sgSub").textContent = "Ausgangs-Song: " + name;
  const strength = '<label class="field">Wie stark soll sich der neue Song am Original orientieren? <small id="sgSV">60</small><input id="sgStr" type="range" min="0" max="100" value="60"></label>';
  if (kind === "cover") { $("#sgTitle").textContent = "Cover / neuer Stil"; body.innerHTML = `<label class="field">Neuer Stil<input id="sgCap" class="inp" value="${esc(clean(x.caption))}"></label>${strength}<label class="row2"><div>Nah am Original bleiben<small>behält Melodie und Aufbau</small></div><span class="sw" id="sgClose"></span></label>`; $("#sgClose").onclick = () => $("#sgClose").classList.toggle("on"); }
  if (kind === "extend") { $("#sgTitle").textContent = "Song verlängern"; body.innerHTML = '<label class="field">Um wie viele Sekunden?<select id="sgExtra" class="inp"><option>15</option><option selected>30</option><option>60</option><option>90</option><option>120</option></select></label>'; }
  if (kind === "repaint") { $("#sgTitle").textContent = "Abschnitt neu singen"; body.innerHTML = `<div class="muadv"><label class="field">von Sekunde<input id="sgFrom" class="inp" type="number" min="0" max="${Math.round(x.duration)}" value="0"></label><label class="field">bis Sekunde<input id="sgTo" class="inp" type="number" min="1" max="${Math.round(x.duration)}" value="${Math.min(30, Math.round(x.duration))}"></label></div><label class="field">Neuer Text / Stil für den Abschnitt (optional)<input id="sgCap" class="inp" value="${esc(clean(x.caption))}"></label>`; }
  const sv = $("#sgStr"); if (sv) sv.oninput = () => $("#sgSV").textContent = sv.value;
  $("#sgNo").onclick = () => d.close();
  $("#sgOk").onclick = async () => {
    const b = { caption: ($("#sgCap") ? $("#sgCap").value : clean(x.caption)), lyrics: clean(x.lyrics), duration: Math.round(x.duration), language: "de", title: name + (kind === "cover" ? " (Cover)" : kind === "extend" ? " (verlängert)" : " (neu)"), task: kind, src: x.id };
    if (kind === "cover") Object.assign(b, { strength: +$("#sgStr").value / 100, close: $("#sgClose").classList.contains("on") });
    if (kind === "extend") b.extra = +$("#sgExtra").value;
    if (kind === "repaint") Object.assign(b, { rstart: +$("#sgFrom").value, rend: +$("#sgTo").value });
    d.close(); try { await mini("/api/music/generate", b); $("#muMsg").textContent = "Wird auf dem Mini-PC erzeugt – Fortschritt im Cockpit unter „Aufgaben“."; } catch (e) { $("#muMsg").textContent = e.message; }
  };
  d.showModal();
}
$("#muWrite").onclick = () => { const st = $("#muCaption").value || "fröhlicher deutscher Pop"; go("chat"); newChat(); $("#input").value = `Schreib mir einen deutschen Liedtext (Stil: ${st}) mit [Strophe], [Refrain] und [Bridge]. Nur den Text, ohne Erklärung.`; $("#input").focus(); };
let lastJobName = "";
setInterval(() => { const j = (S.st && S.st.job) || {}; if (lastJobName && !j.running && /^Song/.test(lastJobName)) { toast("Song fertig! 🎵"); if ($("#v-music").classList.contains("on")) loadMusic(); } lastJobName = j.running ? j.name : ""; }, 3000);

// ---------------------------------------------------------------- Updates
function vt(v) { const n = String(v || "0").match(/\d+/g) || [0]; return n.slice(0, 3).map(Number).concat([0, 0, 0]).slice(0, 3); }
function vNewer(a, b) { const x = vt(a), y = vt(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; }
async function loadUpdates(force) {
  if (force) { try { const r = await local("/app_check", {}); S.appUpd = Object.assign({}, S.appUpd, { latest: r.latest || "", remote: r.remote || "", error: r.error || "" }); } catch (e) { /* */ } try { await mini("/api/updates/check", {}); await new Promise((r) => setTimeout(r, 2500)); } catch (e) { /* */ } }
  const au = S.appUpd || {}, wu = { cur: S.appVer || S.ver || "", latest: au.latest || "", state: au.state || "" };
  try {
    const d = await mini("/api/updates"); const newer = d.app_latest && vNewer(d.app_latest, d.app); S.updLatest = newer ? d.app_latest : ""; const bn = (v) => +(String(v || "").match(/\d+/) || [0])[0]; const ll = d.llama_latest && d.llama && bn(d.llama_latest) > bn(d.llama);
    const html = `<span>Mini-PC (Studio)<br><span class="v">${esc(d.app)}${newer ? " → " + esc(d.app_latest) : ""}</span></span>${newer ? '<button class="btn sm pri" data-up="app">Aktualisieren</button>' : `<span class="tag ok" title="Neueste Version auf GitHub">aktuell · GitHub ${esc(d.app_remote || d.app)}</span>`}
      <span>KI-Laufzeit (llama.cpp)<br><span class="v">${esc(d.llama || "–")}${ll ? " → " + esc(d.llama_latest) : ""}</span></span>${ll ? '<button class="btn sm pri" data-up="all">Aktualisieren</button>' : '<span class="tag ok">aktuell</span>'}
      <span>Ubuntu-Pakete<br><span class="v">${d.apt == null ? "unbekannt" : d.apt === 0 ? "keine offen" : d.apt + " verfügbar"}</span></span>${d.apt ? '<button class="btn sm" data-up="all">Installieren</button>' : '<span class="tag ok">aktuell</span>'}
      <span>Windows-Programm<br><span class="v">${esc(wu.cur)}${wu.latest ? " → " + esc(wu.latest) : ""}</span></span>${wu.latest ? `<button class="btn sm pri" data-wup>${wu.state === "lädt" || wu.state === "installiert" ? "wird installiert …" : "Jetzt aktualisieren"}</button>` : `<span class="tag ok" title="Neueste Version auf GitHub">aktuell · GitHub ${esc(au.remote || wu.cur)}</span>`}
      <span>Update-Sperre<br><span class="v">ältere Versionen werden nie installiert</span></span><span class="tag ok">an</span>`;
    $("#updBox").innerHTML = html + (au.error ? `<span class="muted" style="font-size:12px">Prüfung: ${esc(au.error)}</span>` : ""); $("#updList").innerHTML = `<div class="upd">${html}</div>`;
    $$("[data-wup]").forEach((b) => b.onclick = async () => { try { await local("/app_update", {}); toast("Windows-Programm wird aktualisiert – es startet gleich neu."); } catch (e) { toast(e.message); } });
    $$("[data-up]").forEach((b) => b.onclick = async () => { try { await mini(b.dataset.up === "app" ? "/api/app/update" : "/api/updates/run", { llama: true }); toast("Update gestartet – Fortschritt im Cockpit."); } catch (e) { toast(e.message); } });
  } catch (e) { $("#updBox").innerHTML = `<span class="muted">${esc(e.message)}</span>`; }
}

// ---------------------------------------------------------------- Werkzeuge verbinden
const cpy = (t) => { try { navigator.clipboard.writeText(t); toast("Kopiert"); } catch (e) { toast("Kopieren nicht möglich"); } };
function toolCfg(base, key, model) {
  const k = key || "DEIN_SCHLÜSSEL";
  return [
    ["Claude Code", `set ANTHROPIC_BASE_URL=${base}\nset ANTHROPIC_AUTH_TOKEN=${k}\nset ANTHROPIC_MODEL=${model}\nclaude`],
    ["VS Code / Continue / OpenCode (OpenAI-kompatibel)", `Adresse: ${base}/v1\nSchlüssel: ${k}\nModell: ${model}`],
  ];
}
async function loadTools(fresh) {
  try {
    const d = await mini("/api/apikeys"); const base = d.base_ip || d.base || "http://butchies-ki";
    $("#tkList").innerHTML = (d.keys || []).length ? `<div class="upd">${d.keys.map((k) => `<span>${esc(k.name)}<br><span class="v">${esc(k.prefix)}${k.last_used ? " · zuletzt " + new Date(k.last_used * 1000).toLocaleString("de-DE") : " · noch nie benutzt"}</span></span><button class="btn sm" data-rv="${esc(k.id)}">Sperren</button>`).join("")}</div>` : '<span class="muted">Noch kein Schlüssel angelegt.</span>';
    $$("[data-rv]").forEach((b) => b.onclick = async () => { if (await ask("Schlüssel sperren? Das Werkzeug damit kann die KI danach nicht mehr nutzen.", "Sperren", true)) { await mini("/api/apikeys/revoke", { id: b.dataset.rv }); loadTools(); } });
    $("#tkCfg").innerHTML = toolCfg(base, fresh, d.model || "butchies-ki").map(([t, c]) => `<h4 style="margin:14px 0 4px">${esc(t)}</h4><pre class="cfg">${esc(c.replace(/\\n/g, "\n"))}</pre><button class="btn sm" data-cp="${esc(c)}">Kopieren</button>`).join("");
    $$("[data-cp]").forEach((b) => b.onclick = () => cpy(b.dataset.cp.replace(/\\n/g, "\n")));
  } catch (e) { $("#tkList").innerHTML = `<span class="muted">${esc(e.message)}</span>`; }
}
$("#tkNew").onclick = async () => {
  try {
    const d = await mini("/api/apikeys/create", { name: $("#tkName").value.trim() || "Werkzeug" }); $("#tkName").value = "";
    const b = $("#tkNewBox"); b.hidden = false; b.innerHTML = `<span>Dein neuer Schlüssel (wird nur jetzt angezeigt)<br><span class="v" style="user-select:all">${esc(d.key)}</span></span><button class="btn sm pri" id="tkCp">Kopieren</button>`;
    $("#tkCp").onclick = () => cpy(d.key); loadTools(d.key);
  } catch (e) { toast(e.message); }
};

// ---------------------------------------------------------------- Token-Rechner
let CLOUD = [{ n: "Cloud-KI A", pin: 3, pout: 15, tps: 60 }, { n: "Cloud-KI B", pin: 1.25, pout: 10, tps: 80 }];
try { CLOUD = JSON.parse(localStorage.getItem("bks-cloud")) || CLOUD; } catch (e) { /* */ }
let ORDER = null;
function cmpList() {
  const ins = (S.models && S.models.installed) || []; const tps = (S.st && S.st.llama && S.st.llama.tps) || 0;
  const loc = (ins.length ? ins : [{ name: "Lokale KI" }]).slice(0, 3).map((m) => ({ n: m.name.replace(/-Instruct.*|\.gguf$/i, ""), l: 1, tps: m.active && tps ? tps : /coder/i.test(m.name) ? 15 : /gpt-oss/i.test(m.name) ? 13 : 10, w: 45 }));
  return [...loc, ...CLOUD.map((c) => ({ ...c, l: 0 }))];
}
function calc(a) { const i = +$("#cIn").textContent, o = +$("#cOut").textContent, m = +$("#perMonth").value || 0, ct = +$("#ct").value || 0; const sec = o / a.tps + (a.l ? i / 120 : 1); const cost = a.l ? (a.w * sec / 3600 / 1000 * ct / 100) : (i * a.pin + o * a.pout) / 1e6; return { sec, cost, month: cost * m }; }
const eur = (x) => x < 0.01 ? de(x * 100, 3) + " ct" : de(x, 2) + " €";
function renderCmp() {
  const L = cmpList(); if (!ORDER || ORDER.length !== L.length) ORDER = L.map((_, i) => i);
  const r = L.map(calc), maxM = Math.max(...r.map((x) => x.month), 1e-9), maxS = Math.max(...r.map((x) => x.sec)); const best = r.indexOf(r.reduce((a, b) => a.month < b.month ? a : b));
  $("#cmp").style.gridTemplateColumns = `repeat(${Math.min(5, L.length)},1fr)`;
  $("#cmp").innerHTML = ORDER.map((k) => { const a = L[k], x = r[k]; const ci = k - (L.length - CLOUD.length); return `<div class="ccard" draggable="true" data-k="${k}"><div class="hd"><b>${esc(a.n)}</b><span class="loc ${a.l ? "l" : "c"}">${a.l ? "lokal" : "Cloud"}</span><span class="grip">⋮⋮</span></div>
    <div class="metric"><div class="mh">pro Antwort<b>${eur(x.cost)}</b></div></div>
    <div class="metric"><div class="mh">pro Monat<b>${eur(x.month)}</b></div><div class="bar"><i style="width:${Math.max(2, x.month / maxM * 100)}%"></i></div></div>
    <div class="metric"><div class="mh">Dauer<b>${x.sec.toFixed(0)} s</b></div><div class="bar alt"><i style="width:${x.sec / maxS * 100}%"></i></div></div>
    <div class="metric"><div class="mh">${a.l ? "Strom" : "Preis / 1 Mio. (ein/aus)"}<b>${a.l ? a.w + " W" : `<span class="price" data-ci="${ci}">$${a.pin} / $${a.pout}</span>`}</b></div></div>
    <div class="metric"><div class="mh">Daten verlassen das Haus<b>${a.l ? "nein" : "ja"}</b></div></div>${k === best ? '<span class="winner">💰 günstigste</span>' : ""}</div>`; }).join("");
  let dragK = null;
  $$(".ccard").forEach((c) => { c.ondragstart = () => { dragK = +c.dataset.k; c.classList.add("drag"); }; c.ondragend = () => c.classList.remove("drag"); c.ondragover = (e) => { e.preventDefault(); c.classList.add("over"); }; c.ondragleave = () => c.classList.remove("over"); c.ondrop = (e) => { e.preventDefault(); const to = +c.dataset.k, a = ORDER.indexOf(dragK), b = ORDER.indexOf(to); ORDER[a] = to; ORDER[b] = dragK; renderCmp(); }; });
  $$(".price").forEach((p) => p.onclick = () => { const c = CLOUD[+p.dataset.ci]; const v = prompt("Name; Preis Eingabe; Preis Ausgabe (je 1 Mio. Tokens, $)", `${c.n}; ${c.pin}; ${c.pout}`); if (!v) return; const [n, a, b] = v.split(";").map((s) => s.trim()); Object.assign(c, { n: n || c.n, pin: +a || c.pin, pout: +b || c.pout }); localStorage.setItem("bks-cloud", JSON.stringify(CLOUD)); renderCmp(); });
  drawBars(L, r); drawPie(L, r);
}
function drawBars(L, r) { const c = $("#bars"); const f = fit(c); if (!f) return; const [g, w, h] = f; g.clearRect(0, 0, w, h); const max = Math.max(...r.map((x) => x.sec)); const bh = Math.min(28, (h - 20) / L.length - 10), gap = 10;
  ORDER.forEach((k, i) => { const y = 10 + i * (bh + gap), x0 = 150, bw = (w - x0 - 60) * r[k].sec / max; g.fillStyle = css("--muted"); g.font = "600 12.5px " + css("--fb"); g.textAlign = "right"; g.fillText(L[k].n.slice(0, 20), x0 - 10, y + bh / 2 + 4);
    const gr = g.createLinearGradient(x0, 0, x0 + bw, 0); gr.addColorStop(0, hex(css("--a"))); gr.addColorStop(1, hex(css("--b"))); g.fillStyle = L[k].l ? gr : hex(css("--info")); g.beginPath(); g.roundRect(x0, y, Math.max(4, bw), bh, 8); g.fill(); g.fillStyle = css("--text"); g.textAlign = "left"; g.fillText(r[k].sec.toFixed(0) + " s", x0 + bw + 8, y + bh / 2 + 4); }); }
function drawPie(L, r) { const c = $("#pie"), g = c.getContext("2d"); g.clearRect(0, 0, 200, 200); const tot = r.reduce((s, x) => s + x.month, 0) || 1; let a0 = -Math.PI / 2; const cols = [hex(css("--a")), hex(css("--b")), hex(css("--ok")), hex(css("--info")), hex(css("--warn"))];
  r.forEach((x, i) => { const a1 = a0 + x.month / tot * Math.PI * 2; g.beginPath(); g.arc(100, 100, 90, a0, a1); g.arc(100, 100, 56, a1, a0, true); g.closePath(); g.fillStyle = cols[i % 5]; g.fill(); a0 = a1; });
  g.fillStyle = css("--text"); g.font = "800 18px " + css("--fh"); g.textAlign = "center"; g.fillText(eur(tot), 100, 104); g.font = "12px " + css("--fb"); g.fillStyle = css("--muted"); g.fillText("alle zusammen", 100, 122);
  $("#pieLeg").innerHTML = L.map((a, i) => `<div style="display:flex;gap:8px;align-items:center"><i style="width:10px;height:10px;border-radius:3px;background:${cols[i % 5]}"></i>${esc(a.n)}<b style="margin-left:auto">${eur(r[i].month)}</b></div>`).join(""); }
let tokT = 0;
function tokInfo(txt) { const e = $("#tokInfo"); if (e) e.textContent = txt; }
function tokCount() {
  const t = $("#tokText").value; $("#cIn").textContent = Math.max(1, Math.round(t.length / 4.2)); renderCmp();
  clearTimeout(tokT); tokT = setTimeout(async () => {
    try { const r = await mini("/api/tokenize", { text: t }); if (t !== $("#tokText").value) return; $("#cIn").textContent = r.tokens; S.ctxMax = r.ctx || S.ctxMax;
      tokInfo((r.real ? "Echt gezählt (Tokenizer des Modells)" : "Geschätzt (KI ist aus)") + (S.ctxMax ? " · Gedächtnis: " + r.tokens + " von " + S.ctxMax + " belegt, " + Math.max(0, S.ctxMax - r.tokens) + " frei" : "")); renderCmp(); }
    catch (e) { tokInfo("Geschätzt (Mini-PC nicht erreichbar)"); }
  }, 350);
}
$("#tokText").oninput = tokCount; $("#perMonth").oninput = renderCmp; $("#ct").oninput = () => { saveCfg({ power_ct: +$("#ct").value || 32 }); renderCmp(); };
$("#tokVid").onclick = async () => {
  // Öffnet das Video im normalen Browser (stabil, Sprache funktioniert dort sicher); Notlösung: Fenster im Programm
  const cs = getComputedStyle(document.body), vars = {}; for (const k of ["a", "b", "bg", "bg2", "text", "muted", "glow"]) vars[k] = cs.getPropertyValue("--" + k).trim();
  try { const r = await local("/video", { vars }); if (r && r.ok !== false) return; } catch (e) { /* weiter */ }
  $("#tvDlg").showModal(); setTimeout(() => { $("#tvFrame").src = "token-video.html?" + Date.now(); }, 120);
};
$("#tvDlg").addEventListener("close", () => { $("#tvFrame").src = "about:blank"; });
$("#tokLast").onclick = () => { if (S.lastTokens) { $("#cOut").textContent = S.lastTokens; $("#cOutL").textContent = "Antwort (echt gezählt)"; renderCmp(); } else if (S.lastAnswer) { $("#cOut").textContent = Math.max(1, Math.round(S.lastAnswer.length / 4.2)); renderCmp(); } else toast("Noch keine Antwort in diesem Programmstart."); };

// ---------------------------------------------------------------- Einstellungen
function openSet(sec) { $("#setDlg").showModal(); showSec(sec || "allg"); fillSettings(); try { loadMiniBackend(); syncImgBar(); renderImgStatus(); } catch (e) { /* */ } }
function showSec(sec) { $$(".set nav .snav").forEach((b) => b.classList.toggle("on", b.dataset.s === sec)); $$(".set section").forEach((x) => x.classList.toggle("on", x.id === "s-" + sec)); if (sec === "konto") loadDevices(); if (sec === "upd") loadUpdates(true); if (sec === "tools") loadTools(); if (sec === "opt") { optScan("mini"); optScan("pc"); } if (sec === "log") loadLogs(); if (sec === "mem") loadMem(); }
$$(".set nav .snav").forEach((b) => b.onclick = () => showSec(b.dataset.s));
$("#openSettings").onclick = () => openSet("allg"); $("#designBtn").onclick = () => openSet("design"); $("#setDone").onclick = () => $("#setDlg").close();
$("#quitBtn").onclick = () => playBye();
$("#seeStart").onclick = () => { $("#setDlg").close(); replay(); };
$("#seeEnd").onclick = () => { $("#setDlg").close(); const g = $("#goodbye"); g.hidden = false; requestAnimationFrame(() => g.classList.add("show")); setTimeout(() => g.classList.add("closing"), 2600); setTimeout(() => { g.classList.remove("show", "closing"); g.hidden = true; }, 4300); };
function fillSettings() {
  $$("[data-cfg]").forEach((el) => { const v = S.cfg[el.dataset.cfg]; el.value = el.hasAttribute("data-bool") ? String(v !== false) : (v ?? ""); });
  $$("[data-cfgsw]").forEach((el) => el.classList.toggle("on", S.cfg[el.dataset.cfgsw] !== false && S.cfg[el.dataset.cfgsw] !== undefined));
  $("#swShowThink").classList.toggle("on", S.cfg.show_think !== false);
  const st = S.st || {}; $("#swSleep").classList.toggle("on", !!st.sleep_enabled); $("#sleepMin").value = String(st.sleep_minutes || 5);
  $("#hostInfo").textContent = (S.cfg.host || "–") + (S.cfg.ip ? " · " + S.cfg.ip : "");
  $("#wolInfo").textContent = S.cfg.mac ? "MAC " + S.cfg.mac.toUpperCase() : "MAC noch unbekannt – einmal verbinden";
  $("#verInfo").textContent = "Windows-Programm " + (S.ver || "") + (st.version ? " · Mini-PC " + st.version : "");
  const g = (S.gpus || []).find((x) => x.dedicated) || (S.gpus || [])[0];
  { const yv = $("#yueWhere"); if (yv && NATIVE() && !S.vkDevs && !S.vkBusy) { S.vkBusy = true; local("/vk_list").then((r) => { S.vkDevs = r.devs || []; }).catch(() => { S.vkDevs = []; }); }
    if (yv && S.vkDevs) { const cur = String(S.cfg.yue_where || "pc"); const o = '<option value="pc">Automatisch (stärkste Karte am PC)</option>' + S.vkDevs.map((x) => `<option value="${x.index}">${esc(x.name)}${x.uma ? " – Prozessor-Grafik, geteilter Speicher" : " – eigener Grafikspeicher"} (am PC)</option>`).join("") + '<option value="mini">Mini-PC (Vega 8, bis ca. 48 GB geteilter Speicher)</option>'; if (yv.dataset.o !== o) { yv.innerHTML = o; yv.dataset.o = o; } yv.value = cur; } }
  { const dv = $("#gpuDev"); const cur = String(S.cfg.gpu_device || "auto"); const opts = '<option value="auto">Automatisch</option>' + (S.gpus || []).map((x) => `<option value="${x.index}">${esc(x.name)}</option>`).join(""); if (dv.dataset.o !== opts) { dv.innerHTML = opts; dv.dataset.o = opts; } dv.value = cur; }
  $("#yueSetup").hidden = !!S.yue_ready; $("#yueSub").textContent = S.yue_ready ? "Bereit – im Musik-Fenster unter „Engine“ auswählen" : "Zweite Musik-Engine, näher an Suno – Songs dauern deutlich länger (ca. 4,5 GB). Ist sie schon eingerichtet und der Knopf erscheint wieder: Das ist ein Update, die Modelle bleiben.";
  $("#musSetup").hidden = !!S.music_ready; $("#musSub").textContent = S.music_ready ? "Songs entstehen auf deiner Grafikkarte – bei Spielen übernimmt der Mini-PC" : "Songs auf deiner Grafikkarte statt auf dem Mini-PC (ca. 6 GB)";
  { const f = S.fast || {}; $("#fastSetup").hidden = !!f.ready; $("#fastSub").textContent = !f.ready ? "Läuft auf deiner Grafikkarte und ist für Mini-PC, Handy und Werkzeuge im Heimnetz abrufbar (ca. 12 GB)" : f.paused ? "Pausiert – ein Spiel läuft" : f.running ? (f.registered ? "Läuft und ist im Heimnetz erreichbar" : "startet …") : "Bereit – Schalter einschalten zum Starten"; }
  $("#gpuName").textContent = g ? g.name : (S.gpus ? "Keine Grafikkarte gefunden" : "suche Grafikkarte …"); $("#gpuSub").textContent = g ? (g.dedicated ? "in diesem PC gefunden" : "Prozessor-Grafik") : "";
  if (NATIVE()) local("/autostart_state", {}).then((d) => $("#swAutostart").classList.toggle("on", !!d.result)).catch(() => {});
  renderThemes(); renderKiLevels();
}
$$("[data-cfg]").forEach((el) => el.onchange = () => { let v = el.value; if (el.hasAttribute("data-bool")) v = v === "true"; else if (el.type === "number") v = +v; saveCfg({ [el.dataset.cfg]: v }); if (el.dataset.cfg === "auto_update") mini("/api/updates/auto", { on: v }).catch(() => {}); if (el.dataset.cfg === "fontsize") document.body.dataset.fontsize = v; });
$$("[data-cfgsw]").forEach((el) => el.onclick = () => { el.classList.toggle("on"); saveCfg({ [el.dataset.cfgsw]: el.classList.contains("on") }); });
$("#swShowThink").onclick = () => { const on = !$("#swShowThink").classList.contains("on"); $("#swShowThink").classList.toggle("on", on); saveCfg({ show_think: on }); renderChat(); };
$("#swAutostart").onclick = () => { const on = !$("#swAutostart").classList.contains("on"); $("#swAutostart").classList.toggle("on", on); local("/config", { autostart: on }).catch(() => {}); };
$("#swSleep").onclick = async () => { const on = !$("#swSleep").classList.contains("on"); $("#swSleep").classList.toggle("on", on); try { await mini("/api/settings", { sleep_enabled: on }); } catch (e) { toast(e.message); } };
$("#sleepMin").onchange = async () => { try { await mini("/api/settings", { sleep_minutes: +$("#sleepMin").value }); } catch (e) { toast(e.message); } };
$("#wolTest").onclick = () => sys("wake");
function renderThemes() {
  $("#dz").innerHTML = THEMES.map(([t, s, n, d]) => `<button class="dcard ${document.body.dataset.theme === t ? "on" : ""}" data-t="${t}"><div data-theme="${t}" data-skin="${s}" style="background:var(--bg)"><div class="dmini"><div class="s"><i></i><i></i><i></i><i></i></div><div class="m"><i></i><i class="u"></i><i></i><b></b></div></div><div class="n" style="font-family:var(--fh)">${n}<small>${d}</small></div></div></button>`).join("");
  $$(".dcard").forEach((b) => b.onclick = () => { applyTheme(b.dataset.t); saveCfg({ theme: b.dataset.t }); });
}
function renderKiLevels() {
  const ins = (S.models && S.models.installed) || [];
  $("#kiLevels").innerHTML = ins.map((m) => `<div class="row2"><div><b>${esc(m.name.replace(/-Instruct.*/i, ""))}</b><small>${esc(info(m.name)[1] || "")}</small></div><div class="seg r" data-f="${esc(m.file)}">${["auto", "low", "medium", "high"].map((l) => `<button data-l="${l}" class="${levelOf(m.file, m.name) === l ? "on" : ""}">${LEVEL_DE[l]}</button>`).join("")}</div></div>`).join("") || '<p class="muted">Noch keine KI installiert.</p>';
  $$("#kiLevels .seg button").forEach((b) => b.onclick = () => { const f = b.parentElement.dataset.f; saveCfg({ levels: { ...(S.cfg.levels || {}), [f]: b.dataset.l } }); renderKiLevels(); renderPicker(false); });
}
async function loadDevices() {
  try {
    const { devices } = await mini("/api/devices", {});
    $("#devs").innerHTML = devices.map((d) => `<div class="dev"><svg class="ico"><use href="#${/Taskleiste/.test(d.name) ? "i-tray" : /Android|iPhone/.test(d.name) ? "i-chat" : "i-globe"}"/></svg><div><b>${esc(/Taskleiste/.test(d.name) ? "Windows-Programm" : d.name)}</b><small>zuletzt aktiv ${new Date(d.seen * 1000).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}</small></div>${d.current ? '<span class="tag ok" style="margin-left:auto">dieses Gerät</span>' : `<button class="btn sm" data-rv="${d.id}">Abmelden</button>`}</div>`).join("");
    $$("[data-rv]").forEach((b) => b.onclick = async () => { try { await mini("/api/devices/revoke", { id: b.dataset.rv }); loadDevices(); } catch (e) { toast(e.message); } });
  } catch (e) { $("#devs").innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
}
$("#pwBtn").onclick = async () => { try { await mini("/api/password", { old: $("#pwOld").value, new: $("#pwNew").value, linux: true }); $("#pwMsg").textContent = "Passwort geändert – andere Geräte müssen sich neu anmelden."; $("#pwOld").value = $("#pwNew").value = ""; } catch (e) { $("#pwMsg").textContent = e.message; } };
$("#logoutBtn").onclick = async () => { if (!(await ask("Auf diesem PC abmelden?", "Abmelden"))) return; try { await mini("/api/logout", {}); } catch (e) { /* */ } await local("/logout", {}); $("#setDlg").close(); showGate("login"); };

// ---------------------------------------------------------------- Start
window.onShown = () => { window._lastReplay = Date.now(); poll(); if (S.cfg && S.cfg.anim_start !== false) replay(); };
// ✕ mit „In die Taskleiste“: Abschied zeigen, dann nur verstecken (Programm läuft unten rechts weiter)
let hideRunning = false;
window.playHide = () => {
  const fin = () => { const g = $("#goodbye"); g.classList.remove("show", "closing"); g.hidden = true; hideRunning = false; };
  const hide = () => { if (NATIVE()) window.pywebview.api.hide(); setTimeout(fin, 300); };
  if (hideRunning) return; hideRunning = true;
  if (S.cfg.anim_end === false) { hide(); return; }
  const g = $("#goodbye"); g.hidden = false; requestAnimationFrame(() => g.classList.add("show"));
  setTimeout(() => g.classList.add("closing"), 2600);
  setTimeout(hide, 4300);
};
// ---- eigene Fensterleiste, automatisches Anpassen, Bildschirm-Wahl
function openSplit(e) {
  document.querySelectorAll(".splitmenu").forEach((x) => x.remove());
  const m = document.createElement("div"); m.className = "splitmenu";
  m.innerHTML = '<div class="muted" style="padding:6px 10px;font-size:12px">In neuem Fenster öffnen – auf anderen Bildschirm ziehen</div>' + [["cockpit", "Cockpit"], ["chat", "Chat"], ["music", "Musik"], ["models", "Modelle"], ["ext", "Erweiterungen"], ["tokens", "Token-Rechner"]].map((v) => `<button data-v="${v[0]}">${v[1]}</button>`).join("");
  document.body.appendChild(m);
  m.onclick = async (ev) => { const b = ev.target.closest("button"); if (!b) return; m.remove(); try { await window.pywebview.api.open_view(b.dataset.v); } catch (x) { toast("Fenster ließ sich nicht öffnen"); } };
  setTimeout(() => document.addEventListener("click", function h(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener("click", h); } }), 0);
}
function setupWindowBar() {
  if (!NATIVE()) return;
  document.body.classList.add("native"); $("#wbar").hidden = false;
  const api = window.pywebview.api;
  let subMax = false;
  $("#wbMin").onclick = () => (SUB ? api.win_min() : api.minimize());
  $("#wbMax").onclick = async () => { if (SUB) { subMax = !subMax; await api.win_max(subMax); } else await api.maximize(); };
  $("#wbFull").onclick = () => api.fullscreen(!!SUB);
  document.addEventListener("keydown", (e) => { if (e.key === "F11") { e.preventDefault(); api.fullscreen(!!SUB); } });
  $("#wbClose").onclick = () => { if (SUB) api.win_close(); else if (S.cfg.close_to_tray !== false) window.playHide(); else playBye(); };
  $("#wbScreen").hidden = SUB; if (!SUB) $("#wbScreen").onclick = (e) => openSplit(e);
  document.querySelector(".wdrag").ondblclick = () => $("#wbMax").onclick();
}
window.addEventListener("pywebviewready", () => { if (!document.body.classList.contains("native")) setupWindowBar(); });
function fitLayout() { $("#app").classList.toggle("narrow", window.innerWidth < 1000); }
window.addEventListener("resize", fitLayout); fitLayout();
window.onShown = () => { if (!SUB && S.cfg && S.cfg.anim_start !== false) replay(); };
(async function init() {
  try { const d = await local("/state"); S.cfg = d.config; S.ver = d.version; } catch (e) { /* */ }
  setupWindowBar();
  applyTheme(S.cfg.theme || "himmel"); document.body.dataset.fontsize = S.cfg.fontsize || "normal";
  $("#ct").value = S.cfg.power_ct || 32;
  if (S.cfg.sidebar === "closed") $("#app").classList.add("collapsed");
  if (SUB || S.cfg.anim_start === false) $("#splash").classList.add("leave"); else { $("#splash").onclick = leave; setTimeout(leave, 3400); }
  try { S.chats = (await local("/chats")).chats || []; } catch (e) { S.chats = []; }
  renderRecent(); renderChat(); tokCount();
  if (SUB) { document.body.classList.add("sub"); $("#app").classList.add("collapsed"); }
  go(SUB ? (TITLES[SUBVIEW] || SUBVIEW === "chat" ? SUBVIEW : "cockpit") : S.cfg.start_page === "cockpit" ? "cockpit" : "chat");
  await poll(); loadModels(true); setInterval(poll, 2500);
  $("#input").focus();
})();

// ---------------------------------------------------------------- Cockpit: Warteschlange, Sensor, Konsole
$$("dialog.bdlg [data-close]").forEach((b) => b.onclick = () => b.closest("dialog").close());
let qF = "all";
function hm(t) { return t ? new Date(t * 1000).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) : ""; }
function renderQueue() {
  const j = S.job || {}, q = j.queue || [], h = (j.history || []).slice().reverse();
  $("#qSum").textContent = (j.running ? "1 läuft" : "nichts läuft") + " · " + q.length + " warten";
  let html = "";
  if (j.running && (qF === "all" || qF === "run")) html += `<div class="qi"><span class="st">läuft</span><div><b>${esc(j.name)}</b><small>${esc(j.text || "")} · ${j.percent} %</small><div class="blocks" id="qRunBlocks"></div></div><div class="acts"><button class="btn sm danger" data-q="cancel_running">Abbrechen</button></div></div>`;
  if (qF === "all" || qF === "wait") html += q.map((x, i) => `<div class="qi"><span class="st">Platz ${i + 1}</span><div><b>${esc(x.name)}</b><small>wartet seit ${hm(x.added)}</small></div><div class="acts">${i ? `<button class="btn sm" data-q="up" data-id="${x.id}" title="nach vorne">↑</button>` : ""}<button class="btn sm" data-q="now" data-id="${x.id}">Jetzt</button><button class="btn sm" data-q="cancel" data-id="${x.id}" title="abbrechen">✕</button></div></div>`).join("");
  if (qF === "all" || qF === "done") html += h.map((x) => `<div class="qi done"><span class="st ${x.ok ? "ok" : "err"}">${x.ok ? "fertig" : x.error === "abgebrochen" ? "abgebrochen" : "Fehler"}</span><div><b>${esc(x.name)}</b><small>${hm(x.start)} – ${hm(x.end)}${x.ok || x.error === "abgebrochen" ? "" : " · " + esc(x.error)}</small></div><span></span></div>`).join("");
  $("#qList").innerHTML = html || '<span class="muted">Hier ist gerade nichts.</span>';
  const rb = $("#qRunBlocks"); if (rb) blocks(rb, j.percent);
  $$("#qList [data-q]").forEach((b) => b.onclick = async () => {
    if (b.dataset.q === "cancel_running" && !(await ask("Laufende Aufgabe abbrechen?", "Abbrechen", true))) return;
    try { const r = await mini("/api/jobs/queue", { action: b.dataset.q, id: b.dataset.id ? +b.dataset.id : null }); S.job = r.job; renderQueue(); } catch (e) { toast(e.message); }
  });
}
$("#taskCard").onclick = () => { renderQueue(); $("#qDlg").showModal(); };
$$("#qFilter button").forEach((b) => b.onclick = () => { $$("#qFilter button").forEach((x) => x.classList.toggle("on", x === b)); qF = b.dataset.f; renderQueue(); });
$("#qClear").onclick = async () => { if (!(await ask("Alle wartenden Aufgaben abbrechen?", "Alle abbrechen", true))) return; try { const r = await mini("/api/jobs/queue", { action: "clear" }); S.job = r.job; renderQueue(); } catch (e) { toast(e.message); } };
$("#sensorSel").onchange = async (e) => { try { await mini("/api/sensor", { id: e.target.value }); toast("Temperatur-Sensor gewechselt."); } catch (er) { toast(er.message); } };

let conPw = "", conHist = [], conIdx = 0;
function conOut(html) { const t = $("#term"); t.insertAdjacentHTML("beforeend", html); t.scrollTop = t.scrollHeight; }
async function conRun(cmd) {
  if (!cmd) return;
  if (!conPw) { conPw = await askPw(); if (!conPw) return; }
  conHist.push(cmd); conIdx = conHist.length;
  conOut(`<div><span class="pr">${esc((S.st && S.st.host) || "butchies-ki")}:~#</span> ${esc(cmd)}</div>`);
  try { const r = await mini("/api/console/exec", { cmd, password: conPw }); conOut(`<div class="${r.code ? "er" : ""}">${esc(r.out || (r.code ? "(Fehlercode " + r.code + ")" : "✓ erledigt"))}</div>`); }
  catch (e) { if (/Passwort/.test(e.message)) conPw = ""; conOut(`<div class="er">${esc(e.message)}</div>`); }
}
function askPw() {
  return new Promise((res) => {
    const d = document.createElement("dialog"); d.className = "bdlg"; d.style.width = "min(360px,90vw)";
    d.innerHTML = '<div class="dlg-h"><h2>Passwort</h2></div><p class="muted" style="font-size:13px">Die Konsole kann alles auf dem Mini-PC ändern. Bitte bestätige mit deinem Passwort.</p><form method="dialog"><input type="password" class="inp" style="width:100%" autofocus><div class="dlg-f"><span style="flex:1"></span><button type="button" class="btn" data-no>Abbrechen</button><button class="btn pri" value="ok">Öffnen</button></div></form>';
    document.body.appendChild(d); d.querySelector("[data-no]").onclick = () => d.close("no"); d.showModal();
    d.onclose = () => { const v = d.returnValue === "ok" ? d.querySelector("input").value : ""; d.remove(); res(v); };
  });
}
$("#conBtn").onclick = () => { $("#conHost").textContent = ((S.st && S.st.host) || "butchies-ki") + " · " + ((S.st && S.st.ip) || S.cfg.ip || ""); $("#cDlg").showModal(); $("#conIn").focus(); };
$("#conForm").onsubmit = (e) => { e.preventDefault(); const v = $("#conIn").value.trim(); $("#conIn").value = ""; conRun(v); };
$("#conIn").onkeydown = (e) => { if (e.key === "ArrowUp" && conIdx > 0) { conIdx--; e.target.value = conHist[conIdx]; e.preventDefault(); } if (e.key === "ArrowDown") { conIdx = Math.min(conHist.length, conIdx + 1); e.target.value = conHist[conIdx] || ""; e.preventDefault(); } };
$$("#conQuick [data-c]").forEach((b) => b.onclick = () => conRun(b.dataset.c));

{ const f = () => { const v = +$("#muLen").value; $("#muLenV").textContent = Math.floor(v / 60) + ":" + String(v % 60).padStart(2, "0"); }; $("#muLen").addEventListener("input", f); f(); }

// ---- Song-Menü wie bei Suno
const QUEUE = [];
document.addEventListener("ended", (e) => { if (e.target.tagName === "AUDIO" && QUEUE.length) { const a = document.querySelector(`audio[src*="${QUEUE.shift()}"]`); if (a) { a.scrollIntoView({ block: "center" }); a.play(); } } }, true);
function songMenu(btn, x) {
  document.querySelectorAll(".songmenu").forEach((m) => m.remove());
  const card = btn.closest(".song"), u = "/mini/api/music/" + x.id, name = (x.title || "Song");
  const click = (sel) => card.querySelector(sel).click();
  const items = [
    ["Remix", null], ["Cover / neuer Stil", () => click('[data-sact="cover"]')], ["Verlängern", () => click('[data-sact="extend"]')], ["Abschnitt neu", () => click('[data-sact="repaint"]')], ["Stil & Text übernehmen", () => click('[data-sact="reuse"]')],
    ["Bearbeiten", null], ["Umbenennen", () => click("[data-sren]")],
    ["Teilen / Speichern", null], ["Teilen …", async () => { try { const r = await fetch(u + ".mp3?t=" + TOKEN); const f = new File([await r.blob()], name + ".mp3", { type: "audio/mpeg" }); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: name }); else { const a = document.createElement("a"); a.href = u + ".mp3?t=" + TOKEN; a.download = name + ".mp3"; a.click(); toast("Teilen geht hier nicht – MP3 wird gespeichert"); } } catch (e) { toast("Teilen abgebrochen"); } }],
    ["Download MP3 (320 kbit/s)", () => { const a = document.createElement("a"); a.href = u + ".mp3?t=" + TOKEN; a.download = name + ".mp3"; a.click(); }],
    ...(x.wav ? [["Download WAV (verlustfrei)", () => { const a = document.createElement("a"); a.href = u + ".wav?t=" + TOKEN; a.download = name + ".wav"; a.click(); }]] : []),
    ["Organisieren", null], ["Als Nächstes abspielen", () => { QUEUE.push(x.id); toast("In der Warteschlange (" + QUEUE.length + ")"); }],
    ["Zu Favoriten ★", () => click("[data-fav]")],
    ["Löschen", null], ["In den Papierkorb", () => click("[data-sdel]")]
  ];
  const m = document.createElement("div"); m.className = "songmenu";
  items.forEach(([l, f]) => { const e = document.createElement(f ? "button" : "div"); e.textContent = l; if (f) e.onclick = () => { m.remove(); f(); }; else e.className = "sh"; m.appendChild(e); });
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect(); m.style.top = Math.min(innerHeight - m.offsetHeight - 8, r.bottom + 4) + "px"; m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + "px";
  setTimeout(() => document.addEventListener("click", function h() { m.remove(); document.removeEventListener("click", h); }), 0);
}

// ---- Verbindung PC <-> Mini-PC
const NET = { rtt: [], lost: 0, total: 0 };
async function netPing() {
  const t0 = performance.now();
  try { const r = await fetch("/mini/api/net/ping", { headers: { "X-Token": TOKEN }, cache: "no-store" }); if (!r.ok) throw 0; await r.json(); return performance.now() - t0; } catch (e) { return null; }
}
function netDraw() {
  const c = $("#netCv"); if (!c) return; const g = c.getContext("2d"), w = c.width, h = c.height; g.clearRect(0, 0, w, h);
  const v = NET.rtt.filter((x) => x !== null); if (!NET.rtt.length) return;
  const mx = Math.max(20, ...v) * 1.15, cs = getComputedStyle(document.body).getPropertyValue("--a") || "#1c7be0";
  g.strokeStyle = cs.trim() || "#1c7be0"; g.lineWidth = 2; g.beginPath();
  NET.rtt.forEach((x, i) => { const px = (i / Math.max(1, NET.rtt.length - 1)) * w, py = h - ((x === null ? mx : x) / mx) * (h - 6) - 3; i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke();
  g.fillStyle = "#e0533d"; NET.rtt.forEach((x, i) => { if (x === null) g.fillRect((i / Math.max(1, NET.rtt.length - 1)) * w - 2, 0, 4, h); });
}
function netStats(list) {
  const ok = list.filter((x) => x !== null), n = ok.length;
  if (!n) return { avg: null, jit: null, loss: 100 };
  const avg = ok.reduce((a, b) => a + b, 0) / n; let j = 0; for (let i = 1; i < n; i++) j += Math.abs(ok[i] - ok[i - 1]);
  return { avg, jit: n > 1 ? j / (n - 1) : 0, loss: 100 * (1 - n / list.length) };
}
function netShow(s) {
  $("#netPing").textContent = s.avg === null ? "–" : s.avg.toFixed(0) + " ms"; $("#netJit").textContent = s.jit === null ? "–" : s.jit.toFixed(1) + " ms"; $("#netLoss").textContent = s.loss.toFixed(0) + " %";
  const r = s.avg === null ? "Keine Verbindung" : s.loss > 5 || s.jit > 40 || s.avg > 150 ? "Schlecht" : s.loss > 0 || s.jit > 15 || s.avg > 50 ? "Schwankend" : s.jit > 5 || s.avg > 15 ? "Gut" : "Sehr stabil";
  $("#netRate").textContent = r; $("#netRate").style.color = r === "Sehr stabil" || r === "Gut" ? "#1f9d57" : r === "Schwankend" ? "#d98a00" : "#d33";
}
setInterval(async () => { if (!S.online || document.hidden) return; const v = await netPing(); NET.rtt.push(v); if (NET.rtt.length > 60) NET.rtt.shift(); netShow(netStats(NET.rtt)); netDraw(); }, 3000);
$("#netGo").onclick = async () => {
  const b = $("#netGo"), m = $("#netMsg"); b.disabled = true;
  try {
    const list = []; for (let i = 0; i < 20; i++) { m.textContent = "Antwortzeit " + (i + 1) + "/20 …"; list.push(await netPing()); await new Promise((r) => setTimeout(r, 120)); }
    NET.rtt = list.slice(); netShow(netStats(list)); netDraw();
    m.textContent = "Download wird gemessen …"; let t0 = performance.now(); let r = await fetch("/mini/api/net/down?mb=16", { headers: { "X-Token": TOKEN }, cache: "no-store" }); const buf = await r.arrayBuffer();
    const dn = (buf.byteLength * 8) / ((performance.now() - t0) / 1000) / 1e6; $("#netDown").textContent = dn.toFixed(0) + " Mbit/s";
    m.textContent = "Upload wird gemessen …"; const blob = new Blob([new Uint8Array(8 * 1048576)]); t0 = performance.now(); r = await fetch("/mini/api/net/up", { method: "POST", headers: { "X-Token": TOKEN, "Content-Type": "application/octet-stream" }, body: blob }); await r.json();
    const up = (blob.size * 8) / ((performance.now() - t0) / 1000) / 1e6; $("#netUp").textContent = up.toFixed(0) + " Mbit/s";
    m.textContent = "Fertig – " + (dn < 100 || up < 100 ? "unter 100 Mbit/s: Kabel/WLAN prüfen" : "Verbindung ist schnell genug für alles");
  } catch (e) { m.textContent = "Test fehlgeschlagen – Mini-PC erreichbar?"; }
  b.disabled = false;
};

// ---- Rechtsklick-Menü für Eingabefelder (Ausschneiden / Kopieren / Einfügen / Alles auswählen)
document.addEventListener("contextmenu", (e) => {
  const el = e.target.closest("input, textarea"); const sel = String(getSelection() || "");
  if (!el && !sel) return; e.preventDefault();
  document.querySelectorAll(".ctxmenu").forEach((m) => m.remove());
  const editable = el && !el.readOnly && !el.disabled && !["checkbox", "radio", "range", "button"].includes(el.type);
  const selText = el && typeof el.selectionStart === "number" ? el.value.slice(el.selectionStart, el.selectionEnd) : sel;
  const m = document.createElement("div"); m.className = "ctxmenu";
  const add = (l, on, f) => { const b = document.createElement("button"); b.textContent = l; b.disabled = !on; b.onclick = async () => { m.remove(); try { await f(); } catch (x) { toast("Zwischenablage gesperrt – bitte Strg+V benutzen"); } }; m.appendChild(b); };
  const ins = (txt) => { el.focus(); el.setRangeText(txt, el.selectionStart, el.selectionEnd, "end"); el.dispatchEvent(new Event("input", { bubbles: true })); };
  if (editable) add("Ausschneiden", !!selText, async () => { await navigator.clipboard.writeText(selText); ins(""); });
  add("Kopieren", !!selText, () => navigator.clipboard.writeText(selText));
  if (editable) add("Einfügen", true, async () => ins(NATIVE() && window.pywebview.api.paste_text ? await window.pywebview.api.paste_text() : await navigator.clipboard.readText()));
  if (el) add("Alles auswählen", true, () => { el.focus(); el.select(); });
  document.body.appendChild(m);
  m.style.left = Math.min(e.clientX, innerWidth - m.offsetWidth - 6) + "px"; m.style.top = Math.min(e.clientY, innerHeight - m.offsetHeight - 6) + "px";
  setTimeout(() => document.addEventListener("mousedown", function h(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener("mousedown", h); } }), 0);
});

// ---- Optimierung (Mini-PC und dieser PC): prüfen, KI-Vorschlag, anwenden mit Backup, zurückspielen
const OPT = { mini: null, pc: null };
const optCall = (t, p, b) => (t === "mini" ? mini("/api/opt" + p, b) : local("/opt" + p, b));
const optId = (t) => (t === "mini" ? "Mini" : "Pc");
function optRender(t) {
  const d = OPT[t], I = optId(t); if (!d) return;
  const hw = d.hw || {};
  $("#optHw" + I).textContent = t === "mini" ? `${hw.cpu || ""} · ${hw.ram_gb || "?"} GB RAM · Kontext ${hw.ctx || "?"} · ${hw.governor || ""}` : `${(hw.gpus || []).join(", ") || "keine Grafikkarte"} · ${hw.ram_gb || "?"} GB RAM · Plan: ${hw.power_plan || "?"}`;
  optOverview();
  const fl = d.findings || [];
  $("#optList" + I).innerHTML = fl.length ? fl.map((x) => `<label class="orow"><input type="checkbox" data-oid="${esc(x.id)}" ${x.kind === "info" ? "disabled" : (d.sel ? d.sel.includes(x.id) : x.recommended) ? "checked" : ""}><span><b>${esc(x.title)}</b> <small class="orisk ${x.risk === "mittel" ? "mid" : ""}">${esc(x.risk)}</small><br><span class="muted" style="font-size:12.5px">${esc(x.detail)}</span><br><span style="font-size:12px">${esc(x.current)} → ${esc(x.target)}</span></span></label>`).join("") : '<div class="muted" style="padding:8px 0">Alles gut eingestellt – nichts zu tun. ✓</div>';
  $("#optAct" + I).hidden = !fl.some((x) => x.kind !== "info");
  $("#optBk" + I).innerHTML = (d.backups || []).length ? '<div class="muted" style="font-size:12px;margin:10px 0 4px">Backups (zurückspielen stellt den damaligen Stand wieder her)</div>' + d.backups.slice(0, 6).map((b) => `<div class="obrow"><span>${new Date(b.time * 1000).toLocaleString("de-DE")} · ${esc(b.label)}</span><button class="btn sm" data-optrest="${t}" data-id="${esc(b.id)}">Zurückspielen</button></div>`).join("") : "";
  $$(`#optList${I} input[data-oid]`).forEach((c) => c.onchange = () => { d.sel = $$(`#optList${I} input[data-oid]:checked`).map((e) => e.dataset.oid); });
  $$(`#optBk${I} [data-optrest]`).forEach((b) => b.onclick = async () => { if (!(await ask("Backup vom " + b.closest(".obrow").firstChild.textContent + " zurückspielen? Die Einstellungen gehen auf diesen Stand zurück.", "Zurückspielen", true))) return; try { const r = await optCall(t, "/restore", { id: b.dataset.id }); if (r && r.ok === false) throw new Error(r.error); toast("Zurückgespielt"); optScan(t); } catch (e) { toast(e.message); } });
}
async function optScan(t) {
  const I = optId(t); $("#optHw" + I).textContent = "prüft …";
  try { const d = await optCall(t, "/scan"); d.sel = null; OPT[t] = d; $("#optWhy" + I).textContent = ""; optRender(t); } catch (e) { $("#optHw" + I).textContent = t === "mini" ? "Mini-PC nicht erreichbar" : "Prüfung fehlgeschlagen"; }
}
async function optPlan(t) {
  const I = optId(t); $("#optWhy" + I).textContent = "KI überlegt …";
  const r = await optCall(t, "/plan", {}); OPT[t].sel = r.ids; optRender(t); $("#optWhy" + I).textContent = (r.by === "ki" ? "KI: " : "") + (r.reason || ""); return r.ids;
}
async function optApply(t, ids, label) {
  const r = await optCall(t, "/apply", { ids, label }); if (r && r.ok === false) throw new Error(r.error || "Nicht angewendet");
  toast("Angewendet – Backup angelegt: " + (r.done || []).join(", ")); await optScan(t);
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-optscan],[data-optplan],[data-optapply],[data-optauto]"); if (!b) return;
  const t = b.dataset.optscan || b.dataset.optplan || b.dataset.optapply || b.dataset.optauto; b.disabled = true;
  try {
    if (b.dataset.optscan) await optScan(t);
    else if (b.dataset.optplan) await optPlan(t);
    else if (b.dataset.optapply) { const ids = $$(`#optList${optId(t)} input[data-oid]:checked`).map((c) => c.dataset.oid); if (!ids.length) toast("Nichts ausgewählt"); else if (await ask("Auswahl anwenden? Vorher wird automatisch ein Backup angelegt.", "Anwenden")) await optApply(t, ids, "Manuell ausgewählt"); }
    else { if (!(await ask("Die KI sucht aus der festen Liste aus und wendet es an. Vorher wird automatisch ein Backup angelegt; zurückspielen geht jederzeit.", "KI optimiert"))) return; const ids = await optPlan(t); if (!ids.length) toast("Die KI sieht nichts zu ändern"); else await optApply(t, ids, "KI-Optimierung"); }
  } catch (x) { toast(x.message); } finally { b.disabled = false; }
});

function updBanner() {
  const u = S.appUpd || {}; let b = document.getElementById("updBanner");
  const show = !!u.latest && u.state !== "installiert";
  if (!show) { if (b) b.hidden = true; return; }
  if (!b) { b = document.createElement("div"); b.id = "updBanner"; b.innerHTML = '<span></span><button class="btn sm pri">Jetzt aktualisieren</button>'; document.body.appendChild(b); b.querySelector("button").onclick = async () => { b.querySelector("button").disabled = true; try { await local("/app_update", {}); toast("Update läuft – das Programm startet gleich neu."); } catch (e) { toast(e.message); } }; }
  b.hidden = false; b.firstChild.textContent = "Neue Version " + u.latest + " ist da" + (u.state === "lädt" ? " – wird geladen …" : " – wird in wenigen Minuten von selbst installiert");
}

function optOverview() {
  const m = OPT.mini && OPT.mini.hw, p = OPT.pc && OPT.pc.hw; const el = $("#optOverview"); if (!el) return;
  const rows = [];
  if (m) rows.push(`<div><b>Mini-PC</b> · ${esc(m.cpu || "")} · ${m.ram_gb} GB RAM · Schnell-KI vom PC: ${m.schnell_ki_pc && m.schnell_ki_pc.online ? "verbunden ✓" : m.schnell_ki_pc && m.schnell_ki_pc.verbunden ? "eingetragen, aber PC gerade nicht erreichbar" : "nicht verbunden"}</div>`);
  if (p) { const g = p.gpus && p.gpus.length ? p.gpus.join(", ") : "keine Grafikkarte erkannt"; const tk = p.gpu_tasks || {}; const f = (v) => (v ? "an ✓" : "aus"); rows.push(`<div><b>Externe Grafikkarte (dieser PC)</b> · ${esc(g)} · ${p.ram_gb} GB RAM<br><span class="muted">Bilder: ${f(tk.bilder)} · Musik: ${f(tk.musik)} · Schnell-KI: ${tk.schnell_ki_laeuft ? "läuft ✓" : f(tk.schnell_ki)}</span></div>`); }
  el.innerHTML = rows.join("");
}

async function loadLogs() {
  const put = (id, t) => { const e = $("#" + id); e.textContent = t || "(noch nichts protokolliert)"; e.scrollTop = e.scrollHeight; };
  try { const d = await local("/logs", {}); put("logPcInfo", d.info); put("logPcMusik", d.musik); } catch (e) { put("logPcInfo", "Nicht lesbar: " + e.message); put("logPcMusik", ""); }
  try { const d = await mini("/api/logs"); put("logMiniMusik", d.musik); put("logMiniKi", d.ki); } catch (e) { put("logMiniMusik", "Mini-PC nicht erreichbar oder noch nicht aktualisiert: " + e.message); put("logMiniKi", ""); }
}
$("#logReload").onclick = loadLogs;
$$("[data-lc]").forEach((b) => b.onclick = async () => { try { await navigator.clipboard.writeText($("#" + b.dataset.lc).textContent); toast("Kopiert."); } catch (e) { toast("Kopieren nicht möglich – Text markieren und Strg+C."); } });

function muOpen(e) {
  try { localStorage.setItem("bks-mu-eng", e); } catch (er) { /* */ }
  $("#muEngine").value = e; $("#muLanding").hidden = true; $("#muStudio").hidden = false; $("#muLen").max = e === "yue" ? 360 : 600; if (+$("#muLen").value > +$("#muLen").max) { $("#muLen").value = $("#muLen").max; $("#muLen").dispatchEvent(new Event("input")); } muRestore(e);
  $("#engName").textContent = e === "yue" ? "YuE2 – Studio" : "ACE-Step 1.5 – Studio";
  document.body.dataset.mu = e;
  $$("[data-aceonly]").forEach((x) => x.hidden = e === "yue");
  if (e === "yue" && !(NATIVE() && S.yue_ready)) $("#muMsg").textContent = "YuE2 ist noch nicht eingerichtet: Einstellungen → Grafikkarte-Helfer → „Musik mit Gesang (YuE2)“ → Einrichten (ca. 4,5 GB).";
  else $("#muMsg").textContent = e === "yue" ? "YuE2: ein Song dauert mehrere Minuten – dafür steht der Gesang mehr im Vordergrund." : "";
  loadMusic(); $("#sdAuto").classList.toggle("on", !!S.cfg.mu_autosave); sdLoadList();
}
$$("#muLanding .mubtn").forEach((b) => b.onclick = () => muOpen(b.dataset.e));
$("#muBack").onclick = () => { $("#muStudio").hidden = true; $("#muLanding").hidden = false; };
$("#muHelp").onclick = () => { if (!$("#muGuide").open) $("#muGuide").showModal(); };
$("#muGuideOk").onclick = () => { $("#muGuide").close(); saveCfg({ mu_guide: true }); };

async function loadGit() {
  const c = $("#gitCard"); let d; try { d = await mini("/api/git/info"); } catch (e) { c.hidden = true; return; }
  if (!d.installed) { c.hidden = true; return; }
  c.hidden = false;
  c.innerHTML = `<h2>Eigenes GitHub (intern, offline)<span class="sub">${d.running ? "läuft" : "gestoppt"}</span></h2>
   <div class="kv2"><div><small>Adresse (im Heimnetz)</small><b><a href="${esc(d.url)}" target="_blank" style="color:var(--a)">${esc(d.url)}</a></b></div><div><small>Benutzer</small><b>${esc(d.user)}</b></div>
   <div><small>Passwort</small><b id="gitPw" style="user-select:text">${esc(d.password)}</b></div><div><small>API-Token (für Programme)</small><b id="gitTok" style="user-select:text;word-break:break-all">${esc(d.token)}</b></div></div>
   <p class="muted" style="font-size:12.5px">Per Link und API erreichst du den Server von jedem Gerät im Heimnetz: <code>${esc(d.url)}/api/v1/…</code> mit dem Token. Swagger-Doku unter <code>${esc(d.url)}/api/swagger</code>.</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><input id="gitRepos" class="inp" style="flex:1;min-width:260px" value="Butchies/Butchies-ki-studio" placeholder="GitHub-Projekte, mit Komma getrennt">
   <button class="btn sm pri" id="gitMirror">Als Offline-Kopie spiegeln</button><button class="btn sm" id="gitCp">Zugang kopieren</button></div><p class="muted" id="gitMsg" style="font-size:12.5px;margin:8px 0 0"></p>`;
  $("#gitMirror").onclick = async () => { $("#gitMsg").textContent = "Spiegle …"; try { const r = await mini("/api/git/mirror", { repos: $("#gitRepos").value.split(",").map((x) => x.trim()).filter(Boolean) }); $("#gitMsg").textContent = r.results.map((x) => x.repo + ": " + (x.ok ? "ok" + (x.error ? " (" + x.error + ")" : "") : "Fehler " + (x.error || ""))).join(" · "); } catch (e) { $("#gitMsg").textContent = e.message; } };
  $("#gitCp").onclick = async () => { try { await navigator.clipboard.writeText(`URL: ${d.url}\nBenutzer: ${d.user}\nPasswort: ${d.password}\nToken: ${d.token}`); toast("Zugang kopiert."); } catch (e) { toast("Kopieren nicht möglich."); } };
}

let MEM = [], MEMID = "";
async function loadMem() {
  try { MEM = (await mini("/api/workspace")).workspace.memory || []; } catch (e) { $("#memMsg").textContent = e.message; return; }
  $("#memList").innerHTML = MEM.length ? MEM.map((m) => `<div class="optcard"><div class="oh"><b>${esc(m.name)}</b><span style="flex:1"></span><button class="btn sm" data-me="${m.id}">Bearbeiten</button><button class="btn sm" data-md="${m.id}">Löschen</button></div><div class="muted" style="font-size:12.5px;white-space:pre-wrap">${esc(m.text.slice(0, 400))}${m.text.length > 400 ? " …" : ""}</div></div>`).join("") : '<p class="muted">Noch nichts gespeichert.</p>';
  $$("[data-me]").forEach((b) => b.onclick = () => { const m = MEM.find((x) => x.id === b.dataset.me); MEMID = m.id; $("#memName").value = m.name; $("#memText").value = m.text; $("#memFormTitle").textContent = "Eintrag bearbeiten"; $("#memCancel").hidden = false; });
  $$("[data-md]").forEach((b) => b.onclick = async () => { if (!(await ask("Eintrag löschen?", "Löschen", true))) return; try { await mini("/api/workspace", { kind: "memory", action: "delete", id: b.dataset.md }); loadMem(); } catch (e) { toast(e.message); } });
}
function memReset() { MEMID = ""; $("#memName").value = ""; $("#memText").value = ""; $("#memFormTitle").textContent = "Neuer Eintrag"; $("#memCancel").hidden = true; }
$("#memCancel").onclick = memReset;
$("#memSave").onclick = async () => { try { await mini("/api/workspace", { kind: "memory", action: "save", id: MEMID || undefined, name: $("#memName").value, text: $("#memText").value }); memReset(); $("#memMsg").textContent = "Gespeichert."; loadMem(); } catch (e) { $("#memMsg").textContent = e.message; } };
$("#memImport").onclick = () => $("#memFile").click();
$("#memFile").onchange = async () => {
  const f = $("#memFile").files[0]; if (!f) return; const t = await f.text(); let items = [];
  try { const d = JSON.parse(t); items = (Array.isArray(d) ? d : d.entries || []).filter((x) => x && x.name && x.text); } catch (e) { items = [{ name: f.name.replace(/\.\w+$/, ""), text: t.slice(0, 3000) }]; }
  let n = 0; for (const it of items) { try { await mini("/api/workspace", { kind: "memory", action: "save", name: String(it.name).slice(0, 120), text: String(it.text).slice(0, 3000) }); n++; } catch (e) { $("#memMsg").textContent = e.message; break; } }
  $("#memFile").value = ""; if (n) $("#memMsg").textContent = n + " Einträge importiert."; loadMem();
};

// laufender Song: erscheint oben in „Deine Songs“ mit Fortschritt und Laufzeit
let muRunSince = 0;
function renderMuRun() {
  const box = $("#muRun"); if (!box) return;
  const g = S.gjob || {}, j = (S.st && S.st.job) || {};
  let name = "", pct = 0, text = "", where = "", t0 = 0;
  if (g.running && /^Song/.test(g.name || "")) { name = g.name; pct = g.percent || 0; text = g.text || ""; where = "auf deiner Grafikkarte"; t0 = (g.started || 0) * 1000; }
  else if (j.running && /^Song/.test(j.name || "")) { name = j.name; pct = j.percent || 0; text = j.text || ""; where = "auf dem Mini-PC"; if (!muRunSince) muRunSince = Date.now(); t0 = muRunSince; }
  if (!name) { muRunSince = 0; box.hidden = true; box.dataset.built = ""; return; }
  const sec = Math.max(0, Math.round((Date.now() - (t0 || Date.now())) / 1000));
  box.hidden = false;
  const tm = Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  if (box.dataset.built !== name + where) {      // Gerüst nur einmal bauen, damit der Knopf Klicks nicht verliert
    box.dataset.built = name + where;
    box.innerHTML = `<div class="song"><div class="st"><svg class="ico" style="color:var(--a)"><use href="#i-music"/></svg><b>${esc(name)} wird erzeugt …</b><span class="muted" style="font-size:12px">gerechnet ${where} · <span id="muTm"></span> min</span><span style="font-weight:700" id="muPct"></span><button class="btn sm" id="muStop" title="Abbrechen">■ Stopp</button></div><div class="blocks" id="muRunBlocks"></div><div class="muted" style="font-size:12px;margin-top:4px" id="muTx"></div></div>`;
    const isPc = !!(g.running && /^Song/.test(g.name || ""));
    $("#muStop").onclick = async () => {
      if (!(await ask("Song abbrechen?", "Abbrechen", true))) return;
      try { if (isPc) await local("/gjob_cancel", {}); else await mini("/api/jobs/queue", { action: "cancel_running", id: null }); toast("Wird abgebrochen …"); } catch (e) { toast(e.message); }
    };
  }
  $("#muTm").textContent = tm; $("#muPct").textContent = pct + " %"; $("#muTx").textContent = text;
  blocks($("#muRunBlocks"), pct);
}
setInterval(renderMuRun, 1000);

// Musik-Studio: letzte Eingaben je Programm merken und beim nächsten Öffnen wiederherstellen
const MU_F = ["muCaption", "muLyrics", "muTitle", "muBpm", "muKey", "muSig", "muSeed", "muWeird", "muGender", "muLen", "muExcl"];
const muDone = {};
function muSave() {
  try {
    const e = $("#muEngine").value, o = {}; MU_F.forEach((id) => { const el = $("#" + id); if (el) o[id] = el.value; });
    o.instr = $("#muInstr").classList.contains("on"); o.var = $("#muVar").classList.contains("on");
    const mb = document.querySelector("#muMode button.on"); o.mode = mb ? mb.dataset.m : "";
    localStorage.setItem("bks-mu-f-" + e, JSON.stringify(o));
  } catch (er) { /* */ }
}
function muRestore(e) {
  if (muDone[e]) return; muDone[e] = true;
  let o = null; try { o = JSON.parse(localStorage.getItem("bks-mu-f-" + e) || "null"); } catch (er) { /* */ }
  if (!o) return;
  MU_F.forEach((id) => { const el = $("#" + id); if (el && o[id] !== undefined) { el.value = o[id]; el.dispatchEvent(new Event("input")); } });
  if (typeof drawChips === "function") { try { drawChips(); } catch (er) { /* */ } }
  if (!!o.instr !== $("#muInstr").classList.contains("on")) $("#muInstr").click();
  if (!!o.var !== $("#muVar").classList.contains("on")) $("#muVar").click();
  if (o.mode) { const mb = document.querySelector('#muMode button[data-m="' + o.mode + '"]'); if (mb && !mb.classList.contains("on")) mb.click(); }
}
{ let tm = 0; const sv = () => { clearTimeout(tm); tm = setTimeout(muSave, 400); };
  ["input", "change", "click"].forEach((ev) => $("#muStudio").addEventListener(ev, sv)); $("#muGo").addEventListener("click", muSave, true); }

// Zeichenzähler wie bei Suno: Stil höchstens 4000, Liedtext höchstens 6000 Zeichen
[["muCaption", 4000], ["muLyrics", 6000]].forEach(([id, max]) => {
  const el = $("#" + id); if (!el) return; const c = document.createElement("small"); c.className = "muted"; c.style.cssText = "display:block;text-align:right;margin-top:2px";
  el.insertAdjacentElement("afterend", c); const f = () => { c.textContent = el.value.length + " / " + max; c.style.color = el.value.length >= max ? "var(--bad,#d33)" : ""; };
  el.addEventListener("input", f); f(); new MutationObserver(f).observe(el, { attributes: true }); setInterval(f, 1500);
});



// ---------------------------------------------------------------- Song-Datenbank („Meine Songs“)
const SD = { items: [], cur: null, sel: null };
function sdFields() {
  const o = {}; MU_F.forEach((id) => { const el = $("#" + id); if (el) o[id] = el.value; });
  o.muInfl = $("#muInfl").value; o.influAuto = $("#muInflAuto").classList.contains("on");
  o.instr = $("#muInstr").classList.contains("on"); o.var = $("#muVar").classList.contains("on");
  const mb = document.querySelector("#muMode button.on"); o.mode = mb ? mb.dataset.m : "";
  return o;
}
function sdName() { const t = $("#muTitle").value.trim(); if (t) return t; const w = clean($("#muCaption").value).split(/\s+/).slice(0, 5).join(" "); return w || "Neuer Song"; }
async function sdLoadList() { try { const r = await mini("/api/songdb"); SD.items = r.items || []; } catch (e) { /* offline */ } $("#sdOpen").textContent = "Meine Songs" + (SD.items.length ? " (" + SD.items.length + ")" : ""); }
async function sdSave(name, tags, silent) {
  const eng = $("#muEngine").value;
  const nm = String(name).trim().toLowerCase();       // überschrieben wird nur derselbe Song (gleicher Name), ein anderer Name ist ein neuer Eintrag
  const same = SD.items.find((x) => x.name.toLowerCase() === nm && x.engine === eng);
  const r = await mini("/api/songdb/save", { id: same ? same.id : "", entry: { name, tags, engine: eng, fields: sdFields() } });
  SD.cur = r.entry.id; await sdLoadList();
  toast(r.overwritten ? "Eintrag „" + r.entry.name + "“ überschrieben (Fassung " + r.entry.version + ")" : "Gespeichert in „Meine Songs“: " + r.entry.name, 3600);
  return r;
}
$("#sdSave").onclick = () => {
  if (!$("#muCaption").value.trim() && !$("#muLyrics").value.trim()) { toast("Es gibt noch nichts zu speichern."); return; }
  $("#sdName").value = sdName(); $("#sdTags").value = "";
  const upd = () => { const eng = $("#muEngine").value; const same = SD.items.find((x) => x.name.toLowerCase() === $("#sdName").value.trim().toLowerCase() && x.engine === eng); $("#sdInfo").textContent = same ? "Achtung: „" + same.name + "“ gibt es schon – es wird überschrieben (neue Fassung " + (same.version + 1) + ")." : ""; if (same && !$("#sdTags").value) $("#sdTags").value = (same.tags || []).join(", "); };
  $("#sdName").oninput = upd; upd(); $("#sdSaveDlg").showModal();
};
$("#sdSaveNo").onclick = () => $("#sdSaveDlg").close();
$("#sdSaveOk").onclick = async () => { const n = $("#sdName").value.trim(); if (!n) { toast("Bitte einen Namen eingeben."); return; } try { await sdSave(n, $("#sdTags").value); $("#sdSaveDlg").close(); } catch (e) { toast(e.message); } };
$("#sdAuto").onclick = () => { $("#sdAuto").classList.toggle("on"); saveCfg({ mu_autosave: $("#sdAuto").classList.contains("on") }); };
$("#muGo").addEventListener("click", () => { if ($("#sdAuto").classList.contains("on") && ($("#muCaption").value.trim() || $("#muLyrics").value.trim())) sdSave(sdName(), "").catch(() => {}); }, true);
function sdLoad(e) {
  muOpen(e.engine); const f = e.fields || {};
  MU_F.forEach((id) => { const el = $("#" + id); if (el && f[id] !== undefined) { el.value = f[id]; el.dispatchEvent(new Event("input")); } });
  if (f.muInfl !== undefined) { $("#muInfl").value = f.muInfl; $("#muInflV").textContent = String(f.muInfl); }
  $("#muInflAuto").classList.toggle("on", f.influAuto !== false);
  if (typeof drawChips === "function") { try { drawChips(); } catch (er) { /* */ } }
  if (!!f.instr !== $("#muInstr").classList.contains("on")) $("#muInstr").click();
  if (!!f.var !== $("#muVar").classList.contains("on")) $("#muVar").click();
  if (f.mode) { const mb = document.querySelector('#muMode button[data-m="' + f.mode + '"]'); if (mb && !mb.classList.contains("on")) mb.click(); }
  SD.cur = e.id; $("#muMsg").textContent = "Geladen: „" + e.name + "“ (Fassung " + e.version + "). Neu erzeugen mit demselben Namen überschreibt diesen Eintrag.";
}
function sdDownload(obj, name) { const a = document.createElement("a"); a.href = "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(obj, null, 1)); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
function sdRender() {
  const q = $("#sdSearch").value.trim().toLowerCase(), eng = $("#sdEng").value;
  const list = SD.items.filter((x) => (!eng || x.engine === eng) && (!q || (x.name + " " + (x.tags || []).join(" ") + " " + ((x.fields || {}).muCaption || "") + " " + ((x.fields || {}).muLyrics || "")).toLowerCase().includes(q)));
  $("#sdCount").textContent = SD.items.length + " gespeichert";
  $("#sdList").innerHTML = list.length ? list.map((x) => `<div class="sdrow" data-id="${x.id}" style="padding:10px 14px;border-bottom:1px solid var(--line);cursor:pointer;${SD.sel === x.id ? "background:var(--inset)" : ""}"><b>${x.fav ? "★ " : ""}${esc(x.name)}</b><div class="muted" style="font-size:12px">${x.engine === "yue" ? "YuE2" : "ACE-Step"} · ${new Date(x.updated * 1000).toLocaleDateString("de-DE")} · Fassung ${x.version}${(x.tags || []).length ? " · " + esc(x.tags.join(", ")) : ""}</div></div>`).join("") : '<p class="muted" style="padding:14px">Noch nichts gespeichert. Im Studio auf „Speichern“ klicken oder den automatischen Schalter anmachen.</p>';
  $$("#sdList .sdrow").forEach((r) => r.onclick = () => { SD.sel = r.dataset.id; sdRender(); });
  const x = SD.items.find((i) => i.id === SD.sel), f = x ? x.fields || {} : {};
  $("#sdDet").innerHTML = x ? `<h3 style="margin:0 0 6px">${esc(x.name)}</h3><div class="muted" style="font-size:12.5px;margin-bottom:8px">${x.engine === "yue" ? "YuE2" : "ACE-Step"} · Fassung ${x.version} · gespeichert ${new Date(x.updated * 1000).toLocaleString("de-DE")}</div>
   <div class="muted" style="font-size:12px;font-weight:600">Stil &amp; Stimmung</div><div style="font-size:13px;margin:2px 0 8px;white-space:pre-wrap;max-height:110px;overflow:auto">${esc(f.muCaption || "")}</div>
   <div class="muted" style="font-size:12px;font-weight:600">Liedtext</div><div style="font-size:13px;margin:2px 0 8px;white-space:pre-wrap;max-height:130px;overflow:auto">${esc(f.muLyrics || "(leer)")}</div>
   <div class="muted" style="font-size:12px;margin-bottom:10px">${[f.muBpm && f.muBpm + " BPM", f.muKey, f.muLen && f.muLen + " s", f.muSeed && "Seed " + f.muSeed].filter(Boolean).map(esc).join(" · ")}</div>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="sdLoad">Im Studio laden</button><button class="btn sm" id="sdFav">${x.fav ? "★ Favorit" : "☆ Favorit"}</button><button class="btn sm" id="sdDup">Duplizieren</button><button class="btn sm" id="sdExp">Exportieren</button><button class="btn sm" id="sdDel" style="color:var(--bad)">Löschen</button></div>` : '<p class="muted">Wähle links einen Song.</p>';
  if (!x) return;
  $("#sdLoad").onclick = () => { $("#sdDlg").close(); sdLoad(x); };
  $("#sdFav").onclick = async () => { await mini("/api/songdb/save", { id: x.id, entry: { ...x, fav: !x.fav } }); await sdLoadList(); sdRender(); };
  $("#sdDup").onclick = async () => { const n = x.name + " (Kopie)"; await mini("/api/songdb/save", { id: "", entry: { ...x, name: n, fav: false } }); await sdLoadList(); sdRender(); toast("Kopie angelegt: " + n); };
  $("#sdExp").onclick = () => sdDownload({ butchies_songdb: 1, items: [x] }, x.name.replace(/[^\w.-]+/g, "_") + ".json");
  $("#sdDel").onclick = async () => { if (!(await ask("„" + x.name + "“ löschen?", "Löschen", true))) return; await mini("/api/songdb/delete", { id: x.id }); if (SD.cur === x.id) SD.cur = null; SD.sel = null; await sdLoadList(); sdRender(); };
}
$("#sdOpen").onclick = async () => { await sdLoadList(); sdRender(); $("#sdDlg").showModal(); };
$("#sdClose").onclick = () => $("#sdDlg").close();
$("#sdSearch").oninput = sdRender; $("#sdEng").onchange = sdRender;
$("#sdExpAll").onclick = async () => { try { const r = await mini("/api/songdb/export"); sdDownload(r, "songdatenbank-" + new Date().toISOString().slice(0, 10) + ".json"); } catch (e) { toast(e.message); } };
$("#sdImp").onclick = () => $("#sdFile").click();
$("#sdFile").onchange = async () => {
  const f = $("#sdFile").files[0]; $("#sdFile").value = ""; if (!f) return;
  try { const j = JSON.parse(await f.text()); const items = Array.isArray(j) ? j : j.items; if (!Array.isArray(items)) throw new Error("Keine Song-Datenbank-Datei."); const r = await mini("/api/songdb/import", { items, mode: "both" }); await sdLoadList(); sdRender(); toast(r.added + " importiert" + (r.added < items.length ? " (gleichnamige mit „(Import)“ angehängt)" : "")); } catch (e) { toast("Import nicht möglich: " + e.message); }
};

// ---------------------------------------------------------------- Bilder-Bibliothek, Großansicht, Markieren, Kommentieren, Bearbeiten
const LB = { name: "", src: "", strokes: [], pen: false, drawing: false, meta: null };
const lbSleep = (ms) => new Promise((r) => setTimeout(r, ms));
const imgName = (src) => { const m = /\/local\/bild\/([^?#]+)/.exec(src || ""); return m ? decodeURIComponent(m[1]) : ""; };
const bildUrl = (n) => "/local/bild/" + encodeURIComponent(n) + "?t=" + TOKEN;
function lbDraw() {
  const cv = $("#lbCan"), im = $("#lbImg"); cv.width = im.clientWidth; cv.height = im.clientHeight; cv.style.left = im.offsetLeft + "px"; cv.style.top = im.offsetTop + "px";
  const x = cv.getContext("2d"); x.clearRect(0, 0, cv.width, cv.height); x.strokeStyle = "#ff2d2d"; x.lineWidth = Math.max(3, cv.width / 160); x.lineCap = x.lineJoin = "round";
  LB.strokes.forEach((s) => { x.beginPath(); s.forEach((p, i) => (i ? x.lineTo(p[0] * cv.width, p[1] * cv.height) : x.moveTo(p[0] * cv.width, p[1] * cv.height))); if (s.length === 1) x.lineTo(s[0][0] * cv.width + 0.1, s[0][1] * cv.height); x.stroke(); });
}
function lbPen(on) { LB.pen = on; $("#lbCan").classList.toggle("on", on); $("#lbPen").classList.toggle("pri", on); }
async function openImage(src, name) {
  name = name || imgName(src); LB.name = name; LB.src = src; LB.strokes = []; lbPen(false);
  $("#lbImg").src = src; $("#lbMsg").textContent = ""; $("#lbNote").value = ""; $("#lbEdit").value = "";
  const dl = $("#lbDl"); dl.href = src; dl.download = name || "bild.png";
  ["lbPen", "lbUndo", "lbClear", "lbSaveNote", "lbSaveMark", "lbApply", "lbUp", "lbFav", "lbDel"].forEach((id) => ($("#" + id).hidden = !name));
  $("#lbInfo").textContent = name ? "" : "Dieses Bild liegt auf dem Mini-PC – Markieren und Bearbeiten gibt es für Bilder deiner Grafikkarte.";
  if (name) { try { const l = await local("/img_list"); const m = (l.images || []).find((x) => x.name === name); LB.meta = m || {}; $("#lbNote").value = (m && m.note) || ""; $("#lbFav").textContent = m && m.fav ? "★" : "☆";
    $("#lbInfo").innerHTML = m ? `${esc(m.prompt || "")}<br>${esc(m.model || "")} · ${m.w || "?"}×${m.h || "?"} px · ${(m.bytes / 1e6).toFixed(1)} MB` : ""; } catch (e) { /* */ } }
  $("#imgDlg").showModal(); $("#lbImg").onload = lbDraw; setTimeout(lbDraw, 60);
}
(() => {
  const cv = $("#lbCan"); const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  cv.onpointerdown = (e) => { if (!LB.pen) return; LB.drawing = true; cv.setPointerCapture(e.pointerId); LB.strokes.push([pt(e)]); lbDraw(); };
  cv.onpointermove = (e) => { if (!LB.drawing) return; LB.strokes[LB.strokes.length - 1].push(pt(e)); lbDraw(); };
  cv.onpointerup = () => { LB.drawing = false; };
})();
$("#lbPen").onclick = () => lbPen(!LB.pen);
$("#lbUndo").onclick = () => { LB.strokes.pop(); lbDraw(); };
$("#lbClear").onclick = () => { LB.strokes = []; lbDraw(); };
$("#lbSaveNote").onclick = async () => { try { await local("/img_meta", { name: LB.name, note: $("#lbNote").value }); $("#lbMsg").textContent = "Kommentar gespeichert."; } catch (e) { $("#lbMsg").textContent = e.message; } };
function lbMarkedPng() {
  const im = $("#lbImg"), c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d"); x.drawImage(im, 0, 0);
  x.strokeStyle = "#ff2d2d"; x.lineWidth = Math.max(4, c.width / 160); x.lineCap = x.lineJoin = "round";
  LB.strokes.forEach((s) => { x.beginPath(); s.forEach((p, i) => (i ? x.lineTo(p[0] * c.width, p[1] * c.height) : x.moveTo(p[0] * c.width, p[1] * c.height))); if (s.length === 1) x.lineTo(s[0][0] * c.width + 0.1, s[0][1] * c.height); x.stroke(); });
  return c.toDataURL("image/png");
}
async function lbSaveMarked() { const r = await local("/img_marked", { name: LB.name, data: lbMarkedPng(), note: $("#lbNote").value }); return r.name; }
$("#lbSaveMark").onclick = async () => { if (!LB.strokes.length) { $("#lbMsg").textContent = "Erst mit „Markieren“ etwas einkreisen."; return; } try { const n = await lbSaveMarked(); $("#lbMsg").textContent = "Markiertes Bild in der Bibliothek gespeichert (" + n + ")."; loadLib(); } catch (e) { $("#lbMsg").textContent = e.message; } };
async function lbWait(label) { for (;;) { await lbSleep(800); const g = (await local("/state")).gjob; $("#lbMsg").textContent = label + " " + (g.percent || 0) + " %"; if (!g.running) { if (g.error) throw new Error(g.error); return g.result; } } }
$("#lbApply").onclick = async () => {
  const txt = $("#lbEdit").value.trim(); if (!txt) { $("#lbMsg").textContent = "Beschreibe die Änderung (auf Deutsch)."; return; }
  if (!S.fluxReady) {
    if (confirm("Zum Ändern von Bildern braucht dein PC das Bildmodell FLUX.2 klein (einmalig ca. 6 GB, wird automatisch geladen). Jetzt laden?")) { try { await local("/flux_setup", {}); $("#lbMsg").textContent = "FLUX.2 wird geladen – Fortschritt in den Einstellungen unter Grafikkarte-Helfer. Danach nochmal „Änderung anwenden“."; poll(); } catch (e) { $("#lbMsg").textContent = e.message; } }
    return;
  }
  if (S.cfg.img_model !== "flux") { await local("/config", { img_model: "flux" }); S.cfg.img_model = "flux"; }
  const b = $("#lbApply"); b.disabled = true;
  try {
    $("#lbMsg").textContent = "Übersetze deinen Wunsch für das Bildmodell …";
    let ref = LB.name, prompt = await toEn(txt, true);
    if (LB.strokes.length) { ref = await lbSaveMarked(); prompt = prompt + ". Apply the change only where the image is marked in red, and remove the red marking."; }
    await local("/gpu_image", { prompt, ref }); const n = await lbWait("Bild wird bearbeitet …"); toast("Bearbeitet – steht in der Bibliothek.");
    loadLib(); openImage(bildUrl(n), n);
  } catch (e) { $("#lbMsg").textContent = e.message; } finally { b.disabled = false; }
};
$("#lbUp").onclick = async () => { try { await local("/gpu_upscale", { name: LB.name }); const n = await lbWait("Skaliere hoch …"); toast("Hochskaliert – steht in der Bibliothek."); loadLib(); openImage(bildUrl(n), n); } catch (e) { $("#lbMsg").textContent = e.message; } };
$("#lbFav").onclick = async () => { const f = $("#lbFav").textContent !== "★"; await local("/img_meta", { name: LB.name, fav: f }); $("#lbFav").textContent = f ? "★" : "☆"; loadLib(); };
$("#lbDel").onclick = async () => { if (!confirm("Dieses Bild wirklich löschen?")) return; await local("/img_delete", { name: LB.name }); $("#imgDlg").close(); loadLib(); };
async function loadLib() {
  try {
    const d = await local("/img_list"); const gb = (b) => (b / 1e9).toFixed(2).replace(".", ",");
    $("#libSum").textContent = `${d.images.length} Bilder · ${gb(d.bytes)} von ${Math.round(d.limit / 1e9)} GB`; $("#libFill").style.width = Math.min(100, d.bytes / d.limit * 100) + "%";
    $("#libGrid").innerHTML = d.images.length ? d.images.map((x) => `<div class="it" data-n="${esc(x.name)}"><img loading="lazy" src="${bildUrl(x.name)}" alt="">${x.fav ? "<b>★</b>" : ""}<span>${esc(x.prompt || x.name)}</span></div>`).join("") : '<div class="muted">Noch keine Bilder – male eins im Chat mit dem Bild-Knopf.</div>';
    $$("#libGrid .it").forEach((el) => (el.onclick = () => openImage(bildUrl(el.dataset.n), el.dataset.n)));
    $("#libSub").textContent = `${d.images.length} Bilder, ${gb(d.bytes)} GB von ${Math.round(d.limit / 1e9)} GB belegt. Ordner: ${d.folder}`;
  } catch (e) { /* */ }
}
$("#libOpen").onclick = () => { loadLib(); $("#libDlg").showModal(); };
$("#libFolder").onclick = async () => { try { const r = await local("/img_folder", {}); if (!r.ok) toast(r.error || "Ordner konnte nicht geöffnet werden"); } catch (e) { toast(e.message); } };
document.addEventListener("click", (e) => { const im = e.target.closest && e.target.closest("img.gen"); if (im) openImage(im.src); });
$$("dialog.lbx [data-close], dialog.lib [data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));


// ---------------------------------------------------------------- Bild-Leiste im Chat, Mini-PC-Grafik, Status der Bildmodelle, Leistungstest
function syncImgBar() {
  const set = (id, v) => { const el = $("#" + id); if (el) el.value = v; };
  set("ibModel", S.cfg.img_model || "sd"); set("ibSize", String(S.cfg.img_size || "auto")); set("ibWhere", S.cfg.img_where || "auto");
}
[["ibModel", "img_model"], ["ibSize", "img_size"], ["ibWhere", "img_where"]].forEach(([id, k]) => { $("#" + id).onchange = () => { saveCfg({ [k]: $("#" + id).value }); const m = { img_model: "imgModel", img_size: "imgSize", img_where: "imgWhere" }[k]; if ($("#" + m)) $("#" + m).value = $("#" + id).value; renderImgStatus(); }; });
$("#ibLib").onclick = () => { loadLib(); $("#libDlg").showModal(); };
function renderImgStatus() {
  const f = (S.imgFiles || {}), ok = (a) => (a || []).every(Boolean), part = (a) => (a || []).filter(Boolean).length + " von " + (a || []).length + " Dateien";
  const sel = $("#imgModel"); if (!sel) return;
  const g = S.gjob || {}; const busy = g.running && /einrichten/i.test(g.name || "");
  const names = ["Bildmodell", "Bildfilter (VAE)", "Textverstehen"];
  const lines = [];
  const state = (key, label, ready, setupBtn) => {
    const a = f[key] || []; const sub = a.length ? names.map((n, i) => n + (a[i] ? " ✓" : " ✗")).join(" · ") : "";
    lines.push(`${label}: ${ready ? "bereit ✓" : busy && g.name.includes(key === "flux" ? "FLUX" : "Z-Image") ? "wird geladen … " + (g.percent || 0) + " %" : a.some(Boolean) ? "unvollständig (" + part(a) + ") – " + sub : "noch nicht geladen"}`);
    const b = $("#" + setupBtn); if (b) { b.hidden = ready; b.textContent = a.some(Boolean) ? "Fertig laden" : (key === "flux" ? "FLUX.2 einrichten" : "Z-Image einrichten"); b.disabled = !!busy; }
  };
  state("flux", "FLUX.2 klein", !!S.fluxReady, "fluxSetup"); state("zimage", "Z-Image Turbo", !!S.zimgReady, "zimgSetup");
  let warn = ""; const m = S.cfg.img_model || "sd";
  if ((m === "flux" && !S.fluxReady) || (m === "zimage" && !S.zimgReady)) warn = " ⚠ Das gewählte Modell ist noch nicht fertig – bis dahin malt SD Turbo.";
  if (g.error && /einrichten/i.test(g.name || "")) warn += " ⚠ Fehler beim Laden: " + g.error;
  $("#imgSub").textContent = "Neue Modelle laden einmalig ca. 6 GB. " + lines.join(" · ") + warn;
  Array.from(sel.options).forEach((o) => { const ready = o.value === "sd" || (o.value === "flux" && S.fluxReady) || (o.value === "zimage" && S.zimgReady); o.textContent = o.textContent.replace(/ \(nicht geladen\)$/, "") + (ready ? "" : " (nicht geladen)"); });
}
const _rg = renderGpu; renderGpu = function () { _rg(); try { S.imgFiles = S.imgFiles || {}; renderImgStatus(); } catch (e) { /* */ } };
// Mini-PC: Grafik oder Prozessor
async function loadMiniBackend() { try { const d = await mini("/api/settings"); const v = d && d.settings && d.settings.backend; if (v) $("#miniBackend").value = v; $("#yueOrig").classList.toggle("on", !!(d && d.settings && d.settings.yue_original)); } catch (e) { /* */ } }
$("#miniBackend").onchange = async () => {
  const v = $("#miniBackend").value;
  if (!confirm("Der Mini-PC wechselt auf " + (v === "cpu" ? "„nur Prozessor“" : "seine Grafik") + ". Dabei lädt er die KI-Laufzeit neu und ist einige Minuten beschäftigt. Weiter?")) { loadMiniBackend(); return; }
  try { await mini("/api/settings", { backend: v }); toast("Mini-PC wechselt – Fortschritt im Cockpit unter „Aufgaben“."); } catch (e) { toast(e.message); loadMiniBackend(); }
};
$("#yueOrig").onclick = async () => { const on = !$("#yueOrig").classList.contains("on"); $("#yueOrig").classList.toggle("on", on); try { await mini("/api/settings", { yue_original: on }); toast(on ? "Mini-PC: YuE2 im Originalzustand. Für den unveränderten Aufbau noch „Auf dem Mini-PC neu einrichten“." : "Originalzustand aus."); } catch (e) { toast(e.message); loadMiniBackend(); } };
document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest('[data-s="gpu"], a[href="#s-gpu"]')) loadMiniBackend(); });
setTimeout(loadMiniBackend, 3000);

// Leistungstest: 15 Sekunden Musik auf jedem Gerät (alle Grafikeinheiten + Prozessor des PCs, Grafik + Prozessor des Mini-PCs)
$("#perfGo").onclick = async () => {
  const btn = $("#perfGo"), out = $("#perfRes"), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!NATIVE() || !S.music_ready) { toast("Erst Musik auf der Grafikkarte einrichten (Abschnitt 3 · Musik)."); return; }
  btn.disabled = true; out.hidden = false;
  const body = { caption: "instrumental electronic beat, 120 BPM", lyrics: "[Instrumental]", duration: 15, language: "de" };
  let devs = []; try { devs = (await local("/vk_list")).devs || []; } catch (e) { /* */ }
  const items = devs.map((d) => ({ label: "PC · " + d.name + (d.uma ? " (Prozessor-Grafik)" : ""), run: "pc", device: d.index }));
  items.push({ label: "PC · Prozessor", run: "pc", device: "cpu" });
  let mb = "vulkan"; try { mb = ((await mini("/api/settings")).settings || {}).backend || "vulkan"; } catch (e) { /* */ }
  if (mb !== "cpu") items.push({ label: "Mini-PC · Grafik", run: "mini", cpu: false });
  items.push({ label: "Mini-PC · Prozessor", run: "mini", cpu: true });
  const res = [];
  for (let k = 0; k < items.length; k++) {
    const it = items[k], t0 = Date.now(); const r = { label: it.label };
    const show = (t) => (out.innerHTML = `<b>Test ${k + 1} von ${items.length}: ${esc(it.label)}</b> – ${t}<br>` + res.map((x) => `${esc(x.label)}: ${x.err ? "Fehler" : Math.round(x.t) + " s"}`).join("<br>"));
    try {
      if (it.run === "pc") {
        for (let w = 0; w < 3600; w++) {                     // erst warten, bis die Grafikkarte frei ist (sonst »beschäftigt«)
          const g = (await local("/state")).gjob || {}; if (!g.running) break;
          if (w === 3599) throw new Error("Grafikkarte blieb belegt mit »" + (g.name || "?") + "«");
          show("wartet, bis »" + esc(g.name || "anderer Auftrag") + "« fertig ist (" + Math.round(g.percent || 0) + " %)"); await sleep(1000);
        }
        r.t0 = Date.now();
        await local("/music_song", Object.assign({}, body, { opts: { instrumental: true, title: "__Speedtest", device: it.device } }));
        for (let i = 0; i < 1500; i++) { await sleep(1000); const g = (await local("/state")).gjob; show(Math.round((Date.now() - r.t0) / 1000) + " s · " + Math.round(g.percent || 0) + " %"); if (!g.running) { if (g.error) throw new Error(g.error); break; } }
      } else {
        for (let w = 0; w < 1800; w++) { await poll(); const j = (S.st && S.st.job) || {}; if (!j.running) break; show("wartet, bis der Mini-PC frei ist (" + (j.percent || 0) + " %)"); await sleep(2000); }
        r.t0 = Date.now();
        await mini("/api/music/generate", Object.assign({}, body, { instrumental: true, title: "__Speedtest", cpu: it.cpu }));
        let seen = false;
        for (let i = 0; i < 1500; i++) { await sleep(2000); await poll(); const j = (S.st && S.st.job) || {}; if (j.running) seen = true; show(Math.round((Date.now() - r.t0) / 1000) + " s · " + (j.running ? j.percent + " %" : "…")); if (seen && !j.running) { if (j.error) throw new Error(j.error); break; } if (!seen && i > 20) throw new Error("Mini-PC hat den Test nicht gestartet"); }
      }
      r.t = (Date.now() - (r.t0 || t0)) / 1000;              // Wartezeit zählt nicht mit
    } catch (e) { r.err = e.message; r.t = 1e9; }
    res.push(r);
  }
  try { const d = await mini("/api/music"); for (const x of (d.songs || [])) if (x.title === "__Speedtest") await mini("/api/music/delete", { id: x.id }); loadMusic(); } catch (e) { /* */ }
  const ok = res.filter((r) => !r.err).sort((a, b) => a.t - b.t); const f = (v) => (v >= 90 ? Math.floor(v / 60) + " min " + Math.round(v % 60) + " s" : Math.round(v) + " s");
  out.innerHTML = "<b>Ergebnis (15 Sekunden Musik, kürzer = besser):</b><br>" + ok.map((r, i) => `${i === 0 ? "🏆 " : ""}${esc(r.label)}: <b>${f(r.t)}</b>${i ? " (" + (r.t / ok[0].t < 1.95 ? Math.round((r.t / ok[0].t - 1) * 100) + " % langsamer" : (r.t / ok[0].t).toFixed(1).replace(".", ",") + "× so lange") + ")" : ""}`).join("<br>") + res.filter((r) => r.err).map((r) => `<br>${esc(r.label)}: Fehler – ${esc(String(r.err).slice(0, 120))}`).join("") +
    (ok[0] ? `<br><br>Am schnellsten ist: <b>${esc(ok[0].label)}</b>.` : "") + '<br><span style="font-size:12px">Die erste Messung jedes Geräts enthält das Laden der Modelle; für den Normalwert den Test nochmal laufen lassen.</span>';
  btn.disabled = false;
};
