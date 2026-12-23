(function () {
  const VIEWS = {
    overview:  { center: [74.595, 42.853], zoom: 12.05, pitch: 64, bearing: 180 }, // все объекты, за ними хребет
    center:    { center: [74.606, 42.875], zoom: 15.2, pitch: 62, bearing: -20 },
    mountains: { center: [74.52, 42.60],   zoom: 11.4, pitch: 76, bearing: 178 },
  };

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const { OBJECTS, PLACES, CATEGORIES, NEAR_RADIUS } = window;

  let lights = null;
  let near = null;
  let current = null; // выбранный объект
  let category = null; // выбранный тип мест рядом; null — по одному ближайшему каждого типа

  // выбор «день/ночь» запоминается; ?theme=day или ?theme=night задаёт его из ссылки
  const wanted = new URLSearchParams(location.search).get('theme') || localStorage.getItem('theme');
  let theme = wanted === 'day' ? 'day' : 'night';
  document.documentElement.dataset.theme = theme;

  // время года тоже запоминается; ?season=winter включает зиму из ссылки
  const wantedSeason = new URLSearchParams(location.search).get('season') || localStorage.getItem('season');
  let season = wantedSeason === 'winter' ? 'winter' : 'summer';
  document.documentElement.dataset.season = season;

  const map = new maplibregl.Map(Object.assign({
    container: 'map', style: window.makeStyle(theme, season), maxPitch: 80, minZoom: 9.5,
    maxBounds: [[73.8, 42.15], [75.4, 43.25]],
    canvasContextAttributes: { antialias: true },
    attributionControl: { compact: true },
  }, VIEWS.overview));
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
  window.map = map;

  // центр карты держим в части экрана, не закрытой панелью и карточкой
  function padding() {
    if (window.walkActive || document.body.classList.contains('clean')) return { left: 0, right: 0, top: 0, bottom: 0 }; // на прогулке панелей нет
    const phone = window.innerWidth <= 700;
    const open = !$('card').hidden;
    return {
      left: phone ? 0 : 316,
      right: !phone && open ? 300 : 0,
      top: phone && open ? 60 : 0,
      bottom: phone && open ? Math.round(window.innerHeight * 0.46) : 0,
    };
  }
  const padMap = () => map.setPadding(padding());
  padMap();
  window.addEventListener('resize', padMap);

  const markers = new Map();

  // На старте карта считает высоту земли под камерой нулевой, а город на рельефе
  // выше: камера уходила «под землю» и экран пустел. Задаём высоту сами.
  const CITY_GROUND = window.CITY_LEVEL * 1.5; // ровная плоскость города × преувеличение рельефа

  function holdGround(height) {
    map.setCenterClampedToGround(false);
    map.setCenterElevation(height);
  }
  const followGround = () => map.setCenterClampedToGround(true);

  function fly(target) {
    map.stop();
    const ground = map.queryTerrainElevation(target.center) || CITY_GROUND;
    holdGround(ground); // на время перелёта высота не меняется
    map.flyTo({ ...target, elevation: ground });
    map.once('moveend', followGround);
  }
  // именно style.load: событие load приходит позже и оборвало бы уже начатый перелёт
  map.once('style.load', () => {
    if (map.isMoving()) return;
    holdGround(CITY_GROUND);
    followGround();
  });

  // Названия стоят высоко над крышами на выносных линиях. Если две подписи
  // наезжают друг на друга, у дальней линия удлиняется.
  function layoutLabels() {
    const tilt = Math.sin(map.getPitch() * Math.PI / 180);
    const scale = 512 * 2 ** map.getZoom() / 40075017;
    const placed = [];
    [...markers]
      .filter(([, m]) => !m.getElement().hidden)
      .map(([o, m]) => ({ o, el: m.getElement(), at: map.project(o.coords) }))
      .sort((a, b) => b.at.y - a.at.y) // ближним достаются короткие линии
      .forEach(({ o, el, at }) => {
        const { offsetWidth: w, offsetHeight: h } = el.firstElementChild;
        const height = o.height || (o.floors || window.DEFAULT_FLOORS) * 3.2;
        const roof = height * tilt * scale / Math.cos(o.coords[1] * Math.PI / 180);
        const box = (line) => ({ left: at.x - w / 2, right: at.x + w / 2, bottom: at.y - roof - line, top: at.y - roof - line - h });
        let line = 70;
        const overlaps = (r) => placed.some((p) => r.left < p.right + 6 && r.right > p.left - 6 && r.top < p.bottom + 6 && r.bottom > p.top - 6);
        while (overlaps(box(line)) && line < 420) line += 8;
        placed.push(box(line));
        el.style.zIndex = markers.size - placed.length; // ближние сверху: чужая линия не перечёркивает название
        el.style.setProperty('--roof', `${Math.round(roof)}px`);
        el.style.setProperty('--line', `${line}px`);
      });
  }

  // всё, что в радиусе от объекта, от ближнего к дальнему
  // то, что стоит на самом участке, снесут под стройку — в «Рядом» не показываем
  const onSite = (o, p) => {
    const kx = 111320 * Math.cos(o.coords[1] * Math.PI / 180), turn = (o.heading || 0) * Math.PI / 180;
    const dx = (p.coords[0] - o.coords[0]) * kx, dy = (p.coords[1] - o.coords[1]) * 110540;
    const x = dx * Math.cos(turn) + dy * Math.sin(turn), z = dx * Math.sin(turn) - dy * Math.cos(turn);
    return o.plot.some(([x1, z1, x2, z2]) => x > x1 && x < x2 && z > z1 && z < z2);
  };
  const around = (o) => PLACES
    .map(([type, name, lng, lat]) => ({ category: type, name, coords: [lng, lat], meters: window.distance(o.coords, [lng, lat]) }))
    .filter((p) => p.meters <= NEAR_RADIUS && !(o.plot && onSite(o, p)))
    .sort((a, b) => a.meters - b.meters);

  function drawNear() {
    if (!near) return;
    if (!current) return near.clear();
    const all = around(current);
    const items = category
      ? all.filter((p) => p.category === category)
      : all.filter((p, i) => all.findIndex((q) => q.category === p.category) === i);
    near.show(current.coords, items);
  }

  const meters = (value) => `${Math.max(10, Math.round(value / 10) * 10)} м`;

  function select(o) {
    if (window.walkActive || document.body.classList.contains('clean')) return;
    current = o;
    category = null;
    stopRotation();

    const all = around(o);
    const rows = CATEGORIES.map(([key, label, color]) => {
      const found = all.filter((p) => p.category === key);
      if (!found.length) return '';
      return `<li><button data-category="${key}" aria-pressed="false" style="--c:${color}">
        <i></i><span><b>${label} · ${found.length}</b><small>${esc(found[0].name)}</small></span><em>${meters(found[0].meters)}</em>
      </button></li>`;
    }).join('');

    const card = $('card');
    card.innerHTML = `
      <button class="close" aria-label="Закрыть">×</button>
      <h2>${esc(o.name)}</h2>
      <p class="address">${esc(o.address)}</p>
      ${o.model ? '<button class="link" data-look>Посмотреть здание</button><button class="link" data-walk>Погулять вокруг</button>' : ''}
      <h3>Рядом, до ${NEAR_RADIUS} м</h3>
      <ul class="near-list">${rows || '<li class="empty">На открытой карте здесь пока ничего не отмечено.</li>'}</ul>
      ${/^https:/.test(o.gis || '') ? `<a class="link" href="${esc(o.gis)}" target="_blank" rel="noopener">Открыть в 2ГИС</a>` : ''}`;
    card.querySelector('.close').onclick = closeCard;
    const look = card.querySelector('[data-look]');
    if (look) look.onclick = () => {
      stopRotation();
      // дом занимает свободную часть экрана; сдвигаем центр вниз, чтобы крыша не упиралась в край
      const free = padding();
      const room = window.innerHeight - free.top - free.bottom;
      const phone = window.innerWidth <= 700; // сверху кнопки и подпись: нужно больше запаса
      fly({ center: o.coords, zoom: 18.6 + Math.log2(room / 800) - (phone ? 0.2 : 0) - (o.lookOut || 0), pitch: 68, bearing: o.look ?? 62,
        padding: { ...free, top: free.top + Math.round(room * (phone ? 0.55 : 0.24)) }, duration: 2200 });
    };
    const walk = card.querySelector('[data-walk]');
    if (walk) walk.onclick = () => { stopRotation(); window.startWalk(o); };
    card.querySelectorAll('[data-category]').forEach((b) => {
      b.onclick = () => {
        category = category === b.dataset.category ? null : b.dataset.category;
        card.querySelectorAll('[data-category]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.category === category));
        drawNear();
      };
    });
    card.hidden = false;
    card.scrollTop = 0;
    drawNear();
    applyQuiet();

    // подбираем масштаб так, чтобы круг поместился в свободную часть экрана
    const free = padding();
    const size = Math.max(260, Math.min(window.innerWidth - free.left - free.right, window.innerHeight - free.top - free.bottom - 100));
    const zoom = Math.log2(78271.5 * Math.cos(o.coords[1] * Math.PI / 180) * size / (2.2 * NEAR_RADIUS));
    fly({ center: o.coords, zoom: Math.min(16, Math.max(14.6, zoom)), pitch: 50, bearing: -20, padding: free, duration: 2200 });
  }

  window.selectObject = select; // нажатие по 3D-модели
  window.ui = { padMap, applyQuiet: () => applyQuiet(), closeCard: () => closeCard(), stopRotation: () => stopRotation() }; // для прогулки (walk.js)

  function closeCard() {
    $('card').hidden = true;
    current = null;
    drawNear();
    applyQuiet();
    padMap();
  }

  function renderList() {
    $('list').replaceChildren(...OBJECTS.map((o) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.innerHTML = `<i></i><span><b>${esc(o.name)}</b><small>${esc(o.address)}</small></span>`;
      b.onclick = () => select(o);
      li.append(b);
      return li;
    }));
  }

  OBJECTS.forEach((o) => {
    const el = document.createElement('button');
    el.className = 'marker';
    el.setAttribute('aria-label', o.name);
    el.innerHTML = `<span>${esc(o.name)}</span><b></b>`;
    el.onclick = (e) => { e.stopPropagation(); select(o); };
    markers.set(o, new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(o.coords).addTo(map));
  });

  map.on('render', layoutLabels);

  window.whenMapLoaded = new Promise((resolve) => map.once('load', resolve)); // для 3D-моделей
  map.on('load', () => {
    lights = window.addLights(map, OBJECTS, theme);
    lights.ids.forEach((id) => map.on('click', id, (e) => select(OBJECTS.find((o) => o.id === e.features[0].properties.id))));
    near = window.addNearLayer(map, theme);
    drawNear();
  });
  // город живой и перерисовывается постоянно, поэтому ждём не «тишины», а загрузки видимых кусков
  window.whenMapLoaded.then(() => {
    const until = performance.now() + 12000;
    const check = setInterval(() => {
      if (!map.areTilesLoaded() && performance.now() < until) return;
      clearInterval(check);
      $('status').hidden = true;
    }, 200);
  });

  // одна кнопка убирает все подписи карты, названия наших объектов остаются
  let quiet = localStorage.getItem('quiet') === '1';
  let noText = false; // временно без единой надписи: «Только карта» и тур без надписей
  window.ui.hideText = (on) => { noText = on; document.body.classList.toggle('no-text', on); applyQuiet(); };
  function applyQuiet() {
    $('labels').setAttribute('aria-pressed', quiet);
    $('labels').title = quiet ? 'Показать подписи карты' : 'Скрыть подписи карты';
    $('labels').setAttribute('aria-label', $('labels').title);
    window.makeStyle(theme).layers
      .filter((l) => l.type === 'symbol' && map.getLayer(l.id))
      // пока открыт объект, заведения показывает список «Рядом» — не дублируем их
      .forEach((l) => map.setLayoutProperty(l.id, 'visibility', quiet || noText || window.walkActive || (current && l.id === 'poi') ? 'none' : 'visible'));
  }
  $('labels').onclick = () => {
    quiet = !quiet;
    localStorage.setItem('quiet', quiet ? '1' : '0');
    applyQuiet();
  };
  map.once('style.load', applyQuiet);

  // вторая кнопка убирает ещё и названия наших объектов с линиями — остаются только здания
  let hideNames = localStorage.getItem('hideNames') === '1';
  function applyNames() {
    document.body.classList.toggle('no-names', hideNames);
    $('names').setAttribute('aria-pressed', hideNames);
    $('names').title = hideNames ? 'Показать названия объектов' : 'Скрыть названия объектов';
    $('names').setAttribute('aria-label', $('names').title);
  }
  $('names').onclick = () => {
    hideNames = !hideNames;
    localStorage.setItem('hideNames', hideNames ? '1' : '0');
    applyNames();
  };
  applyNames();

  // третья кнопка оставляет на экране одну карту; вернуть всё — глазик в углу или Esc
  function setClean(on) {
    if (on) closeCard();
    document.body.classList.toggle('clean', on);
    $('unclean').hidden = !on;
    window.ui.hideText(on);
    if (on) document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
    padMap();
    ($(on ? 'unclean' : 'clean')).focus({ preventScroll: true });
  }
  $('clean').onclick = () => setClean(true);
  $('unclean').onclick = () => setClean(false);
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && document.body.classList.contains('clean')) setClean(false); });

  // рельеф кэширует плоские слои картинками; без сброса дороги остаются старого цвета
  window.refreshGround = () => {
    const tiles = map.terrain && map.terrain.tileManager;
    if (tiles) tiles.freeRtt();
    map.triggerRepaint();
  };

  // перекрашиваем слои на месте: камера и выбранный объект не сбиваются
  function paint(palette) {
    const style = window.makeStyle(palette);
    style.layers.forEach((layer) => {
      Object.entries(layer.paint).forEach(([key, value]) => map.setPaintProperty(layer.id, key, value));
    });
    map.setSky(style.sky);
    map.setLight(style.light);
    window.refreshGround();
  }

  // плавный переход: день → закат → ночь и лето → зима
  let colors = window.mapPalette(theme, season), painter = 0;
  function repaint(sunset) {
    const from = colors, to = window.mapPalette(theme, season), start = performance.now();
    cancelAnimationFrame(painter);
    let last = -1;
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - start) / 2600));
      const tick = Math.floor(k * 22); // 22 промежуточных цвета: на глаз плавно, а карте легче
      if (tick !== last || k === 1) {
        last = tick;
        colors = window.mixPalette(from, to, k * k * (3 - 2 * k), sunset);
        paint(colors);
      }
      if (k < 1) painter = requestAnimationFrame(step);
    };
    painter = requestAnimationFrame(step);
    if (lights) lights.theme(theme);
    if (near) near.theme(theme);
  }

  const themeButtons = document.querySelectorAll('[data-set-theme]');
  const markTheme = () => themeButtons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.setTheme === theme));
  themeButtons.forEach((b) => {
    b.onclick = () => {
      if (theme === b.dataset.setTheme) return;
      theme = b.dataset.setTheme;
      localStorage.setItem('theme', theme);
      document.documentElement.dataset.theme = theme;
      markTheme();
      if (map.style._loaded) repaint(true);
      else map.once('style.load', () => repaint(true));
    };
  });
  markTheme();

  function markSeason() {
    $('season').setAttribute('aria-pressed', season === 'winter');
    $('season').title = season === 'winter' ? 'Выключить зиму' : 'Включить зиму';
    $('season').setAttribute('aria-label', $('season').title);
  }
  $('season').onclick = () => {
    season = season === 'winter' ? 'summer' : 'winter';
    localStorage.setItem('season', season);
    document.documentElement.dataset.season = season;
    markSeason();
    if (map.style._loaded) repaint(false);
    else map.once('style.load', () => repaint(false));
  };
  markSeason();
  map.on('error', (e) => {
    console.warn(e.error && e.error.message);
    // связь оборвалась на самом старте: без описания карты экран остался бы пустым — пробуем ещё раз
    const source = map.getSource('omt');
    if (e.sourceId === 'omt' && source && !source.tiles) setTimeout(() => source.setUrl('https://tiles.openfreemap.org/planet'), 2000);
  });

  let frame = null;
  function stopRotation() {
    cancelAnimationFrame(frame);
    frame = null;
    $('rotate').setAttribute('aria-pressed', 'false');
  }
  $('rotate').onclick = () => {
    if (frame) return stopRotation();
    $('rotate').setAttribute('aria-pressed', 'true');
    let last = performance.now();
    const step = (now) => {
      map.setBearing(map.getBearing() + (now - last) * 0.004);
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  ['mousedown', 'touchstart', 'wheel'].forEach((t) => map.on(t, stopRotation));

  document.querySelectorAll('[data-view]').forEach((b) => {
    b.onclick = () => {
      stopRotation();
      closeCard();
      fly({ ...VIEWS[b.dataset.view], padding: padding(), duration: 2600 });
    };
  });

  renderList();
})();
