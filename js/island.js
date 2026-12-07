// Phần đi bộ trên đảo: mỗi người chỉ thấy nửa thế giới của mình.
import { TS, PAL, prerender, obstacleDrawer } from './tiles.js';
import { walk, visibleTo } from './level1.js';
import { drawChar, drawSymbol, drawFeather, drawPart, drawLamp, drawLever, drawTablet, drawDial, drawPlate, drawSign, drawBalloon, drawHeart, drawPaw, SYMBOLS, PART_NAME } from './art.js';
import { clamp, lerp, rng } from './util.js';
import { SFX } from './audio.js';
import { keyName } from './input.js';

export const NAME = { day: 'Shiratama', night: 'Mụt Ruồi' };
const SPEED = 4.6, RAD = 0.26;
const PARTS = ['vai', 'lua', 'gio', 'day'];

export class Island {
  constructor(level, me, world, api) {
    this.L = level; this.me = me; this.other = me === 'day' ? 'night' : 'day'; this.w = world; this.api = api;
    this.bg = prerender(level, me);
    const sp = level.ents.find(e => e.k === 'spawn' && e.layer === me);
    const start = api.spawn || { x: sp.x + 0.5, y: sp.y + 0.6 };
    this.p = { x: start.x, y: start.y, dir: 1, walk: false, fall: 0, cp: { ...start }, hidden: false };
    this.pt = { x: 0, y: 0, tx: 0, ty: 0, dir: 1, walk: false, seen: false, fall: 0, hidden: false };
    this.cam = { x: this.p.x, y: this.p.y, z: 1 };
    this.t = 0; this.marks = []; this.flares = []; this.hearts = []; this.fx = []; this.lit = new Set();
    this.dial = null; this.read = null; this.bumpT = 0; this.sendT = 0; this.trail = { day: [], night: [] }; this.trailT = 0;
    this.stars = Array.from({ length: 120 }, (_, i) => { const r = rng(i * 77 + 3); return [r(), r(), r() * 1.5 + 0.4, r() * 6]; });
    this.clouds = Array.from({ length: 14 }, (_, i) => { const r = rng(i * 31 + 9); return [r(), r(), 40 + r() * 80, r() * 0.5 + 0.2]; });
    this.plate = null; this.shake = 0; this.banner = null;
    this.mouse = null;
    // dynamic tiles
    this.dyn = [];
    for (let y = 0; y < level.H; y++) for (let x = 0; x < level.W; x++) { const ch = level.grid[y][x]; if ('12345'.includes(ch)) this.dyn.push([x, y, ch]); }
    this.obst = [];
    for (let y = 0; y < level.H; y++) for (let x = 0; x < level.W; x++) { const f = obstacleDrawer(level.grid[y][x], me); if (f) this.obst.push([x, y, f]); }
    this.bridgeAnim = { brA: world.bridges.brA ? 99 : 0, brB: world.bridges.brB ? 99 : 0 };
  }

  // ---------- trạng thái từ mạng ----------
  setWorld(nw) {
    const o = this.w; this.w = nw;
    const mine = id => (id === 'gateA' || id === 'brA') ? this.me === 'day' : this.me === 'night';
    for (const id of ['gateA', 'gateB']) if (!o.doors[id] && nw.doors[id]) {
      SFX.open();
      this.say(mine(id) ? 'Cổng đã mở!' : (id === 'gateA' ? 'Shiratama đã mở được cổng!' : 'Mụt Ruồi đã mở được cổng!'));
    }
    for (const id of ['brA', 'brB']) if (!o.bridges[id] && nw.bridges[id]) {
      this.bridgeAnim[id] = 0; this.shake = 0.4; SFX.open();
      this.say(mine(id) ? 'Cây cầu phía trước vừa nối lại!' : 'Ở thế giới bên kia, một cây cầu vừa hiện ra…');
    }
    if (!o.doors.twin && nw.doors.twin) { SFX.open(); this.shake = 0.5; this.say('Cửa đôi mở rồi! Đi xuống khoảng trống phía dưới nhé.'); }
    for (const id of PARTS) if (!o.parts[id] && nw.parts[id]) { SFX.pick(); this.say(`Nhặt được ${PART_NAME[id]} (${PARTS.filter(p => nw.parts[p]).length}/4)`); }
    if (!o.repaired && nw.repaired) { SFX.meet(); this.say('Khinh khí cầu đã được sửa! Cả hai cùng bước vào giỏ.'); }
    if (!o.met && nw.met) this.api.onMet();
  }
  partnerPos(m) {
    const pt = this.pt;
    if (!pt.seen) { pt.x = m.x; pt.y = m.y; }
    pt.tx = m.x; pt.ty = m.y; pt.dir = m.dir; pt.walk = m.walk; pt.fall = m.fall; pt.hidden = m.hidden; pt.seen = true;
  }
  addMark(m) { this.marks.push({ ...m, t: this.t }); const mine = this.marks.filter(k => k.who === m.who); if (mine.length > 14) this.marks.splice(this.marks.indexOf(mine[0]), 1); }
  addFlare(m) { this.flares.push({ ...m, t: this.t }); if (m.who !== this.me) this.say(`${NAME[m.who]} vừa bắn pháo sáng!`); }
  addHeart(m) { this.hearts.push({ who: m.who, t: this.t }); SFX.heart(); }

