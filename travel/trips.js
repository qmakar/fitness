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
function legDur(l) { const k = Math.log10((l.km || 1) + 1); return l.mode === 'plane' ? 5 + 1.3 * k : 2.2 + 2.4 * k; }
async function playTrip(t) {
  if (t.legs.some((l, i) => !l.coords && !routing.has(t.id + ':' + i + ':' + l.mode))) t.legs.forEach((l, i) => { if (!l.coords) rebuildLeg(t, i); });
  if (t.legs.some(l => !l.coords)) {
    toast('Строю маршрут по дорогам…');
    for (let k = 0; k < 60 && t.legs.some(l => !l.coords); k++) await new Promise(r => setTimeout(r, 500));
    if (t.legs.some(l => !l.coords)) return toast('Не удалось построить маршрут');
  }
  stopPlay(true);
  goTab('map'); closeSheet(); if (mode === 'country') exitCountry();
  document.body.classList.add('playing'); applyCountries();  // страны приглушаем, чтобы маршрут был хорошо виден
  const legs = t.legs.map(l => { const cs = l.coords, cum = [0]; for (let i = 1; i < cs.length; i++) cum.push(cum[i - 1] + hav(cs[i - 1], cs[i])); return { ...l, cum, len: cum[cum.length - 1] || 1, dur: legDur(l) }; });
  PL = { t, legs, leg: 0, phase: 'cam', clock: 0, speed: S.settings.tripSpeed || 1, paused: false, last: performance.now(), markers: [], done: [] };
  // тёмная подложка с дорогами (CARTO, данные OpenStreetMap) — только на время проигрывания
  map.addSource('trip-base', { type: 'raster', tileSize: 256, maxzoom: 18, attribution: '© OpenStreetMap © CARTO',
    tiles: ['a', 'b', 'c', 'd'].map(sd => `https://${sd}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png`) });
  map.addLayer({ id: 'trip-base', type: 'raster', source: 'trip-base', paint: { 'raster-opacity': 0.9, 'raster-saturation': -0.3 } }, 'land');
  PL.landOp = map.getPaintProperty('land', 'fill-opacity'); map.setPaintProperty('land', 'fill-opacity', 0.28);
  map.addSource('trip-all', { type: 'geojson', data: { type: 'FeatureCollection', features: legs.map(l => ({ type: 'Feature', properties: { m: l.mode, c: MODES[l.mode].c }, geometry: { type: 'LineString', coordinates: l.coords } })) } });
  map.addSource('trip-trail', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'trip-all-ground', type: 'line', source: 'trip-all', filter: ['!=', ['get', 'm'], 'plane'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 2.5, 'line-opacity': 0.3 } });
  map.addLayer({ id: 'trip-all-air', type: 'line', source: 'trip-all', filter: ['==', ['get', 'm'], 'plane'], layout: { 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 2, 'line-opacity': 0.45, 'line-dasharray': [1, 2.5] } });
  map.addLayer({ id: 'trip-trail-glow', type: 'line', source: 'trip-trail', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 12, 'line-opacity': 0.35, 'line-blur': 7 } });
  map.addLayer({ id: 'trip-trail', type: 'line', source: 'trip-trail', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 4 } });
  // точки маршрута (одинаковые места — одна точка)
  const seen = [];
  t.stops.forEach((s, i) => {
    if (seen.some(q => hav([q.lon, q.lat], [s.lon, s.lat]) < 1)) return; seen.push(s);
    const el = document.createElement('div'); el.className = 'tstop'; el.innerHTML = `<i></i><span>${esc(s.n)}</span>`;
    PL.markers.push({ m: new maplibregl.Marker({ element: el }).setLngLat([s.lon, s.lat]).addTo(map), el, s });
  });
  const veh = document.createElement('div'); veh.className = 'veh'; veh.innerHTML = '<b></b><span></span>';
  PL.veh = new maplibregl.Marker({ element: veh, rotationAlignment: 'viewport' }).setLngLat(t.legs[0].coords[0]).addTo(map); PL.vehEl = veh;
  const panel = document.createElement('div'); panel.id = 'player'; panel.className = 'glass';
  panel.innerHTML = `<div class="pl-top"><div class="pl-t">${esc(t.name || 'Маршрут')}</div><button class="sh-x" id="plX"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="pl-leg" id="plLeg"></div>
    <div class="pl-bar" id="plBar"><i id="plFill"></i></div>
    <div class="pl-ctl"><button id="plRe" class="pl-b">⏮</button><button id="plPP" class="pl-b big">⏸</button><button id="plSp" class="pl-b">${PL.speed}×</button><div class="pl-km" id="plKm"></div></div><div class="pl-attr">Карта © OpenStreetMap © CARTO · маршруты OSRM</div>`;
  document.body.appendChild(panel);
  $('#plX').onclick = () => stopPlay();
  $('#plPP').onclick = () => { if (PL.phase === 'end') return restart(); PL.paused = !PL.paused; $('#plPP').textContent = PL.paused ? '▶' : '⏸'; };
  $('#plRe').onclick = restart;
  $('#plSp').onclick = () => { PL.speed = SPEEDS[(SPEEDS.indexOf(PL.speed) + 1) % SPEEDS.length]; S.settings.tripSpeed = PL.speed; save(); $('#plSp').textContent = PL.speed + '×'; };
  $('#plBar').onclick = e => {  // перемотка к участку
    const r = $('#plBar').getBoundingClientRect(), f = (e.clientX - r.left) / r.width, tot = PL.legs.reduce((s, l) => s + l.dur, 0);
    let acc = 0, i = 0; for (; i < PL.legs.length - 1; i++) { if (acc + PL.legs[i].dur > f * tot) break; acc += PL.legs[i].dur; }
    goLeg(i);
  };
  map.on('zoom', labelZoom); labelZoom();
  startLeg(); PL.raf = requestAnimationFrame(tick);
}
function labelZoom() { document.body.classList.toggle('tfar', map.getZoom() < 7); }
function restart() { goLeg(0); PL.paused = false; $('#plPP').textContent = '⏸'; }
function goLeg(i) { PL.leg = i; PL.done = PL.legs.slice(0, i).map(l => l); PL.markers.forEach(mk => mk.el.classList.toggle('seen', PL.legs.slice(0, i).some(l => hav(l.coords[l.coords.length - 1], [mk.s.lon, mk.s.lat]) < 1) || hav(PL.legs[0].coords[0], [mk.s.lon, mk.s.lat]) < 1)); startLeg(); }
function startLeg() {
  const l = PL.legs[PL.leg]; PL.phase = 'cam'; PL.clock = 0; PL.frac = 0;
  let w = 180, s = 90, e = -180, n = -90; l.coords.forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
  const pad = Math.max(0.02, (e - w) * 0.05);
  map.fitBounds([[w - pad, s - pad], [e + pad, n + pad]], { padding: { top: 90, bottom: 230, left: 50, right: 50 }, maxZoom: l.mode === 'plane' ? 5 : 11, duration: 1100 / Math.sqrt(PL.speed), essential: true });
  PL.camT = 1.15 / Math.sqrt(PL.speed);
  const a = PL.t.stops[PL.leg], b = PL.t.stops[PL.leg + 1];
  $('#plLeg').innerHTML = `<span class="pl-e">${MODES[l.mode].e}</span> ${esc(a.n)} → ${esc(b.n)} <span class="pl-d">${fmtKm(l.km || 0)}</span>`;
  PL.vehEl.querySelector('span').textContent = MODES[l.mode].e;
  PL.vehEl.querySelector('b').style.background = MODES[l.mode].c;
  PL.vehEl.dataset.m = l.mode;
  updateTrail(0); placeVeh(0);
}
function posAt(l, f) {
  const d = f * l.len, cs = l.coords, cum = l.cum;
  let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
  const seg = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (d - cum[i - 1]) / seg));
  return { p: [cs[i - 1][0] + (cs[i][0] - cs[i - 1][0]) * t, cs[i - 1][1] + (cs[i][1] - cs[i - 1][1]) * t], i, a: cs[i - 1], b: cs[i] };
}
function placeVeh(f) {
  const l = PL.legs[PL.leg], q = posAt(l, f);
  PL.veh.setLngLat(q.p);
  // направление на экране, чтобы самолёт смотрел по ходу полёта
  const pa = map.project(q.a), pb = map.project(q.b), ang = Math.atan2(pb.x - pa.x, -(pb.y - pa.y)) * R2D;
  const span = PL.vehEl.querySelector('span');
  if (l.mode === 'plane') span.style.transform = `rotate(${ang - 45}deg)`;
  else if (l.mode === 'bus' || l.mode === 'car' || l.mode === 'ferry') span.style.transform = (pb.x > pa.x) === (l.mode !== 'ferry') ? 'scaleX(-1)' : '';
  else span.style.transform = '';
  return q;
}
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
  const s = PL.t.stops[PL.leg + 1];
  PL.markers.forEach(mk => { if (hav([mk.s.lon, mk.s.lat], [s.lon, s.lat]) < 1) { mk.el.classList.add('seen', 'pop'); setTimeout(() => mk.el.classList.remove('pop'), 1600); } });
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
      const x = Math.min(1, PL.clock / l.dur), f = x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;  // плавный разгон и торможение
      placeVeh(f); updateTrail(f);
      if (x >= 1) { PL.done.push(l); arrive(); PL.phase = 'stop'; PL.clock = 0; }
    } else if (PL.phase === 'stop' && PL.clock >= 0.9) {
      if (PL.leg < PL.legs.length - 1) { PL.leg++; startLeg(); }
      else {
        PL.phase = 'end'; updateTrail(1); $('#plPP').textContent = '↻';
        $('#plLeg').innerHTML = `🏁 Конец пути · ${pl(PL.t.stops.length, 'точка', 'точки', 'точек')}`;
        const all = PL.legs.flatMap(l => l.coords); let w = 180, s = 90, e = -180, n = -90; all.forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
        map.fitBounds([[w, s], [e, n]], { padding: { top: 90, bottom: 230, left: 50, right: 50 }, maxZoom: 7, duration: 1500 });
      }
    }
  }
  PL.raf = requestAnimationFrame(tick);
}
function stopPlay(silent) {
  if (!PL) return;
  cancelAnimationFrame(PL.raf);
  PL.markers.forEach(mk => mk.m.remove()); PL.veh.remove();
  ['trip-trail', 'trip-trail-glow', 'trip-all-air', 'trip-all-ground', 'trip-base'].forEach(id => map.getLayer(id) && map.removeLayer(id));
  ['trip-trail', 'trip-all', 'trip-base'].forEach(id => map.getSource(id) && map.removeSource(id));
  if (PL.landOp !== undefined) map.setPaintProperty('land', 'fill-opacity', PL.landOp);
  $('#player')?.remove(); document.body.classList.remove('playing');
  map.off('zoom', labelZoom);
  PL = null; applyCountries();
}
