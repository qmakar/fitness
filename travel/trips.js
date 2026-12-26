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
  const stops = [P('Москва', 55.7558, 37.6173), P('Акаба', 29.532, 35.0063), P('Амман', 31.9539, 35.9106), P('Мадаба — мозаичная карта VI века', 31.716, 35.7939),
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
/* ---------- фото точек: само фото — в IndexedDB на телефоне, в маршруте — id и крошечная миниатюра ---------- */
const PDB = new Promise((res, rej) => { const r = indexedDB.open('travel-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const pdb = (mode, fn) => PDB.then(db => new Promise((res, rej) => { const tx = db.transaction('p', mode), q = fn(tx.objectStore('p')); tx.oncomplete = () => res(q?.result); tx.onerror = () => rej(tx.error); }));
const photoGet = id => pdb('readonly', s => s.get(id));
const photoPut = (id, b) => pdb('readwrite', s => s.put(b, id));
const photoDel = id => id && pdb('readwrite', s => s.delete(id)).catch(() => { });
function loadImg(file) {  // запасной путь: обычная картинка (Safari так открывает и HEIC)
  return new Promise((r, j) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => r(im); im.onerror = () => j(new Error('фото не открывается')); im.src = u; });
}
async function shrinkImage(src, max) {
  const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}
async function addStopPhoto(s, file) {
  let src = null;
  try { src = await createImageBitmap(file); } catch (e) { }
  if (!src || !src.width) src = await loadImg(file);
  const big = await shrinkImage(src, 1400), small = await shrinkImage(src, 120);
  let blob = await new Promise(r => big.toBlob(r, 'image/jpeg', 0.85));
  if (!blob) blob = await (await fetch(big.toDataURL('image/jpeg', 0.85))).blob();
  const id = 'ph' + uid();
  await photoPut(id, blob);
  photoDel(s.ph); s.ph = id; s.th = small.toDataURL('image/jpeg', 0.7); save();
}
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
    html += `<div class="stop"><div class="stop-n">${i + 1}</div><div class="row-main"><div class="row-t">${esc(s.n)}</div><div class="row-s">${s.c ? flag(s.c) + ' ' + esc(cname(s.c)) : ''}</div></div>${s.th ? `<button class="stop-ph" data-ph="${i}"><img src="${s.th}" alt=""></button><button class="vx" data-phx="${i}" title="Убрать фото">✕</button>` : `<button class="vx" data-ph="${i}" title="Добавить фото">📷</button>`}<button class="vx" data-del="${i}">${IC.trash}</button></div>`;
    if (i < t.legs.length) html += legRow(i);
  });
  html += `</div>
    <div class="ed-add"><button class="btn" id="edFind">🔎 Найти место</button><button class="btn" id="edPin">📍 На карте</button></div>
    ${t.stops.length ? '' : '<p class="ed-hint">Добавьте первую точку — например, город, откуда вылетаете.</p>'}
    ${t.stops.length >= 2 ? `<button class="btn primary block" id="edPlay" style="margin-top:16px">▶ Смотреть маршрут</button>
    <button class="btn block" id="edMark" style="margin-top:10px">✓ Отметить страны и места маршрута</button>` : ''}
    <button class="btn block" id="edCopy" style="margin-top:10px">⧉ Копировать маршрут</button>
    <button class="btn danger block" id="edDel" style="margin-top:10px">Удалить маршрут</button>`;
  body.innerHTML = html;
  $('#edBack').onclick = () => { if (!t.stops.length && !t.name) { S.trips = S.trips.filter(x => x !== t); save(); } editTrip = null; renderTrips(); };
  $('#edName').oninput = e => { t.name = e.target.value; save(); };
  $('#edDate').onchange = e => { t.date = e.target.value; save(); };
  body.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    const i = +b.dataset.leg; if (t.legs[i].mode === b.dataset.mode) return;
    t.legs[i] = { mode: b.dataset.mode, coords: null, km: 0 }; save(); rebuildLeg(t, i);
  });
  body.querySelectorAll('[data-ph]').forEach(b => b.onclick = () => {
    // iPhone: поле выбора файла должно быть на странице, иначе выбранное фото не доходит до приложения
    const s = t.stops[+b.dataset.ph];
    $('#phPick')?.remove();
    const inp = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', id: 'phPick' });
    inp.style.cssText = 'position:fixed;left:-1000px;top:0;width:1px;height:1px;opacity:0';
    document.body.appendChild(inp);
    let busy = false;
    const go = async () => {
      const f = inp.files && inp.files[0]; if (!f || busy) return; busy = true;
      toast('Сохраняю фото…');
      try { await addStopPhoto(s, f); toast('📷 Фото добавлено'); renderTrips(); }
      catch (e) { console.error(e); toast('Не удалось сохранить фото: ' + (e?.message || e)); }
      inp.remove();
    };
    inp.addEventListener('change', go); inp.addEventListener('input', go);
    inp.click();
  });
  body.querySelectorAll('[data-phx]').forEach(b => b.onclick = () => { const s = t.stops[+b.dataset.phx]; photoDel(s.ph); delete s.ph; delete s.th; save(); renderTrips(); });
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const i = +b.dataset.del;
    photoDel(t.stops[i].ph);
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
  $('#edCopy').onclick = async () => {
    // независимая копия: свои точки, участки и свои экземпляры фото — правки копии не трогают основной маршрут
    const c = JSON.parse(JSON.stringify(t));
    c.id = uid(); c.name = (t.name || 'Маршрут') + ' (копия)';
    for (const s of c.stops) {
      if (!s.ph) continue;
      try { const b = await photoGet(s.ph); if (b) { const id = 'ph' + uid(); await photoPut(id, b); s.ph = id; } else delete s.ph; } catch (e) { delete s.ph; }
    }
    S.trips.splice(S.trips.indexOf(t) + 1, 0, c); save();
    editTrip = c; renderTrips(); toast('⧉ Копия создана — теперь вы в ней');
    $('#page-trips').scrollTop = 0;
  };
  $('#edDel').onclick = () => { if (!confirm(`Удалить маршрут «${t.name || 'без названия'}»?`)) return; S.trips = S.trips.filter(x => x !== t); editTrip = null; save(); renderTrips(); };
}

/* ---------- проигрывание ----------
   Отдельная подробная карта (OpenFreeMap, данные OpenStreetMap: дороги, города, моря, рельеф, подписи по-русски).
   Длина ролика задаётся целиком, маршрут ужимается под неё. Камера на каждом участке плавно показывает его целиком:
   перелёт — сверху, по земле — с наклоном. Маршрут одного цвета: пройдено — сплошной, впереди — пунктир. */
