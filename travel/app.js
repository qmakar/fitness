'use strict';
/* Путешествия — карта посещённых стран, областей и мест.
   Данные хранятся только в localStorage телефона. */

const KEY = 'travel-v1';
const BUILD = 65;  // номер версии приложения; тот же номер лежит в version.txt на сайте
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CONT_COL = { 'Европа': '#6f8bff', 'Азия': '#ff5f9e', 'Африка': '#ffa94d', 'Северная Америка': '#2fd0b5', 'Южная Америка': '#93dd5c', 'Океания': '#4cc3ff', 'Антарктида': '#c9d3ff' };
/* Регионы мира: свои цвета, соседние регионы заметно различаются */
const WREG = [
  { k: 'neu', n: 'Северная Европа', c: '#5b8cff', s: ['Northern Europe'] },
  { k: 'weu', n: 'Западная Европа', c: '#a17bff', s: ['Western Europe'] },
  { k: 'seu', n: 'Южная Европа', c: '#ff6f91', s: ['Southern Europe'] },
  { k: 'eeu', n: 'Восточная Европа', c: '#36c9b4', s: ['Eastern Europe'] },
  { k: 'cau', n: 'Кавказ', c: '#ffd166', ids: ['GE', 'AM', 'AZ'] },
  { k: 'me', n: 'Ближний Восток', c: '#ff9f43', s: ['Western Asia'], ids: ['IR'] },
  { k: 'ca', n: 'Средняя Азия', c: '#c084fc', s: ['Central Asia'] },
  { k: 'sa', n: 'Южная Азия', c: '#f15bb5', s: ['Southern Asia'] },
  { k: 'ea', n: 'Восточная Азия', c: '#ff5a5f', s: ['Eastern Asia'] },
  { k: 'sea', n: 'Юго-Восточная Азия', c: '#2ee59d', s: ['South-Eastern Asia'] },
  { k: 'naf', n: 'Северная Африка', c: '#e6c35c', s: ['Northern Africa'] },
  { k: 'waf', n: 'Западная Африка', c: '#9bd45f', s: ['Western Africa'] },
  { k: 'maf', n: 'Центральная Африка', c: '#4cc9f0', s: ['Middle Africa'] },
  { k: 'eaf', n: 'Восточная Африка', c: '#ff8c42', s: ['Eastern Africa'] },
  { k: 'saf', n: 'Южная Африка', c: '#b388eb', s: ['Southern Africa'] },
  { k: 'nam', n: 'Северная Америка', c: '#4895ef', s: ['Northern America'] },
  { k: 'cam', n: 'Центральная Америка', c: '#ff70a6', s: ['Central America'] },
  { k: 'car', n: 'Карибы', c: '#ffd670', s: ['Caribbean'] },
  { k: 'sam', n: 'Южная Америка', c: '#7ae582', s: ['South America'] },
  { k: 'oce', n: 'Австралия и Океания', c: '#56cfe1', s: ['Australia and New Zealand', 'Melanesia', 'Micronesia', 'Polynesia', 'Seven seas (open ocean)'] },
  { k: 'ant', n: 'Антарктида', c: '#cfd8ff', s: ['Antarctica'] },
];
const WREG_BY = {};
function wreg(id) {
  if (WREG_BY[id]) return WREG_BY[id];
  const sub = META[id]?.s;
  return WREG_BY[id] = WREG.find(r => r.ids?.includes(id)) || WREG.find(r => r.s?.includes(sub)) || WREG[WREG.length - 2];
}
const PALETTES = {
  world: { n: 'По регионам мира', d: 'Европа, Ближний Восток, Юго-Восточная Азия… — у каждого свой цвет' },
  cont: { n: 'По частям света', d: 'Шесть частей света, соседние страны — оттенками' },
  mono: { n: 'Один цвет', d: 'Все посещённые страны одним цветом' },
};
const SHADE = [0, -8, 7, -3, 11, -12, 4];
const LAND = '#1b2135', LAND_DIM = '#141a2b', BORDER = '#2f3852', OCEAN = '#0a0f1e';
const STATUS = {
  visited: { n: 'Был', e: '✈️', c: '#ff5fa2' },
  lived: { n: 'Жил', e: '🏡', c: '#ffcc66' },
  want: { n: 'Хочу', e: '⭐', c: '#9fb4ff' },
};
const CONTS = ['Европа', 'Азия', 'Африка', 'Северная Америка', 'Южная Америка', 'Океания'];
const CONT_SHORT = { 'Северная Америка': 'Сев. Америка', 'Южная Америка': 'Юж. Америка' };
const MON_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_S = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MON_N = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

/* ---------------- Состояние ---------------- */
let S = load();
function blank() { return { countries: {}, regions: {}, places: [], trips: [], settings: { palette: 'world', globe: true, pv: 2 } }; }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.countries) { s.regions ||= {}; s.places ||= []; s.trips ||= []; s.settings = { ...blank().settings, ...(s.settings || {}) }; if (!PALETTES[s.settings.palette] || s.settings.pv !== 2) { s.settings.palette = 'world'; s.settings.pv = 2; } return s; }
  } catch (e) { }
  return blank();
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

let META = {}, WORLD = null, FEAT = {}, BBOX = {}, CITIES = null;
let map, mode = 'world', activeCountry = null, regionGeo = null, selected = null, previewPlace = null;

