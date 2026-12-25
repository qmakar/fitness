'use strict';
/* Нарисованный транспорт для проигрывания маршрутов (SVG с объёмом: градиенты, блики, тени).
   Наземный транспорт нарисован сбоку и смотрит вправо (разворачивается по ходу движения),
   самолёт — сверху, носом вверх (поворачивается по курсу). */
const VEHICLE_ART = {
  bus: { w: 78, h: 42, svg: `<svg viewBox="0 0 120 64">
    <defs>
      <linearGradient id="vbB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a"/><stop offset=".5" stop-color="#ffac3f"/><stop offset="1" stop-color="#e27a22"/></linearGradient>
      <linearGradient id="vbG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4ecff"/><stop offset=".45" stop-color="#5d9bd6"/><stop offset="1" stop-color="#27507f"/></linearGradient>
      <radialGradient id="vbW"><stop offset="0" stop-color="#e9edf3"/><stop offset=".55" stop-color="#9aa3b1"/><stop offset="1" stop-color="#5a6270"/></radialGradient>
    </defs>
    <path d="M14 48 Q8 48 6 42 L4 16 Q4 7 14 7 H98 Q110 7 114 18 L116 38 Q116 48 106 48 Z" fill="url(#vbB)" stroke="#a9561a" stroke-width="1.4"/>
    <path d="M12 9 H98 Q106 9 109 14 H12 Z" fill="#fff" opacity=".45"/>
    <rect x="11" y="15" width="74" height="15" rx="3.5" fill="url(#vbG)"/>
    <path d="M27 15 V30 M43 15 V30 M59 15 V30 M75 15 V30" stroke="#ffb24a" stroke-width="2.4"/>
    <path d="M90 15 H104 Q111 15 112.5 23 L113 30 H90 Z" fill="url(#vbG)"/>
    <path d="M14 29 L24 15 H29 L19 29 Z M46 29 L56 15 H59 L49 29 Z M93 28 L101 16 H104 L96 28 Z" fill="#fff" opacity=".35"/>
    <rect x="89" y="31" width="11" height="15" rx="2" fill="url(#vbG)" opacity=".85"/><path d="M94.5 31 V46" stroke="#e27a22" stroke-width="1.2"/>
    <rect x="5" y="34" width="83" height="3.2" fill="#fff" opacity=".75"/>
    <rect x="5" y="39" width="83" height="1.6" fill="#c9661c" opacity=".7"/>
    <ellipse cx="112.5" cy="40" rx="2.6" ry="2.2" fill="#fff6c4"/><circle cx="112.5" cy="40" r="5" fill="#fff6c4" opacity=".25"/>
    <rect x="4.5" y="37" width="2.6" height="7" rx="1" fill="#ff4d4d"/>
    <path d="M17 48 a12 12 0 0 1 24 0 Z M81 48 a12 12 0 0 1 24 0 Z" fill="#5a2c0e" opacity=".55"/>
    <g class="wheel"><circle cx="29" cy="49" r="9.5" fill="#15161c"/><circle cx="29" cy="49" r="5" fill="url(#vbW)"/><path d="M29 44.5 V53.5 M24.5 49 H33.5" stroke="#4d5460" stroke-width="1.3"/></g>
    <g class="wheel"><circle cx="93" cy="49" r="9.5" fill="#15161c"/><circle cx="93" cy="49" r="5" fill="url(#vbW)"/><path d="M93 44.5 V53.5 M88.5 49 H97.5" stroke="#4d5460" stroke-width="1.3"/></g>
  </svg>` },
  car: { w: 60, h: 30, svg: `<svg viewBox="0 0 100 50">
    <defs>
      <linearGradient id="vcB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9db2"/><stop offset=".45" stop-color="#ff5c80"/><stop offset="1" stop-color="#c92a52"/></linearGradient>
      <linearGradient id="vcG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4f1ff"/><stop offset="1" stop-color="#3a6aa0"/></linearGradient>
      <radialGradient id="vcW"><stop offset="0" stop-color="#eef1f5"/><stop offset="1" stop-color="#6b7380"/></radialGradient>
    </defs>
    <path d="M7 35 Q6 25 18 23 L33 12 Q37 9 45 9 H63 Q71 9 77 15 L84 22 Q95 23.5 95 32 V36 Q95 40 90 40 H11 Q7 40 7 35 Z" fill="url(#vcB)" stroke="#97203f" stroke-width="1.3"/>
    <path d="M37 14 H61 Q67 14 71 19 L75 22 H31 Z" fill="url(#vcG)"/>
    <path d="M54 14 V22" stroke="#c92a52" stroke-width="2.4"/>
    <path d="M40 21 L45 14 H48 L43 21 Z M60 21 L64 15 H66 L62 21 Z" fill="#fff" opacity=".45"/>
    <path d="M20 26 H86" stroke="#fff" stroke-width="1.3" opacity=".5"/>
    <ellipse cx="91" cy="29" rx="3" ry="2" fill="#fff6c4"/><rect x="7" y="27" width="3" height="4" rx="1" fill="#ff3b3b"/>
    <path d="M17 40 a10 10 0 0 1 20 0 Z M67 40 a10 10 0 0 1 20 0 Z" fill="#5b1023" opacity=".5"/>
    <g class="wheel"><circle cx="27" cy="40" r="8" fill="#15161c"/><circle cx="27" cy="40" r="4.2" fill="url(#vcW)"/><path d="M27 36 V44 M23 40 H31" stroke="#545b66" stroke-width="1.2"/></g>
    <g class="wheel"><circle cx="77" cy="40" r="8" fill="#15161c"/><circle cx="77" cy="40" r="4.2" fill="url(#vcW)"/><path d="M77 36 V44 M73 40 H81" stroke="#545b66" stroke-width="1.2"/></g>
  </svg>` },
  train: { w: 104, h: 33, svg: `<svg viewBox="0 0 170 54">
    <defs>
      <linearGradient id="vtB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e3e7f0"/><stop offset="1" stop-color="#b6bdcc"/></linearGradient>
      <linearGradient id="vtG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9e6ff"/><stop offset="1" stop-color="#2d5b8f"/></linearGradient>
    </defs>
    <path d="M8 40 Q5 40 5 36 V12 Q5 7 11 7 H122 Q146 7 160 27 Q165 34 158 40 Z" fill="url(#vtB)" stroke="#8a93a6" stroke-width="1.3"/>
    <path d="M5 31 H160 Q162 35 158 37 H5 Z" fill="#8f6bff"/>
    <path d="M5 34 H159" stroke="#ff5f9e" stroke-width="1.6"/>
    <g fill="url(#vtG)">${Array.from({ length: 9 }, (_, i) => `<rect x="${12 + i * 12}" y="14" width="8" height="10" rx="2"/>`).join('')}</g>
    <path d="M126 13 H140 Q150 16 154 25 H128 Z" fill="url(#vtG)"/>
    <path d="M130 24 L135 14 H138 L133 24 Z" fill="#fff" opacity=".45"/>
    <path d="M66 8 V40" stroke="#9aa3b5" stroke-width="1"/>
    <g fill="#23252e">${[22, 36, 102, 116].map(x => `<g class="wheel"><circle cx="${x}" cy="43" r="5"/><circle cx="${x}" cy="43" r="2" fill="#9aa3b1"/></g>`).join('')}</g>
  </svg>` },
  ferry: { w: 80, h: 44, svg: `<svg viewBox="0 0 120 66">
    <defs>
      <linearGradient id="vfH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d64b8"/><stop offset="1" stop-color="#16264a"/></linearGradient>
      <linearGradient id="vfS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d5dce8"/></linearGradient>
    </defs>
    <path d="M24 22 H88 Q92 22 92 26 V38 H22 V26 Q22 22 24 22 Z" fill="url(#vfS)" stroke="#9aa6ba"/>
    <path d="M34 12 H72 Q75 12 75 15 V23 H33 V15 Q33 12 34 12 Z" fill="url(#vfS)" stroke="#9aa6ba"/>
    <rect x="78" y="6" width="10" height="17" rx="2" fill="#ff5f5f"/><rect x="78" y="6" width="10" height="4" fill="#222"/>
    <g fill="#2d5b8f">${Array.from({ length: 8 }, (_, i) => `<rect x="${27 + i * 8}" y="27" width="5" height="5" rx="1.5"/>`).join('')}${Array.from({ length: 4 }, (_, i) => `<rect x="${38 + i * 8}" y="15.5" width="5" height="4" rx="1.2"/>`).join('')}</g>
    <path d="M4 38 H116 L104 55 Q102 57 98 57 H18 Q14 57 12 55 Z" fill="url(#vfH)" stroke="#0e1a35"/>
    <path d="M8 42 H112" stroke="#fff" stroke-width="2" opacity=".85"/>
    <path d="M0 58 Q10 54 20 58 T40 58 T60 58 T80 58 T100 58 T120 58" stroke="#bfe9ff" stroke-width="2.2" fill="none" opacity=".8" class="foam"/>
  </svg>` },
  plane: { w: 66, h: 66, svg: `<svg viewBox="0 0 100 100">
    <defs>
      <linearGradient id="vpF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9d1de"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#aeb8c8"/></linearGradient>
      <linearGradient id="vpW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f5fa"/><stop offset="1" stop-color="#9ea9bb"/></linearGradient>
    </defs>
    <path d="M45 41 L6 60 Q4 61 4 63 V66 L45 56 Z M55 41 L94 60 Q96 61 96 63 V66 L55 56 Z" fill="url(#vpW)" stroke="#7d889b" stroke-width=".8"/>
    <path d="M6 61 L4 66 M94 61 L96 66" stroke="#7cc4ff" stroke-width="2.2"/>
    <rect x="22" y="53" width="7" height="13" rx="3.4" fill="#8f99ab"/><rect x="71" y="53" width="7" height="13" rx="3.4" fill="#8f99ab"/>
    <rect x="23.2" y="53" width="4.6" height="3" rx="1.5" fill="#3a3f4b"/><rect x="72.2" y="53" width="4.6" height="3" rx="1.5" fill="#3a3f4b"/>
    <path d="M46 79 L31 89 V93 L47 88 Z M54 79 L69 89 V93 L53 88 Z" fill="url(#vpW)" stroke="#7d889b" stroke-width=".8"/>
    <path d="M50 4 Q57 9 57 22 V72 Q57 84 50 95 Q43 84 43 72 V22 Q43 9 50 4 Z" fill="url(#vpF)" stroke="#7d889b" stroke-width=".9"/>
    <path d="M46.5 12 Q50 8.5 53.5 12 L53 15 Q50 13.5 47 15 Z" fill="#23324f"/>
    <path d="M49 20 V76" stroke="#7cc4ff" stroke-width="2" opacity=".9"/>
    <path d="M47 84 L50 95 L53 84 Z" fill="#ff5f9e" opacity=".9"/>
  </svg>` },
  walk: { w: 34, h: 34, svg: `<div style="font-size:30px;line-height:34px;text-align:center">🚶</div>` },
};
