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
  const stops = [P('Москва', 55.7558, 37.6173), P('Акаба', 29.532, 35.0063), P('Амман', 31.9539, 35.9106), P('Мадаба', 31.716, 35.7939),
    P('Гора Нево (гора Моисея)', 31.7676, 35.7255), P('Вифания — место крещения Иисуса', 31.837, 35.55), P('Мёртвое море', 31.7183, 35.588), P('Амман', 31.9539, 35.9106),
    P('Джераш', 32.2808, 35.8993), P('Амман', 31.9539, 35.9106), P('Петра', 30.3285, 35.4444), P('Вади-Рам', 29.5764, 35.421), P('Акаба', 29.532, 35.0063), P('Москва', 55.7558, 37.6173)];
  const modes = ['plane', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'bus', 'plane'];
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
/* Тёмная карта приложения + нарисованный рельеф (цвет по высоте и тени гор из открытых данных высот).
   Камера без поворотов плавно летит за транспортом: на перелётах отдаляется, на земле приближается. */
let PL = null;
const SPEEDS = [1, 2, 4, 8];
const DEM = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'];
function chaikin(cs, n) {  // скругляем углы дороги, чтобы движение и поворот были плавными
  for (let r = 0; r < n && cs.length * 2 < 12000; r++) {
    const o = [cs[0]];
    for (let i = 0; i < cs.length - 1; i++) { const [a, b] = [cs[i], cs[i + 1]]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
    o.push(cs[cs.length - 1]); cs = o;
  }
  return cs;
}
const legDur = l => { const k = Math.log10((l.km || 1) + 1); return (l.mode === 'plane' ? 2.2 + 0.7 * k : 1.1 + 1.2 * k) / 0.8; };
function legZoom(l) {
  const lat = l.coords[Math.floor(l.coords.length / 2)][1], z = Math.log2(36000 * Math.cos(lat * D2R) / Math.max(1, l.km || 1));
  return Math.round((l.mode === 'plane' ? Math.max(2.2, Math.min(5, z - 0.4)) : Math.max(7, Math.min(11, z))) * 4) / 4;
}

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
  const legs = t.legs.map(l => { const cs = l.mode === 'plane' ? l.coords : chaikin(simplify(l.coords, Math.max(0.0012, Math.min(0.008, (l.km || 10) * 0.00003))), 5), cum = [0]; for (let i = 1; i < cs.length; i++) cum.push(cum[i - 1] + hav(cs[i - 1], cs[i])); const mc = cs.map(([x, y]) => [x / 360, Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, y)) * D2R / 2)) / (2 * Math.PI)]), mcum = [0];
    for (let i = 1; i < mc.length; i++) mcum.push(mcum[i - 1] + Math.hypot(mc[i][0] - mc[i - 1][0], mc[i][1] - mc[i - 1][1]));
    return { ...l, coords: cs, cum, len: cum[cum.length - 1] || 1, mcum, mlen: mcum[mcum.length - 1] || 1, dur: legDur(l), z: legZoom(l) }; });
  PL = { t, legs, leg: 0, phase: 'move', clock: 0, speed: S.settings.tripSpeed || 1, paused: false, last: performance.now(), markers: [], done: [], head: 0, globe: S.settings.globe };
  if (S.settings.globe) map.setProjection({ type: 'mercator' });
  ['lakes'].forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', 'visible'));
  // нарисованный рельеф: цвет по высоте + тени гор (только суша; море остаётся тёмным)
  buildPlayMap(t); cityLabels(t);
  map.addSource('trip-next', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('trip-trail', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'trip-next', type: 'line', source: 'trip-next', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-opacity': 0.35, 'line-dasharray': [1, 2] } });
  map.addLayer({ id: 'trip-trail-glow', type: 'line', source: 'trip-trail', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 14, 'line-opacity': 0.3, 'line-blur': 8 } });
  map.addLayer({ id: 'trip-trail', type: 'line', source: 'trip-trail', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 4 } });
  // текущий участок рисуется градиентом по длине линии — обновляется в том же кадре, что и транспорт, без отставания
  map.addSource('trip-cur', { type: 'geojson', lineMetrics: true, data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'trip-cur-glow', type: 'line', source: 'trip-cur', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-width': 14, 'line-blur': 8, 'line-opacity': 0.3, 'line-gradient': ['step', ['line-progress'], 'rgba(0,0,0,0)', 0.5, 'rgba(0,0,0,0)'] } });
  map.addLayer({ id: 'trip-cur', type: 'line', source: 'trip-cur', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-width': 4, 'line-gradient': ['step', ['line-progress'], 'rgba(0,0,0,0)', 0.5, 'rgba(0,0,0,0)'] } });
  // точки маршрута: появляются, только когда к ним едем
  const seen = [];
  t.stops.forEach((s, i) => {
    const same = seen.find(q => hav([q.s.lon, q.s.lat], [s.lon, s.lat]) < 1);
    if (same) { same.idx.push(i); return; }
    const el = document.createElement('div'); el.className = 'tstop'; el.innerHTML = `<div class="ts"><i></i><span>${esc(s.n)}</span></div>`;
    el.style.zIndex = 2;  // подписи точек поверх транспорта
    const mk = { m: new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, -7], subpixelPositioning: true }).setLngLat([s.lon, s.lat]).addTo(map), el, s, idx: [i] };
    seen.push(mk); PL.markers.push(mk);
  });
  const veh = document.createElement('div'); veh.className = 'veh2'; veh.innerHTML = '<div class="vbody"></div>';
  PL.veh = new maplibregl.Marker({ element: veh, subpixelPositioning: true }).setLngLat(t.legs[0].coords[0]).addTo(map); PL.vehEl = veh; veh.style.zIndex = 1;
  const panel = document.createElement('div'); panel.id = 'player'; panel.className = 'glass';
  panel.innerHTML = `<div class="pl-top"><div class="pl-t">${esc(t.name || 'Маршрут')}</div><button class="sh-x" id="plX"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="pl-leg" id="plLeg"></div>
    <div class="pl-bar" id="plBar"><i id="plFill"></i></div>
    <div class="pl-ctl"><button id="plRe" class="pl-b">⏮</button><button id="plPP" class="pl-b big">⏸</button><button id="plSp" class="pl-b">${PL.speed}×</button><button id="plRec" class="pl-b" title="Записать видео">🎬</button><div class="pl-km" id="plKm"></div></div>
    <div class="pl-attr">Карта: Natural Earth · рельеф: AWS Terrain · маршруты: OSRM, © OpenStreetMap</div>`;
  document.body.appendChild(panel);
  $('#plX').onclick = () => stopPlay();
  $('#plPP').onclick = () => { if (PL.phase === 'end') return restart(); PL.paused = !PL.paused; $('#plPP').textContent = PL.paused ? '▶' : '⏸'; };
  $('#plRe').onclick = restart;
  $('#plRec').onclick = () => PL.rec ? stopRec(false) : startRec();
  $('#plSp').onclick = () => { PL.speed = SPEEDS[(SPEEDS.indexOf(PL.speed) + 1) % SPEEDS.length]; S.settings.tripSpeed = PL.speed; save(); $('#plSp').textContent = PL.speed + '×'; };
  $('#plBar').onclick = e => {
    const r = $('#plBar').getBoundingClientRect(), f = (e.clientX - r.left) / r.width, tot = PL.legs.reduce((s, l) => s + l.dur, 0);
    let acc = 0, i = 0; for (; i < PL.legs.length - 1; i++) { if (acc + PL.legs[i].dur > f * tot) break; acc += PL.legs[i].dur; }
    goLeg(i, true);
  };
  goLeg(0, true); PL.raf = requestAnimationFrame(tick);
}
function restart() { goLeg(0, true); PL.paused = false; $('#plPP').textContent = '⏸'; }
function goLeg(i, jump) {
  PL.leg = i; PL.done = PL.legs.slice(0, i);
  PL.markers.forEach(mk => { mk.el.classList.toggle('seen', mk.idx.some(k => k <= i)); mk.el.classList.remove('next'); });
  startLeg();
  const l = PL.legs[i];
  if (jump) frameLeg(l, true);
}
function startLeg() {
  const l = PL.legs[PL.leg]; PL.phase = 'move'; PL.clock = 0;
  map.getSource('trip-next').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l.coords } }] });
  map.getSource('trip-cur').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l.coords } }] });
  setDone();
  PL.markers.forEach(mk => { if (mk.idx.includes(PL.leg + 1) && !mk.el.classList.contains('seen')) mk.el.classList.add('next'); });
  const a = PL.t.stops[PL.leg], b = PL.t.stops[PL.leg + 1];
  $('#plLeg').innerHTML = `<span class="pl-e">${MODES[l.mode].e}</span> ${esc(a.n)} → ${esc(b.n)} <span class="pl-d">${fmtKm(l.km || 0)}</span>`;
  const ic = ICON[l.mode], vb = PL.vehEl.querySelector('.vbody');
  PL.vehEl.dataset.m = l.mode;
  PL.is3d = !!window.Vehicle3D?.has(l.mode);  // 3D-модель (three.js); если устройство не умеет — иконка
  PL.vehEl.classList.toggle('is3d', PL.is3d);
  if (PL.is3d) { PL.vcv ||= Object.assign(document.createElement('canvas'), { className: 'v3d' }); vb.replaceChildren(PL.vcv); vb.style.width = vb.style.height = Vehicle3D.size + 'px'; PL.vcv.style.width = PL.vcv.style.height = Vehicle3D.size + 'px'; PL.vkey = ''; }
  else { vb.replaceChildren(getIcon(l.mode)); vb.style.width = ic.w + 'px'; vb.style.height = ic.h + 'px'; }
  vb.style.filter = '';
  {  // в каждой точке сразу разворачиваемся в сторону следующего участка — без медленного поворота на месте
    const kmPx = 40075 * Math.cos(l.coords[0][1] * D2R) / (512 * 2 ** map.getZoom());
    const a0 = map.project(l.coords[0]), a1 = map.project(posAt(l, Math.min(1, 70 * kmPx / l.len)).p);
    if (Math.hypot(a1.x - a0.x, a1.y - a0.y) > 1) PL.head = Math.atan2(a1.x - a0.x, -(a1.y - a0.y)) * R2D;
  }
  PL.face = null; PL.faceAcc = 0;
  if (PL.is3d) { vb.style.filter = ''; showFrame(l.mode, PL.head, 0); } else placeIcon(l, 0, 0);

  frameLeg(l, false);
  updateTrail(0);
}
/* Транспорт — объёмные иконки Fluent Emoji 3D (Microsoft, MIT). Самолёт поворачивается по курсу,
   наземный транспорт смотрит по ходу движения и разворачивается только при устойчивой смене направления. */
