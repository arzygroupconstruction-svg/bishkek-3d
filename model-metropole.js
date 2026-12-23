// 3D-модель ЖК MÉTROPOLE (три блока) по эскизному проекту и рендерам.
// Локальные оси: +z — ул. Герцена (запад), -x — север. Начало координат между блоками 1 и 2.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import { seeded, sheet, pane, createKit, addYard } from './model-kit.js';

const BASE = 9.2;               // два торговых этажа с карнизом
const FIRST = 9.6;
const FLOOR = 3.3;

const COLORS = {
  day: {
    brick: '#44454b', bricks: ['#36373d', '#55565c', '#3d3e44', '#4d4a4a'], white: '#e8e7e3', joint: '#d2d1cc', pier: '#262a35',
    gold: '#c3a262', glass: ['#8ea5ba', '#9db3c5', '#7e95aa'], frame: '#1f2026', rail: '#2e2f35', slab: '#f1efe9',
    roof: '#4d5058', led: '#efe0bd', sign: '#8d6c38', arch: '#7f93a8', ground: '#85868a', play: '#c9886a', pool: '#5b95c4',
    wood: '#b98a5a', green: '#6f8a5c',
  },
  night: {
    brick: '#20212a', bricks: ['#181922', '#2b2c36', '#1d1e27', '#292530'], white: '#9598a6', joint: '#838694', pier: '#11131b',
    gold: '#ffd58a', glass: ['#fff1d0', '#ffe2a8', '#f6f7ff'], frame: '#2b251d', rail: '#121318', slab: '#c7cad3',
    roof: '#1f222b', led: '#ffd99a', sign: '#ffe2a8', arch: '#1a2030', ground: '#2a2c34', play: '#4a2f2a', pool: '#203a58',
    wood: '#4d3825', green: '#223026',
  },
};

const range = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

// описания фасадов. u — метры слева направо для зрителя.
function frontNorth(top) { // западный фасад с надписью ARZY: белые полосы под золотой «лестницей»
  const reach = (u) => (u < 6.4 ? 25.3 : u < 12.8 ? 42 : u < 19.1 ? 58.9 : top);
  return {
    width: 28.8,
    white: [[20.5, 15.2, 8.3, top]],
    stripes: [4, 7.1, 10.3, 13.4, 16.6, 19.8].map((u) => [u, BASE, reach(u)]),
    piers: [4, 10.3, 16.6].map((u) => [u, reach(u)]).concat([[0.25, BASE], [28.55, BASE]]),
    windows: [2.3, 5.5, 8.7, 11.8, 15, 18.2, 22.1, 24.6, 27.4],
    steps: [[1.1, BASE], [1.1, 25.3], [6.4, 25.3], [6.4, 42], [12.8, 42], [12.8, 58.9], [19.1, 58.9], [19.1, top]],
    bays: [[4.1, 9.5, 49.2, 55.8], [13.5, 15.9, 62.4, 69], [0.9, 3.3, 32.4, 35.7], [20.6, 28.8, BASE, 15.2]],
    logo: { u: 23.6, h: 69.9, title: 'ARZY', note: 'GROUP DEVELOPMENT', size: 1.9 },
    arches: [22.3, 25.6],
  };
}

function frontSouth(top) { // западный фасад с надписью MÉTROPOLE: белый «уступ» сверху
  return {
    width: 28.8,
    white: [[0, 28.6, 8.2, top], [8.2, 45.5, 6.4, top], [14.6, 58.9, 7.2, top]],
    stripes: [],
    piers: [2.2, 5.5, 8.8, 12, 15.4, 18.8, 23.2, 26.4].map((u) => [u, BASE]),
    windows: [3.8, 7.1, 10.3, 13.6, 17, 20.9, 24.8, 27.5],
    steps: [[0, 28.6], [8.2, 28.6], [8.2, 45.5], [14.6, 45.5], [14.6, 58.9], [21.8, 58.9], [21.8, top]],
    bays: [[9.3, 14.5, 29.6, 39.2], [24.9, 27.7, 49.2, 59], [21.6, 24.3, 16.2, 22.8]],
    logo: { u: 8.8, h: 69.7, title: 'MÉTROPOLE', note: 'ЖИЛОЙ КОМПЛЕКС', size: 1.75 },
    arches: [3.4, 6.9, 10.4, 13.9, 17.4],
  };
}

