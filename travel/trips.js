'use strict';
/* Маршруты поездок: точки, транспорт между ними и анимированное проигрывание.
   Самолёт летит по дуге большого круга, автобус / машина / поезд / пешком — по дорогам
   (маршрут строит бесплатный сервис OSRM на данных OpenStreetMap прямо с телефона и сохраняется,
   поэтому потом проигрывается и без интернета). Паром — по прямой. */

const MODES = {
  plane: { n: 'Самолёт', e: '✈️', c: '#7cc4ff', route: 'arc' },
  bus: { n: 'Автобус', e: '🚌', c: '#ffb04d', route: 'car' },
  car: { n: 'Машина', e: '🚗', c: '#ff6f91', route: 'car' },
  train: { n: 'Поезд', e: '🚆', c: '#a17bff', route: 'car' },
  ferry: { n: 'Паром', e: '⛴️', c: '#4cc9f0', route: 'line' },
  walk: { n: 'Пешком', e: '🚶', c: '#2ee59d', route: 'foot' },
};
const ROUTERS = {
  car: ['https://router.project-osrm.org/route/v1/driving', 'https://routing.openstreetmap.de/routed-car/route/v1/driving'],
  foot: ['https://routing.openstreetmap.de/routed-foot/route/v1/foot'],
};

/* ---------- геометрия ---------- */
const R2D = 180 / Math.PI, D2R = Math.PI / 180;
function hav(a, b) {
  const dLat = (b[1] - a[1]) * D2R, dLon = (b[0] - a[0]) * D2R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * D2R) * Math.cos(b[1] * D2R) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
function lineKm(cs) { let s = 0; for (let i = 1; i < cs.length; i++) s += hav(cs[i - 1], cs[i]); return s; }
function unwrap(cs) { for (let i = 1; i < cs.length; i++) { while (cs[i][0] - cs[i - 1][0] > 180) cs[i][0] -= 360; while (cs[i][0] - cs[i - 1][0] < -180) cs[i][0] += 360; } return cs; }
function greatCircle(a, b, n = 96) {
  const [l1, p1, l2, p2] = [a[0] * D2R, a[1] * D2R, b[0] * D2R, b[1] * D2R];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (d < 1e-6) return [a, b];
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    out.push([Math.atan2(y, x) * R2D, Math.atan2(z, Math.hypot(x, y)) * R2D]);
  }
  return unwrap(out);
}
function straight(a, b) { const n = Math.max(2, Math.ceil(hav(a, b) / 5)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); }
function simplify(cs, tol) {  // Дуглас — Пекер
  if (cs.length < 3) return cs;
  const keep = new Uint8Array(cs.length); keep[0] = keep[cs.length - 1] = 1;
  const st = [[0, cs.length - 1]];
  while (st.length) {
    const [i, j] = st.pop(); let md = 0, mi = -1;
    const [x1, y1] = cs[i], [x2, y2] = cs[j], dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1e-12;
    for (let k = i + 1; k < j; k++) {
      const t = Math.max(0, Math.min(1, ((cs[k][0] - x1) * dx + (cs[k][1] - y1) * dy) / L));
      const d = (cs[k][0] - x1 - t * dx) ** 2 + (cs[k][1] - y1 - t * dy) ** 2;
      if (d > md) { md = d; mi = k; }
    }
    if (md > tol * tol) { keep[mi] = 1; st.push([i, mi], [mi, j]); }
  }
  return cs.filter((_, i) => keep[i]).map(c => [+c[0].toFixed(5), +c[1].toFixed(5)]);
}
function bearing(a, b) {
  const y = Math.sin((b[0] - a[0]) * D2R) * Math.cos(b[1] * D2R);
  const x = Math.cos(a[1] * D2R) * Math.sin(b[1] * D2R) - Math.sin(a[1] * D2R) * Math.cos(b[1] * D2R) * Math.cos((b[0] - a[0]) * D2R);
  return (Math.atan2(y, x) * R2D + 360) % 360;
}