const ICON = { plane: { src: 'img/plane.png', w: 62, h: 62, rot: 45 }, bus: { src: 'img/bus.png', w: 64, h: 50, face: -1 }, car: { src: 'img/car.png', w: 54, h: 37, face: -1 },
  train: { src: 'img/train.png', w: 84, h: 38, face: 1 }, ferry: { src: 'img/ferry.png', w: 66, h: 59, face: -1 }, walk: { src: 'img/walk.png', w: 30, h: 52, face: -1 } };
const iconImg = {};
const getIcon = m => iconImg[m] ||= Object.assign(new Image(), { src: ICON[m].src });
Object.keys(ICON).forEach(getIcon);
/* Камера как в TravelBoast: на каждом участке плавно показывает его целиком и дальше стоит на месте,
   транспорт едет по неподвижной карте — никакой дрожи. Переход к следующему участку начинается сразу. */
function showFrame(mode, head, alt) {  // готовый кадр 3D-модели для нужного угла (рендерится один раз и запоминается)
  const fr = Vehicle3D.frame(mode, head, alt); if (!fr) return;
  const cv = PL.vcv, vb = PL.vehEl.querySelector('.vbody');
  if (PL.vkey !== fr.img) { if (cv.width !== fr.img.width) { cv.width = fr.img.width; cv.height = fr.img.height; } const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(fr.img, 0, 0); PL.vkey = fr.img; }
  vb.style.transform = `rotate(${fr.rest.toFixed(2)}deg)`;
}
function placeIcon(l, f, dt, dx = 0) {
  const ic = ICON[l.mode], vb = PL.vehEl.querySelector('.vbody');
  if (l.mode === 'plane') {
    const alt = Math.sin(Math.PI * f);
    vb.style.transform = `rotate(${PL.head - ic.rot}deg) scale(${0.85 + 0.35 * alt})`;
    vb.style.filter = `drop-shadow(${4 + 16 * alt}px ${8 + 22 * alt}px ${3 + 6 * alt}px rgba(0,0,0,${0.5 - 0.2 * alt}))`;
    return;
  }
  // куда смотрит: по горизонтальному направлению на экране, с задержкой против дрожи
  const want = (Math.sin(PL.head * D2R) >= 0 ? 1 : -1);
  if (PL.face === null) PL.face = want;
  else if (want !== PL.face && Math.abs(dx) > 6) { PL.faceAcc += dt; if (PL.faceAcc > 0.4) { PL.face = want; PL.faceAcc = 0; } } else PL.faceAcc = 0;
  vb.style.transform = `scaleX(${PL.face * ic.face})`;
  vb.style.filter = 'drop-shadow(0 5px 4px rgba(0,0,0,.55))';
}
function legCam(l) {
  let w = 1e9, s = 90, e = -1e9, n = -90; l.coords.forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
  const c = map.cameraForBounds([[w, s], [e, n]], { padding: { top: 150, bottom: 270, left: 60, right: 60 }, maxZoom: l.mode === 'plane' ? 5.5 : 11.5, pitch: PITCH });
  return c || { center: l.coords[0], zoom: l.z };
}
function frameLeg(l, jump) {
  const c = legCam(l);
  if (jump) map.jumpTo({ center: c.center, zoom: c.zoom, pitch: PITCH, bearing: 0 });
  else map.easeTo({ center: c.center, zoom: c.zoom, pitch: PITCH, bearing: 0, duration: Math.max(500, Math.min(1500, l.dur * 450)) / Math.sqrt(PL.speed), easing: x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2 });
}
function posAt(l, f) {
  const d = f * l.len, cs = l.coords, cum = l.cum;
  let lo = 1, hi = cum.length - 1;  // двоичный поиск — быстро даже на тысячах точек
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < d) lo = mid + 1; else hi = mid; }
  const i = lo;
  const seg = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (d - cum[i - 1]) / seg));
  return { p: [cs[i - 1][0] + (cs[i][0] - cs[i - 1][0]) * t, cs[i - 1][1] + (cs[i][1] - cs[i - 1][1]) * t], i };
}
function setDone() {
  map.getSource('trip-trail')?.setData({ type: 'FeatureCollection', features: PL.done.map(l => ({ type: 'Feature', properties: { c: MODES[l.mode].c }, geometry: { type: 'LineString', coordinates: l.coords } })) });
}
function updateTrail(f) {
  const l = PL.legs[PL.leg], c = MODES[l.mode].c;
  let mp = 0;
  if (f > 0) { const q = posAt(l, f), i = q.i, seg = l.cum[i] - l.cum[i - 1] || 1, tt = Math.max(0, Math.min(1, (f * l.len - l.cum[i - 1]) / seg)); mp = (l.mcum[i - 1] + (l.mcum[i] - l.mcum[i - 1]) * tt) / l.mlen; }
  const g = mp <= 0 ? ['step', ['line-progress'], 'rgba(0,0,0,0)', 0.5, 'rgba(0,0,0,0)'] : mp >= 0.9999 ? ['step', ['line-progress'], c, 0.5, c] : ['step', ['line-progress'], c, mp, 'rgba(0,0,0,0)'];
  if (map.getLayer('trip-cur')) { map.setPaintProperty('trip-cur', 'line-gradient', g); map.setPaintProperty('trip-cur-glow', 'line-gradient', g); }
  const tot = PL.legs.reduce((s, l) => s + l.dur, 0), done = PL.legs.slice(0, PL.leg).reduce((s, l) => s + l.dur, 0) + l.dur * f;
  $('#plFill').style.width = (PL.phase === 'end' ? 100 : done / tot * 100) + '%';
  const km = PL.done.reduce((s, l) => s + (l.km || 0), 0) + (l.km || 0) * f;
  $('#plKm').textContent = `${fmtKm(Math.round(km))} из ${fmtKm(tripKm(PL.t))}`;
}
function arrive() {
  PL.markers.forEach(mk => { if (mk.idx.includes(PL.leg + 1)) { mk.el.classList.remove('next'); mk.el.classList.add('seen', 'pop'); setTimeout(() => mk.el.classList.remove('pop'), 900); } });
}
function tick(now) {
  if (!PL) return;
  const dt = Math.min(0.1, (now - PL.last) / 1000); PL.last = now;
  if (!PL.paused && PL.phase !== 'end') {
    const l = PL.legs[PL.leg];
    PL.clock += dt * PL.speed;
    if (PL.phase === 'move') {
      const x = Math.min(1, PL.clock / l.dur), f = 0.85 * x + 0.15 * x * x * (3 - 2 * x);  // почти равномерно: без долгого разгона после точки
      const q = posAt(l, f);
      PL.veh.setLngLat(q.p);
      // поворот по дороге: точка маршрута ~70 px впереди (переводим пиксели в километры по текущему масштабу), очень мягкий доворот
      const vb = PL.vehEl.querySelector('.vbody');
      const kmPx = 40075 * Math.cos(q.p[1] * D2R) / (512 * 2 ** map.getZoom());
      const fa = Math.min(1, f + 70 * kmPx / l.len), ahead = posAt(l, fa).p;
      const pa = map.project(q.p), pb = map.project(ahead);
      if (Math.hypot(pb.x - pa.x, pb.y - pa.y) > 3) PL.head = lerpAng(PL.head, Math.atan2(pb.x - pa.x, -(pb.y - pa.y)) * R2D, 1 - Math.exp(-dt * (l.mode === 'plane' ? 2.5 : 1.8)));
      if (PL.is3d) showFrame(l.mode, PL.head, l.mode === 'plane' ? Math.sin(Math.PI * f) : 0); else placeIcon(l, f, dt, pb.x - pa.x);
      PL.vpos = q.p; PL.alt = l.mode === 'plane' ? Math.sin(Math.PI * f) : 0;
      updateTrail(f);
      if (x >= 1) { PL.done.push(l); arrive(); PL.phase = 'stop'; PL.clock = 0; setDone(); }
    } else if (PL.phase === 'stop') {  // без паузы в точке — сразу дальше
      if (PL.leg < PL.legs.length - 1) { PL.leg++; startLeg(); }
      else {
        PL.phase = 'end'; updateTrail(1); $('#plPP').textContent = '↻';
        $('#plLeg').innerHTML = `🏁 Конец пути · ${pl(PL.t.stops.length, 'точка', 'точки', 'точек')}`;
        map.getSource('trip-next').setData({ type: 'FeatureCollection', features: [] });
        const all = PL.legs.flatMap(l => l.coords); let w = 180, s = 90, e = -180, n = -90; all.forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
        map.fitBounds([[w, s], [e, n]], { padding: { top: 90, bottom: 250, left: 50, right: 50 }, maxZoom: 7, duration: 1500 });
        if (PL.rec) setTimeout(() => PL && PL.rec && stopRec(false), 2200);
      }
    }
  }
  PL.raf = requestAnimationFrame(tick);
}
const lerpAng = (a, b, t) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;
function stopPlay() {
  if (!PL) return;
  if (PL.rec) stopRec(true);
  cancelAnimationFrame(PL.raf);
  PL.markers.forEach(mk => mk.m.remove()); PL.veh.remove();
  ['trip-cur', 'trip-cur-glow', 'trip-trail', 'trip-trail-glow', 'trip-next'].forEach(id => map.getLayer(id) && map.removeLayer(id));
  ['trip-cur', 'trip-trail', 'trip-next'].forEach(id => map.getSource(id) && map.removeSource(id));
  removePlayMap();
  if (PL.globe) map.setProjection({ type: 'globe' });
  ['lakes', 'lakes-line'].forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', 'none'));
  $('#player')?.remove(); document.body.classList.remove('playing');
  PL = null; applyCountries();
}

