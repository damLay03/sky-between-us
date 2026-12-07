// Sky Between Us: màn hình, kết nối và vòng lặp chính.
import { makeNet, newCode, cleanCode } from './net.js';
import { poll, I, keyName } from './input.js';
import { SFX, music, isMuted, setMuted } from './audio.js';
import { buildLevel } from './level1.js';
import { Island, NAME } from './island.js';
import { buildFlight, newFlightState, stepFlight, FlightView, FL } from './flight.js';
import { loadSave, writeSave, makePhoto, makeMap, journalHTML } from './journal.js';
import { drawChar, drawHeart } from './art.js';
import { $, h, esc, toast, fmtTime } from './util.js';

const cv = $('#cv'), ctx = cv.getContext('2d'), ui = $('#ui');
let CW = 0, CH = 0;
function resize() { const d = Math.min(2, devicePixelRatio || 1); CW = innerWidth; CH = innerHeight; cv.width = CW * d; cv.height = CH * d; cv.style.width = CW + 'px'; cv.style.height = CH + 'px'; ctx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', resize); resize();

const save = loadSave();
const G = window.SBU = {
  screen: 'menu', net: null, host: false, code: '', me: 'day', W: null, level: null, island: null,
  flight: null, F: null, fs: null, fview: null, remoteIn: {}, navLocal: { aim: 0.2, scope: false, fire: 0 }, lastFire: 0,
  partnerCp: null, connected: false, t: 0, save,
};
const other = r => r === 'day' ? 'night' : 'day';

// ================= Màn hình HTML =================
function show(html, cls = '') { ui.className = cls; ui.innerHTML = html; }
function topbar() {
  return `<div class="topbar">
    ${G.code ? `<span class="pill" title="Mã phòng">Phòng <b>${G.code}</b></span>` : ''}
    ${G.net ? `<span class="pill conn ${G.connected ? 'on' : 'off'}">${G.connected ? 'Đã nối' : 'Đang chờ'}</span>` : ''}
    <button class="ico" data-a="mute" title="Âm thanh">${isMuted() ? '🔇' : '🔊'}</button>
    <button class="ico" data-a="full" title="Toàn màn hình">⛶</button>
    ${G.screen === 'island' || G.screen === 'flight' ? `<button class="ico" data-a="pause" title="Menu (Esc)">☰</button>` : ''}
  </div>`;
}
ui.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a; SFX.ui();
  if (a === 'mute') { setMuted(!isMuted()); b.textContent = isMuted() ? '🔇' : '🔊'; }
  else if (a === 'full') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
  else if (a === 'create') screenPick();
  else if (a === 'join') screenJoin();
  else if (a === 'journal') screenJournal();
  else if (a === 'menu') { leave(); screenMenu(); }
  else if (a === 'pick') createRoom(b.dataset.r);
  else if (a === 'joingo') joinRoom($('#code').value);
  else if (a === 'start') hostStart(false);
  else if (a === 'resume') hostStart(true);
  else if (a === 'pause') togglePause();
  else if (a === 'unpause') togglePause(false);
  else if (a === 'help') screenHelp();
  else if (a === 'buy') buy(b.dataset.k, true);
  else if (a === 'copy') { navigator.clipboard?.writeText(G.code); toast('Đã chép mã phòng'); }
  else if (a === 'closeov') { $('#ov')?.remove(); }
});