let PL = null;
const ROUTE_COLOR = '#ff3b5c';
const MAP_STYLES = { dark: { n: 'Тёмная', url: 'https://tiles.openfreemap.org/styles/dark' }, bright: { n: 'Яркая', url: 'https://tiles.openfreemap.org/styles/liberty' } };
function chaikin(cs, n) {  // скругляем углы дороги, чтобы движение и поворот были плавными
  for (let r = 0; r < n && cs.length * 2 < 12000; r++) {
    const o = [cs[0]];
    for (let i = 0; i < cs.length - 1; i++) { const [a, b] = [cs[i], cs[i + 1]]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
    o.push(cs[cs.length - 1]); cs = o;
  }
  return cs;
}
const legWeight = l => { const k = Math.log10((l.km || 1) + 1); return l.mode === 'plane' ? 1.6 + 0.5 * k : 0.9 + 0.75 * k; };
const lerpAng = (a, b, t) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;
const pset = () => { const p = { speed: 1, style: 'dark', sizes: {}, ...(S.settings.trip || {}) }; p.sizes ||= {}; return p; };
/* размер транспорта: свой у участка (если задан) → общий для вида транспорта → 1 */
const vehSize = i => { const l = PL.t.legs[i]; return l.size ?? PL.P.sizes[l.mode] ?? 1; };
function savePset(p) { S.settings.trip = p; save(); }

async function playTrip(t) {
  if (t.legs.some((l, i) => !l.coords && !routing.has(t.id + ':' + i + ':' + l.mode))) t.legs.forEach((l, i) => { if (!l.coords) rebuildLeg(t, i); });
  if (t.legs.some(l => !l.coords)) {
    toast('Строю маршрут по дорогам…');
    for (let k = 0; k < 60 && t.legs.some(l => !l.coords); k++) await new Promise(r => setTimeout(r, 500));
    if (t.legs.some(l => !l.coords)) return toast('Не удалось построить маршрут');
  }
  stopPlay();
  const P = pset();
  const legs = t.legs.map(l => {
    // сильное сглаживание: от дороги остаётся общее направление, изгибы превращаются в плавные дуги (тем сильнее, чем длиннее участок)
    const tol = Math.max(0.004, Math.min(0.25, (l.km || 10) / 111 * 0.03));
    const cs = l.mode === 'plane' ? l.coords : chaikin(simplify(l.coords, tol), 6), cum = [0];
    for (let i = 1; i < cs.length; i++) cum.push(cum[i - 1] + hav(cs[i - 1], cs[i]));
    const mc = cs.map(([x, y]) => [x / 360, Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, y)) * D2R / 2)) / (2 * Math.PI)]), mcum = [0];
    for (let i = 1; i < mc.length; i++) mcum.push(mcum[i - 1] + Math.hypot(mc[i][0] - mc[i - 1][0], mc[i][1] - mc[i - 1][1]));
    return { ...l, coords: cs, cum, len: cum[cum.length - 1] || 1, mcum, mlen: mcum[mcum.length - 1] || 1 };
  });
  goTab('map'); closeSheet(); if (mode === 'country') exitCountry();
  document.body.classList.add('playing');
  const box = document.createElement('div'); box.id = 'pmap'; document.body.appendChild(box);
  const pm = new maplibregl.Map({ container: box, style: MAP_STYLES[P.style].url, center: legs[0].coords[0], zoom: 4, attributionControl: false, maxTileCacheSize: 4000, maxTileCacheZoomLevels: 80, fadeDuration: 0, canvasContextAttributes: { antialias: true }, dragRotate: false, pitchWithRotate: false, maxPitch: 70 });
  PL = { t, legs, pm, leg: 0, phase: 'load', clock: 0, paused: false, last: performance.now(), markers: [], done: [], head: 0, P, photos: {}, hold: 0 };
  const me = PL;  // фото точек заранее: ссылка для экрана и картинка для видео
  // все фото загружаются до старта (вместе с картой); если файла нет — берём миниатюру
  PL.photoLoad = Promise.all(t.stops.map(async (s, i) => {
    if (!s.ph && !s.th) return;
    let url = null, own = false;
    try { const b = s.ph && await photoGet(s.ph); if (b) { url = URL.createObjectURL(b); own = true; } } catch (e) { }
    if (!url) url = s.th; if (!url) return;
    const img = new Image(); img.src = url; try { await img.decode(); } catch (e) { }
    // вертикальное фото — 3:4, горизонтальное — 4:3; фон подписи — тёмный цвет «в тон» снимку
    const tall = img.naturalHeight > img.naturalWidth * 1.05;
    let bg = 'rgb(18,20,28)';
    try { const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, bb = 0; for (let k = 0; k < d.length; k += 4) { r += d[k]; gg += d[k + 1]; bb += d[k + 2]; } const n = d.length / 4, f = 0.28; bg = `rgb(${Math.round(r / n * f)},${Math.round(gg / n * f)},${Math.round(bb / n * f)})`; } catch (e) { }
    if (PL === me) PL.photos[i] = { url, img, own, tall, bg }; else if (own) URL.revokeObjectURL(url);
  }));
  setDurations();
  buildPanel();
  pm.on('style.load', () => { if (PL?.pm === pm) onStyle(); });
  PL.raf = requestAnimationFrame(tick);
}
function setDurations() { PL.legs.forEach(l => l.dur = 0.6 * legWeight(l) / PL.P.speed); PL.total = PL.legs.reduce((s, l) => s + l.dur, 0); }
/* скорость от ×0,2 до ×3 по логарифмической шкале: ползунок двигается плавно, середина — ×1 (примерно) */
const SPD_MIN = 0.2, SPD_MAX = 3;
// ×1 ровно посередине: левая половина ×0,2…×1, правая ×1…×3 (обе логарифмические)
const posToSpd = p => Math.round((p < 500 ? SPD_MIN ** (1 - p / 500) : SPD_MAX ** ((p - 500) / 500)) * 100) / 100;
const spdToPos = s => Math.round(s < 1 ? 500 * (1 - Math.log(s) / Math.log(SPD_MIN)) : 500 + 500 * Math.log(s) / Math.log(SPD_MAX));
// размер: 1.00 тоже посередине — левая половина 0,5…1, правая 1…2
const posToSize = p => Math.round((p < 500 ? 0.5 + 0.5 * p / 500 : 1 + (p - 500) / 500) * 100) / 100;
const sizeToPos = s => Math.round(s < 1 ? (s - 0.5) / 0.5 * 500 : 500 + (s - 1) * 500);
const fmtSpd = s => '×' + s.toFixed(2).replace(/0$/, '').replace('.', ',');
const fmtLen = s => s < 60 ? `${Math.round(s)} с` : `${Math.floor(s / 60)} мин ${Math.round(s % 60)} с`;
/* после загрузки стиля: подписи по-русски, слои маршрута, точки, транспорт */
function onStyle() {
  const pm = PL.pm;
  pm.getStyle().layers.forEach(ly => {
    if (ly.type === 'symbol') {
      const id = ly.id, tf = JSON.stringify(ly.layout?.['text-field'] || '');
      // убираем таблички с номерами дорог, стрелки, значки мест и названия улиц — остаются только места и вода
      if (/shield|arrow|poi|highway-name|road_label|transit|airport|aerodrome|housenumber/.test(id) || /"ref"/.test(tf)) { pm.setLayoutProperty(id, 'visibility', 'none'); return; }
      // подписи бледнее, без значков-точек
      try { pm.setPaintProperty(id, 'text-opacity', 0.4); pm.setPaintProperty(id, 'icon-opacity', 0.35); } catch (e) { }
    }
    // русские названия — только в подписях с названием; таблички с номерами дорог (ref) не трогаем
    const tf = ly.type === 'symbol' && ly.layout?.['text-field'];
    if (tf && /name/.test(JSON.stringify(tf)) && !/"ref"|\{ref\}/.test(JSON.stringify(tf))) try { pm.setLayoutProperty(ly.id, 'text-field', ['coalesce', ['get', 'name:ru'], ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']]); } catch (e) { }
  });
  const fc = f => ({ type: 'FeatureCollection', features: f });
  // каждый участок — своя линия, загружается один раз; дальше меняется только видимая часть (без перестройки и мигания)
  const lay = { 'line-join': 'round', 'line-cap': 'round' }, g0 = legGrad(0, ROUTE_COLOR);
  PL.legs.forEach((l, i) => pm.getSource('trip-leg-' + i) || pm.addSource('trip-leg-' + i, { type: 'geojson', lineMetrics: true, data: fc([{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l.coords } }]) }));
  PL.legs.forEach((l, i) => pm.addLayer({ id: 'trip-case-' + i, type: 'line', source: 'trip-leg-' + i, layout: lay, paint: { 'line-width': 7, 'line-gradient': g0 } }));
  PL.legs.forEach((l, i) => pm.addLayer({ id: 'trip-line-' + i, type: 'line', source: 'trip-leg-' + i, layout: lay, paint: { 'line-width': 4, 'line-gradient': g0 } }));
  if (!PL.markers.length) makeMarkers();
  if (PL.phase === 'load') { const me = PL; Promise.all([preloadMap(), PL.photoLoad]).then(([ok]) => { if (ok && PL === me) { PL.phase = 'move'; goLeg(PL.leg, true); if (PL.leg === 0) showPhoto(0); } }); }
  else { startLeg(true); }
}
function makeMarkers() {
  const pm = PL.pm, seen = [];
  PL.t.stops.forEach((s, i) => {
    const same = seen.find(q => hav([q.s.lon, q.s.lat], [s.lon, s.lat]) < 1);
    if (same) { same.idx.push(i); return; }
    const el = document.createElement('div'); el.className = 'tstop'; el.style.zIndex = 2;
    const th = PL.t.stops.find(q => q.th && hav([q.lon, q.lat], [s.lon, s.lat]) < 1)?.th;
    el.innerHTML = `<div class="ts">${th ? `<b class="tph"><img src="${th}" alt=""></b>` : ''}<i></i><span>${esc(s.n)}</span></div>`;
    const mk = { m: new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, -7], subpixelPositioning: true }).setLngLat([s.lon, s.lat]).addTo(pm), el, s, idx: [i] };
    seen.push(mk); PL.markers.push(mk);
  });
  const veh = document.createElement('div'); veh.className = 'veh2'; veh.style.zIndex = 1; veh.innerHTML = '<div class="vbody"></div>';
  PL.veh = new maplibregl.Marker({ element: veh, subpixelPositioning: true }).setLngLat(PL.legs[0].coords[0]).addTo(pm); PL.vehEl = veh;
}
function buildPanel() {
  const P = PL.P, panel = document.createElement('div'); panel.id = 'player'; panel.className = 'glass';
  panel.innerHTML = `<div class="pl-top"><div class="pl-t">${esc(PL.t.name || 'Маршрут')}</div><button class="sh-x" id="plX"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="pl-leg" id="plLeg"></div>
    <div class="pl-bar" id="plBar"><i id="plFill"></i></div>
    <div class="pl-sl"><span>Скорость</span><input type="range" id="plSpd" min="0" max="1000" step="1" value="${spdToPos(P.speed)}"><b id="plSpdV">${fmtSpd(P.speed)}</b></div>
    <div class="pl-len" id="plLen"></div>
    <div class="pl-sl"><span id="plSizeL">Размер</span><input type="range" id="plSize" min="0" max="1000" step="1" value="500"><b id="plSizeV">1.00</b></div>
    <div class="seg pl-scope" id="plScope"><button data-sc="mode" class="on" id="plScMode">Все</button><button data-sc="leg" id="plScLeg">Только этот участок</button></div>
    <div class="pl-ctl"><button id="plRe" class="pl-b">⏮</button><button id="plPP" class="pl-b big">⏸</button><button id="plMap" class="pl-b">${MAP_STYLES[P.style].n}</button><button id="plRec" class="pl-b" title="Создать видео">🎬</button><button id="plHide" class="pl-b" title="Скрыть панель — для записи экрана">⛶</button><div class="pl-km" id="plKm"></div></div>
    <div class="pl-attr">© OpenFreeMap · © OpenStreetMap · маршруты OSRM</div>`;
  document.body.appendChild(panel);
  $('#plX').onclick = () => stopPlay();
  $('#plPP').onclick = () => { if (PL.phase === 'end') return restart(); PL.paused = !PL.paused; $('#plPP').textContent = PL.paused ? '▶' : '⏸'; };
  $('#plRe').onclick = restart;
  const showLen = () => { $('#plLen').textContent = `Длина ролика: ${fmtLen(PL.total)}`; };
  $('#plSpd').oninput = e => { P.speed = posToSpd(+e.target.value); $('#plSpdV').textContent = fmtSpd(P.speed); savePset(P); const f = PL.legs[PL.leg].dur ? PL.clock / PL.legs[PL.leg].dur : 0; setDurations(); PL.clock = f * PL.legs[PL.leg].dur; showLen(); };
  showLen();
  $('#plSize').oninput = e => {
    const v = posToSize(+e.target.value), l = PL.t.legs[PL.leg];
    if (PL.scope === 'leg') l.size = v; else { P.sizes[l.mode] = v; delete l.size; }
    $('#plSizeV').textContent = v.toFixed(2); savePset(P); save(); if (PL.vehEl) sizeVeh();
  };
  $('#plScope').querySelectorAll('[data-sc]').forEach(b => b.onclick = () => {
    PL.scope = b.dataset.sc; const l = PL.t.legs[PL.leg];
    if (PL.scope === 'mode') { delete l.size; save(); }        // вернули участок к общему размеру
    else if (l.size == null) { l.size = P.sizes[l.mode] ?? 1; save(); }
    sizeUi(); sizeVeh();
  });
  $('#plMap').onclick = () => { P.style = P.style === 'dark' ? 'bright' : 'dark'; savePset(P); $('#plMap').textContent = MAP_STYLES[P.style].n; PL.phase = 'load'; PL.pm.setStyle(MAP_STYLES[P.style].url); };
  $('#plRec').onclick = () => { if (PL.offline) { PL.cancelRender = true; return; } PL.rec ? stopRec(false) : startRec(); };
  $('#plHide').onclick = () => { PL.clean = true; document.body.classList.add('plclean'); frameLeg(PL.legs[PL.leg], false); toast('Коснитесь карты, чтобы вернуть панель'); };
  $('#pmap').addEventListener('click', () => { if (!PL?.clean) return; PL.clean = false; document.body.classList.remove('plclean'); frameLeg(PL.legs[PL.leg], false); });
  $('#plBar').onclick = e => {
    const r = $('#plBar').getBoundingClientRect(), f = (e.clientX - r.left) / r.width;
    let acc = 0, i = 0; for (; i < PL.legs.length - 1; i++) { if (acc + PL.legs[i].dur > f * PL.total) break; acc += PL.legs[i].dur; }
    goLeg(i, true);
  };
}
function restart() { goLeg(0, true); PL.paused = false; $('#plPP').textContent = '⏸'; showPhoto(0); }
function goLeg(i, jump) {
  if (PL.phase === 'load') return;  // карта ещё загружается
  PL.leg = i; PL.done = PL.legs.slice(0, i); PL.phase = 'move';
  PL.hold = 0; $('#plPhoto')?.remove();
  PL.markers.forEach(mk => { mk.el.classList.toggle('seen', mk.idx.some(k => k <= i)); mk.shown = mk.idx.some(k => k <= i && k > 0) && !!mkPhoto(mk); mk.el.classList.toggle('thumb', mk.shown); mk.el.classList.remove('next'); });
  startLeg(jump);
}
/* ----- транспорт: 3D-модель (кадры по углам кэшируются), иначе иконка ----- */
const ICON = { plane: { src: 'img/plane.png', w: 62, h: 62, rot: 45 }, bus: { src: 'img/bus.png', w: 64, h: 50, face: -1 }, car: { src: 'img/car.png', w: 54, h: 37, face: -1 },
  train: { src: 'img/train.png', w: 84, h: 38, face: 1 }, ferry: { src: 'img/ferry.png', w: 66, h: 59, face: -1 }, walk: { src: 'img/walk.png', w: 30, h: 52, face: -1 } };
