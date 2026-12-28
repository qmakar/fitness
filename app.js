'use strict';
/* Фитнес — личный трекер тренировок. Все данные хранятся только на этом устройстве (localStorage). */

const STORE = 'fitapp.v1';
const ACCENTS = [['orange', 'Рыжий', '#ff7a2f'], ['lime', 'Лайм', '#b8f53a'], ['blue', 'Синий', '#3d8bff'], ['red', 'Красный', '#ff3b4e'], ['violet', 'Фиолет', '#9b6bff'], ['teal', 'Бирюза', '#22d3c5'], ['gold', 'Золото', '#e8b84a'], ['white', 'Белый', '#f2f2f4']];
function getAccent() { try { return localStorage.getItem('fitapp.accent') || 'orange'; } catch (e) { return 'orange'; } }
function applyAccent(a) { if (a === 'orange') delete document.documentElement.dataset.accent; else document.documentElement.dataset.accent = a; }
const accentColor = () => (ACCENTS.find((x) => x[0] === getAccent()) || ACCENTS[0])[2];
applyAccent(getAccent());

const $app = document.getElementById('app');

/* ================= utils ================= */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const num = (v) => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v).replace(/\s/g, '').replace(',', '.').replace(/[−–—]/g, '-');
  if (s === '') return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
};
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const fmt = (n, d = 1) => {
  if (n === null || n === undefined || n === '' || !isFinite(n)) return '—';
  const p = Math.pow(10, d);
  return String(Math.round(n * p) / p).replace('.', ',');
};
const fmtInt = (n) => (n === null || n === undefined || !isFinite(n) ? '—' : Math.round(n).toLocaleString('ru-RU'));
const fmtPct = (x, d = 1) => (x === null || x === undefined || !isFinite(x) ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x * 100), d) + '%');
const fmtSigned = (n, d = 1) => (n === null || n === undefined || !isFinite(n) ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), d));
const inVal = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));

const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => isoOf(new Date());
const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); };
const dayNum = (iso) => Math.round(Date.UTC(...iso.split('-').map((x, i) => (i === 1 ? x - 1 : +x))) / 864e5);
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
function fmtDate(iso, withWd = false) {
  if (!iso) return '';
  const d = parseISO(iso);
  const y = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
  return (withWd ? WD[d.getDay()] + ', ' : '') + d.getDate() + ' ' + MON[d.getMonth()] + y;
}
function daysAgoText(iso) {
  const n = dayNum(todayISO()) - dayNum(iso);
  if (n === 0) return 'сегодня';
  if (n === 1) return 'вчера';
  if (n < 0) return 'в будущем';
  return n + ' ' + plural(n, 'день', 'дня', 'дней') + ' назад';
}
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
function excelSerialToISO(v) {
  const ms = Math.round(v) * 864e5 + Date.UTC(1899, 11, 30);
  return new Date(ms).toISOString().slice(0, 10);
}
const isoToSerial = (iso) => dayNum(iso) - Math.round(Date.UTC(1899, 11, 30) / 864e5);
function anyToISO(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v > 20000 && v < 80000 ? excelSerialToISO(v) : null;
  if (v instanceof Date) return isoOf(v);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return null;
}

function toast(msg, ms = 2200) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

function ask(title, text, buttons) {
  return new Promise((res) => {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}<div class="btns">${buttons
      .map((b, i) => `<button class="btn block ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`)
      .join('')}</div></div>`;
    back.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) { back.remove(); res(buttons[+b.dataset.i].value); }
      else if (e.target === back) { back.remove(); res(null); }
    });
    document.body.appendChild(back);
  });
}
const confirmBox = (title, text, okLabel = 'Да', danger = false) =>
  ask(title, text, [{ label: okLabel, value: true, cls: danger ? 'danger' : 'primary' }, { label: 'Отмена', value: false, cls: 'ghost' }]);

function formModal(title, fields, values = {}, okLabel = 'Сохранить', extraButtons = []) {
  return new Promise((res) => {
    const back = document.createElement('div');
    back.className = 'modal-back';
    const f = fields
      .map((fd) => {
        const v = values[fd.key] ?? '';
        let input;
        if (fd.type === 'select') {
          input = `<select class="inp" name="${fd.key}">${fd.options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
        } else if (fd.type === 'textarea') {
          input = `<textarea class="inp" name="${fd.key}" placeholder="${esc(fd.ph || '')}">${esc(v)}</textarea>`;
        } else {
          input = `<input class="inp" style="text-align:left" name="${fd.key}" value="${esc(fd.type === 'num' ? inVal(v) : v)}" placeholder="${esc(fd.ph || '')}" ${fd.type === 'num' ? 'inputmode="decimal"' : ''} ${fd.type === 'url' ? 'inputmode="url" autocapitalize="off"' : ''}>`;
        }
        return `<div class="fg full"><label>${esc(fd.label)}</label>${input}</div>`;
      })
      .join('');
    back.innerHTML = `<div class="modal"><h2>${esc(title)}</h2><form class="form-grid" onsubmit="return false">${f}</form>
      <div class="btns"><button class="btn block primary" data-ok>${esc(okLabel)}</button>${extraButtons.map((b, i) => `<button class="btn block ${b.cls || ''}" data-x="${i}">${esc(b.label)}</button>`).join('')}<button class="btn block ghost" data-cancel>Отмена</button></div></div>`;
    back.addEventListener('click', (e) => {
      if (e.target.closest('[data-ok]')) {
        const out = {};
        fields.forEach((fd) => {
          const el = back.querySelector(`[name="${fd.key}"]`);
          out[fd.key] = fd.type === 'num' ? num(el.value) : el.value.trim();
        });
        back.remove();
        res(out);
      } else if (e.target.closest('[data-x]')) {
        back.remove();
        res({ __action: extraButtons[+e.target.closest('[data-x]').dataset.x].value });
      } else if (e.target.closest('[data-cancel]') || e.target === back) {
        back.remove();
        res(null);
      }
    });
    document.body.appendChild(back);
    const first = back.querySelector('input');
    if (first && !values[fields[0].key]) setTimeout(() => first.focus(), 250);
  });
}

/* ================= state ================= */
function defaultGoals() {
  return { height: null, weight: null, age: null, fat: null, act: 1.1, tef: 1.1, perWeek: 3, trainMin: 90, kcalChange: -10, proteinPerLbm: 2.3, fatPerKg: 0.9, targetFat: 10, sleepGoal: 7, stepsGoal: 8000, goalText: '' };
}
function emptyState() {
  return { v: 1, exercises: {}, workouts: [], pool: [], rounds: [], sessions: [], diary: {}, measures: [], caliper: [], goals: defaultGoals(), draft: null, skip: {}, seq: 0, updated: null };
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && s.v) { const st = Object.assign(emptyState(), s); st.goals = Object.assign(defaultGoals(), s.goals || {}); return st; }
  } catch (e) { /* ignore */ }
  return emptyState();
}
let S = load();
let _hist = null;
/* история целей: какая норма действовала в какой день */
function snapGoals() {
  const o = goalsCalc();
  if (!o.kcal && !o.protein) return;
  const rec = { date: todayISO(), kcal: o.kcal, kcalTrain: o.kcalTrain, kcalRest: o.kcalRest, protein: o.protein, sleepGoal: num(S.goals.sleepGoal) || 7, stepsGoal: num(S.goals.stepsGoal) || 8000 };
  S.goalHist = S.goalHist || [];
  const last = S.goalHist[S.goalHist.length - 1];
  const same = last && ['kcal', 'kcalTrain', 'kcalRest', 'protein', 'sleepGoal', 'stepsGoal'].every((k) => last[k] === rec[k]);
  if (same) return;
  if (last && last.date === rec.date) S.goalHist[S.goalHist.length - 1] = rec; else S.goalHist.push(rec);
}
function targetFor(iso) {
  const h = S.goalHist || [];
  if (!h.length) return null;
  let t = h[0];
  for (const x of h) if (x.date <= iso) t = x;
  return t;
}
function save() {
  _hist = null;
  try { snapGoals(); } catch (e) { /* ignore */ }
  S.updated = new Date().toISOString();
  try { localStorage.setItem(STORE, JSON.stringify(S)); }
  catch (e) { toast('Не удалось сохранить: ' + e.message, 4000); }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ================= domain ================= */
const EX = (id) => S.exercises[id];
const WK = (id) => S.workouts.find((w) => w.id === id);
const RD = (id) => S.rounds.find((r) => r.id === id);
const curRound = () => S.rounds[S.rounds.length - 1] || null;
const roundLabel = (r) => (!r ? '' : `Цикл ${r.cycle} · ${r.week != null ? 'неделя ' + r.week : 'доп.'}`);
const roundShort = (r) => (!r ? '' : r.week != null ? `Ц${r.cycle} · н${r.week}` : `Ц${r.cycle} · доп`);
const roundHeader = (r) => `Цикл ${r.cycle}\n${r.week != null ? 'нед. ' + r.week : '·'}`;
const workoutName = (wid) => (wid ? (WK(wid) || { name: 'Удалённая' }).name : 'Доп. упражнения');
const nextSeq = () => { S.seq = Math.max(S.seq || 0, ...S.sessions.map((s) => s.seq || 0)) + 1; return S.seq; };
function whenText(s) {
  if (s.date) return fmtDate(s.date);
  return roundShort(RD(s.roundId));
}
function nextWeekNo(cycle) {
  let m = 0;
  for (const r of S.rounds) if (r.cycle === cycle && r.week != null) m = Math.max(m, r.week);
  return m + 1;
}
function roundSessions(roundId) { return S.sessions.filter((s) => s.roundId === roundId); }
function roundDone(round) {
  const m = new Map();
  if (round) for (const s of roundSessions(round.id)) if (s.workoutId && !m.has(s.workoutId)) m.set(s.workoutId, s);
  return m;
}
function lastSessionOf(wid) {
  let b = null;
  for (const s of S.sessions) if (s.workoutId === wid && (!b || s.seq > b.seq)) b = s;
  return b;
}

/* --- notation: "50-10/10/10", "40-12~50-10/10", "20/15/15" --- */
function fmtW(w) { return String(r2(w)); }
function fmtSets(sets) {
  if (!sets || !sets.length) return '';
  let out = '', cur;
  sets.forEach((s, i) => {
    const w = s.w == null ? null : s.w;
    const part = (w != null ? fmtW(w) + '-' : '') + (s.r ?? '');
    if (i === 0) { out = part; cur = w; }
    else if (w !== cur) { out += '~' + part; cur = w; }
    else out += '/' + (s.r ?? '');
  });
  return out;
}
function parseW(a) {
  const t = String(a).replace(/[^\d.+]/g, '');
  if (!t) return null;
  if (t.includes('+')) {
    const parts = t.split('+').map(Number);
    if (parts.some((x) => !isFinite(x))) return null;
    return parts.reduce((x, y) => x + y, 0);
  }
  const n = Number(t);
  return isFinite(n) && t !== '' ? n : null;
}
function parseNotation(raw, mode) {
  let s = String(raw ?? '').trim();
  if (!s) return { sets: [], ok: false };
  s = s.replace(/,/g, '.').replace(/\?/g, '').replace(/\([^)]*\)/g, '').replace(/[—–]/g, '-').replace(/\s*~\s*/g, '~').trim();
  s = s.replace(/^[^\d]+/, '');
  const tail = s.match(/^([\d.\-\/~+\s]+?)[\s-]*[A-Za-zА-Яа-яЁё!].*$/);
  if (tail && /\d-\d/.test(tail[1])) s = tail[1].trim();
  s = s.replace(/\s+(?=\d+(\.\d+)?-)/g, '~').trim();
  if (!s || /^[-\s]*$/.test(s)) return { sets: [], ok: false };
  const anyDash = s.includes('-');
  const groups = s.split('~').map((g) => g.trim()).filter(Boolean);
  const sets = [];
  let ok = true, curW = null;
  if (!anyDash && groups.length === 1 && mode !== 'reps' && !s.includes('/')) return { sets: [], ok: false };
  groups.forEach((g, gi) => {
    const toks = g.split('/').map((t) => t.trim()).filter((t) => t !== '');
    toks.forEach((t, ti) => {
      if (t.includes('-')) {
        const i = t.indexOf('-');
        const w = parseW(t.slice(0, i));
        const rs = t.slice(i + 1).trim();
        if (w === null) { ok = false; return; }
        curW = w;
        if (rs === '') return;
        const r = /^\d+(\.\d+)?$/.test(rs) ? Number(rs) : null;
        if (r === null) { ok = false; return; }
        sets.push({ w: curW, r });
      } else {
        if (!/^\d+(\.\d+)?$/.test(t)) { ok = false; return; }
        const n = Number(t);
        if (ti === 0 && gi > 0 && anyDash) { curW = n; return; }
        if (ti === 0 && gi === 0 && groups.length > 1 && !anyDash) { curW = mode === 'reps' ? null : n; if (mode !== 'reps') return; }
        sets.push({ w: curW, r: n });
      }
    });
  });
  const clean = sets.filter((x) => x.r > 0);
  if (!clean.length) ok = false;
  return { sets: ok ? clean : [], ok };
}

function e1rm(sets) { let m = 0; for (const s of sets || []) if (s.w > 0 && s.r > 0) m = Math.max(m, s.w * (1 + s.r / 30)); return m; }
const totalReps = (sets) => (sets || []).reduce((a, s) => a + (s.r > 0 ? s.r : 0), 0);
const volume = (sets) => (sets || []).reduce((a, s) => a + (s.w > 0 && s.r > 0 ? s.w * s.r : 0), 0);
/* гравитрон: в поле пишется противовес, рабочий вес = свой вес − противовес (меньше противовес — лучше) */
const isAssist = (ex) => !!ex && ex.mode === 'assist';
function bwNow() { const a = autoWeight(); return a ? a.v : num(S.goals && S.goals.weight) || null; }
function effSets(ex, ss) {
  if (!isAssist(ex) || !ss) return ss;
  const b = bwNow() || 80;
  return ss.map((x) => ({ ...x, w: Math.max(0, Math.round((b - (x.w || 0)) * 10) / 10) }));
}
function assistHint(it, ex, j, ph) {
  const b = bwNow();
  const typed = num(it.sets[j].w);
  const cw = typed != null ? typed : ph && ph.w != null ? ph.w : 0;
  if (!b) return `<span class="faint">впиши свой вес в Дневнике — тогда посчитаю рабочий вес</span>`;
  const eff = Math.max(0, Math.round((b - cw) * 10) / 10);
  return `<span class="${typed != null ? '' : 'faint'}">${cw > 0 ? `свой вес ${inVal(b)} − противовес ${inVal(cw)} = <b>${inVal(eff)} кг</b>` : `без противовеса: <b>${inVal(b)} кг</b> — свой вес 💪`}</span>`;
}
const setHint = (it, ex, j, ph) => (barOf(ex) ? barHint(it, ex, j, ph) : isAssist(ex) ? assistHint(it, ex, j, ph) : '');
function metricOf(ex, sets) {
  if (isAssist(ex)) sets = effSets(ex, sets);
  if (!sets || !sets.length) return null;
  if (ex && ex.mode === 'reps') { const t = totalReps(sets); return t || null; }
  // объём: сумма «вес × повторы» по всем подходам — +1 повтор в любом подходе уже прогресс
  const v = volume(sets);
  if (v) return r1(v);
  const t = totalReps(sets);
  return t || null;
}
/* Сравнение с прошлым разом, как в таблице: что изменилось словами + сила по всем подходам и объём */
/* Эпли по всем подходам: сумма вес × (1 + повторы ÷ 30) по каждому подходу */
const epleyAll = (ss) => (ss || []).reduce((a, x) => a + (x.w > 0 && x.r > 0 ? x.w * (1 + x.r / 30) : 0), 0);
function cmpSets(ex, prev, cur) {
  if (!prev || !prev.length || !cur || !cur.length) return null;
  const reps = ex && ex.mode === 'reps';
  const asst = isAssist(ex), rawP = prev, rawC = cur;
  if (asst) { prev = effSets(ex, prev); cur = effSets(ex, cur); }
  const maxW = (ss) => Math.max(0, ...ss.map((x) => x.w || 0));
  const dW = r2(maxW(cur) - maxW(prev)), dR = totalReps(cur) - totalReps(prev), dS = cur.length - prev.length;
  const sg = (n) => (n > 0 ? '+' : '−');
  const parts = [];
  if (asst) { const mx = (ss) => Math.max(0, ...ss.map((x) => x.w || 0)); const dc = r2(mx(rawC) - mx(rawP)); if (dc) parts.push(`${sg(dc)}${fmt(Math.abs(dc), 2)} кг противовеса`); }
  else if (!reps && dW) parts.push(`${sg(dW)}${fmt(Math.abs(dW), 2)} кг`);
  if (dS) parts.push(`${sg(dS)}${Math.abs(dS)} ${plural(Math.abs(dS), 'подход', 'подхода', 'подходов')}`);
  if (dR) parts.push(`${sg(dR)}${Math.abs(dR)} ${plural(Math.abs(dR), 'повтор', 'повтора', 'повторов')}`);
  const vol = reps ? (totalReps(prev) ? totalReps(cur) / totalReps(prev) - 1 : null) : (volume(prev) ? volume(cur) / volume(prev) - 1 : null);
  const str = reps ? null : (epleyAll(prev) ? epleyAll(cur) / epleyAll(prev) - 1 : null);
  const best = reps ? null : (e1rm(prev) ? e1rm(cur) / e1rm(prev) - 1 : null);
  const sgn = (x) => (x == null || Math.abs(x) <= 0.0005 ? 0 : x > 0 ? 1 : -1);
  const sv = sgn(vol), ss = sgn(str);
  const mixed = sv && ss && sv !== ss; // например, вес больше, а повторов меньше
  const dir = mixed ? 0 : sv || ss;
  return { txt: parts.join(', ') || 'как в прошлый раз', dir, vol, str, best, mixed };
}
function cmpChip(c) {
  if (!c) return '';
  return `<span class="chip ${c.dir > 0 ? 'good' : c.dir < 0 ? 'bad' : ''}">${c.mixed ? '↕' : c.dir > 0 ? '▲' : c.dir < 0 ? '▼' : '='} ${esc(c.txt)}</span>`;
}
const pctTxt = (x) => (x == null ? '—' : (x > 0.0005 ? '+' : x < -0.0005 ? '−' : '') + fmt(Math.abs(x * 100), 1) + '%');
function cmpDetail(c) {
  if (!c) return '';
  return c.str == null ? `повторов всего ${pctTxt(c.vol)}` : `сила по всем подходам ${pctTxt(c.str)} · объём ${pctTxt(c.vol)}`;
}
/* Большой процент + словами + формулы на твоих цифрах */
const nf = (n) => fmt(n, n % 1 ? 1 : 0);
function setsExpr(ss, kind) {
  return ss.map((x) => kind === 'vol' ? `${nf(x.w || 0)}×${x.r}` : `${x.r}`).join(' + ');
}
function bestOf(ss) { let b = null, m = 0; for (const x of ss) if (x.w > 0 && x.r > 0) { const v = x.w * (1 + x.r / 30); if (v > m) { m = v; b = x; } } return b; }
function formulaHTML(ex, prev, cur) {
  if (!prev || !cur || !prev.length || !cur.length) return '';
  const asstNote = isAssist(ex) ? `<div class="fsub" style="margin-bottom:6px">Гравитрон: вес в формулах — рабочий, свой вес ${inVal(bwNow() || 80)} − противовес.</div>` : '';
  prev = effSets(ex, prev); cur = effSets(ex, cur);
  const reps = ex && ex.mode === 'reps';
  let h = '<details class="formula"><summary>ⓘ Как считается</summary>' + asstNote;
  if (reps) {
    const a = totalReps(prev), b = totalReps(cur);
    h += `<div class="fblk"><div class="fh">Повторы за тренировку</div><div class="fm">было: ${setsExpr(prev)} = <b>${a}</b></div><div class="fm">стало: ${setsExpr(cur)} = <b>${b}</b></div><div class="fm">${b} ÷ ${a} − 1 = <b>${pctTxt(a ? b / a - 1 : null)}</b></div></div>`;
  } else {
    const a = volume(prev), b = volume(cur);
    h += `<div class="fblk"><div class="fh">Объём — всё, что поднял за упражнение</div><div class="fsub">Σ вес × повторы по всем подходам</div>
      <div class="fm">было: ${setsExpr(prev, 'vol')} = <b>${fmtInt(a)} кг</b></div><div class="fm">стало: ${setsExpr(cur, 'vol')} = <b>${fmtInt(b)} кг</b></div>
      <div class="fm">${fmtInt(b)} ÷ ${fmtInt(a)} − 1 = <b>${pctTxt(a ? b / a - 1 : null)}</b></div></div>`;
    const ea0 = epleyAll(prev), eb0 = epleyAll(cur);
    if (ea0 && eb0) {
      const ex2 = (ss) => ss.filter((x) => x.w > 0 && x.r > 0).map((x) => `${nf(x.w)}×(1+${x.r}÷30)`).join(' + ');
      const each = (ss) => ss.filter((x) => x.w > 0 && x.r > 0).map((x) => fmt(x.w * (1 + x.r / 30), 1)).join(' + ');
      h += `<div class="fblk"><div class="fh">Сила по всем подходам — Эпли для каждого подхода</div><div class="fsub">Σ вес × (1 + повторы ÷ 30): считается каждый подход, лишний подход и повтор в любом подходе — тоже прогресс</div>
        <div class="fm">было: ${ex2(prev)}</div><div class="fm">&nbsp;&nbsp;= ${each(prev)} = <b>${fmt(ea0, 1)}</b></div>
        <div class="fm">стало: ${ex2(cur)}</div><div class="fm">&nbsp;&nbsp;= ${each(cur)} = <b>${fmt(eb0, 1)}</b></div>
        <div class="fm">${fmt(eb0, 1)} ÷ ${fmt(ea0, 1)} − 1 = <b>${pctTxt(eb0 / ea0 - 1)}</b></div></div>`;
    }
  }
  return h + '</details>';
}
function bigPct(ex, c) {
  if (!c) return '';
  const v = c.vol;
  const cls = v > 0.0005 ? 'up' : v < -0.0005 ? 'down' : 'faint';
  return `<div class="bigpct ${cls}">${v > 0.0005 ? '▲' : v < -0.0005 ? '▼' : '='} ${pctTxt(v)}<small>${ex && ex.mode === 'reps' ? 'повторов' : 'объём'} к прошлому</small></div>`;
}
const metricUnit = (ex) => (ex && ex.mode === 'reps' ? 'повт.' : 'кг');
function bestSet(ex, sets) {
  if (!sets || !sets.length) return '';
  if (ex && ex.mode === 'reps') { const m = Math.max(...sets.map((s) => s.r || 0)); return m + ' повт.'; }
  let b = null, bm = 0;
  for (const s of sets) if (s.w > 0 && s.r > 0) { const m = s.w * (1 + s.r / 30); if (m > bm) { bm = m; b = s; } }
  return b ? `${fmt(b.w, 2)} × ${b.r}` : '';
}
const entryText = (e) => (e.raw ? e.raw : fmtSets(e.sets));
const entryHasData = (e) => (e.sets && e.sets.length) || (e.raw && e.raw.trim());

function histIndex() {
  if (_hist) return _hist;
  const map = {};
  const ss = [...S.sessions].sort((a, b) => a.seq - b.seq);
  for (const s of ss) for (const e of s.entries) if (entryHasData(e)) (map[e.exId] = map[e.exId] || []).push({ s, e });
  _hist = map;
  return map;
}
const historyOf = (exId) => histIndex()[exId] || [];

function exStats(exId) {
  const ex = EX(exId);
  const h = historyOf(exId).map((x) => ({ ...x, m: metricOf(ex, x.e.sets) }));
  const withM = h.filter((x) => x.m != null);
  const st = { count: h.length, first: h[0], last: h[h.length - 1], prev: h[h.length - 2], series: withM };
  if (withM.length) {
    st.start = withM[0].m;
    st.now = withM[withM.length - 1].m;
    st.fromStart = withM.length > 1 ? st.now / st.start - 1 : null;
    st.toPrev = withM.length > 1 ? st.now / withM[withM.length - 2].m - 1 : null;
    const N = 4;
    const base = withM[Math.max(0, withM.length - 1 - N)];
    st.overN = withM.length > 1 ? st.now / base.m - 1 : null;
    st.trend = withM.slice(-6).map((x, i, a) => (i === 0 ? null : x.m > a[i - 1].m * 1.0001 ? 1 : x.m < a[i - 1].m * 0.9999 ? -1 : 0)).slice(1);
    let best = null;
    for (const x of withM) if (!best || x.m > best.m) best = x;
    st.best = best;
    st.status = withM.length < 2 ? 'Мало данных' : st.overN >= 0.025 ? 'Растёт' : st.overN <= -0.025 ? 'Падает' : 'Стоит';
  } else st.status = h.length ? 'Без цифр' : 'Нет записей';
  return st;
}
const trendHTML = (t) => (t || []).map((x) => (x === 1 ? '<span class="up">▲</span>' : x === -1 ? '<span class="down">▼</span>' : '<span class="faint">•</span>')).join('');
function deltaChip(x) {
  if (x === null || x === undefined || !isFinite(x)) return '';
  if (Math.abs(x) < 0.0005) return '<span class="chip">= 0%</span>';
  return `<span class="chip ${x > 0 ? 'good' : 'bad'}">${x > 0 ? '▲' : '▼'} ${fmtPct(x)}</span>`;
}