/* ---------------- Утилиты ---------------- */
const flag = id => id && id.length === 2 ? String.fromCodePoint(...[...id.toUpperCase()].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : '🏳️';
function plural(n, a, b, c) { n = Math.abs(n) % 100; const m = n % 10; if (n > 10 && n < 20) return c; if (m > 1 && m < 5) return b; if (m === 1) return a; return c; }
const pl = (n, a, b, c) => `${n} ${plural(n, a, b, c)}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => new Date().toISOString().slice(0, 10);
function shade(hex, dl) {
  let r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0, l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  l = Math.min(.85, Math.max(.3, l + dl / 100));
  const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
function colorOf(id) {
  const m = META[id], p = S.settings.palette;
  if (p === 'mono') return '#ff5fa2';
  const base = p === 'world' ? wreg(id).c : (CONT_COL[m?.c] || '#ff5fa2');
  return shade(base, SHADE[((m?.mc || 1) - 1) % SHADE.length] * (p === 'world' ? 0.6 : 1));
}
function isVisited(id) { const c = S.countries[id]; return !!c && (c.s === 'visited' || c.s === 'lived'); }
function cname(id) { return META[id]?.n || id; }
function fmtDate(d) { if (!d) return ''; const [y, m, dd] = d.split('-').map(Number); return `${dd} ${MON_G[m - 1]} ${y}`; }
function fmtRange(f, t) {
  if (!f) return '';
  if (!t || t === f) return fmtDate(f);
  const [y1, m1, d1] = f.split('-').map(Number), [y2, m2, d2] = t.split('-').map(Number);
  if (y1 === y2 && m1 === m2) return `${d1}–${d2} ${MON_G[m1 - 1]} ${y1}`;
  if (y1 === y2) return `${d1} ${MON_S[m1 - 1]} – ${d2} ${MON_S[m2 - 1]} ${y1}`;
  return `${d1} ${MON_S[m1 - 1]} ${y1} – ${d2} ${MON_S[m2 - 1]} ${y2}`;
}
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 2200); }
function haptic() { try { navigator.vibrate && navigator.vibrate(8); } catch (e) { } }

/* bbox страны по крупным частям (чтобы Франция не тянула Гвиану, а Россия — Чукотку за 180°) */
function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); }
function polysOf(g) { return g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; }
function bboxOf(geom, share = 0.2) {
  const polys = polysOf(geom).map(p => {
    const lat = p[0].reduce((s, c) => s + c[1], 0) / p[0].length;
    return { p, a: ringArea(p[0]) * Math.cos(lat * Math.PI / 180) };
  });
  const max = Math.max(...polys.map(x => x.a));
  let w = 180, s = 90, e = -180, n = -90;
  polys.filter(x => x.a >= max * share).forEach(x => x.p[0].forEach(([lo, la]) => { w = Math.min(w, lo); e = Math.max(e, lo); s = Math.min(s, la); n = Math.max(n, la); }));
  return [[w, s], [e, n]];
}
/* Контуры для линий границ без «шва» по 180-му меридиану (там данные разрезаны, например Чукотка) */
function outlines(fc) {
  const seam = (a, b) => Math.abs(a[0]) > 179.99 && Math.abs(b[0]) > 179.99 && Math.sign(a[0]) === Math.sign(b[0]);
  return { type: 'FeatureCollection', features: fc.features.map(f => {
    const lines = [];
    polysOf(f.geometry).forEach(p => p.forEach(r => {
      let cur = [r[0]];
      for (let i = 1; i < r.length; i++) {
        if (seam(r[i - 1], r[i])) { if (cur.length > 1) lines.push(cur); cur = [r[i]]; } else cur.push(r[i]);
      }
      if (cur.length > 1) lines.push(cur);
    }));
    return { type: 'Feature', properties: { id: f.properties.id }, geometry: { type: 'MultiLineString', coordinates: lines } };
  }) };
}
/* Мини-страны (меньше 2,2 тыс. км²) и островные государства — один кружок у столицы;
   сами острова островных стран дополнительно обводятся, чтобы не пропадали при отдалении */
const SMALL = new Set(), ISL = new Set();
function smallPoints() {
  const fs = [];
  for (const id in META) {
    const m = META[id], f = FEAT[id];
    if (!f || id === 'AQ') continue;
    const parts = polysOf(f.geometry);
    const arch = (parts.length >= 5 && m.a < 30000) || (parts.length >= 2 && m.a < 3000);
    if (arch) {
      SMALL.add(id); ISL.add(id);
      fs.push({ type: 'Feature', properties: { id, p: 0 }, geometry: { type: 'Point', coordinates: [m.lx, m.ly] } });  // один кружок у столицы
    } else if (m.a < 2200) {
      SMALL.add(id);
      fs.push({ type: 'Feature', properties: { id, p: 0 }, geometry: { type: 'Point', coordinates: [m.lx, m.ly] } });
    }
  }
  return SMALLFC = { type: 'FeatureCollection', features: fs };
}
let SMALLFC = null;
function inRing(pt, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; }
function inGeom(pt, g) { return polysOf(g).some(p => inRing(pt, p[0]) && !p.slice(1).some(h => inRing(pt, h))); }
function countryAt(lon, lat) {
  for (const id in FEAT) { const b = FEAT[id].bb; if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue; if (inGeom([lon, lat], FEAT[id].geometry)) return id; }
  return null;
}

/* ---------------- Загрузка ---------------- */
async function boot() {
  const [meta, topo] = await Promise.all([fetch('data/meta.json').then(r => r.json()), fetch('data/countries.json').then(r => r.json())]);
  META = meta;
  WORLD = topojson.feature(topo, topo.objects[Object.keys(topo.objects)[0]]);
  WORLD.features.forEach(f => {
    const id = f.properties.id; f.id = undefined; FEAT[id] = f;
    if (META[id]) META[id].a = f.properties.a;
    let w = 180, s = 90, e = -180, n = -90;
    polysOf(f.geometry).forEach(p => p[0].forEach(([lo, la]) => { w = Math.min(w, lo); e = Math.max(e, lo); s = Math.min(s, la); n = Math.max(n, la); }));
    f.bb = [w, s, e, n];
    BBOX[id] = bboxOf(f.geometry);
  });
  initMap();
  renderHud();
}

function applyProjection() {
  document.body.classList.toggle('flat', !S.settings.globe);
  map.setProjection({ type: S.settings.globe ? 'globe' : 'mercator' });
  map.resize();
}
function initMap() {
  document.body.classList.toggle('flat', !S.settings.globe);
  map = new maplibregl.Map({
    container: 'map',
    attributionControl: false,
    center: [40, 35], zoom: 1.35, minZoom: 0.6, maxZoom: 12,
    dragRotate: false, pitchWithRotate: false, touchPitch: false,
    renderWorldCopies: true,
    canvasContextAttributes: { antialias: true, preserveDrawingBuffer: false },  // кадр для видео копируется сразу после отрисовки, без замедляющего режима
    style: {
      version: 8,
      projection: { type: S.settings.globe ? 'globe' : 'mercator' },
      sky: { 'atmosphere-blend': 0 },
      sources: {
        countries: { type: 'geojson', data: WORLD, promoteId: 'id', tolerance: 0.2, buffer: 256 },
        regions: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, promoteId: 'id', buffer: 256 },
        cborders: { type: 'geojson', data: outlines(WORLD), promoteId: 'id', tolerance: 0.05 },
        small: { type: 'geojson', data: smallPoints(), promoteId: 'id' },
        vregions: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, buffer: 256 },
        rborders: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, promoteId: 'id' },
        places: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      },
      layers: [
        { id: 'ocean', type: 'background', paint: { 'background-color': OCEAN } },
        {
          id: 'land', type: 'fill', source: 'countries', paint: {
            'fill-color': ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], ['to-color', ['feature-state', 'col']], LAND],
            'fill-opacity': ['case', ['boolean', ['feature-state', 'act'], false], 0, ['boolean', ['feature-state', 'dim'], false], 0.35, 1],
            'fill-antialias': false,
          }
        },
        { id: 'vreg-fill', type: 'fill', source: 'vregions', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'col'], 'fill-antialias': false } },
        { id: 'vreg-line', type: 'line', source: 'vregions', layout: { visibility: 'none' }, paint: { 'line-color': 'rgba(255,255,255,0.25)', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.3, 6, 0.9] } },
        { id: 'borders', type: 'line', source: 'cborders', paint: { 'line-opacity': ['case', ['boolean', ['feature-state', 'act'], false], 0, 1], 'line-color': BORDER, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 5, 1] } },
        {
          id: 'glow', type: 'line', source: 'cborders', layout: { 'line-join': 'round' }, paint: {
            'line-color': ['case', ['==', ['typeof', ['feature-state', 'glow']], 'string'], ['to-color', ['feature-state', 'glow']], '#000'],
            'line-opacity': ['case', ['==', ['typeof', ['feature-state', 'glow']], 'string'], 0.75, 0],
            'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.2, 6, 3], 'line-blur': 1.5,
          }
        },
        { id: 'isl-line', type: 'line', source: 'cborders', filter: ['in', ['get', 'id'], ['literal', [...ISL]]], layout: { 'line-join': 'round' }, paint: {
          'line-color': ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], ['to-color', ['feature-state', 'col']], '#4a5478'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.5, 6, 2],
          'line-opacity': ['case', ['boolean', ['feature-state', 'act'], false], 0, ['boolean', ['feature-state', 'dim'], false], 0.3, 1],
        } },
        { id: 'reg-fill', type: 'fill', source: 'regions', paint: {
          'fill-color': ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], ['to-color', ['feature-state', 'col']],
            ['==', ['typeof', ['feature-state', 'base']], 'string'], ['to-color', ['feature-state', 'base']], '#232b44'],
          'fill-opacity': 1, 'fill-antialias': false,
        } },
        { id: 'reg-line', type: 'line', source: 'rborders', paint: { 'line-color': 'rgba(255,255,255,0.22)', 'line-width': 0.8 } },
        { id: 'reg-sel', type: 'line', source: 'rborders', paint: { 'line-color': '#ffffff', 'line-width': 2.2, 'line-opacity': ['case', ['boolean', ['feature-state', 'sel'], false], 1, 0] } },
        { id: 'sel', type: 'line', source: 'cborders', paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-opacity': ['case', ['boolean', ['feature-state', 'sel'], false], 0.95, 0] } },
        /* маленькие страны: кружок поверх, чтобы их было видно и в них было легко попасть */
        { id: 'small-glow', type: 'circle', source: 'small', filter: ['has', 'id'], paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 5, 3, 7, 6, 15],
          'circle-color': ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], ['to-color', ['feature-state', 'col']], '#000'],
          'circle-opacity': ['interpolate', ['linear'], ['zoom'], 4.5, ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], 0.35, 0], 6.5, 0],
          'circle-blur': 0.9,
        } },
        { id: 'small-dot', type: 'circle', source: 'small', paint: {
          // вдали кружки маленькие (особенно серые), с приближением — нормального размера
          'circle-radius': ['interpolate', ['linear'], ['zoom'],
            1, ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], 2.4, 1.3],
            3, ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], 3.6, 2.2],
            5, ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], 6, 4.2],
            7, ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], 8.5, 6]],
          'circle-color': ['case', ['==', ['typeof', ['feature-state', 'col']], 'string'], ['to-color', ['feature-state', 'col']], '#3a4468'],
          'circle-stroke-color': ['case', ['boolean', ['feature-state', 'sel'], false], '#ffffff', ['==', ['typeof', ['feature-state', 'col']], 'string'], 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0.5)'],
          'circle-stroke-width': ['case', ['boolean', ['feature-state', 'sel'], false], 2, ['==', ['typeof', ['feature-state', 'col']], 'string'], 1.5, 0.7],
          'circle-opacity': ['interpolate', ['linear'], ['zoom'], 5.5, ['case', ['boolean', ['feature-state', 'act'], false], 0, ['boolean', ['feature-state', 'dim'], false], 0.3, 1], 7.5, 0],
          'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 5.5, ['case', ['boolean', ['feature-state', 'act'], false], 0, ['boolean', ['feature-state', 'dim'], false], 0.3, 1], 7.5, 0],
        } },
        { id: 'pl-glow', type: 'circle', source: 'places', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 5, 8, 14], 'circle-color': ['get', 'c'], 'circle-opacity': 0.28, 'circle-blur': 0.8 } },
        { id: 'pl-dot', type: 'circle', source: 'places', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 2.2, 8, 5.5], 'circle-color': '#ffffff', 'circle-stroke-color': ['get', 'c'], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 1, 1, 8, 2.5] } },
      ],
    },
  });
  map.on('load', () => {
    applyCountries(); renderPlaces(); refreshVisitedRegions();
    // озёра (Мёртвое море, Байкал, Великие озёра…) — только при проигрывании маршрута
    fetch('data/lakes.json').then(r => r.json()).then(topo => {
      map.addSource('lakes', { type: 'geojson', data: topojson.feature(topo, topo.objects.lakes), tolerance: 0.3 });
      map.addLayer({ id: 'lakes', type: 'fill', source: 'lakes', layout: { visibility: document.body.classList.contains('playing') ? 'visible' : 'none' }, paint: { 'fill-color': OCEAN, 'fill-antialias': false } }, 'borders');
      map.addLayer({ id: 'lakes-line', type: 'line', source: 'lakes', layout: { visibility: document.body.classList.contains('playing') ? 'visible' : 'none' }, paint: { 'line-color': BORDER, 'line-width': 0.5, 'line-opacity': 0.6 } }, 'borders');
    }).catch(() => { });
    setTimeout(() => $('#splash').classList.add('out'), 250);
    setTimeout(() => $('#splash').remove(), 900);
    // плавное вращение-приветствие
    if (!Object.keys(S.countries).length) map.easeTo({ center: [60, 30], duration: 2600 });
  });
  map.on('click', onMapClick);
  map.on('move', spaceParallax);
  // долгое нажатие — добавить место
  let lp = null;
  const cancel = () => { clearTimeout(lp); lp = null; };
  map.on('touchstart', e => { if (e.originalEvent.touches.length !== 1) return cancel(); const ll = e.lngLat; lp = setTimeout(() => { lp = null; haptic(); addPlaceAt(ll.lng, ll.lat); }, 600); });
  map.on('touchmove', cancel); map.on('touchend', cancel); map.on('touchcancel', cancel); map.on('movestart', cancel);
  map.on('contextmenu', e => addPlaceAt(e.lngLat.lng, e.lngLat.lat));
}

/* ---------------- Раскраска ---------------- */
function applyCountries() {
  if (!map?.getSource('countries')) return;
  for (const id in FEAT) {
    const c = S.countries[id];
    let col = null, glow = null;
    if (c?.s === 'visited') col = colorOf(id);
    else if (c?.s === 'lived') { col = colorOf(id); glow = '#ffd98a'; }
    else if (c?.s === 'want') { col = '#2a3560'; glow = '#9fb4ff'; }
    else if (Object.values(S.regions).some(r => r.c === id)) col = colorOf(id);
    if (document.body.classList.contains('playing')) { col = c && (c.s === 'visited' || c.s === 'lived') ? mix(colorOf(id), LAND, 0.22) : null; glow = null; }
    const full = col;
    if (regionsView() && mode === 'world' && col && c?.s !== 'want') { col = mix(colorOf(id), LAND, 0.16); glow = null; }
    if (mode === 'country' && id === activeCountry) { col = '#232b44'; glow = null; }
    const st = { col, glow, dim: mode === 'country' && id !== activeCountry, act: mode === 'country' && id === activeCountry, sel: id === selected && mode === 'world' };
    map.setFeatureState({ source: 'countries', id }, st); map.setFeatureState({ source: 'cborders', id }, st);
    if (SMALL.has(id)) map.setFeatureState({ source: 'small', id }, { ...st, col: full });
  }
  renderHud();
}
/* Цвета округов внутри страны (федеральные округа России, регионы Турции, штаты США по частям и т. д.) */
const GROUP_PAL = ['#5b8cff', '#ff6f91', '#2ee59d', '#ffb04d', '#a17bff', '#4cc9f0', '#ff5a5f', '#e6c35c', '#36c9b4', '#f15bb5'];
let GROUPS = [];
function mix(a, b, t) { const h = (x, i) => parseInt(x.slice(1 + i * 2, 3 + i * 2), 16); return '#' + [0, 1, 2].map(i => Math.round(h(a, i) * t + h(b, i) * (1 - t)).toString(16).padStart(2, '0')).join(''); }
function buildGroups(geo = regionGeo) {
  const by = {};
  geo.features.forEach(f => {
    const g = f.properties.g; if (!g) return;
    const r = polysOf(f.geometry)[0]?.[0] || [[0, 0]];
    const lon = r.reduce((s, c) => s + c[0], 0) / r.length, lat = r.reduce((s, c) => s + c[1], 0) / r.length;
    (by[g] ||= { n: g, ids: [], lon: 0, lat: 0 }); by[g].ids.push(f.properties.id); by[g].lon += lon; by[g].lat += lat;
  });
  const gs = Object.values(by).map(g => ({ ...g, lon: g.lon / g.ids.length, lat: g.lat / g.ids.length }))
    .sort((a, b) => (a.lon + a.lat * 0.3) - (b.lon + b.lat * 0.3));
  gs.forEach((g, i) => g.c = GROUP_PAL[i % GROUP_PAL.length]);
  if (geo === regionGeo) GROUPS = gs;
  return gs;
}
/* Если регионы страны пересобраны (реформы), переносим старые отметки на новые регионы */
function migrateRegions(iso, geo) {
  const ids = new Set(geo.features.map(f => f.properties.id)), map2 = {};
  geo.features.forEach(f => [].concat(f.properties.old || []).forEach(o => (map2[o] ||= []).push(f)));
  let changed = false;
  for (const k of Object.keys(S.regions)) {
    const r = S.regions[k]; if (r.c !== iso || ids.has(k)) continue;
    delete S.regions[k]; changed = true;
    (map2[k] || []).forEach(f => {  // регион мог разделиться на несколько (например, регион Франции → департаменты)
      const n = S.regions[f.properties.id] ||= { c: iso, n: f.properties.n, a: f.properties.a || 0, v: [] };
      (r.v || []).forEach(v => { if (!n.v.some(x => x.f === v.f && x.t === v.t)) n.v.push(v); });
    });
  }
  if (changed) save();
}
/* Режим «Регионы»: на всей карте закрашены только отмеченные регионы */
const REGCACHE = {};
async function loadRegions(iso) {
  if (REGCACHE[iso]) return REGCACHE[iso];
  const topo = await fetch(`data/regions/${iso}.json`).then(r => r.json());
  const geo = topojson.feature(topo, topo.objects[Object.keys(topo.objects)[0]]);
  geo.features.forEach(f => { f.id = undefined; });
  migrateRegions(iso, geo);
  return REGCACHE[iso] = { geo, groups: buildGroups(geo) };
}
const regionsView = () => S.settings.view === 'regions';
let vregToken = 0;
async function refreshVisitedRegions() {
  if (!map?.getSource('vregions')) return;
  const tok = ++vregToken;
  const show = regionsView() && mode === 'world';
  map.setLayoutProperty('vreg-fill', 'visibility', show ? 'visible' : 'none');
  map.setLayoutProperty('vreg-line', 'visibility', show ? 'visible' : 'none');
  if (!show) return;
  const isos = [...new Set(Object.values(S.regions).map(r => r.c))];
  const fs = [];
  for (const iso of isos) {
    let d; try { d = await loadRegions(iso); } catch (e) { continue; }
    d.geo.features.forEach(f => {
      if (!S.regions[f.properties.id]) return;
      const g = d.groups.find(g => g.n === f.properties.g);
      const col = g ? g.c : shade(colorOf(iso), SHADE[((f.properties.mc || 1) - 1) % SHADE.length] * 0.8);
      fs.push({ type: 'Feature', properties: { col }, geometry: f.geometry });
    });
  }
  if (tok !== vregToken) return;
  map.getSource('vregions').setData({ type: 'FeatureCollection', features: fs });
}
function setView(v) {
  S.settings.view = v; save();
  document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  applyCountries(); refreshVisitedRegions();
  if (v === 'regions' && !Object.keys(S.regions).length) toast('Отметьте регионы внутри стран — они появятся здесь');
}
const groupOf = f => GROUPS.find(g => g.n === f.properties.g);
const shortGroup = n => n.replace(' федеральный округ', '');
function regionColor(f) {
  const g = groupOf(f); if (g) return g.c;
  return shade(colorOf(activeCountry), SHADE[((f.properties.mc || 1) - 1) % SHADE.length] * 0.8);
}
function applyRegions() {
  if (!regionGeo) return;
  regionGeo.features.forEach(f => {
    const g = groupOf(f);
    map.setFeatureState({ source: 'regions', id: f.properties.id }, { col: S.regions[f.properties.id] ? regionColor(f) : null, base: g ? mix(g.c, '#232b44', 0.2) : null });
  });
  updateCountryBar();
}
function renderPlaces() {
  const fs = S.places.map(p => ({ type: 'Feature', properties: { id: p.id, c: p.k === 'city' ? '#ff5fa2' : '#ffb36b' }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } }));
  if (previewPlace) fs.push({ type: 'Feature', properties: { id: '_preview', c: '#ffffff' }, geometry: { type: 'Point', coordinates: [previewPlace.lon, previewPlace.lat] } });
  map?.getSource('places')?.setData({ type: 'FeatureCollection', features: fs });
}

/* ---------------- Подсчёты ---------------- */
function stats() {
  const ids = Object.keys(S.countries).filter(isVisited);
  const countries = ids.filter(id => META[id]?.t === 1);
  const terr = ids.filter(id => META[id] && META[id].t !== 1);
  const total = Object.values(META).filter(m => m.t === 1).length;
  const landTotal = Object.entries(META).reduce((s, [id, m]) => s + (id === 'AQ' ? 0 : (m.a || 0)), 0);
  const land = ids.reduce((s, id) => s + (id === 'AQ' ? 0 : (META[id]?.a || 0)), 0);
  const want = Object.keys(S.countries).filter(id => S.countries[id].s === 'want');
  const lived = ids.filter(id => S.countries[id].s === 'lived');
  return { ids, countries, terr, total, landPct: landTotal ? land / landTotal * 100 : 0, want, lived,
    regions: Object.keys(S.regions).length, places: S.places.length };
}
function renderHud() {
  const s = stats();
  $('#hudCount').textContent = s.countries.length;
  $('#hudWord').textContent = plural(s.countries.length, 'страна', 'страны', 'стран');
  const pct = s.countries.length / s.total * 100;
  const bits = [`${pct < 10 ? pct.toFixed(1) : Math.round(pct)}% мира`];
  if (s.regions) bits.push(pl(s.regions, 'регион', 'региона', 'регионов'));
  if (s.places) bits.push(pl(s.places, 'место', 'места', 'мест'));
  $('#hudSub').textContent = s.countries.length || s.places ? bits.join(' · ') : 'Нажмите на страну, чтобы отметить';
  if (regionsView()) { const nc = new Set(Object.values(S.regions).map(r => r.c)).size; $('#hudSub').textContent = s.regions ? `${pl(s.regions, 'регион', 'региона', 'регионов')} в ${pl(nc, 'стране', 'странах', 'странах')}` : 'Регионы отмечаются внутри стран'; }
  $('#hudRing').innerHTML = ring(pct, 46, 5);
}
function ring(pct, size, w, id = 'rg' + Math.random().toString(36).slice(2, 7), solid = null) {
  const r = (size - w) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.min(pct, 100) / 100);
  return `<svg viewBox="0 0 ${size} ${size}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset=".55" stop-color="#ff5fa2"/><stop offset="1" stop-color="#ffb36b"/></linearGradient></defs>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="rgba(255,255,255,.09)" stroke-width="${w}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${solid || `url(#${id})`}" stroke-width="${w}" stroke-dasharray="${c}" stroke-dashoffset="${off}" stroke-linecap="round"/></svg>`;
}
function regionCount(id) { return Object.values(S.regions).filter(r => r.c === id).length; }
function placesIn(id) { return S.places.filter(p => p.c === id); }
function years(id) {
  const ys = new Set();
  (S.countries[id]?.visits || []).forEach(v => { if (v.f) ys.add(+v.f.slice(0, 4)); else if (v.y) ys.add(+v.y); });
  Object.values(S.regions).filter(r => r.c === id).forEach(r => (r.v || []).forEach(v => v.f && ys.add(+v.f.slice(0, 4))));
  placesIn(id).forEach(p => p.d && ys.add(+p.d.slice(0, 4)));
  return [...ys].sort();
}