const iconImg = {};
const getIcon = m => iconImg[m] ||= Object.assign(new Image(), { src: ICON[m].src });
function sizeUi() {  // подпись и положение ползунка для транспорта текущего участка
  const l = PL.t.legs[PL.leg], m = MODES[l.mode];
  PL.scope = l.size != null ? 'leg' : 'mode';
  $('#plSizeL').textContent = `Размер ${m.e}`;
  $('#plScMode').textContent = { plane: 'Все самолёты', bus: 'Все автобусы', car: 'Все машины', train: 'Все поезда', ferry: 'Все паромы', walk: 'Все пешком' }[l.mode];
  $('#plScope').querySelectorAll('[data-sc]').forEach(b => b.classList.toggle('on', b.dataset.sc === PL.scope));
  const v = vehSize(PL.leg); $('#plSize').value = sizeToPos(v); $('#plSizeV').textContent = v.toFixed(2);
}
function sizeVeh() {
  const l = PL.legs[PL.leg], vb = PL.vehEl.querySelector('.vbody'), k = vehSize(PL.leg);
  if (PL.is3d) { const S = Vehicle3D.size * k; vb.style.width = vb.style.height = S + 'px'; PL.vcv.style.width = PL.vcv.style.height = S + 'px'; }
  else { const ic = ICON[l.mode]; vb.style.width = ic.w * k + 'px'; vb.style.height = ic.h * k + 'px'; }
}
function showFrame(mode, head, alt) {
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
  const want = Math.sin(PL.head * D2R) >= 0 ? 1 : -1;
  if (PL.face == null) PL.face = want;
  else if (want !== PL.face && Math.abs(dx) > 6) { PL.faceAcc += dt; if (PL.faceAcc > 0.4) { PL.face = want; PL.faceAcc = 0; } } else PL.faceAcc = 0;
  vb.style.transform = `scaleX(${PL.face * ic.face})`;
  vb.style.filter = 'drop-shadow(0 5px 4px rgba(0,0,0,.55))';
}
function aheadHeading(l, f) {
  const pm = PL.pm, q = posAt(l, f).p, kmPx = 40075 * Math.cos(q[1] * D2R) / (512 * 2 ** pm.getZoom());
  const a = pm.project(q), b = pm.project(posAt(l, Math.min(1, f + 70 * kmPx / l.len)).p);
  return Math.hypot(b.x - a.x, b.y - a.y) > 2 ? { h: Math.atan2(b.x - a.x, -(b.y - a.y)) * R2D, dx: b.x - a.x } : null;
}
function startLeg(jump) {
  const l = PL.legs[PL.leg], pm = PL.pm, a = PL.t.stops[PL.leg], b = PL.t.stops[PL.leg + 1];
  if (!pm.getSource('trip-leg-0')) return;
  PL.clock = jump ? 0 : PL.clock;
  const fc = f => ({ type: 'FeatureCollection', features: f }), ln = c => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } });
  paintAllLegs();
  PL.markers.forEach(mk => { if (mk.idx.includes(PL.leg + 1) && !mk.el.classList.contains('seen')) mk.el.classList.add('next'); });
  $('#plLeg').innerHTML = `<span class="pl-e">${MODES[l.mode].e}</span> ${esc(a.n)} → ${esc(b.n)} <span class="pl-d">${fmtKm(l.km || 0)}</span>`;
  const vb = PL.vehEl.querySelector('.vbody');
  PL.vehEl.dataset.m = l.mode;
  PL.is3d = !!window.Vehicle3D?.has(l.mode);
  PL.vehEl.classList.toggle('is3d', PL.is3d);
  if (PL.is3d) { PL.vcv ||= Object.assign(document.createElement('canvas'), { className: 'v3d' }); vb.replaceChildren(PL.vcv); PL.vkey = ''; }
  else vb.replaceChildren(getIcon(l.mode));
  sizeVeh(); sizeUi(); vb.style.filter = PL.is3d ? '' : vb.style.filter;
  frameLeg(l, jump);
  const h0 = aheadHeading(l, 0); if (h0) PL.head = h0.h;
  PL.face = null; PL.faceAcc = 0;
  PL.veh.setLngLat(l.coords[0]);
  if (PL.is3d) showFrame(l.mode, PL.head, 0); else placeIcon(l, 0, 0);
  updateTrail(0);
}
/* камера: участок целиком; по земле — с наклоном, перелёт — сверху; переход плавный и начинается сразу */
const padB = () => (PL.clean || PL.offline) ? 90 : 330;  // без панели (запись экрана / видео) — карта на весь экран
function legView(l) {
  if (l === PL.legs[PL.legs.length - 1]) return endView();  // последний участок — сразу весь путь, без второго движения камеры в конце
  const pm = PL.pm, plane = l.mode === 'plane', pitch = plane ? 0 : 50;
  let w = 1e9, s = 90, e = -1e9, n = -90; l.coords.forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
  const c = pm.cameraForBounds([[w, s], [e, n]], { padding: { top: 90, bottom: padB(), left: 90, right: 90 }, maxZoom: plane ? 6 : 12.5, pitch }) || { center: l.coords[0], zoom: 8 };
  return { center: c.center, zoom: c.zoom, pitch, bearing: 0 };
}
function endView() {
  const all = PL.legs.flatMap(z => z.coords); let w = 1e9, s = 90, e = -1e9, n = -90; all.forEach(([a, b]) => { w = Math.min(w, a); e = Math.max(e, a); s = Math.min(s, b); n = Math.max(n, b); });
  const c = PL.pm.cameraForBounds([[w, s], [e, n]], { padding: { top: 90, bottom: padB(), left: 50, right: 50 }, maxZoom: 7, pitch: 0 });
  return { center: c.center, zoom: c.zoom, pitch: 0, bearing: 0 };
}
/* до старта заранее загружаем карту для всех кадров маршрута: каждый участок целиком, его начало и конец крупно, общий вид в конце */
async function preloadMap() {
  const pm = PL.pm, me = PL, views = [];
  PL.legs.forEach(l => {
    const v = legView(l); views.push(v);
    // промежуточные точки пролёта камеры и транспорт крупнее (камера догоняет его у края)
    for (const f of [0.25, 0.5, 0.75]) views.push({ ...v, center: posAt(l, f).p });
    if (l.mode === 'plane') for (const dz of [1, 2]) views.push({ ...v, zoom: Math.max(1, v.zoom - dz) });  // камера отдаляется перед перелётом
  });
  views.push(endView());
  for (let i = 0; i < views.length; i++) {
    if (PL !== me) return false;
    $('#plLeg').innerHTML = `⏳ Загружаю карту… ${Math.round(i / views.length * 100)}%`;
    pm.jumpTo(views[i]);
    await new Promise(r => { const tm = setTimeout(r, 6000); pm.once('idle', () => { clearTimeout(tm); r(); }); });
  }
  // кадры 3D-транспорта: машины и автобусы — все углы, самолёт — курсы своего перелёта на всех высотах
  if (window.Vehicle3D) {
    const jobs = new Set();
    PL.legs.forEach(l => {
      if (!Vehicle3D.has(l.mode)) return;
      if (l.mode !== 'plane') { for (let h = 0; h < 360; h += 3) jobs.add(l.mode + '|' + h + '|0'); return; }
      pm.jumpTo(legView(l));
      for (let k = 0; k <= 20; k++) { const hh = aheadHeading(l, Math.min(0.98, k / 20)); if (!hh) continue; for (let d = -15; d <= 15; d += 3) for (let a = 0; a <= 4; a++) jobs.add('plane|' + (hh.h + d) + '|' + a / 4); }
    });
    let n = 0;
    for (const j of jobs) {
      if (PL !== me) return false;
      const [m, h, a] = j.split('|'); Vehicle3D.frame(m, +h, +a);
      if (++n % 20 === 0) { $('#plLeg').innerHTML = `⏳ Готовлю транспорт… ${Math.round(n / jobs.size * 100)}%`; await new Promise(r => setTimeout(r, 0)); }
    }
  }
  return PL === me;
}
function frameLeg(l, jump) {
  const pm = PL.pm, plane = l.mode === 'plane', opts = legView(l);
  if (jump) { PL.cam = null; pm.jumpTo(opts); }
  else camFly(opts, plane ? Math.max(500, Math.min(900, l.dur * 1000 * 0.3)) : Math.max(600, Math.min(1800, l.dur * 1000 * 0.45)));
}
/* движение камеры: вживую — анимация карты; при создании видео — по кадрам, чтобы ролик был идеально ровным */
function camFly(opts, ms) {
  const pm = PL.pm;
  if (!PL.offline) { pm.flyTo({ ...opts, duration: ms, curve: 1.3, essential: true }); return; }
  const c = pm.getCenter(), m0 = maplibregl.MercatorCoordinate.fromLngLat(c), m1 = maplibregl.MercatorCoordinate.fromLngLat(opts.center);
  PL.cam = { m0, m1, z0: pm.getZoom(), z1: opts.zoom ?? pm.getZoom(), p0: pm.getPitch(), p1: opts.pitch ?? pm.getPitch(), t: 0, dur: ms / 1000 };
}
function camStep(dt) {
  const k = PL.cam; if (!k) return;
  k.t += dt; const x = Math.min(1, k.t / k.dur), e = x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
  const dz = Math.min(1.2, Math.abs(k.z0 - k.z1) * 0.15 + Math.hypot(k.m1.x - k.m0.x, k.m1.y - k.m0.y) * 2 ** k.z0 * 0.4);  // лёгкое отдаление в середине пролёта
  const m = new maplibregl.MercatorCoordinate(k.m0.x + (k.m1.x - k.m0.x) * e, k.m0.y + (k.m1.y - k.m0.y) * e);
  PL.pm.jumpTo({ center: m.toLngLat(), zoom: k.z0 + (k.z1 - k.z0) * e - dz * Math.sin(Math.PI * e), pitch: k.p0 + (k.p1 - k.p0) * e, bearing: 0 });
  if (x >= 1) PL.cam = null;
}
function posAt(l, f) {
  const d = f * l.len, cs = l.coords, cum = l.cum;
  let lo = 1, hi = cum.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < d) lo = mid + 1; else hi = mid; }
  const i = lo, seg = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (d - cum[i - 1]) / seg));
  return { p: [cs[i - 1][0] + (cs[i][0] - cs[i - 1][0]) * t, cs[i - 1][1] + (cs[i][1] - cs[i - 1][1]) * t], i, t };
}
function legGrad(mp, c) { return mp <= 0 ? ['step', ['line-progress'], 'rgba(0,0,0,0)', 0.5, 'rgba(0,0,0,0)'] : mp >= 0.9999 ? ['step', ['line-progress'], c, 0.5, c] : ['step', ['line-progress'], c, mp, 'rgba(0,0,0,0)']; }
function paintLeg(i, mp) {
  const pm = PL.pm; if (!pm.getLayer('trip-line-' + i)) return;
  pm.setPaintProperty('trip-line-' + i, 'line-gradient', legGrad(mp, ROUTE_COLOR));
  pm.setPaintProperty('trip-case-' + i, 'line-gradient', legGrad(mp, 'rgba(255,255,255,0.55)'));
}
function paintAllLegs() { PL.legs.forEach((l, i) => paintLeg(i, i < PL.leg || PL.phase === 'end' ? 1 : 0)); }
function updateTrail(f) {
  const l = PL.legs[PL.leg], pm = PL.pm;
  let mp = 0;
  if (f > 0) { const q = posAt(l, f); mp = (l.mcum[q.i - 1] + (l.mcum[q.i] - l.mcum[q.i - 1]) * q.t) / l.mlen; }
  if (PL.phase === 'end') mp = 1;
  if (PL.lastMp !== mp || PL.lastLeg !== PL.leg) { paintLeg(PL.leg, mp); PL.lastMp = mp; PL.lastLeg = PL.leg; }
  const tot = PL.total, done = PL.legs.slice(0, PL.leg).reduce((s, x) => s + x.dur, 0) + l.dur * f;
  $('#plFill').style.width = (PL.phase === 'end' ? 100 : done / tot * 100) + '%';
  const km = PL.phase === 'end' ? tripKm(PL.t) : PL.done.reduce((s, x) => s + (x.km || 0), 0) + (l.km || 0) * f;
  $('#plKm').textContent = `${fmtKm(Math.round(km))} из ${fmtKm(tripKm(PL.t))}`;
}
/* подписи точек у края экрана сдвигаем внутрь, чтобы не обрезались */
/* приехали в точку с фото: окошко с фотографией на ~2,5 с, транспорт ждёт; потом сворачивается в миниатюру над точкой */
const PHOTO_HOLD = 2.6;
const mkPhoto = mk => mk && mk.idx.map(k => PL.photos[k]).find(Boolean);  // фото точки — с любого её визита
function showPhoto(i) {
  const mk0 = PL.markers.find(m => m.idx.includes(i)), ph = mkPhoto(mk0), s = PL.t.stops[i]; if (!ph) return;
  if (mk0.shown) { mk0.el.classList.add('thumb'); return; }  // уже показывали — при возврате просто едем дальше
  mk0.shown = true;
  PL.hold = PHOTO_HOLD; PL.holdIdx = i;
  $('#plPhoto')?.remove();
  const el = document.createElement('div'); el.id = 'plPhoto';
  el.className = ph.tall ? 'tall' : ''; el.style.background = ph.bg;
  el.innerHTML = `<img src="${ph.url}" alt=""><div>${esc(s.n)}</div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  PL.markers.forEach(mk => { if (mk.idx.includes(i)) mk.el.classList.remove('thumb'); });
}
function hidePhoto() {
  const el = $('#plPhoto'), i = PL.holdIdx; if (!el) return;
  const mk = PL.markers.find(m => m.idx.includes(i));
  if (mk) {  // окошко «улетает» в миниатюру над точкой
    const r = el.getBoundingClientRect(), p = PL.pm.project([mk.s.lon, mk.s.lat]);
    el.style.transform = `translate(${p.x - (r.left + r.width / 2)}px, ${p.y - 30 - (r.top + r.height / 2)}px) scale(${36 / r.width})`;
    setTimeout(() => mk.el.classList.add('thumb'), 380);
  }
  el.classList.add('off'); setTimeout(() => el.remove(), 450);
}
function clampLabels() {
  const pm = PL.pm, W = innerWidth;
  PL.markers.forEach(mk => {
    const sp = mk.sp ||= mk.el.querySelector('span');
    if (!mk.w) mk.w = sp.offsetWidth; if (!mk.w) return;
    const x = pm.project([mk.s.lon, mk.s.lat]).x, half = mk.w / 2 + 8;
    const dx = x - half < 0 ? half - x : x + half > W ? W - half - x : 0;
    const v = Math.round(dx) + 'px 0';
    if (sp.style.translate !== v) sp.style.translate = v;
  });
}
function arrive() {
  showPhoto(PL.leg + 1);
  PL.markers.forEach(mk => { if (mk.idx.includes(PL.leg + 1)) { mk.el.classList.remove('next'); mk.el.classList.add('seen', 'pop'); setTimeout(() => mk.el.classList.remove('pop'), 900); } });
}
function tick(now) {
  if (!PL) return;
  let dt = Math.min(0.1, (now - PL.last) / 1000); PL.last = now;
  if (PL.offline) { PL.raf = requestAnimationFrame(tick); return; }  // идёт создание видео — оно двигает всё само, по кадрам
  if (PL.rec) { PL.dtAvg = PL.dtAvg ? PL.dtAvg * 0.9 + dt * 0.1 : dt; dt = PL.dtAvg; }  // при записи шаг ровный: подтормаживание не даёт рывка
  step(dt);
  if (PL.markers.length) clampLabels();
  if (PL.rec) PL.pm.triggerRepaint();  // при записи карта перерисовывается каждый кадр, даже когда стоит
  PL.raf = requestAnimationFrame(tick);
}
function step(dt) {
  camStep(dt);
  if (PL.hold > 0 && !PL.paused) { PL.hold -= dt; if (PL.hold <= 0) { PL.hold = 0; hidePhoto(); } }
  else if (!PL.paused && PL.phase === 'move' && PL.pm.getSource('trip-leg-0')) {
    const l = PL.legs[PL.leg];
    PL.clock += dt;
    const x = Math.min(1, PL.clock / l.dur), f = l.mode === 'plane' ? x * x * (3 - 2 * x) : 0.85 * x + 0.15 * x * x * (3 - 2 * x);  // самолёт плавно взлетает и садится
    const q = posAt(l, f);
    PL.veh.setLngLat(q.p);
    const hh = aheadHeading(l, f);
    if (hh) PL.head = lerpAng(PL.head, hh.h, 1 - Math.exp(-dt * (l.mode === 'plane' ? 2.5 : 1.8)));
    PL.vpos = q.p; PL.alt = l.mode === 'plane' ? Math.sin(Math.PI * f) : 0;
    { // транспорт у края экрана — камера мягко догоняет, чтобы он не пропадал
      const p = PL.pm.project(q.p), W = innerWidth, H = innerHeight;
      if (l !== PL.legs[PL.legs.length - 1] && (p.x < 30 || p.x > W - 30 || p.y < 60 || p.y > H - padB() - 10) && !PL.pm.isMoving() && !PL.cam) camFly({ center: q.p }, 700);
    }
    if (PL.is3d) showFrame(l.mode, PL.head, PL.alt); else placeIcon(l, f, dt, hh ? hh.dx : 0);
    updateTrail(f);
    if (x >= 1) {
      PL.done.push(l); arrive();
      if (PL.leg < PL.legs.length - 1) { PL.leg++; PL.clock = 0; startLeg(false); }
      else {
        PL.phase = 'end'; updateTrail(1); $('#plPP').textContent = '↻';
        $('#plLeg').innerHTML = `🏁 Конец пути · ${pl(PL.t.stops.length, 'точка', 'точки', 'точек')} · ${fmtKm(tripKm(PL.t))}`;
        if (PL.rec && !PL.offline) setTimeout(() => PL && PL.rec && stopRec(false), 2200 + PL.hold * 1000);
      }
    }
  }
}
function stopPlay() {
  if (!PL) return;
  if (PL.rec) stopRec(true);
  cancelAnimationFrame(PL.raf);
  try { PL.pm.remove(); } catch (e) { }
  Object.values(PL.photos || {}).forEach(p => p.own && URL.revokeObjectURL(p.url));
  $('#pmap')?.remove(); $('#player')?.remove(); $('#plPhoto')?.remove(); document.body.classList.remove('playing');
  PL = null;
}

/* ---------- видео маршрута ---------- */
function pickMime() {
  for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
/* ---------- видео «рендером»: кадр за кадром по 1/30 с, ждём карту, кодируем в MP4 (WebCodecs) — ролик ровный на любом телефоне ---------- */
function loadScript(src) { return new Promise((r, j) => { if (window.Mp4Muxer) return r(); const s = document.createElement('script'); s.src = src; s.onload = r; s.onerror = j; document.head.appendChild(s); }); }
async function canRender(w, h) {
  if (!window.VideoEncoder || !window.VideoFrame) return null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42001f', 'vp09.00.40.08']) {
    const cfg = { codec, width: w, height: h, bitrate: 8e6, framerate: 30, ...(codec.startsWith('avc') ? { avc: { format: 'avc' } } : {}) };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) { }
  }
  return null;
}
async function renderVideo() {
  const pm = PL.pm, src = pm.getCanvas(), me = PL;
  const sc = Math.min(1, 1080 / src.width), cv = document.createElement('canvas');
  cv.width = Math.round(src.width * sc / 2) * 2; cv.height = Math.round(src.height * sc / 2) * 2;
  const cfg = await canRender(cv.width, cv.height);
  if (!cfg) return false;
  try { await loadScript('vendor/mp4-muxer.js'); } catch (e) { return false; }
  const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: cfg.codec.startsWith('avc') ? 'avc' : 'vp9', width: cv.width, height: cv.height }, fastStart: 'in-memory' });
  let err = null;
  const enc = new VideoEncoder({ output: (ch, meta) => muxer.addVideoChunk(ch, meta), error: e => { err = e; } });
  enc.configure(cfg);
  PL.rec = { cv, g: cv.getContext('2d'), sc, offline: true };
  PL.offline = true; PL.cancelRender = false;
  document.body.classList.add('rendering');
  const ov = document.createElement('div'); ov.id = 'plRender'; ov.innerHTML = '<div>🎬 Создаю видео… <b>0%</b></div><button class="btn" id="plRenderX">Отмена</button>'; document.body.appendChild(ov);
  $('#plRenderX').onclick = () => { PL.cancelRender = true; };
  $('#plRec').textContent = '⏺'; $('#plRec').classList.add('recording');
  goLeg(0, true); PL.paused = false; showPhoto(0);
  const holds = PL.markers.filter(mk => mkPhoto(mk)).length * PHOTO_HOLD, est = (PL.total + holds + 2.5) * 30;
  const dt = 1 / 30;
  let n = 0, endT = 0;
  const idle = ms => new Promise(r => { const tm = setTimeout(r, ms); pm.once('idle', () => { clearTimeout(tm); r(); }); });
  const frame = () => new Promise(r => { pm.once('render', () => { try { drawRecFrame(); } catch (e) { console.error('drawRecFrame', e); err ||= e; } r(); }); pm.triggerRepaint(); });
  try {
    while (PL === me && !PL.cancelRender && !err) {
      if (n > 0) step(dt);
      if (PL.phase === 'end') { endT += dt; if (endT > 2.2 && PL.hold <= 0) break; }
      clampLabels();
      if (!pm.areTilesLoaded()) await idle(2500);  // кадр ждёт, пока карта догрузится — в видео не будет пустых мест
      await frame();
      const vf = new VideoFrame(cv, { timestamp: Math.round(n * 1e6 / 30), duration: Math.round(1e6 / 30) });
      enc.encode(vf, { keyFrame: n % 60 === 0 }); vf.close(); n++;
      while (enc.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 5));
      if (n % 6 === 0) { const b = ov.querySelector('b'); if (b) b.textContent = Math.min(99, Math.round(n / est * 100)) + '%'; }
      if (n > 30 * 600) break;  // предохранитель: не дольше 10 минут видео
    }
    const cancelled = PL !== me || PL.cancelRender || err;
    if (!cancelled) {
      await enc.flush(); muxer.finalize();
      const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
      shareFile(blob, `${(me.t.name || 'маршрут').replace(/[^\p{L}\p{N} _-]/gu, '')}.mp4`);
      toast('🎬 Видео готово');
    } else if (err) toast('Не удалось создать видео: ' + (err.message || err));
  } finally {
    try { enc.close(); } catch (e) { }
    ov.remove(); document.body.classList.remove('rendering');
    if (PL === me) { PL.offline = false; PL.rec = null; PL.cam = null; PL.last = performance.now(); const b = $('#plRec'); if (b) { b.textContent = '🎬'; b.classList.remove('recording'); } frameLeg(PL.legs[PL.leg], true); }
  }
  return true;
}
async function startRec() {
  if (await renderVideo()) return;
  startRecLive();
}
function startRecLive() {
  const mime = pickMime(), src = PL.pm.getCanvas();
  if (!mime || !src.captureStream) return toast('Этот браузер не умеет записывать видео');
  const sc = Math.min(1, 900 / src.width), cv = document.createElement('canvas');
  cv.width = Math.round(src.width * sc / 2) * 2; cv.height = Math.round(src.height * sc / 2) * 2;
  const stream = cv.captureStream(30);
  const chunks = [];
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 });
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    if (PL?.recCancel) return;
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    shareFile(blob, `${(PL?.t.name || 'маршрут').replace(/[^\p{L}\p{N} _-]/gu, '')}.${mime.includes('mp4') ? 'mp4' : 'webm'}`);
  };
  PL.rec = { rec, cv, g: cv.getContext('2d'), sc };
  PL.pm.on('render', drawRecFrame);
  $('#plRec').textContent = '⏺'; $('#plRec').classList.add('recording');
  toast('🎬 Запись — до конца маршрута');
  restart(); rec.start(250);
}
function stopRec(cancel) {
  if (!PL?.rec) return;
  PL.pm.off('render', drawRecFrame);
  PL.recCancel = cancel;
  try { PL.rec.rec.stop(); } catch (e) { }
  PL.rec = null;
  const b = $('#plRec'); if (b) { b.textContent = '🎬'; b.classList.remove('recording'); }
  if (!cancel) toast('🎬 Видео готово');
}
function coverDraw(g, img, x, y, w, h, r) {  // фото «заполнением» в скруглённой рамке
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / k, sh = h / k;
  g.save(); roundRect(g, x, y, w, h, r); g.clip(); g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h); g.restore();
}
function drawRecFrame() {
  const R = PL?.rec; if (!R) return;
  const pm = PL.pm, { g, cv, sc } = R, src = pm.getCanvas(), k = src.width / src.clientWidth * sc;
  g.drawImage(src, 0, 0, cv.width, cv.height);
  g.save(); g.scale(k, k);
  const l = PL.legs[PL.leg], pos = PL.vpos || l.coords[0], size = vehSize(PL.leg);
  if (pos) {
    const p = pm.project(pos);
    g.save(); g.translate(p.x, p.y);
    if (PL.is3d) { const S = Vehicle3D.size * size, fr = Vehicle3D.frame(l.mode, PL.head, PL.alt || 0); if (fr) { g.rotate(fr.rest * D2R); g.drawImage(fr.img, -S / 2, -S / 2, S, S); } }
    else { const ic = ICON[l.mode], img = getIcon(l.mode); if (img.complete) { if (l.mode === 'plane') g.rotate((PL.head - ic.rot) * D2R); else g.scale(PL.face * ic.face, 1); g.drawImage(img, -ic.w * size / 2, -ic.h * size / 2, ic.w * size, ic.h * size); } }
    g.restore();
  }
  PL.markers.forEach(mk => {
    if (!mk.el.classList.contains('seen') && !mk.el.classList.contains('next')) return;
    const p = pm.project([mk.s.lon, mk.s.lat]);
    g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = ROUTE_COLOR; g.stroke();
    g.font = '700 12px -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif';
    // как на экране: длинное название — в две строки, у края сдвигаем внутрь
    const words = mk.s.n.split(' '), lines = [''];
    words.forEach(w => { const s = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (g.measureText(s).width > 132 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = s; });
    const tw = Math.max(...lines.map(s => g.measureText(s).width)), pop = mk.el.classList.contains('pop'), h = 8 + 15 * lines.length;
    const W = pm.getCanvas().clientWidth, cx = Math.min(Math.max(p.x, tw / 2 + 17), W - tw / 2 - 17);
    g.fillStyle = pop ? ROUTE_COLOR : 'rgba(14,18,30,.85)'; roundRect(g, cx - tw / 2 - 9, p.y + 9, tw + 18, h, 11); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((s, k) => g.fillText(s, cx, p.y + 9 + 4 + 7.5 + 15 * k));
    const ph = mk.el.classList.contains('thumb') && mkPhoto(mk);
    if (ph && ph.img?.complete) { g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6; g.fillStyle = '#fff'; roundRect(g, p.x - 19, p.y - 50, 38, 38, 7); g.fill(); g.restore(); coverDraw(g, ph.img, p.x - 17, p.y - 48, 34, 34, 5); }
  });
  const pop = PL.hold > 0 && mkPhoto(PL.markers.find(m => m.idx.includes(PL.holdIdx)));
  if (pop && pop.img?.complete) {  // окошко с фото по центру
    const W = src.clientWidth, H = src.clientHeight, w = pop.tall ? Math.min(W - 90, 290) : Math.min(W - 40, 350), h = pop.tall ? w * 4 / 3 : w * 0.75, x = (W - w) / 2, y = H * 0.44 - (h + 44) / 2;
    const a = Math.min(1, (PHOTO_HOLD - PL.hold) / 0.3, PL.hold / 0.3);
    g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26; g.fillStyle = pop.bg; roundRect(g, x - 7, y - 7, w + 14, h + 50, 20); g.fill(); g.restore();
    g.save(); g.globalAlpha = a; coverDraw(g, pop.img, x, y, w, h, 14);
    g.fillStyle = '#fff'; g.font = '700 16px -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(PL.t.stops[PL.holdIdx].n, W / 2, y + h + 21, w); g.restore();
  }
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'top';
  g.font = '800 24px -apple-system, "SF Pro Display", Helvetica, Arial, sans-serif'; g.fillText(PL.t.name || 'Маршрут', 20, 50);
  const st = PL.t.stops, cap = PL.phase === 'end' ? `🏁 ${fmtKm(tripKm(PL.t))}` : `${MODES[l.mode].e} ${st[PL.leg].n} → ${st[PL.leg + 1].n}`;
  g.font = '600 15px -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif'; g.globalAlpha = 0.9; g.fillText(cap, 20, 82);
  g.restore();
}

/* поправка маршрута по Иордании: сначала Мадаба, потом гора Нево */
(function fixNebo() {
  let ch = false;
  (S.trips || []).forEach(t => {
    for (let i = 1; i < t.stops.length - 1; i++) {
      if (t.stops[i].n.startsWith('Гора Нево') && t.stops[i + 1].n.startsWith('Мадаба')) {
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


/* подпись к Мадабе: мозаичная карта Святой земли (VI век) — один раз, только если точка называется просто «Мадаба» */
(function nameMadaba() {
  if (S.settings.madabaName) return;
  (S.trips || []).forEach(t => t.stops.forEach(s => { if (s.n === 'Мадаба') s.n = 'Мадаба — мозаичная карта VI века'; }));
  S.settings.madabaName = 1; save();
})();