/* --- goals / diary math --- */
/* вес для расчётов: среднее за 7 дней на последний день, когда вес записан в дневнике */
function autoWeight() {
  const last = Object.keys(S.diary).filter((d) => num(S.diary[d].weight) > 0 && d <= todayISO()).sort().pop();
  if (!last) return null;
  const v = avg7(last);
  return v ? { v: r1(v), date: last } : null;
}
function goalsCalc() {
  const g = S.goals;
  const aw = g.weightAuto !== false ? autoWeight() : null;
  const w = aw ? aw.v : num(g.weight), h = num(g.height), age = num(g.age), fat = num(g.fat);
  const o = {};
  if (w != null && fat != null) o.lbm = r1(w * (1 - fat / 100));
  if (o.lbm != null) o.bmr = Math.round(370 + 21.6 * o.lbm);
  if (w != null && h != null && age != null) o.bmrMs = Math.round(10 * w + 6.25 * h - 5 * age + 5);
  if (o.bmr != null) {
    o.rest = Math.round(o.bmr * g.act * g.tef);
    o.train = Math.round((o.bmr * g.act + 0.07 * g.trainMin * w) * g.tef);
    o.maint = Math.round((g.perWeek * o.train + (7 - g.perWeek) * o.rest) / 7);
    const k = 1 + (g.kcalChange || 0) / 100;
    o.kcal = Math.round(o.maint * k);
    o.kcalTrain = Math.round(o.train * k);
    o.kcalRest = Math.round(o.rest * k);
    o.protein = Math.round(o.lbm * g.proteinPerLbm);
    o.fatG = Math.round(Math.max(w * g.fatPerKg, (o.kcal * 0.2) / 9));
    o.carbs = Math.round((o.kcal - o.protein * 4 - o.fatG * 9) / 4);
    o.deficit = o.maint - o.kcal;
    o.fatMonth = o.deficit > 0 ? r1((o.deficit * 30) / 7700) : null;
    o.toLose = Math.max(0, r1(w - o.lbm / (1 - (g.targetFat || 0) / 100)));
    o.months = o.deficit > 0 && o.toLose > 0 ? r1(o.toLose / o.fatMonth) : null;
    o.refeed = Math.round(o.lbm * 6);
  }
  const wk = weeksTable();
  const recent = wk.filter((x) => x.maint != null && dayNum(x.start) >= dayNum(todayISO()) - 63);
  o.maintReal = recent.length ? Math.round(recent.reduce((a, x) => a + x.maint, 0) / recent.length) : null;
  const all = wk.filter((x) => x.maint != null);
  o.maintAll = all.length ? Math.round(all.reduce((a, x) => a + x.maint, 0) / all.length) : null;
  return o;
}
function avg7(iso) {
  let s = 0, n = 0;
  for (let i = 0; i < 7; i++) { const d = S.diary[addDays(iso, -i)]; if (d && num(d.weight) > 0) { s += num(d.weight); n++; } }
  return n ? r2(s / n) : null;
}
function mondayOf(iso) { const d = parseISO(iso); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return isoOf(d); }
function weeksTable() {
  const days = Object.keys(S.diary).sort();
  if (!days.length) return [];
  const byWeek = new Map();
  for (const iso of days) { const m = mondayOf(iso); if (!byWeek.has(m)) byWeek.set(m, []); byWeek.get(m).push(S.diary[iso]); }
  const out = [];
  let prev = null;
  for (const start of [...byWeek.keys()].sort()) {
    const arr = byWeek.get(start);
    const vals = (k) => arr.map((d) => num(d[k])).filter((x) => x != null && x > 0);
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const ws = vals('weight'), kc = vals('kcal'), pr = vals('protein'), sl = vals('sleep'), st = vals('steps');
    const row = {
      start, end: addDays(start, 6), wDays: ws.length, weight: ws.length ? r2(avg(ws)) : null,
      min: ws.length ? Math.min(...ws) : null, max: ws.length ? Math.max(...ws) : null,
      foodDays: kc.length, kcal: kc.length ? Math.round(avg(kc)) : null, protein: pr.length ? r1(avg(pr)) : null,
      sleep: sl.length ? r2(avg(sl)) : null, trainings: Math.max(vals('trainMin').length, S.sessions.filter((x) => x.workoutId && x.date && mondayOf(x.date) === start).length), steps: st.length ? Math.round(avg(st)) : null,
    };
    const isPrevWeek = prev && dayNum(start) - dayNum(prev.start) === 7;
    row.dW = isPrevWeek && prev.weight != null && row.weight != null ? r2(row.weight - prev.weight) : null;
    row.dWPct = row.dW != null ? row.dW / prev.weight : null;
    row.maint = row.dW != null && row.foodDays >= 4 ? Math.round(row.kcal - (row.dW * 7700) / 7) : null;
    out.push(row);
    prev = row;
  }
  return out;
}
const MFIELDS = [
  ['la', 'Левая рука'], ['ra', 'Правая рука'], ['chest', 'Грудь'], ['waist', 'Талия'], ['waistT', 'Талия напряжённая'],
  ['belly', 'Живот (по пупку)'], ['pelvis', 'Таз'], ['thigh', 'Бедро'], ['calf', 'Голень'], ['neck', 'Шея'], ['weight', 'Вес'],
];
function measureCalc(m) {
  const h = num(S.goals.height);
  const o = {};
  if (m.weight && h) o.bmi = r1(m.weight / Math.pow(h / 100, 2));
  if (m.belly && m.neck && m.belly > m.neck && h) o.fat = r1(495 / (1.0324 - 0.19077 * Math.log10(m.belly - m.neck) + 0.15456 * Math.log10(h)) - 450);
  if (m.weight && o.fat != null) o.lbm = r1(m.weight * (1 - o.fat / 100));
  return o;
}
const CFIELDS = [['navel', 'Пупок', /^пупок/], ['iliac', 'Подвздошная кость', /^подвздош/], ['thighC', 'Середина бедра', /^середина бедра/], ['calfC', 'Икра', /^икра/]];
const calSum = (m) => CFIELDS.reduce((a, [k]) => a + (num(m[k]) || 0), 0);
const MUSCLES = [
  ['Грудь', 10, 20, /груд/i], ['Спина (верх)', 6, 12, /спина \(верх\)|трапец/i], ['Спина', 10, 20, /спин/i], ['Плечи', 10, 20, /дельт|плеч/i],
  ['Бицепс', 10, 20, /бицепс/i], ['Трицепс', 10, 20, /трицепс/i], ['Ягодицы', 10, 20, /ягодиц/i], ['Квадрицепс', 10, 20, /квадри/i],
  ['Задняя поверхность бедра', 10, 20, /задняя поверхность|бицепс бедра/i], ['Икры', 6, 12, /икр/i], ['Пресс', 6, 12, /пресс/i],
];
function muscleVolumeActual() {
  const from = addDays(todayISO(), -6), tot = {};
  let n = 0;
  for (const s of S.sessions) {
    if (!s.date || s.date < from || s.date > todayISO()) continue;
    n++;
    for (const e of s.entries) {
      const ex = EX(e.exId); if (!ex || !ex.muscle) continue;
      const g = MUSCLES.find((m) => m[3].test(ex.muscle)); if (!g) continue;
      const k = (e.sets || []).filter((x) => x.r > 0).length || (e.raw ? num(ex.sets) || 0 : 0);
      tot[g[0]] = (tot[g[0]] || 0) + k;
    }
  }
  return { n, from, tot };
}
function muscleVolume() {
  const tot = {};
  for (const w of S.workouts) for (const id of w.exIds) {
    const ex = EX(id); if (!ex || !ex.muscle) continue;
    const g = MUSCLES.find((m) => m[3].test(ex.muscle));
    if (g) tot[g[0]] = (tot[g[0]] || 0) + (num(ex.sets) || 0);
  }
  const k = S.workouts.length ? (num(S.goals.perWeek) || 3) / S.workouts.length : 0;
  return MUSCLES.map(([name, lo, hi]) => { const v = Math.round((tot[name] || 0) * k); return { name, v, lo, hi, st: v < lo ? 'мало' : v > hi ? 'много' : 'в норме' }; });
}

/* ================= картинки упражнений и иконки ================= */
const IMG_LIST = (typeof EXIMG !== 'undefined' ? EXIMG : []).filter((r, i, a) => a.findIndex((x) => x[1] === r[1]) === i);
function imgRule(ex) {
  if (!ex || typeof EXIMG === 'undefined') return null;
  if (ex.img === 'none') return null;
  if (ex.img) return IMG_LIST.find((r) => r[1] === ex.img) || null;
  const n = String(ex.name || '').toLowerCase();
  return EXIMG.find((r) => r[0].test(n)) || null;
}
/* ---- хранилище своих фото (IndexedDB: много места, не мешает данным) ---- */
const IDB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('fitapp-img', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('img');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction('img', mode);
      const q = fn(t.objectStore('img'));
      t.oncomplete = () => res(q && q.result);
      t.onerror = () => rej(t.error);
    });
  };
  return { get: (k) => run('readonly', (s) => s.get(k)), set: (k, v) => run('readwrite', (s) => s.put(v, k)), del: (k) => run('readwrite', (s) => s.delete(k)) };
})();
const IMGC = {};
function hydrateImgs(root = document) {
  root.querySelectorAll('img[data-idb]').forEach((img) => {
    const k = img.dataset.idb;
    if (IMGC[k]) { img.src = IMGC[k]; return; }
    IDB.get(k).then((v) => { if (v) { IMGC[k] = v; img.src = v; } else { const p = img.closest('.pics,.hero-art'); if (p) p.remove(); } }).catch(() => {});
  });
}
async function fileToDataURL(f, max = 900) {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.84);
  } finally { URL.revokeObjectURL(url); }
}
const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
const imgMode = () => LS.get('fitapp.imgmode', 'photo');
const heroKeys = () => { try { return JSON.parse(LS.get('fitapp.heroKeys', '[]')); } catch (e) { return []; } };
const setHeroKeys = (a) => LS.set('fitapp.heroKeys', JSON.stringify(a));
// перенос старого единственного фото в галерею
(async () => {
  const old = LS.get('fitapp.photo', '');
  if (!old) return;
  try { const k = 'hero:' + uid(); await IDB.set(k, old); setHeroKeys([...heroKeys(), k]); localStorage.removeItem('fitapp.photo'); render(true); } catch (e) { /* ignore */ }
})();

/* Две фазы движения: свои фото → фото людей → рисунок (по настройке) */
function picSrc(r) {
  if (r[3] && imgMode() === 'draw') return { draw: true, a: `ek-img/${r[3]}-1.webp`, b: `ek-img/${r[3]}-2.webp` };
  const p = encodeURIComponent(r[1]);
  return r[4] === 'swap' ? { draw: false, a: `ex-img/${p}/1.jpg`, b: `ex-img/${p}/0.jpg` } : { draw: false, a: `ex-img/${p}/0.jpg`, b: `ex-img/${p}/1.jpg` };
}
function picsHTML(ex, size = '') {
  if (ex && ex.ownImg) {
    const n = ex.ownImg === 1 ? 1 : 2;
    return `<div class="pics ${size} photo own ${n === 1 ? 'one' : ''}" data-act="pics" data-id="${esc(ex.id)}">${[1, 2].slice(0, n).map((i) => `<span class="pic"><img data-idb="ex:${esc(ex.id)}:${i}" alt="Фото ${i}">${n > 1 ? `<i>${i}</i>` : ''}</span>`).join('')}</div>`;
  }
  const r = imgRule(ex);
  if (!r) return '';
  const s = picSrc(r);
  return `<div class="pics ${size} ${s.draw ? '' : 'photo'}" data-act="pics" data-id="${esc(ex.id)}"><span class="pic"><img src="${s.a}" alt="Фаза 1" loading="lazy"><i>1</i></span><span class="pic"><img src="${s.b}" alt="Фаза 2" loading="lazy"><i>2</i></span></div>`;
}
document.addEventListener('error', (e) => { if (e.target && e.target.tagName === 'IMG' && !e.target.dataset.idb) { const p = e.target.closest('.pics'); if (p) p.remove(); } }, true);
const exKeys = (ex) => (typeof BODY !== 'undefined' ? BODY.keysFor(ex) : []);
const bodySVG = (keys, side, cls, zoom) => (typeof BODY !== 'undefined' ? BODY.svg(keys, side, cls, zoom) : '');
const thumbHTML = (ex, cls = '') => `<div class="thumb ${cls}">${bodySVG(exKeys(ex), 'auto', '', true)}</div>`;
function workoutKeys(w) { const s = new Set(); for (const id of w.exIds) if (EX(id)) exKeys(EX(id)).forEach((k) => s.add(k)); return [...s]; }
const MUSCLE_RU = { chest: 'грудь', lats: 'широчайшие', traps: 'трапеции', delts: 'дельты', deltF: 'передние дельты', deltM: 'средние дельты', deltR: 'задние дельты', biceps: 'бицепс', triceps: 'трицепс', forearm: 'предплечья', abs: 'пресс', obliques: 'косые', glutes: 'ягодицы', quads: 'квадрицепс', hams: 'бицепс бедра', adductors: 'приводящие', calves: 'икры', lowerback: 'поясница' };
const IC = {
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-7"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
  ruler: '<path d="M4 16.5 16.5 4l3.5 3.5L7.5 20z"/><path d="M8 12.5l1.8 1.8M11 9.5l1.8 1.8M14 6.5l1.8 1.8"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  layers: '<path d="M12 3 2.5 8 12 13l9.5-5z"/><path d="M2.5 12.5 12 17.5l9.5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.2-4.6.2 1.6 1 2.6 2 3 0-3.2-.6-5.6.8-8.4z"/>',
};
const icon = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
/* свои мотивирующие фото: по очереди на разных вкладках, меняются каждый день */
let heroSlot = 0;
function heroArt(keys, side = 'auto') {
  const hk = heroKeys();
  if (hk.length) {
    const k = hk[(dayNum(todayISO()) + heroSlot++) % hk.length];
    return `<div class="hero-art photo">${IMGC[k] ? `<img src="${IMGC[k]}" alt="">` : `<img data-idb="${esc(k)}" alt="">`}</div>`;
  }
  return `<div class="hero-art">${bodySVG(keys, side, 'hero-body')}</div>`;
}
function miniHero(eyebrow, title, val, sub, keys, side = 'front') {
  return `<section class="hero compact">${heroArt(keys, side)}<div class="hero-in"><div class="eyebrow">${esc(eyebrow)}</div>
    ${title ? `<h2 class="display">${esc(title)}</h2>` : ''}${val ? `<div class="bigval">${val}</div>` : ''}<div class="hsub" style="margin-bottom:0">${sub}</div></div></section>`;
}

/* ================= charts ================= */
const CHARTS = {};
let chartN = 0;
function lineChart(cfg) {
  cfg.series.forEach((s) => { s.points = s.points.filter((p) => p.y != null && isFinite(p.y)); });
  const all = cfg.series.flatMap((s) => s.points);
  if (all.length < 2) return '<div class="faint small" style="padding:8px 0">Для графика нужно хотя бы две записи</div>';
  const id = 'c' + ++chartN;
  const W = 340, H = cfg.height || 170, P = { l: 38, r: 12, t: 12, b: 22 };
  let xmin = Math.min(...all.map((p) => p.x)), xmax = Math.max(...all.map((p) => p.x));
  if (xmax === xmin) xmax = xmin + 1;
  let ymin = Math.min(...all.map((p) => p.y)), ymax = Math.max(...all.map((p) => p.y));
  const pad = (ymax - ymin) * 0.1 || Math.abs(ymax) * 0.05 || 1;
  const raw = (ymax - ymin + 2 * pad) / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((v) => v >= raw);
  const nonNeg = ymin >= 0;
  ymin = Math.floor((ymin - pad) / step) * step; ymax = Math.ceil((ymax + pad) / step) * step;
  if (nonNeg && ymin < 0) ymin = 0;
  const dec = step < 1 ? (step < 0.1 ? 2 : 1) : 0;
  const sx = (x) => P.l + ((x - xmin) / (xmax - xmin)) * (W - P.l - P.r);
  const sy = (y) => P.t + (1 - (y - ymin) / (ymax - ymin)) * (H - P.t - P.b);
  const yf = (v) => fmt(v, dec);
  let g = '';
  for (let v = ymin; v <= ymax + step / 2; v += step) {
    const y = sy(v);
    g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}" stroke="#26262c" stroke-width="1"/><text x="${P.l - 6}" y="${y + 3.5}" fill="#6e6e76" font-size="10" text-anchor="end">${esc(yf(v))}</text>`;
  }
  const xf = cfg.xfmt || ((x) => x);
  g += `<text x="${P.l}" y="${H - 5}" fill="#6e6e76" font-size="10">${esc(xf(xmin))}</text><text x="${W - P.r}" y="${H - 5}" fill="#6e6e76" font-size="10" text-anchor="end">${esc(xf(xmax))}</text>`;
  const order = [...cfg.series].sort((a, b) => (b.dashed ? 1 : 0) - (a.dashed ? 1 : 0));
  for (const s of order) {
    const both = s.dots && s.line !== false;
    if (s.dots && !both) for (const p of s.points) g += `<circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="2.2" fill="${p.c || s.color}" opacity="${p.c ? '.9' : '.55'}"/>`;
    if (s.line !== false && s.points.length > 1) {
      const d = s.step
        ? s.points.map((p, i) => (i ? `H${sx(p.x).toFixed(1)} V${sy(p.y).toFixed(1)}` : `M${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`)).join(' ')
        : s.points.map((p, i) => (i ? 'L' : 'M') + sx(p.x).toFixed(1) + ' ' + sy(p.y).toFixed(1)).join(' ');
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.dashed ? 1.6 : both ? 1.6 : 2}" ${s.dashed ? 'stroke-dasharray="5 4" opacity=".85"' : both ? 'opacity=".8"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
      if (!s.dashed && !both) {
        const lp = s.points[s.points.length - 1];
        g += `<circle cx="${sx(lp.x)}" cy="${sy(lp.y)}" r="4" fill="${s.color}" stroke="#17171b" stroke-width="2"/>`;
      }
    }
    if (both) for (const p of s.points) g += `<circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="2.8" fill="${p.c || s.color}" stroke="#15161a" stroke-width="1"/>`;
  }
  g += `<line class="xh" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}" stroke="#8a8a94" stroke-width="1" visibility="hidden"/><g class="hl"></g>`;
  CHARTS[id] = { cfg, sx, sy, W, H, P };
  const legend = cfg.series.length > 1
    ? `<div class="legend">${cfg.series.map((s) => `<span><span class="key ${s.line === false ? 'dot' : ''}" style="background:${s.color}"></span>${esc(s.name)}</span>`).join('')}</div>`
    : '';
  return `${legend}<div class="chart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.title || 'График')}">${g}</svg><div class="tip"></div></div>`;
}
function bindCharts() {
  document.querySelectorAll('.chart[data-chart]').forEach((el) => {
    const c = CHARTS[el.dataset.chart];
    if (!c) return;
    const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), xh = svg.querySelector('.xh'), hl = svg.querySelector('.hl');
    const xs = [...new Set(c.cfg.series.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b);
    let hideT;
    const show = (ev) => {
      clearTimeout(hideT);
      const rect = svg.getBoundingClientRect();
      const vx = ((ev.clientX - rect.left) / rect.width) * c.W;
      let best = xs[0], bd = Infinity;
      for (const x of xs) { const d = Math.abs(c.sx(x) - vx); if (d < bd) { bd = d; best = x; } }
      const px = c.sx(best);
      xh.setAttribute('x1', px); xh.setAttribute('x2', px); xh.setAttribute('visibility', 'visible');
      let rows = '', dots = '', label = '';
      for (const s of c.cfg.series) {
        let p = s.points.find((q) => q.x === best);
        if (!p) continue;
        label = p.label || label;
        rows += `<div><span class="key" style="background:${s.color}"></span><b>${esc((s.fmt || c.cfg.yfmt || ((v) => fmt(v, 1)))(p.y))}</b> <span class="faint">${esc(s.name)}</span></div>`;
        dots += `<circle cx="${px}" cy="${c.sy(p.y)}" r="4.5" fill="${s.color}" stroke="#17171b" stroke-width="2"/>`;
      }
      hl.innerHTML = dots;
      tip.innerHTML = `<div class="faint">${esc(label || (c.cfg.xfmt ? c.cfg.xfmt(best) : best))}</div>${rows}`;
      tip.style.display = 'block';
      const left = (px / c.W) * rect.width;
      tip.style.left = Math.min(Math.max(left, 70), rect.width - 70) + 'px';
      tip.style.top = '-8px';
    };
    const hide = () => { hideT = setTimeout(() => { tip.style.display = 'none'; xh.setAttribute('visibility', 'hidden'); hl.innerHTML = ''; }, 1600); };
    el.addEventListener('pointermove', show);
    el.addEventListener('pointerdown', show);
    el.addEventListener('pointerleave', hide);
    el.addEventListener('pointerup', hide);
  });
}

/* ================= navigation ================= */
const UI = { tab: 'train', stack: [], diaryDays: 30, showAllRounds: false, editWorkout: false, cmpA: null, cmpB: null };
function go(screen) { UI.stack.push({ ...screen, scroll: window.scrollY }); render(); window.scrollTo(0, 0); }
function back() { const s = UI.stack.pop(); UI.editWorkout = false; render(); if (s) window.scrollTo(0, s.scroll || 0); }
function setTab(t) { UI.tab = t; UI.stack = []; UI.editWorkout = false; render(); window.scrollTo(0, 0); }

const TABS_DEF = [
  ['train', 'dumbbell', 'Тренировки'], ['progress', 'chart', 'Прогресс'], ['diary', 'cal', 'Дневник'], ['measures', 'ruler', 'Замеры'], ['goals', 'target', 'Цели'],
];
function render(keepScroll = false) {
  const y = window.scrollY;
  chartN = 0;
  for (const k in CHARTS) delete CHARTS[k];
  const scr = UI.stack[UI.stack.length - 1];
  heroSlot = TABS_DEF.findIndex((t) => t[0] === UI.tab);
  const v = scr ? SCREENS[scr.type](scr) : TABS[UI.tab]();
  const gear = `<button class="icon-btn" data-act="settings" aria-label="Настройки">${icon('gear')}</button>`;
  const title = v.titleHTML || esc(v.title);
  $app.innerHTML = `<header class="topbar">${scr ? '<button class="back" data-act="back">‹ Назад</button>' : ''}<h1>${title}</h1>${v.actions ?? (scr ? '' : gear)}</header>
  <main>${v.body}</main>
  <nav class="tabbar">${TABS_DEF.map(([k, i, l]) => `<button class="${UI.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${icon(i)}${l}</button>`).join('')}</nav>`;
  bindCharts();
  hydrateImgs($app);
  initSortable($app);
  if (keepScroll) window.scrollTo(0, y);
}