/* поправка маршрута по Иордании: сначала Мадаба, потом гора Нево */
(function fixNebo() {
  let ch = false;
  (S.trips || []).forEach(t => {
    for (let i = 1; i < t.stops.length - 1; i++) {
      if (t.stops[i].n.startsWith('Гора Нево') && t.stops[i + 1].n === 'Мадаба') {
        [t.stops[i], t.stops[i + 1]] = [t.stops[i + 1], t.stops[i]];
        [i - 1, i, i + 1].forEach(k => { if (t.legs[k]) t.legs[k] = { mode: t.legs[k].mode, coords: null, km: 0 }; });
        ch = true; setTimeout(() => [i - 1, i, i + 1].forEach(k => t.legs[k] && rebuildLeg(t, k)), 600);
      }
    }
  });
  if (ch) save();
})();
/* поправка маршрута по Иордании: между Джерашем и Петрой был Амман */
(function fixJordan() {
  let ch = false;
  (S.trips || []).forEach(t => {
    for (let i = 0; i < t.stops.length - 1; i++) {
      if (t.stops[i].n === 'Джераш' && t.stops[i + 1].n === 'Петра') {
        const m = t.legs[i].mode;
        t.stops.splice(i + 1, 0, { n: 'Амман', lat: 31.9539, lon: 35.9106, c: 'JO' });
        t.legs.splice(i, 1, { mode: m, coords: null, km: 0 }, { mode: m, coords: null, km: 0 });
        ch = true; setTimeout(() => { rebuildLeg(t, i); rebuildLeg(t, i + 1); }, 500);
      }
    }
  });
  if (ch) save();
})();

