// Vẽ nhân vật và đồ vật bằng canvas. Mọi hình đều tự vẽ, không dùng ảnh.
const INK = '#2E2A36';
export const CAT_PATCH = '#57525A';

function egg(c, cx, cy, rx, ryTop, ryBot) {
  c.beginPath();
  c.moveTo(cx, cy - ryTop);
  c.bezierCurveTo(cx + rx * 0.9, cy - ryTop, cx + rx * 1.1, cy + ryBot * 0.6, cx, cy + ryBot);
  c.bezierCurveTo(cx - rx * 1.1, cy + ryBot * 0.6, cx - rx * 0.9, cy - ryTop, cx, cy - ryTop);
  c.closePath();
}
function blob(c, pts) { // đường cong khép kín qua các điểm (Catmull-Rom)
  const n = pts.length; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  c.closePath();
}
function ellPts(cx, cy, rx, ry, n, wob = 0, seed = 1) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, w = 1 + Math.sin(i * 2.3 + seed) * wob;
    p.push([cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w]);
  }
  return p;
}
function heartPath(c, x, y, s) {
  c.beginPath(); c.moveTo(x, y + s * 0.9);
  c.bezierCurveTo(x - s * 1.4, y, x - s * 0.8, y - s * 1.0, x, y - s * 0.35);
  c.bezierCurveTo(x + s * 0.8, y - s * 1.0, x + s * 1.4, y, x, y + s * 0.9);
  c.closePath();
}