/* ================= перетаскивание (порядок упражнений) ================= */
function initSortable(root = document) {
  root.querySelectorAll('[data-sort]').forEach((list) => {
    list.querySelectorAll('.drag').forEach((h) => h.addEventListener('pointerdown', (e) => startDrag(e, list, h)));
  });
}
function startDrag(e, list, handle) {
  const row = handle.closest('[data-sort-idx]');
  if (!row) return;
  e.preventDefault();
  const rows = [...list.querySelectorAll('[data-sort-idx]')];
  const from = rows.indexOf(row);
  const sy0 = window.scrollY, scroller = list.closest('.modal');
  const sc0 = scroller ? scroller.scrollTop : 0;
  const rects = rows.map((r) => { const b = r.getBoundingClientRect(); return { top: b.top + sy0 + (scroller ? sc0 : 0), h: b.height }; });
  const startY = e.clientY;
  let to = from, lastY = e.clientY, raf = 0;
  row.classList.add('dragging');
  try { handle.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  const off = () => (window.scrollY - sy0) + (scroller ? scroller.scrollTop - sc0 : 0);
  const update = () => {
    const dy = lastY - startY + off();
    row.style.transform = `translateY(${dy}px)`;
    const center = rects[from].top + rects[from].h / 2 + dy;
    to = rects.filter((r, k) => k !== from && r.top + r.h / 2 < center).length;
    rows.forEach((r, k) => {
      if (k === from) return;
      let t = 0;
      if (from < to && k > from && k <= to) t = -rects[from].h;
      if (from > to && k >= to && k < from) t = rects[from].h;
      r.style.transform = t ? `translateY(${t}px)` : '';
    });
  };
  const tick = () => {
    const edge = 90, vh = window.innerHeight;
    let v = 0;
    if (lastY < edge) v = -Math.ceil((edge - lastY) / 6);
    else if (lastY > vh - edge - 70) v = Math.ceil((lastY - (vh - edge - 70)) / 6);
    if (v) { if (scroller) scroller.scrollTop += v; else window.scrollBy(0, v); update(); }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  const move = (ev) => { lastY = ev.clientY; update(); };
  const up = () => {
    cancelAnimationFrame(raf);
    handle.removeEventListener('pointermove', move);
    handle.removeEventListener('pointerup', up);
    handle.removeEventListener('pointercancel', up);
    rows.forEach((r) => { r.style.transform = ''; r.classList.remove('dragging'); });
    if (to !== from) onReorder(list.dataset.sort, from, to, list);
  };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', up);
  handle.addEventListener('pointercancel', up);
}
function moveItem(arr, from, to) { const [x] = arr.splice(from, 1); arr.splice(to, 0, x); }
function onReorder(key, from, to, list) {
  if (key.startsWith('w:')) { const w = WK(key.slice(2)); if (w) { moveItem(w.exIds, from, to); save(); render(true); } }
  else if (key === 'log' && S.draft) {
    moveItem(S.draft.items, from, to);
    // и навсегда в программе: упражнения тренировки занимают те же места, но в новом порядке
    const w = WK(S.draft.workoutId);
    if (w) {
      const inDraft = S.draft.items.map((x) => x.exId).filter((id) => w.exIds.includes(id));
      const slots = w.exIds.map((id, k) => (inDraft.includes(id) ? k : -1)).filter((k) => k >= 0);
      slots.forEach((k, n) => { w.exIds[k] = inDraft[n]; });
    }
    save();
    const m = list.closest('.modal-back'); if (m) { m.querySelector('.sortbox').innerHTML = logOrderList(); initSortable(m); }
    render(true);
  }
}
function logOrderList() {
  return S.draft.items.map((it, i) => { const ex = EX(it.exId) || { name: '?' }; const n = it.sets.filter((x) => num(x.r) > 0).length;
    return `<div class="exrow" data-sort-idx="${i}"><div class="drag" aria-label="Перетащить">⠿</div><span class="exnum ${itemState(it)}">${itemState(it) === 'done' ? '✓' : i + 1}</span>${thumbHTML(ex, 'sm')}<div class="grow"><div class="t" style="font-size:16px">${esc(ex.name)}</div><div class="s">${n ? 'записано подходов: ' + n : 'ещё не делал'}</div></div></div>`; }).join('');
}

/* ================= TABS ================= */
const TABS = {};
const SCREENS = {};

/* ----- Тренировки ----- */
function nextWorkout() {
  const r = curRound();
  const done = roundDone(r);
  const notDone = S.workouts.filter((w) => !done.has(w.id));
  const pool = notDone.length ? notDone : S.workouts;
  return pool.slice().sort((a, b) => ((lastSessionOf(a.id) || { seq: -1 }).seq - (lastSessionOf(b.id) || { seq: -1 }).seq))[0];
}
function workoutSets(w, skip) { return w.exIds.filter((id) => EX(id) && !(skip && skip.has(id))).reduce((a, id) => a + (num(EX(id).sets) || 3), 0); }
function workoutMinutes(w) {
  // 1) по твоим записанным тренировкам этой программы
  const ds = S.sessions.filter((s) => s.workoutId === w.id && s.duration).map((s) => s.duration).slice(-5);
  if (ds.length) return Math.round(ds.reduce((a, b) => a + b, 0) / ds.length / 5) * 5;
  // 2) по дневнику: сколько обычно длится тренировка, с поправкой на число подходов в этой
  const today = todayISO();
  const mins = Object.keys(S.diary).filter((d) => dayNum(d) >= dayNum(today) - 120).map((d) => num(S.diary[d].trainMin)).filter((v) => v > 0);
  const base = mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : num(S.goals.trainMin) || 90;
  const avgSets = S.workouts.length ? S.workouts.reduce((a, x) => a + workoutSets(x), 0) / S.workouts.length : workoutSets(w);
  return Math.max(20, Math.round((base * (avgSets ? workoutSets(w) / avgSets : 1)) / 5) * 5);
}
TABS.train = () => {
  const today = new Date();
  const titleHTML = `${icon('cal')}${today.getDate()} ${['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'][today.getMonth()]}`;
  if (!S.workouts.length) return { title: 'Тренировки', titleHTML, body: welcomeHTML() };
  const r = curRound();
  const done = roundDone(r);
  const nDone = S.workouts.filter((w) => done.has(w.id)).length;
  const next = nextWorkout();
  let h = '';
  if (S.draft) {
    const d = S.draft;
    const doneSets = d.items.reduce((a, it) => a + it.sets.filter((x) => num(x.r) > 0).length, 0);
    h += `<section class="hero">${heroArt(workoutKeys(WK(d.workoutId) || { exIds: d.items.map((x) => x.exId) }))}<div class="hero-in"><div class="eyebrow">${d.pausedAt ? 'Тренировка на паузе' : d.editingSessionId && !d.resume ? 'Редактирование' : 'Идёт тренировка'}</div>
      <h2 class="display">${esc(workoutName(d.workoutId))}</h2><div class="hstats"><span>${icon('layers')} записано ${doneSets} ${plural(doneSets, 'подход', 'подхода', 'подходов')}</span>${d.editingSessionId && !d.resume ? '' : `<span>${icon('clock')} ${elapsed(d)}</span>`}</div>
      <div class="hsub">Всё записанное сохранено. Продолжай с того же места.</div><button class="btn primary big" data-act="open-log">${icon('play', 'p')} Продолжить тренировку</button>
      <button class="btn ghost block" style="margin-top:8px" data-act="finish">✓ Завершить</button></div></section>`;
  } else if (next) {
    const todays = S.sessions.filter((x) => x.date === todayISO() && x.workoutId).sort((a, b) => b.seq - a.seq)[0];
    if (todays) h += `<div class="card"><div class="nextline"><div class="ib">✓</div><div class="grow"><div class="muted small">Сегодня завершена</div><div style="font-weight:750;font-size:18px">${esc(workoutName(todays.workoutId))}</div></div></div>
      <button class="btn block" style="margin-top:12px" data-act="edit-session" data-id="${todays.id}" data-resume="1">▶ Открыть и дописать</button></div>`;
    const skip = new Set(S.skip[next.id] || []);
    const exs = next.exIds.filter((id) => EX(id) && !skip.has(id));
    const main = EX(exs[0]);
    const allDone = nDone === S.workouts.length;
    h += `<section class="hero">${heroArt(workoutKeys(next))}<div class="hero-in"><div class="eyebrow">Ближайшая тренировка</div>
      <h2 class="display ${next.name.length > 9 ? 'long' : ''}">${esc(next.name)}</h2>
      <div class="hstats"><span>${icon('dumbbell')} ${exs.length} ${plural(exs.length, 'упражнение', 'упражнения', 'упражнений')}</span><span>${icon('layers')} ${workoutSets(next, skip)} ${plural(workoutSets(next, skip), 'подход', 'подхода', 'подходов')}</span><span>${icon('clock')} ~${workoutMinutes(next)} мин</span></div>
      <div class="hsub">${r ? esc(roundLabel(r)) : 'Первая неделя'}${allDone ? ' · круг закрыт, начнётся новая неделя' : ''}${main ? ` · главное — ${esc(main.name)}${main.sets ? ', ' + main.sets + '×' + esc(main.reps || '') : ''}` : ''}</div>
      <button class="btn primary big" data-act="start" data-id="${next.id}">${icon('play', 'p')} Начать тренировку</button>
      <button class="btn ghost block" style="margin-top:8px" data-act="open-workout" data-id="${next.id}">Посмотреть упражнения</button></div></section>`;
  }
  // неделя
  h += `<div class="card"><div class="nextline"><div class="ib">${icon('cal')}</div><div class="grow"><div class="muted small">${r ? esc(roundLabel(r)) : 'Неделя ещё не начата'}</div>
    <div style="font-weight:750;font-size:19px">${nDone === S.workouts.length ? 'Полный круг сделан ✓' : `Сделано ${nDone} из ${S.workouts.length}`}</div></div></div>
    <div class="week">${S.workouts.map((w, i) => { const s = done.get(w.id); return `<div class="wk ${s ? 'done' : next && next.id === w.id ? 'next' : ''}" data-act="open-workout" data-id="${w.id}">${s ? '✓' : esc(shortW(w, i))}<span class="s">${s ? (s.date ? esc(fmtDate(s.date)) : 'сделано') : next && next.id === w.id ? 'далее' : esc(shortW(w, i))}</span></div>`; }).join('')}</div>
    <div class="btn-row" style="margin-top:14px"><button class="btn sm" data-act="new-week">+ Новая неделя</button><button class="btn sm" data-act="new-cycle">+ Новый цикл</button></div></div>`;
  // все тренировки
  h += `<div class="section-title">Мои тренировки</div><div class="card tight">${S.workouts.map((w) => {
    const s = done.get(w.id);
    const last = lastSessionOf(w.id);
    const lastT = last ? (last.date ? `${fmtDate(last.date)} · ${daysAgoText(last.date)}` : roundShort(RD(last.roundId))) : 'ещё не делал';
    return `<div class="exrow" data-act="open-workout" data-id="${w.id}"><div class="thumb">${bodySVG(workoutKeys(w), 'auto')}</div>
      <div class="grow"><div class="row" style="gap:8px"><span class="t ellipsis">${esc(w.name)}</span>${next && next.id === w.id ? '<span class="chip main">далее</span>' : ''}</div>
      <div class="s">${s ? '<span class="up">✓ на этой неделе</span>' : 'на этой неделе ещё нет'} · ${w.exIds.length} упр.</div><div class="r2">Последний раз: ${esc(lastT)}</div></div><span class="chev">›</span></div>`;
  }).join('')}</div>
  <button class="btn sm ghost" data-act="add-workout">+ Добавить тренировку</button>`;
  // история
  const rounds = S.rounds.slice().reverse();
  const shown = UI.showAllRounds ? rounds : rounds.slice(0, 8);
  if (rounds.length) {
    h += `<div class="section-title">История по неделям</div><div class="card tight"><div class="grid-wrap"><table class="grid"><thead><tr><th>Неделя</th>${S.workouts.map((w, i) => `<th>${esc(shortW(w, i))}</th>`).join('')}</tr></thead><tbody>`;
    for (const rd of shown) {
      const dn = roundDone(rd);
      const full = S.workouts.every((w) => dn.has(w.id));
      h += `<tr class="${rd === r ? 'cur' : ''}"><td><div style="font-weight:650">${esc(roundShort(rd))}</div><div class="tiny ${full ? 'up' : 'faint'}">${full ? 'полная' : dn.size + ' из ' + S.workouts.length}</div></td>${S.workouts.map((w) => {
        const s = dn.get(w.id);
        return `<td>${s ? `<span class="dot-ok" data-act="open-session" data-id="${s.id}">✓</span>` : '<span class="dot-no">·</span>'}</td>`;
      }).join('')}</tr>`;
    }
    h += `</tbody></table></div></div>`;
    if (rounds.length > 8) h += `<button class="btn sm ghost" data-act="toggle-rounds">${UI.showAllRounds ? 'Свернуть' : `Показать все (${rounds.length})`}</button>`;
  }
  return { title: 'Тренировки', titleHTML, body: h };
};
function shortW(w, i) {
  const m = w.name.match(/(\d+)/);
  if (m && /тренировк/i.test(w.name)) return 'Т' + m[1];
  if (i === undefined) return w.name;
  return w.name.length > 6 ? w.name.slice(0, 5) + '…' : w.name;
}
function welcomeHTML() {
  let framed = false;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  const standalone = framed || window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
  return `<section class="hero">${heroArt(['chest', 'abs', 'quads', 'deltF', 'biceps'])}<div class="hero-in"><div class="eyebrow">Дневник тренировок</div><h2 class="display">Привет!</h2>
  <div class="hsub">Все данные хранятся только на этом телефоне.</div></div></section>
  ${framed ? '<p class="small" style="color:var(--warn)">Это предпросмотр: можно загрузить таблицу и всё потыкать, но выгрузка файлов здесь не работает, и данные могут не сохраниться.</p>' : ''}
  <div class="card"><ol class="steps">
    ${standalone ? '' : '<li><b>Сначала</b> добавь приложение на экран «Домой»: в Safari нажми «Поделиться» → «На экран „Домой“» и открой его оттуда. Данные внутри иконки хранятся отдельно от Safari.</li>'}
    <li>Загрузи свою Excel-таблицу: перенесутся тренировки, история, дневник, замеры и цели.</li>
    <li>Или начни с нуля и добавь тренировки вручную.</li>
  </ol>
  <div class="btns" style="display:grid;gap:8px;margin-top:16px">
    <button class="btn primary big" data-act="import-xlsx">Загрузить из Excel</button>
    <button class="btn block" data-act="import-json">Восстановить из резервной копии</button>
    <button class="btn block ghost" data-act="add-workout">Начать с нуля</button>
  </div></div>`;
}

/* ----- Тренировка (просмотр / программа) ----- */
SCREENS.workout = (scr) => {
  const w = WK(scr.id);
  if (!w) return { title: 'Нет тренировки', body: '' };
  const r = curRound();
  const doneS = roundDone(r).get(w.id);
  const skip = new Set(S.skip[w.id] || []);
  const edit = UI.editWorkout;
  let h = '';
  if (!edit) {
    const isDraft = S.draft && S.draft.workoutId === w.id && !S.draft.editingSessionId;
    const n = w.exIds.filter((id) => EX(id) && !skip.has(id)).length;
    h += `<section class="hero compact">${heroArt(workoutKeys(w), 'both')}<div class="hero-in"><div class="eyebrow">${doneS ? 'Сделана на этой неделе' : esc(roundLabel(r) || 'Тренировка')}</div>
      <h2 class="display ${w.name.length > 9 ? 'long' : ''}">${esc(w.name)}</h2>
      <div class="hstats"><span>${icon('dumbbell')} ${n} упр.</span><span>${icon('layers')} ${workoutSets(w, skip)} подх.</span><span>${icon('clock')} ~${workoutMinutes(w)} мин</span></div>
      <div class="hsub">${doneS ? `✓ Уже сделана${doneS.date ? ' ' + esc(fmtDate(doneS.date)) : ''}. Можно сделать ещё раз.` : 'Сними галочку с упражнения, если сегодня его не делаешь.'}</div>
      <button class="btn primary big" data-act="${isDraft ? 'open-log' : 'start'}" data-id="${w.id}">${icon('play', 'p')} ${isDraft ? 'Продолжить' : 'Начать тренировку'}</button></div></section>`;
  }
  h += `<div class="row between" style="margin:22px 2px 12px"><div><div class="section-title" style="margin:0">План тренировки</div><div class="tiny faint" style="margin-top:4px">Потяни за ⠿, чтобы поменять порядок</div></div></div><div class="card tight" data-sort="w:${w.id}">`;
  w.exIds.forEach((id, i) => {
    const ex = EX(id); if (!ex) return;
    if (i === 0) h += `<div class="cap">Главное упражнение</div>`;
    if (i === 1) h += `<div class="cap">Вспомогательные</div>`;
    const st = exStats(id);
    const off = skip.has(id);
    const d = st.series.length > 1 ? st.toPrev : null;
    h += `<div class="exrow ${off && !edit ? 'off' : ''}" data-sort-idx="${i}">
      <div class="drag" aria-label="Перетащить">⠿</div>
      <div class="thumb" ${edit ? '' : `data-act="open-ex" data-id="${id}"`}>${bodySVG(exKeys(ex), 'auto', '', true)}</div>
      <div class="grow" ${edit ? '' : `data-act="open-ex" data-id="${id}"`}><div class="row" style="gap:8px;flex-wrap:wrap"><span class="t">${esc(ex.name)}</span>${i === 0 ? '<span class="chip main">главное</span>' : ''}${!edit && st.last && progSug(ex, st.last.e.sets) ? '<span class="chip good">⬆ пора +вес</span>' : ''}</div>
        <div class="s">${ex.sets ? ex.sets + ' ' + plural(ex.sets, 'подход', 'подхода', 'подходов') + ' × ' : ''}${esc(ex.reps || '')}</div>
        ${edit ? '' : `<div class="r2">${st.last ? `Последний: <b>${esc(entryText(st.last.e))}</b>` : 'Ещё не делал'}</div>${st.series.length > 1 ? `<div style="margin-top:5px">${cmpChip(cmpSets(ex, st.series[st.series.length - 2].e.sets, st.series[st.series.length - 1].e.sets))}</div>` : ''}`}</div>
      ${edit ? `<div class="row" style="gap:2px"><button class="icon-btn boxed" data-act="ex-up" data-w="${w.id}" data-i="${i}">↑</button><button class="icon-btn boxed" data-act="ex-down" data-w="${w.id}" data-i="${i}">↓</button><button class="icon-btn boxed" data-act="ex-edit" data-w="${w.id}" data-id="${id}">✎</button></div>`
        : `<button class="check ${off ? '' : 'on'}" data-act="toggle-skip" data-w="${w.id}" data-id="${id}" aria-label="Делать сегодня">✓</button>`}
    </div>`;
  });
  if (!w.exIds.length) h += '<div class="empty">Пока нет упражнений</div>';
  h += `</div>`;
  if (edit) {
    h += `<div class="btn-row"><button class="btn" data-act="ex-add" data-w="${w.id}">+ Упражнение</button><button class="btn" data-act="w-rename" data-w="${w.id}">Переименовать</button></div>
    <div class="spacer"></div><div class="btn-row"><button class="btn" data-act="w-move" data-w="${w.id}" data-dir="-1">↑ Выше</button><button class="btn" data-act="w-move" data-w="${w.id}" data-dir="1">↓ Ниже</button></div>
    <div class="spacer"></div><button class="btn block danger" data-act="w-delete" data-w="${w.id}">Удалить тренировку</button>
    <p class="tiny faint">История упражнений не удаляется: упражнения уходят в «Запас».</p>`;
  }
  return { title: w.name, body: h, actions: `<button class="btn sm ${edit ? 'primary' : ''}" data-act="toggle-edit">${edit ? 'Готово' : 'Изменить'}</button>` };
};

/* ----- Запись тренировки ----- */
function prevEntryFor(exId, beforeSeq) {
  const h = historyOf(exId).filter((x) => (beforeSeq == null || x.s.seq < beforeSeq) && (!S.draft || x.s.id !== S.draft.editingSessionId));
  return { last: h[h.length - 1], prev: h[h.length - 2] };
}
function itemSets(item, ex) {
  const out = [];
  let w = null;
  // серый вес (из прошлого раза) считается, если вес не вписан и выше в этом упражнении веса тоже нет
  let ls = [];
  if (ex.mode !== 'reps') {
    const editSeq = S.draft && S.draft.editingSessionId ? (S.sessions.find((x) => x.id === S.draft.editingSessionId) || {}).seq : null;
    const { last } = prevEntryFor(item.exId, editSeq);
    ls = last ? last.e.sets : [];
  }
  item.sets.forEach((s, j) => {
    const r = num(s.r);
    const ww0 = num(s.w), ww = ww0 != null && ex.mode !== 'reps' ? ww0 + barOf(ex) : ww0;
    if (ww != null) w = ww;
    let use = ex.mode === 'reps' ? (ww != null ? ww : null) : w;
    if (use == null && ex.mode !== 'reps') { const sg = progSug(ex, ls); if (sg) use = sg.w; else { const p = ls[j] || ls[ls.length - 1]; if (p && p.w != null) use = p.w; } }
    if (r != null && r > 0) out.push({ w: use, r });
  });
  return out;
}
/* починка уже сохранённых тренировок, где вес остался пустым (был только серым) */
/* цели подходов/повторов по науке (один раз, только если стоят старые значения) */
function fixTargets(st) {
  for (const ex of Object.values(st.exercises || {})) {
    const n = String(ex.name || '').toLowerCase(), r = String(ex.reps || '').replace(/\s/g, '').replace(/[–—]/g, '-');
    if (/икр/.test(n + ' ' + String(ex.muscle || '').toLowerCase()) && r === '7-9') ex.reps = '12-20';
    else if (/хаммер/.test(n) && r === '6-8') ex.reps = '8-12';
    else if (/жим гантел/.test(n) && /(под углом|наклон)/.test(n) && r === '8-10') ex.reps = '8-12';
    if (/бицепс(?! бедр)|трицепс/i.test(ex.muscle || '') && num(ex.sets) === 2) ex.sets = 3;
  }
}
function repairMissingWeights() {
  let fixed = 0;
  const ss = [...S.sessions].sort((a, b) => a.seq - b.seq);
  const lastBy = {};
  for (const sess of ss) for (const e of sess.entries) {
    const ex = EX(e.exId);
    // только тренировки, записанные в приложении (с датой и без исходной записи из таблицы)
    if (ex && ex.mode !== 'reps' && sess.date && !e.raw && e.sets && e.sets.some((x) => x.w == null && x.r > 0)) {
      const prev = lastBy[e.exId] || [];
      let w = null;
      e.sets.forEach((x, j) => {
        if (x.w != null) { w = x.w; return; }
        const p = w != null ? { w } : prev[j] || prev[prev.length - 1];
        if (p && p.w != null) { x.w = p.w; fixed++; }
      });
    }
    if (e.sets && e.sets.length) lastBy[e.exId] = e.sets;
  }
  return fixed;
}
SCREENS.log = () => {
  const d = S.draft;
  if (!d) { UI.stack.pop(); return TABS[UI.tab](); }
  const editSeq = d.editingSessionId ? (S.sessions.find((s) => s.id === d.editingSessionId) || {}).seq : null;
  const rd = d.roundId ? RD(d.roundId) : d.newRound;
  let h = `<div class="card"><div class="row between"><div class="grow"><div class="eyebrow">${esc(roundLabel(rd))}</div><h2 class="display" style="font-size:30px;margin-top:8px">${esc(workoutName(d.workoutId))}</h2></div>
    <label class="btn sm" style="position:relative">📅 ${d.date ? esc(fmtDate(d.date, true)) : 'без даты'}<input type="date" data-bind="draft-date" value="${d.date}" style="position:absolute;inset:0;opacity:0"></label></div>
    <button class="btn sm block" style="margin-top:12px" data-act="log-order">⇅ Поменять порядок упражнений</button></div>
    <div class="wprog" id="wprog">${wprogHTML(d)}</div>`;
  d.items.forEach((it, i) => {
    const ex = EX(it.exId); if (!ex) return;
    const { last, prev } = prevEntryFor(it.exId, editSeq);
    const reps = ex.mode === 'reps';
    const ls = last ? last.e.sets : [];
    const sug = progSug(ex, ls);
    const st0 = itemState(it);
    h += `<div class="log-ex ${st0}" id="it-${i}"><div class="head"><div class="row"><span class="exnum ${st0}" id="num-${i}" style="${numStyle(it)}">${st0 === 'done' ? '✓' : i + 1}</span>${thumbHTML(ex, 'sm')}<div class="grow"><div class="name">${esc(ex.name)}</div>
      <div class="small muted">${esc([(ex.sets ? ex.sets + ' × ' : '') + (ex.reps || ''), ex.muscle].filter(Boolean).join(' · '))}${ex.video ? ` · <a href="${esc(ex.video)}" target="_blank" rel="noopener">▶ видео</a>` : ''}</div></div>
      <button class="icon-btn boxed" data-act="item-menu" data-i="${i}">⋯</button></div>${picsHTML(ex, 'sm')}</div>
      ${sug && sug.assist ? `<div class="sug">⬆ <b>Пора −${esc(inVal(sug.inc))} кг противовеса.</b> В прошлый раз во всех подходах ${sug.hi}+ повторов. Попробуй противовес <b>${esc(inVal(sug.w))} кг × ${sug.lo}</b>${sug.w <= 0 ? ' — это уже свой вес!' : ''} — серым уже подставлено.</div>` : ''}
      ${sug && !sug.assist ? `<div class="sug">⬆ <b>Пора +${esc(inVal(sug.inc))} кг.</b> В прошлый раз во всех подходах ${sug.hi}+ повторов. Попробуй <b>${esc(inVal(sug.w))} кг × ${sug.lo}</b> и снова дорасти до ${sug.hi} — серым уже подставлено.</div>` : ''}
      <div class="goal" id="goal-${i}">${goalLine(it, ex, ls)}</div>
      ${it.raw && !it.sets.some((s) => s.r !== '') ? `<div class="small faint" style="padding:8px 14px 0">Запись из таблицы: <b>${esc(it.raw)}</b></div>` : ''}
      <div class="sets">${it.sets.map((s, j) => {
        const ph = setPH(it, j, ls, sug);
        const ok = num(s.r) > 0;
        return `<div class="set ${reps ? 'reps-only' : ''} ${ok ? 'ok' : ''}" id="set-${i}-${j}"><span class="n">${j + 1}</span>
          ${reps ? '' : `<input class="inp" inputmode="decimal" enterkeyhint="next" placeholder="${ph.w != null ? esc(inVal(toPl(ex, ph.w))) : barOf(ex) ? 'блины' : isAssist(ex) ? '0' : 'кг'}" value="${esc(s.w)}" data-bind="set" data-i="${i}" data-j="${j}" data-k="w"><span class="x">×</span>`}
          <input class="inp" inputmode="numeric" enterkeyhint="next" placeholder="${ph.r != null ? esc(ph.r) : 'повт'}" value="${esc(s.r)}" data-bind="set" data-i="${i}" data-j="${j}" data-k="r">
          <button class="okbtn" data-act="set-ok" data-i="${i}" data-j="${j}" aria-label="Подход сделан">✓</button></div>${barOf(ex) || isAssist(ex) ? `<div class="barhint" id="bh-${i}-${j}">${setHint(it, ex, j, ph)}</div>` : ''}`;
      }).join('')}</div>
      <div class="log-foot"><button class="btn sm" data-act="set-add" data-i="${i}">+ Подход</button>${it.sets.length > 1 ? `<button class="btn sm" data-act="set-del" data-i="${i}" data-j="${it.sets.length - 1}">− Подход</button>` : ''}${last && last.e.sets.length ? `<button class="btn sm" data-act="copy-last" data-i="${i}">↺ Как в прошлый раз</button>` : ''}</div>
      <div class="delta" id="delta-${i}">${deltaLine(it, ex, last)}</div></div>`;
  });
  h += `<button class="btn block" data-act="item-add">+ Добавить упражнение</button><div class="spacer"></div>
    <button class="btn block" data-act="pause">⏸ Поставить на паузу — допишу позже</button><div class="spacer"></div>
    <button class="btn good block" data-act="finish">✓ ${d.editingSessionId && !d.resume ? 'Сохранить изменения' : 'Завершить тренировку'}</button><div class="spacer"></div>
    <button class="btn block danger ghost" data-act="discard">${d.editingSessionId ? 'Отменить изменения' : 'Отменить тренировку'}</button>
    <p class="tiny faint" style="text-align:center">Всё, что вписано, сохраняется сразу — можно выйти из приложения и вернуться. Серые цифры — прошлый раз. Сделал так же — просто нажми ✓, подход запишется с этими цифрами. Отличалось — впиши только то, что изменилось.</p>`;
  const tm = d.editingSessionId && !d.resume ? '' : `<span class="timer" id="timer">${elapsed(d)}</span>`;
  return { title: d.editingSessionId && !d.resume ? 'Редактирование' : 'Тренировка', body: h, actions: `${tm}<button class="btn sm" data-act="pause">⏸ Пауза</button>` };
};
/* прогресс тренировки: упражнение сделано, когда записаны все его подходы */
function itemState(it) { const n = it.sets.filter((x) => num(x.r) > 0).length; return n === 0 ? '' : n >= it.sets.length ? 'done' : 'part'; }
function itemFrac(it) { return it.sets.length ? Math.min(1, it.sets.filter((x) => num(x.r) > 0).length / it.sets.length) : 0; }
/* цвет по доле сделанных подходов: 0 — серый, дальше всё ярче, все подходы — полный цвет */
const fracPct = (f) => Math.round(f >= 1 ? 100 : 8 + f * f * 72); // 1/3 → ~16%, 1/2 → ~26%, 2/3 → ~40%, всё → 100%
function fracStyle(it) {
  const f = itemFrac(it); if (!f) return '';
  const c = `color-mix(in srgb, var(--accent) ${fracPct(f)}%, #2c2d34)`;
  // заливка слева направо на долю подходов, яркость тоже растёт
  return f >= 1 ? 'background:var(--accent)' : `background:linear-gradient(to right, ${c} ${Math.round(f * 100)}%, #2c2d34 ${Math.round(f * 100)}%)`;
}
function numStyle(it) { const f = itemFrac(it); if (!f || f >= 1) return ''; const p = fracPct(f); return `background:color-mix(in srgb, var(--accent) ${p}%, var(--card-2));border-color:var(--accent);color:${p > 55 ? 'var(--accent-ink)' : 'var(--text)'}`; }
/* общий прогресс тренировки: среднее изменение объёма по упражнениям + тоннаж */
function sessCompare(pairs) {
  let n = 0, sum = 0, up = 0, down = 0, same = 0, tv = 0, pv = 0;
  for (const { ex, ref, cur } of pairs) {
    const c = cmpSets(ex, ref, cur); if (!c || c.vol == null || !isFinite(c.vol)) continue;
    n++; sum += c.vol;
    if (c.vol > 0.0005) up++; else if (c.vol < -0.0005) down++; else same++;
    if (ex.mode !== 'reps') { tv += volume(effSets(ex, cur)); pv += volume(effSets(ex, ref)); }
  }
  return { n, avg: n ? sum / n : null, up, down, same, tv, pv, ton: pv ? tv / pv - 1 : null };
}
function draftPairs(d) {
  const es = d.editingSessionId ? (S.sessions.find((x) => x.id === d.editingSessionId) || {}).seq : null;
  const out = [];
  for (const it of d.items) {
    const ex = EX(it.exId); if (!ex) continue;
    const cur = itemSets(it, ex); if (!cur.length) continue;
    const last = prevEntryFor(it.exId, es).last; if (!last) continue;
    const all = last.e.sets.filter((x) => x.r > 0); if (!all.length) continue;
    out.push({ ex, cur, ref: cur.length < all.length ? all.slice(0, cur.length) : last.e.sets });
  }
  return out;
}
const pctCls = (v) => (v > 0.0005 ? 'up' : v < -0.0005 ? 'down' : 'faint');
const pctArrow = (v) => (v > 0.0005 ? '▲' : v < -0.0005 ? '▼' : '=');
function totalBigHTML(t) {
  if (!t || !t.n) return '';
  return `<div class="card" style="margin:12px 0"><div class="row" style="gap:14px;align-items:center;flex-wrap:wrap">
    <div class="bigpct ${pctCls(t.avg)}">${pctArrow(t.avg)} ${pctTxt(t.avg)}<small>тренировка к прошлой</small></div>
    <div class="grow small"><div>▲ ${t.up} лучше · ▼ ${t.down} хуже · = ${t.same} так же</div>
    ${t.pv ? `<div class="tiny faint" style="margin-top:4px">тоннаж ${fmtInt(t.tv)} кг против ${fmtInt(t.pv)} (${fmtPct(t.ton)})</div>` : ''}
    <div class="tiny faint" style="margin-top:4px">среднее изменение объёма по ${t.n} ${plural(t.n, 'упражнению', 'упражнениям', 'упражнениям')}</div></div></div></div>`;
}
function wprogHTML(d) {
  const total = d.items.length, done = d.items.filter((it) => itemState(it) === 'done').length;
  const sets = d.items.reduce((a, it) => a + it.sets.length, 0), setsDone = d.items.reduce((a, it) => a + it.sets.filter((x) => num(x.r) > 0).length, 0);
  const nextI = d.items.findIndex((it) => itemState(it) !== 'done');
  return `<div class="row between"><b>Упражнений: ${done} из ${total}</b><span class="muted small">подходов ${setsDone}/${sets}</span></div>
    <div class="wbar">${d.items.map((it, i) => `<i style="${fracStyle(it)}" data-act="goto-item" data-i="${i}"></i>`).join('')}</div>
    ${(() => { const t = sessCompare(draftPairs(d)); return t.n ? `<div class="tiny" style="margin-top:6px">Тренировка к прошлой: <b class="${pctCls(t.avg)}">${pctArrow(t.avg)} ${pctTxt(t.avg)}</b> <span class="faint">· ▲${t.up} ▼${t.down}${t.same ? ' =' + t.same : ''} · на текущий момент</span></div>` : ''; })()}
    ${nextI >= 0 ? `<div class="tiny muted" data-act="goto-item" data-i="${nextI}" style="margin-top:6px">Дальше: <b>${nextI + 1}. ${esc((EX(d.items[nextI].exId) || {}).name || '')}</b> ›</div>` : '<div class="tiny up" style="margin-top:6px">✓ Все упражнения сделаны — можно завершать</div>'}`;
}
function refreshProgress(i) {
  const d = S.draft; if (!d) return;
  { const it = d.items[i], ex = it && EX(it.exId), g = document.getElementById('goal-' + i);
    if (g && ex) { const es = d.editingSessionId ? (S.sessions.find((x) => x.id === d.editingSessionId) || {}).seq : null; const l = prevEntryFor(it.exId, es).last; g.innerHTML = goalLine(it, ex, l ? l.e.sets : []); } }
  const w = document.getElementById('wprog'); if (w) w.innerHTML = wprogHTML(d);
  const it = d.items[i], st = itemState(it), card = document.getElementById('it-' + i), nb = document.getElementById('num-' + i);
  if (card) { card.classList.remove('done', 'part'); if (st) card.classList.add(st); }
  if (nb) { nb.className = 'exnum ' + st; nb.textContent = st === 'done' ? '✓' : String(+i + 1); nb.style.cssText = numStyle(it); }
}
/* время тренировки в дневник: сумма длительностей реальных тренировок за день */
function syncDiaryTrain(date) {
  if (!date) return;
  const mins = S.sessions.filter((x) => x.date === date && x.duration > 0).reduce((a, x) => a + x.duration, 0);
  if (mins > 0) { (S.diary[date] = S.diary[date] || {}).trainMin = mins; }
}
function parseRange(t) {
  const m = String(t || '').match(/(\d+)\s*[-–—]\s*(\d+)/);
  if (m) return { lo: +m[1], hi: +m[2] };
  const n = String(t || '').match(/\d+/);
  return n ? { lo: +n[0], hi: +n[0] } : null;
}
// двойная прогрессия: все подходы дошли до верха диапазона — пора прибавить вес
function progSug(ex, ls) {
  if (!ex || ex.mode === 'reps' || !ls || !ls.length) return null;
  const rg = parseRange(ex.reps); if (!rg || !rg.hi) return null;
  const sets = ls.filter((x) => x.r > 0 && x.w != null);
  const need = num(ex.sets) || 1;
  if (sets.length < need || sets.length !== ls.filter((x) => x.r > 0).length) return null;
  if (!sets.every((x) => x.r >= rg.hi)) return null;
  const base = Math.max(...sets.map((x) => x.w)); if (!(base > 0)) return null;
  if (isAssist(ex)) { const dec = Math.min(base, base >= 10 ? 5 : 2.5); return { base, inc: dec, w: Math.round((base - dec) * 10) / 10, lo: rg.lo, hi: rg.hi, assist: true }; }
  const inc = base >= 40 ? 2.5 : base >= 15 ? 2 : 1;
  return { base, inc, w: Math.round((base + inc) * 10) / 10, lo: rg.lo, hi: rg.hi };
}
// цель двойной прогрессии: верх диапазона во всех подходах → потом +вес
function goalLine(it, ex, ls) {
  if (!ex || ex.mode === 'reps') return '';
  const rg = parseRange(ex.reps); if (!rg || !rg.hi || rg.hi === rg.lo) return '';
  const need = num(ex.sets) || it.sets.length;
  const cur = itemSets(it, ex);
  const top = cur.filter((x) => x.r >= rg.hi).length;
  const base = Math.max(0, ...cur.map((x) => x.w || 0), ...(ls || []).map((x) => x.w || 0));
  if (isAssist(ex)) {
    const dec = Math.min(base, base >= 10 ? 5 : 2.5), cnt = cur.filter((x) => x.r >= rg.hi).length;
    if (!base) return `🎯 Свой вес! Цель: <b>${rg.hi}+</b> повторов во всех ${need} подходах · сейчас ${cnt} из ${need}`;
    if (cur.length >= need && cnt >= need) return `<span class="ok">✓ Все подходы на ${rg.hi}+ — в следующий раз приложение предложит −${inVal(dec)} кг противовеса</span>`;
    return `🎯 Цель: <b>${rg.hi}+</b> повторов во всех ${need} ${plural(need, 'подходе', 'подходах', 'подходах')}, потом −${inVal(dec)} кг противовеса · сейчас ${cnt} из ${need}`;
  }
  const inc = base >= 40 ? 2.5 : base >= 15 ? 2 : 1;
  if (cur.length >= need && top >= need) return `<span class="ok">✓ Все подходы на ${rg.hi}+ — в следующий раз приложение предложит +${inVal(inc)} кг</span>`;
  return `🎯 Цель: <b>${rg.hi}+</b> повторов во всех ${need} ${plural(need, 'подходе', 'подходах', 'подходах')}, потом +${inVal(inc)} кг · сейчас ${top} из ${need}`;
}
function setPH(it, j, ls, sug) {
  const ph = { ...(ls[j] || ls[ls.length - 1] || {}) };
  if (sug) { ph.w = sug.w; ph.r = sug.lo; }
  const typedW = wAbove(it, j);
  if (typedW != null) ph.w = typedW;
  // повторы: если в этом подходе пусто — берём из прошлого раза, иначе из подхода выше
  if (ph.r == null) for (let k = j - 1; k >= 0; k--) { const r = num(it.sets[k].r); if (r != null) { ph.r = r; break; } }
  return ph;
}
function wAbove(it, j) { const b = barOf(EX(it.exId)); for (let k = j - 1; k >= 0; k--) { const w = num(it.sets[k].w); if (w != null) return w + b; } return null; }
/* гриф: в поле пишутся только блины, а в историю идёт общий вес (гриф + блины) */
function barOf(ex) { return ex && ex.mode !== 'reps' ? num(ex.bar) || 0 : 0; }
const toPl = (ex, w) => (w == null ? null : Math.round((w - barOf(ex)) * 100) / 100);
function barHint(it, ex, j, ph) {
  const b = barOf(ex); if (!b) return '';
  const typed = num(it.sets[j].w);
  const pl = typed != null ? typed : ph && ph.w != null ? toPl(ex, ph.w) : null;
  if (pl == null) return `гриф ${inVal(b)} + блины`;
  const tot = Math.round((pl + b) * 100) / 100;
  return `<span class="${typed != null ? '' : 'faint'}">гриф ${inVal(b)} + блины ${inVal(pl)} = <b>${inVal(tot)} кг</b>${pl > 0 ? ` · по ${inVal(Math.round(pl / 2 * 100) / 100)} на сторону` : ''}</span>`;
}
function activeMs(d) { return (d.pausedAt || Date.now()) - d.startedAt - (d.pausedMs || 0); }
function elapsed(t) { const m = Math.floor((typeof t === 'object' ? activeMs(t) : Date.now() - t) / 60000); return m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин'; }
function deltaLine(it, ex, last) {
  const sets = itemSets(it, ex);
  if (!sets.length) return '';
  const m = metricOf(ex, sets);
  const pm = last ? metricOf(ex, last.e.sets) : null;
  const u = metricUnit(ex);
  if (m == null) return '';
  if (pm == null || !last || !last.e.sets.length) return `<span class="muted">${ex.mode === 'reps' ? 'Всего повторов' : 'Объём'}: <b>${fmt(m)}</b> ${u}</span>`;
  // на текущий момент: сравниваем со столькими же первыми подходами прошлого раза
  const lastAll = last.e.sets.filter((x) => x.r > 0);
  const part = sets.length < lastAll.length;
  const ref = part ? lastAll.slice(0, sets.length) : last.e.sets;
  const c = cmpSets(ex, ref, sets);
  const note = part ? `<div class="tiny faint" style="margin-top:4px">на текущий момент: ${sets.length} из ${lastAll.length} ${plural(lastAll.length, 'подхода', 'подходов', 'подходов')} против тех же подходов прошлого раза</div>` : '';
  return `<div class="row" style="gap:12px;align-items:center;flex-wrap:wrap">${bigPct(ex, c)}<div class="grow">${cmpChip(c)}<div class="tiny faint" style="margin-top:4px">${cmpDetail(c)}</div>${note}</div></div>${formulaHTML(ex, ref, sets)}`;
}
setInterval(() => { const t = document.getElementById('timer'); if (t && S.draft) t.textContent = elapsed(S.draft); }, 20000);

/* ----- Сессия (просмотр) ----- */
SCREENS.session = (scr) => {
  const s = S.sessions.find((x) => x.id === scr.id);
  if (!s) return { title: 'Тренировка', body: '<div class="empty">Не найдено</div>' };
  let h = `<div class="card"><div class="small muted">${esc(roundLabel(RD(s.roundId)))}</div><div style="font-weight:700;font-size:18px">${esc(workoutName(s.workoutId))}</div>
    <div class="muted small">${s.date ? esc(fmtDate(s.date, true)) : 'Дата не указана (из таблицы)'}${s.duration ? ' · ' + s.duration + ' мин' : ''}</div></div><div class="card tight">`;
  { const t = sessCompare(s.entries.map((e) => { const p = historyOf(e.exId).filter((x) => x.s.seq < s.seq).pop(); return p && EX(e.exId) ? { ex: EX(e.exId), ref: p.e.sets, cur: e.sets } : null; }).filter(Boolean));
    if (t.n) { const i = h.lastIndexOf('<div class="card tight">'); h = h.slice(0, i) + totalBigHTML(t) + h.slice(i); } }
  for (const e of s.entries) {
    const ex = EX(e.exId) || { name: '?' };
    const m = metricOf(ex, e.sets);
    h += `<div class="li" data-act="open-ex" data-id="${e.exId}"><div class="grow"><div class="t">${esc(ex.name)}</div><div class="s mono">${esc(entryText(e))}</div></div><div class="r small muted">${m != null ? fmt(m) + ' ' + metricUnit(ex) : ''}</div></div>`;
  }
  h += `</div><div class="btn-row"><button class="btn" data-act="edit-session" data-id="${s.id}">✎ Изменить</button><button class="btn danger" data-act="delete-session" data-id="${s.id}">Удалить</button></div>`;
  return { title: 'Тренировка', body: h };
};

/* ----- Прогресс ----- */
TABS.progress = () => {
  const groups = S.workouts.map((w) => ({ name: w.name, ids: w.exIds })).concat([{ name: 'Запас (не в программе)', ids: S.pool }]);
  let h = '';
  let any = false;
  for (const g of groups) {
    const rows = g.ids.map((id) => ({ id, ex: EX(id), st: exStats(id) })).filter((x) => x.ex && x.st.count);
    if (!rows.length) continue;
    any = true;
    h += `<div class="section-title">${esc(g.name)}</div><div class="card tight">`;
    for (const { id, ex, st } of rows) {
      const pc = st.series.length > 1 ? cmpSets(ex, st.series[st.series.length - 2].e.sets, st.series[st.series.length - 1].e.sets) : null;
      h += `<div class="li" data-act="open-ex" data-id="${id}" style="align-items:flex-start"><div class="grow"><div class="t ellipsis">${esc(ex.name)}</div>
        <div class="s">${st.count} ${plural(st.count, 'занятие', 'занятия', 'занятий')} · <span class="mono">${esc(entryText(st.last.e))}</span></div>
        ${pc ? `<div style="margin-top:6px">${cmpChip(pc)}</div>` : ''}</div>
        <div class="r" style="flex:none"><div class="trend">${trendHTML(st.trend)}</div><div class="tiny faint" style="margin-top:4px;white-space:nowrap">${st.series.length > 1 ? (ex.mode === 'reps' ? 'повт. ' : 'объём ') + pctTxt(st.toPrev) : esc(st.status)}</div></div></div>`;
    }
    h += `</div>`;
  }
  if (any) {
    const prog = S.workouts.flatMap((w) => w.exIds).map((id) => ({ ex: EX(id), st: exStats(id) })).filter((x) => x.ex && x.st.series.length > 1);
    const grow = prog.filter((x) => x.st.toPrev > 0.0005);
    const keys = [...new Set(grow.flatMap((x) => exKeys(x.ex)))];
    h = miniHero('К прошлой тренировке', '', `${grow.length}<small>из ${prog.length}</small>`, `${plural(grow.length, 'упражнение прибавило', 'упражнения прибавили', 'упражнений прибавили')} по сравнению с прошлым разом. Рыжим — где рост.`, keys.length ? keys : ['chest'], 'both') + `<p class="small muted" style="margin:4px 4px 0">Под каждым упражнением — что изменилось к прошлому разу: вес, подходы, повторы во всех подходах. Справа — изменение объёма (вес × повторы, все подходы) и стрелки последних 5 тренировок. Сила по всем подходам и формулы — на странице упражнения.</p>` + h;
  }
  if (!any) h += `<div class="empty"><div class="e">📈</div>Здесь появится прогресс по каждому упражнению после первых тренировок.</div>`;

  if (S.workouts.length) {
    const mv = muscleVolume(), fa = muscleVolumeActual();
    const has = fa.n > 0;
    const stOf = (v, lo, hi) => (v < lo ? 'мало' : v > hi ? 'много' : 'в норме');
    const stTd = (st) => `<td class="${st === 'в норме' ? 'up' : st === 'мало' ? '' : 'down'}">${st === 'в норме' ? '✓ ' : st === 'мало' ? '↓ ' : '↑ '}${st}</td>`;
    h += `<div class="section-title">Подходов по мышцам за 7 дней</div><div class="card tight"><table class="grid"><thead><tr><th>Мышца</th>${has ? '<th>Факт</th>' : ''}<th>План</th><th>Норма</th><th>Оценка</th></tr></thead><tbody>
    ${mv.map((m) => { const f = fa.tot[m.name] || 0; return `<tr><td>${esc(m.name)}</td>${has ? `<td class="mono"><b>${f}</b></td>` : ''}<td class="mono faint">${m.v}</td><td class="faint">${m.lo}–${m.hi}</td>${stTd(has ? stOf(f, m.lo, m.hi) : m.st)}</tr>`; }).join('')}
    </tbody></table></div><p class="tiny faint" style="margin:0 4px">${has ? `Факт — рабочие подходы из ${fa.n} ${plural(fa.n, 'тренировки', 'тренировок', 'тренировок')} с ${esc(fmtDate(fa.from))} по сегодня; оценка по факту.` : 'За последние 7 дней тренировок с датой нет — оценка по программе.'} План — подходы за круг × ${fmt(num(S.goals.perWeek) || 3, 0)} трен. в неделю / ${S.workouts.length}. «Плечи» — все дельты вместе. Для роста мышц обычно хватает 10–20 подходов в неделю.</p>`;
  }
  return { title: 'Прогресс', body: h };
};

SCREENS.exercise = (scr) => {
  const ex = EX(scr.id);
  if (!ex) return { title: 'Упражнение', body: '' };
  const st = exStats(scr.id);
  const u = metricUnit(ex);
  const keys = exKeys(ex);
  let h = `<div class="card"><div class="eyebrow">${esc(ex.muscle || 'Упражнение')}</div><h2 class="display" style="font-size:32px;margin:10px 0 6px">${esc(ex.name)}</h2>
  <div class="muted">${ex.sets ? ex.sets + ' ' + plural(ex.sets, 'подход', 'подхода', 'подходов') + ' × ' : ''}${esc(ex.reps || '')}</div>
  ${ex.note ? `<div class="small" style="margin-top:8px">${esc(ex.note)}</div>` : ''}
  ${picsHTML(ex)}${ex.ownImg ? '<div class="pic-cap">Твои фото.</div>' : imgRule(ex) ? `<div class="pic-cap">Две фазы движения. ${picSrc(imgRule(ex)).draw ? 'Рисунок' : 'Фото'}: «${esc(imgRule(ex)[2])}». Другую картинку можно выбрать в «Изменить».</div>` : ''}
  <div class="btn-row" style="margin-top:10px"><button class="btn sm" data-act="ex-photo" data-id="${ex.id}">📷 Свои фото (1–2)</button>${ex.ownImg ? `<button class="btn sm danger" data-act="ex-photo-del" data-id="${ex.id}">Убрать свои</button>` : ''}</div>
  ${keys.length ? `<div class="muscles" style="margin-top:16px">${bodySVG(keys, 'both')}<div class="mchips">${keys.filter((k) => MUSCLE_RU[k]).map((k) => `<span class="chip accent">${MUSCLE_RU[k]}</span>`).join('')}</div></div>` : ''}
  <div class="btn-row" style="margin-top:14px">${ex.video ? `<a class="btn sm" href="${esc(ex.video)}" target="_blank" rel="noopener">▶ Видео техники</a>` : ''}<button class="btn sm" data-act="ex-edit" data-id="${ex.id}">✎ Изменить</button></div></div>`;
  const prevM = st.series.length > 1 ? st.series[st.series.length - 2].m : null;
  const pctV = (x) => (x != null ? (x > 0.0005 ? '▲' : x < -0.0005 ? '▼' : '') + fmt(Math.abs(x * 100), 1) + '%' : '—');
  const sl = st.series, cc = sl.length > 1 ? cmpSets(ex, sl[sl.length - 2].e.sets, sl[sl.length - 1].e.sets) : null;
  const lastS = sl.length ? effSets(ex, sl[sl.length - 1].e.sets).filter((x) => x.w > 0 && x.r > 0) : [];
  const strNow = lastS.length ? epleyAll(lastS) / lastS.length : 0;
  if (cc) h += `<div class="card"><div class="eyebrow">К прошлому разу</div><div class="row" style="gap:12px;align-items:center;margin-top:10px;flex-wrap:wrap">${bigPct(ex, cc)}<div class="grow">${cmpChip(cc)}</div></div>
    <div class="small muted" style="margin-top:10px">${esc(entryText(sl[sl.length - 2].e))} → <b style="color:var(--text)">${esc(entryText(sl[sl.length - 1].e))}</b></div>
    ${formulaHTML(ex, sl[sl.length - 2].e.sets, sl[sl.length - 1].e.sets)}</div>`;
  h += `<div class="stat-row" style="grid-template-columns:1fr 1fr">${ex.mode === 'reps' ? '' : `<div class="stat"><div class="l">Сила по всем подходам</div><div class="v">${fmt(strNow, 1)}</div><div class="s ${cc && cc.str > 0.0005 ? 'up' : cc && cc.str < -0.0005 ? 'down' : 'faint'}">${cc ? pctTxt(cc.str) + ' к прошлому' : ''} · в среднем на подход, кг</div></div>`}
    <div class="stat"><div class="l">${ex.mode === 'reps' ? 'Повторов за тренировку' : 'Объём (все подходы)'}</div><div class="v">${fmt(st.now, 0)}</div><div class="s ${st.toPrev > 0.0005 ? 'up' : st.toPrev < -0.0005 ? 'down' : 'faint'}">${st.toPrev != null ? pctTxt(st.toPrev) + ' к прошлому' : u}</div></div></div>`;
  if (st.series.length) {
    const pts = st.series.map((x, i) => ({ x: i + 1, y: x.m, label: whenText(x.s) + ' · ' + entryText(x.e) }));
    h += `<div class="card"><div class="small muted" style="margin-bottom:8px">${ex.mode === 'reps' ? 'Повторы за тренировку' : 'Объём за тренировку, кг (вес × повторы)'}</div>
      ${lineChart({ title: 'Прогресс', series: [{ name: ex.mode === 'reps' ? 'повторы' : 'кг', color: accentColor(), points: pts, dots: true }], xfmt: (x) => (st.series[x - 1] ? whenText(st.series[x - 1].s) : ''), yfmt: (v) => fmt(v, 0) })}</div>`;
  }
  const h2 = historyOf(scr.id).slice().reverse();
  h += `<div class="section-title">Все записи (${h2.length})</div><div class="card tight">`;
  h2.forEach((x, i) => {
    const m = metricOf(ex, x.e.sets);
    const pr = h2.slice(i + 1).find((y) => metricOf(ex, y.e.sets) != null);
    const pm = pr ? metricOf(ex, pr.e.sets) : null;
    h += `<div class="li" data-act="open-session" data-id="${x.s.id}"><div class="grow"><div class="t mono">${esc(entryText(x.e))}</div><div class="s">${esc(whenText(x.s))} · ${esc(workoutName(x.s.workoutId))}</div></div>
      <div class="r small"><div>${m != null ? fmt(m) : ''}</div>${m != null && pm ? `<div class="tiny ${m > pm ? 'up' : m < pm ? 'down' : 'faint'}">${m > pm ? '▲' : m < pm ? '▼' : '='} ${fmt(Math.abs(m / pm - 1) * 100, 0)}%</div>` : ''}</div></div>`;
  });
  if (!h2.length) h += '<div class="empty">Пока нет записей</div>';
  h += '</div>';
  return { title: 'Упражнение', body: h };
};

/* ----- Дневник ----- */
const DFIELDS = [
  ['weight', 'Вес, кг', 'decimal'], ['sleep', 'Сон, ч', 'decimal'], ['kcal', 'Ккал', 'numeric'], ['protein', 'Белки, г', 'decimal'],
  ['steps', 'Шаги', 'numeric'], ['trainMin', 'Тренировка, мин', 'numeric'],
];
function trainedOn(iso) { return num((S.diary[iso] || {}).trainMin) > 0 || S.sessions.some((s) => s.date === iso && s.workoutId); }
/* Оценка значения дня относительно целей: 'good' | 'warn' | 'bad' | '' и подсказка */
function dayGrade(iso, k, d, gc) {
  gc = iso >= todayISO() ? goalsCalc() : (targetFor(iso) || gc);
  const v = num(d[k]);
  if (v == null) return { c: '', t: '' };
  const g = S.goals;
  if (k === 'kcal') {
    if (!gc.kcal) return { c: '', t: '' };
    const target = gc.kcal;
    const r = v / target;
    const t = `цель ${fmtInt(target)}`;
    if (r > 1.1) return { c: 'bad', t: `+${fmtInt(v - target)} к цели · ${t}` };
    if (r > 1.03) return { c: 'warn', t: `+${fmtInt(v - target)} к цели · ${t}` };
    if (r < 0.75) return { c: 'warn', t: `слишком мало · ${t}` };
    return { c: 'good', t: `${v - target > 0 ? '+' : v - target < 0 ? '−' : ''}${fmtInt(Math.abs(v - target))} к цели · ${t}` };
  }
  if (k === 'protein') {
    if (!gc.protein) return { c: '', t: '' };
    const r = v / gc.protein, t = `цель ${fmtInt(gc.protein)} г`;
    return { c: r >= 0.95 ? 'good' : r >= 0.8 ? 'warn' : 'bad', t };
  }
  if (k === 'sleep') { const goal = num(gc.sleepGoal) || num(g.sleepGoal) || 7; return { c: v >= goal ? 'good' : v >= goal - 1 ? 'warn' : 'bad', t: `цель ${fmt(goal)} ч` }; }
  if (k === 'steps') { const goal = num(gc.stepsGoal) || num(g.stepsGoal) || 8000; return { c: v >= goal ? 'good' : v >= goal * 0.65 ? 'warn' : 'bad', t: `цель ${fmtInt(goal)}` }; }
  if (k === 'weight') {
    const a = avg7(iso), b = avg7(addDays(iso, -7));
    if (a == null || b == null) return { c: '', t: a != null ? `среднее за 7 дней ${fmt(a, 1)}` : '' };
    const diff = a - b, cut = (num(g.kcalChange) || 0) < 0, bulk = (num(g.kcalChange) || 0) > 0;
    const ok = cut ? diff <= 0.05 : bulk ? diff >= -0.05 : Math.abs(diff) <= 0.3;
    return { c: ok ? 'good' : 'bad', t: `среднее за 7 дней ${fmt(a, 1)} (${fmtSigned(diff, 1)} за неделю)` };
  }
  if (k === 'trainMin') {
    const ss = S.sessions.filter((x) => x.date === iso && x.duration > 0 && x.workoutId);
    if (ss.length) return { c: '', t: 'из тренировки: ' + ss.map((x) => shortW(WK(x.workoutId) || { name: workoutName(x.workoutId) })).join(', ') };
  }
  return { c: '', t: '' };
}
function diaryFormHTML(iso) {
  const d = S.diary[iso] || {};
  const gc = goalsCalc();
  return `<div class="form-grid">${DFIELDS.map(([k, l, im]) => {
    const gr = dayGrade(iso, k, d, gc);
    return `<div class="fg"><label>${l}</label><input class="inp g-${gr.c}" inputmode="${im}" value="${esc(inVal(d[k]))}" data-bind="diary" data-d="${iso}" data-k="${k}" placeholder="—"><div class="ghint g-${gr.c}" id="gh-${iso}-${k}">${esc(gr.t)}</div></div>`;
  }).join('')}
  <div class="fg full"><label>Заметки</label><textarea class="inp" data-bind="diary" data-d="${iso}" data-k="notes" placeholder="Что угодно">${esc(d.notes || '')}</textarea></div></div>
  <div class="saved" id="saved-${iso}">✓ Сохраняется само — Enter нажимать не нужно</div>`;
}
const DCHIP = { weight: ['⚖️', 1, ''], kcal: ['🔥', 0, ''], protein: ['💪', 0, ' г'], sleep: ['😴', 1, ' ч'], steps: ['👟', 0, ''] };
function dayRowHTML(iso, gc, sel) {
  const d = S.diary[iso];
  const tr = trainedOn(iso);
  const chips = d ? Object.entries(DCHIP).filter(([k]) => num(d[k]) != null).map(([k, [ic, dec, u]]) => {
    const gr = dayGrade(iso, k, d, gc);
    const v = k === 'kcal' || k === 'steps' ? fmtInt(num(d[k])) : fmt(num(d[k]), dec);
    return `<span class="dchip ${gr.c}">${ic} ${v}${u}</span>`;
  }).join('') : '';
  const today = iso === todayISO();
  return `<div class="li day ${d ? '' : 'empty-day'} ${iso === sel ? 'sel' : ''}" data-act="day-edit" data-d="${iso}"><div class="grow">
    <div class="t">${esc(fmtDate(iso, true))}${today ? ' <span class="chip accent">сегодня</span>' : ''}${tr ? ' <span class="chip">🏋️ трен.</span>' : ''}</div>
    <div class="dchips">${chips || '<span class="faint small">Нет записи — нажми, чтобы заполнить</span>'}</div>${d && d.notes ? `<div class="s">📝 ${esc(d.notes)}</div>` : ''}</div><span class="chev">›</span></div>`;
}
TABS.diary = () => {
  const today = todayISO();
  const gc = goalsCalc();
  const a7 = avg7(today) ?? avg7(addDays(today, -1));
  let h = miniHero('Вес, среднее за 7 дней', '', a7 != null ? `${fmt(a7, 1)}<small>кг</small>` : '—', gc.kcal ? `Цель: ${fmtInt(gc.kcal)} ккал в день · белок ${fmtInt(gc.protein)} г` : 'Заполни «Цели», чтобы видеть норму калорий', ['abs', 'obliques', 'chest'], 'front');
  const day = UI.diaryDate && UI.diaryDate <= today ? UI.diaryDate : today;
  const isToday = day === today;
  h += `<div class="card" id="day-card"><div class="row between" style="margin-bottom:12px;gap:8px">
      <button class="icon-btn boxed" data-act="dday" data-n="-1" aria-label="Предыдущий день">‹</button>
      <label class="grow" style="position:relative;text-align:center;cursor:pointer"><div style="font-weight:750;font-size:19px">${isToday ? 'Сегодня' : esc(fmtDate(day, true))}</div>
        <div class="small muted">${isToday ? esc(fmtDate(day, true)) : esc(daysAgoText(day))} · сменить дату ▾</div>
        <input type="date" data-bind="diary-pick" value="${day}" max="${today}" style="position:absolute;inset:0;opacity:0"></label>
      <button class="icon-btn boxed" data-act="dday" data-n="1" aria-label="Следующий день" ${isToday ? 'disabled' : ''}>›</button></div>
    ${diaryFormHTML(day)}
    ${isToday ? '' : '<button class="btn sm block" style="margin-top:10px" data-act="dday-today">← Вернуться к сегодня</button>'}
    <div class="tiny faint" style="margin-top:8px">Пропущенный день не пропадает: листай стрелками ‹ › или нажми на любой день в списке ниже и заполни его когда угодно.</div></div>
  <div class="legend-g"><span class="dchip good">в цели</span><span class="dchip warn">почти</span><span class="dchip bad">мимо цели</span><span class="faint">цели — во вкладке «Цели»</span></div>`;
  h += diaryChartsHTML(today);
  const n = UI.diaryDays || 30;
  h += `<div class="section-title">По дням</div><div class="card tight">`;
  for (let i = 0; i < n; i++) h += dayRowHTML(addDays(today, -i), gc, day);
  h += `</div><button class="btn block ghost" data-act="diary-more">Показать ещё 30 дней</button>`;
  return { title: 'Дневник', body: h };
};
/* Графики дневника: один блок с переключателем показателя и периода */
const DCHART = [['weight', 'Вес'], ['kcal', 'Ккал'], ['protein', 'Белок'], ['sleep', 'Сон'], ['steps', 'Шаги']];
function avgN(iso, k, n = 7) {
  let s = 0, c = 0;
  for (let i = 0; i < n; i++) { const v = num((S.diary[addDays(iso, -i)] || {})[k]); if (v != null && v > 0) { s += v; c++; } }
  return c ? s / c : null;
}
function diaryChartsHTML(today) {
  const k = UI.dChart || 'weight';
  const range = UI.dRange || 90;
  const from = range === 'all' ? '0000' : addDays(today, -range + 1);
  const days = Object.keys(S.diary).sort().filter((d) => d >= from && d <= today && num(S.diary[d][k]) > 0);
  const gc = goalsCalc();
  const X = (d) => dayNum(d);
  const xfmt = (x) => fmtDate(new Date(x * 864e5).toISOString().slice(0, 10));
  let h = `<div class="section-title">Графики</div><div class="card">
    <div class="seg">${DCHART.map(([v, l]) => `<button class="${v === k ? 'on' : ''}" data-act="dchart" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="seg small-seg">${[[30, '30 дней'], [90, '3 мес'], [365, 'год'], ['all', 'всё']].map(([v, l]) => `<button class="${String(v) === String(range) ? 'on' : ''}" data-act="drange" data-v="${v}">${l}</button>`).join('')}</div>`;
  if (days.length < 2) return h + '<div class="faint small" style="padding:14px 0">За этот период мало записей</div></div>';
  const vals = days.map((d) => num(S.diary[d][k]));
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const unit = { weight: 'кг', kcal: 'ккал', protein: 'г', sleep: 'ч', steps: 'шагов' }[k];
  const dec = k === 'weight' || k === 'sleep' ? 1 : 0;
  const series = [];
  const gradeColor = { good: '#34d27b', warn: '#ffb340', bad: '#ff5d55' };
  const dots = days.map((d) => { const gr = k === 'weight' ? {} : dayGrade(d, k, S.diary[d], gc); return { x: X(d), y: num(S.diary[d][k]), label: fmtDate(d, true), c: gradeColor[gr.c] }; });
  if (k === 'weight') {
    series.push({ name: 'за день', color: '#8a8a94', points: dots, dots: true, line: false, fmt: (v) => fmt(v, 1) + ' ' + unit });
    series.push({ name: 'среднее за 7 дней', color: accentColor(), points: days.map((d) => ({ x: X(d), y: avg7(d), label: fmtDate(d, true) })), fmt: (v) => fmt(v, 1) + ' ' + unit });
  } else {
    // по факту: значения каждого дня, соединённые линией; точки раскрашены по цели
    series.push({ name: 'по факту', color: accentColor(), points: dots, dots: true, fmt: (v) => (dec ? fmt(v, dec) : fmtInt(v)) + ' ' + unit });
  }
  let note = '';
  if (k !== 'weight') {
    const tgt = (d) => { const t = targetFor(d) || {}; if (k === 'kcal') return t.kcal ?? gc.kcal; if (k === 'protein') return t.protein ?? gc.protein; if (k === 'sleep') return t.sleepGoal ?? (num(S.goals.sleepGoal) || 7); return t.stepsGoal ?? (num(S.goals.stepsGoal) || 8000); };
    const tp = days.map((d) => ({ x: X(d), y: tgt(d), label: fmtDate(d, true) })).filter((p) => p.y != null && isFinite(p.y));
    if (tp.length) series.push({ name: 'цель', color: '#e8e8ec', points: tp, dashed: true, step: true, fmt: (v) => (dec ? fmt(v, dec) : fmtInt(v)) + ' ' + unit });
    const inGoal = days.filter((d) => dayGrade(d, k, S.diary[d], gc).c === 'good').length;
    note = `В цели ${inGoal} из ${days.length} ${plural(days.length, 'дня', 'дней', 'дней')} · `;
  }
  h += lineChart({ title: DCHART.find((x) => x[0] === k)[1], series, xfmt, yfmt: (v) => (k === 'steps' || k === 'kcal' ? fmtInt(v) : fmt(v, dec)) });
  h += `<div class="small muted" style="margin-top:8px">${note}в среднем ${dec ? fmt(avg, dec) : fmtInt(avg)} ${unit} за ${days.length} ${plural(days.length, 'день', 'дня', 'дней')} с записями${k === 'weight' ? '' : '. Точки: зелёные — в цели, жёлтые — почти, красные — мимо'}.</div></div>`;
  return h;
}
function openDayEditor(iso) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal"><div class="row between" style="margin-bottom:12px"><h2 style="margin:0">${esc(fmtDate(iso, true))}</h2>
    <div class="row" style="gap:6px"><button class="icon-btn" data-nav="-1" aria-label="Предыдущий день">‹</button><button class="icon-btn" data-nav="1" aria-label="Следующий день" ${iso >= todayISO() ? 'disabled' : ''}>›</button></div></div>
    ${diaryFormHTML(iso)}<div class="btns"><button class="btn primary block" data-close>Готово</button></div></div>`;
  back.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav) { save(); back.remove(); openDayEditor(addDays(iso, +nav.dataset.nav)); return; }
    if (e.target === back || e.target.closest('[data-close]')) { save(); back.remove(); render(true); }
  });
  document.body.appendChild(back);
}

