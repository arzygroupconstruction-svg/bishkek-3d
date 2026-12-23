// 3D-модель ЖК Medina (ул. Жумабека, 59) по фасадам из рабочего проекта и рендерам.
// Оси модели: +z — юг (ул. Жумабека), +x — восток.
// Фасады задаются прямо в точках чертежа: x — по горизонтали, высоты — в метрах.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import { seeded, sheet, pane, sconce, createKit, addYard } from './model-kit.js';

const S = 21.45;                 // точек чертежа на метр
const HX = 10.9, HZ = 11.35;     // половины основного объёма
const LEVELS = [5.25, 9.1, 12.7, 16.3, 19.9, 23.5, 27.1, 30.7, 34.3, 37.9, 41.5];
const tall = (i) => (i === 0 ? 2.8 : i === 10 ? 2.85 : 2.55);

const COLORS = {
  day: {
    beige: '#cdba9a', flute: '#bba583', stone: '#3b3b40', brick: '#715040', base: '#b08f70', trim: '#e6d6b6', metal: '#2b2a2d',
    louvre: '#3f4a5c', glass: ['#a9c0d4', '#bfd2e2', '#8fa8bf'], frame: '#24232a', roof: '#6d7079', paving: '#bfb7a8',
    road: '#8d8e93', stripe: '#eeeeea', green: '#66884a', wood: '#a9744a', play: '#4f9fd0', sun: '#e0c04c', led: '#efe0bd', sign: '#fff6e0',
  },
  night: {
    beige: '#8f806a', flute: '#7b6d59', stone: '#1c1c23', brick: '#3c2b25', base: '#6c5443', trim: '#ffd58a', metal: '#141318',
    louvre: '#161b28', glass: ['#fff1d0', '#ffe2a8', '#f6f7ff'], frame: '#2a241d', roof: '#23262e', paving: '#2e2d32',
    road: '#1f2128', stripe: '#6d6f78', green: '#1f2c22', wood: '#46311f', play: '#203c5c', sun: '#54462a', led: '#ffd99a', sign: '#ffe9bd',
  },
};

// помощники рисования в точках чертежа; left — левый край куска фасада
function brush(rect, c, night, rnd, left) {
  const u = (px) => (px - left) / S;
  const fill = (x1, x2, h1, h2, color) => rect(u(x1), h1, (x2 - x1) / S, h2 - h1, color);
  const flutes = (x1, x2, h1, h2, color) => { for (let x = x1 + 5; x < x2; x += 6) fill(x, x + 1.4, h1, h2, color); };
  const win = (x1, x2, h1, h2, share) => pane(rect, c, night, rnd, u(x1), h1 + 0.05, (x2 - x1) / S, h2 - h1 - 0.1, share);
  // полукруг над отметкой h
  const dome = (x1, x2, h, color) => {
    const r = (x2 - x1) / 2;
    for (let i = 0; i < 10; i++) {
      const half = r * Math.sqrt(1 - (i / 10) ** 2);
      fill((x1 + x2) / 2 - half, (x1 + x2) / 2 + half, h + i * r / 10 / S, h + (i + 1) * r / 10 / S + 0.02, color);
    }
  };
  // окно с аркой наверху, высота h1..h2
  const arched = (x1, x2, h1, h2, color, rim = c.trim) => {
    const spring = h2 - (x2 - x1) / 2 / S;
    fill(x1 - 3, x2 + 3, h1, spring, rim); dome(x1 - 3, x2 + 3, spring, rim);
    fill(x1, x2, h1, spring, color); dome(x1, x2, spring, color);
  };
  // тёмная панель: arch — полукруг сверху, left/right — скруглён один верхний угол
  const panel = (x1, x2, h1, h2, shape, color) => {
    if (shape === 'arch') { arched(x1, x2, h1, h2, color); return; }
    const r = 52;
    fill(x1 - 3, x2 + 3, h1, h2 - r / S, c.trim);
    fill(x1, x2, h1, h2 - r / S, color);
    for (let i = 0; i < 10; i++) {
      const cut = r - r * Math.sqrt(1 - (i / 10) ** 2);
      const a = shape === 'left' ? x1 + cut : x1, b = shape === 'right' ? x2 - cut : x2;
      const h = h2 - r / S + i * r / 10 / S;
      fill(a - 3, b + 3, h, h + r / 10 / S + 0.12, c.trim);
      fill(a, b, h, h + r / 10 / S + 0.02, color);
    }
  };
  // балкон в узкой колонке: стекло в нижней части
  const balcony = (x1, x2, level) => { win(x1, x2, level, level + 1.2, 0.5); fill(x1, x2, level - 0.4, level, c.metal); };
  return { fill, flutes, win, arched, panel, dome, balcony, u };
}

