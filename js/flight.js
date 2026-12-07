// Phần bay khinh khí cầu: Shiratama lái và giữ lửa, Mụt Ruồi cầm ống nhòm và móc câu.
import { rng, clamp, lerp } from './util.js';
import { drawChar, drawHeart, drawBalloon } from './art.js';
import { SFX } from './audio.js';
import { keyName } from './input.js';
import { wrap } from './island.js';

export const FL = 15000, WH = 640, SEA = 588;

export function buildFlight(seed) {
  const r = rng(seed ^ 0x5eed);
  const obs = [], items = [];
  let x = 1100, id = 0;
  while (x < FL - 900) {
    if (r() < 0.3 && x > 3000) { // cặp chướng ngại kẹp khe, chừa lối ở giữa
      const gy = 210 + r() * 240;
      obs.push({ k: 'storm', x, y: gy - 180 - r() * 20, r: 70, ph: r() * 9 });
      obs.push({ k: 'rock', x: x + 20, y: gy + 180 + r() * 20, r: 48, ph: r() * 9 });
    } else {
      const roll = r();
      if (roll < 0.5) obs.push({ k: 'storm', x, y: 150 + r() * 360, r: 58 + r() * 34, ph: r() * 9 });
      else if (roll < 0.85) obs.push({ k: 'rock', x, y: 170 + r() * 340, r: 36 + r() * 22, ph: r() * 9 });
      else obs.push({ k: 'birds', x, y: 200 + r() * 260, r: 34, ph: r() * 9, amp: 60 + r() * 60 });
    }
    x += 380 + r() * 260 - Math.min(140, x / 120);
  }
  for (let fx = 700; fx < FL - 600; fx += 560 + r() * 260) items.push({ id: id++, k: 'fuel', x: fx, y: 170 + r() * 340 });
  for (let px = 600; px < FL - 500; px += 260 + r() * 200) {
    const py = 170 + r() * 330;
    for (let i = 0; i < 3; i++) items.push({ id: id++, k: 'pearl', x: px + i * 34, y: py + Math.sin(i) * 16 });
  }
  // bỏ đồ nằm trong chướng ngại
  const ok = it => !obs.some(o => Math.hypot(o.x - it.x, o.y - it.y) < o.r + 22);
  const cps = [Math.round(FL / 3), Math.round(FL * 2 / 3)];
  return { obs, items: items.filter(ok), cps };
}

export function newFlightState(up) {
  const maxHp = 3 + (up.hull || 0);
  return { x: 200, y: 330, vy: 0, heat: 0.5, fuel: 100, hp: maxHp, maxHp, inv: 0, hook: { st: 0, len: 0, a: 0, item: -1 }, aim: 0.2, scope: false, got: [], cp: 0, done: false, crashes: 0, pearls: 0, msg: '', msgT: 0, burn: false, t: 0 };
}

