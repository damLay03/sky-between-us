// Nhật ký chung: ảnh mỗi lần gặp nhau, bản đồ đường đã đi, ngọc mây và nâng cấp.
import { drawChar, drawHeart, drawBalloon } from './art.js';
import { fmtDate, fmtTime, esc } from './util.js';

const KEY = 'sbu.save.v1';
export function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return s; } catch (e) { /* bỏ qua */ }
  return { v: 1, entries: [], pearls: 0, up: { burner: 0, hook: 0, hull: 0 }, run: null };
}
export function writeSave(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn('save', e); } }

export function makePhoto(kind, n) {
  const W = 720, H = 560, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#FFFDF8'; c.fillRect(0, 0, W, H);
  const pw = W - 60, ph = H - 140;
  c.save(); c.beginPath(); c.rect(30, 30, pw, ph); c.clip();
  const g = c.createLinearGradient(30, 30, 30 + pw, 30);
  g.addColorStop(0, '#9ED8FF'); g.addColorStop(0.5, '#FFC3B5'); g.addColorStop(1, '#2E3170');
  c.fillStyle = g; c.fillRect(30, 30, pw, ph);
  c.fillStyle = 'rgba(255,250,220,.95)'; c.beginPath(); c.arc(110, 100, 40, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#FFF4C9'; c.beginPath(); c.arc(W - 110, 100, 34, 0, Math.PI * 2); c.fill(); c.fillStyle = '#2E3170'; c.beginPath(); c.arc(W - 96, 92, 30, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(W / 2 + 60 + (i * 97) % (pw / 2 - 60), 40 + (i * 53) % 160, 2, 2); }
  c.fillStyle = '#FFE3D1'; c.beginPath(); c.ellipse(W / 2, ph + 10, pw * 0.6, 120, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)'; for (const [x, y, r] of [[120, 250, 50], [600, 220, 60], [340, 160, 40]]) { c.beginPath(); c.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2); c.fill(); }
  if (kind === 'meet') {
    drawChar(c, 'day', W / 2 - 70, ph - 10, 190, { t: 0.3, dir: 1, happy: true });
    drawChar(c, 'night', W / 2 + 70, ph - 10, 190, { t: 0.3, dir: -1, happy: true });
    drawHeart(c, W / 2, 150, 30, '#FF6F91'); drawHeart(c, W / 2 - 60, 110, 14, '#FF9DB5'); drawHeart(c, W / 2 + 64, 120, 12, '#FF9DB5');
  } else {
    drawChar(c, 'day', W / 2 - 18, ph - 20, 64, { t: 0.3, dir: 1, happy: true, noShadow: true });
    drawChar(c, 'night', W / 2 + 20, ph - 20, 64, { t: 0.3, dir: -1, happy: true, noShadow: true, noFly: true });
    drawBalloon(c, W / 2, ph + 10, 130, true, 0.4, {});
  }
  c.restore();
  c.fillStyle = '#3A3350'; c.font = '800 30px "Baloo 2", Nunito, sans-serif'; c.textAlign = 'center';
  c.fillText(kind === 'meet' ? `Lần gặp nhau thứ ${n}` : 'Tới Đảo Đèn Lồng', W / 2, H - 66);
  c.font = '700 18px Nunito, sans-serif'; c.fillStyle = '#8A7A90'; c.fillText(`Shiratama & Mụt Ruồi · ${fmtDate(Date.now())}`, W / 2, H - 34);
  return cv.toDataURL('image/jpeg', 0.85);
}

export function makeMap(level, trail) {
  const k = 4, cv = document.createElement('canvas'); cv.width = level.W * k; cv.height = level.H * k;
  const c = cv.getContext('2d');
  c.fillStyle = '#F7F1E6'; c.fillRect(0, 0, cv.width, cv.height);
  for (let y = 0; y < level.H; y++) for (let x = 0; x < level.W; x++) {
    const ch = level.grid[y][x];
    const col = 'dDf1h3'.includes(ch) ? '#FFE7B0' : 'nNm2w4'.includes(ch) ? '#C9CFF5' : '.#5'.includes(ch) ? '#FFC9C0' : null;
    if (col) { c.fillStyle = col; c.fillRect(x * k, y * k, k, k); }
  }
  for (const [who, col] of [['day', '#E0892A'], ['night', '#5B6FD8']]) {
    const tr = trail[who] || []; if (tr.length < 2) continue;
    c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([4, 3]); c.lineJoin = 'round';
    c.beginPath(); tr.forEach(([x, y], i) => i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k)); c.stroke();
  }
  c.setLineDash([]); drawHeart(c, 48 * k, 39 * k, 7, '#FF6F91');
  return cv.toDataURL('image/png');
}

export function journalHTML(save) {
  const ents = save.entries.slice().reverse();
  const body = ents.length ? ents.map(e => `
    <article class="jent">
      <h3>${esc(e.title)}</h3>
      <div class="jmeta">${fmtDate(e.date)} · ${fmtTime(e.time)} · ${e.feathers} lông vũ · ${e.pearls} ngọc mây${e.falls ? ` · rơi ${e.falls} lần` : ''}</div>
      ${e.map ? `<img class="jmap" src="${e.map}" alt="Bản đồ đường hai đứa đã đi">` : ''}
      <div class="jphotos">${(e.photos || []).map((p, i) => `<figure><img src="${p}" alt="Ảnh kỷ niệm"><a class="btn small" download="sky-between-us-${fmtDate(e.date).replace(/\//g, '-')}-${i + 1}.jpg" href="${p}">Tải ảnh</a></figure>`).join('')}</div>
    </article>`).join('')
    : '<p class="empty">Chưa có trang nào. Chơi xong chương 1 là có trang đầu tiên.</p>';
  return `<div class="journal"><h2>Nhật ký chung</h2><p class="sub">Ngọc mây đang có: <b>${save.pearls}</b></p>${body}</div>`;
}