// главный и задний фасады: юг (оси 1–4) и север (оси 4–1)
function paintSouth(d, c, night, rect) {
  d.fill(453, 918, 5.2, 50, c.beige);
  d.flutes(453, 918, 5.2, 50, c.flute);
  [[513, 555], [621, 664], [705, 747], [813, 855]].forEach(([a, b]) => {
    d.fill(a, b, 5.2, 45.4, c.stone);
    d.arched(a, b, 45.4, 47.4, c.louvre);
    LEVELS.forEach((level, i) => d.win(a, b, level, level + tall(i)));
  });
  d.fill(560, 603, 5.2, 23.4, c.brick);
  d.fill(768, 812, 30.6, 49, c.brick);
  [[566, 603, [23.5, 27.1, 30.7, 34.3, 37.9, 41.5]], [768, 806, [5.25, 9.1, 12.7, 16.3, 19.9, 23.5, 27.1]]]
    .forEach(([a, b, levels]) => levels.forEach((level) => d.balcony(a, b, level)));
  [[576, 596, 9.1], [578, 598, 16.3], [574, 598, 19.9]].forEach(([a, b, h]) => d.win(a, b, h, h + 2.6, 0.5));
  [[776, 796, 30.9], [776, 798, 37.9], [778, 798, 41.5]].forEach(([a, b, h]) => d.win(a, b, h, h + 2.6, 0.5));
  d.arched(566, 603, 34.3, 36.9, c.beige);
  d.arched(768, 806, 27.1, 29.7, c.beige);
  if (night) [486, 613, 759, 886].forEach((x) => [9.1, 23.5, 37.9].forEach((h) => sconce(rect, c.led, d.u(x), h)));
  // первый этаж с арками
  d.fill(453, 918, -1, 4.7, c.base);
  d.flutes(453, 918, -1, 4.7, c.flute);
  [[513, 555], [813, 856]].forEach(([a, b]) => { d.arched(a, b, 0.1, 4.2, c.metal); d.win(a + 3, b - 3, 0.2, 3.3, 1); });
  d.arched(623, 745, 0.1, 4.4, c.metal);
  d.win(628, 672, 0.2, 3.5, 1);
  d.win(694, 740, 0.2, 3.5, 1);
}

function paintNorth(d, c, night, rect) {
  d.fill(408, 873, 5.2, 50, c.beige);
  d.flutes(408, 873, 5.2, 50, c.flute);
  [[467, 510], [575, 618], [659, 702], [767, 810]].forEach(([a, b]) => {
    d.fill(a, b, 5.2, 45.4, c.stone);
    d.arched(a, b, 45.4, 47.4, c.louvre);
  });
  d.fill(515, 558, 5.2, 23.4, c.brick);
  d.fill(722, 766, 30.6, 49, c.brick);
  [[520, 558, [23.5, 27.1, 30.7, 34.3, 37.9, 41.5]], [722, 759, [5.25, 9.1, 12.7, 16.3, 19.9, 23.5, 27.1]]]
    .forEach(([a, b, levels]) => levels.forEach((level) => d.balcony(a, b, level)));
  [[527, 550, 9.1], [521, 540, 16.3], [529, 550, 19.9]].forEach(([a, b, h]) => d.win(a, b, h, h + 2.6, 0.5));
  [[731, 750, 30.9], [729, 750, 37.9], [729, 748, 41.5]].forEach(([a, b, h]) => d.win(a, b, h, h + 2.6, 0.5));
  if (night) [487, 596, 681, 788].forEach((x) => [9.1, 23.5, 37.9].forEach((h) => sconce(rect, c.led, d.u(x), h)));
  d.fill(408, 873, -1, 4.7, c.base);
  d.flutes(408, 873, -1, 4.7, c.flute);
  [[467, 510], [767, 810]].forEach(([a, b]) => d.arched(a, b, 0.1, 4.2, c.stone));
  d.arched(578, 700, 0.1, 4.4, c.metal);
}

