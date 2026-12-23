// «Прогулка»: камера опускается на уровень глаз, и можно ходить вокруг здания.
// Идти: W A S D или стрелки (Shift — быстрее), на телефоне — круг слева. Осматриваться: тянуть мышью или пальцем.
(function () {
  const EYE = 1.7;          // высота глаз, м
  const FOV = 70;           // угол обзора по вертикали, как у человека; у обычной карты 37°
  const DIST = 30;          // расстояние до «центра» карты — нужно только для расчёта камеры
  const WALK = 3.2, RUN = 8; // скорость, м/с
  const BODY = 0.5;         // «толщина» человека, м: ближе к стене не подойти
  const MIN_PITCH = 62, MAX_PITCH = 128; // 90° — взгляд ровно вперёд
  const MERC = 40075016.686;
  const MAP_FOV = 2 * Math.atan(1 / 3) * 180 / Math.PI; // угол обзора обычной карты, 36.87°

  const $ = (id) => document.getElementById(id);
  const map = () => window.map;
  const CITY_GROUND = () => window.CITY_LEVEL * 1.5; // как в app.js: высота ровного города

  let active = false;
  let o = null;          // объект, вокруг которого гуляем
  let x = 0, y = 0;      // где стоим: метры к востоку и северу от объекта
  let yaw = 0, pitch = 94; // куда смотрим
  let limit = 140;       // дальше от объекта не уходим
  let buildings = [];    // дома карты вокруг: через них не пройти
  let frame = 0, last = 0, dirty = true, hintTimer = 0;
  const keys = new Set();
  const joy = { x: 0, y: 0 };
  const touch = matchMedia('(pointer: coarse)').matches || window.innerWidth <= 700;

  const kxAt = (lat) => 111320 * Math.cos(lat * Math.PI / 180);
  const rad = (d) => d * Math.PI / 180;

  // ---------- камера ----------

  function groundAt(lng, lat) {
    const h = map().queryTerrainElevation([lng, lat]);
    return Number.isFinite(h) ? h : CITY_GROUND();
  }

  // Состояние карты для «глаза» в точке (px, py), смотрящего по yaw/pitch.
  // Центр карты держим на DIST метров впереди камеры; его высоту подбираем так, чтобы глаз был над землёй.
  function view(px, py, yw, pt, fov = FOV) {
    const lat = o.coords[1] + py / 110540;
    const lng = o.coords[0] + px / kxAt(o.coords[1]);
    const cos = Math.cos(rad(lat));
    const kx = 111320 * cos;
    const tr = map().transform;
    const toCenter = 0.5 / Math.tan(rad(fov) / 2) * tr.height;
    const P = rad(pt), B = rad(yw);
    const flat = DIST * Math.sin(P);
    return {
      center: [lng + Math.sin(B) * flat / kx, lat + Math.cos(B) * flat / 110540],
      zoom: Math.log2(toCenter * MERC * cos / (512 * DIST)),
      pitch: pt, bearing: yw,
      elevation: groundAt(lng, lat) + EYE - DIST * Math.cos(P),
    };
  }

  function apply() {
    map().jumpTo(view(x, y, yaw, pitch));
  }

  // пока гуляем, центр карты не должен «прилипать» к земле (иначе камера уедет)
  const keepFree = () => { if (active) map().setCenterClampedToGround(false); };

  // ---------- столкновения ----------

  const inside = (px, py, ring) => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };

  // дома из карты, которые стоят не на участке наших объектов (там рисует модель)
  function gatherBuildings() {
    const lng0 = o.coords[0], lat0 = o.coords[1], kx = kxAt(lat0);
    const hidden = window.OBJECTS.filter((p) => p.model).map((p) => window.siteRing(p, 6)); // участки с моделями
    const list = [];
    // дома по плану застройки и силуэты соседнего проекта
    const planned = [...window.PLAN_HOUSES.map(([, ring]) => ring), ...window.PLAN_SILHOUETTES.map(window.silhouetteRing)]
      .map((ring) => ({ geometry: { type: 'Polygon', coordinates: [ring] } }));
    for (const f of [...map().querySourceFeatures('omt', { sourceLayer: 'building' }), ...planned]) {
      const g = f.geometry;
      const polygons = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      for (const p of polygons) {
        const lngLat = p[0];
        const cx = lngLat.reduce((s, c) => s + c[0], 0) / lngLat.length;
        const cy = lngLat.reduce((s, c) => s + c[1], 0) / lngLat.length;
        if (hidden.some((ring) => inside(cx, cy, ring))) continue;
        const ring = lngLat.map(([lng, lat]) => [(lng - lng0) * kx, (lat - lat0) * 110540]);
        const xs = ring.map((c) => c[0]), ys = ring.map((c) => c[1]);
        const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        if (box[2] < -limit - 20 || box[0] > limit + 20 || box[3] < -limit - 20 || box[1] > limit + 20) continue;
        list.push({ ring, box });
      }
    }
    return list;
  }

  const inBuilding = (px, py) => buildings.some(({ ring, box }) =>
    px >= box[0] && px <= box[2] && py >= box[1] && py <= box[3] && inside(px, py, ring));

  // можно ли стоять в точке: не в чужом доме и не слишком далеко от объекта
  const free = (px, py) => Math.hypot(px, py) <= limit
    && ![[0, 0], [BODY, 0], [-BODY, 0], [0, BODY], [0, -BODY]].some(([dx, dy]) => inBuilding(px + dx, py + dy));

  // можно ли сделать шаг (dx, dy): стена, забор и дерево нашей модели тоже останавливают
  const canStep = (dx, dy) => {
    const len = Math.hypot(dx, dy);
    if (!len) return true;
    return free(x + dx, y + dy) && !window.walkProbe(o, x, y, dx, dy, len + BODY);
  };

  function move(dx, dy) {
    for (const [sx, sy] of [[dx, dy], [dx, 0], [0, dy]]) { // по диагонали, потом скользим вдоль стены
      if ((sx || sy) && canStep(sx, sy)) { x += sx; y += sy; dirty = true; return; }
    }
  }

  // ---------- где встать ----------

  // от центра в сторону, откуда обычно смотрят на здание, до края участка и ещё немного
  function spawn() {
    const look = o.look ?? 62;
    const turn = rad(o.heading || 0);
    const [x1, z1, x2, z2] = o.site || [-o.size[0] / 2, -o.size[1] / 2, o.size[0] / 2, o.size[1] / 2];
    const rect = [x1, -z2, x2, -z1]; // в осях дома: восток, север
    const edge = (bearing) => {
      const a = rad(bearing + 180) - 0; // от здания к камере
      const wx = Math.sin(a), wy = Math.cos(a);
      const ux = wx * Math.cos(-turn) - wy * Math.sin(-turn);
      const uy = wx * Math.sin(-turn) + wy * Math.cos(-turn);
      const tx = ux > 1e-6 ? rect[2] / ux : ux < -1e-6 ? rect[0] / ux : Infinity;
      const ty = uy > 1e-6 ? rect[3] / uy : uy < -1e-6 ? rect[1] / uy : Infinity;
      return Math.max(8, Math.min(tx, ty));
    };
    // чем выше дом, тем дальше отходим, чтобы он влез в кадр; если там занято — ближе
    const h = o.height || (o.floors || 12) * 3.2;
    for (const extra of [Math.max(20, Math.min(52, h * 0.55)), Math.max(14, h * 0.35), 18, 10]) {
      for (const turnBy of [0, 25, -25, 55, -55, 90, -90, 135, -135, 180]) {
        const bearing = look + turnBy;
        const dist = edge(bearing) + extra;
        const px = Math.sin(rad(bearing + 180)) * dist;
        const py = Math.cos(rad(bearing + 180)) * dist;
        if (Math.hypot(px, py) < limit - 5 && free(px, py)) {
          return { x: px, y: py, yaw: (Math.atan2(-px, -py) * 180 / Math.PI + 360) % 360 };
        }
      }
    }
    return { x: 0, y: -30, yaw: 0 };
  }

  // ---------- управление ----------

  function onKey(down) {
    return (e) => {
      if (!active) return;
      const k = e.code;
      if (k === 'Escape' && down) return stop();
      if (!/^(Key[WASDQE]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(k)) return;
      e.preventDefault();
      if (down) keys.add(k); else keys.delete(k);
    };
  }

  function bindLook() {
    const el = $('walk-look');
    let id = null, px = 0, py = 0;
    el.onpointerdown = (e) => { id = e.pointerId; px = e.clientX; py = e.clientY; el.setPointerCapture(id); el.classList.add('drag'); };
    el.onpointermove = (e) => {
      if (e.pointerId !== id) return;
      // «берём» мир и тянем, как в уличных панорамах: тянем вправо — взгляд уходит влево
      yaw = (yaw - (e.clientX - px) * 0.22 + 360) % 360;
      pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch + (e.clientY - py) * 0.18));
      px = e.clientX; py = e.clientY; dirty = true;
    };
    const end = (e) => { if (e.pointerId === id) { id = null; el.classList.remove('drag'); } };
    el.onpointerup = end; el.onpointercancel = end;
  }

  function bindJoystick() {
    const el = $('walk-joy'), knob = el.firstElementChild;
    const R = 44;
    let id = null;
    const set = (e) => {
      const r = el.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = dx / len * R; dy = dy / len * R; }
      joy.x = dx / R; joy.y = dy / R;
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    el.onpointerdown = (e) => { id = e.pointerId; el.setPointerCapture(id); set(e); };
    el.onpointermove = (e) => { if (e.pointerId === id) set(e); };
    const end = (e) => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
    el.onpointerup = end; el.onpointercancel = end;
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000); // на слабом телефоне шаги крупнее, но дом не перепрыгнуть
    last = now;
    const has = (c) => keys.has(c) ? 1 : 0;
    const turn = has('ArrowRight') - has('ArrowLeft');
    if (turn) { yaw = (yaw + turn * 80 * dt + 360) % 360; dirty = true; }
    // вперёд/назад — W S и стрелки вверх/вниз, вбок — A D; джойстик добавляется к ним
    let fwd = has('KeyW') + has('ArrowUp') - has('KeyS') - has('ArrowDown') - joy.y;
    let side = has('KeyD') - has('KeyA') + joy.x;
    if (has('KeyE') || has('KeyQ')) { pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch - (has('KeyE') - has('KeyQ')) * 60 * dt)); dirty = true; }
    const len = Math.hypot(fwd, side);
    if (len > 1) { fwd /= len; side /= len; }
    if (len > 0.04) {
      const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN : WALK) * dt;
      const B = rad(yaw);
      move((Math.sin(B) * fwd + Math.cos(B) * side) * speed, (Math.cos(B) * fwd - Math.sin(B) * side) * speed);
    }
    if (dirty) { dirty = false; apply(); }
  }

  // ---------- вход и выход ----------

  // затемнение: на нём незаметно меняем угол обзора и переносим камеру
  const fade = (on) => new Promise((resolve) => {
    $('walk-fade').classList.toggle('on', on);
    setTimeout(resolve, 280);
  });

  async function start(target) {
    if (active) return;
    o = target;
    active = true;
    window.walkActive = true;
    const m = map();
    m.stop();
    window.ui.stopRotation();
    await fade(true);
    if (!active) return;

    window.ui.closeCard(); // убирает карточку и кружки «Рядом»
    document.body.classList.add('walking');
    document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); // подпись источника не закрывает вид
    $('walk').hidden = false;
    $('walk-name').textContent = o.name;
    $('walk-joy').hidden = !touch;
    $('walk-hint').textContent = touch
      ? 'Левым кругом идите, пальцем по экрану осматривайтесь'
      : 'W A S D или стрелки — идти · Shift — быстрее · тяните мышью, чтобы осмотреться';
    $('walk-hint').classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => $('walk-hint').classList.remove('show'), 7000);

    const [x1, z1, x2, z2] = o.site || [-o.size[0] / 2, -o.size[1] / 2, o.size[0] / 2, o.size[1] / 2];
    limit = Math.max(140, Math.hypot(Math.max(Math.abs(x1), Math.abs(x2)), Math.max(Math.abs(z1), Math.abs(z2))) + 60);
    buildings = gatherBuildings();
    const at = spawn();
    x = at.x; y = at.y; yaw = at.yaw; pitch = 97;

    // у земли видно больше кусков карты, чем помещается в запас готовых картинок (30), — на компьютере увеличиваем его
    const ready = m.painter && m.painter.renderToTexture && m.painter.renderToTexture.pool;
    if (!touch && ready && ready._size < 44) ready._size = 44;
    m.setPadding({ left: 0, right: 0, top: 0, bottom: 0 });
    m.setMaxPitch(MAX_PITCH + 2);
    m.setMaxZoom(24);
    m.setVerticalFieldOfView(FOV);
    m.setCenterClampedToGround(false);
    m.on('moveend', keepFree);
    m.dragPan.disable(); m.dragRotate.disable(); m.scrollZoom.disable(); m.keyboard.disable();
    m.doubleClickZoom.disable(); m.touchZoomRotate.disable(); m.boxZoom.disable();

    apply();
    last = performance.now();
    dirty = true;
    frame = requestAnimationFrame(tick);
    await new Promise((r) => setTimeout(r, 120)); // даём карте дорисовать улицу
    fade(false);
  }

  async function stop() {
    if (!active) return;
    active = false;
    window.walkActive = false;
    cancelAnimationFrame(frame);
    keys.clear(); joy.x = joy.y = 0;
    const m = map();
    m.off('moveend', keepFree);
    await fade(true);

    document.body.classList.remove('walking');
    $('walk').hidden = true;
    m.stop();
    m.dragPan.enable(); m.dragRotate.enable(); m.scrollZoom.enable(); m.keyboard.enable();
    m.doubleClickZoom.enable(); m.touchZoomRotate.enable(); m.boxZoom.enable();
    m.setVerticalFieldOfView(MAP_FOV);
    m.setMaxPitch(80);
    m.setMaxZoom(22);
    window.ui.padMap();
    window.ui.applyQuiet();
    // возвращаемся к обзору района этого объекта, как после выбора в списке
    const ground = window.CITY_LEVEL * 1.5;
    m.setCenterClampedToGround(false);
    m.jumpTo({ center: o.coords, zoom: 16.4, pitch: 55, bearing: yaw, elevation: ground });
    window.selectObject(o);
    await new Promise((r) => setTimeout(r, 150));
    fade(false);
  }

  $('walk-exit').onclick = stop;
  window.addEventListener('keydown', onKey(true));
  window.addEventListener('keyup', onKey(false));
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('resize', () => { dirty = true; }); // после поворота телефона пересчитать камеру
  bindLook();
  bindJoystick();
  window.startWalk = start;
  window.stopWalk = stop;
})();