function screenMenu() {
  G.screen = 'menu';
  show(`${topbar()}<div class="menu">
    <h1 class="logo"><span>Sky</span> Between <span>Us</span></h1>
    <p class="tag">Hai bầu trời, một chuyến đi.</p>
    <div class="btns">
      <button class="btn big" data-a="create">Tạo phòng</button>
      <button class="btn big alt" data-a="join">Vào phòng</button>
      <button class="btn" data-a="journal">Nhật ký chung${save.entries.length ? ` (${save.entries.length})` : ''}</button>
      <button class="btn ghost" data-a="help">Cách chơi</button>
    </div>
    <p class="foot">Chơi trên máy tính, hai người hai máy, vừa gọi video vừa chơi. Bàn phím hoặc tay cầm.</p>
  </div>`, 'scr');
}
function screenPick() {
  G.screen = 'pick';
  const run = save.run;
  show(`${topbar()}<div class="panel">
    <h2>Bạn là ai?</h2>
    <p class="sub">Người vào sau sẽ tự nhận nhân vật còn lại.</p>
    <div class="pick">
      <button class="card day" data-a="pick" data-r="day"><canvas class="pc" data-c="day" width="160" height="160"></canvas><b>Shiratama</b><span>Thế giới ban Ngày</span></button>
      <button class="card night" data-a="pick" data-r="night"><canvas class="pc" data-c="night" width="160" height="160"></canvas><b>Mụt Ruồi</b><span>Thế giới ban Đêm</span></button>
    </div>
    ${run ? `<p class="sub">Có một chuyến đi đang dở (mã ${run.code}). Tạo phòng bằng nhân vật cũ để chơi tiếp.</p>` : ''}
    <button class="btn ghost" data-a="menu">Quay lại</button>
  </div>`, 'scr');
  for (const pc of ui.querySelectorAll('.pc')) { const c = pc.getContext('2d'); drawChar(c, pc.dataset.c, 80, 140, 110, { t: 0.4, dir: 1 }); }
}
function screenJoin() {
  G.screen = 'join';
  show(`${topbar()}<div class="panel">
    <h2>Vào phòng</h2>
    <p class="sub">Nhập mã 4 chữ mà người kia đọc cho bạn.</p>
    <input id="code" maxlength="4" autocomplete="off" spellcheck="false" placeholder="ABCD">
    <div class="row"><button class="btn big" data-a="joingo">Vào</button><button class="btn ghost" data-a="menu">Quay lại</button></div>
  </div>`, 'scr');
  const inp = $('#code'); inp.focus();
  inp.addEventListener('input', () => { inp.value = cleanCode(inp.value); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(inp.value); });
}
function screenJournal() {
  G.screen = G.screen === 'menu' || G.screen === 'journal' ? 'journal' : G.screen;
  const html = `<div class="ov" id="ov"><div class="ovbox wide">${journalHTML(save)}<div class="row"><button class="btn" data-a="closeov">Đóng</button></div></div></div>`;
  ui.insertAdjacentHTML('beforeend', html);
}
function screenHelp() {
  ui.insertAdjacentHTML('beforeend', `<div class="ov" id="ov"><div class="ovbox">
    <h2>Cách chơi</h2>
    <p>Một người là <b>Shiratama</b> ở thế giới ban Ngày, người kia là <b>Mụt Ruồi</b> ở thế giới ban Đêm. Hai bạn bắt đầu ở hai đầu một hòn đảo mây và phải đi tìm nhau. Cầu, cổng, ký hiệu và đường đi ở thế giới này chỉ nhìn thấy được từ thế giới kia, nên hãy vừa chơi vừa gọi video và kể cho nhau nghe mình thấy gì.</p>
    <table class="keys">
      <tr><td>Đi lại</td><td>WASD / phím mũi tên / cần trái</td></tr>
      <tr><td>Tương tác</td><td>E / Space / nút A</td></tr>
      <tr><td>Để lại dấu chân</td><td>Q / bấm chuột vào chỗ muốn đánh dấu / nút X</td></tr>
      <tr><td>Bắn pháo sáng</td><td>F / nút Y</td></tr>
      <tr><td>Gửi tim</td><td>H / LB</td></tr>
      <tr><td>Menu</td><td>Esc / Start</td></tr>
    </table>
    <p>Khi bay khinh khí cầu: Shiratama giữ <b>↑</b> để đốt lửa, <b>↓</b> để xả khí. Mụt Ruồi ngắm bằng <b>↑ ↓</b> hoặc chuột, bắn móc bằng <b>E</b>/bấm chuột, giữ <b>Shift</b> để nhìn qua ống nhòm.</p>
    <div class="row"><button class="btn" data-a="closeov">Đã hiểu</button></div>
  </div></div>`);
}
function screenLobby() {
  G.screen = 'lobby';
  const run = save.run && save.run.code === G.code && G.host;
  show(`${topbar()}<div class="panel">
    <h2>${G.connected ? 'Đủ hai người rồi!' : 'Đang đợi người kia vào…'}</h2>
    ${G.host ? `<p class="sub">Đọc mã này cho người kia:</p><div class="bigcode" data-a="copy" title="Bấm để chép">${G.code}</div>` : `<p class="sub">Phòng <b>${G.code}</b></p>`}
    <div class="pair">
      <div class="who ${G.me}"><canvas class="pc" data-c="${G.me}" width="140" height="140"></canvas><b>Bạn: ${NAME[G.me]}</b></div>
      <div class="who ${other(G.me)} ${G.connected ? '' : 'waiting'}"><canvas class="pc" data-c="${other(G.me)}" width="140" height="140"></canvas><b>${G.connected ? NAME[other(G.me)] : 'Chưa vào'}</b></div>
    </div>
    ${G.host ? (G.connected ? (run ? `<div class="row"><button class="btn big" data-a="resume">Chơi tiếp chuyến đang dở</button><button class="btn" data-a="start">Chơi lại từ đầu</button></div>` : `<button class="btn big" data-a="start">Bắt đầu chương 1</button>`) : '') : `<p class="sub">${G.connected ? `Đợi ${NAME[other(G.me)]} bấm bắt đầu…` : 'Đang tìm phòng…'}</p>`}
    <button class="btn ghost" data-a="menu">Rời phòng</button>
  </div>`, 'scr');
  for (const pc of ui.querySelectorAll('.pc')) { const c = pc.getContext('2d'); drawChar(c, pc.dataset.c, 70, 125, 95, { t: 0.4, dir: pc.dataset.c === 'day' ? 1 : -1 }); }
}
function gameUI() { show(topbar(), 'game'); }
let paused = false;
function togglePause(v) {
  paused = v === undefined ? !paused : v;
  $('#ov')?.remove();
  if (paused) ui.insertAdjacentHTML('beforeend', `<div class="ov" id="ov"><div class="ovbox">
    <h2>Tạm dừng</h2><p class="sub">Game vẫn chạy bên máy người kia.</p>
    <div class="col"><button class="btn big" data-a="unpause">Chơi tiếp</button><button class="btn" data-a="help">Cách chơi</button><button class="btn" data-a="journal">Nhật ký chung</button><button class="btn ghost" data-a="menu">Rời phòng</button></div>
  </div></div>`);
}
function connBanner() {
  let el = $('#connban');
  const lost = G.net && !G.connected && (G.screen === 'island' || G.screen === 'flight');
  if (lost && !el) ui.insertAdjacentHTML('beforeend', `<div id="connban">Mất kết nối với ${NAME[other(G.me)]}. Đang nối lại… ${G.host ? '' : '(máy bạn sẽ tự thử lại)'}</div>`);
  if (!lost && el) el.remove();
  const pill = ui.querySelector('.conn'); if (pill) { pill.className = `pill conn ${G.connected ? 'on' : 'off'}`; pill.textContent = G.connected ? 'Đã nối' : 'Đang chờ'; }
}

