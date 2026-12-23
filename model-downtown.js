// 3D-модель DOWNTOWN: три красные башни по рендерам (PDF от 04.12.2026).
// Числа ниже сняты с рендеров; SCALE приводит их к размерам генплана (фронт 95 м). Высота — оценка.
// Оси модели — как на рендере сверху: +z — к улице со стоянкой, +x — к перекрёстку.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import { seeded, sheet, createKit, addYard } from './model-kit.js';

const SCALE = 1.14;
const TOP = 68;
const ROOF = TOP - 4.6;       // выше — открытый венец
const FLOOR = ROOF / 22;      // 22 этажа по генплану
const PODIUM = 8;

const COLORS = {
  day: {
    red: '#b4503f', redDark: '#7d3329', redLight: '#cf7461', glass: ['#8ea3b8', '#a5b7c8', '#73899f', '#c9c3b2'], shade: '#3d4653', frame: '#33262a',
    belt: ['#e9d9b4', '#cfd6da', '#b7c4cf'], roof: '#40444c', unit: '#5f7186', paving: '#b5b0a8', road: '#74767d', stripe: '#e9e6d8', green: '#638548',
    wood: '#b5603f', orange: '#d9763f', blue: '#4a94c4', sand: '#e6dfcf', black: '#26272b', umbrella: '#f4f1ea', lamp: '#f3cfa0', led: '#efd3a4', sign: '#fff6ea',
  },
  night: {
    red: '#7a302a', redDark: '#451b1a', redLight: '#99483c', glass: ['#ffe4b0', '#ffd798', '#fff1d4', '#e9efff'], shade: '#232a3a', frame: '#1c1517',
    belt: ['#ffe9ba', '#ffdc9c', '#fff3d8'], roof: '#1a1d24', unit: '#2b3442', paving: '#2d2c32', road: '#1f2128', stripe: '#77756c', green: '#1f2c22',
    wood: '#4c2b1e', orange: '#6a3a22', blue: '#22405f', sand: '#5b5850', black: '#111217', umbrella: '#8b8578', lamp: '#ffd092', led: '#ffcf8c', sign: '#fff0cf',
  },
};

const range = (from, to, step) => Array.from({ length: Math.floor((to - from) / step + 0.001) + 1 }, (_, i) => from + i * step);
const bays = (width) => Math.round(width / 3.1);

// стекло между пилонами, межэтажные пояса и светлые «разрывы»
function paintWall(theme, width, belts, seed) {
  const c = COLORS[theme];
  const night = theme === 'night';
  const n = bays(width), bay = width / n;
  return sheet(width, -1, ROOF, (rect) => {
    const rnd = seeded(seed);
    rect(0, -1, width, ROOF + 1, c.redDark);
    for (let i = 0; i < n; i++) {
      const u = i * bay + 0.62, w = bay - 1.24;
      range(0, ROOF - FLOOR, FLOOR).forEach((h, floor) => {
        const lit = floor === 0 || !night || rnd() < 0.6;
        rect(u - 0.08, h, w + 0.16, FLOOR, c.frame);
        rect(u, h + 0.12, w, FLOOR - 0.24, lit ? c.glass[Math.floor(rnd() * 4)] : c.shade);
        if (rnd() < 0.4) rect(u, h + 0.12, w * (0.3 + rnd() * 0.5), FLOOR * 0.45, c.shade + '88');
        // каждый второй этаж — красная перемычка
        if (floor % 2 === 0) rect(u - 0.1, h - 0.35, w + 0.2, 0.7, c.red);
      });
    }
    belts.forEach((h) => {
      rect(0, h, width, FLOOR, c.frame);
      for (let u = 0.1; u < width - 0.4; u += 1.55) rect(u, h + 0.3, 1.4, FLOOR - 0.6, c.belt[Math.floor(rnd() * 3)]);
    });
  });
}

