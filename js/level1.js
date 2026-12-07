// Chương 1: Hòn đảo chia đôi. Bản đồ dựng bằng code, sương mù và mê cung đổi theo hạt giống của phòng.
import { rng, shuffle } from './util.js';
import { SYMBOLS } from './art.js';

export const W = 120, H = 44;

export function buildLevel(seed) {
  const r = rng(seed);
  const g = Array.from({ length: H }, () => Array(W).fill(' '));
  const R = (x0, y0, x1, y1, ch) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; };

  // ----- Ngày (Shiratama, phía Tây) -----
  R(3, 17, 16, 27, 'd');        // đồng cỏ xuất phát
  R(17, 20, 21, 24, 'd');       // lối tới cổng
  R(22, 21, 22, 23, '1');       // cổng ký hiệu A
  R(23, 19, 32, 25, 'd');       // bãi sau cổng
  R(33, 22, 37, 23, '3');       // cầu A (cần gạt bên Đêm)
  R(38, 18, 42, 26, 'd');       // bãi sau cầu
  R(39, 11, 41, 17, 'd');       // lối lên sương mù
  R(60, 9, 63, 13, 'd');        // bờ bên kia sương mù
  R(61, 14, 63, 17, 'd');       // lối xuống
  R(44, 18, 63, 19, 'd');       // ban công nhìn xuống mê cung
  R(44, 20, 45, 34, 'd');       // lối xuống bàn đạp

  // ----- Đêm (Mụt Ruồi, phía Đông) -----
  R(103, 17, 116, 27, 'n');
  R(98, 20, 102, 24, 'n');
  R(97, 21, 97, 23, '2');       // cổng ký hiệu B
  R(87, 19, 96, 25, 'n');
  R(82, 22, 86, 23, '4');       // cầu B (cần gạt bên Ngày)
  R(76, 18, 81, 27, 'n');
  R(77, 9, 79, 17, 'n');        // lối lên gờ đá
  R(42, 7, 79, 8, 'n');         // gờ đá nhìn xuống sương mù
  R(62, 24, 75, 26, 'n');       // lối vào mê cung
  R(49, 31, 51, 34, 'n');       // lối ra mê cung

  // ----- Chung -----
  R(44, 35, 51, 35, '5');       // cửa đôi (hai bàn đạp)
  R(40, 36, 56, 42, '.');       // khoảng trống gặp nhau
  for (const [x, y] of [[40, 36], [56, 36], [40, 42], [56, 42], [41, 42], [55, 42]]) g[y][x] = '#';

  // ----- Sương mù: một đường an toàn ngẫu nhiên -----
  const FX0 = 42, FX1 = 59, FY0 = 9, FY1 = 13;
  R(FX0, FY0, FX1, FY1, 'h');
  let fy = 11 + Math.floor(r() * 3), fx = FX0, lastV = 0;
  g[fy][fx] = 'f';
  while (fx < FX1) {
    const roll = r();
    if (roll < 0.45 && fx > FX0) { // đi dọc
      let dir = lastV || (r() < 0.5 ? -1 : 1);
      if (fy + dir < FY0 || fy + dir > FY1) dir = -dir;
      const steps = 1 + Math.floor(r() * 3);
      for (let i = 0; i < steps && fy + dir >= FY0 && fy + dir <= FY1; i++) { fy += dir; g[fy][fx] = 'f'; }
      lastV = dir;
    }
    fx++; g[fy][fx] = 'f'; lastV = 0;
    if (r() < 0.5) { fx++; if (fx <= FX1) g[fy][fx] = 'f'; else fx = FX1; }
  }

  // ----- Mê cung (chỉ Nhân nhìn thấy tường) -----
  const MX = 47, MY = 20, MW = 15, MH = 11;
  R(MX, MY, MX + MW - 1, MY + MH - 1, 'w');
  const cw = (MW - 1) / 2, ch = (MH - 1) / 2, seen = new Set();
  const cell = (i, j) => [MX + 1 + i * 2, MY + 1 + j * 2];
  const stack = [[cw - 1, 2]]; seen.add((cw - 1) + ',2');
  { const [x, y] = cell(cw - 1, 2); g[y][x] = 'm'; }
  while (stack.length) {
    const [i, j] = stack[stack.length - 1];
    const nb = shuffle(r, [[1, 0], [-1, 0], [0, 1], [0, -1]]).map(([a, b]) => [i + a, j + b, a, b]).filter(([a, b]) => a >= 0 && b >= 0 && a < cw && b < ch && !seen.has(a + ',' + b));
    if (!nb.length) { stack.pop(); continue; }
    const [a, b, da, db] = nb[0];
    seen.add(a + ',' + b);
    const [x, y] = cell(i, j);
    g[y + db][x + da] = 'm'; g[y + db * 2][x + da * 2] = 'm';
    stack.push([a, b]);
  }
  const mazeIn = [MX + MW - 1, MY + 5], mazeOut = [MX + 3, MY + MH - 1];
  g[mazeIn[1]][mazeIn[0]] = 'm'; g[mazeOut[1]][mazeOut[0]] = 'm';
  // ngõ cụt xa nhất (không nằm trên đường chính) để giấu cuộn dây
  const bfs = (sx, sy) => {
    const d = new Map([[sx + ',' + sy, 0]]), prev = new Map(), q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + a, ny = y + b, k = nx + ',' + ny;
        if (g[ny] && g[ny][nx] === 'm' && !d.has(k)) { d.set(k, d.get(x + ',' + y) + 1); prev.set(k, x + ',' + y); q.push([nx, ny]); }
      }
    }
    return { d, prev };
  };
  const { d: md, prev: mp } = bfs(mazeIn[0], mazeIn[1]);
  const onPath = new Set(); let k = mazeOut[0] + ',' + mazeOut[1];
  while (k) { onPath.add(k); k = mp.get(k); }
  let rope = null, best = -1;
  for (const [key, dd] of md) {
    const [x, y] = key.split(',').map(Number);
    if (onPath.has(key)) continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => g[y + b][x + a] === 'm').length;
    if (n === 1 && dd > best) { best = dd; rope = [x, y]; }
  }
  if (!rope) rope = [MX + 1, MY + 1];

  // ----- Cây (Ngày) và pha lê (Đêm) trang trí -----
  for (const [x, y] of [[3, 17], [4, 17], [16, 17], [3, 27], [16, 27], [15, 27], [23, 19], [32, 25], [38, 18], [42, 26], [3, 24]]) if (g[y][x] === 'd') g[y][x] = 'D';
  for (const [x, y] of [[116, 17], [115, 17], [103, 17], [116, 27], [103, 27], [104, 27], [87, 19], [96, 25], [81, 18], [76, 27], [116, 24]]) if (g[y][x] === 'n') g[y][x] = 'N';

  // ----- Mã ký hiệu cho hai cổng -----
  const codeA = shuffle(r, SYMBOLS).slice(0, 3), codeB = shuffle(r, SYMBOLS).slice(0, 3);

  const E = [];
  const add = (o) => { E.push(o); return o; };
  add({ k: 'spawn', layer: 'day', x: 7, y: 22 });
  add({ k: 'spawn', layer: 'night', x: 112, y: 22 });
  // cổng A: Nhân xoay khóa, mã nằm ở thế giới của Na
  add({ k: 'tablet', layer: 'night', x: 107, y: 20, door: 'gateA', label: 'Bia đá khắc ba ký hiệu' });
  add({ k: 'dial', layer: 'day', x: 20, y: 20, door: 'gateA' });
  add({ k: 'tablet', layer: 'day', x: 12, y: 20, door: 'gateB', label: 'Bia đá khắc ba ký hiệu' });
  add({ k: 'dial', layer: 'night', x: 100, y: 20, door: 'gateB' });
  add({ k: 'lever', layer: 'night', x: 89, y: 20, id: 'leverA', target: 'brA' });
  add({ k: 'lever', layer: 'day', x: 30, y: 20, id: 'leverB', target: 'brB' });
  add({ k: 'part', layer: 'day', x: 41, y: 25, id: 'vai' });
  add({ k: 'part', layer: 'day', x: 62, y: 11, id: 'lua' });
  add({ k: 'part', layer: 'night', x: 78, y: 26, id: 'gio' });
  add({ k: 'part', layer: 'night', x: rope[0], y: rope[1], id: 'day' });
  add({ k: 'plate', layer: 'day', x: 45, y: 31, id: 'p1' });
  add({ k: 'plate', layer: 'night', x: 50, y: 33, id: 'p2' });
  add({ k: 'balloon', layer: 'both', x: 48, y: 39 });
  for (const [x, y] of [[9, 24], [24, 22], [39, 22], [40, 12], [61, 10], [45, 21]]) add({ k: 'lamp', layer: 'day', x, y, id: `ld${x}_${y}` });
  for (const [x, y] of [[110, 24], [95, 22], [80, 22], [76, 8], [70, 25], [50, 32]]) add({ k: 'lamp', layer: 'night', x, y, id: `ln${x}_${y}` });
  add({ k: 'lamp', layer: 'both', x: 43, y: 38, id: 'lmeet' });
  const fd = [[5, 19], [15, 25], [19, 23], [31, 24], [26, 20], [42, 19], [40, 16], [62, 13], [55, 18], [44, 28]];
  const fn = [[115, 19], [104, 25], [101, 23], [88, 24], [93, 20], [80, 19], [78, 12], [60, 7], [72, 26], [49, 34]];
  fd.forEach(([x, y], i) => add({ k: 'feather', layer: 'day', x, y, id: 'fd' + i }));
  fn.forEach(([x, y], i) => add({ k: 'feather', layer: 'night', x, y, id: 'fn' + i }));
  const S = (layer, x, y, text) => add({ k: 'sign', layer, x, y, text });
  S('day', 9, 19, 'Mụt Ruồi đang ở tận phía Đông, trong thế giới ban Đêm. Hai đứa không nhìn thấy đất của nhau, nhưng vẫn nghe được nhau. Q hoặc bấm chuột: để lại dấu chân. F: bắn pháo sáng. H: gửi tim.');
  S('day', 18, 21, 'Cổng này cần ba ký hiệu. Chúng không được khắc ở đây, mà ở thế giới bên kia.');
  S('day', 32, 21, 'Cây cầu đã bị rút về. Cần gạt nằm ở bên Đêm.');
  S('day', 41, 14, 'Phía trước là cánh đồng sương. Có ô là mây thật, có ô là hố. Đứng trên gờ đá phía trên, Mụt Ruồi nhìn thấy đường đi.');
  S('day', 46, 18, 'Từ ban công này nhìn xuống được cả mê cung. Bên Đêm, mê cung tối om và tường thì vô hình.');
  S('day', 44, 30, 'Hai bàn đạp phải được đứng lên cùng một lúc.');
  S('night', 110, 19, 'Shiratama đang ở tận phía Tây, trong thế giới ban Ngày. Hai đứa không nhìn thấy đất của nhau, nhưng vẫn nghe được nhau. Q hoặc bấm chuột: để lại dấu chân. F: bắn pháo sáng. H: gửi tim.');
  S('night', 102, 21, 'Cổng này cần ba ký hiệu. Chúng được khắc ở thế giới bên kia.');
  S('night', 87, 21, 'Cây cầu đã bị rút về. Cần gạt nằm ở bên Ngày.');
  S('night', 75, 7, 'Từ gờ đá này nhìn thấy những viên đá sáng trong sương. Shiratama chỉ đi được trên chúng. Chỉ đường cho bạn ấy!');
  S('night', 66, 25, 'Mê cung tối om, tường vô hình. Shiratama đứng trên ban công nhìn thấy hết.');
  S('night', 51, 32, 'Hai bàn đạp phải được đứng lên cùng một lúc.');

  const zones = [
    { layer: 'night', area: [42, 7, 75, 8], view: [41, 5, 64, 15] },
    { layer: 'day', area: [44, 18, 63, 19], view: [43, 16, 64, 32] },
  ];
  const dark = { x0: MX, y0: MY, x1: MX + MW - 1, y1: MY + MH - 1 };
  return { W, H, g: g.map(row => row.join('')), grid: g, ents: E, codes: { gateA: codeA, gateB: codeB }, zones, dark, fog: { x0: FX0, y0: FY0, x1: FX1, y1: FY1 } };
}

// Ai đi được ô nào
export function walk(ch, layer, w) {
  switch (ch) {
    case '.': return true;
    case 'd': case 'f': return layer === 'day';
    case 'h': return layer === 'day'; // đi được nhưng rơi
    case 'n': case 'm': return layer === 'night';
    case '1': return layer === 'day' && !!w.doors.gateA;
    case '2': return layer === 'night' && !!w.doors.gateB;
    case '3': return layer === 'day' && !!w.bridges.brA;
    case '4': return layer === 'night' && !!w.bridges.brB;
    case '5': return !!w.doors.twin;
    default: return false;
  }
}
export function visibleTo(layer, entLayer) { return entLayer === 'both' || entLayer === layer; }