// ================= Kết nối =================
async function createRoom(role) {
  G.me = role; G.host = true;
  const reuse = save.run && save.run.role === role ? save.run.code : null;
  for (let i = 0; i < 5; i++) {
    G.code = (i === 0 && reuse) || newCode();
    G.net = makeNet(true, G.code);
    try { await G.net.open(); break; }
    catch (e) {
      G.net.close(); G.net = null;
      if (e && e.type !== 'unavailable-id') { toast('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'); screenMenu(); return; }
    }
  }
  if (!G.net) { toast('Không tạo được phòng, thử lại nhé.'); screenMenu(); return; }
  wireNet(); screenLobby();
}
async function joinRoom(code) {
  code = cleanCode(code);
  if (code.length !== 4) { toast('Mã phòng có 4 chữ cái.'); return; }
  G.code = code; G.host = false;
  G.net = makeNet(false, code);
  try { await G.net.open(); } catch (e) { toast('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'); G.net = null; screenMenu(); return; }
  wireNet(); screenLobby();
}
function leave() {
  if (G.net) G.net.close();
  Object.assign(G, { net: null, code: '', connected: false, island: null, F: null, fs: null, fview: null, W: null });
  paused = false;
}
const send = m => G.net && G.net.send(m);
function wireNet() {
  const n = G.net;
  n.on('status', st => {
    if (st === 'notfound') { if (G.screen === 'lobby') toast(`Chưa thấy phòng ${G.code}. Đang thử lại…`); return; }
    G.connected = st === 'connected';
    if (G.connected) { SFX.heart(); if (!G.host) send({ t: 'hello' }); else send({ t: 'lobby', hostRole: G.me }); }
    if (G.screen === 'lobby') screenLobby();
    connBanner();
  });
  n.on('msg', onMsg);
}
function onMsg(m) {
  switch (m.t) {
    case 'hello':
      if (!G.host) return;
      send({ t: 'lobby', hostRole: G.me });
      if (G.W) send(startMsg()); // người kia vào lại giữa chừng
      break;
    case 'lobby':
      if (G.host) return;
      G.me = other(m.hostRole);
      if (G.screen === 'lobby' || G.screen === 'menu' || G.screen === 'join') screenLobby();
      break;
    case 'start': if (!G.host) startGame(m); break;
    case 'world': if (!G.host && G.island) { G.W = m.w; G.island.setWorld(m.w); if (m.w.phase === 'end' && G.screen !== 'end') endChapter(); } break;
    case 'pos': if (G.island) G.island.partnerPos(m); if (G.host && m.cp) G.partnerCp = m.cp; break;
    case 'act': if (G.host) applyAct(m.a); break;
    case 'mark': G.island?.addMark(m); SFX.mark(); break;
    case 'flare': G.island?.addFlare(m); SFX.flare(); break;
    case 'heart': G.island?.addHeart(m); break;
    case 'flight': if (!G.host) beginFlight(m.s); break;
    case 'fs': if (!G.host && G.fs) guestFlightState(m.s); break;
    case 'fin': if (G.host) G.remoteIn = m.i; break;
    case 'buy': buy(m.k, false); break;
  }
}

