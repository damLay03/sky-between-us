// Bàn phím + tay cầm. Mỗi khung hình gọi poll() một lần.
const keys = new Set();
const pressedQ = new Set();
const ACT = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  act: ['KeyE', 'Space', 'Enter'], mark: ['KeyQ'], flare: ['KeyF'], heart: ['KeyH'], scope: ['ShiftLeft', 'ShiftRight', 'KeyF'],
  back: ['Escape'], journal: ['KeyJ'],
};
// nút tay cầm chuẩn: 0=A 1=B 2=X 3=Y 4=LB 5=RB 9=Start 12-15=Dpad
const PAD = { act: [0], back: [1, 9], mark: [2], flare: [3], heart: [4], scope: [5, 7], up: [12], down: [13], left: [14], right: [15] };

addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (!keys.has(e.code)) pressedQ.add(e.code);
  keys.add(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

let padPrev = {};
export const I = { ax: 0, ay: 0, held: {}, hit: {}, usingPad: false };

export function poll() {
  const held = {}, hit = {};
  for (const a in ACT) {
    held[a] = ACT[a].some(k => keys.has(k));
    hit[a] = ACT[a].some(k => pressedQ.has(k));
  }
  pressedQ.clear();
  let ax = (held.right ? 1 : 0) - (held.left ? 1 : 0), ay = (held.down ? 1 : 0) - (held.up ? 1 : 0);
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const padNow = {};
  for (const p of pads) {
    if (!p) continue;
    const sx = p.axes[0] || 0, sy = p.axes[1] || 0;
    if (Math.hypot(sx, sy) > 0.25) { ax = sx; ay = sy; I.usingPad = true; }
    for (const a in PAD) {
      const on = PAD[a].some(b => p.buttons[b] && (p.buttons[b].pressed || p.buttons[b].value > 0.5));
      if (on) { padNow[a] = true; held[a] = true; I.usingPad = true; if (!padPrev[a]) hit[a] = true; }
    }
    if (padNow.left) ax = -1; if (padNow.right) ax = 1; if (padNow.up) ay = -1; if (padNow.down) ay = 1;
    // cần trái đẩy hẳn một hướng cũng tính là "nhấn" (dùng cho menu, khóa số)
    for (const [a, on] of [['left', sx < -0.6], ['right', sx > 0.6], ['up', sy < -0.6], ['down', sy > 0.6]]) {
      if (on) { padNow['s' + a] = true; if (!padPrev['s' + a]) hit[a] = true; }
    }
  }
  if (Object.keys(hit).some(k => hit[k] && ACT[k] && ACT[k].some(c => c.startsWith('Key') || c.startsWith('Arrow')))) { /* giữ usingPad */ }
  padPrev = padNow;
  const m = Math.hypot(ax, ay);
  if (m > 1) { ax /= m; ay /= m; }
  I.ax = ax; I.ay = ay; I.held = held; I.hit = hit;
  if (keys.size) I.usingPad = false;
  return I;
}
export const keyName = a => I.usingPad
  ? ({ act: 'A', mark: 'X', flare: 'Y', heart: 'LB', scope: 'RB', back: 'B' }[a] || a)
  : ({ act: 'E', mark: 'Q', flare: 'F', heart: 'H', scope: 'Shift', back: 'Esc' }[a] || a);
