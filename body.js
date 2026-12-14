'use strict';
/* Схема мышц: фигура спереди и сзади, нужные группы подсвечиваются. Рисунок свой, без внешних файлов. */
const BODY = (() => {
  // Левая половина тела (x < 60); правая — зеркальная копия.
  const FRONT = [
    ['deltF', 'M40 42 C31 42 26 48 25.5 58 C30 60.5 35 58.5 38 55 C41 51 42 46 40 42 Z'],
    ['chest', 'M58.5 43 L43 44 C38.5 48 38 56 42 61 C48 64.5 55 64 58.5 61.5 Z'],
    ['biceps', 'M26.5 61 C23.5 67 23.5 77 26.5 83 C31 83 34 77 34 69 C34 64 31 61 26.5 61 Z'],
    ['forearm', 'M24.5 86 C21.5 93 20.5 103 21.5 113 L26.5 113 C29.5 105 31.5 95 30.5 87 Z'],
    ['abs', 'M51 65.5 h7.5 v9 h-7.5 Z M51 76.5 h7.5 v9 h-7.5 Z M51 87.5 h7.5 v9 h-7.5 Z M51 98.5 L58.5 98.5 L58.5 112 L53.5 109 Z'],
    ['obliques', 'M41.5 64.5 L49 66 L49 106 C45 98 41.5 82 41.5 64.5 Z'],
    ['quads', 'M45 113 C39 123 37 141 40 160 C44 164.5 50 164.5 53 160 C56.5 145 56.5 126 55.5 115 Z'],
    ['adductors', 'M57 114 C58.5 125 59 138 58.5 149 L59.6 149 L59.6 111 Z'],
    ['calvesF', 'M42.5 169 C40.5 181 41.5 196 44 209 L49.5 209 C52.5 196 53.5 181 51.5 169 Z'],
  ];
  const BACK = [
    ['traps', 'M59.6 31 L52 36 L39.5 43 L51 46.5 L56 60 L59.6 67 Z'],
    ['deltR', 'M40 42 C31 42 26 48 25.5 58 C30 60.5 35 58.5 38 55 C41 51 42 46 40 42 Z'],
    ['triceps', 'M26.5 61 C23.5 67 23.5 77 26.5 83 C31 83 34 77 34 69 C34 64 31 61 26.5 61 Z'],
    ['forearm', 'M24.5 86 C21.5 93 20.5 103 21.5 113 L26.5 113 C29.5 105 31.5 95 30.5 87 Z'],
    ['lats', 'M42 48.5 C38 54.5 38 64.5 41 74.5 C45 80.5 51 86 57.5 88 L57.5 71 C54 62.5 50 53 42 48.5 Z'],
    ['lowerback', 'M52.5 87.5 L59.6 89.5 L59.6 101 L51.5 101 Z'],
    ['glutes', 'M44 102 C40 108 40 117 44 123 C50 126 56 124 59.6 119 L59.6 103 C54 100.5 48 100.5 44 102 Z'],
    ['hams', 'M43 127 C40 137 40 150 42 160 L52.5 160 C56 150 57 138 57 127 C52 129 47 129 43 127 Z'],
    ['calves', 'M41 168 C38 176 38 188 42 196 C46 200 51 198.5 53 190 C55 180 54 172 51 166 Z'],
  ];
  const NEUTRAL_F = '<ellipse cx="60" cy="19" rx="10.5" ry="12.5"/><path d="M53.5 30 L66.5 30 L67.5 39 L52.5 39 Z"/><path d="M52 36 L40.5 43 L52 41.5 Z M68 36 L79.5 43 L68 41.5 Z"/><ellipse cx="24" cy="119" rx="3.6" ry="5.2"/><ellipse cx="96" cy="119" rx="3.6" ry="5.2"/><ellipse cx="47" cy="165" rx="4.6" ry="3.4"/><ellipse cx="73" cy="165" rx="4.6" ry="3.4"/><ellipse cx="47" cy="215" rx="6" ry="3.5"/><ellipse cx="73" cy="215" rx="6" ry="3.5"/>';
  const NEUTRAL_B = '<ellipse cx="60" cy="19" rx="10.5" ry="12.5"/><path d="M53.5 30 L66.5 30 L67.5 36 L52.5 36 Z"/><ellipse cx="24" cy="119" rx="3.6" ry="5.2"/><ellipse cx="96" cy="119" rx="3.6" ry="5.2"/><ellipse cx="47.5" cy="163.5" rx="5" ry="3"/><ellipse cx="72.5" cy="163.5" rx="5" ry="3"/><path d="M45 198 L50 198 L50 210 L45 210 Z M70 198 L75 198 L75 210 L70 210 Z"/><ellipse cx="47" cy="215" rx="6" ry="3.5"/><ellipse cx="73" cy="215" rx="6" ry="3.5"/>';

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
      <radialGradient id="${id}h" cx="42%" cy="32%" r="75%"><stop offset="0" stop-color="#ffc79a"/><stop offset=".4" stop-color="#ff8b42"/><stop offset=".85" stop-color="#e5621f"/><stop offset="1" stop-color="#b9541f"/></radialGradient>
      <radialGradient id="${id}m" cx="42%" cy="32%" r="75%"><stop offset="0" stop-color="#6a6b75"/><stop offset=".6" stop-color="#4d4e56"/><stop offset="1" stop-color="#3b3c43"/></radialGradient>
      <radialGradient id="${id}n" cx="45%" cy="35%" r="80%"><stop offset="0" stop-color="#5a5b64"/><stop offset="1" stop-color="#3b3c43"/></radialGradient>
      <filter id="${id}s" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation=".45"/></filter>
      <filter id="${id}g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur in="SourceGraphic" stdDeviation=".9" result="soft"/><feGaussianBlur in="SourceAlpha" stdDeviation="3" result="b"/><feFlood flood-color="#ff7a2f" flood-opacity=".7"/><feComposite in2="b" operator="in" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="soft"/></feMerge></filter></defs>`;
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