/* ---------- видео маршрута (как в TravelBoast) ----------
   Каждый кадр карты копируется в отдельный холст, поверх рисуются транспорт, точки и подпись,
   холст записывается в ролик и потом сохраняется или отправляется. */
function pickMime() {
  for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
function startRec() {
  const mime = pickMime(), src = map.getCanvas();
  if (!mime || !src.captureStream && !HTMLCanvasElement.prototype.captureStream) return toast('Этот браузер не умеет записывать видео');
  const sc = Math.min(1, 1080 / src.width), cv = document.createElement('canvas');
  cv.width = Math.round(src.width * sc / 2) * 2; cv.height = Math.round(src.height * sc / 2) * 2;
  const stream = cv.captureStream(30), chunks = [];
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 });
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    if (PL?.recCancel) return;
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    shareFile(blob, `${(PL?.t.name || 'маршрут').replace(/[^\p{L}\p{N} _-]/gu, '')}.${mime.includes('mp4') ? 'mp4' : 'webm'}`);
  };
  PL.rec = { rec, cv, g: cv.getContext('2d'), sc, mime };
  map.on('render', drawRecFrame);
  $('#plRec').textContent = '⏺'; $('#plRec').classList.add('recording');
  toast('🎬 Запись — до конца маршрута');
  restart(); rec.start(250);
}
function stopRec(cancel) {
  if (!PL?.rec) return;
  map.off('render', drawRecFrame);
  PL.recCancel = cancel;
  try { PL.rec.rec.stop(); } catch (e) { }
  PL.rec = null;
  const b = $('#plRec'); if (b) { b.textContent = '🎬'; b.classList.remove('recording'); }
  if (!cancel) toast('🎬 Видео готово');
}
function drawRecFrame() {
  const R = PL?.rec; if (!R) return;
  const { g, cv, sc } = R, src = map.getCanvas(), dpr = src.width / src.clientWidth, k = dpr * sc;
  g.drawImage(src, 0, 0, cv.width, cv.height);
  g.save(); g.scale(k, k);
  // транспорт
  const l = PL.legs[PL.leg], ic = ICON[l.mode], pos = PL.vpos || l.coords[0], img = getIcon(l.mode);
  if (pos && PL.is3d) {
    const p = map.project(pos), S = Vehicle3D.size, fr = Vehicle3D.frame(l.mode, PL.head, PL.alt || 0);
    if (fr) { g.save(); g.translate(p.x, p.y); g.rotate(fr.rest * D2R); g.drawImage(fr.img, -S / 2, -S / 2, S, S); g.restore(); }
  } else if (pos && img.complete && img.naturalWidth) {
    const p = map.project(pos), alt = PL.alt || 0;
    g.save(); g.translate(p.x, p.y);
    g.shadowColor = 'rgba(0,0,0,.5)';
    if (l.mode === 'plane') { g.rotate((PL.head - ic.rot) * D2R); g.scale(0.85 + 0.35 * alt, 0.85 + 0.35 * alt); g.shadowBlur = 6 + 8 * alt; g.shadowOffsetX = 4 + 16 * alt; g.shadowOffsetY = 8 + 22 * alt; }
    else { g.scale(PL.face * ic.face, 1); g.shadowBlur = 5; g.shadowOffsetY = 5; }
    g.drawImage(img, -ic.w / 2, -ic.h / 2, ic.w, ic.h);
    g.restore();
  }
  // точки маршрута
  PL.markers.forEach(mk => {
    if (!mk.el.classList.contains('seen') && !mk.el.classList.contains('next')) return;
    const p = map.project([mk.s.lon, mk.s.lat]);
    g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#ff5fa2'; g.stroke();
    g.font = '700 12px -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif';
    const tw = g.measureText(mk.s.n).width, pop = mk.el.classList.contains('pop');
    g.fillStyle = pop ? '#ff5fa2' : 'rgba(14,18,30,.85)'; roundRect(g, p.x - tw / 2 - 9, p.y + 9, tw + 18, 22, 11); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mk.s.n, p.x, p.y + 20.5);
  });
  // подпись: название поездки и текущий участок
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8;
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'top';
  g.font = '800 24px -apple-system, "SF Pro Display", Helvetica, Arial, sans-serif'; g.fillText(PL.t.name || 'Маршрут', 20, 50);
  const st = PL.t.stops, cap = PL.phase === 'end' ? `🏁 ${fmtKm(tripKm(PL.t))}` : `${MODES[l.mode].e} ${st[PL.leg].n} → ${st[PL.leg + 1].n}`;
  g.font = '600 15px -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif'; g.globalAlpha = 0.9; g.fillText(cap, 20, 82);
  g.restore();
}

