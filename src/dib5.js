/* Dibujos del catálogo, tanda 5: los ejercicios de box de CrossFit que faltaban (Open, Games y clases). */
(function (Fig) {
  'use strict';
  var byId = Fig.catById || {};
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function cp(base, o) { var r = clone(base); Object.keys(o || {}).forEach(function (k) { r[k] = clone(o[k]); }); return r; }
  // pone el dibujo a un ejercicio del catálogo
  function D(id, d) { var e = byId[id]; if (!e) return; ['f', 'lab', 'loop', 'm', 'md', 'ti', 'ik', 'ng'].forEach(function (k) { if (d[k] !== undefined) e[k] = d[k]; }); }
  // un fotograma de otro ejercicio
  function fr(id, i) { var s = byId[id]; return clone(s && s.f && s.f[i] || {}); }
  // copia el dibujo de otro ejercicio; props(P, pose) cambia el material o retoca la postura
  function from(id, src, props, extra) {
    var s = byId[src]; if (!s || !byId[id]) return;
    function fix(p) { if (!p || typeof p !== 'object' || !props) return p; var q = clone(p); q.P = typeof props === 'function' ? props(q.P || [], q) : props; return q; }
    var d = { f: (s.f || []).map(fix), lab: clone(s.lab || []), loop: s.loop, md: s.md, ti: s.ti, ik: s.ik };
    if (s.m) d.m = s.m.map(function (st) { if (typeof st === 'number') return st; var c = clone(st); if (c.p) c.p = fix(c.p); return c; });
    D(id, Object.assign(d, extra || {}));
  }
  // secuencia de movimiento a partir de posturas: [[postura, segundos hasta la siguiente], …]
  function seq(list) { return list.map(function (x) { return { p: clone(x[0]), d: x[1] }; }); }
  var G = { hip: [0, -89.5], b: 180, L: { t: [0, -4] } };
  function F(o) { return cp(G, o); }
  var BAR = function (r) { return { k: 'bar', at: 'hand', r: r || 18 }; };
  var DB = { k: 'db', at: 'hand', r: 8 };
  var KB = function (rot) { return { k: 'kb', at: 'hand', rot: rot || 0 }; };
  var BALL = function (o) { return { k: 'ball', at: 'hand', r: 13, o: o || [0, 0] }; };
  var PLATE = function (rot) { return { k: 'plate', at: 'hand', rot: rot || 0, r: 18 }; };
  var PB = { k: 'pbar', x: 8, y: -215 };
  var PAUSE = [{ i: 0, d: 0.3 }, { i: 0, d: 0.7 }, { i: 1, d: 1.4 }, { i: 1, d: 0.7 }];
  // posturas que se repiten
  var RACK = { r: [18, -4], s: -1 }, OH = { r: [3, -53], s: -1 }, BACK = { r: [-8, -2], s: 1 };
  var DBRACK = { r: [14, -4], s: -1 }, HANGA = { a: [6, 6] };
  var POWER_C = { hip: [-14, -72], b: 170, L: { t: [0, -4], s: 1 } };          // recepción alta de cargada
  var SPLIT = { hip: [0, -72], b: 180, L: { t: [34, -4], s: 1 }, L2: { t: [-46, -12], s: 1 }, ft2: 40 }; // tijera

  /* ---------- Halterofilia y fuerza ---------- */
  from('shoulder-to-overhead', 'push-press', null, { lab: ['Barra en los hombros (flexión)', 'Arriba'] });
  from('ground-to-overhead', 'clean-and-jerk', null, { lab: ['Del suelo', 'A los hombros', 'Arriba'] });
  from('barbell-front-rack-lunge', 'zancada', function (P, q) { q.A = clone(RACK); return [BAR(16)]; });
  from('hang-power-clean', 'hang-clean', function (P, q) { if (q.hip[1] > -50) { q.hip = clone(POWER_C.hip); q.b = POWER_C.b; } return P; }, { lab: ['Colgado', 'Extensión', 'Recepción alta'] });
  from('hang-power-snatch', 'hang-snatch', function (P, q) { if (q.hip[1] > -50) { q.hip = [-10, -72]; q.b = 165; q.A = clone(OH); } return P; }, { lab: ['Colgado', 'Extensión', 'Recepción alta'] });
  (function () {
    var rack = F({ A: RACK, P: [BAR(16)] }), dip = cp(rack, { hip: [0, -76], L: { t: [0, -4], s: 1 } });
    var drive = { hip: [0, -92], b: 180, L: { t: [0, -10], s: 1 }, ft: 60, A: { r: [6, -34], s: -1 }, P: [BAR(17)] };
    var air = { hip: [0, -97], b: 180, L: { t: [0, -15], s: 1 }, ft: 75, A: { r: [4, -46], s: -1 }, P: [BAR(18)] };
    var catchP = { hip: [-8, -70], b: 175, L: { t: [0, -4], s: 1 }, A: { r: [3, -54], s: -1 }, P: [BAR(18)] }, top = F({ A: OH, P: [BAR(18)] });
    D('power-jerk', { lab: ['Rack', 'Salto', 'Recepción'], ti: 2, f: [rack, air, catchP],
      m: seq([[rack, 0.3], [rack, 0.3], [dip, 0.18], [drive, 0.1], [air, 0.12], [catchP, 0.25], [catchP, 0.35], [top, 0.35], [top, 0.7]]) });
  })();
  from('pause-front-squat', 'sentadilla-frontal', null, { m: PAUSE, lab: ['De pie', 'Abajo, 2 o 3 segundos'] });
  D('clean-deadlift', { lab: ['Salida de cargada', 'De pie'], md: 0.8, f: [fr('clean', 0), F({ A: HANGA, P: [BAR(21)] })] });
  from('clean-high-pull', 'snatch-high-pull', function (P, q) { if (q.A && q.A.r) q.A = { r: [16, 26], s: 1 }; return P; });
  (function () {
    var arms = { a: [30, 160] }, bar = { k: 'bar', at: 'sh', o: [15, 25], r: 16 };
    D('zercher-squat', { lab: ['De pie', 'Abajo'], md: 0.8, f: [F({ A: arms, P: [bar] }), { hip: [-24, -48], b: 165, L: { t: [0, -4], s: 1 }, A: arms, P: [bar] }] });
  })();
  from('split-clean', 'clean', function (P, q) { if (q.hip[1] > -50) { q.hip = clone(SPLIT.hip); q.b = 180; q.L = clone(SPLIT.L); q.L2 = clone(SPLIT.L2); q.ft2 = SPLIT.ft2; } return P; }, { lab: ['Salida', 'Tirón', 'Tijera'] });
  from('split-snatch', 'snatch', function (P, q) { if (q.hip[1] > -50) { q.hip = clone(SPLIT.hip); q.b = 180; q.L = clone(SPLIT.L); q.L2 = clone(SPLIT.L2); q.ft2 = SPLIT.ft2; q.A = clone(OH); } return P; }, { lab: ['Salida', 'Tirón', 'Tijera'] });
  D('sots-press', { lab: ['Abajo, barra en la nuca', 'Abajo, barra arriba'], md: 0.8, f: [{ hip: [-24, -46], b: 158, L: { t: [0, -4], s: 1 }, A: { r: [-8, -2], s: 1 }, P: [BAR(16)] }, { hip: [-24, -46], b: 158, L: { t: [0, -4], s: 1 }, A: { r: [-4, -53], s: -1 }, P: [BAR(18)] }] });
  (function () {
    var toes = { hip: [0, -92], b: 180, L: { t: [0, -8], s: 1 }, ft: 60, A: { a: [4, 4] }, P: [BAR(20)] };
    var tm = [{ i: 0, d: 0.6 }, { i: 0, d: 0.22 }, { i: 1, d: 0.7 }, { i: 1, d: 0.6 }];
    D('tall-clean', { lab: ['De puntillas', 'Recepción en sentadilla'], ti: 1, f: [toes, fr('clean', 2)], m: tm });
    D('tall-snatch', { lab: ['De puntillas', 'Recepción en sentadilla'], ti: 1, f: [toes, fr('snatch', 2)], m: tm });
  })();
  (function () {
    var floor = fr('power-clean', 0), ext = fr('power-clean', 1), pc = fr('power-clean', 2);
    var fsq = fr('sentadilla-frontal', 1), rack = fr('sentadilla-frontal', 0), dip = cp(rack, { hip: [0, -76], L: { t: [0, -4], s: 1 } });
    var top = F({ A: OH, P: [BAR(18)] }), back = fr('sentadilla-trasera', 0), bsq = fr('sentadilla-trasera', 1), bdip = cp(back, { hip: [0, -76], L: { t: [0, -4], s: 1 } });
    D('bear-complex', { lab: ['Power clean', 'Front squat', 'Push press', 'Back squat'], ti: 2, f: [floor, fsq, top, bsq],
      m: seq([[floor, 0.45], [ext, 0.15], [pc, 0.3], [pc, 0.25], [fsq, 0.5], [rack, 0.3], [dip, 0.2], [top, 0.45], [top, 0.4], [back, 0.4], [bsq, 0.5], [back, 0.3], [bdip, 0.2], [top, 0.45], [top, 0.4], [rack, 0.5], [rack, 0.4]]) });
  })();
  (function () {
    var lie = { fl: 1, hip: [-12, -11], b: 90, L: { t: [-56, -4], s: -1 }, ft: -80 };
    D('floor-press', { lab: ['Arriba', 'Codos en el suelo'], md: 0.7, ti: 0, f: [cp(lie, { A: { r: [0, -50], s: 1 }, P: [BAR(19)] }), cp(lie, { A: { r: [4, -22], s: 1 }, P: [BAR(19)] })] });
  })();
  (function () {
    var bench = [{ k: 'rect', x: -44, y: -54, w: 46, h: 8 }, { k: 'ln', a: [-2, -50], z: [38, -100] }, { k: 'ln', a: [-36, -46], z: [-36, 0] }, { k: 'ln', a: [-6, -46], z: [-6, 0] }, { k: 'ln', a: [28, -88], z: [28, 0] }];
    var sit = { fl: 1, hip: [-14, -60], b: 140, L: { t: [-70, -4], s: -1 }, ft: -90 };
    D('incline-bench-press', { lab: ['Arriba', 'Barra al pecho'], md: 0.7, ti: 0, f: [cp(sit, { A: { r: [0, -54], s: 1 }, P: bench.concat([BAR(19)]) }), cp(sit, { A: { r: [-18, 2], s: 1 }, P: bench.concat([BAR(19)]) })] });
  })();

  /* ---------- Gimnásticos ---------- */
  var HANG = { hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] };
  from('ring-push-up', 'flexion', function (P, q) { return [{ k: 'rings', at: 'hand', x: 32, top: -120 }]; }, { lab: ['Arriba', 'Abajo'] });
  (function () {
    var board = { k: 'rect', x: 18, y: -300, w: 12, h: 300, bg: 1 }, peg = { k: 'db', at: 'hand', r: 4 }, peg2 = { k: 'db', at: 'hand2', r: 4 };
    var a = { hip: [2, -150], b: 180, L: { t: [-2, -64], s: 1 }, A: { t: [16, -232], s: -1 }, A2: { t: [16, -206], s: -1 }, P: [board, peg, peg2] };
    var b = { hip: [2, -160], b: 180, L: { t: [-2, -74], s: 1 }, A: { t: [16, -212], s: -1 }, A2: { t: [16, -244], s: -1 }, P: [board, peg, peg2] };
    D('pegboard', { lab: ['Una clavija arriba', 'La otra clavija arriba'], loop: true, md: 0.7, f: [a, b] });
  })();
  from('strict-toes-to-bar', 'toes-to-bar', null, { md: 0.85, lab: ['Colgado quieto', 'Pies a la barra'] });
  from('strict-knees-to-elbows', 'knees-to-elbows', null, { md: 0.8, lab: ['Colgado quieto', 'Rodillas a los codos'] });
  from('strict-chest-to-bar', 'chest-to-bar', null, { lab: ['Colgado quieto', 'Pecho a la barra'] });
  from('jumping-chest-to-bar', 'dominada-salto', function (P, q) { if (q.hip[1] < -140) { q.hip = [4, -154]; q.b = 186; q.L = { t: [-2, -72], s: 1 }; } return P; }, { lab: ['De pie en el cajón', 'Pecho a la barra'] });
  (function () {
    var bar = { k: 'pbar', x: 8, y: -125 };
    var dip = { hip: [-38, -76], b: 166, L: { t: [-30, -4], s: 1 }, A: { t: [8, -125], s: -1 }, P: [bar] };
    var jump = { hip: [-14, -112], b: 158, L: { t: [-22, -32], s: 1 }, ft: 60, A: { t: [8, -125], s: 1 }, P: [bar] };
    var top = { hip: [4, -128], b: 176, L: { t: [-10, -46], s: 1 }, A: { t: [8, -124], s: -1 }, P: [bar] };
    D('jumping-bar-muscle-up', { lab: ['Agarrado, flexión', 'Salto', 'Arriba'], ti: 2, f: [dip, jump, top], m: seq([[dip, 0.45], [jump, 0.2], [top, 0.35], [top, 0.6], [dip, 0.6]]) });
  })();
  from('strict-bar-muscle-up', 'bar-muscle-up', function (P, q) { q.L = { t: [q.hip[0] - 6, q.hip[1] + 84], s: 1 }; if (q.b > 185) q.b = 182; return P; });
  (function () {
    var up = fr('pino-nariz-pared', 0), down = cp(up, { hip: [4, -80], L: { t: [10, -166], s: 1 } });
    D('wall-facing-hspu', { lab: ['Arriba, de cara a la pared', 'Cabeza al suelo'], md: 0.7, f: [up, down] });
    var fu = fr('freestanding-handstand', 0), fd = cp(fu, { hip: [-2, -80], L: { t: [-5, -166], s: 1 } });
    D('freestanding-hspu', { lab: ['Pino libre', 'Cabeza al suelo'], md: 0.75, f: [fu, fd] });
  })();
  (function () {
    var R = { k: 'rings', at: 'hand', x: 4, top: -230 };
    var sup = { hip: [0, -130], b: 180, A: { t: [4, -126], s: -1 }, L: { t: [-8, -46], s: 1 }, P: [R] };
    var ls = { hip: [0, -130], b: 180, A: { t: [4, -126], s: -1 }, L: { t: [86, -132], s: 1 }, ft: 175, P: [R] };
    D('ring-l-sit', { lab: ['Apoyo', 'L-sit'], ti: 1, f: [sup, ls], m: [{ i: 0, d: 0.5 }, { i: 0, d: 0.5 }, { i: 1, d: 1.6 }, { i: 1, d: 0.5 }] });
  })();
  (function () {
    var h0 = fr('freestanding-handstand', 0), h1 = cp(h0, { hip: [3, -110], A2: { t: [-14, -16], s: 1 } }), h2 = cp(h0, { fl: 1, ft: 150 }), h3 = cp(h2, { hip: [-5, -110], A2: { t: [10, -16], s: 1 } });
    D('handstand-pirouette', { lab: ['Pino', 'Una mano en el aire', 'Media vuelta'], ti: 1, f: [h0, h1, h2], m: seq([[h0, 0.6], [h1, 0.35], [h2, 0.6], [h3, 0.35]]) });
  })();
  (function () {
    var R = { k: 'rings', at: 'hand', x: 6, top: -270 };
    var sup = { hip: [2, -204], b: 178, A: { t: [6, -200], s: -1 }, L: { t: [-6, -120], s: 1 }, P: [R] };
    var pike = { hip: [-2, -246], b: 40, A: { t: [6, -200], s: 1 }, L: { t: [70, -198], s: 1 }, ft: 60, P: [R] };
    var inv = { hip: [6, -202], b: 0, A: { t: [6, -200], s: 1 }, L: { t: [6, -288], s: 1 }, ft: 180, P: [R] };
    var low = { hip: [55, -164], b: 290, A: { t: [6, -200], s: 1 }, L: { t: [96, -96], s: -1 }, ft: 140, P: [R] };
    var hang = { hip: [6, -92], b: 180, A: { t: [6, -200], s: -1 }, L: { t: [6, -8], s: 1 }, P: [R] };
    D('ring-forward-roll', { lab: ['Apoyo', 'Cadera arriba', 'Boca abajo', 'Colgado'], ti: 1, f: [sup, pike, inv, hang], m: seq([[sup, 0.5], [sup, 0.5], [pike, 0.5], [inv, 0.4], [inv, 0.5], [low, 0.4], [hang, 0.5], [hang, 0.6]]) });
    D('ring-backward-roll', { lab: ['Colgado', 'Piernas arriba', 'Boca abajo', 'Apoyo'], ti: 3, f: [hang, low, inv, sup], m: seq([[hang, 0.5], [hang, 0.4], [low, 0.35], [inv, 0.35], [inv, 0.3], [pike, 0.4], [sup, 0.4], [sup, 0.8]]) });
  })();
  (function () {
    var pull = { hip: [-4, -160], b: 190, A: { t: [8, -215], s: -1 }, L: { t: [44, -196], s: 1 }, ft: 150, P: [PB] };
    var over = { hip: [14, -226], b: 10, A: { t: [8, -215], s: 1 }, L: { t: [-40, -272], s: 1 }, ft: 200, P: [PB] };
    var sup = { hip: [2, -219], b: 178, A: { t: [8, -215], s: -1 }, L: { t: [-8, -135], s: 1 }, P: [PB] };
    D('pull-over', { lab: ['Colgado', 'Piernas arriba', 'Por encima', 'Apoyo'], ti: 2, f: [HANG, pull, over, sup], m: seq([[HANG, 0.5], [HANG, 0.45], [pull, 0.4], [over, 0.45], [sup, 0.5], [sup, 0.7]]) });
  })();
  (function () {
    var bar = { k: 'pbar', x: 8, y: -130 };
    var start = { hip: [-34, -78], b: 150, A: { t: [8, -130], s: -1 }, L: { t: [-20, -4], s: 1 }, P: [bar] };
    var glide = { hip: [60, -40], b: 225, A: { t: [8, -130], s: -1 }, L: { t: [140, -8], s: 1 }, ft: 120, P: [bar] };
    var pike = { hip: [44, -56], b: 246, A: { t: [8, -130], s: -1 }, L: { t: [12, -134], s: 1 }, ft: 340, P: [bar] };
    var sup = { hip: [2, -134], b: 176, A: { t: [8, -130], s: -1 }, L: { t: [-10, -50], s: 1 }, P: [bar] };
    D('glide-kip', { lab: ['Salida', 'Deslizar', 'Pies a la barra', 'Apoyo'], ti: 1, f: [start, glide, pike, sup], m: seq([[start, 0.5], [glide, 0.55], [glide, 0.2], [pike, 0.35], [sup, 0.45], [sup, 0.7]]) });
  })();
  (function () {
    var bars = { k: 'pbars', x: 40, y: -24, w: 12 };
    var plank = { hip: [-18, -52], b: 123, L: { t: [-90, -6], s: 1 }, ft: -60, A: { t: [40, -28], s: -1 }, P: [bars] };
    var tuck = { hip: [22, -36], b: 160, L: { t: [50, -44], s: 1 }, ft: 90, A: { t: [40, -28], s: -1 }, P: [bars] };
    var sit = { hip: [46, -28], b: 186, L: { t: [132, -24], s: 1 }, ft: 175, A: { t: [40, -28], s: 1 }, P: [bars] };
    D('shoot-through', { lab: ['Plancha', 'Piernas entre los brazos', 'L-sit delante'], ti: 2, ik: ['L', 'L2'], f: [plank, tuck, sit], m: seq([[plank, 0.5], [plank, 0.3], [tuck, 0.25], [sit, 0.6], [sit, 0.3], [tuck, 0.25]]) });
  })();
  (function () {
    var st = F({ A: { r: [3, 54], s: -1 } });
    var sc = { hip: [0, -89.5], b: 92, L: { t: [0, -4], s: 1 }, L2: { t: [-86, -96], s: 1 }, ft2: 270, A: { r: [54, -6], s: -1 } };
    D('back-scale', { lab: ['De pie', 'Balanza'], ti: 1, f: [st, sc], m: [{ i: 0, d: 0.5 }, { i: 0, d: 0.7 }, { i: 1, d: 1.6 }, { i: 1, d: 0.7 }] });
    var fs = { hip: [0, -89.5], b: 182, L: { t: [0, -4], s: 1 }, L2: { t: [72, -136], s: 1 }, ft2: 60, A: { r: [44, -30], s: -1 } };
    D('front-scale', { lab: ['De pie', 'Pierna al frente'], ti: 1, f: [st, fs], m: [{ i: 0, d: 0.5 }, { i: 0, d: 0.7 }, { i: 1, d: 1.6 }, { i: 1, d: 0.7 }] });
  })();
  (function () {
    var st = F({ A: { r: [3, 54], s: -1 } }), hands = fr('burpee', 1), chest = fr('burpee', 2);
    var squat = { hip: [-24, -40], b: 150, L: { t: [0, -4], s: 1 }, A: { r: [36, 16], s: -1 } };
    var sit = { hip: [-14, -14], b: 150, L: { t: [30, -4], s: 1 }, A: { r: [40, 14], s: -1 } };
    var candle = { hip: [-36, -62], b: 4, hd: 86, L: { t: [-42, -148], s: 1 }, ft: 180, A: { t: [-84, -4], s: 1 } };
    D('inverted-burpee', { lab: ['Pecho al suelo', 'Sentado', 'Sobre los hombros', 'De pie'], ti: 2, ik: ['L', 'L2'], f: [chest, sit, candle, st],
      m: seq([[st, 0.35], [hands, 0.3], [chest, 0.35], [hands, 0.3], [squat, 0.3], [sit, 0.4], [candle, 0.4], [candle, 0.35], [sit, 0.35], [squat, 0.35], [st, 0.5]]) });
  })();

  /* ---------- Mancuernas, kettlebell, saco y objetos ---------- */
  function toDB(P, q) { if (q.A && q.A.r && q.A.r[0] > 12 && q.A.r[1] < 12 && q.A.r[1] > -20) q.A = clone(DBRACK); return [DB]; }
  from('db-overhead-walking-lunge', 'zancada', function (P, q) { q.A = { r: [3, -54], s: -1 }; return [DB]; }, { lab: ['De pie', 'Abajo'] });
  (function () {
    var hang = F({ A: { r: [10, 48], s: -1 }, P: [DB] }), hinge = { hip: [-14, -84], b: 160, L: { t: [0, -4], s: 1 }, A: { r: [10, 46], s: -1 }, P: [DB] };
    var ext = fr('dumbbell-clean', 1), catchP = { hip: [-12, -76], b: 172, L: { t: [0, -4], s: 1 }, A: { r: [16, -4], s: -1 }, P: [DB] };
    var sh = F({ A: DBRACK, P: [DB] }), dip = cp(sh, { hip: [0, -76], L: { t: [0, -4], s: 1 } }), top = F({ A: { r: [3, -55], s: -1 }, P: [DB] });
    D('db-hang-clean-and-jerk', { lab: ['Colgado', 'Al hombro', 'Arriba'], ti: 2, f: [hang, catchP, top],
      m: seq([[hang, 0.4], [hinge, 0.22], [ext, 0.14], [catchP, 0.25], [sh, 0.3], [dip, 0.16], [top, 0.45], [top, 0.4], [sh, 0.4], [hang, 0.4]]) });
    D('db-hang-power-clean', { lab: ['Colgado', 'Extensión', 'Mancuernas a los hombros'], ti: 2, f: [hang, ext, catchP],
      m: seq([[hang, 0.4], [hinge, 0.22], [ext, 0.14], [catchP, 0.3], [catchP, 0.3], [sh, 0.4], [sh, 0.3], [hang, 0.4]]) });
  })();
  from('lateral-burpee-over-db', 'burpee-sobre-barra', function () { return [{ k: 'db', at: [100, -8], r: 8 }]; });
  from('db-box-step-up', 'box-step-up', function (P) { return P.concat([DB]); });
  D('db-front-squat', { lab: ['De pie', 'Abajo'], md: 0.8, f: [F({ A: DBRACK, P: [DB] }), { hip: [-22, -48], b: 162, L: { t: [0, -4], s: 1 }, A: DBRACK, P: [DB] }] });
  from('db-push-press', 'push-press', toDB);
  from('db-push-jerk', 'push-jerk', toDB);
  from('db-front-rack-lunge', 'zancada', function (P, q) { q.A = clone(DBRACK); return [DB]; });
  from('db-goblet-lunge', 'zancada', function (P, q) { q.A = { r: [16, 24], s: -1 }; return [{ k: 'db', at: 'hand', r: 8, o: [0, -4] }]; });
  D('db-deadlift', { lab: ['Abajo', 'Arriba'], md: 0.75, f: [{ hip: [-34, -48], b: 112, L: { t: [0, -4], s: 1 }, A: { t: [6, -14], s: -1 }, P: [DB] }, F({ A: { r: [6, 52], s: -1 }, P: [DB] })] });
  from('db-overhead-squat', 'sentadilla-overhead', function () { return [DB]; }, { lab: ['De pie, mancuerna arriba', 'Abajo'] });
  D('db-curl', { lab: ['Abajo', 'Arriba'], md: 0.6, f: [F({ A: { r: [6, 54], s: -1 }, P: [DB] }), F({ A: { r: [22, 8], s: -1 }, P: [DB] })] });
  (function () {
    var floor = fr('dumbbell-snatch', 0), ext = { hip: [0, -92], b: 184, L: { t: [0, -10], s: 1 }, ft: 60, A: { r: [12, 18], s: 1 }, P: [DB] };
    var low = { hip: [-24, -46], b: 150, L: { t: [0, -4], s: 1 }, A: { r: [-2, -53], s: -1 }, P: [DB] }, top = fr('dumbbell-snatch', 1);
    D('db-squat-snatch', { lab: ['Abajo', 'Recepción en sentadilla', 'Arriba'], ti: 1, f: [floor, low, top], m: seq([[floor, 0.45], [ext, 0.16], [low, 0.3], [low, 0.4], [top, 0.45], [top, 0.4], [floor, 0.5]]) });
  })();
  (function () {
    var floor = { hip: [-36, -56], b: 112, L: { t: [0, -4], s: 1 }, A: { t: [16, -20], s: -1 }, P: [PLATE(0)] };
    var mid = { hip: [0, -91], b: 184, L: { t: [0, -8], s: 1 }, ft: 60, A: { a: [90, 90] }, P: [PLATE(90)] };
    var top = F({ A: { a: [172, 172] }, P: [PLATE(172)] });
    D('plate-ground-to-overhead', { lab: ['Disco en el suelo', 'Cadera arriba', 'Arriba'], ti: 2, f: [floor, mid, top], m: seq([[floor, 0.45], [mid, 0.2], [top, 0.4], [top, 0.4], [mid, 0.35], [floor, 0.4]]) });
  })();
  (function () {
    var bag = { k: 'sbag', at: 'hand', o: [2, 0] }, onSh = { k: 'sbag', at: 'sh', o: [-14, -4] };
    var floor = fr('sandbag-over-shoulder', 0), chest = { hip: [-24, -62], b: 150, L: { t: [0, -4], s: 1 }, A: { r: [22, 18], s: -1 }, P: [bag] };
    var top = F({ A: { r: [8, -10], s: -1 }, P: [onSh] });
    D('sandbag-to-shoulder', { lab: ['Saco en el suelo', 'Al pecho', 'En el hombro'], ti: 2, f: [floor, chest, top], md: 0.5 });
    D('sandbag-front-squat', { lab: ['De pie', 'Abajo'], md: 0.8, f: [F({ A: { r: [22, 18], s: -1 }, P: [bag] }), { hip: [-22, -48], b: 162, L: { t: [0, -4], s: 1 }, A: { r: [22, 18], s: -1 }, P: [bag] }] });
  })();
  (function () {
    var back = fr('kb-clean', 0), rack = fr('kb-clean', 1), dip = cp(rack, { hip: [0, -76], L: { t: [0, -4], s: 1 } });
    var drive = { hip: [0, -92], b: 180, L: { t: [0, -10], s: 1 }, ft: 60, A: { r: [8, -30], s: -1 }, P: [KB(-120)] };
    var catchP = { hip: [-6, -74], b: 176, L: { t: [0, -4], s: 1 }, A: { r: [3, -54], s: -1 }, P: [KB(-160)] }, top = F({ A: { r: [3, -54], s: -1 }, P: [KB(-160)] });
    D('kb-clean-and-jerk', { lab: ['Entre las piernas', 'Rack', 'Recepción', 'Arriba'], ti: 3, f: [back, rack, catchP, top],
      m: seq([[back, 0.35], [rack, 0.3], [rack, 0.3], [dip, 0.18], [drive, 0.14], [catchP, 0.3], [top, 0.4], [top, 0.4], [rack, 0.4]]) });
  })();
  (function () {
    var FR0 = { fr: 1, fw: 1, hip: [0, -89.5], b: 180, L: { t: [22, -4], s: 1 }, L2: { t: [-22, -4], s: -1 }, ft: 80, ft2: 280, fk: 0.5 };
    var upA = { a: [180, 180] };
    var st = cp(FR0, { A: upA, A2: { r: [-6, 55], s: -1 }, P: [KB(180)] });
    var low = cp(FR0, { hip: [12, -84], b: 222, A: upA, A2: { t: [-30, -58], s: -1 }, P: [KB(180)] });
    D('kb-windmill', { lab: ['De pie (de frente)', 'Abajo, mirando la pesa'], md: 1, f: [st, low] });
  })();
  from('kb-halo', 'plate-halo', function () { return [KB(0)]; });
  from('kb-single-leg-deadlift', 'peso-muerto-una-pierna', function () { return [KB(0)]; });
  (function () {
    var W = { k: 'wall', x: 112, h: 215 };
    var a = { hip: [0, -88], b: 180, L: { t: [10, -4], s: 1 }, L2: { t: [-18, -4], s: 1 }, A: { r: [22, 8], s: -1 }, P: [W, { k: 'ball', at: 'hand', abs: [96, -132], w: 0, r: 13 }] };
    var b = cp(a, { hip: [4, -89], b: 184, A: { r: [54, -6], s: -1 }, P: [W, { k: 'ball', at: 'hand', abs: [96, -132], w: 1, r: 13 }] });
    D('med-ball-chest-pass', { lab: ['Balón al pecho', 'Pase a la pared'], md: 0.32, f: [a, b] });
    var c = { hip: [-4, -87], b: 188, L: { t: [12, -4], s: 1 }, L2: { t: [-22, -4], s: 1 }, A: { r: [-16, -40], s: -1 }, P: [{ k: 'ball', at: 'hand', abs: [150, -150], w: 0, r: 13 }] };
    var d = { hip: [6, -86], b: 168, L: { t: [12, -4], s: 1 }, L2: { t: [-22, -4], s: 1 }, A: { r: [44, -30], s: -1 }, P: [{ k: 'ball', at: 'hand', abs: [150, -150], w: 1, r: 13 }] };
    D('med-ball-overhead-throw', { lab: ['Balón detrás de la cabeza', 'Lanzamiento'], md: 0.32, f: [c, d] });
  })();
  (function () {
    function yoke(p) { var s = Fig.solve(p), h = (s.arms[1] || s.arms[0]).e; p.P = [{ k: 'ln', a: [h[0] - 3, h[1] - 6], z: [h[0] - 3, -16] }, { k: 'ln', a: [h[0] - 27, -16], z: [h[0] + 21, -16] }, BAR(11)]; return p; }
    var a = yoke(cp(fr('paseo-del-granjero', 0), { A: BACK })), b = yoke(cp(fr('paseo-del-granjero', 1), { A: BACK }));
    D('yoke-carry', { lab: ['Paso A', 'Paso B'], loop: true, ti: 0, md: 0.3, f: [a, b] });
  })();

  /* ---------- Cardio, máquinas y Hyrox ---------- */
  (function () {
    var a = { hip: [-6, -76], b: 196, L: { t: [20, -4], s: 1 }, L2: { t: [-28, -4], s: 1 }, A: { t: [20, -92], s: -1 }, A2: { t: [16, -96], s: -1 }, P: [{ k: 'sledr', at: 'hand', x: 130 }] };
    var b = cp(a, { L: { t: [-28, -4], s: 1 }, L2: { t: [20, -4], s: 1 } });
    D('sled-drag', { lab: ['Paso atrás', 'Otro paso'], loop: true, md: 0.45, f: [a, b] });
  })();
  from('assault-runner', 'correr', function (P) { return P.concat([{ k: 'rect', x: -64, y: -10, w: 128, h: 10, rx: 5 }, { k: 'ln', a: [58, -10], z: [70, -112] }, { k: 'ln', a: [70, -112], z: [52, -116] }]); }, { lab: ['Paso A', 'Paso B'] });
  (function () {
    var water = { k: 'ln', a: [-150, -50], z: [96, -50] };
    var base = { hip: [-30, -40], b: 90, L: { t: [-116, -46], s: 1 }, L2: { t: [-116, -34], s: 1 }, ft: 270, ft2: 270, P: [water] };
    var a = cp(base, { A: { a: [90, 90] }, A2: { a: [268, 268] } });
    var b = cp(base, { L: { t: [-116, -34], s: 1 }, L2: { t: [-116, -46], s: 1 }, A: { a: [10, 40] }, A2: { a: [200, 140] } });
    var c = cp(base, { A: { a: [268, 268] }, A2: { a: [90, 90] } });
    var d = cp(base, { L: { t: [-116, -34], s: 1 }, L2: { t: [-116, -46], s: 1 }, A: { a: [200, 140] }, A2: { a: [10, 40] } });
    D('swim', { lab: ['Brazada', 'Tirón', 'Otro brazo', 'Recobro'], loop: true, md: 0.4, ng: 1, f: [a, b, c, d] });
  })();

  /* ---------- Calentamiento y movilidad ---------- */
  var DOG = { hip: [-14, -80], b: 41, L: { t: [-58, -6], s: 1 }, A: { t: [56, -2], s: -1 } };
  D('downward-dog', { lab: ['Cadera arriba', 'Pedalea los talones'], md: 0.9, f: [DOG, cp(DOG, { L: { t: [-54, -16], s: -1 }, ft: 50, L2: { t: [-58, -6], s: 1 } })] });
  (function () {
    var plank = { hip: [-10, -40], b: 104, L: { t: [-84, -8], s: 1 }, ft: 60, A: { t: [56, -2], s: -1 } };
    var cobra = { hip: [8, -14], b: 131, hd: -25, L: { t: [-76, -8], s: 1 }, ft: -84, A: { t: [56, -2], s: -1 } };
    D('down-dog-to-cobra', { lab: ['Perro boca abajo', 'Plancha', 'Cobra'], ti: 2, f: [DOG, plank, cobra], m: seq([[DOG, 0.6], [DOG, 0.5], [plank, 0.45], [cobra, 0.5], [cobra, 1], [plank, 0.45]]) });
  })();
  (function () {
    var FRB = { fr: 1, fw: 1, b: 180, ft: 80, ft2: 280, fk: 0.5, A: { r: [16, 36], s: 1 }, A2: { r: [-16, 36], s: -1 } };
    function band(p) { var s = Fig.solve(p); p.P = [{ k: 'ln', a: s.legs[0].j, z: s.legs[1].j }]; return p; }
    var a = band(cp(FRB, { hip: [0, -78], L: { t: [20, -4], s: 1 }, L2: { t: [-20, -4], s: -1 } }));
    var b = band(cp(FRB, { hip: [8, -80], L: { t: [40, -10], s: 1 }, L2: { t: [-20, -4], s: -1 } }));
    var c = band(cp(FRB, { hip: [-8, -80], L: { t: [20, -4], s: 1 }, L2: { t: [-40, -10], s: -1 } }));
    D('monster-walk', { lab: ['Media sentadilla (de frente)', 'Paso lateral', 'Al otro lado'], loop: true, md: 0.45, f: [a, b, a, c] });
    var s0 = cp(FRB, { hip: [0, -76], L: { t: [26, -4], s: 1 }, L2: { t: [-26, -4], s: -1 }, A: { r: [14, 30], s: 1 }, A2: { r: [-14, 30], s: -1 } });
    var s1 = cp(s0, { hip: [10, -82], L: { t: [28, -10], s: 1 }, L2: { t: [0, -12], s: -1 } });
    D('lateral-shuffle', { lab: ['Abierto (de frente)', 'Paso rápido'], loop: true, md: 0.2, f: [s0, s1] });
    var k0 = cp(FRB, { hip: [0, -86], L: { t: [18, -4], s: 1 }, L2: { t: [-18, -4], s: -1 }, A: { a: [70, 70] }, A2: { a: [290, 290] } });
    var k1 = cp(k0, { hip: [6, -86], L2: { t: [24, -6], s: 1 }, ft2: 80 });
    var k2 = cp(k0, { hip: [6, -86], L2: { t: [16, -10], s: -1 }, fk: 0.4 });
    D('carioca', { lab: ['Abierto (de frente)', 'Cruza por delante', 'Cruza por detrás'], loop: true, md: 0.3, f: [k0, k1, k0, k2] });
    var w0 = cp(FRB, { hip: [0, -89.5], L: { t: [9, -4], s: 1 }, L2: { t: [-9, -4], s: -1 }, A: { a: [90, 180] }, A2: { a: [270, 180] } });
    var w1 = cp(w0, { A: { a: [148, 172] }, A2: { a: [212, 188] } });
    D('wall-slides', { lab: ['Brazos en W (de frente)', 'Brazos arriba'], md: 0.9, f: [w0, w1] });
  })();
  (function () {
    var st = F({ L: { t: [0, -4], s: 1 }, L2: { t: [0, -4], s: 1 }, A: { r: [3, 54], s: -1 }, A2: { r: [-3, 54], s: -1 } });
    var kr = { hip: [0, -89.5], b: 158, L2: { t: [0, -4], s: 1 }, L: { t: [78, -116], s: 1 }, ft: 60, A: { t: [74, -116], s: -1 }, A2: { r: [-24, 46], s: -1 } };
    var kl = { hip: [0, -89.5], b: 158, L: { t: [0, -4], s: 1 }, L2: { t: [78, -116], s: 1 }, ft2: 60, A2: { t: [74, -116], s: -1 }, A: { r: [-24, 46], s: -1 } };
    D('toy-soldiers', { lab: ['De pie', 'Pierna arriba', 'La otra'], loop: true, md: 0.45, f: [st, kr, st, kl] });
  })();
  D('arch-rock', { lab: ['Pecho arriba', 'Piernas arriba'], loop: true, md: 0.4, f: [{ hip: [0, -10], b: 108, L: { t: [-84, -8], s: 1 }, ft: -100, A: { t: [94, -46], s: -1 } }, { hip: [0, -10], b: 94, L: { t: [-80, -36], s: 1 }, ft: -100, A: { t: [100, -20], s: -1 } }] });
  D('pogo-hops', { lab: ['De puntillas', 'Arriba'], loop: true, md: 0.18, f: [{ hip: [0, -92], b: 180, L: { t: [0, -8], s: 1 }, ft: 55, A: { r: [10, 46], s: -1 } }, { hip: [0, -104], b: 180, L: { t: [0, -18], s: 1 }, ft: 65, A: { r: [10, 46], s: -1 } }] });
  (function () {
    var a = { hip: [0, -94], b: 178, L: { t: [30, -62], s: 1 }, ft: 80, L2: { t: [-2, -10], s: 1 }, ft2: 60, A: { a: [-30, 60] }, A2: { a: [30, 120] } };
    var b = { hip: [0, -94], b: 178, L2: { t: [30, -62], s: 1 }, ft2: 80, L: { t: [-2, -10], s: 1 }, ft: 60, A2: { a: [-30, 60] }, A: { a: [30, 120] } };
    D('a-skips', { lab: ['Rodilla arriba y saltito', 'Otra rodilla'], loop: true, md: 0.34, f: [a, b] });
  })();
  (function () {
    var a = { hip: [0, -40], b: 246, L: { t: [40, -4], s: 1 }, A: { t: [-44, -4], s: 1 } };
    var b = cp(a, { hip: [4, -42], L: { t: [48, -18], s: 1 } });
    var c = cp(a, { hip: [4, -42], A: { t: [-38, -14], s: 1 } });
    D('crab-walk', { lab: ['Cadera arriba', 'Un pie', 'Una mano'], loop: true, md: 0.35, f: [a, b, a, c] });
  })();
  (function () {
    var plank = fr('plancha', 0);
    var lunge = { hip: [-30, -34], b: 100, L: { t: [34, -4], s: 1 }, ft: 90, L2: { t: [-112, -10], s: 1 }, ft2: -40, A: { t: [51, -5], s: -1 } };
    var lunge2 = { hip: [-30, -34], b: 100, L2: { t: [34, -4], s: 1 }, ft2: 90, L: { t: [-112, -10], s: 1 }, ft: -40, A: { t: [51, -5], s: -1 } };
    plank.L2 = clone(plank.L); plank.ft2 = plank.ft;
    var mid = cp(lunge, { hip: [-26, -38], L: { t: [-34, -26], s: 1 }, ft: 60 }), mid2 = cp(lunge2, { hip: [-26, -38], L2: { t: [-34, -26], s: 1 }, ft2: 60 });
    D('spiderman-lunge', { lab: ['Plancha', 'Pie junto a la mano', 'El otro'], ti: 1, f: [plank, lunge, plank, lunge2],
      m: seq([[plank, 0.35], [mid, 0.3], [lunge, 0.7], [mid, 0.3], [plank, 0.35], [mid2, 0.3], [lunge2, 0.7], [mid2, 0.3]]) });
  })();
  (function () {
    var legs = { L: { a: [67, 273] }, ft: 268 };
    var tall = cp(legs, { hip: [-30, -28], b: 180, A: { r: [4, 50], s: -1 } });
    var child = cp(legs, { hip: [-32, -26], b: 76, A: { t: [72, -4], s: -1 } });
    D('childs-pose', { lab: ['De rodillas', 'Postura del niño'], ti: 1, f: [tall, child], m: [{ i: 0, d: 0.5 }, { i: 0, d: 1 }, { i: 1, d: 2.2 }, { i: 1, d: 1 }] });
  })();

  /* ---------- Core y accesorios ---------- */
  from('ghd-back-extension', 'ghd-hip-extension', function (P, q) { if (q.b < 40) q.hd = -40; return P; }, { md: 0.9, lab: ['Abajo, espalda redonda', 'Recto'] });
  (function () {
    var a = fr('ghd-hip-extension', 0), b = fr('ghd-hip-extension', 1);
    var mid = cp(a, { b: 330, hd: -30, A: { a: [300, 300] } });
    a.hd = -40;
    D('ghd-hip-and-back-extension', { lab: ['Abajo, espalda redonda', 'Sube la cadera', 'Recto'], ti: 2, f: [a, mid, b], m: seq([[a, 0.5], [a, 0.4], [mid, 0.5], [b, 0.4], [b, 0.6], [a, 0.8]]) });
  })();
  (function () {
    var base = { hip: [0, -8], b: 270, A: { a: [92, 92] } };
    D('lying-leg-raise', { lab: ['Piernas abajo', 'Piernas arriba'], md: 0.8, f: [cp(base, { L: { t: [85, -16], s: 1 }, ft: 92 }), cp(base, { L: { t: [4, -94], s: 1 }, ft: 180 })] });
    D('flutter-kicks', { lab: ['Una pierna arriba', 'La otra'], loop: true, md: 0.22, f: [cp(base, { L: { t: [83, -30], s: 1 }, L2: { t: [85, -14], s: 1 }, ft: 100, ft2: 95 }), cp(base, { L: { t: [85, -14], s: 1 }, L2: { t: [83, -30], s: 1 }, ft: 95, ft2: 100 })] });
    var bc = { hip: [0, -8], b: 250, A: { t: [-62, -40], s: 1 } };
    D('bicycle-crunch', { lab: ['Codo a la rodilla', 'Al otro lado'], loop: true, md: 0.45, f: [cp(bc, { L: { t: [20, -48], s: 1 }, L2: { t: [84, -22], s: 1 }, ft: 30, ft2: 0 }), cp(bc, { b: 244, L: { t: [84, -22], s: 1 }, L2: { t: [20, -48], s: 1 }, ft: 0, ft2: 30 })] });
  })();
  (function () {
    var ghd = { k: 'ghd', x: 0, y: -80 };
    var up = { fl: 1, hip: [22, -140], b: 182, L: { t: [64, -110], s: -1 }, ft: 150, A: { r: [-10, 26], s: 1 }, P: [ghd] };
    var down = { fl: 1, hip: [-16, -98], b: 268, L: { t: [64, -110], s: -1 }, ft: 150, A: { r: [-10, 26], s: 1 }, P: [ghd] };
    D('glute-ham-raise', { lab: ['Arriba', 'Cuerpo en horizontal'], md: 0.9, f: [up, down] });
  })();
  D('calf-raise', { lab: ['Talones abajo', 'De puntillas'], m: PAUSE, f: [F({ A: { r: [3, 54], s: -1 } }), { hip: [0, -99], b: 180, L: { t: [0, -14], s: 1 }, ft: 45, A: { r: [3, 54], s: -1 } }] });
  (function () {
    var T = { fr: 1, fw: 1, hip: [0, -60], b: 90, hd: 0, ft: 0, ft2: 0, fk: 0.3, A: { t: [52, -46], s: 1 }, A2: { t: [52, -74], s: -1 } };
    D('plank-jacks', { lab: ['Pies juntos (desde arriba)', 'Pies abiertos'], loop: true, md: 0.3, ng: 1, f: [cp(T, { L: { t: [-86, -56], s: 1 }, L2: { t: [-86, -64], s: -1 } }), cp(T, { L: { t: [-80, -34], s: 1 }, L2: { t: [-80, -86], s: -1 } })] });
  })();

  /* ---------- Segunda vista: los que se entienden mejor de frente, de lado o desde arriba ---------- */
  // V2: añade la otra vista (como en dib4); main: nombre de la vista principal cuando no es «De lado»
  function V2(id, vista, d, main) { var e = byId[id]; if (!e) return; d.vista = vista; if (vista === 'Desde arriba') d.ng = 1; e.v2 = d; if (main) e.vista = main; }
  var FR0 = { fr: 1, fw: 1, hip: [0, -89.5], b: 180, L: { t: [9, -4], s: 1 }, L2: { t: [-9, -4], s: -1 }, ft: 80, ft2: 280, fk: 0.5, A: { r: [4, 55.5], s: 1 }, A2: { r: [-4, 55.5], s: -1 } };
  function FRV(o) { return cp(FR0, o); }
  function mirrorF(p) {
    var q = clone(p), sw = function (a, b) { var t = q[a]; q[a] = q[b]; q[b] = t; };
    q.hip = [-q.hip[0], q.hip[1]]; if (q.b != null) q.b = 360 - q.b;
    sw('A', 'A2'); sw('L', 'L2');
    ['A', 'A2', 'L', 'L2'].forEach(function (k) { var l = q[k]; if (!l) return; if (l.t) l.t = [-l.t[0], l.t[1]]; if (l.r) l.r = [-l.r[0], l.r[1]]; if (l.s) l.s = -l.s; if (l.a) l.a = [360 - l.a[0], 360 - l.a[1]]; });
    var ft = q.ft, ft2 = q.ft2; if (ft != null) q.ft2 = 360 - ft; if (ft2 != null) q.ft = 360 - ft2;
    (q.P || []).forEach(function (pr) { if (Array.isArray(pr.at)) pr.at = [-pr.at[0], pr.at[1]]; else if (pr.at === 'hand') pr.at = 'hand2'; else if (pr.at === 'hand2') pr.at = 'hand'; if (pr.k === 'ln') { pr.a = [-pr.a[0], pr.a[1]]; pr.z = [-pr.z[0], pr.z[1]]; } if (pr.o) pr.o = [-pr.o[0], pr.o[1]]; });
    return q;
  }

  // Burpee lateral sobre la mancuerna: de frente se ve el salto de lado; de lado queda como segunda vista
  (function () {
    var e = byId['lateral-burpee-over-db'], bv = byId['burpee-sobre-barra'] && byId['burpee-sobre-barra'].v2; if (!e || !bv) return;
    var side = { vista: 'De lado', f: e.f, lab: e.lab, loop: e.loop, md: e.md, ik: ['L', 'L2'] };
    D('lateral-burpee-over-db', { lab: ['Al lado de la mancuerna', 'Manos al suelo', 'Salto lateral', 'Al otro lado', 'Manos al suelo', 'Salto de vuelta'], loop: true, md: bv.md, ik: undefined,
      f: bv.f.map(function (p) { var q = clone(p); q.P = (q.P || []).map(function (pr) { return pr.k === 'bar' ? { k: 'db', at: [Array.isArray(pr.at) ? pr.at[0] : 40, -8], r: 8 } : pr; }); return q; }) });
    e.ik = undefined; e.m = undefined; e.vista = 'De frente'; e.v2 = side;
  })();

  // Yoke: de frente se ve el yugo entero (barra en la espalda y las dos patas)
  (function () {
    var Y = [{ k: 'ln', a: [-60, -146], z: [60, -146] }, { k: 'ln', a: [-50, -146], z: [-50, -14] }, { k: 'ln', a: [50, -146], z: [50, -14] }, { k: 'ln', a: [-58, -14], z: [-42, -14] }, { k: 'ln', a: [42, -14], z: [58, -14] }];
    var a = FRV({ hip: [0, -88], L: { t: [9, -4], s: 1 }, L2: { t: [-9, -12], s: -1, k: 0.93 }, ft2: 290, A: { t: [26, -146], s: 1 }, A2: { t: [-26, -146], s: -1 }, P: Y });
    V2('yoke-carry', 'De frente', { lab: ['Paso A', 'Paso B'], loop: true, md: 0.35, f: [a, mirrorF(a)] });
  })();

  // Pirueta en pino: de frente se ve el giro (los hombros se estrechan al ponerse de lado)
  (function () {
    var h0 = { fr: 1, fw: 1, hip: [0, -110], b: 0, hd: 0, A: { t: [-20, -3], s: 1 }, A2: { t: [20, -3], s: -1 }, L: { t: [-6, -196], s: 1 }, L2: { t: [6, -196], s: -1 }, ft: 180, ft2: 180, fk: 0.4 };
    var h1 = cp(h0, { hip: [-6, -110], b: 357, A2: { t: [10, -40], s: -1, k: 0.8 } });
    var h2 = cp(h0, { sw: 1, hw: 1, A: { t: [-2, -3], s: 1 }, A2: { t: [2, -3], s: -1 }, L: { t: [-1, -196], s: 1 }, L2: { t: [1, -196], s: -1 } });
    V2('handstand-pirouette', 'De frente', { lab: ['Pino de frente', 'Una mano se mueve', 'De lado (a media vuelta)'], ti: 1, f: [h0, h1, h2], m: seq([[h0, 0.5], [h1, 0.4], [h2, 0.45], [mirrorF(h1), 0.4]]), ik: ['A', 'A2'] });
  })();

  // Halo con kettlebell: de frente se ve la vuelta alrededor de la cabeza
  (function () {
    var K = { k: 'kb', at: 'mid', rot: 0 };
    function H(x, y, rot) { return FRV({ A: { t: [x + 4, y], s: -1 }, A2: { t: [x - 4, y], s: 1 }, P: [{ k: 'kb', at: 'mid', rot: rot }] }); }
    V2('kb-halo', 'De frente', { lab: ['Delante', 'A un lado', 'Por detrás', 'Al otro lado'], loop: true, md: 0.45, ik: ['A', 'A2'], f: [H(0, -122, 0), H(26, -166, -60), H(0, -194, 180), H(-26, -166, 60)] });
  })();

  // Molino: de lado se ve la cadera atrás (la vista principal es de frente)
  (function () {
    var st = F({ A: { a: [180, 180] }, A2: { r: [-3, 54], s: -1 }, P: [KB(180)] });
    var low = { hip: [-16, -86], b: 118, L: { t: [0, -4], s: 1 }, L2: { t: [2, -4], s: 1 }, A: { a: [180, 180] }, A2: { t: [8, -30], s: -1 }, P: [KB(180)] };
    V2('kb-windmill', 'De lado', { lab: ['De pie', 'Cadera atrás, mano al pie'], md: 1, f: [st, low] }, 'De frente');
  })();

  // Deslizamientos en la pared: de lado se ve la espalda y los brazos pegados a la pared
  (function () {
    var W = { k: 'wall', x: -12, h: 215, nm: 1 };
    var a = { hip: [-4, -89.5], b: 180, L: { t: [-2, -4], s: 1 }, A: { a: [178, 182], k: 0.5 }, P: [W] };
    var b = cp(a, { A: { a: [178, 182], k: 1 } });
    V2('wall-slides', 'De lado', { lab: ['Brazos en W', 'Brazos arriba'], md: 0.9, f: [a, b] }, 'De frente');
  })();

  // Nadar: desde arriba se ve un brazo delante y el otro atrás
  (function () {
    var T = { fr: 1, fw: 1, hip: [0, -60], b: 90, hd: 0, ft: 270, ft2: 270, fk: 0.3 };
    var a = cp(T, { A: { t: [108, -49], s: 1 }, A2: { t: [-2, -74], s: -1 }, L: { t: [-85, -54], s: 1 }, L2: { t: [-85, -66], s: -1 } });
    var b = cp(T, { A: { t: [-2, -46], s: 1 }, A2: { t: [108, -71], s: -1 }, L: { t: [-85, -54], s: 1 }, L2: { t: [-85, -66], s: -1 } });
    V2('swim', 'Desde arriba', { lab: ['Brazo derecho delante', 'Brazo izquierdo delante'], loop: true, md: 0.7, f: [a, b] });
  })();

  // Pegboard: de frente se ve el tablero y una clavija en cada mano
  (function () {
    var board = { k: 'rect', bg: 1, x: -36, y: -300, w: 72, h: 290, rx: 4 }, peg = { k: 'db', at: 'hand', r: 5 }, peg2 = { k: 'db', at: 'hand2', r: 5 };
    var a = FRV({ hip: [0, -150], L: { t: [6, -64], s: 1 }, L2: { t: [-6, -64], s: -1 }, A: { t: [16, -250], s: -1 }, A2: { t: [-16, -222], s: 1 }, P: [board, peg, peg2] });
    var b = FRV({ hip: [0, -160], L: { t: [6, -74], s: 1 }, L2: { t: [-6, -74], s: -1 }, A: { t: [16, -228], s: -1 }, A2: { t: [-16, -258], s: 1 }, P: [board, peg, peg2] });
    V2('pegboard', 'De frente', { lab: ['Clavija derecha arriba', 'Clavija izquierda arriba'], loop: true, md: 0.7, f: [a, b] });
  })();

})(typeof window !== 'undefined' ? window.Fig : require('./engine.js'));
