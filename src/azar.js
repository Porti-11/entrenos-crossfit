/* WOD al azar: monta un calentamiento, fuerza (en 45 y 60 min) y un WOD con el material que tiene cada persona.
   Todo se calcula en el móvil, sin servidor. Los nombres son los de la biblioteca de ejercicios.
   Azar.build(op, rnd) → { ses, meta }   ·   Azar.swap(res, bloque, ejercicio, rnd) → true si lo ha cambiado */
(function (root) {
  'use strict';
  // material que se puede elegir (la clave «sin» son los ejercicios sin material)
  var MAT = [['sin', 'Sin material'], ['comba', 'Comba'], ['manc', 'Mancuernas'], ['kb', 'Kettlebell'], ['barra', 'Barra y discos'], ['dom', 'Barra de dominadas'],
    ['cajon', 'Cajón'], ['wb', 'Wall Ball'], ['anillas', 'Anillas'], ['row', 'Row'], ['bike', 'BikeErg'], ['ski', 'SkiErg']];
  var NIV = [[1, 'Para empezar'], [2, 'Intermedio'], [3, 'Avanzado']];
  var TIPOS = [['sorpresa', 'Sorpréndeme'], ['amrap', 'AMRAP'], ['emom', 'EMOM'], ['fortime', 'For Time']];
  var MINS = [10, 15, 20, 30, 45, 60];
  // minutos de cada parte: calentamiento, preparar, fuerza, preparar, WOD
  var SPLIT = { 10: [3, 1, 0, 0, 6], 15: [4, 1, 0, 0, 10], 20: [5, 3, 0, 0, 12], 30: [7, 3, 0, 0, 20], 45: [8, 2, 15, 2, 18], 60: [10, 2, 20, 3, 25] };
  // pesos por nivel (hombre/mujer)
  var PESO = { b: ['ligero', '40/30 kg', '60/40 kg'], m2: ['2×7,5/2×5 kg', '2×15/2×10 kg', '2×22,5/2×15 kg'], m1: ['7,5/5 kg', '15/10 kg', '22,5/15 kg'],
    kb: ['12/8 kg', '16/12 kg', '24/16 kg'], wb: ['4/3 kg', '6/4 kg', '9/6 kg'] };
  // [nombre, material, zona, nivel mínimo, nivel máximo, repeticiones (intermedio), segundos por repetición, peso, notas por nivel, unidad]
  // zonas: pi piernas · bi cadera (peso muerto, swing) · em empuje · ti tirón · co abdomen · mo motor · ce cuerpo entero
  var M = [
    ['Air Squat', 'sin', 'pi', 1, 3, 15, 2.2],
    ['Jump Squats', 'sin', 'pi', 2, 3, 12, 2.5],
    ['Reverse Lunge', 'sin', 'pi', 1, 3, 12, 2.6, 0, { 0: 'Alternando piernas' }],
    ['Jumping Lunge', 'sin', 'pi', 2, 3, 12, 2.6, 0, { 0: 'Alternando piernas' }],
    ['Pistol Squat', 'sin', 'pi', 3, 3, 8, 4, 0, { 0: 'Alternando piernas' }],
    ['Push-up', 'sin', 'em', 1, 3, 10, 2.6, 0, { 1: 'Si cuesta: Knee Push-up' }],
    ['Hand-Release Push-up', 'sin', 'em', 2, 3, 10, 3],
    ['Pike Push-up', 'sin', 'em', 2, 3, 8, 3],
    ['Handstand Push-up', 'sin', 'em', 3, 3, 5, 5, 0, { 0: 'Contra la pared, con una esterilla bajo la cabeza' }],
    ['Burpee', 'sin', 'ce', 1, 3, 10, 4],
    ['Burpee Broad Jump', 'sin', 'ce', 2, 3, 8, 5],
    ['Mountain Climbers', 'sin', 'mo', 1, 3, 30, 0.8],
    ['Jumping Jacks', 'sin', 'mo', 1, 2, 30, 0.8],
    ['High Knees', 'sin', 'mo', 1, 2, 30, 0.6],
    ['Tuck Jump', 'sin', 'mo', 2, 3, 10, 2],
    ['Sit-up', 'sin', 'co', 1, 3, 15, 2.2],
    ['V-up', 'sin', 'co', 2, 3, 12, 2.6],
    ['Hollow Rock', 'sin', 'co', 1, 3, 15, 1.5],
    ['Plank Shoulder Taps', 'sin', 'co', 1, 3, 20, 1.2],
    ['Jump Rope', 'comba', 'mo', 1, 1, 60, 0.5],
    ['Double Under', 'comba', 'mo', 2, 3, 30, 0.6, 0, { 2: 'O el doble de Jump Rope' }],
    ['Dumbbell Thruster', 'manc', 'ce', 1, 3, 10, 3, 'm2'],
    ['Dumbbell Snatch', 'manc', 'ce', 1, 3, 10, 3, 'm1', { 0: 'Alternando brazos' }],
    ['Dumbbell Clean', 'manc', 'ce', 1, 3, 10, 3, 'm2'],
    ['Dumbbell Front Squat', 'manc', 'pi', 1, 3, 10, 3, 'm2'],
    ['Dumbbell Lunge', 'manc', 'pi', 1, 3, 12, 3, 'm2', { 0: 'Alternando piernas' }],
    ['Dumbbell Shoulder Press', 'manc', 'em', 1, 3, 10, 2.6, 'm2'],
    ['Dumbbell Push Press', 'manc', 'em', 1, 3, 10, 2.6, 'm2'],
    ['Dumbbell Row', 'manc', 'ti', 1, 3, 12, 2.6, 'm1', { 0: 'La mitad con cada brazo' }],
    ['Dumbbell Deadlift', 'manc', 'bi', 1, 3, 12, 2.6, 'm2'],
    ['Devil Press', 'manc', 'ce', 2, 3, 8, 6, 'm2'],
    ['Renegade Row', 'manc', 'ti', 2, 3, 8, 4, 'm2', { 0: 'Alternando brazos' }],
    ['Kettlebell Swing', 'kb', 'bi', 1, 3, 15, 2.2, 'kb'],
    ['American Kettlebell Swing', 'kb', 'bi', 2, 3, 12, 2.6, 'kb'],
    ['Goblet Squat', 'kb', 'pi', 1, 3, 12, 2.8, 'kb'],
    ['Kettlebell Clean', 'kb', 'ce', 1, 3, 10, 3, 'kb', { 0: 'Alternando brazos' }],
    ['Kettlebell Snatch', 'kb', 'ce', 2, 3, 10, 3, 'kb', { 0: 'Alternando brazos' }],
    ['Kettlebell Press', 'kb', 'em', 1, 3, 10, 3, 'kb', { 0: 'La mitad con cada brazo' }],
    ['Kettlebell Thruster', 'kb', 'ce', 1, 3, 10, 3, 'kb'],
    ['Kettlebell Deadlift', 'kb', 'bi', 1, 2, 12, 2.4, 'kb'],
    ['Kettlebell Row', 'kb', 'ti', 1, 3, 12, 2.6, 'kb', { 0: 'La mitad con cada brazo' }],
    ['Thruster', 'barra', 'ce', 1, 3, 10, 3, 'b'],
    ['Hang Power Clean', 'barra', 'ce', 1, 3, 10, 3.5, 'b'],
    ['Power Clean', 'barra', 'ce', 2, 3, 8, 4, 'b'],
    ['Hang Power Snatch', 'barra', 'ce', 2, 3, 8, 4, 'b'],
    ['Power Snatch', 'barra', 'ce', 3, 3, 6, 4.5, 'b'],
    ['Ground to Overhead', 'barra', 'ce', 2, 3, 8, 4, 'b'],
    ['Front Squat', 'barra', 'pi', 1, 3, 10, 3, 'b'],
    ['Overhead Squat', 'barra', 'pi', 3, 3, 8, 4, 'b'],
    ['Deadlift', 'barra', 'bi', 1, 3, 10, 2.6, 'b'],
    ['Sumo Deadlift High Pull', 'barra', 'ce', 1, 3, 10, 3, 'b'],
    ['Push Press', 'barra', 'em', 1, 3, 10, 2.8, 'b'],
    ['Shoulder to Overhead', 'barra', 'em', 2, 3, 10, 3, 'b'],
    ['Barbell Row', 'barra', 'ti', 1, 3, 10, 2.6, 'b'],
    ['Lateral Burpee Over Bar', 'barra', 'ce', 1, 3, 8, 5],
    ['Jumping Pull-up', 'dom', 'ti', 1, 1, 8, 3],
    ['Pull-up', 'dom', 'ti', 2, 3, 8, 2.6, 0, { 2: 'Con goma si hace falta' }],
    ['Chest-to-Bar Pull-up', 'dom', 'ti', 3, 3, 8, 3],
    ['Hanging Knee Raise', 'dom', 'co', 1, 1, 10, 2.6],
    ['Toes to Bar', 'dom', 'co', 2, 3, 10, 3, 0, { 2: 'O Knees-to-Elbows' }],
    ['Burpee Pull-up', 'dom', 'ce', 2, 3, 6, 7],
    ['Bar Muscle-up', 'dom', 'ti', 3, 3, 3, 9],
    ['Box Step-up', 'cajon', 'pi', 1, 1, 12, 2.6, 0, { 0: 'Alternando piernas' }],
    ['Box Jump', 'cajon', 'pi', 2, 3, 10, 3, 0, { 2: 'O Box Step-up' }],
    ['Box Jump-over', 'cajon', 'pi', 2, 3, 10, 3.5],
    ['Burpee Box Jump-over', 'cajon', 'ce', 3, 3, 8, 6],
    ['Wall Ball', 'wb', 'ce', 1, 3, 15, 3, 'wb'],
    ['Ring Row', 'anillas', 'ti', 1, 2, 10, 2.6],
    ['Ring Pull-up', 'anillas', 'ti', 2, 3, 8, 3],
    ['Ring Push-up', 'anillas', 'em', 2, 3, 10, 3],
    ['Ring Dip', 'anillas', 'em', 2, 3, 8, 3.5],
    ['Ring Muscle-up', 'anillas', 'ti', 3, 3, 3, 10],
    ['Row', 'row', 'mo', 1, 3, 15, 4, 0, 0, 'cal'],
    ['BikeErg', 'bike', 'mo', 1, 3, 15, 3.5, 0, 0, 'cal'],
    ['SkiErg', 'ski', 'mo', 1, 3, 12, 4.5, 0, 0, 'cal']
  ].map(function (a) { return { n: a[0], eq: a[1], z: a[2], lo: a[3], hi: a[4], r: a[5], sp: a[6], w: a[7] || '', nt: a[8] || null, ud: a[9] || '' }; });
  var BY = {}; M.forEach(function (m) { BY[m.n] = m; });
  var MAQ = { row: 'Row', bike: 'BikeErg', ski: 'SkiErg' };

  // fuerza (45 y 60 min) según el material
  var FZ = {
    barra: ['Back Squat', 'Front Squat', 'Deadlift', 'Strict Press', 'Push Press'],
    manc: [['Dumbbell Front Squat', 'm2'], ['Dumbbell Shoulder Press', 'm2'], ['Dumbbell Row', 'm1', 'Cada brazo'], ['Dumbbell Deadlift', 'm2']],
    kb: [['Goblet Squat', 'kb'], ['Kettlebell Press', 'kb', 'Cada brazo'], ['Kettlebell Row', 'kb', 'Cada brazo'], ['Kettlebell Deadlift', 'kb']]
  };
  var FZ_PCT = { 15: { 1: [4, 5, ''], 2: [4, 5, '72,5'], 3: [5, 3, '80'] }, 20: { 1: [5, 5, ''], 2: [5, 5, '75'], 3: [6, 3, '82,5'] } };
  var TEC = {  // técnica con el propio cuerpo, si no hay con qué hacer fuerza
    pistol: { 1: ['Assisted Pistol', 4, '6 por pierna', ''], 2: ['Assisted Pistol', 5, '8 por pierna', ''], 3: ['Pistol Squat', 5, '5 por pierna', ''] },
    pino: { 1: ['Chest-to-Wall Handstand', 5, '20 s', 'Cuerpo recto y mirada al suelo'], 2: ['Handstand Hold', 5, '30 s', 'Contra la pared'], 3: ['Handstand Push-up', 5, '3-5', 'Estrictas, con una esterilla bajo la cabeza'] }
  };

  function pick(a, rnd) { return a[Math.floor(rnd() * a.length) % a.length]; }
  function shuffle(a, rnd) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function nice(x) { x = Math.max(1, x); return x < 12 ? Math.round(x) : x < 30 ? Math.round(x / 2) * 2 : Math.round(x / 5) * 5; }
  function reps(m, lv) { return nice(m.r * [0.7, 1, 1.2][lv - 1]); }
  function nota(m, lv) { return m.nt ? (m.nt[lv] || m.nt[0] || '') : ''; }
  function E(n, o) { var e = { nombre: n }; for (var k in o) if (o[k] !== '' && o[k] != null) e[k] = String(o[k]); return e; }
  function B(nombre, tipo, ej, min, wod) { var w = {}; for (var k in (wod || {})) w[k] = String(wod[k]); return { nombre: nombre, min: min, tipo: tipo || '', wod: w, res: '', ejercicios: ej }; }
  function okLv(m, lv) { return lv >= m.lo && lv <= m.hi; }
  function wodEx(m, lv, tipo, minuto) {
    var o = { notas: nota(m, lv), peso: m.w ? PESO[m.w][lv - 1] : '' };
    if (tipo === 'escalera') return E(m.n, o);
    var r = reps(m, lv);
    if (tipo === 'emom') { r = Math.min(r, nice(38 / m.sp)); o.minuto = minuto; }
    o.reps = r; if (m.ud) o.ud = m.ud;
    return E(m.n, o);
  }

  // ---------- calentamiento: el recomendado para los ejercicios de la fuerza y del WOD ----------
  function warm(res, rnd) {
    var bl = res.ses.bloques, min = SPLIT[res.op.min][0], names = [];
    bl.slice(1).forEach(function (b) { b.ejercicios.forEach(function (e) { names.push(e.nombre); }); });
    var c = calentar(names, min, rnd);
    return B('Calentamiento', '', c ? c.ejercicios : [], min);
  }

  // ---------- fuerza o técnica ----------
  function fuerza(min, op, rnd, quitar) {  // quitar: nombres que no pueden salir (el de antes y los del WOD)
    quitar = quitar || [];
    var lv = op.nv, m = op.mat, fam = m.indexOf('barra') >= 0 ? 'barra' : m.indexOf('manc') >= 0 ? 'manc' : m.indexOf('kb') >= 0 ? 'kb' : m.indexOf('dom') >= 0 ? 'dom' : 'tec';
    var nm = function (x) { return typeof x === 'string' ? x : x[0]; };
    if (fam === 'barra') {
      var lift = pick(FZ.barra.filter(function (x) { return quitar.indexOf(x) < 0; }), rnd), s = FZ_PCT[min][lv];
      return { fam: fam, eq: 'barra', b: B('Fuerza', 'series', [E(lift, { series: s[0], reps: s[1], pct: s[2], descanso: '2 min', notas: s[2] ? '' : 'Peso cómodo: te tienen que sobrar 3 repeticiones' })], min) };
    }
    if (fam === 'manc' || fam === 'kb') {
      var L = FZ[fam].filter(function (x) { return quitar.indexOf(nm(x)) < 0; }), x = pick(L.length ? L : FZ[fam], rnd);
      var ser = min >= 20 ? 5 : 4, rp = [10, 8, 6][lv - 1], ps = ['cómodo', 'moderado', 'pesado'][lv - 1];
      return { fam: fam, eq: fam, b: B('Fuerza', 'series', [E(x[0], { series: ser, reps: rp, peso: ps, descanso: '1 min 30 s', notas: x[2] || '' })], min) };
    }
    if (fam === 'dom') {
      var d = { 1: ['Jumping Pull-up', '5', 'Baja despacio, en 3 s'], 2: ['Pull-up', '3-5', 'Estrictas'], 3: ['Pull-up', '6-8', 'Estrictas'] }[lv];
      return { fam: fam, eq: 'dom', b: B('Fuerza', 'series', [E(d[0], { series: min >= 20 ? 6 : 5, reps: d[1], descanso: '2 min', notas: d[2] })], min) };
    }
    var keys = Object.keys(TEC).filter(function (k) { return quitar.indexOf(TEC[k][lv][0]) < 0; }), t = TEC[pick(keys.length ? keys : Object.keys(TEC), rnd)][lv];
    return { fam: 'tec', eq: '', b: B('Técnica', 'series', [E(t[0], { series: t[1], reps: t[2], descanso: '1 min 30 s', notas: t[3] })], min) };
  }

  // ---------- WOD ----------
  function pool(op, eqs, fuera) {  // fuera: lo que ya está en la fuerza, para no repetirlo en el WOD
    var ok = eqs.slice(); if (op.mat.indexOf('sin') >= 0) ok.push('sin');
    return M.filter(function (m) { return okLv(m, op.nv) && ok.indexOf(m.eq) >= 0 && (fuera || []).indexOf(m.n) < 0; });
  }
  function choose(P, eqs, n, rnd) {
    var out = [], zonas = {}, cuenta = function (z) { return out.filter(function (m) { return m.z === z; }).length; };
    function cabe(m) { return out.indexOf(m) < 0 && !zonas[m.z] && !(m.z === 'mo' && cuenta('mo')) ; }
    function add(m) { out.push(m); zonas[m.z] = 1; }
    eqs.forEach(function (eq) { var c = shuffle(P.filter(function (m) { return m.eq === eq && cabe(m); }), rnd); if (c.length && out.length < n) add(c[0]); });
    var rest = shuffle(P, rnd);
    rest.forEach(function (m) { if (out.length < n && cabe(m)) add(m); });
    rest.forEach(function (m) { if (out.length < n && out.indexOf(m) < 0 && !(m.z === 'mo' && cuenta('mo'))) add(m); });
    return shuffle(out, rnd);
  }
  function wod(W, op, rnd, fuera) {
    var lv = op.nv, tipo = op.tipo === 'sorpresa' ? pick(['amrap', 'emom', 'fortime'], rnd) : op.tipo;
    var impl = op.mat.filter(function (k) { return k !== 'sin' && M.some(function (m) { return m.eq === k && okLv(m, lv); }); });
    var eqs = shuffle(impl, rnd).slice(0, op.mat.indexOf('sin') >= 0 && rnd() < 0.25 ? 1 : 2);
    if (!eqs.length && op.mat.indexOf('sin') < 0) eqs = impl.slice(0, 2);
    var P = pool(op, eqs, fuera), n;
    if (P.length < 3 && op.mat.indexOf('sin') < 0) P = pool({ nv: lv, mat: op.mat.concat('sin') }, eqs, fuera);  // con muy poco material, se completa con el propio cuerpo
    if (tipo === 'emom') {
      var cand = (W <= 7 ? [2, 3] : W <= 12 ? [3, 4, 2] : [4, 3]).filter(function (k) { return W % k === 0; });
      n = cand.length ? cand[0] : (W <= 7 ? 2 : W <= 12 ? 3 : 4);
    } else n = W <= 7 ? 2 : W <= 12 ? 3 : (rnd() < 0.5 ? 3 : 4);
    var L = choose(P, eqs, n, rnd);
    eqs = eqs.filter(function (eq) { return L.some(function (m) { return m.eq === eq; }); });
    if (tipo === 'fortime' && W <= 7 && L.length === 2 && L.every(function (m) { return !m.ud && m.r < 30; })) {
      var sch = [['21-15-9', 45], ['15-12-9', 36], ['12-9-6', 27]].filter(function (x) { return lv > 1 || x[0] !== '21-15-9'; });
      var t0 = L.reduce(function (a, m) { return a + m.sp; }, 0), e = sch.filter(function (x) { return x[1] * t0 <= W * 60 * 0.95; })[0] || sch[sch.length - 1];
      return { tipo: 'escalera', eqs: eqs, b: B('WOD', 'escalera', L.map(function (m) { return wodEx(m, lv, 'escalera'); }), W, { esquema: e[0], cap: W }) };
    }
    if (tipo === 'emom') {
      var dur = W - (W % L.length);
      return { tipo: 'emom', eqs: eqs, b: B('WOD', 'emom', L.map(function (m, i) { return wodEx(m, lv, 'emom', i + 1); }), dur, { dur: dur, cada: 1 }) };
    }
    if (tipo === 'amrap') return { tipo: 'amrap', eqs: eqs, b: B('WOD', 'amrap', L.map(function (m) { return wodEx(m, lv, 'amrap'); }), W, { dur: W }) };
    var ex = L.map(function (m) { return wodEx(m, lv, 'rft'); });
    var ronda = ex.reduce(function (a, e, i) { return a + parseFloat(e.reps) * L[i].sp; }, 0) + 10 * L.length;
    var rondas = Math.max(2, Math.min(10, Math.round(W * 60 * 0.85 / ronda)));
    return { tipo: 'rft', eqs: eqs, b: B('WOD', 'rft', ex, W, { rondas: rondas, cap: W }) };
  }

  // ---------- la nota: qué preparar y cuánto descanso hay entre bloques ----------
  // material de toda la sesión (en el orden de la lista) y, aparte, los pesos del WOD
  var NOMBRE = { comba: 'comba', barra: 'barra con discos', manc: 'mancuernas', kb: 'kettlebell', dom: 'barra de dominadas', cajon: 'cajón', wb: 'balón de Wall Ball', anillas: 'anillas', row: 'Row', bike: 'BikeErg', ski: 'SkiErg' };
  var CAL_EQ = { 'Jump Rope': 'comba', Row: 'row', BikeErg: 'bike', SkiErg: 'ski', 'Scap Pull-up': 'dom', 'Dead Hang': 'dom' };
  function pesoWod(eq, lv, b) {
    var ws = b.ejercicios.map(function (e) { return BY[e.nombre]; }).filter(function (m) { return m && m.eq === eq && m.w; });
    if (!ws.length) return '';
    if (eq === 'barra') return lv === 1 ? 'barra con poco peso' : 'barra con ' + PESO.b[lv - 1];
    if (eq === 'manc') return ws.some(function (m) { return m.w === 'm2'; }) ? 'dos mancuernas de ' + PESO.m1[lv - 1] : 'una mancuerna de ' + PESO.m1[lv - 1];
    if (eq === 'kb') return 'kettlebell de ' + PESO.kb[lv - 1];
    if (eq === 'wb') return 'balón de ' + PESO.wb[lv - 1];
    return '';
  }
  function lista(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
  function eqsDe(b) {
    var out = [];
    b.ejercicios.forEach(function (e) { var m = BY[e.nombre]; if (m && m.eq !== 'sin' && out.indexOf(m.eq) < 0) out.push(m.eq); });
    return out;
  }
  function notas(res) {
    var s = res.ses, op = res.op, sp = SPLIT[op.min], bl = s.bloques, wb = bl[bl.length - 1], fb = bl.length > 2 ? bl[1] : null, usa = {};
    bl[0].ejercicios.forEach(function (e) { var k = CAL_EQ[e.nombre]; if (k && op.mat.indexOf(k) >= 0) usa[k] = 1; });
    if (fb && NOMBRE[res.meta.fam]) usa[res.meta.fam] = 1;
    eqsDe(wb).forEach(function (k) { usa[k] = 1; });
    var mat = MAT.filter(function (x) { return usa[x[0]]; }).map(function (x) { return NOMBRE[x[0]]; });
    var pesos = eqsDe(wb).map(function (eq) { return pesoWod(eq, op.nv, wb); }).filter(Boolean);
    var t = mat.length ? 'Material: ' + lista(mat) + '. ' : '';
    if (pesos.length) t += 'Pesos del WOD (hombre/mujer): ' + lista(pesos) + '. ';
    var prep = mat.length ? 'preparar el material y descansar.' : 'descansar.';
    if (fb) t += 'Entre bloques tienes ' + (sp[1] === sp[3] ? sp[1] : sp[1] + ' y ' + sp[3]) + ' min para ' + prep;
    else t += 'Entre el calentamiento y el WOD tienes ' + sp[1] + ' min para ' + prep;
    if (fb && (fb.ejercicios[0] || {}).pct) t += ' El % es de tu 1RM (tu máximo): si lo tienes en Marcas, la app te calcula los kilos.';
    return t;
  }
  function titulo(res) {
    var op = res.op, wb = res.ses.bloques[res.ses.bloques.length - 1], w = wb.wod || {};
    if (SPLIT[op.min][2]) return 'WOD al azar · ' + op.min + ' min';
    return 'WOD al azar · ' + ({ amrap: 'AMRAP ' + w.dur + '′', emom: 'EMOM ' + w.dur + '′', rft: 'For Time', escalera: w.esquema }[wb.tipo] || 'WOD');
  }

  function norm(op) {
    op = op || {};
    var mat = (op.mat || ['sin']).filter(function (k) { return MAT.some(function (x) { return x[0] === k; }); });
    return { min: SPLIT[op.min] ? +op.min : 20, mat: mat.length ? mat : ['sin'], nv: [1, 2, 3].indexOf(+op.nv) >= 0 ? +op.nv : 2, tipo: TIPOS.some(function (x) { return x[0] === op.tipo; }) ? op.tipo : 'sorpresa' };
  }
  function build(op, rnd) {
    rnd = rnd || Math.random; op = norm(op);
    var sp = SPLIT[op.min], f = sp[2] ? fuerza(sp[2], op, rnd) : null, w = wod(sp[4], op, rnd, f ? f.b.ejercicios.map(function (e) { return e.nombre; }) : []);
    var eqs = (f && f.eq ? [f.eq] : []).concat(w.eqs);
    var bl = [B('Calentamiento', '', [], sp[0])].concat(f ? [f.b] : [], [w.b]);
    var res = { op: op, meta: { fam: f ? f.fam : '', eqs: w.eqs, tipo: w.tipo }, ses: { titulo: '', disc: 'crossfit', notas: '', bloques: bl } };
    bl[0] = warm(res, rnd);
    res.ses.titulo = titulo(res); res.ses.notas = notas(res);
    return res;
  }

  // ↻ cambia un ejercicio por otro que encaje (mismo material si puede; si no, la misma zona)
  function swap(res, bi, ei, rnd) {
    rnd = rnd || Math.random;
    var bl = res.ses.bloques, b = bl[bi], e = b && b.ejercicios[ei], op = res.op;
    if (!e) return false;
    if (bi === 0) {  // calentamiento: otro de la misma zona (o de las zonas del entreno)
      var nuevo = otroMov(b.ejercicios, ei, bl.slice(1), rnd);
      if (!nuevo) return false;
      b.ejercicios[ei] = nuevo;
    } else if (bi < bl.length - 1) {  // fuerza o técnica
      var f = fuerza(b.min, op, rnd, [e.nombre].concat(bl[bl.length - 1].ejercicios.map(function (x) { return x.nombre; })));
      var nn = f.b.ejercicios[0] && f.b.ejercicios[0].nombre;
      if (!nn || nn === e.nombre || bl[bl.length - 1].ejercicios.some(function (x) { return x.nombre === nn; })) return false;
      bl[bi] = f.b; res.meta.fam = f.fam;
    } else {  // WOD
      var cur = BY[e.nombre], dentro = b.ejercicios.map(function (x) { return x.nombre; });
      var P = pool(op, res.meta.eqs, bl.length > 2 ? bl[1].ejercicios.map(function (x) { return x.nombre; }) : []).filter(function (m) { return dentro.indexOf(m.n) < 0; });
      var otrosMo = b.ejercicios.some(function (x, i) { return i !== ei && BY[x.nombre] && BY[x.nombre].z === 'mo'; });
      if (otrosMo) P = P.filter(function (m) { return m.z !== 'mo'; });
      if (b.tipo === 'escalera') P = P.filter(function (m) { return !m.ud && m.r < 30; });
      var mismo = cur ? P.filter(function (m) { return m.eq === cur.eq; }) : [], zona = cur ? P.filter(function (m) { return m.z === cur.z; }) : [];
      var Q = mismo.length ? mismo : zona.length ? zona : P;
      if (!Q.length) return false;
      var m = pick(Q, rnd), tipo = b.tipo === 'rft' ? 'rft' : b.tipo;
      b.ejercicios[ei] = wodEx(m, op.nv, tipo, e.minuto);
      if (b.tipo === 'rft') {  // las rondas, otra vez, para que quepa en el tiempo
        var ronda = b.ejercicios.reduce(function (a, x) { var mm = BY[x.nombre]; return a + (mm ? parseFloat(x.reps) * mm.sp : 30); }, 0) + 10 * b.ejercicios.length;
        b.wod.rondas = String(Math.max(2, Math.min(10, Math.round(+b.wod.cap * 60 * 0.85 / ronda))));
      }
    }
    if (bi > 0) bl[0] = warm(res, rnd);
    res.ses.titulo = titulo(res); res.ses.notas = notas(res);
    return true;
  }

  /* ---------- Calentamiento recomendado: mira los ejercicios del entreno, saca las zonas que trabajan
     y monta movilidad para esas zonas con los ejercicios de la biblioteca (5, 8 o 10 min) ---------- */
  var ZONA = { tob: 'Tobillos', cad: 'Cadera', isq: 'Isquios', tor: 'Espalda alta', hom: 'Hombros', esc: 'Escápulas', mun: 'Muñecas' };
  // [patrón del nombre, zonas]
  var ZREG = [
    [/squat|sentadilla|lunge|zancada|thruster|wall ?ball|pistol|step.?up|box jump|jump squat|cossack|split|wall sit|devil press|burpee box/, ['cad', 'tob']],
    [/double under|jump rope|comba|single under|run|carrera|sprint|pogo|skip|jumping|tuck jump|broad jump|box jump|burpee|high knees|mountain/, ['tob']],
    [/deadlift|peso muerto|swing|good morning|rdl|hip thrust|kettlebell clean|sumo|row\b|rowing|remo|ski|clean|snatch|ground to overhead|sled|farmer|carry/, ['isq', 'cad']],
    [/pull.?up|chin|muscle.?up|toes to bar|knees to|rope climb|ring row|barbell row|dumbbell row|kettlebell row|renegade|dominada|hanging|lat |face pull/, ['esc', 'hom']],
    [/press|jerk|overhead|handstand|hspu|snatch|thruster|wall ?ball|ski|pike|push.?press|shoulder to|halo|turkish/, ['hom', 'tor']],
    [/push.?up|dip|bench|flexi|plank|burpee|handstand|front squat|clean|front rack|devil|bear|crawl/, ['mun']],
    [/front squat|overhead squat|clean|thruster|snatch|deadlift|row/, ['tor']]
  ];
  var MUS = [[/gemel|soleo|sóleo/i, 'tob'], [/cuádr|cuadr|glúte|glute|aductor/i, 'cad'], [/isquio/i, 'isq'], [/dorsal|romboid|trapecio/i, 'esc'], [/hombro|deltoid|pectoral|tríceps|triceps/i, 'hom'], [/lumbar|erector|espalda/i, 'tor']];
  // [nombre, dosis, zona, material que hace falta]
  var MOV = {
    tob: [['Knee-to-Wall Ankle Mobilization', { reps: 8, notas: 'Por pierna' }], ['Pogo Hops', { tiempo: '30 s' }]],
    cad: [['90/90 Hip Switch', { reps: 8, notas: 'Alternando lados' }], ['Spiderman Lunge', { reps: 5, notas: 'Por lado' }], ['Deep Squat Hold', { tiempo: '40 s', notas: 'Pecho arriba, rodillas hacia fuera' }],
      ['Squat Sky Reach', { reps: 6 }], ['Quadruped Rockback', { reps: 10 }], ['Couch Stretch', { tiempo: '30 s', notas: 'Por pierna' }], ['Pigeon Stretch', { tiempo: '30 s', notas: 'Por lado' }]],
    isq: [['Toy Soldiers', { reps: 10, notas: 'Alternando piernas' }], ['Inchworm', { reps: 5 }], ['Leg Swings', { reps: 10, notas: 'Por pierna' }], ['Good Morning', { reps: 10, notas: 'Sin peso, con las manos en la nuca' }]],
    tor: [['Thoracic Rotation', { reps: 6, notas: 'Por lado' }], ['Cat-Camel', { reps: 8 }], ["World's Greatest Stretch", { reps: 3, notas: 'Por lado' }], ['Down Dog to Cobra', { reps: 6 }]],
    hom: [['Arm Circles', { reps: 20, notas: 'Hacia delante y hacia atrás' }], ['PVC Pass-through', { reps: 10, notas: 'Con un palo o una goma' }, 'palo'], ['Wall Slides', { reps: 10 }], ['Downward Dog', { tiempo: '30 s' }]],
    esc: [['Scap Pull-up', { reps: 8 }, 'dom'], ['Dead Hang', { tiempo: '30 s' }, 'dom'], ['Scapular Push-up', { reps: 10 }]],
    mun: [['Wrist Prep', { tiempo: '1 min', notas: 'Apoyando las manos en el suelo, en todas direcciones' }]]
  };
  var ORDEN = ['Cat-Camel', 'Quadruped Rockback', 'Thoracic Rotation', 'Down Dog to Cobra', 'Downward Dog', 'Inchworm', 'Wrist Prep', '90/90 Hip Switch', 'Pigeon Stretch', 'Couch Stretch',
    'Spiderman Lunge', "World's Greatest Stretch", 'Knee-to-Wall Ankle Mobilization', 'Deep Squat Hold', 'Squat Sky Reach', 'Toy Soldiers', 'Leg Swings', 'Good Morning', 'Arm Circles',
    'PVC Pass-through', 'Wall Slides', 'Scapular Push-up', 'Scap Pull-up', 'Dead Hang', 'Pogo Hops'];
  // ↻ en el calentamiento: otro ejercicio de movilidad de la misma zona (o de las que trabaja el entreno), que no esté ya
  function otroMov(ejs, ei, otros, rnd) {
    var cur = ejs[ei] && ejs[ei].nombre, dentro = ejs.map(function (x) { return x.nombre; }), names = [];
    (otros || []).forEach(function (b) { b.ejercicios.forEach(function (e) { names.push(e.nombre); }); });
    var barra = names.some(usaBarra), zs = {};
    names.forEach(function (n) { zonasDe(n).forEach(function (z) { zs[z] = 1; }); });
    var zc = Object.keys(MOV).filter(function (z) { return MOV[z].some(function (x) { return x[0] === cur; }); });
    function cand(zonas) {
      var L = [];
      zonas.forEach(function (z) { MOV[z].forEach(function (x) { if (dentro.indexOf(x[0]) < 0 && (x[2] !== 'dom' || barra) && !L.some(function (y) { return y[0] === x[0]; })) L.push(x); }); });
      return L;
    }
    var L = cand(zc); if (!L.length) L = cand(Object.keys(zs)); if (!L.length) L = cand(['cad', 'tor', 'hom', 'isq']);
    if (!L.length) return null;
    var x = pick(L, rnd); return exM(x[0], x[1]);
  }
  var NIDX = null;
  function nrm(x) { return String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function libEx(n) {
    var F = root.Fig; if (!F || !F.LIB) return null;
    if (!NIDX) { NIDX = {}; F.LIB.forEach(function (e) { [e.n].concat(e.alias || []).forEach(function (a) { var k = nrm(a); if (k && !NIDX[k]) NIDX[k] = e; }); }); }
    var k = nrm(n); return NIDX[k] || NIDX[k.replace(/s$/, '')] || null;
  }
  function zonasDe(n) {
    var e = libEx(n), t = ' ' + nrm(e ? e.n : n).replace(/ /g, ' ') + ' ', raw = (e ? e.n : n).toLowerCase(), z = {};
    ZREG.forEach(function (r) { if (r[0].test(raw) || r[0].test(t)) r[1].forEach(function (k) { z[k] = 1; }); });
    if (e && e.mus) MUS.forEach(function (r) { if (r[0].test(e.mus)) z[r[1]] = 1; });
    return Object.keys(z);
  }
  function usaBarra(n) { return /pull.?up|chin|toes to bar|knees to|bar muscle|hanging|dominada|dead hang/i.test(n); }
  function exM(n, d, sufijo) {
    var o = { nombre: n }; for (var k in d) o[k] = String(d[k]);
    if (sufijo) o.notas = o.notas ? o.notas + '. ' + sufijo : sufijo;
    return o;
  }
  // nombres: los ejercicios de las otras partes del entreno. Devuelve null si no hay ninguno.
  function calentar(nombres, min, rnd) {
    rnd = rnd || Math.random; min = Math.max(3, Math.min(10, Math.round(+min) || 8));
    var L = [], vistos = {};
    (nombres || []).forEach(function (n) { n = String(n || '').trim(); var k = nrm(n); if (n && !vistos[k]) { vistos[k] = 1; L.push(n); } });
    if (!L.length) return null;
    var pts = {}, barra = L.some(usaBarra), raws = L.map(function (n) { var e = libEx(n); return (e ? e.n : n).toLowerCase(); }).join(' | ');
    L.forEach(function (n) { zonasDe(n).forEach(function (z) { pts[z] = (pts[z] || 0) + 1; }); });
    var zs = Object.keys(pts).sort(function (a, b) { return pts[b] - pts[a]; });
    var generales = ['cad', 'tor', 'hom', 'isq'];
    var orden = zs.concat(generales.filter(function (z) { return zs.indexOf(z) < 0; }));
    // 1) para subir pulsaciones
    var out = [], tp = min >= 10 ? '2 min' : '1 min', mat = [];
    var maq = /\bskierg\b|\bski\b/.test(raws) ? 'SkiErg' : /bikeerg|assault|echo bike|\bbike\b/.test(raws) ? 'BikeErg' : /\brow\b|rowing|remo erg/.test(raws) && !/barbell row|dumbbell row|kettlebell row|ring row|renegade/.test(raws) ? 'Row' : '';
    if (/double under|jump rope|single under|comba/.test(raws)) { out.push(exM('Jump Rope', { tiempo: tp, notas: 'Suave' })); mat.push('comba'); }
    else if (maq) { out.push(exM(maq, { tiempo: tp, notas: 'Suave' })); mat.push(maq); }
    else if (/\brun\b|carrera|correr|sprint/.test(raws)) out.push(exM('High Knees', { tiempo: '30 s' }), exM('Butt Kicks', { tiempo: '30 s' }));
    else out.push(exM(rnd() < 0.5 ? 'Jumping Jacks' : 'High Knees', { tiempo: tp }));
    // 2) movilidad de las zonas, por turnos y sin repetir
    var N = { 3: 2, 4: 3, 5: 4, 6: 4, 7: 5, 8: 6, 9: 6, 10: 7 }[min], usados = {}, pool = {}, mov = [];
    orden.forEach(function (z) {
      pool[z] = shuffle(MOV[z].filter(function (x) { return x[2] !== 'dom' || barra; }), rnd);
    });
    var n = 0, vuelta = 0, prin = orden.slice(0, Math.max(3, zs.length));
    while (n < N && vuelta < 6) {
      prin.forEach(function (z) {
        if (n >= N) return;
        var x = (pool[z] || []).filter(function (y) { return !usados[y[0]]; })[0];
        if (!x) return;
        usados[x[0]] = 1; mov.push(exM(x[0], x[1])); n++;
        if (x[2] === 'dom' && mat.indexOf('barra de dominadas') < 0) mat.push('barra de dominadas');
        if (x[2] === 'palo' && mat.indexOf('un palo o una goma') < 0) mat.push('un palo o una goma');
      });
      vuelta++;
      if (vuelta === 2) prin = orden;  // si faltan, también de las zonas generales
    }
    mov.sort(function (a, b) { return ORDEN.indexOf(a.nombre) - ORDEN.indexOf(b.nombre); });
    out = out.concat(mov);
    // 3) un poco de activación del gesto principal
    var principal = zs[0] || 'cad';
    if (principal === 'cad' || principal === 'tob') out.push(exM('Air Squat', { reps: 10, notas: 'Lentas, bajando hasta abajo' }));
    else if (principal === 'isq') out.push(exM('Glute Bridge', { reps: 12 }));
    else {
      var act = [['Scapular Push-up', { reps: 10 }], ['Wall Slides', { reps: 10 }], ['Arm Circles', { reps: 20 }]].filter(function (x) { return !usados[x[0]]; })[0];
      if (act) out.push(exM(act[0], act[1]));
    }
    var zonas = zs.slice(0, 4).map(function (z) { return ZONA[z]; });
    return { ejercicios: out, min: min, zonas: zonas, material: mat, base: L };
  }

  root.Azar = { calentar: calentar, otroMov: otroMov, build: build, swap: swap, norm: norm, MAT: MAT, NIV: NIV, TIPOS: TIPOS, MINS: MINS, SPLIT: SPLIT, M: M, FZ: FZ, TEC: TEC };
})(typeof window !== 'undefined' ? window : this);
