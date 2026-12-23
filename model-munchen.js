// 3D-модель дома München по рендерам и генплану: три секции, цоколь, рамы и подсветка.
// Координаты модели в метрах: x на восток, y вверх, z на юг. Главный фасад смотрит на запад.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import { seeded, sheet, glowTexture } from './model-kit.js';

const W = 21.5;          // ширина дома (запад — восток)
const L = 48.5;          // длина вдоль улицы Абдрахманова
const PLINTH = 7.2;      // двухэтажный цоколь
const FLOOR = 3.15;      // жилой этаж
const ROOF = 47;

// секции: u — расстояние от северного торца
const SECTIONS = [
  { key: 'grey', from: 0, to: 20.9, top: ROOF, columns: [2.3, 5.5, 8.9, 12.3, 15.6, 18.9], bands: [2, 5, 8] },
  { key: 'white', from: 20.9, to: 32.9, top: 48.5, columns: [22.1, 25.4, 28.7, 31.9], bands: [3, 6, 9] },
  { key: 'red', from: 32.9, to: L, top: ROOF, columns: [35.4, 38.8, 42.2, 45.6], bands: [2, 5, 8] },
];

const COLORS = {
  day: {
    grey: '#8d8f92', white: '#efeeeb', red: '#833835', plinth: '#772f2e', frame: '#f8f7f4', cornice: '#6f2b2a',
    column: '#484d55', glass: ['#74879b', '#8395a8', '#66788c'], mullion: '#3b4049', roof: '#6d7177', sign: '#8a6a3c',
    led: '#f3ece0', rail: '#9fb2c4',
  },
  night: {
    grey: '#32333a', white: '#b4b8c3', red: '#4d2530', plinth: '#46222b', frame: '#d9dbe2', cornice: '#3f1e26',
    column: '#1d1f27', glass: ['#fff1d0', '#ffe2a8', '#f6f7ff'], mullion: '#4a3d2c', roof: '#23262e', sign: '#ffd9a0',
    led: '#ffdfa8', rail: '#8d9ab0',
  },
};

function window_(rect, c, night, rnd, u, h, w, height) {
  const lit = !night || rnd() < 0.72;
  const color = lit ? c.glass[Math.floor(rnd() * c.glass.length)] : '#2b3345';
  rect(u - w / 2, h, w, height, color);
  rect(u - 0.04, h, 0.08, height, c.mullion);
  rect(u - w / 2, h + height * 0.68, w, 0.07, c.mullion);
}

// жилые этажи одной колонкой окон
function column(rect, c, night, rnd, u, width) {
  rect(u - width / 2 - 0.12, PLINTH, width + 0.24, 12 * FLOOR + 1.5, c.column);
  for (let f = 0; f < 12; f++) window_(rect, c, night, rnd, u, PLINTH + f * FLOOR + 0.55, width, 2.25);
  for (let i = 0; i < 6; i++) rect(u - width / 2 + i * width / 6, PLINTH + 12 * FLOOR + 0.25, width / 12, 1.1, '#6b7079');
}

function longFace(section, theme, side) {
  const c = COLORS[theme];
  const night = theme === 'night';
  const length = section.to - section.from;
  return sheet(length, PLINTH, section.top, (rect, text) => {
    const rnd = seeded(section.from * 97 + side * 7919 + 11);
    // на восточном фасаде секция видна зеркально
    const local = (u) => (side ? section.to - u : u - section.from);
    rect(0, PLINTH, length, section.top - PLINTH, c[section.key]);
    section.columns.forEach((u) => column(rect, c, night, rnd, local(u), 1.6));
    section.bands.forEach((floor) => rect(0, PLINTH + floor * FLOOR - 0.15, length, 0.3, c.frame));
    if (section.key === 'white' && !side) {
      text('MÜNCHEN', length / 2, 47.45, 1.25, night ? '#6a4a22' : c.sign);
      text('ТУРАК ЖАЙ КОМПЛЕКСИ', length / 2, 46.4, 0.42, night ? '#6a4a22' : c.sign);
    }
  });
}

function endFace(theme, south) {
  const c = COLORS[theme];
  const night = theme === 'night';
  const top = south ? ROOF : 48.5;
  return sheet(W, PLINTH, top, (rect, text) => {
    const rnd = seeded(south ? 5077 : 3181);
    rect(0, PLINTH, W, top - PLINTH, south ? c.red : c.white);
    if (!south) [4.3, 17.2].forEach((u) => {
      for (let f = 0; f < 12; f++) window_(rect, c, night, rnd, u, PLINTH + f * FLOOR + 0.55, 1.4, 2.25);
    });
    [9.1, 12.4].forEach((u) => column(rect, c, night, rnd, u, 1.45));
    if (south) [2, 5, 8].forEach((floor) => rect(0, PLINTH + floor * FLOOR - 0.15, W, 0.3, c.frame));
    const logo = night ? (south ? c.sign : '#5a4020') : (south ? c.frame : c.sign);
    text('ARZY', south ? 2.9 : W - 2.9, top - 1.6, 1.5, logo);
    text('GROUP CONSTRUCTION', south ? 2.9 : W - 2.9, top - 2.75, 0.34, logo);
  });
}

