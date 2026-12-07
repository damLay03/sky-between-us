// Vẽ sẵn nền đảo cho từng góc nhìn (Ngày / Đêm) vào canvas phụ.
import { rng } from './util.js';
export const TS = 32;

export const PAL = {
  day: { sky0: '#8ED0FF', sky1: '#E9F7FF', g: '#FFFDF5', gs: '#B7D2EA', gh: '#FFFFFF', dot: '#FFC6D3', dot2: '#B8E6A8' },
  night: { sky0: '#10173A', sky1: '#2E3170', g: '#4D5294', gs: '#22265A', gh: '#6A70B8', dot: '#9FB7FF', dot2: '#E3D3FF' },
  dusk: { g: '#FFE3D1', gs: '#C996AE', gh: '#FFF1E6', dot: '#FF9DB5', dot2: '#FFD27A' },
};

// Ô nào được vẽ thành mặt đất (và màu gì) trong mắt người chơi `who`
function groundKind(ch, who) {
  switch (ch) {
    case '.': case '#': case '5': return 'dusk';
    case 'd': case 'D': case '1': return who === 'day' ? 'day' : null;
    case 'n': case 'N': case '2': return who === 'night' ? 'night' : null;
    case 'f': return who === 'day' ? 'fog' : 'stone';
    case 'h': return who === 'day' ? 'fog' : null;
    case 'm': return who === 'day' ? 'paved' : 'dark';
    case 'w': return who === 'day' ? 'hedge' : 'dark';
    default: return null;
  }
}
const COL = {
  day: PAL.day, night: PAL.night, dusk: PAL.dusk,
  fog: { g: '#EEF2F8', gs: '#B9C6D8', gh: '#FFFFFF' },
  paved: { g: '#EADFCB', gs: '#B8A889', gh: '#F6EEDF' },
  hedge: { g: '#EADFCB', gs: '#B8A889', gh: '#F6EEDF' },
  dark: { g: '#2D3166', gs: '#171A40', gh: '#373C7A' },
};

