// 3D-модель NEON (ул. Байтик Баатыра): две башни по 21 этажу на трёхэтажном стилобате.
// План, оси и двор — по эскизному проекту (ГП-02, АР-04, АР-06), фасады и высоты — по рендерам.
// Оси модели: -x — к ул. Байтик Баатыра (запад), +x — к пер. Кошевого, +z — юг.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import { seeded, sheet, createKit, addYard } from './model-kit.js';

const PODIUM = 17.4;               // высота стилобата снята с фасадного рендера
const FLOOR = 3.3;
const ROOF = PODIUM + 19 * FLOOR;  // 3–21 этажи
const TOP = ROOF + 4;              // открытый венец
const WEST = -15.9, EAST = 15.9, FRONT = -5.5; // FRONT — стена башен за галереей
const BUMP = 1.6;                  // выступ торцов

const COLORS = {
  day: {
    teal: '#1f7f8c', tealDark: '#135560', tealLight: '#36a3ae', glass: ['#8fa9b8', '#a9bcc6', '#6f8b9c', '#c6bfae'], shade: '#2f3f4d', frame: '#1d272e',
    shop: ['#d9cbb0', '#b9c4c6', '#a6b4ba', '#cdb893'], roof: '#3f4348', unit: '#5f7080', paving: '#b7b4ae', road: '#7a7c82', stripe: '#eceae0', green: '#638548',
    blue: '#5aa7cc', red: '#cf5340', yellow: '#e2bd55', wood: '#a9744a', court: '#4f9fa3', umbrella: '#f6f4ee', lamp: '#d8f3dc', led: '#c4efe0', sign: '#f7fbfb', bike: '#bf4a3a',
  },
  night: {
    teal: '#1c5a78', tealDark: '#0f3148', tealLight: '#2a7f98', glass: ['#ffe3ae', '#ffd694', '#fff0cf', '#ffe9c0'], shade: '#1a2536', frame: '#10161d',
    shop: ['#ffe6b8', '#ffd9a0', '#fff0d2', '#f3d3a2'], roof: '#1a1e25', unit: '#2b3440', paving: '#2b2d34', road: '#1f2128', stripe: '#777772', green: '#1f2c22',
    blue: '#234a63', red: '#5c2a26', yellow: '#5d4d28', wood: '#46311f', court: '#21484d', umbrella: '#8b8a84', lamp: '#d9ffe6', led: '#9ff5dc', sign: '#f2ffff', bike: '#4c2320',
  },
};

const range = (from, to, step) => Array.from({ length: Math.floor((to - from) / step + 0.001) + 1 }, (_, i) => from + i * step);

