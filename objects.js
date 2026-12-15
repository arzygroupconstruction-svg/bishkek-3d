// Объекты ARZY Group. Карта ознакомительная: показываем только, где они и что рядом.
//   coords: [долгота, широта]; approx: true — точка поставлена по адресу и может быть неточной
//   floors и size нужны только чтобы нарисовать здание (size условный, если нет модели)
//   model — своя 3D-модель (model-*.js); size тогда настоящий: [запад–восток, север–юг], heading — поворот в градусах
window.OBJECTS = [
  {"id": 1, "name": "CHICAGO", "address": "Улица Исакеева, 6", "coords": [74.628443, 42.860767], "approx": false, "floors": 21, "size": [100, 150], "site": [-62, -108, 74, 119], "gis": "https://go.2gis.com/BKPcj", "height": 78, "heading": 10, "look": 40, "lookOut": 1.35, "model": "chicago"},
  {"id": 2, "name": "GREY", "address": "Куттубаева 15/10", "coords": [74.613972, 42.812016], "approx": false, "floors": 16, "size": [69, 24], "gis": "https://go.2gis.com/G1bnf", "height": 68, "heading": -52, "look": -150, "lookOut": 0.6, "model": "grey"},
  {"id": 3, "name": "Medina", "address": "Жумабека 59", "coords": [74.621277, 42.882506], "approx": true, "floors": 12, "size": [52, 34], "site": [-27, -18, 27, 16], "gis": null, "height": 50, "heading": 1, "look": -35, "lookOut": 0.2, "model": "medina"},
  {"id": 4, "name": "METROPOLE", "address": "Герцена 5", "coords": [74.622794, 42.866755], "approx": true, "floors": 20, "size": [72, 63], "site": [-36, -52, 36, 11], "gis": null, "height": 75, "heading": -85, "look": 105, "lookOut": 0.6, "model": "metropole"},
  {"id": 5, "name": "Mono", "address": "Коёнкозова 130", "coords": [74.59363, 42.882246], "approx": false, "floors": 10, "size": [38, 24], "gis": null, "height": 37, "heading": -4, "look": 38, "model": "mono"},
  {"id": 6, "name": "Munchen", "address": "ул. Абдрахманова, центр (рядом пр. Жибек-Жолу)", "coords": [74.612118, 42.886092], "approx": false, "floors": 14, "size": [21.5, 48.5], "gis": "https://go.2gis.com/fGgBh", "height": 51, "heading": 1, "model": "munchen"},
  {"id": 7, "name": "ONIS", "address": "ул. Тыныстанова, 93", "coords": [74.60807, 42.855555], "approx": false, "floors": 14, "size": [45.6, 23], "gis": "https://2gis.kg/bishkek/geo/15763234350969930/74.60807%2C42.855555?m=74.608255%2C42.855634%2F18.69", "height": 54, "heading": -93, "look": 118, "lookOut": 0.2, "model": "onis"},
  {"id": 8, "name": "OPTIMUM", "address": "пр. Жибек-Жолу 409", "coords": [74.610917, 42.88519], "approx": true, "floors": 12, "size": [40, 24], "gis": null, "height": 44, "heading": 5, "look": 32, "model": "optimum"},
  {"id": 9, "name": "RED TOWN", "address": "ул. Садырбаева 89", "coords": [74.559595, 42.845283], "approx": false, "floors": null, "size": [60, 90], "site": [-50, -50, 25, 45], "gis": "https://go.2gis.com/lNgX3", "height": 76, "heading": 12, "look": -76, "lookOut": 0.8, "model": "redtown"},
];