/* ---------- построение участка ---------- */
async function routeLeg(a, b, mode) {
  const A = [a.lon, a.lat], B = [b.lon, b.lat], kind = MODES[mode].route;
  if (kind === 'arc') { const cs = greatCircle(A, B); return { coords: cs, km: Math.round(lineKm(cs)), road: false }; }
  if (kind === 'line') { const cs = straight(A, B); return { coords: cs, km: Math.round(lineKm(cs)), road: false }; }
  for (const base of ROUTERS[kind]) {
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(`${base}/${A.join(',')};${B.join(',')}?overview=full&geometries=geojson`, { signal: ctl.signal }).then(r => r.json());
      clearTimeout(to);
      const g = r.routes?.[0]; if (!g) continue;
      let cs = g.geometry.coordinates;
      cs = simplify(cs, cs.length > 4000 ? 0.0012 : 0.0006);
      cs[0] = A; cs.push(B);  // начало и конец — точно в точках маршрута
      return { coords: cs, km: Math.round(g.distance / 1000), road: true };
    } catch (e) { }
  }
  const cs = straight(A, B); return { coords: cs, km: Math.round(lineKm(cs)), road: false, fail: true };
}
function defaultMode(a, b) { return hav([a.lon, a.lat], [b.lon, b.lat]) > 700 ? 'plane' : 'bus'; }
const routing = new Set();
async function rebuildLeg(trip, i) {
  const key = trip.id + ':' + i + ':' + trip.legs[i].mode; routing.add(key);
  if ($('#page-trips').classList.contains('hidden') === false) renderTrips();
  const res = await routeLeg(trip.stops[i], trip.stops[i + 1], trip.legs[i].mode);
  routing.delete(key);
  if (!S.trips.includes(trip) || !trip.legs[i] || trip.legs[i].mode !== key.split(':')[2]) return;
  Object.assign(trip.legs[i], res); save();
  if (!$('#page-trips').classList.contains('hidden')) renderTrips();
  if (res.fail) toast('Нет связи с сервисом маршрутов — участок по прямой');
}

/* ---------- данные ---------- */
const tripKm = t => t.legs.reduce((s, l) => s + (l.km || 0), 0);
const fmtKm = km => km >= 10000 ? Math.round(km / 1000) + ' тыс. км' : km.toLocaleString('ru-RU') + ' км';
function tripStatsHtml() {
  const by = {};
  S.trips.forEach(t => t.legs.forEach(l => by[l.mode] = (by[l.mode] || 0) + (l.km || 0)));
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  return `<h2 class="sec">В пути</h2><div class="card"><div class="tile-n" style="font-size:34px">${fmtKm(total)}</div><div class="tile-l">по ${pl(S.trips.length, 'маршруту', 'маршрутам', 'маршрутам')} · это ${(total / 40075).toFixed(2)} оборота вокруг Земли</div>
    <div class="mode-bars">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([m, km]) => `<div class="rank"><div class="flag" style="font-size:20px">${MODES[m].e}</div><div class="rank-m"><div class="rank-t">${MODES[m].n}<span>${fmtKm(km)}</span></div><div class="mini-bar"><i style="width:${km / total * 100}%;background:${MODES[m].c}"></i></div></div></div>`).join('')}</div></div>`;
}
function jordanExample() {
  const P = (n, lat, lon) => ({ n, lat, lon, c: countryAt(lon, lat) });
  const stops = [P('Москва', 55.7558, 37.6173), P('Акаба', 29.532, 35.0063), P('Амман', 31.9539, 35.9106), P('Гора Нево (гора Моисея)', 31.7676, 35.7255),
    P('Мадаба', 31.716, 35.7939), P('Вифания — место крещения Иисуса', 31.837, 35.55), P('Мёртвое море', 31.7183, 35.588), P('Амман', 31.9539, 35.9106),
    P('Джераш', 32.2808, 35.8993), P('Петра', 30.3285, 35.4444), P('Вади-Рам', 29.5764, 35.421), P('Акаба', 29.532, 35.0063), P('Москва', 55.7558, 37.6173)];
  const modes = ['plane', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'plane'];
  return { id: uid(), name: 'Иордания', date: '', stops, legs: modes.map(mode => ({ mode, coords: null, km: 0 })) };
}
function addTrip(t) {
  S.trips.unshift(t); save();
  t.legs.forEach((l, i) => rebuildLeg(t, i));
  return t;
}