  say(msg) { this.banner = { msg, t: this.t }; }

  // ---------- vật lý ----------
  tile(x, y) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.L.W || y >= this.L.H) return ' '; return this.L.grid[y][x]; }
  free(x, y) {
    for (const [dx, dy] of [[-RAD, -RAD * 0.6], [RAD, -RAD * 0.6], [-RAD, RAD * 0.5], [RAD, RAD * 0.5]]) {
      if (!walk(this.tile(x + dx, y + dy), this.me, this.w)) return false;
    }
    return true;
  }

  interactables() {
    const out = [], p = this.p, w = this.w;
    for (const e of this.L.ents) {
      if (!visibleTo(this.me, e.layer)) continue;
      const d = Math.hypot(e.x + 0.5 - p.x, e.y + 0.6 - p.y);
      if (d > 1.35) continue;
      let label = null;
      if (e.k === 'sign') label = 'Đọc biển';
      else if (e.k === 'tablet') label = 'Xem bia đá';
      else if (e.k === 'dial' && !w.doors[e.door]) label = 'Xoay khóa ký hiệu';
      else if (e.k === 'lever' && !w.levers[e.id]) label = 'Kéo cần gạt';
      else if (e.k === 'balloon') {
        if (!w.met) continue;
        if (!w.repaired) label = PARTS.every(id => w.parts[id]) ? 'Sửa khinh khí cầu' : 'Xem khinh khí cầu';
        else if (!w.boarded[this.me]) label = 'Bước vào giỏ';
        else label = 'Bước ra';
      }
      if (label) out.push({ e, d, label });
    }
    if (w.met && this.pt.seen && Math.hypot(this.pt.x - p.x, this.pt.y - p.y) < 1.4 && !w.boarded[this.me]) out.push({ e: { k: 'hug' }, d: 1.39, label: 'Ôm một cái' });
    out.sort((a, b) => a.d - b.d);
    return out[0] || null;
  }

  interact(it) {
    const e = it.e, w = this.w;
    if (e.k === 'sign') { this.read = { text: e.text }; SFX.ui(); }
    else if (e.k === 'tablet') { this.read = { code: this.L.codes[e.door], text: 'Ba ký hiệu được khắc trên bia đá. Kể cho người bên kia nghe nhé.' }; SFX.ui(); }
    else if (e.k === 'dial') { this.dial = { door: e.door, sel: 0, v: [0, 0, 0], wrong: 0 }; SFX.ui(); }
    else if (e.k === 'lever') { SFX.lever(); this.api.act({ k: 'lever', id: e.id }); }
    else if (e.k === 'balloon') {
      if (!w.repaired) {
        if (PARTS.every(id => w.parts[id])) this.api.act({ k: 'repair' });
        else this.read = { text: 'Khinh khí cầu bị hỏng. Còn thiếu: ' + PARTS.filter(id => !w.parts[id]).map(id => PART_NAME[id]).join(', ') + '.' };
      } else this.api.act({ k: 'board', who: this.me, on: !w.boarded[this.me] });
    } else if (e.k === 'hug') { this.api.heart(); this.api.heart(); }
  }

  update(dt, I) {
    this.t += dt;
    const p = this.p, w = this.w;
    if (this.shake > 0) this.shake -= dt;
    // bạn đồng hành: nội suy mượt
    const pt = this.pt; pt.x = lerp(pt.x, pt.tx, Math.min(1, dt * 12)); pt.y = lerp(pt.y, pt.ty, Math.min(1, dt * 12));
    for (const b in this.bridgeAnim) if (w.bridges[b]) this.bridgeAnim[b] += dt * 6;

    // giao diện khóa ký hiệu
    if (this.dial) {
      const d = this.dial;
      if (I.hit.back) { this.dial = null; return; }
      if (I.hit.left) { d.sel = (d.sel + 2) % 3; SFX.tick(); }
      if (I.hit.right) { d.sel = (d.sel + 1) % 3; SFX.tick(); }
      if (I.hit.up) { d.v[d.sel] = (d.v[d.sel] + SYMBOLS.length - 1) % SYMBOLS.length; SFX.tick(); }
      if (I.hit.down) { d.v[d.sel] = (d.v[d.sel] + 1) % SYMBOLS.length; SFX.tick(); }
      if (I.hit.act) {
        const code = d.v.map(i => SYMBOLS[i]), want = this.L.codes[d.door];
        if (code.every((s, i) => s === want[i])) { this.api.act({ k: 'code', door: d.door, code }); this.dial = null; }
        else { d.wrong = this.t; SFX.wrong(); }
      }
      if (w.doors[d.door]) this.dial = null;
      return;
    }
    if (this.read) { if (I.hit.act || I.hit.back) { this.read = null; SFX.ui(); } return; }

    // rơi xuống hố sương
    if (p.fall > 0) {
      p.fall += dt;
      if (p.fall > 0.9) { p.x = p.cp.x; p.y = p.cp.y; p.fall = 0; this.api.act({ k: 'fall', who: this.me }); this.say('Rơi mất rồi! Quay lại cây đèn gần nhất.'); }
      this.sendPos(dt); return;
    }
    p.hidden = !!w.boarded[this.me];
    let mx = I.ax, my = I.ay;
    if (p.hidden) { mx = 0; my = 0; }
    p.walk = Math.hypot(mx, my) > 0.1;
    if (p.walk) {
      if (Math.abs(mx) > 0.1) p.dir = mx > 0 ? 1 : -1;
      const nx = p.x + mx * SPEED * dt, ny = p.y + my * SPEED * dt;
      let blocked = false;
      if (this.free(nx, p.y)) p.x = nx; else blocked = true;
      if (this.free(p.x, ny)) p.y = ny; else blocked = true;
      if (blocked && this.me === 'night' && this.inDark(p.x, p.y) && this.t - this.bumpT > 0.45) { this.bumpT = this.t; SFX.bump(); this.shake = 0.12; }
      this.stepT = (this.stepT || 0) + dt; if (this.stepT > 0.28) { this.stepT = 0; SFX.step(); }
    }
    if (this.tile(p.x, p.y) === 'h' && this.me === 'day') { p.fall = 0.001; SFX.fall(); }

    // nhặt đồ, đèn, bàn đạp
    let onPlate = null;
    for (const e of this.L.ents) {
      if (!visibleTo(this.me, e.layer)) continue;
      const d = Math.hypot(e.x + 0.5 - p.x, e.y + 0.6 - p.y);
      if (e.k === 'feather' && d < 0.7 && !w.feathers[e.id] && !this.pending?.[e.id]) { (this.pending ||= {})[e.id] = 1; SFX.feather(); this.api.act({ k: 'feather', id: e.id, who: this.me }); }
      if (e.k === 'part' && d < 0.75 && !w.parts[e.id] && !this.pending?.[e.id]) { (this.pending ||= {})[e.id] = 1; this.api.act({ k: 'part', id: e.id, who: this.me }); }
      if (e.k === 'lamp' && d < 1.4 && !this.lit.has(e.id)) { this.lit.add(e.id); p.cp = { x: e.x + 0.5, y: e.y + 0.9 }; if (this.lit.size > 1) SFX.ui(); }
      if (e.k === 'plate' && d < 0.7) onPlate = e.id;
    }
    if (onPlate !== this.plate) { this.plate = onPlate; this.api.act({ k: 'plate', who: this.me, id: onPlate }); }

    // hành động
    const it = this.interactables();
    this.near = it;
    if (I.hit.act && it) this.interact(it);
    if (I.hit.mark) { this.api.mark(p.x, p.y + 0.1); }
    if (I.hit.flare) { this.api.flare(p.x, p.y); }
    if (I.hit.heart) { this.api.heart(); }
    if (this.mouse) { const m = this.mouse; this.mouse = null; this.api.mark(m.x, m.y); }

    // nhật ký: lưu dấu đường đi
    this.trailT += dt;
    if (this.trailT > 0.6) {
      this.trailT = 0;
      for (const [who, q] of [[this.me, p], [this.other, pt]]) {
        if (who === this.other && !pt.seen) continue;
        const tr = this.trail[who], last = tr[tr.length - 1];
        if (!last || Math.hypot(last[0] - q.x, last[1] - q.y) > 1.2) tr.push([Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10]);
      }
    }
    this.sendPos(dt);
  }
  sendPos(dt) {
    this.sendT += dt;
    if (this.sendT < 1 / 15) return;
    this.sendT = 0;
    const p = this.p;
    this.api.send({ t: 'pos', x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, dir: p.dir, walk: p.walk, fall: p.fall > 0, hidden: p.hidden, cp: p.cp });
  }
  inDark(x, y) { const d = this.L.dark; return x >= d.x0 && x < d.x1 + 1 && y >= d.y0 && y < d.y1 + 1; }

  click(sx, sy) { // chuột: để lại dấu chân ở chỗ bấm
    if (!this.view) return;
    const v = this.view;
    this.mouse = { x: (sx - v.ox) / v.s / TS, y: (sy - v.oy) / v.s / TS };
  }

  // ---------- vẽ ----------
  render(c, cw, ch) {
    const me = this.me, night = me === 'night', t = this.t, p = this.p, w = this.w;
    // camera
    const base = clamp(Math.min(cw / (25 * TS), ch / (14 * TS)), 0.5, 3);
    let tx = p.x, ty = p.y, tz = base;
    for (const z of this.L.zones) {
      if (z.layer !== me) continue;
      const [ax0, ay0, ax1, ay1] = z.area;
      if (p.x >= ax0 && p.x < ax1 + 1 && p.y >= ay0 && p.y < ay1 + 1) {
        const [vx0, vy0, vx1, vy1] = z.view;
        tx = (vx0 + vx1 + 1) / 2; ty = (vy0 + vy1 + 1) / 2;
        tz = Math.min(cw / ((vx1 - vx0 + 1) * TS), ch / ((vy1 - vy0 + 1) * TS));
      }
    }
    const cam = this.cam, k = Math.min(1, 0.016 * 6);
    cam.x = lerp(cam.x, tx, k); cam.y = lerp(cam.y, ty, k); cam.z = lerp(cam.z, tz, k * 0.7);
    const s = cam.z;
    let ox = cw / 2 - cam.x * TS * s, oy = ch / 2 - cam.y * TS * s;
    if (this.shake > 0) { ox += (Math.random() - 0.5) * 8; oy += (Math.random() - 0.5) * 8; }
    this.view = { ox, oy, s };

    // trời
    const P = PAL[me];
    const gr = c.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, P.sky0); gr.addColorStop(1, P.sky1);
    c.fillStyle = gr; c.fillRect(0, 0, cw, ch);
    if (night) {
      for (const [sx, sy, sr, ph] of this.stars) { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + ph); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(((sx * cw - cam.x * 4) % cw + cw) % cw, sy * ch, sr, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
      c.fillStyle = '#FFF4C9'; c.beginPath(); c.arc(cw * 0.82, ch * 0.16, 34, 0, Math.PI * 2); c.fill(); c.fillStyle = P.sky0; c.beginPath(); c.arc(cw * 0.82 + 14, ch * 0.16 - 8, 30, 0, Math.PI * 2); c.fill();
    } else {
      c.fillStyle = 'rgba(255,250,220,.9)'; c.beginPath(); c.arc(cw * 0.7, ch * 0.13, 40, 0, Math.PI * 2); c.fill();
    }
    for (const [cx0, cy0, cr, sp] of this.clouds) {
      const x = ((cx0 * (cw + 300) - cam.x * 8 * sp + t * 6 * sp) % (cw + 300) + cw + 300) % (cw + 300) - 150, y = cy0 * ch;
      c.fillStyle = night ? 'rgba(120,130,200,.18)' : 'rgba(255,255,255,.55)';
      c.beginPath(); c.ellipse(x, y, cr, cr * 0.35, 0, 0, Math.PI * 2); c.ellipse(x + cr * 0.4, y - cr * 0.15, cr * 0.5, cr * 0.3, 0, 0, Math.PI * 2); c.fill();
    }

    c.save(); c.translate(ox, oy); c.scale(s, s);
    c.imageSmoothingEnabled = true;
    c.drawImage(this.bg, 0, 0);

    // ô thay đổi: cổng, cầu, cửa đôi
    for (const [x, y, chh] of this.dyn) this.drawDyn(c, x, y, chh);

    // sương mù (chỉ Ngày)
    if (!night) {
      const f = this.L.fog;
      for (let i = 0; i < 26; i++) {
        const fx = f.x0 + ((i * 7.3 + t * 0.35 * (1 + (i % 3) * 0.3)) % (f.x1 - f.x0 + 2)), fy = f.y0 + (i * 2.7) % (f.y1 - f.y0 + 1) + 0.3;
        c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(fx * TS, fy * TS, TS * 1.4, TS * 0.6, 0, 0, Math.PI * 2); c.fill();
      }
    }

    // dấu chân (dưới nhân vật)
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i], age = t - m.t; if (age > 120) { this.marks.splice(i, 1); continue; }
      c.globalAlpha = clamp(1 - (age - 100) / 20, 0, 1) * (0.75 + 0.25 * Math.sin(t * 4));
      drawPaw(c, m.x * TS, m.y * TS, 14, m.who === 'day' ? '#F2A33A' : '#7F9BFF');
      c.globalAlpha = 1;
    }

    // vật thể + nhân vật theo y
    const list = [];
    for (const [x, y, f] of this.obst) list.push([y + 0.9, () => f(c, x, y)]);
    for (const e of this.L.ents) if (visibleTo(me, e.layer)) { const fn = this.entDrawer(c, e); if (fn) list.push([e.y + 0.6, fn]); }
    if (!p.hidden) list.push([p.y, () => this.drawPlayer(c, me, p, 1)]);
    if (this.pt.seen && !this.pt.hidden) list.push([this.pt.y, () => this.drawPlayer(c, this.other, this.pt, w.met ? 1 : 0.5)]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, fn] of list) fn();

    // bóng tối mê cung (chỉ Đêm)
    if (night && this.inDark(p.x, p.y + 0.5) || (night && this.inDark(p.x, p.y - 0.5))) {
      c.restore(); c.save();
      const px = ox + p.x * TS * s, py = oy + (p.y - 0.4) * TS * s, rr = TS * s * 2.4;
      const g2 = c.createRadialGradient(px, py, rr * 0.3, px, py, rr);
      g2.addColorStop(0, 'rgba(5,6,20,0)'); g2.addColorStop(1, 'rgba(5,6,20,.94)');
      c.fillStyle = g2; c.fillRect(0, 0, cw, ch);
      c.translate(ox, oy); c.scale(s, s);
      // dấu chân và bạn vẫn sáng trong bóng tối
      for (const m of this.marks) { c.globalAlpha = 0.9; drawPaw(c, m.x * TS, m.y * TS, 14, m.who === 'day' ? '#FFC062' : '#9FB4FF'); }
      c.globalAlpha = 1;
      if (this.pt.seen && !this.pt.hidden) this.drawPlayer(c, this.other, this.pt, 0.5);
      this.drawPlayer(c, me, p, 1);
    }

    // pháo sáng
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i], age = t - f.t; if (age > 10) { this.flares.splice(i, 1); continue; }
      const col = f.who === 'day' ? '255,190,80' : '140,170,255';
      const up = Math.min(age, 0.8) / 0.8, fx = f.x * TS, fy = f.y * TS - up * 90;
      if (age < 0.8) { c.strokeStyle = `rgba(${col},.8)`; c.lineWidth = 3; c.beginPath(); c.moveTo(f.x * TS, f.y * TS); c.lineTo(fx, fy); c.stroke(); }
      else {
        const a = clamp(1 - (age - 0.8) / 9, 0, 1), rr = 20 + Math.min(age - 0.8, 1) * 60;
        const g3 = c.createRadialGradient(fx, fy, 2, fx, fy, rr); g3.addColorStop(0, `rgba(255,255,255,${a})`); g3.addColorStop(0.3, `rgba(${col},${a * 0.8})`); g3.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g3; c.beginPath(); c.arc(fx, fy, rr, 0, Math.PI * 2); c.fill();
      }
    }
    // tim bay lên
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const hh = this.hearts[i], age = t - hh.t; if (age > 2) { this.hearts.splice(i, 1); continue; }
      const q = hh.who === me ? p : this.pt; if (hh.who !== me && !this.pt.seen) continue;
      c.globalAlpha = 1 - age / 2;
      drawHeart(c, q.x * TS + Math.sin(age * 6) * 6, q.y * TS - 50 - age * 30, 7 + age * 2);
      c.globalAlpha = 1;
    }
    c.restore();

    this.drawPartnerArrow(c, cw, ch, ox, oy, s);
    this.drawHUD(c, cw, ch);
  }

  drawPlayer(c, who, q, alpha) {
    c.save();
    let sc = TS * 1.15;
    if (q.fall) { const f = typeof q.fall === 'number' ? q.fall : 0.5; sc *= Math.max(0.05, 1 - f); c.globalAlpha = Math.max(0, 1 - f); }
    if (alpha < 1) { c.globalAlpha *= alpha; c.shadowColor = who === 'day' ? '#FFD36B' : '#8FA8FF'; c.shadowBlur = 16; }
    drawChar(c, who, q.x * TS, q.y * TS + 4, sc, { t: this.t, walk: q.walk, dir: q.dir, happy: this.w.met && this.t - (this.metT || -9) < 4 });
    c.restore();
    if (alpha < 1 || who !== this.me) {
      c.save(); c.font = '700 11px Nunito, sans-serif'; c.textAlign = 'center'; c.fillStyle = who === 'day' ? '#B9741A' : '#5E6FD8'; c.globalAlpha = 0.85;
      c.fillText(NAME[who], q.x * TS, q.y * TS - 44); c.restore();
    }
  }

  drawDyn(c, x, y, ch) {
    const me = this.me, w = this.w, px = x * TS, py = y * TS;
    if (ch === '1' || ch === '2') {
      const layer = ch === '1' ? 'day' : 'night'; if (layer !== me) return;
      const open = w.doors[ch === '1' ? 'gateA' : 'gateB'];
      if (open) { c.fillStyle = 'rgba(123,224,141,.25)'; c.fillRect(px + 4, py + 4, TS - 8, TS - 8); return; }
      c.fillStyle = me === 'day' ? '#B9A58A' : '#6B70A8'; c.strokeStyle = '#2E2A36'; c.lineWidth = 1.6;
      c.fillRect(px + 2, py - 14, TS - 4, TS + 12); c.strokeRect(px + 2, py - 14, TS - 4, TS + 12);
      c.strokeStyle = 'rgba(46,42,54,.6)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(px + 8 + i * 8, py - 12); c.lineTo(px + 8 + i * 8, py + TS - 4); c.stroke(); }
      if (y === 22) drawSymbol(c, 'star', px + TS / 2, py - 4, 6, me === 'day' ? '#FFF3D6' : '#E6EEFF');
    } else if (ch === '3' || ch === '4') {
      const layer = ch === '3' ? 'day' : 'night'; if (layer !== me) return;
      const id = ch === '3' ? 'brA' : 'brB', on = w.bridges[id];
      const x0 = ch === '3' ? 33 : 86, idx = Math.abs(x - x0);
      if (on && this.bridgeAnim[id] > idx) {
        c.fillStyle = me === 'day' ? '#C99A62' : '#9FB0F0'; c.strokeStyle = '#2E2A36'; c.lineWidth = 1.4;
        c.fillRect(px, py + 2, TS, TS - 4); c.strokeRect(px, py + 2, TS, TS - 4);
        c.strokeStyle = 'rgba(46,42,54,.4)'; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(px + i * 8, py + 2); c.lineTo(px + i * 8, py + TS - 2); c.stroke(); }
      } else {
        c.strokeStyle = me === 'day' ? 'rgba(120,150,200,.5)' : 'rgba(180,190,255,.35)'; c.setLineDash([4, 4]); c.lineWidth = 1.5;
        c.strokeRect(px + 2, py + 4, TS - 4, TS - 8); c.setLineDash([]);
      }
    } else if (ch === '5') {
      if (w.doors.twin) return;
      c.fillStyle = '#E9B7C9'; c.strokeStyle = '#2E2A36'; c.lineWidth = 1.6;
      c.fillRect(px + 1, py - 12, TS - 2, TS + 10); c.strokeRect(px + 1, py - 12, TS - 2, TS + 10);
      drawHeart(c, px + TS / 2, py + 2, 5, '#FF6F91');
    }
  }

  entDrawer(c, e) {
    const w = this.w, t = this.t, night = this.me === 'night', x = (e.x + 0.5) * TS, y = (e.y + 0.8) * TS;
    switch (e.k) {
      case 'feather': return w.feathers[e.id] ? null : () => drawFeather(c, x, y - 8, TS * 0.9, e.layer === 'night', t);
      case 'part': return w.parts[e.id] ? null : () => drawPart(c, e.id, x, y - 6, TS * 1.1, t);
      case 'lamp': return () => drawLamp(c, x, y, TS, this.lit.has(e.id), night, t);
      case 'lever': return () => drawLever(c, x, y, TS, !!w.levers[e.id], night);
      case 'tablet': return () => drawTablet(c, x, y, TS * 1.1, this.L.codes[e.door], night);
      case 'dial': return () => drawDial(c, x, y, TS, night, !!w.doors[e.door]);
      case 'plate': return () => drawPlate(c, x, y - 6, TS, w.plates[e.layer] === e.id, night);
      case 'sign': return () => drawSign(c, x, y, TS);
      case 'balloon': return () => {
        const slots = ['vai', 'lua', 'gio', 'day'].map(id => w.parts[id] ? id : null);
        if (w.repaired) for (const who of ['day', 'night']) if (w.boarded[who]) drawChar(c, who, x + (who === 'day' ? -7 : 7), y + 6, TS * 0.8, { t, dir: who === 'day' ? 1 : -1, noShadow: true, noFly: true, happy: true });
        drawBalloon(c, x, y + 8, TS * 1.2, w.repaired, t, { slots: w.met && !w.repaired ? slots : null });
      };
    }
    return null;
  }

  drawPartnerArrow(c, cw, ch, ox, oy, s) {
    const pt = this.pt; if (!pt.seen) return;
    const sx = ox + pt.x * TS * s, sy = oy + (pt.y - 0.6) * TS * s, m = 40;
    if (sx > m && sx < cw - m && sy > m && sy < ch - m) return;
    const cx = cw / 2, cy = ch / 2, a = Math.atan2(sy - cy, sx - cx);
    const ex = clamp(cx + Math.cos(a) * cw, m, cw - m), ey = clamp(cy + Math.sin(a) * ch, ex < 270 ? 160 : 80, ch - 60);
    const flareOn = this.flares.some(f => f.who === this.other && this.t - f.t < 10);
    const pulse = flareOn ? 1 + 0.25 * Math.sin(this.t * 10) : 1;
    c.save(); c.translate(ex, ey); c.scale(pulse, pulse);
    c.fillStyle = this.other === 'day' ? 'rgba(255,201,60,.92)' : 'rgba(127,155,255,.92)';
    c.beginPath(); c.arc(0, 0, 17, 0, Math.PI * 2); c.fill();
    c.rotate(a); c.beginPath(); c.moveTo(24, 0); c.lineTo(14, -7); c.lineTo(14, 7); c.closePath(); c.fill(); c.rotate(-a);
    drawHeart(c, 0, 1, 7, '#fff');
    c.restore();
    const steps = Math.round(Math.hypot(pt.x - this.p.x, pt.y - this.p.y));
    c.save(); c.font = '800 12px Nunito, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3;
    c.strokeText(`${steps} bước`, ex, ey + 32); c.fillText(`${steps} bước`, ex, ey + 32); c.restore();
  }

  drawHUD(c, cw, ch) {
    const w = this.w, me = this.me, night = me === 'night';
    c.save();
    // thẻ nhân vật
    const panel = (x, y, ww, hh) => { c.fillStyle = night ? 'rgba(20,22,60,.93)' : 'rgba(255,255,255,.95)'; c.beginPath(); c.roundRect(x, y, ww, hh, 14); c.fill(); };
    panel(14, 14, 230, 58);
    drawChar(c, me, 44, 64, 34, { t: this.t, noShadow: true, noFly: true });
    c.fillStyle = night ? '#E6EAFF' : '#3A3350'; c.font = '800 16px "Baloo 2", Nunito, sans-serif'; c.fillText(NAME[me], 70, 38);
    c.font = '700 12px Nunito, sans-serif'; c.fillStyle = night ? '#9FB0F0' : '#C07A1F'; c.fillText(night ? 'Thế giới ban Đêm' : 'Thế giới ban Ngày', 70, 56);
    // phụ tùng + lông vũ
    panel(14, 80, 230, 44);
    PARTS.forEach((id, i) => { c.globalAlpha = w.parts[id] ? 1 : 0.22; drawPart(c, id, 36 + i * 34, 106, 26, 0); });
    c.globalAlpha = 1;
    const nf = Object.keys(w.feathers).length;
    drawFeather(c, 180, 100, 22, night, 0);
    c.fillStyle = night ? '#E6EAFF' : '#3A3350'; c.font = '800 15px Nunito, sans-serif'; c.fillText(`${nf}/20`, 196, 108);

    // gợi ý tương tác
    if (this.near && !this.dial && !this.read) {
      const label = `${keyName('act')}  ${this.near.label}`;
      c.font = '800 16px Nunito, sans-serif'; const tw = c.measureText(label).width + 30;
      panel(cw / 2 - tw / 2, ch - 84, tw, 40);
      c.fillStyle = night ? '#E6EAFF' : '#3A3350'; c.textAlign = 'center'; c.fillText(label, cw / 2, ch - 58); c.textAlign = 'left';
    }
    // thông báo
    if (this.banner && this.t - this.banner.t < 3.5) {
      const a = clamp(3.5 - (this.t - this.banner.t), 0, 1);
      c.globalAlpha = a; c.font = '800 18px "Baloo 2", Nunito, sans-serif';
      const tw = c.measureText(this.banner.msg).width + 40;
      panel(cw / 2 - tw / 2, 18, tw, 44);
      c.fillStyle = night ? '#FFE9A8' : '#B0563A'; c.textAlign = 'center'; c.fillText(this.banner.msg, cw / 2, 47); c.textAlign = 'left'; c.globalAlpha = 1;
    }
    // bảng đọc
    if (this.read) {
      const bw = Math.min(640, cw - 40), bh = this.read.code ? 250 : 150, bx = cw / 2 - bw / 2, by = ch - bh - 30;
      c.fillStyle = night ? 'rgba(24,26,70,.94)' : 'rgba(255,251,240,.97)'; c.beginPath(); c.roundRect(bx, by, bw, bh, 18); c.fill();
      c.strokeStyle = night ? '#7F8CE0' : '#E0B074'; c.lineWidth = 3; c.stroke();
      c.fillStyle = night ? '#E6EAFF' : '#3A3350'; c.font = '700 16px Nunito, sans-serif';
      let yy = by + 34;
      if (this.read.code) {
        this.read.code.forEach((sym, i) => {
          const sx = cw / 2 + (i - 1) * 120; c.fillStyle = night ? '#373C7A' : '#EADFCB'; c.beginPath(); c.roundRect(sx - 46, by + 20, 92, 120, 14); c.fill();
          drawSymbol(c, sym, sx, by + 80, 34, night ? '#E6EEFF' : '#5A4C40');
          c.fillStyle = night ? '#9FB0F0' : '#B0563A'; c.font = '800 14px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(String(i + 1), sx, by + 132); c.textAlign = 'left';
        });
        yy = by + 172; c.fillStyle = night ? '#E6EAFF' : '#3A3350'; c.font = '700 16px Nunito, sans-serif';
      }
      wrap(c, this.read.text, bx + 24, yy, bw - 48, 22);
      c.font = '700 12px Nunito, sans-serif'; c.fillStyle = night ? '#9FB0F0' : '#9A8A70'; c.textAlign = 'right'; c.fillText(`${keyName('act')}: đóng`, bx + bw - 18, by + bh - 14); c.textAlign = 'left';
    }
    // khóa ký hiệu
    if (this.dial) {
      const d = this.dial, bw = 460, bh = 280, bx = cw / 2 - bw / 2, by = ch / 2 - bh / 2;
      const shake = this.t - d.wrong < 0.4 ? Math.sin(this.t * 60) * 8 : 0;
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, cw, ch);
      c.translate(shake, 0);
      c.fillStyle = night ? 'rgba(24,26,70,.97)' : 'rgba(255,251,240,.98)'; c.beginPath(); c.roundRect(bx, by, bw, bh, 20); c.fill();
      c.strokeStyle = night ? '#7F8CE0' : '#E0B074'; c.lineWidth = 3; c.stroke();
      c.fillStyle = night ? '#E6EAFF' : '#3A3350'; c.font = '800 20px "Baloo 2", Nunito, sans-serif'; c.textAlign = 'center';
      c.fillText('Khóa ký hiệu', cw / 2, by + 38);
      for (let i = 0; i < 3; i++) {
        const sx = cw / 2 + (i - 1) * 130, sel = i === d.sel;
        c.fillStyle = sel ? (night ? '#4D5294' : '#FFE2B8') : (night ? '#2D3166' : '#EADFCB'); c.beginPath(); c.roundRect(sx - 50, by + 62, 100, 130, 16); c.fill();
        if (sel) { c.strokeStyle = night ? '#BFD6FF' : '#F29A45'; c.lineWidth = 3; c.stroke(); }
        drawSymbol(c, SYMBOLS[d.v[i]], sx, by + 127, 32, night ? '#E6EEFF' : '#5A4C40');
        c.fillStyle = night ? '#9FB0F0' : '#B0563A'; c.font = '800 16px Nunito'; c.fillText('▲', sx, by + 82); c.fillText('▼', sx, by + 186); c.font = '800 13px Nunito'; c.fillText(String(i + 1), sx, by + 210);
      }
      c.font = '700 13px Nunito, sans-serif'; c.fillStyle = night ? '#9FB0F0' : '#8A7A60';
      c.fillText(this.t - d.wrong < 1.2 ? 'Chưa đúng. Hỏi lại người bên kia nhé!' : `← → chọn ô · ↑ ↓ đổi ký hiệu · ${keyName('act')} thử mở · ${keyName('back')} thoát`, cw / 2, by + 250);
      c.textAlign = 'left';
    }
    c.restore();
  }
}

export function wrap(c, text, x, y, mw, lh) {
  const words = text.split(' '); let line = '';
  for (const wd of words) {
    const test = line ? line + ' ' + wd : wd;
    if (c.measureText(test).width > mw && line) { c.fillText(line, x, y); line = wd; y += lh; } else line = test;
  }
  if (line) c.fillText(line, x, y);
  return y;
}