export function buildNeon() {
  const kit = createKit(COLORS);
  const { themed, basic, add, block, small, face, line, finish } = kit;
  let seed = 5200;

  const sides = (x1, x2, z1, z2) => ({
    east: { turn: Math.PI / 2, width: z2 - z1, at: (u, out) => [x2 + out, z2 - u], shade: 1 },
    west: { turn: -Math.PI / 2, width: z2 - z1, at: (u, out) => [x1 - out, z1 + u], shade: 0.92 },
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

  // стекло жилых этажей: ночью горит часть окон
  const homeWall = (theme, width, bottom, bays, belt, number, share) => sheet(width, bottom, ROOF, (rect) => {
    const c = COLORS[theme], night = theme === 'night', rnd = seeded(number), bay = width / bays;
    rect(0, bottom, width, ROOF - bottom, c.tealDark);
    for (let i = 0; i < bays; i++) range(bottom, ROOF - FLOOR, FLOOR).forEach((h) => {
      const u = i * bay + 0.5, w = bay - 1;
      rect(u - 0.06, h, w + 0.12, FLOOR, c.frame);
      rect(u, h + 0.35, w, FLOOR - 0.45, !night || rnd() < share ? c.glass[Math.floor(rnd() * 4)] : c.shade);
      if (rnd() < 0.45) rect(u, h + 0.35, w * (0.3 + rnd() * 0.4), FLOOR - 0.45, c.shade + '77');
    });
    if (belt) {
      rect(0, belt, width, FLOOR, c.teal);
      range(0.5, width - 3, 3.2).forEach((u) => rect(u, belt + 0.5, 2.7, FLOOR - 1, c.glass[Math.floor(rnd() * 4)]));
    }
  });

  // пилоны, которые у «пояса» скругляются к стене; на них светильники
  function piers(side, bays, bottom, belt, top, thin) {
    const { width } = side;
    const bay = width / bays;
    const parts = [[bottom, belt], [belt + FLOOR, top]];
    parts.forEach(([from, to], upper) => {
      for (let i = 0; i <= bays; i++) {
        const u = i * bay, half = i === 0 || i === bays ? 0.62 : thin;
        const u1 = u - half, u2 = u + half;
        const low = upper ? from + 1.3 : from, high = upper ? to : to - 1.3;
        boxAt(side, 'teal', u1, u2, low, high, 0, 0.9);
        const [a, b] = upper ? [from, low] : [to, high];
        boxAt(side, 'teal', u1, u2, Math.min((a + b) / 2, b), Math.max((a + b) / 2, b), 0, 0.68);
        boxAt(side, 'teal', u1, u2, Math.min(a, (a + b) / 2), Math.max(a, (a + b) / 2), 0, 0.36);
        range(low + 2.4, high - 2, FLOOR * 3).forEach((h) => boxAt(side, 'lamp', u - 0.13, u + 0.13, h, h + 0.55, 0.9, 1.06));
      }
    });
    boxAt(side, 'tealLight', -0.3, width + 0.3, belt - 0.12, belt + 0.18, 0, 0.5);
    boxAt(side, 'tealLight', -0.3, width + 0.3, belt + FLOOR - 0.18, belt + FLOOR + 0.12, 0, 0.5);
    edge(side, belt + 0.05, 0.6, 0.07);
  }

  function tower(z1, z2, belt) {
    const all = sides(FRONT, EAST, z1, z2);
    Object.entries(all).forEach(([name, side]) => {
      const { width, turn, shade, at } = side;
      const long = name === 'east' || name === 'west';
      const number = seed += 17;
      const bays = long ? 9 : 7;
      const [x, z] = at(width / 2, 0);
      face((t) => homeWall(t, width, PODIUM, bays, long ? belt : 0, number, 0.62), width, PODIUM, ROOF, x, z, turn, shade);
      if (long) piers(side, 9, PODIUM, belt, TOP, 0.42);
      else {
        // торец: выступ с частыми пилонами, по краям тёмные полосы остекления
        const from = (width - 13.4) / 2, y1 = PODIUM - 0.6, y2 = ROOF + 1.2;
        boxAt(side, 'tealDark', from, from + 13.4, y1, y2, 0, BUMP);
        const bump = { ...side, width: 13.4, at: (u, out) => side.at(from + u, BUMP + out) };
        const [bx, bz] = bump.at(6.7, 0.03);
        face((t) => homeWall(t, 13.4, PODIUM, 6, 0, number + 5, 0.4), 13.4, PODIUM, ROOF, bx, bz, turn, shade * 0.96);
        piers(bump, 6, y1, belt, y2, 0.5);
        boxAt(bump, 'teal', 0, 13.4, belt, belt + FLOOR, 0, 0.3);
        [0, width].forEach((u) => boxAt(side, 'teal', u - 0.62, u + 0.62, PODIUM, TOP, 0, 0.9));
        range(from, width - from, 13.4 / 6).forEach((u) => boxAt(side, 'teal', u - 0.4, u + 0.4, ROOF, TOP, 0, 0.7));
      }
      boxAt(side, 'tealLight', -0.9, width + 0.9, TOP - 0.9, TOP, -0.35, 0.95);
      boxAt(side, 'tealDark', 0, width, ROOF - 0.2, ROOF + 0.7, -0.25, 0.25);
      edge(side, TOP + 0.04, 0.9, 0.08);
    });
    small('roof', FRONT, EAST, ROOF, ROOF + 0.3, z1, z2);
    const zc = (z1 + z2) / 2;
    [[1, 1.6, -11, -6], [9, 9.6, -7, -4.5], [1, 1.6, 6, 11], [9, 9.6, 5, 7.5], [4.4, 5, -1.5, 1.5], [1.6, 8, -11.6, -11], [1.6, 8, 11, 11.6]]
      .forEach(([x1, x2, a, b]) => small('unit', x1, x2, ROOF + 0.3, ROOF + 2.4, zc + a, zc + b));
    return all;
  }

  const north = tower(-35.7, -6.1, PODIUM + 6 * FLOOR);
  const south = tower(6.1, 35.7, PODIUM + 3 * FLOOR);

  // стилобат: три высоких этажа витрин
  const shopWall = (theme, width, bays, number) => sheet(width, 0, PODIUM, (rect) => {
    const c = COLORS[theme], rnd = seeded(number), bay = width / bays;
    rect(0, 0, width, PODIUM, c.frame);
    for (let i = 0; i < bays; i++) [0.2, 6.1, 11.6].forEach((h, floor) => range(0, 3, 1).forEach((k) => {
      const w = (bay - 1.1) / 4, u = i * bay + 0.55 + k * w;
      rect(u + 0.05, h, w - 0.1, [5.4, 5, 5][floor], c.shop[Math.floor(rnd() * 4)]);
      rect(u + 0.05, h, w - 0.1, 1.5 + rnd(), c.shade + '66');
    }));
  });
  block('tealDark', WEST, EAST, -1, PODIUM - 0.4, -35.7, 35.7);
  Object.entries(sides(WEST, EAST, -35.7, 35.7)).forEach(([name, side]) => {
    const { width, turn, shade } = side;
    const bays = width > 40 ? 10 : 5;
    const [x, z] = side.at(width / 2, 0.04);
    face((t) => shopWall(t, width, bays, 300 + width + name.length), width, 0, PODIUM, x, z, turn, shade);
    range(0, bays, 1).forEach((i) => {
      const u = i * width / bays, half = i === 0 || i === bays ? 0.9 : 0.42;
      boxAt(side, 'teal', u - half, u + half, -1, PODIUM, 0, 0.9);
      boxAt(side, 'lamp', u - 0.22, u + 0.22, 0.15, 0.4, 0.9, 1.2);
    });
    boxAt(side, 'tealLight', -0.9, width + 0.9, PODIUM - 0.8, PODIUM + 0.5, -0.3, 0.95);
    edge(side, PODIUM - 0.9, 0.95, 0.09);
  });
  small('roof', WEST, FRONT, PODIUM - 0.4, PODIUM - 0.2, -35.7, 35.7);
  small('roof', FRONT, EAST, PODIUM - 0.4, PODIUM - 0.2, -6.1, 6.1);
  small('green', WEST + 0.4, WEST + 2, PODIUM - 0.2, PODIUM + 1.1, -34.8, 34.8);

  // логотип ARZY на венцах: южная башня — к улице, северная — во двор
  const sign = (side, u) => {
    const [x, z] = side.at(u, 1);
    face((t) => sheet(7.4, 0, 3.4, (rect, text) => {
      rect(0, 0, 7.4, 3.4, COLORS[t].teal);
      text('ARZY', 3.7, 2, 2.3, COLORS[t].sign);
    }), 7.4, TOP - 3.5, TOP - 0.1, x, z, side.turn, 1);
  };
  sign(south.west, 25.2);
  sign(north.east, 25.2);

  // участок по генплану
  small('paving', -23, EAST, 0, 0.14, -40, 39.5);
  small('road', 24.6, 43.4, 0, 0.13, -40, 39.5);
  [[-36.4, -20.4], [-17.2, 21.6], [24.6, 35.4]].forEach(([z1, z2]) => small('green', EAST + 1, 24.6, 0, 0.45, z1, z2));
  [[-20.4, -17.2], [21.6, 24.6], [-40, -36.4], [35.4, 39.5]].forEach(([z1, z2]) => small('paving', EAST, 24.6, 0, 0.14, z1, z2));
  small('bike', -22.4, -20.8, 0.14, 0.17, -40, 39.5);
  // площадка между двором и переулком
  small('paving', 31.6, 43, 0.1, 0.24, -32, 36);
  small('green', 43, 44, 0, 0.5, -30, 35);
  const flat = (color, x, z, r, y, stretch = 1) => {
    const material = basic();
    themed.push((theme) => material.color.set(COLORS[theme][color]));
    const disc = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 32), material));
    disc.position.set(x, y, z);
    disc.scale.z = stretch;
  };
  [['blue', 37.6, -4, 4.6, 1.4], ['blue', 36.4, 5, 4.2, 1.3], ['blue', 38.4, 12, 3.9, 1.2], ['red', 38.6, -5, 2.6, 1.3], ['blue', 38.8, -5, 1.6, 1.2], ['red', 36.4, 6, 2.4, 1],
    ['blue', 36.2, 6.3, 1.5, 1], ['yellow', 34.6, 0.6, 1.8, 1.4], ['yellow', 39.6, 13, 1.7, 1], ['red', 36.6, 12.2, 1.2, 1]].forEach(([c, x, z, r, s], i) => flat(c, x, z, r, 0.24 + i * 0.01, s));
  // спортплощадка и беседки
  small('court', 33, 42, 0.24, 0.3, 18.6, 34.6);
  [[33.2, 41.8, 18.8, 18.95], [33.2, 41.8, 34.25, 34.4], [33.2, 33.35, 18.8, 34.4], [41.65, 41.8, 18.8, 34.4], [33.2, 41.8, 26.5, 26.65]].forEach(([x1, x2, z1, z2]) => small('stripe', x1, x2, 0.3, 0.32, z1, z2));
  [[18.8, 22.4], [30.8, 34.4]].forEach(([z1, z2]) => small('red', 35.6, 39.4, 0.3, 0.33, z1, z2));
  range(-13.4, -10, 3.4).forEach((z) => {
    [[34, z], [38.4, z], [34, z + 2.6], [38.4, z + 2.6]].forEach(([x, pz]) => small('frame', x, x + 0.16, 0.2, 2.8, pz, pz + 0.16));
    small('wood', 33.8, 38.8, 2.8, 3, z - 0.2, z + 2.9);
  });
  // въезд в подземный паркинг
  small('road', 34, 42, 0.24, 0.28, -31, -17);
  small('tealDark', 33.7, 34, 0.2, 1.4, -31, -17);
  small('tealDark', 42, 42.3, 0.2, 1.4, -31, -17);
  small('teal', 33.7, 42.3, 2.9, 3.4, -21, -16.6);
  small('tealDark', 33.7, 42.3, 0.2, 2.9, -17, -16.6);

  // белые зонты кафе вдоль улицы
  const cloth = basic();
  themed.push((theme) => cloth.color.set(COLORS[theme].umbrella));
  const spots = range(-30, 30, 8.6);
  const umbrellas = add(new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 0.8, 8), cloth, spots.length));
  spots.forEach((z, i) => {
    umbrellas.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-18.8, 2.9, z));
    small('frame', -18.85, -18.75, 0.1, 2.6, z - 0.05, z + 0.05);
  });

  addYard({ themed, basic, add }, {
    benches: [[31, -8, 0], [31, 2, 0], [31, 12, 0], [31, 24, 0]],
    lamps: [[24.2, -33], [24.2, -14], [24.2, 0], [24.2, 14], [24.2, 32], [32.4, -13.6], [32.4, 16.8], [-20.2, -34], [-20.2, -12], [-20.2, 12], [-20.2, 34]],
    pergolas: [],
    conifers: [[18.2, -34], [18.2, 34], [43.5, 16], [43.5, -14]],
    shrubs: [[18.4, -30], [18.4, -24], [18.4, -13], [18.4, -4], [18.4, 6], [18.4, 16], [18.4, 27], [22.6, -28], [22.6, -9], [22.6, 9], [22.6, 18], [22.6, 29], [-20, -25], [-20, -4], [-20, 5], [-20, 22]],
    trees: [[20.6, -32], [20.6, -26], [20.6, -14], [20.6, -7], [20.6, 0], [20.6, 7], [20.6, 14], [20.6, 19.6], [20.6, 28], [20.6, 33],
      [43.5, -28], [43.5, -21], [43.5, -8], [43.5, 0], [43.5, 8], [43.5, 24], [43.5, 32]],
  });

  return finish();
}