/* ----- Замеры ----- */
/* направление «хорошо» для замеров: +1 рост хорошо, −1 снижение хорошо, 0 нейтрально */
function mGood(k) {
  const cut = (num(S.goals.kcalChange) || 0) < 0;
  if (['waist', 'waistT', 'belly', 'fat'].includes(k)) return -1;
  if (['la', 'ra', 'chest', 'thigh', 'calf', 'lbm'].includes(k)) return 1;
  if (k === 'weight' || k === 'bmi') return cut ? -1 : (num(S.goals.kcalChange) || 0) > 0 ? 1 : 0;
  return 0;
}
function diffCell(d, k, dec = 1) {
  if (d == null || !isFinite(d)) return '<td class="mono faint">—</td>';
  if (Math.abs(d) < 0.05) return '<td class="mono faint">0</td>';
  const g = mGood(k);
  const cls = g === 0 ? '' : d * g > 0 ? 'pos' : 'neg';
  return `<td class="mono ${cls}">${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d), dec)}</td>`;
}
TABS.measures = () => {
  const ms = S.measures.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  let h = `<button class="btn primary block" data-act="measure-new">+ Новый замер</button><div class="spacer"></div>`;
  if (!ms.length) return { title: 'Замеры', body: h + '<div class="empty"><div class="e">📏</div>Пока нет замеров</div>' + caliperHTML() };
  {
    const L = ms[ms.length - 1], lc = measureCalc(L);
    h = miniHero(`Последний замер · ${fmtDate(L.date)}`, '', lc.fat != null ? `${fmt(lc.fat)}<small>% жира</small>` : L.weight ? `${fmt(L.weight)}<small>кг</small>` : '—',
      [L.belly ? 'живот ' + fmt(L.belly) : '', L.waist ? 'талия ' + fmt(L.waist) : '', L.weight ? 'вес ' + fmt(L.weight) : '', L.la ? 'рука ' + fmt(L.la) : ''].filter(Boolean).join(' · '),
      ['abs', 'obliques', 'biceps', 'chest', 'quads', 'calves'], 'front') + h;
  }
  let bi = ms.findIndex((m) => m.date === UI.cmpB);
  if (bi < 0) bi = ms.length - 1;
  const B = ms[bi], P = ms[bi - 1] || null, F = ms[0];
  const cb = measureCalc(B), cp = P ? measureCalc(P) : {}, cf = measureCalc(F);
  const rows = MFIELDS.map(([k, l]) => [k, l, P ? P[k] : null, B[k], F[k]])
    .concat([['bmi', 'ИМТ', cp.bmi, cb.bmi, cf.bmi], ['fat', '% жира', cp.fat, cb.fat, cf.fat], ['lbm', 'Сухая масса, кг', cp.lbm, cb.lbm, cf.lbm]]);
  const opts = ms.map((m) => `<option value="${m.date}" ${m.date === B.date ? 'selected' : ''}>${esc(fmtDate(m.date))}</option>`).reverse().join('');
  h += `<div class="section-title">Сравнение с предыдущим замером</div><div class="card"><div class="form-grid"><div class="fg full"><label>Замер</label><select class="inp" data-bind="cmp" data-k="cmpB">${opts}</select></div></div>
    <div class="small muted" style="margin-top:8px">${P ? `Предыдущий — ${esc(fmtDate(P.date))} (${dayNum(B.date) - dayNum(P.date)} дн. назад)` : 'Это первый замер'} · первый — ${esc(fmtDate(F.date))}</div></div>
  <div class="card tight"><div class="grid-wrap"><table class="grid cmp tc"><thead><tr><th></th><th style="text-align:right">Пред.</th><th style="text-align:right">Сейчас</th><th style="text-align:right">к пред.</th><th style="text-align:right">с начала</th></tr></thead><tbody>
  ${rows.map(([k, l, p, b, f]) => `<tr><td>${esc(l)}</td><td class="mono faint">${fmt(p)}</td><td class="mono" style="font-weight:700">${fmt(b)}</td>${diffCell(p != null && b != null ? b - p : null, k)}${diffCell(f != null && b != null && bi > 0 ? b - f : null, k)}</tr>`).join('')}
  </tbody></table></div></div><p class="tiny" style="margin:0 4px">Зелёное — изменение в нужную сторону для твоей цели, красное — в обратную.</p>`;
  const pW = ms.filter((m) => m.waist).map((m) => ({ x: dayNum(m.date), y: m.waist, label: fmtDate(m.date) }));
  const pB = ms.filter((m) => m.belly).map((m) => ({ x: dayNum(m.date), y: m.belly, label: fmtDate(m.date) }));
  if (pW.length + pB.length >= 2) {
    h += `<div class="section-title">Живот и талия, см</div><div class="card">${lineChart({ title: 'Живот и талия', series: [{ name: 'Живот', color: '#e76624', points: pB }, { name: 'Талия', color: '#338ced', points: pW }], xfmt: (x) => { const m = ms.find((q) => dayNum(q.date) === x); return m ? fmtDate(m.date) : ''; }, yfmt: (v) => fmt(v, 0) })}</div>`;
  }
  h += `<div class="section-title">Все замеры (${ms.length})</div><div class="card tight">${ms.map((m, i) => {
    const c = measureCalc(m), pr = ms[i - 1], pc = pr ? measureCalc(pr) : {};
    const part = (k, v, pv, lbl, u) => (v == null ? '' : `${lbl} ${fmt(v)}${u}${pv != null ? ` <span class="${Math.abs(v - pv) < 0.05 ? 'faint' : (v - pv) * mGood(k) > 0 ? 'up' : (v - pv) * mGood(k) < 0 ? 'down' : 'faint'}">(${fmtSigned(v - pv)})</span>` : ''}`);
    return `<div class="li" data-act="measure-edit" data-d="${m.date}"><div class="grow"><div class="t">${esc(fmtDate(m.date))}</div><div class="s">${[part('weight', m.weight, pr && pr.weight, '', ' кг'), part('belly', m.belly, pr && pr.belly, 'живот', ''), part('waist', m.waist, pr && pr.waist, 'талия', ''), part('fat', c.fat, pc.fat, '', '% жира')].filter(Boolean).join(' · ')}</div></div><span class="chev">›</span></div>`;
  }).reverse().join('')}</div>`;
  h += caliperHTML();
  return { title: 'Замеры', body: h };
};
function caliperHTML() {
  const cs = (S.caliper || []).slice().reverse();
  let h = `<div class="section-title">Калипер, мм</div><div class="card tight">`;
  if (cs.length) h += `<div class="grid-wrap"><table class="grid"><thead><tr><th>Дата</th>${CFIELDS.map(([, l]) => `<th>${esc(l.split(' ')[0])}</th>`).join('')}<th>Сумма</th></tr></thead><tbody>
    ${cs.map((m) => `<tr data-act="caliper-edit" data-d="${m.date}"><td>${esc(fmtDate(m.date))}</td>${CFIELDS.map(([k]) => `<td class="mono">${fmt(m[k])}</td>`).join('')}<td class="mono" style="font-weight:700">${fmt(calSum(m))}</td></tr>`).join('')}</tbody></table></div>`;
  h += `<div style="padding:10px"><button class="btn sm block" data-act="caliper-edit">+ Замер калипером</button></div></div>`;
  return h;
}
SCREENS.measure = (scr) => {
  const m = scr.date ? S.measures.find((x) => x.date === scr.date) : null;
  const v = scr.form || (scr.form = m ? { ...m } : { date: todayISO() });
  const c = measureCalc(v);
  let h = `<div class="card"><div class="form-grid"><div class="fg full"><label>Дата</label><input class="inp" type="date" value="${v.date}" data-bind="mform" data-k="date"></div>
  ${MFIELDS.map(([k, l]) => `<div class="fg"><label>${esc(l)}${k === 'weight' ? ', кг' : ', см'}</label><input class="inp" inputmode="decimal" value="${esc(inVal(v[k]))}" data-bind="mform" data-k="${k}" placeholder="—"></div>`).join('')}</div>
  <div class="small muted" style="margin-top:10px" id="mcalc">${mcalcText(c)}</div></div>
  <button class="btn primary block" data-act="measure-save">Сохранить</button><div class="spacer"></div>
  ${m ? `<button class="btn danger block ghost" data-act="measure-del" data-d="${m.date}">Удалить замер</button>` : ''}
  <p class="tiny faint">% жира считается по формуле ВМС США (живот, шея, рост). Рост берётся из «Целей».</p>`;
  return { title: m ? 'Замер' : 'Новый замер', body: h };
};
const mcalcText = (c) => [c.bmi != null ? `ИМТ: <b>${fmt(c.bmi)}</b>` : '', c.fat != null ? `% жира: <b>${fmt(c.fat)}</b>` : '', c.lbm != null ? `Сухая масса: <b>${fmt(c.lbm)}</b> кг` : ''].filter(Boolean).join(' · ') || 'ИМТ и % жира посчитаются, когда заполнишь вес, живот и шею';

