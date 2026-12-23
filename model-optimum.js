// 3D-модель жилого дома OPTIMUM по рендерам проекта.
// Локальные оси: +z — фасад на проспект, +x — сторона с въездом в паркинг, -x — детская площадка.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import { seeded, sheet, pane, sconce, createKit, addYard } from './model-kit.js';

const W = 29;                   // фасад на проспект и дворовый
const D = 20.5;                 // боковые фасады
const HX = W / 2, HZ = D / 2;
const BASE = 7.6;               // два торговых этажа
const FLOOR = 3.3;
const LEVELS = Array.from({ length: 10 }, (_, i) => BASE + i * FLOOR); // 3–12 этажи
const SPLIT = BASE + 6 * FLOOR; // ниже кирпич, выше тёмный металл
const ROOF = 40.6;
const TOP = 43;
const COLUMNS = [2.45, 5.67, 9.21, 12.65, 16.19, 19.57, 23.22, 26.44]; // середины окон главного фасада
const BAY_Z = 3.35;             // остеклённый выступ на боковых фасадах

const COLORS = {
  day: {
    brick: '#a3928a', bricks: ['#8c7a72', '#b7a69c', '#98847b', '#c2b3a8'], metal: '#585d68', seam: '#474b55', band: '#9297a0',
    base: '#3b393b', copper: '#a07a55', glass: ['#8ea5ba', '#9db3c5', '#7e95aa'], frame: '#202126', rail: '#2e2f35',
    roof: '#767a82', led: '#efe0bd', sconce: '#f0d3a0', brand: '#f4f1ea', sign: '#f6ecd4', play: '#b5654f', wood: '#b98a5a', ground: '#96979a',
  },
  night: {
    brick: '#4d3f3a', bricks: ['#40332f', '#5c4a43', '#483a36', '#66544b'], metal: '#282b37', seam: '#1d1f29', band: '#6c6672',
    base: '#19181c', copper: '#73492e', glass: ['#fff1d0', '#ffe2a8', '#ffd58f'], frame: '#2a241d', rail: '#121318',
    roof: '#242730', led: '#ffdfa8', sconce: '#ffd190', brand: '#ffeecb', sign: '#ffe6ae', play: '#4a2a26', wood: '#4d3825', ground: '#2a2c34',
  },
};

// общая отделка стены: тёмный цоколь, кирпич, металл наверху
function wall(theme, seed, width, details) {
  const c = COLORS[theme];
  return sheet(width, -1, TOP, (rect, text) => {
    const rnd = seeded(seed);
    rect(0, -1, width, BASE + 1, c.base);
    rect(0, BASE, width, SPLIT - BASE, c.brick);
    for (let h = BASE; h < SPLIT - 0.15; h += 0.22) {
      for (let u = -rnd() * 0.5; u < width; u += 0.55) {
        if (rnd() < 0.6) rect(u, h, 0.45, 0.16, c.bricks[Math.floor(rnd() * c.bricks.length)]);
      }
    }
    rect(0, SPLIT, width, TOP - SPLIT, c.metal);
    for (let u = 1.2; u < width; u += 1.2) rect(u, SPLIT, 0.05, TOP - SPLIT, c.seam);
    rect(0, SPLIT - 0.15, width, 0.3, c.band);
    rect(0, BASE - 0.3, width, 0.5, c.seam);
    details(rect, text, c, theme === 'night', rnd);
  });
}

function streetFacade(theme) {
  return wall(theme, 1201, W, (rect, text, c, night, rnd) => {
    LEVELS.forEach((level) => COLUMNS.forEach((u) => pane(rect, c, night, rnd, u - 0.72, level + 0.75, 1.44, 1.9)));
    [9.3, 19.7].forEach((u) => { // решётки у парапета
      rect(u - 0.75, 40.8, 1.5, 2.2, c.frame);
      for (let h = 41; h < 43; h += 0.3) rect(u - 0.75, h, 1.5, 0.08, c.band);
    });
    [0.95, 7.4, 14.4, 21.4, 27.95].forEach((u) => [10.8, 20.8, 30.8, 39.8].forEach((h) => sconce(rect, c.sconce, u, h)));

    // торговые этажи: медные пилястры, витрины, вывески
    [0.55, 7.05, 10.9, 14.4, 17.9, 21.75, 28.45].forEach((u) => {
      rect(u - 0.3, 0, 0.6, BASE - 0.4, c.copper);
      sconce(rect, c.sconce, u, 1.6);
    });
    pane(rect, c, night, rnd, 1.6, 4.1, 4.8, 2.5, 0.9);
    pane(rect, c, night, rnd, 22.6, 4.1, 4.8, 2.5, 0.9);
    [3.2, 4.8, 24.2, 25.8].forEach((u) => rect(u, 4.1, 0.09, 2.5, c.frame));
    [9.0, 12.65, 16.15, 19.8].forEach((u) => pane(rect, c, night, rnd, u - 0.75, 3.9, 1.5, 2.7, 0.9));
    [[1.6, 4.8], [7.7, 2.6], [11.5, 2.5], [15, 2.5], [18.55, 2.6], [22.6, 4.8]]
      .forEach(([u, w]) => pane(rect, c, night, rnd, u, 0.15, w, 2.65, 1));
    text('SUPERMARKET', 4, 3.45, 0.62, c.sign);
    text('RESTAURANT', 25, 3.45, 0.62, c.sign);
  });
}