/* ---------------- Клики по карте ---------------- */
function onMapClick(e) {
  if (!$('#pinMode').classList.contains('hidden')) return;
  const pad = 10, box = [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]];
  const pl = map.queryRenderedFeatures(box, { layers: ['pl-dot'] }).find(f => f.properties.id !== '_preview');
  if (pl) { const p = S.places.find(x => x.id === pl.properties.id); if (p) return placeSheet(p); }
  if (mode === 'country') {
    const r = map.queryRenderedFeatures(e.point, { layers: ['reg-fill'] })[0];
    if (r) return tapRegion(r.properties.id);
    // нажали на щель между регионами внутри страны — берём ближайший регион, а не выходим
    const near = map.queryRenderedFeatures([[e.point.x - 18, e.point.y - 18], [e.point.x + 18, e.point.y + 18]], { layers: ['reg-fill'] });
    const land = map.queryRenderedFeatures(e.point, { layers: ['land'] })[0];
    if (near.length && (!land || land.properties.id === activeCountry)) {
      const best = near.map(f => ({ f, d: Math.min(...polysOf(f.geometry).flatMap(p => p[0]).map(c => { const q = map.project(c); return (q.x - e.point.x) ** 2 + (q.y - e.point.y) ** 2; })) })).sort((a, b) => a.d - b.d)[0];
      return tapRegion(best.f.properties.id);
    }
    if (land && land.properties.id === activeCountry) return;
    exitCountry();  // нажали мимо страны — сразу обратно к странам
    return;
  }
  const sm = map.getZoom() < 7.5 && map.queryRenderedFeatures([[e.point.x - 14, e.point.y - 14], [e.point.x + 14, e.point.y + 14]], { layers: ['small-dot'] })[0];
  if (sm) { keepVisible(e.point); return openCountry(sm.properties.id, false); }
  const c = map.queryRenderedFeatures(e.point, { layers: ['land'] })[0];
  if (c) { keepVisible(e.point); openCountry(c.properties.id, false); } else closeSheet();
}
function select(id) { selected = id; applyCountries(); }