// Mô phỏng (chỉ máy chủ phòng chạy)
export function stepFlight(F, s, inp, dt, up) {
  if (s.done) return;
  s.t += dt;
  const P = inp.pilot || {}, N = inp.nav || {};
  s.burn = !!P.up && s.fuel > 0;
  if (s.burn) { s.heat += 0.95 * dt; s.fuel = Math.max(0, s.fuel - 7.5 * dt * (up.burner ? 0.7 : 1)); }
  else if (P.down) s.heat -= 1.1 * dt;
  else s.heat -= 0.17 * dt;
  s.heat = clamp(s.heat, 0, 1);
  s.vy += (0.5 - s.heat) * 330 * dt;
  s.vy *= 1 - 1.4 * dt;
  s.y += s.vy * dt;
  const spd = 88 + (P.right ? 34 : 0) - (P.left ? 34 : 0);
  s.x += spd * dt;
  if (s.y < 205) { s.y = 205; s.vy = Math.max(0, s.vy); }
  s.inv = Math.max(0, s.inv - dt);
  if (s.msgT > 0) s.msgT -= dt;
  // va chạm
  const hit = () => {
    if (s.inv > 0) return;
    s.hp--; s.inv = 2; s.vy = s.vy > 0 ? -160 : 160; s.ev = (s.ev || 0) + 1;
    if (s.hp <= 0) {
      s.crashes++; const cx = s.cp ? F.cps[s.cp - 1] : 200;
      Object.assign(s, { x: cx, y: 330, vy: 0, heat: 0.5, hp: s.maxHp, fuel: Math.max(s.fuel, 70), inv: 2.5, msg: 'Khinh khí cầu rơi! Bay lại từ điểm dừng chân gần nhất.', msgT: 4 });
      s.hook = { st: 0, len: 0, a: s.aim, item: -1 };
    }
  };
  if (s.y > SEA - 14) { s.y = SEA - 14; hit(); s.vy = -220; s.heat = Math.max(s.heat, 0.7); }
  for (const o of F.obs) {
    if (Math.abs(o.x - s.x) > 160) continue;
    const oy = obsY(o, s.t);
    if (Math.hypot(o.x - s.x, oy - (s.y - 72)) < o.r * 0.82 + 42 || Math.hypot(o.x - s.x, oy - s.y) < o.r * 0.82 + 14) { hit(); break; }
  }
  // điểm dừng chân
  while (s.cp < F.cps.length && s.x > F.cps[s.cp]) { s.cp++; s.msg = 'Qua điểm dừng chân! Nếu rơi sẽ bay lại từ đây.'; s.msgT = 3; s.fuel = Math.max(s.fuel, 50); }
  // móc câu
  s.aim = clamp(N.aim ?? s.aim, -1.45, 1.45);
  s.scope = !!N.scope;
  const hk = s.hook, maxLen = 230 * (up.hook ? 1.35 : 1);
  if (N.fire && hk.st === 0) { hk.st = 1; hk.len = 0; hk.a = s.aim; hk.item = -1; }
  if (hk.st === 1) {
    hk.len += 560 * dt;
    const [hx, hy] = hookHead(s);
    for (const it of F.items) {
      if (s.got.includes(it.id)) continue;
      if (Math.abs(it.x - hx) < 30 && Math.abs(it.y - hy) < 30) { hk.item = it.id; hk.st = 2; break; }
    }
    if (hk.len >= maxLen) hk.st = 2;
  } else if (hk.st === 2) {
    hk.len -= 650 * dt;
    if (hk.len <= 0) {
      hk.len = 0; hk.st = 0;
      if (hk.item >= 0) {
        const it = F.items.find(i => i.id === hk.item);
        s.got.push(hk.item);
        if (it.k === 'fuel') { s.fuel = Math.min(100, s.fuel + 32); s.msg = '+ Bình gas'; s.msgT = 1.5; }
        else s.pearls++;
        hk.item = -1;
      }
    }
  }
  // chạm trực tiếp vào đồ cũng nhặt được
  for (const it of F.items) {
    if (s.got.includes(it.id) || Math.abs(it.x - s.x) > 60) continue;
    if (Math.hypot(it.x - s.x, it.y - (s.y - 60)) < 52 || Math.hypot(it.x - s.x, it.y - s.y) < 26) {
      s.got.push(it.id);
      if (it.k === 'fuel') s.fuel = Math.min(100, s.fuel + 32); else s.pearls++;
    }
  }
  if (s.x >= FL) { s.done = true; s.x = FL; }
}
export const obsY = (o, t) => o.k === 'birds' ? o.y + Math.sin(t * 1.3 + o.ph) * o.amp : o.y + Math.sin(t * 0.8 + o.ph) * 8;
export function hookHead(s) { const ox = s.x + 14, oy = s.y - 4; return [ox + Math.cos(s.hook.a) * s.hook.len, oy + Math.sin(s.hook.a) * s.hook.len]; }