function frontEast(top) { // западный фасад блока 3
  return {
    width: 21,
    white: [[0, 45.6, 7, top]],
    stripes: [[10.5, BASE, 29], [13.8, BASE, 45.6], [17.1, BASE, 45.6]],
    piers: [2.2, 7, 10.5, 17.1, 20.6].map((u) => [u, BASE]),
    windows: [1.6, 4.6, 8.7, 12.2, 15.5, 19],
    steps: [[9.6, BASE], [9.6, 29], [12.6, 29], [12.6, 45.6], [7, 45.6], [7, top]],
    bays: [[2.6, 6.4, 19.5, 29.2], [13.8, 17, 45.6, 52.3]],
    arches: [1.8, 4.9],
  };
}

function side(width, whiteFrom, top, logo) {
  return {
    width,
    white: whiteFrom ? [[0, whiteFrom, width, top]] : [],
    stripes: [],
    piers: [0.25, width * 0.35, width * 0.65, width - 0.25].map((u) => [u, BASE]),
    windows: [1.8, width * 0.22, width * 0.5 - 1, width * 0.5 + 1, width * 0.78, width - 1.8],
    steps: [],
    bays: [[width * 0.5 - 2.1, width * 0.5 + 2.1, BASE + 3.7, top - 7]],
    logo,
    arches: whiteFrom ? [width * 0.22, width * 0.5, width * 0.78] : [],
  };
}

function paint(theme, spec, floors, seed) {
  const c = COLORS[theme];
  const night = theme === 'night';
  const roof = FIRST + floors * FLOOR;
  const top = roof + 3;
  const { width } = spec;
  return sheet(width, -1, top, (rect, text) => {
    const rnd = seeded(seed);
    rect(0, -1, width, top + 1, c.brick);
    for (let h = 0; h < top - 0.2; h += 0.36) {
      for (let u = -rnd() * 0.6; u < width; u += 0.9) {
        if (rnd() < 0.55) rect(u, h, 0.7, 0.26, c.bricks[Math.floor(rnd() * c.bricks.length)]);
      }
    }
    spec.white.forEach(([u, from, w, to]) => {
      rect(u, from, w, to - from, c.white);
      for (let h = from + FLOOR; h < to; h += FLOOR) rect(u, h, w, 0.05, c.joint);
      for (let x = u + 1.6; x < u + w; x += 1.6) rect(x, from, 0.04, to - from, c.joint);
    });
    spec.stripes.forEach(([u, from, to]) => rect(u - 0.55, from, 1.1, to - from, c.white));

    range(FIRST, roof - FLOOR, FLOOR).forEach((level) => spec.windows.forEach((u) => {
      pane(rect, c, night, rnd, u - 0.78, level + 0.45, 1.56, 2.45);
    }));
    // торговые этажи
    for (let u = 0.9; u < width - 2; u += 3.25) {
      pane(rect, c, night, rnd, u + 0.3, 0.2, 2.2, 3.9, 0.95);
      pane(rect, c, night, rnd, u + 0.3, 5.4, 2.2, 2.8, 0.8);
    }
    for (let u = 0.4; u < width; u += 3.25) rect(u - 0.3, 0, 0.6, BASE - 0.3, c.pier);
    rect(0, BASE - 0.15, width, 0.3, c.gold);

    // белый венец с арками
    spec.arches.forEach((u) => {
      rect(u - 0.75, roof - 0.2, 1.5, 1.9, c.arch);
      for (let i = 0; i < 6; i++) {
        const half = 0.75 * Math.sqrt(1 - (i / 6) ** 2);
        rect(u - half, roof + 1.7 + i * 0.125, half * 2, 0.14, c.arch);
      }
    });
    spec.steps.slice(1).forEach(([u2, h2], i) => {
      const [u1, h1] = spec.steps[i];
      rect(Math.min(u1, u2) - 0.14, Math.min(h1, h2) - 0.14, Math.abs(u2 - u1) + 0.28, Math.abs(h2 - h1) + 0.28, c.gold);
    });
    if (spec.logo) {
      const { u, h, title, note, size } = spec.logo;
      text(title, u, h, size, c.sign);
      text(note, u, h - size * 0.72, size * 0.24, c.sign);
    }
  });
}