export function buildDowntown() {
  const kit = createKit(COLORS);
  const { themed, basic, add, block, small, face, line, finish } = kit;
  let seed = 4100;

  const sides = (x1, x2, z1, z2) => ({
    east: { turn: Math.PI / 2, width: z2 - z1, at: (u, out) => [x2 + out, z2 - u], shade: 1 },
    west: { turn: -Math.PI / 2, width: z2 - z1, at: (u, out) => [x1 - out, z1 + u], shade: 0.86 },
    south: { turn: 0, width: x2 - x1, at: (u, out) => [x1 + u, z2 + out], shade: 0.95 },
    north: { turn: Math.PI, width: x2 - x1, at: (u, out) => [x2 - u, z1 - out], shade: 0.83 },
  });
  const boxAt = (side, color, u1, u2, h1, h2, from, to) => {
    const [ax, az] = side.at(u1, from);
    const [bx, bz] = side.at(u2, to);
    small(color, Math.min(ax, bx), Math.max(ax, bx), h1, h2, Math.min(az, bz), Math.max(az, bz));
  };
  const edge = (side, h, out, thick) => {
    const [ax, az] = side.at(0, out);
    const [bx, bz] = side.at(side.width, out);
    line((ax + bx) / 2, h, (az + bz) / 2, Math.abs(bx - ax) + 0.08, thick, Math.abs(bz - az) + 0.08);
  };

  function tower(x1, x2, z1, z2, belts) {
    const all = sides(x1, x2, z1, z2);
    // пилоны идут отрезками: от земли до разрыва, от разрыва до венца
    const cuts = [-1, ...belts.flatMap((h) => [h, h + FLOOR]), TOP];
    const parts = range(0, cuts.length - 2, 2).map((i) => [cuts[i], cuts[i + 1]]);
    Object.values(all).forEach((side) => {
      const { width, turn, shade, at } = side;
      const number = seed += 17;
      const [x, z] = at(width / 2, 0);
      face((t) => paintWall(t, width, belts, number), width, -1, ROOF, x, z, turn, shade);
      const n = bays(width), bay = width / n;
      parts.forEach(([from, to], p) => {
        const last = p === parts.length - 1;
        for (let i = 0; i <= n; i++) {
          const corner = i === 0 || i === n;
          const u = i * bay, half = corner ? 0.95 : 0.5;
          const u1 = Math.max(corner ? -0.9 : 0, u - half), u2 = Math.min(width + (corner ? 0.9 : 0), u + half);
          // у разрыва пилон плавно уходит к стене
          const low = p ? from + 1.5 : from, high = last ? to : to - 1.5;
          boxAt(side, 'red', u1, u2, low, high, 0, 0.95);
          if (p) { boxAt(side, 'red', u1, u2, from + 0.6, low, 0, 0.7); boxAt(side, 'red', u1, u2, from, from + 0.6, 0, 0.35); }
          if (!last) { boxAt(side, 'red', u1, u2, high, to - 0.6, 0, 0.7); boxAt(side, 'red', u1, u2, to - 0.6, to, 0, 0.35); }
          range(Math.max(low, 0) + 3.4, high - 2, FLOOR * 2).forEach((h) => boxAt(side, 'lamp', u - 0.13, u + 0.13, h, h + 0.5, 0.95, 1.1));
        }
        if (p) boxAt(side, 'red', -0.3, width + 0.3, from, from + 0.35, 0, 0.45);
        if (!last) boxAt(side, 'red', -0.3, width + 0.3, to - 0.35, to, 0, 0.45);
      });
      // венец: проёмы между пилонами и верхняя перемычка
      boxAt(side, 'redLight', -0.95, width + 0.95, TOP - 1.3, TOP, -0.5, 1);
      boxAt(side, 'redDark', 0, width, ROOF - 0.5, ROOF + 1, -0.3, 0.3);
      belts.forEach((h) => edge(side, h + 0.1, 0.5, 0.1));
      edge(side, TOP + 0.05, 0.95, 0.08);
    });
    small('roof', x1, x2, ROOF, ROOF + 0.3, z1, z2);
    // оборудование на кровле
    const rnd = seeded(seed);
    for (let i = 0; i < (x2 - x1) * (z2 - z1) / 62; i++) {
      const x = x1 + 3 + rnd() * (x2 - x1 - 7), z = z1 + 3 + rnd() * (z2 - z1 - 7);
      small('unit', x, x + 1 + rnd() * 1.6, ROOF + 0.3, ROOF + 1.4 + rnd(), z, z + 0.8 + rnd() * 2.4);
    }
    return all;
  }

  const west = tower(-43, -23, -40, 9.8, [FLOOR * 4, FLOOR * 12]);
  const front = tower(-24.5, 2.3, 10.8, 31.2, [FLOOR * 4]);
  const east = tower(19.8, 39.6, -13.2, 31.2, [FLOOR * 8]);

  // двухэтажные перемычки с кафе и террасами на крыше
  const shopWall = (theme, width, number) => sheet(width, 0, PODIUM, (rect) => {
    const c = COLORS[theme], rnd = seeded(number);
    rect(0, 0, width, PODIUM, c.redDark);
    for (let u = 0.5; u < width - 1.5; u += 2.6) rect(u, 0.3, 2.2, 5.9, c.belt[Math.floor(rnd() * 3)]);
    rect(0, 3.9, width, 0.3, c.frame);
  });
  [[-40, -24.5, 13, 29], [2.3, 19.8, 11.5, 28.5]].forEach(([x1, x2, z1, z2], k) => {
    block('redDark', x1, x2, -1, PODIUM - 0.4, z1, z2);
    Object.entries(sides(x1, x2, z1, z2)).forEach(([name, side]) => {
      if (name === 'east' || (name === 'west' && k)) return;
      const number = 60 + k * 7 + side.width;
      const [x, z] = side.at(side.width / 2, 0.04);
      face((t) => shopWall(t, side.width, number), side.width, 0, PODIUM, x, z, side.turn, side.shade);
      range(0, side.width, side.width / Math.round(side.width / 5.2)).forEach((u) => boxAt(side, 'red', u - 0.45, u + 0.45, -1, PODIUM, 0, 0.8));
      boxAt(side, 'red', -0.4, side.width + 0.4, PODIUM - 1.3, PODIUM + 1, -0.3, 0.8);
      edge(side, PODIUM - 1.4, 0.85, 0.08);
    });
    small('wood', x1, x2, PODIUM - 0.4, PODIUM - 0.2, z1, z2);
    range(x1 + 2.6, x2 - 2, 2.9).forEach((x) => range(z1 + 2.4, z2 - 2, 3).forEach((z) => {
      small('sand', x - 0.45, x + 0.45, PODIUM - 0.2, PODIUM + 0.55, z - 0.45, z + 0.45);
      [-0.95, 0.65].forEach((d) => small('black', x + d, x + d + 0.35, PODIUM - 0.2, PODIUM + 0.3, z - 0.25, z + 0.25));
    }));
    small('green', x1 + 0.6, x2 - 0.6, PODIUM - 0.2, PODIUM + 0.8, z2 - 1.3, z2 - 0.5);
  });

  // отдельный красный павильон во дворе
  block('redDark', -11.5, -1, -1, 9, -41.5, -30);
  Object.values(sides(-11.5, -1, -41.5, -30)).forEach((side) => {
    const [x, z] = side.at(side.width / 2, 0.04);
    face((t) => shopWall(t, side.width, 91), side.width, 0, PODIUM, x, z, side.turn, side.shade);
    range(0, side.width, side.width / 4).forEach((u) => boxAt(side, 'red', u - 0.4, u + 0.4, -1, 10, 0, 0.7));
    boxAt(side, 'redLight', -0.7, side.width + 0.7, 9, 10, -0.3, 0.75);
  });
  small('roof', -11.5, -1, 9, 9.2, -41.5, -30);

  // надписи на венцах
  const sign = (side, u, width, height, lines) => {
    const [x, z] = side.at(u, 1.04);
    face((t) => sheet(width, 0, height, (rect, text) => {
      rect(0, 0, width, height, COLORS[t].red);
      lines.forEach(([value, at, size]) => text(value, width / 2, at, size, COLORS[t].sign));
    }), width, TOP - height - 0.1, TOP - 0.1, x, z, side.turn, 1);
  };
  const ARZY = [['ARZY', 1.95, 2.2]];
  sign(front.south, 7.6, 14, 2.6, [['DOWNTOWN', 1.3, 2]]);
  sign(east.south, 15.4, 7.6, 3.4, ARZY);
  sign(west.north, 4.4, 7.6, 3.4, ARZY);
  sign(west.west, 45, 7.6, 3.4, ARZY);

  // участок: плитка, стоянки, проезды
  const ground = (color, x1, x2, z1, z2, y = 0.12) => {
    const material = basic();
    themed.push((theme) => material.color.set(COLORS[theme][color]));
    const plane = add(new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2), material));
    plane.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  };
  ground('paving', -49, 43, 9, 38);
  ground('paving', -49, 0.5, -46, 9);
  ground('paving', 0.5, 43, -15, 9);
  small('road', -57, -49, 0.05, 0.16, -46, 38);
  small('road', -49, 43, 0.05, 0.16, 38, 44);
  range(-44, 32, 2.7).forEach((x) => small('stripe', x, x + 0.13, 0.16, 0.19, 38.2, 43.4));
  range(-44, 24, 2.7).forEach((z) => small('stripe', -56.8, -52, 0.16, 0.19, z, z + 0.13));
  [[-46, -36, 33.6, 36.4], [-8, 1, 33.6, 36.4], [6, 17, 33.6, 36.4], [-48.4, -46, -30, -12], [-48.4, -46, -6, 8],
    [-21.5, -18.5, -30, -22], [-21.5, -18.5, -18, -8], [-21.5, -18.5, -4, 7], [-9, 8, 5, 9], [13, 18, 2, 8], [2, 15, -14.4, -12.4]]
    .forEach(([x1, x2, z1, z2]) => small('green', x1, x2, 0.12, 0.5, z1, z2));

  // детская площадка: оранжевая «восьмёрка»-мостик, цветное покрытие, шахматы
  const flat = (color, x, z, r, y) => {
    const material = basic();
    themed.push((theme) => material.color.set(COLORS[theme][color]));
    add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 32), material)).position.set(x, y, z);
  };
  [['blue', -3.4, -24, 3.2], ['blue', 4.4, -4.8, 3.4], ['blue', -10, -3, 3], ['orange', -10, -9.5, 2], ['blue', -19, -41, 3.4], ['orange', -17.5, -38, 1.6]]
    .forEach(([color, x, z, r], i) => flat(color, x, z, r, 0.2 + i * 0.012));
  const bridge = new THREE.CatmullRomCurve3([[-8, -25], [-12, -21.5], [-10.5, -16.5], [-6, -12], [-0.5, -9], [1, -4.5], [-3, -0.8], [-7.2, -4], [-6, -8.5], [-4, -14], [-3.8, -20]]
    .map(([x, z], i) => new THREE.Vector3(x, 1.3 + Math.sin(i / 10 * Math.PI) * 1.1, z)), true);
  const steps = 90;
  range(0, steps - 1, 1).forEach((i) => {
    const p = bridge.getPointAt(i / steps);
    small('orange', p.x - 0.95, p.x + 0.95, p.y - 0.2, p.y, p.z - 0.95, p.z + 0.95);
    if (i % 9 === 0) small('black', p.x - 0.1, p.x + 0.1, 0.1, p.y - 0.2, p.z - 0.1, p.z + 0.1);
  });
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) small((i + j) % 2 ? 'black' : 'sand', -15.6 + i * 0.45, -15.15 + i * 0.45, 0.13, 0.17, -45 + j * 0.45, -44.55 + j * 0.45);
  for (let i = 0; i < 8; i++) [[0, 'sand'], [1, 'sand'], [6, 'black'], [7, 'black']].forEach(([j, color]) => {
    const x = -15.38 + i * 0.45, z = -44.78 + j * 0.45;
    small(color, x - 0.1, x + 0.1, 0.17, j % 7 ? 0.6 : 0.9, z - 0.1, z + 0.1);
  });
  // красная ограда двора
  range(-44, -17, 0.6).forEach((z) => small('red', 0.4, 0.55, 0.1, 1.9, z, z + 0.3));
  range(0.5, 17, 0.6).forEach((x) => small('red', x, x + 0.3, 0.1, 1.9, -15.1, -14.95));

  // белые зонты кафе вдоль улицы
  const cloth = basic();
  themed.push((theme) => cloth.color.set(COLORS[theme].umbrella));
  const spots = [-37, -32.5, -28, 6, 10.5, 15];
  const umbrellas = add(new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 0.8, 8), cloth, spots.length));
  spots.forEach((x, i) => {
    umbrellas.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 2.9, 31.8));
    small('black', x - 0.05, x + 0.05, 0.1, 2.6, 31.75, 31.85);
  });

  addYard({ themed, basic, add }, {
    benches: [[-16, -28, 0], [-16, -14, 0], [-16, -2, 0], [10, -10, Math.PI / 2], [10, 1, Math.PI / 2]],
    lamps: [[-15, -33], [-15, -20], [-15, -8], [-13, 4], [8, -9], [14, -2], [-46, 34], [-26, 35], [4, 35], [18, 35], [-47, -20], [-47, 0]],
    pergolas: [],
    conifers: [[-45, 11], [-41.5, 11], [18, 33], [3.4, 33]],
    shrubs: [[-20, -29], [-20, -24], [-20, -16], [-20, -10], [-20, -2], [-20, 4], [-7, 7], [-3, 7], [1, 7], [5, 7], [15, 4], [16, 7], [-8, -20.5], [-3, -4.8], [5, -13.4], [11, -13.4], [-42, 35], [-38, 35], [-5, 35], [8, 35], [13, 35]],
    trees: [[-20, -26.5], [-20, -20], [-20, -13], [-20, 1], [-8, -21], [-3, -5], [-5, 7], [3, 7], [15.5, 5], [-44, 35], [-37, 35], [-6, 35], [0, 35], [7, 35], [15, 35], [-47, -26], [-47, -16], [-47, -3], [-47, 5], [41.5, -8], [41.5, 2], [41.5, 12], [41.5, 22]],
  });

  const model = finish();
  model.body.scale.setScalar(SCALE);
  return model;
}
