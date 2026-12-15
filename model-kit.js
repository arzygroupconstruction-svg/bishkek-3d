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