/* ----- Цели ----- */
const GFIELDS = [
  ['height', 'Рост, см'], ['weight', 'Вес, кг', 'Среднее за неделю'], ['age', 'Возраст, лет'], ['fat', 'Процент жира, %'],
  ['act', 'Бытовая активность', '1,0–1,05 почти не хожу; 1,1 ≈ 8 тыс. шагов; 1,15–1,2 много хожу'], ['tef', 'Переваривание пищи', 'Обычно 1,1'],
  ['perWeek', 'Тренировок в неделю'], ['trainMin', 'Длительность тренировки, мин', 'Без разминки'],
  ['kcalChange', 'Изменение калорий, %', 'Дефицит — худеть, профицит — набирать. Сколько процентов от поддержания'], ['proteinPerLbm', 'Белок, г на 1 кг сухой массы', '2,2–2,5 при силовых на дефиците'],
  ['fatPerKg', 'Жиры, г на 1 кг веса', 'Не ниже 0,7–0,8'], ['targetFat', 'Желаемый процент жира, %'],
  ['sleepGoal', 'Сон, часов в сутки', 'Для подсветки в дневнике'], ['stepsGoal', 'Шагов в день', 'Для подсветки в дневнике'],
];
TABS.goals = () => {
  const g = S.goals;
  const a7 = avg7(todayISO()) ?? avg7(Object.keys(S.diary).sort().pop() || todayISO());
  const gc0 = goalsCalc();
  let h = miniHero('Моя цель', g.goalText ? g.goalText.split(/[:.]/)[0] : 'Цель', '', gc0.kcal ? `${fmtInt(gc0.kcal)} ккал в день · белок ${fmtInt(gc0.protein)} · жиры ${fmtInt(gc0.fatG)} · углеводы ${fmtInt(gc0.carbs)}` : 'Заполни данные ниже — посчитаю калории и БЖУ', ['abs', 'obliques', 'chest', 'deltF', 'quads'], 'front');
  h += `<div class="card"><div class="small muted">Моя цель</div><textarea class="inp" style="margin-top:6px" data-bind="goal" data-k="goalText" placeholder="Например: сушка, убрать жир, сохранить мышцы">${esc(g.goalText || '')}</textarea></div>
  <div class="section-title">Мои данные <span class="faint small" style="font-weight:500">— рыжие поля меняешь сам</span></div><div class="card tight">
  ${GFIELDS.map(([k, l, hint]) => {
    if (k === 'weight' && g.weightAuto !== false) {
      const aw = autoWeight();
      if (aw) return `<div class="field"><div><label>${esc(l)}</label><div class="hint">Сам берётся из дневника: среднее за 7 дней на ${esc(fmtDate(aw.date))}. <a href="#" data-act="weight-manual">Вписать вручную</a></div></div><div class="out" style="font-size:18px">${fmt(aw.v, 1)}</div></div>`;
    }
    if (k === 'kcalChange') {
      const v = num(g[k]) || 0;
      return `<div class="field editable" style="grid-template-columns:1fr"><div><label>${esc(l)}</label><div class="hint">${esc(hint || '')}</div></div>
        <div class="row" style="gap:8px"><div class="seg kseg" style="margin:0;flex:1"><button class="${v < 0 ? 'on' : ''}" data-act="kcal-sign" data-v="-1">Дефицит</button><button class="${v === 0 ? 'on' : ''}" data-act="kcal-sign" data-v="0">0</button><button class="${v > 0 ? 'on' : ''}" data-act="kcal-sign" data-v="1">Профицит</button></div>
        <input class="inp" style="width:84px;flex:none" inputmode="decimal" value="${v ? esc(inVal(Math.abs(v))) : ''}" data-bind="goal-abs" data-k="${k}" placeholder="%" ${v === 0 ? 'disabled' : ''}></div></div>`;
    }
    return `<div class="field editable"><div><label>${esc(l)}</label>${hint ? `<div class="hint">${esc(hint)}</div>` : ''}${k === 'weight' ? `<div class="hint"><a href="#" data-act="weight-auto">Брать сам из дневника</a></div>` : ''}</div><input class="inp" inputmode="decimal" value="${esc(inVal(g[k]))}" data-bind="goal" data-k="${k}" placeholder="—"></div>`;
  }).join('')}
  </div><div class="section-title">Расчёт</div><div class="card tight" id="goals-out">${goalsOutHTML()}</div>`;
  return { title: 'Цели', body: h };
};
function goalsOutHTML() {
  const o = goalsCalc();
  const R = (l, v, hint, strong) => `<div class="field"><div><label${strong ? ' style="font-weight:700"' : ''}>${l}</label>${hint ? `<div class="hint">${hint}</div>` : ''}</div><div class="out" ${strong ? 'style="font-size:18px"' : ''}>${v}</div></div>`;
  if (o.bmr == null) return `<div class="empty small">Заполни рост, вес, возраст и % жира — здесь появятся калории и БЖУ.</div>${o.maintReal ? R('Поддержание по твоим данным', fmtInt(o.maintReal)) : ''}`;
  return [
    R('🔥 Цель по калориям, ккал', fmtInt(o.kcal), 'Средняя на каждый день — по ней считается дневник', true),
    R('&nbsp;&nbsp;для справки: в день с тренировкой', fmtInt(o.kcalTrain), 'Если хочется есть больше в дни тренировок'),
    R('&nbsp;&nbsp;для справки: в день без тренировки', fmtInt(o.kcalRest)),
    R('💪 Белки, г', fmtInt(o.protein), '', true), R('🥑 Жиры, г', fmtInt(o.fatG), 'Не меньше 20% калорий', true), R('🍞 Углеводы, г', fmtInt(o.carbs), 'Всё, что осталось', true),
    R('Сухая масса, кг', fmt(o.lbm), 'Вес × (1 − % жира)'), R('Основной обмен, ккал', fmtInt(o.bmr), 'Кэтч — Макардл'),
    R('Основной обмен для сравнения', fmtInt(o.bmrMs), 'Миффлин — Сан Жеор'), R('Расход без тренировки', fmtInt(o.rest)), R('Расход с тренировкой', fmtInt(o.train), '0,07 ккал на 1 кг веса в минуту'),
    R('Поддержание по формулам', fmtInt(o.maint), 'Средний расход за неделю'),
    R('Поддержание по твоим данным', o.maintReal != null ? fmtInt(o.maintReal) : '<span class="faint small">мало данных</span>', 'Из калорий и изменения веса за 9 недель'),
    R('Поддержание по всей истории', o.maintAll != null ? fmtInt(o.maintAll) : '—'),
    R('Дефицит в день, ккал', fmtInt(o.deficit)), R('Жира уходит в месяц, кг', o.fatMonth != null ? fmt(o.fatMonth) : '—', '7700 ккал ≈ 1 кг жира'),
    R('Сбросить жира до цели, кг', fmt(o.toLose)), R('Месяцев до цели (примерно)', o.months != null ? fmt(o.months) : '—'),
    R('Рефид: углеводы в день загрузки, г', fmtInt(o.refeed), 'Сухая масса × 6'),
  ].join('');
}

