// Лицо крупно: нарисовано для этого сайта. Зоны: z = зона карты, part = мелкая часть для ритма, side = сторона на картинке.
window.FACE = (() => {
  const mir = d => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (m, x, y) => `${400 - +x} ${y}`);
  const both = (z, d, part) => [{z, d, side: 'L', part}, {z, d: mir(d), side: 'R', part}];
  const oval = 'M200 62 C292 62 320 142 318 222 C316 302 298 372 258 410 C238 430 219 440 200 440 C181 440 162 430 142 410 C102 372 84 302 82 222 C80 142 108 62 200 62 Z';
  const deco = [
    {c: 'neck', d: 'M152 420 L148 515 L252 515 L248 420 Q200 452 152 420 Z'},
    {c: 'hair', d: 'M82 214 C74 112 128 36 200 36 C272 36 326 112 318 214 C310 160 286 112 200 108 C114 112 90 160 82 214 Z'}
  ];
  const regions = [
    ...both('ears', 'M90 224 C62 206 50 262 60 296 C68 324 88 334 100 318 C96 290 94 258 90 224 Z'),
    {z: 'forehead', d: 'M80 104 H320 V172 H80 Z', clip: true},
    ...both('temples', 'M80 168 Q114 172 122 198 Q116 226 82 232 Z', null).map(r => (r.clip = true, r)),
    ...both('cheeks', 'M92 250 Q140 236 170 262 L172 330 Q140 354 104 338 Q92 300 92 250 Z').map(r => (r.clip = true, r)),
    {z: 'jaw', d: 'M96 338 Q140 360 160 388 L240 388 Q260 360 304 338 L330 470 L70 470 Z', clip: true},
    ...both('brows', 'M116 182 Q144 158 180 168 Q184 176 179 181 Q148 172 121 192 Z'),
    ...both('eyes', 'M120 214 Q148 190 178 214 Q148 234 120 214 Z'),
    {z: 'nose', d: 'M190 196 L210 196 L222 288 Q234 300 226 312 Q214 320 200 314 Q186 320 174 312 Q166 300 178 288 Z'},
    ...both('nose', 'M176 298 Q168 308 180 313 Q193 314 196 304 Q189 293 176 298 Z', 'nostril'),
    {z: 'mouth', d: 'M158 350 Q180 336 200 344 Q220 336 242 350 Q200 357 158 350 Z'},
    {z: 'mouth', d: 'M158 350 Q200 357 242 350 Q222 380 200 382 Q178 380 158 350 Z'}
  ];
  const vb = '0 0 400 520';
  const pupils = '<circle cx="149" cy="213" r="8"/><circle cx="251" cy="213" r="8"/>';
  // Готовый SVG. cls: класс зон, id: уникальный id для обрезки по овалу лица.
  const svg = (o = {}) => {
    const cls = o.cls || 'z', id = o.id || 'fc';
    const reg = r => `<path class="${cls}" data-z="${r.z}"${r.part ? ` data-part="${r.part}"` : ''} data-side="${r.side || ''}" d="${r.d}"${r.clip ? ` clip-path="url(#${id})"` : ''}/>`;
    const ears = regions.filter(r => r.z === 'ears'), low = regions.filter(r => r.z !== 'ears' && r.clip), up = regions.filter(r => r.z !== 'ears' && !r.clip);
    return `<svg viewBox="${vb}" role="img" aria-label="Лицо"><defs><clipPath id="${id}"><path d="${oval}"/></clipPath></defs>`
      + `<path class="fdeco" d="${deco[0].d}"/>${ears.map(reg).join('')}<path class="fbase" d="${oval}"/>${low.map(reg).join('')}`
      + `<path class="fhair" d="${deco[1].d}"/>${up.map(reg).join('')}<g class="fpup">${pupils}</g><path class="fol" d="${oval}"/><g class="dots"></g></svg>`;
  };
  return {vb, oval, deco, regions, pupils, svg};
})();