// ================= Máy chủ phòng: luật chơi =================
function newWorld(seed) {
  return { seed, doors: { gateA: false, gateB: false, twin: false }, bridges: { brA: false, brB: false }, levers: {}, parts: {}, feathers: {}, plates: { day: null, night: null }, met: false, repaired: false, boarded: { day: false, night: false }, phase: 'island', elapsed: 0, falls: { day: 0, night: 0 }, photos: 0 };
}
function hostStart(resume) {
  const run = save.run;
  if (resume && run && run.w) { G.W = run.w; G.partnerCp = run.cp?.[other(G.me)] || null; G.myCp = run.cp?.[G.me] || null; G.trail = run.trail; }
  else { G.W = newWorld(Math.floor(Math.random() * 2 ** 31)); G.partnerCp = null; G.myCp = null; G.trail = null; }
  const m = startMsg();
  send(m);
  startGame({ ...m, spawn: G.myCp, trail: G.trail });
  if (G.W.phase === 'flight') hostBeginFlight(run && run.fcp || 0);
}
function startMsg() { return { t: 'start', w: G.W, spawn: G.partnerCp, trail: G.island ? G.island.trail : G.trail, fs: G.fs }; }
function startGame(m) {
  G.W = m.w; G.level = buildLevel(m.w.seed);
  if (!G.island || G.island.L.seed !== m.w.seed) {
    G.island = new Island(G.level, G.me, m.w, islandApi(m.spawn));
    G.island.L.seed = m.w.seed;
  } else G.island.setWorld(m.w);
  if (m.trail) G.island.trail = m.trail;
  G.startT = performance.now() / 1000 - (m.w.elapsed || 0);
  if (m.w.phase === 'flight' && m.fs) { beginFlight(m.fs); return; }
  if (m.w.phase === 'end') { endChapter(); return; }
  G.screen = 'island'; gameUI(); music(G.me);
}
function islandApi(spawn) {
  return {
    spawn,
    send,
    act: a => { if (G.host) applyAct(a); else send({ t: 'act', a }); },
    mark: (x, y) => { const m = { t: 'mark', x, y, who: G.me }; G.island.addMark(m); send(m); SFX.mark(); },
    flare: (x, y) => { const m = { t: 'flare', x, y, who: G.me }; G.island.addFlare(m); send(m); SFX.flare(); },
    heart: () => { const m = { t: 'heart', who: G.me }; G.island.addHeart(m); send(m); },
    onMet: () => meetMoment(),
  };
}
function broadcastWorld() {
  const snap = structuredClone(G.W);
  G.island && G.island.setWorld(snap);
  send({ t: 'world', w: snap });
  saveRun();
}
function applyAct(a) {
  const W = G.W, L = G.level; if (!W) return;
  switch (a.k) {
    case 'lever': { const e = L.ents.find(e => e.k === 'lever' && e.id === a.id); if (!e || W.levers[a.id]) return; W.levers[a.id] = true; W.bridges[e.target] = true; break; }
    case 'code': { const want = L.codes[a.door]; if (!want || !a.code || !want.every((s, i) => s === a.code[i])) return; W.doors[a.door] = true; break; }
    case 'feather': if (W.feathers[a.id]) return; W.feathers[a.id] = a.who; break;
    case 'part': if (W.parts[a.id]) return; W.parts[a.id] = a.who; break;
    case 'plate': W.plates[a.who] = a.id; if (W.plates.day === 'p1' && W.plates.night === 'p2') W.doors.twin = true; break;
    case 'fall': W.falls[a.who]++; break;
    case 'repair': if (!W.met || !['vai', 'lua', 'gio', 'day'].every(id => W.parts[id])) return; W.repaired = true; break;
    case 'board':
      if (!W.repaired) return; W.boarded[a.who] = !!a.on;
      if (W.boarded.day && W.boarded.night) setTimeout(() => { if (G.W && G.W.boarded.day && G.W.boarded.night && G.W.phase === 'island') hostBeginFlight(0); }, 1500);
      break;
    default: return;
  }
  broadcastWorld();
}
function hostCheckMeet() {
  const W = G.W, isl = G.island; if (!W || W.met || !isl || !isl.pt.seen) return;
  const a = isl.p, b = isl.pt;
  if (a.y > 36 && b.y > 36 && Math.hypot(a.x - b.x, a.y - b.y) < 2.2) { W.met = true; W.photos++; broadcastWorld(); }
}
function saveRun() {
  if (!G.host || !G.W) return;
  save.run = { code: G.code, role: G.me, w: G.W, cp: { [G.me]: G.island?.p.cp, [other(G.me)]: G.partnerCp }, trail: G.island?.trail, fcp: G.fs ? G.fs.cp : 0 };
  if (G.W.phase === 'end') save.run = null;
  writeSave(save);
}