/* ---------- список и редактор ---------- */
let editTrip = null;
function renderTrips() {
  const body = $('#tripsBody');
  if (editTrip && !S.trips.includes(editTrip)) editTrip = null;
  if (editTrip) return renderEditor(body, editTrip);
  let html = `<h1 class="title">Маршруты</h1>`;
  if (!S.trips.length) html += `<div class="empty"><div class="big">🗺️</div>Соберите поездку из точек — самолёт, автобус или машина<br>проедут её на карте по настоящим дорогам.</div>
    <button class="btn block" id="trEx" style="margin-bottom:10px">🇯🇴 Добавить пример: Иордания</button>`;
  html += S.trips.map((t, i) => {
    const km = tripKm(t), modes = [...new Set(t.legs.map(l => MODES[l.mode].e))].join(' ');
    const busy = t.legs.some((l, j) => routing.has(t.id + ':' + j + ':' + l.mode));
    return `<div class="trip-card" data-i="${i}">
      <div class="trip-main" data-edit="${i}"><div class="row-t">${esc(t.name || 'Маршрут')}</div>
        <div class="row-s">${pl(t.stops.length, 'точка', 'точки', 'точек')} · ${busy ? 'строю маршрут…' : fmtKm(km)} · ${modes}</div>
        <div class="row-s" style="margin-top:4px">${esc(t.stops.map(s => s.n).filter((n, j, a) => a.indexOf(n) === j).slice(0, 6).join(' → '))}${t.stops.length > 6 ? ' …' : ''}</div></div>
      <button class="trip-play" data-play="${i}" ${t.stops.length < 2 ? 'disabled' : ''}>▶</button></div>`;
  }).join('');
  html += `<button class="btn primary block" id="trNew" style="margin-top:12px">${IC.plus} Новый маршрут</button>`;
  body.innerHTML = html;
  $('#trEx')?.addEventListener('click', () => { addTrip(jordanExample()); toast('🇯🇴 Маршрут добавлен, строю дороги…'); renderTrips(); });
  $('#trNew').onclick = () => { editTrip = { id: uid(), name: '', date: '', stops: [], legs: [] }; S.trips.unshift(editTrip); save(); renderTrips(); };
  body.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { editTrip = S.trips[+b.dataset.edit]; renderTrips(); });
  body.querySelectorAll('[data-play]').forEach(b => b.onclick = () => playTrip(S.trips[+b.dataset.play]));
}
function renderEditor(body, t) {
  const legRow = i => {
    const l = t.legs[i], busy = routing.has(t.id + ':' + i + ':' + l.mode);
    const st = busy ? 'строю маршрут…' : !l.coords ? 'ещё не построен' : `${l.road ? 'по дорогам' : MODES[l.mode].route === 'arc' ? 'по дуге' : 'по прямой'} · ${fmtKm(l.km)}`;
    return `<div class="leg"><div class="leg-line" style="--c:${MODES[l.mode].c}"></div><div class="leg-body">
      <div class="modes">${Object.entries(MODES).map(([k, m]) => `<button class="${l.mode === k ? 'on' : ''}" data-leg="${i}" data-mode="${k}" title="${m.n}" style="--c:${m.c}">${m.e}</button>`).join('')}</div>
      <div class="leg-st">${MODES[l.mode].n} · ${st}${busy ? ' <i class="spin"></i>' : ''}</div></div></div>`;
  };
  let html = `<div class="ed-top"><button class="icon-btn" id="edBack"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
    <input class="ed-name" id="edName" placeholder="Название поездки" value="${esc(t.name)}"></div>
    <div class="field" style="margin-top:12px"><label>Когда</label><input type="date" id="edDate" value="${t.date || ''}"></div>
    <div class="stops">`;
  t.stops.forEach((s, i) => {
    html += `<div class="stop"><div class="stop-n">${i + 1}</div><div class="row-main"><div class="row-t">${esc(s.n)}</div><div class="row-s">${s.c ? flag(s.c) + ' ' + esc(cname(s.c)) : ''}</div></div><button class="vx" data-del="${i}">${IC.trash}</button></div>`;
    if (i < t.legs.length) html += legRow(i);
  });
  html += `</div>
    <div class="ed-add"><button class="btn" id="edFind">🔎 Найти место</button><button class="btn" id="edPin">📍 На карте</button></div>
    ${t.stops.length ? '' : '<p class="ed-hint">Добавьте первую точку — например, город, откуда вылетаете.</p>'}
    ${t.stops.length >= 2 ? `<button class="btn primary block" id="edPlay" style="margin-top:16px">▶ Смотреть маршрут</button>
    <button class="btn block" id="edMark" style="margin-top:10px">✓ Отметить страны и места маршрута</button>` : ''}
    <button class="btn danger block" id="edDel" style="margin-top:10px">Удалить маршрут</button>`;
  body.innerHTML = html;
  $('#edBack').onclick = () => { if (!t.stops.length && !t.name) { S.trips = S.trips.filter(x => x !== t); save(); } editTrip = null; renderTrips(); };
  $('#edName').oninput = e => { t.name = e.target.value; save(); };
  $('#edDate').onchange = e => { t.date = e.target.value; save(); };
  body.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    const i = +b.dataset.leg; if (t.legs[i].mode === b.dataset.mode) return;
    t.legs[i] = { mode: b.dataset.mode, coords: null, km: 0 }; save(); rebuildLeg(t, i);
  });
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const i = +b.dataset.del;
    t.stops.splice(i, 1);
    if (t.stops.length < 2) t.legs = [];
    else if (i === 0) t.legs.shift();
    else if (i >= t.stops.length) t.legs.pop();
    else { const m = t.legs[i - 1].mode; t.legs.splice(i - 1, 2, { mode: m, coords: null, km: 0 }); rebuildLeg(t, i - 1); }
    save(); renderTrips();
  });
  const addStop = s => {
    t.stops.push(s);
    if (t.stops.length >= 2) {
      const a = t.stops[t.stops.length - 2], prev = t.legs[t.legs.length - 1];
      const mode = prev && prev.mode !== 'plane' ? prev.mode : defaultMode(a, s);
      t.legs.push({ mode, coords: null, km: 0 }); rebuildLeg(t, t.legs.length - 1);
    }
    save(); goTab('trips'); renderTrips();
    setTimeout(() => { const el = $('#page-trips'); el.scrollTop = el.scrollHeight; }, 50);
  };
  $('#edFind').onclick = () => openSearch(null, p => addStop({ n: p.n, lat: p.lat, lon: p.lon, c: p.c || countryAt(p.lon, p.lat) }));
  $('#edPin').onclick = () => {
    goTab('map'); closeSheet(); if (mode === 'country') exitCountry();
    $('#pinMode').classList.remove('hidden'); $('#fab').classList.add('hidden'); $('#btnLocate').classList.add('hidden'); $('#tabs').classList.add('hidden');
    const last = t.stops[t.stops.length - 1]; if (last) map.easeTo({ center: [last.lon, last.lat], zoom: Math.max(map.getZoom(), 6) });
    pinPick = async (lon, lat) => {
      if (lon == null) { goTab('trips'); return; }
      const name = await reverseName(lat, lon) || `Точка ${t.stops.length + 1}`;
      addStop({ n: name, lat, lon, c: countryAt(lon, lat) });
    };
  };
  $('#edPlay')?.addEventListener('click', () => playTrip(t));
  $('#edMark')?.addEventListener('click', () => {
    let np = 0;
    t.stops.forEach(s => {
      ensureVisited(s.c);
      if (!S.places.some(p => hav([p.lon, p.lat], [s.lon, s.lat]) < 3)) { S.places.push({ id: uid(), n: s.n, lat: s.lat, lon: s.lon, c: s.c, k: 'place', d: t.date || '' }); np++; }
    });
    save(); applyCountries(); renderPlaces(); refreshVisitedRegions();
    toast(`✓ Страны отмечены${np ? `, мест добавлено: ${np}` : ''}`);
  });
  $('#edDel').onclick = () => { if (!confirm(`Удалить маршрут «${t.name || 'без названия'}»?`)) return; S.trips = S.trips.filter(x => x !== t); editTrip = null; save(); renderTrips(); };
}

