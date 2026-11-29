/* Biblioteca de ejercicios: cada fotograma es una pose (coordenadas: suelo y=0, la figura mira a la derecha). */
(function (Fig) {
  'use strict';
  var G = { hip: [0, -88], b: 180, L: { t: [0, -4] } };
  function F(o) { var r = {}, k; for (k in G) r[k] = G[k]; for (k in o) r[k] = o[k]; return r; }
  function bar(r) { return { k: 'bar', at: 'hand', r: r || 20 }; }
  var PB = { k: 'pbar', x: 8, y: -215 };
  var BOX = { k: 'box', x0: 36, x1: 122, h: 50 };
  var WALL = { k: 'wall', x: 112, h: 215 };
  var BENCH = { k: 'bench', x0: -52, x1: 92, h: 40 };
  var KB = function (rot) { return { k: 'kb', at: 'hand', rot: rot || 0 }; };
  var RACK = { r: [18, -4], s: -1 };
  var FRONTSQ = { hip: [-24, -46], b: 162, L: { t: [0, -4], s: 1 }, A: RACK, P: [bar(16)] };
  var OHSQ = { hip: [-24, -46], b: 145, L: { t: [0, -4], s: 1 }, A: { r: [-4, -53], s: -1 }, P: [bar(18)] };

  Fig.LIB = [
    // ---------- Peso corporal ----------
    { id: 'sentadilla-al-aire', n: 'Sentadilla al aire', cat: 'gim', alias: ['air squat', 'sentadilla', 'sentadilla libre', 'squat sin peso', 'sentadilla sin peso'],
      lab: ['De pie', 'Abajo'], tip: 'Pies al ancho de hombros. Baja con la espalda recta y el pecho alto hasta que la cadera pase por debajo de las rodillas; sube empujando con todo el pie.',
      f: [F({ A: { r: [48, 2], s: -1 } }), F({ hip: [-26, -50], b: 142, L: { t: [0, -4], s: 1 }, A: { r: [50, 4], s: -1 } })] },
    { id: 'burpee', n: 'Burpee', cat: 'gim', alias: ['burpees'], loop: true,
      lab: ['De pie', 'Pecho al suelo', 'Salto'], tip: 'Baja las manos al suelo, lleva el pecho al suelo, empuja para levantarte y termina con un salto y las manos arriba.',
      f: [F({ A: { r: [2, 54], s: -1 } }),
        { hip: [-8, -20], b: 92, L: { t: [-93.5, -14], s: -1 }, ft: -20, A: { r: [-18, 19], s: -1 } },
        { hip: [0, -108], b: 180, L: { t: [0, -24], s: 1 }, A: { r: [3, -53], s: -1 } }] },
    { id: 'flexion', n: 'Flexión', cat: 'gim', alias: ['push up', 'pushup', 'push-up', 'flexiones', 'lagartijas'],
      lab: ['Arriba', 'Abajo'], tip: 'Cuerpo recto como una tabla. Baja el pecho hasta casi tocar el suelo con los codos pegados al cuerpo y empuja hasta estirar los brazos.',
      f: [{ hip: [-19.8, -38.9], b: 107, L: { t: [-102, -14], s: -1 }, ft: -25, A: { r: [0, 54], s: -1 } },
        { hip: [-16, -16.4], b: 92, L: { t: [-102, -14], s: -1 }, ft: -25, A: { r: [-6, 16], s: -1 } }] },
    { id: 'dominada', n: 'Dominada', cat: 'gim', alias: ['pull up', 'pullup', 'pull-up', 'dominadas', 'chin up'],
      lab: ['Colgado', 'Barbilla arriba'], tip: 'Agarra la barra y cuélgate con los brazos estirados. Tira hasta pasar la barbilla por encima de la barra y baja con control.',
      f: [{ hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] },
        { hip: [4, -144], b: 180, L: { t: [4, -58], s: 1 }, A: { t: [8, -215], s: 1 }, P: [PB] }] },
    { id: 'toes-to-bar', n: 'Toes to bar', cat: 'gim', alias: ['t2b', 'pies a la barra', 'toes2bar'],
      lab: ['Colgado', 'Pies a la barra'], tip: 'Colgado de la barra, sube las piernas estiradas hasta tocar la barra con los pies y baja con control.',
      f: [{ hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] },
        { hip: [-10, -118], b: 190, L: { t: [12, -200], s: -1 }, ft: 100, A: { t: [8, -215], s: -1 }, P: [PB] }] },
    { id: 'abdominal', n: 'Abdominal (sit-up)', cat: 'gim', alias: ['sit up', 'situp', 'sit-up', 'abdominales', 'abs'],
      lab: ['Tumbado', 'Sentado'], tip: 'Tumbado con las rodillas dobladas y los brazos atrás. Sube hasta sentarte llevando las manos hacia los pies y baja con control.',
      f: [{ hip: [0, -8], b: 270, L: { t: [38, -4], s: 1 }, A: { t: [-100, -6], s: -1 } },
        { hip: [0, -8], b: 165, L: { t: [38, -4], s: 1 }, A: { t: [44, -42], s: 1 } }] },
    { id: 'plancha', ti: 0, n: 'Plancha', cat: 'gim', alias: ['plank', 'plancha frontal'],
      lab: ['Posición'], tip: 'Antebrazos en el suelo y cuerpo recto de cabeza a talones. Aprieta abdomen y glúteos y no dejes caer la cadera.',
      f: [{ hip: [-27.3, -25.7], b: 99.2, L: { t: [-112, -12], s: -1 }, ft: -25, A: { t: [51, -5], s: -1 } }] },
    { id: 'escaladores', ti: 0, n: 'Escaladores', cat: 'gim', alias: ['mountain climber', 'mountain climbers', 'escalador'], loop: true,
      lab: ['Pierna A', 'Pierna B'], tip: 'En posición de flexión, lleva una rodilla al pecho y cambia de pierna rápido, sin subir la cadera.',
      f: [{ hip: [-19.8, -38.9], b: 107, A: { r: [0, 54], s: -1 }, L: { t: [8, -14], s: 1 }, ft: 60, L2: { t: [-102, -14], s: -1 }, ft2: -25 },
        { hip: [-19.8, -38.9], b: 107, A: { r: [0, 54], s: -1 }, L: { t: [-102, -14], s: -1 }, ft: -25, L2: { t: [8, -14], s: 1 }, ft2: 60 }] },
    { id: 'zancada', n: 'Zancada', cat: 'gim', alias: ['lunge', 'lunges', 'zancadas', 'paso largo'],
      lab: ['De pie', 'Abajo'], tip: 'Da un paso largo y baja hasta que la rodilla de atrás casi roce el suelo, con el torso recto. Vuelve arriba empujando con la pierna de delante.',
      f: [F({ A: { r: [2, 52], s: -1 } }),
        { hip: [0, -62], b: 180, L: { t: [34, -4], s: 1 }, L2: { t: [-62, -16], s: 1 }, ft2: -30, A: { r: [3, 52], s: -1 } }] },
    { id: 'salto-al-cajon', n: 'Salto al cajón', cat: 'gim', alias: ['box jump', 'box jumps', 'salto a cajon', 'cajon'],
      lab: ['Preparación', 'Arriba del cajón'], tip: 'Flexiona, balancea los brazos y salta aterrizando con los dos pies sobre el cajón. Termina de pie con la cadera estirada.',
      f: [{ hip: [-24, -58], b: 138, L: { t: [0, -4], s: 1 }, A: { r: [-32, 30], s: -1 }, P: [BOX] },
        { hip: [78, -138.5], b: 180, L: { t: [80, -54], s: 1 }, A: { r: [3, 52], s: -1 }, P: [BOX] }] },
    // ---------- Cardio ----------
    { id: 'comba', ti: 0, n: 'Comba', cat: 'car', alias: ['salto a la comba', 'double under', 'double unders', 'doble comba', 'single under', 'jump rope', 'cuerda', 'saltos a la comba', 'dobles'], loop: true,
      lab: ['Salto', 'Comba arriba'], tip: 'El giro sale de las muñecas, con los codos pegados al cuerpo y saltos pequeños. En el doble salto la comba pasa dos veces por cada salto.',
      f: [{ hip: [0, -100], b: 180, L: { t: [0, -16], s: 1 }, A: { r: [26, 34], s: -1 }, P: [{ k: 'rope', at: 'hand', m: 'under' }] },
        F({ A: { r: [26, 34], s: -1 }, P: [{ k: 'rope', at: 'hand', m: 'over' }] })] },
    { id: 'correr', ti: 0, n: 'Correr', cat: 'car', alias: ['run', 'running', 'carrera', 'sprint', 'trote'], loop: true,
      lab: ['Paso A', 'Paso B'], tip: 'Torso ligeramente inclinado, brazos doblados a 90 grados moviéndose adelante y atrás, y pisada bajo la cadera.',
      f: [{ hip: [0, -90], b: 172, L: { t: [28, -52], s: 1 }, ft: 100, L2: { t: [-40, -30], s: 1 }, ft2: 235, A: { a: [-40, 40] }, A2: { a: [40, 120] } },
        { hip: [0, -90], b: 172, L: { t: [-40, -30], s: 1 }, ft: 235, L2: { t: [28, -52], s: 1 }, ft2: 100, A: { a: [40, 120] }, A2: { a: [-40, 40] } }] },
    { id: 'remo', n: 'Remo (ergómetro)', cat: 'car', alias: ['row', 'rowing', 'remo en maquina', 'concept2', 'remoergometro', 'erg', 'remar'],
      lab: ['Inicio (piernas flexionadas)', 'Final (piernas estiradas)'], tip: 'Empuja primero con las piernas, luego inclina el torso atrás y tira de la maneta hasta las costillas. Al volver: brazos, torso y piernas.',
      f: [{ hip: [22, -22], b: 150, L: { t: [66, -40], s: 1 }, A: { t: [96, -62], s: -1 }, P: [{ k: 'erg' }] },
        { hip: [-16, -22], b: 205, L: { t: [66, -40], s: 1 }, A: { t: [-12, -50], s: -1 }, P: [{ k: 'erg' }] }] },
    // ---------- Barra ----------
    { id: 'peso-muerto', ti: 0, n: 'Peso muerto', cat: 'bar', alias: ['deadlift', 'dead lift', 'pm'],
      lab: ['Salida', 'Arriba'], tip: 'Barra sobre el medio del pie, espalda recta y pecho arriba. Empuja el suelo con las piernas y estira la cadera, con la barra pegada al cuerpo.',
      f: [{ hip: [-40, -62], b: 105.7, L: { t: [0, -4], s: 1 }, A: { t: [8, -21], s: -1 }, P: [bar(21)] },
        F({ hip: [-3, -89], A: { r: [8, 52], s: -1 }, P: [bar(21)] })] },
    { id: 'sentadilla-trasera', n: 'Sentadilla trasera', cat: 'bar', alias: ['back squat', 'sentadilla con barra', 'squat', 'sentadilla atras'],
      lab: ['De pie', 'Abajo'], tip: 'Barra sobre la espalda alta y codos abajo. Baja con el pecho alto hasta que la cadera quede por debajo de las rodillas y sube empujando con los pies.',
      f: [F({ A: { r: [-8, -2], s: 1 }, P: [bar(20)] }),
        { hip: [-30, -46], b: 135, L: { t: [0, -4], s: 1 }, A: { r: [-8, -2], s: 1 }, P: [bar(20)] }] },
    { id: 'sentadilla-frontal', n: 'Sentadilla frontal', cat: 'bar', alias: ['front squat', 'sentadilla delantera'],
      lab: ['De pie', 'Abajo'], tip: 'Barra apoyada sobre los hombros por delante y codos altos. Baja con el torso muy recto y sube sin dejar caer los codos.',
      f: [F({ A: RACK, P: [bar(16)] }), FRONTSQ] },
    { id: 'sentadilla-overhead', n: 'Sentadilla overhead', cat: 'bar', alias: ['overhead squat', 'ohs', 'sentadilla con barra arriba', 'sentadilla por encima de la cabeza'],
      lab: ['De pie', 'Abajo'], tip: 'Barra sobre la cabeza con los brazos estirados y agarre ancho. Baja manteniendo la barra sobre los pies y los brazos bloqueados.',
      f: [F({ A: { r: [2, -53], s: -1 }, P: [bar(18)] }), OHSQ] },
    { id: 'press-estricto', n: 'Press estricto', cat: 'bar', alias: ['strict press', 'shoulder press', 'press militar', 'press de hombros', 'overhead press', 'press', 'press de hombro'],
      lab: ['Inicio', 'Arriba'], tip: 'De pie, con la barra a la altura de los hombros. Empuja hacia arriba sin ayudarte de las piernas hasta estirar los brazos sobre la cabeza.',
      f: [F({ A: RACK, P: [bar(16)] }), F({ A: { r: [3, -53], s: -1 }, P: [bar(18)] })] },
    { id: 'push-press', n: 'Push press', cat: 'bar', alias: ['pp', 'press con impulso', 'press con piernas'],
      lab: ['Flexión', 'Arriba'], tip: 'Flexiona un poco las rodillas y empuja con las piernas para lanzar la barra; termina de estirar los brazos sobre la cabeza.',
      f: [{ hip: [0, -76], b: 180, L: { t: [0, -4], s: 1 }, A: RACK, P: [bar(16)] }, F({ A: { r: [3, -53], s: -1 }, P: [bar(18)] })] },
    { id: 'thruster', ti: 0, n: 'Thruster', cat: 'bar', alias: ['thrusters', 'sentadilla con press'],
      lab: ['Sentadilla frontal', 'Barra arriba'], tip: 'Sentadilla frontal profunda y, al subir, aprovecha el impulso de las piernas para llevar la barra sobre la cabeza en un solo movimiento.',
      f: [FRONTSQ, F({ A: { r: [3, -53], s: -1 }, P: [bar(18)] })] },
    { id: 'clean', ti: 2, n: 'Clean (cargada)', cat: 'bar', alias: ['cargada', 'power clean', 'squat clean', 'hang clean', 'cargada de fuerza'],
      lab: ['Salida', 'Tirón', 'Recepción'], tip: 'Del suelo, sube la barra con las piernas y la cadera, tira de los codos hacia arriba y recíbela sobre los hombros en una sentadilla frontal.',
      f: [{ hip: [-40, -62], b: 105.7, L: { t: [0, -4], s: 1 }, A: { t: [8, -21], s: -1 }, P: [bar(21)] },
        { hip: [-2, -92], b: 180, L: { t: [0, -8], s: 1 }, ft: 60, A: { r: [14, 28], s: 1 }, P: [bar(20)] }, FRONTSQ] },
    { id: 'snatch', ti: 2, n: 'Snatch (arrancada)', cat: 'bar', alias: ['arrancada', 'power snatch', 'squat snatch', 'hang snatch'],
      lab: ['Salida', 'Tirón', 'Recepción'], tip: 'Con agarre ancho, sube la barra del suelo en un solo movimiento hasta recibirla sobre la cabeza, en sentadilla y con los brazos estirados.',
      f: [{ hip: [-40, -62], b: 105.7, L: { t: [0, -4], s: 1 }, A: { t: [8, -21], s: -1 }, P: [bar(21)] },
        { hip: [-2, -92], b: 180, L: { t: [0, -8], s: 1 }, ft: 60, A: { r: [16, 34], s: 1 }, P: [bar(20)] }, OHSQ] },
    { id: 'press-de-banca', ti: 0, n: 'Press de banca', cat: 'bar', alias: ['bench press', 'banca', 'press banca', 'bench'],
      lab: ['Arriba', 'Barra en el pecho'], tip: 'Tumbado en el banco con los pies firmes en el suelo. Baja la barra hasta rozar el pecho y empuja hasta estirar los brazos.',
      f: [{ hip: [-12, -50], b: 90, L: { t: [-58, -4], s: -1 }, A: { r: [0, -54], s: 1 }, P: [BENCH, bar(19)] },
        { hip: [-12, -50], b: 90, L: { t: [-58, -4], s: -1 }, A: { r: [4, -26], s: 1 }, P: [BENCH, bar(19)] }] },
    { id: 'remo-con-barra', n: 'Remo con barra', cat: 'bar', alias: ['bent over row', 'barbell row', 'remo inclinado', 'remo barra'],
      lab: ['Brazos estirados', 'Barra al abdomen'], tip: 'Torso inclinado con la espalda recta y la barra colgando. Tira de la barra hacia el abdomen llevando los codos atrás.',
      f: [{ hip: [-34, -74], b: 115, L: { t: [0, -4], s: 1 }, A: { r: [2, 52], s: -1 }, P: [bar(18)] },
        { hip: [-34, -74], b: 115, L: { t: [0, -4], s: 1 }, A: { r: [-6, 22], s: -1 }, P: [bar(18)] }] },
    // ---------- Pesas, balón y otros ----------
    { id: 'kettlebell-swing', n: 'Kettlebell swing', cat: 'pes', alias: ['swing', 'kb swing', 'swing con pesa rusa', 'pesa rusa', 'balanceo con pesa rusa'],
      lab: ['Entre las piernas', 'Arriba'], tip: 'Lleva la pesa hacia atrás entre las piernas y estira la cadera con fuerza para lanzarla a la altura del pecho. Los brazos solo la guían.',
      f: [{ hip: [-36, -76], b: 125, L: { t: [0, -4], s: 1 }, A: { t: [-6, -62], s: -1 }, P: [KB(0)] },
        F({ hip: [-2, -89.5], A: { r: [54, -2], s: -1 }, P: [KB(100)] })] },
    { id: 'goblet-squat', n: 'Goblet squat', cat: 'pes', alias: ['sentadilla goblet', 'sentadilla con pesa', 'goblet'],
      lab: ['De pie', 'Abajo'], tip: 'Sujeta la pesa pegada al pecho y baja en sentadilla profunda con el torso recto y los codos por dentro de las rodillas.',
      f: [F({ A: { r: [16, 24], s: -1 }, P: [KB(0)] }),
        { hip: [-22, -48], b: 162, L: { t: [0, -4], s: 1 }, A: { r: [16, 24], s: -1 }, P: [KB(0)] }] },
    { id: 'wall-ball', n: 'Wall ball', cat: 'pes', alias: ['wall balls', 'lanzamiento de balon', 'balon medicinal', 'wallball', 'wb'],
      lab: ['Sentadilla', 'Lanzamiento'], tip: 'Sentadilla con el balón al pecho y, al subir, lánzalo a la marca de la pared. Recíbelo y baja directo a la siguiente.',
      f: [{ hip: [-22, -48], b: 162, L: { t: [0, -4], s: 1 }, A: { r: [14, 18], s: -1 }, P: [{ k: 'ball', at: 'hand', r: 13 }, WALL] },
        { hip: [0, -88], b: 180, L: { t: [0, -6], s: 1 }, ft: 60, A: { r: [26, -48], s: -1 }, P: [{ k: 'ball', at: 'hand', r: 13 }, WALL] }] },
    { id: 'paseo-del-granjero', ti: 0, n: 'Paseo del granjero', cat: 'pes', alias: ['farmer carry', "farmer's carry", 'farmers carry', 'farmer walk', 'paseo granjero', 'acarreo'], loop: true,
      lab: ['Paso A', 'Paso B'], tip: 'Camina con una pesa en cada mano, hombros hacia atrás, torso recto y pasos controlados.',
      f: [{ hip: [0, -86], b: 180, L: { t: [16, -4], s: 1 }, L2: { t: [-16, -4], s: 1 }, A: { r: [2, 54], s: -1 }, P: [KB(0)] },
        { hip: [0, -86], b: 180, L: { t: [-16, -4], s: 1 }, L2: { t: [16, -4], s: 1 }, A: { r: [2, 54], s: -1 }, P: [KB(0)] }] },
    { id: 'slam-ball', n: 'Slam ball', cat: 'pes', alias: ['balon al suelo', 'lanzamiento de balon al suelo', 'ball slam', 'ball slams', 'slam'],
      lab: ['Arriba', 'Golpe al suelo'], tip: 'Sube el balón sobre la cabeza y lánzalo al suelo con fuerza, flexionando cadera y rodillas. Recógelo y repite.',
      f: [F({ A: { r: [4, -52], s: -1 }, P: [{ k: 'ball', at: 'hand', r: 14 }] }),
        { hip: [-24, -56], b: 110, L: { t: [0, -4], s: 1 }, A: { r: [20, 50], s: -1 }, P: [{ k: 'ball', at: 'hand', r: 14 }] }] }
  ];
  /* ---------- Movimiento completo de cada ejercicio ---------- */
  function byId(id) { for (var i = 0; i < Fig.LIB.length; i++) if (Fig.LIB[i].id === id) return Fig.LIB[i]; return null; }
  function set(id, o) { var e = byId(id); if (e) for (var k in o) e[k] = o[k]; }
  function st(p, d, lin) { return { p: p, d: d, lin: lin }; }
  function handAt(p) { var s = Fig.solve(p); return (s.arms[1] || s.arms[0]).e.slice(); }
  function withP(p, P) { var r = {}, k; for (k in p) r[k] = p[k]; r.P = P; return r; }
  var DOWN = { r: [3, 54], s: -1 };

  // Sentadilla: brazos abajo arriba y al frente al bajar
  var SQ0 = F({ A: DOWN }), SQ1 = { hip: [-26, -50], b: 142, L: { t: [0, -4], s: 1 }, A: { r: [50, 4], s: -1 } };
  set('sentadilla-al-aire', { f: [SQ0, SQ1], m: [st(SQ0, 0.3), st(SQ0, 0.85), st(SQ1, 0.15), st(SQ1, 0.7)] });

  // Burpee completo
  var BP0 = F({ A: DOWN });
  var BP1 = { hip: [-20, -30], b: 115, L: { t: [0, -4], s: 1 }, A: { t: [36, -3], s: -1 } };
  var BP2 = { hip: [-14, -37], b: 110, L: { t: [-96, -12], s: -1 }, ft: -25, A: { t: [36, -3], s: -1 } };
  var BP3 = { hip: [-12, -18], b: 95, L: { t: [-96, -12], s: -1 }, ft: -25, A: { t: [36, -3], s: -1 } };
  var BP4 = { hip: [0, -108], b: 180, L: { t: [0, -24], s: 1 }, ft: 55, A: { r: [3, -53], s: -1 } };
  var BPJ = { hip: [-18, -38], b: 116, L: { t: [-60, -34], s: 1 }, ft: 30, A: { t: [36, -3], s: -1 } };
  set('burpee', { f: [BP0, BP1, BP3, BP4], lab: ['De pie', 'Manos al suelo', 'Pecho al suelo', 'Salto'], ti: 2,
    ik: ['L', 'L2'], m: [st(BP0, 0.25), st(BP0, 0.4), st(BP1, 0.14), st(BPJ, 0.14), st(BP2, 0.32), st(BP3, 0.12), st(BP3, 0.32), st(BP2, 0.14), st(BPJ, 0.14), st(BP1, 0.32), st(BP4, 0.32)] });

  set('flexion', { md: 0.6 });
  set('dominada', { m: [{ i: 0, d: 0.3 }, { i: 0, d: 0.65 }, { i: 1, d: 0.25 }, { i: 1, d: 0.8 }] });
  set('toes-to-bar', { md: 0.6 });
  set('abdominal', { md: 0.75 });
  var MC1 = { hip: [-19.8, -46], b: 104, A: { r: [0, 54], s: -1 }, L: { t: [8, -14], s: 1 }, ft: 60, L2: { t: [-96, -16], s: -1 }, ft2: -25 };
  var MC2 = { hip: [-19.8, -46], b: 104, A: { r: [0, 54], s: -1 }, L2: { t: [8, -14], s: 1 }, ft2: 60, L: { t: [-96, -16], s: -1 }, ft: -25 };
  var MCa = { hip: [-19.8, -48], b: 104, A: { r: [0, 54], s: -1 }, L: { a: [35, 255] }, ft: 20, L2: { a: [5, 245] }, ft2: 20 };
  var MCb = { hip: [-19.8, -48], b: 104, A: { r: [0, 54], s: -1 }, L: { a: [5, 245] }, ft: 20, L2: { a: [35, 255] }, ft2: 20 };
  set('escaladores', { f: [MC1, MC2], loop: true, m: [st(MC1, 0.14), st(MCa, 0.14), st(MC2, 0.14), st(MCb, 0.14)] });

  // Zancada: paso adelante, bajar y volver
  var ZP0 = { hip: [-44, -88], b: 180, L: { t: [-42, -4], s: 1 }, L2: { t: [-46, -4], s: 1 }, A: DOWN };
  var ZP1 = { hip: [-24, -86], b: 180, L: { t: [-6, -36], s: 1 }, ft: 80, L2: { t: [-46, -4], s: 1 }, A: DOWN };
  var ZP2 = { hip: [-6, -60], b: 182, L: { t: [36, -4], s: 1 }, L2: { t: [-52, -14], s: 1 }, ft2: 40, A: DOWN };
  set('zancada', { f: [ZP0, ZP2], m: [st(ZP0, 0.3), st(ZP0, 0.35), st(ZP1, 0.4), st(ZP2, 0.2), st(ZP2, 0.4), st(ZP1, 0.35)] });

  // Salto al cajón: preparación, vuelo, aterrizaje, de pie y bajada
  var BJ0 = { hip: [-4, -88], b: 180, L: { t: [-2, -4], s: 1 }, L2: { t: [2, -4], s: 1 }, A: DOWN, P: [BOX] };
  var BJ1 = { hip: [-24, -58], b: 138, L: { t: [-2, -4], s: 1 }, L2: { t: [2, -4], s: 1 }, A: { r: [-32, 30], s: -1 }, P: [BOX] };
  var BJ2 = { hip: [30, -132], b: 160, L: { t: [50, -82], s: 1 }, ft: 80, L2: { t: [46, -84], s: 1 }, ft2: 80, A: { r: [34, -22], s: -1 }, P: [BOX] };
  var BJ3 = { hip: [60, -94], b: 145, L: { t: [80, -54], s: 1 }, L2: { t: [76, -54], s: 1 }, A: { r: [40, 12], s: -1 }, P: [BOX] };
  var BJ4 = { hip: [78, -138.5], b: 180, L: { t: [80, -54], s: 1 }, L2: { t: [76, -54], s: 1 }, A: { r: [3, 52], s: -1 }, P: [BOX] };
  var BJ5 = { hip: [42, -88], b: 176, L: { t: [80, -54], s: 1 }, L2: { t: [24, -4], s: 1 }, A: { r: [3, 52], s: -1 }, P: [BOX] };
  set('salto-al-cajon', { f: [BJ1, BJ2, BJ4], lab: ['Preparación', 'Salto', 'Arriba del cajón'], ti: 2,
    m: [st(BJ0, 0.3), st(BJ0, 0.45), st(BJ1, 0.22), st(BJ2, 0.25), st(BJ3, 0.2), st(BJ3, 0.4), st(BJ4, 0.35), st(BJ4, 0.5), st(BJ5, 0.5)] });

  // Comba: la cuerda da la vuelta completa y pasa bajo los pies en el salto
  function rope(ph) { return [{ k: 'rope2', at: 'hand', ph: ph }]; }
  var JG = { hip: [0, -94], b: 180, L: { t: [0, -6], s: 1 }, A: { r: [26, 34], s: -1 } };
  var JA = { hip: [0, -106], b: 180, L: { t: [0, -19], s: 1 }, ft: 65, A: { r: [26, 34], s: -1 } };
  set('comba', { f: [withP(JA, rope(180)), withP(JG, rope(20))], lab: ['Salto', 'Comba arriba'], ti: 0, loop: true,
    m: [st(withP(JG, rope(0)), 0.3, true), st(withP(JA, rope(180)), 0.3, true), st(withP(JG, rope(360)), 0)] });

  // Correr: apoyo y paso de cada pierna, brazos contrarios
  var RC1 = { hip: [0, -86], b: 170, L: { t: [24, -4], s: 1 }, ft: 90, L2: { t: [-36, -30], s: 1 }, ft2: 225, A: { a: [-38, 50] }, A2: { a: [38, 125] } };
  var RP1 = { hip: [0, -91], b: 172, L: { t: [-2, -5], s: 1 }, ft: 90, L2: { t: [-8, -52], s: 1 }, ft2: 170, A: { a: [0, 90] }, A2: { a: [0, 90] } };
  var RC2 = { hip: [0, -86], b: 170, L2: { t: [24, -4], s: 1 }, ft2: 90, L: { t: [-36, -30], s: 1 }, ft: 225, A2: { a: [-38, 50] }, A: { a: [38, 125] } };
  var RP2 = { hip: [0, -91], b: 172, L2: { t: [-2, -5], s: 1 }, ft2: 90, L: { t: [-8, -52], s: 1 }, ft: 170, A: { a: [0, 90] }, A2: { a: [0, 90] } };
  set('correr', { f: [RC1, RC2], ti: 0, loop: true, m: [st(RC1, 0.19), st(RP1, 0.19), st(RC2, 0.19), st(RP2, 0.19)] });

  // Remo: piernas, cuerpo atrás, brazos; y vuelta
  var ERG = { k: 'erg' };
  var RW0 = { hip: [22, -22], b: 150, L: { t: [66, -40], s: 1 }, A: { t: [96, -62], s: -1 }, P: [ERG] };
  var RW1 = { hip: [-4, -22], b: 160, L: { t: [66, -40], s: 1 }, A: { t: [64, -60], s: -1 }, P: [ERG] };
  var RW2 = { hip: [-16, -22], b: 205, L: { t: [66, -40], s: 1 }, A: { t: [-12, -50], s: -1 }, P: [ERG] };
  var RW3 = { hip: [-16, -22], b: 165, L: { t: [66, -40], s: 1 }, A: { t: [52, -62], s: -1 }, P: [ERG] };
  set('remo', { f: [RW0, RW2], m: [st(RW0, 0.42), st(RW1, 0.3), st(RW2, 0.2), st(RW2, 0.3), st(RW3, 0.55)] });

  set('peso-muerto', { m: [{ i: 0, d: 0.3 }, { i: 0, d: 0.8 }, { i: 1, d: 0.35 }, { i: 1, d: 0.9 }] });
  set('sentadilla-trasera', { md: 0.8 });
  set('sentadilla-frontal', { md: 0.8 });
  set('sentadilla-overhead', { md: 0.85 });
  set('goblet-squat', { md: 0.8 });
  set('press-estricto', { md: 0.6 });
  set('press-de-banca', { md: 0.7 });
  set('remo-con-barra', { md: 0.55 });
  var GK = [KB(0)], GA = { r: [2, 54], s: -1 };
  var G1 = { hip: [0, -86], b: 180, L: { t: [16, -4], s: 1 }, L2: { t: [-16, -4], s: 1 }, A: GA, P: GK };
  var G2 = { hip: [0, -89], b: 180, L: { t: [0, -4], s: 1 }, L2: { t: [4, -24], s: 1 }, ft2: 100, A: GA, P: GK };
  var G3 = { hip: [0, -86], b: 180, L2: { t: [16, -4], s: 1 }, L: { t: [-16, -4], s: 1 }, A: GA, P: GK };
  var G4 = { hip: [0, -89], b: 180, L2: { t: [0, -4], s: 1 }, L: { t: [4, -24], s: 1 }, ft: 100, A: GA, P: GK };
  set('paseo-del-granjero', { f: [G1, G3], ik: ['L', 'L2'], md: 0.26, m: [G1, G2, G3, G4].map(function (p) { return st(p, 0.26); }) });

  // Push press: flexión corta, impulso y bloqueo arriba
  var PP0 = F({ A: RACK, P: [bar(16)] });
  var PP1 = { hip: [0, -76], b: 180, L: { t: [0, -4], s: 1 }, A: RACK, P: [bar(16)] };
  var PP2 = { hip: [0, -92], b: 180, L: { t: [0, -10], s: 1 }, ft: 60, A: { r: [6, -34], s: -1 }, P: [bar(17)] };
  var PP3 = F({ A: { r: [3, -53], s: -1 }, P: [bar(18)] });
  set('push-press', { m: [st(PP0, 0.3), st(PP0, 0.3), st(PP1, 0.18), st(PP2, 0.22), st(PP3, 0.35), st(PP3, 0.6)] });

  // Thruster: bajar con la barra al pecho y subir llevándola arriba
  var TH1 = { hip: [-10, -72], b: 172, L: { t: [0, -4], s: 1 }, A: RACK, P: [bar(16)] };
  var TH2 = F({ A: { r: [3, -53], s: -1 }, P: [bar(18)] });
  var TH3 = F({ A: RACK, P: [bar(16)] });
  set('thruster', { m: [st(TH2, 0.3), st(TH2, 0.5), st(TH3, 0.55), st(FRONTSQ, 0.12), st(FRONTSQ, 0.3), st(TH1, 0.3)] });

  // Clean y snatch: salida, rodilla, extensión, recepción, de pie y bajar la barra
  var SETUP = { hip: [-40, -62], b: 105.7, L: { t: [0, -4], s: 1 }, A: { t: [8, -21], s: -1 }, P: [bar(21)] };
  var KNEE = { hip: [-30, -76], b: 128, L: { t: [0, -4], s: 1 }, A: { a: [4, 4] }, P: [bar(21)] };
  var EXT0 = { hip: [2, -94], b: 188, L: { t: [0, -12], s: 1 }, ft: 55, A: { a: [8, 8] }, P: [bar(20)] };
  var CEXT = { hip: [-2, -92], b: 180, L: { t: [0, -8], s: 1 }, ft: 60, A: { r: [14, 28], s: 1 }, P: [bar(20)] };
  var SEXT = { hip: [-2, -92], b: 180, L: { t: [0, -8], s: 1 }, ft: 60, A: { r: [16, 34], s: 1 }, P: [bar(20)] };
  var RACKST = F({ A: RACK, P: [bar(16)] });
  var OHST = F({ A: { r: [2, -53], s: -1 }, P: [bar(18)] });
  set('clean', { m: [st(SETUP, 0.35), st(SETUP, 0.45), st(KNEE, 0.25), st(EXT0, 0.14), st(CEXT, 0.14), st(FRONTSQ, 0.2), st(FRONTSQ, 0.55), st(RACKST, 0.4), st(RACKST, 0.9)] });
  set('snatch', { m: [st(SETUP, 0.35), st(SETUP, 0.45), st(KNEE, 0.25), st(EXT0, 0.14), st(SEXT, 0.16), st(OHSQ, 0.2), st(OHSQ, 0.6), st(OHST, 0.4), st(OHST, 1.0)] });

  set('kettlebell-swing', { m: [{ i: 0, d: 0.45 }, { i: 1, d: 0.18 }, { i: 1, d: 0.5 }] });

  // Wall ball: sentadilla, lanzamiento a la marca y recepción
  function ball(w) { return { k: 'ball', at: 'hand', abs: [96, -206], w: w, r: 13 }; }
  var W_SQ = { hip: [-22, -48], b: 162, L: { t: [0, -4], s: 1 }, A: { r: [14, 18], s: -1 } };
  var W_UP = { hip: [-8, -76], b: 172, L: { t: [0, -4], s: 1 }, A: { r: [14, 18], s: -1 } };
  var W_REL = { hip: [0, -92], b: 180, L: { t: [0, -10], s: 1 }, ft: 60, A: { r: [26, -48], s: -1 } };
  var W_TOP = { hip: [0, -88], b: 180, L: { t: [0, -4], s: 1 }, A: { r: [24, -44], s: -1 } };
  var W_CAT = { hip: [0, -88], b: 180, L: { t: [0, -4], s: 1 }, A: { r: [22, -40], s: -1 } };
  var WSQ = withP(W_SQ, [WALL, ball(0)]), WUP = withP(W_UP, [WALL, ball(0)]);
  var WREL = withP(W_REL, [WALL, ball(0)]), WTOP = withP(W_TOP, [WALL, ball(1)]);
  var WCAT = withP(W_CAT, [WALL, ball(0)]);
  set('wall-ball', { f: [WSQ, WTOP], m: [st(WSQ, 0.15), st(WSQ, 0.35), st(WUP, 0.2), st(WREL, 0.38), st(WTOP, 0.38), st(WCAT, 0.45)] });

  // Slam ball: arriba, golpe, el balón bota en el suelo y se recoge
  function sball(w) { return { k: 'ball', at: 'hand', abs: [36, -14], w: w, r: 14 }; }
  var S_OVH = { hip: [0, -90], b: 182, L: { t: [0, -8], s: 1 }, ft: 65, A: { r: [4, -52], s: -1 } };
  var S_SLAM = { hip: [-24, -56], b: 110, L: { t: [0, -4], s: 1 }, A: { r: [20, 50], s: -1 } };
  var S_PICK = { hip: [-22, -38], b: 125, L: { t: [0, -4], s: 1 }, A: { t: [32, -18], s: -1 } };
  var S_LIFT = F({ A: { r: [16, 20], s: -1 } });
  var SOVH = withP(S_OVH, [sball(0)]), SSLAM = withP(S_SLAM, [sball(0)]);
  var SFLOOR = withP(S_SLAM, [sball(1)]), SPICK = withP(S_PICK, [sball(1)]), SLIFT = withP(S_LIFT, [sball(0)]);
  set('slam-ball', { f: [SOVH, SFLOOR], lab: ['Arriba', 'Golpe al suelo'],
    m: [st(SOVH, 0.25), st(SOVH, 0.3), st(SSLAM, 0.12), st(SFLOOR, 0.25), st(SFLOOR, 0.3), st(SPICK, 0.45), st(SLIFT, 0.35)] });

  /* ---------- Nombres en inglés (los nombres en español siguen valiendo para buscar) ---------- */
  var EN = {
    'sentadilla-al-aire': 'Air Squat', 'burpee': 'Burpee', 'flexion': 'Push-up', 'dominada': 'Pull-up', 'toes-to-bar': 'Toes to Bar',
    'abdominal': 'Sit-up', 'plancha': 'Plank', 'escaladores': 'Mountain Climbers', 'zancada': 'Lunge', 'salto-al-cajon': 'Box Jump',
    'comba': 'Jump Rope', 'correr': 'Run', 'remo': 'Row', 'peso-muerto': 'Deadlift', 'sentadilla-trasera': 'Back Squat',
    'sentadilla-frontal': 'Front Squat', 'sentadilla-overhead': 'Overhead Squat', 'press-estricto': 'Strict Press', 'push-press': 'Push Press',
    'thruster': 'Thruster', 'clean': 'Clean', 'snatch': 'Snatch', 'press-de-banca': 'Bench Press', 'remo-con-barra': 'Barbell Row',
    'kettlebell-swing': 'Kettlebell Swing', 'goblet-squat': 'Goblet Squat', 'wall-ball': 'Wall Ball', 'paseo-del-granjero': "Farmer's Carry", 'slam-ball': 'Slam Ball'
  };
  Fig.LIB.forEach(function (e) {
    var en = EN[e.id]; if (!en) return;
    var old = e.n, extra = [old, old.replace(/\s*\([^)]*\)\s*/g, ' ').trim()];
    var m = /\(([^)]*)\)/.exec(old); if (m) extra.push(m[1]);
    var key = function (s) { return String(s).toLowerCase().replace(/[^a-z]/g, ''); };
    e.alias = extra.concat(e.alias || []).filter(function (a, i, arr) { return a && key(a) !== key(en) && arr.indexOf(a) === i; });
    e.n = en;
  });
  set('thruster', { lab: ['Front squat', 'Barra arriba'] });
  set('wall-ball', { lab: ['Squat', 'Lanzamiento'] });

  /* ---------- Más ejercicios: kettlebell, Hyrox, calistenia, gymnastics, weightlifting, mancuernas ---------- */
  function addEx(o) { o.alias = o.alias || []; Fig.LIB.push(o); return o; }
  function S2(p, d, lin) { return { p: p, d: d, lin: lin }; }
  function cp(o, extra) { var r = {}, k; for (k in o) r[k] = o[k]; for (k in extra) r[k] = extra[k]; return r; }
  var RACKKB = { r: [14, 10], s: -1 }, UP = { r: [3, -54], s: -1 }, HANGA = { a: [4, 4] };
  var DB = function () { return { k: 'db', at: 'hand', r: 8 }; };
  var RINGS = function () { return { k: 'rings', at: 'hand', x: 8, top: -300 }; };
  var SW0 = { hip: [-36, -76], b: 125, L: { t: [0, -4], s: 1 }, A: { t: [-6, -62], s: -1 } };

  // ===== Kettlebell =====
  var AKS1 = F({ hip: [-2, -89.5], A: UP, P: [KB(-160)] });
  addEx({ id: 'american-kb-swing', n: 'American Kettlebell Swing', cat: 'kb', alias: ['swing americano', 'american swing', 'swing por encima de la cabeza', 'kb swing americano'],
    lab: ['Entre las piernas', 'Arriba'], tip: 'Como el swing, pero la pesa sube hasta quedar sobre la cabeza con los brazos estirados. El impulso sale de la cadera.',
    f: [cp(SW0, { P: [KB(0)] }), AKS1], m: [{ i: 0, d: 0.5 }, { i: 1, d: 0.2 }, { i: 1, d: 0.55 }] });

  var KSN1 = { hip: [-4, -88], b: 182, L: { t: [0, -4], s: 1 }, A: { r: [20, -22], s: 1 }, P: [KB(-110)] };
  var KSN2 = F({ A: UP, P: [KB(-160)] });
  addEx({ id: 'kb-snatch', n: 'Kettlebell Snatch', cat: 'kb', alias: ['arrancada con pesa rusa', 'snatch con kettlebell', 'kb snatch'],
    lab: ['Entre las piernas', 'Arriba'], tip: 'Con un brazo, balancea la pesa entre las piernas y súbela en un solo movimiento hasta bloquearla sobre la cabeza, pegada al cuerpo para que no golpee el antebrazo.',
    f: [cp(SW0, { P: [KB(0)] }), KSN2], ti: 1, m: [S2(cp(SW0, { P: [KB(0)] }), 0.45), S2(KSN1, 0.18), S2(KSN2, 0.3), S2(KSN2, 0.45), S2(KSN1, 0.25)] });

  var KCL1 = F({ A: RACKKB, P: [KB(-60)] });
  addEx({ id: 'kb-clean', n: 'Kettlebell Clean', cat: 'kb', alias: ['cargada con pesa rusa', 'clean con kettlebell', 'kb clean'],
    lab: ['Entre las piernas', 'Posición de rack'], tip: 'Balancea la pesa entre las piernas y llévala a la altura del pecho, con el codo pegado al cuerpo y la pesa apoyada en el antebrazo.',
    f: [cp(SW0, { P: [KB(0)] }), KCL1], m: [{ i: 0, d: 0.45 }, { i: 1, d: 0.25 }, { i: 1, d: 0.5 }] });

  addEx({ id: 'kb-press', n: 'Kettlebell Press', cat: 'kb', alias: ['press con pesa rusa', 'press militar con kettlebell', 'kb press'],
    lab: ['Rack', 'Arriba'], tip: 'Desde el rack, empuja la pesa por encima de la cabeza hasta estirar el brazo, sin arquear la espalda ni ayudarte con las piernas.',
    f: [KCL1, F({ A: UP, P: [KB(-160)] })], md: 0.6 });

  // Turkish get-up: tumbado, codo, mano, puente, rodilla, de pie… y vuelta
  var TGA = { r: [0, -54], s: -1 }, TKB = [KB(-160)];
  var TG0 = { hip: [-10, -8], b: 270, L: { t: [24, -4], s: 1 }, L2: { t: [74, -6], s: 1 }, A: TGA, A2: { t: [-24, -3], s: 1 }, P: TKB };
  var TG1 = { hip: [-10, -8], b: 240, L: { t: [24, -4], s: 1 }, L2: { t: [74, -6], s: 1 }, A: TGA, A2: { t: [-74, -3], s: -1 }, P: TKB };
  var TG2 = { hip: [-10, -8], b: 205, L: { t: [24, -4], s: 1 }, L2: { t: [74, -6], s: 1 }, A: TGA, A2: { t: [-58, -3], s: -1 }, P: TKB };
  var TG3 = { hip: [-7, -38], b: 247, L: { t: [28, -4], s: 1 }, L2: { t: [70, -6], s: 1 }, A: TGA, A2: { t: [-60, -3], s: -1 }, P: TKB };
  var TG4 = { hip: [-8, -58], b: 180, L: { t: [24, -4], s: 1 }, L2: { a: [-22, 267] }, A: TGA, A2: { r: [2, 54], s: -1 }, P: TKB };
  var TG5 = F({ L: { t: [2, -4], s: 1 }, L2: { t: [-2, -4], s: 1 }, A: TGA, A2: { r: [2, 54], s: -1 }, P: TKB });
  addEx({ id: 'turkish-get-up', n: 'Turkish Get-up', cat: 'kb', alias: ['levantamiento turco', 'get up turco', 'tgu'],
    lab: ['Tumbado', 'Sobre la mano', 'Puente', 'De rodillas', 'De pie'], ti: 2, ik: ['L2', 'A2'],
    tip: 'Con la pesa arriba y el brazo siempre estirado: apoya el codo, luego la mano, sube la cadera, pasa la pierna atrás hasta quedar de rodillas y ponte de pie. Después vuelve al suelo en orden inverso.',
    f: [TG0, TG2, TG3, TG4, TG5],
    m: [S2(TG0, 0.3), S2(TG0, 0.55), S2(TG1, 0.45), S2(TG2, 0.55), S2(TG3, 0.7), S2(TG4, 0.6), S2(TG5, 0.4), S2(TG5, 0.6), S2(TG4, 0.7), S2(TG3, 0.55), S2(TG2, 0.45), S2(TG1, 0.55)] });

  addEx({ id: 'kb-deadlift', n: 'Kettlebell Deadlift', cat: 'kb', alias: ['peso muerto con pesa rusa', 'peso muerto con kettlebell', 'kb deadlift'],
    lab: ['Abajo', 'Arriba'], tip: 'La pesa entre los pies. Baja con la espalda recta llevando la cadera atrás, agárrala con las dos manos y sube estirando cadera y rodillas.',
    f: [{ hip: [-36, -60], b: 118, L: { t: [0, -4], s: 1 }, A: { t: [6, -32], s: -1 }, P: [KB(0)] }, F({ hip: [-3, -89], A: { r: [6, 52], s: -1 }, P: [KB(0)] })],
    m: [{ i: 0, d: 0.3 }, { i: 0, d: 0.7 }, { i: 1, d: 0.3 }, { i: 1, d: 0.8 }] });

  var KTH0 = { hip: [-24, -46], b: 162, L: { t: [0, -4], s: 1 }, A: RACKKB, P: [KB(-60)] }, KTH2 = F({ A: UP, P: [KB(-160)] });
  addEx({ id: 'kb-thruster', n: 'Kettlebell Thruster', cat: 'kb', alias: ['thruster con pesa rusa', 'thruster con kettlebell', 'kb thruster'],
    lab: ['Sentadilla', 'Arriba'], tip: 'Pesas en el rack, sentadilla profunda y al subir empuja las pesas sobre la cabeza en un solo movimiento.',
    f: [KTH0, KTH2], m: [S2(KTH2, 0.3), S2(KTH2, 0.5), S2(F({ A: RACKKB, P: [KB(-60)] }), 0.55), S2(KTH0, 0.12), S2(KTH0, 0.6)] });

  var KL = function (p) { return cp(p, { A: RACKKB, P: [KB(-60)] }); };
  addEx({ id: 'kb-front-rack-lunge', n: 'Kettlebell Front Rack Lunge', cat: 'kb', alias: ['zancada con pesa rusa', 'zancada con kettlebell', 'kb lunge'],
    lab: ['De pie', 'Abajo'], tip: 'Con la pesa en el rack, da un paso largo y baja hasta que la rodilla de atrás casi toque el suelo. Torso recto y codo pegado.',
    f: [KL(ZP0), KL(ZP2)], m: [S2(KL(ZP0), 0.3), S2(KL(ZP0), 0.35), S2(KL(ZP1), 0.4), S2(KL(ZP2), 0.2), S2(KL(ZP2), 0.4), S2(KL(ZP1), 0.35)] });

  var SD0 = { hip: [-30, -62], b: 125, L: { t: [0, -4], s: 1 }, A: { a: [4, 4] }, P: [KB(0)] };
  var SD1 = { hip: [-2, -92], b: 182, L: { t: [0, -9], s: 1 }, ft: 60, A: { r: [16, 26], s: 1 }, P: [KB(0)] };
  addEx({ id: 'sumo-deadlift-high-pull', n: 'Sumo Deadlift High Pull', cat: 'kb', also: ['wl'], alias: ['sdhp', 'peso muerto sumo con jalón', 'tirón alto sumo'],
    lab: ['Abajo', 'Tirón alto'], tip: 'Pies abiertos, sube la pesa o la barra con las piernas y, al estirar la cadera, tira con los codos altos hasta la barbilla.',
    f: [SD0, SD1], m: [S2(SD0, 0.25), S2(SD0, 0.45), S2(SD1, 0.25), S2(SD1, 0.55)] });

  // ===== Hyrox =====
  var SK0 = { hip: [0, -88], b: 180, L: { t: [0, -4], s: 1 }, A: { r: [16, -50], s: -1 }, P: [{ k: 'ski', at: 'hand', x: 44 }] };
  var SK1 = { hip: [-14, -76], b: 140, L: { t: [0, -4], s: 1 }, A: { t: [12, -64], s: -1 }, P: [{ k: 'ski', at: 'hand', x: 44 }] };
  addEx({ id: 'skierg', n: 'SkiErg', cat: 'hyx', also: ['car'], alias: ['ski erg', 'ski', 'esquí', 'máquina de esquí'],
    lab: ['Brazos arriba', 'Tirón abajo'], tip: 'Tira de las dos asas hacia abajo a la vez, como con bastones de esquí, flexionando cadera y rodillas. En HYROX es la primera estación: 1000 m.',
    f: [SK0, SK1], m: [S2(SK0, 0.12), S2(SK0, 0.42), S2(SK1, 0.55)] });

  var SLD = [{ k: 'sled', x: 30 }];
  function spP(a, b2, la, lb) { var o = { hip: [-42, -64], b: 126, A: { t: [26, -96], s: -1 }, P: SLD }; o.L = { t: a, s: 1 }; o.ft = la; o.L2 = { t: b2, s: 1 }; o.ft2 = lb; return o; }
  var SP1 = spP([-8, -6], [-88, -12], 90, -15), SPa = spP([-50, -6], [-46, -36], 90, 60), SP2 = spP([-88, -12], [-8, -6], -15, 90), SPb = spP([-46, -36], [-50, -6], 60, 90);
  addEx({ id: 'sled-push', n: 'Sled Push', cat: 'hyx', alias: ['empuje de trineo', 'trineo empuje', 'empujar trineo'],
    lab: ['Paso A', 'Paso B'], ti: 0, loop: true, tip: 'Brazos firmes en los postes, cuerpo inclinado y pasos cortos y continuos empujando con las piernas. En HYROX: 50 m.',
    ik: ['L', 'L2'], f: [SP1, SP2], m: [S2(SP1, 0.2), S2(SPa, 0.2), S2(SP2, 0.2), S2(SPb, 0.2)] });

  var SLR = function () { return [{ k: 'sledr', at: 'hand', x: 150 }]; };
  var SR1 = { hip: [-10, -82], b: 194, L: { t: [18, -4], s: 1 }, L2: { t: [-30, -4], s: 1 }, A: { t: [44, -96], s: -1 }, A2: { t: [8, -112], s: -1 }, P: SLR() };
  var SR2 = { hip: [-10, -82], b: 194, L: { t: [18, -4], s: 1 }, L2: { t: [-30, -4], s: 1 }, A: { t: [8, -112], s: -1 }, A2: { t: [44, -96], s: -1 }, P: SLR() };
  addEx({ id: 'sled-pull', n: 'Sled Pull', cat: 'hyx', alias: ['arrastre de trineo', 'tirar del trineo', 'trineo con cuerda'],
    lab: ['Mano A', 'Mano B'], loop: true, tip: 'Echa el cuerpo atrás con las piernas firmes y tira de la cuerda mano sobre mano hasta traer el trineo. En HYROX: 50 m.',
    f: [SR1, SR2], md: 0.4 });

  var BBJ_AIR = { hip: [40, -108], b: 160, L: { t: [56, -50], s: 1 }, ft: 80, A: { r: [36, -20], s: -1 } };
  var BBJ_LAND = { hip: [52, -50], b: 140, L: { t: [76, -4], s: 1 }, A: { r: [40, 4], s: -1 } };
  addEx({ id: 'burpee-broad-jump', n: 'Burpee Broad Jump', cat: 'hyx', alias: ['burpee con salto largo', 'burpee salto horizontal', 'bbj'],
    lab: ['Pecho al suelo', 'Salto largo', 'Aterrizaje'], ti: 1, ik: ['L', 'L2'],
    tip: 'Haz un burpee con el pecho al suelo y, al levantarte, salta hacia delante lo más lejos que puedas con los dos pies. En HYROX: 80 m.',
    f: [BP3, BBJ_AIR, BBJ_LAND],
    m: [S2(BP3, 0.25), S2(BP2, 0.14), S2(BPJ, 0.14), S2(BP1, 0.3), S2(BBJ_AIR, 0.3), S2(BBJ_LAND, 0.35), S2(BBJ_LAND, 0)] });

  var SB = function (p) { return cp(p, { A: { r: [10, -2], s: 1 }, P: [{ k: 'sbag', at: 'sh', o: [-2, -6] }] }); };
  addEx({ id: 'sandbag-lunge', n: 'Sandbag Lunges', cat: 'hyx', alias: ['zancadas con saco', 'zancada con saco', 'sandbag lunge', 'zancadas con sandbag'],
    lab: ['De pie', 'Abajo'], tip: 'Saco sobre los hombros, zancadas caminando: la rodilla de atrás roza el suelo y te levantas con la pierna de delante. En HYROX: 100 m.',
    f: [SB(ZP0), SB(ZP2)], m: [S2(SB(ZP0), 0.3), S2(SB(ZP0), 0.35), S2(SB(ZP1), 0.4), S2(SB(ZP2), 0.2), S2(SB(ZP2), 0.4), S2(SB(ZP1), 0.35)] });

  // Air bike: pedales en círculo y brazos alternos
  function bikeP(ang, arm) {
    var cx = 18, cy = -30, R = 15, a = ang * Math.PI / 180, b2 = a + Math.PI;
    return { hip: [-12, -74], b: 168, L: { t: [cx + R * Math.sin(a), cy + R * Math.cos(a)], s: 1 }, ft: 95, L2: { t: [cx + R * Math.sin(b2), cy + R * Math.cos(b2)], s: 1 }, ft2: 95,
      A: { t: arm ? [44, -104] : [34, -98], s: -1 }, A2: { t: arm ? [34, -98] : [44, -104], s: -1 }, P: [{ k: 'bike' }] };
  }
  addEx({ id: 'air-bike', n: 'Air Bike', cat: 'car', alias: ['assault bike', 'echo bike', 'bici de aire', 'bicicleta de aire', 'bike'],
    lab: ['Pedalada', 'Media vuelta'], loop: true, ik: ['L', 'L2'], tip: 'Pedalea y empuja y tira de los brazos a la vez. Cuanto más fuerte vas, más resistencia hace el ventilador.',
    f: [bikeP(0, 1), bikeP(180, 0)], m: [0, 90, 180, 270].map(function (g, i) { return S2(bikeP(g, i < 2 ? 1 : 0), 0.16); }) });

  // ===== Calistenia =====
  var PBARS = { k: 'pbars', x: 8, y: -118 };
  var DIP0 = { hip: [4, -122], b: 176, A: { t: [8, -118], s: -1 }, L: { t: [-18, -48], s: 1 }, P: [PBARS] };
  var DIP1 = { hip: [0, -94], b: 162, A: { t: [8, -118], s: -1 }, L: { t: [-22, -22], s: 1 }, P: [PBARS] };
  addEx({ id: 'dip', n: 'Dip', cat: 'cal', alias: ['fondos', 'fondos en paralelas', 'paralelas', 'dips'],
    lab: ['Arriba', 'Abajo'], tip: 'En las paralelas con los brazos estirados, baja doblando los codos hasta que los hombros queden a la altura de los codos y empuja hasta arriba.',
    f: [DIP0, DIP1], md: 0.6 });

  addEx({ id: 'chin-up', n: 'Chin-up', cat: 'cal', also: ['gym'], alias: ['dominada supina', 'dominada con agarre supino', 'chin up'],
    lab: ['Colgado', 'Barbilla arriba'], tip: 'Como la dominada pero con las palmas hacia ti. Sube hasta pasar la barbilla por encima de la barra y baja con control.',
    f: [{ hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] }, { hip: [4, -144], b: 180, L: { t: [4, -58], s: 1 }, A: { t: [8, -215], s: 1 }, P: [PB] }],
    m: [{ i: 0, d: 0.3 }, { i: 0, d: 0.65 }, { i: 1, d: 0.25 }, { i: 1, d: 0.8 }] });

  var PIS0 = F({ L2: { t: [24, -16], s: 1 }, ft2: 70, A: { r: [48, 2], s: -1 } });
  var PIS1 = { hip: [-26, -30], b: 140, L: { t: [0, -4], s: 1 }, L2: { t: [56, -28], s: 1 }, ft2: 80, A: { r: [50, 0], s: -1 } };
  addEx({ id: 'pistol-squat', n: 'Pistol Squat', cat: 'cal', also: ['gym'], alias: ['sentadilla a una pierna', 'pistol', 'sentadilla pistola'],
    lab: ['De pie', 'Abajo'], tip: 'Sobre una pierna, con la otra estirada al frente, baja hasta el fondo de la sentadilla y vuelve a subir sin apoyar la otra pierna.',
    f: [PIS0, PIS1], m: [S2(PIS0, 0.3), S2(PIS0, 0.95), S2(PIS1, 0.15), S2(PIS1, 0.85)] });

  var LOWBAR = { k: 'pbar', x: 8, y: -80 };
  var IR0 = { hip: [-43.4, -16.5], b: 98.3, L: { t: [-128, -4], s: -1 }, ft: 80, A: { t: [8, -80], s: -1 } };
  var IR1 = { hip: [-51.2, -42.6], b: 116.7, L: { t: [-128, -4], s: -1 }, ft: 80, A: { t: [8, -80], s: -1 } };
  addEx({ id: 'inverted-row', n: 'Inverted Row', cat: 'cal', alias: ['remo australiano', 'remo invertido', 'australian row', 'australian pull-up'],
    lab: ['Abajo', 'Pecho a la barra'], tip: 'Bajo una barra baja, con el cuerpo recto y los talones en el suelo, tira hasta llevar el pecho a la barra y baja con control.',
    f: [cp(IR0, { P: [LOWBAR] }), cp(IR1, { P: [LOWBAR] })], md: 0.6 });

  addEx({ id: 'hanging-leg-raise', n: 'Hanging Leg Raise', cat: 'cal', also: ['gym'], alias: ['elevación de piernas colgado', 'elevaciones de piernas', 'leg raise'],
    lab: ['Colgado', 'Piernas arriba'], tip: 'Colgado de la barra, sube las piernas estiradas hasta la horizontal sin balancearte y bájalas despacio.',
    f: [{ hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] }, { hip: [2, -112], b: 184, L: { t: [86, -112], s: -1 }, ft: 180, A: { t: [8, -215], s: 1 }, P: [PB] }],
    md: 0.75 });

  var PTT = { k: 'pbars', x: 0, y: -24, w: 12 };
  addEx({ id: 'l-sit', n: 'L-sit', cat: 'cal', also: ['gym'], alias: ['l sit', 'escuadra', 'sentado en L'],
    lab: ['Sentado', 'Escuadra'], ti: 1, tip: 'Con las manos en las paralelas o en el suelo, empuja con los brazos estirados, levanta la cadera y mantén las piernas rectas en el aire.',
    f: [{ hip: [0, -10], b: 180, L: { t: [86, -10], s: 1 }, ft: 175, A: { t: [0, -24], s: -1 }, P: [PTT] }, { hip: [0, -31], b: 180, L: { t: [86, -33], s: 1 }, ft: 175, A: { t: [0, -24], s: -1 }, P: [PTT] }],
    m: [{ i: 0, d: 0.3 }, { i: 0, d: 0.5 }, { i: 1, d: 1.4 }, { i: 1, d: 0.5 }] });

  var FL0 = { hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] };
  var FL1 = { hip: [-62, -164], b: 90, hd: 0, L: { t: [-148, -166], s: 1 }, ft: 180, A: { t: [8, -215], s: -1 }, P: [PB] };
  addEx({ id: 'front-lever', n: 'Front Lever', cat: 'cal', alias: ['palanca frontal', 'front lever'],
    lab: ['Colgado', 'Palanca'], ti: 1, tip: 'Colgado con los brazos estirados, lleva el cuerpo recto a la horizontal, boca arriba, bajando los hombros y apretando abdomen y glúteos.',
    f: [FL0, FL1], m: [S2(FL0, 0.3), S2(FL0, 0.8), S2(FL1, 1.2), S2(FL1, 0.8)] });

  addEx({ id: 'pike-push-up', n: 'Pike Push-up', cat: 'cal', alias: ['flexión en pica', 'flexiones en pica', 'pike push up'],
    lab: ['Arriba', 'Abajo'], tip: 'Con la cadera alta formando una V invertida, baja la cabeza hacia el suelo entre las manos doblando los codos y empuja hasta arriba.',
    f: [{ hip: [-16, -84], b: 50, L: { t: [-46, -6], s: -1 }, ft: -40, A: { t: [30, -3], s: 1 } }, { hip: [-14, -78], b: 30, L: { t: [-46, -6], s: -1 }, ft: -40, A: { t: [30, -3], s: 1 } }],
    md: 0.6 });

  var HH0 = { hip: [0, -12], b: 254, L: { t: [85, -26], s: 1 }, ft: 165, A: { a: [262, 262] } };
  addEx({ id: 'hollow-hold', n: 'Hollow Hold', cat: 'cal', also: ['gym'], alias: ['posición hueca', 'hollow', 'hollow body'],
    lab: ['Posición'], tip: 'Tumbado boca arriba, pega la zona lumbar al suelo y levanta hombros, brazos y piernas estiradas. Aguanta la posición.',
    f: [HH0] });

  // ===== Gymnastics =====
  var HSW = { k: 'wall', x: -24, h: 215 };
  var HS0 = { hip: [-10, -110], b: 0, A: { t: [-2, -2], s: 1 }, L: { t: [-14, -196], s: 1 }, ft: 180, P: [HSW] };
  var HS1 = { hip: [-10, -80], b: 0, A: { t: [-2, -2], s: 1 }, L: { t: [-14, -166], s: 1 }, ft: 180, P: [HSW] };
  addEx({ id: 'handstand-push-up', n: 'Handstand Push-up', cat: 'gym', also: ['cal'], alias: ['flexión en pino', 'flexiones en pino', 'hspu', 'pino flexión'],
    lab: ['Arriba', 'Cabeza al suelo'], tip: 'En el pino con los pies apoyados en la pared, baja hasta tocar el suelo con la cabeza y empuja hasta estirar los brazos.',
    f: [HS0, HS1], md: 0.6 });

  function hw(ax, a2x, lift, lift2) {
    return { hip: [0, -110], b: 0, A: { t: [ax, lift ? -16 : -2], s: 1 }, A2: { t: [a2x, lift2 ? -16 : -2], s: 1 }, L: { t: [-10 + ax * 0.3, -195], s: 1 }, ft: 180, L2: { t: [8 + a2x * 0.3, -192], s: 1 }, ft2: 180 };
  }
  addEx({ id: 'handstand-walk', n: 'Handstand Walk', cat: 'gym', alias: ['caminar en pino', 'pino caminando', 'handstand walking'],
    lab: ['Paso A', 'Paso B'], loop: true, ik: ['A', 'A2'], tip: 'En el pino, con el cuerpo firme, avanza dando pasos cortos con las manos y manteniendo la cadera encima de los hombros.',
    f: [hw(12, -12), hw(-12, 12)], m: [S2(hw(12, -12), 0.2), S2(hw(0, 0, false, true), 0.2), S2(hw(-12, 12), 0.2), S2(hw(0, 0, true, false), 0.2)] });

  addEx({ id: 'handstand-hold', n: 'Handstand Hold', cat: 'gym', also: ['cal'], alias: ['pino', 'aguantar el pino', 'handstand'],
    lab: ['Pino'], tip: 'Manos al ancho de hombros, brazos bloqueados y cuerpo en línea recta. Corrige el equilibrio con los dedos de las manos.',
    f: [{ hip: [-2, -110], b: 0, A: { t: [0, -2], s: 1 }, L: { t: [-5, -196], s: 1 }, ft: 180 }, { hip: [2, -110], b: 0, A: { t: [0, -2], s: 1 }, L: { t: [5, -196], s: 1 }, ft: 180 }], md: 0.9 });

  var WWL = { k: 'wall', x: -104, h: 215 };
  var WW0 = { hip: [-14, -37], b: 110, L: { t: [-98, -12], s: -1 }, ft: -25, A: { t: [36, -3], s: -1 }, P: [WWL] };
  var WW1 = { hip: [-66, -86], b: 54, L: { t: [-100, -60], s: 1 }, ft: -90, A: { t: [-20, -3], s: -1 }, P: [WWL] };
  var WW2 = { hip: [-80, -112], b: 8, L: { t: [-96, -196], s: 1 }, ft: 180, A: { t: [-70, -4], s: -1 }, P: [WWL] };
  addEx({ id: 'wall-walk', n: 'Wall Walk', cat: 'gym', alias: ['subir por la pared', 'caminar por la pared', 'wall walks'],
    lab: ['Plancha', 'Subiendo', 'Pecho a la pared'], ti: 1, ik: ['L', 'A'],
    tip: 'Desde plancha con los pies en la pared, sube los pies por la pared mientras acercas las manos hasta quedar en el pino con el pecho mirando a la pared. Baja igual.',
    f: [WW0, WW1, WW2], md: 0.7 });

  var RM0 = { hip: [4, -82], b: 180, A: { t: [8, -190], s: -1 }, L: { t: [-14, -30], s: 1 }, P: [RINGS()] };
  var RM1 = { hip: [-6, -120], b: 160, A: { t: [8, -180], s: -1 }, L: { t: [-10, -66], s: 1 }, P: [RINGS()] };
  var RM2 = { hip: [-14, -152], b: 120, A: { t: [8, -186], s: -1 }, L: { t: [-24, -96], s: 1 }, P: [RINGS()] };
  var RM3 = { hip: [-4, -160], b: 162, A: { t: [8, -188], s: -1 }, L: { t: [-18, -104], s: 1 }, P: [RINGS()] };
  var RM4 = { hip: [4, -196], b: 178, A: { t: [8, -192], s: -1 }, L: { t: [-8, -112], s: 1 }, P: [RINGS()] };
  addEx({ id: 'ring-muscle-up', n: 'Ring Muscle-up', cat: 'gym', also: ['cal'], alias: ['muscle up en anillas', 'muscle-up en anillas', 'muscle up anillas', 'muscle-up'],
    lab: ['Colgado', 'Tirón', 'Transición', 'Arriba'], ti: 2, tip: 'Colgado de las anillas, tira con fuerza llevando las anillas al pecho, pasa el pecho por encima (transición) y termina con un fondo hasta estirar los brazos.',
    f: [RM0, RM1, RM2, RM4], m: [S2(RM0, 0.3), S2(RM0, 0.4), S2(RM1, 0.25), S2(RM2, 0.25), S2(RM3, 0.4), S2(RM4, 0.45), S2(RM4, 0.4), S2(RM3, 0.6)] });

  var BAR2 = { k: 'pbar', x: 8, y: -200 };
  var BM0 = { hip: [8, -92], b: 180, A: { t: [8, -200], s: -1 }, L: { t: [8, -8], s: 1 }, P: [BAR2] };
  var BM1 = { hip: [14, -126], b: 196, A: { t: [8, -200], s: 1 }, L: { t: [32, -50], s: -1 }, P: [BAR2] };
  var BM2 = { hip: [-8, -176], b: 120, A: { t: [8, -200], s: -1 }, L: { t: [-24, -112], s: 1 }, P: [BAR2] };
  var BM3 = { hip: [6, -206], b: 176, A: { t: [8, -200], s: -1 }, L: { t: [-4, -122], s: 1 }, P: [BAR2] };
  addEx({ id: 'bar-muscle-up', n: 'Bar Muscle-up', cat: 'gym', also: ['cal'], alias: ['muscle up en barra', 'muscle-up en barra', 'muscle up barra'],
    lab: ['Colgado', 'Tirón', 'Transición', 'Arriba'], ti: 2, tip: 'Con un balanceo, tira de la barra hacia la cadera, pasa los hombros por encima y termina empujando hasta estirar los brazos sobre la barra.',
    f: [BM0, BM1, BM2, BM3], m: [S2(BM0, 0.3), S2(BM0, 0.4), S2(BM1, 0.3), S2(BM2, 0.25), S2(BM3, 0.45), S2(BM3, 0.4), S2(BM2, 0.4), S2(BM1, 0.35)] });

  var RD0 = { hip: [6, -154], b: 178, A: { t: [8, -150], s: -1 }, L: { t: [-8, -76], s: 1 }, P: [RINGS()] };
  var RD1 = { hip: [0, -124], b: 165, A: { t: [8, -150], s: -1 }, L: { t: [-14, -48], s: 1 }, P: [RINGS()] };
  addEx({ id: 'ring-dip', n: 'Ring Dip', cat: 'gym', alias: ['fondos en anillas', 'fondo en anillas', 'ring dips'],
    lab: ['Arriba', 'Abajo'], tip: 'Sobre las anillas con los brazos estirados y pegados al cuerpo, baja doblando los codos y empuja hasta bloquear arriba sin que se abran las anillas.',
    f: [RD0, RD1], md: 0.6 });

  addEx({ id: 'ring-row', n: 'Ring Row', cat: 'gym', also: ['cal'], alias: ['remo en anillas', 'remo con anillas', 'ring rows'],
    lab: ['Abajo', 'Pecho a las anillas'], tip: 'Agarrado a las anillas con el cuerpo recto y los talones en el suelo, tira hasta llevar las anillas al pecho. Cuanto más horizontal, más difícil.',
    f: [cp(IR0, { P: [RINGS()] }), cp(IR1, { P: [RINGS()] })], md: 0.6 });

  var CR = { k: 'crope', x: 16, top: -300 };
  var RC0 = { hip: [6, -112], b: 180, A: { t: [16, -214], s: -1 }, A2: { t: [16, -184], s: -1 }, L: { t: [14, -84], s: 1 }, ft: 100, P: [CR] };
  var RC1 = { hip: [6, -146], b: 180, A: { t: [16, -184], s: -1 }, A2: { t: [16, -168], s: -1 }, L: { t: [14, -62], s: 1 }, ft: 100, P: [CR] };
  addEx({ id: 'rope-climb', n: 'Rope Climb', cat: 'gym', alias: ['trepa de cuerda', 'subir la cuerda', 'trepar cuerda', 'cuerda de trepa'],
    lab: ['Recoger piernas', 'Estirar piernas'], tip: 'Agarra la cuerda arriba, sube las rodillas y pisa la cuerda entre los pies; estira las piernas para subir y vuelve a agarrar más arriba.',
    f: [RC0, RC1], md: 0.55 });

  addEx({ id: 'chest-to-bar', n: 'Chest-to-Bar Pull-up', cat: 'gym', alias: ['dominada pecho a la barra', 'c2b', 'chest to bar', 'pecho a barra'],
    lab: ['Colgado', 'Pecho a la barra'], tip: 'Como la dominada, pero sube hasta tocar la barra con el pecho, por debajo de las clavículas.',
    f: [{ hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] }, { hip: [4, -152], b: 186, L: { t: [-2, -68], s: 1 }, A: { t: [8, -215], s: 1 }, P: [PB] }],
    m: [{ i: 0, d: 0.25 }, { i: 0, d: 0.5 }, { i: 1, d: 0.2 }, { i: 1, d: 0.6 }] });

  addEx({ id: 'knees-to-elbows', n: 'Knees-to-Elbows', cat: 'gym', alias: ['rodillas a los codos', 'k2e', 'knees to elbows'],
    lab: ['Colgado', 'Rodillas a los codos'], tip: 'Colgado de la barra, sube las rodillas hasta tocar los codos y baja con control.',
    f: [{ hip: [8, -107], b: 180, L: { t: [8, -21], s: 1 }, A: { t: [8, -214], s: -1 }, P: [PB] }, { hip: [-10, -122], b: 192, L: { t: [24, -128], s: 1 }, ft: 30, A: { t: [8, -215], s: 1 }, P: [PB] }],
    md: 0.55 });

  var GHDP = [{ k: 'ghd', x: 0, y: -80 }];
  addEx({ id: 'ghd-sit-up', n: 'GHD Sit-up', cat: 'gym', alias: ['abdominal en ghd', 'ghd', 'sit up en ghd'],
    lab: ['Atrás', 'Arriba'], tip: 'Con los pies sujetos y la cadera en el apoyo, baja el tronco hacia atrás y sube rápido con el abdomen hasta tocar los pies.',
    f: [{ hip: [0, -86], b: 290, L: { t: [64, -110], s: -1 }, ft: 30, A: { a: [290, 290] }, P: GHDP }, { hip: [0, -86], b: 152, L: { t: [64, -110], s: -1 }, ft: 30, A: { t: [62, -122], s: -1 }, P: GHDP }],
    md: 0.6 });

  addEx({ id: 'hollow-rock', n: 'Hollow Rock', cat: 'gym', alias: ['balanceo hueco', 'hollow rocks'],
    lab: ['Hacia atrás', 'Hacia delante'], tip: 'En posición hueca, balancéate adelante y atrás como una mecedora sin perder la forma ni apoyar piernas ni hombros.',
    f: [{ hip: [0, -9], b: 246, L: { t: [84, -36], s: 1 }, ft: 165, A: { a: [254, 254] } }, { hip: [0, -9], b: 262, L: { t: [86, -12], s: 1 }, ft: 175, A: { a: [270, 270] } }],
    md: 0.4 });

  // ===== Weightlifting =====
  var PCATCH = { hip: [-14, -72], b: 170, L: { t: [0, -4], s: 1 }, A: RACK, P: [bar(16)] };
  addEx({ id: 'power-clean', n: 'Power Clean', cat: 'wl', alias: ['cargada de fuerza', 'cargada', 'power clean'],
    lab: ['Salida', 'Extensión', 'Recepción alta'], ti: 2, tip: 'Como la cargada, pero recibes la barra en los hombros en media sentadilla, sin bajar del paralelo.',
    f: [SETUP, CEXT, PCATCH], m: [S2(SETUP, 0.35), S2(SETUP, 0.45), S2(KNEE, 0.25), S2(EXT0, 0.14), S2(CEXT, 0.14), S2(PCATCH, 0.2), S2(PCATCH, 0.4), S2(RACKST, 0.4), S2(RACKST, 0.9)] });

  var HANG = F({ A: { a: [6, 6] }, P: [bar(21)] }), HDIP = { hip: [-16, -82], b: 160, L: { t: [0, -4], s: 1 }, A: { a: [2, 2] }, P: [bar(21)] };
  addEx({ id: 'hang-clean', n: 'Hang Clean', cat: 'wl', alias: ['cargada colgante', 'cargada desde colgado', 'hang power clean'],
    lab: ['Colgado', 'Extensión', 'Recepción'], ti: 2, tip: 'Empiezas de pie con la barra en los muslos: flexiona un poco la cadera, extiende con fuerza y recibe la barra en los hombros.',
    f: [HANG, CEXT, FRONTSQ], m: [S2(HANG, 0.3), S2(HANG, 0.35), S2(HDIP, 0.18), S2(CEXT, 0.15), S2(FRONTSQ, 0.2), S2(FRONTSQ, 0.5), S2(RACKST, 0.4), S2(RACKST, 0.6)] });

  var SJ = { hip: [0, -74], b: 180, L: { t: [34, -4], s: 1 }, L2: { t: [-46, -12], s: 1 }, ft2: 40, A: UP, P: [bar(18)] };
  var JD = cp(PP1, {}), JDR = cp(PP2, {});
  addEx({ id: 'clean-and-jerk', n: 'Clean & Jerk', cat: 'wl', alias: ['dos tiempos', 'cargada y envión', 'clean and jerk', 'c&j'],
    lab: ['Salida', 'Cargada', 'Envión'], ti: 2, tip: 'Primero la cargada a los hombros; luego flexiona un poco, empuja con las piernas y mete el cuerpo bajo la barra en tijera. Junta los pies con la barra arriba.',
    f: [SETUP, FRONTSQ, SJ],
    m: [S2(SETUP, 0.35), S2(SETUP, 0.45), S2(KNEE, 0.25), S2(EXT0, 0.14), S2(CEXT, 0.14), S2(FRONTSQ, 0.2), S2(FRONTSQ, 0.5), S2(RACKST, 0.3), S2(JD, 0.18), S2(JDR, 0.2), S2(SJ, 0.3), S2(SJ, 0.4), S2(OHST, 0.35), S2(OHST, 1.0)] });

  addEx({ id: 'split-jerk', n: 'Split Jerk', cat: 'wl', alias: ['envión en tijera', 'jerk en tijera', 'split jerk'],
    lab: ['Rack', 'Impulso', 'Tijera'], ti: 2, tip: 'Desde el rack, flexiona un poco, impulsa con las piernas y recibe la barra con los brazos bloqueados abriendo las piernas en tijera. Junta los pies.',
    f: [PP0, PP2, SJ], m: [S2(PP0, 0.3), S2(PP0, 0.3), S2(PP1, 0.18), S2(PP2, 0.2), S2(SJ, 0.3), S2(SJ, 0.4), S2(OHST, 0.35), S2(OHST, 0.7)] });

  var PJC = { hip: [-6, -74], b: 176, L: { t: [0, -4], s: 1 }, A: UP, P: [bar(18)] };
  addEx({ id: 'push-jerk', n: 'Push Jerk', cat: 'wl', alias: ['envión de fuerza', 'push jerk'],
    lab: ['Rack', 'Impulso', 'Recepción'], ti: 2, tip: 'Flexiona un poco, impulsa con las piernas y vuelve a flexionar para recibir la barra con los brazos ya bloqueados. Termina de pie.',
    f: [PP0, PP2, PJC], m: [S2(PP0, 0.3), S2(PP0, 0.3), S2(PP1, 0.18), S2(PP2, 0.2), S2(PJC, 0.25), S2(PJC, 0.35), S2(OHST, 0.35), S2(OHST, 0.7)] });

  var PSC = { hip: [-10, -72], b: 165, L: { t: [0, -4], s: 1 }, A: { r: [2, -53], s: -1 }, P: [bar(18)] };
  addEx({ id: 'power-snatch', n: 'Power Snatch', cat: 'wl', alias: ['arrancada de fuerza', 'power snatch'],
    lab: ['Salida', 'Extensión', 'Recepción alta'], ti: 2, tip: 'Como la arrancada, pero recibes la barra sobre la cabeza en media sentadilla, sin bajar del paralelo.',
    f: [SETUP, SEXT, PSC], m: [S2(SETUP, 0.35), S2(SETUP, 0.45), S2(KNEE, 0.25), S2(EXT0, 0.14), S2(SEXT, 0.16), S2(PSC, 0.2), S2(PSC, 0.4), S2(OHST, 0.4), S2(OHST, 1.0)] });

  addEx({ id: 'hang-snatch', n: 'Hang Snatch', cat: 'wl', alias: ['arrancada colgante', 'arrancada desde colgado', 'hang power snatch'],
    lab: ['Colgado', 'Extensión', 'Recepción'], ti: 2, tip: 'De pie con la barra en los muslos y agarre ancho: flexiona un poco, extiende con fuerza y recibe la barra sobre la cabeza en sentadilla.',
    f: [HANG, SEXT, OHSQ], m: [S2(HANG, 0.3), S2(HANG, 0.35), S2(HDIP, 0.18), S2(SEXT, 0.16), S2(OHSQ, 0.2), S2(OHSQ, 0.55), S2(OHST, 0.4), S2(OHST, 0.9)] });

  var SB0 = F({ A: { r: [-8, -2], s: 1 }, P: [bar(20)] }), SB1 = { hip: [0, -78], b: 180, L: { t: [0, -4], s: 1 }, A: { r: [-8, -2], s: 1 }, P: [bar(20)] };
  addEx({ id: 'snatch-balance', n: 'Snatch Balance', cat: 'wl', alias: ['equilibrio de arrancada', 'snatch balance'],
    lab: ['Barra en la espalda', 'Recepción'], ti: 1, tip: 'Con la barra en la espalda y agarre ancho, haz una flexión corta y métete rápido bajo la barra hasta la sentadilla con los brazos bloqueados.',
    f: [SB0, OHSQ], m: [S2(SB0, 0.3), S2(SB0, 0.3), S2(SB1, 0.2), S2(OHSQ, 0.25), S2(OHSQ, 0.5), S2(OHST, 0.4), S2(OHST, 0.9)] });

  addEx({ id: 'clean-pull', n: 'Clean Pull', cat: 'wl', alias: ['tirón de cargada', 'clean pull', 'tirón'],
    lab: ['Salida', 'Extensión'], tip: 'Como el inicio de la cargada: sube la barra con las piernas y extiende la cadera de puntillas encogiendo los hombros, sin flexionar los brazos.',
    f: [SETUP, EXT0], m: [S2(SETUP, 0.3), S2(SETUP, 0.5), S2(KNEE, 0.3), S2(EXT0, 0.3), S2(EXT0, 0.6), S2(KNEE, 0.5)] });

  var RDL0 = F({ A: { a: [6, 6] }, P: [bar(21)] }), RDL1 = { hip: [-34, -82], b: 102, L: { t: [0, -4], s: 1 }, A: { a: [2, 2] }, P: [bar(21)] };
  addEx({ id: 'romanian-deadlift', n: 'Romanian Deadlift', cat: 'bar', alias: ['peso muerto rumano', 'rdl', 'peso muerto piernas semirrígidas'],
    lab: ['Arriba', 'Abajo'], tip: 'De pie con la barra, rodillas un poco flexionadas: lleva la cadera atrás bajando la barra pegada a las piernas hasta media tibia y sube apretando glúteos.',
    f: [RDL0, RDL1], m: [S2(RDL0, 0.3), S2(RDL0, 0.9), S2(RDL1, 0.2), S2(RDL1, 0.8)] });

  // ===== Mancuernas y otros =====
  var DS0 = { hip: [-34, -62], b: 120, L: { t: [0, -4], s: 1 }, A: { t: [10, -14], s: -1 }, P: [DB()] };
  var DS1 = { hip: [-2, -92], b: 182, L: { t: [0, -9], s: 1 }, ft: 60, A: { r: [20, -20], s: 1 }, P: [DB()] };
  var DS2 = F({ A: UP, P: [DB()] });
  addEx({ id: 'dumbbell-snatch', n: 'Dumbbell Snatch', cat: 'pes', alias: ['arrancada con mancuerna', 'snatch con mancuerna', 'db snatch'],
    lab: ['Abajo', 'Arriba'], tip: 'Con una mano, sube la mancuerna desde el suelo hasta encima de la cabeza en un solo movimiento, usando el impulso de la cadera.',
    f: [DS0, DS2], m: [S2(DS0, 0.3), S2(DS0, 0.4), S2(DS1, 0.18), S2(DS2, 0.3), S2(DS2, 0.6), S2(DS1, 0.3)] });

  var DVP = function (p, at) { return cp(p, { P: [DB()] }); };
  var DV_SW = { hip: [-30, -70], b: 125, L: { t: [0, -4], s: 1 }, A: { t: [-6, -60], s: -1 }, P: [DB()] };
  var DV_C = { hip: [-20, -30], b: 115, L: { t: [0, -4], s: 1 }, A: { t: [36, -10], s: -1 }, P: [DB()] };
  addEx({ id: 'devil-press', n: 'Devil Press', cat: 'pes', alias: ['press del diablo', 'devil press'],
    lab: ['Pecho al suelo', 'Balanceo', 'Arriba'], ti: 2, ik: ['L', 'L2'],
    tip: 'Burpee con las manos en dos mancuernas; al levantarte, balancéalas entre las piernas y llévalas por encima de la cabeza en un solo movimiento.',
    f: [DVP(cp(BP3, { A: { t: [36, -10], s: -1 } })), DV_SW, DVP(DS2)],
    m: [S2(DVP(cp(BP3, { A: { t: [36, -10], s: -1 } })), 0.3), S2(DVP(cp(BP2, { A: { t: [36, -10], s: -1 } })), 0.3), S2(DVP(cp(BPJ, { A: { t: [36, -10], s: -1 } })), 0.15), S2(DV_C, 0.25), S2(DV_SW, 0.3), S2(DVP(DS2), 0.35), S2(DVP(DS2), 0.5), S2(DV_C, 0.25), S2(DVP(cp(BPJ, { A: { t: [36, -10], s: -1 } })), 0.15), S2(DVP(cp(BP2, { A: { t: [36, -10], s: -1 } })), 0.25)] });

  var DTH0 = { hip: [-24, -46], b: 162, L: { t: [0, -4], s: 1 }, A: { r: [12, -6], s: -1 }, P: [DB()] }, DTH2 = F({ A: UP, P: [DB()] });
  addEx({ id: 'dumbbell-thruster', n: 'Dumbbell Thruster', cat: 'pes', alias: ['thruster con mancuernas', 'db thruster'],
    lab: ['Sentadilla', 'Arriba'], tip: 'Mancuernas en los hombros, sentadilla profunda y al subir empújalas sobre la cabeza en un solo movimiento.',
    f: [DTH0, DTH2], m: [S2(DTH2, 0.3), S2(DTH2, 0.5), S2(F({ A: { r: [12, -6], s: -1 }, P: [DB()] }), 0.55), S2(DTH0, 0.12), S2(DTH0, 0.6)] });

  var ST0 = { hip: [0, -88], b: 180, L: { t: [2, -4], s: 1 }, L2: { t: [-2, -4], s: 1 }, A: DOWN, P: [BOX] };
  var ST1 = { hip: [10, -96], b: 176, L: { t: [52, -54], s: 1 }, L2: { t: [-2, -4], s: 1 }, A: DOWN, P: [BOX] };
  var ST2 = { hip: [50, -138], b: 180, L: { t: [52, -54], s: 1 }, L2: { t: [46, -54], s: 1 }, A: DOWN, P: [BOX] };
  addEx({ id: 'box-step-up', n: 'Box Step-up', cat: 'gim', alias: ['subida al cajón', 'step up', 'subir al cajón', 'step-up'],
    lab: ['Abajo', 'Un pie arriba', 'Arriba'], ti: 1, tip: 'Apoya un pie entero en el cajón y sube empujando con esa pierna hasta quedar de pie arriba. Baja con control, pie a pie.',
    f: [ST0, ST1, ST2], m: [S2(ST0, 0.3), S2(ST0, 0.4), S2(ST1, 0.5), S2(ST2, 0.3), S2(ST2, 0.45), S2(ST1, 0.45)] });

  // categorías nuevas y ejercicios que también pertenecen a otras
  set('clean', { cat: 'wl' }); set('snatch', { cat: 'wl' });
  set('kettlebell-swing', { cat: 'kb' }); set('goblet-squat', { cat: 'kb' });
  set('remo', { also: ['hyx'] }); set('correr', { also: ['hyx'] }); set('paseo-del-granjero', { also: ['hyx'] }); set('wall-ball', { also: ['hyx'] });
  set('dominada', { also: ['gym', 'cal'] }); set('toes-to-bar', { also: ['gym'] }); set('flexion', { also: ['cal'] }); set('plancha', { also: ['cal'] });
  set('sentadilla-al-aire', { also: ['cal'] }); set('burpee', { also: ['hyx'] }); set('zancada', { also: ['hyx'] });
  set('sentadilla-overhead', { also: ['wl'] }); set('sentadilla-frontal', { also: ['wl'] }); set('push-press', { also: ['wl'] });

  Fig.CATS = [['gim', 'Peso corporal'], ['gym', 'Gymnastics'], ['cal', 'Calistenia'], ['bar', 'Barra'], ['wl', 'Weightlifting'], ['kb', 'Kettlebell'], ['pes', 'Mancuernas y balón'], ['hyx', 'Hyrox'], ['car', 'Cardio']];
})(typeof window !== 'undefined' ? window.Fig : require('./engine.js'));
