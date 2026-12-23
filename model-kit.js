// Общие инструменты 3D-моделей: холсты фасадов, свечение, повторяемая «случайность».
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

export const PX = 20; // точек текстуры на метр

export function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = s * 48271 % 2147483647) / 2147483647;
}

// холст фасада: координаты задаются в метрах (u слева направо, h от земли)
export function sheet(width, bottom, top, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * PX);
  canvas.height = Math.round((top - bottom) * PX);
  const ctx = canvas.getContext('2d');
  const rect = (u, h, w, height, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(u * PX, (top - h - height) * PX, w * PX, height * PX);
  };
  const text = (value, u, h, size, color, align = 'center') => {
    ctx.fillStyle = color;
    ctx.font = `700 ${size * PX}px "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, u * PX, (top - h) * PX);
  };
  draw(rect, text);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// окно с переплётом; ночью часть окон горит
export function pane(rect, c, night, rnd, u, h, w, height, share = 0.68) {
  const lit = !night || rnd() < share;
  rect(u - 0.1, h - 0.1, w + 0.2, height + 0.2, c.frame);
  rect(u, h, w, height, lit ? c.glass[Math.floor(rnd() * c.glass.length)] : '#252d3f');
  rect(u + w * 0.55, h, 0.09, height, c.frame);
  rect(u, h + height * 0.24, w, 0.09, c.frame);
}

// настенный светильник «вверх-вниз»
export function sconce(rect, color, u, h) {
  [[0.14, 0.5], [0.34, 0.95], [0.56, 1.45]].forEach(([w, reach], i) => {
    const tint = color + ['cc', '66', '33'][i];
    rect(u - w / 2, h, w, reach, tint);
    rect(u - w / 2, h - reach, w, reach, tint);
  });
}

export function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255,190,110,0.9)');
  gradient.addColorStop(0.45, 'rgba(255,178,92,0.38)');
  gradient.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Заготовка модели: коробки, фасады, светящиеся линии и ореол. COLORS = { day: {...}, night: {...} }.
export function createKit(COLORS) {
  const group = new THREE.Group();
  const themed = [];    // функции, которые перекрашивают части модели
  const basic = (options) => new THREE.MeshBasicMaterial(options);
  const add = (mesh) => { group.add(mesh); return mesh; };

  // грани деталей освещены по-разному, иначе объём не читается
  const shades = {};
  const shaded = (name) => (shades[name] ||= [0.82, 0.92, 1.1, 0.6, 0.9, 1].map((k) => {
    const material = basic();
    themed.push((theme) => material.color.set(COLORS[theme][name]).multiplyScalar(k));
    return material;
  }));

  // деталь по границам: x1..x2, высота y1..y2, z1..z2
  const block = (name, x1, x2, y1, y2, z1, z2) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1), shaded(name));
    mesh.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    return add(mesh);
  };

  // плоский фасад с нарисованной текстурой
  const face = (textureFor, width, bottom, top, x, z, turn, shade) => {
    const material = basic();
    const cache = {};
    themed.push((theme) => {
      material.map = cache[theme] ||= textureFor(theme);
      material.color.setScalar(theme === 'night' ? 0.45 + shade * 0.55 : shade);
      material.needsUpdate = true;
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, top - bottom), material);
    mesh.position.set(x, (top + bottom) / 2, z);
    mesh.rotation.y = turn;
    return add(mesh);
  };

  // светодиодные линии и их свечение (только ночью)
  const led = basic();
  const bloom = basic({ transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false });
  const nightOnly = [];
  themed.push((theme) => {
    led.color.set(COLORS[theme].led);
    bloom.color.set(COLORS.night.led);
    nightOnly.forEach((mesh) => { mesh.visible = theme === 'night'; });
  });
  const line = (x, y, z, sx, sy, sz) => {
    [[0, led], [0.7, bloom]].forEach(([grow, material]) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx + grow, sy + grow, sz + grow), material);
      mesh.position.set(x, y, z);
      nightOnly.push(mesh);
      add(mesh);
    });
  };

  // много мелких коробок (пилястры, разметка, ограды) рисуются пачкой — по одному объекту на цвет
  const batches = {};
  const small = (name, x1, x2, y1, y2, z1, z2) => (batches[name] ||= []).push([x1, x2, y1, y2, z1, z2]);
  const flush = () => {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const dummy = new THREE.Object3D();
    Object.entries(batches).forEach(([name, list]) => {
      const mesh = add(new THREE.InstancedMesh(cube, shaded(name), list.length));
      list.forEach(([x1, x2, y1, y2, z1, z2], i) => {
        dummy.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
        dummy.scale.set(x2 - x1, y2 - y1, z2 - z1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
    });
  };

  // ореол всегда повёрнут к камере и стоит за домом
  function finish({ width, height, lift, back }) {
    flush();
    const halo = basic({ map: glowTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(width, height), halo);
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
      setWalk(on) { aura.visible = !on; }, // на прогулке ореол за домом не нужен
      // bearing карты в градусах, heading — поворот самого дома
      update(bearing, heading) {
        const b = bearing * Math.PI / 180;
        group.rotation.y = heading * Math.PI / 180;
        aura.rotation.y = -b;
        aura.position.set(Math.sin(b) * back, lift, -Math.cos(b) * back);
      },
    };
  }

  return { themed, basic, add, block, small, face, line, finish };
}

// Обстановка двора: плитка, скамьи под навесами, фонари, перголы, деревья со стволами, хвойные и кусты.
// Ничего не зависит от палитры дома — свои цвета на день и ночь.
const YARD = {
  day: { wood: '#a9744a', roofWood: '#c4664a', pole: '#3b3d43', lamp: '#fff1cf', trunk: '#6b4a30', crown: '#557a41', conifer: '#436a3a', shrub: '#6f9456', tile: 0.95 },
  night: { wood: '#46311f', roofWood: '#4b2c28', pole: '#15161b', lamp: '#ffd99a', trunk: '#2a1d14', crown: '#1c3124', conifer: '#17281d', shrub: '#223a29', tile: 0.26 },
};

export function addYard({ themed, basic, add }, spec) {
  const dummy = new THREE.Object3D();
  const material = (key, k = 1) => {
    const m = basic();
    themed.push((theme) => m.color.set(YARD[theme][key]).multiplyScalar(k));
    return m;
  };
  const instances = (geometry, mat, list, place) => {
    if (!list || !list.length) return;
    const mesh = add(new THREE.InstancedMesh(geometry, mat, list.length));
    list.forEach((item, i) => {
      place(dummy, item, i);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
  };
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const box = (dummy_, x1, x2, y1, y2, z1, z2) => {
    dummy_.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    dummy_.scale.set(x2 - x1, y2 - y1, z2 - z1);
    dummy_.rotation.set(0, 0, 0);
  };

  // плитка двух тонов серого
  if (spec.pavers && spec.pavers.length) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const t = canvas.getContext('2d');
    const rnd = seeded(5);
    t.fillStyle = '#bdbdbd'; t.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
      const shade = 150 + Math.floor(rnd() * 70);
      t.fillStyle = `rgb(${shade},${shade},${shade + 4})`;
      t.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14);
    }
    spec.pavers.forEach(([x1, x2, z1, z2, y]) => {
      const map = new THREE.CanvasTexture(canvas);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set((x2 - x1) / 3, (z2 - z1) / 3);
      map.colorSpace = THREE.SRGBColorSpace;
      const m = basic({ map });
      themed.push((theme) => m.color.setScalar(YARD[theme].tile));
      const plane = add(new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2), m));
      plane.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    });
  }

  // скамьи: [x, z, поворот] — сиденье, спинка и навес на двух стойках
  const benchSeat = material('wood'), benchRoof = material('roofWood'), pole = material('pole');
  const parts = [];
  (spec.benches || []).forEach(([x, z, turn = 0]) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    const at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
    [[-0.3, 0.3, 0.17, 0.55, -0.95, 0.95, benchSeat], [0.25, 0.4, 0.55, 1.0, -0.95, 0.95, benchSeat],
      [-0.3, -0.22, 0.17, 2.3, -0.95, -0.85, pole], [-0.3, -0.22, 0.17, 2.3, 0.85, 0.95, pole],
      [-0.9, 0.65, 2.3, 2.42, -1.05, 1.05, benchRoof]].forEach(([a, b, y1, y2, c1, c2, mat]) => {
      const [px, pz] = at((a + b) / 2, (c1 + c2) / 2);
      parts.push([px, pz, b - a, y2 - y1, c2 - c1, (y1 + y2) / 2, turn, mat]);
    });
  });
  [benchSeat, benchRoof, pole].forEach((mat) => {
    instances(cube, mat, parts.filter((p) => p[7] === mat), (d, [px, pz, sx, sy, sz, py, turn]) => {
      d.position.set(px, py, pz);
      d.scale.set(sx, sy, sz);
      d.rotation.set(0, turn, 0);
    });
  });

  // фонари
  const lamps = spec.lamps || [];
  instances(cube, pole, lamps, (d, [x, z]) => { box(d, x - 0.06, x + 0.06, 0.17, 3.6, z - 0.06, z + 0.06); });
  if (lamps.length) {
    const head = material('lamp');
    const glow = basic({ transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    themed.push((theme) => { glow.color.set(YARD.night.lamp); glow.visible = theme === 'night'; });
    instances(new THREE.SphereGeometry(0.22, 10, 8), head, lamps, (d, [x, z]) => { d.position.set(x, 3.75, z); d.scale.setScalar(1); d.rotation.set(0, 0, 0); });
    instances(new THREE.SphereGeometry(1.2, 10, 8), glow, lamps, (d, [x, z]) => { d.position.set(x, 3.75, z); d.scale.setScalar(1); d.rotation.set(0, 0, 0); });
  }

  // круглые перголы: [x, z, радиус]
  (spec.pergolas || []).forEach(([x, z, r]) => {
    [r, r * 0.55].forEach((rad) => {
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(rad, 0.11, 8, 36), benchRoof));
      ring.position.set(x, 3, z);
      ring.rotation.x = Math.PI / 2;
    });
    const posts = [];
    for (let k = 0; k < 8; k++) posts.push([x + Math.cos(k * Math.PI / 4) * r, z + Math.sin(k * Math.PI / 4) * r]);
    instances(cube, benchSeat, posts, (d, [px, pz]) => { box(d, px - 0.07, px + 0.07, 0.17, 3, pz - 0.07, pz + 0.07); });
  });

  // деревья: [x, z] — ствол и ещё одна крона; хвойные и кусты
  const trees = spec.trees || [];
  const rnd2 = seeded(303);
  instances(new THREE.CylinderGeometry(0.18, 0.28, 1, 7), material('trunk'), trees, (d, [x, z]) => {
    const h = 1.8 + rnd2() * 0.8;
    d.position.set(x, 0.15 + h / 2, z); d.scale.set(1, h, 1); d.rotation.set(0, 0, 0);
  });
  instances(new THREE.IcosahedronGeometry(1, 1), material('crown'), trees, (d, [x, z]) => {
    const size = 1.5 + rnd2() * 0.9;
    d.position.set(x, 1.6 + size, z); d.scale.set(size, size * 1.1, size); d.rotation.set(0, 0, 0);
  });
  instances(new THREE.ConeGeometry(1, 1, 9), material('conifer'), spec.conifers, (d, [x, z]) => {
    const h = 3.6 + rnd2() * 3, w = 0.9 + rnd2() * 0.7;
    d.position.set(x, 0.3 + h / 2, z); d.scale.set(w, h, w); d.rotation.set(0, 0, 0);
  });
  instances(new THREE.IcosahedronGeometry(1, 1), material('shrub'), spec.shrubs, (d, [x, z]) => {
    const r = 0.35 + rnd2() * 0.55;
    d.position.set(x, 0.3 + r * 0.6, z); d.scale.set(r * 1.3, r, r * 1.3); d.rotation.set(0, 0, 0);
  });
}