/* ---------------- Нижняя карточка ---------------- */
let sheetKey = null;
function openSheet(html, onMount, key = null) {
  const sh = $('#sheet'), body = $('#sheetBody');
  const wasOpen = !sh.classList.contains('hidden') && sh.style.transform === '';
  const keep = wasOpen && key && key === sheetKey ? body.scrollTop : 0;
  sheetKey = key;
  body.innerHTML = html;
  if (!wasOpen) {
    sh.classList.remove('full', 'hidden');
    sh.style.transform = 'translateY(100%)';
    requestAnimationFrame(() => requestAnimationFrame(() => { sh.style.transform = ''; }));
  }
  body.scrollTop = keep;
  onMount && onMount(body);
}
function closeSheet() {
  const sh = $('#sheet'); if (sh.classList.contains('hidden')) return;
  sheetKey = null;
  sh.style.transform = 'translateY(105%)';
  setTimeout(() => { sh.classList.add('hidden'); sh.classList.remove('full'); sh.style.transform = ''; }, 280);
  if (previewPlace) { previewPlace = null; renderPlaces(); }
  if (mode === 'world') select(null);
  else map.getSource('regions') && regionGeo && regionGeo.features.forEach(f => map.setFeatureState({ source: 'rborders', id: f.properties.id }, { sel: false }));
}
(function sheetDrag() {
  let y0 = null, dy = 0, moved = false; const g = $('#grab'), sh = $('#sheet');
  g.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; moved = false; sh.style.transition = 'none'; }, { passive: true });
  g.addEventListener('touchmove', e => {
    if (y0 === null) return; dy = e.touches[0].clientY - y0; moved = Math.abs(dy) > 6;
    sh.style.transform = `translateY(${Math.max(dy, -40)}px)`;
  }, { passive: true });
  g.addEventListener('touchend', () => {
    sh.style.transition = ''; sh.style.transform = '';
    if (dy < -40) sh.classList.add('full');
    else if (dy > 70) { if (sh.classList.contains('full')) sh.classList.remove('full'); else closeSheet(); }
    y0 = null; if (moved) g.dataset.skip = '1';
  });
  g.addEventListener('click', () => { if (g.dataset.skip) { delete g.dataset.skip; return; } sh.classList.toggle('full'); });
})();
/* Карточка занимает нижнюю половину: если нажатое место под ней — сдвигаем карту, не меняя масштаб */
function keepVisible(pt) {
  if (innerWidth >= 760) return;
  const top = innerHeight * 0.64, want = innerHeight * 0.35;
  if (pt.y > top - 30) map.panBy([0, pt.y - want], { duration: 500 });
}
const X_BTN = `<button class="sh-x" data-close><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
const IC = {
  layers: '<svg viewBox="0 0 24 24"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 3v13M7 11l5 5 5-5"/><path d="M4 21h16"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 16V3M7 8l5-5 5 5"/><path d="M4 21h16"/></svg>',
  table: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>',
};
$('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });

/* ----- Страна ----- */
function openCountry(id, fly = true) {
  if (!META[id]) return;
  if (mode === 'world') { select(id); if (fly) flyCountry(id, { bottom: Math.round(innerHeight * 0.36) + 10 }); }
  renderCountrySheet(id);
}
function flyCountry(id, pad = {}) {
  const b = BBOX[id]; if (!b) return;
  const wide = innerWidth >= 760;
  map.fitBounds(b, { padding: { top: 110, left: 30, right: wide ? 470 : 30, bottom: wide ? 40 : 120, ...(wide ? { bottom: 40 } : pad) }, maxZoom: 6.5, duration: 1400, essential: true });
}
function renderCountrySheet(id) {
  const m = META[id], c = S.countries[id] || {}, rc = regionCount(id), pls = placesIn(id);
  const visits = (c.visits || []).slice().sort((a, b) => (b.f || String(b.y || '')).localeCompare(a.f || String(a.y || '')));
  const sub = [wreg(id).n, m.t === 1 ? null : 'территория'].filter(Boolean).join(' · ');
  const hasRegions = (m.r || 0) > 1;
  openSheet(`
    <div class="sh-head"><div class="sh-flag">${flag(id)}</div><div class="sh-tit"><div class="sh-t">${esc(m.n)}</div><div class="sh-s">${esc(sub)}</div></div>${X_BTN}</div>
    <div class="status">
      <button data-st="" class="${!c.s ? 'on' : ''}"><span class="e">○</span>Не был</button>
      ${Object.entries(STATUS).map(([k, v]) => `<button data-st="${k}" class="${c.s === k ? 'on' : ''}" style="--c:${v.c}"><span class="e">${v.e}</span>${v.n}</button>`).join('')}
    </div>
    ${hasRegions ? `<div class="sh-sec"><button class="big-action" data-regions>
      <div class="ba-ic">${IC.layers}</div>
      <div style="flex:1;min-width:0"><div class="ba-t">Регионы</div><div class="ba-s">${rc ? `Отмечено ${rc} из ${m.r}` : `Отметьте, где были — ${m.r} ${plural(m.r, 'регион', 'региона', 'регионов')}`}</div>
      <div class="mini-bar"><i style="width:${rc / m.r * 100}%"></i></div></div></button></div>` : ''}
    <div class="sh-sec">
      <div class="sh-sec-h"><b>Поездки</b><span><button class="link" data-addyear style="margin-right:14px">+ Год</button><button class="link" data-addvisit>+ Даты</button></span></div>
      ${visits.length ? visits.map(v => `<div class="visit"><div class="vi">🗓</div><div class="vm"><div class="vt">${esc(v.f ? fmtRange(v.f, v.t) : v.y ? v.y + ' год' : 'Без даты')}</div>${v.note ? `<div class="vs">${esc(v.note)}</div>` : ''}</div>
        <button class="vx" data-editvisit="${v.id}">${IC.cal}</button></div>`).join('') : `<div class="visit" style="color:var(--dim)"><div class="vi">✈️</div><div class="vm"><div class="vs" style="white-space:normal">Добавьте даты поездок — они попадут в хронологию и статистику по годам</div></div></div>`}
    </div>
    <div class="sh-sec">
      <div class="sh-sec-h"><b>Города и места</b><button class="link" data-addplace>+ Добавить</button></div>
      ${pls.length ? pls.map(p => `<div class="visit" data-place="${p.id}"><div class="vi" style="background:rgba(255,179,107,.16)">${p.k === 'city' ? '🏙' : '📍'}</div><div class="vm"><div class="vt">${esc(p.n)}</div><div class="vs">${esc(p.d ? fmtDate(p.d) : (p.k === 'city' ? 'Город' : 'Место'))}</div></div></div>`).join('') : `<div class="visit" style="color:var(--dim)"><div class="vi" style="background:rgba(255,179,107,.16)">🏙</div><div class="vm"><div class="vs" style="white-space:normal">Найдите город или зажмите палец на карте, чтобы поставить точку</div></div></div>`}
    </div>
    <div class="sh-sec"><div class="sh-sec-h"><b>Заметка</b></div><textarea class="note" data-note placeholder="Впечатления, с кем ездили…">${esc(c.note || '')}</textarea></div>
  `, el => {
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { setStatus(id, b.dataset.st || null); haptic(); renderCountrySheet(id); });
    el.querySelector('[data-regions]')?.addEventListener('click', () => enterCountry(id));
    el.querySelector('[data-addvisit]').onclick = () => visitModal(id);
    el.querySelector('[data-addyear]').onclick = () => yearModal([id], () => renderCountrySheet(id));
    el.querySelectorAll('[data-editvisit]').forEach(b => b.onclick = () => visitModal(id, b.dataset.editvisit));
    el.querySelector('[data-addplace]').onclick = () => openSearch(id);
    el.querySelectorAll('[data-place]').forEach(b => b.onclick = () => { const p = S.places.find(x => x.id === b.dataset.place); map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 6) }); placeSheet(p); });
    const note = el.querySelector('[data-note]');
    note.oninput = () => { const r = S.countries[id] ||= { s: null, visits: [] }; r.note = note.value; save(); };
  }, 'c:' + id);
}
function setStatus(id, st) {
  const was = isVisited(id);
  const r = S.countries[id] ||= { s: null, visits: [] };
  if (!st && (regionCount(id) || placesIn(id).length)) {
    if (!confirm(`Убрать отметку? Регионы и места в стране (${regionCount(id) + placesIn(id).length}) тоже будут удалены.`)) return;
    for (const k in S.regions) if (S.regions[k].c === id) delete S.regions[k];
    S.places = S.places.filter(p => p.c !== id); renderPlaces();
  }
  r.s = st;
  if (!st && !(r.visits || []).length && !r.note) delete S.countries[id];
  save(); applyCountries();
  if ((st === 'visited' || st === 'lived') && !was) { const n = stats().countries.length; toast(`${flag(id)} ${cname(id)} — ${n}-я ${plural(n, 'страна', 'страна', 'страна')}`); }
}
function ensureVisited(id) { if (!id) return; const r = S.countries[id] ||= { s: null, visits: [] }; if (r.s !== 'visited' && r.s !== 'lived') r.s = 'visited'; }

/* ----- Поездка (даты) ----- */
function visitModal(id, vid) {
  const r = S.countries[id] ||= { s: null, visits: [] }; r.visits ||= [];
  const v = r.visits.find(x => x.id === vid) || { f: '', t: '', note: '' };
  modal(`<h3>${flag(id)} ${vid ? 'Поездка' : 'Новая поездка'}</h3><p>${esc(cname(id))}</p>
    <div class="two"><div class="field"><label>С</label><input type="date" id="vf" value="${v.f || ''}" max="2100-01-01"></div>
    <div class="field"><label>По</label><input type="date" id="vt" value="${v.t || ''}"></div></div>
    <div class="field"><label>Заметка</label><input id="vn" value="${esc(v.note || '')}" placeholder="Например: отпуск с друзьями"></div>
    <div class="modal-actions">${vid ? `<button class="btn danger" id="vdel">${IC.trash}</button>` : ''}<button class="btn" data-cancel>Отмена</button><button class="btn primary" id="vok">Сохранить</button></div>`, m => {
    m.querySelector('#vf').onchange = e => { const t = m.querySelector('#vt'); if (!t.value || t.value < e.target.value) t.value = e.target.value; };
    m.querySelector('#vok').onclick = () => {
      const f = m.querySelector('#vf').value, t = m.querySelector('#vt').value, note = m.querySelector('#vn').value.trim();
      if (!f) return toast('Укажите дату начала');
      if (vid) Object.assign(v, { f, t: t || f, note }); else r.visits.push({ id: uid(), f, t: t || f, note });
      if (!r.s || r.s === 'want') r.s = 'visited';
      save(); applyCountries(); closeModal(); renderCountrySheet(id);
    };
    m.querySelector('#vdel')?.addEventListener('click', () => { r.visits = r.visits.filter(x => x.id !== vid); save(); closeModal(); renderCountrySheet(id); });
  });
}

/* ----- Страны за год: выбрать год и одну или несколько стран ----- */
function yearModal(ids, done) {
  const now = new Date().getFullYear(); let year = now; const sel = new Set(ids || []);
  const draw = () => {
    const ok = $('#ymOk'); if (!ok) return;
    if (!ids) {
      const q = norm($('#ymQ').value || '');
      const list = Object.entries(META).filter(([id, m]) => m.t === 1 && (!q || norm(m.n).includes(q))).sort((a, b) => a[1].n.localeCompare(b[1].n, 'ru'));
      $('#ymList').innerHTML = list.map(([id, m]) => `<button class="ym-c ${sel.has(id) ? 'on' : ''}" data-c="${id}"><span>${flag(id)}</span>${esc(m.n)}${sel.has(id) ? '<i>✓</i>' : ''}</button>`).join('');
      $('#ymList').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { sel.has(b.dataset.c) ? sel.delete(b.dataset.c) : sel.add(b.dataset.c); draw(); });
    }
    ok.textContent = sel.size ? (ids ? `Добавить ${year} год` : `Добавить ${pl(sel.size, 'страну', 'страны', 'стран')} в ${year}`) : 'Выберите страны';
  };
  modal(`<h3>🗓 ${ids ? esc(cname(ids[0])) + ': год поездки' : 'Страны за год'}</h3>
    <div class="ym-years">${[0, 1, 2, 3, 4, 5].map(k => `<button data-y="${now - k}" class="${k ? '' : 'on'}">${now - k}</button>`).join('')}<input id="ymY" type="number" placeholder="другой" min="1950" max="${now}"></div>
    ${ids ? '' : `<div class="field" style="margin:10px 0 8px"><input id="ymQ" placeholder="Найти страну"></div><div id="ymList" class="ym-list"></div>`}
    <div class="modal-actions"><button class="btn" data-cancel>Отмена</button><button class="btn primary" id="ymOk"></button></div>`, m => {
    m.querySelectorAll('[data-y]').forEach(b => b.onclick = () => { year = +b.dataset.y; m.querySelectorAll('[data-y]').forEach(x => x.classList.toggle('on', x === b)); $('#ymY').value = ''; draw(); });
    $('#ymY').oninput = e => { if (+e.target.value > 1900) { year = +e.target.value; m.querySelectorAll('[data-y]').forEach(x => x.classList.remove('on')); draw(); } };
    $('#ymQ')?.addEventListener('input', draw);
    $('#ymOk').onclick = () => {
      if (!sel.size) return;
      sel.forEach(id => addYearVisit(id, year));
      save(); applyCountries(); closeModal(); toast(`🗓 ${year}: ${pl(sel.size, 'страна', 'страны', 'стран')}`); done && done();
    };
    draw();
  });
}
function addYearVisit(id, year) {
  ensureVisited(id);
  const r = S.countries[id]; r.visits ||= [];
  if (!r.visits.some(v => (v.f && +v.f.slice(0, 4) === year) || +v.y === year)) r.visits.push({ id: uid(), y: year });
}

/* ----- Режим регионов ----- */
async function enterCountry(id) {
  closeSheet();
  let topo;
  try { topo = await fetch(`data/regions/${id}.json`).then(r => { if (!r.ok) throw 0; return r.json(); }); }
  catch (e) { return toast('Нет данных о регионах'); }
  regionGeo = topojson.feature(topo, topo.objects[Object.keys(topo.objects)[0]]);
  migrateRegions(id, regionGeo);
  regionGeo.features.forEach(f => { f.id = undefined; const r = S.regions[f.properties.id]; if (r) { r.n = f.properties.n; r.a = f.properties.a || 0; } });
  save();
  mode = 'country'; activeCountry = id; selected = null;
  buildGroups();
  map.getSource('regions').setData(regionGeo); map.getSource('rborders').setData(outlines(regionGeo));
  map.once('idle', applyRegions);
  setTimeout(applyRegions, 300);
  applyCountries();
  $('#hud').classList.add('hidden'); $('#countryBar').classList.remove('hidden'); $('#viewSeg').classList.add('hidden');
  refreshVisitedRegions();
  $('#cbTitle').textContent = `${flag(id)} ${cname(id)}`;
  updateCountryBar();
  if (!regionCount(id)) toast('Нажимайте на регионы, где были');
}
function updateCountryBar() {
  if (mode !== 'country') return;
  const n = regionCount(activeCountry), t = regionGeo?.features.length || META[activeCountry].r || 1;
  const area = Object.values(S.regions).filter(r => r.c === activeCountry).reduce((s, r) => s + (r.a || 0), 0);
  const tot = regionGeo ? regionGeo.features.reduce((s, f) => s + (f.properties.a || 0), 0) : 0;
  $('#cbSub').textContent = `${n} из ${t} ${plural(t, 'региона', 'регионов', 'регионов')}` + (tot && n ? ` · ${Math.round(area / tot * 100)}% площади` : '');
  $('#cbBar').style.width = `${n / t * 100}%`;
  const gb = $('#groupBar');
  gb.classList.toggle('hidden', !GROUPS.length);
  gb.innerHTML = GROUPS.map((g, i) => { const v = g.ids.filter(id => S.regions[id]).length;
    return `<button class="gchip${v ? ' on' : ''}" data-g="${i}" style="--c:${g.c}"><i></i>${esc(shortGroup(g.n))}<b>${v}/${g.ids.length}</b></button>`; }).join('');
  gb.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
    const g = GROUPS[+b.dataset.g]; let w = 180, s = 90, e = -180, nn = -90;
    regionGeo.features.filter(f => f.properties.g === g.n).forEach(f => { const bb = bboxOf(f.geometry, 0.05); w = Math.min(w, bb[0][0]); s = Math.min(s, bb[0][1]); e = Math.max(e, bb[1][0]); nn = Math.max(nn, bb[1][1]); });
    map.fitBounds([[w, s], [e, nn]], { padding: { top: 150, bottom: 110, left: 30, right: 30 }, maxZoom: 7, duration: 1000 });
  });
}
function exitCountry() {
  if (mode !== 'country') return;
  regionGeo.features.forEach(f => { map.removeFeatureState({ source: 'regions', id: f.properties.id }); map.removeFeatureState({ source: 'rborders', id: f.properties.id }); });
  map.getSource('regions').setData({ type: 'FeatureCollection', features: [] }); map.getSource('rborders').setData({ type: 'FeatureCollection', features: [] });
  const id = activeCountry;
  mode = 'world'; activeCountry = null; regionGeo = null;
  $('#hud').classList.remove('hidden'); $('#countryBar').classList.add('hidden'); $('#groupBar').classList.add('hidden'); GROUPS = [];
  $('#viewSeg').classList.remove('hidden'); refreshVisitedRegions();
  closeSheet(); applyCountries();
  return id;
}
$('#btnBack').onclick = () => { const id = exitCountry(); if (id) setTimeout(() => openCountry(id), 50); };
function tapRegion(rid) {
  const f = regionGeo.features.find(x => x.properties.id === rid); if (!f) return;
  haptic();
  if (!S.regions[rid]) {
    S.regions[rid] = { c: activeCountry, n: f.properties.n, a: f.properties.a || 0, v: [] };
    ensureVisited(activeCountry); save(); applyCountries();
  }
  applyRegions();
  regionGeo.features.forEach(x => map.setFeatureState({ source: 'rborders', id: x.properties.id }, { sel: x.properties.id === rid }));
  regionSheet(rid, f);
}
function regionSheet(rid, f) {
  const r = S.regions[rid];
  const name = f?.properties.n || r?.n;
  const visits = (r?.v || []).slice().sort((a, b) => (b.f || '').localeCompare(a.f || ''));
  openSheet(`
    <div class="sh-head"><div class="sh-flag" style="font-size:34px">${flag(activeCountry)}</div><div class="sh-tit"><div class="sh-t">${esc(name)}</div><div class="sh-s">${f && groupOf(f) ? `<i class="gdot" style="background:${groupOf(f).c}"></i>${esc(f.properties.g)}` : `${esc(f?.properties.ty || 'Регион')} · ${esc(cname(activeCountry))}`}</div></div>${X_BTN}</div>
    <div class="status" style="grid-template-columns:1fr 1fr">
      <button data-v="0" class="${!r ? 'on' : ''}"><span class="e">○</span>Не был</button>
      <button data-v="1" class="${r ? 'on' : ''}" style="--c:${f ? regionColor(f) : colorOf(activeCountry)}"><span class="e">✓</span>Был здесь</button>
    </div>
    ${r ? `<div class="sh-sec"><div class="sh-sec-h"><b>Когда</b><button class="link" data-add>+ Дата</button></div>
      ${visits.length ? visits.map(v => `<div class="visit"><div class="vi">🗓</div><div class="vm"><div class="vt">${esc(fmtRange(v.f, v.t))}</div></div><button class="vx" data-del="${v.id}">${IC.trash}</button></div>`).join('')
        : `<div class="visit" style="color:var(--dim)"><div class="vi">🗓</div><div class="vm"><div class="vs" style="white-space:normal">Можно указать, когда вы здесь были</div></div></div>`}
    </div>` : ''}
  `, el => {
    el.querySelector('[data-v="0"]').onclick = () => { delete S.regions[rid]; save(); applyRegions(); applyCountries(); regionSheet(rid, f); };
    el.querySelector('[data-v="1"]').onclick = () => { if (!S.regions[rid]) tapRegion(rid); };
    el.querySelector('[data-add]')?.addEventListener('click', () => {
      modal(`<h3>${esc(name)}</h3><p>Когда вы здесь были?</p>
        <div class="two"><div class="field"><label>С</label><input type="date" id="vf"></div><div class="field"><label>По</label><input type="date" id="vt"></div></div>
        <div class="modal-actions"><button class="btn" data-cancel>Отмена</button><button class="btn primary" id="vok">Сохранить</button></div>`, m => {
        m.querySelector('#vf').onchange = e => { const t = m.querySelector('#vt'); if (!t.value || t.value < e.target.value) t.value = e.target.value; };
        m.querySelector('#vok').onclick = () => {
          const fv = m.querySelector('#vf').value, tv = m.querySelector('#vt').value; if (!fv) return toast('Укажите дату');
          r.v ||= []; r.v.push({ id: uid(), f: fv, t: tv || fv }); save(); closeModal(); regionSheet(rid, f);
        };
      });
    });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { r.v = r.v.filter(x => x.id !== b.dataset.del); save(); regionSheet(rid, f); });
  }, 'r:' + rid);
}

/* ----- Места и города ----- */
function placeSheet(p, isPreview = false) {
  const c = p.c;
  openSheet(`
    <div class="sh-head"><div class="sh-flag" style="font-size:38px">${p.k === 'city' ? '🏙' : '📍'}</div><div class="sh-tit"><div class="sh-t">${esc(p.n)}</div><div class="sh-s">${c ? `${flag(c)} ${esc(cname(c))}` : 'Место'}${p.pop ? ` · ${(p.pop / 1e6 >= 1 ? (p.pop / 1e6).toFixed(1) + ' млн' : Math.round(p.pop / 1000) + ' тыс')} жителей` : ''}</div></div>${X_BTN}</div>
    ${isPreview ? `<div class="sh-sec"><div class="field"><label>Когда были (необязательно)</label><input type="date" id="pd"></div>
      <button class="btn primary block" id="padd">${IC.plus} Я был здесь</button></div>`
      : `<div class="sh-sec">
        <div class="visit"><div class="vi">🗓</div><div class="vm"><div class="vt">${p.d ? esc(fmtDate(p.d)) : 'Дата не указана'}</div><div class="vs">Нажмите, чтобы изменить</div></div><button class="vx" data-edit>${IC.cal}</button></div>
        ${p.note ? `<div class="visit"><div class="vi">📝</div><div class="vm"><div class="vs" style="white-space:normal;color:var(--text)">${esc(p.note)}</div></div></div>` : ''}
        <div style="display:flex;gap:10px;margin-top:6px">${c ? `<button class="btn" style="flex:1" data-country>${flag(c)} Страна</button>` : ''}<button class="btn danger" data-del>${IC.trash} Удалить</button></div>
      </div>`}
  `, el => {
    el.querySelector('#padd')?.addEventListener('click', () => {
      const np = { id: uid(), n: p.n, lat: p.lat, lon: p.lon, c: p.c, k: p.k, d: el.querySelector('#pd').value || '' };
      S.places.push(np); ensureVisited(np.c); previewPlace = null; save(); renderPlaces(); applyCountries();
      toast(`${p.k === 'city' ? '🏙' : '📍'} ${p.n} добавлен${p.k === 'city' ? '' : 'о'}`); placeSheet(np);
    });
    el.querySelector('[data-edit]')?.addEventListener('click', () => placeModal(p));
    el.querySelector('[data-country]')?.addEventListener('click', () => { if (mode === 'country') exitCountry(); openCountry(c); });
    el.querySelector('[data-del]')?.addEventListener('click', () => { if (!confirm(`Удалить «${p.n}»?`)) return; S.places = S.places.filter(x => x.id !== p.id); save(); renderPlaces(); renderHud(); closeSheet(); });
  }, 'p:' + (p.id || 'preview'));
}
function placeModal(p) {
  modal(`<h3>${p.k === 'city' ? '🏙' : '📍'} ${esc(p.n)}</h3>
    <div class="field"><label>Название</label><input id="pn" value="${esc(p.n)}"></div>
    <div class="field"><label>Когда были</label><input type="date" id="pd" value="${p.d || ''}"></div>
    <div class="field"><label>Заметка</label><textarea id="pno" placeholder="Что запомнилось">${esc(p.note || '')}</textarea></div>
    <div class="modal-actions"><button class="btn" data-cancel>Отмена</button><button class="btn primary" id="pok">Сохранить</button></div>`, m => {
    m.querySelector('#pok').onclick = () => { p.n = m.querySelector('#pn').value.trim() || p.n; p.d = m.querySelector('#pd').value; p.note = m.querySelector('#pno').value.trim(); save(); closeModal(); placeSheet(p); };
  });
}
function showPreview(p) {
  previewPlace = p; renderPlaces();
  map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), p.k === 'city' ? 5.5 : 7), duration: 1300 });
  placeSheet(p, true);
}
async function addPlaceAt(lon, lat) {
  const c = countryAt(lon, lat);
  const p = { n: 'Новое место', lat, lon, c, k: 'place' };
  modal(`<h3>📍 Новое место</h3><p>${c ? `${flag(c)} ${esc(cname(c))}` : 'Вне границ стран'} · ${lat.toFixed(3)}, ${lon.toFixed(3)}</p>
    <div class="field"><label>Название</label><input id="pn" placeholder="Например: Озеро Рица"></div>
    <div class="field"><label>Когда были</label><input type="date" id="pd"></div>
    <div class="modal-actions"><button class="btn" data-cancel>Отмена</button><button class="btn primary" id="pok">Добавить</button></div>`, m => {
    const inp = m.querySelector('#pn');
    reverseName(lat, lon).then(n => { if (n && !inp.value) inp.placeholder = n, inp.dataset.auto = n; });
    m.querySelector('#pok').onclick = () => {
      p.n = inp.value.trim() || inp.dataset.auto || (c ? `Место в ${cname(c)}` : 'Место');
      const np = { id: uid(), ...p, d: m.querySelector('#pd').value || '' };
      S.places.push(np); ensureVisited(c); save(); renderPlaces(); applyCountries(); closeModal(); placeSheet(np); toast('📍 Место добавлено');
    };
  });
}
async function reverseName(lat, lon) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=jsonv2&accept-language=ru&zoom=12`).then(r => r.json());
    const a = r.address || {};
    return r.name || a.city || a.town || a.village || a.hamlet || a.suburb || a.county || a.state || '';
  } catch (e) { return ''; }
}