// торцовые фасады с большими арками и центральным выступом (восток и запад)
function paintSide(d, c, night, rect, west) {
  const o = west ? -16 : 0; // на чертеже западный фасад начинается на 16 точек левее
  const at = (x) => x + o;
  d.fill(at(453), at(938), 5.2, 50, c.beige);
  d.flutes(at(453), at(938), 5.2, 50, c.flute);
  d.panel(at(489), at(589), 19.9, 37.5, 'arch', c.stone);
  d.panel(at(489), at(608), 5.2, 18.9, 'left', c.stone);
  d.panel(at(782), at(902), 23.4, 36.8, 'right', c.stone);
  d.panel(at(802), at(902), 5.2, 23.1, 'arch', c.stone);
  [[489, 527], [551, 589], [802, 840], [863, 901]].forEach(([a, b]) => {
    LEVELS.forEach((level, i) => d.win(at(a), at(b), level, level + tall(i)));
    d.arched(at(a), at(b), 45.4, 46.8, c.louvre);
  });
  // центральный выступ: светлая рама, тёмное поле и большая арка
  d.fill(at(609), at(782), 5.2, 50, c.beige);
  d.flutes(at(609), at(782), 5.2, 50, c.trim);
  d.arched(at(638), at(753), 5.2, 48.1, c.stone);
  d.dome(at(638), at(753), 45.4, c.louvre);
  LEVELS.forEach((level, i) => {
    if (west) d.fill(at(640), at(671), level, level + tall(i), c.louvre);
    else d.win(at(640), at(671), level, level + tall(i));
    d.win(at(720), at(752), level, level + tall(i));
  });
  if (night) [470, 625, 770, 920].forEach((x) => [9.1, 19.9, 30.7, 41.5].forEach((h) => sconce(rect, c.led, d.u(at(x)), h)));
  d.fill(at(453), at(938), -1, 4.7, c.base);
  d.flutes(at(453), at(938), -1, 4.7, c.flute);
  [[489, 527], [551, 589], [812, 850], [873, 911]].forEach(([a, b]) => { d.arched(at(a), at(b), 0.1, 4.2, c.metal); d.win(at(a + 3), at(b - 3), 0.2, 3.3, 1); });
  d.arched(at(646), at(745), 0.1, 4.4, c.metal);
  d.win(at(652), at(690), 0.2, 3.5, 1);
  d.win(at(702), at(739), 0.2, 3.5, 1);
}