// ================= Khoảnh khắc gặp nhau =================
function meetMoment() {
  SFX.meet(); G.island.metT = G.island.t;
  for (let i = 0; i < 6; i++) setTimeout(() => G.island && G.island.addHeart({ who: i % 2 ? 'day' : 'night' }), i * 250);
  const photo = makePhoto('meet', 1);
  G.photos = [photo];
  setTimeout(() => {
    if (!G.island || G.screen !== 'island') return;
    ui.insertAdjacentHTML('beforeend', `<div class="ov soft" id="ov"><div class="ovbox photo">
      <h2>Gặp nhau rồi!</h2><img src="${photo}" alt="Ảnh hai đứa gặp nhau"><p class="sub">Ảnh đã được dán vào nhật ký chung. Giờ thì sửa khinh khí cầu và cùng bay thôi.</p>
      <div class="row"><a class="btn" download="gap-nhau.jpg" href="${photo}">Tải ảnh</a><button class="btn big" data-a="closeov">Đi tiếp</button></div></div></div>`);
  }, 1800);
}

// ================= Bay =================
function hostBeginFlight(cp) {
  const W = G.W; W.phase = 'flight';
  G.F = buildFlight(W.seed);
  const s = newFlightState(save.up);
  if (cp) { s.cp = cp; s.x = G.F.cps[cp - 1]; }
  broadcastWorld();
  send({ t: 'flight', s });
  beginFlight(s);
}
function beginFlight(s) {
  G.F = G.F || buildFlight(G.W.seed);
  G.fs = s; G.fview = new FlightView(G.F, G.me); G.prevFs = structuredClone(s);
  G.screen = 'flight'; gameUI(); music('sky'); $('#ov')?.remove();
  G.navLocal.aim = s.aim;
}
function guestFlightState(s) {
  const p = G.fs;
  if (s.hp < p.hp && s.crashes === p.crashes) SFX.hit();
  if (s.crashes > p.crashes) SFX.fall();
  if (s.got.length > p.got.length) SFX.pick();
  if (s.cp > p.cp) SFX.open();
  if (s.done && !p.done) { /* chờ world=end */ }
  G.fs = s;
}
let finT = 0, burnT = 0;
function flightTick(dt) {
  const s = G.fs; if (!s) return;
  const nav = G.navLocal;
  // đầu vào của mình
  const mine = {};
  if (G.me === 'day') mine.pilot = { up: I.held.up, down: I.held.down, left: I.held.left, right: I.held.right };
  else {
    if (I.held.up) nav.aim -= 1.7 * dt; if (I.held.down) nav.aim += 1.7 * dt;
    if (Math.abs(I.ay) > 0.3 && I.usingPad) nav.aim += I.ay * 1.7 * dt * 0; // tay cầm đã gộp vào held
    nav.aim = Math.max(-1.45, Math.min(1.45, nav.aim));
    nav.scope = I.held.scope;
    if (I.hit.act) nav.fire++;
    mine.nav = { aim: nav.aim, scope: nav.scope, fire: nav.fire };
  }
  if (G.host) {
    const rin = G.remoteIn || {};
    const inp = { pilot: mine.pilot || rin.pilot || {}, nav: { ...(mine.nav || rin.nav || {}) } };
    const fireSeq = inp.nav.fire || 0; inp.nav.fire = fireSeq > G.lastFire; G.lastFire = fireSeq;
    const before = { hp: s.hp, got: s.got.length, cp: s.cp, crashes: s.crashes };
    stepFlight(G.F, s, inp, dt, save.up);
    if (s.hp < before.hp) SFX.hit(); if (s.crashes > before.crashes) SFX.fall(); if (s.got.length > before.got) SFX.pick(); if (s.cp > before.cp) { SFX.open(); saveRun(); }
    finT += dt; if (finT > 0.05) { finT = 0; send({ t: 'fs', s }); }
    if (s.done && G.W.phase !== 'end') { G.W.phase = 'end'; G.W.elapsed = performance.now() / 1000 - G.startT; G.W.pearls = s.pearls; broadcastWorld(); endChapter(); }
  } else {
    finT += dt; if (finT > 0.05) { finT = 0; send({ t: 'fin', i: mine }); }
  }
  if (s.burn) { burnT += dt; if (burnT > 0.22) { burnT = 0; SFX.burner(); } }
}
cv.addEventListener('mousemove', e => {
  if (G.screen !== 'flight' || G.me !== 'night' || !G.fs) return;
  const s = G.fs, sc = CH / 640, bx = (CW / sc) * 0.32 * sc + 14 * sc, by = (s.y - 4) * sc;
  G.navLocal.aim = Math.max(-1.45, Math.min(1.45, Math.atan2(e.clientY - by, Math.max(10, e.clientX - bx))));
});
cv.addEventListener('mousedown', e => {
  if (G.screen === 'flight' && G.me === 'night') { G.navLocal.fire++; return; }
  if (G.screen === 'island' && G.island && !paused) G.island.click(e.clientX, e.clientY);
});

