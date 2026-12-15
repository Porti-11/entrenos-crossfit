/* Dibujos del catálogo, tanda 1: los ejercicios más comunes en clase (Cross Training e Hyrox). */
(function (Fig) {
  'use strict';
  var byId = Fig.catById || {};
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function cp(base, o) { var r = clone(base); Object.keys(o || {}).forEach(function (k) { r[k] = clone(o[k]); }); return r; }
  // pone el dibujo a un ejercicio del catálogo
  function D(id, d) { var e = byId[id]; if (!e) return; ['f', 'lab', 'loop', 'm', 'md', 'ti', 'ik'].forEach(function (k) { if (d[k] !== undefined) e[k] = d[k]; }); }
  // copia el dibujo de otro ejercicio, cambiando el material si hace falta
  function from(id, src, props, extra) {
    var s = byId[src]; if (!s || !byId[id]) return;
    function fix(p) { if (!p || typeof p !== 'object' || !props) return p; var q = clone(p); q.P = typeof props === 'function' ? props(q.P || []) : props; return q; }
    var d = { f: (s.f || []).map(fix), lab: clone(s.lab || []), loop: s.loop, md: s.md, ti: s.ti, ik: s.ik };
    if (s.m) d.m = s.m.map(function (st) { if (typeof st === 'number') return st; var c = clone(st); if (c.p) c.p = fix(c.p); return c; });
    D(id, Object.assign(d, extra || {}));
  }
  var G = { hip: [0, -89.5], b: 180, L: { t: [0, -4] } };
  function F(o) { return cp(G, o); }
  var PB = { k: 'pbar', x: 8, y: -215 };
  var DB = { k: 'db', at: 'hand', r: 8 };
  var KB = function (rot) { return { k: 'kb', at: 'hand', rot: rot || 0 }; };
  var BALL = { k: 'ball', at: 'hand', r: 13 };
  var BAR = function (r) { return { k: 'bar', at: 'hand', r: r || 18 }; };
  var HANG = { hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] };
  var TOP = { hip: [4, -144], b: 180, L: { t: [4, -58], s: 1 }, A: { t: [8, -215], s: -1 }, P: [PB] };
  function hand(p) { var s = Fig.solve(p); return (s.arms[1] || s.arms[0]).e; }

  /* ---------- dominadas y colgado ---------- */
  var ARCH = { hip: [-4, -112], b: 172, L: { t: [-36, -36], s: 1 }, ft: -20, A: { t: [8, -214], s: -1 }, P: [PB] };
  var HOLLOW = { hip: [22, -110], b: 198, L: { t: [50, -40], s: 1 }, ft: 120, A: { t: [8, -214], s: -1 }, P: [PB] };
  D('kip-swing', { lab: ['Arco', 'Hueco'], f: [ARCH, HOLLOW], loop: true, md: 0.55 });
  D('kipping-pull-up', { lab: ['Arco', 'Hueco', 'Barbilla arriba'], ti: 2, f: [ARCH, HOLLOW, cp(TOP, { hip: [6, -146], L: { t: [16, -64], s: 1 } })], loop: true, md: 0.42 });
  D('colgado-activo', { lab: ['Colgado suelto', 'Hombros activos'], f: [cp(HANG, { hip: [8, -103], L: { t: [8, -17], s: 1 } }), cp(HANG, { hip: [8, -110], L: { t: [8, -24], s: 1 } })], md: 0.6 });
  var BOXL = { k: 'box', x0: -34, x1: 48, h: 22 };
  D('dominada-salto', { lab: ['De pie en el cajón', 'Barbilla arriba'], f: [{ hip: [6, -111.5], b: 180, L: { t: [6, -26], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB, BOXL] },
    { hip: [5, -146], b: 180, L: { t: [7, -62], s: 1 }, A: { t: [8, -215], s: -1 }, P: [PB, BOXL] }], md: 0.6 });
  D('dominada-negativa', { lab: ['Arriba', 'Bajando despacio', 'Colgado'], ti: 1, f: [TOP, cp(TOP, { hip: [6, -126], L: { t: [6, -40], s: 1 } }), HANG], m: [{ i: 0, d: 0.5 }, { i: 1, d: 1.1 }, { i: 2, d: 0.6 }, { i: 2, d: 0.5 }] });
  D('dominada-goma', { lab: ['Colgado con goma', 'Barbilla arriba'], f: [cp(HANG, { P: [PB, { k: 'ln', a: [4, -212], z: [12, -20] }] }), cp(TOP, { P: [PB, { k: 'ln', a: [4, -212], z: [8, -57] }] })], md: 0.6 });
  D('hanging-knee-raise', { lab: ['Colgado', 'Rodillas arriba'], f: [HANG, cp(HANG, { hip: [6, -114], L: { t: [40, -82], s: 1 }, ft: 100 })], md: 0.55 });
  D('dead-hang', { lab: ['Colgado relajado'], f: [cp(HANG, { hip: [8, -103], L: { t: [8, -17], s: 1 } })] });
  D('arch-hang', { lab: ['Colgado', 'Pecho a la barra'], f: [HANG, cp(HANG, { hip: [-6, -110], b: 170, L: { t: [-24, -28], s: 1 } })], md: 0.6 });

  /* ---------- flexiones y suelo ---------- */
  var PU_UP = { hip: [-19.8, -38.9], b: 107, L: { t: [-102, -14], s: 1 }, ft: -25, A: { r: [0, 54], s: -1 } };
  var PU_DN = { hip: [-16, -12], b: 92, L: { t: [-102, -12], s: 1 }, ft: -25, A: { r: [-6, 12], s: -1 } };
  D('hand-release-push-up', { lab: ['Arriba', 'Pecho al suelo', 'Manos arriba'], ti: 0, f: [PU_UP, PU_DN, cp(PU_DN, { A: { r: [-30, -6], s: -1 } })],
    m: [{ i: 0, d: 0.5 }, { i: 1, d: 0.3 }, { i: 2, d: 0.35 }, { i: 1, d: 0.45 }] });
  D('flexion-rodillas', { lab: ['Arriba', 'Abajo'], f: [{ hip: [-20, -36], b: 113, L: { t: [-92, -30], s: 1 }, ft: -40, A: { r: [0, 52], s: -1 } },
    { hip: [-17, -16], b: 97, L: { t: [-92, -30], s: 1 }, ft: -40, A: { r: [-6, 14], s: -1 } }], md: 0.6 });
  D('flexion-inclinada', { lab: ['Arriba', 'Abajo'], f: [{ hip: [5, -64.5], b: 134.7, L: { t: [-56, -4], s: 1 }, ft: -10, A: { t: [52, -46], s: -1 }, P: [{ k: 'box', x0: 36, x1: 110, h: 42 }] },
    { hip: [18.5, -47], b: 120, L: { t: [-56, -4], s: 1 }, ft: -10, A: { t: [52, -46], s: -1 }, P: [{ k: 'box', x0: 36, x1: 110, h: 42 }] }], md: 0.6 });
  D('flexion-declinada', { lab: ['Arriba', 'Abajo'], f: [{ hip: [-14.4, -53.9], b: 95.3, L: { t: [-100, -46], s: 1 }, ft: -30, A: { t: [38, -3], s: -1 }, P: [{ k: 'box', x0: -140, x1: -86, h: 40 }] },
    { hip: [-15.3, -31], b: 80, L: { t: [-100, -46], s: 1 }, ft: -30, A: { t: [38, -3], s: -1 }, P: [{ k: 'box', x0: -140, x1: -86, h: 40 }] }], md: 0.6 });
  var STAND = F({ A: { r: [3, 54], s: -1 } });
  D('up-down', { lab: ['De pie', 'Manos al suelo', 'Tumbado'], f: [STAND, { hip: [-20, -30], b: 115, L: { t: [0, -8], s: 1 }, ft: 60, A: { t: [36, -3], s: -1 } }, { hip: [-12, -12], b: 92, L: { t: [-96, -10], s: 1 }, ft: -25, A: { t: [30, -3], s: -1 } }], md: 0.45 });
  var SIDE_PL = { hip: [-30, -22], b: 103, L: { t: [-112, -6], s: 1 }, ft: 180, A: { a: [0, 90] }, A2: { a: [180, 180] } };
  D('side-plank', { lab: ['Posición'], ti: 0, f: [SIDE_PL] });
  D('knee-plank', { lab: ['Posición'], ti: 0, f: [{ hip: [-24, -26], b: 102, L: { t: [-94, -32], s: 1 }, ft: -40, A: { t: [46, -5], s: -1 } }] });
  D('plank-shoulder-taps', { lab: ['Plancha alta', 'Toque de hombro'], loop: true, f: [cp(PU_UP, { L: { t: [-102, -14], s: 1 }, A2: { r: [0, 54], s: -1 } }), cp(PU_UP, { A2: { r: [12, 6], s: 1 } })], md: 0.5 });
  D('superman', { lab: ['Tumbado', 'Brazos y piernas arriba'], f: [{ hip: [0, -8], b: 90, L: { t: [-86, -6], s: 1 }, ft: -90, A: { t: [104, -8], s: -1 } },
    { hip: [0, -9], b: 100, L: { t: [-82, -24], s: 1 }, ft: -100, A: { t: [96, -36], s: -1 } }], md: 0.7 });
  D('crunch', { lab: ['Tumbado', 'Hombros arriba'], f: [{ hip: [0, -8], b: 270, L: { t: [38, -4], s: 1 }, A: { r: [-14, -10], s: 1 } }, { hip: [0, -8], b: 238, L: { t: [38, -4], s: 1 }, A: { r: [-12, -14], s: 1 } }], md: 0.55 });
  D('v-up', { lab: ['Tumbado', 'En V'], f: [{ hip: [0, -8], b: 270, L: { t: [86, -6], s: 1 }, ft: 0, A: { t: [-106, -8], s: -1 } },
    { hip: [0, -10], b: 225, L: { t: [60, -64], s: 1 }, ft: 150, A: { t: [42, -72], s: -1 } }], md: 0.55 });
  D('alternating-v-up', { lab: ['Tumbado', 'Una pierna arriba'], f: [{ hip: [0, -8], b: 270, L: { t: [86, -6], s: 1 }, L2: { t: [86, -6], s: 1 }, ft: 0, ft2: 0, A: { t: [-106, -8], s: -1 } },
    { hip: [0, -8], b: 228, L: { t: [60, -62], s: 1 }, ft: 150, L2: { t: [86, -6], s: 1 }, ft2: 0, A: { t: [42, -70], s: -1 } }], md: 0.55 });
  D('russian-twist', { lab: ['A un lado', 'Al otro'], loop: true, f: [{ hip: [0, -10], b: 205, L: { t: [56, -30], s: 1 }, ft: 120, A: { r: [36, 18], s: 1 }, P: [{ k: 'ball', at: 'hand', r: 11 }] },
    { hip: [0, -10], b: 205, L: { t: [56, -30], s: 1 }, ft: 120, A: { r: [14, 30], s: 1 }, P: [{ k: 'ball', at: 'hand', r: 11 }] }], md: 0.45 });

  /* ---------- piernas y saltos ---------- */
  D('zancada-atras', { lab: ['De pie', 'Paso atrás'], f: [F({ hip: [36, -89.5], L: { t: [36, -4] }, A: { r: [3, 54], s: -1 } }),
    { hip: [-6, -60], b: 182, L: { t: [36, -4], s: 1 }, L2: { t: [-52, -14], s: 1 }, ft2: 40, A: { r: [3, 54], s: -1 } }], md: 0.6 });
  from('zancada-caminando', 'zancada');
  from('zancada-estatica', 'zancada', null, { m: undefined, f: [{ hip: [-14, -84], b: 180, L: { t: [32, -4], s: 1 }, L2: { t: [-56, -8], s: 1 }, ft2: 50, A: { r: [3, 54], s: -1 } },
    { hip: [-10, -60], b: 182, L: { t: [32, -4], s: 1 }, L2: { t: [-56, -14], s: 1 }, ft2: 40, A: { r: [3, 54], s: -1 } }] });
  D('zancada-con-salto', { lab: ['Abajo', 'En el aire', 'Abajo, otra pierna'], loop: true, ti: 1,
    f: [{ hip: [-6, -60], b: 182, L: { t: [36, -4], s: 1 }, L2: { t: [-52, -14], s: 1 }, ft2: 40, A: { r: [10, 50], s: -1 } },
      { hip: [-6, -102], b: 180, L: { t: [10, -20], s: 1 }, L2: { t: [-20, -24], s: 1 }, ft: 70, ft2: 40, A: { r: [16, 40], s: -1 } },
      { hip: [-6, -60], b: 182, L2: { t: [36, -4], s: 1 }, L: { t: [-52, -14], s: 1 }, ft: 40, A: { r: [10, 50], s: -1 } }], md: 0.32 });
  D('sentadilla-a-cajon', { lab: ['De pie', 'Sentado en el cajón'], f: [F({ A: { r: [3, 54], s: -1 }, P: [{ k: 'box', x0: -78, x1: -16, h: 42 }] }),
    { hip: [-30, -50], b: 146, L: { t: [0, -4], s: 1 }, A: { r: [50, 6], s: -1 }, P: [{ k: 'box', x0: -78, x1: -16, h: 42 }] }], md: 0.7 });
  from('sentadilla-con-pausa', 'sentadilla-al-aire', null, { m: [{ i: 0, d: 0.3 }, { i: 0, d: 0.7 }, { i: 1, d: 1.4 }, { i: 1, d: 0.7 }] });
  from('sentadilla-sumo', 'sentadilla-al-aire');
  D('salto-vertical', { lab: ['Abajo', 'Salto'], f: [{ hip: [-20, -62], b: 150, L: { t: [0, -4], s: 1 }, A: { r: [-30, 36], s: -1 } }, { hip: [0, -118], b: 180, L: { t: [0, -32], s: 1 }, ft: 30, A: { r: [4, -54], s: -1 } }], md: 0.45 });
  D('tuck-jump', { lab: ['Abajo', 'Rodillas al pecho'], f: [{ hip: [-20, -62], b: 150, L: { t: [0, -4], s: 1 }, A: { r: [-30, 36], s: -1 } }, { hip: [0, -140], b: 168, L: { t: [10, -108], s: 1 }, ft: 60, A: { r: [36, 24], s: -1 } }], md: 0.4 });
  D('broad-jump', { lab: ['Preparación', 'En el aire', 'Aterrizaje'], ti: 1, f: [{ hip: [-24, -60], b: 140, L: { t: [0, -4], s: 1 }, A: { r: [-36, 30], s: -1 } },
    { hip: [56, -112], b: 158, L: { t: [80, -60], s: 1 }, ft: 80, A: { r: [38, -18], s: -1 } }, { hip: [118, -54], b: 140, L: { t: [142, -4], s: 1 }, A: { r: [44, 6], s: -1 } }],
    m: [{ i: 0, d: 0.55 }, { i: 1, d: 0.3 }, { i: 2, d: 0.7 }, { i: 2, d: 0.05 }] });
  var BOX = { k: 'box', x0: 36, x1: 122, h: 50 };
  D('box-jump-over', { lab: ['Preparación', 'Encima del cajón', 'Al otro lado'], ti: 1, f: [{ hip: [-24, -58], b: 138, L: { t: [0, -4], s: 1 }, A: { r: [-32, 30], s: -1 }, P: [BOX] },
    { hip: [80, -120], b: 168, L: { t: [82, -54], s: 1 }, A: { r: [30, 20], s: -1 }, P: [BOX] }, { hip: [166, -58], b: 140, L: { t: [188, -4], s: 1 }, A: { r: [40, 8], s: -1 }, P: [BOX] }],
    m: [{ i: 0, d: 0.5 }, { i: 1, d: 0.35 }, { i: 2, d: 0.7 }, { i: 2, d: 0.05 }] });
  D('jumping-jacks', { lab: ['Cerrado', 'Abierto'], loop: true, f: [F({ A: { r: [3, 54], s: -1 }, A2: { r: [-3, 54], s: -1 } }),
    { hip: [0, -96], b: 180, L: { t: [10, -10], s: 1 }, L2: { t: [-10, -10], s: 1 }, A: { r: [26, -44], s: -1 }, A2: { r: [-26, -44], s: -1 } }], md: 0.3 });

  /* ---------- mancuernas, kettlebell y barra ---------- */
  D('db-shoulder-press', { lab: ['Mancuernas en los hombros', 'Arriba'], f: [F({ A: { r: [14, -4], s: -1 }, P: [DB] }), F({ A: { r: [3, -55], s: -1 }, P: [DB] })], md: 0.6 });
  D('arnold-press', { lab: ['Palmas hacia ti', 'Arriba'], f: [F({ A: { r: [16, -6], s: -1 }, P: [DB] }), F({ A: { r: [3, -55], s: -1 }, P: [DB] })], md: 0.7 });
  D('dumbbell-clean', { lab: ['Abajo', 'Extensión', 'En los hombros'], f: [{ hip: [-30, -74], b: 130, L: { t: [0, -4], s: 1 }, A: { a: [6, 6] }, P: [DB] },
    { hip: [0, -92], b: 184, L: { t: [0, -10], s: 1 }, ft: 60, A: { r: [12, 30], s: 1 }, P: [DB] }, { hip: [-12, -76], b: 172, L: { t: [0, -4], s: 1 }, A: { r: [16, -4], s: -1 }, P: [DB] }], md: 0.4 });
  D('db-clean-and-jerk', { lab: ['En el hombro', 'Flexión', 'Arriba'], f: [F({ A: { r: [14, -4], s: -1 }, P: [DB] }), { hip: [0, -76], b: 180, L: { t: [0, -4], s: 1 }, A: { r: [14, -4], s: -1 }, P: [DB] }, F({ A: { r: [3, -55], s: -1 }, P: [DB] })], md: 0.4 });
  from('db-lunge', 'zancada', function () { return [DB]; });
  from('db-row', 'remo-con-barra', function () { return [DB]; });
  from('kb-row', 'remo-con-barra', function () { return [KB(0)]; });
  from('peso-muerto-sumo', 'peso-muerto');
  from('one-arm-kb-swing', 'kettlebell-swing');
  D('lateral-raise', { lab: ['Abajo', 'Brazos en cruz'], f: [F({ A: { r: [3, 54], s: -1 }, A2: { r: [-3, 54], s: -1 }, P: [DB] }), F({ A: { r: [52, -4], s: -1 }, A2: { r: [-52, -4], s: -1 }, P: [DB] })], md: 0.6 });
  D('barbell-curl', { lab: ['Abajo', 'Arriba'], f: [F({ A: { r: [8, 52], s: -1 }, P: [BAR(16)] }), F({ A: { r: [22, 8], s: -1 }, P: [BAR(16)] })], md: 0.6 });
  D('upright-row', { lab: ['Abajo', 'Codos arriba'], f: [F({ A: { r: [8, 52], s: -1 }, P: [BAR(16)] }), F({ A: { r: [10, 6], s: -1 }, P: [BAR(16)] })], md: 0.6 });
  var HT0 = { hip: [0, -22], b: 243, L: { t: [44, -4], s: 1 }, A: { t: [6, -30], s: 1 }, P: [{ k: 'bench', x0: -110, x1: -36, h: 38 }, { k: 'bar', at: 'hip', o: [4, -14], r: 18 }] };
  D('hip-thrust', { lab: ['Cadera abajo', 'Cadera arriba'], f: [HT0, cp(HT0, { hip: [0, -50], b: 266, A: { t: [6, -62], s: 1 } })], md: 0.6 });

  /* ---------- Hyrox y cardio ---------- */
  from('compromised-run', 'correr');
  D('seated-rope-pull', { lab: ['Brazos estirados', 'Tirón'], loop: true, f: [{ hip: [0, -10], b: 160, L: { t: [70, -8], s: 1 }, ft: 160, A: { r: [44, 18], s: -1 }, P: [{ k: 'sledr', at: 'hand', x: 170 }] },
    { hip: [0, -10], b: 170, L: { t: [70, -8], s: 1 }, ft: 160, A: { r: [10, 24], s: -1 }, P: [{ k: 'sledr', at: 'hand', x: 166 }] }], md: 0.4 });
  D('battle-rope-waves', { lab: ['Brazos arriba', 'Brazos abajo'], loop: true, f: [{ hip: [-14, -76], b: 168, L: { t: [0, -4], s: 1 }, A: { r: [46, -8], s: -1 }, P: [{ k: 'ln', a: [30, -118], z: [190, -6] }] },
    { hip: [-14, -76], b: 168, L: { t: [0, -4], s: 1 }, A: { r: [46, 24], s: -1 }, P: [{ k: 'ln', a: [32, -86], z: [190, -6] }] }], md: 0.22 });
  D('high-knees', { lab: ['Rodilla arriba', 'Otra rodilla'], loop: true, f: [{ hip: [0, -92], b: 178, L: { t: [30, -60], s: 1 }, ft: 80, L2: { t: [-2, -8], s: 1 }, A: { a: [-30, 60] }, A2: { a: [30, 120] } },
    { hip: [0, -92], b: 178, L2: { t: [30, -60], s: 1 }, ft2: 80, L: { t: [-2, -8], s: 1 }, A2: { a: [-30, 60] }, A: { a: [30, 120] } }], md: 0.25 });
  D('butt-kicks', { lab: ['Talón al glúteo', 'Otro talón'], loop: true, f: [{ hip: [0, -90], b: 178, L: { t: [-40, -80], s: 1 }, ft: -10, L2: { t: [2, -6], s: 1 }, A: { a: [-30, 60] }, A2: { a: [30, 120] } },
    { hip: [0, -90], b: 178, L2: { t: [-40, -80], s: 1 }, ft2: -10, L: { t: [2, -6], s: 1 }, A2: { a: [-30, 60] }, A: { a: [30, 120] } }], md: 0.25 });
  D('bear-crawl', { lab: ['Paso A', 'Paso B'], loop: true, f: [{ hip: [-20, -46], b: 96, L: { t: [-22, -4], s: -1 }, ft: 90, L2: { t: [-44, -4], s: -1 }, ft2: 90, A: { t: [52, -3], s: -1 }, A2: { t: [30, -3], s: -1 } },
    { hip: [-20, -46], b: 96, L2: { t: [-22, -4], s: -1 }, ft2: 90, L: { t: [-44, -4], s: -1 }, ft: 90, A2: { t: [52, -3], s: -1 }, A: { t: [30, -3], s: -1 } }], md: 0.4 });
  D('pallof-press', { lab: ['Manos al pecho', 'Brazos al frente'], f: [F({ A: { r: [14, 12], s: 1 }, P: [{ k: 'ln', a: [-150, -128], z: [12, -133] }] }), F({ A: { r: [52, 14], s: -1 }, P: [{ k: 'ln', a: [-150, -128], z: [52, -126] }] })], md: 0.7 });
  D('band-pull-apart', { lab: ['Brazos al frente', 'Goma al pecho'], f: [F({ A: { r: [52, 8], s: -1 }, A2: { r: [52, 8], s: -1 } }), F({ A: { r: [16, 12], s: -1 }, A2: { r: [16, 12], s: -1 } })], md: 0.6 });
})(typeof window !== 'undefined' ? window.Fig : require('./engine.js'));
