'use strict';
/* Схема мышц: фигура спереди и сзади, нужные группы подсвечиваются. Рисунок свой, без внешних файлов. */
const BODY = (() => {
  // Левая половина тела (x < 60); правая — зеркальная копия.
  const FRONT = [
    ['deltF', 'M41 40 C30 39 22 45 20.5 56 C25 59.5 31 58 35 54 C39 49 42 44 41 40 Z'],
    ['chest', 'M58.5 41 L41 42 C35 46 34.5 55 39 60.5 C46 64 54 63.5 58.5 61 Z'],
    ['lats', 'M38 61 C37 67 39.5 74 43.5 79 L45.5 64 Z'],
    ['biceps', 'M21.5 59 C18.5 66 18.5 76 21.5 82 C26 82 29 76 29 68 C29 63 26 59 21.5 59 Z'],
    ['forearm', 'M19.5 85 C17 92 16.5 102 17.5 112 L22.5 112 C25 104 27 94 26 86 Z'],
    ['abs', 'M51.5 65.5 h7 v9 h-7 Z M51.5 76.5 h7 v9 h-7 Z M51.5 87.5 h7 v9 h-7 Z M51.5 98.5 L58.5 98.5 L58.5 112 L54 109 Z'],
    ['obliques', 'M45.5 64.5 L50 66 L50 106 C47.8 99 46.2 90 45.8 80 C45.6 74 45.4 69 45.5 64.5 Z'],
    ['quads', 'M47.5 113 C42.5 123 41.5 141 44 159 C47.5 163.5 51.5 163.5 54 159 C57 145 57 126 56.5 115 Z'],
    ['adductors', 'M57.3 114 C58.6 125 59 138 58.6 149 L59.6 149 L59.6 111 Z'],
    ['calvesF', 'M44.5 169 C43 181 44 196 46 209 L50 209 C52.5 196 53.5 181 52 169 Z'],
  ];
  const BACK = [
    ['traps', 'M59.6 30 L51 35 L36 41 L50 46 L55.5 60 L59.6 68 Z'],
    ['deltR', 'M41 40 C30 39 22 45 20.5 56 C25 59.5 31 58 35 54 C39 49 42 44 41 40 Z'],
    ['triceps', 'M21.5 59 C18.5 66 18.5 76 21.5 82 C26 82 29 76 29 68 C29 63 26 59 21.5 59 Z'],
    ['forearm', 'M19.5 85 C17 92 16.5 102 17.5 112 L22.5 112 C25 104 27 94 26 86 Z'],
    ['lats', 'M38 46 C32.5 53 33.5 64 38.5 74 C43.5 82 50 88 57.5 91 L57.5 70 C53 60 47 51 38 46 Z'],
    ['lowerback', 'M52 90.5 L59.6 92.5 L59.6 102 L51.5 102 Z'],
    ['glutes', 'M46.5 103 C43 108.5 43 117 46.5 122.5 C51.5 125.5 56.5 124 59.6 119 L59.6 104 C55 101.5 50 101.5 46.5 103 Z'],
    ['hams', 'M45 127 C42.5 137 42.5 150 44 160 L53 160 C56 150 57 138 57 127 C53 129 48.5 129 45 127 Z'],
    ['calves', 'M43.5 168 C41 176 41 188 44.5 196 C48 200 51.5 198.5 53 190 C55 180 54 172 51.5 166 Z'],
  ];
  const NEUTRAL_F = '<ellipse cx="60" cy="19" rx="10" ry="12.5"/><path d="M54 30 L66 30 L67 39 L53 39 Z"/><path d="M52 35.5 L37 41 L52 41.5 Z M68 35.5 L83 41 L68 41.5 Z"/><ellipse cx="19.5" cy="118" rx="3.5" ry="5.2"/><ellipse cx="100.5" cy="118" rx="3.5" ry="5.2"/><ellipse cx="48.5" cy="165" rx="4.4" ry="3.4"/><ellipse cx="71.5" cy="165" rx="4.4" ry="3.4"/><ellipse cx="48" cy="215" rx="5.6" ry="3.4"/><ellipse cx="72" cy="215" rx="5.6" ry="3.4"/>';
  const NEUTRAL_B = '<ellipse cx="60" cy="19" rx="10" ry="12.5"/><path d="M54 30 L66 30 L67 36 L53 36 Z"/><ellipse cx="19.5" cy="118" rx="3.5" ry="5.2"/><ellipse cx="100.5" cy="118" rx="3.5" ry="5.2"/><ellipse cx="49" cy="163.5" rx="4.8" ry="3"/><ellipse cx="71" cy="163.5" rx="4.8" ry="3"/><path d="M46.5 198 L50.5 198 L50.5 210 L46.5 210 Z M69.5 198 L73.5 198 L73.5 210 L69.5 210 Z"/><ellipse cx="48" cy="215" rx="5.6" ry="3.4"/><ellipse cx="72" cy="215" rx="5.6" ry="3.4"/>';

  const ALIAS = {
    deltF: ['deltF', 'delts', 'deltM'], deltR: ['deltR', 'delts', 'deltM'], calvesF: ['calves'],
  };
  const on = (key, set) => (ALIAS[key] || [key]).some((k) => set.has(k));

  function view(parts, neutral, set, id) {
    // силуэт: тёмная кромка снаружи + тело цвета «стыков», чтобы мышцы плавно в него переходили
    let sil = '';
    for (const [, d] of parts) sil += `<path d="${d}"/><g transform="translate(120 0) scale(-1 1)"><path d="${d}"/></g>`;
    let g = `<g fill="#15161a" stroke="#15161a" stroke-width="4.2" stroke-linejoin="round">${sil}</g><g fill="#3b3c43" stroke="#3b3c43" stroke-width="2.6" stroke-linejoin="round">${sil}</g><g fill="url(#${id}n)">${neutral}</g>`;
    // мышцы: мягкий объём без резких контуров; рабочие — рыжие, с размытым краем и свечением
    let hot = '';
    for (const [key, d] of parts) {
      const hit = on(key, set);
      const path = `<path d="${d}" fill="url(#${id}${hit ? 'h' : 'm'})"/>`;
      const pair = path + `<g transform="translate(120 0) scale(-1 1)">${path}</g>`;
      if (hit) hot += pair; else g += pair;
    }
    g = `<g filter="url(#${id}s)">${g}</g>`;
    if (hot) g += `<g filter="url(#${id}g)">${hot}</g>`;
    return g;
  }
  let n = 0;
  /* side: 'front' | 'back' | 'both' | 'auto' */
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
      <radialGradient id="${id}h" cx="42%" cy="32%" r="75%"><stop offset="0" style="stop-color:var(--acc-hi)"/><stop offset=".4" style="stop-color:var(--accent)"/><stop offset=".85" style="stop-color:var(--accent)"/><stop offset="1" style="stop-color:var(--acc-lo)"/></radialGradient>
      <radialGradient id="${id}m" cx="42%" cy="32%" r="75%"><stop offset="0" stop-color="#6a6b75"/><stop offset=".6" stop-color="#4d4e56"/><stop offset="1" stop-color="#3b3c43"/></radialGradient>
      <radialGradient id="${id}n" cx="45%" cy="35%" r="80%"><stop offset="0" stop-color="#5a5b64"/><stop offset="1" stop-color="#3b3c43"/></radialGradient>
      <filter id="${id}s" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation=".45"/></filter>
      <filter id="${id}g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur in="SourceGraphic" stdDeviation=".9" result="soft"/><feGaussianBlur in="SourceAlpha" stdDeviation="3" result="b"/><feFlood style="flood-color:var(--accent)" flood-opacity=".7"/><feComposite in2="b" operator="in" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="soft"/></feMerge></filter></defs>`;
    if (side === 'both') {
      return `<svg class="body ${cls}" viewBox="0 0 240 226" aria-hidden="true">${defs}<g>${view(FRONT, NEUTRAL_F, set, id)}</g><g transform="translate(120 0)">${view(BACK, NEUTRAL_B, set, id)}</g></svg>`;
    }
    let vb = '14 2 92 222';
    if (zoom) {
      const upper = ['deltF', 'delts', 'deltM', 'deltR', 'chest', 'biceps', 'triceps', 'abs', 'obliques', 'forearm', 'traps', 'lats', 'lowerback'];
      const lower = ['quads', 'hams', 'glutes', 'calves', 'adductors'];
      const u = upper.some((k) => set.has(k)), l = lower.some((k) => set.has(k));
      if (u && !l) vb = '14 2 92 130';
      else if (l && !u) vb = (set.has('calves') && !set.has('quads') && !set.has('hams') && !set.has('glutes')) ? '20 140 80 84' : '14 92 92 128';
    }
    return `<svg class="body ${cls}" viewBox="${vb}" aria-hidden="true">${defs}${side === 'back' ? view(BACK, NEUTRAL_B, set, id) : view(FRONT, NEUTRAL_F, set, id)}</svg>`;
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