function plinthFace(theme, length, piers, seed, signs) {
  const c = COLORS[theme];
  return sheet(length, -2, PLINTH, (rect, text) => {
    const rnd = seeded(seed);
    rect(0, -2, length, PLINTH + 2, c.plinth);
    for (let i = 0; i < piers.length - 1; i++) {
      const from = piers[i] + 0.7;
      const width = piers[i + 1] - piers[i] - 1.4;
      [[0.25, 3.1], [4.3, 2.4]].forEach(([h, height]) => {
        rect(from, h, width, height, c.glass[Math.floor(rnd() * 2)]);
        for (let u = from + 1.1; u < from + width - 0.4; u += 1.1) rect(u, h, 0.08, height, c.mullion);
      });
      rect(from, 3.35, width, 0.95, '#17161a');
      if (signs && signs[i]) text(signs[i], from + width / 2, 3.82, 0.55, '#f2e6cf');
      if (signs && signs[i] === 'ПАРКИНГ') rect(from, 0, width, 3.35, '#0b0b0d');
    }
  });
}

export function buildMunchen() {
  const group = new THREE.Group();
  const themed = [];    // функции, которые перекрашивают части модели
  const basic = (options) => new THREE.MeshBasicMaterial(options);

  // сплошные материалы по названию цвета
  const solids = {};
  const solid = (name) => {
    if (!solids[name]) {
      const material = basic();
      solids[name] = material;
      themed.push((theme) => material.color.set(COLORS[theme][name]));
    }
    return solids[name];
  };
  // грани одной детали освещены по-разному, иначе объём не читается
  const shaded = (name) => [0.82, 0.92, 1.06, 0.6, 0.9, 1].map((k) => {
    const material = basic();
    themed.push((theme) => material.color.set(COLORS[theme][name]).multiplyScalar(k));
    return material;
  });

  const shades = {};
  // u — вдоль дома от северного торца, x — поперёк (запад отрицательный)
  const block = (name, x, width, u, length, h, height) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), (shades[name] ||= shaded(name)));
    mesh.position.set(x + width / 2, h + height / 2, -L / 2 + u + length / 2);
    group.add(mesh);
    return mesh;
  };

  const face = (textureFor, width, bottom, top, x, z, turn, shade) => {
    const material = basic();
    const cache = {};
    themed.push((theme) => {
      material.map = cache[theme] ||= textureFor(theme);
      material.color.setScalar(theme === 'night' ? 0.4 + shade * 0.6 : shade);
      material.needsUpdate = true;
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, top - bottom), material);
    mesh.position.set(x, (top + bottom) / 2, z);
    mesh.rotation.y = turn;
    group.add(mesh);
  };

  // стены секций
  SECTIONS.forEach((s) => {
    const length = s.to - s.from;
    const z = -L / 2 + s.from + length / 2;
    face((t) => longFace(s, t, 0), length, PLINTH, s.top, -W / 2, z, -Math.PI / 2, 1);
    face((t) => longFace(s, t, 1), length, PLINTH, s.top, W / 2, z, Math.PI / 2, 0.82);
    block('roof', -W / 2 + 0.05, W - 0.1, s.from, length, s.top - 0.35, 0.3);
  });
  face((t) => endFace(t, false), W, PLINTH, 48.5, 0, -L / 2, Math.PI, 0.88);
  face((t) => endFace(t, true), W, PLINTH, ROOF, 0, L / 2, 0, 0.93);

  // белая секция выше крыши соседей: боковые стенки парапета
  [20.9, 32.6].forEach((u) => block('white', -W / 2, W, u, 0.3, ROOF, 1.5));

  // цоколь выступает на 30 см
  const piers = [0.5, 8.9, 13.7, 20.7, 27, 33.3, 39.2, 47.9];
  const P = 0.3;
  face((t) => plinthFace(t, L + P * 2, piers, 41, ['ПАРКИНГ', 'RESTAURANT', '', 'RESTAURANT', 'CAFE', '', 'CAFE']),
    L + P * 2, -2, PLINTH, -W / 2 - P, 0, -Math.PI / 2, 1);
  face((t) => plinthFace(t, L + P * 2, piers, 43), L + P * 2, -2, PLINTH, W / 2 + P, 0, Math.PI / 2, 0.82);
  face((t) => plinthFace(t, W + P * 2, [0, 8, 14.1, W + P * 2], 47), W + P * 2, -2, PLINTH, 0, -L / 2 - P, Math.PI, 0.88);
  face((t) => plinthFace(t, W + P * 2, [0, 8, 14.1, W + P * 2], 53), W + P * 2, -2, PLINTH, 0, L / 2 + P, 0, 0.93);
  block('plinth', -W / 2 - P, W + P * 2, -P, L + P * 2, PLINTH - 0.1, 0.2);

  // белая рама серой секции с просветом над крышей
  const F = 0.5;
  [-W / 2 - F, W / 2].forEach((x) => {
    block('frame', x, F, 0, 1.3, PLINTH, 50.5 - PLINTH);
    block('frame', x, F, 19.8, 1.1, PLINTH, 50.5 - PLINTH);
    block('frame', x, F, 0, 20.9, 49.3, 1.2);
    [7.2, 13.9].forEach((u) => block('grey', x, F, u - 0.55, 1.1, PLINTH, 49.3 - PLINTH));
  });
  [0, 19.8].forEach((u) => block('frame', -W / 2, W, u, 1.1, 49.3, 1.2));

  // бордовые пилоны и карниз
  [-W / 2 - F, W / 2].forEach((x) => {
    [32.9, 40.0, 47.5].forEach((u) => block('red', x, F, u, 1, PLINTH, 48.4 - PLINTH));
    [36.6, 43.4].forEach((u) => block('red', x + 0.2, F - 0.2, u, 0.8, PLINTH, 48.4 - PLINTH));
  });
  [-W / 2 - 0.8, W / 2].forEach((x) => block('cornice', x, 0.8, 32.9, L - 32.9 + 0.8, 48.4, 1.1));
  [32.9, L - 0.3].forEach((u) => block('cornice', -W / 2, W, u, u > 40 ? 1.1 : 0.6, 48.4, 1.1));

  // горизонтальные пояса рам
  const bandAt = (floor) => PLINTH + floor * FLOOR - 0.16;
  SECTIONS.forEach((s) => s.bands.forEach((floor) => {
    [-W / 2 - 0.65, W / 2].forEach((x) => block(s.key === 'red' ? 'cornice' : 'frame', x, 0.65, s.from, s.to - s.from, bandAt(floor), 0.32));
  }));
  [2, 5, 8].forEach((floor) => block('cornice', -W / 2 - 0.65, W + 1.3, L, 0.65, bandAt(floor), 0.32));

  // балконы на торцах: плита и стеклянное ограждение
  const rail = basic({ transparent: true, opacity: 0.45, depthWrite: false });
  themed.push((theme) => rail.color.set(COLORS[theme].rail));
  [[-0.9, [6.4, 15.1], 'white'], [L, [5.9, 15.3], 'cornice']].forEach(([u, places, name]) => {
    places.forEach((place) => {
      for (let f = 0; f < 12; f++) {
        const h = PLINTH + f * FLOOR + 0.35;
        block(name, -W / 2 + place - 0.8, 1.6, u, 0.9, h, 0.18);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 0.06), rail);
        glass.position.set(-W / 2 + place, h + 0.65, -L / 2 + u + (u < 0 ? 0.03 : 0.87));
        group.add(glass);
      }
    });
  });

  // настоящий рельеф окон: рамы, подоконники и козырьки над витринами торчат из стены,
  // поэтому при взгляде сбоку и на прогулке окна читаются как окна, а не как рисунок
  {
    const WIN_W = 1.6, WIN_H = 2.25, JAMB = 0.09, DEPTH = 0.16;
    const cells = [];                  // середина окна: u вдоль дома, высота низа
    SECTIONS.forEach((s) => s.columns.forEach((u) => {
      for (let f = 0; f < 12; f++) cells.push([u, PLINTH + f * FLOOR + 0.55]);
    }));
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const dummy = new THREE.Object3D();
    [[-1, 1], [1, 0.82]].forEach(([side, shade]) => {
      const material = basic();
      themed.push((theme) => material.color.set(COLORS[theme].frame).multiplyScalar(theme === 'night' ? 0.55 * shade + 0.1 : shade));
      const parts = cells.length * 4;
      const mesh = new THREE.InstancedMesh(unit, material, parts);
      let i = 0;
      const put = (u, h, sx, sy, sz, dx, dy) => {
        // sx — вдоль дома, sy — высота, sz — вынос от стены
        dummy.position.set(side * (W / 2 + sz / 2 - 0.02), h + dy, -L / 2 + u + dx);
        dummy.scale.set(sz, sy, sx);
        dummy.updateMatrix();
        mesh.setMatrixAt(i++, dummy.matrix);
      };
      cells.forEach(([u, h]) => {
        put(u, h, JAMB, WIN_H, DEPTH, -WIN_W / 2 + JAMB / 2, WIN_H / 2);   // левая стойка
        put(u, h, JAMB, WIN_H, DEPTH, WIN_W / 2 - JAMB / 2, WIN_H / 2);    // правая стойка
        put(u, h, WIN_W, 0.1, DEPTH, 0, WIN_H - 0.05);                      // перемычка
        put(u, h, WIN_W + 0.3, 0.1, DEPTH + 0.22, 0, -0.05);                // подоконник
      });
      group.add(mesh);
    });

    // козырёк над витринами первого этажа: тёмная плита с белой кромкой
    const awning = new THREE.BoxGeometry(1, 0.22, 1);
    for (let k = 0; k < piers.length - 1; k++) {
      const width = piers[k + 1] - piers[k] - 1.4;
      [-1, 1].forEach((side) => {
        const mesh = new THREE.Mesh(awning, solid('cornice'));
        mesh.scale.set(0.9, 1, width);
        mesh.position.set(side * (W / 2 + P + 0.45), 4.5, -L / 2 + piers[k] + 0.7 + width / 2);
        group.add(mesh);
      });
    }
    // парапет по краю плоской крыши
    SECTIONS.forEach((s) => {
      const length = s.to - s.from;
      [-1, 1].forEach((side) => block('roof', side * (W / 2 - 0.15) - 0.15, 0.3, s.from, length, s.top - 0.05, 0.6));
    });
  }

  // светодиодные линии и свечение вокруг них
  const led = basic();
  const bloom = basic({ transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
  const nightOnly = [];
  themed.push((theme) => {
    led.color.set(COLORS[theme].led);
    bloom.color.set(COLORS.night.led);
    nightOnly.forEach((mesh) => { mesh.visible = theme === 'night'; });
  });
  const line = (x, u, h, sx, sy, sz) => {
    [[0, led], [0.75, bloom]].forEach(([grow, material]) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx + grow, sy + grow, sz + grow), material);
      mesh.position.set(x, h, -L / 2 + u);
      nightOnly.push(mesh);
      group.add(mesh);
    });
  };
  [-1, 1].forEach((side) => {
    const x = side * (W / 2 + 0.72);
    line(x, L / 2, PLINTH + 0.1, 0.12, 0.14, L + 1);
    SECTIONS.forEach((s) => s.bands.forEach((floor) => line(x, (s.from + s.to) / 2, bandAt(floor), 0.1, 0.1, s.to - s.from)));
    line(x, 32.9, (PLINTH + 48.4) / 2, 0.1, 48.4 - PLINTH, 0.1);          // стык белой и бордовой секций
    line(x, 0, 25.2, 0.1, 50.5, 0.1);                                    // северные углы
    line(x, L + 0.3, 24.2, 0.1, 48.4, 0.1);                              // южные углы
    line(x, (32.9 + L) / 2, 49.5, 0.1, 0.1, L - 32.9 + 1);               // карниз
    line(x, 10.45, 50.5, 0.1, 0.1, 20.9);                                // верх белой рамы
  });
  [2, 5, 8].forEach((floor) => line(0, L + 0.7, bandAt(floor), W + 1.3, 0.1, 0.1));
  line(0, L + 0.8, 49.5, W + 1.6, 0.1, 0.1);
  line(0, -0.05, 50.5, W + 1, 0.1, 0.1);

  // ореол позади дома: плоскость всегда повёрнута к камере
  const halo = basic({ map: glowTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(105, 125), halo);
  aura.position.set(0, 24, 0);
  themed.push((theme) => {
    halo.blending = theme === 'night' ? THREE.AdditiveBlending : THREE.NormalBlending;
    halo.opacity = theme === 'night' ? 0.5 : 0.3;
    halo.needsUpdate = true;
  });

  const root = new THREE.Group();
  root.add(group, aura);

  return {
    object: root,
    body: group, // без ореола: по нему проверяется нажатие
    setTheme(theme) { themed.forEach((apply) => apply(theme)); },
    setWalk(on) { aura.visible = !on; },
    // bearing карты в градусах, heading — поворот самого дома
    update(bearing, heading) {
      group.rotation.y = heading * Math.PI / 180;
      aura.rotation.y = -bearing * Math.PI / 180;
    },
  };
}