/* ----- Настройки ----- */
SCREENS.settings = () => {
  const nS = S.sessions.length, nD = Object.keys(S.diary).length;
  const h = `<div class="card"><div style="font-weight:700">Данные</div><div class="small muted" style="margin-top:4px">${S.workouts.length} трен. · ${nS} записанных тренировок · ${nD} дней дневника · ${S.measures.length} замеров</div>
    <div class="small muted" style="margin-top:6px">Всё хранится только на этом телефоне. Делай резервную копию иногда — например, раз в неделю.</div></div>
  <div class="section-title">Цвет</div><div class="card"><div class="swatches">${ACCENTS.map(([k, l, c]) => `<button class="swatch ${getAccent() === k ? 'on' : ''}" data-act="accent" data-v="${k}"><i style="background:${c}"></i>${l}</button>`).join('')}</div></div>
  <div class="section-title">Мотивация</div><div class="card"><div class="small muted" style="margin-bottom:10px">Свои фото для больших карточек вверху вкладок — себя, кумира, кого угодно. Можно сразу несколько: они чередуются по вкладкам и меняются каждый день. Сейчас: ${heroKeys().length} шт.</div>
    <div class="btn-row"><button class="btn primary" data-act="photo-set">+ Добавить фото</button>${heroKeys().length ? '<button class="btn danger" data-act="photo-del">Убрать все</button>' : ''}</div></div>
  <div class="section-title">Картинки упражнений</div><div class="card"><div class="btn-row">
    <button class="btn ${imgMode() === 'photo' ? 'primary' : ''}" data-act="imgmode" data-v="photo">Фото людей</button>
    <button class="btn ${imgMode() === 'draw' ? 'primary' : ''}" data-act="imgmode" data-v="draw">Рисунки</button></div>
    <div class="small muted" style="margin-top:10px">К любому упражнению можно поставить свои фото: открой упражнение → «Свои фото».</div></div>
  <div class="section-title">Excel</div><div class="card"><div class="btns" style="display:grid;gap:8px">
    <button class="btn primary block" data-act="export-xlsx">📤 Выгрузить в Excel (.xlsx)</button>
    <button class="btn block" data-act="import-xlsx">📥 Загрузить из Excel</button></div>
    <p class="tiny faint" style="margin:8px 0 0">Загрузка из Excel заменяет все данные в приложении.</p></div>
  <div class="section-title">Резервная копия</div><div class="card"><div class="btns" style="display:grid;gap:8px">
    <button class="btn block" data-act="export-json">💾 Сохранить резервную копию</button>
    <button class="btn block" data-act="import-json">Восстановить из копии</button></div></div>
  <div class="section-title">Опасная зона</div><div class="card"><button class="btn danger block" data-act="reset">Стереть все данные</button></div>
  <div style="text-align:center;margin:10px 0 6px"><button class="btn sm" data-act="check-update">↻ Проверить обновление</button></div>
  <p class="tiny faint" style="text-align:center">Версия ${APP_VERSION}. Рисунки упражнений — Everkinetic (CC BY-SA 4.0), фото — free-exercise-db (общественное достояние).</p>`;
  return { title: 'Настройки', body: h };
};
const APP_VERSION = '1.12.3';

/* ================= actions ================= */
const ACT = {};
ACT['check-update'] = async () => {
  if (!navigator.onLine) { toast('Нет интернета'); return; }
  toast('Проверяю…'); save();
  try {
    const v = await fetch('app.js?v=' + Date.now(), { cache: 'no-store' }).then((r) => r.text()).then((t) => (t.match(/APP_VERSION = '([^']+)'/) || [])[1]);
    if (v && v === APP_VERSION) { toast('Уже последняя версия ' + v); return; }
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update().catch(() => {});
    if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); }
    location.reload();
  } catch (e) { toast('Не получилось, попробуй позже'); }
};
ACT['day-edit'] = (d) => { UI.diaryDate = d.d; render(true); const c = document.getElementById('day-card'); if (c) window.scrollTo({ top: c.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }); };
ACT.dday = (d) => { const t = todayISO(); let x = addDays(UI.diaryDate && UI.diaryDate <= t ? UI.diaryDate : t, +d.n); if (x > t) x = t; UI.diaryDate = x; render(true); };
ACT.dchart = (d) => { UI.dChart = d.v; render(true); };
ACT.drange = (d) => { UI.dRange = d.v === 'all' ? 'all' : +d.v; render(true); };
ACT['dday-today'] = () => { UI.diaryDate = todayISO(); render(true); };
ACT['diary-more'] = () => { UI.diaryDays = (UI.diaryDays || 30) + 30; render(true); };
ACT.back = () => { const top = UI.stack[UI.stack.length - 1]; if (top && top.type === 'log' && S.draft) return ACT.pause(); back(); };
ACT.tab = (d) => { if (d.tab === 'diary') UI.diaryDate = todayISO(); setTab(d.tab); };
ACT.settings = () => go({ type: 'settings' });
ACT['open-workout'] = (d) => go({ type: 'workout', id: d.id });
ACT['open-ex'] = (d) => go({ type: 'exercise', id: d.id });
ACT['open-session'] = (d) => go({ type: 'session', id: d.id });
ACT['open-log'] = () => { const d = S.draft; if (d && d.pausedAt) { d.pausedMs = (d.pausedMs || 0) + (Date.now() - d.pausedAt); d.pausedAt = null; save(); } go({ type: 'log' }); };
ACT.pause = () => {
  const d = S.draft; if (!d) return;
  if (!d.pausedAt) d.pausedAt = Date.now();
  save(); UI.stack = []; UI.tab = 'train'; render(); window.scrollTo(0, 0);
  toast('Тренировка на паузе — всё сохранено');
};
ACT.pics = (d) => {
  const ex = EX(d.id);
  const r = imgRule(ex);
  if (!r && !ex.ownImg) return;
  const back = document.createElement('div');
  back.className = 'modal-back';
  const ps = r ? picSrc(r) : { draw: false };
  back.innerHTML = `<div class="modal"><h2>${esc(ex.name)}</h2><p>${ex.ownImg ? 'Твои фото' : (ps.draw ? 'Рисунок' : 'Фото') + ': «' + esc(r[2]) + '»'}</p>
    <div class="big1">${picsHTML(ex)}</div>
    ${exKeys(ex).length ? `<div class="muscles" style="margin-top:14px">${bodySVG(exKeys(ex), 'both')}<div class="mchips">${exKeys(ex).filter((k) => MUSCLE_RU[k]).map((k) => `<span class="chip accent">${MUSCLE_RU[k]}</span>`).join('')}</div></div>` : ''}
    <div class="btns">${ex.video ? `<a class="btn block" href="${esc(ex.video)}" target="_blank" rel="noopener">▶ Видео техники</a>` : ''}<button class="btn block" data-pic-edit>Сменить картинку</button><button class="btn primary block" data-close>Закрыть</button></div></div>`;
  back.addEventListener('click', async (e) => {
    if (e.target.closest('a')) return;
    if (e.target.closest('[data-pic-edit]')) { back.remove(); ACT['ex-edit']({ id: ex.id }); return; }
    if (e.target === back || e.target.closest('[data-close]')) back.remove();
  });
  document.body.appendChild(back);
  hydrateImgs(back);
};
ACT['toggle-rounds'] = () => { UI.showAllRounds = !UI.showAllRounds; render(true); };
ACT['toggle-edit'] = () => { UI.editWorkout = !UI.editWorkout; render(true); };
ACT['toggle-skip'] = (d) => {
  const s = new Set(S.skip[d.w] || []);
  s.has(d.id) ? s.delete(d.id) : s.add(d.id);
  S.skip[d.w] = [...s];
  save(); render(true);
};
ACT['new-week'] = async () => {
  const r = curRound();
  if (r && !roundSessions(r.id).length) return toast('Текущая неделя ещё пустая');
  const cycle = r ? r.cycle : 1;
  if (!(await confirmBox('Начать новую неделю?', `Будет «${roundLabel({ cycle, week: nextWeekNo(cycle) })}». Несделанные тренировки останутся пустыми в прошлой неделе.`, 'Начать'))) return;
  S.rounds.push({ id: uid(), cycle, week: nextWeekNo(cycle) });
  save(); render(true);
};
ACT['new-cycle'] = async () => {
  const c = Math.max(0, ...S.rounds.map((r) => r.cycle)) + 1;
  const r = curRound();
  if (!(await confirmBox(`Начать цикл ${c}?`, 'Цикл — это блок недель (например, новая программа или после перерыва). Счёт недель начнётся заново.', 'Начать'))) return;
  if (r && !roundSessions(r.id).length) S.rounds.pop();
  S.rounds.push({ id: uid(), cycle: c, week: 1 });
  save(); render(true);
};
ACT.start = async (d) => {
  const w = WK(d.id);
  if (S.draft) {
    const a = await ask('Уже идёт тренировка', `«${workoutName(S.draft.workoutId)}» не завершена.`, [
      { label: 'Продолжить её', value: 'cont', cls: 'primary' }, { label: 'Удалить её и начать новую', value: 'drop', cls: 'danger' }, { label: 'Отмена', value: null, cls: 'ghost' }]);
    if (a === 'cont') return go({ type: 'log' });
    if (a !== 'drop') return;
    S.draft = null;
  }
  const r = curRound();
  let roundId = null, newRound = null;
  if (!r) newRound = { cycle: 1, week: 1 };
  else if (roundDone(r).has(w.id)) {
    const a = await ask(`${w.name} уже есть в этой неделе`, `${roundLabel(r)}: эта тренировка уже записана.`, [
      { label: `Начать новую неделю (${nextWeekNo(r.cycle)})`, value: 'new', cls: 'primary' }, { label: 'Записать ещё раз в эту же неделю', value: 'same' }, { label: 'Отмена', value: null, cls: 'ghost' }]);
    if (!a) return;
    if (a === 'new') newRound = { cycle: r.cycle, week: nextWeekNo(r.cycle) };
    else roundId = r.id;
  } else roundId = r.id;
  const skip = new Set(S.skip[w.id] || []);
  S.draft = {
    workoutId: w.id, roundId, newRound, date: todayISO(), startedAt: Date.now(), editingSessionId: null,
    items: w.exIds.filter((id) => !skip.has(id) && EX(id)).map((id) => ({ exId: id, sets: Array.from({ length: num(EX(id).sets) || 3 }, () => ({ w: '', r: '' })) })),
  };
  save();
  UI.stack.pop();
  go({ type: 'log' });
};
ACT['set-add'] = (d) => {
  const it = S.draft.items[d.i];
  const lastW = it.sets.length ? it.sets[it.sets.length - 1].w : '';
  it.sets.push({ w: lastW, r: '' });
  save(); render(true);
};
ACT['goto-item'] = (d) => { const c = document.getElementById('it-' + d.i); if (c) window.scrollTo({ top: c.getBoundingClientRect().top + window.scrollY - 150, behavior: 'smooth' }); };
ACT['log-order'] = () => {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal"><h2>Порядок упражнений</h2><p>Потяни за ⠿ вверх или вниз. Новый порядок запомнится и в следующие разы.</p>
    <div class="card tight sortbox" data-sort="log">${logOrderList()}</div><div class="btns"><button class="btn primary block" data-close>Готово</button></div></div>`;
  back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) back.remove(); });
  document.body.appendChild(back);
  initSortable(back);
};
ACT['set-ok'] = (d) => {
  const it = S.draft.items[d.i], s = it.sets[d.j], ex = EX(it.exId);
  const editSeq = S.draft.editingSessionId ? (S.sessions.find((x) => x.id === S.draft.editingSessionId) || {}).seq : null;
  const { last } = prevEntryFor(it.exId, editSeq);
  if (num(s.r) > 0) { // уже записан — снять отметку
    s.r = ''; save(); render(true); return;
  }
  const ph = setPH(it, +d.j, last ? last.e.sets : [], progSug(ex, last ? last.e.sets : []));
  if (ph.r == null) { toast('Впиши повторы — в прошлый раз этого подхода не было'); return; }
  s.r = String(ph.r);
  if (ex.mode !== 'reps' && (s.w === '' || s.w == null) && ph.w != null) s.w = inVal(toPl(ex, ph.w));
  save(); render(true);
};
ACT['set-del'] = (d) => { S.draft.items[d.i].sets.splice(d.j, 1); save(); render(true); };
ACT['copy-last'] = (d) => {
  const it = S.draft.items[d.i];
  const editSeq = S.draft.editingSessionId ? (S.sessions.find((s) => s.id === S.draft.editingSessionId) || {}).seq : null;
  const { last } = prevEntryFor(it.exId, editSeq);
  if (!last) return;
  const exC = EX(it.exId); it.sets = last.e.sets.map((s) => ({ w: s.w != null ? inVal(toPl(exC, s.w)) : '', r: String(s.r) }));
  save(); render(true);
};
ACT['item-menu'] = async (d) => {
  const i = +d.i;
  const items = S.draft.items;
  const a = await ask(EX(items[i].exId).name, '', [
    { label: '↑ Выше', value: 'up' }, { label: '↓ Ниже', value: 'down' }, { label: 'Заменить упражнение', value: 'swap' },
    ...(EX(items[i].exId).mode !== 'reps' ? [{ label: barOf(EX(items[i].exId)) ? `Гриф: ${inVal(barOf(EX(items[i].exId)))} кг — изменить` : 'Пишу только блины (указать гриф)', value: 'bar' }] : []),
    { label: 'Убрать из сегодняшней тренировки', value: 'del', cls: 'danger' }, { label: 'Отмена', value: null, cls: 'ghost' }]);
  if (a === 'up' && i > 0) [items[i - 1], items[i]] = [items[i], items[i - 1]];
  if (a === 'down' && i < items.length - 1) [items[i + 1], items[i]] = [items[i], items[i + 1]];
  if (a === 'del') items.splice(i, 1);
  if (a === 'bar') {
    const ex = EX(items[i].exId), old = barOf(ex);
    const v = await formModal('Вес грифа', [{ key: 'bar', label: 'Сколько весит гриф, кг (0 — писать общий вес)', type: 'num', ph: '20' }], { bar: old || 20 });
    if (v) { const nb = num(v.bar) || 0; for (const s2 of items[i].sets) { const w = num(s2.w); if (w != null) s2.w = inVal(Math.round((w + old - nb) * 100) / 100); } ex.bar = nb || null; }
  }
  if (a === 'swap') { const id = await pickExercise(items.map((x) => x.exId)); if (id) items[i] = { exId: id, sets: Array.from({ length: num(EX(id).sets) || 3 }, () => ({ w: '', r: '' })) }; }
  save(); render(true);
};
ACT['item-add'] = async () => {
  const id = await pickExercise(S.draft.items.map((x) => x.exId));
  if (!id) return;
  S.draft.items.push({ exId: id, sets: Array.from({ length: num(EX(id).sets) || 3 }, () => ({ w: '', r: '' })) });
  save(); render(true);
  setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 50);
};
ACT.discard = async () => {
  const ed = S.draft.editingSessionId;
  if (!(await confirmBox(ed ? 'Отменить изменения?' : 'Отменить тренировку?', ed ? 'Тренировка останется как была.' : 'Записанные подходы не сохранятся.', ed ? 'Отменить изменения' : 'Удалить', true))) return;
  S.draft = null;
  save();
  UI.stack = [];
  render(); window.scrollTo(0, 0);
};
ACT.finish = async () => {
  const d = S.draft;
  if (!d) return;
  const a0 = await ask(d.editingSessionId && !d.resume ? 'Сохранить изменения?' : 'Завершить тренировку?', d.editingSessionId && !d.resume ? '' : 'Если ещё будешь делать подходы — лучше поставь на паузу. Завершённую тренировку тоже можно открыть и дописать.', [
    { label: d.editingSessionId && !d.resume ? 'Сохранить' : '✓ Да, завершить', value: 'fin', cls: 'good' }, { label: '⏸ Нет, на паузу', value: 'pause' }, { label: 'Вернуться к тренировке', value: null, cls: 'ghost' }]);
  if (a0 === 'pause') return ACT.pause();
  if (a0 !== 'fin') return;
  if (d.pausedAt) { d.pausedMs = (d.pausedMs || 0) + (Date.now() - d.pausedAt); d.pausedAt = null; }
  const entries = [];
  for (const it of d.items) {
    const ex = EX(it.exId);
    const sets = itemSets(it, ex);
    if (sets.length) {
      const e = { exId: it.exId, sets };
      if (it.raw && it.origSets && JSON.stringify(it.origSets) === JSON.stringify(sets)) e.raw = it.raw;
      entries.push(e);
    } else if (it.raw && !it.sets.some((s) => s.r !== '' || s.w !== '')) entries.push({ exId: it.exId, sets: [], raw: it.raw });
  }
  if (!entries.length) {
    const a = await ask('Ни одного подхода', 'Нечего сохранять. Удалить эту тренировку?', [{ label: 'Удалить', value: true, cls: 'danger' }, { label: 'Вернуться', value: false, cls: 'ghost' }]);
    if (a) {
      if (d.editingSessionId) S.sessions = S.sessions.filter((s) => s.id !== d.editingSessionId);
      S.draft = null; save(); UI.stack = []; render();
    }
    return;
  }
  let session;
  if (d.editingSessionId) {
    session = S.sessions.find((s) => s.id === d.editingSessionId);
    session.entries = entries;
    const oldDate = session.date;
    session.date = d.date;
    if (oldDate !== d.date) { syncDiaryTrain(oldDate); syncDiaryTrain(d.date); }
    if (d.resume) {
      const add = Math.round(activeMs(d) / 60000);
      const dur = (session.duration || 0) + add;
      if (add > 0 && dur <= 300) {
        session.duration = dur;
        syncDiaryTrain(d.date);
      }
    }
  } else {
    let roundId = d.roundId;
    if (!roundId || !RD(roundId)) {
      const nr = d.newRound || { cycle: (curRound() || { cycle: 1 }).cycle, week: nextWeekNo((curRound() || { cycle: 1 }).cycle) };
      const r = { id: uid(), cycle: nr.cycle, week: nr.week };
      S.rounds.push(r);
      roundId = r.id;
    }
    const dur = Math.round(activeMs(d) / 60000);
    session = { id: uid(), workoutId: d.workoutId, roundId, date: d.date, seq: nextSeq(), entries, duration: dur >= 5 && dur <= 300 ? dur : null };
    S.sessions.push(session);
    if (session.duration) {
      const day = (S.diary[d.date] = S.diary[d.date] || {});
      syncDiaryTrain(d.date);
    }
  }
  S.draft = null;
  save();
  // summary
  const lines = entries.map((e) => {
    const ex = EX(e.exId);
    const prior = historyOf(e.exId).filter((x) => x.s.seq < session.seq);
    const p = prior[prior.length - 1];
    const m = metricOf(ex, e.sets), pm = p ? metricOf(ex, p.e.sets) : null;
    const ch = m != null && pm ? m / pm - 1 : null;
    const c = p ? cmpSets(ex, p.e.sets, e.sets) : null;
    return { name: ex.name, txt: entryText(e), ch: c ? (c.dir > 0 ? 1 : c.dir < 0 ? -1 : 0) : ch, c };
  });
  const up = lines.filter((l) => l.ch > 0.0005).length, down = lines.filter((l) => l.ch < -0.0005).length;
  const tot = sessCompare(entries.map((e) => { const p = historyOf(e.exId).filter((x) => x.s.seq < session.seq).pop(); return p ? { ex: EX(e.exId), ref: p.e.sets, cur: e.sets } : null; }).filter(Boolean));
  UI.stack = [];
  UI.tab = 'train';
  render(); window.scrollTo(0, 0);
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal"><h2>💪 Тренировка сохранена</h2><p>${esc(workoutName(session.workoutId))} · ${esc(fmtDate(session.date, true))}${session.duration ? ' · ' + session.duration + ' мин' : ''}${tot.n ? '' : `<br>Прогресс: ▲ ${up} · ▼ ${down} · = ${lines.length - up - down}`}</p>${totalBigHTML(tot)}
    <div class="card tight">${lines.map((l) => `<div class="li"><div class="grow"><div class="t small">${esc(l.name)}</div><div class="s mono">${esc(l.txt)}</div></div><div class="r">${l.c ? cmpChip(l.c) : l.ch != null ? deltaChip(l.ch) : '<span class="tiny faint">новое</span>'}</div></div>`).join('')}</div>
    <div class="btns"><button class="btn primary block" data-close>Отлично</button><button class="btn block" data-resume>Ой, ещё не всё — открыть и дописать</button></div></div>`;
  back.addEventListener('click', (e) => {
    if (e.target.closest('[data-resume]')) { back.remove(); ACT['edit-session']({ id: session.id, resume: '1' }); return; }
    if (e.target === back || e.target.closest('[data-close]')) back.remove();
  });
  document.body.appendChild(back);
};
ACT['edit-session'] = async (d) => {
  if (S.draft) {
    const ok = await confirmBox('Есть незавершённая тренировка', 'Её придётся удалить, чтобы редактировать эту. Продолжить?', 'Удалить и редактировать', true);
    if (!ok) return;
  }
  const s = S.sessions.find((x) => x.id === d.id);
  const w0 = WK(s.workoutId);
  S.draft = {
    workoutId: s.workoutId, roundId: s.roundId, newRound: null, date: s.date || todayISO(), startedAt: Date.now(), editingSessionId: s.id, resume: !!d.resume,
    items: s.entries.map((e) => ({ exId: e.exId, raw: e.raw || null, origSets: e.sets, sets: e.sets.length ? e.sets.map((x) => ({ w: x.w != null ? inVal(toPl(EX(e.exId), x.w)) : '', r: String(x.r) })) : [{ w: '', r: '' }] })),
  };
  if (!s.date) S.draft.date = '';
  if (d.resume && w0) {
    const have = new Set(S.draft.items.map((x) => x.exId)), skip = new Set(S.skip[w0.id] || []);
    for (const id of w0.exIds) if (EX(id) && !have.has(id) && !skip.has(id)) S.draft.items.push({ exId: id, sets: Array.from({ length: num(EX(id).sets) || 3 }, () => ({ w: '', r: '' })) });
  }
  save();
  UI.stack = [];
  go({ type: 'log' });
};
ACT['delete-session'] = async (d) => {
  if (!(await confirmBox('Удалить тренировку?', 'Все подходы этой тренировки будут удалены.', 'Удалить', true))) return;
  S.sessions = S.sessions.filter((s) => s.id !== d.id);
  save(); back();
};
/* program editing */
ACT['ex-up'] = (d) => { const w = WK(d.w), i = +d.i; if (i > 0) [w.exIds[i - 1], w.exIds[i]] = [w.exIds[i], w.exIds[i - 1]]; save(); render(true); };
ACT['ex-down'] = (d) => { const w = WK(d.w), i = +d.i; if (i < w.exIds.length - 1) [w.exIds[i + 1], w.exIds[i]] = [w.exIds[i], w.exIds[i + 1]]; save(); render(true); };
ACT['ex-edit'] = async (d) => {
  const ex = EX(d.id);
  const extra = d.w ? [{ label: 'Убрать из тренировки (в запас)', value: 'pool', cls: 'danger' }] : [];
  const v = await exerciseForm('Упражнение', ex, extra);
  if (!v) return;
  if (v.__action === 'pool') {
    const w = WK(d.w);
    w.exIds = w.exIds.filter((x) => x !== d.id);
    if (!S.workouts.some((x) => x.exIds.includes(d.id)) && !S.pool.includes(d.id)) S.pool.push(d.id);
  } else Object.assign(ex, v);
  save(); render(true);
};
ACT['ex-add'] = async (d) => {
  const w = WK(d.w);
  const id = await pickExercise(w.exIds, true);
  if (!id) return;
  w.exIds.push(id);
  S.pool = S.pool.filter((x) => x !== id);
  save(); render(true);
};
ACT['w-rename'] = async (d) => {
  const w = WK(d.w);
  const v = await formModal('Название тренировки', [{ key: 'name', label: 'Название', ph: 'Тренировка 1' }], { name: w.name });
  if (v && v.name) { w.name = v.name; save(); render(true); }
};
ACT['w-move'] = (d) => {
  const i = S.workouts.findIndex((w) => w.id === d.w), j = i + Number(d.dir);
  if (j < 0 || j >= S.workouts.length) return;
  [S.workouts[i], S.workouts[j]] = [S.workouts[j], S.workouts[i]];
  save(); render(true);
};
ACT['w-delete'] = async (d) => {
  const w = WK(d.w);
  if (!(await confirmBox(`Удалить «${w.name}»?`, 'Записанные тренировки останутся в истории, упражнения уйдут в «Запас».', 'Удалить', true))) return;
  for (const id of w.exIds) if (!S.pool.includes(id)) S.pool.push(id);
  S.workouts = S.workouts.filter((x) => x.id !== w.id);
  save(); UI.editWorkout = false; back();
};
ACT['add-workout'] = async () => {
  const v = await formModal('Новая тренировка', [{ key: 'name', label: 'Название', ph: 'Тренировка ' + (S.workouts.length + 1) }], {});
  if (!v) return;
  const w = { id: uid(), name: v.name || 'Тренировка ' + (S.workouts.length + 1), exIds: [] };
  S.workouts.push(w);
  save();
  UI.editWorkout = true;
  go({ type: 'workout', id: w.id });
};
function exerciseForm(title, ex = {}, extra = []) {
  return formModal(title, [
    { key: 'name', label: 'Название' }, { key: 'muscle', label: 'Мышцы', ph: 'Грудь, Спина, Бицепс…' },
    { key: 'sets', label: 'Подходов', type: 'num', ph: '3' }, { key: 'reps', label: 'Повторы (цель)', ph: '8-12' },
    { key: 'bar', label: 'Вес грифа, кг — если записываешь только блины', type: 'num', ph: 'нет (пиши общий вес)' },
    { key: 'mode', label: 'Как считать прогресс', type: 'select', options: [{ value: 'weight', label: 'По весу и повторам' }, { value: 'reps', label: 'Только повторы (пресс, гравитрон, подтягивания)' }, { value: 'assist', label: 'Гравитрон: пишу противовес (меньше — лучше)' }] },
    { key: 'img', label: 'Картинка (начало и конец движения)', type: 'select', options: [
      { value: '', label: 'Автоматически' + (ex.name && imgRule({ name: ex.name }) ? ': ' + imgRule({ name: ex.name })[2] : '') },
      ...IMG_LIST.slice().sort((a, b) => a[2].localeCompare(b[2], 'ru')).map((r) => ({ value: r[1], label: r[2] })),
      { value: 'none', label: 'Без картинки' }] },
    { key: 'video', label: 'Ссылка на видео', type: 'url', ph: 'https://…' }, { key: 'note', label: 'Заметка', type: 'textarea' },
  ], { mode: 'weight', img: '', ...ex }, 'Сохранить', extra);
}
function pickExercise(exclude = [], allowNew = true) {
  return new Promise((res) => {
    const ex = new Set(exclude);
    const groups = S.workouts.map((w) => [w.name, w.exIds]).concat([['Запас', S.pool]]);
    const back = document.createElement('div');
    back.className = 'modal-back';
    const list = (q) => groups.map(([name, ids]) => {
      const items = ids.filter((id) => EX(id) && !ex.has(id) && (!q || EX(id).name.toLowerCase().includes(q)));
      if (!items.length) return '';
      return `<div class="section-title">${esc(name)}</div><div class="card tight">${items.map((id) => `<div class="li" data-pick="${id}"><div class="grow"><div class="t">${esc(EX(id).name)}</div><div class="s">${esc(EX(id).muscle || '')}</div></div></div>`).join('')}</div>`;
    }).join('') || '<div class="empty small">Ничего не найдено</div>';
    back.innerHTML = `<div class="modal"><h2>Выбери упражнение</h2><input class="inp" style="text-align:left" placeholder="Поиск" data-q>${allowNew ? '<div class="spacer"></div><button class="btn block" data-new>+ Новое упражнение</button>' : ''}<div data-list>${list('')}</div><div class="btns"><button class="btn ghost block" data-cancel>Отмена</button></div></div>`;
    back.querySelector('[data-q]').addEventListener('input', (e) => { back.querySelector('[data-list]').innerHTML = list(e.target.value.trim().toLowerCase()); });
    back.addEventListener('click', async (e) => {
      const p = e.target.closest('[data-pick]');
      if (p) { back.remove(); res(p.dataset.pick); return; }
      if (e.target.closest('[data-new]')) {
        back.remove();
        const v = await exerciseForm('Новое упражнение');
        if (!v || !v.name) return res(null);
        const id = uid();
        S.exercises[id] = { id, ...v };
        S.pool.push(id);
        save();
        res(id);
        return;
      }
      if (e.target.closest('[data-cancel]') || e.target === back) { back.remove(); res(null); }
    });
    document.body.appendChild(back);
  });
}
/* diary */
/* measures */
ACT['measure-new'] = () => go({ type: 'measure', date: null });
ACT['measure-edit'] = (d) => go({ type: 'measure', date: d.d });
ACT['measure-save'] = async () => {
  const scr = UI.stack[UI.stack.length - 1];
  const v = scr.form;
  if (!v.date) return toast('Укажи дату');
  const vals = {};
  for (const [k] of MFIELDS) if (v[k] != null && v[k] !== '') vals[k] = num(v[k]);
  const other = S.measures.find((m) => m.date === v.date && m.date !== scr.date);
  if (other && !(await confirmBox('Замер на эту дату уже есть', 'Заменить его?', 'Заменить', true))) return;
  S.measures = S.measures.filter((m) => m.date !== v.date && m.date !== scr.date);
  S.measures.push({ date: v.date, ...vals });
  S.measures.sort((a, b) => (a.date < b.date ? -1 : 1));
  if (vals.weight && !(S.diary[v.date] && num(S.diary[v.date].weight))) (S.diary[v.date] = S.diary[v.date] || {}).weight = vals.weight;
  save(); toast('Замер сохранён'); back();
};
ACT['measure-del'] = async (d) => {
  if (!(await confirmBox('Удалить замер?', fmtDate(d.d), 'Удалить', true))) return;
  S.measures = S.measures.filter((m) => m.date !== d.d);
  save(); back();
};
ACT['caliper-edit'] = async (d) => {
  S.caliper = S.caliper || [];
  const m = d.d ? S.caliper.find((x) => x.date === d.d) : null;
  const v = await formModal(m ? 'Калипер' : 'Новый замер калипером', [{ key: 'date', label: 'Дата (ГГГГ-ММ-ДД)', ph: todayISO() }, ...CFIELDS.map(([k, l]) => ({ key: k, label: l + ', мм', type: 'num' }))],
    m ? { ...m } : { date: todayISO() }, 'Сохранить', m ? [{ label: 'Удалить', value: 'del', cls: 'danger' }] : []);
  if (!v) return;
  S.caliper = S.caliper.filter((x) => x !== m);
  if (v.__action !== 'del') {
    const iso = anyToISO(v.date) || todayISO();
    S.caliper = S.caliper.filter((x) => x.date !== iso);
    const rec = { date: iso };
    for (const [k] of CFIELDS) if (v[k] != null) rec[k] = v[k];
    S.caliper.push(rec);
    S.caliper.sort((a, b) => (a.date < b.date ? -1 : 1));
  }
  save(); render(true);
};
ACT['kcal-sign'] = (d) => {
  const sign = +d.v, cur = Math.abs(num(S.goals.kcalChange) || 0);
  S.goals.kcalChange = sign === 0 ? 0 : sign * (cur || 10);
  save(); render(true);
};
ACT['weight-auto'] = () => { S.goals.weightAuto = true; save(); render(true); };
ACT['weight-manual'] = () => { const aw = autoWeight(); S.goals.weightAuto = false; if (aw) S.goals.weight = aw.v; save(); render(true); };
/* data */
ACT['photo-set'] = () => { UI.photoFor = 'hero'; document.getElementById('file-photo').click(); };
ACT['photo-del'] = async () => {
  if (!(await confirmBox('Убрать все свои фото с карточек?', 'Вместо них снова будет фигура с мышцами.', 'Убрать', true))) return;
  for (const k of heroKeys()) { IDB.del(k).catch(() => {}); delete IMGC[k]; }
  setHeroKeys([]); render(true);
};
ACT.accent = (d) => { try { localStorage.setItem('fitapp.accent', d.v); } catch (e) { /* ignore */ } applyAccent(d.v); render(true); };
ACT.imgmode = (d) => { LS.set('fitapp.imgmode', d.v); render(true); };
ACT['ex-photo'] = (d) => { UI.photoFor = 'ex:' + d.id; document.getElementById('file-photo').click(); };
ACT['ex-photo-del'] = async (d) => {
  const ex = EX(d.id);
  for (const i of [1, 2]) { IDB.del(`ex:${ex.id}:${i}`).catch(() => {}); delete IMGC[`ex:${ex.id}:${i}`]; }
  delete ex.ownImg; save(); render(true);
};
ACT['export-xlsx'] = () => exportXlsx();
ACT['import-xlsx'] = () => document.getElementById('file-xlsx').click();
ACT['export-json'] = () => {
  const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
  shareOrDownload(blob, `fitness-backup-${todayISO()}.json`);
};
ACT['import-json'] = () => document.getElementById('file-json').click();
ACT.reset = async () => {
  if (!(await confirmBox('Стереть все данные?', 'Это нельзя отменить. Сначала сохрани резервную копию.', 'Стереть всё', true))) return;
  if (!(await confirmBox('Точно?', 'Все тренировки, дневник и замеры будут удалены с телефона.', 'Да, стереть', true))) return;
  S = emptyState(); save(); UI.stack = []; UI.tab = 'train'; render();
};