/* ---------- проигрывание ---------- */
let PL = null;
const SPEEDS = [1, 2, 4, 8];
// подложки на время проигрывания: нарисованная карта с рельефом, спутник, тёмная
const BASES = {
  topo: { n: 'Рельеф', e: '🏔', attr: 'Карта © OpenStreetMap, SRTM · стиль © OpenTopoMap (CC-BY-SA)', max: 17, tiles: ['a', 'b', 'c'].map(s => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`) },
  sat: { n: 'Спутник', e: '🛰', attr: 'Снимки © Esri, Maxar, Earthstar Geographics', max: 18, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] },
  dark: { n: 'Тёмная', e: '🌙', attr: 'Карта © Esri, HERE, Garmin, © OpenStreetMap', max: 16, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'] },
};
// транспорт, нарисованный сверху (лежит на карте и поворачивается по дороге)
const VEH_SVG = {
  bus: `<svg viewBox="0 0 24 56"><rect x="2" y="2" width="20" height="52" rx="6" fill="#ffb04d" stroke="#fff" stroke-width="1.5"/><rect x="5" y="5" width="14" height="8" rx="3" fill="#2b3550"/><rect x="5" y="17" width="14" height="30" rx="2" fill="#ffd18f"/><path d="M5 24h14M5 31h14M5 38h14" stroke="#e8902c" stroke-width="1.2"/></svg>`,
  car: `<svg viewBox="0 0 24 40"><rect x="3" y="2" width="18" height="36" rx="8" fill="#ff6f91" stroke="#fff" stroke-width="1.5"/><rect x="6" y="9" width="12" height="7" rx="2.5" fill="#2b3550"/><rect x="6" y="25" width="12" height="6" rx="2.5" fill="#2b3550"/><rect x="7" y="17" width="10" height="7" rx="2" fill="#ff9db4"/></svg>`,
  train: `<svg viewBox="0 0 24 64"><rect x="3" y="2" width="18" height="60" rx="7" fill="#a17bff" stroke="#fff" stroke-width="1.5"/><rect x="6" y="5" width="12" height="7" rx="3" fill="#2b3550"/><path d="M6 20h12M6 30h12M6 40h12M6 50h12" stroke="#d3c3ff" stroke-width="2"/></svg>`,
  ferry: `<svg viewBox="0 0 28 56"><path d="M14 2 L25 16 V50 Q25 54 21 54 H7 Q3 54 3 50 V16 Z" fill="#e9f2ff" stroke="#4cc9f0" stroke-width="2"/><rect x="8" y="20" width="12" height="22" rx="3" fill="#4cc9f0"/></svg>`,
  plane: `<svg viewBox="0 0 48 48"><path d="M24 2c2 0 3 2 3 5v12l17 10v4l-17-5v11l5 4v3l-8-2-8 2v-3l5-4V28L4 33v-4l17-10V7c0-3 1-5 3-5z" fill="#fff" stroke="#7cc4ff" stroke-width="1.5"/></svg>`,
  walk: `<span style="font-size:26px">🚶</span>`,
};
const legDur = l => { const k = Math.log10((l.km || 1) + 1); return l.mode === 'plane' ? (4.5 + 1.2 * k) / 2 : (2.4 + 2.2 * k) / 2; };
const followZoom = l => { const lat = l.coords[0][1]; return Math.max(7, Math.min(12.5, Math.log2(45000 * Math.cos(lat * D2R) / Math.max(1, l.km || 1)))); };
const lerpAng = (a, b, t) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;

async function playTrip(t) {
  if (t.legs.some((l, i) => !l.coords && !routing.has(t.id + ':' + i + ':' + l.mode))) t.legs.forEach((l, i) => { if (!l.coords) rebuildLeg(t, i); });
  if (t.legs.some(l => !l.coords)) {
    toast('Строю маршрут по дорогам…');
    for (let k = 0; k < 60 && t.legs.some(l => !l.coords); k++) await new Promise(r => setTimeout(r, 500));
    if (t.legs.some(l => !l.coords)) return toast('Не удалось построить маршрут');
  }
  stopPlay();
  goTab('map'); closeSheet(); if (mode === 'country') exitCountry();
  document.body.classList.add('playing'); applyCountries();
  const legs = t.legs.map(l => { const cs = l.coords, cum = [0]; for (let i = 1; i < cs.length; i++) cum.push(cum[i - 1] + hav(cs[i - 1], cs[i])); return { ...l, cum, len: cum[cum.length - 1] || 1, dur: legDur(l) }; });
  PL = { t, legs, leg: 0, phase: 'cam', clock: 0, speed: S.settings.tripSpeed || 1, paused: false, last: performance.now(), markers: [], done: [], head: 0, cam: 0,
    globe: S.settings.globe, landOp: map.getPaintProperty('land', 'fill-opacity') };
  // 3D: плоская проекция с рельефом и наклоном камеры
  if (S.settings.globe) map.setProjection({ type: 'mercator' });
  map.setPaintProperty('land', 'fill-opacity', 0);
  setBase(S.settings.tripBase || 'topo');
  try {
    map.addSource('trip-dem', { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 13, tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'] });
    map.setTerrain({ source: 'trip-dem', exaggeration: 1.5 });
  } catch (e) { }
  map.addSource('trip-all', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('trip-trail', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'trip-all-ground', type: 'line', source: 'trip-all', filter: ['!=', ['get', 'm'], 'plane'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 3, 'line-opacity': 0.55, 'line-dasharray': [0.5, 1.5] } });
  map.addLayer({ id: 'trip-all-air', type: 'line', source: 'trip-all', filter: ['==', ['get', 'm'], 'plane'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-opacity': 0.5, 'line-dasharray': [1, 2.5] } });
  map.addLayer({ id: 'trip-trail-case', type: 'line', source: 'trip-trail', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#101425', 'line-width': 9, 'line-opacity': 0.75 } });
  map.addLayer({ id: 'trip-trail', type: 'line', source: 'trip-trail', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 5.5 } });
  // точки маршрута: появляются, только когда к ним едем
  const seen = [];
  t.stops.forEach((s, i) => {
    const same = seen.find(q => hav([q.s.lon, q.s.lat], [s.lon, s.lat]) < 1);
    if (same) { same.idx.push(i); return; }
    const el = document.createElement('div'); el.className = 'tstop'; el.innerHTML = `<div class="ts"><i></i><span>${esc(s.n)}</span></div>`;  // видимость — на внутреннем блоке: свою прозрачность карта ставит на сам маркер
    const mk = { m: new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, -7] }).setLngLat([s.lon, s.lat]).addTo(map), el, s, idx: [i] };
    seen.push(mk); PL.markers.push(mk);
  });
  const veh = document.createElement('div'); veh.className = 'veh'; veh.innerHTML = '<b></b><div class="vb"></div>';
  PL.veh = new maplibregl.Marker({ element: veh, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(t.legs[0].coords[0]).addTo(map); PL.vehEl = veh;
  const panel = document.createElement('div'); panel.id = 'player'; panel.className = 'glass';
  panel.innerHTML = `<div class="pl-top"><div class="pl-t">${esc(t.name || 'Маршрут')}</div><button class="sh-x" id="plX"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="pl-leg" id="plLeg"></div>
    <div class="pl-bar" id="plBar"><i id="plFill"></i></div>
    <div class="pl-ctl"><button id="plRe" class="pl-b">⏮</button><button id="plPP" class="pl-b big">⏸</button><button id="plSp" class="pl-b">${PL.speed}×</button><button id="plBase" class="pl-b"></button><div class="pl-km" id="plKm"></div></div>
    <div class="pl-attr" id="plAttr"></div>`;
  document.body.appendChild(panel);
  baseUi();
  $('#plX').onclick = () => stopPlay();
  $('#plPP').onclick = () => { if (PL.phase === 'end') return restart(); PL.paused = !PL.paused; $('#plPP').textContent = PL.paused ? '▶' : '⏸'; };
  $('#plRe').onclick = restart;
  $('#plSp').onclick = () => { PL.speed = SPEEDS[(SPEEDS.indexOf(PL.speed) + 1) % SPEEDS.length]; S.settings.tripSpeed = PL.speed; save(); $('#plSp').textContent = PL.speed + '×'; };
  $('#plBase').onclick = () => { const ks = Object.keys(BASES); setBase(ks[(ks.indexOf(S.settings.tripBase || 'topo') + 1) % ks.length]); baseUi(); };
  $('#plBar').onclick = e => {
    const r = $('#plBar').getBoundingClientRect(), f = (e.clientX - r.left) / r.width, tot = PL.legs.reduce((s, l) => s + l.dur, 0);
    let acc = 0, i = 0; for (; i < PL.legs.length - 1; i++) { if (acc + PL.legs[i].dur > f * tot) break; acc += PL.legs[i].dur; }
    goLeg(i);
  };
  goLeg(0); PL.raf = requestAnimationFrame(tick);
}
function setBase(k) {
  S.settings.tripBase = k; save();
  if (map.getLayer('trip-base')) map.removeLayer('trip-base');
  if (map.getSource('trip-base')) map.removeSource('trip-base');
  const b = BASES[k];
  map.addSource('trip-base', { type: 'raster', tileSize: 256, maxzoom: b.max, tiles: b.tiles });
  map.addLayer({ id: 'trip-base', type: 'raster', source: 'trip-base', paint: { 'raster-opacity': 1, 'raster-fade-duration': 200 } }, 'land');
}
function baseUi() { const b = BASES[S.settings.tripBase || 'topo']; $('#plBase').textContent = b.e; $('#plAttr').textContent = b.attr + ' · рельеф AWS Terrain · маршруты OSRM'; }
function restart() { goLeg(0); PL.paused = false; $('#plPP').textContent = '⏸'; }
function goLeg(i) {
  PL.leg = i; PL.done = PL.legs.slice(0, i);
  PL.markers.forEach(mk => mk.el.classList.toggle('seen', mk.idx.some(k => k <= i)));
  startLeg();
}
function startLeg() {
  const l = PL.legs[PL.leg]; PL.phase = 'cam'; PL.clock = 0;
  // впереди показываем только текущий участок, позади — пройденное
  map.getSource('trip-all').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { m: l.mode }, geometry: { type: 'LineString', coordinates: l.coords } }] });
  PL.markers.forEach(mk => { if (mk.idx.includes(PL.leg + 1) && !mk.el.classList.contains('seen')) mk.el.classList.add('next'); });
  const a = PL.t.stops[PL.leg], b = PL.t.stops[PL.leg + 1];
  $('#plLeg').innerHTML = `<span class="pl-e">${MODES[l.mode].e}</span> ${esc(a.n)} → ${esc(b.n)} <span class="pl-d">${fmtKm(l.km || 0)}</span>`;
  PL.vehEl.dataset.m = l.mode; PL.vehEl.querySelector('.vb').innerHTML = VEH_SVG[l.mode];
  PL.vehEl.querySelector('b').style.background = MODES[l.mode].c;
  PL.head = headingAt(l, 0); PL.veh.setRotation(PL.head - (l.mode === 'walk' ? PL.head : 0)); PL.veh.setLngLat(l.coords[0]);
  const ct = 1.1 / Math.sqrt(PL.speed);
  if (l.mode === 'plane') {
    let w = 180, s = 90, e = -180, n = -90; l.coords.forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
    map.fitBounds([[w, s], [e, n]], { padding: { top: 90, bottom: 250, left: 50, right: 50 }, maxZoom: 5, pitch: 0, bearing: 0, duration: ct * 1000, essential: true });
  } else {
    PL.cam = PL.head;
    map.easeTo({ center: l.coords[0], zoom: followZoom(l), pitch: 58, bearing: PL.head, duration: ct * 1000, essential: true, offset: [0, 90] });
  }
  PL.camT = ct; updateTrail(0);
}
function posAt(l, f) {
  const d = f * l.len, cs = l.coords, cum = l.cum;
  let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
  const seg = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (d - cum[i - 1]) / seg));
  return { p: [cs[i - 1][0] + (cs[i][0] - cs[i - 1][0]) * t, cs[i - 1][1] + (cs[i][1] - cs[i - 1][1]) * t], i };
}
// направление движения — по точке немного впереди, чтобы транспорт не дёргался на каждом изгибе
function headingAt(l, f) { const ahead = Math.min(1, f + Math.max(0.02, 1.5 / l.len)); const a = posAt(l, f).p, b = posAt(l, ahead).p; return a[0] === b[0] && a[1] === b[1] ? PL.head : bearing(a, b); }
function updateTrail(f) {
  const fs = PL.done.map(l => ({ type: 'Feature', properties: { c: MODES[l.mode].c }, geometry: { type: 'LineString', coordinates: l.coords } }));
  if (f > 0) { const l = PL.legs[PL.leg], q = posAt(l, f); fs.push({ type: 'Feature', properties: { c: MODES[l.mode].c }, geometry: { type: 'LineString', coordinates: [...l.coords.slice(0, q.i), q.p] } }); }
  map.getSource('trip-trail')?.setData({ type: 'FeatureCollection', features: fs });
  const tot = PL.legs.reduce((s, l) => s + l.dur, 0), done = PL.legs.slice(0, PL.leg).reduce((s, l) => s + l.dur, 0) + PL.legs[PL.leg].dur * f;
  $('#plFill').style.width = (PL.phase === 'end' ? 100 : done / tot * 100) + '%';
  const km = PL.done.reduce((s, l) => s + (l.km || 0), 0) + (PL.legs[PL.leg].km || 0) * f;
  $('#plKm').textContent = `${fmtKm(Math.round(km))} из ${fmtKm(tripKm(PL.t))}`;
}
function arrive() {
  PL.markers.forEach(mk => { if (mk.idx.includes(PL.leg + 1)) { mk.el.classList.remove('next'); mk.el.classList.add('seen', 'pop'); setTimeout(() => mk.el.classList.remove('pop'), 1400); } });
  haptic();
}
function tick(now) {
  if (!PL) return;
  const dt = Math.min(0.1, (now - PL.last) / 1000); PL.last = now;
  if (!PL.paused && PL.phase !== 'end') {
    PL.clock += dt * (PL.phase === 'move' ? PL.speed : 1);
    const l = PL.legs[PL.leg];
    if (PL.phase === 'cam' && PL.clock >= PL.camT) { PL.phase = 'move'; PL.clock = 0; }
    else if (PL.phase === 'move') {
      const x = Math.min(1, PL.clock / l.dur), f = x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
      const q = posAt(l, f);
      PL.head = lerpAng(PL.head, headingAt(l, f), Math.min(1, dt * 6));
      PL.veh.setLngLat(q.p);
      if (l.mode === 'walk') PL.veh.setRotation(map.getBearing()); else PL.veh.setRotation(PL.head);
      if (l.mode !== 'plane') { PL.cam = lerpAng(PL.cam, PL.head, Math.min(1, dt * 1.8)); map.jumpTo({ center: q.p, bearing: PL.cam, offset: [0, 90] }); }
      updateTrail(f);
      if (x >= 1) { PL.done.push(l); arrive(); PL.phase = 'stop'; PL.clock = 0; }
    } else if (PL.phase === 'stop' && PL.clock >= 0.6) {
      if (PL.leg < PL.legs.length - 1) { PL.leg++; startLeg(); }
      else {
        PL.phase = 'end'; updateTrail(1); $('#plPP').textContent = '↻';
        $('#plLeg').innerHTML = `🏁 Конец пути · ${pl(PL.t.stops.length, 'точка', 'точки', 'точек')}`;
        map.getSource('trip-all').setData({ type: 'FeatureCollection', features: [] });
        const all = PL.legs.flatMap(l => l.coords); let w = 180, s = 90, e = -180, n = -90; all.forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
        map.fitBounds([[w, s], [e, n]], { padding: { top: 90, bottom: 250, left: 50, right: 50 }, maxZoom: 7, pitch: 0, bearing: 0, duration: 1500 });
      }
    }
  }
  PL.raf = requestAnimationFrame(tick);
}
function stopPlay() {
  if (!PL) return;
  cancelAnimationFrame(PL.raf);
  PL.markers.forEach(mk => mk.m.remove()); PL.veh.remove();
  try { map.setTerrain(null); } catch (e) { }
  ['trip-trail', 'trip-trail-case', 'trip-all-air', 'trip-all-ground', 'trip-base'].forEach(id => map.getLayer(id) && map.removeLayer(id));
  ['trip-trail', 'trip-all', 'trip-base', 'trip-dem'].forEach(id => map.getSource(id) && map.removeSource(id));
  map.setPaintProperty('land', 'fill-opacity', PL.landOp);
  if (PL.globe) map.setProjection({ type: 'globe' });
  map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
  $('#player')?.remove(); document.body.classList.remove('playing');
  PL = null; applyCountries();
}