// боковые фасады. u — от дворового угла к проспекту; у правого фасада картинка зеркальная.
function sideFacade(theme, mirrored) {
  const at = (u) => (mirrored ? D - u : u);
  return wall(theme, mirrored ? 1409 : 1307, D, (rect, text, c, night, rnd) => {
    const window = (u, level, w, height) => pane(rect, c, night, rnd, at(u) - w / 2, level, w, height);
    LEVELS.forEach((level) => {
      window(3.0, level + 0.2, 1.0, 2.9);
      [6.2, 9.4, 17.7].forEach((u) => window(u, level + 0.75, 1.3, 1.9));
    });
    [1.2, 4.6, 11.2, 19.3].forEach((u) => [15.8, 25.8, 35.8].forEach((h) => sconce(rect, c.sconce, at(u), h)));
    [1.2, 4.6, 8, 11.4, 16, 19.3].forEach((u) => sconce(rect, c.sconce, at(u), 1.6));
    [3.0, 6.2, 9.4, 13.6, 17.7].forEach((u) => {
      window(u, 4.2, 1.2, 2.2);
      window(u, 0.9, 1.2, 1.9);
    });
    text('ARZY', at(D - 2.9), 41.7, 1.35, c.brand);
    text('GROUP ARCHITECTS', at(D - 2.9), 40.75, 0.33, c.brand);
  });
}

function yardFacade(theme) {
  return wall(theme, 1511, W, (rect, text, c, night, rnd) => {
    LEVELS.forEach((level) => COLUMNS.forEach((u) => pane(rect, c, night, rnd, u - 0.72, level + 0.75, 1.44, 1.9)));
    [0.95, 7.4, 21.4, 27.95].forEach((u) => [15.8, 25.8, 35.8].forEach((h) => sconce(rect, c.sconce, u, h)));
    COLUMNS.forEach((u, i) => {
      pane(rect, c, night, rnd, u - 0.7, 4.2, 1.4, 2.2);
      if (i !== 3 && i !== 4) pane(rect, c, night, rnd, u - 0.7, 0.9, 1.4, 1.9);
    });
    pane(rect, c, night, rnd, 12.4, 0.1, 4.2, 2.9, 1);
  });
}

function bayFacade(theme) {
  const c = COLORS[theme];
  const night = theme === 'night';
  return sheet(3, BASE, ROOF + 1, (rect) => {
    const rnd = seeded(1613);
    rect(0, BASE, 3, ROOF + 1 - BASE, c.frame);
    LEVELS.forEach((level) => [0.14, 1.11, 2.08].forEach((u) => pane(rect, c, night, rnd, u, level + 0.3, 0.78, 2.75)));
  });
}

