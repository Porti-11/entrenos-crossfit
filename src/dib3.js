/* Dibujos del catálogo, tanda 3: calistenia, gimnásticos que faltaban, funcional y cardio. */
(function (Fig) {
  'use strict';
  var byId = Fig.catById || {};
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function cp(base, o) { var r = clone(base); Object.keys(o || {}).forEach(function (k) { r[k] = clone(o[k]); }); return r; }
  function D(id, d) { var e = byId[id]; if (!e) return; ['f', 'lab', 'loop', 'm', 'md', 'ti', 'ik'].forEach(function (k) { if (d[k] !== undefined) e[k] = d[k]; }); }
  function fr(id, i) { var s = byId[id]; return clone(s && s.f && s.f[i] || {}); }
  function from(id, src, props, extra) {
    var s = byId[src]; if (!s || !byId[id]) return;
    function fix(p) { if (!p || typeof p !== 'object' || !props) return p; var q = clone(p); q.P = typeof props === 'function' ? props(q.P || [], q) : props; return q; }
    var d = { f: (s.f || []).map(fix), lab: clone(s.lab || []), loop: s.loop, md: s.md, ti: s.ti, ik: s.ik };
    if (s.m) d.m = s.m.map(function (st) { if (typeof st === 'number') return st; var c = clone(st); if (c.p) c.p = fix(c.p); return c; });
    D(id, Object.assign(d, extra || {}));
  }
  /* mano de una pose (para colocar barras, martillos o gomas que salen de ella) */
  function hand(p) { var P = Fig.solve(p); return (P.arms[1] || P.arms[0] || { e: P.sh }).e; }
  function shoulder(p) { return Fig.solve(p).sh; }
  function addP(p, extra) { var q = clone(p); q.P = (q.P || []).concat(extra); return q; }
  function shift(p, dx) {
    var q = clone(p); q.hip = [q.hip[0] + dx, q.hip[1]];
    ['A', 'A2', 'L', 'L2'].forEach(function (k) { if (q[k] && q[k].t) q[k].t = [q[k].t[0] + dx, q[k].t[1]]; });
    (q.P || []).forEach(function (pr) {
      if (pr.k === 'box' || pr.k === 'bench') { pr.x0 += dx; pr.x1 += dx; }
      if (pr.k === 'pbar' || pr.k === 'rings' || pr.k === 'wall' || pr.k === 'crope') pr.x = (pr.x || 0) + dx;
      if (pr.k === 'ln') { pr.a = [pr.a[0] + dx, pr.a[1]]; pr.z = [pr.z[0] + dx, pr.z[1]]; }
      if (Array.isArray(pr.at)) pr.at = [pr.at[0] + dx, pr.at[1]];
    });
    return q;
  }
  var G = { hip: [0, -89.5], b: 180, L: { t: [0, -4] } };
  function F(o) { return cp(G, o); }
  var PB = { k: 'pbar', x: 8, y: -215 };
  var DB = { k: 'db', at: 'hand', r: 8 };
  function RING(x) { return { k: 'rings', at: 'hand', x: x, top: -300 }; }
  function POST(x) { return { k: 'ln', a: [x, 0], z: [x, -210] }; }

  /* ---------- Gimnásticos y sentadillas ---------- */
  D('sentadilla-asistida', { lab: ['De pie', 'Abajo'], f: [F({ A: { t: [46, -110], s: -1 }, P: [POST(50)] }), { hip: [-26, -50], b: 150, L: { t: [0, -4], s: 1 }, A: { t: [46, -80], s: -1 }, P: [POST(50)] }], md: 0.7 });
  D('sentadilla-cosaca', { lab: ['Piernas abiertas', 'A un lado'], f: [{ fr: 1, hip: [0, -80], b: 180, L: { t: [36, -4], s: 1 }, L2: { t: [-36, -4], s: -1 }, A: { r: [8, 30], s: 1 }, A2: { r: [-8, 30], s: -1 } },
    { fr: 1, hip: [-24, -32], b: 172, L: { t: [56, -4], s: 1 }, ft: 0, L2: { t: [-44, -4], s: -1 }, A: { r: [10, 24], s: 1 }, A2: { r: [-6, 26], s: -1 } }], md: 0.8 });
  D('zancada-bulgara', { lab: ['Arriba', 'Abajo'], f: [{ hip: [-4, -82], b: 180, L: { t: [28, -4], s: 1 }, L2: { t: [-62, -44], s: 1 }, ft2: -90, A: { r: [3, 54], s: -1 }, P: [{ k: 'box', x0: -100, x1: -50, h: 40 }] },
    { hip: [-10, -52], b: 176, L: { t: [28, -4], s: 1 }, L2: { t: [-62, -44], s: 1 }, ft2: -90, A: { r: [3, 50], s: -1 }, P: [{ k: 'box', x0: -100, x1: -50, h: 40 }] }], md: 0.7 });
  D('zancada-lateral', { lab: ['De pie', 'Zancada al lado'], f: [{ fr: 1, hip: [0, -89.5], b: 180, L: { t: [8, -4] }, L2: { t: [-8, -4] }, A: { r: [6, 30], s: 1 }, A2: { r: [-6, 30], s: -1 } },
    { fr: 1, hip: [26, -48], b: 168, L: { t: [50, -4], s: 1 }, ft: 0, L2: { t: [-42, -4], s: -1 }, A: { r: [10, 26], s: 1 }, A2: { r: [-2, 28], s: -1 } }], md: 0.7 });
  D('puente-una-pierna', { lab: ['Tumbado', 'Cadera arriba'], f: [cp(fr('glute-bridge', 0), { L2: { a: [135, 135] }, ft2: 150 }), cp(fr('glute-bridge', 1), { L2: { a: [122, 122] }, ft2: 140 })], md: 0.7 });
  D('peso-muerto-una-pierna', { lab: ['De pie', 'Abajo'], f: [F({ L2: { t: [-14, -14], s: 1 }, ft2: 20, A: { r: [3, 54], s: -1 }, P: [DB] }), { hip: [-6, -86], b: 95, L: { t: [0, -4], s: 1 }, L2: { a: [275, 275] }, ft2: 0, A: { r: [0, 52], s: -1 }, P: [DB] }], md: 0.8 });
  D('flexion-pared', { lab: ['Brazos estirados', 'Pecho a la pared'], f: [{ hip: [23, -78.5], b: 150, L: { t: [-20, -4], s: 1 }, ft: 60, A: { t: [100, -120], s: -1 }, P: [{ k: 'wall', x: 104, h: 215 }] },
    { hip: [35, -70], b: 140, L: { t: [-20, -4], s: 1 }, ft: 60, A: { t: [100, -120], s: -1 }, P: [{ k: 'wall', x: 104, h: 215 }] }], md: 0.6 });
  var BUR = [fr('burpee', 0), fr('burpee', 1), fr('burpee', 2), fr('burpee', 3)];
  D('burpee-paso-atras', { lab: ['De pie', 'Manos al suelo', 'Paso atrás', 'Pecho al suelo', 'De pie'], loop: true, f: [BUR[0], BUR[1], fr('flexion', 0), BUR[2], BUR[0]], md: 0.45 });
  var BARX = 100, BAR0 = { k: 'bar', at: [BARX, -21], r: 21 };
  function overBar(lab3) {
    return { lab: ['Pecho al suelo', 'Manos al suelo', lab3, 'Al otro lado'], loop: true, md: 0.4, f: [
      addP(BUR[2], [BAR0]), addP(BUR[1], [BAR0]),
      { hip: [BARX, -124], b: 168, L: { t: [BARX + 8, -66], s: 1 }, ft: 70, A: { r: [30, -12], s: -1 }, P: [BAR0] },
      { hip: [BARX + 74, -60], b: 140, L: { t: [BARX + 94, -4], s: 1 }, A: { r: [40, 8], s: -1 }, P: [BAR0] }] };
  }
  D('bar-facing-burpee', overBar('Salto por encima'));
  D('burpee-sobre-barra', overBar('Salto lateral'));
  var BX = { k: 'box', x0: 84, x1: 170, h: 50 };
  D('burpee-box-jump', { lab: ['Pecho al suelo', 'Manos al suelo', 'Encima del cajón', 'Al otro lado'], loop: true, md: 0.45, f: [addP(BUR[2], [BX]), addP(BUR[1], [BX]),
    { hip: [126, -120], b: 168, L: { t: [128, -54], s: 1 }, A: { r: [30, 20], s: -1 }, P: [BX] }, { hip: [212, -58], b: 140, L: { t: [234, -4], s: 1 }, A: { r: [40, 8], s: -1 }, P: [BX] }] });
  D('burpee-dominada', { lab: ['Pecho al suelo', 'Salto a la barra', 'Barbilla arriba'], loop: true, md: 0.45, f: [addP(shift(BUR[2], -64), [PB]),
    { hip: [2, -120], b: 180, L: { t: [2, -34], s: 1 }, ft: 30, A: { t: [8, -214], s: -1 }, P: [PB] }, fr('dominada', 1)] });

  /* ---------- Cardio ---------- */
  from('bike-erg', 'air-bike', function (P, q) { q.A = { t: [42, -100], s: -1 }; q.A2 = { t: [42, -100], s: -1 }; return P; });
  D('shuttle-run', { lab: ['Paso A', 'Paso B', 'Tocar el suelo y girar'], loop: true, f: [fr('correr', 0), fr('correr', 1), { hip: [-20, -50], b: 100, L: { t: [0, -4], s: 1 }, L2: { t: [-30, -4], s: 1 }, A: { t: [32, -6], s: -1 } }], md: 0.3 });
  from('hill-sprint', 'correr', function (P, q) { q.b = 158; return P; }, { lab: ['Paso A (cuesta arriba)', 'Paso B'] });

  /* ---------- Funcional ---------- */
  from('trx-row', 'ring-row');
  var TP0 = { hip: [-19.8, -48], b: 97, L: { t: [-100, -46], s: 1 }, ft: -25, A: { t: [32, -3], s: -1 } };
  var STRAP = function (x, y) { return { k: 'rings', at: [x, y], x: x + 20, top: -300 }; };
  D('trx-push-up', { lab: ['Arriba', 'Abajo'], f: [addP(clone(TP0), [STRAP(-100, -46)]), { hip: [-16, -34], b: 88, L: { t: [-100, -46], s: 1 }, ft: -25, A: { t: [26, -3], s: -1 }, P: [STRAP(-100, -46)] }], md: 0.6 });
  D('trx-squat', { lab: ['De pie', 'Abajo'], f: [F({ A: { t: [46, -110], s: -1 }, P: [RING(60)] }), { hip: [-26, -50], b: 150, L: { t: [0, -4], s: 1 }, A: { t: [46, -80], s: -1 }, P: [RING(60)] }], md: 0.7 });
  from('trx-pistol', 'pistol-squat', function (P) { return P.concat([RING(66)]); });
  D('trx-knee-tuck', { lab: ['Plancha', 'Rodillas al pecho'], f: [addP(clone(TP0), [STRAP(-100, -46)]), { hip: [-18, -56], b: 98, L: { t: [-40, -46], s: 1 }, ft: -40, A: { t: [34, -8], s: -1 }, P: [STRAP(-40, -46)] }], md: 0.55 });
  D('trx-pike', { lab: ['Plancha', 'Cadera arriba'], f: [addP(clone(TP0), [STRAP(-100, -46)]), { hip: [10, -110], b: 20, L: { t: [-50, -52], s: 1 }, ft: -60, A: { t: [32, -6], s: -1 }, P: [STRAP(-50, -52)] }], md: 0.7 });
  function rope(p) { var h = hand(p); return addP(p, [{ k: 'ln', a: h, z: [190, -6] }]); }
  D('battle-rope-slams', { lab: ['Brazos arriba', 'Golpe'], loop: true, md: 0.3, f: [rope({ hip: [-6, -86], b: 176, L: { t: [0, -4], s: 1 }, A: { r: [14, -50], s: -1 } }), rope({ hip: [-24, -60], b: 140, L: { t: [0, -4], s: 1 }, A: { r: [36, 34], s: -1 } })] });
  function landmine(p, anchor) { var h = hand(p); return addP(p, [{ k: 'ln', a: anchor, z: [h[0] - 4, h[1] - 2] }, { k: 'plate', at: [h[0] - 2, h[1]], rot: 90, r: 9 }]); }
  D('landmine-press', { lab: ['Barra al hombro', 'Arriba y adelante'], f: [landmine(F({ A: { r: [16, 6], s: -1 } }), [170, -4]), landmine(F({ A: { r: [38, -38], s: -1 } }), [170, -4])], md: 0.6 });
  D('landmine-rotation', { lab: ['A un lado', 'Al otro'], loop: true, md: 0.8, f: [
    (function () { var p = { fr: 1, hip: [0, -88], b: 184, L: { t: [22, -4] }, L2: { t: [-22, -4] }, A: { t: [-44, -150], s: 1 }, A2: { t: [-44, -150], s: -1 } }; return addP(p, [{ k: 'ln', a: [0, -4], z: [-44, -150] }, { k: 'plate', at: [-44, -152], rot: 90, r: 9 }]); })(),
    (function () { var p = { fr: 1, hip: [0, -88], b: 176, L: { t: [22, -4] }, L2: { t: [-22, -4] }, A: { t: [44, -150], s: 1 }, A2: { t: [44, -150], s: -1 } }; return addP(p, [{ k: 'ln', a: [0, -4], z: [44, -150] }, { k: 'plate', at: [44, -152], rot: 90, r: 9 }]); })()] });
  D('landmine-row', { lab: ['Brazos estirados', 'Tirón'], md: 0.55, f: [landmine({ hip: [-34, -74], b: 115, L: { t: [0, -4], s: 1 }, A: { r: [2, 52], s: -1 } }, [-150, -4]), landmine({ hip: [-34, -74], b: 115, L: { t: [0, -4], s: 1 }, A: { r: [-6, 22], s: -1 } }, [-150, -4])] });
  function band(p, anchor) { var h = hand(p); return addP(p, [{ k: 'ln', a: anchor, z: h }]); }
  D('face-pull', { lab: ['Brazos estirados', 'A la cara'], md: 0.55, f: [band(F({ A: { r: [54, -8], s: -1 } }), [170, -140]), band(F({ A: { r: [16, -18], s: 1 } }), [170, -140])] });
  from('agility-ladder', 'high-knees', function (P) { return P.concat([{ k: 'ln', a: [-70, -2], z: [110, -2] }]); }, { lab: ['Pies rápidos', 'Otro pie'], md: 0.2 });
  D('skater-jump', { lab: ['Apoyo derecho', 'En el aire', 'Apoyo izquierdo'], loop: true, md: 0.4, f: [
    { fr: 1, hip: [34, -72], b: 168, L: { t: [40, -4], s: 1 }, ft: 0, L2: { t: [6, -18], s: -1 }, ft2: 0, A: { r: [-30, 34], s: -1 }, A2: { r: [-40, 20], s: -1 } },
    { fr: 1, hip: [0, -104], b: 180, L: { t: [12, -24], s: 1 }, ft: 0, L2: { t: [-12, -24], s: -1 }, ft2: 0, A: { r: [16, 40], s: 1 }, A2: { r: [-16, 40], s: -1 } },
    { fr: 1, hip: [-34, -72], b: 192, L2: { t: [-40, -4], s: -1 }, ft2: 0, L: { t: [-6, -18], s: 1 }, ft: 0, A: { r: [40, 20], s: 1 }, A2: { r: [30, 34], s: 1 } }] });
  var HURDLE = [{ k: 'ln', a: [50, 0], z: [50, -30] }, { k: 'ln', a: [42, -30], z: [58, -30] }];
  D('hurdle-hops', { lab: ['Abajo', 'Por encima', 'Aterrizaje'], loop: true, md: 0.35, f: [addP(fr('salto-vertical', 0), HURDLE),
    { hip: [50, -118], b: 170, L: { t: [56, -64], s: 1 }, ft: 70, A: { r: [26, 20], s: -1 }, P: HURDLE }, { hip: [94, -62], b: 150, L: { t: [112, -4], s: 1 }, A: { r: [30, 30], s: -1 }, P: HURDLE }] });
  function tire(th) {
    var F0 = [120, 0], c = Math.cos(th * Math.PI / 180), s = Math.sin(th * Math.PI / 180), N = [F0[0] - 90 * c, F0[1] - 90 * s], n = [s * 24, -c * 24];
    var Nt = [N[0] + n[0], N[1] + n[1]], Ft = [F0[0] + n[0], F0[1] + n[1]];
    return [{ k: 'ln', a: N, z: F0 }, { k: 'ln', a: F0, z: Ft }, { k: 'ln', a: Ft, z: Nt }, { k: 'ln', a: Nt, z: N }];
  }
  D('tire-flip', { lab: ['Manos bajo la rueda', 'Levantar', 'Empujar'], md: 0.6, f: [
    { hip: [-20, -50], b: 110, L: { t: [-10, -4], s: 1 }, A: { t: [32, -12], s: -1 }, P: tire(0) },
    { hip: [6, -76], b: 140, L: { t: [-2, -4], s: 1 }, A: { t: [46, -58], s: -1 }, P: tire(35) },
    { hip: [40, -86], b: 160, L: { t: [28, -4], s: 1 }, L2: { t: [70, -4], s: 1 }, A: { t: [96, -106], s: -1 }, P: tire(75) }] });
  function hammer(p, th) {
    var h = hand(p), e = [h[0] + 64 * Math.sin(th * Math.PI / 180), h[1] + 64 * Math.cos(th * Math.PI / 180)];
    return addP(p, [{ k: 'ln', a: h, z: e }, { k: 'plate', at: e, rot: th + 90, r: 10 }, { k: 'box', x0: 70, x1: 160, h: 24 }]);
  }
  D('sledgehammer', { lab: ['Martillo arriba', 'Golpe a la rueda'], loop: true, md: 0.45, f: [hammer(F({ hip: [-6, -88], b: 186, L: { t: [-4, -4], s: 1 }, A: { r: [-14, -50], s: -1 } }), 240), hammer({ hip: [-14, -70], b: 140, L: { t: [-4, -4], s: 1 }, A: { r: [32, 38], s: -1 } }, 62)] });

  /* ---------- Calistenia: piernas ---------- */
  D('shrimp-squat', { lab: ['De pie', 'Rodilla al suelo'], f: [F({ L2: { t: [-30, -68], s: 1 }, ft2: -90, A: { r: [48, 2], s: -1 } }), { hip: [-20, -46], b: 145, L: { t: [0, -4], s: 1 }, L2: { t: [-62, -10], s: 1 }, ft2: -90, A: { r: [50, 4], s: -1 } }], md: 0.8 });
  from('pistol-asistida', 'pistol-squat', function (P) { return P.concat([POST(60)]); });
  var NOR0 = { hip: [0, -48], b: 180, L: { t: [-42, -6], s: 1 }, ft: -90, A: { r: [12, 30], s: -1 }, P: [{ k: 'ln', a: [-54, -16], z: [-32, -16] }] };
  var NOR1 = { hip: [36, -29.2], b: 125, L: { t: [-42, -6], s: 1 }, ft: -90, A: { r: [40, 30], s: -1 }, P: [{ k: 'ln', a: [-54, -16], z: [-32, -16] }] };
  D('nordic-curl', { lab: ['De rodillas', 'Bajando despacio'], f: [NOR0, NOR1], m: [{ i: 0, d: 0.5 }, { i: 1, d: 1.6 }, { i: 1, d: 0.3 }, { i: 0, d: 0.6 }] });
  D('nordic-curl-goma', { lab: ['De rodillas', 'Bajando con goma'], f: [addP(clone(NOR0), [{ k: 'ln', a: shoulder(NOR0), z: [-120, -170] }]), addP(clone(NOR1), [{ k: 'ln', a: shoulder(NOR1), z: [-120, -170] }])], m: [{ i: 0, d: 0.5 }, { i: 1, d: 1.4 }, { i: 1, d: 0.3 }, { i: 0, d: 0.6 }] });

  /* ---------- Calistenia: empuje ---------- */
  from('flexion-diamante', 'flexion');
  D('pseudo-planche-push-up', { lab: ['Arriba', 'Abajo'], f: [{ hip: [-19.8, -38.9], b: 107, L: { t: [-102, -14], s: 1 }, ft: -25, A: { t: [16, -4], s: -1 } }, { hip: [-14, -18], b: 92, L: { t: [-102, -14], s: 1 }, ft: -25, A: { t: [16, -4], s: -1 } }], md: 0.6 });
  D('flexion-arquero', { lab: ['Arriba', 'Abajo hacia un brazo'], f: [cp(fr('flexion', 0), { A2: { r: [0, 54], s: -1 } }), cp(fr('flexion', 1), { A2: { t: [89, -4], s: -1 } })], md: 0.6 });
  D('flexion-una-mano', { lab: ['Arriba', 'Abajo'], f: [cp(fr('flexion', 0), { A2: { t: [-12, -50], s: 1 } }), cp(fr('flexion', 1), { A2: { t: [-12, -28], s: 1 } })], md: 0.7 });
  D('planche-lean', { lab: ['Hombros adelante'], ti: 0, f: [{ hip: [-19.8, -38.9], b: 107, L: { t: [-102, -14], s: 1 }, ft: -25, A: { t: [6, -6], s: -1 } }] });
  D('frog-stand', { lab: ['Rodillas en los codos'], ti: 0, f: [{ hip: [8, -68], b: 62, hd: 25, L: { t: [-4, -52], s: 1 }, ft: 300, A: { t: [30, -3], s: -1 } }] });   // codos atrás y rodillas apoyadas en ellos
  var PL = { hip: [-6, -54], b: 92, A: { t: [24, -6], s: -1 } };   // hombros por delante de las manos
  D('tuck-planche', { lab: ['Rodillas al pecho'], ti: 0, f: [cp(PL, { L: { t: [-8, -42], s: 1 }, ft: -90 })] });
  D('adv-tuck-planche', { lab: ['Espalda plana'], ti: 0, f: [cp(PL, { L: { t: [-70, -22], s: 1 }, ft: -90 })] });
  var PLS = { hip: [-6, -54], b: 92, L: { t: [-92, -52], s: 1 }, ft: -90, A: { t: [24, -6], s: -1 } };
  D('straddle-planche', { lab: ['Piernas abiertas'], ti: 0, f: [PLS] });
  D('planche', { lab: ['Cuerpo recto'], ti: 0, f: [PLS] });
  D('press-handstand', { lab: ['Manos en el suelo', 'Cadera arriba', 'Pino'], md: 0.8, f: [{ hip: [-23, -98], b: 40, L: { t: [-26, -14], s: 1 }, ft: 30, A: { t: [10, -3], s: -1 } },
    { hip: [4, -112], b: 5, L: { t: [-80, -112], s: 1 }, ft: -90, A: { t: [10, -4], s: -1 } }, fr('handstand-hold', 0)] });
  D('dragon-flag', { lab: ['Arriba', 'Bajando'], md: 0.9, f: [{ hip: [36.8, -86.8], b: 315, hd: -30, L: { t: [97, -147], s: 1 }, ft: 135, A: { t: [-36, -42], s: -1 }, P: [{ k: 'bench', x0: -60, x1: 60, h: 40 }] },
    { hip: [50.2, -63.5], b: 285, hd: -30, L: { t: [133, -85], s: 1 }, ft: 105, A: { t: [-36, -42], s: -1 }, P: [{ k: 'bench', x0: -60, x1: 60, h: 40 }] }] });
  from('bulgarian-ring-dip', 'ring-dip');

  /* ---------- Calistenia: tirón ---------- */
  from('dominada-lastre', 'dominada', function (P) { return P.concat([{ k: 'plate', at: 'hip', o: [0, 30], rot: 90, r: 14 }]); });
  D('arch-hold', { lab: ['Posición'], ti: 0, f: [fr('superman', 1)] });
  from('archer-row', 'ring-row');
  var HANGR = { hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -212], s: -1 }, P: [RING(8)] };
  var GERM = { fl: 1, hip: [-6, -108], b: 176, L: { t: [-8, -24], s: 1 }, A: { t: [8, -212], s: 1 }, P: [RING(8)] };
  D('skin-the-cat', { lab: ['Colgado', 'Boca abajo', 'Colgado de espaldas'], md: 0.9, f: [HANGR, { hip: [0, -206], b: 0, L: { t: [-6, -290], s: 1 }, ft: 180, A: { t: [6, -208], s: -1 }, P: [RING(6)] }, GERM] });
  D('german-hang', { lab: ['Colgado de espaldas'], ti: 0, f: [GERM] });
  var FL = { fl: 1, hip: [-62, -164], b: 90, hd: 0, A: { t: [8, -215], s: 1 }, P: [PB] };
  var FLT = cp(FL, { L: { t: [-64, -196], s: -1 }, ft: 270 });   // boca arriba: las rodillas van hacia el pecho (arriba)
  var FLA = cp(FL, { L: { t: [-104, -120], s: -1 }, ft: -90 });
  var FLS = cp(FL, { L: { t: [-148, -166], s: 1 }, ft: -132 });
  D('tuck-front-lever', { lab: ['Rodillas al pecho'], ti: 0, f: [FLT] });
  D('adv-tuck-front-lever', { lab: ['Espalda plana'], ti: 0, f: [FLA] });
  D('one-leg-front-lever', { lab: ['Una pierna estirada'], ti: 0, f: [cp(FLS, { L2: { t: [-64, -196], s: -1 }, ft2: 270 })] });
  D('straddle-front-lever', { lab: ['Piernas abiertas'], ti: 0, f: [FLS] });
  var ROWUP = { hip: [-30, -200], b: 90, hd: 0, fl: 1, A: { t: [8, -215], s: 1 }, P: [PB] };   // pecho a la barra: los hombros pasan la barra
  D('tuck-front-lever-row', { lab: ['Brazos estirados', 'Pecho a la barra'], md: 0.7, f: [FLT, cp(ROWUP, { L: { t: [-32, -232], s: -1 }, ft: 270 })] });
  D('front-lever-row', { lab: ['Brazos estirados', 'Pecho a la barra'], md: 0.7, f: [FLS, cp(ROWUP, { L: { t: [-116, -202], s: 1 }, ft: -132 })] });
  var BL = { hip: [-22, -170], b: 90, A: { t: [8, -215], s: -1 }, P: [PB] };
  D('tuck-back-lever', { lab: ['Rodillas al pecho'], ti: 0, f: [cp(BL, { L: { t: [-22, -156], s: 1 }, ft: 0 })] });
  D('adv-tuck-back-lever', { lab: ['Espalda plana'], ti: 0, f: [cp(BL, { L: { t: [-64, -126], s: 1 }, ft: -90 })] });
  D('straddle-back-lever', { lab: ['Piernas abiertas'], ti: 0, f: [cp(BL, { L: { t: [-108, -172], s: 1 }, ft: -90 })] });
  D('back-lever', { lab: ['Cuerpo recto'], ti: 0, f: [cp(BL, { L: { t: [-108, -172], s: 1 }, ft: -90 })] });
  D('tuck-l-sit', { lab: ['Sentado', 'Rodillas arriba'], f: [fr('l-sit', 0), { hip: [0, -28], b: 180, L: { t: [40, -17], s: 1 }, ft: 120, A: { t: [0, -26], s: -1 }, P: [{ k: 'pbars', x: 0, y: -24, w: 12 }] }], md: 0.7 });
  D('v-sit', { lab: ['Sentado', 'Piernas en V'], f: [fr('l-sit', 0), { hip: [0, -28], b: 190, L: { t: [60, -88], s: 1 }, ft: 150, A: { t: [0, -26], s: -1 }, P: [{ k: 'pbars', x: 0, y: -24, w: 12 }] }], md: 0.8 });
  var LB = { k: 'ln', a: [-70, -215], z: [70, -215] };
  D('archer-pull-up', { lab: ['Colgado', 'Hacia un brazo'], md: 0.7, f: [{ fr: 1, hip: [3, -112], b: 180, L: { t: [8, -26], s: 1 }, L2: { t: [-2, -26], s: 1 }, A: { t: [30, -213], s: -1 }, A2: { t: [-24, -213], s: 1 }, P: [LB] },
    { fr: 1, hip: [26, -150], b: 180, L: { t: [30, -66], s: 1 }, L2: { t: [22, -66], s: 1 }, A: { t: [30, -213], s: 1 }, A2: { t: [-24, -213], s: 1 }, P: [LB] }] });
  D('typewriter-pull-up', { lab: ['A un lado', 'Al otro'], loop: true, md: 0.9, f: [{ fr: 1, hip: [24, -150], b: 180, L: { t: [28, -66], s: 1 }, L2: { t: [20, -66], s: 1 }, A: { t: [30, -213], s: 1 }, A2: { t: [-30, -213], s: 1 }, P: [LB] },
    { fr: 1, hip: [-24, -150], b: 180, L: { t: [-20, -66], s: -1 }, L2: { t: [-28, -66], s: -1 }, A: { t: [30, -213], s: -1 }, A2: { t: [-30, -213], s: -1 }, P: [LB] }] });
  D('l-sit-pull-up', { lab: ['Colgado en L', 'Barbilla arriba'], md: 0.7, f: [{ hip: [8, -107], b: 180, L: { t: [94, -110], s: 1 }, ft: 175, A: { t: [8, -214], s: -1 }, P: [PB] }, { hip: [4, -144], b: 180, L: { t: [90, -146], s: 1 }, ft: 175, A: { t: [8, -215], s: -1 }, P: [PB] }] });
  D('one-arm-pull-up', { lab: ['Colgado', 'Barbilla arriba'], md: 0.8, f: [cp(fr('dominada', 0), { A2: { r: [12, 24], s: 1 } }), cp(fr('dominada', 1), { A2: { r: [12, 24], s: 1 } })] });
  var POLE = { k: 'ln', a: [0, 0], z: [0, -260] };
  D('human-flag', { lab: ['Bandera'], ti: 0, f: [{ fr: 1, hip: [76, -150], b: 270, L: { t: [162, -150], s: 1 }, ft: 90, L2: { t: [161, -158], s: 1 }, ft2: 90, A: { t: [0, -200], s: -1 }, A2: { t: [0, -100], s: 1 }, P: [POLE] }] });
  D('vertical-flag', { lab: ['Bandera vertical'], ti: 0, f: [{ fr: 1, hip: [26, -142], b: 0, L: { t: [26, -227], s: 1 }, ft: 180, A: { t: [0, -130], s: -1 }, A2: { t: [0, -50], s: 1 }, P: [POLE] }] });
})(typeof window !== 'undefined' ? window.Fig : require('./engine.js'));