// ---------- vẽ ----------
export class FlightView {
  constructor(F, me) { this.F = F; this.me = me; this.t = 0; this.prev = null; this.fogC = document.createElement('canvas'); this.clouds = []; const r = rng(99); for (let i = 0; i < 40; i++) this.clouds.push([r() * FL * 1.2, 60 + r() * 420, 40 + r() * 90, 0.2 + r() * 0.5]); }
  render(c, cw, ch, s, local) {
    this.t += 1 / 60;
    const F = this.F, t = this.t, sc = ch / WH, camX = s.x - (cw / sc) * 0.32;
    // trời hoàng hôn: hai bầu trời gặp nhau
    const g = c.createLinearGradient(0, 0, 0, ch);
    g.addColorStop(0, '#2E3170'); g.addColorStop(0.45, '#9A7BC9'); g.addColorStop(0.8, '#FFB6A3'); g.addColorStop(1, '#FFE3C2');
    c.fillStyle = g; c.fillRect(0, 0, cw, ch);
    c.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 40; i++) { const sx = ((i * 137 - camX * 0.05) % cw + cw) % cw, sy = (i * 53) % (ch * 0.35); c.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + i); c.fillRect(sx, sy, 2, 2); }
    c.globalAlpha = 1;
    c.save(); c.scale(sc, sc);
    const vw = cw / sc;
    for (const [x, y, r, sp] of this.clouds) {
      const sx = x - camX * sp; const wx = ((sx % (vw + 400)) + vw + 400) % (vw + 400) - 200;
      c.fillStyle = 'rgba(255,240,245,.16)'; c.beginPath(); c.ellipse(wx, y, r, r * 0.35, 0, 0, Math.PI * 2); c.fill();
    }
    c.translate(-camX, 0);
    // điểm dừng chân + đảo đích
    for (const cx of F.cps) this.drawIsle(c, cx, 520, 60, '#FFE3D1');
    this.drawLanternIsle(c, FL + 160, 470);
    // biển mây
    c.fillStyle = '#FFF1F4';
    c.beginPath(); c.moveTo(camX - 50, WH); for (let x = Math.floor(camX / 40) * 40 - 40; x < camX + vw + 80; x += 40) c.lineTo(x, SEA + Math.sin(x * 0.02 + t) * 6); c.lineTo(camX + vw + 80, WH); c.closePath(); c.fill();
    // đồ
    for (const it of F.items) {
      if (s.got.includes(it.id) || it.x < camX - 50 || it.x > camX + vw + 50) continue;
      if (s.hook.item === it.id) continue;
      this.drawItem(c, it.k, it.x, it.y + Math.sin(t * 2 + it.id) * 5);
    }
    // chướng ngại
    for (const o of F.obs) {
      if (o.x < camX - 150 || o.x > camX + vw + 150) continue;
      this.drawObs(c, o, obsY(o, s.t));
    }
    // móc câu
    const hk = s.hook;
    if (hk.st) {
      const [hx, hy] = hookHead(s);
      c.strokeStyle = '#5A4630'; c.lineWidth = 2; c.beginPath(); c.moveTo(s.x + 14, s.y - 4); c.lineTo(hx, hy); c.stroke();
      c.strokeStyle = '#2E2A36'; c.lineWidth = 3; c.beginPath(); c.arc(hx, hy, 7, 0.3, Math.PI * 1.4); c.stroke();
      if (hk.item >= 0) { const it = F.items.find(i => i.id === hk.item); if (it) this.drawItem(c, it.k, hx, hy + 8); }
    }
    // khinh khí cầu
    const blink = s.inv > 0 && Math.floor(t * 10) % 2 === 0;
    if (!blink) {
      drawChar(c, 'day', s.x - 7, s.y + 8, 26, { t, dir: 1, noShadow: true, noFly: true, happy: s.burn });
      drawChar(c, 'night', s.x + 8, s.y + 8, 26, { t, dir: 1, noShadow: true });
      drawBalloon(c, s.x, s.y + 12, 34, true, t, { flame: s.burn });
      if (s.burn) { c.fillStyle = 'rgba(255,170,60,.9)'; c.beginPath(); c.moveTo(s.x - 5, s.y - 28); c.quadraticCurveTo(s.x, s.y - 52 - Math.random() * 10, s.x + 5, s.y - 28); c.fill(); }
    }
    // đường ngắm của hoa tiêu
    if (this.me === 'night' && !hk.st) {
      c.setLineDash([6, 8]); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; c.beginPath();
      const a = local.aim ?? s.aim; c.moveTo(s.x + 14, s.y - 4); c.lineTo(s.x + 14 + Math.cos(a) * 230, s.y - 4 + Math.sin(a) * 230); c.stroke(); c.setLineDash([]);
    }
    c.restore();
    // sương phía trước, ống nhòm khoét một lỗ
    const fc = this.fogC; if (fc.width !== cw || fc.height !== ch) { fc.width = cw; fc.height = ch; }
    const f = fc.getContext('2d'); f.clearRect(0, 0, cw, ch);
    const bx = (s.x - camX) * sc, fx0 = bx + 220 * sc;
    const fg = f.createLinearGradient(fx0, 0, fx0 + 140 * sc, 0); fg.addColorStop(0, 'rgba(236,226,244,0)'); fg.addColorStop(1, 'rgba(236,226,244,.97)');
    f.fillStyle = fg; f.fillRect(fx0, 0, cw - fx0, ch);
    const scopeOn = this.me === 'night' ? local.scope : false;
    if (scopeOn) {
      const a = local.aim ?? s.aim, sx = bx + 14 * sc + Math.cos(a) * 420 * sc, sy = (s.y - 4) * sc + Math.sin(a) * 420 * sc, rr = 140 * sc;
      f.globalCompositeOperation = 'destination-out';
      const rg = f.createRadialGradient(sx, sy, rr * 0.7, sx, sy, rr); rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      f.fillStyle = rg; f.beginPath(); f.arc(sx, sy, rr, 0, Math.PI * 2); f.fill();
      f.globalCompositeOperation = 'source-over';
      f.strokeStyle = 'rgba(60,40,30,.8)'; f.lineWidth = 6; f.beginPath(); f.arc(sx, sy, rr * 0.86, 0, Math.PI * 2); f.stroke();
    }
    c.drawImage(fc, 0, 0);
    this.hud(c, cw, ch, s);
  }
  drawIsle(c, x, y, r, col) {
    c.fillStyle = col; c.strokeStyle = '#C996AE'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(x, y, r * 1.6, r * 0.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#C996AE'; c.beginPath(); c.moveTo(x - r * 1.2, y + 10); c.lineTo(x, y + r * 1.2); c.lineTo(x + r * 1.2, y + 10); c.closePath(); c.fill();
    c.strokeStyle = '#2E2A36'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x, y - 60); c.stroke();
    c.fillStyle = '#FF7D9C'; c.beginPath(); c.moveTo(x, y - 60); c.lineTo(x + 30, y - 50); c.lineTo(x, y - 40); c.closePath(); c.fill();
  }
  drawLanternIsle(c, x, y) {
    c.fillStyle = '#FFE3D1'; c.strokeStyle = '#C996AE'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(x, y, 260, 70, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#C996AE'; c.beginPath(); c.moveTo(x - 200, y + 20); c.lineTo(x - 40, y + 200); c.lineTo(x + 180, y + 20); c.closePath(); c.fill();
    c.fillStyle = '#FFF4EA'; c.strokeStyle = '#2E2A36'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x - 26, y - 190, 52, 180, 8); c.fill(); c.stroke();
    c.fillStyle = '#FF7D7D'; for (let i = 0; i < 3; i++) c.fillRect(x - 26, y - 160 + i * 50, 52, 16);
    c.fillStyle = `rgba(255,220,120,${0.6 + 0.3 * Math.sin(this.t * 3)})`; c.beginPath(); c.arc(x, y - 205, 30, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 7; i++) { const lx = x - 180 + i * 60, ly = y - 30 - Math.sin(i) * 10; c.strokeStyle = '#2E2A36'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx, ly + 20); c.stroke(); c.fillStyle = i % 2 ? '#FFC93C' : '#FF9C8A'; c.beginPath(); c.ellipse(lx, ly - 6, 9, 12, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
  }
  drawItem(c, k, x, y) {
    if (k === 'fuel') {
      c.fillStyle = '#FF6B5A'; c.strokeStyle = '#2E2A36'; c.lineWidth = 2; c.beginPath(); c.roundRect(x - 10, y - 14, 20, 28, 5); c.fill(); c.stroke();
      c.fillStyle = '#FFE066'; c.fillRect(x - 10, y - 4, 20, 7); c.fillStyle = '#2E2A36'; c.fillRect(x - 4, y - 19, 8, 5);
      c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 1, y - 26); c.quadraticCurveTo(x + 6, y - 34, x - 1, y - 40); c.stroke();
    } else {
      const g = c.createRadialGradient(x - 3, y - 3, 1, x, y, 12); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#F7B6D2');
      c.fillStyle = 'rgba(255,200,230,.35)'; c.beginPath(); c.arc(x, y, 16, 0, Math.PI * 2); c.fill();
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 10, 0, Math.PI * 2); c.fill();
    }
  }
  drawObs(c, o, y) {
    const t = this.t;
    if (o.k === 'storm') {
      c.fillStyle = '#585273'; c.beginPath();
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; c.arc(o.x + Math.cos(a) * o.r * 0.55, y + Math.sin(a) * o.r * 0.4, o.r * 0.5, 0, Math.PI * 2); }
      c.fill();
      c.fillStyle = '#6E6890'; c.beginPath(); c.arc(o.x - o.r * 0.2, y - o.r * 0.25, o.r * 0.45, 0, Math.PI * 2); c.fill();
      if (Math.sin(t * 3 + o.ph) > 0.92) { c.strokeStyle = '#FFF27A'; c.lineWidth = 3; c.beginPath(); c.moveTo(o.x, y + o.r * 0.3); c.lineTo(o.x - 10, y + o.r * 0.7); c.lineTo(o.x + 6, y + o.r * 0.75); c.lineTo(o.x - 6, y + o.r * 1.2); c.stroke(); }
    } else if (o.k === 'rock') {
      c.fillStyle = '#8C7B8F'; c.strokeStyle = '#2E2A36'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(o.x - o.r, y - o.r * 0.3); c.lineTo(o.x - o.r * 0.4, y - o.r * 0.8); c.lineTo(o.x + o.r * 0.6, y - o.r * 0.7); c.lineTo(o.x + o.r, y); c.lineTo(o.x + o.r * 0.3, y + o.r * 0.9); c.lineTo(o.x - o.r * 0.6, y + o.r * 0.6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#9ED39B'; c.beginPath(); c.ellipse(o.x - o.r * 0.1, y - o.r * 0.72, o.r * 0.6, o.r * 0.16, 0, 0, Math.PI * 2); c.fill();
    } else {
      c.strokeStyle = '#2E2A36'; c.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) { const bx = o.x + (i % 3 - 1) * 22, by = y + (i - 2) * 11, f = Math.sin(t * 10 + i) * 6; c.beginPath(); c.moveTo(bx - 10, by - f); c.quadraticCurveTo(bx - 4, by - 4, bx, by); c.quadraticCurveTo(bx + 4, by - 4, bx + 10, by - f); c.stroke(); }
    }
  }
  hud(c, cw, ch, s) {
    const night = this.me === 'night';
    c.save();
    const panel = (x, y, w, h) => { c.fillStyle = 'rgba(30,26,60,.72)'; c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); };
    panel(14, 14, 300, 70);
    c.fillStyle = '#FFE9C9'; c.font = '800 13px Nunito, sans-serif'; c.fillText('Gas', 28, 40);
    c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.roundRect(64, 29, 150, 14, 7); c.fill();
    c.fillStyle = s.fuel < 25 ? '#FF6B5A' : '#FFC93C'; c.beginPath(); c.roundRect(64, 29, 150 * s.fuel / 100, 14, 7); c.fill();
    for (let i = 0; i < s.maxHp; i++) { c.globalAlpha = i < s.hp ? 1 : 0.25; drawHeart(c, 236 + i * 22, 37, 8); }
    c.globalAlpha = 1;
    c.fillStyle = '#FFE9C9'; c.fillText(`Ngọc mây: ${s.pearls}`, 28, 68);
    // tiến độ
    const pw = Math.min(520, cw - 380), px = cw / 2 - pw / 2;
    panel(px - 16, 14, pw + 32, 40);
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(px, 32, pw, 4);
    for (const cx of this.F.cps) { c.fillStyle = '#FFE3D1'; c.beginPath(); c.arc(px + pw * cx / FL, 34, 5, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#FFC93C'; c.beginPath(); c.arc(px + pw, 34, 7, 0, Math.PI * 2); c.fill();
    drawBalloon(c, px + pw * clamp(s.x / FL, 0, 1), 44, 7, true, 0, { flame: false });
    // vai trò
    const help = night ? `Hoa tiêu · ↑ ↓ hoặc chuột: ngắm · ${keyName('act')}/bấm chuột: bắn móc · giữ ${keyName('scope')}: ống nhòm`
      : `Phi công · giữ ↑: đốt lửa bay lên · ↓: xả khí hạ xuống · ← →: chậm/nhanh`;
    c.font = '800 14px Nunito, sans-serif'; const tw = c.measureText(help).width + 30;
    panel(cw / 2 - tw / 2, ch - 54, tw, 38); c.fillStyle = '#FFE9C9'; c.textAlign = 'center'; c.fillText(help, cw / 2, ch - 30);
    if (s.msgT > 0 && s.msg) { c.font = '800 20px "Baloo 2", Nunito, sans-serif'; const mw = c.measureText(s.msg).width + 40; panel(cw / 2 - mw / 2, 70, mw, 44); c.fillStyle = '#FFE9A8'; c.fillText(s.msg, cw / 2, 99); }
    if (s.t < 9) {
      const tip = night ? 'Phía trước toàn sương. Nhìn qua ống nhòm rồi báo cho Shiratama biết đâu là mây bão, đâu là đá. Móc bình gas về cho bạn ấy nữa nhé!'
        : 'Phía trước toàn sương, chỉ Mụt Ruồi nhìn xa được bằng ống nhòm. Nghe bạn ấy báo đường. Gas có hạn, đốt vừa thôi!';
      c.font = '700 16px Nunito, sans-serif'; c.textAlign = 'left'; const bw = Math.min(560, cw - 40);
      panel(cw / 2 - bw / 2, ch / 2 + 120, bw, 90); c.fillStyle = '#FFF'; wrap(c, tip, cw / 2 - bw / 2 + 20, ch / 2 + 152, bw - 40, 22);
    }
    c.restore();
  }
}
