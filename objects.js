// Объекты ARZY Group. Карта ознакомительная: показываем только, где они и что рядом.
//   coords: [долгота, широта]; approx: true — точка поставлена по адресу и может быть неточной
//   floors и size нужны только чтобы нарисовать здание (size условный, если нет модели)
//   model — своя 3D-модель (model-*.js); size тогда настоящий: [запад–восток, север–юг], heading — поворот в градусах
window.OBJECTS = [
  {"id": 1, "name": "CHICAGO", "address": "Улица Исакеева, 6", "coords": [74.628828, 42.859999], "approx": false, "floors": null, "size": [40, 22], "gis": "https://go.2gis.com/BKPcj"},
  {"id": 2, "name": "GREY", "address": "Куттубаева 15/10", "coords": [74.613972, 42.812016], "approx": false, "floors": 16, "size": [40, 22], "gis": "https://go.2gis.com/G1bnf"},
  {"id": 3, "name": "Medina", "address": "Жумабека 59", "coords": [74.62113, 42.882741], "approx": true, "floors": 12, "size": [40, 22], "gis": null},
  {"id": 4, "name": "METROPOLE", "address": "Герцена 5", "coords": [74.622745, 42.866922], "approx": true, "floors": 20, "size": [40, 22], "gis": null},
  {"id": 5, "name": "Mono", "address": "Коёнкозова 130", "coords": [74.593524, 42.882246], "approx": true, "floors": 10, "size": [40, 22], "gis": null},
  {"id": 6, "name": "Munchen", "address": "ул. Абдрахманова, центр (рядом пр. Жибек-Жолу)", "coords": [74.612118, 42.886092], "approx": false, "floors": 14, "size": [21.5, 48.5], "gis": "https://go.2gis.com/fGgBh", "height": 51, "heading": 1, "model": "munchen"},
  {"id": 7, "name": "ONIS", "address": "ул. Тыныстанова, 93", "coords": [74.60807, 42.855555], "approx": false, "floors": 14, "size": [40, 22], "gis": "https://2gis.kg/bishkek/geo/15763234350969930/74.60807%2C42.855555?m=74.608255%2C42.855634%2F18.69"},
  {"id": 8, "name": "OPTIMUM", "address": "пр. Жибек-Жолу 409", "coords": [74.610917, 42.88519], "approx": true, "floors": 12, "size": [40, 22], "gis": null},
  {"id": 9, "name": "RED TOWN", "address": "ул. Садырбаева 89", "coords": [74.559944, 42.845346], "approx": false, "floors": null, "size": [40, 22], "gis": "https://go.2gis.com/lNgX3"},
];