export function buildMetropole() {
  const kit = createKit(COLORS);
  const { basic, themed, add, block, face, line, finish } = kit;
  let seed = 3100;

  function tower(cx, cz, w, d, floors, specs) {
    const roof = FIRST + floors * FLOOR;
    const top = roof + 3;
    const hw = w / 2, hd = d / 2;
    // как метры фасада переводятся в оси модели, и куда «наружу»
    const sides = {
      west: { turn: 0, at: (u, out) => [cx - hw + u, cz + hd + out], shade: 0.97 },
      east: { turn: Math.PI, at: (u, out) => [cx + hw - u, cz - hd - out], shade: 0.9 },
      north: { turn: -Math.PI / 2, at: (u, out) => [cx - hw - out, cz - hd + u], shade: 0.87 },
      south: { turn: Math.PI / 2, at: (u, out) => [cx + hw + out, cz + hd - u], shade: 1 },
    };

    Object.entries(specs).forEach(([name, spec]) => {
      const { turn, at, shade } = sides[name];
      const number = seed += 17;
      const [x, z] = at(spec.width / 2, 0);
      face((t) => paint(t, spec, floors, number), spec.width, -1, top, x, z, turn, shade);
      const box = (color, u1, u2, h1, h2, from, to) => {
        const [ax, az] = at(u1, from);
        const [bx, bz] = at(u2, to);
        block(color, Math.min(ax, bx), Math.max(ax, bx), h1, h2, Math.min(az, bz), Math.max(az, bz));
      };
      spec.stripes.forEach(([u, from, to]) => box('white', u - 0.28, u + 0.28, from, to, 0, 0.3));
      spec.piers.forEach(([u, from]) => box('pier', u - 0.2, u + 0.2, from, top + 0.3, 0, 0.26));
      // выступающие балконы с белыми плитами
      spec.bays.forEach(([u1, u2, h1, h2]) => {
        const glass = (t) => sheet(u2 - u1, h1, h2, (rect) => {
          const c = COLORS[t];
          const rnd = seeded(number + Math.round(u1 * 10));
          rect(0, h1, u2 - u1, h2 - h1, c.frame);
          for (let h = h1; h < h2 - 1; h += FLOOR) {
            for (let u = 0.15; u < u2 - u1 - 0.9; u += 1.25) pane(rect, c, t === 'night', rnd, u, h + 0.35, 1.05, Math.min(2.6, h2 - h - 0.45), 0.8);
          }
        });
        box('frame', u1, u2, h1, h2, 0, 0.75);
        const [fx, fz] = at((u1 + u2) / 2, 0.77);
        face(glass, u2 - u1, h1, h2, fx, fz, turn, shade);
        for (let h = h1; h <= h2 + 0.1; h += FLOOR) box('slab', u1 - 0.15, u2 + 0.15, h - 0.16, h + 0.14, 0, 0.95);
      });
      // золотые «лестницы» светятся ночью
      spec.steps.slice(1).forEach(([u2, h2], i) => {
        const [u1, h1] = spec.steps[i];
        const [ax, az] = at(u1, 0.34);
        const [bx, bz] = at(u2, 0.34);
        line((ax + bx) / 2, (h1 + h2) / 2, (az + bz) / 2, Math.abs(bx - ax) + 0.14, Math.abs(h2 - h1) + 0.14, Math.abs(bz - az) + 0.14);
      });
    });

    // карниз над торговыми этажами, белый парапет и тёмная вальма
    block('slab', cx - hw - 0.4, cx + hw + 0.4, BASE - 0.1, BASE + 0.25, cz - hd - 0.4, cz + hd + 0.4);
    [[0, hd + 0.45, w + 0.9, 0.1], [0, -hd - 0.45, w + 0.9, 0.1], [hw + 0.45, 0, 0.1, d + 0.9], [-hw - 0.45, 0, 0.1, d + 0.9]]
      .forEach(([px, pz, sx, sz]) => line(cx + px, BASE + 0.05, cz + pz, sx, 0.1, sz));
    block('roof', cx - hw, cx + hw, roof + 0.4, roof + 0.7, cz - hd, cz + hd);
    [[-hw, hw, -hd, -hd + 0.4], [-hw, hw, hd - 0.4, hd], [-hw, -hw + 0.4, -hd, hd], [hw - 0.4, hw, -hd, hd]]
      .forEach(([x1, x2, z1, z2]) => block('slab', cx + x1, cx + x2, top - 0.35, top, cz + z1, cz + z2));
    const roofing = basic();
    themed.push((theme) => roofing.color.set(COLORS[theme].roof).multiplyScalar(1.2));
    const hip = add(new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1, true).rotateY(Math.PI / 4), roofing));
    hip.scale.set(w - 1.4, 2, d - 1.4);
    hip.position.set(cx, roof + 1.7, cz);
  }

  const high = FIRST + 18 * FLOOR + 3;
  const low = FIRST + 15 * FLOOR + 3;
  // блок 2 (северный) и блок 1 (южный) вдоль Герцена
  tower(-21, 0, 28.8, 21, 18, {
    west: frontNorth(high), east: frontSouth(high), north: side(21, 0, high), south: side(21, 19.1, high),
  });
  tower(21, 0, 28.8, 21, 18, {
    west: frontSouth(high), east: frontNorth(high), north: side(21, 19.1, high, { u: 10.5, h: 69.4, title: 'MÉTROPOLE', note: 'ЖИЛОЙ КОМПЛЕКС', size: 1.6 }), south: side(21, 0, high),
  });
  // блок 3, в глубине двора
  tower(-24, -39, 21, 21, 15, {
    west: frontEast(low),
    east: frontEast(low),
    north: side(21, 22.5, low, { u: 10.5, h: 59.6, title: 'MÉTROPOLE', note: 'ЖИЛОЙ КОМПЛЕКС', size: 1.6 }),
    south: side(21, 0, low),
  });

  // стилобат между башнями с входными порталами
  block('brick', -6.6, 6.6, -1, BASE - 0.4, -9.5, 9.5);
  block('slab', -6.6, 6.6, BASE - 0.4, BASE, -10.3, 10.3);
  [-5, -1.5, 2, 5].forEach((x) => block('green', x - 1.2, x + 1.2, BASE, BASE + 1.1, -8, 8));
  [[0, 9.52], [Math.PI, -9.52]].forEach(([turn, z]) => face((t) => sheet(13.2, -1, BASE - 0.4, (rect) => {
    const c = COLORS[t];
    const rnd = seeded(3999);
    rect(0, -1, 13.2, BASE + 1, c.brick);
    [1, 7.2].forEach((u) => {
      rect(u - 0.3, 0, 5.6, 6.2, c.gold);
      pane(rect, c, t === 'night', rnd, u, 0.15, 5, 5.6, 1);
      rect(u + 2.4, 0.15, 0.12, 5.6, c.frame);
    });
  }), 13.2, -1, BASE - 0.4, 0, z, turn, 0.95));
  line(0, BASE - 0.2, 10.35, 13.2, 0.1, 0.1);

  // двор: проезды, детская площадка с навесами
  block('ground', -35.5, 35.5, -1, 0.12, -52, -10.5);
  block('play', -2, 27, 0.12, 0.24, -44, -25);
  block('pool', 8, 26, 0.24, 0.3, -37, -34.5);
  [[4, -40, 7, 'pool'], [12, -41.5, 5, 'wood'], [20, -39.5, 6, 'green']]
    .forEach(([px, pz, size, color]) => block(color, px - size / 2, px + size / 2, 0.3, 0.4, pz - size / 4, pz + size / 4));
  for (let x = 9; x <= 24.1; x += 3) {
    [-33.8, -28.8].forEach((z) => block('pier', x - 0.1, x + 0.1, 0.2, 3.2, z - 0.1, z + 0.1));
    block('wood', x - 1.2, x + 1.2, 3.2, 3.4, -34.2, -28.4);
  }

  // двор: плитка, скамьи, фонари, зелень
  addYard({ themed, basic, add }, {
    pavers: [[-34, -3, -50, -12, 0.14]],
    benches: [[-31, -15, Math.PI / 2], [-22, -15, Math.PI / 2], [-13, -15, Math.PI / 2], [-31, -47, -Math.PI / 2], [-20, -47, -Math.PI / 2], [-9, -47, -Math.PI / 2]],
    lamps: [[-33, -14], [-23, -14], [-13, -14], [-4, -14], [-33, -30], [-33, -46], [-18, -49], [-4, -49], [30, -14], [30, -48]],
    pergolas: [[-20, -33, 3], [-10, -27, 2.6]],
    conifers: [[-34, -22], [-34, -38], [30, -22], [33, -46], [-2, -50]],
    shrubs: [[-30, -22], [-28, -36], [-14, -20], [-6, -22], [-24, -44], [-14, -44], [29, -26], [31, -40], [-4, -36], [-16, -14], [-26, -26], [-8, -44]],
    trees: [[-30, -50], [-12, -50], [29, -12], [34, -30]],
  });

  return finish({ width: 200, height: 175, lift: 34, back: 62 });
}
