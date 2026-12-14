// Ставит 3D-модели объектов на карту (three.js поверх MapLibre).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import { buildMunchen } from './model-munchen.js';

const BUILDERS = { munchen: buildMunchen };
const theme = () => document.documentElement.dataset.theme;

function footprint(o, margin) {
  const [lng, lat] = o.coords;
  const kx = 111320 * Math.cos(lat * Math.PI / 180);
  const x = o.size[0] / 2 + margin;
  const y = o.size[1] / 2 + margin;
  return [[-x, -y], [x, -y], [x, y], [-x, y], [-x, -y]].map(([dx, dy]) => [lng + dx / kx, lat + dy / 110540]);
}

function layerFor(map, o) {
  const model = BUILDERS[o.model]();
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  scene.add(model.object);
  model.setTheme(theme());
  let renderer;

  // нажатие по дому: луч из точки экрана в модель
  const ray = new THREE.Raycaster();
  const hit = (point) => {
    const canvas = map.getCanvas();
    const x = point.x / canvas.clientWidth * 2 - 1;
    const y = 1 - point.y / canvas.clientHeight * 2;
    const back = camera.projectionMatrix.clone().invert();
    const from = new THREE.Vector3(x, y, -1).applyMatrix4(back);
    const to = new THREE.Vector3(x, y, 1).applyMatrix4(back);
    ray.set(from, to.sub(from).normalize());
    return ray.intersectObject(model.body).length > 0;
  };

  return {
    model,
    hit,
    layer: {
      id: `model-${o.model}`, type: 'custom', renderingMode: '3d',
      onAdd(_, gl) {
        renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
        renderer.autoClear = false;
      },
      render(gl, args) {
        const ground = map.queryTerrainElevation(o.coords) || 0;
        const at = maplibregl.MercatorCoordinate.fromLngLat(o.coords, ground);
        const s = at.meterInMercatorCoordinateUnits();
        const place = new THREE.Matrix4()
          .makeTranslation(at.x, at.y, at.z)
          .scale(new THREE.Vector3(s, -s, s))
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
        camera.projectionMatrix = new THREE.Matrix4().fromArray(args.defaultProjectionData.mainMatrix).multiply(place);
        model.update(map.getBearing(), o.heading || 0);
        renderer.resetState();
        renderer.render(scene, camera);
      },
    },
  };
}

window.whenMapLoaded.then(() => {
  const map = window.map;
  const objects = window.OBJECTS.filter((o) => BUILDERS[o.model]);
  const added = objects.map((o) => {
    const entry = layerFor(map, o);
    // дом закрывает подписи карты позади себя, а точки «Рядом» остаются поверх
    map.addLayer(entry.layer, map.getLayer('near-ring') ? 'near-ring' : undefined);
    return entry;
  });

  // на участке стройки старые домики с карты убираем
  if (objects.length) {
    const site = { type: 'MultiPolygon', coordinates: objects.map((o) => [footprint(o, 4)]) };
    map.setFilter('buildings', ['>', ['distance', site], 0]);
  }

  map.on('click', (e) => {
    const i = added.findIndex((entry) => entry.hit(e.point));
    if (i >= 0) window.selectObject(objects[i]);
  });

  new MutationObserver(() => {
    added.forEach(({ model }) => model.setTheme(theme()));
    map.triggerRepaint();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
});