/* ---------- нарисованная карта для проигрывания ----------
   Всё векторное (никаких картинок-плиток, поэтому гладко при любом масштабе):
   суша, пустыни, горы, плато, ледники, море, озёра, реки и главные дороги мира (по квадратам вдоль маршрута).
   Камера чуть наклонена — под тем же углом, что и 3D-транспорт. */
const PITCH = 38;
const PM = { ocean: '#0a1222', land: '#1b2335', ice: '#cfd9e6', water: '#1a3a63', river: '#1f4673' };  // тёмная карта: суша чуть светлее моря, реки и озёра одного цвета
let PMDATA = null;
async function buildPlayMap(t) {
  const before = map.getLayer('lakes') ? 'lakes' : 'borders';
  PL.saved = { ocean: map.getPaintProperty('ocean', 'background-color'), land: map.getPaintProperty('land', 'fill-color'), landOp: map.getPaintProperty('land', 'fill-opacity') };
  map.setPaintProperty('ocean', 'background-color', PM.ocean);
  map.setPaintProperty('land', 'fill-color', PM.land); map.setPaintProperty('land', 'fill-opacity', 1);
  if (map.getLayer('lakes')) map.setPaintProperty('lakes', 'fill-color', PM.water);
  // тени гор — только на дальнем масштабе, где они гладкие; при приближении плавно исчезают
  map.addSource('pm-dem', { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 8, tiles: DEM });
  map.addLayer({ id: 'pm-hill', type: 'hillshade', source: 'pm-dem', paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 2, 0.5, 6.5, 0.4, 8, 0], 'hillshade-shadow-color': 'rgba(0,0,0,0.55)', 'hillshade-highlight-color': 'rgba(170,190,230,0.14)', 'hillshade-accent-color': 'rgba(0,0,0,0.15)' } }, before);
  // мягкий свет по побережью
  map.addLayer({ id: 'pm-coast', type: 'line', source: 'cborders', paint: { 'line-color': '#3d6fb0', 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 3, 8, 8], 'line-blur': ['interpolate', ['linear'], ['zoom'], 2, 4, 8, 8], 'line-opacity': 0.22 } }, 'land');
  try {
    PMDATA ||= await fetch('data/playmap.json').then(r => r.json());
    if (!PL) return;
    const f = k => topojson.feature(PMDATA, PMDATA.objects[k]);
    map.addSource('pm-regions', { type: 'geojson', data: f('regions'), tolerance: 0.4 });
    map.addSource('pm-glac', { type: 'geojson', data: f('glaciers'), tolerance: 0.4 });
    map.addSource('pm-rivers', { type: 'geojson', data: f('rivers'), tolerance: 0.4 });
    map.addLayer({ id: 'pm-glac', type: 'fill', source: 'pm-glac', paint: { 'fill-color': PM.ice, 'fill-opacity': 0.55 } }, before);
    map.addLayer({ id: 'pm-rivers', type: 'line', source: 'pm-rivers', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': PM.river, 'line-opacity': 1, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, ['max', 0.3, ['-', 1.6, ['*', 0.15, ['get', 'w']]]], 9, ['max', 1, ['-', 4, ['*', 0.3, ['get', 'w']]]]] } }, before);
  } catch (e) { }
}
/* приглушённые названия крупных городов вокруг маршрута — карта выглядит как настоящая */
async function cityLabels(t) {
  if (!CITIES) CITIES = await fetch('data/cities.json').then(r => r.json()).catch(() => []);
  if (!PL) return;
  let w = 180, s = 90, e = -180, n = -90;
  t.stops.forEach(p => { w = Math.min(w, p.lon); e = Math.max(e, p.lon); s = Math.min(s, p.lat); n = Math.max(n, p.lat); });
  const pad = Math.max(1.5, (e - w) * 0.25, (n - s) * 0.25);
  const near = c => t.stops.some(p => hav([p.lon, p.lat], [c[3], c[2]]) < 25);
  const list = CITIES.filter(c => c[3] > w - pad && c[3] < e + pad && c[2] > s - pad && c[2] < n + pad && !near(c)).slice(0, 40);
  PL.cities = list.map(c => {
    const el = document.createElement('div'); el.className = 'pmcity' + (c[4] > 1e6 ? ' big' : ''); el.textContent = c[0];
    return { c, el, m: new maplibregl.Marker({ element: el, subpixelPositioning: true }).setLngLat([c[3], c[2]]).addTo(map) };
  });
  PL.cityMarks = PL.cities.map(x => x.m);
  let pending = false;
  PL.cityLayout = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; layoutCities(); }); };
  map.on('move', PL.cityLayout); layoutCities();
}
/* показываем только те названия, что не налезают друг на друга и на точки маршрута; крупные города — первыми */
function layoutCities() {
  if (!PL?.cities) return;
  const boxes = PL.t.stops.map(s => { const p = map.project([s.lon, s.lat]); return [p.x - 60, p.y - 10, p.x + 60, p.y + 34]; });
  const W = innerWidth, H = innerHeight;
  PL.cities.forEach(x => {
    const p = map.project([x.c[3], x.c[2]]), w = x.c[0].length * 6.6 + 12, b = [p.x - 6, p.y - 9, p.x + w, p.y + 9];
    const ok = p.x > -20 && p.x < W + 20 && p.y > 0 && p.y < H && !boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    x.el.style.visibility = ok ? 'visible' : 'hidden';
    if (ok) boxes.push(b);
  });
}
function addCell(set, c) { const cx = Math.floor((c[0] + 180) / 10), cy = Math.floor((c[1] + 90) / 10); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) set.add(`${cx + dx}_${cy + dy}`); }
function removePlayMap() {
  (PL?.cityMarks || []).forEach(m => m.remove());
  if (PL?.cityLayout) map.off('move', PL.cityLayout);
  ['pm-hill', 'pm-coast', 'pm-reg-soft', 'pm-reg', 'pm-glac', 'pm-rivers', 'pm-roads-case', 'pm-roads'].forEach(id => map.getLayer(id) && map.removeLayer(id));
  ['pm-dem', 'pm-regions', 'pm-glac', 'pm-rivers', 'pm-roads'].forEach(id => map.getSource(id) && map.removeSource(id));
  const s = PL?.saved; if (!s) return;
  map.setPaintProperty('ocean', 'background-color', s.ocean);
  map.setPaintProperty('land', 'fill-color', s.land); map.setPaintProperty('land', 'fill-opacity', s.landOp);
  if (map.getLayer('lakes')) map.setPaintProperty('lakes', 'fill-color', OCEAN);
  map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
}