// ================= Hết chương =================
function endChapter() {
  if (G.screen === 'end') return;
  G.screen = 'end'; SFX.win();
  const W = G.W, s = G.fs || { pearls: W.pearls || 0 };
  const photos = (G.photos || [makePhoto('meet', 1)]).concat([makePhoto('arrive', 1)]);
  const map = makeMap(G.level, G.island ? G.island.trail : {});
  const elapsed = W.elapsed || (performance.now() / 1000 - G.startT);
  const nf = Object.keys(W.feathers).length, pearls = (s.pearls || W.pearls || 0) + nf;
  const entryId = `c1-${W.seed}`;
  if (!save.entries.some(e => e.id === entryId)) {
    save.entries.push({ id: entryId, title: 'Chương 1 · Hòn đảo chia đôi', date: Date.now(), time: elapsed, feathers: nf, pearls, falls: W.falls.day + W.falls.night, photos, map });
    save.pearls += pearls;
  }
  if (G.host) save.run = null;
  writeSave(save);
  show(`${topbar()}<div class="panel end">
    <h2>Hết chương 1</h2>
    <p class="sub">Shiratama và Mụt Ruồi đã tới Đảo Đèn Lồng.</p>
    <div class="stats"><div><b>${fmtTime(elapsed)}</b><span>thời gian</span></div><div><b>${nf}/20</b><span>lông vũ</span></div><div><b>${s.pearls || W.pearls || 0}</b><span>ngọc mây vớt được</span></div><div><b>${W.falls.day + W.falls.night}</b><span>lần rơi</span></div></div>
    <img class="jmap" src="${map}" alt="Bản đồ đường hai đứa đã đi">
    <div class="jphotos">${photos.map(p => `<figure><img src="${p}" alt="Ảnh kỷ niệm"></figure>`).join('')}</div>
    <h3>Nâng cấp khinh khí cầu cho chuyến sau</h3>
    <p class="sub">Ngọc mây đang có: <b id="pearls">${save.pearls}</b> (lông vũ cũng đổi được thành ngọc)</p>
    <div class="shop" id="shop">${shopHTML()}</div>
    <p class="sub">Chương 2 đang được làm. Mọi thứ đã nằm trong <b>Nhật ký chung</b>.</p>
    <div class="row"><button class="btn" data-a="journal">Xem nhật ký</button><button class="btn big" data-a="menu">Về màn hình chính</button></div>
  </div>`, 'scr');
}
const SHOP = [
  { k: 'burner', n: 'Đầu đốt tiết kiệm', d: 'Tốn ít gas hơn 30%', p: 15 },
  { k: 'hook', n: 'Móc câu dài', d: 'Móc xa hơn 35%', p: 15 },
  { k: 'hull', n: 'Vải bóng bền', d: 'Thêm 1 tim', p: 25 },
];
function shopHTML() { return SHOP.map(it => `<button class="card shopit" data-a="buy" data-k="${it.k}" ${save.up[it.k] || save.pearls < it.p ? 'disabled' : ''}><b>${it.n}</b><span>${it.d}</span><em>${save.up[it.k] ? 'Đã có' : it.p + ' ngọc'}</em></button>`).join(''); }
function buy(k, local) {
  const it = SHOP.find(i => i.k === k); if (!it || save.up[k]) return;
  if (local && save.pearls < it.p) return;
  save.up[k] = 1; save.pearls = Math.max(0, save.pearls - it.p); writeSave(save);
  if (local) send({ t: 'buy', k });
  else toast(`${NAME[other(G.me)]} vừa mua ${it.n}`);
  const sh = $('#shop'); if (sh) sh.innerHTML = shopHTML(); const pe = $('#pearls'); if (pe) pe.textContent = save.pearls;
}

