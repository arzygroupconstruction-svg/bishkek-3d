// Объекты ARZY Group: корпус и окна на каждом этаже. Ночью окна горят, днём дом выделен цветом.
(function () {
  const FLOOR = 3.2; // высота этажа, м
  window.DEFAULT_FLOORS = 12; // если этажность объекта неизвестна
  // цвета частей здания; warm* — горящие ночью окна, dark — тёмные
  const PALETTES = {
    night: { body: '#4a4340', lobby: '#ffcf8a', warm1: '#ffd596', warm2: '#ffc677', warm3: '#ffe7c2',
      dark: '#39404f', far: '#ffc677', spill: '#ffb25c', spillWide: 0.4, spillNear: 0.75 },
    day: { body: '#c98f58', lobby: '#7d6654', warm1: '#5d6b7c', warm2: '#677689', warm3: '#55616f',
      dark: '#4b5664', far: '#c07c40', spill: '#c07c40', spillWide: 0.18, spillNear: 0.38 },
  };
  const byKind = (p) => ['match', ['get', 'kind'],
    'lobby', p.lobby, 'warm1', p.warm1, 'warm2', p.warm2, 'warm3', p.warm3, 'dark', p.dark, p.body];

  // одинаковый «случайный» набор горящих окон при каждой загрузке
  function random(seed) {
    let s = seed * 2654435761 % 2147483647 || 1;
    return () => (s = s * 48271 % 2147483647) / 2147483647;
  }

  // прямоугольник в метрах от центра объекта -> кольцо в градусах
  function box([lng, lat], x1, y1, x2, y2, turn = 0) {
    const cos = Math.cos(turn * Math.PI / 180);
    const sin = Math.sin(turn * Math.PI / 180);
    const kx = 111320 * Math.cos(lat * Math.PI / 180);
    const ky = 110540;
    return [[[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]].map(([x, y]) => [lng + (x * cos - y * sin) / kx, lat + (x * sin + y * cos) / ky])];
  }

  function parts(o) {
    const [w, d] = o.size;
    const floors = o.floors || window.DEFAULT_FLOORS;
    const hx = w / 2;
    const hy = d / 2;
    const rnd = random(o.id);
    const out = [];
    const add = (part, ring, base, height, kind) => out.push({
      type: 'Feature',
      properties: { id: o.id, part, base, height, kind },
      geometry: { type: 'Polygon', coordinates: ring },
    });

    // grow — у крупных комплексов пятно света шире
    const grow = o.model ? Math.max(1, Math.max(...o.size) / 48) : 1;
    out.push({ type: 'Feature', properties: { id: o.id, part: 'spot', grow }, geometry: { type: 'Point', coordinates: o.coords } });
    if (o.model) return out; // дом рисует своя 3D-модель, здесь нужен только свет на земле
    add('body', box(o.coords, -hx, -hy, hx, hy), 0, floors * FLOOR, 'body');
    // первый этаж (вход, витрины)
    add('light', box(o.coords, -hx - 0.3, -hy - 0.3, hx + 0.3, hy + 0.3), 0.4, 2.8, 'lobby');

    // окна по четырём фасадам
    [[w, (a, b) => box(o.coords, a, -hy - 0.5, b, -hy)],
     [w, (a, b) => box(o.coords, a, hy, b, hy + 0.5)],
     [d, (a, b) => box(o.coords, -hx - 0.5, a, -hx, b)],
     [d, (a, b) => box(o.coords, hx, a, hx + 0.5, b)]].forEach(([length, ring]) => {
      const count = Math.max(1, Math.floor(length / 3.6));
      const step = length / count;
      for (let f = 1; f < floors; f++) {
        for (let i = 0; i < count; i++) {
          const from = -length / 2 + i * step + step * 0.18;
          const kind = rnd() < 0.62 ? `warm${1 + Math.floor(rnd() * 3)}` : 'dark';
          add('light', ring(from, from + step * 0.64), f * FLOOR + 0.8, f * FLOOR + 2.6, kind);
        }
      }
    });
    return out;
  }

  const NEAR = 14.5; // ближе этого масштаба видны отдельные окна

  window.addLights = function (map, objects, theme) {
    const p = PALETTES[theme];
    map.addSource('objects', {
      type: 'geojson', tolerance: 0, maxzoom: 20,
      data: { type: 'FeatureCollection', features: objects.flatMap(parts) },
    });

    const isPart = (part) => ['==', ['get', 'part'], part];
    // круглое мягкое пятно; радиус задан в метрах и растёт вместе с приближением
    const spill = (id, meters, opacity) => ({
      id, type: 'circle', source: 'objects', base: isPart('spot'),
      paint: {
        'circle-color': p.spill, 'circle-opacity': opacity, 'circle-blur': 1, 'circle-pitch-alignment': 'map',
        'circle-radius': ['interpolate', ['exponential', 2], ['zoom'],
          12, ['*', ['get', 'grow'], meters / 14], 19, ['*', ['get', 'grow'], meters * 9.15]],
      },
    });
    const block = (id, part, color, extra) => Object.assign({
      id, type: 'fill-extrusion', source: 'objects', base: isPart(part),
      paint: {
        'fill-extrusion-color': color,
        'fill-extrusion-base': ['get', 'base'],
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-vertical-gradient': part === 'body',
      },
    }, extra);

    const layers = [
      [spill('spill-wide', 85, p.spillWide), 'buildings'], // свет на земле — под домами
      [spill('spill-near', 48, p.spillNear), 'buildings'],
      [block('far', 'body', p.far, { maxzoom: NEAR })],
      [block('body', 'body', byKind(p), { minzoom: NEAR })],
      [block('windows', 'light', byKind(p), { minzoom: NEAR })],
    ];
    const base = new Map(layers.map(([layer, before]) => {
      const { base: filter, ...spec } = layer;
      map.addLayer(Object.assign(spec, { filter }), before);
      return [spec.id, filter];
    }));

    return {
      ids: ['far', 'body', 'windows'],
      theme(name) {
        const c = PALETTES[name];
        ['spill-wide', 'spill-near'].forEach((id) => map.setPaintProperty(id, 'circle-color', c.spill));
        map.setPaintProperty('spill-wide', 'circle-opacity', c.spillWide);
        map.setPaintProperty('spill-near', 'circle-opacity', c.spillNear);
        map.setPaintProperty('far', 'fill-extrusion-color', c.far);
        ['body', 'windows'].forEach((id) => map.setPaintProperty(id, 'fill-extrusion-color', byKind(c)));
      },
    };
  };
})();