/* ================= events ================= */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (e.target.closest('a[href]') && !e.target.closest('a[data-act]')) return; // video links
  e.preventDefault();
  const fn = ACT[el.dataset.act];
  if (fn) fn(el.dataset, el);
});
let saveT;
const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(save, 300); };
document.addEventListener('input', (e) => {
  const el = e.target;
  const b = el.dataset && el.dataset.bind;
  if (!b) return;
  if (b === 'set') {
    const it = S.draft.items[el.dataset.i];
    it.sets[el.dataset.j][el.dataset.k] = el.value;
    const ex = EX(it.exId);
    const editSeq = S.draft.editingSessionId ? (S.sessions.find((s) => s.id === S.draft.editingSessionId) || {}).seq : null;
    const dl = document.getElementById('delta-' + el.dataset.i);
    const last = prevEntryFor(it.exId, editSeq).last;
    if (dl) dl.innerHTML = deltaLine(it, ex, last);
    const row = document.getElementById(`set-${el.dataset.i}-${el.dataset.j}`);
    if (row) row.classList.toggle('ok', num(it.sets[el.dataset.j].r) > 0);
    refreshProgress(el.dataset.i);
    save();
    if (el.dataset.k === 'w') {
      const ls = last ? last.e.sets : [];
      document.querySelectorAll(`#it-${el.dataset.i} input[data-k="w"]`).forEach((inp) => {
        const j = +inp.dataset.j; const tw = wAbove(it, j); const sg = progSug(ex, ls); const p = sg ? { w: sg.w } : ls[j] || ls[ls.length - 1] || {};
        inp.placeholder = tw != null ? inVal(toPl(ex, tw)) : p.w != null ? inVal(toPl(ex, p.w)) : barOf(ex) ? 'блины' : 'кг';
      });
    }
    if (barOf(ex) || isAssist(ex)) {
      const ls2 = last ? last.e.sets : [], sg2 = progSug(ex, ls2);
      it.sets.forEach((_, j) => { const bh = document.getElementById(`bh-${el.dataset.i}-${j}`); if (bh) bh.innerHTML = setHint(it, ex, j, setPH(it, j, ls2, sg2)); });
    }
    saveSoon();
  } else if (b === 'diary') {
    const iso = el.dataset.d;
    const d = (S.diary[iso] = S.diary[iso] || {});
    const k = el.dataset.k;
    d[k] = k === 'notes' ? el.value : num(el.value);
    if (d[k] === null || d[k] === '') delete d[k];
    if (!Object.keys(d).length) delete S.diary[iso];
    const gc = goalsCalc();
    for (const [fk] of DFIELDS) {
      const gr = dayGrade(iso, fk, S.diary[iso] || {}, gc);
      const inp = document.querySelector(`[data-bind=diary][data-d="${iso}"][data-k="${fk}"]`);
      if (inp) inp.className = 'inp g-' + gr.c;
      const hint = document.getElementById(`gh-${iso}-${fk}`);
      if (hint) { hint.className = 'ghint g-' + gr.c; hint.textContent = gr.t; }
    }
    const sv = document.getElementById('saved-' + iso);
    if (sv) { sv.textContent = '✓ Сохранено'; sv.classList.add('flash'); clearTimeout(sv._t); sv._t = setTimeout(() => sv.classList.remove('flash'), 1200); }
    saveSoon();
  } else if (b === 'goal-abs') {
    const v = Math.abs(num(el.value) || 0), sign = (num(S.goals.kcalChange) || 0) > 0 ? 1 : -1;
    S.goals.kcalChange = v ? sign * v : 0;
    const o = document.getElementById('goals-out');
    if (o) o.innerHTML = goalsOutHTML();
    saveSoon();
  } else if (b === 'goal') {
    const k = el.dataset.k;
    S.goals[k] = k === 'goalText' ? el.value : num(el.value);
    const o = document.getElementById('goals-out');
    if (o) o.innerHTML = goalsOutHTML();
    saveSoon();
  } else if (b === 'mform') {
    const scr = UI.stack[UI.stack.length - 1];
    scr.form[el.dataset.k] = el.dataset.k === 'date' ? el.value : el.value;
    const f = {};
    for (const [k] of MFIELDS) f[k] = num(scr.form[k]);
    const c = document.getElementById('mcalc');
    if (c) c.innerHTML = mcalcText(measureCalc(f));
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  const b = el.dataset && el.dataset.bind;
  if (b === 'diary-pick' && el.value) { UI.diaryDate = el.value > todayISO() ? todayISO() : el.value; render(true); }
  else if (b === 'draft-date' && el.value) { S.draft.date = el.value; save(); render(true); }
  else if (b === 'cmp') { UI[el.dataset.k] = el.value; render(true); }
  else if (b === 'diary' || b === 'goal' || b === 'set') save();
});
// Enter on numeric fields → next field
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.matches('input.inp')) return;
  const all = [...document.querySelectorAll('main input.inp:not([type=date])')];
  const i = all.indexOf(e.target);
  if (i >= 0 && all[i + 1]) { e.preventDefault(); all[i + 1].focus(); }
});
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });

document.getElementById('file-xlsx').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const buf = await f.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellDates: false });
    const st = importWorkbook(wb);
    const msg = `Найдено: ${st.workouts.length} тренировок, ${Object.keys(st.exercises).length} упражнений, ${st.sessions.length} записанных тренировок, ${Object.keys(st.diary).length} дней дневника, ${st.measures.length} замеров.`;
    const has = S.workouts.length || S.sessions.length || Object.keys(S.diary).length;
    if (!(await confirmBox('Загрузить данные?', msg + (has ? ' Текущие данные в приложении будут заменены.' : ''), 'Загрузить'))) return;
    S = st; save(); UI.stack = []; UI.tab = 'train'; render(); window.scrollTo(0, 0);
    toast('Готово! Данные загружены');
  } catch (err) {
    console.error(err);
    ask('Не получилось прочитать файл', String(err && err.message || err), [{ label: 'Понятно', value: 1, cls: 'primary' }]);
  }
});
document.getElementById('file-photo').addEventListener('change', async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  const target = UI.photoFor || 'hero';
  try {
    if (target === 'hero') {
      const keys = heroKeys();
      for (const f of files.slice(0, 20)) { const k = 'hero:' + uid(); const v = await fileToDataURL(f, 1000); await IDB.set(k, v); IMGC[k] = v; keys.push(k); }
      setHeroKeys(keys);
      toast(`Добавлено фото: ${Math.min(files.length, 20)}`);
    } else {
      const ex = EX(target.slice(3));
      const fs = files.slice(0, 2);
      for (let i = 0; i < fs.length; i++) { const k = `ex:${ex.id}:${i + 1}`; const v = await fileToDataURL(fs[i], 800); await IDB.set(k, v); IMGC[k] = v; }
      ex.ownImg = fs.length;
      save();
      toast(fs.length === 2 ? 'Фото поставлены: 1 — начало, 2 — конец' : 'Фото поставлено');
    }
    render(true);
  } catch (err) { ask('Не получилось', 'Не удалось открыть или сохранить фото.', [{ label: 'Понятно', value: 1, cls: 'primary' }]); }
});
document.getElementById('file-json').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data || !data.v || !data.exercises) throw new Error('Это не резервная копия приложения');
    if (!(await confirmBox('Восстановить из копии?', `Копия от ${data.updated ? fmtDate(data.updated.slice(0, 10)) : '?'}: ${data.sessions.length} тренировок, ${Object.keys(data.diary || {}).length} дней дневника. Текущие данные будут заменены.`, 'Восстановить'))) return;
    S = Object.assign(emptyState(), data);
    S.goals = Object.assign(defaultGoals(), data.goals || {});
    save(); UI.stack = []; render(); toast('Восстановлено');
  } catch (err) {
    ask('Не получилось', String(err.message || err), [{ label: 'Понятно', value: 1, cls: 'primary' }]);
  }
});

/* ================= Excel import ================= */
function sheetRows(ws) {
  if (!ws || !ws['!ref']) return [];
  const rg = XLSX.utils.decode_range(ws['!ref']);
  rg.s = { r: 0, c: 0 };
  ws['!ref'] = XLSX.utils.encode_range(rg);
  return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
}
const cellAt = (ws, r, c) => ws[XLSX.utils.encode_cell({ r, c })];
const findSheet = (wb, re) => { const n = wb.SheetNames.find((x) => re.test(x)); return n ? wb.Sheets[n] : null; };
const cleanHdr = (h) => String(h ?? '').replace(/^[^A-Za-zА-Яа-яЁё0-9]+/, '').trim().toLowerCase();

