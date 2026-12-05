/* Segunda vista: ejercicios que se entienden mejor de frente o desde arriba (ex.v2), y dos que se ven mejor de frente siempre. */
(function (Fig) {
  'use strict';
  var byId = Fig.catById || {};
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function cp(base, o) { var r = clone(base); Object.keys(o || {}).forEach(function (k) { r[k] = clone(o[k]); }); return r; }
  // V: añade la otra vista; M: cambia la vista principal
  function V(id, vista, d) { var e = byId[id]; if (!e) return; d.vista = vista; if (vista === 'Desde arriba') d.ng = 1; e.v2 = d; }
  function M(id, d) { var e = byId[id]; if (!e) return; ['f', 'lab', 'loop', 'm', 'md', 'ti', 'ik'].forEach(function (k) { if (d[k] !== undefined) e[k] = d[k]; }); }
  // Figura de frente, de pie: brazos colgando, pies un poco separados con las puntas hacia fuera
  var FR0 = { fr: 1, fw: 1, hip: [0, -89.5], b: 180, L: { t: [9, -4], s: 1 }, L2: { t: [-9, -4], s: -1 }, ft: 80, ft2: 280, fk: 0.5, A: { r: [4, 55.5], s: 1 }, A2: { r: [-4, 55.5], s: -1 } };
  function FR(o) { return cp(FR0, o); }
  // Desde arriba, tumbado o en el aire: el cuerpo en horizontal, la cabeza a la derecha
  var TOP0 = { fr: 1, fw: 1, hip: [0, -60], b: 90, hd: 0, L: { t: [-85.7, -52], s: 1 }, L2: { t: [-85.7, -68], s: -1 }, ft: 0, ft2: 0, fk: 0.3 };
  function TOP(o) { return cp(TOP0, o); }
  function mirror(p) {
    var q = clone(p), sw = function (a, b) { var t = q[a]; q[a] = q[b]; q[b] = t; };
    q.hip = [-q.hip[0], q.hip[1]]; if (q.b != null) q.b = 360 - q.b;
    sw('A', 'A2'); sw('L', 'L2');
    ['A', 'A2', 'L', 'L2'].forEach(function (k) { var l = q[k]; if (!l) return; if (l.t) l.t = [-l.t[0], l.t[1]]; if (l.r) l.r = [-l.r[0], l.r[1]]; if (l.s) l.s = -l.s; if (l.a) l.a = [360 - l.a[0], 360 - l.a[1]]; });
    var ft = q.ft, ft2 = q.ft2; if (ft != null) q.ft2 = 360 - ft; if (ft2 != null) q.ft = 360 - ft2;
    (q.P || []).forEach(function (pr) {
      if (Array.isArray(pr.at)) pr.at = [-pr.at[0], pr.at[1]]; else if (pr.at === 'hand') pr.at = 'hand2'; else if (pr.at === 'hand2') pr.at = 'hand';
      if (pr.k === 'ln') { pr.a = [-pr.a[0], pr.a[1]]; pr.z = [-pr.z[0], pr.z[1]]; }
      if (pr.o) pr.o = [-pr.o[0], pr.o[1]];
      if (pr.rot != null && pr.k === 'plate') pr.rot = -pr.rot;
    });
    return q;
  }
  function shift(p, dx) {
    var q = clone(p); q.hip = [q.hip[0] + dx, q.hip[1]];
    ['A', 'A2', 'L', 'L2'].forEach(function (k) { if (q[k] && q[k].t) q[k].t = [q[k].t[0] + dx, q[k].t[1]]; });
    (q.P || []).forEach(function (pr) { if (Array.isArray(pr.at)) pr.at = [pr.at[0] + dx, pr.at[1]]; if (pr.k === 'ln') { pr.a = [pr.a[0] + dx, pr.a[1]]; pr.z = [pr.z[0] + dx, pr.z[1]]; } });
    return q;
  }
  var DB = { k: 'db', at: 'hand', r: 8 }, DB2 = { k: 'db', at: 'hand2', r: 8 };
  var KB = { k: 'kb', at: 'hand', rot: 0 }, KB2 = { k: 'kb', at: 'hand2', rot: 0 };

  /* ---------- De frente siempre ---------- */
  M('jumping-jacks', { lab: ['Cerrado', 'Abierto'], md: 0.32, f: [
    FR({}),
    FR({ hip: [0, -84], L: { t: [36, -4], s: 1 }, L2: { t: [-36, -4], s: -1 }, ft: 70, ft2: 290, A: { t: [30.2, -188.6], s: 1 }, A2: { t: [-30.2, -188.6], s: -1 } })] });
  M('lateral-raise', { lab: ['Abajo', 'Brazos en cruz'], md: 0.6, f: [
    FR({ A: { r: [6, 55], s: 1 }, A2: { r: [-6, 55], s: -1 }, P: [DB, DB2] }),
    FR({ A: { t: [64, -136], s: -1 }, A2: { t: [-64, -136], s: 1 }, P: [DB, DB2] })] });

  /* ---------- Piernas abiertas y agarre ancho (de frente) ---------- */
  V('sentadilla-sumo', 'De frente', { lab: ['De pie', 'Abajo'], md: 0.8, f: [
    FR({ hip: [0, -83], L: { t: [40, -4], s: 1 }, L2: { t: [-40, -4], s: -1 }, ft: 65, ft2: 295, fk: 0.6, A: { r: [-7, 24], s: 1 }, A2: { r: [7, 24], s: -1 } }),
    FR({ hip: [0, -44], L: { t: [40, -4], s: 1 }, L2: { t: [-40, -4], s: -1 }, ft: 65, ft2: 295, fk: 0.6, A: { r: [-7, 24], s: 1 }, A2: { r: [7, 24], s: -1 } })] });
  var SDL0 = FR({ hip: [0, -50], tl: 27, hl: 13, L: { t: [42, -4], s: 1 }, L2: { t: [-42, -4], s: -1 }, ft: 65, ft2: 295, fk: 0.6, A: { t: [13, -21], s: 1 }, A2: { t: [-13, -21], s: -1 }, P: [{ k: 'barF', l: 72, r: 21 }] });
  var SDL1 = FR({ hip: [0, -83], L: { t: [40, -4], s: 1 }, L2: { t: [-40, -4], s: -1 }, ft: 65, ft2: 295, fk: 0.6, A: { t: [13, -79], s: 1 }, A2: { t: [-13, -79], s: -1 }, P: [{ k: 'barF', l: 72, r: 21 }] });
  V('peso-muerto-sumo', 'De frente', { lab: ['Salida', 'Arriba'], f: [SDL0, SDL1], m: [{ i: 0, d: 0.3 }, { i: 0, d: 0.8 }, { i: 1, d: 0.35 }, { i: 1, d: 0.9 }] });
  var KBC = { k: 'kb', at: 'mid', rot: 0 };
  V('sumo-deadlift-high-pull', 'De frente', { lab: ['Abajo', 'Tirón alto'], md: 0.6, ik: ['A', 'A2'], f: [
    FR({ hip: [0, -64], tl: 27, hl: 13, L: { t: [42, -4], s: 1 }, L2: { t: [-42, -4], s: -1 }, ft: 65, ft2: 295, fk: 0.6, A: { t: [9, -36], s: 1 }, A2: { t: [-9, -36], s: -1 }, P: [KBC] }),
    FR({ hip: [0, -84], L: { t: [38, -4], s: 1 }, L2: { t: [-38, -4], s: -1 }, ft: 65, ft2: 295, fk: 0.6, A: { t: [9, -142], s: -1 }, A2: { t: [-9, -142], s: 1 }, P: [KBC] })] });
  V('sentadilla-overhead', 'De frente', { lab: ['De pie', 'Abajo'], md: 0.85, f: [
    FR({ hip: [0, -88], L: { t: [20, -4], s: 1 }, L2: { t: [-20, -4], s: -1 }, ft: 70, ft2: 290, A: { t: [44.7, -184.2], s: -1 }, A2: { t: [-44.7, -184.2], s: 1 }, P: [{ k: 'barF', l: 70, r: 18 }] }),
    FR({ hip: [0, -40], tl: 50, L: { t: [22, -4], s: 1 }, L2: { t: [-22, -4], s: -1 }, ft: 70, ft2: 290, A: { t: [45.1, -133.9], s: -1 }, A2: { t: [-45.1, -133.9], s: 1 }, P: [{ k: 'barF', l: 70, r: 18 }] })] });
  V('upright-row', 'De frente', { lab: ['Abajo', 'Codos arriba'], md: 0.6, ik: ['A', 'A2'], f: [
    FR({ A: { t: [13, -86], s: 1 }, A2: { t: [-13, -86], s: -1 }, P: [{ k: 'barF', l: 58, r: 16 }] }),
    FR({ A: { t: [16, -134], s: 1 }, A2: { t: [-16, -134], s: -1 }, P: [{ k: 'barF', l: 58, r: 16 }] })] });
  V('pvc-pass-through', 'De frente', { lab: ['Delante', 'Arriba', 'Detrás'], md: 0.55, f: [
    FR({ A: { t: [44.4, -97.1], s: 1 }, A2: { t: [-44.4, -97.1], s: -1 }, P: [{ k: 'barF', l: 54, np: 1 }] }),
    FR({ A: { t: [44.9, -185.6], s: -1 }, A2: { t: [-44.9, -185.6], s: 1 }, P: [{ k: 'barF', l: 54, np: 1 }] }),
    FR({ A: { t: [44.4, -97.1], s: 1 }, A2: { t: [-44.4, -97.1], s: -1 }, P: [{ k: 'barF', l: 54, np: 1 }] })] });

  /* ---------- Brazos hacia los lados (de frente) ---------- */
  V('arnold-press', 'De frente', { lab: ['Palmas hacia ti', 'Codos abiertos', 'Arriba'], md: 0.55, f: [
    FR({ A: { t: [14, -152], s: 1, k: 0.7 }, A2: { t: [-14, -152], s: -1, k: 0.7 }, P: [DB, DB2] }),
    FR({ A: { t: [32, -170], s: -1 }, A2: { t: [-32, -170], s: 1 }, P: [DB, DB2] }),
    FR({ A: { t: [16, -196], s: -1 }, A2: { t: [-16, -196], s: 1 }, P: [DB, DB2] })] });
  V('band-pull-apart', 'De frente', { lab: ['Brazos al frente', 'Goma al pecho'], md: 0.6, f: [
    FR({ A: { r: [-3, 18.5], s: 1, k: 0.34 }, A2: { r: [3, 18.5], s: -1, k: 0.34 }, P: [{ k: 'band' }] }),
    FR({ A: { t: [62, -141], s: -1 }, A2: { t: [-62, -141], s: 1 }, P: [{ k: 'band' }] })] });
  V('rear-delt-fly', 'De frente', { lab: ['Brazos abajo', 'Brazos abiertos'], md: 0.6, f: [
    FR({ hip: [0, -86], tl: 24, hl: 13, L: { t: [12, -4], s: 1 }, L2: { t: [-12, -4], s: -1 }, A: { t: [13, -55], s: 1 }, A2: { t: [-13, -55], s: -1 }, P: [DB, DB2] }),
    FR({ hip: [0, -86], tl: 24, hl: 13, L: { t: [12, -4], s: 1 }, L2: { t: [-12, -4], s: -1 }, A: { t: [64, -112], s: 1 }, A2: { t: [-64, -112], s: -1 }, P: [DB, DB2] })] });
  V('crossovers', 'De frente', { lab: ['Brazos abiertos', 'Brazos cruzados'], loop: true, md: 0.32, f: [
    FR({ hip: [0, -91], L: { t: [7, -6], s: 1 }, L2: { t: [-7, -6], s: -1 }, ft: 100, ft2: 260, A: { t: [26, -96], s: -1 }, A2: { t: [-26, -96], s: 1 }, P: [{ k: 'ropeF', m: 'over' }] }),
    FR({ hip: [0, -96], L: { t: [7, -11], s: 1 }, L2: { t: [-7, -11], s: -1 }, ft: 100, ft2: 260, A: { t: [-22.7, -103.8], s: 1 }, A2: { t: [22.7, -103.8], s: -1 }, P: [{ k: 'ropeF', m: 'under' }] })] });

  /* ---------- Cargas a un lado o a los dos (de frente) ---------- */
  var FC0 = FR({ hip: [0, -88], L: { t: [9, -4], s: 1 }, L2: { t: [-9, -12], s: -1, k: 0.93 }, ft2: 290, A: { r: [14, 53], s: 1 }, A2: { r: [-14, 53], s: -1 }, P: [KB, KB2] });
  V('paseo-del-granjero', 'De frente', { lab: ['Paso A', 'Paso B'], loop: true, md: 0.4, f: [FC0, mirror(FC0)] });
  var SC0 = FR({ hip: [0, -88], L: { t: [9, -4], s: 1 }, L2: { t: [-9, -12], s: -1, k: 0.93 }, ft2: 290, A: { r: [14, 53], s: 1 }, A2: { r: [-12, 54], s: -1 }, P: [KB] });
  var SC1 = cp(SC0, { L: { t: [9, -12], s: 1, k: 0.93 }, ft: 70, L2: { t: [-9, -4], s: -1 }, ft2: 280 });
  V('suitcase-carry', 'De frente', { lab: ['Paso A', 'Paso B'], loop: true, md: 0.4, f: [SC0, SC1] });
  var WALL = { k: 'ln', a: [112, 0], z: [112, -215] };
  V('side-throw', 'De frente', { lab: ['Carga', 'Lanzamiento'], md: 0.35, ik: ['A', 'A2'], f: [
    FR({ hip: [-4, -82], b: 186, L: { t: [14, -4], s: 1 }, L2: { t: [-22, -4], s: -1 }, A: { t: [-28, -100], s: 1 }, A2: { t: [-36, -104], s: -1 }, P: [{ k: 'ball', at: 'hand', o: [-6, -2], r: 12 }, WALL] }),
    FR({ hip: [6, -87], b: 174, L: { t: [22, -4], s: 1 }, L2: { t: [-12, -4], s: -1 }, A: { t: [66, -136], s: -1 }, A2: { t: [56, -140], s: 1 }, P: [{ k: 'ball', at: [92, -136], r: 12 }, WALL] })] });

  /* ---------- Saltos y movimientos laterales (de frente) ---------- */
  var BAR = { k: 'bar', at: [40, -21], r: 21 };
  var LB0 = FR({ hip: [-20, -89.5], L: { t: [-11, -4], s: 1 }, L2: { t: [-29, -4], s: -1 }, P: [BAR] });
  var LB1 = FR({ hip: [-20, -40], tl: 20, hl: 12, L: { t: [-2, -4], s: 1 }, L2: { t: [-38, -4], s: -1 }, A: { t: [-8, -4], s: 1 }, A2: { t: [-32, -4], s: -1 }, P: [BAR] });
  var LB2 = FR({ hip: [40, -124], L: { t: [52, -74], s: 1 }, L2: { t: [28, -74], s: -1 }, ft: 120, ft2: 240, A: { t: [70, -182], s: -1 }, A2: { t: [10, -182], s: 1 }, P: [BAR] });
  V('burpee-sobre-barra', 'De frente', { lab: ['Al lado de la barra', 'Manos al suelo', 'Salto lateral', 'Al otro lado', 'Manos al suelo', 'Salto de vuelta'], loop: true, md: 0.4,
    f: [LB0, LB1, LB2, shift(mirror(LB0), 80), shift(mirror(LB1), 80), shift(mirror(LB2), 80)] });

  /* ---------- Invertido y colgado (de frente) ---------- */
  var HS0 = { fr: 1, fw: 1, hip: [0, -110], b: 0, hd: 0, A: { t: [-20, -3], s: 1 }, A2: { t: [20, -3], s: -1 }, L: { t: [-6, -196], s: 1 }, L2: { t: [6, -196], s: -1 }, ft: 180, ft2: 180, fk: 0.4 };
  var HS1 = cp(HS0, { hip: [5, -108], b: 3, A: { t: [9, -64], s: -1, k: 0.85 }, A2: { t: [20, -3], s: -1 }, L: { t: [-4, -194], s: 1 }, L2: { t: [12, -194], s: -1 } });
  V('shoulder-taps-pino', 'De frente', { lab: ['Dos manos', 'Toque de hombro', 'Toque del otro lado'], md: 0.5, f: [HS0, HS1, mirror(HS1)], m: [0, 1, 0, 2] });
  var PBAR = [{ k: 'ln', a: [-74, -215], z: [74, -215] }, { k: 'ln', a: [-74, -215], z: [-74, 0] }, { k: 'ln', a: [74, -215], z: [74, 0] }];
  var WW0 = { fr: 1, fw: 1, hip: [0, -108], b: 180, A: { t: [18, -215], s: -1 }, A2: { t: [-18, -215], s: 1 }, L: { t: [7, -194], s: -1 }, L2: { t: [-7, -194], s: 1 }, ft: 180, ft2: 180, fk: 0.4, P: PBAR };
  V('windshield-wipers', 'De frente', { lab: ['Piernas arriba', 'A un lado', 'Al otro'], md: 0.6, f: [WW0, cp(WW0, { L: { t: [64, -164], s: -1 }, L2: { t: [51, -171], s: 1 }, ft: 135, ft2: 135 }), cp(WW0, { L: { t: [-51, -171], s: -1 }, L2: { t: [-64, -164], s: 1 }, ft: 225, ft2: 225 })], m: [0, 1, 0, 2] });

  /* ---------- Sentado y tumbado de lado (de frente) ---------- */
  var RT0 = { fr: 1, fw: 1, hip: [0, -14], b: 180, tl: 40, hl: 16, L: { t: [32, -24], s: 1, k: 0.6 }, L2: { t: [-32, -24], s: -1, k: 0.6 }, ft: 100, ft2: 260, fk: 0.4, A: { t: [34, -36], s: 1 }, A2: { t: [26, -38], s: -1 }, P: [{ k: 'ball', at: 'hand', o: [4, -4], r: 11 }] };
  V('russian-twist', 'De frente', { lab: ['A un lado', 'Al otro'], loop: true, md: 0.45, ik: ['A', 'A2'], f: [RT0, mirror(RT0)] });
  V('copenhagen-plank', 'De frente', { lab: ['Posición'], f: [
    { fr: 1, fw: 1, hip: [6, -40], b: 90, hd: 0, L: { t: [-80, -42], s: 1 }, L2: { t: [-76, -22], s: -1 }, ft: 270, ft2: 270, fk: 0.4,
      A: { a: [0, 0], k: 0.52 }, A2: { a: [180, 180] }, P: [{ k: 'box', bg: 1, x0: -112, x1: -74, h: 40 }] }] });

  /* ---------- Desde arriba ---------- */
  V('flexion-arquero', 'Desde arriba', { lab: ['Arriba', 'Hacia un brazo'], md: 0.6, f: [
    TOP({ A: { t: [56, 6], s: -1 }, A2: { t: [56, -126], s: 1 } }),
    TOP({ hip: [0, -52], L: { t: [-85.7, -44], s: 1 }, L2: { t: [-85.7, -60], s: -1 }, A: { t: [56, 6], s: -1 }, A2: { t: [56, -126], s: 1, k: 1.13 } })] });
  var PT0 = TOP({ L: { t: [-85.7, -46], s: 1 }, L2: { t: [-85.7, -74], s: -1 }, A: { t: [58, -36], s: 1, k: 0.3 }, A2: { t: [58, -84], s: -1, k: 0.3 } });
  var PT1 = cp(PT0, { A: { t: [55, -70], s: 1, k: 0.6 } });
  var PT2 = cp(PT0, { A2: { t: [55, -50], s: -1, k: 0.6 } });
  V('plank-shoulder-taps', 'Desde arriba', { lab: ['Plancha alta', 'Toque de hombro', 'Toque del otro lado'], md: 0.5, f: [PT0, PT1, PT2], m: [0, 1, 0, 2] });
  var STR = { L: { t: [-70.5, -3], s: 1 }, L2: { t: [-70.5, -117], s: -1 } };
  V('straddle-planche', 'Desde arriba', { lab: ['Piernas abiertas'], f: [TOP(cp(STR, { A: { t: [24, -40], s: 1, k: 0.52 }, A2: { t: [24, -80], s: -1, k: 0.52 } }))] });
  V('straddle-front-lever', 'Desde arriba', { lab: ['Piernas abiertas'], f: [TOP(cp(STR, { A: { t: [62, -40], s: 1, k: 0.3 }, A2: { t: [62, -80], s: -1, k: 0.3 }, P: [{ k: 'ln', a: [64, -132], z: [64, 12] }] }))] });
  V('straddle-back-lever', 'Desde arriba', { lab: ['Piernas abiertas'], f: [TOP(cp(STR, { A: { t: [32, -42], s: 1, k: 0.42 }, A2: { t: [32, -78], s: -1, k: 0.42 }, P: [{ k: 'ln', a: [32, -132], z: [32, 12] }] }))] });
  var BENCH = { k: 'rect', bg: 1, x: -40, y: -73, w: 112, h: 26, rx: 4 };
  V('wide-fly', 'Desde arriba', { lab: ['Brazos arriba', 'Brazos abiertos'], md: 0.7, f: [
    TOP({ L: { t: [-85.8, -48], s: 1 }, L2: { t: [-85.8, -72], s: -1 }, A: { t: [58, -55], s: 1, k: 0.3 }, A2: { t: [58, -65], s: -1, k: 0.3 }, P: [BENCH, DB, DB2] }),
    TOP({ L: { t: [-85.8, -48], s: 1 }, L2: { t: [-85.8, -72], s: -1 }, A: { t: [50, 0], s: -1 }, A2: { t: [50, -120], s: 1 }, P: [BENCH, DB, DB2] })] });
})(typeof window !== 'undefined' ? window.Fig : require('./engine.js'));
