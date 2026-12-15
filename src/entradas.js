/* Cómo se llega a las posturas que se aguantan (planchas, palancas, planche, banderas, colgados y estiramientos).
   En la app salen quietas; al pulsar «Cómo se llega» se ve el camino hasta la postura, una vez, y se quedan en ella. */
(function (Fig) {
  'use strict';
  var byId = Fig.catById || {};
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function cp(base, o) { var r = clone(base); Object.keys(o || {}).forEach(function (k) { r[k] = clone(o[k]); }); return r; }
  function fr(id, i) { var s = byId[id]; return clone(s && s.f && s.f[i] || {}); }
  // pone el camino: pasos [[postura, qué se hace, segundos hasta el siguiente], …]; o.end: postura final si no es la del ejercicio
  function E(id, steps, o) {
    var e = byId[id]; if (!e || !e.f || !e.f.length) return; o = o || {};
    e.ent = { f: steps.map(function (s) { return clone(s[0]); }), lab: steps.map(function (s) { return s[1]; }), d: steps.map(function (s) { return s[2]; }) };
    if (o.end) e.ent.end = clone(o.end);
    if (o.ik) e.ent.ik = o.ik;
  }
  // la misma postura vista desde el otro lado (espejo sobre la línea x = cx)
  function MX(p, cx) {
    var q = clone(p), c2 = 2 * (cx || 0);
    q.hip = [c2 - q.hip[0], q.hip[1]]; q.b = (360 - (q.b == null ? 180 : q.b)) % 360;
    if (!p.fr) q.fl = p.fl ? 0 : 1;
    if (q.hd) q.hd = -q.hd;
    ['A', 'A2', 'L', 'L2'].forEach(function (k) {
      var l = q[k]; if (!l) return;
      if (l.t) l.t = [c2 - l.t[0], l.t[1]]; if (l.r) l.r = [-l.r[0], l.r[1]];
      if (l.a) l.a = [(360 - l.a[0]) % 360, (360 - l.a[1]) % 360]; l.s = -(l.s == null ? 1 : l.s);
    });
    if (q.ft != null) q.ft = (360 - q.ft) % 360; if (q.ft2 != null) q.ft2 = (360 - q.ft2) % 360;
    (q.P || []).forEach(function (pr) {
      if (Array.isArray(pr.at)) pr.at = [c2 - pr.at[0], pr.at[1]];
      if (pr.k === 'wall' && pr.x != null) pr.x = c2 - pr.x;
      if (pr.k === 'ln') { pr.a = [c2 - pr.a[0], pr.a[1]]; pr.z = [c2 - pr.z[0], pr.z[1]]; }
      if (pr.o) pr.o = [-pr.o[0], pr.o[1]];
    });
    return q;
  }
  var ARMS_DOWN = { r: [3, 54], s: -1 };

  /* ---------- Colgado de la barra ---------- */
  var PB = { k: 'pbar', x: 8, y: -215 };
  var BAR_STAND = { hip: [8, -89.5], b: 180, L: { t: [8, -4] }, A: ARMS_DOWN, P: [PB] };
  var BAR_READY = { hip: [6, -78], b: 174, L: { t: [8, -4], s: 1 }, A: { r: [-2, -54], s: -1 }, P: [PB] };
  var BAR_JUMP = { hip: [8, -108], b: 180, L: { t: [12, -30], s: 1 }, ft: 60, A: { t: [8, -214], s: -1 }, P: [PB] };
  E('dead-hang', [[BAR_STAND, 'De pie bajo la barra', 0.6], [BAR_READY, 'Brazos arriba', 0.45], [BAR_JUMP, 'Saltas y agarras', 0.6]]);

  /* ---------- Anillas: colgado con agarre falso ---------- */
  var RINGF = function (x, y) { return { k: 'rings', at: [x, y], x: x, top: -300 }; };
  var RING_STAND = cp(BAR_STAND, { P: [RINGF(8, -210)] });
  var RING_READY = cp(BAR_READY, { P: [RINGF(8, -210)] });
  var RING_JUMP = cp(BAR_JUMP, { A: { t: [8, -210], s: -1 }, P: [RINGF(8, -210)] });
  var fg = byId['false-grip-hang'] && byId['false-grip-hang'].f[0];
  if (fg) E('false-grip-hang', [[RING_STAND, 'De pie bajo las anillas', 0.6], [RING_READY, 'Brazos arriba', 0.45], [RING_JUMP, 'Muñeca por encima de la anilla', 0.6]],
    { end: cp(fg, { P: [RINGF(8, -210)] }) });

  /* ---------- Apoyo en paralelas ---------- */
  var PBARS = { k: 'pbars', x: 8, y: -118 };
  E('support-hold', [
    [{ hip: [4, -89.5], b: 180, L: { t: [4, -4] }, A: ARMS_DOWN, P: [PBARS] }, 'De pie entre las barras', 0.55],
    [{ hip: [2, -80], b: 176, L: { t: [6, -4], s: 1 }, A: { t: [8, -118], s: -1 }, P: [PBARS] }, 'Manos en las barras', 0.4],
    [{ hip: [4, -110], b: 178, L: { t: [-4, -36], s: 1 }, ft: 40, A: { t: [8, -118], s: -1 }, P: [PBARS] }, 'Saltas y empujas', 0.5]
  ]);

  // desplaza una postura en horizontal (cadera y pies o manos que no van a la barra)
  function SX(p, dx) {
    var q = clone(p); q.hip = [q.hip[0] + dx, q.hip[1]];
    ['L', 'L2'].forEach(function (k) { if (q[k] && q[k].t) q[k].t = [q[k].t[0] + dx, q[k].t[1]]; });
    return q;
  }

  /* ---------- Vuelta en la barra: colgado mirando a la derecha ----------
     Rodillas al pecho, cadera arriba (boca arriba), boca abajo y, por detrás, boca abajo con las piernas a la izquierda.
     Visto desde el otro lado (espejo) es el camino de las palancas de frente y del German hang. */
  var HANG_R = { hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] };
  var TUCK_R = { hip: [4, -120], b: 190, L: { t: [16, -114], s: 1 }, ft: 40, A: { t: [8, -214], s: -1 }, P: [PB] };
  var FLT = fr('tuck-front-lever', 0);
  var UP_R = SX(MX(FLT, 8), -24);                       // rodillas al pecho y cadera arriba, pegado a la barra
  var INV_R = { hip: [12, -212], b: 0, L: { t: [6, -214], s: 1 }, ft: 250, A: { t: [8, -215], s: -1 }, P: [PB] };
  var MID_UP = { hip: [41, -199], b: 315, L: { t: [39, -216], s: 1 }, ft: 170, A: { t: [8, -215], s: -1 }, P: [PB] };
  var MID_R = { hip: [-13, -200], b: 45, L: { t: [-17, -196], s: 1 }, ft: 300, A: { t: [8, -215], s: -1 }, P: [PB] };   // de paso: los hombros siguen bajo la barra
  var BLT = fr('tuck-back-lever', 0);

  /* ---------- Palancas de frente (boca arriba, piernas a la izquierda) ---------- */
  var HANG_L = MX(HANG_R, 8), TUCK_L = MX(TUCK_R, 8);
  E('tuck-front-lever', [[HANG_L, 'Colgado', 0.6], [TUCK_L, 'Subes las rodillas', 0.9]]);
  ['adv-tuck-front-lever', 'one-leg-front-lever', 'straddle-front-lever'].forEach(function (id) {
    E(id, [[HANG_L, 'Colgado', 0.6], [TUCK_L, 'Subes las rodillas', 0.9], [FLT, 'Cuerpo horizontal', 0.9]]);
  });

  /* ---------- Palancas de espalda (boca abajo, piernas a la izquierda) ---------- */
  var BACK = [[HANG_R, 'Colgado', 0.6], [TUCK_R, 'Subes las rodillas', 0.8], [UP_R, 'Cadera arriba', 0.45], [MID_UP, null, 0.45], [INV_R, 'Boca abajo', 0.5], [MID_R, null, 0.5]];
  E('tuck-back-lever', BACK);
  ['adv-tuck-back-lever', 'straddle-back-lever', 'back-lever'].forEach(function (id) {
    E(id, BACK.concat([[BLT, 'Bajas con las rodillas dobladas', 0.9]]));
  });

  /* ---------- German hang (anillas): la misma vuelta vista desde el otro lado, y se baja hasta colgar ---------- */
  var RH = { k: 'rings', at: 'hand', x: 8, top: -300 };
  function ringsL(p) { var q = MX(p, 8); q.P = [clone(RH)]; ['A', 'A2'].forEach(function (k) { if (q[k] && q[k].t) q[k].t = [8, -212]; }); return q; }
  E('german-hang', [
    [ringsL(HANG_R), 'Colgado', 0.6], [ringsL(TUCK_R), 'Subes las rodillas', 0.8], [ringsL(UP_R), 'Cadera arriba', 0.45], [ringsL(MID_UP), null, 0.45],
    [ringsL(INV_R), 'Boca abajo', 0.5], [ringsL(MID_R), null, 0.5], [ringsL(BLT), 'Bajas las piernas por detrás', 0.9]
  ]);

  /* ---------- Planchas en el suelo ---------- */
  var KNEEL = { hip: [-60, -48], b: 180, L: { t: [-102, -6], s: 1 }, ft: 270, A: ARMS_DOWN };            // de rodillas, erguido
  var KP = fr('knee-plank', 0);
  E('plancha', [[KNEEL, 'De rodillas', 0.8], [KP, 'Antebrazos al suelo', 0.8]], { ik: ['L'] });
  E('knee-plank', [[KNEEL, 'De rodillas', 0.9]]);
  E('side-plank', [[{ hip: [-30, -8], b: 120, L: { t: [-114, -6], s: 1 }, ft: 180, A: { a: [0, 90] }, A2: { a: [180, 180] } }, 'De lado, sobre el antebrazo', 0.9]], { ik: ['L'] });
  var BENCH = { k: 'bench', x0: -150, x1: -96, h: 40 };
  E('copenhagen-plank', [[{ hip: [-30, -12], b: 113, L: { t: [-109, -44], s: 1 }, ft: 0, A: { a: [0, 90] }, P: [BENCH] }, 'De lado, pie de arriba en el banco', 0.9]], { ik: ['L'] });
  E('hollow-hold', [
    [{ hip: [0, -8], b: 270, L: { t: [86, -6], s: 1 }, ft: 180, A: { a: [90, 90] } }, 'Tumbado boca arriba', 0.35],
    [{ hip: [0, -8], b: 270, L: { t: [86, -6], s: 1 }, ft: 180, A: { a: [180, 180] } }, null, 0.35],
    [{ hip: [0, -8], b: 270, L: { t: [86, -6], s: 1 }, ft: 180, A: { a: [270, 270] } }, 'Brazos atrás', 0.8]
  ]);
  E('arch-hold', [[fr('superman', 0), 'Tumbado boca abajo', 0.9]]);

  /* ---------- Pino con el pecho a la pared: como el wall walk, visto desde el otro lado ---------- */
  function wallW(i) { var q = MX(fr('wall-walk', i), -41); (q.P || []).forEach(function (pr) { if (pr.k === 'wall') pr.nm = 1; }); return q; }
  E('pino-nariz-pared', [[wallW(0), 'Plancha con los pies en la pared', 0.9], [wallW(1), 'Subes los pies y acercas las manos', 0.9], [wallW(2), null, 0.5]], { ik: ['L', 'A'] });

  /* ---------- Planche y frog stand ---------- */
  var QUAD_H = { hip: [-44, -48], b: 106, L: { t: [-86, -6], s: 1 }, ft: 270, A: { t: [6, -6], s: -1 } };   // de rodillas, manos en el suelo
  var PLANK_H = { hip: [-43.7, -38.9], b: 107, L: { t: [-126, -14], s: 1 }, ft: -25, A: { t: [6, -6], s: -1 } }; // plancha, manos bajo los hombros
  E('planche-lean', [[QUAD_H, 'De rodillas, manos al suelo', 0.7], [PLANK_H, 'Plancha', 0.9]], { ik: ['L', 'A'] });
  var SQ_HANDS = { hip: [-14, -32], b: 118, L: { t: [0, -6], s: 1 }, ft: 66, A: { t: [24, -6], s: -1 } };     // en cuclillas, manos delante
  var LEAN_T = { hip: [-6, -42], b: 100, L: { t: [-4, -6], s: 1 }, ft: 66, A: { t: [24, -6], s: -1 } };      // hombros adelante, de puntillas
  var TPL = fr('tuck-planche', 0), APL = fr('adv-tuck-planche', 0);
  E('tuck-planche', [[SQ_HANDS, 'En cuclillas, manos al suelo', 0.8], [LEAN_T, 'Hombros adelante', 0.8]], { ik: ['L', 'A'] });
  E('adv-tuck-planche', [[SQ_HANDS, 'En cuclillas, manos al suelo', 0.8], [LEAN_T, 'Hombros adelante', 0.8], [TPL, 'Rodillas al pecho', 0.9]], { ik: ['L', 'A'] });
  ['straddle-planche', 'planche'].forEach(function (id) {
    E(id, [[SQ_HANDS, 'En cuclillas, manos al suelo', 0.8], [LEAN_T, 'Hombros adelante', 0.8], [TPL, 'Rodillas al pecho', 0.8], [APL, 'Espalda plana', 0.9]], { ik: ['L', 'A'] });
  });
  E('frog-stand', [
    [{ hip: [-4, -34], b: 115, L: { t: [6, -4], s: 1 }, A: { t: [30, -3], s: -1 } }, 'En cuclillas, manos al suelo', 0.8],
    [{ hip: [4, -52], b: 74, hd: 20, L: { t: [2, -6], s: 1 }, ft: 66, A: { t: [30, -3], s: -1 } }, 'Rodillas en los codos, pies en el suelo', 0.9]
  ], { ik: ['A'] });

  /* ---------- Banderas (de frente, en la barra vertical) ---------- */
  var POLE = { k: 'ln', a: [0, 0], z: [0, -260] };
  E('vertical-flag', [
    [{ fr: 1, hip: [26, -89.5], b: 180, L: { t: [28, -4], s: 1 }, A: { t: [0, -130], s: -1 }, A2: { t: [36, -92], s: 1 }, P: [POLE] }, 'Agarras la barra', 0.7],
    [{ fr: 1, hip: [34, -58], b: 210, L: { t: [34, -4], s: 1 }, A: { t: [0, -130], s: -1 }, A2: { t: [0, -50], s: 1 }, P: [POLE] }, 'Te agachas y agarras abajo', 0.7],
    [{ fr: 1, hip: [58, -134], b: 315, L: { t: [96, -200], s: 1 }, ft: 135, A: { t: [0, -130], s: -1 }, A2: { t: [0, -50], s: 1 }, P: [POLE] }, 'Pateas hacia arriba', 0.8]
  ]);
  E('human-flag', [
    [{ fr: 1, hip: [20, -96], b: 180, L: { t: [24, -10], s: 1 }, ft: 0, A: { t: [0, -200], s: -1 }, A2: { t: [0, -100], s: 1 }, P: [POLE] }, 'Una mano arriba y otra abajo', 0.7],
    [{ fr: 1, hip: [57, -111], b: 225, L: { t: [116, -52], s: 1 }, ft: 45, A: { t: [0, -200], s: -1 }, A2: { t: [0, -100], s: 1 }, P: [POLE] }, 'Saltas y subes las piernas de lado', 0.8]
  ]);

  /* ---------- Estiramientos ---------- */
  E('deep-squat-hold', [[{ hip: [0, -89.5], b: 180, L: { t: [0, -4] }, A: ARMS_DOWN }, 'De pie', 1.1]]);
  var WALL = { k: 'wall', x: -60, h: 140, nm: 1 };
  E('couch-stretch', [
    [{ hip: [-20, -46], b: 92, L: { t: [-58, -8], s: 1 }, ft: 180, L2: { t: [-58, -8], s: 1 }, ft2: 180, A: { t: [32, -4], s: -1 }, P: [WALL] }, 'A cuatro patas, de espaldas a la pared', 0.9],
    [{ hip: [-40, -46], b: 105, L: { t: [4, -4], s: 1 }, L2: { t: [-55, -46], s: 1 }, ft2: 180, A: { t: [14, -4], s: -1 }, P: [WALL] }, 'Rodilla contra la pared y el pie arriba', 0.9]
  ], { ik: ['L', 'L2', 'A'] });
  E('pigeon-stretch', [
    [{ hip: [-14, -39], b: 107, L: { t: [-96, -14], s: 1 }, ft: -25, L2: { t: [-96, -14], s: 1 }, ft2: -25, A: { t: [36, -5], s: -1 } }, 'Plancha', 0.8],
    [{ hip: [-13, -42], b: 108, L: { t: [-30, -16], s: 1 }, ft: -40, L2: { t: [-95, -14], s: 1 }, ft2: -25, A: { t: [36, -5], s: -1 } }, null, 0.45],
    [{ hip: [-12, -40], b: 110, L: { t: [10, -22], s: 1 }, ft: -90, L2: { t: [-94, -14], s: 1 }, ft2: -25, A: { t: [36, -5], s: -1 } }, 'Rodilla hacia la mano', 0.9]
  ], { ik: ['L', 'L2', 'A'] });
})(typeof window !== 'undefined' ? window.Fig : require('./engine.js'));