function importWorkbook(wb) {
  const st = emptyState();
  const wsT = findSheet(wb, /^тренировк/i) || wb.Sheets[wb.SheetNames[0]];
  importTrainings(wsT, st, findSheet(wb, /^журнал/i));
  const wsD = findSheet(wb, /^дневник/i);
  if (wsD) importDiary(wsD, st);
  const wsM = findSheet(wb, /^замер/i);
  if (wsM) importMeasures(wsM, st);
  const wsG = findSheet(wb, /^цел/i);
  if (wsG) importGoals(wsG, st);
  fixVideos(st); st.vfix1 = 8; for (const ex of Object.values(st.exercises || {})) if (barDefault(ex)) ex.bar = 20; st.bfix1 = 1; for (const ex of Object.values(st.exercises || {})) if (/гравитрон|подтягиван/i.test(ex.name || '')) ex.mode = 'assist'; st.afix1 = 1; fixTargets(st); st.tfix1 = 1;
  if (!st.workouts.length && !Object.keys(st.diary).length) throw new Error('Не нашёл в файле листы «Тренировки» или «Дневник».');
  return st;
}
function importTrainings(ws, st, wsJ) {
  if (!ws) return;
  const rows = sheetRows(ws);
  const hdr = rows[0] || [];
  const cols = [];
  for (let c = 5; c < hdr.length; c++) {
    const h = hdr[c];
    if (h == null || /служебн/i.test(String(h))) break;
    cols.push({ c, h: String(h) });
  }
  let mode = 'none', cur = null;
  const rowEx = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const a = row[0] == null ? '' : String(row[0]).trim();
    if (!a) { if (mode === 'w') mode = 'pool'; continue; }
    if (/^мышца$/i.test(a)) break;
    if (/^■?\s*запас/i.test(a)) { mode = 'pool'; continue; }
    const restEmpty = row.slice(1, 5).every((v) => v == null || v === '');
    const dataEmpty = cols.every(({ c }) => row[c] == null || row[c] === '');
    const groupish = row.slice(1, 4).every((v) => v == null || v === '') && (dataEmpty || /^дата/i.test(String(row[4] ?? '')));
    if ((/тренировк/i.test(a) && restEmpty && dataEmpty) || (/тренировк/i.test(a) && groupish) || a.startsWith('■')) {
      let name = a.replace(/^■\s*/, '');
      const m = name.match(/^(\d+)\s*тренировка$/i);
      if (m) name = 'Тренировка ' + m[1];
      cur = { id: uid(), name, exIds: [] };
      Object.defineProperty(cur, '_row', { value: r, enumerable: false });
      st.workouts.push(cur);
      mode = 'w';
      continue;
    }
    const cell = cellAt(ws, r, 0);
    const comment = cell && cell.c && cell.c[0] ? String(cell.c[0].t || '').replace(/^.*?:\s*\n?/, '').trim() : '';
    const muscle = row[1] != null ? String(row[1]).trim() : '';
    const id = uid();
    st.exercises[id] = {
      id, name: a, muscle, reps: row[2] != null ? String(row[2]).trim() : '', sets: num(row[3]),
      video: cell && cell.l && cell.l.Target ? cell.l.Target : '', note: comment,
      mode: /пресс/i.test(muscle) || /гравитрон|подтягиван/i.test(a) ? 'reps' : 'weight',
    };
    if (mode === 'w' && cur) cur.exIds.push(id); else st.pool.push(id);
    rowEx.push({ r, id, wid: mode === 'w' && cur ? cur.id : null });
  }
  // rounds and sessions
  let lastCycle = 1, lastWeek = 0, seq = 0;
  const dateMap = {};
  if (wsJ) {
    const jr = sheetRows(wsJ);
    const jh = (jr[0] || []).map(cleanHdr);
    const ci = (re) => jh.findIndex((x) => re.test(x));
    const cN = ci(/^№/), cD = ci(/^дата/), cW = ci(/^тренировка/);
    if (cN >= 0 && cD >= 0 && cW >= 0) for (const row of jr.slice(1)) {
      if (!row || row[cN] == null) continue;
      const iso = anyToISO(row[cD]);
      if (iso) dateMap[row[cN] + '|' + String(row[cW] || '').trim()] = iso;
    }
  }
  cols.forEach(({ c, h }, j) => {
    const mc = h.match(/цикл\s*(\d+)/i), mw = h.match(/нед\.?\s*(\d+)/i);
    let cycle = mc ? +mc[1] : lastCycle;
    let week = mw ? +mw[1] : null;
    if (!mc && !mw) week = (cycle === lastCycle ? lastWeek : 0) + 1;
    const cells = rowEx.map((x) => ({ ...x, v: (rows[x.r] || [])[c] })).filter((x) => {
      if (x.v == null || x.v === '') return false;
      const s = String(x.v).trim();
      return s && !/^[-—–\s]+$/.test(s) && s !== '0';
    });
    if (cycle !== lastCycle) lastWeek = 0;
    lastCycle = cycle;
    if (week != null) lastWeek = week;
    if (!cells.length) return;
    const round = { id: uid(), cycle, week };
    st.rounds.push(round);
    const byW = new Map();
    for (const x of cells) {
      const key = x.wid || '__pool';
      if (!byW.has(key)) byW.set(key, []);
      byW.get(key).push(x);
    }
    const order = st.workouts.map((w) => w.id).concat(['__pool']);
    for (const key of order) {
      if (!byW.has(key)) continue;
      const wid = key === '__pool' ? null : key;
      const wname = wid ? st.workouts.find((w) => w.id === wid).name : 'Доп. упражнения';
      const entries = byW.get(key).map((x) => {
        const ex = st.exercises[x.id];
        if (typeof x.v === 'number') {
          const raw = x.v > 30000 && x.v < 80000 ? fmtDate(excelSerialToISO(x.v)) : String(x.v);
          return { exId: x.id, sets: [], raw };
        }
        const raw = String(x.v).trim();
        const parts = raw.split(' | ');
        const p = parseNotation(parts[0], ex.mode);
        const e = { exId: x.id, sets: p.sets };
        if (!p.ok || fmtSets(p.sets) !== parts[0]) e.raw = parts[0];
        return e;
      });
      let date = dateMap[(j + 1) + '|' + wname] || null, duration = null;
      const wObj = wid && st.workouts.find((w) => w.id === wid);
      if (wObj && wObj._row != null) {
        const cell = String((rows[wObj._row] || [])[c] ?? '');
        const dm = cell.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); if (dm) date = `${dm[3]}-${pad(dm[2])}-${pad(dm[1])}`;
        const mm = cell.match(/(\d+)\s*мин/); if (mm) duration = +mm[1];
      }
      st.sessions.push({ id: uid(), workoutId: wid, roundId: round.id, date, duration, seq: ++seq, entries });
    }
  });
  st.seq = seq;
}
function importDiary(ws, st) {
  const rows = sheetRows(ws);
  const hi = rows.findIndex((r) => r && r.some((v) => /дата/i.test(String(v ?? ''))));
  if (hi < 0) return;
  const h = rows[hi].map(cleanHdr);
  const find = (re, not) => h.findIndex((x) => re.test(x) && !(not && not.test(x)));
  const c = {
    date: find(/^дата/), weight: find(/^вес/, /средн/), kcal: find(/^ккал/), protein: find(/^белк/), sleep: find(/^сон/),
    trainMin: find(/^тренировк/), steps: find(/^шаг/), notes: find(/^заметк/),
  };
  for (const row of rows.slice(hi + 1)) {
    if (!row) continue;
    const iso = anyToISO(row[c.date]);
    if (!iso) continue;
    const d = {};
    for (const k of ['weight', 'kcal', 'protein', 'sleep', 'trainMin', 'steps']) {
      if (c[k] < 0) continue;
      const v = num(row[c[k]]);
      if (v != null && v !== 0) d[k] = k === 'sleep' ? r2(v) : v;
    }
    if (c.notes >= 0 && row[c.notes] != null && String(row[c.notes]).trim()) d.notes = String(row[c.notes]).trim();
    if (Object.keys(d).length) st.diary[iso] = Object.assign(st.diary[iso] || {}, d);
  }
}
function importMeasures(ws, st) {
  const rows = sheetRows(ws);
  const hi = rows.findIndex((r) => r && /дата/i.test(String(r[0] ?? '')) && r.some((v) => /талия/i.test(String(v ?? ''))));
  if (hi < 0) return;
  const h = rows[hi].map(cleanHdr);
  const map = {
    la: /^левая рука/, ra: /^правая рука/, chest: /^грудь/, waistT: /^талия напр/, waist: /^талия$/, belly: /^живот \(/,
    pelvis: /^таз/, thigh: /^бедро/, calf: /^голень/, neck: /^шея/, weight: /^вес/,
  };
  const ci = {};
  for (const k in map) ci[k] = h.findIndex((x) => map[k].test(x));
  let end = rows.length;
  for (let r = hi + 1; r < rows.length; r++) {
    const a = String((rows[r] || [])[0] ?? '');
    if (/калипер|^\W*дата/i.test(a)) { end = r; break; }
  }
  for (const row of rows.slice(hi + 1, end)) {
    if (!row) continue;
    const iso = anyToISO(row[0]);
    if (!iso) continue;
    const m = { date: iso };
    let any = false;
    for (const k in ci) if (ci[k] >= 0) { const v = num(row[ci[k]]); if (v != null && v > 0) { m[k] = v; any = true; } }
    if (any) st.measures.push(m);
  }
  st.measures.sort((a, b) => (a.date < b.date ? -1 : 1));
  // калипер
  const ki = rows.findIndex((r, i) => i > hi && r && /дата/i.test(String(r[0] ?? '')) && r.some((v) => /пупок/i.test(String(v ?? ''))));
  if (ki >= 0) {
    const kh = rows[ki].map(cleanHdr);
    const kc = Object.fromEntries(CFIELDS.map(([k, , re]) => [k, kh.findIndex((x) => re.test(x))]));
    for (const row of rows.slice(ki + 1)) {
      if (!row) continue;
      const iso = anyToISO(row[0]);
      if (!iso) { if (row[0] != null && String(row[0]).trim()) break; continue; }
      const m = { date: iso };
      let any = false;
      for (const k in kc) if (kc[k] >= 0) { const v = num(row[kc[k]]); if (v != null) { m[k] = v; any = true; } }
      if (any) st.caliper.push(m);
    }
    st.caliper.sort((a, b) => (a.date < b.date ? -1 : 1));
  }
}
function importGoals(ws, st) {
  const rows = sheetRows(ws);
  const G = st.goals;
  const map = [
    [/^рост/, 'height'], [/^вес, кг/, 'weight'], [/^возраст/, 'age'], [/^процент жира/, 'fat'], [/^бытовая активн/, 'act'],
    [/^переваривание/, 'tef'], [/^тренировок в неделю/, 'perWeek'], [/^длительность трен/, 'trainMin'], [/^изменение калорий/, 'kcalChange'],
    [/^белок, г/, 'proteinPerLbm'], [/^жиры, г/, 'fatPerKg'], [/^желаемый процент/, 'targetFat'], [/^сон, часов/, 'sleepGoal'], [/^шагов в день/, 'stepsGoal'],
  ];
  for (const row of rows) {
    if (!row || row[0] == null) continue;
    const l = cleanHdr(row[0]);
    if (/моя цель/.test(l)) { if (row[1]) G.goalText = String(row[1]); continue; }
    const f = map.find(([re]) => re.test(l));
    if (!f) continue;
    let v = num(row[1]);
    if (v == null) continue;
    if ((f[1] === 'kcalChange' || f[1] === 'targetFat') && Math.abs(v) < 1) v = r1(v * 100);
    if (G['_' + f[1]]) continue;
    G[f[1]] = v;
    G['_' + f[1]] = true;
  }
  for (const k of Object.keys(G)) if (k.startsWith('_')) delete G[k];
}

/* ================= Excel export ================= */
function setDateCells(ws, colIdx, fromRow = 1) {
  const rg = XLSX.utils.decode_range(ws['!ref']);
  for (let r = fromRow; r <= rg.e.r; r++) {
    const a = XLSX.utils.encode_cell({ r, c: colIdx });
    const cell = ws[a];
    if (cell && typeof cell.v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cell.v)) ws[a] = { t: 'n', v: isoToSerial(cell.v), z: 'dd.mm.yyyy' };
  }
}
function exportXlsx() {
  try {
    const wb = XLSX.utils.book_new();
    // Тренировки
    const head = ['▶ Упражнение', '📖 Мышцы', 'Повторы', 'Подходы', '📌 Последняя запись', ...S.rounds.map(roundHeader)];
    const aoa = [head];
    const links = [];
    const exRow = (id) => {
      const ex = EX(id);
      const st = exStats(id);
      const row = [ex.name, ex.muscle || '', ex.reps || '', ex.sets ?? '', st.last ? entryText(st.last.e) : ''];
      for (const r of S.rounds) {
        const txt = S.sessions.filter((s) => s.roundId === r.id).sort((a, b) => a.seq - b.seq)
          .flatMap((s) => s.entries.filter((e) => e.exId === id && entryHasData(e)).map(entryText));
        row.push(txt.join(' | '));
      }
      if (ex.video) links.push([aoa.length, ex.video]);
      aoa.push(row);
    };
    for (const w of S.workouts) {
      const gr = [/тренировк/i.test(w.name) ? w.name : '■ ' + w.name, '', '', '', 'дата · время'];
      for (const r of S.rounds) {
        const ss = S.sessions.filter((x) => x.roundId === r.id && x.workoutId === w.id).sort((a, b) => a.seq - b.seq);
        gr.push(ss.map((x) => [x.date ? x.date.split('-').reverse().join('.') : '', x.duration ? x.duration + ' мин' : ''].filter(Boolean).join(' · ')).filter(Boolean).join(' | '));
      }
      aoa.push(gr);
      w.exIds.filter(EX).forEach(exRow);
    }
    const poolIds = S.pool.filter(EX).concat(Object.keys(S.exercises).filter((id) => !S.pool.includes(id) && !S.workouts.some((w) => w.exIds.includes(id)) && historyOf(id).length));
    if (poolIds.length) { aoa.push([]); aoa.push(['■ Запас (не в программе)']); poolIds.forEach(exRow); }
    const wsT = XLSX.utils.aoa_to_sheet(aoa);
    for (const [r, url] of links) { const c = wsT[XLSX.utils.encode_cell({ r, c: 0 })]; if (c) c.l = { Target: url }; }
    wsT['!cols'] = [{ wch: 34 }, { wch: 16 }, { wch: 8 }, { wch: 8 }, { wch: 18 }, ...S.rounds.map(() => ({ wch: 15 }))];
    XLSX.utils.book_append_sheet(wb, wsT, 'Тренировки');

    // Журнал
    const J = [['№ недели', 'Неделя', 'Дата', 'Тренировка', 'Упражнение', 'Запись', 'Подход', 'Вес, кг', 'Повторы', 'Сила (оценка)']];
    const ridx = new Map(S.rounds.map((r, i) => [r.id, i + 1]));
    for (const s of [...S.sessions].sort((a, b) => a.seq - b.seq)) {
      const r = RD(s.roundId);
      for (const e of s.entries) {
        const ex = EX(e.exId) || { name: '?' };
        const base = [ridx.get(s.roundId) || '', roundLabel(r), s.date || '', workoutName(s.workoutId), ex.name, entryText(e)];
        if (!e.sets.length) J.push([...base, '', '', '', '']);
        e.sets.forEach((x, i) => J.push([...base, i + 1, x.w ?? '', x.r, x.w > 0 && x.r > 0 ? r1(x.w * (1 + x.r / 30)) : '']));
      }
    }
    const wsJ = XLSX.utils.aoa_to_sheet(J);
    setDateCells(wsJ, 2);
    wsJ['!cols'] = [{ wch: 9 }, { wch: 18 }, { wch: 11 }, { wch: 16 }, { wch: 34 }, { wch: 20 }, { wch: 7 }, { wch: 8 }, { wch: 8 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsJ, 'Журнал');

    // Прогресс
    const P = [['Тренировка', 'Упражнение', 'Занятий', 'Первая запись', 'Последняя запись', 'Лучший подход', 'Объём: старт, кг', 'Объём: сейчас, кг', 'С начала, %', 'К прошлому разу, %', 'Статус']];
    const groups = S.workouts.map((w) => [w.name, w.exIds]).concat([['Запас', poolIds]]);
    for (const [gname, ids] of groups) for (const id of ids) {
      const ex = EX(id); if (!ex) continue;
      const st = exStats(id); if (!st.count) continue;
      P.push([gname, ex.name, st.count, entryText(st.first.e), entryText(st.last.e), st.best ? bestSet(ex, st.best.e.sets) : '', st.start ?? '', st.now ?? '',
        st.fromStart != null ? r1(st.fromStart * 100) : '', st.toPrev != null ? r1(st.toPrev * 100) : '', st.status]);
    }
    const wsP = XLSX.utils.aoa_to_sheet(P);
    wsP['!cols'] = [{ wch: 16 }, { wch: 34 }, { wch: 8 }, { wch: 18 }, { wch: 18 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsP, 'Прогресс');

    // Дневник
    const gc = goalsCalc();
    const D = [['📅 Дата', '⚖️ Вес, кг', '🔥 Ккал', '💪 Белки', '😴 Сон, ч', '🏋️ Тренировка, мин', '👟 Шаги', '📝 Заметки', '🎯 Цель, ккал', '± к цели', '⚖️ Вес, среднее за 7 дней']];
    for (const iso of Object.keys(S.diary).sort()) {
      const d = S.diary[iso];
      D.push([iso, d.weight ?? '', d.kcal ?? '', d.protein ?? '', d.sleep ?? '', d.trainMin ?? '', d.steps ?? '', d.notes ?? '', gc.kcal ?? '', d.kcal && gc.kcal ? d.kcal - gc.kcal : '', avg7(iso) ?? '']);
    }
    const wsD = XLSX.utils.aoa_to_sheet(D);
    setDateCells(wsD, 0);
    wsD['!cols'] = [{ wch: 11 }, { wch: 9 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 10 }, { wch: 8 }, { wch: 28 }, { wch: 10 }, { wch: 9 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsD, 'Дневник');

    // Недели
    const Wk = [['📅 Неделя с', 'по', 'Дней с весом', '⚖️ Вес средний', 'Мин', 'Макс', '± кг к прошлой неделе', '± % веса', 'Дней с едой', '🔥 Ккал в среднем', '💪 Белки в среднем', '😴 Сон в среднем', '🏋️ Тренировок', '👟 Шаги в среднем', '🧮 Реальное поддержание, ккал']];
    for (const x of weeksTable()) Wk.push([x.start, x.end, x.wDays, x.weight ?? '', x.min ?? '', x.max ?? '', x.dW ?? '', x.dWPct != null ? r2(x.dWPct * 100) : '', x.foodDays, x.kcal ?? '', x.protein ?? '', x.sleep ?? '', x.trainings, x.steps ?? '', x.maint ?? '']);
    const wsW = XLSX.utils.aoa_to_sheet(Wk);
    setDateCells(wsW, 0); setDateCells(wsW, 1);
    XLSX.utils.book_append_sheet(wb, wsW, 'Недели');

    // Замеры
    const M = [['📅 Дата', ...MFIELDS.map(([, l]) => (l === 'Вес' ? '⚖️ Вес' : l)), 'ИМТ', '% жира', 'Сухая масса, кг', 'Живот: ± от первого замера']];
    const firstBelly = (S.measures.find((m) => m.belly) || {}).belly;
    for (const m of S.measures) {
      const c = measureCalc(m);
      M.push([m.date, ...MFIELDS.map(([k]) => m[k] ?? ''), c.bmi ?? '', c.fat ?? '', c.lbm ?? '', m.belly && firstBelly ? r1(m.belly - firstBelly) : '']);
    }
    const wsM = XLSX.utils.aoa_to_sheet(M);
    if ((S.caliper || []).length) {
      XLSX.utils.sheet_add_aoa(wsM, [[], ['📐 Замеры калипером, мм'], ['📅 Дата', ...CFIELDS.map(([, l]) => l), 'Сумма'], ...S.caliper.map((m) => [m.date, ...CFIELDS.map(([k]) => m[k] ?? ''), calSum(m)])], { origin: -1 });
    }
    setDateCells(wsM, 0);
    XLSX.utils.book_append_sheet(wb, wsM, 'Замеры');

    // Цели
    const g = S.goals, o = gc;
    const G = [['Мои данные', 'Значение'], ...GFIELDS.map(([k, l]) => [l, g[k] ?? '']), ['🏁 Моя цель', g.goalText || ''], [], ['Расчёт', 'Значение'],
      ['Сухая масса (всё, кроме жира), кг', o.lbm ?? ''], ['Основной обмен, ккал', o.bmr ?? ''], ['Основной обмен для сравнения, ккал', o.bmrMs ?? ''],
      ['Расход в день без тренировки, ккал', o.rest ?? ''], ['Расход в день с тренировкой, ккал', o.train ?? ''], ['Поддержание по формулам, ккал', o.maint ?? ''],
      ['Поддержание по твоим данным, ккал', o.maintReal ?? 'мало данных'], ['Поддержание по всей истории, ккал', o.maintAll ?? ''],
      ['🔥 Цель по калориям, ккал в день (средняя)', o.kcal ?? ''], ['   для справки: в день с тренировкой', o.kcalTrain ?? ''], ['   для справки: в день без тренировки', o.kcalRest ?? ''],
      ['💪 Белки, г', o.protein ?? ''], ['🥑 Жиры, г', o.fatG ?? ''], ['🍞 Углеводы, г', o.carbs ?? ''], ['Дефицит в день, ккал', o.deficit ?? ''],
      ['Жира уходит в месяц, кг', o.fatMonth ?? '—'], ['Нужно сбросить жира до цели, кг', o.toLose ?? ''], ['Месяцев до цели (примерно)', o.months ?? '—'],
      ['Рефид: углеводы в день загрузки, г', o.refeed ?? '']];
    const wsG = XLSX.utils.aoa_to_sheet(G);
    wsG['!cols'] = [{ wch: 38 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, wsG, 'Цели');

    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    shareOrDownload(blob, `Фитнес_${todayISO()}.xlsx`);
  } catch (err) {
    console.error(err);
    ask('Не получилось выгрузить', String(err.message || err), [{ label: 'Понятно', value: 1, cls: 'primary' }]);
  }
}
async function shareOrDownload(blob, filename) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 3000);
}

function fixVideos(st) {
  if (typeof VIDEO_FIX === 'undefined') return false;
  let ch = false;
  if (typeof RENAME_FIX !== 'undefined') for (const ex of Object.values(st.exercises || {})) for (const [re, nm] of RENAME_FIX) if (re.test(ex.name || '')) { if (!ex.img) { const r = imgRule(ex); if (r) ex.img = r[1]; } ex.name = nm; ch = true; }
  for (const ex of Object.values(st.exercises || {})) {
    const n = String(ex.name || '').toLowerCase();
    const f = VIDEO_FIX.find((r) => r[0].test(n));
    if (f && ex.video !== f[1] && (f[2].includes('*') || f[2].includes(ex.video || ''))) { ex.video = f[1]; ch = true; }
  }
  return ch;
}
/* ================= boot ================= */
if ((S.vfix1 || 0) < 8) { fixVideos(S); S.vfix1 = 8; save(); }
if (!S.ifix1) { // новая картинка для отведения руки с манжетой (раньше была закреплена старая)
  for (const ex of Object.values(S.exercises)) if (ex.img === 'Standing_Low-Pulley_Deltoid_Raise' && /манжет|в кроссовере с манжетой/i.test(ex.name || '')) ex.img = '';
  S.ifix1 = 1; save();
}
if (!S.cfix1) { // ролик для пресса → подъём ног в упоре на локтях (по просьбе)
  const NM = 'Подъём ног в упоре на локтях (стул капитана)';
  const isRoll = (e) => e && /раскатка ролика|ролик катать/i.test(e.name || '');
  if (!Object.values(S.exercises).some((e) => e.name === NM)) for (const w of S.workouts) {
    const k = w.exIds.findIndex((id) => isRoll(EX(id))); if (k < 0) continue;
    const old = w.exIds[k], id = uid();
    S.exercises[id] = { id, name: NM, muscle: 'Пресс', sets: 3, reps: '10-15', mode: 'reps', img: '', video: typeof yt === 'function' ? yt('подъём ног в упоре на локтях стул капитана техника') : '' };
    w.exIds[k] = id;
    if (!S.workouts.some((x) => x.exIds.includes(old)) && !S.pool.includes(old)) S.pool.push(old);
    if (S.draft && S.draft.workoutId === w.id) S.draft.items.forEach((it, j) => { if (it.exId === old && !it.sets.some((x) => num(x.r) > 0)) S.draft.items[j] = { exId: id, sets: [{ w: '', r: '' }, { w: '', r: '' }, { w: '', r: '' }] }; });
    break;
  }
  S.cfix1 = 1; save();
}
if (!S.afix1) { // гравитрон: брусья и подтягивания — противовес
  for (const ex of Object.values(S.exercises)) if (/гравитрон|подтягиван/i.test(ex.name || '') && ex.mode !== 'assist') ex.mode = 'assist';
  S.afix1 = 1; save();
}
if (!S.ifix2) { // новая картинка для диагонального разгибания (раньше закреплялась старая)
  for (const ex of Object.values(S.exercises)) if (ex.img === 'Cable_One_Arm_Tricep_Extension' && /диагональное разгибание|трицепс стоя одной/i.test(ex.name || '')) ex.img = '';
  S.ifix2 = 1; save();
}
if (!S.wfix1) { repairMissingWeights(); S.wfix1 = 1; save(); }
if (!S.tfix1) { fixTargets(S); S.tfix1 = 1; save(); }
function barDefault(ex) { return ex.mode !== 'reps' && ex.bar == null && /штанг/i.test(ex.name || '') && !/смит/i.test(ex.name || ''); }
if (!S.bfix1) {
  for (const ex of Object.values(S.exercises)) if (barDefault(ex)) {
    ex.bar = 20;
    if (S.draft) for (const it of S.draft.items) if (it.exId === ex.id) for (const s2 of it.sets) { const w = num(s2.w); if (w != null && w >= 20) s2.w = inVal(w - 20); }
  }
  S.bfix1 = 1; save();
}
if (!S.tfix2) { // тренировка, начатая до обновления: добавить недостающие пустые подходы
  if (S.draft && !S.draft.editingSessionId) for (const it of S.draft.items) { const ex = EX(it.exId), n = ex && num(ex.sets); if (n) while (it.sets.length < n) it.sets.push({ w: '', r: '' }); }
  S.tfix2 = 1; save();
}
if (S.draft && !S.draft.pausedAt) UI.stack = [{ type: 'log' }];
render();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // автообновление: при каждом открытии приложения проверяем новую версию и перезапускаемся на неё
  let reloadPending = false;
  const hadController = !!navigator.serviceWorker.controller;
  const doReload = () => { const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName); if (typing || document.querySelector('.modal-back')) { reloadPending = true; return; } save(); location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) doReload(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (reloadPending) doReload(); else check(); } });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => {});
}
// test hook
window.__fit = { get S() { return S; }, importWorkbook, parseNotation, fmtSets, set S(v) { S = v; save(); render(); } };