// ---------------- Shiratama: chó trắng đầu quả trứng ----------------
export function drawDog(c, x, y, s, o = {}) {
  const k = s / 32, t = o.t || 0, walk = o.walk ? Math.sin(t * 14) : 0, dir = o.dir || 1;
  c.save(); c.translate(x, y); c.scale(k * dir, k);
  if (!o.noShadow) { c.fillStyle = 'rgba(30,30,60,.18)'; c.beginPath(); c.ellipse(0, 1, 13, 4, 0, 0, Math.PI * 2); c.fill(); }
  const bob = Math.abs(walk) * -1.5;
  c.translate(0, bob);
  c.lineWidth = 1.7; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round';
  // chân
  for (const [lx, ph] of [[-5, 1], [5, -1]]) {
    const ly = walk * ph * 1.8;
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.roundRect(lx - 2.6, -7 + Math.min(0, ly), 5.2, 7 + Math.abs(ly) * 0.3, 2.4); c.fill(); c.stroke();
    c.fillStyle = '#F6B9C3'; c.beginPath(); c.ellipse(lx, -0.5 + Math.min(0, ly) * 0.2, 3, 1.6, 0, 0, Math.PI * 2); c.fill();
  }
  // thân
  c.fillStyle = '#FFFFFF'; c.beginPath(); c.ellipse(0, -11, 9.5, 8.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#D8D6DE'; c.beginPath(); c.ellipse(-4, -7, 4, 2.8, 0.3, 0, Math.PI * 2); c.fill();
  // đuôi
  c.beginPath(); c.moveTo(-8, -12); c.quadraticCurveTo(-14, -16 + walk * 2, -13, -21); c.stroke();
  // khăn vàng
  c.fillStyle = '#FFC93C'; c.beginPath(); c.ellipse(1, -18, 9, 3.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(5, -17); c.lineTo(9, -12); c.lineTo(3, -14); c.closePath(); c.fill(); c.stroke();
  // tai
  c.save(); c.translate(1, -34);
  for (const sx of [-1, 1]) {
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(sx * 4, -9); c.lineTo(sx * 10.5, -20); c.lineTo(sx * 11, -6); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#F4A3B4'; c.beginPath(); c.moveTo(sx * 6, -9); c.lineTo(sx * 10, -17); c.lineTo(sx * 10, -8); c.closePath(); c.fill();
  }
  // đầu trứng (rộng ở dưới)
  c.fillStyle = '#FFFFFF'; egg(c, 0, 0, 12, 14, 13); c.fill(); c.stroke();
  // mảng xám quanh mắt + vệt hồng
  c.fillStyle = '#CFCDD6'; c.beginPath(); c.ellipse(6.5, -6.5, 5.2, 4.3, 0.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(244,163,180,.45)'; c.beginPath(); c.ellipse(0, 1, 2.4, 9, 0, 0, Math.PI * 2); c.fill();
  // mắt
  c.fillStyle = INK;
  if (o.happy) { c.beginPath(); c.arc(-5, -6, 2, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(6, -6, 2, Math.PI, 0); c.stroke(); }
  else { c.beginPath(); c.arc(-5, -6, 1.6, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(6, -6, 1.6, 0, Math.PI * 2); c.fill(); }
  // mũi trái tim
  c.fillStyle = '#4A2B34'; heartPath(c, 1, 9, 3.2); c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(-0.2, 8, 0.8, 0, Math.PI * 2); c.fill();
  // má
  c.fillStyle = 'rgba(255,140,160,.35)'; c.beginPath(); c.ellipse(-8, 3, 2.6, 1.6, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(9, 3, 2.6, 1.6, 0, 0, Math.PI * 2); c.fill();
  c.restore();
  c.restore();
}

// ---------------- Mụt Ruồi: mèo trắng mảng đen than, mụt ruồi ở mép ----------------
export function drawCat(c, x, y, s, o = {}) {
  const k = s / 32, t = o.t || 0, walk = o.walk ? Math.sin(t * 13) : 0, dir = o.dir || 1;
  c.save(); c.translate(x, y); c.scale(k * dir, k);
  if (!o.noShadow) { c.fillStyle = 'rgba(10,10,30,.25)'; c.beginPath(); c.ellipse(0, 1, 14, 4, 0, 0, Math.PI * 2); c.fill(); }
  c.translate(0, Math.abs(walk) * -1.2);
  c.lineWidth = 1.6; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round';
  // đuôi xoắn
  c.lineWidth = 4.2; c.strokeStyle = INK; c.beginPath(); c.moveTo(-9, -8); c.bezierCurveTo(-18, -6, -18 + walk, -18, -12, -18); c.bezierCurveTo(-8, -18, -9, -13, -12, -14); c.stroke();
  c.lineWidth = 2.6; c.strokeStyle = CAT_PATCH; c.stroke();
  c.lineWidth = 1.6; c.strokeStyle = INK;
  // chân + đệm hồng
  for (const [lx, ph] of [[-6, 1], [6, -1]]) {
    const ly = walk * ph * 1.6;
    c.fillStyle = '#FBFAF7'; c.beginPath(); c.roundRect(lx - 3, -7 + Math.min(0, ly), 6, 7, 3); c.fill(); c.stroke();
    c.fillStyle = '#F2A5B5'; c.beginPath(); c.ellipse(lx, -0.6, 3.2, 1.7, 0, 0, Math.PI * 2); c.fill();
  }
  // thân khoai tây
  const body = ellPts(0, -11, 12, 9, 12, 0.06, 2);
  c.fillStyle = '#FBFAF7'; blob(c, body); c.fill();
  c.save(); blob(c, body); c.clip();
  c.fillStyle = CAT_PATCH; c.beginPath(); c.ellipse(-5, -17, 9, 6, -0.3, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(200,110,130,.55)'; for (const [dx, dy] of [[3, -8], [6, -11], [1, -5]]) { c.beginPath(); c.arc(dx, dy, 0.9, 0, Math.PI * 2); c.fill(); }
  c.restore();
  blob(c, body); c.stroke();
  // lông lởm chởm
  c.lineWidth = 1;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, rx = Math.cos(a) * 12.5, ry = -11 + Math.sin(a) * 9.5; c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + Math.cos(a) * 2.2, ry + Math.sin(a) * 2.2); c.stroke(); }
  c.lineWidth = 1.6;
  // đầu
  c.save(); c.translate(1, -29);
  for (const sx of [-1, 1]) {
    c.fillStyle = sx < 0 ? CAT_PATCH : '#FBFAF7';
    c.beginPath(); c.moveTo(sx * 4, -8); c.lineTo(sx * 11, -15); c.lineTo(sx * 13, -3); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#F2A5B5'; c.beginPath(); c.moveTo(sx * 6, -7); c.lineTo(sx * 10.5, -11.5); c.lineTo(sx * 11.5, -5); c.closePath(); c.fill();
  }
  const head = ellPts(0, 0, 14, 11, 12, 0.05, 5);
  c.fillStyle = '#FBFAF7'; blob(c, head); c.fill();
  c.save(); blob(c, head); c.clip();
  c.fillStyle = CAT_PATCH; c.beginPath(); c.ellipse(-4, -8, 13, 7.5, -0.15, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(10, -6, 6, 5, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  blob(c, head); c.stroke();
  // lông má
  c.lineWidth = 1;
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(sx * 13.5, 1 + i * 2.5); c.lineTo(sx * 16, 0.5 + i * 3); c.stroke(); }
  c.lineWidth = 1.6;
  // mắt hổ phách, mí sụp
  for (const ex of [-5.5, 5.5]) {
    if (o.happy) { c.beginPath(); c.arc(ex, 0, 2.4, Math.PI, 0); c.stroke(); continue; }
    c.fillStyle = '#E9A23B'; c.beginPath(); c.ellipse(ex, 0, 3.3, 3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = INK; c.beginPath(); c.ellipse(ex, 0.4, 1.1, 2.2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#FBFAF7'; c.beginPath(); c.rect(ex - 3.6, -3.4, 7.2, 2.6); c.fill();
    c.beginPath(); c.moveTo(ex - 3.6, -0.8); c.lineTo(ex + 3.6, -0.8); c.stroke();
  }
  // mũi + miệng + MỤT RUỒI
  c.fillStyle = '#F08FA2'; c.beginPath(); c.moveTo(-1.8, 4); c.lineTo(1.8, 4); c.lineTo(0, 6); c.closePath(); c.fill();
  c.lineWidth = 1.1; c.beginPath(); c.moveTo(0, 6); c.quadraticCurveTo(-2, 8.5, -3.5, 7.3); c.moveTo(0, 6); c.quadraticCurveTo(2, 8.5, 3.5, 7.3); c.stroke();
  c.fillStyle = '#1C1820'; c.beginPath(); c.arc(4.8, 8.2, 1.25, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,140,160,.35)'; c.beginPath(); c.ellipse(-9, 4.5, 2.6, 1.5, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(9.5, 4.5, 2.6, 1.5, 0, 0, Math.PI * 2); c.fill();
  c.restore();
  // ruồi bay quanh đầu
  if (!o.noFly) {
    const fa = t * 3.1, fx = Math.cos(fa) * 17, fy = -40 + Math.sin(fa * 1.7) * 5;
    c.fillStyle = '#1C1820'; c.beginPath(); c.arc(fx, fy, 1.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(200,220,255,.8)'; const fl = Math.sin(t * 60) * 0.6;
    c.beginPath(); c.ellipse(fx - 1.2, fy - 1.6, 1.4, 0.8 + fl * 0.3, -0.6, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(fx + 1.2, fy - 1.6, 1.4, 0.8 - fl * 0.3, 0.6, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

export function drawChar(c, who, x, y, s, o) { return who === 'day' ? drawDog(c, x, y, s, o) : drawCat(c, x, y, s, o); }

// ---------------- Ký hiệu cho cổng ----------------
export const SYMBOLS = ['moon', 'sun', 'fish', 'bone', 'leaf', 'star', 'heart', 'cloud'];
export const SYMBOL_VN = { moon: 'Trăng', sun: 'Mặt trời', fish: 'Cá', bone: 'Xương', leaf: 'Lá', star: 'Sao', heart: 'Tim', cloud: 'Mây' };
export function drawSymbol(c, name, x, y, r, color = INK) {
  c.save(); c.translate(x, y); c.fillStyle = color; c.strokeStyle = color; c.lineWidth = r * 0.16; c.lineCap = 'round'; c.lineJoin = 'round';
  switch (name) {
    case 'moon': c.beginPath(); c.arc(0, 0, r * 0.8, 0.3 * Math.PI, 1.7 * Math.PI, false); c.arc(r * 0.35, -r * 0.1, r * 0.62, 1.62 * Math.PI, 0.38 * Math.PI, true); c.closePath(); c.fill(); break;
    case 'sun': c.beginPath(); c.arc(0, 0, r * 0.42, 0, Math.PI * 2); c.fill();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); c.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); c.stroke(); } break;
    case 'fish': c.beginPath(); c.ellipse(-r * 0.12, 0, r * 0.55, r * 0.35, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(r * 0.35, 0); c.lineTo(r * 0.85, -r * 0.4); c.lineTo(r * 0.85, r * 0.4); c.closePath(); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-r * 0.42, -r * 0.08, r * 0.08, 0, Math.PI * 2); c.fill(); break;
    case 'bone': c.lineWidth = r * 0.28; c.beginPath(); c.moveTo(-r * 0.5, 0); c.lineTo(r * 0.5, 0); c.stroke();
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { c.beginPath(); c.arc(sx * r * 0.62, sy * r * 0.2, r * 0.22, 0, Math.PI * 2); c.fill(); } break;
    case 'leaf': c.beginPath(); c.moveTo(-r * 0.75, r * 0.6); c.quadraticCurveTo(-r * 0.7, -r * 0.7, r * 0.75, -r * 0.65); c.quadraticCurveTo(r * 0.6, r * 0.7, -r * 0.75, r * 0.6); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = r * 0.08; c.beginPath(); c.moveTo(-r * 0.6, r * 0.5); c.lineTo(r * 0.55, -r * 0.5); c.stroke(); break;
    case 'star': c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.38 : r * 0.88; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); break;
    case 'heart': heartPath(c, 0, -r * 0.05, r * 0.62); c.fill(); break;
    case 'cloud': c.beginPath(); c.arc(-r * 0.35, r * 0.1, r * 0.35, 0, Math.PI * 2); c.arc(r * 0.05, -r * 0.15, r * 0.45, 0, Math.PI * 2); c.arc(r * 0.45, r * 0.12, r * 0.33, 0, Math.PI * 2); c.fill();
      c.fillRect(-r * 0.35, r * 0.1, r * 0.8, r * 0.35); break;
  }
  c.restore();
}

// ---------------- Đồ vật ----------------
export function drawFeather(c, x, y, s, night, t = 0) {
  c.save(); c.translate(x, y + Math.sin(t * 2.5 + x) * s * 0.06); c.rotate(-0.5); c.scale(s / 32, s / 32);
  c.shadowColor = night ? '#9DB8FF' : '#FFE27A'; c.shadowBlur = 10;
  c.fillStyle = night ? '#CFE0FF' : '#FFD95A'; c.strokeStyle = night ? '#6C7FBF' : '#C9932A'; c.lineWidth = 1.4;
  c.beginPath(); c.moveTo(0, 10); c.quadraticCurveTo(-7, -2, 0, -11); c.quadraticCurveTo(7, -2, 0, 10); c.fill(); c.stroke();
  c.shadowBlur = 0; c.beginPath(); c.moveTo(0, 13); c.lineTo(0, -8); c.stroke();
  c.restore();
}
export const PART_NAME = { vai: 'Vải bóng', lua: 'Đầu đốt', gio: 'Giỏ mây', day: 'Dây thừng' };
export function drawPart(c, id, x, y, s, t = 0) {
  c.save(); c.translate(x, y - s * 0.15 + Math.sin(t * 2) * s * 0.05); c.scale(s / 32, s / 32);
  c.fillStyle = 'rgba(255,240,180,.35)'; c.beginPath(); c.arc(0, 0, 15 + Math.sin(t * 3) * 1.5, 0, Math.PI * 2); c.fill();
  c.lineWidth = 1.6; c.strokeStyle = INK; c.lineJoin = 'round';
  if (id === 'vai') {
    c.fillStyle = '#FF7D7D'; c.beginPath(); c.roundRect(-10, -7, 20, 14, 4); c.fill(); c.stroke();
    c.fillStyle = '#FFF3D6'; c.fillRect(-4, -7, 4, 14); c.fillRect(4, -7, 3, 14); c.strokeRect(-10, -7, 20, 14);
    c.fillStyle = '#FF7D7D'; c.beginPath(); c.ellipse(10, 0, 3, 7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  } else if (id === 'lua') {
    c.fillStyle = '#A9B3C4'; c.beginPath(); c.roundRect(-6, -4, 12, 12, 2); c.fill(); c.stroke();
    c.fillStyle = '#FF9F43'; c.beginPath(); c.moveTo(-4, -4); c.quadraticCurveTo(-5, -11, 0, -15 - Math.sin(t * 12) * 1.5); c.quadraticCurveTo(5, -11, 4, -4); c.fill();
    c.fillStyle = '#FFE066'; c.beginPath(); c.moveTo(-2, -4); c.quadraticCurveTo(-2, -8, 0, -11); c.quadraticCurveTo(2, -8, 2, -4); c.fill();
  } else if (id === 'gio') {
    c.fillStyle = '#C98B4B'; c.beginPath(); c.moveTo(-10, -6); c.lineTo(10, -6); c.lineTo(8, 9); c.lineTo(-8, 9); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#8A5A2B'; for (let i = -1; i <= 6; i += 3.5) { c.beginPath(); c.moveTo(-9.5, i); c.lineTo(9.5, i); c.stroke(); }
  } else if (id === 'day') {
    c.strokeStyle = '#B98A4E'; c.lineWidth = 3.2;
    for (let r = 3; r <= 9; r += 3) { c.beginPath(); c.ellipse(0, 0, r, r * 0.7, 0, 0, Math.PI * 2); c.stroke(); }
    c.beginPath(); c.moveTo(9, 0); c.quadraticCurveTo(14, 6, 10, 10); c.stroke();
  }
  c.restore();
}

export function drawLamp(c, x, y, s, lit, night, t = 0) {
  c.save(); c.translate(x, y); c.scale(s / 32, s / 32);
  c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(0, 2, 7, 2.5, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, 2); c.lineTo(0, -24); c.stroke();
  if (lit) { c.fillStyle = night ? 'rgba(150,190,255,.35)' : 'rgba(255,210,120,.35)'; c.beginPath(); c.arc(0, -28, 12 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = lit ? (night ? '#BFD6FF' : '#FFD36B') : '#8E8AA0'; c.lineWidth = 1.5;
  c.beginPath(); c.roundRect(-5, -34, 10, 11, 3); c.fill(); c.stroke();
  c.restore();
}
export function drawLever(c, x, y, s, on, night) {
  c.save(); c.translate(x, y); c.scale(s / 32, s / 32);
  c.lineWidth = 1.7; c.strokeStyle = INK;
  c.fillStyle = night ? '#7A7FB8' : '#B99467'; c.beginPath(); c.roundRect(-10, -6, 20, 8, 3); c.fill(); c.stroke();
  c.save(); c.translate(0, -4); c.rotate(on ? 0.7 : -0.7);
  c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -16); c.stroke();
  c.fillStyle = on ? '#7BE08D' : '#FF7D7D'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, -17, 4, 0, Math.PI * 2); c.fill(); c.stroke();
  c.restore(); c.restore();
}
export function drawTablet(c, x, y, s, code, night) {
  c.save(); c.translate(x, y); c.scale(s / 32, s / 32);
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 2, 22, 4, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = night ? '#5D6299' : '#CFC6B8'; c.strokeStyle = INK; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(-21, 2); c.lineTo(-21, -22); c.quadraticCurveTo(0, -36, 21, -22); c.lineTo(21, 2); c.closePath(); c.fill(); c.stroke();
  const col = night ? '#E6EEFF' : '#5A4C40';
  code.forEach((sym, i) => drawSymbol(c, sym, -12 + i * 12, -14, 5.4, col));
  c.restore();
}
export function drawDial(c, x, y, s, night, open) {
  c.save(); c.translate(x, y); c.scale(s / 32, s / 32);
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 2, 11, 3.5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = night ? '#6B70A8' : '#B9A58A'; c.strokeStyle = INK; c.lineWidth = 1.6;
  c.beginPath(); c.roundRect(-9, -18, 18, 20, 3); c.fill(); c.stroke();
  for (let i = 0; i < 3; i++) { c.fillStyle = open ? '#7BE08D' : (night ? '#C9D4FF' : '#FFF3D6'); c.beginPath(); c.arc(-5 + i * 5, -10, 2.2, 0, Math.PI * 2); c.fill(); c.stroke(); }
  c.restore();
}
export function drawPlate(c, x, y, s, down, night) {
  c.save(); c.translate(x, y); c.scale(s / 32, s / 32);
  c.fillStyle = down ? '#7BE08D' : (night ? '#8E94D6' : '#E0B074'); c.strokeStyle = INK; c.lineWidth = 1.6;
  c.beginPath(); c.roundRect(-12, -9 + (down ? 2 : 0), 24, 14 - (down ? 2 : 0), 4); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.4)'; heartPath(c, 0, -3 + (down ? 1 : 0), 3.5); c.fill();
  c.restore();
}
export function drawSign(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s / 32, s / 32);
  c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, 2); c.lineTo(0, -14); c.stroke();
  c.fillStyle = '#E8C590'; c.lineWidth = 1.6; c.beginPath(); c.roundRect(-11, -24, 22, 12, 2); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(90,60,30,.5)'; c.beginPath(); c.moveTo(-7, -20); c.lineTo(7, -20); c.moveTo(-7, -16); c.lineTo(4, -16); c.stroke();
  c.restore();
}

// Khinh khí cầu: state 0=hỏng, 1=đã sửa
export function drawBalloon(c, x, y, s, fixed, t = 0, opts = {}) {
  c.save(); c.translate(x, y); c.scale(s / 32, s / 32);
  c.strokeStyle = INK; c.lineWidth = 1.8; c.lineJoin = 'round';
  if (!fixed) {
    c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(0, 4, 40, 8, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#FF9C8A'; c.beginPath(); c.moveTo(-38, 2); c.quadraticCurveTo(-30, -16, -6, -10); c.quadraticCurveTo(10, -22, 34, -6); c.quadraticCurveTo(40, 2, 30, 4); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-26, -4); c.quadraticCurveTo(-10, -12, 4, -6); c.moveTo(8, -10); c.quadraticCurveTo(20, -12, 30, -4); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 1.6; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(-4, -2); c.lineTo(-14, 6); c.stroke(); c.setLineDash([]);
    if (opts.slots) { // các ô phụ tùng đã gắn
      opts.slots.forEach((id, i) => { c.save(); c.globalAlpha = id ? 1 : 0.25; drawPart(c, id || ['vai', 'lua', 'gio', 'day'][i], -30 + i * 20, 26, 22, 0); c.restore(); });
    }
  } else {
    const sw = Math.sin(t * 1.5) * 1.5;
    c.translate(0, sw);
    c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(0, 4 - sw, 18, 5, 0, 0, Math.PI * 2); c.fill();
    // giỏ
    c.fillStyle = '#C98B4B'; c.beginPath(); c.moveTo(-12, -16); c.lineTo(12, -16); c.lineTo(10, 0); c.lineTo(-10, 0); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#8A5A2B'; c.beginPath(); c.moveTo(-11, -10); c.lineTo(11, -10); c.moveTo(-10.5, -5); c.lineTo(10.5, -5); c.stroke(); c.strokeStyle = INK;
    // dây
    c.beginPath(); c.moveTo(-11, -16); c.lineTo(-20, -44); c.moveTo(11, -16); c.lineTo(20, -44); c.stroke();
    // lửa
    if (opts.flame !== false) { c.fillStyle = '#FFB347'; c.beginPath(); c.moveTo(-3, -24); c.quadraticCurveTo(0, -36 - Math.sin(t * 15) * 2, 3, -24); c.fill(); }
    // bóng
    const cols = ['#FF7D7D', '#FFF3D6', '#FFC93C', '#FFF3D6', '#7EC8E3', '#FFF3D6'];
    c.save(); c.beginPath(); c.moveTo(-20, -44); c.bezierCurveTo(-56, -70, -40, -128, 0, -128); c.bezierCurveTo(40, -128, 56, -70, 20, -44); c.closePath(); c.clip();
    for (let i = 0; i < 6; i++) { c.fillStyle = cols[i]; c.fillRect(-48 + i * 16, -130, 16, 90); }
    c.restore();
    c.beginPath(); c.moveTo(-20, -44); c.bezierCurveTo(-56, -70, -40, -128, 0, -128); c.bezierCurveTo(40, -128, 56, -70, 20, -44); c.closePath(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-18, -100, 6, 14, 0.3, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

export function drawHeart(c, x, y, s, col = '#FF6F91') { c.save(); c.fillStyle = col; heartPath(c, x, y, s); c.fill(); c.restore(); }
export function drawPaw(c, x, y, s, col) {
  c.save(); c.translate(x, y); c.fillStyle = col;
  c.beginPath(); c.ellipse(0, s * 0.15, s * 0.42, s * 0.34, 0, 0, Math.PI * 2); c.fill();
  for (const [dx, dy] of [[-0.42, -0.3], [-0.14, -0.52], [0.14, -0.52], [0.42, -0.3]]) { c.beginPath(); c.ellipse(dx * s, dy * s, s * 0.14, s * 0.18, 0, 0, Math.PI * 2); c.fill(); }
  c.restore();
}