export function buildOptimum() {
  const { basic, themed, add, block, face, line, finish } = createKit(COLORS);

  face(streetFacade, W, -1, TOP, 0, HZ, 0, 0.97);
  face(yardFacade, W, -1, TOP, 0, -HZ, Math.PI, 0.88);
  face((t) => sideFacade(t, false), D, -1, TOP, -HX, 0, -Math.PI / 2, 0.86);
  face((t) => sideFacade(t, true), D, -1, TOP, HX, 0, Math.PI / 2, 1);

  // корзины кондиционеров
  LEVELS.forEach((level) => {
    [1, 3, 4, 6].forEach((i) => block('rail', COLUMNS[i] - HX - 0.8, COLUMNS[i] - HX + 0.8, level + 0.05, level + 0.7, HZ, HZ + 0.45));
    [2, 5].forEach((i) => block('rail', HX - COLUMNS[i] - 0.8, HX - COLUMNS[i] + 0.8, level + 0.05, level + 0.7, -HZ - 0.45, -HZ));
    [6.2, 9.4].forEach((u) => [-1, 1].forEach((side) => {
      const [x1, x2] = [side * HX, side * (HX + 0.45)].sort((a, b) => a - b);
      block('rail', x1, x2, level + 0.05, level + 0.7, u - HZ - 0.7, u - HZ + 0.7);
    }));
  });

  // остеклённые выступы на боковых фасадах
  [-1, 1].forEach((side) => {
    const out = (d) => [side * HX, side * (HX + d)].sort((a, b) => a - b);
    block('frame', ...out(0.7), BASE, ROOF + 1, BAY_Z - 1.5, BAY_Z + 1.5);
    face(bayFacade, 3, BASE, ROOF + 1, side * (HX + 0.72), BAY_Z, side * Math.PI / 2, side > 0 ? 1 : 0.86);
    LEVELS.forEach((level) => block('metal', ...out(0.85), level - 0.1, level + 0.12, BAY_Z - 1.6, BAY_Z + 1.6));
  });

  // крыша, парапет с повышенной серединой, выход на крышу и вентшахты
  block('roof', -HX, HX, ROOF, ROOF + 0.25, -HZ, HZ);
  [[-HX, HX, -HZ, -HZ + 0.4], [-HX, HX, HZ - 0.4, HZ], [-HX, -HX + 0.4, -HZ, HZ], [HX - 0.4, HX, -HZ, HZ]]
    .forEach(([x1, x2, z1, z2]) => block('metal', x1, x2, ROOF, TOP - 0.02, z1, z2));
  block('metal', -HX + 3.2, HX - 3.2, TOP, TOP + 1.2, HZ - 0.4, HZ + 0.02);
  block('metal', -6, 5, ROOF, 46, -HZ + 0.6, -HZ + 8);
  block('roof', -5.7, 4.7, 46, 46.2, -HZ + 0.9, -HZ + 7.7);
  [[-11, -6], [-10, 3], [-3.5, 2.5], [1, 4], [4.5, 0.5], [8, -5], [8.5, 4], [12, -1]]
    .forEach(([x, z]) => block('metal', x - 0.55, x + 0.55, ROOF, ROOF + 2.6, z - 0.4, z + 0.4));

  // подсветка: парапет, граница кирпича и металла, козырёк
  [-1, 1].forEach((side) => {
    line(0, TOP, side * HZ, W, 0.08, 0.08);
    line(side * HX, TOP, 0, 0.08, 0.08, D);
    line(0, SPLIT, side * (HZ + 0.1), W, 0.08, 0.08);
    line(side * (HX + 0.1), SPLIT, 0, 0.08, 0.08, D);
  });
  line(0, TOP + 1.2, HZ, W - 6.4, 0.08, 0.08);

  // козырёк над витринами и пергола вдоль проспекта
  block('metal', -8, 7.9, BASE - 0.45, BASE - 0.1, HZ, HZ + 1.5);
  line(-0.05, BASE - 0.5, HZ + 1.5, 15.9, 0.08, 0.08);
  for (let x = -9; x <= 7.01; x += 3.2) [HZ + 3.6, HZ + 5.4].forEach((z) => block('wood', x - 0.12, x + 0.12, -1, 3.2, z - 0.12, z + 0.12));
  for (let x = -9.2; x <= 7.2; x += 0.55) block('wood', x - 0.1, x + 0.1, 3.2, 3.36, HZ + 3.4, HZ + 5.6);

  // дворовый вход
  block('metal', -2.6, 2.6, 3.2, 3.5, -HZ - 2.2, -HZ);
  [-2.4, 2.4].forEach((x) => block('metal', x - 0.1, x + 0.1, -1, 3.2, -HZ - 2.1, -HZ - 1.9));
  line(0, 3.15, -HZ - 2.2, 5.2, 0.07, 0.07);

  // въезд в паркинг: низкий объём со скруглённым углом
  const outline = new THREE.Shape();
  outline.moveTo(HX, HZ);
  outline.lineTo(HX + 11, HZ);
  outline.lineTo(HX + 11, 0);
  outline.quadraticCurveTo(HX + 11, -5, HX, -5);
  const annex = new THREE.ExtrudeGeometry(outline, { depth: 6, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const annexRoof = basic();
  const annexWall = basic();
  themed.push((theme) => {
    annexRoof.color.set(COLORS[theme].roof);
    annexWall.color.set(COLORS[theme].base).multiplyScalar(1.15);
  });
  const parking = add(new THREE.Mesh(annex, [annexRoof, annexWall]));
  parking.position.y = -1;
  face((t) => sheet(10, -1, 5, (rect, text) => {
    const c = COLORS[t];
    rect(0, -1, 10, 6, c.base);
    rect(1.2, 0, 7.6, 3.2, '#0d0e11');
    text('ПАРКИНГ', 5, 4.1, 0.85, c.sign);
  }), 10, -1, 5, HX + 5.5, -HZ - 0.03, Math.PI, 0.9);

  // детская площадка
  block('play', -HX - 9.5, -HX - 2, -1, 0.2, -9, 3);
  [[-20.5, -5.5, 1.4, 2.2], [-18.5, -5.5, 1, 1.2], [-20, -1, 2, 0.8]]
    .forEach(([x, z, size, height]) => block('wood', x - size / 2, x + size / 2, 0.2, 0.2 + height, z - size / 2, z + size / 2));

  // двор: плитка, скамьи, фонари, зелень
  addYard({ themed, basic, add }, {
    pavers: [[-26, -14.6, -10, 10, 0.2]],
    benches: [[-15.5, 7, Math.PI / 2], [-22, 8, 0], [-15.5, -10.5, Math.PI / 2]],
    lamps: [[-26, 9], [-26, -10], [-15, 9.5], [-15, -11]],
    conifers: [[-27, -4], [-27, 4]],
    shrubs: [[-25, -9], [-25, 8], [-18, 9.5], [-22, -11], [-15.5, 4.5], [-27, 0]],
    trees: [[-21, 6]],
  });

  return finish({ width: 108, height: 112, lift: 21, back: 36 });
}
