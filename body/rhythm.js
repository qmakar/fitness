// Ритм-разминка: плитки падают под музыку, двигаешь частью тела в момент касания линии.
(() => {
const root = document.getElementById('rhythmApp');
if (!root) return;
const $ = s => root.querySelector(s);
const LS = {get(k,d){try{const v=localStorage.getItem('bm.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('bm.'+k,JSON.stringify(v))}catch(e){}}};

// ---------- что двигаем ----------
const L = '#FF2BD6', Rc = '#00E5FF', L2 = '#FFE14D', R2 = '#9D7BFF';
const two = (a, b, z, k = [['f','arrowleft'],['j','arrowright']]) => [{n:a,s:a,c:L,k:k[0],z},{n:b,s:b,c:Rc,k:k[1],z}];
// g: группа (тело или лицо), fig: какую фигуру показывать, both: подпись, когда двигать одновременно
const MODES = {
  glutes:   {cue:'Сжимай ягодицы', g:'body', fig:'back', n:'Ягодицы', both:{'0,1':'Обе вместе'}, lanes:two('Левая','Правая',['gluteal']),
             how:'Сожми ягодицу той стороны, где плитка коснулась линии. "Держи" значит удерживать сжатие, пока полоса не пройдёт. Соединённая плитка: сжимай обе.'},
  shoulders:{cue:'Поднимай плечи к ушам', g:'body', fig:'back', n:'Плечи', both:{'0,1':'Оба плеча'}, lanes:two('Левое','Правое',['trapezius','deltoids']),
             how:'Подними плечо к уху и опусти. "Держи" значит задержать плечо наверху. Соединённая плитка: оба плеча.'},
  chest:    {cue:'Напрягай грудные мышцы', g:'body', fig:'front', n:'Грудь', both:{'0,1':'Обе вместе'}, lanes:two('Левая','Правая',['chest']),
             how:'Напряги грудную мышцу той стороны, как будто давишь ладонью в стол. Если по отдельности не выходит, напрягай обе: со временем получится. Фигура показана как в зеркале.'},
  arms:     {cue:'Напрягай бицепс', g:'body', fig:'front', n:'Руки', both:{'0,1':'Обе руки'}, lanes:two('Левая','Правая',['biceps','forearm']),
             how:'Согни руку и напряги бицепс, потом расслабь. "Держи" значит не отпускать напряжение. Фигура показана как в зеркале.'},
  hands:    {cue:'Сжимай кулаки', g:'body', fig:'back', n:'Кисти', both:{'0,1':'Оба кулака'}, lanes:two('Левая','Правая',['hands','forearm']),
             how:'Сожми кулак той руки и раскрой. "Держи" значит удержать кулак.'},
  feet:     {cue:'Поднимайся на носки', g:'body', fig:'back', n:'Стопы', both:{'0,1':'На оба носка'}, lanes:two('Левая','Правая',['calves','ankles','feet']),
             how:'Поднимись на носок той ноги и опустись. "Держи" значит постоять на носке.'},
  mix:      {cue:'Плечи и ягодицы', g:'body', fig:'back', n:'Плечи и ягодицы', both:{'0,3':'Оба плеча','1,2':'Обе ягодицы'},
             lanes:[{n:'Л. плечо',s:'Л. плечо',c:L2,k:['d'],z:['trapezius','deltoids']},{n:'Л. ягодица',s:'Л. ягод.',c:L,k:['f'],z:['gluteal']},{n:'П. ягодица',s:'П. ягод.',c:Rc,k:['j'],z:['gluteal']},{n:'П. плечо',s:'П. плечо',c:R2,k:['k'],z:['trapezius','deltoids']}],
             how:'Четыре дорожки: крайние для плеч (поднять), средние для ягодиц (сжать). Соединённые плитки: обе части сразу.'},
  belly:    {g:'body', fig:'front', n:'Живот', noBoth:true, both:{}, cue:'Втягивай и надувай живот',
             lanes:[{n:'Втянуть',s:'Втянуть',c:L,k:['f','arrowleft'],z:['abs','obliques'],all:true},{n:'Надуть',s:'Надуть',c:Rc,k:['j','arrowright'],z:['abs','obliques'],all:true}],
             how:'Левая дорожка: втяни живот к позвоночнику. Правая: надуй живот, как воздушный шар. "Держи" значит задержать.'},
  head:     {g:'body', fig:'back', n:'Голова', both:{'0,1':'Кивни'}, cue:'Наклоняй голову к плечу', lanes:two('Влево','Вправо',['neck']),
             how:'Наклони голову ухом к плечу той стороны и верни. Плечи не поднимай. Соединённая плитка: кивни.'},
  hips:     {g:'body', fig:'front', n:'Таз', noBoth:true, both:{}, cue:'Качай тазом в стороны', lanes:two('Влево','Вправо',['obliques']),
             how:'Стоя, колени мягкие: качни таз в сторону и верни в центр. "Держи" значит задержаться в стороне.'},
  lvl:      {g:'x', fig:'multi', n:'Уровни', both:{}, lanes:two('Левая','Правая',[]), how:''},
  eyes:     {cue:'Смотри влево и вправо', g:'face', fig:'face', n:'Глаза', both:{'0,1':'Зажмурься'}, lanes:two('Влево','Вправо',['eyes']),
             how:'Переведи взгляд влево или вправо, голову не поворачивай. "Держи" значит задержать взгляд. Соединённая плитка: крепко зажмурься.'},
  brows:    {cue:'Поднимай брови', g:'face', fig:'face', n:'Брови', both:{'0,1':'Обе брови'}, lanes:two('Левая','Правая',['brows']),
             how:'Подними бровь той стороны. Не получается одной, поднимай обе: это тоже тренировка. Лицо показано как в зеркале.'},
  tongue:   {cue:'Язык упирается в щёку', g:'face', fig:'face', n:'Язык', both:{'0,1':'Надуй щёки'}, lanes:two('В левую щёку','В правую щёку',['cheeks']),
             how:'Упрись языком изнутри в левую или правую щёку. Соединённая плитка: надуй обе щёки.'},
  nose:     {cue:'Морщи нос сбоку', g:'face', fig:'face', n:'Нос', both:{'0,1':'Раздуй ноздри'}, lanes:two('Левая ноздря','Правая ноздря',['nostril']),
             how:'Приподними ноздрю с одной стороны, как будто морщишь нос сбоку. Соединённая плитка: раздуй обе ноздри на вдохе.'},
  ears:     {cue:'Шевели ушами', g:'face', fig:'face', n:'Уши', both:{'0,1':'Оба уха'}, lanes:two('Левое','Правое',['ears']),
             how:'Попробуй пошевелить ухом: подними брови, улыбнись, сожми зубы и найди мышцу над ухом. Получается не у всех, это нормально: важна попытка.'},
  facemix:  {cue:'Брови и подмигивание', g:'face', fig:'face', n:'Брови и глаза', both:{'0,3':'Обе брови','1,2':'Зажмурься'},
             lanes:[{n:'Л. бровь',s:'Л. бровь',c:L2,k:['d'],z:['brows']},{n:'Л. глаз',s:'Подмигни',c:L,k:['f'],z:['eyes']},{n:'П. глаз',s:'Подмигни',c:Rc,k:['j'],z:['eyes']},{n:'П. бровь',s:'П. бровь',c:R2,k:['k'],z:['brows']}],
             how:'Крайние дорожки: подними бровь. Средние: подмигни этим глазом. Соединённые плитки: обе сразу.'}
};
// Комплексы: части тела по очереди, перед каждой сменой такт паузы и подсказка
const COMBOS = {
  body:  {n:'Всё тело', seq:['shoulders','chest','belly','glutes','feet']},
  face:  {n:'Лицо', seq:['brows','eyes','nose','tongue']},
  top:   {n:'Сверху вниз', seq:['brows','eyes','head','shoulders','arms','belly','glutes','feet']},
  desk:  {n:'За столом', seq:['eyes','head','shoulders','hands','glutes']},
  wake:  {n:'Проснуться', seq:['feet','hips','shoulders','arms','eyes']},
  custom:{n:'Свой', seq:[]}
};
const PER = [8,12,16];
// Уровни: части тела вперемешку, с каждым уровнем быстрее, гуще и чаще смена
const SHORT = {glutes:'Ягодица',shoulders:'Плечо',chest:'Грудь',arms:'Бицепс',hands:'Кулак',feet:'Носок',head:'Голова',hips:'Таз',eyes:'Взгляд',brows:'Бровь',tongue:'Язык',nose:'Ноздря',ears:'Ухо'};
const LPOOL = [
  ['shoulders','glutes','hands','feet'],
  ['chest','arms','belly','head'],
  ['eyes','brows','tongue'],
  ['hips','nose','ears']
];
const LEVELS = [
  {g:4, ap:2.1,  d:'easy', add:0, sub:'Плечи, ягодицы, кулаки, носки. Часть тела меняется каждые 4 движения.'},
  {g:3, ap:1.95, d:'easy', add:1, sub:'Добавились грудь, руки, живот и голова. Смена каждые 3 движения.'},
  {g:2, ap:1.8,  d:'mid',  add:2, sub:'Добавилось лицо: глаза, брови, язык. Плитки гуще, смена каждые 2.'},
  {g:2, ap:1.65, d:'mid',  add:3, sub:'Все части тела, включая нос и уши. Быстрее.'},
  {g:1, ap:1.5,  d:'mid',  add:3, sub:'Новая часть на каждом движении. Смотри внимательно!'},
  {g:1, ap:1.38, d:'hard', add:3, sub:'Двойные плитки и удержания. Ещё быстрее.'},
  {g:1, ap:1.26, d:'hard', add:3, sub:'Очень быстро. Держись!'},
  {g:1, ap:1.15, d:'hard', add:3, sub:'Почти без передышки.'},
  {g:1, ap:1.05, d:'hard', add:3, sub:'Предел. Сколько продержишься?'},
  {g:1, ap:.98,  d:'hard', add:3, sub:'Легенда.'}
];
const LMOVES = 14;
const tileLabel = (mk, l) => { const m=MODES[mk]; if(m.lanes[0].all||!SHORT[mk]) return (m.n==='Живот'?'Живот: ':'')+m.lanes[l].s.toLowerCase(); return l===0?`← ${SHORT[mk]}`:`${SHORT[mk]} →`; };

// Классика и народные мелодии: сами произведения в общественном достоянии, сайт играет их своим синтезатором.
// Ноты: имя:длительность в долях. R = пауза. Аккорды: по одному на такт (4 доли).
const STYLES = [
  // Настоящие записи: OpenGameArt.org, лицензия CC0 (можно везде, в том числе за деньги). Темп и сетка долей измерены заранее.
  {id:'groove',    rec:'music/groove.mp3',    n:'The Groove',          d:'section31',          bpm:120,   off:-.004, dur:180},
  {id:'simplebeat',rec:'music/simplebeat.mp3',n:'Simple Action Beat',  d:'LushoGames',         bpm:120,   off:.004,  dur:120},
  {id:'disco',     rec:'music/disco.mp3',     n:'Funky Disco Beats',   d:'Fupi',               bpm:110,   off:-.004, dur:133},
  {id:'lofihh',    rec:'music/lofi.mp3',      n:'Lofi Hip Hop',        d:'omfgdude',           bpm:120.04,off:.305,  dur:150},
  {id:'chilllofi', rec:'music/chilllofi.mp3', n:'Chill Lofi',          d:'omfgdude',           bpm:79,    off:.05,   dur:123},
  {id:'rfactory',  rec:'music/rfactory.mp3',  n:'Rhythm Factory',      d:'Zane Little Music',  bpm:96,    off:-.093, dur:180},
  {id:'tribal',    rec:'music/tribal.mp3',    n:'Tribal',              d:'Of Far Different Nature', bpm:100, off:.005, dur:180},
  {id:'workout',   rec:'music/workout.mp3',   n:"Mom's Workout CD",    d:'Zane Little Music',  bpm:140,   off:.023,  dur:102},
  {id:'wednesday', rec:'music/wednesday.mp3', n:'Wednesday Night',     d:'Zane Little Music',  bpm:140,   off:.03,   dur:176},
  {id:'techno',    rec:'music/techno.mp3',    n:'Technomania101',      d:'Fupi',               bpm:141.98,off:.208,  dur:130},
  {id:'race',      rec:'music/race.mp3',      n:'Winning the Race',    d:'section31',          bpm:145,   off:-.003, dur:139},
  {id:'ode',   n:'Ода к радости', d:'Бетховен', bpm:104, drums:'pop', lead:'square',
   mel:'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:.5 D4:2 E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:.5 C4:2 D4:1 D4:1 E4:1 C4:1 D4:1 E4:.5 F4:.5 E4:1 C4:1 D4:1 E4:.5 F4:.5 E4:1 D4:1 C4:1 D4:1 G3:2 E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:.5 C4:2',
   ch:'C G C G C G C C G C G C C G C C'},
  {id:'troll', n:'В пещере горного короля', d:'Григ', bpm:116, drums:'march', lead:'square',
   mel:'E4:.5 F#4:.5 G4:.5 A4:.5 B4:.5 G4:.5 B4:1 A#4:.5 F#4:.5 A#4:1 A4:.5 F4:.5 A4:1 E4:.5 F#4:.5 G4:.5 A4:.5 B4:.5 G4:.5 B4:.5 E5:.5 D5:.5 B4:.5 G4:.5 B4:.5 D5:2 E5:.5 F#5:.5 G5:.5 A5:.5 B5:.5 G5:.5 B5:1 A#5:.5 F#5:.5 A#5:1 A5:.5 F5:.5 A5:1 E5:.5 F#5:.5 G5:.5 A5:.5 B5:.5 G5:.5 B5:.5 E6:.5 D6:.5 B5:.5 G5:.5 B5:.5 D6:2',
   ch:'Em B Em B Em B Em B'},
  {id:'korob', n:'Коробейники', d:'Народная', bpm:120, drums:'pop', lead:'square',
   mel:'E5:1 B4:.5 C5:.5 D5:1 C5:.5 B4:.5 A4:1 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 B4:1.5 C5:.5 D5:1 E5:1 C5:1 A4:1 A4:2 R:.5 D5:1 F5:.5 A5:1 G5:.5 F5:.5 E5:1.5 C5:.5 E5:1 D5:.5 C5:.5 B4:1 B4:.5 C5:.5 D5:1 E5:1 C5:1 A4:1 A4:2',
   ch:'E Am E Am Dm Am E Am'},
  {id:'bells', n:'Бубенцы', d:'Пирпонт, 1857', bpm:126, drums:'pop', lead:'square',
   mel:'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4',
   ch:'C C C C F C G G C C C C F C G C'},
  {id:'canon', n:'Канон', d:'Пахельбель', bpm:76, drums:'soft', lead:'triangle',
   mel:'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2',
   ch2:'D A Bm F#m G D G A'},
  {id:'turk',  n:'Турецкий марш', d:'Моцарт', bpm:96, drums:'march', lead:'square',
   mel:'B4:.25 A4:.25 G#4:.25 A4:.25 C5:1 D5:.25 C5:.25 B4:.25 C5:.25 E5:1 F5:.25 E5:.25 D#5:.25 E5:.25 B5:.25 A5:.25 G#5:.25 A5:.25 B5:.25 A5:.25 G#5:.25 A5:.25 C6:1 A5:.5 C6:.5 B5:.5 A5:.5 G5:.5 A5:.5 B5:.5 A5:.5 G5:.5 A5:.5 B5:.5 A5:.5 G5:.5 F#5:.5 E5:1',
   ch:'Am Am Am E'},
  {id:'lofi', n:'Тёплый лоу-фай', bpm:84,  d:'Свой бит, спокойно'},
  {id:'funk', n:'Фанк',            bpm:100, d:'Свой бит, грув'},
  {id:'house',n:'Хаус',            bpm:122, d:'Свой бит, бодро'},
  {id:'rave', n:'Быстрый бит',     bpm:140, d:'Свой бит, быстро'}
];
const NOTE = {C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const midi = s => { const m=/^([A-G])(#|b)?(\d)$/.exec(s); return 12*(+m[3]+1)+NOTE[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0); };
const parseMel = str => { let t=0; return str.trim().split(/\s+/).map(x=>{const [n,d]=x.split(':');const e={t,d:+d,m:n==='R'?null:midi(n)};t+=+d;return e}); };
const chordNotes = name => { const m=/^([A-G])(#|b)?(m)?/.exec(name); const r=48+NOTE[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0); return [r, r+(m[3]?3:4), r+7]; };
STYLES.forEach(s=>{ if(s.mel){ s.notes=parseMel(s.mel); s.len=s.notes.reduce((a,n)=>a+n.d,0);
  s.chords = s.ch ? s.ch.split(' ').map(c=>({t:0,d:4,c})) : s.ch2.split(' ').map(c=>({d:2,c}));
  let t=0; s.chords.forEach(c=>{c.t=t;t+=c.d}); s.clen=t; } });
const DIFF = [{id:'easy',n:'Легко'},{id:'mid',n:'Средне'},{id:'hard',n:'Сложно'}];
const COUNTS = [30,60,100];

const S = {kind:LS.get('r.kind2','levels'), combo:COMBOS[LS.get('r.combo','body')]?LS.get('r.combo','body'):'body', custom:LS.get('r.custom',['glutes','eyes','shoulders']).filter(k=>MODES[k]), per:LS.get('r.per',8), mode:MODES[LS.get('r.mode','glutes')]?LS.get('r.mode','glutes'):'glutes', style:LS.get('r.style2','groove'), diff:LS.get('r.diff','easy'), count:LS.get('r.count',60), auto:false, file:null};

// ---------- стили ----------
const css = `
#rhythmApp .rgrid{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
@media(min-width:900px){#rhythmApp .rgrid{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr)}}
#rhythmApp .rprev{background:var(--stage);border-radius:24px;min-height:340px;position:relative;overflow:hidden}
#rhythmApp .rprev canvas{width:100%;height:100%;position:absolute;inset:0}
#rhythmApp .rset{display:flex;flex-direction:column;gap:16px}
#rhythmApp .rset h3{font-size:16px;margin-bottom:8px}
#rhythmApp .tracks{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
#rhythmApp .trk{border:2px solid var(--line);background:var(--bg);border-radius:14px;padding:10px 12px;text-align:start;min-height:64px;display:flex;flex-direction:column;gap:2px}
#rhythmApp .trk small{color:var(--mute);font-size:13px}
#rhythmApp .trk[aria-pressed=true]{border-color:var(--acc);box-shadow:0 0 0 2px var(--acc) inset}
#rhythmApp .file{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
#rhythmApp .file label{cursor:pointer}
#rhythmApp .file input{position:absolute;opacity:0;width:1px;height:1px}
#rhythmApp .toggle{display:flex;gap:10px;align-items:center;min-height:44px;cursor:pointer}
#rhythmApp .toggle input{width:22px;height:22px;accent-color:var(--acc)}
.rgame{position:fixed;inset:0;z-index:10;background:#0E1F35;color:#fff;display:flex;flex-direction:column;touch-action:none;user-select:none;-webkit-user-select:none}
.rgame[hidden]{display:none}
.rgame .rtop{display:flex;align-items:center;gap:12px;padding:12px 16px 6px;max-width:760px;width:100%;margin:0 auto}
.rgame .rtop b{font-family:Unbounded,sans-serif;font-size:16px;flex:1}
.rgame .rbar{max-width:760px;width:calc(100% - 32px);margin:0 auto;height:10px;background:rgba(255,255,255,.12);border-radius:5px;overflow:hidden}
.rgame .rbar div{height:100%;width:0;background:linear-gradient(90deg,#1F8FA8,#06D5E0);transition:width .2s}
.rgame .rinfo{display:flex;justify-content:space-between;max-width:760px;width:calc(100% - 32px);margin:6px auto 0;font-weight:700;font-size:14px;color:#C8DAEB}
.rgame .rinfo span:last-child{color:#5FE6ED}
.rgame canvas{flex:1;width:100%;max-width:760px;margin:0 auto;min-height:0;display:block}
.rgame .rprog{max-width:760px;width:calc(100% - 32px);margin:6px auto 0;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;font-size:13px;font-weight:600;color:#8fa6bf}
.rgame .rprog span{flex:none;padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.06)}
.rgame .rprog span.on{background:#fff;color:#0E1F35}.rgame .rprog span.done{color:#5d7590;text-decoration:line-through}
.rgame .rnext{position:absolute;left:50%;top:16%;transform:translateX(-50%);background:#fff;color:#0E1F35;border-radius:20px;padding:14px 20px;text-align:center;width:min(90vw,420px);box-shadow:0 10px 40px rgba(0,0,0,.4);pointer-events:none;z-index:2}
.rgame .rnext b{display:block;font-family:Unbounded,sans-serif;font-size:24px;margin:2px 0}
.rgame .rnext small{color:#5d6e85;font-size:14px}
#rhythmApp .seg2{display:inline-flex;background:var(--card);border-radius:14px;padding:4px;gap:4px;flex-wrap:wrap}
#rhythmApp .seg2 button{border:0;background:none;border-radius:10px;padding:10px 14px;min-height:44px;font-weight:700}
#rhythmApp .seg2 button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
#rhythmApp .seq{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px;font-weight:600}
#rhythmApp .seq button{border:0;background:var(--card);border-radius:999px;padding:6px 12px;min-height:36px;font-weight:600}
#rhythmApp .seq i{font-style:normal;color:var(--mute)}
.rgame .rfig{height:22vh;min-height:110px;max-width:760px;width:100%;margin:0 auto}
.rgame.auto .rfig{height:32vh}
.rgame .rfig svg{width:100%;height:100%;display:block}
.rgame .rfig .tri{display:grid;grid-template-columns:1fr 1fr 1.1fr;height:100%;gap:4px;align-items:center}
.rgame .rfig .tri svg{height:100%}
.rgame .rfig path{fill:#2C5F8D;stroke:#0E1F35;stroke-width:1.5}
.rgame .rfig .fbase{fill:#2C5F8D}.rgame .rfig .fdeco{fill:#23557F}.rgame .rfig .fhair{fill:#0F3150}.rgame .rfig .fpup{fill:#0E1F35}.rgame .rfig .fol{fill:none;stroke:#6E9BC4;opacity:.5;stroke-width:2}
.rgame .rfig .rol{fill:none;stroke:#6E9BC4;opacity:.5;stroke-width:2;vector-effect:non-scaling-stroke}
.rgame .pads{display:grid;gap:8px;max-width:760px;width:100%;margin:0 auto;padding:8px 12px calc(14px + env(safe-area-inset-bottom))}
.rgame .pad{border:0;border-radius:18px;min-height:76px;font-weight:700;font-size:15px;color:#0E1F35;opacity:.85;touch-action:none}
.rgame .pad.on{opacity:1;transform:scale(.97);filter:brightness(1.15)}
.rgame .rbtn{border:0;background:rgba(255,255,255,.1);color:#fff;border-radius:12px;min-height:44px;min-width:44px;padding:0 14px;font-weight:600}
.rgame .rend{position:absolute;inset:0;background:rgba(14,18,34,.94);display:flex;align-items:center;justify-content:center;padding:16px}
.rgame .rend[hidden]{display:none}
.rgame .rend>div{max-width:440px;width:100%;display:flex;flex-direction:column;gap:14px;text-align:center}
.rgame .rend h2{font-size:26px}
.rgame .rstats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.rgame .rstats div{background:rgba(255,255,255,.07);border-radius:14px;padding:10px}
.rgame .rstats b{display:block;font-family:Unbounded,sans-serif;font-size:22px}
.rgame .rstats small{color:#C8DAEB}
.rgame .rcount{position:absolute;left:0;right:0;top:40%;text-align:center;font-family:Unbounded,sans-serif;font-size:64px;pointer-events:none}
`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);

// ---------- разметка настроек ----------
root.innerHTML = `
<div class="rgrid">
  <div class="rprev"><canvas id="rPrev" aria-hidden="true"></canvas></div>
  <div class="rset">
    <div><h3>Что двигаем</h3>
      <div class="seg2" id="rKind"><button data-v="levels">Уровни</button><button data-v="combo">Комплекс</button><button data-v="one">Одна часть тела</button></div>
      <div id="rComboBox" style="margin-top:10px"><div class="chips" id="rCombo"></div>
        <div class="seq" id="rSeq"></div>
        <div id="rCustomBox"><p class="mute" style="font-size:14px;margin:6px 0">Нажимай на части по порядку, они добавятся в конец. Убрать: нажми на часть в строке выше.</p><div class="chips" id="rAdd"></div></div>
      </div>
      <div id="rOneBox" style="margin-top:10px"><div class="chips" id="rMode"></div></div>
      <p class="mute" id="rHow" style="margin-top:8px;font-size:15px"></p></div>
    <div><h3>Музыка</h3><div class="tracks" id="rTracks"></div>
      <div class="file" style="margin-top:10px">
        <label class="btn ghost sm" for="rFile">Своя музыка: выбрать файл</label><input type="file" id="rFile" accept="audio/*">
        <span class="mute" id="rFileInfo" style="font-size:14px">mp3, m4a, wav с телефона или компьютера. Темп сайт определит сам.</span>
      </div></div>
    <div><h3>Сложность</h3><div class="chips" id="rDiff"></div></div>
    <div id="rCountBox"><h3 id="rCountH">Сколько движений</h3><div class="chips" id="rCount"></div></div>
    <label class="toggle"><input type="checkbox" id="rAuto"> <span><b>Без нажатий.</b> Просто двигаюсь, экран ведёт сам. Удобно, если телефон стоит на столе.</span></label>
    <div class="row"><button class="btn" id="rStart">Начать</button><span class="mute" id="rBest" style="font-size:14px"></span></div>
    <p class="mute" style="font-size:13px">Нет звука? Прибавь громкость кнопками сбоку телефона. На компьютере дорожки нажимаются клавишами F и J (или стрелками), в миксе D F J K. На телефоне жми на цветные кнопки внизу. Сайт не видит движений, нажатие отмечает, что ты сделал(а) движение.</p>
  </div>
</div>`;
const game = document.createElement('div');
game.className = 'rgame'; game.hidden = true; game.setAttribute('role','dialog'); game.setAttribute('aria-modal','true'); game.setAttribute('aria-label','Упражнение под музыку');
game.innerHTML = `
  <div class="rtop"><b id="gTitle"></b><button class="rbtn" id="gPause">Пауза</button><button class="rbtn" id="gClose" aria-label="Закрыть">✕</button></div>
  <div class="rbar"><div id="gBar"></div></div>
  <div class="rinfo"><span id="gCnt"></span><span id="gWarm"></span></div>
  <div class="rprog" id="gProg"></div>
  <div class="rnext" id="gNext" hidden></div>
  <canvas id="gCv"></canvas>
  <div class="rfig" id="gFig"></div>
  <div class="pads" id="gPads"></div>
  <div class="rcount" id="gMsg"></div>
  <div class="rend" id="gEnd" hidden><div>
    <h2 id="eTitle">Разминка готова</h2><p id="eSub" style="color:#C8DAEB"></p>
    <div class="rstats"><div><b id="eP">0</b><small>Точно</small></div><div><b id="eG">0</b><small>Хорошо</small></div><div><b id="eM">0</b><small>Мимо</small></div></div>
    <div class="row" style="justify-content:center"><button class="btn" id="eAgain">Ещё раз</button><button class="btn ghost" id="eClose" style="color:#fff;border-color:rgba(255,255,255,.25)">Закрыть</button></div>
  </div></div>`;
document.body.appendChild(game);
const g = s => game.querySelector(s);

// ---------- настройки ----------
function renderSet(){
  root.querySelectorAll('#rKind button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.kind));
  $('#rComboBox').hidden = S.kind!=='combo'; $('#rOneBox').hidden = S.kind!=='one';
  $('#rCombo').innerHTML = Object.entries(COMBOS).map(([k,c])=>`<button class="chip" data-v="${k}" aria-pressed="${S.combo===k}">${c.n}</button>`).join('');
  const sq = seq();
  $('#rSeq').innerHTML = sq.length ? sq.map((k,i)=>(i?'<i>→</i>':'')+(S.combo==='custom'?`<button data-i="${i}" aria-label="Убрать ${MODES[k].n}">${MODES[k].n} ✕</button>`:`<span>${MODES[k].n}</span>`)).join('') : '<span class="mute">Пока пусто: выбери части ниже.</span>';
  $('#rCustomBox').hidden = S.combo!=='custom';
  $('#rAdd').innerHTML = Object.entries(MODES).filter(e=>e[1].lanes.length===2&&e[1].g!=='x').map(([k,m])=>`<button class="chip" data-v="${k}">+ ${m.n}</button>`).join('');
  $('#rCountH').textContent = S.kind==='combo' ? 'Сколько движений на каждую часть' : 'Сколько движений';
  $('#rStart').disabled = !sq.length;
  const mc = ([k,m])=>`<button class="chip" data-v="${k}" aria-pressed="${S.mode===k}">${m.n}</button>`;
  $('#rMode').innerHTML = `<span class="mute" style="width:100%;font-size:14px">Тело</span>`+Object.entries(MODES).filter(e=>e[1].g==='body').map(mc).join('')+`<span class="mute" style="width:100%;font-size:14px;margin-top:4px">Лицо</span>`+Object.entries(MODES).filter(e=>e[1].g==='face').map(mc).join('');
  $('#rHow').textContent = S.kind==='levels' ? 'Части тела вперемешку: на каждой плитке написано, чем двигать, а внизу подсвечивается на фигуре. С каждым уровнем быстрее, гуще и чаще смена, потом добавляется лицо. Промахнулся, минус сердечко. Сложность задаёт, с какого уровня начать.' : S.kind==='combo' ? `Каждую часть ${S.per} движений, перед сменой короткая пауза и подсказка, чем двигать дальше. Порядок виден вверху во время упражнения.` : MODES[S.mode].how;
  const tk = s=>`<button class="trk" data-v="${s.id}" aria-pressed="${S.style===s.id}"><b>${s.n}</b><small>${s.d} · ${s.bpm} ударов в минуту</small></button>`;
  $('#rTracks').innerHTML = `<p class="mute" style="grid-column:1/-1;font-size:14px">Треки, живой звук</p>`+STYLES.filter(s=>s.rec).map(tk).join('')
    +`<p class="mute" style="grid-column:1/-1;font-size:14px;margin-top:6px">Классика и народные мелодии (играет сайт)</p>`+STYLES.filter(s=>s.mel).map(tk).join('')
    +`<p class="mute" style="grid-column:1/-1;font-size:14px;margin-top:6px">Простые ритмы (играет сайт)</p>`+STYLES.filter(s=>!s.mel&&!s.rec).map(tk).join('')
    + (S.file?`<button class="trk" data-v="file" aria-pressed="${S.style==='file'}"><b>${esc(S.file.name)}</b><small>Твой файл · около ${S.file.bpm} ударов в минуту</small></button>`:'');
  $('#rDiff').innerHTML = DIFF.map(d=>`<button class="chip" data-v="${d.id}" aria-pressed="${S.diff===d.id}">${d.n}</button>`).join('');
  $('#rCount').innerHTML = S.kind==='combo' ? PER.map(c=>`<button class="chip" data-v="${c}" aria-pressed="${S.per===c}">${c}</button>`).join('') : COUNTS.map(c=>`<button class="chip" data-v="${c}" aria-pressed="${S.count===c}">${c}</button>`).join('');
  $('#rCountBox').hidden = S.kind==='levels' || (S.style==='file' && S.kind!=='combo');
  const b = LS.get('r.best',{})[key()];
  $('#rBest').textContent = b ? `Лучший результат: ${b}% точности` : '';
}
const seq = () => S.kind==='levels' ? ['lvl'] : S.kind==='one' ? [S.mode] : S.combo==='custom' ? S.custom : COMBOS[S.combo].seq;
const key = () => [S.kind==='levels'?'levels':S.kind==='one'?S.mode:'c-'+S.combo,S.style==='file'?'file':S.style,S.diff].join('.');
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
$('#rMode').onclick = e=>{const v=e.target.closest('button')?.dataset.v;if(v){S.mode=v;LS.set('r.mode',v);renderSet()}};
$('#rTracks').onclick = e=>{const v=e.target.closest('button')?.dataset.v;if(v){S.style=v;if(v!=='file')LS.set('r.style2',v);renderSet();previewBpm()}};
$('#rDiff').onclick = e=>{const v=e.target.closest('button')?.dataset.v;if(v){S.diff=v;LS.set('r.diff',v);renderSet()}};
$('#rCount').onclick = e=>{const v=+e.target.closest('button')?.dataset.v;if(!v)return;if(S.kind==='combo'){S.per=v;LS.set('r.per',v)}else{S.count=v;LS.set('r.count',v)}renderSet()};
$('#rKind').onclick = e=>{const v=e.target.closest('button')?.dataset.v;if(v){S.kind=v;LS.set('r.kind2',v);renderSet()}};
$('#rCombo').onclick = e=>{const v=e.target.closest('button')?.dataset.v;if(v){S.combo=v;LS.set('r.combo',v);renderSet()}};
$('#rSeq').onclick = e=>{const i=e.target.closest('button')?.dataset.i;if(i!=null&&S.combo==='custom'){S.custom.splice(+i,1);LS.set('r.custom',S.custom);renderSet()}};
$('#rAdd').onclick = e=>{const v=e.target.closest('button')?.dataset.v;if(v&&S.custom.length<12){S.custom.push(v);LS.set('r.custom',S.custom);renderSet()}};
$('#rAuto').onchange = e=>{S.auto=e.target.checked};

// ---------- свой файл: определяем темп ----------
let decodeCtx = null;
$('#rFile').onchange = async e=>{
  const f = e.target.files[0]; if(!f) return;
  $('#rFileInfo').textContent = 'Слушаю трек и ищу ритм…';
  try{
    decodeCtx = decodeCtx || new (window.AudioContext||window.webkitAudioContext)();
    const buf = await decodeCtx.decodeAudioData(await f.arrayBuffer());
    const an = analyze(buf);
    if(S.file?.url) URL.revokeObjectURL(S.file.url);
    S.file = {name:f.name.replace(/\.[^.]+$/,'').slice(0,60), url:URL.createObjectURL(f), buf, bpm:Math.round(an.bpm), beats:an.beats};
    S.style = 'file';
    $('#rFileInfo').textContent = `Готово: ${Math.round(buf.duration)} секунд, около ${S.file.bpm} ударов в минуту.`;
    renderSet(); previewBpm();
  }catch(err){ $('#rFileInfo').textContent = 'Не получилось прочитать этот файл. Попробуй mp3 или wav.'; }
  e.target.value = '';
};
function analyze(buf){
  const sr = buf.sampleRate, hop = 512, ch = buf.getChannelData(0), ch2 = buf.numberOfChannels>1?buf.getChannelData(1):null;
  const n = Math.floor(ch.length/hop), env = new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;for(let j=i*hop,e=j+hop;j<e;j++){const v=ch2?(ch[j]+ch2[j])/2:ch[j];s+=v*v}env[i]=Math.log(1e-6+s)}
  const on = new Float32Array(n);
  for(let i=1;i<n;i++) on[i]=Math.max(0,env[i]-env[i-1]);
  const fps = sr/hop; let best=0, bestLag=Math.round(fps*60/110);
  for(let bpm=70;bpm<=180;bpm+=0.5){
    const lag=fps*60/bpm; let s=0;
    for(let i=0;i+lag*4<n;i+=2){s+=on[i]*(on[Math.round(i+lag)]+on[Math.round(i+lag*2)]*.7+on[Math.round(i+lag*4)]*.5)}
    s*=Math.exp(-((Math.log2(bpm/115))**2)/0.5); // мягко предпочитаем обычный темп
    if(s>best){best=s;bestLag=lag}
  }
  let bp=0,bo=0;
  for(let o=0;o<bestLag;o++){let s=0;for(let t=o;t<n;t+=bestLag)s+=on[Math.round(t)];if(s>bp){bp=s;bo=o}}
  const beats=[], loud=[];
  const mean = env.reduce((a,b)=>a+b,0)/n;
  for(let t=bo;t<n;t+=bestLag){beats.push(t/fps);loud.push(env[Math.round(t)]>mean-2)}
  return {bpm:60*fps/bestLag, beats, loud};
}

// ---------- синтезатор ----------
const PAT = {
  lofi: {k:'x.......x.x.....',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',b:'x.......x.......',c:'pad',swing:.18,
         prog:[[57,60,64,67],[50,53,57,60],[55,59,62,65],[48,52,55,59]]},
  funk: {k:'x..x..x...x..x..',s:'....x.......x...',h:'xxxxxxxxxxxxxxxx',b:'x..x..x.x..x.x..',c:'..x...x...x...x.',swing:0,
         prog:[[52,55,59,62],[52,55,59,62],[57,60,64,67],[55,59,62,65]]},
  house:{k:'x...x...x...x...',s:'....x.......x...',h:'..x...x...x...x.',b:'..x...x...x...x.',c:'...x..x....x..x.',swing:0,
         prog:[[57,60,64,67],[53,57,60,64],[48,52,55,59],[55,59,62,65]]},
  rave: {k:'x...x...x...x...',s:'....x.......x...',h:'xxxxxxxxxxxxxxxx',b:'xx.xxx.xxx.xxx.x',c:'x.....x.....x...',swing:0,
         prog:[[57,60,64],[53,57,60],[55,59,62],[52,55,59]]}
};
const mf = m => 440*2**((m-69)/12);
const DR = {
  pop:  {k:'x.......x.x.....',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',b:'x...x...x...x...'},
  march:{k:'x.......x.......',s:'....x.......x.xx',h:'x.x.x.x.x.x.x.x.',b:'x.x.x.x.x.x.x.x.'},
  soft: {k:'x.......x.......',s:'................',h:'..x...x...x...x.',b:'x.......x.......'}
};
function Synth(ctx, out, styleId){
  const st = STYLES.find(s=>s.id===styleId), spb = 60/st.bpm, s16 = spb/4;
  const P = st.mel ? Object.assign({swing:0,c:'pad'}, DR[st.drums]) : PAT[styleId];
  const noise = ctx.createBuffer(1, ctx.sampleRate*.5, ctx.sampleRate), nd = noise.getChannelData(0);
  for(let i=0;i<nd.length;i++) nd[i]=Math.random()*2-1;
  const env = (node,t,a,v,r)=>{node.gain.setValueAtTime(0,t);node.gain.linearRampToValueAtTime(v,t+a);node.gain.exponentialRampToValueAtTime(.0001,t+a+r)};
  const soft = styleId==='lofi'||st.drums==='soft';
  function kick(t){const o=ctx.createOscillator(),gn=ctx.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.13);env(gn,t,.002,soft?.6:.9,.32);o.connect(gn).connect(out);o.start(t);o.stop(t+.4)}
  function snare(t,v=1){const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),gn=ctx.createGain();n.buffer=noise;f.type='highpass';f.frequency.value=1400;env(gn,t,.002,(soft?.22:.35)*v,.14);n.connect(f).connect(gn).connect(out);n.start(t);n.stop(t+.2);
    const o=ctx.createOscillator(),g2=ctx.createGain();o.frequency.value=190;env(g2,t,.002,.18*v,.08);o.connect(g2).connect(out);o.start(t);o.stop(t+.12)}
  function hat(t,v){const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),gn=ctx.createGain();n.buffer=noise;f.type='highpass';f.frequency.value=7500;env(gn,t,.001,v,styleId==='house'?.09:.04);n.connect(f).connect(gn).connect(out);n.start(t);n.stop(t+.12)}
  function bass(t,m,len){const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),gn=ctx.createGain();o.type=soft?'triangle':'sawtooth';o.frequency.value=mf(m);f.type='lowpass';f.frequency.value=styleId==='rave'?900:520;env(gn,t,.005,.3,len);o.connect(f).connect(gn).connect(out);o.start(t);o.stop(t+len+.05)}
  function chord(t,notes,len,v){notes.forEach(m=>{const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),gn=ctx.createGain();o.type=soft?'triangle':'sawtooth';o.frequency.value=mf(m);o.detune.value=(Math.random()-.5)*8;f.type='lowpass';f.frequency.value=soft?1200:2000;
    gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(v,t+Math.min(.08,len/3));gn.gain.setValueAtTime(v,t+len*.7);gn.gain.linearRampToValueAtTime(0,t+len);o.connect(f).connect(gn).connect(out);o.start(t);o.stop(t+len+.05)})}
  function lead(t,m,len){const o=ctx.createOscillator(),o2=ctx.createOscillator(),f=ctx.createBiquadFilter(),gn=ctx.createGain();o.type=st.lead;o2.type='triangle';o.frequency.value=o2.frequency.value=mf(m);o2.detune.value=6;
    f.type='lowpass';f.frequency.value=st.lead==='square'?2600:3000;const v=st.lead==='square'?.11:.22,r=Math.max(.08,len*.9);
    gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(v,t+.01);gn.gain.setValueAtTime(v*.8,t+r*.6);gn.gain.linearRampToValueAtTime(0,t+r);
    o.connect(f);o2.connect(f);f.connect(gn).connect(out);o.start(t);o2.start(t);o.stop(t+r+.05);o2.stop(t+r+.05)}
  const chordAt = beat => { const b=((beat%st.clen)+st.clen)%st.clen; return st.chords.find(c=>b>=c.t&&b<c.t+c.d); };
  let step=0, next=0, timer=null, t0=0, mi=0, mloop=0, LOOP=false;
  function sched(lim){
    const until = lim ?? ctx.currentTime + .15;
    while(next < until){
      const i=step%16, bar=Math.floor(step/16), t=next+(i%2?P.swing*s16:0);
      if(bar===0 && !LOOP){ if(i%4===0) hat(t,.35); }
      else if(st.mel){
        const beat=(step-16)/4, c=chordAt(beat), cn=chordNotes(c.c);
        if(P.k[i]==='x') kick(t);
        if(P.s[i]==='x') snare(t, i>12?.5:1);
        if(P.h[i]==='x') hat(t,.09);
        if(P.b[i]==='x') bass(t, cn[0]-12, s16*(st.drums==='soft'?7:1.8));
        if(Math.abs(((beat%st.clen)+st.clen)%st.clen-c.t)<1e-6) chord(t, cn.map(x=>x+12), c.d*spb, st.drums==='soft'?.05:.035);
      }else{
        const ch=P.prog[bar%P.prog.length];
        if(P.k[i]==='x') kick(t);
        if(P.s[i]==='x') snare(t);
        if(P.h[i]==='x') hat(t, styleId==='funk'||styleId==='rave' ? (i%2?.06:.12) : .13);
        if(P.b[i]==='x') bass(t, ch[0]-24+(styleId==='rave'&&i%4===2?12:0), s16*(styleId==='lofi'?6:1.6));
        if(P.c==='pad'){ if(i===0) chord(t,ch,s16*16,.05); }
        else if(P.c[i]==='x') chord(t,ch,s16*1.5,.06);
      }
      next += s16; step++;
    }
    if(st.mel){
      while(true){
        const n=st.notes[mi], at=t0+4*spb+(mloop*st.len+n.t)*spb;
        if(at>=until) break;
        if(n.m!=null && at>=0) lead(at, n.m, n.d*spb);
        mi++; if(mi>=st.notes.length){mi=0;mloop++}
      }
    }
  }
  return {
    start(s){ t0=next=s; step=0; mi=0; mloop=0; sched(); timer=setInterval(()=>sched(),25); },
    // LOOP: без отсчёта, мелодия сдвинута так же, как в игре, чтобы кусок можно было крутить по кругу
    render(until, loop){ LOOP=!!loop; t0=next=0; step=0; mi=0; mloop=loop?-1:0; sched(until); },
    stop(){ clearInterval(timer); }
  };
}

// ---------- карта плиток ----------
function rng(seed){let s=seed>>>0||1;return()=>((s=Math.imul(s^s>>>15,1|s)+0x6D2B79F5|0,((s^s>>>14)>>>0)/4294967296))}
const BARS = {
  easy:[ [[0,'A'],[2,'B']], [[0,'A',1.5],[2,'B',1.5]], [[0,'W'],[2,'A']], [[0,'A'],[2,'A']] ],
  mid: [ [[0,'A'],[1,'B'],[2,'A'],[3,'B']], [[0,'A',1.5],[2,'B'],[3,'B']], [[0,'W'],[1,'A'],[2,'B'],[3,'W']], [[0,'A'],[1,'A'],[2,'B'],[3,'B']], [[0,'W',1.5],[2,'A'],[3,'B']] ],
  hard:[ [[0,'A'],[.5,'B'],[1,'A'],[2,'B'],[2.5,'A'],[3,'B']], [[0,'A',3],[1,'B'],[2,'B'],[3,'B']], [[0,'W'],[1,'W'],[2,'A'],[2.5,'B'],[3,'W']], [[0,'A'],[1,'B'],[1.5,'A'],[2,'B'],[3,'W',.75]], [[0,'A'],[1,'B'],[2,'A'],[3,'B']] ]
};
function makeChart(beatAt, nBeats, nl, diff, target, seed, loud, startBar=1){
  const r = rng(seed), notes=[]; let moves=0, bar=startBar;
  const pool = diff==='easy'?BARS.easy:diff==='mid'?BARS.easy.concat(BARS.mid,BARS.mid):BARS.mid.concat(BARS.hard,BARS.hard);
  const busy = new Array(nl).fill(-1);
  while((bar+1)*4 < nBeats && moves < target){
    const b0 = bar*4;
    if(loud && !loud[b0]){bar++;continue}
    if(diff==='easy' && bar%8===0){bar++;continue}          // такт на передышку
    const p = pool[Math.floor(r()*pool.length)];
    let A = Math.floor(r()*nl), B = nl===2?1-A:(A+1+Math.floor(r()*(nl-1)))%nl;
    for(const [off,sel,hold] of p){
      if(moves>=target) break;
      const bt = b0+off, i=Math.floor(bt), fr=bt-i;
      const t = beatAt(i)+(beatAt(i+1)-beatAt(i))*fr;
      const d = hold ? (beatAt(i+1)-beatAt(i))*hold : 0;
      const lanes = sel==='W' ? (nl===2?[0,1]:(r()<.5?[0,3]:[1,2])) : [sel==='A'?A:B];
      if(lanes.some(l=>busy[l]>t-.05)) continue;
      lanes.forEach(l=>{notes.push({t,d,l,ch:lanes.length>1});busy[l]=t+d});
      moves++;
    }
    bar++;
  }
  return {notes, moves, end:bar*4};
}

function makeMelChart(st, nl, diff, target, seed, startBeat=4){
  const r=rng(seed), spb=60/st.bpm, notes=[], busy=new Array(nl).fill(-1);
  const ms=st.notes.filter(n=>n.m!=null).map(n=>n.m), lo=Math.min(...ms), hi=Math.max(...ms);
  const gap=diff==='easy'?1:.5, holdMin=diff==='easy'?2:diff==='mid'?1.5:1;
  let moves=0, loop=Math.max(0,Math.floor((startBeat-4)/st.len)), last=-9, lastM=null, lane=0, endB=startBeat;
  while(moves<target && loop<300){
    for(const n of st.notes){
      if(moves>=target) break;
      if(n.m==null) continue;
      const beat=4+loop*st.len+n.t;
      if(beat<startBeat-1e-6) continue;
      if(beat-last<gap-1e-6) continue;
      if(diff==='easy' && Math.abs(n.t-Math.round(n.t))>1e-6) continue;
      let l;
      if(nl===2) l = lastM==null?0 : n.m>lastM?1 : n.m<lastM?0 : 1-lane;
      else { l=Math.min(3,Math.floor((n.m-lo)/(hi-lo+1)*4)); if(l===lane&&n.m!==lastM) l=(l+(n.m>lastM?1:3))%4; }
      const t=beat*spb, d=n.d>=holdMin?(n.d-.5)*spb:0;
      let lanes=[l];
      if(n.d>=2 && r()<(diff==='hard'?.5:diff==='mid'?.35:.25)) lanes = nl===2?[0,1]:(r()<.5?[0,3]:[1,2]);
      if(lanes.some(x=>busy[x]>t-.05)) continue;
      lanes.forEach(x=>{notes.push({t,d,l:x,ch:lanes.length>1});busy[x]=t+d});
      moves++; last=beat; lastM=n.m; lane=l; endB=beat+n.d;
    }
    loop++;
  }
  return {notes, moves, end:endB};
}

// ---------- фигура в игре: подсвечиваем, чем двигать ----------
let BODY=null, figLanes=[];
fetch('body.json').then(r=>r.json()).then(j=>BODY=j).catch(()=>{});
function buildFig(mk){
  const box=g('#gFig'), m=MODES[mk], nl=m.lanes.length, sides=nl===2?['L','R']:['L','L','R','R'];
  figLanes=m.lanes.map(()=>[]);
  let svg;
  if(m.fig==='face'){ if(!window.FACE){box.innerHTML='';return} box.innerHTML=window.FACE.svg({cls:'fz',id:'rfc'}); svg=box.querySelector('svg');
    svg.querySelectorAll('path.fz').forEach(p=>{const key=p.dataset.part||p.dataset.z; m.lanes.forEach((ln,i)=>{if(ln.z.includes(key)&&(ln.all||p.dataset.side===sides[i]))figLanes[i].push(p)})});
    return; }
  if(!BODY){box.innerHTML='';return}
  const b=(BODY[LS.get('sex','f')]||BODY.f)[m.fig], vb=b.vb.split(' ').map(Number), mid=vb[0]+vb[2]/2;
  box.innerHTML=`<svg viewBox="${b.vb}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><g>${b.p.map(([sl,ds])=>ds.map(d=>`<path data-s="${sl}" d="${d}"/>`).join('')).join('')}</g><path class="rol" d="${b.o}"/></svg>`;
  svg=box.querySelector('svg'); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  svg.querySelectorAll('path[data-s]').forEach(p=>{const bb=p.getBBox(),side=bb.x+bb.width/2<mid?'L':'R';
    m.lanes.forEach((ln,i)=>{if(ln.z.includes(p.dataset.s)&&(ln.all||sides[i]===side)){figLanes[i].push(p);x0=Math.min(x0,bb.x);y0=Math.min(y0,bb.y);x1=Math.max(x1,bb.x+bb.width);y1=Math.max(y1,bb.y+bb.height)}})});
  if(x1>x0){const w=x1-x0,h=y1-y0,pad=Math.max(w,h)*.3,hh=h+pad*2,ww=Math.max(w+pad*2,vb[2]*.55);
    svg.setAttribute('viewBox',`${(x0+x1)/2-ww/2} ${(y0+y1)/2-hh/2} ${ww} ${hh}`)}
}
// три маленькие фигуры (спина, перед, лицо): подсвечиваем часть с ближайшей плитки
let multi=null;
function buildMulti(){
  const box=g('#gFig'); multi={};
  if(!BODY||!window.FACE){box.innerHTML='';return}
  const sx=LS.get('sex','f'), B=BODY[sx]||BODY.f;
  const body=v=>{const b=B[v];return `<svg viewBox="${b.vb}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" data-v="${v}"><g>${b.p.map(([sl,ds])=>ds.map(d=>`<path data-s="${sl}" d="${d}"/>`).join('')).join('')}</g><path class="rol" d="${b.o}"/></svg>`};
  box.innerHTML=`<div class="tri">${body('back')}${body('front')}${window.FACE.svg({cls:'fz',id:'rfc2'})}</div>`;
  const all=LPOOL.flat();
  box.querySelectorAll('svg').forEach(svg=>{
    const v=svg.dataset.v||'face';
    if(v==='face'){ svg.querySelectorAll('path.fz').forEach(p=>{const key=p.dataset.part||p.dataset.z; all.forEach(mk=>{const m=MODES[mk]; if(m.fig!=='face')return; m.lanes.forEach((ln,i)=>{if(ln.z.includes(key)&&(ln.all||p.dataset.side===['L','R'][i]))(multi[mk+i]=multi[mk+i]||[]).push(p)})})}); return; }
    const vb=svg.getAttribute('viewBox').split(' ').map(Number), mid=vb[0]+vb[2]/2;
    svg.querySelectorAll('path[data-s]').forEach(p=>{const bb=p.getBBox(),side=bb.x+bb.width/2<mid?'L':'R';
      all.forEach(mk=>{const m=MODES[mk]; if(m.fig!==v)return; m.lanes.forEach((ln,i)=>{if(ln.z.includes(p.dataset.s)&&(ln.all||['L','R'][i]===side))(multi[mk+i]=multi[mk+i]||[]).push(p)})})});
  });
}
function paintMulti(t){
  const val={};
  for(const n of G.notes){ if(!n.mk) continue; const dt=n.t-t; if(dt>.9) break; const k=n.mk+n.l;
    let v=0; if(n.holding) v=1; else if(n.judged && n.judged!=='miss'){ v=Math.max(0,1-(t-n.t)/.35); } else if(!n.judged && dt>-.2) v=.25+.45*(1-Math.max(0,dt)/.9);
    if(v>(val[k]||0)) val[k]=v; }
  for(const k in multi){ const v=val[k]||0, c=k.endsWith('0')?L:Rc, f=v>.02?hexA(c,.35+.65*v):'', sw=v>.6?String(2+6*v):'';
    multi[k].forEach(p=>{p.style.fill=f;p.style.stroke=v>.6?c:'';p.style.strokeWidth=sw}); }
}
function paintFig(t){
  if(S.kind==='levels'&&multi) return paintMulti(t);
  const m=MODES[curMode()];
  figLanes.forEach((ps,i)=>{
    let v=Math.max(0,1-(t-G.flash[i])/.35);
    for(const n of G.notes){ if(n.l!==i) continue; if(n.holding){v=1;break} if(n.judged) continue; const dt=n.t-t; if(dt>.7) break; if(dt>-.2) v=Math.max(v,.2+.4*(1-Math.max(0,dt)/.7)); break; }
    const c=m.lanes[i].c, f=v>.02?hexA(c,.35+.65*v):'', sw=v>.6?String(2+6*v):'';
    ps.forEach(p=>{p.style.fill=f;p.style.stroke=v>.6?c:'';p.style.strokeWidth=sw});
  });
}

// ---------- игра ----------
const G = {blocks:[], cb:0, ctx:null, synth:null, src:null, t0:0, notes:[], moves:0, done:0, combo:0, maxc:0, p:0, gd:0, m:0, paused:false, raf:0, held:new Set(), flash:[], msg:null, bpm:100, lat:0, ended:false};
const cv = g('#gCv'), cx = cv.getContext('2d');
const APPROACH = {easy:2.1, mid:1.7, hard:1.4};
// Музыка играет обычным аудио-элементом (как видео): так iPhone не глушит её в беззвучном режиме и в приложениях.
const player = new Audio(); player.setAttribute('playsinline',''); player.preload='auto';
let clock = {last:-1, at:0}, songUrl = null;
const now = () => { if(!G.live) return -1; const ct = player.currentTime;
  if(G.loopDur && ct < clock.last - 1) G.loops++;            // музыка пошла на новый круг
  const base = (G.loops||0)*(G.loopDur||0) - G.t0;
  if(player.paused || G.paused){ clock.last = ct; return base + ct; }
  if(ct !== clock.last){ clock.last = ct; clock.at = performance.now(); }
  return base + clock.last + Math.min(.5,(performance.now()-clock.at)/1000); };

function silentWav(){const n=4000,b=new Uint8Array(44+n),v=new DataView(b.buffer),w=(o,s)=>[...s].forEach((c,i)=>b[o+i]=c.charCodeAt(0));
  w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);b.fill(128,44);
  let s='';b.forEach(x=>s+=String.fromCharCode(x));return 'data:audio/wav;base64,'+btoa(s)}
function wavBlob(buf){const d=buf.getChannelData(0),n=d.length,sr=buf.sampleRate,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
  w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++){const x=Math.max(-1,Math.min(1,d[i]));v.setInt16(44+i*2,x<0?x*0x8000:x*0x7fff,true)}
  return new Blob([b],{type:'audio/wav'})}
const gcd=(a,b)=>b?gcd(b,a%b):a;
function period(st){ if(!st.mel) return 16; let p=st.len*st.clen/gcd(st.len,st.clen); while(p%4) p*=2; return p; }
async function renderSong(styleId){
  const st = STYLES.find(s=>s.id===styleId), dur = period(st)*60/st.bpm;
  const OAC = window.OfflineAudioContext||window.webkitOfflineAudioContext, sr = 24000;
  const oc = new OAC(1, Math.ceil(sr*dur), sr);
  const comp = oc.createDynamicsCompressor(), master = oc.createGain();
  master.gain.value = 1; master.connect(comp); comp.connect(oc.destination);
  Synth(oc, master, styleId).render(dur, true);
  const buf = await new Promise((ok,no)=>{ const p = oc.startRendering(); if(p&&p.then) p.then(ok,no); else oc.oncomplete = e=>ok(e.renderedBuffer); });
  return wavBlob(buf);
}
const curBlock = () => { if(!G.blocks?.length) return 0; const t=now(); let i=0; G.blocks.forEach((b,k)=>{if(t>=b.at)i=k}); return i; };
const curMode = () => G.blocks?.length ? G.blocks[G.cb||0].mode : S.mode;

function start(){
  const sq = seq(); if(!sq.length) return;
  closeGame(true);
  const run = G.run = (G.run||0)+1;
  // в момент нажатия "разблокируем" аудио-элемент тишиной: потом iPhone разрешит включить на нём музыку
  try{ if(navigator.audioSession) navigator.audioSession.type='playback'; }catch(e){}
  player.src = silentWav(); player.play().catch(()=>{});
  G.live = false; G.t0 = 0; G.loops = 0; G.loopDur = 0;
  const per = S.kind==='combo' ? S.per : (S.style==='file' ? 400 : S.count);
  let gen, T, title;
  if(S.style==='file' && S.file){
    const b = S.file.beats, sp = b.length>1?b[1]-b[0]:.5;
    const beatAt = i => i<b.length ? b[i] : b[b.length-1]+(i-b.length+1)*sp;
    T = x => { const i=Math.floor(x); return beatAt(i)+(beatAt(i+1)-beatAt(i))*(x-i); };
    gen = (beat, nl, k, dd=S.diff, pp=per) => makeChart(beatAt, b.length, nl, dd, pp, 7+k, null, Math.round(beat/4));
    G.bpm = S.file.bpm; title = S.file.name;
    G.t0 = 0;
  }else if(STYLES.find(s=>s.id===S.style)?.rec){
    const st = STYLES.find(s=>s.id===S.style), spb = 60/st.bpm, nb = Math.floor((st.dur-st.off-3)/spb);
    const beatAt = i => st.off + i*spb;
    T = x => st.off + x*spb;
    gen = (beat, nl, k, dd=S.diff, pp=per) => makeChart(beatAt, nb, nl, dd, pp, st.bpm*7+nl+k*13+Date.now()%97, null, Math.round(beat/4));
    G.bpm = st.bpm; title = st.n;
  }else{
    const st = STYLES.find(s=>s.id===S.style), spb = 60/st.bpm;
    T = x => x*spb;
    gen = (beat, nl, k, dd=S.diff, pp=per) => st.mel ? makeMelChart(st, nl, dd, pp, st.bpm*7+nl+k*13, beat) : makeChart(i=>i*spb, 100000, nl, dd, pp, st.bpm*7+nl+k*13, null, Math.round(beat/4));
    G.bpm = st.bpm; title = st.n;
  }
  // части по очереди: между ними один пустой такт с подсказкой
  let beat = 4, notes = [], moves = 0; const blocks = [];
  if(S.kind==='levels'){
    const r = rng(Date.now()%100000), L0 = S.diff==='easy'?0:S.diff==='mid'?2:4, nLv = S.auto ? Math.min(6, LEVELS.length-L0) : LEVELS.length-L0;
    let prev = null;
    for(let k=0;k<nLv;k++){
      const lv = LEVELS[L0+k], pool = LPOOL.slice(0, lv.add+1).flat(), res = gen(beat, 2, k, lv.d, LMOVES);
      const ns = res.notes.sort((a,b)=>a.t-b.t), out = []; let cnt = 0, mk = null, lastT = null;
      for(const n of ns){
        if(n.t!==lastT){ if(cnt%lv.g===0){ const c=pool.filter(x=>x!==prev); mk=c[Math.floor(r()*c.length)]; prev=mk; } cnt++; lastT=n.t; }
        if(n.ch && MODES[mk].noBoth){ if(out.some(o=>o.t===n.t)) continue; n.ch=false; }
        n.mk = mk; n.ap = lv.ap; n.b = k; out.push(n);
      }
      blocks.push({mode:'lvl', at: k ? T(beat-4) : -1e9, from: T(beat), ap: lv.ap, level: L0+k+1, title:`Уровень ${L0+k+1}`, sub: lv.sub});
      notes = notes.concat(out); moves += res.moves;
      beat = Math.ceil((res.end+.01)/4)*4 + 4;
    }
  }
  else sq.forEach((mk,k)=>{
    const m = MODES[mk], nl = m.lanes.length, res = gen(beat, nl, k);
    let ns = res.notes;
    if(m.noBoth){ const seen=new Set(); ns = ns.filter(n=>{ if(!n.ch) return true; if(seen.has(n.t)) return false; seen.add(n.t); n.ch=false; return true; }); }
    ns.forEach(n=>n.b=k);
    blocks.push({mode:mk, at: k ? T(beat-4) : -1e9, from: T(beat)});
    notes = notes.concat(ns); moves += res.moves;
    beat = Math.ceil((res.end+.01)/4)*4 + 4;
  });
  const nl0 = Math.max(...sq.map(k=>MODES[k].lanes.length));
  Object.assign(G, {lives:5, over:false, notes, moves, blocks, cb:-1, done:0, combo:0, maxc:0, p:0, gd:0, m:0, paused:false, ended:false, flash:new Array(nl0).fill(-9), msg:null});
  G.held.clear();
  const byT={}; G.notes.forEach(n=>{if(n.ch)(byT[n.t]=byT[n.t]||[]).push(n)});
  Object.values(byT).forEach(p=>{if(p.length===2){p.sort((x,y)=>x.l-y.l);p[0].pair=p[1];p[1].pair=p[0];p[0].lead=true}});
  g('#gTitle').textContent = `${S.kind==='levels'?'Уровни':S.kind==='combo'?COMBOS[S.combo].n:MODES[S.mode].n} · ${title}`;
  g('#gProg').hidden = sq.length<2 && S.kind!=='levels';
  g('#gEnd').hidden = true; g('#gPause').textContent='Пауза';
  game.hidden = false; game.classList.toggle('auto',S.auto); document.body.style.overflow='hidden';
  resize(); if(S.kind==='levels') buildMulti(); switchBlock(0); hud(); loop();
  g('#gPause').focus();
  // готовим музыку и включаем
  g('#gMsg').innerHTML = '<span style="font-size:20px">Готовлю музыку…</span>';
  (async()=>{
    try{
      let url;
      const stR = STYLES.find(x=>x.id===S.style);
      if(S.style==='file' && S.file){ url = S.file.url; player.loop = false; }
      else if(stR?.rec){ url = stR.rec; player.loop = false; }
      else { const st = STYLES.find(x=>x.id===S.style), blob = await renderSong(S.style); if(run!==G.run) return; if(songUrl) URL.revokeObjectURL(songUrl); url = songUrl = URL.createObjectURL(blob); player.loop = true; G.loopDur = period(st)*60/st.bpm; }
      player.src = url; player.currentTime = 0; clock = {last:0, at:performance.now()}; G.loops = 0;
      await player.play();
      if(run!==G.run) return;
      G.live = true; g('#gMsg').textContent = '';
    }catch(e){
      if(run!==G.run) return;
      g('#gMsg').innerHTML = '<button class="btn" id="gSound" style="font-size:18px;pointer-events:auto">Включить музыку</button>';
      g('#gSound').onclick = ()=>{ player.play().then(()=>{G.live=true;g('#gMsg').textContent=''}).catch(()=>{ g('#gMsg').innerHTML='<span style="font-size:16px">Телефон не дал включить звук. Попробуй открыть сайт в Safari.</span>'; G.live=true; }); };
    }
  })();
}
function switchBlock(i){
  G.cb = i; const m = MODES[G.blocks[i].mode], nl = m.lanes.length;
  if(G.blocks[i].mode!=='lvl') buildFig(G.blocks[i].mode);
  g('#gPads').style.gridTemplateColumns = `repeat(${nl},minmax(0,1fr))`;
  g('#gPads').innerHTML = S.auto ? '' : m.lanes.map((l,j)=>`<button class="pad" data-l="${j}" style="background:${l.c}">${l.n}<br><small style="font-weight:600;opacity:.7">${l.k[0].toUpperCase()}</small></button>`).join('');
  if(G.blocks[i].mode==='lvl'){ G.lives=Math.min(5,G.lives+(i?1:0)); progLv(); return; }
  g('#gProg').innerHTML = G.blocks.map((b,k)=>`<span class="${k===i?'on':k<i?'done':''}">${MODES[b.mode].n}</span>`).join('');
  g('#gProg').querySelector('.on')?.scrollIntoView({inline:'center',block:'nearest'});
}
function progLv(){ const b=G.blocks[G.cb]; g('#gProg').innerHTML = `<span class="on">Уровень ${b.level}</span>`+(S.auto?'':`<span>${'♥'.repeat(Math.max(0,G.lives))}${'♡'.repeat(Math.max(0,5-G.lives))}</span>`); }
function resize(){const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;cv.width=Math.max(1,r.width*d);cv.height=Math.max(1,r.height*d);cx.setTransform(d,0,0,d,0,0)}
addEventListener('resize',()=>{if(!game.hidden)resize()});
function hud(){
  g('#gCnt').textContent = `${G.done} / ${G.moves} движений${G.combo>2?` · серия ${G.combo}`:''}`;
  const w = G.moves?Math.round(G.done/G.moves*100):0;
  g('#gWarm').textContent = `Разогрев ${w}%`; g('#gBar').style.width = w+'%';
}
function judge(n, kind){
  if(n.judged) return;
  const first = !n.ch || !G.notes.some(o=>o!==n&&o.ch&&o.t===n.t&&o.judged);
  n.judged = kind;
  if(kind==='miss'){G.combo=0; G.m++; if(S.kind==='levels'&&!S.auto&&first){ G.lives--; progLv(); if(G.lives<=0){ G.over=true; setTimeout(finish,300); } } }
  else{ G.combo++; G.maxc=Math.max(G.maxc,G.combo); kind==='perfect'?G.p++:G.gd++; G.flash[n.l]=now(); }
  if(first) G.done++;
  G.msg = {t:now(), k:kind};
  hud();
}
function press(l){
  if(!G.live||G.paused||G.ended) return;
  const t = now(); G.held.add(l); padOn(l,true);
  let best=null, bd=1;
  for(const n of G.notes){ if(n.l!==l||n.judged) continue; const d=Math.abs(n.t-t); if(d<bd){bd=d;best=n} if(n.t>t+.3)break; }
  if(best && bd<=.15){ judge(best, bd<=.075?'perfect':'good'); if(best.d) best.holding=true; }
}
function release(l){
  G.held.delete(l); padOn(l,false);
  if(!G.live) return; const t=now();
  for(const n of G.notes) if(n.l===l && n.holding){ n.holding=false; if(t < n.t+n.d-.15){ n.early=true; G.msg={t, k:'early'}; if(n.judged==='perfect'){G.p--;G.gd++} } }
}
function padOn(l,on){ g(`.pad[data-l="${l}"]`)?.classList.toggle('on',on); }

function loop(){
  G.raf = requestAnimationFrame(loop);
  if(G.paused) return;
  const t = now(), bi = curBlock(); if(bi!==G.cb) switchBlock(bi);
  const m = MODES[curMode()], nl = m.lanes.length, ap = G.blocks[bi]?.ap || APPROACH[S.diff];
  const nb = G.blocks[bi+1], nx = g('#gNext');
  const cueB = (t<G.blocks[0].from && t>=-0.3) ? G.blocks[0] : (G.blocks[bi] && t>=G.blocks[bi].at && t<G.blocks[bi].from && bi>0) ? G.blocks[bi] : null;
  if(cueB){ nx.hidden=false; const mm=MODES[cueB.mode], left=Math.max(1,Math.ceil((cueB.from-t)/(60/G.bpm))); nx.innerHTML = cueB.title ? `<small>через ${left}</small><b>${cueB.title}</b><small>${cueB.sub}</small>` : `<small>${bi===0?'Начинаем':'Дальше'} · через ${left}</small><b>${mm.n}</b><small>${mm.cue||''}</small>`; } else nx.hidden=true;
  // авто-режим и промахи
  for(const n of G.notes){
    if(n.judged) { if(n.holding && t>=n.t+n.d) n.holding=false; continue; }
    if(S.auto && t>=n.t){ judge(n,'perfect'); if(n.d) n.holding=true; }
    else if(t > n.t+.18) judge(n,'miss');
  }
  const last = G.notes.length ? Math.max(...G.notes.map(n=>n.t+n.d)) : 0;
  if(!G.ended && !G.over && (t > last+1.2 || (G.live && player.ended))) finish();
  paintFig(t);
  // рисуем
  const r = cv.getBoundingClientRect(), W=r.width, H=r.height, hy=H*.84, lw=W/nl, beat=60/G.bpm;
  cx.clearRect(0,0,W,H);
  m.lanes.forEach((ln,i)=>{
    const x=i*lw; const gr=cx.createLinearGradient(0,0,0,H);gr.addColorStop(0,hexA(ln.c,.06));gr.addColorStop(1,hexA(ln.c,.32));
    cx.fillStyle=gr; cx.fillRect(x+4,0,lw-8,H);
    cx.fillStyle='rgba(255,255,255,.05)'; for(let k=1;k<6;k++) cx.fillRect(x+4,H*k/6,lw-8,1);
  });
  // линии тактов, двигаются вместе с плитками
  for(let b=Math.ceil((t-.5)/beat); b*beat < t+ap; b++){ const y=hy-(b*beat-t)/ap*hy; if(y<0||b<4) continue; cx.fillStyle=b%4===0?'rgba(255,255,255,.14)':'rgba(255,255,255,.05)'; cx.fillRect(0,y,W,b%4===0?2:1); }
  // зона попадания
  const pulse = Math.max(0,1-((t%beat+beat)%beat)/beat*3);
  m.lanes.forEach((ln,i)=>{
    const x=i*lw+10, w=lw-20, fl=Math.max(0,1-(t-G.flash[i])/.25), on=G.held.has(i);
    cx.lineWidth=4+pulse*2; cx.strokeStyle=hexA(ln.c,.85+pulse*.15); cx.fillStyle=hexA(ln.c,.22+fl*.6+(on?.35:0)); cx.shadowColor=ln.c; cx.shadowBlur=10+pulse*14+fl*20;
    rr(x,hy-22,w,44,16); cx.fill(); cx.stroke(); cx.shadowBlur=0;
    if(fl>0){cx.strokeStyle=hexA(ln.c,fl);cx.lineWidth=2;for(let k=0;k<6;k++){const a=k/6*Math.PI*2+t*2,R1=34+(1-fl)*20,cX=x+w/2;cx.beginPath();cx.moveTo(cX+Math.cos(a)*R1*.6,hy+Math.sin(a)*R1*.4);cx.lineTo(cX+Math.cos(a)*R1,hy+Math.sin(a)*R1*.7);cx.stroke()}}
  });
  // плитки
  cx.textAlign='center'; cx.textBaseline='middle';
  for(const n of G.notes){
    if(n.t-t > (n.ap||ap)+.2) break;
    const end = n.t+n.d; if(end < t-.3 && !n.holding) continue;
    if(n.judged && n.judged!=='miss' && !n.d) continue;
    const nm=MODES[n.mk||G.blocks[n.b]?.mode]||m, ln=nm.lanes[n.l]||m.lanes[0], x=n.l*lw+14, w=lw-28, nap=n.ap||ap;
    const y = hy-(n.t-t)/nap*hy, ye = hy-(end-t)/nap*hy;
    if(n.d){ const top=Math.max(-20,ye), bot=n.judged&&n.judged!=='miss'&&!n.early?Math.min(y,hy):y;
      if(bot>top){cx.fillStyle=hexA(ln.c,n.early||n.judged==='miss'?.18:.42); rr(x+8,top,w-16,bot-top,14); cx.fill();
        cx.fillStyle='rgba(255,255,255,.9)'; cx.font='700 14px Onest,sans-serif'; if(bot-top>40) cx.fillText(n.holding?'Держи!':'Держи',x+w/2,Math.max(top+20,Math.min(bot-24,hy-60)));} }
    if(n.judged && n.judged!=='miss') continue;
    const a = n.judged==='miss'?.3:1, pr=n.pair, joined = pr && (!pr.judged||pr.judged==='miss') ;
    cx.globalAlpha=a;
    if(joined && Math.abs(pr.l-n.l)===1){                 // соседние дорожки: одна общая плитка через границу
      if(!n.lead){cx.globalAlpha=1;continue}
      const x2=pr.l*lw+14+w, gr=cx.createLinearGradient(x,0,x2,0); gr.addColorStop(0,ln.c); gr.addColorStop(1,nm.lanes[pr.l].c);
      cx.shadowColor='#fff'; cx.shadowBlur=18; cx.fillStyle=gr; rr(x,y-18,x2-x,36,16); cx.fill(); cx.shadowBlur=0;
      cx.fillStyle='rgba(255,255,255,.35)'; rr(x+8,y-14,x2-x-16,8,4); cx.fill();
      label(nm.both[[n.l,pr.l].join(',')]||'Вместе',(x+x2)/2,y+2,x2-x-16);
    }else{
      cx.shadowColor=ln.c; cx.shadowBlur=20; cx.fillStyle=ln.c; rr(x,y-16,w,32,14); cx.fill(); cx.shadowBlur=0;
      cx.fillStyle='rgba(255,255,255,.35)'; rr(x+6,y-13,w-12,8,4); cx.fill();
      if(joined){                                          // дальние дорожки: перемычка между плитками
        if(n.lead){ const x2=pr.l*lw+14; cx.fillStyle='rgba(255,255,255,.55)'; cx.fillRect(x+w,y-4,x2-x-w,8);
          const txt=nm.both[[n.l,pr.l].join(',')]||'Вместе'; cx.font='800 14px Onest,sans-serif'; const tw=cx.measureText(txt).width+18, mx=(x+w+x2)/2;
          cx.fillStyle='#fff'; rr(mx-tw/2,y-14,tw,28,14); cx.fill(); cx.fillStyle='#0E1F35'; cx.fillText(txt,mx,y+1); }
      }else label(n.mk?tileLabel(n.mk,n.l):ln.s,x+w/2,y+2,w-10);
    }
    cx.globalAlpha=1;
  }
  // отсчёт и оценка
  if(G.msg && t-G.msg.t<.5){
    const k=G.msg.k, txt={perfect:'Точно!',good:'Хорошо',miss:'Мимо',early:'Рано отпустил(а)'}[k];
    cx.globalAlpha=1-(t-G.msg.t)/.5; cx.fillStyle={perfect:'#4fd1a5',good:'#E0B85A',miss:'#9aa6c7',early:'#E0956A'}[k];
    cx.font='800 26px Unbounded,sans-serif'; cx.fillText(txt,W/2,hy-110-(t-G.msg.t)*40); cx.globalAlpha=1;
  }
}
function label(txt,x,y,max){let f=16;cx.font=`800 ${f}px Onest,sans-serif`;while(f>11&&cx.measureText(txt).width>max){f--;cx.font=`800 ${f}px Onest,sans-serif`}cx.fillStyle='#0E1F35';cx.fillText(txt,x,y)}
function hexA(h,a){const n=parseInt(h.slice(1),16);return `rgba(${n>>16},${n>>8&255},${n&255},${Math.max(0,Math.min(1,a))})`}
function rr(x,y,w,h,r){r=Math.min(r,h/2,w/2);cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}

function finish(){
  if(G.ended) return;
  G.ended = true;
  const tot = G.p+G.gd+G.m, acc = tot?Math.round((G.p+G.gd*.6)/tot*100):0;
  if(S.kind==='levels'){ const lv=G.blocks[G.cb]?.level||1; g('#eTitle').textContent = G.over ? `Дошёл(дошла) до уровня ${lv}` : `Все уровни пройдены!`; }
  else g('#eTitle').textContent = S.auto ? 'Разминка готова' : acc>=85?'Отлично!':acc>=60?'Хорошо разогрелись':'Разминка готова';
  const parts = G.blocks.length>1 ? ` Части: ${G.blocks.map(b=>MODES[b.mode].n.toLowerCase()).join(', ')}.` : '';
  g('#eSub').textContent = (S.auto ? `${G.moves} движений под музыку. Как тело сейчас? Можно отметить на карте.` : `Точность ${acc}%, лучшая серия ${G.maxc}. Как тело сейчас? Можно отметить на карте.`) + parts;
  g('#eP').textContent=G.p; g('#eG').textContent=G.gd; g('#eM').textContent=G.m;
  g('#gEnd').hidden=false; g('#eAgain').focus();
  if(!S.auto){const b=LS.get('r.best',{});if(!b[key()]||acc>b[key()]){b[key()]=acc;LS.set('r.best',b)}renderSet()}
  setTimeout(()=>{ if(G.ended) stopAudio(); }, 600);
}
function stopAudio(){ try{ player.pause(); }catch(e){} }
function closeGame(silent){
  cancelAnimationFrame(G.raf); stopAudio();
  G.live=false; G.run=(G.run||0)+1;
  if(!silent){game.hidden=true;document.body.style.overflow='';$('#rStart').focus()}
}
function pause(on){
  if(!G.live||G.ended) return;
  G.paused = on ?? !G.paused;
  if(G.paused) player.pause(); else { clock={last:-1,at:0}; player.play().catch(()=>{}); }
  g('#gPause').textContent = G.paused?'Продолжить':'Пауза';
  g('#gMsg').textContent = G.paused?'Пауза':'';
}

// ---------- ввод ----------
$('#rStart').onclick = start;
g('#gClose').onclick = ()=>closeGame();
g('#eClose').onclick = ()=>closeGame();
g('#eAgain').onclick = start;
g('#gPause').onclick = ()=>pause();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!game.hidden)pause(true)});
const ptr = new Map();
function laneAt(e){
  const pad=e.target.closest?.('.pad'); if(pad) return +pad.dataset.l;
  if(e.target===cv){const r=cv.getBoundingClientRect();return Math.min(MODES[curMode()].lanes.length-1,Math.floor((e.clientX-r.left)/r.width*MODES[curMode()].lanes.length))}
  return null;
}
game.addEventListener('pointerdown',e=>{ if(S.auto) return; const l=laneAt(e); if(l==null) return; e.preventDefault(); ptr.set(e.pointerId,l); press(l); });
const up = e=>{ if(!ptr.has(e.pointerId)) return; const l=ptr.get(e.pointerId); ptr.delete(e.pointerId); if(![...ptr.values()].includes(l)) release(l); };
game.addEventListener('pointerup',up); game.addEventListener('pointercancel',up);
document.addEventListener('keydown',e=>{
  if(game.hidden) return;
  if(e.key==='Escape'){ closeGame(); return; }
  if(e.key===' '){ e.preventDefault(); pause(); return; }
  if(e.repeat||S.auto) return;
  const k=e.key.toLowerCase(), l=MODES[curMode()].lanes.findIndex(x=>x.k.includes(k));
  if(l>=0){ e.preventDefault(); press(l); }
});
document.addEventListener('keyup',e=>{
  if(game.hidden||S.auto) return;
  const k=e.key.toLowerCase(), l=MODES[curMode()].lanes.findIndex(x=>x.k.includes(k));
  if(l>=0) release(l);
});

// ---------- превью в разделе ----------
const pv = $('#rPrev'), px = pv.getContext('2d');
let pvBpm = 84;
function previewBpm(){ pvBpm = S.style==='file'&&S.file ? S.file.bpm : STYLES.find(s=>s.id===S.style).bpm; }
function prev(ts){
  requestAnimationFrame(prev);
  if(!pv.offsetParent) return;
  const r=pv.getBoundingClientRect(), d=devicePixelRatio||1;
  if(pv.width!==Math.round(r.width*d)){pv.width=r.width*d;pv.height=r.height*d}
  px.setTransform(d,0,0,d,0,0);
  const W=r.width,H=r.height,m=MODES[S.mode],nl=m.lanes.length,lw=Math.min(120,W*.7/nl),x0=(W-lw*nl)/2,hy=H*.8,beat=60/pvBpm,t=ts/1000,ap=2;
  px.clearRect(0,0,W,H);
  m.lanes.forEach((ln,i)=>{const x=x0+i*lw;px.fillStyle=hexA(ln.c,.08);px.fillRect(x+4,0,lw-8,H);
    px.strokeStyle=hexA(ln.c,.7);px.lineWidth=3;prr(x+10,hy-18,lw-20,36,14);px.stroke();
    px.fillStyle='rgba(255,255,255,.8)';px.font='600 13px Onest,sans-serif';px.textAlign='center';px.fillText(ln.n,x+lw/2,hy+40)});
  for(let b=Math.floor(t/beat)-1;b*beat<t+ap;b++){
    const l=((b*7)%5+b)%nl, y=hy-(b*beat-t)/ap*hy; if(y>hy+20||y<-20) continue;
    if(b%3===0&&nl===2){const g2=px.createLinearGradient(x0,0,x0+lw*2,0);g2.addColorStop(0,m.lanes[0].c);g2.addColorStop(1,m.lanes[1].c);px.fillStyle=g2;prr(x0+14,y-15,lw*2-28,30,13);px.fill()}
    else{const x=x0+l*lw;px.fillStyle=m.lanes[l].c;prr(x+14,y-14,lw-28,28,12);px.fill()}
  }
  px.fillStyle='#fff';px.font='700 15px Unbounded,sans-serif';px.textAlign='center';
  px.fillText(`${pvBpm} ударов в минуту`,W/2,28);
}
function prr(x,y,w,h,r){px.beginPath();px.moveTo(x+r,y);px.arcTo(x+w,y,x+w,y+h,r);px.arcTo(x+w,y+h,x,y+h,r);px.arcTo(x,y+h,x,y,r);px.arcTo(x,y,x+w,y,r);px.closePath()}
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
renderSet(); previewBpm();
if(!reduce) requestAnimationFrame(prev); else requestAnimationFrame(t=>{prev(t)});
})();