// ================= Vòng lặp =================
let last = performance.now(), saveT = 0;
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs; G.t += dt;
  poll();
  if (I.hit.back && (G.screen === 'island' || G.screen === 'flight') && !(G.island && (G.island.dial || G.island.read))) togglePause();
  if (I.hit.journal && G.screen === 'menu') screenJournal();
  ctx.clearRect(0, 0, CW, CH);
  if (G.screen === 'island' && G.island) {
    if (!paused) G.island.update(dt, I); else G.island.update(dt, { ax: 0, ay: 0, held: {}, hit: {} });
    if (G.host) { hostCheckMeet(); saveT += dt; if (saveT > 4) { saveT = 0; G.W.elapsed = performance.now() / 1000 - G.startT; saveRun(); } }
    G.island.render(ctx, CW, CH);
  } else if (G.screen === 'flight' && G.fs) {
    if (!paused) flightTick(dt);
    G.fview.render(ctx, CW, CH, G.fs, G.navLocal);
  } else drawTitle(dt);
  requestAnimationFrame(frame);
}
function drawTitle() {
  const t = G.t, gl = ctx.createLinearGradient(0, 0, CW, 0);
  gl.addColorStop(0, '#9ED8FF'); gl.addColorStop(0.48, '#FFD9CB'); gl.addColorStop(0.52, '#B9A3E0'); gl.addColorStop(1, '#1D2250');
  ctx.fillStyle = gl; ctx.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 50; i++) { ctx.globalAlpha = 0.4 + 0.5 * Math.sin(t * 2 + i); ctx.fillStyle = '#fff'; ctx.fillRect(CW * 0.55 + (i * 97) % (CW * 0.45), (i * 61) % (CH * 0.6), 2, 2); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,250,220,.9)'; ctx.beginPath(); ctx.arc(CW * 0.12, CH * 0.18, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFF4C9'; ctx.beginPath(); ctx.arc(CW * 0.88, CH * 0.18, 40, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1D2250'; ctx.beginPath(); ctx.arc(CW * 0.88 + 16, CH * 0.18 - 9, 36, 0, Math.PI * 2); ctx.fill();
  for (const [x, col, sh] of [[0.2, '#FFFDF5', '#B7D2EA'], [0.8, '#4D5294', '#22265A']]) {
    ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(CW * x, CH * 0.86 + 14, 170, 46, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(CW * x, CH * 0.86, 170, 46, 0, 0, Math.PI * 2); ctx.fill();
  }
  drawChar(ctx, 'day', CW * 0.2, CH * 0.86, 120, { t, walk: false, dir: 1 });
  drawChar(ctx, 'night', CW * 0.8, CH * 0.86, 120, { t, walk: false, dir: -1 });
  const hx = CW / 2, hy = CH * 0.8 + Math.sin(t * 1.5) * 8;
  drawHeart(ctx, hx, hy, 14 + Math.sin(t * 3) * 1.5, '#FF6F91');
}

screenMenu();
requestAnimationFrame(frame);
G.dev = { applyAct, hostBeginFlight }; // để thử nghiệm từ console
