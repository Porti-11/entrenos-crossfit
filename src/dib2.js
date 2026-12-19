/* Dibujos del catálogo, tanda 2: gimnásticos, halterofilia, barra, kettlebell, mancuernas, Pump, core y movilidad. */
(function (Fig) {
  'use strict';
  var byId = Fig.catById || {};
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function cp(base, o) { var r = clone(base); Object.keys(o || {}).forEach(function (k) { r[k] = clone(o[k]); }); return r; }
  function D(id, d) { var e = byId[id]; if (!e) return; ['f', 'lab', 'loop', 'm', 'md', 'ti', 'ik'].forEach(function (k) { if (d[k] !== undefined) e[k] = d[k]; }); }
  function fr(id, i) { var s = byId[id]; return clone(s && s.f && s.f[i] || {}); }
  function withP(p, P) { var q = clone(p); q.P = P; return q; }
  function from(id, src, props, extra) {
    var s = byId[src]; if (!s || !byId[id]) return;
    function fix(p) { if (!p || typeof p !== 'object' || !props) return p; var q = clone(p); q.P = typeof props === 'function' ? props(q.P || [], q) : props; return q; }
    var d = { f: (s.f || []).map(fix), lab: clone(s.lab || []), loop: s.loop, md: s.md, ti: s.ti, ik: s.ik };
    if (s.m) d.m = s.m.map(function (st) { if (typeof st === 'number') return st; var c = clone(st); if (c.p) c.p = fix(c.p); return c; });
    D(id, Object.assign(d, extra || {}));
  }
  var G = { hip: [0, -89.5], b: 180, L: { t: [0, -4] } };
  function F(o) { return cp(G, o); }
  var PB = { k: 'pbar', x: 8, y: -215 };
  var DB = { k: 'db', at: 'hand', r: 8 };
  var KB = function (rot) { return { k: 'kb', at: 'hand', rot: rot || 0 }; };
  var BAR = function (r) { return { k: 'bar', at: 'hand', r: r || 18 }; };
  var PLATE = function (rot) { return { k: 'plate', at: 'hand', rot: rot || 0, r: 18 }; };
  var RINGS = { k: 'rings', at: 'hand', x: 8, top: -300 };
  var HANG = { hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] };
  var PAUSE = [{ i: 0, d: 0.3 }, { i: 0, d: 0.7 }, { i: 1, d: 1.4 }, { i: 1, d: 0.7 }];

  /* ---------- Gymnastics ---------- */
  from('t2b-alterno', 'toes-to-bar', null, { lab: ['Colgado', 'Un pie a la barra'] });
  if (byId['t2b-alterno']) { var tb = byId['t2b-alterno']; tb.f = clone(tb.f); tb.f[1].L2 = { t: [10, -40], s: 1 }; tb.f[1].ft2 = 90; tb.f[0].L2 = { t: [8, -21], s: 1 }; }
  from('butterfly-pull-up', 'kipping-pull-up', null, { md: 0.32, lab: ['Arco', 'Hueco', 'Pecho a la barra'] });
  D('pike-push-up-cajon', { lab: ['Arriba', 'Cabeza abajo'], f: [{ hip: [-6, -110], b: 20, L: { t: [-58, -48], s: 1 }, ft: 60, A: { t: [28, -3], s: -1 }, P: [{ k: 'box', x0: -96, x1: -40, h: 44 }] },
    { hip: [-6, -96], b: 8, L: { t: [-58, -48], s: 1 }, ft: 60, A: { t: [28, -3], s: -1 }, P: [{ k: 'box', x0: -96, x1: -40, h: 44 }] }], md: 0.6 });
  from('hspu-negativa', 'handstand-push-up', null, { lab: ['Arriba', 'Bajando despacio'], m: [{ i: 0, d: 0.5 }, { i: 0, d: 0.3 }, { i: 1, d: 1.3 }, { i: 1, d: 0.6 }] });
  D('hspu-kipping', { lab: ['Rodillas abajo', 'Patada', 'Arriba'], ti: 2, f: [cp(fr('handstand-push-up', 1), { hip: [-10, -78], L: { t: [-20, -110], s: -1 }, ft: 200 }), cp(fr('handstand-push-up', 1), { hip: [-10, -86], L: { t: [-14, -172], s: 1 } }), fr('handstand-push-up', 0)], md: 0.35 });
  from('hspu-deficit', 'handstand-push-up', function (P, q) { q.hip = [q.hip[0], q.hip[1] - 18]; q.A = { t: [-2, -20], s: 1 }; if (q.L && q.L.t) q.L.t = [q.L.t[0], q.L.t[1] - 18]; return P.concat([{ k: 'plate', at: [-2, -10], rot: 90, r: 16 }]); });
  D('pino-nariz-pared', { lab: ['De cara a la pared'], ti: 0, f: [{ fl: 1, hip: [4, -110], b: 0, A: { t: [-4, -2], s: 1 }, L: { t: [10, -196], s: 1 }, ft: 30, P: [{ k: 'wall', x: 22, h: 215, nm: 1 }] }] });
  D('shoulder-taps-pino', { lab: ['Dos manos', 'Toque de hombro'], loop: true, f: [{ fl: 1, hip: [4, -110], b: 0, A: { t: [-4, -2], s: 1 }, A2: { t: [-4, -2], s: 1 }, L: { t: [10, -196], s: 1 }, ft: 30, P: [{ k: 'wall', x: 22, h: 215, nm: 1 }] },
    { fl: 1, hip: [4, -110], b: 0, A: { t: [-4, -2], s: 1 }, A2: { r: [-14, -10], s: -1 }, L: { t: [10, -196], s: 1 }, ft: 30, P: [{ k: 'wall', x: 22, h: 215, nm: 1 }] }], md: 0.5 });
  D('freestanding-handstand', { lab: ['Pino libre'], ti: 0, f: [fr('handstand-hold', 0), fr('handstand-hold', 1)], loop: true, md: 0.9 });
  D('false-grip-hang', { lab: ['Colgado con agarre falso'], f: [{ hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -210], s: -1 }, P: [RINGS] }] });
  D('ring-pull-up', { lab: ['Colgado', 'Anillas al pecho'], f: [{ hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -212], s: -1 }, P: [RINGS] }, { hip: [-2, -150], b: 176, L: { t: [4, -64], s: 1 }, A: { t: [8, -186], s: -1 }, P: [RINGS] }], md: 0.6 });
  from('false-grip-ring-row', 'ring-row', null, { lab: ['Abajo, agarre falso', 'Pecho a las anillas'] });
  D('low-ring-transition', { lab: ['Pecho a las anillas', 'Pasar por encima', 'Apoyo'], f: [{ hip: [-26, -40], b: 140, L: { t: [-4, -4], s: -1 }, ft: 90, A: { t: [10, -98], s: 1 }, P: [{ k: 'rings', at: 'hand', x: 10, top: -300 }] },
    { hip: [-12, -58], b: 150, L: { t: [-4, -4], s: -1 }, ft: 90, A: { t: [10, -98], s: -1 }, P: [{ k: 'rings', at: 'hand', x: 10, top: -300 }] },
    { hip: [2, -78], b: 174, L: { t: [-4, -4], s: -1 }, ft: 90, A: { t: [10, -84], s: -1 }, P: [{ k: 'rings', at: 'hand', x: 10, top: -300 }] }], md: 0.5 });
  from('banded-muscle-up', 'ring-muscle-up', function (P) { return P.concat([{ k: 'ln', a: [4, -296], z: [12, -60] }]); }, { lab: null });
  if (byId['banded-muscle-up'] && byId['ring-muscle-up']) byId['banded-muscle-up'].lab = clone(byId['ring-muscle-up'].lab || []);
  from('strict-muscle-up', 'ring-muscle-up', null, { md: 0.8 });
  D('rope-pull-lying', { lab: ['Tumbado', 'Tirando de la cuerda'], f: [{ hip: [-40, -8], b: 270, L: { t: [-126, -6], s: 1 }, ft: 0, A: { t: [-86, -40], s: -1 }, P: [{ k: 'crope', x: -84, top: -300 }] },
    { hip: [-60, -40], b: 230, L: { t: [-130, -6], s: 1 }, ft: 0, A: { t: [-86, -96], s: -1 }, P: [{ k: 'crope', x: -84, top: -300 }] }], md: 0.7 });
  D('rope-foot-lock', { lab: ['Recoger piernas', 'De pie en la cuerda'], f: [fr('rope-climb', 0), cp(fr('rope-climb', 0), { hip: [6, -120], L: { t: [14, -36], s: 1 }, ft: 69 })], md: 0.6 });
  D('legless-rope-climb', { lab: ['Mano abajo', 'Mano arriba'], loop: true, f: [{ hip: [10, -150], b: 178, L: { t: [30, -150], s: 1 }, ft: 90, A: { t: [16, -230], s: -1 }, A2: { t: [16, -196], s: -1 }, P: [{ k: 'crope', x: 16, top: -300 }] },
    { hip: [10, -168], b: 178, L: { t: [30, -168], s: 1 }, ft: 90, A: { t: [16, -214], s: -1 }, A2: { t: [16, -248], s: -1 }, P: [{ k: 'crope', x: 16, top: -300 }] }], md: 0.55 });
  D('bmu-transicion-baja', { lab: ['Colgado', 'Por encima'], f: [{ hip: [-18, -30], b: 150, L: { t: [28, -4], s: 1 }, A: { t: [10, -92], s: -1 }, P: [{ k: 'ln', a: [-30, -92], z: [60, -92] }, { k: 'ln', a: [54, -92], z: [54, 0] }] },
    { hip: [-2, -66], b: 170, L: { t: [28, -4], s: 1 }, A: { t: [10, -92], s: -1 }, P: [{ k: 'ln', a: [-30, -92], z: [60, -92] }, { k: 'ln', a: [54, -92], z: [54, 0] }] }], md: 0.6 });
  from('box-bar-muscle-up', 'bar-muscle-up', function (P) { return P.concat([{ k: 'box', x0: -70, x1: -10, h: 40 }]); });
  D('support-hold', { lab: ['Apoyo'], ti: 0, f: [fr('dip', 0)] });
  from('dip-negativo', 'dip', null, { lab: ['Arriba', 'Bajando despacio'], m: [{ i: 0, d: 0.5 }, { i: 1, d: 1.3 }, { i: 1, d: 0.2 }, { i: 0, d: 0.3 }] });
  from('weighted-dip', 'dip', function (P, q) { return P.concat([{ k: 'plate', at: 'hip', o: [0, 30], rot: 90, r: 14 }]); });
  D('straight-bar-dip', { lab: ['Arriba', 'Abajo'], f: [{ hip: [0, -130], b: 176, A: { t: [8, -132], s: -1 }, L: { t: [-10, -46], s: 1 }, P: [{ k: 'ln', a: [-30, -132], z: [60, -132] }] }, { hip: [-8, -110], b: 150, A: { t: [8, -132], s: -1 }, L: { t: [-24, -28], s: 1 }, P: [{ k: 'ln', a: [-30, -132], z: [60, -132] }] }], md: 0.6 });

  /* ---------- Weightlifting ---------- */
  from('snatch-push-press', 'push-press', function (P, q) { if (q.A && q.A.r && q.A.r[1] < 0 && q.A.r[0] > 10) q.A = { r: [-8, -2], s: 1 }; return P; }, { lab: ['Barra en la nuca', 'Arriba'] });
  from('heaving-snatch-balance', 'snatch-balance', function (P, q) { if (q.hip && q.hip[1] > -60) { q.hip = [-12, -72]; q.b = 168; } return P; }, { lab: ['Barra en la nuca', 'Recepción en media sentadilla'] });
  from('drop-snatch', 'snatch-balance', null, { md: 0.3 });
  from('snatch-pull', 'clean-pull');
  D('snatch-high-pull', { lab: ['Salida', 'Codos altos'], f: [fr('clean-pull', 0), { hip: [2, -94], b: 186, L: { t: [0, -12], s: 1 }, ft: 55, A: { r: [16, 22], s: 1 }, P: [BAR(20)] }], md: 0.5 });
  from('snatch-deadlift', 'peso-muerto');
  from('med-ball-clean', 'clean', function () { return [{ k: 'ball', at: 'hand', r: 14 }]; });
  from('jerk-desde-nuca', 'push-jerk', function (P, q) { if (q.A && q.A.r && q.A.r[0] > 10) q.A = { r: [-8, -2], s: 1 }; return P; });
  from('block-snatch', 'power-snatch', function (P) { return P.concat([{ k: 'box', x0: -12, x1: 28, h: 36 }]); });
  from('block-clean', 'power-clean', function (P) { return P.concat([{ k: 'box', x0: -12, x1: 28, h: 36 }]); });

  /* ---------- Barra ---------- */
  from('sentadilla-pausa-barra', 'sentadilla-trasera', null, { m: PAUSE });
  from('box-squat-barra', 'sentadilla-trasera', function (P) { return P.concat([{ k: 'box', x0: -84, x1: -22, h: 42 }]); });
  from('deficit-deadlift', 'peso-muerto', function (P, q) { q.hip = [q.hip[0], q.hip[1] - 8]; if (q.L && q.L.t) q.L.t = [q.L.t[0], q.L.t[1] - 8]; if (q.A && q.A.t) q.A.t = [q.A.t[0], q.A.t[1] - 4]; return P.concat([{ k: 'box', x0: -26, x1: 26, h: 8 }]); });
  from('close-grip-bench', 'press-de-banca');
  D('pendlay-row', { lab: ['Barra en el suelo', 'Barra al pecho'], f: [{ hip: [-36, -66], b: 100, L: { t: [0, -4], s: 1 }, A: { t: [8, -21], s: -1 }, P: [BAR(21)] }, { hip: [-36, -66], b: 100, L: { t: [0, -4], s: 1 }, A: { r: [-4, 20], s: -1 }, P: [BAR(21)] }], md: 0.4 });
  D('cluster', { lab: ['Salida', 'Cargada abajo', 'Arriba'], ti: 1, f: [fr('clean', 0), { hip: [-24, -46], b: 145, L: { t: [0, -4], s: 1 }, A: { r: [18, -4], s: -1 }, P: [BAR(16)] }, F({ A: { r: [3, -54], s: -1 }, P: [BAR(18)] })], md: 0.5 });
  from('barbell-lunge', 'zancada', function (P, q) { q.A = { r: [-8, -2], s: 1 }; return [BAR(20)]; });
  from('barbell-overhead-lunge', 'zancada', function (P, q) { q.A = { r: [2, -54], s: -1 }; return [BAR(18)]; });
  D('barbell-shrug', { lab: ['Hombros abajo', 'Hombros arriba'], f: [F({ A: { r: [8, 52], s: -1 }, P: [BAR(20)] }), F({ hip: [0, -89.5], A: { r: [8, 46], s: -1 }, P: [BAR(20)] })], md: 0.4 });
  D('skull-crusher', { lab: ['Brazos arriba', 'Barra a la frente'], f: [{ fl: 1, hip: [-12, -50], b: 90, L: { t: [-58, -4], s: -1 }, ft: -93, A: { r: [0, -54], s: 1 }, P: [BAR(14), { k: 'bench', x0: -52, x1: 92, h: 40 }] }, { fl: 1, hip: [-12, -50], b: 90, L: { t: [-58, -4], s: -1 }, ft: -93, A: { r: [20, -10], s: 1 }, P: [BAR(14), { k: 'bench', x0: -52, x1: 92, h: 40 }] }], md: 0.6 });

  /* ---------- Kettlebell, mancuernas y sandbag ---------- */
  from('kb-push-press', 'push-press', function () { return [KB(-60)]; });
  from('double-kb-clean', 'kb-clean');
  D('double-kb-front-squat', { lab: ['De pie', 'Abajo'], f: [F({ A: { r: [14, 10], s: -1 }, P: [KB(-60)] }), { hip: [-24, -48], b: 160, L: { t: [0, -4], s: 1 }, A: { r: [14, 10], s: -1 }, P: [KB(-60)] }], md: 0.7 });
  from('kb-high-pull', 'sumo-deadlift-high-pull');
  D('kb-rack-carry', { lab: ['Paso A', 'Paso B'], loop: true, ti: 0, f: [cp(fr('paseo-del-granjero', 0), { A: { r: [14, 10], s: -1 }, P: [KB(-60)] }), cp(fr('paseo-del-granjero', 1), { A: { r: [14, 10], s: -1 }, P: [KB(-60)] })], md: 0.4 });
  D('suitcase-carry', { lab: ['Paso A', 'Paso B'], loop: true, ti: 0, f: [fr('paseo-del-granjero', 0), fr('paseo-del-granjero', 1)], md: 0.4 });
  D('overhead-carry', { lab: ['Paso A', 'Paso B'], loop: true, ti: 0, f: [cp(fr('paseo-del-granjero', 0), { A: { r: [3, -54], s: -1 }, P: [KB(180)] }), cp(fr('paseo-del-granjero', 1), { A: { r: [3, -54], s: -1 }, P: [KB(180)] })], md: 0.4 });
  D('renegade-row', { lab: ['Plancha', 'Remo'], f: [{ hip: [-19.8, -38.9], b: 107, L: { t: [-102, -14], s: 1 }, ft: -25, A: { r: [0, 50], s: -1 }, P: [DB] }, { hip: [-19.8, -40], b: 107, L: { t: [-102, -14], s: 1 }, ft: -25, A: { r: [-8, 18], s: -1 }, P: [DB] }], md: 0.5 });
  D('man-maker', { lab: ['Flexión', 'Remo', 'Cargada', 'Arriba'], f: [{ hip: [-19.8, -38.9], b: 107, L: { t: [-102, -14], s: 1 }, ft: -25, A: { r: [0, 50], s: -1 }, P: [DB] }, { hip: [-19.8, -40], b: 107, L: { t: [-102, -14], s: 1 }, ft: -25, A: { r: [-8, 18], s: -1 }, P: [DB] },
    { hip: [-24, -48], b: 150, L: { t: [0, -4], s: 1 }, A: { r: [16, -4], s: -1 }, P: [DB] }, F({ A: { r: [3, -54], s: -1 }, P: [DB] })], md: 0.45 });
  from('db-bench-press', 'press-de-banca', function (P) { return P.map(function (p) { return p.k === 'bar' ? DB : p; }); });
  D('sandbag-clean', { lab: ['Saco en el suelo', 'Saco al pecho'], f: [{ hip: [-40, -62], b: 105.7, L: { t: [0, -4], s: 1 }, A: { t: [10, -22], s: -1 }, P: [{ k: 'sbag', at: 'hand', o: [0, 6] }] }, F({ A: { r: [22, 18], s: -1 }, P: [{ k: 'sbag', at: 'hand', o: [2, 0] }] })], md: 0.5 });
  D('sandbag-carry', { lab: ['Paso A', 'Paso B'], loop: true, ti: 0, f: [cp(fr('paseo-del-granjero', 0), { A: { r: [22, 18], s: -1 }, P: [{ k: 'sbag', at: 'hand', o: [2, 0] }] }), cp(fr('paseo-del-granjero', 1), { A: { r: [22, 18], s: -1 }, P: [{ k: 'sbag', at: 'hand', o: [2, 0] }] })], md: 0.4 });
  D('sandbag-over-shoulder', { lab: ['Saco en el suelo', 'Al pecho', 'Por encima del hombro'], f: [{ hip: [-40, -62], b: 105.7, L: { t: [0, -4], s: 1 }, A: { t: [10, -22], s: -1 }, P: [{ k: 'sbag', at: 'hand', o: [0, 6] }] },
    { hip: [-24, -62], b: 150, L: { t: [0, -4], s: 1 }, A: { r: [22, 18], s: -1 }, P: [{ k: 'sbag', at: 'hand', o: [2, 0] }] }, F({ hip: [2, -91], b: 186, A: { r: [-30, -8], s: 1 }, P: [{ k: 'sbag', at: 'hand', o: [-6, -2] }] })], md: 0.5 });
  D('side-throw', { lab: ['Carga', 'Lanzamiento'], f: [{ hip: [-6, -80], b: 172, L: { t: [8, -4], s: 1 }, L2: { t: [-14, -4], s: 1 }, A: { r: [-30, 30], s: -1 }, P: [{ k: 'ball', at: 'hand', r: 12 }] }, { hip: [4, -84], b: 182, L: { t: [8, -4], s: 1 }, L2: { t: [-14, -4], s: 1 }, A: { r: [50, 6], s: -1 }, P: [{ k: 'ball', at: 'hand', r: 12 }] }], md: 0.35 });

  /* ---------- Pump ---------- */
  from('pulse-squat', 'sentadilla-trasera', function (P, q) { if (q.hip[1] > -60) { q.hip = [-26, -52]; q.b = 140; } return P; }, { md: 0.25 });
  D('bottom-half-squat', { lab: ['Abajo', 'Media subida'], f: [fr('sentadilla-trasera', 1), cp(fr('sentadilla-trasera', 1), { hip: [-16, -66], b: 155 })], md: 0.45 });
  from('dead-row', 'remo-con-barra');
  D('clean-and-press', { lab: ['Barra abajo', 'En los hombros', 'Arriba'], f: [F({ A: { r: [8, 52], s: -1 }, P: [BAR(16)] }), F({ A: { r: [18, -4], s: -1 }, P: [BAR(16)] }), F({ A: { r: [3, -54], s: -1 }, P: [BAR(16)] })], md: 0.5 });
  D('wide-fly', { lab: ['Brazos arriba', 'Brazos abiertos'], f: [{ fl: 1, hip: [-12, -50], b: 90, L: { t: [-58, -4], s: -1 }, ft: -93, A: { r: [0, -54], s: 1 }, P: [DB, { k: 'bench', x0: -52, x1: 92, h: 40 }] }, { fl: 1, hip: [-12, -50], b: 90, L: { t: [-58, -4], s: -1 }, ft: -93, A: { r: [6, -16], s: -1 }, P: [DB, { k: 'bench', x0: -52, x1: 92, h: 40 }] }], md: 0.7 });
  D('overhead-tricep-extension', { lab: ['Disco detrás', 'Brazos arriba'], f: [F({ A: { r: [-10, -26], s: 1 }, P: [PLATE(90)] }), F({ A: { r: [2, -54], s: -1 }, P: [PLATE(90)] })], md: 0.6 });
  D('tricep-kickback', { lab: ['Codo doblado', 'Brazo estirado'], f: [{ hip: [-30, -78], b: 130, L: { t: [0, -4], s: 1 }, A: { a: [-60, 20] }, P: [DB] }, { hip: [-30, -78], b: 130, L: { t: [0, -4], s: 1 }, A: { a: [-60, -60] }, P: [DB] }], md: 0.5 });
  D('bench-dip', { lab: ['Arriba', 'Abajo'], f: [{ hip: [2, -46], b: 182, L: { t: [70, -4], s: 1 }, A: { t: [-4, -44], s: 1 }, P: [{ k: 'bench', x0: -70, x1: 2, h: 40 }] }, { hip: [6, -22], b: 186, L: { t: [70, -4], s: 1 }, A: { t: [-4, -44], s: 1 }, P: [{ k: 'bench', x0: -70, x1: 2, h: 40 }] }], md: 0.55 });
  D('plate-curl', { lab: ['Abajo', 'Arriba'], f: [F({ A: { r: [8, 52], s: -1 }, P: [PLATE(0)] }), F({ A: { r: [22, 8], s: -1 }, P: [PLATE(0)] })], md: 0.6 });
  from('pulse-lunge', 'zancada', function (P) { return [PLATE(0)]; }, { m: [{ i: 1, d: 0.25 }, { p: cp(fr('zancada', 1), { hip: [-6, -68], P: [PLATE(0)] }), d: 0.25 }] });
  D('rear-delt-fly', { lab: ['Brazos abajo', 'Brazos abiertos'], f: [{ hip: [-30, -78], b: 120, L: { t: [0, -4], s: 1 }, A: { r: [6, 52], s: -1 }, P: [DB] }, { hip: [-30, -78], b: 120, L: { t: [0, -4], s: 1 }, A: { r: [-8, 20], s: -1 }, P: [DB] }], md: 0.6 });

  /* ---------- Core ---------- */
  D('ab-wheel', { lab: ['De rodillas', 'Estirado'], f: [{ hip: [-24, -46], b: 112, L: { t: [-78, -6], s: 1 }, ft: -90, A: { t: [26, -10], s: -1 }, P: [{ k: 'plate', at: 'hand', rot: 0, r: 10 }] }, { hip: [-1, -30], b: 100, L: { t: [-79, -6], s: 1 }, ft: -90, A: { t: [98, -10], s: -1 }, P: [{ k: 'plate', at: 'hand', rot: 0, r: 10 }] }], md: 0.7 });
  D('standing-ab-wheel', { lab: ['De pie', 'Estirado'], f: [{ hip: [-30, -80], b: 50, L: { t: [-40, -4], s: 1 }, A: { t: [14, -10], s: -1 }, P: [{ k: 'plate', at: 'hand', rot: 0, r: 10 }] }, { hip: [-30, -20], b: 92, L: { t: [-116, -6], s: 1 }, ft: -30, A: { t: [76, -10], s: -1 }, P: [{ k: 'plate', at: 'hand', rot: 0, r: 10 }] }], md: 0.8 });
  D('ring-rollout', { lab: ['De rodillas', 'Estirado'], f: [{ hip: [-24, -46], b: 112, L: { t: [-78, -6], s: 1 }, ft: -90, A: { t: [34, -30], s: -1 }, P: [{ k: 'rings', at: 'hand', x: 60, top: -300 }] }, { hip: [-1, -30], b: 100, L: { t: [-79, -6], s: 1 }, ft: -90, A: { t: [96, -40], s: -1 }, P: [{ k: 'rings', at: 'hand', x: 60, top: -300 }] }], md: 0.7 });
  from('oblique-crunch', 'crunch');
  from('cross-crawl', 'escaladores');
  from('windshield-wipers', 'hanging-leg-raise', null, { lab: ['Piernas arriba', 'A un lado'] });
  D('ghd-hip-extension', { lab: ['Abajo', 'Recto'], f: [{ fl: 1, hip: [0, -86], b: 10, L: { t: [64, -110], s: -1 }, ft: 150, A: { a: [190, 20] }, P: [{ k: 'ghd', x: 0, y: -80 }] }, { fl: 1, hip: [0, -86], b: 290, L: { t: [64, -110], s: -1 }, ft: 150, A: { a: [290, 290] }, P: [{ k: 'ghd', x: 0, y: -80 }] }], md: 0.7 });
  D('reverse-hyper', { lab: ['Piernas abajo', 'Piernas arriba'], f: [{ hip: [-10, -86], b: 90, L: { t: [-16, -4], s: 1 }, ft: 90, A: { t: [70, -60], s: -1 }, P: [{ k: 'bench', x0: -14, x1: 80, h: 76 }] },
    { hip: [-10, -86], b: 90, L: { t: [-94, -92], s: 1 }, ft: 180, A: { t: [70, -60], s: -1 }, P: [{ k: 'bench', x0: -14, x1: 80, h: 76 }] }], md: 0.6 });
  D('copenhagen-plank', { lab: ['Posición'], ti: 0, f: [{ hip: [-25, -38], b: 83, L: { t: [-109, -44], s: 1 }, ft: 0, A: { a: [0, 90] }, P: [{ k: 'bench', x0: -150, x1: -96, h: 40 }] }] });

  /* ---------- Movilidad ---------- */
  D('scap-push-up', { lab: ['Escápulas juntas', 'Escápulas separadas'], f: [{ hip: [-19.8, -37], b: 107, L: { t: [-102, -14], s: 1 }, ft: -25, A: { t: [36, -3], s: -1 } }, { hip: [-19.8, -42], b: 109, L: { t: [-102, -14], s: 1 }, ft: -25, A: { t: [36, -3], s: -1 } }], md: 0.5 });
  var QUAD = { hip: [-30, -48], b: 100, L: { t: [-72, -6], s: 1 }, ft: -90, A: { t: [22, -3], s: 1 } };
  D('cat-camel', { lab: ['Espalda redonda', 'Espalda arqueada'], f: [cp(QUAD, { b: 96, hd: 30 }), cp(QUAD, { b: 104, hd: -24 })], md: 0.9 });
  D('thoracic-rotation', { lab: ['Codo abajo', 'Codo arriba'], f: [cp(QUAD, { A2: { r: [6, 20], s: -1 } }), cp(QUAD, { A2: { r: [-6, -30], s: -1 } })], md: 0.8 });
  D('deep-squat-hold', { lab: ['Abajo'], ti: 0, f: [{ hip: [-14, -30], b: 162, L: { t: [0, -4], s: 1 }, A: { r: [34, 26], s: -1 } }] });
  D('squat-sky-reach', { lab: ['Abajo', 'Brazo al cielo'], f: [{ hip: [-14, -30], b: 162, L: { t: [0, -4], s: 1 }, A: { r: [34, 26], s: -1 } }, { hip: [-14, -30], b: 162, L: { t: [0, -4], s: 1 }, A: { r: [4, -54], s: -1 } }], md: 0.8 });
  D('couch-stretch', { lab: ['Posición'], ti: 0, f: [{ hip: [-40, -46], b: 170, L: { t: [4, -4], s: 1 }, L2: { t: [-55, -46], s: 1 }, ft2: 180, A: { t: [0, -52], s: -1 }, P: [{ k: 'wall', x: -60, h: 140, nm: 1 }] }] });
  D('pigeon-stretch', { lab: ['Posición'], ti: 0, f: [{ hip: [-6, -24], b: 135, L: { t: [-4, -8], s: 1 }, ft: -90, L2: { t: [-88, -6], s: 1 }, ft2: -90, A: { t: [36, -4], s: -1 } }] });
  D('ninety-ninety', { lab: ['Rodillas arriba', 'Rodillas a un lado'], f: [{ hip: [0, -10], b: 176, L: { t: [50, -4], s: 1 }, L2: { t: [46, -4], s: 1 }, A: { t: [-22, -10], s: -1 } }, { hip: [0, -10], b: 180, L: { t: [4, -6], s: 1 }, ft: -90, L2: { t: [-48, -6], s: -1 }, ft2: -90, A: { t: [-22, -10], s: -1 } }], md: 0.9 });
  D('wrist-prep', { lab: ['Atrás', 'Adelante'], loop: true, f: [cp(QUAD, { hip: [-36, -46], b: 102, L: { t: [-78, -6], s: 1 } }), cp(QUAD, { hip: [-24, -48], b: 92, L: { t: [-66, -6], s: 1 } })], md: 0.7 });
  D('foam-roller', { lab: ['Arriba', 'Abajo'], loop: true, f: [{ hip: [-20, -24], b: 96, L: { t: [-104, -18], s: 1 }, ft: -30, A: { t: [24, -3], s: -1 }, P: [{ k: 'plate', at: [-62, -10], rot: 90, r: 9 }] }, { hip: [-6, -24], b: 96, L: { t: [-90, -18], s: 1 }, ft: -30, A: { t: [38, -3], s: -1 }, P: [{ k: 'plate', at: [-34, -10], rot: 90, r: 9 }] }], md: 0.8 });
})(typeof window !== 'undefined' ? window.Fig : require('./engine.js'));
