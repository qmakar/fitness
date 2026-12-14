'use strict';
/* Комиксный атлет: серый, с чёрным контуром и бликами; рабочие мышцы горят рыжим.
   Персонаж нарисован для этого приложения (своя графика, без внешних файлов). */
const BODY = (() => {
  // [ключ мышцы | null, путь, {hl: блик, cloth: на ткани, fill: свой цвет}] — левая половина (x < 100), правая зеркальная.
  const FRONT = [
    ['traps', 'M90 60 C82 70 70 76 58 80 L74 86 L92 80 Z'],
    [null, 'M88 54 L112 54 L117 78 L83 78 Z', { center: true }],
    ['lats', 'M63 106 C58 124 62 142 70 156 L79 151 L77 112 Z'],
    ['obliques', 'M77 118 C72 136 72 158 80 180 L90 182 L88 120 Z'],
    ['abs', 'M88.5 121 Q96 117 99.5 121 L99.5 135 Q94 137 88.5 135 Z', { hl: 'M90.5 123 Q95 121 97.5 123 L97.5 126 Q94 125 90.5 127 Z' }],
    ['abs', 'M88.5 139 L99.5 139 L99.5 152 Q94 154 88.5 152 Z', { hl: 'M90.5 141 L97.5 141 L97.5 143.5 Q94 143 90.5 144.5 Z' }],
    ['abs', 'M88.5 156 L99.5 156 L99.5 169 Q94 171 88.5 169 Z', { hl: 'M90.5 158 L97.5 158 L97.5 160.5 Q94 160 90.5 161.5 Z' }],
    ['abs', 'M88.5 173 L99.5 173 L99.5 198 Q92 192 88.5 184 Z'],
    ['chest', 'M99.5 82 L72 82 C61 90 59 107 66 117 C76 125 92 125 99.5 119 Z', { hl: 'M74 89 C81 86 89 86 94 89 C87 91 80 94 72 99 Z' }],
    ['deltF', 'M64 77 C47 77 37 90 37 111 C46 117 56 113 62 105 C68 96 70 86 64 77 Z', { hl: 'M49 86 C53 82 58 82 61 85 C56 88 51 93 46 99 Z' }],
    ['triceps', 'M37.5 114 C31 125 29 141 32.5 156 L37 157 C34 143 35 127 41 115 Z'],
    ['biceps', 'M41 114 C35 125 34 141 37 156 C45 159 52 151 54 139 C55 127 50 116 41 114 Z', { hl: 'M42 124 C45 120 49 121 50 125 C47 128 44 133 42 138 Z' }],
    ['forearm', 'M35 159 C29 173 28 191 31 207 L45 207 C50 193 52 175 49 161 Z', { hl: 'M37 167 C39 165 42 166 42 169 C40 176 38 184 37 192 Z' }],
    [null, 'M30 207 L46 207 L47 219 L29 219 Z', { fill: '#2b2c31', lines: 'M30 211 L46 213 M30 215 L47 216' }],
    [null, 'M28.5 219 C24 228 26 240 34 242 C42 244 48 236 47 225 L47 219 Z'],
    ['adductors', 'M95 258 C99 275 99 293 97 308 L100 308 L100 256 Z'],
    ['quads', 'M64 252 C55 273 55 306 62 328 C70 336 86 336 93 328 C99 306 99 277 96 256 Z', { hl: 'M68 266 C72 261 77 263 76 269 C72 278 70 290 68 301 Z' }],
    [null, 'M66 330 C70 341 88 341 92 330 C86 336 72 336 66 330 Z'],
    ['calvesF', 'M66 342 C60 359 62 381 68 395 L86 395 C92 381 94 359 88 342 C82 348 72 348 66 342 Z', { hl: 'M70 352 C73 349 76 350 76 354 C73 362 71 371 70 380 Z' }],
    [null, 'M64 395 L90 395 C93 400 91 403.5 86 403.5 L57 403.5 C55 400 58 396 64 395 Z'],
  ];
  const SHORTS_F = '<path d="M69 192 L131 192 L139 254 L106 258 L100 240 L94 258 L61 254 Z" fill="url(#ID-cl)" stroke="#0c0c0f" stroke-width="2.4" stroke-linejoin="round"/><path d="M69 199 L131 199" stroke="#0c0c0f" stroke-width="1.6"/><path d="M76 205 C78 225 80 240 84 252" stroke="#45464d" stroke-width="1.2" fill="none"/>';

  const BACK = [
    ['traps', 'M99.5 56 L90 61 L61 78 L83 87 L92 111 L99.5 124 Z', { hl: 'M86 68 L95 63 L94 70 L84 76 Z' }],
    [null, 'M88 52 L112 52 L115 64 L85 64 Z', { center: true }],
    ['lats', 'M70 91 C61 104 61 127 68 147 C76 161 88 171 99.5 175 L99.5 129 C92 112 82 98 70 91 Z', { hl: 'M70 102 C73 98 78 100 79 104 C75 112 72 122 70 132 Z' }],
    ['lowerback', 'M89 168 L99.5 173 L99.5 197 L87 197 Z'],
    ['deltR', 'M64 77 C47 77 37 90 37 111 C46 117 56 113 62 105 C68 96 70 86 64 77 Z', { hl: 'M49 86 C53 82 58 82 61 85 C56 88 51 93 46 99 Z' }],
    ['triceps', 'M41 114 C35 125 34 141 37 156 C45 159 52 151 54 139 C55 127 50 116 41 114 Z', { hl: 'M42 124 C45 120 49 121 50 125 C47 128 44 133 42 138 Z' }],
    [null, 'M37.5 114 C31 125 29 141 32.5 156 L37 157 C34 143 35 127 41 115 Z'],
    ['forearm', 'M35 159 C29 173 28 191 31 207 L45 207 C50 193 52 175 49 161 Z'],
    [null, 'M30 207 L46 207 L47 219 L29 219 Z', { fill: '#2b2c31', lines: 'M30 211 L46 213 M30 215 L47 216' }],
    [null, 'M28.5 219 C24 228 26 240 34 242 C42 244 48 236 47 225 L47 219 Z'],
    ['hams', 'M64 256 C57 277 57 303 63 324 L95 324 C99 304 99 279 97 259 C86 263 74 263 64 256 Z', { hl: 'M68 268 C72 264 76 266 75 271 C71 281 69 292 68 303 Z' }],
    [null, 'M64 326 L94 326 L92 338 L66 338 Z'],
    ['calves', 'M64 340 C56 354 57 374 66 386 C74 394 86 392 90 382 C96 368 94 352 88 340 C80 344 72 344 64 340 Z', { hl: 'M68 350 C71 346 75 348 75 352 C71 360 69 368 68 376 Z' }],
    [null, 'M70 386 L86 386 L88 397 L68 397 Z'],
    [null, 'M62 397 L92 397 L92 403.5 L58 403.5 Z'],
  ];
  const SHORTS_B = '<path d="M69 194 L131 194 L139 256 L100 258 L61 256 Z" fill="url(#ID-cl)" stroke="#0c0c0f" stroke-width="2.4" stroke-linejoin="round"/><path d="M69 201 L131 201" stroke="#0c0c0f" stroke-width="1.6"/>';
  const GLUTES = 'M71 203 C62 216 64 238 76 246 C88 251 98 246 99.5 238 L99.5 207 C90 199 79 197 71 203 Z';

  const ALIAS = { deltF: ['deltF', 'delts', 'deltM'], deltR: ['deltR', 'delts', 'deltM'], calvesF: ['calves'] };
  const on = (key, set) => key && (ALIAS[key] || [key]).some((k) => set.has(k));
  const OUT = 'stroke="#0c0c0f" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
  const mirror = (s) => s + `<g transform="translate(200 0) scale(-1 1)">${s}</g>`;

  function layer(parts, set, id, front) {
    let g = '', hot = '';
    for (const [key, d, o = {}] of parts) {
      const hit = on(key, set);
      const fill = o.fill || (hit ? `url(#${id}-or)` : o.cloth ? `url(#${id}-cl)` : `url(#${id}-sk)`);
      let s = `<path d="${d}" fill="${fill}" ${OUT}/>`;
      if (o.lines) s += `<path d="${o.lines}" stroke="#55565d" stroke-width="1.1" fill="none"/>`;
      if (o.hl) s += `<path d="${o.hl}" fill="${hit ? '#ffe4cc' : '#ffffff'}" opacity="${hit ? '.75' : '.5'}"/>`;
      const block = o.center ? s : mirror(s);
      if (hit) hot += block; else g += block;
    }
    return { g, hot };
  }
  function head(id, front) {
    let h = `<ellipse cx="100" cy="34" rx="19" ry="24" fill="url(#${id}-sk)" ${OUT}/><path d="M89 18 C93 13 99 12 103 13 C97 16 93 20 90 26 Z" fill="#fff" opacity=".55"/>`;
    if (front) h += `<g filter="url(#${id}-eg)"><path d="M85 34 L96 37.5 L95 42 L86.5 39.5 Z" fill="#ffd2ad"/><path d="M115 34 L104 37.5 L105 42 L113.5 39.5 Z" fill="#ffd2ad"/></g>`;
    else h += '<path d="M100 66 L100 160" stroke="#0c0c0f" stroke-width="1.4" opacity=".6"/>';
    return h;
  }
  function figure(set, id, front) {
    const parts = front ? FRONT : BACK;
    // порядок: торс и руки → голова → ноги → шорты (поверх бёдер)
    const cut = parts.findIndex((p) => p[0] === (front ? 'adductors' : 'hams'));
    const first = parts.slice(0, cut), legs = parts.slice(cut);
    const a = layer(first, set, id, front), b = layer(legs, set, id, front);
    let shorts = (front ? SHORTS_F : SHORTS_B).replace(/ID/g, id);
    let glute = '';
    if (!front) {
      const hit = set.has('glutes');
      glute = mirror(`<path d="${GLUTES}" fill="url(#${id}-${hit ? 'or' : 'cl'})" ${OUT}/>` + (hit ? '<path d="M76 210 C80 206 86 206 88 209 C83 212 79 216 76 221 Z" fill="#ffe4cc" opacity=".7"/>' : '<path d="M76 210 C80 206 86 206 88 209 C83 212 79 216 76 221 Z" fill="#fff" opacity=".12"/>'));
      if (hit) glute = `<g filter="url(#${id}-g)">${glute}</g>`;
    }
    const base = mirror(`<path d="M86 72 L63 76 C56 92 56 113 61 131 C65 151 69 173 68 197 L100 197 L100 72 Z" fill="url(#${id}-bs)" ${OUT}/>`);
    return base + a.g + head(id, front) + b.g + (b.hot ? `<g filter="url(#${id}-g)">${b.hot}</g>` : '') + shorts + glute + (a.hot ? `<g filter="url(#${id}-g)">${a.hot}</g>` : '');
  }
  let n = 0;
  /* side: 'front' | 'back' | 'both' | 'auto'; zoom — крупнее нужная часть тела (для маленьких картинок) */
  function svg(keys, side = 'auto', cls = '', zoom = false) {
    const set = new Set(keys);
    const id = 'bm' + ++n;
    const backKeys = ['traps', 'deltR', 'triceps', 'lats', 'lowerback', 'glutes', 'hams', 'calves'];
    const frontKeys = ['deltF', 'delts', 'deltM', 'chest', 'biceps', 'abs', 'obliques', 'quads', 'adductors', 'forearm'];
    if (side === 'auto') {
      const f = frontKeys.filter((k) => set.has(k)).length, b = backKeys.filter((k) => set.has(k)).length;
      side = b > f ? 'back' : 'front';
    }
    const defs = `<defs>
      <linearGradient id="${id}-sk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c3c5cc"/><stop offset=".45" stop-color="#8e9098"/><stop offset="1" stop-color="#5c5e66"/></linearGradient>
      <linearGradient id="${id}-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc590"/><stop offset=".45" stop-color="#ff7a2f"/><stop offset="1" stop-color="#c2430a"/></linearGradient>
      <linearGradient id="${id}-bs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c7e86"/><stop offset="1" stop-color="#4a4c53"/></linearGradient>
      <linearGradient id="${id}-cl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#46474e"/><stop offset="1" stop-color="#1f2025"/></linearGradient>
      <filter id="${id}-g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="3" result="b"/><feFlood flood-color="#ff7a2f" flood-opacity=".8"/><feComposite in2="b" operator="in" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <filter id="${id}-eg" x="-60%" y="-200%" width="220%" height="500%"><feGaussianBlur stdDeviation="1.6" result="b"/><feFlood flood-color="#ff7a2f"/><feComposite in2="b" operator="in" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
    if (side === 'both') {
      return `<svg class="body ${cls}" viewBox="18 6 364 402" aria-hidden="true">${defs}<g>${figure(set, id, true)}</g><g transform="translate(182 0)">${figure(set, id, false)}</g></svg>`;
    }
    let vb = '18 6 164 402';
    if (zoom) {
      const upper = ['deltF', 'delts', 'deltM', 'deltR', 'chest', 'biceps', 'triceps', 'abs', 'obliques', 'forearm', 'traps', 'lats', 'lowerback'];
      const lower = ['quads', 'hams', 'glutes', 'calves', 'adductors'];
      const u = upper.some((k) => set.has(k)), l = lower.some((k) => set.has(k));
      if (u && !l) vb = '22 8 156 240';
      else if (l && !u) vb = (set.has('calves') && !set.has('quads') && !set.has('hams') && !set.has('glutes')) ? '30 250 140 158' : '24 186 152 222';
    }
    return `<svg class="body ${cls}" viewBox="${vb}" aria-hidden="true">${defs}${figure(set, id, side !== 'back')}</svg>`;
  }

  /* Какие мышцы работают: по полю «Мышцы» и названию упражнения */
  function keysFor(ex) {
    const m = String((ex && ex.muscle) || '').toLowerCase();
    const nm = String((ex && ex.name) || '').toLowerCase();
    const k = new Set();
    const t = m + ' | ' + nm;
    if (/груд/.test(m)) k.add('chest');
    if (/спина \(верх\)|верх спин|трапец/.test(t)) { k.add('traps'); k.add('deltR'); }
    else if (/спин/.test(m)) { k.add('lats'); k.add('traps'); }
    if (/дельт|плеч/.test(m)) {
      if (/передн/.test(m)) k.add('deltF');
      if (/средн/.test(m)) k.add('deltM');
      if (/задн(?!яя поверх)/.test(m)) k.add('deltR');
      if (!/передн|средн|задн(?!яя поверх)/.test(m)) k.add('delts');
    }
    if (/бицепс(?! бедр)/.test(m)) { k.add('biceps'); k.add('forearm'); }
    if (/трицепс/.test(m)) k.add('triceps');
    if (/ягодиц/.test(m)) k.add('glutes');
    if (/квадри/.test(m)) k.add('quads');
    if (/задняя поверхность|бицепс бедр/.test(m)) k.add('hams');
    if (/икр/.test(m)) k.add('calves');
    if (/пресс/.test(m)) { k.add('abs'); if (/кос/.test(nm)) k.add('obliques'); }
    if (/^ноги$/.test(m.trim())) { k.add('quads'); k.add('adductors'); }
    if (/скромн|сведение ног|приведен/.test(nm)) { k.clear(); k.add('adductors'); }
    if (/отведение бедр|жопа|абдуктор/.test(nm)) k.add('glutes');
    if (/румынск|становая/.test(nm)) { k.add('hams'); k.add('glutes'); k.add('lowerback'); }
    if (/гиперэ/.test(nm)) { k.add('lowerback'); k.add('glutes'); k.add('hams'); }
    if (/присед|leg press|жим ног/.test(nm)) { k.add('quads'); k.add('glutes'); }
    if (/подтягив|пулл|тяга верхн/.test(nm)) { k.add('lats'); k.add('biceps'); }
    if (/брусья|жим лёж|жим леж|жим штанги|жим гантел.*леж/.test(nm)) k.add('triceps');
    if (/косые|мяч кос/.test(nm)) k.add('obliques');
    return [...k];
  }
  return { svg, keysFor };
})();