/* ----- Режим «поставить точку» ----- */
$('#fab').onclick = () => {
  closeSheet(); $('#pinMode').classList.remove('hidden'); $('#fab').classList.add('hidden'); $('#btnLocate').classList.add('hidden'); $('#tabs').classList.add('hidden');
  if (map.getZoom() < 3) map.easeTo({ zoom: 3.5 });
};
function pinOff() { $('#pinMode').classList.add('hidden'); $('#fab').classList.remove('hidden'); $('#btnLocate').classList.remove('hidden'); $('#tabs').classList.remove('hidden'); }
let pinPick = null;
$('#pinCancel').onclick = () => { pinOff(); if (pinPick) { const f = pinPick; pinPick = null; f(null); } };
$('#pinOk').onclick = () => {
  const r = $('#map').getBoundingClientRect();
  const ll = map.unproject([r.width / 2, r.height / 2]);
  pinOff();
  if (pinPick) { const f = pinPick; pinPick = null; return f(ll.lng, ll.lat); }
  addPlaceAt(ll.lng, ll.lat);
};
$('#btnLocate').onclick = () => {
  S.settings.globe = !S.settings.globe; save();
  applyProjection();
  toast(S.settings.globe ? '🌍 Глобус' : '🗺 Плоская карта');
};

/* ---------------- Модальное окно ---------------- */
function modal(html, onMount) {
  $('#modalCard').innerHTML = html; $('#modal').classList.remove('hidden');
  const m = $('#modalCard');
  m.querySelectorAll('[data-cancel]').forEach(b => b.onclick = closeModal);
  onMount && onMount(m);
}
function closeModal() { $('#modal').classList.add('hidden'); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------------- Поиск ---------------- */
let searchCountry = null, searchPick = null;
async function openSearch(onlyCountry = null, pick = null) {
  searchCountry = onlyCountry; searchPick = pick;
  $('#search').classList.remove('hidden');
  const inp = $('#searchInput');
  inp.value = ''; inp.placeholder = pick ? 'Город или место для маршрута' : onlyCountry ? `Город в стране: ${cname(onlyCountry)}` : 'Страна, город или место';
  setTimeout(() => inp.focus(), 50);
  renderSearch('');
  if (!CITIES) { CITIES = await fetch('data/cities.json').then(r => r.json()).catch(() => []); renderSearch(inp.value); }
}
$('#btnSearch').onclick = () => openSearch();
$('#searchClose').onclick = () => { $('#search').classList.add('hidden'); searchPick = null; };
$('#searchInput').addEventListener('input', e => renderSearch(e.target.value));
$('#searchInput').addEventListener('keydown', e => { if (e.key === 'Enter') onlineSearch(e.target.value); });
const norm = s => (s || '').toLowerCase().replace(/ё/g, 'е');
function renderSearch(q) {
  const out = $('#searchResults'); q = norm(q.trim());
  let html = '';
  if (!q) {
    if (searchCountry && CITIES) {
      const list = CITIES.filter(c => c[1] === searchCountry).slice(0, 40);
      html = `<div class="sr-h">Крупные города</div>` + list.map(cityRow).join('');
    } else html = `<div class="empty"><div class="big">🔎</div>Начните вводить название.<br>Если места нет в списке — нажмите «Найти в интернете»<br>или зажмите палец на карте.</div>`;
    out.innerHTML = html; bindSearch(); return;
  }
  if (!searchCountry && !searchPick) {
    const cs = Object.entries(META).filter(([id, m]) => norm(m.n).includes(q) || norm(m.en).includes(q))
      .sort((a, b) => (norm(a[1].n).startsWith(q) ? 0 : 1) - (norm(b[1].n).startsWith(q) ? 0 : 1)).slice(0, 8);
    if (cs.length) html += `<div class="sr-h">Страны</div>` + cs.map(([id, m]) => `<div class="sr" data-country="${id}"><div class="flag">${flag(id)}</div><div class="row-main"><div class="row-t">${esc(m.n)}</div><div class="row-s">${esc(m.c)}</div></div>${isVisited(id) ? '<span class="ok">✓</span>' : ''}</div>`).join('');
  }
  if (CITIES) {
    const cs = CITIES.filter(c => (!searchCountry || c[1] === searchCountry) && norm(c[0]).includes(q))
      .sort((a, b) => (norm(a[0]).startsWith(q) ? 0 : 1) - (norm(b[0]).startsWith(q) ? 0 : 1)).slice(0, 25);
    if (cs.length) html += `<div class="sr-h">Города</div>` + cs.map(cityRow).join('');
  }
  html += `<div class="sr" data-online><div class="flag">🌐</div><div class="row-main"><div class="row-t">Найти «${esc(q)}» в интернете</div><div class="row-s">Любые города, сёла, достопримечательности</div></div></div><div id="onlineRes"></div>`;
  out.innerHTML = html; bindSearch();
}
function cityRow(c) {
  const has = S.places.some(p => p.k === 'city' && p.n === c[0] && p.c === c[1]);
  return `<div class="sr" data-city="${CITIES.indexOf(c)}"><div class="flag">${flag(c[1])}</div><div class="row-main"><div class="row-t">${esc(c[0])}${c[5] ? ' ★' : ''}</div><div class="row-s">${esc(cname(c[1]))}</div></div>${has ? '<span class="ok">✓</span>' : ''}</div>`;
}
function bindSearch() {
  const out = $('#searchResults');
  out.querySelectorAll('[data-country]').forEach(el => el.onclick = () => { $('#search').classList.add('hidden'); goTab('map'); if (mode === 'country') exitCountry(); openCountry(el.dataset.country); });
  out.querySelectorAll('[data-city]').forEach(el => el.onclick = () => {
    const c = CITIES[+el.dataset.city]; $('#search').classList.add('hidden');
    if (searchPick) { const f = searchPick; searchPick = null; return f({ n: c[0], c: c[1], lat: c[2], lon: c[3] }); }
    goTab('map');
    const ex = S.places.find(p => p.k === 'city' && p.n === c[0] && p.c === c[1]);
    if (ex) { map.flyTo({ center: [ex.lon, ex.lat], zoom: 6 }); return placeSheet(ex); }
    showPreview({ n: c[0], c: c[1], lat: c[2], lon: c[3], k: 'city', pop: c[4] });
  });
  const on = out.querySelector('[data-online]'); if (on) on.onclick = () => onlineSearch($('#searchInput').value);
}
async function onlineSearch(q) {
  q = q.trim(); if (!q) return;
  const box = $('#onlineRes'); if (!box) return;
  box.innerHTML = `<div class="sr-h">Ищу…</div>`;
  try {
    const cc = searchCountry ? `&countrycodes=${searchCountry.toLowerCase()}` : '';
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&accept-language=ru&limit=10&addressdetails=1${cc}`).then(r => r.json());
    if (!res.length) { box.innerHTML = `<div class="sr-h">Ничего не нашлось</div>`; return; }
    box.innerHTML = `<div class="sr-h">Из интернета</div>` + res.map((r, i) => {
      const c = (r.address?.country_code || '').toUpperCase();
      return `<div class="sr" data-on="${i}"><div class="flag">${META[c] ? flag(c) : '📍'}</div><div class="row-main"><div class="row-t">${esc(r.name || r.display_name.split(',')[0])}</div><div class="row-s">${esc(r.display_name)}</div></div></div>`;
    }).join('');
    box.querySelectorAll('[data-on]').forEach(el => el.onclick = () => {
      const r = res[+el.dataset.on], lat = +r.lat, lon = +r.lon;
      const isCity = ['city', 'town', 'village', 'hamlet'].includes(r.addresstype || r.type);
      let c = (r.address?.country_code || '').toUpperCase(); if (!META[c]) c = countryAt(lon, lat);
      $('#search').classList.add('hidden');
      if (searchPick) { const f = searchPick; searchPick = null; return f({ n: r.name || r.display_name.split(',')[0], c, lat, lon }); }
      goTab('map');
      showPreview({ n: r.name || r.display_name.split(',')[0], c, lat, lon, k: isCity ? 'city' : 'place' });
    });
  } catch (e) { box.innerHTML = `<div class="sr-h">Нет связи с интернетом</div>`; }
}

/* ---------------- Вкладки ---------------- */
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => goTab(b.dataset.tab));
function goTab(t) {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  ['list', 'trips', 'stats', 'more'].forEach(p => $('#page-' + p).classList.toggle('hidden', p !== t));
  if (t !== 'map') closeSheet();
  if (t === 'list') renderList();
  if (t === 'stats') renderStats();
  if (t === 'more') renderMore();
  if (t === 'trips') renderTrips();
}
$('#hudMain').onclick = () => goTab('stats');

/* ----- Список ----- */
let listFilter = 'all', listKind = 'countries';
function renderList() {
  const st = stats();
  let html = `<h1 class="title">Мои места</h1>
    <div class="seg" id="lkind"><button data-k="countries" class="${listKind === 'countries' ? 'on' : ''}">Страны · ${Object.keys(S.countries).filter(id => S.countries[id].s).length}</button><button data-k="places" class="${listKind === 'places' ? 'on' : ''}">Города и места · ${S.places.length}</button></div>`;
  if (listKind === 'countries') {
    html += `<div class="seg" id="lfilt" style="margin-top:8px">${[['all', 'Все'], ['visited', 'Был'], ['lived', 'Жил'], ['want', 'Хочу']].map(([k, n]) => `<button data-f="${k}" class="${listFilter === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const ids = Object.keys(S.countries).filter(id => S.countries[id].s && META[id] && (listFilter === 'all' || S.countries[id].s === listFilter));
    if (!ids.length) html += `<div class="empty"><div class="big">🌍</div>Пока пусто.<br>Нажмите на страну на карте или найдите её через поиск.</div>`;
    const groups = {};
    ids.forEach(id => (groups[META[id].c] ||= []).push(id));
    [...CONTS, 'Антарктида'].filter(c => groups[c]).forEach(cont => {
      const g = groups[cont].sort((a, b) => cname(a).localeCompare(cname(b), 'ru'));
      const tot = Object.values(META).filter(m => m.c === cont && m.t === 1).length;
      const vis = g.filter(id => isVisited(id) && META[id].t === 1).length;
      html += `<div class="cont-h"><b>${cont}</b><span>${tot ? `${vis} из ${tot}` : ''}</span></div>`;
      html += g.map(id => {
        const c = S.countries[id], m = META[id], rc = regionCount(id), pc = placesIn(id).length, ys = years(id);
        const sub = [rc && m.r ? `${rc}/${m.r} рег.` : null, pc ? pl(pc, 'место', 'места', 'мест') : null, ys.length ? (ys.length > 1 ? `${ys[0]}–${ys[ys.length - 1]}` : ys[0]) : null].filter(Boolean).join(' · ') || (m.t === 1 ? m.c : 'Территория');
        return `<div class="row" data-id="${id}"><div class="flag">${flag(id)}</div><div class="row-main"><div class="row-t">${esc(m.n)}</div><div class="row-s">${esc(sub)}</div>${rc && m.r ? `<div class="mini-bar"><i style="width:${rc / m.r * 100}%"></i></div>` : ''}</div><span class="chip ${c.s[0]}">${STATUS[c.s].n}</span></div>`;
      }).join('');
    });
  } else {
    if (!S.places.length) html += `<div class="empty"><div class="big">🏙</div>Добавьте города через поиск<br>или зажмите палец на карте.</div>`;
    const groups = {};
    S.places.forEach(p => (groups[p.c || '_'] ||= []).push(p));
    Object.keys(groups).sort((a, b) => cname(a).localeCompare(cname(b), 'ru')).forEach(c => {
      html += `<div class="cont-h"><b>${c === '_' ? 'Без страны' : flag(c) + ' ' + esc(cname(c))}</b><span>${groups[c].length}</span></div>`;
      html += groups[c].sort((a, b) => (b.d || '').localeCompare(a.d || '')).map(p => `<div class="row" data-pl="${p.id}"><div class="flag" style="font-size:24px">${p.k === 'city' ? '🏙' : '📍'}</div><div class="row-main"><div class="row-t">${esc(p.n)}</div><div class="row-s">${p.d ? esc(fmtDate(p.d)) : (p.k === 'city' ? 'Город' : 'Место')}</div></div></div>`).join('');
    });
  }
  $('#listBody').innerHTML = html;
  $('#listBody').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { listKind = b.dataset.k; renderList(); });
  $('#listBody').querySelectorAll('[data-f]').forEach(b => b.onclick = () => { listFilter = b.dataset.f; renderList(); });
  $('#listBody').querySelectorAll('[data-id]').forEach(b => b.onclick = () => { goTab('map'); if (mode === 'country') exitCountry(); openCountry(b.dataset.id); });
  $('#listBody').querySelectorAll('[data-pl]').forEach(b => b.onclick = () => { const p = S.places.find(x => x.id === b.dataset.pl); goTab('map'); map.flyTo({ center: [p.lon, p.lat], zoom: 6 }); placeSheet(p); });
}

/* ----- Статистика ----- */
function timeline() {
  const ev = {};
  const add = (d, c, what) => { if (!d || !c) return; const k = d.slice(0, 7) + '|' + c; (ev[k] ||= { ym: d.slice(0, 7), c, items: new Set() }); what && ev[k].items.add(what); };
  for (const id in S.countries) (S.countries[id].visits || []).forEach(v => add(v.f || (v.y ? v.y + '-00' : ''), id, null));
  for (const k in S.regions) (S.regions[k].v || []).forEach(v => add(v.f, S.regions[k].c, S.regions[k].n));
  S.places.forEach(p => add(p.d, p.c, p.n));
  return Object.values(ev).sort((a, b) => b.ym.localeCompare(a.ym));
}
function renderStats() {
  const s = stats(), pct = s.countries.length / s.total * 100;
  const byYear = {};
  for (const id of s.ids) years(id).forEach(y => (byYear[y] ||= new Set()).add(id));
  const ys = Object.keys(byYear).map(Number).sort();
  const yrs = ys.length ? Array.from({ length: ys[ys.length - 1] - ys[0] + 1 }, (_, i) => ys[0] + i) : [];
  const maxY = Math.max(1, ...yrs.map(y => byYear[y]?.size || 0));
  const newPerYear = {}; const seen = new Set();
  yrs.forEach(y => { newPerYear[y] = [...(byYear[y] || [])].filter(id => !seen.has(id)).length; (byYear[y] || []).forEach(id => seen.add(id)); });
  const conts = CONTS.map(c => {
    const tot = Object.values(META).filter(m => m.c === c && m.t === 1).length;
    const vis = s.countries.filter(id => META[id].c === c).length;
    return { c, tot, vis };
  });
  const regRank = Object.keys(S.countries).filter(id => regionCount(id) && META[id]?.r).map(id => ({ id, n: regionCount(id), t: META[id].r }))
    .sort((a, b) => b.n / b.t - a.n / a.t).slice(0, 10);
  const tl = timeline();
  const best = yrs.length ? yrs.reduce((a, b) => (byYear[b]?.size || 0) > (byYear[a]?.size || 0) ? b : a) : null;
  const pop = s.ids.reduce((x, id) => x + (META[id]?.pop || 0), 0);
  let html = `<h1 class="title">Статистика</h1>
    <div class="hero"><div class="hero-n">${s.countries.length}<small> / ${s.total}</small></div>
      <div class="hero-l">${plural(s.countries.length, 'страна', 'страны', 'стран')} мира · ${pct.toFixed(1)}%</div>
      <div class="hero-bar"><i style="width:${pct}%"></i></div></div>
    <div class="tiles">
      <div class="tile"><div class="tile-n">${s.landPct.toFixed(1)}<small>%</small></div><div class="tile-l">площади суши</div></div>
      <div class="tile"><div class="tile-n">${conts.filter(c => c.vis).length}<small> / 6</small></div><div class="tile-l">континентов</div></div>
      <div class="tile"><div class="tile-n">${s.regions}</div><div class="tile-l">${plural(s.regions, 'регион', 'региона', 'регионов')}</div></div>
      <div class="tile"><div class="tile-n">${WREG.filter(r => s.countries.some(id => wreg(id) === r)).length}<small> / 20</small></div><div class="tile-l">регионов мира</div></div>
      ${s.lived.length ? `<div class="tile"><div class="tile-n">${s.lived.length}</div><div class="tile-l">${plural(s.lived.length, 'страна', 'страны', 'стран')}, где жил</div></div>` : ''}
      ${s.want.length ? `<div class="tile"><div class="tile-n">${s.want.length}</div><div class="tile-l">в планах ⭐</div></div>` : ''}
      ${pop ? `<div class="tile"><div class="tile-n">${(pop / 1e9 >= 1 ? (pop / 1e9).toFixed(1) + '<small> млрд</small>' : Math.round(pop / 1e6) + '<small> млн</small>')}</div><div class="tile-l">живут в этих странах</div></div>` : ''}
    </div>
    <h2 class="sec">Континенты</h2>
    <div class="conts">${conts.map(c => `<div class="cont">${ring(c.vis / c.tot * 100, 64, 7, undefined, S.settings.palette === 'mono' ? null : CONT_COL[c.c]).replace('<svg', '<svg class="r"')}<div class="cont-n">${c.vis}<span style="color:var(--dim);font-weight:600"> / ${c.tot}</span></div><div class="cont-l">${CONT_SHORT[c.c] || c.c}</div></div>`).join('')}</div>`;
  const wr = WREG.filter(r => r.k !== 'ant').map(r => {
    const all = Object.keys(META).filter(id => META[id].t === 1 && wreg(id) === r);
    return { r, tot: all.length, vis: all.filter(id => isVisited(id)).length };
  }).filter(x => x.tot).sort((a, b) => b.vis / b.tot - a.vis / a.tot || b.vis - a.vis);
  if (s.ids.length) html += `<h2 class="sec">Регионы мира</h2><div class="card">${wr.map(x => `<div class="rank"><i class="wdot" style="background:${x.r.c}"></i><div class="rank-m"><div class="rank-t">${x.r.n}<span>${x.vis} / ${x.tot}</span></div><div class="mini-bar"><i style="width:${x.vis / x.tot * 100}%;background:${x.r.c}"></i></div></div></div>`).join('')}</div>`;
  if (yrs.length) html += `<h2 class="sec">Стран по годам</h2><div class="card"><div class="years">${yrs.map(y => `<div class="yr"><i style="height:${(byYear[y]?.size || 0) / maxY * 100}%">${byYear[y]?.size ? `<b>${byYear[y].size}</b>` : ''}</i><span>${String(y).slice(yrs.length > 8 ? 2 : 0)}</span></div>`).join('')}</div>
    <div style="display:flex;gap:16px;margin-top:14px;color:var(--dim);font-size:13px;flex-wrap:wrap">${best ? `<span>Рекорд: <b style="color:var(--text)">${best}</b> — ${pl(byYear[best].size, 'страна', 'страны', 'стран')}</span>` : ''}<span>Новых в ${yrs[yrs.length - 1]}: <b style="color:var(--text)">${newPerYear[yrs[yrs.length - 1]]}</b></span></div></div>`;
  if (yrs.length) html += `<h2 class="sec">По годам</h2><div class="card">${yrs.slice().reverse().filter(y => byYear[y]?.size).map(y => { const ids = [...byYear[y]].sort((a, b) => cname(a).localeCompare(cname(b), 'ru')); const nw = newPerYear[y];
    return `<div class="yrow"><div class="yrow-h"><b>${y}</b><span>${pl(ids.length, 'страна', 'страны', 'стран')}${nw ? ` · ${nw} ${plural(nw, 'новая', 'новые', 'новых')}` : ''}</span></div><div class="yrow-f">${ids.map(id => `<span title="${esc(cname(id))}">${flag(id)}</span>`).join('')}</div><div class="yrow-n">${esc(ids.map(cname).join(', '))}</div></div>`; }).join('')}</div>`;
  html += `<button class="btn block" id="addYear" style="margin-top:10px">🗓 Отметить страны за год</button>`;
  if (regRank.length) html += `<h2 class="sec">Изучено регионов</h2><div class="card">${regRank.map(r => `<div class="rank"><div class="flag">${flag(r.id)}</div><div class="rank-m"><div class="rank-t">${esc(cname(r.id))}<span>${r.n} / ${r.t}</span></div><div class="mini-bar"><i style="width:${r.n / r.t * 100}%"></i></div></div></div>`).join('')}</div>`;
  if (tl.length) html += `<h2 class="sec">Хронология</h2><div class="card"><div class="tl">${tl.slice(0, 60).map(e => { const [y, m] = e.ym.split('-').map(Number); return `<div class="tl-i"><div class="tl-d">${m ? MON_N[m - 1] + ' ' : ''}${y}</div><div class="tl-t">${flag(e.c)} ${esc(cname(e.c))}</div>${e.items.size ? `<div class="tl-s">${esc([...e.items].join(', '))}</div>` : ''}</div>`; }).join('')}</div></div>`;
  if (!s.ids.length) html += `<div class="empty"><div class="big">✨</div>Отметьте первые страны на карте —<br>здесь появится ваша статистика.</div>`;
  if ((S.trips || []).length) html += tripStatsHtml();
  html += `<div style="margin-top:22px"><button class="btn primary block" id="shareCard">${IC.img} Поделиться карточкой</button></div>`;
  $('#statsBody').innerHTML = html;
  $('#shareCard').onclick = shareCard;
  $('#addYear').onclick = () => yearModal(null, renderStats);
}

/* ----- Ещё: настройки и выгрузка ----- */
function renderMore() {
  const p = S.settings.palette;
  $('#moreBody').innerHTML = `<h1 class="title">Ещё</h1>
    <h2 class="sec">Цвета карты</h2>
    <div class="card flush">${Object.entries(PALETTES).map(([k, v]) => `<button class="list-btn pal-row" data-pal="${k}"><span class="pal-sw">${(k === 'mono' ? ['#ff5fa2'] : k === 'world' ? ['#5b8cff', '#ff9f43', '#c084fc', '#2ee59d', '#ff5a5f', '#4cc9f0'] : CONTS.map(c => CONT_COL[c])).map(c => `<i style="background:${c}"></i>`).join('')}</span><span style="flex:1">${v.n}<span class="lb-s">${v.d}</span></span>${p === k ? '<span class="ok-mark">✓</span>' : ''}</button>`).join('')}</div>
    ${p === 'mono' ? '' : `<div class="legend">${(p === 'world' ? WREG.filter(r => r.k !== 'ant').map(r => [r.n, r.c]) : CONTS.map(c => [CONT_SHORT[c] || c, CONT_COL[c]])).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>`}
    <h2 class="sec">Вид</h2>
    <div class="seg"><button data-globe="1" class="${S.settings.globe ? 'on' : ''}">🌍 Глобус</button><button data-globe="0" class="${!S.settings.globe ? 'on' : ''}">🗺 Плоская карта</button></div>
    <h2 class="sec">Поделиться и выгрузить</h2>
    <div class="card flush">
      <button class="list-btn" id="mCard"><span class="ic">${IC.img}</span><span>Карточка со статистикой<span class="lb-s">Картинка с картой для историй и сообщений</span></span></button>
      <button class="list-btn" id="mCsv"><span class="ic">${IC.table}</span><span>Таблица (CSV)<span class="lb-s">Страны, регионы, места и даты — для Excel и Numbers</span></span></button>
      <button class="list-btn" id="mJson"><span class="ic">${IC.down}</span><span>Резервная копия<span class="lb-s">Все отметки, маршруты и фото (JSON)</span></span></button>
      <button class="list-btn" id="mImport"><span class="ic">${IC.up}</span><span>Загрузить копию<span class="lb-s">Восстановить из файла</span></span></button>
    </div>
    <h2 class="sec">На телефоне</h2>
    <div class="card flush"><div class="list-btn" style="cursor:default"><span class="ic">${IC.phone}</span><span>Добавьте на экран «Домой»<span class="lb-s">В Safari: «Поделиться» → «На экран Домой». Приложение работает без интернета, данные хранятся только на телефоне.</span></span></div></div>
    <div style="margin-top:22px"><button class="btn danger block" id="mReset">Удалить все отметки</button></div>
    <p style="color:var(--dim-2);font-size:12px;text-align:center;margin-top:20px;line-height:1.5">Границы и города: Natural Earth (общественное достояние).<br>Поиск в интернете: © OpenStreetMap. Карта: MapLibre.</p>`;
  const b = $('#moreBody');
  b.querySelectorAll('[data-pal]').forEach(x => x.onclick = () => { S.settings.palette = x.dataset.pal; save(); applyCountries(); if (regionGeo) applyRegions(); refreshVisitedRegions(); renderMore(); toast('🎨 ' + PALETTES[x.dataset.pal].n); });
  b.querySelectorAll('[data-globe]').forEach(x => x.onclick = () => { S.settings.globe = x.dataset.globe === '1'; save(); applyProjection(); renderMore(); });
  $('#mCard').onclick = shareCard;
  $('#mCsv').onclick = exportCsv;
  $('#mJson').onclick = async () => {
    // в копию попадают и фото точек маршрутов (сами файлы из памяти телефона)
    const photos = {}, ids = [...new Set((S.trips || []).flatMap(t => t.stops.map(s => s.ph)).filter(Boolean))];
    if (ids.length) toast('Собираю копию с фото…');
    for (const id of ids) {
      try { const b = await photoGet(id); if (b) photos[id] = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); } catch (e) { }
    }
    shareFile(new Blob([JSON.stringify({ app: 'travel', v: 2, date: new Date().toISOString(), ...S, photos })], { type: 'application/json' }), `путешествия-${today()}.json`);
  };
  $('#mImport').onclick = () => $('#fileInput').click();
  $('#mReset').onclick = () => { if (!confirm('Удалить все страны, регионы и места? Это нельзя отменить.')) return; const st = S.settings; S = blank(); S.settings = st; save(); applyCountries(); renderPlaces(); refreshVisitedRegions(); renderMore(); toast('Всё очищено'); };
}
$('#fileInput').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!d.countries) throw 0;
    if (!confirm(`Загрузить копию? Стран: ${Object.keys(d.countries).length}, мест: ${(d.places || []).length}, маршрутов: ${(d.trips || []).length}, фото: ${Object.keys(d.photos || {}).length}. Текущие данные будут заменены.`)) return;
    S = { countries: d.countries, regions: d.regions || {}, places: d.places || [], trips: d.trips || [], settings: { ...S.settings, ...(d.settings || {}) } };
    let np = 0;
    for (const [id, url] of Object.entries(d.photos || {})) { try { await photoPut(id, await (await fetch(url)).blob()); np++; } catch (e) { } }
    save(); applyCountries(); renderPlaces(); refreshVisitedRegions(); renderMore(); if (typeof renderTrips === 'function') renderTrips();
    toast('✅ Копия загружена' + (np ? `, фото: ${np}` : ''));
  } catch (err) { toast('Не удалось прочитать файл'); }
};
async function shareFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function exportCsv() {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Тип', 'Страна', 'Название', 'Статус', 'С', 'По', 'Широта', 'Долгота', 'Заметка']];
  for (const id in S.countries) {
    const c = S.countries[id]; if (!c.s && !(c.visits || []).length) continue;
    const st = c.s ? STATUS[c.s].n : '';
    if ((c.visits || []).length) c.visits.forEach(v => rows.push(['Страна', cname(id), cname(id), st, v.f, v.t, '', '', v.note || c.note || '']));
    else rows.push(['Страна', cname(id), cname(id), st, '', '', '', '', c.note || '']);
  }
  for (const k in S.regions) { const r = S.regions[k]; if ((r.v || []).length) r.v.forEach(v => rows.push(['Регион', cname(r.c), r.n, 'Был', v.f, v.t, '', '', ''])); else rows.push(['Регион', cname(r.c), r.n, 'Был', '', '', '', '', '']); }
  S.places.forEach(p => rows.push([p.k === 'city' ? 'Город' : 'Место', cname(p.c), p.n, 'Был', p.d || '', '', p.lat.toFixed(5), p.lon.toFixed(5), p.note || '']));
  const csv = '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n');
  shareFile(new Blob([csv], { type: 'text/csv' }), `путешествия-${today()}.csv`);
}

/* ----- Карточка для соцсетей (своя проекция Equal Earth на canvas) ----- */
function equalEarth(lon, lat) {
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
  const l = lon * Math.PI / 180, p = lat * Math.PI / 180, t = Math.asin(M * Math.sin(p)), t2 = t * t, t6 = t2 * t2 * t2;
  return [l * Math.cos(t) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))), t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))];
}
async function shareCard() {
  toast('Готовлю карточку…');
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0b0f20'); bg.addColorStop(1, '#120a1f'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = (x, y, r, c) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, c); rg.addColorStop(1, 'transparent'); g.fillStyle = rg; g.fillRect(0, 0, W, H); };
  glow(W * 0.85, 120, 520, 'rgba(255,95,162,.20)'); glow(120, H * 0.55, 600, 'rgba(124,92,255,.22)'); glow(W * 0.6, H, 600, 'rgba(255,179,107,.12)');
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; g.fillRect(Math.random() * W, Math.random() * H, 1.6, 1.6); }
  const F = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
  const s = stats();
  g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `600 34px ${F}`; g.fillText('МОИ ПУТЕШЕСТВИЯ', 72, 120);
  const tg = g.createLinearGradient(72, 0, 600, 0); tg.addColorStop(0, '#9d85ff'); tg.addColorStop(.55, '#ff6fae'); tg.addColorStop(1, '#ffc285');
  g.fillStyle = tg; g.font = `800 190px ${F}`; g.fillText(String(s.countries.length), 64, 300);
  const nw = g.measureText(String(s.countries.length)).width;
  g.fillStyle = '#fff'; g.font = `700 56px ${F}`; g.fillText(plural(s.countries.length, 'страна', 'страны', 'стран'), 64 + nw + 24, 230);
  g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `500 38px ${F}`; g.fillText(`из ${s.total} · ${(s.countries.length / s.total * 100).toFixed(1)}% мира`, 64 + nw + 24, 290);
  // карта
  const mx = 40, my = 360, mw = W - 80, mh = mw / 2.0546 ;
  const sc = mw / (2 * 2.7064), cx = mx + mw / 2, cy = my + mh / 2;
  g.save();
  for (const id in FEAT) {
    if (id === 'AQ') continue;
    const c = S.countries[id];
    const vis = c && (c.s === 'visited' || c.s === 'lived') || Object.values(S.regions).some(r => r.c === id);
    g.beginPath();
    polysOf(FEAT[id].geometry).forEach(poly => poly.forEach(ring => ring.forEach(([lo, la], i) => { const [x, y] = equalEarth(lo, la); const px = cx + x * sc, py = cy - y * sc; i ? g.lineTo(px, py) : g.moveTo(px, py); })));
    g.fillStyle = vis ? colorOf(id) : (c?.s === 'want' ? '#2c3766' : '#232a42');
    if (vis) { g.shadowColor = colorOf(id); g.shadowBlur = 14; } else g.shadowBlur = 0;
    g.fill('evenodd'); g.shadowBlur = 0;
    g.strokeStyle = vis ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.06)'; g.lineWidth = 0.8; g.stroke();
  }
  (SMALLFC?.features || []).forEach(sf => { const id = sf.properties.id; if (!isVisited(id)) return; const [x, y] = equalEarth(...sf.geometry.coordinates);
    g.beginPath(); g.arc(cx + x * sc, cy - y * sc, sf.properties.p ? 2.6 : 4.5, 0, Math.PI * 2); g.fillStyle = colorOf(id); g.shadowColor = colorOf(id); g.shadowBlur = 12; g.fill(); g.shadowBlur = 0;
    g.lineWidth = 1.5; g.strokeStyle = "rgba(255,255,255,.85)"; g.stroke(); });
  S.places.forEach(p => { const [x, y] = equalEarth(p.lon, p.lat); g.beginPath(); g.arc(cx + x * sc, cy - y * sc, 4, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); });
  g.restore();
  // плитки
  const tiles = [[s.landPct.toFixed(1) + '%', 'суши'], [String(new Set(s.countries.map(id => META[id].c)).size) + '/6', 'континентов'], [String(s.regions), plural(s.regions, 'регион', 'региона', 'регионов')], [String(WREG.filter(r => s.countries.some(id => wreg(id) === r)).length) + '/20', 'регионов мира']];
  const ty = my + mh + 50, tw = (W - 72 * 2 - 3 * 20) / 4;
  tiles.forEach(([n, l], i) => {
    const x = 72 + i * (tw + 20);
    g.fillStyle = 'rgba(255,255,255,.07)'; roundRect(g, x, ty, tw, 150, 28); g.fill();
    g.fillStyle = '#fff'; g.font = `750 52px ${F}`; g.fillText(n, x + 24, ty + 72);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `500 28px ${F}`; g.fillText(l, x + 24, ty + 116);
  });
  // флаги
  const fl = s.ids.filter(id => META[id]).sort((a, b) => cname(a).localeCompare(cname(b), 'ru'));
  g.font = `52px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  const perRow = 14, fy = ty + 230, max = perRow * 2;
  fl.slice(0, max).forEach((id, i) => g.fillText(flag(id), 72 + (i % perRow) * 67, fy + Math.floor(i / perRow) * 70));
  if (fl.length > max) { g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `600 30px ${F}`; g.fillText(`и ещё ${fl.length - max}`, 72, fy + 140); }
  g.fillStyle = 'rgba(255,255,255,.35)'; g.font = `500 26px ${F}`; g.fillText(new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }), 72, H - 56);
  cv.toBlob(b => shareFile(b, `путешествия-${today()}.png`), 'image/png');
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* ---------------- Космос вокруг глобуса ---------------- */
function rnd(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function buildSpace() {
  const box = $('#stars'); box.innerHTML = '';
  const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
  // 1) туманности и Млечный Путь — неподвижный слой
  const cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = H * dpr; box.appendChild(cv);
  const g = cv.getContext('2d'); g.scale(dpr, dpr); const R = rnd(7);
  const blob = (x, y, r, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
  blob(W * 0.85, H * 0.12, Math.max(W, H) * 0.45, 'rgba(255, 70, 150, 0.16)');
  blob(W * 0.1, H * 0.78, Math.max(W, H) * 0.5, 'rgba(80, 90, 255, 0.18)');
  blob(W * 0.55, H * 0.98, Math.max(W, H) * 0.35, 'rgba(40, 200, 220, 0.10)');
  blob(W * 0.25, H * 0.2, Math.max(W, H) * 0.3, 'rgba(150, 80, 255, 0.12)');
  // Млечный Путь: диагональная полоса из свечения, пыли и тысяч мелких звёзд
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.55);
  const L = Math.hypot(W, H);
  for (let k = 0; k < 7; k++) {
    const w = 60 + k * 26, gr = g.createLinearGradient(0, -w, 0, w);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, `rgba(${170 + k * 8}, ${160 + k * 6}, 255, ${0.05 - k * 0.005})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(-L / 2, -w, L, w * 2);
  }
  for (let i = 0; i < 70; i++) { // тёмные прожилки пыли
    const x = (R() - 0.5) * L, y = (R() - 0.5) * 50, r = 20 + R() * 60, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(4,6,13,0.35)'); gr.addColorStop(1, 'rgba(4,6,13,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  for (let i = 0; i < 2600; i++) {
    const x = (R() - 0.5) * L, y = ((R() + R() + R()) / 3 - 0.5) * 260, a = R() * 0.6 + 0.1, r = R() < 0.97 ? 0.5 : 1.1;
    g.fillStyle = `rgba(${210 + R() * 45 | 0},${210 + R() * 45 | 0},255,${a})`; g.fillRect(x, y, r, r);
  }
  g.restore();
  // 2) звёздное поле — плитка, чуть сдвигается вслед за картой (параллакс)
  const T = 512, tc = document.createElement('canvas'); tc.width = tc.height = T * dpr;
  const t = tc.getContext('2d'); t.scale(dpr, dpr); const R2 = rnd(42);
  const tints = ['255,255,255', '200,215,255', '255,225,200', '255,200,230', '190,240,255'];
  for (let i = 0; i < 260; i++) {
    const x = R2() * T, y = R2() * T, big = R2() < 0.06, r = big ? 1 + R2() * 0.8 : 0.35 + R2() * 0.6;
    const tint = tints[(R2() * tints.length) | 0];
    if (big) { const gr = t.createRadialGradient(x, y, 0, x, y, r * 4); gr.addColorStop(0, `rgba(${tint},0.5)`); gr.addColorStop(1, `rgba(${tint},0)`); t.fillStyle = gr; t.beginPath(); t.arc(x, y, r * 4, 0, 7); t.fill(); }
    t.fillStyle = `rgba(${tint},${big ? 1 : 0.35 + R2() * 0.5})`; t.beginPath(); t.arc(x, y, r, 0, 7); t.fill();
  }
  const tile = document.createElement('div'); tile.id = 'starTile';
  tile.style.backgroundImage = `url(${tc.toDataURL()})`; tile.style.backgroundSize = `${T}px ${T}px`; box.appendChild(tile);
  // 3) мерцающие звёзды
  for (let i = 0; i < 28; i++) {
    const d = document.createElement('i'); d.className = 'tw'; const sz = 1.2 + R() * 1.6;
    Object.assign(d.style, { left: R() * 100 + '%', top: R() * 100 + '%', width: sz + 'px', height: sz + 'px' });
    d.style.setProperty('--d', (2.5 + R() * 4).toFixed(1) + 's'); d.style.setProperty('--dl', (-R() * 6).toFixed(1) + 's');
    box.appendChild(d);
  }
}
/* падающая звезда раз в несколько секунд */
function meteor() {
  if (document.visibilityState === 'visible' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const m = document.createElement('i'); m.className = 'meteor';
    Object.assign(m.style, { left: Math.random() * innerWidth * 0.8 + 'px', top: Math.random() * innerHeight * 0.5 + 'px' });
    m.style.setProperty('--a', (15 + Math.random() * 30) + 'deg');
    $('#stars').appendChild(m); setTimeout(() => m.remove(), 1300);
  }
  setTimeout(meteor, 6000 + Math.random() * 9000);
}
function spaceParallax() {
  const tile = $('#starTile'); if (!tile || !map) return;
  const c = map.getCenter();
  tile.style.transform = `translate(${(-c.lng * 1.2) % 512}px, ${(c.lat * 1.2) % 512}px)`;
}
buildSpace(); setTimeout(meteor, 4000);
let spaceT; addEventListener('resize', () => { clearTimeout(spaceT); spaceT = setTimeout(() => { buildSpace(); spaceParallax(); }, 300); });

/* ---------------- Старт ---------------- */
document.querySelectorAll('#viewSeg button').forEach(b => { b.classList.toggle('on', b.dataset.view === (S.settings.view || 'countries')); b.onclick = () => setView(b.dataset.view); });
if (!S.settings.seedY2026) { ['IN', 'KZ', 'TZ', 'JO'].forEach(id => addYearVisit(id, 2026)); S.settings.seedY2026 = 1; save(); }  // по просьбе: эти страны — в 2026 году
boot().catch(e => { console.error(e); $('#splash .splash-t').textContent = 'Не удалось загрузить карту'; });
/* Автообновление, как в «Тренировках»: приложение с экрана «Домой» не перезапускается, а просыпается из фона,
   поэтому при каждом возвращении в него сверяем файлы с сервером и, если они поменялись, перезагружаемся. */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  let reloadPending = false, stamp = null;
  const busy = () => (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) || !$('#modal').classList.contains('hidden');
  const doReload = () => { if (busy()) { reloadPending = true; return; } save(); location.reload(); };
  const fingerprint = async () => {
    const t = await Promise.all(['app.js', 'style.css', 'index.html'].map(u => fetch(u, { cache: 'no-store' }).then(r => r.ok ? r.text() : '')));
    let h = 0; for (const c of t.join('|')) h = (h * 31 + c.charCodeAt(0)) | 0; return h;
  };
  fingerprint().then(h => stamp = h).catch(() => { });
  // надёжная проверка: номер версии на сайте больше, чем у запущенного кода, — перезагружаемся
  const newer = () => fetch('version.txt', { cache: 'no-store' }).then(r => r.ok ? r.text() : '0').then(v => +v > BUILD).catch(() => false);
  setTimeout(() => newer().then(n => n && doReload()), 2500);
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) doReload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = async () => {
      reg.update().catch(() => { });
      if (await newer()) return doReload();
      try { const h = await fingerprint(); if (stamp !== null && h !== stamp) doReload(); } catch (e) { }
    };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (reloadPending) doReload(); else check(); } });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => { });
}
