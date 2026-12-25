'use strict';
/* Нарисованный транспорт для проигрывания маршрутов (SVG с объёмом: градиенты, блики, тени).
   Весь транспорт нарисован сверху, носом вверх, и поворачивается вслед за дорогой или курсом. */
const VEHICLE_ART = {
  bus: { w: 28, h: 70, svg: `<svg viewBox="0 0 40 100">
    <defs>
      <linearGradient id="vbB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9741f"/><stop offset=".22" stop-color="#ffb347"/><stop offset=".5" stop-color="#ffd27e"/><stop offset=".78" stop-color="#ffb347"/><stop offset="1" stop-color="#d9741f"/></linearGradient>
      <linearGradient id="vbR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffcf7d"/><stop offset=".5" stop-color="#ffe7b8"/><stop offset="1" stop-color="#ffcf7d"/></linearGradient>
      <linearGradient id="vbG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe7ff"/><stop offset="1" stop-color="#2f5f96"/></linearGradient>
    </defs>
    <rect x="0.5" y="13" width="4" height="3" rx="1.2" fill="#3a3f4b"/><rect x="35.5" y="13" width="4" height="3" rx="1.2" fill="#3a3f4b"/>
    <rect x="3" y="3" width="34" height="94" rx="9" fill="url(#vbB)" stroke="#a9561a" stroke-width="1.3"/>
    <path d="M7 9 Q20 3 33 9 L31.5 19 Q20 16 8.5 19 Z" fill="url(#vbG)"/>
    <path d="M10 15 L14 7.5 H17 L13 16 Z" fill="#fff" opacity=".5"/>
    <rect x="4.5" y="22" width="3" height="62" rx="1.5" fill="url(#vbG)" opacity=".9"/><rect x="32.5" y="22" width="3" height="62" rx="1.5" fill="url(#vbG)" opacity=".9"/>
    <rect x="9" y="22" width="22" height="64" rx="4" fill="url(#vbR)"/>
    <rect x="13" y="42" width="14" height="18" rx="3" fill="#f3f5f9" stroke="#c7ccd5" stroke-width=".8"/>
    <path d="M15 46 H25 M15 49.5 H25 M15 53 H25 M15 56.5 H25" stroke="#c7ccd5" stroke-width=".9"/>
    <rect x="15" y="27" width="10" height="8" rx="2" fill="#ffd89a" stroke="#e8a24a" stroke-width=".8"/>
    <rect x="15" y="68" width="10" height="8" rx="2" fill="#ffd89a" stroke="#e8a24a" stroke-width=".8"/>
    <rect x="10" y="89" width="20" height="5" rx="2" fill="url(#vbG)"/>
    <ellipse cx="10" cy="5.5" rx="3" ry="1.6" fill="#fff8cc"/><ellipse cx="30" cy="5.5" rx="3" ry="1.6" fill="#fff8cc"/>
    <rect x="5" y="95" width="5" height="1.8" rx=".9" fill="#ff4d4d"/><rect x="30" y="95" width="5" height="1.8" rx=".9" fill="#ff4d4d"/>
  </svg>` },
  car: { w: 22, h: 42, svg: `<svg viewBox="0 0 40 76">
    <defs>
      <linearGradient id="vcB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8264b"/><stop offset=".25" stop-color="#ff5c80"/><stop offset=".5" stop-color="#ff9db2"/><stop offset=".75" stop-color="#ff5c80"/><stop offset="1" stop-color="#b8264b"/></linearGradient>
      <linearGradient id="vcG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6f2ff"/><stop offset="1" stop-color="#2f5f96"/></linearGradient>
    </defs>
    <rect x="1" y="20" width="4" height="3" rx="1.2" fill="#3a3f4b"/><rect x="35" y="20" width="4" height="3" rx="1.2" fill="#3a3f4b"/>
    <path d="M8 4 Q20 0 32 4 Q36 6 36 14 V64 Q36 73 28 74 H12 Q4 73 4 64 V14 Q4 6 8 4 Z" fill="url(#vcB)" stroke="#8f1d3a" stroke-width="1.3"/>
    <path d="M12 7 Q20 5 28 7" stroke="#fff" stroke-width="1" opacity=".5" fill="none"/>
    <path d="M8 22 Q20 17 32 22 L30 32 Q20 30 10 32 Z" fill="url(#vcG)"/>
    <path d="M12 29 L16 21 H19 L15 30 Z" fill="#fff" opacity=".5"/>
    <rect x="10" y="33" width="20" height="22" rx="4" fill="#ff7a96"/>
    <path d="M10 56 Q20 58 30 56 L31 63 Q20 66 9 63 Z" fill="url(#vcG)"/>
    <ellipse cx="10" cy="5" rx="3" ry="1.5" fill="#fff8cc"/><ellipse cx="30" cy="5" rx="3" ry="1.5" fill="#fff8cc"/>
    <rect x="6" y="71" width="6" height="2" rx="1" fill="#ff3b3b"/><rect x="28" y="71" width="6" height="2" rx="1" fill="#ff3b3b"/>
  </svg>` },
  train: { w: 20, h: 96, svg: `<svg viewBox="0 0 30 150">
    <defs>
      <linearGradient id="vtB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa3b6"/><stop offset=".3" stop-color="#ffffff"/><stop offset=".7" stop-color="#eef1f6"/><stop offset="1" stop-color="#9aa3b6"/></linearGradient>
      <linearGradient id="vtG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe7ff"/><stop offset="1" stop-color="#2d5b8f"/></linearGradient>
    </defs>
    <path d="M15 2 Q27 8 27 30 V146 Q27 148 25 148 H5 Q3 148 3 146 V30 Q3 8 15 2 Z" fill="url(#vtB)" stroke="#7f889b" stroke-width="1.2"/>
    <path d="M8 14 Q15 7 22 14 L21 24 Q15 21 9 24 Z" fill="url(#vtG)"/>
    <path d="M3 34 V146 M27 34 V146" stroke="#8f6bff" stroke-width="2.4"/>
    <path d="M3 76 H27 M3 112 H27" stroke="#7f889b" stroke-width="1.6"/>
    <path d="M10 44 L20 52 M10 52 L20 44 M10 90 L20 98 M10 98 L20 90" stroke="#555c6b" stroke-width="1.2"/>
    <rect x="11" y="60" width="8" height="10" rx="1.5" fill="#d8dde7"/><rect x="11" y="124" width="8" height="10" rx="1.5" fill="#d8dde7"/>
  </svg>` },
  ferry: { w: 30, h: 76, svg: `<svg viewBox="0 0 44 110">
    <defs>
      <linearGradient id="vfH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#16264a"/><stop offset=".5" stop-color="#3d64b8"/><stop offset="1" stop-color="#16264a"/></linearGradient>
      <linearGradient id="vfD" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d3dae6"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#d3dae6"/></linearGradient>
    </defs>
    <path d="M22 2 Q40 22 40 46 V100 Q40 108 32 108 H12 Q4 108 4 100 V46 Q4 22 22 2 Z" fill="url(#vfH)" stroke="#0e1a35" stroke-width="1.2"/>
    <path d="M22 10 Q35 26 35 46 V98 Q35 103 30 103 H14 Q9 103 9 98 V46 Q9 26 22 10 Z" fill="url(#vfD)"/>
    <rect x="12" y="34" width="20" height="16" rx="3" fill="#f4f7fb" stroke="#aab4c6"/><rect x="14" y="36" width="16" height="4" rx="1.5" fill="#2d5b8f"/>
    <circle cx="22" cy="66" r="6" fill="#ff5f5f" stroke="#a83232"/><circle cx="22" cy="66" r="2.6" fill="#222"/>
    <rect x="5.5" y="56" width="3" height="10" rx="1.5" fill="#ff9f43"/><rect x="35.5" y="56" width="3" height="10" rx="1.5" fill="#ff9f43"/>
    <rect x="5.5" y="78" width="3" height="10" rx="1.5" fill="#ff9f43"/><rect x="35.5" y="78" width="3" height="10" rx="1.5" fill="#ff9f43"/>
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