export function prerender(level, who) {
  const { W, H, grid } = level;
  const cv = document.createElement('canvas');
  cv.width = W * TS; cv.height = (H + 1) * TS;
  const c = cv.getContext('2d');
  const r = rng(who === 'day' ? 11 : 23);
  const K = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? null : groundKind(grid[y][x], who);
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = K(x, y); if (k && k !== 'stone') cells.push([x, y, k]); }
  const edge = (x, y) => !K(x - 1, y) || !K(x + 1, y) || !K(x, y - 1) || !K(x, y + 1);
  // bóng (độ dày của đảo mây)
  for (const [x, y, k] of cells) {
    c.fillStyle = COL[k].gs;
    c.fillRect(x * TS, y * TS + 12, TS, TS);
    if (edge(x, y)) { c.beginPath(); c.arc(x * TS + TS / 2, y * TS + TS / 2 + 12, TS * 0.62, 0, Math.PI * 2); c.fill(); }
  }
  // mặt
  for (const [x, y, k] of cells) {
    c.fillStyle = COL[k].g;
    c.fillRect(x * TS - 0.5, y * TS - 0.5, TS + 1, TS + 1);
    if (edge(x, y)) { c.beginPath(); c.arc(x * TS + TS / 2, y * TS + TS / 2, TS * 0.62, 0, Math.PI * 2); c.fill(); }
  }
  // điểm sáng + hoa nhỏ
  for (const [x, y, k] of cells) {
    const p = COL[k];
    if (p.dot && r() < 0.18) {
      c.fillStyle = r() < 0.5 ? p.dot : p.dot2;
      const px = x * TS + 6 + r() * 20, py = y * TS + 6 + r() * 20;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(px + Math.cos(i * 1.57) * 2.2, py + Math.sin(i * 1.57) * 2.2, 1.8, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#FFF6C9'; c.beginPath(); c.arc(px, py, 1.3, 0, Math.PI * 2); c.fill();
    }
    if (k === 'paved') { c.strokeStyle = 'rgba(150,130,100,.35)'; c.lineWidth = 1; c.strokeRect(x * TS + 2, y * TS + 2, TS - 4, TS - 4); }
    if (edge(x, y) && p.gh && r() < 0.5) { c.fillStyle = p.gh; c.globalAlpha = 0.7; c.beginPath(); c.ellipse(x * TS + 10 + r() * 12, y * TS + 8, 7, 3, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
  }
  // đá sáng (đường an toàn trong sương, chỉ Đêm thấy)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (K(x, y) !== 'stone') continue;
    const cx = x * TS + TS / 2, cy = y * TS + TS / 2;
    const gr = c.createRadialGradient(cx, cy, 2, cx, cy, TS * 0.7);
    gr.addColorStop(0, 'rgba(190,220,255,.9)'); gr.addColorStop(1, 'rgba(190,220,255,0)');
    c.fillStyle = gr; c.fillRect(cx - TS, cy - TS, TS * 2, TS * 2);
    c.fillStyle = '#DDEBFF'; c.strokeStyle = '#7F95D8'; c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(cx, cy, TS * 0.38, TS * 0.3, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  return cv;
}

// Vật cản đứng (cây, pha lê, cột mây, hàng rào mê cung) vẽ theo thứ tự y cùng nhân vật
export function obstacleDrawer(ch, who) {
  if (ch === '#') return drawPillar;
  if (ch === 'D' && who === 'day') return drawTree;
  if (ch === 'N' && who === 'night') return drawCrystal;
  if (ch === 'w' && who === 'day') return drawHedge;
  return null;
}
function drawTree(c, x, y) {
  const cx = x * TS + TS / 2, by = y * TS + TS * 0.85;
  c.fillStyle = 'rgba(40,60,90,.18)'; c.beginPath(); c.ellipse(cx, by, 14, 4, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#A9744A'; c.fillRect(cx - 3, by - 16, 6, 16);
  c.fillStyle = '#7DCB8B'; c.strokeStyle = '#2E2A36'; c.lineWidth = 1.6;
  c.beginPath(); c.arc(cx - 7, by - 22, 10, 0, Math.PI * 2); c.arc(cx + 7, by - 22, 10, 0, Math.PI * 2); c.arc(cx, by - 32, 12, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#A7E3AE'; c.beginPath(); c.arc(cx - 4, by - 35, 4, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#FF8FA6'; for (const [dx, dy] of [[-8, -20], [6, -26], [2, -36]]) { c.beginPath(); c.arc(cx + dx, by + dy, 2, 0, Math.PI * 2); c.fill(); }
}
function drawCrystal(c, x, y) {
  const cx = x * TS + TS / 2, by = y * TS + TS * 0.85;
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(cx, by, 12, 4, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#2E2A36'; c.lineWidth = 1.5;
  for (const [dx, h, w, col] of [[-6, 22, 7, '#8FA8FF'], [5, 30, 8, '#B9C8FF'], [0, 16, 6, '#D9C3FF']]) {
    c.fillStyle = col; c.beginPath(); c.moveTo(cx + dx - w, by); c.lineTo(cx + dx - w * 0.7, by - h * 0.7); c.lineTo(cx + dx, by - h); c.lineTo(cx + dx + w * 0.7, by - h * 0.7); c.lineTo(cx + dx + w, by); c.closePath(); c.fill(); c.stroke();
  }
}
function drawPillar(c, x, y) {
  const cx = x * TS + TS / 2, by = y * TS + TS * 0.9;
  c.fillStyle = 'rgba(120,80,110,.2)'; c.beginPath(); c.ellipse(cx, by, 15, 4, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#FFF4EA'; c.strokeStyle = '#C996AE'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(cx - 6, by - 8, 9, 0, Math.PI * 2); c.arc(cx + 6, by - 10, 10, 0, Math.PI * 2); c.arc(cx, by - 22, 11, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#FFF4EA'; c.beginPath(); c.arc(cx, by - 12, 10, 0, Math.PI * 2); c.fill();
}
function drawHedge(c, x, y) {
  const px = x * TS, py = y * TS;
  c.fillStyle = '#5E9E6A'; c.fillRect(px, py + 6, TS, TS - 2);
  c.fillStyle = '#86C98F'; c.fillRect(px, py - 4, TS, TS - 6);
  c.fillStyle = '#A9DEB0'; c.beginPath(); c.arc(px + 9, py + 2, 4, 0, Math.PI * 2); c.arc(px + 22, py + 6, 3, 0, Math.PI * 2); c.fill();
}