export function buildMedina() {
  const kit = createKit(COLORS);
  const { themed, basic, add, block, small, face, line, finish } = kit;

  const piece = (paint, from, to, top, seed) => (theme) => sheet((to - from) / S, -1, top, (rect) => {
    const c = COLORS[theme];
    const night = theme === 'night';
    paint(brush(rect, c, night, seeded(seed), from), c, night, rect);
  });

  // сторона: основной фасад + выступ посередине
  function side(paint, left, right, bay, depth, parapet, turn, half, shade, seed) {
    const out = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));    // наружу
    const along = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn)); // вправо для зрителя
    const width = (right - left) / S;
    face(piece(paint, left, right, 48.4, seed), width, -1, 48.4, out.x * half, out.z * half, turn, shade);
    const offset = ((bay[0] + bay[1]) / 2 - (left + right) / 2) / S;
    const w = (bay[1] - bay[0]) / S;
    const center = out.clone().multiplyScalar(half + depth / 2).addScaledVector(along, offset);
    const sx = Math.abs(along.x) * w + Math.abs(out.x) * depth, sz = Math.abs(along.z) * w + Math.abs(out.z) * depth;
    block('beige', center.x - sx / 2, center.x + sx / 2, -1, parapet, center.z - sz / 2, center.z + sz / 2);
    const front = out.clone().multiplyScalar(half + depth + 0.03).addScaledVector(along, offset);
    face(piece(paint, bay[0], bay[1], parapet, seed), w, -1, parapet, front.x, front.z, turn, shade);
    // тёмный козырёк над первым этажом
    const ledge = (from, to, deep) => {
      const a = out.clone().multiplyScalar(from).addScaledVector(along, offset - deep / 2);
      const b = out.clone().multiplyScalar(to).addScaledVector(along, offset + deep / 2);
      block('metal', Math.min(a.x, b.x), Math.max(a.x, b.x), 4.6, 5.2, Math.min(a.z, b.z), Math.max(a.z, b.z));
    };
    ledge(half + depth, half + depth + 0.5, w + 1);
  }

  side(paintSouth, 453, 918, [560, 813], 1.6, 49, 0, HZ, 1, 3);
  side(paintNorth, 408, 873, [513, 767], 1.6, 49, Math.PI, HZ, 0.86, 4);
  side((d, c, night, rect) => paintSide(d, c, night, rect, false), 453, 938, [607.5, 783.5], 1.65, 49.6, Math.PI / 2, HX, 0.9, 5);
  side((d, c, night, rect) => paintSide(d, c, night, rect, true), 437, 922, [591.5, 767.5], 1.65, 49.6, -Math.PI / 2, HX, 0.95, 6);

  // козырьки по всему периметру, парапет, вальмовая крыша и шахты
  [[-HX - 0.4, HX + 0.4, HZ, HZ + 0.4], [-HX - 0.4, HX + 0.4, -HZ - 0.4, -HZ], [HX, HX + 0.4, -HZ, HZ], [-HX - 0.4, -HX, -HZ, HZ]]
    .forEach(([x1, x2, z1, z2]) => small('metal', x1, x2, 4.7, 5.15, z1, z2));
  [[-HX, HX, HZ - 0.3, HZ], [-HX, HX, -HZ, -HZ + 0.3], [HX - 0.3, HX, -HZ, HZ], [-HX, -HX + 0.3, -HZ, HZ]]
    .forEach(([x1, x2, z1, z2]) => small('beige', x1, x2, 47.9, 48.4, z1, z2));
  small('roof', -HX, HX, 45.4, 45.8, -HZ, HZ);
  const roofing = basic();
  themed.push((theme) => roofing.color.set(COLORS[theme].roof));
  const hip = add(new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1, true).rotateY(Math.PI / 4), roofing));
  hip.scale.set(HX * 2 - 1, 2.4, HZ * 2 - 1);
  hip.position.set(0, 47, 0);
  [[-4, -3], [-4, 3], [3, -4], [3.5, 2.5], [0, 8], [0, -8.5]].forEach(([x, z]) => small('louvre', x - 0.6, x + 0.6, 45.8, 49.3, z - 0.4, z + 0.4));
  [[0, HZ + 1.75, 11.8, 0.1], [0, -HZ - 1.75, 11.8, 0.1], [HX + 1.8, 0, 0.1, 8.2], [-HX - 1.8, 0, 0.1, 8.2]]
    .forEach(([x, z, sx, sz]) => line(x, 4.9, z, sx, 0.1, sz));

  // надписи
  const cache = {};
  const plate = (key, width, height, bg, lines) => (theme) => (cache[theme + key] ||= sheet(width, 0, height, (rect, text) => {
    rect(0, 0, width, height, COLORS[theme][bg]);
    lines.forEach(([value, h, size]) => text(value, width / 2, h, size, COLORS[theme].sign));
  }));
  face(plate('arzy', 3.2, 1.9, 'beige', [['ARZY', 1.2, 1.05], ['GROUP DEVELOPMENT', 0.4, 0.25]]), 3.2, 46.2, 48.1, 8.9, HZ + 0.06, 0, 1);

  // участок: плитка, дороги, стоянка, въезд в паркинг
  small('paving', -27, 26.5, 0.02, 0.14, -18, 15.5);
  small('road', -24, -14, 0.14, 0.2, -17, 14);
  for (let z = -15; z <= 12; z += 2.7) small('stripe', -19.5, -14.5, 0.2, 0.23, z, z + 0.12);
  small('road', 19, 24, 0.14, 0.2, -17, 14);
  small('metal', 12.5, 19, 0.14, 0.2, -10.5, 10);
  [[-10.5, -3.5], [-2.5, 4.5]].forEach(([z1, z2]) => {   // перголы над въездом
    [[13, z1], [18.4, z1], [13, z2], [18.4, z2]].forEach(([x, z]) => small('metal', x, x + 0.2, 0.2, 3.2, z - 0.1, z + 0.1));
    for (let x = 13; x <= 18.6; x += 0.7) small('metal', x, x + 0.18, 3.2, 3.35, z1 - 0.2, z2 + 0.2);
  });
  small('play', 12.5, 19, 0.14, 0.24, -16.5, -11.5);
  small('sun', 14, 16.5, 0.24, 0.3, -15, -13);
  [[-12.5, -11, -10, 10], [-9, 9, -16.5, -14]].forEach(([x1, x2, z1, z2]) => small('green', x1, x2, 0.14, 0.7, z1, z2));
  for (let x = -10; x <= 10; x += 4) small('green', x - 0.35, x + 0.35, 0.14, 3.2, -15.8, -15.1);
  [-4.6, 4.6].forEach((x) => small('green', x - 0.4, x + 0.4, 0.14, 3.6, 13.6, 14.4)); // туи у входа
  [-8.5, -6, 6, 8.5].forEach((x) => {                     // зонтики кафе
    small('metal', x - 0.05, x + 0.05, 0.1, 2.4, 14.4, 14.5);
    small('trim', x - 1, x + 1, 2.4, 2.55, 13.5, 15.4);
  });

  // кирпичные въездные арки с надписями
  const gate = (x1, x2, z) => {
    [x1, x2].forEach((x) => block('base', x - 0.6, x + 0.6, 0, 5, z - 0.5, z + 0.5));
    block('base', x1 - 0.6, x2 + 0.6, 4, 5.6, z - 0.55, z + 0.55);
    line((x1 + x2) / 2, 5.65, z + 0.56, x2 - x1 + 1.2, 0.08, 0.08);
  };
  gate(10, 17, 14.5);
  block('metal', 10.6, 16.4, 0, 4, 14.4, 14.6);
  gate(18.2, 25, 14.5);
  for (let x = 18.9; x < 24.4; x += 0.45) small('metal', x, x + 0.08, 0, 4, 14.5, 14.6);
  gate(-25, -18, 14.5);
  for (let x = -24.3; x < -18.6; x += 0.45) small('metal', x, x + 0.08, 0, 4, 14.5, 14.6);
  face(plate('parking', 5, 1, 'base', [['PARKING', 0.5, 0.75]]), 5, 4.3, 5.3, 13.5, 15.08, 0, 1);
  face(plate('medina', 4.4, 1.2, 'base', [['Medina', 0.6, 1]]), 4.4, 4.2, 5.4, 21.6, 15.08, 0, 1);
  face(plate('medina2', 4.4, 1.2, 'base', [['Medina', 0.6, 1]]), 4.4, 4.2, 5.4, -21.5, 15.08, 0, 1);
  // ограда по краям участка
  for (let x = -26.6; x <= 26; x += 2.2) small('base', x, x + 0.35, 0, 1.8, -18, -17.65);
  small('wood', -26.6, 26, 1.1, 1.3, -17.9, -17.75);
  for (let z = -17; z <= 14; z += 2.2) [[-27, -26.65], [26.1, 26.45]].forEach(([x1, x2]) => small('base', x1, x2, 0, 1.8, z, z + 0.35));

  // двор: плитка, скамьи, фонари, зелень
  addYard({ themed, basic, add }, {
    benches: [[-6, -12.8, 0], [6, -12.8, 0], [-22, 4, Math.PI / 2], [-22, -8, Math.PI / 2]],
    lamps: [[-12.5, -12.5], [12.5, -12.5], [-12.5, 13], [-24.5, -16], [-24.5, 12], [24.5, -16], [24.5, 12]],
    conifers: [[-26, -14], [-26, 10], [25.5, -12]],
    shrubs: [[-12, -13], [12, -13], [-24, -4], [-24, 6], [-8, 14], [8, 14], [-26, 0], [24, 8], [-11, -14.5]],
    trees: [[-26, -6], [-26, 14]],
  });

  return finish({ width: 130, height: 120, lift: 24, back: 40 });
}
