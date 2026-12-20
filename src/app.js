/* Wodia · Box Training: diario de entrenos del box con sesiones, bloques, ejercicios y dibujos animados. */
(function () {
  'use strict';
  var Fig = window.Fig;
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  /* ---------- utilidades ---------- */
  function $(s, el) { return (el || document).querySelector(s); }
  function h(tag, a, k) {
    var el = document.createElement(tag);
    a = a || {};
    Object.keys(a).forEach(function (n) {
      var v = a[n];
      if (v == null || v === false) return;
      if (n === 'class') el.className = v;
      else if (n === 'text') el.textContent = v;
      else if (n === 'html') el.innerHTML = v;
      else if (n.slice(0, 2) === 'on') el.addEventListener(n.slice(2), v);
      else if (n === 'value') el.value = v;
      else el.setAttribute(n, v === true ? '' : v);
    });
    (function add(c) {
      if (c == null || c === false) return;
      if (Array.isArray(c)) { c.forEach(add); return; }
      el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    })(k);
    return el;
  }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function uid() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function slug(s) { return norm(s).replace(/ /g, '-').slice(0, 60) || 'ejercicio'; }
  function toNum(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function str(v, max) { return (v == null ? '' : String(v)).slice(0, max || 200); }
  function okId(s) { return typeof s === 'string' && /^[A-Za-z0-9_\-.~:@+]{1,120}$/.test(s) && s !== '.' && s !== '..'; }
  function fmtDate(f) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || '');
    if (!m) return f || '';
    try { return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return f; }
  }
  var DN = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];
  var DL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  var MN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function dParse(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; }
  function dStr(t) { var d = new Date(t); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
  function addDays(s, n) { return dStr(dParse(s) + n * 864e5); }
  function wd(s) { return (new Date(dParse(s)).getUTCDay() + 6) % 7; }
  function monday(s) { return addDays(s, -wd(s)); }
  function dayNum(s) { return +s.slice(8, 10); }
  function monIdx(s) { return +s.slice(5, 7) - 1; }
  function shortD(s) { return dayNum(s) + ' ' + MN[monIdx(s)].slice(0, 3); }
  function longD(s) { return DL[wd(s)] + ', ' + dayNum(s) + ' de ' + MN[monIdx(s)]; }
  var HRE = /^([01]\d|2[0-3]):[0-5]\d$/;
  function fixT(x) { x = String(x == null ? '' : x).trim(); if (/^\d:\d\d$/.test(x)) x = '0' + x; return HRE.test(x) ? x : ''; }
  /* Cada clase se guarda como "07:00-08:00" (o "07:00" si no tiene fin). */
  function cleanHoras(a) {
    var o = [], seen = {}, src = Array.isArray(a) ? a.slice(0, 24) : (typeof a === 'string' ? [a] : []);
    src.forEach(function (x) {
      var s = (x && typeof x === 'object') ? [x.ini, x.fin] : String(x == null ? '' : x).split(/\s*[-–]\s*/);
      var ini = fixT(s[0]), fin = fixT(s[1]);
      if (!ini || seen[ini]) return;
      seen[ini] = 1; o.push(ini + (fin && fin > ini ? '-' + fin : ''));
    });
    return o.sort().slice(0, 12);
  }
  function tMin(t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }
  function addMin(t, m) { var x = Math.max(0, Math.min(1439, tMin(t) + m)); return p2(Math.floor(x / 60)) + ':' + p2(x % 60); }
  function fmtH(v) { return String(v).replace('-', ' – '); }
  function nextHour(a) {
    var c = cleanHoras(a); if (!c.length) return '';
    var l = c[c.length - 1], dur = l.length > 5 ? tMin(l.slice(6)) - tMin(l.slice(0, 5)) : 60, ini = l.length > 5 ? l.slice(6) : addMin(l, 60);
    return ini + '-' + addMin(ini, dur || 60);
  }
  /* ---------- Tipos de bloque: cada uno pide sus datos, calcula los minutos y guarda su resultado ---------- */
  // [clave, nombre, grupo, explicación, nombre corto]
  var TIPOS = [
    ['', 'Normal', '', 'Ejercicios con su tiempo, series, repeticiones, peso y descanso.', ''],
    ['series', 'Series × reps', 'Fuerza', 'Las mismas series y repeticiones en cada ejercicio, con su descanso.', ''],
    ['rm', 'Buscar RM', 'Fuerza', 'Ir subiendo de peso hasta el máximo que puedas mover en las repeticiones marcadas.', 'RM'],
    ['emomf', 'EMOM de fuerza', 'Fuerza', 'Al empezar cada minuto haces las repeticiones marcadas, con el mismo peso o subiendo.', 'EMOM'],
    ['amrap', 'AMRAP', 'WOD', 'Tantas rondas y repeticiones como puedas en el tiempo marcado.', 'AMRAP'],
    ['emom', 'EMOM', 'WOD', 'Al empezar cada minuto haces lo que toca y descansas lo que te sobre.', 'EMOM'],
    ['fortime', 'For Time', 'WOD', 'Terminar todo lo más rápido posible, con un tiempo límite.', 'For Time'],
    ['rft', 'Rondas por tiempo (RFT)', 'WOD', 'Repetir la ronda las veces marcadas lo más rápido posible.', 'RFT'],
    ['tabata', 'Tabata', 'WOD', 'Trabajo y descanso cortos (20 s / 10 s) durante 8 rondas por ejercicio.', 'Tabata'],
    ['chipper', 'Chipper', 'WOD', 'Una lista larga de ejercicios que se hace de principio a fin una sola vez.', 'Chipper'],
    ['escalera', 'Escalera', 'WOD', 'Las repeticiones cambian en cada ronda: 21-15-9, 1-2-3-4…', 'Escalera'],
    ['deathby', 'Death By', 'WOD', 'El minuto 1 haces 1 repetición, el 2 haces 2… hasta que no llegues dentro del minuto.', 'Death By'],
    ['intervalos', 'Intervalos', 'WOD', 'Tiempo de trabajo y de descanso que se repite varias series.', 'Intervalos']
  ];
  // p: datos del bloque [clave, etiqueta, ejemplo]; ex: datos de cada ejercicio; res: resultado; min: de dónde salen los minutos
  var TCFG = {
    '': { ex: ['tiempo', 'series', 'reps', 'peso', 'descanso'] },
    series: { ex: ['series', 'reps', 'pct', 'peso', 'descanso'], res: ['Resultado', 'Peso usado, sensaciones…'] },
    rm: { p: [['rmReps', 'Máximo de', '1 rep'], ['dur', 'Tiempo (min)', '15']], ex: ['peso'], lab: { peso: 'Mejor peso' }, res: ['Mejor marca', '100 kg'], min: 'dur' },
    emomf: { p: [['dur', 'Minutos', '10'], ['cada', 'Cada (min)', '1']], ex: ['minuto', 'reps', 'pct', 'peso'], res: ['Resultado', 'Peso final, sensaciones…'], min: 'dur' },
    amrap: { p: [['dur', 'Minutos', '12']], ex: ['reps', 'peso'], res: ['Rondas + reps', '5 + 12'], min: 'dur' },
    emom: { p: [['dur', 'Minutos', '12'], ['cada', 'Cada (min)', '1']], ex: ['minuto', 'reps', 'peso'], res: ['Resultado', 'Todo completado'], min: 'dur' },
    fortime: { p: [['cap', 'Tiempo límite (min)', '15']], ex: ['reps', 'peso'], res: ['Tiempo final', '12:34'], min: 'cap' },
    rft: { p: [['rondas', 'Rondas', '5'], ['cap', 'Tiempo límite (min)', '20']], ex: ['reps', 'peso'], res: ['Tiempo final', '14:05'], min: 'cap' },
    tabata: { p: [['trab', 'Trabajo (s)', '20'], ['desc', 'Descanso (s)', '10'], ['rondas', 'Rondas', '8']], ex: ['peso'], res: ['Reps (la peor ronda)', '12'], min: 'tabata' },
    chipper: { p: [['cap', 'Tiempo límite (min)', '25']], ex: ['reps', 'peso'], res: ['Tiempo final', '18:40'], min: 'cap' },
    escalera: { p: [['esquema', 'Repeticiones', '21-15-9'], ['cap', 'Tiempo límite (min)', '12']], ex: ['peso'], res: ['Tiempo final', '8:15'], min: 'cap' },
    deathby: { p: [['inc', 'Suma cada minuto', '1 rep']], ex: ['peso'], res: ['Último minuto completo', '11'] },
    intervalos: { p: [['trab', 'Trabajo (min)', '3'], ['desc', 'Descanso (min)', '1'], ['rondas', 'Series', '5']], ex: ['reps', 'peso'], res: ['Resultado', 'Rondas, metros…'], min: 'int' }
  };
  var WKEYS = ['dur', 'cada', 'cap', 'rondas', 'trab', 'desc', 'esquema', 'rmReps', 'inc', 'punt'];
  var EXF = { pct: ['% 1RM', '75 o 60-70'], tiempo: ['Tiempo', '40 s'], series: ['Series', '4'], reps: ['Reps', '10'], peso: ['Peso', '40 kg'], descanso: ['Descanso', '1 min'], minuto: ['Minuto', '1'] };
  function cleanWod(w) {
    var o = {};
    if (w && typeof w === 'object') WKEYS.forEach(function (k) { if (w[k] != null && w[k] !== '') o[k] = str(w[k], 30); });
    return o;
  }
  /* ---------- marcas (1RM) y porcentajes ---------- */
  function rmId(name) { var ex = findEx(name); return ex ? ex.id : slug(name); }
  function rmOf(name) { var m = S.marcas[rmId(name)]; return m && m.kg > 0 ? m.kg : 0; }
  function kgRound(x) { return Math.round(x / 2.5) * 2.5; }
  function fmtKg(x) { return (Math.round(x * 10) / 10).toString().replace('.', ','); }
  function pctList(v) { return String(v || '').replace(/(\d),(\d)(?!\d)/g, '$1.$2').split(/[-–,;\/ ]+/).map(function (x) { return pnum(x); }).filter(function (x) { return x > 0 && x <= 150; }).slice(0, 12); }
  function pctKg(e) { var ps = pctList(e.pct), rm = rmOf(e.nombre); return ps.length && rm ? ps.map(function (x) { return fmtKg(kgRound(rm * x / 100)); }).join('-') + ' kg' : ''; }
  function pctText(e, withKg) {
    var ps = pctList(e.pct); if (!ps.length) return '';
    var t = ps.map(fmtKg).join('-') + '%';
    if (!withKg) return t;
    var kg = pctKg(e);
    return kg ? t + ' → ' + kg : t + ' del 1RM';
  }
  function normMarca(id, d) {
    d = d && typeof d === 'object' ? d : {};
    var hist = (Array.isArray(d.hist) ? d.hist : []).slice(-30).map(function (x) { x = x || {}; return { kg: toNum(x.kg, 0), fecha: /^\d{4}-\d{2}-\d{2}$/.test(x.fecha || '') ? x.fecha : '' }; }).filter(function (x) { return x.kg > 0; });
    return { id: id, kg: Math.max(0, toNum(d.kg, 0)), fecha: /^\d{4}-\d{2}-\d{2}$/.test(d.fecha || '') ? d.fecha : '', nombre: str(d.nombre, 80), hist: hist };
  }
  function setRm(name, kg, fecha) {
    var id = rmId(name), old = S.marcas[id], ex = findEx(name);
    var hist = old ? old.hist.concat(old.kg > 0 ? [{ kg: old.kg, fecha: old.fecha }] : []).slice(-30) : [];
    var doc = { kg: Math.round(kg * 10) / 10, fecha: fecha || todayStr(), nombre: ex ? ex.n : str(name, 80), hist: hist };
    S.marcas[id] = normMarca(id, doc);
    return Store.set('marcas', id, doc);
  }
  /* Al guardar un bloque «Buscar RM» con más peso que tu marca, pregunta si guardarlo */
  var RM_ASKED = {};
  function checkNewRm(s) {
    var cands = [];
    s.bloques.forEach(function (b) {
      if (b.tipo !== 'rm') return;
      var rr = pnum((b.wod || {}).rmReps); if (rr > 1) return; // solo 1RM
      var exs = b.ejercicios.filter(function (e) { return e.nombre.trim(); });
      exs.forEach(function (e) { var kg = pnum(e.peso); if (kg > 0) cands.push([e.nombre, kg]); });
      if (exs.length === 1 && pnum(b.res) > 0 && !(pnum(exs[0].peso) > 0)) cands.push([exs[0].nombre, pnum(b.res)]);
    });
    cands = cands.filter(function (c) { var k = rmId(c[0]) + '@' + c[1]; return c[1] > rmOf(c[0]) && !RM_ASKED[k]; });
    if (cands.length) { var tt = $('.toast'); if (tt) tt.remove(); }
    (function next() {
      var c = cands.shift(); if (!c) return;
      RM_ASKED[rmId(c[0]) + '@' + c[1]] = true;
      var ex = findEx(c[0]), old = rmOf(c[0]), nm = ex ? ex.n : c[0];
      ask({ title: '¡Nuevo RM!', text: nm + ': ' + fmtKg(c[1]) + ' kg' + (old ? ' (antes ' + fmtKg(old) + ' kg)' : '') + '. ¿Lo guardo en tus marcas?', ok: 'Guardar marca' }).then(function (ok) {
        if (ok) setRm(c[0], c[1], s.fecha).then(function () { toast('Marca guardada: ' + nm + ' ' + fmtKg(c[1]) + ' kg'); }, function () { toast('No se pudo guardar la marca'); });
        setTimeout(next, 250);
      });
    })();
  }
  function newBlock(n) { return { nombre: n, min: '', tipo: n === 'Fuerza' ? 'series' : '', wod: {}, res: '', ejercicios: [] }; }
  function tipoInfo(t) { for (var i = 0; i < TIPOS.length; i++) if (TIPOS[i][0] === (t || '')) return TIPOS[i]; return TIPOS[0]; }
  function pnum(v) { var m = /(\d+(?:[.,]\d+)?)/.exec(String(v == null ? '' : v)); return m ? parseFloat(m[1].replace(',', '.')) : NaN; }
  function autoMin(b) {
    var c = TCFG[b.tipo || ''], w = b.wod || {}, v;
    if (!c || !c.min) return null;
    if (c.min === 'tabata') v = Math.max(1, b.ejercicios.length) * (pnum(w.rondas) || 8) * ((pnum(w.trab) || 20) + (pnum(w.desc) || 10)) / 60;
    else if (c.min === 'int') { var r = pnum(w.rondas), t = pnum(w.trab), d = pnum(w.desc) || 0; if (!(r > 0 && t > 0)) return null; v = r * (t + d) - d; }
    else v = pnum(w[c.min]);
    return isFinite(v) && v > 0 ? Math.round(v * 2) / 2 : null;
  }
  function recalc(b) { var m = autoMin(b); if (m != null) b.min = m; }
  function mins(v) { v = String(v).trim(); return /[a-z']/i.test(v) ? v : v + ' min'; }
  function reps(v) { v = String(v).trim(); return /^\d+$/.test(v) ? v + (v === '1' ? ' rep' : ' reps') : v; }
  function tipoLine(b) {
    var w = b.wod || {}, t = b.tipo, p = [];
    function has(k) { return w[k] != null && String(w[k]).trim() !== ''; }
    if (t === 'amrap' && has('dur')) p.push(mins(w.dur));
    if ((t === 'emom' || t === 'emomf') && has('dur')) p.push(mins(w.dur) + (has('cada') && pnum(w.cada) !== 1 ? ', cada ' + mins(w.cada) : ''));
    if (t === 'rm' && has('rmReps')) p.push('máximo de ' + reps(w.rmReps));
    if (t === 'rft' && has('rondas')) p.push(w.rondas + ' rondas');
    if (t === 'escalera' && has('esquema')) p.push(w.esquema);
    if (t === 'tabata') p.push((w.trab || '20') + ' s / ' + (w.desc || '10') + ' s × ' + (w.rondas || '8'));
    if (t === 'intervalos' && has('rondas') && has('trab')) p.push(w.rondas + ' × ' + mins(w.trab) + ' de trabajo' + (has('desc') ? ' / ' + mins(w.desc) + ' de descanso' : ''));
    if (t === 'deathby' && has('inc')) p.push('+' + reps(w.inc) + ' cada minuto');
    if (/^(fortime|rft|chipper|escalera)$/.test(t) && has('cap')) p.push('límite ' + mins(w.cap));
    return p.join(' · ');
  }
  function tagOf(s) {
    var best = null;
    s.bloques.forEach(function (b) { var t = tipoInfo(b.tipo); if (t[4] && (!best || (t[2] === 'WOD' && best[0][2] !== 'WOD'))) best = [t, b]; });
    return best ? best[0][4] + (best[1].min ? ' ' + best[1].min + '′' : '') : '';
  }
  function exGrid(b, e, mini) {
    var c = TCFG[b.tipo || ''] || TCFG[''], lab = c.lab || {};
    return h('div', { class: 'grid5', style: '--n:' + Math.max(2, c.ex.length) }, c.ex.map(function (k) { return mini(lab[k] || EXF[k][0], k, e, EXF[k][1]); }));
  }
  function typeRow(b, minInput) {
    var c = TCFG[b.tipo || ''] || TCFG[''], sel = h('select', { class: 'i tsel', 'aria-label': 'Tipo de bloque' }), grp = {};
    TIPOS.forEach(function (t) {
      var opt = h('option', { value: t[0], text: t[1] });
      if ((b.tipo || '') === t[0]) opt.selected = true;
      if (!t[2]) sel.appendChild(opt);
      else { if (!grp[t[2]]) { grp[t[2]] = h('optgroup', { label: t[2] }); sel.appendChild(grp[t[2]]); } grp[t[2]].appendChild(opt); }
    });
    sel.addEventListener('change', function () { b.tipo = sel.value; recalc(b); touch(); drawEditor(); });
    var params = (c.p || []).map(function (p) {
      var inp = h('input', { class: 'i', value: b.wod[p[0]] || '', placeholder: p[2], maxlength: '30', autocomplete: 'off', inputmode: /esquema|rmReps|inc/.test(p[0]) ? 'text' : 'decimal', 'aria-label': p[1] });
      inp.addEventListener('input', function () {
        b.wod[p[0]] = inp.value;
        var m = autoMin(b);
        if (m != null) { b.min = m; minInput.value = String(m); refreshTotal(); }
        touch();
      });
      return h('label', { class: 'f' }, [p[1], inp]);
    });
    var punt = null;
    if (conRanking(b) && CLOUD && boxCoach()) {
      var def = PUNT_DEF[b.tipo], ps = h('select', { class: 'i', 'aria-label': 'Cómo se puntúa en el ranking' });
      ps.appendChild(h('option', { value: '', text: 'Lo normal: ' + PUNT[def][0].toLowerCase() }));
      PUNT_ALT.filter(function (k) { return k !== def; }).forEach(function (k) { var o = h('option', { value: k, text: PUNT[k][0] }); if (b.wod.punt === k) o.selected = true; ps.appendChild(o); });
      var pd = h('p', { class: 'tdesc', text: PUNT[puntOf(b)][1] });
      ps.addEventListener('change', function () { if (ps.value) b.wod.punt = ps.value; else delete b.wod.punt; pd.textContent = PUNT[puntOf(b)][1]; touch(); });
      var cu = h('input', { type: 'checkbox' }); cu.checked = !b.wod.noRk;
      cu.addEventListener('change', function () { if (cu.checked) delete b.wod.noRk; else b.wod.noRk = true; touch(); });
      punt = h('div', { class: 'bpunt' }, [h('label', { class: 'f' }, ['Ranking: se puntúa por', ps]), pd,
        h('label', { class: 'tf-ck bpunt-rk' }, [cu, h('span', { text: 'Suma puntos para el ranking del box' })])]);
    }
    return h('div', { class: 'bt' }, [
      h('label', { class: 'f' }, ['Tipo', sel]),
      h('p', { class: 'tdesc', text: tipoInfo(b.tipo)[3] }),
      params.length ? h('div', { class: 'bp', style: '--n:' + params.length }, params) : null,
      punt
    ]);
  }
  function resRow(b) {
    var c = TCFG[b.tipo || ''] || TCFG[''];
    if (!c.res) return null;
    var inp = h('input', { class: 'i', value: b.res || '', placeholder: c.res[1], maxlength: '80', autocomplete: 'off', 'aria-label': c.res[0] });
    inp.addEventListener('input', function () { b.res = inp.value; touch(); });
    return h('div', { class: 'bres' }, h('label', { class: 'f' }, [c.res[0], inp]));
  }
  /* ---------- Tipo de entreno (disciplina) y su color ---------- */
  var DISC = [['crossfit', 'Cross Training'], ['hyrox', 'Hyrox'], ['funcional', 'Funcional'], ['pump', 'Pump'], ['calistenia', 'Calistenia'], ['weightlifting', 'Weightlifting'], ['gymnastics', 'Gymnastics']];
  /* ---------- logo de Wodia: un disco de peso que sale como el sol ---------- */
  var LOGO_N = 0;
  function logoSVG(detail, cls, clip) {
    var n = ++LOGO_N, plate = '<g class="lg-plate">' +
      '<path d="M18 64 A32 32 0 0 1 82 64 Z" fill="#FF6A2B"/>' +
      '<path d="M21 64 A29 29 0 0 1 79 64" fill="none" stroke="#16181B" stroke-width="1.4" opacity=".3"/>' +
      '<path d="M37 64 A13 13 0 0 1 63 64 Z" fill="#DAD6CD"/>' +
      '<path class="lg-hole" d="M43.5 64 A6.5 6.5 0 0 1 56.5 64 Z"/>' +
      (detail ? '<path id="lgkg' + n + '" d="M32 64 A18 18 0 0 1 68 64" fill="none"/>' +
        '<text font-family="Archivo, sans-serif" font-weight="800" font-size="10" letter-spacing="1.3" fill="#FAF7F2"><textPath href="#lgkg' + n + '" startOffset="50%" text-anchor="middle">20 KG</textPath></text>' +
        '<circle cx="43.4" cy="57.4" r="1.3" fill="#16181B" opacity=".35"/><circle cx="56.6" cy="57.4" r="1.3" fill="#16181B" opacity=".35"/>' : '') + '</g>';
    if (clip) plate = '<clipPath id="lgclip' + n + '"><rect x="0" y="0" width="100" height="64"/></clipPath><g clip-path="url(#lgclip' + n + ')">' + plate + '</g>';
    return '<svg class="' + (cls || 'lg') + '" viewBox="0 0 100 100" aria-hidden="true">' + plate +
      '<g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><line x1="8" y1="64" x2="92" y2="64"/>' +
      '<g class="lg-rays"><line x1="50" y1="24" x2="50" y2="14"/><line x1="22" y1="36" x2="15" y2="29"/><line x1="78" y1="36" x2="85" y2="29"/></g>' +
      '<line x1="30" y1="76" x2="70" y2="76" stroke-width="3" opacity=".5"/></g></svg>';
  }
  function brandHTML() { return logoSVG(false) + '<span class="wm">WODIA</span>'; }
  // Tipos de clase propios del box (Box › Horario › «Tipos de clase»): clave «mi_» y 8 letras, con su nombre y su color.
  // DX los guarda: los del box (box: true) y los que vienen dentro de un entreno del diario (por si ya no estás en ese box).
  var DX = {};
  function discMine(d) { return typeof d === 'string' && /^mi_[0-9a-f]{8}$/.test(d); }
  function discOk(d) { if (discMine(d)) return d; for (var i = 0; i < DISC.length; i++) if (DISC[i][0] === d) return d; return 'crossfit'; }
  function discName(d) { d = discOk(d); if (discMine(d)) return DX[d] ? DX[d].n : 'Clase'; for (var i = 0; i < DISC.length; i++) if (DISC[i][0] === d) return DISC[i][1]; return ''; }
  function dcol(d) { return 'var(--d-' + discOk(d) + ',#8d8d92)'; }
  function dvar(d) { return '--dc:' + dcol(d); }
  function discRegBox(list) {
    Object.keys(DX).forEach(function (k) { if (DX[k].box) delete DX[k]; });
    (list || []).forEach(function (t) { if (discMine(t.clave) && /^#[0-9a-f]{6}$/.test(t.color || '')) DX[t.clave] = { n: String(t.nombre || '').slice(0, 30), c: t.color, id: t.id, hasta: t.hasta || null, box: true }; });
    discCss();
  }
  // el nombre y el color van también dentro del entreno (para quien lo tenga en su diario)
  function dxOk(d, x) {
    if (!discMine(d)) return undefined;
    if (x && typeof x === 'object' && typeof x.n === 'string' && /^#[0-9a-f]{6}$/.test(x.c || '')) {
      if (!DX[d]) { DX[d] = { n: x.n.slice(0, 30), c: x.c }; discCss(); }
      return { n: x.n.slice(0, 30), c: x.c };
    }
    return DX[d] ? { n: DX[d].n, c: DX[d].c } : undefined;
  }
  // sus colores, como los de Wodia: de día un poco más oscuros si son muy claros, de noche más claros si son muy oscuros
  function cDay(c) { for (var t = 0; t <= 1.001; t += 0.05) { var m = cMix(c, '#000000', t); if (cCon(m, '#faf7f2') >= 1.9) return m; } return '#000000'; }
  var DXCSS = '';
  function discCss() {
    var a = [], b = [];
    Object.keys(DX).forEach(function (k) { var c = DX[k].c; a.push('--d-' + k + ':' + cDay(c)); b.push('--d-' + k + ':' + (cCon(c, '#1f2125') >= 2.4 ? c : cNight(c))); });
    var css = a.length ? ':root{' + a.join(';') + '}:root.dark,.proj{' + b.join(';') + '}@media (prefers-color-scheme:dark){:root:not(.light){' + b.join(';') + '}}' : '';
    if (css === DXCSS) return; DXCSS = css;
    var el = document.getElementById('dx-css');
    if (!el) { el = document.createElement('style'); el.id = 'dx-css'; document.head.appendChild(el); }
    el.textContent = css;
  }
  function discChip(d) { return h('span', { class: 'dchip', style: dvar(d) }, [h('i', { class: 'dd', 'aria-hidden': 'true' }), discName(d)]); }
  var toastT = 0;
  function toast(msg) {
    var old = $('.toast'); if (old) old.remove();
    var t = h('div', { class: 'toast', role: 'status', text: msg });
    document.body.appendChild(t);
    clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, 3200);
  }

  /* ---------- guardado: base de datos de la página, o este navegador si no está disponible ---------- */
  var Store = { mode: 'local', db: null, dl: null, subs: {} };
  function localRead(col) { try { return JSON.parse(localStorage.getItem('cf_' + col) || '{}') || {}; } catch (e) { return {}; } }
  function localWrite(col, o) { try { localStorage.setItem('cf_' + col, JSON.stringify(o)); } catch (e) {} }
  function localNotify(col) {
    var o = localRead(col), docs = Object.keys(o).map(function (id) { var d = o[id]; d = d && typeof d === 'object' ? d : {}; return Object.assign({}, d, { id: id }); });
    (Store.subs[col] || []).forEach(function (cb) { cb(docs, { fromCache: false }); });
  }
  Store.init = function () {
    var cl = window.claude;
    function useCap(name) {
      if (!cl || typeof cl.use !== 'function') return Promise.resolve(null);
      return Promise.race([Promise.resolve(cl.use(name)).catch(function () { return null; }), new Promise(function (r) { setTimeout(function () { r(null); }, 10000); })]);
    }
    return Promise.all([useCap('db'), useCap('downloads')]).then(function (r) {
      Store.db = r[0] || null; Store.dl = r[1] || null; Store.mode = Store.db ? 'db' : 'local';
      // en la app instalada, pedir al sistema que no borre los datos guardados
      if (window.CF_APP && !Store.db) { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} }
    });
  };
  Store.sub = function (col, cb) {
    if (Store.db) {
      return Store.db.collection(col).onSnapshot(function (snap) {
        cb(snap.docs.map(function (d) { return Object.assign({}, d.data(), { id: d.id }); }), snap.metadata || {});
      }, function () { cb(null, { error: true }); });
    }
    (Store.subs[col] = Store.subs[col] || []).push(cb);
    localNotify(col);
    return function () {};
  };
  Store.set = function (col, id, data) {
    if (Store.db) return Store.db.doc(col + '/' + id).set(data);
    var o = localRead(col); o[id] = data; localWrite(col, o); localNotify(col); nbQueue(col, id, data); return Promise.resolve();
  };
  Store.del = function (col, id) {
    if (Store.db) return Store.db.doc(col + '/' + id).delete();
    var o = localRead(col); delete o[id]; localWrite(col, o); localNotify(col); nbQueue(col, id, null); return Promise.resolve();
  };

  /* ---------- datos ---------- */
  var QUICK = ['Calentamiento', 'Fuerza', 'Técnica', 'WOD', 'Accesorios', 'Vuelta a la calma', 'Otro'];
  var S = { view: 'hoy', sessions: [], custom: [], marcas: {}, loaded: false, fresh: false, slow: false, lib: null, cat: 'all', q: '', editing: null, touched: false, timer: 0, idx: null, day: null, dayRet: 'ses', editRet: 'ses', wkN: 6, moN: 4, us: {}, pos: {}, favs: {} };

  function normSes(id, d) {
    d = d && typeof d === 'object' ? d : {};
    var bl = Array.isArray(d.bloques) ? d.bloques.slice(0, 20) : [];
    return {
      id: id, fecha: /^\d{4}-\d{2}-\d{2}$/.test(d.fecha || '') ? d.fecha : todayStr(), titulo: str(d.titulo, 80), disc: discOk(d.disc), dx: dxOk(d.disc, d.dx), notas: str(d.notas, 2000), horas: cleanHoras(d.horas != null ? d.horas : d.hora),
      creado: toNum(d.creado, 0), mod: toNum(d.mod, 0),
      bloques: bl.map(function (b) {
        b = b && typeof b === 'object' ? b : {};
        var ex = Array.isArray(b.ejercicios) ? b.ejercicios.slice(0, 60) : [];
        return {
          nombre: str(b.nombre, 60), min: (b.min === '' || b.min == null) ? '' : toNum(b.min, 0),
          tipo: Object.prototype.hasOwnProperty.call(TCFG, b.tipo) ? b.tipo : '', wod: cleanWod(b.wod), res: str(b.res, 80),
          ejercicios: ex.map(function (e) {
            e = e && typeof e === 'object' ? e : {};
            var o = { nombre: str(e.nombre, 80), tiempo: str(e.tiempo, 30), series: str(e.series, 20), reps: str(e.reps, 30), peso: str(e.peso, 30), descanso: str(e.descanso, 30), minuto: str(e.minuto, 20), pct: str(e.pct, 30), ud: e.ud === 'cal' || e.ud === 'm' || e.ud === 'reps' ? e.ud : '', notas: str(e.notas, 300) };
            // más series del mismo ejercicio (p. ej. 3×2 al 80 % y luego 3×4 al 70 %)
            var sets = (Array.isArray(e.sets) ? e.sets : []).slice(0, 8).map(function (x) {
              x = x && typeof x === 'object' ? x : {};
              return { series: str(x.series, 20), reps: str(x.reps, 30), pct: str(x.pct, 30), peso: str(x.peso, 30), descanso: str(x.descanso, 30), minuto: str(x.minuto, 20), tiempo: str(x.tiempo, 30) };
            });
            if (sets.length) o.sets = sets;
            return o;
          })
        };
      })
    };
  }
  function normCustom(id, d) {
    d = d && typeof d === 'object' ? d : {};
    return {
      id: id, nombre: str(d.nombre, 80), cat: str(d.cat, 10), tip: str(d.tip, 600), loop: !!d.loop,
      alias: (Array.isArray(d.alias) ? d.alias : []).slice(0, 12).map(function (a) { return str(a, 60); }),
      lab: (Array.isArray(d.lab) ? d.lab : []).slice(0, 6).map(function (a) { return str(a, 40); }),
      f: (Array.isArray(d.f) ? d.f : []).slice(0, 6).filter(function (x) { return x && typeof x === 'object'; }),
      m: (Array.isArray(d.m) ? d.m : []).slice(0, 32).filter(function (x) { return typeof x === 'number' || (x && typeof x === 'object' && !Array.isArray(x)); }),
      md: toNum(d.md, 0) || null, ti: d.ti == null ? null : toNum(d.ti, 0),
      ik: (Array.isArray(d.ik) ? d.ik : []).filter(function (x) { return x === 'A' || x === 'A2' || x === 'L' || x === 'L2'; })
    };
  }
  function serialize(s) {
    return { fecha: s.fecha, disc: discOk(s.disc), dx: dxOk(s.disc, s.dx), horas: cleanHoras(s.horas), titulo: s.titulo, notas: s.notas, creado: s.creado, mod: s.mod, bloques: s.bloques };
  }
  function totalMin(s) { return s.bloques.reduce(function (a, b) { return a + (toNum(b.min, 0) || 0); }, 0); }
  function nEx(s) { return s.bloques.reduce(function (a, b) { return a + b.ejercicios.length; }, 0); }

  /* ---------- biblioteca ---------- */
  function buildLib() {
    var map = {}, order = [];
    Fig.LIB.forEach(function (e) { map[e.id] = e; order.push(e.id); });
    S.custom.forEach(function (c) {
      var base = map[c.id], hasF = c.f.length > 0;
      var o = {
        id: c.id, n: c.nombre || (base && base.n) || c.id, cat: c.cat || (base && base.cat) || 'otr',
        alias: c.alias.length ? c.alias : (base ? base.alias : []), tip: c.tip || (base && base.tip) || '',
        lab: c.lab.length ? c.lab : (base ? base.lab : []), f: hasF ? c.f : (base ? base.f : []),
        loop: hasF ? c.loop : !!(base && base.loop), custom: true, also: base ? base.also : undefined, para: base ? base.para : undefined,
        m: hasF ? (c.m.length ? c.m : undefined) : (base ? base.m : undefined), md: hasF ? (c.md || undefined) : (base ? base.md : undefined),
        ti: hasF ? (c.ti == null ? undefined : c.ti) : (base ? base.ti : undefined), ik: hasF ? (c.ik.length ? c.ik : undefined) : (base ? base.ik : undefined),
        v2: hasF ? undefined : (base ? base.v2 : undefined), ent: hasF ? undefined : (base ? base.ent : undefined)
      };
      if (!base) order.push(c.id);
      map[c.id] = o;
    });
    var list = order.map(function (id) { return map[id]; }), idx = {};
    list.forEach(function (e) {
      [e.n].concat(e.alias || []).forEach(function (nm) {
        [nm, String(nm).replace(/\s*\([^)]*\)\s*/g, ' '), (String(nm).match(/\(([^)]*)\)/) || [])[1]].forEach(function (x) { var k = norm(x); if (k && !idx[k]) idx[k] = e; });
      });
    });
    S.lib = { list: list, idx: idx };
  }
  function lib() { if (!S.lib) buildLib(); return S.lib; }
  function findEx(name) {
    var k = norm(name); if (!k) return null;
    var L = lib(); return L.idx[k] || L.idx[k.replace(/s$/, '')] || null;
  }
  // Solo el catálogo de Wodia (sin los ejercicios propios de cada uno)
  var OFFI = null;
  function offEx(name) {
    if (!OFFI) { OFFI = {}; (Fig.LIB || []).forEach(function (e) { [e.n].concat(e.alias || []).forEach(function (a) { var k = norm(a); if (k && !OFFI[k]) OFFI[k] = e; }); }); }
    var k = norm(name); if (!k) return null;
    return OFFI[k] || OFFI[k.replace(/s$/, '')] || null;
  }
  /* Ejercicios que alguien crea o escribe y no están en Wodia: le llegan al administrador (una vez por nombre y persona) */
  function ejAvisar(items, origen, box) {
    if (!CLOUD || !nbOn() || admMode()) return;
    var u = nbUser(); if (!u || !u.id) return;
    var key = 'cf_ejav_' + u.id, seen = {}, out = [], ks = [];
    try { seen = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) {}
    (items || []).forEach(function (it) {
      var nm = String(it && it.n || '').replace(/\s+/g, ' ').trim(), k = norm(nm);
      if (nm.length < 3 || nm.length > 80 || !/[a-z]/.test(k) || offEx(nm) || seen[k] || ks.indexOf(k) >= 0) return;
      ks.push(k); out.push({ n: nm, cat: it.cat || '', tip: it.tip || '' });
    });
    if (!out.length) return;
    nbRpc('ej_nuevo_avisar', { p_items: out.slice(0, 30), p_origen: origen || 'entreno', p_box: box || null }).then(function () {
      try {
        var s2 = JSON.parse(localStorage.getItem(key) || '{}') || {};
        ks.slice(0, 30).forEach(function (k) { s2[k] = 1; });
        var all = Object.keys(s2); if (all.length > 400) { var s3 = {}; all.slice(-300).forEach(function (k) { s3[k] = 1; }); s2 = s3; }
        localStorage.setItem(key, JSON.stringify(s2));
      } catch (e) {}
    }, function () {});
  }
  function ejAvisarSes(s, origen, box) {
    if (!s || !s.bloques) return;
    var items = [];
    s.bloques.forEach(function (b) { (b.ejercicios || []).forEach(function (x) {
      if (!x || !x.nombre) return;
      var c = (S.custom || []).filter(function (c) { return norm(c.nombre) === norm(x.nombre); })[0];
      items.push({ n: x.nombre, cat: c ? c.cat : '', tip: c ? c.tip : '' });
    }); });
    ejAvisar(items, origen, box);
  }
  function suggest(q, max) {
    var n = norm(q); if (!n) return [];
    var words = n.split(' '), res = [];
    lib().list.forEach(function (e) {
      var best = 9;
      [e.n].concat(e.alias || []).forEach(function (nm, k) {
        nm = norm(nm); var p = nm.indexOf(n), sc = 9;
        if (nm === n) sc = -1;  // se llama exactamente así (nombre u otro nombre): el primero
        else if (p === 0) sc = k === 0 ? 0 : 1;
        else if (p > 0) sc = nm.charAt(p - 1) === ' ' ? 2 : 3;
        else if (words.length > 1 && words.every(function (w) { return nm.indexOf(w) >= 0; })) sc = 4;
        if (sc < best) best = sc;
      });
      if (best < 9) res.push([best, e]);
    });
    res.sort(function (a, b) { return a[0] - b[0] || (isFav(b[1].id) ? 1 : 0) - (isFav(a[1].id) ? 1 : 0); });  // a igualdad, tus favoritos y luego el orden de la biblioteca
    return res.slice(0, max || 8).map(function (r) { return r[1]; });
  }
  // Recomendados según el bloque: calentamiento, fuerza o WOD (por el nombre del bloque; si no, por su tipo)
  var KIND = {
    cal: { n: 'calentamiento', de: 'de calentamiento', tab: 'Calentamiento', cats: ['mov', 'car'],
      ids: ['remo', 'air-bike', 'comba', 'correr', 'skierg', 'pvc-pass-through', 'worlds-greatest-stretch', 'leg-swings', 'arm-circles', 'inchworm', 'glute-bridge', 'sentadilla-al-aire',
        'jump-squats', 'escaladores', 'plancha', 'dead-bug', 'bird-dog', 'samson-stretch', 'quadruped-rockback', 'scap-pull-up', 'knee-to-wall', 'good-morning'] },
    fue: { n: 'fuerza', de: 'de fuerza', tab: 'Fuerza', cats: ['bar', 'wl', 'kb', 'pes'],
      ids: ['sentadilla-trasera', 'sentadilla-frontal', 'peso-muerto', 'press-estricto', 'push-press', 'press-de-banca', 'power-clean', 'clean', 'power-snatch', 'snatch', 'clean-and-jerk',
        'split-jerk', 'push-jerk', 'romanian-deadlift', 'remo-con-barra', 'sentadilla-overhead', 'hang-clean', 'hang-snatch', 'goblet-squat', 'kb-deadlift'] },
    wod: { n: 'el WOD', de: 'del WOD', tab: 'WOD', cats: ['gim', 'gym', 'cal', 'kb', 'pes', 'hyx', 'car', 'bar'],
      ids: ['thruster', 'wall-ball', 'burpee', 'kettlebell-swing', 'comba', 'remo', 'dominada', 'toes-to-bar', 'salto-al-cajon', 'flexion', 'air-bike', 'dumbbell-snatch', 'power-clean',
        'chest-to-bar', 'handstand-push-up', 'box-step-up', 'devil-press', 'sentadilla-al-aire', 'abdominal', 'bar-muscle-up'] }
  };
  function blkKind(b) {
    var n = norm(b && b.nombre);
    if (/calent|movilid|activac|vuelta a la calma|estiram|warm|mobility/.test(n)) return 'cal';
    if (/fuerza|tecnic|accesor|strength|halterof|levantam|olimpic/.test(n)) return 'fue';
    if (/wod|metcon|amrap|emom|for ?time|chipper|tabata|finisher|conditioning|acondicionam/.test(n)) return 'wod';
    if (b && (b.tipo === 'series' || b.tipo === 'rm' || b.tipo === 'emomf')) return 'fue';
    return 'wod';
  }
  function exById(id) { var L = lib(); return L.list.filter(function (e) { return e.id === id; })[0] || null; }
  function kindRecs(kind) { return KIND[kind].ids.map(exById).filter(Boolean); }
  function catName(id) { var c = Fig.CATS.filter(function (x) { return x[0] === id; })[0]; return c ? c[1] : 'Mis ejercicios'; }
  function tIdx(ex) { var n = ex.f ? ex.f.length : 0, i = ex.ti != null ? ex.ti : (n > 1 ? 1 : 0); return Math.max(0, Math.min(n - 1, i | 0)); }
  function thumbHTML(ex) { return figHTML(ex, tIdx(ex)); }
  function figHTML(ex, i) { try { return Fig.svgKey(ex, i, { cls: 'fig', label: ex.n }); } catch (e) { return ''; } }
  function hasPic(ex) { return !!(ex && ex.f && ex.f.length); }

  /* ---------- favoritos, más usados y progresiones ---------- */
  var NV = ['', 'Básico', 'Intermedio', 'Avanzado', 'Élite'];
  function isFav(id) { return !!(S.favs && S.favs[id]); }
  function nFavs() { return Object.keys(S.favs || {}).length; }
  function favToggle(ex) {
    var on = !isFav(ex.id);
    S.favs = Object.assign({}, S.favs || {});
    if (on) S.favs[ex.id] = Date.now(); else delete S.favs[ex.id];
    (on ? Store.set('favoritos', ex.id, { t: Date.now() }) : Store.del('favoritos', ex.id)).catch(function () { toast('No se pudo guardar'); });
    toast(on ? '★ Añadido a tus favoritos' : 'Quitado de tus favoritos');
    return on;
  }
  // los favoritos primero, sin cambiar el orden de los demás
  function favFirst(arr) { return arr.filter(function (e) { return isFav(e.id); }).concat(arr.filter(function (e) { return !isFav(e.id); })); }
  function favList(skip) { return lib().list.filter(function (e) { return isFav(e.id) && !(skip && skip(e)); }); }
  // cuántas veces sale cada ejercicio en tus entrenos (el diario de cada uno)
  function exUso() {
    var c = {};
    (sesVis() || []).forEach(function (s) { (s.bloques || []).forEach(function (b) { (b.ejercicios || []).forEach(function (x) { var ex = findEx(x.nombre); if (ex) c[ex.id] = (c[ex.id] || 0) + 1; }); }); });
    return c;
  }
  function masUsados(max) {
    var c = exUso();
    return lib().list.filter(function (e) { return c[e.id] >= 2; }).sort(function (a, b) { return c[b.id] - c[a.id]; }).slice(0, max || 10).map(function (e) { return { ex: e, n: c[e.id] }; });
  }
  function exFams(ex) { return (Fig.FAM || []).filter(function (f) { return f.s.indexOf(ex.id) >= 0; }); }

  /* ---------- animación del detalle ---------- */
  // once: segundos que dura si se ve una sola vez (cómo se llega a una postura); end: lo que pasa al acabar
  var anim = { raf: 0, ex: null, host: null, t: 0, prev: 0, playing: false, speed: 1, once: 0, end: null };
  function stopAnim() { anim.playing = false; anim.once = 0; anim.end = null; if (anim.raf) cancelAnimationFrame(anim.raf); anim.raf = 0; }
  function drawAnim() { try { anim.host.innerHTML = Fig.svgFrame(anim.ex, Fig.pose(anim.ex, anim.t), { cls: 'fig', label: anim.ex.n }); } catch (e) {} }
  function startAnim() {
    if (!anim.ex || !anim.host) return;
    var once = anim.once, end = anim.end;
    stopAnim(); anim.once = once; anim.end = end; anim.playing = true; anim.prev = performance.now();
    (function tick(now) {
      if (!anim.playing) return;
      anim.t += Math.min(0.1, Math.max(0, (now - anim.prev) / 1000)) * anim.speed; anim.prev = now;
      if (anim.once && anim.t >= anim.once) { var cb = anim.end; stopAnim(); if (cb) cb(); return; }
      drawAnim();
      anim.raf = requestAnimationFrame(tick);
    })(anim.prev);
  }

  /* Dibujos que repiten el ejercicio sin parar (solo los que están a la vista) */
  var Live = { list: [], raf: 0, io: null, t0: 0, last: 0 };
  function liveTick(now) {
    Live.raf = 0;
    if (document.hidden) return;
    if (now - Live.last >= 33) {
      Live.last = now;
      var t = (now - Live.t0) / 1000, keep = [];
      Live.list.forEach(function (it) {
        if (!it.el.isConnected) { if (Live.io) Live.io.unobserve(it.el); return; }
        keep.push(it);
        if (it.vis) { try { it.el.innerHTML = Fig.svgFrame(it.ex, Fig.pose(it.ex, t), { cls: 'fig', label: it.ex.n }); } catch (e) {} }
      });
      Live.list = keep;
    }
    if (Live.list.length) Live.raf = requestAnimationFrame(liveTick);
  }
  function liveAdd(el, ex) {
    if (reduce || !ex || !(Fig.period(ex) > 0)) return;
    var it = { el: el, ex: ex, vis: true };
    if (typeof IntersectionObserver !== 'undefined') {
      if (!Live.io) Live.io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { var x = en.target._live; if (x) x.vis = en.isIntersecting; });
      }, { rootMargin: '80px' });
      it.vis = false; el._live = it; Live.io.observe(el);
    }
    Live.list.push(it);
    if (!Live.t0) Live.t0 = performance.now();
    if (!Live.raf) Live.raf = requestAnimationFrame(liveTick);
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && Live.list.length && !Live.raf) Live.raf = requestAnimationFrame(liveTick);
  });

  /* ---------- ventanas ---------- */
  var modalEl = null, lastFocus = null, modalEnd = null, modalGuard = null;
  function closeModal() {
    modalGuard = null;
    stopAnim(); anim.ex = null; anim.host = null;
    if (modalEl) { modalEl.remove(); modalEl = null; }
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
    var cb = modalEnd; modalEnd = null; if (cb) cb();
    // si mientras estaba abierta llegaron datos nuevos (por ejemplo, el box), se repinta al cerrarla
    if (S.rrPend) setTimeout(function () { if (!modalEl && S.rrPend) { S.rrPend = false; rerender(true); } }, 0);
  }
  // onEnd: se llama al cerrar la ventana, se cierre como se cierre
  function openModal(sheet, onEnd) {
    closeModal(); lastFocus = document.activeElement; modalEnd = onEnd || null;
    modalEl = h('div', { class: 'modal', onclick: function (ev) { if (ev.target === modalEl && !(modalGuard && modalGuard())) closeModal(); } }, sheet);
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
    document.body.appendChild(modalEl);
    var f = $('button,input,select,textarea', sheet); if (f) f.focus();
  }
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && modalEl && !(modalGuard && modalGuard())) closeModal(); });
  function ask(o) {
    return new Promise(function (res) {
      function end(v) { closeModal(); res(v); }
      openModal(h('div', { class: 'sheet' }, [
        h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { end(false); } }),
        h('h3', { text: o.title }), h('p', { class: 'muted', text: o.text || '' }),
        h('div', { class: 'bar', style: 'margin-top:14px' }, [
          h('button', { class: 'btn ' + (o.danger ? 'danger' : 'pri') + ' grow', type: 'button', text: o.ok || 'Aceptar', onclick: function () { end(true); } }),
          h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { end(false); } })
        ])
      ]));
    });
  }

  // La otra vista de un ejercicio (de frente o desde arriba), con sus propios fotogramas y su ritmo
  function exV2(ex) {
    if (!ex || !ex.v2 || !ex.v2.f || !ex.v2.f.length) return ex;
    if (!ex._v2) {
      var o = {}, k; for (k in ex) if (k !== '_v2') o[k] = ex[k];
      ['f', 'lab', 'loop', 'm', 'md', 'ti', 'ik', 'ng'].forEach(function (k2) { o[k2] = ex.v2[k2]; });
      o.v2 = null; o.ent = null; ex._v2 = o;
    }
    return ex._v2;
  }
  function openDetail(ex) {
    stopAnim(); anim.ex = null; anim.speed = 1;
    var stage = null;
    var star = h('button', { class: 'x ex-star', type: 'button', 'aria-pressed': isFav(ex.id) ? 'true' : 'false', 'aria-label': isFav(ex.id) ? 'Quitar de favoritos' : 'Añadir a favoritos', text: isFav(ex.id) ? '★' : '☆' });
    star.onclick = function () { var on = favToggle(ex); star.textContent = on ? '★' : '☆'; star.setAttribute('aria-pressed', on ? 'true' : 'false'); star.setAttribute('aria-label', on ? 'Quitar de favoritos' : 'Añadir a favoritos'); };
    var kids = [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      star,
      h('h3', { text: ex.n }), h('div', { class: 'muted small', text: catName(ex.cat) })
    ];
    var picBox = null, paintPic = null, cur = null;
    if (hasPic(ex)) {
      picBox = h('div', { class: 'ex-pic' });
      // dibujo animado, botones y pasos de una vista (la de siempre o la otra: de frente o desde arriba)
      paintPic = function (e2, live) {
        stopAnim(); anim.ex = null; cur = null; picBox.textContent = '';
        var st = h('div', { class: 'stage' }); picBox.appendChild(st); stage = st;
        if (Fig.period(e2) > 0) {
          st.innerHTML = Fig.svgFrame(e2, Fig.pose(e2, 0), { cls: 'fig', label: e2.n });
          var pb = h('button', { class: 'btn sm', type: 'button', text: reduce ? 'Reproducir' : 'Pausar' });
          pb.addEventListener('click', function () {
            if (anim.playing) { stopAnim(); pb.textContent = 'Reproducir'; } else { startAnim(); pb.textContent = 'Pausar'; }
          });
          var slow = anim.speed !== 1, sb = h('button', { class: 'btn sm', type: 'button', 'aria-pressed': slow ? 'true' : 'false', text: slow ? 'Velocidad normal' : 'Lento' });
          sb.addEventListener('click', function () {
            anim.speed = anim.speed === 1 ? 0.4 : 1;
            sb.setAttribute('aria-pressed', anim.speed === 1 ? 'false' : 'true');
            sb.textContent = anim.speed === 1 ? 'Lento' : 'Velocidad normal';
            if (!anim.playing) { startAnim(); pb.textContent = 'Pausar'; }
          });
          picBox.appendChild(h('div', { class: 'bar' }, [pb, sb]));
          anim.ex = e2; anim.host = st; anim.t = 0; cur = { e: e2, st: st };
          if (live && !reduce) startAnim();
        } else if (Fig.entry(e2)) {
          // postura que se aguanta: sale quieta y, al pulsar, se ve cómo se llega a ella (una vez)
          var en = Fig.entry(e2), last = en.f.length - 1, T = Fig.period(en);
          var still = function () { try { st.innerHTML = Fig.svgFrame(en, en.f[last], { cls: 'fig', label: e2.n }); } catch (e) {} };
          still();
          var eb = h('button', { class: 'btn sm pri', type: 'button', text: '▶ Cómo se llega' });
          var play = function () {
            if (anim.playing) return;
            anim.ex = en; anim.host = st; anim.t = 0; anim.speed = 1; anim.once = T;
            anim.end = function () { still(); eb.disabled = false; eb.textContent = '↻ Verlo otra vez'; st.classList.remove('is-playing'); };
            eb.disabled = true; st.classList.add('is-playing'); startAnim();
          };
          eb.addEventListener('click', play);
          st.classList.add('ent-st'); st.setAttribute('title', 'Pulsa para ver cómo se llega');
          st.addEventListener('click', play);
          picBox.appendChild(h('div', { class: 'bar' }, [eb]));
          var efr = h('div', { class: 'frames' });
          en.f.forEach(function (p, i) {
            var svg = ''; try { svg = Fig.svgFrame(en, p, { cls: 'fig', label: e2.n }); } catch (e) {}
            efr.appendChild(h('figure', i === last ? { class: 'is-end' } : null, [h('div', { html: svg }), h('figcaption', { text: (i + 1) + (en.lab[i] ? ' · ' + en.lab[i] : '') })]));
          });
          picBox.appendChild(efr);
          return;
        } else st.innerHTML = figHTML(e2, 0);
        var fr = h('div', { class: 'frames' });
        e2.f.forEach(function (_, i) {
          fr.appendChild(h('figure', null, [h('div', { html: figHTML(e2, i) }), h('figcaption', { text: (i + 1) + (e2.lab && e2.lab[i] ? ' · ' + e2.lab[i] : '') })]));
        });
        picBox.appendChild(fr);
      };
      var v2 = exV2(ex);
      if (v2 !== ex) {
        var vbs = [];
        var vw = h('div', { class: 'ex-vw', role: 'group', 'aria-label': 'Vista del dibujo' }, [[ex.vista || 'De lado', ex], [ex.v2.vista || 'De frente', v2]].map(function (o, k) {
          var b = h('button', { class: 'ex-vb' + (k ? '' : ' on'), type: 'button', 'aria-pressed': k ? 'false' : 'true', text: o[0] });
          b.addEventListener('click', function () {
            if (b.classList.contains('on')) return;
            vbs.forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
            paintPic(o[1], true);
          });
          vbs.push(b); return b;
        }));
        kids.push(vw);
      }
      kids.push(picBox);
      paintPic(ex, false);
    } else {
      kids.push(h('div', { class: 'nodraw' }, 'Todavía no tiene dibujo. Pídele a Claude que dibuje «' + ex.n + '» y aparecerá aquí.'));
    }
    // progresión: de más fácil a más difícil, con el escalado
    exFams(ex).slice(0, 3).forEach(function (f) {
      var i = f.s.indexOf(ex.id), prev = i > 0 ? exById(f.s[i - 1]) : null, next = i < f.s.length - 1 ? exById(f.s[i + 1]) : null;
      kids.push(h('section', { class: 'ex-prog', 'aria-label': 'Progresión: ' + f.n }, [
        h('div', { class: 'ex-prog-h' }, [h('b', { text: 'Progresión · ' + f.n }), h('span', { class: 'muted small', text: 'Paso ' + (i + 1) + ' de ' + f.s.length })]),
        h('ol', { class: 'ex-lad' }, f.s.map(function (id, k) {
          var e2 = exById(id); if (!e2) return null;
          return h('li', { class: k === i ? 'on' : '' }, k === i ? h('span', { class: 'ex-step', 'aria-current': 'step', text: e2.n }) : h('button', { class: 'ex-step', type: 'button', text: e2.n, onclick: function () { openDetail(e2); } }));
        })),
        prev || next ? h('div', { class: 'ex-pn' }, [
          prev ? h('button', { class: 'btn sm', type: 'button', onclick: function () { openDetail(prev); } }, [h('span', { text: '‹ Más fácil' }), h('i', { text: prev.n })]) : h('span'),
          next ? h('button', { class: 'btn sm', type: 'button', onclick: function () { openDetail(next); } }, [h('span', { text: 'Más difícil ›' }), h('i', { text: next.n })]) : null]) : null,
        f.esc ? h('p', { class: 'ex-esc' }, [h('b', { text: 'Escalado: ' }), f.esc]) : null
      ]));
    });
    if (ex.mat) kids.push(h('p', { class: 'ex-mat' }, [h('b', { text: 'Material: ' }), ex.mat]));
    if (ex.tip || ex.mus || ex.nv) kids.push(h('details', { class: 'ex-info' }, [h('summary', { text: 'Información' }), h('dl', null, [
      ex.nv ? h('div', null, [h('dt', { text: 'Nivel' }), h('dd', null, h('span', { class: 'ex-nv nv' + ex.nv, text: NV[ex.nv] }))]) : null,
      ex.tip ? h('div', null, [h('dt', { text: 'Cómo se hace' }), h('dd', { text: ex.tip })]) : null,
      ex.mus ? h('div', null, [h('dt', { text: 'Músculos' }), h('dd', { text: ex.mus })]) : null])]));
    // relación calentamiento ↔ ejercicio de fuerza
    var L0 = lib().list, byId = {}; L0.forEach(function (e) { byId[e.id] = e; });
    var rel = ex.para ? ex.para.map(function (id) { return byId[id]; }).filter(Boolean) : L0.filter(function (w) { return w.para && w.para.indexOf(ex.id) >= 0; });
    if (rel.length) kids.push(h('div', { class: 'rel' }, [h('span', { class: 'rel-l', text: ex.para ? 'Calienta para' : 'Para calentar' })].concat(rel.map(function (r) {
      return h('button', { class: 'chipbtn sm', type: 'button', text: r.n, onclick: function () { openDetail(r); } });
    }))));
    if (ex.alias && ex.alias.length) kids.push(h('p', { class: 'muted small', text: 'También: ' + ex.alias.join(', ') }));
    if (ex.custom) {
      kids.push(h('div', { class: 'bar', style: 'margin-top:12px' }, h('button', {
        class: 'btn danger sm', type: 'button', text: 'Quitar de mi lista',
        onclick: function () {
          ask({ title: 'Quitar ejercicio', text: '«' + ex.n + '» se quitará de tu lista de ejercicios. Los entrenos ya guardados no cambian.', ok: 'Quitar', danger: true }).then(function (ok) {
            if (!ok) return;
            Store.del('ejercicios', ex.id).then(function () { toast('Ejercicio quitado'); }, function () { toast('No se pudo quitar'); });
          });
        }
      })));
    }
    var sheet = h('div', { class: 'sheet ex-sheet' }, kids);
    openModal(sheet, function () { if (S.view === 'ex') rerender(false); });
    if (cur) { anim.ex = cur.e; anim.host = cur.st; anim.t = 0; if (!reduce) startAnim(); }
  }

  function openAddEx(prefill) {
    var name = h('input', { class: 'i', value: prefill || '', placeholder: 'Nombre del ejercicio', maxlength: '80', 'aria-label': 'Nombre del ejercicio' });
    var cat = h('select', { class: 'i', 'aria-label': 'Categoría' }, Fig.CATS.map(function (c) { return h('option', { value: c[0], text: c[1] }); }).concat([h('option', { value: 'otr', text: 'Otros', selected: true })]));
    var tip = h('textarea', { class: 'i', placeholder: 'Cómo se hace (opcional)', maxlength: '600', 'aria-label': 'Cómo se hace' });
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Nuevo ejercicio' }),
      h('p', { class: 'muted small', text: 'Se añade a tu lista sin dibujo. Si quieres que tenga uno, pídeselo a Claude.' }),
      h('div', { style: 'display:grid;gap:10px;margin-top:10px' }, [
        h('label', { class: 'f' }, ['Nombre', name]), h('label', { class: 'f' }, ['Categoría', cat]), h('label', { class: 'f' }, ['Cómo se hace', tip])
      ]),
      h('div', { class: 'bar', style: 'margin-top:14px' }, [
        h('button', {
          class: 'btn pri grow', type: 'button', text: 'Guardar ejercicio',
          onclick: function () {
            var nm = name.value.trim();
            if (!nm) { name.focus(); return; }
            var ex = findEx(nm);
            if (ex) { closeModal(); toast('Ese ejercicio ya está en la lista'); openDetail(ex); return; }
            var id = slug(nm);
            Store.set('ejercicios', id, { nombre: nm, cat: cat.value, tip: tip.value.trim(), alias: [], creado: Date.now() }).then(function () {
              closeModal(); toast('Ejercicio guardado');
              ejAvisar([{ n: nm, cat: cat.value, tip: tip.value.trim() }], 'lista');
            }, function () { toast('No se pudo guardar'); });
          }
        }),
        h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: closeModal })
      ])
    ]));
  }

  /* ---------- guardado de la sesión que se edita ---------- */
  var Q = {}, qBusy = false, waiters = [];
  function settle(ok) { var w = waiters; waiters = []; w.forEach(function (x) { (ok ? x[0] : x[1])(); }); }
  function setStatus(t) { var el = $('#st'); if (el) el.textContent = t; }
  function drain() {
    if (qBusy) return; qBusy = true;
    (function next() {
      var ids = Object.keys(Q);
      if (!ids.length) { qBusy = false; settle(true); return; }
      var id = ids[0], data = Q[id]; delete Q[id];
      Store.set('sesiones', id, data).then(function () { setStatus('Guardado'); next(); }, function () {
        if (!Q[id]) Q[id] = data;
        qBusy = false; setStatus('No se pudo guardar');
        if (waiters.length) settle(false); else toast('No se pudo guardar. Se reintentará con el próximo cambio.');
      });
    })();
  }
  function isIndId(id) { return String(id || '').indexOf('in-') === 0; }  // copia de un entreno individual: se guarda en el box, nunca en el diario
  function queueSave(ses) { if (ses._bx || isIndId(ses.id)) return; Q[ses.id] = serialize(ses); drain(); }  // _bx: borrador del box (se guarda en el box, no en el diario)
  function flushSave(ses) { if (ses._bx || isIndId(ses.id)) return Promise.resolve(); return new Promise(function (res, rej) { waiters.push([res, rej]); queueSave(ses); }); }
  /* Botón «Guardar sesión»: guarda al momento, avisa y vuelve (el guardado automático sigue funcionando) */
  function saveSession() {
    var s = S.editing; if (!s) return;
    if (S.bxEd) { bxPublish(); return; }
    if (S.timer) { clearTimeout(S.timer); S.timer = 0; }
    S.touched = true; s.mod = Date.now(); setStatus('Guardando…');
    var btn = $('#savebtn'); if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    flushSave(s).then(function () { toast('Sesión guardada ✓'); backFromEditor(); checkNewRm(s); ejAvisarSes(s, 'entreno'); if (boxCoach() && BX.pubNext === s.id && !BX.pub[s.id]) { BX.pubNext = null; boxPublish(s, false); } }, function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar sesión'; }
      toast('No se pudo guardar. Revisa la conexión y vuelve a pulsar «Guardar sesión».');
    });
  }
  function touch() {
    if (!S.editing) return;
    if (S.bxEd) { S.touched = true; setStatus('Guardando borrador…'); clearTimeout(S.bxT); S.bxT = setTimeout(function () { S.bxT = 0; bxSave().catch(function () {}); }, 900); return; }
    S.touched = true; S.editing.mod = Date.now(); setStatus('Guardando…');
    var ses = S.editing; clearTimeout(S.timer);
    S.timer = setTimeout(function () { S.timer = 0; queueSave(ses); }, 700);
  }

  /* ---------- pantallas ---------- */
  var ICON = {
    doc: '<svg viewBox="0 0 24 24"><path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M9.5 12h6M9.5 15.5h6"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.8 20c.8-3.8 3.6-6 7.2-6s6.4 2.2 7.2 6"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>',
    guia: '<svg viewBox="0 0 24 24"><path d="M12 6.5C10.3 5.2 7.8 4.6 4 4.8v13.4c3.8-.2 6.3.4 8 1.7 1.7-1.3 4.2-1.9 8-1.7V4.8c-3.8-.2-6.3.4-8 1.7z"/><path d="M12 6.5v13.4"/></svg>',
    card: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="M3 10h18"/><path d="M7 15h4"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/><path d="M12 14.6v2.2"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 5.1A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M20.5 3.5 3.5 10.4l6.8 3.2 3.2 6.9z"/><path d="M20.5 3.5 10.3 13.6"/></svg>',
    tribu: '<svg viewBox="0 0 24 24"><path d="M12 21.5c-4 0-6.8-2.7-6.8-6.4 0-3.2 2.1-5.4 3.8-7.3.3 1.8 1.3 3 2.6 3.5-.3-3 1-5.8 3.5-8.1.3 3.2 1.7 5.2 3 7 1 1.4 1.7 3 1.7 4.9 0 3.7-2.8 6.4-7.8 6.4z"/><path d="M12 21.5c-1.8 0-3-1.2-3-2.9 0-1.5 1-2.5 2-3.4.2 1 .9 1.7 1.7 1.8.1-1.2.6-2.1 1.4-2.8.8 1.3 1.7 2.4 1.7 4.1 0 1.8-1.3 3.2-3.8 3.2z"/></svg>',
    compes: '<svg viewBox="0 0 24 24"><path d="M8 3h8l-2.2 6h-3.6z"/><path d="M9.3 3 7.5 9M14.7 3l1.8 6"/><circle cx="12" cy="15" r="5.5"/><path d="m12 12.4.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M5 4h3.5l1.6 4.2-2.2 1.4a11 11 0 0 0 6.5 6.5l1.4-2.2L20 15.5V19a1.8 1.8 0 0 1-2 1.8A16 16 0 0 1 3.2 6 1.8 1.8 0 0 1 5 4z"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M4 19.5l1.3-3.9A8 8 0 1 1 8.6 19z"/><path d="M9 10.5h6M9 13.5h4"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24"><path d="M13.5 3.5v11.2a3.3 3.3 0 1 1-3.3-3.3"/><path d="M13.5 3.5c.4 2.6 2.4 4.6 5 4.8"/></svg>',
    facebook: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M15.5 8H14a2 2 0 0 0-2 2v10.5M9.5 13.5h5.5"/></svg>',
    youtube: '<svg viewBox="0 0 24 24"><rect x="2.8" y="5.8" width="18.4" height="12.4" rx="4"/><path d="M10.3 9.4l4.4 2.6-4.4 2.6z"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.4 5.3 3.4 8.5s-1 6.1-3.4 8.5c-2.4-2.4-3.4-5.3-3.4-8.5s1-6.1 3.4-8.5z"/></svg>',
    diario: '<svg viewBox="0 0 24 24"><path d="M5 5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2z"/><path d="M5 20a1.5 1.5 0 0 0 1.5 1.5H19V18M9 7.5h6M9 11h4"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2"/></svg>',
    sunrise: '<svg viewBox="0 0 24 24"><path d="M3 18h18M6 21h12M7 18a5 5 0 0 1 10 0"/><path d="M12 3v6M9.5 5.5 12 3l2.5 2.5M4.6 11.6l1.4 1.4M19.4 11.6 18 13"/></svg>',
    sunset: '<svg viewBox="0 0 24 24"><path d="M3 18h18M6 21h12M7 18a5 5 0 0 1 10 0"/><path d="M12 3v6M9.5 6.5 12 9l2.5-2.5M4.6 11.6l1.4 1.4M19.4 11.6 18 13"/></svg>',
    mega: '<svg viewBox="0 0 24 24"><path d="M3.5 10v4a1 1 0 0 0 1 1H7l6 4.5v-15L7 9H4.5a1 1 0 0 0-1 1z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    admin: '<svg viewBox="0 0 24 24"><path d="M4 20h16"/><path d="M7 16v-4M12 16V6M17 16V9.5"/></svg>',
    abox: '<svg viewBox="0 0 24 24"><path d="M3.5 20.5h17"/><path d="M5 20.5V9.2L12 4.5l7 4.7v11.3"/><path d="M9.5 20.5v-5h5v5"/></svg>',
    adudas: '<svg viewBox="0 0 24 24"><path d="M4.5 5.5h15v10.5h-8l-4.5 3.5v-3.5h-2.5z"/><path d="M10 9.2a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6.9v.3"/><circle cx="12" cy="14.2" r=".5"/></svg>',
    conta: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9.5 9v11"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/></svg>',
    acta: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2"/><path d="M16 5.3a3 3 0 0 1 0 5.6M18 14.6c1.6.7 2.7 2.4 3 4.9"/></svg>',
    box: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2"/><path d="M16 5.3a3 3 0 0 1 0 5.6M18 14.6c1.6.7 2.7 2.4 3 4.9"/></svg>',
    rm: '<svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20.5h7M9.5 17h5"/></svg>',
    hoy: '<svg viewBox="0 0 24 24"><path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/></svg>',
    ses: '<svg viewBox="0 0 24 24"><rect x="2.5" y="7" width="19" height="10" rx="2"/><path d="M8.8 7v10M15.2 7v10"/></svg>',
    mes: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h0M12 14h0M16 14h0M8 17.5h0M12 17.5h0"/></svg>',
    ex: '<svg viewBox="0 0 24 24"><path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/></svg>',
    anuevos: '<svg viewBox="0 0 24 24"><path d="M5.5 10v8M2.5 12.5v3M14.5 10v8M17.5 12.5v3M5.5 14h9"/><path d="M19 2.5v6M16 5.5h6"/></svg>',
    cp: '<svg viewBox="0 0 24 24"><path d="M12 4v11M8 11.5l4 4 4-4M5 20h14"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
    timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="14" r="7.5"/><path d="M12 14V10.5M9.5 2.5h5M12 2.5v4M18.5 7.5l1.5-1.5"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    tv: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    cast: '<svg viewBox="0 0 24 24"><path d="M3 8V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12a8 8 0 0 1 8 8M3 16a4 4 0 0 1 4 4M3 20h.01"/></svg>'
  };
  function chip() {
    if (Store.mode === 'local') return window.CF_APP ? null : h('span', { class: 'chip warn', text: 'Solo en este dispositivo' });
    if (!S.loaded) return h('span', { class: 'chip', text: 'Cargando…' });
    if (S.slow && !S.fresh) return h('span', { class: 'chip warn', text: 'Sin conexión' });
    return null;
  }
  /* Modo claro / oscuro: la app empieza en oscuro; la página de Claude sigue al sistema hasta que se elija */
  function themeNow() {
    var r = document.documentElement;
    if (r.classList.contains('dark')) return 'dark';
    if (r.classList.contains('light')) return 'light';
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) { return 'light'; }
  }
  function applyTheme(t) {
    var r = document.documentElement;
    r.classList.toggle('dark', t === 'dark'); r.classList.toggle('light', t === 'light');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', themeNow() === 'dark' ? '#121315' : '#f3f1ec');
  }
  (function () { var t = null; try { t = localStorage.getItem('cf_theme'); } catch (e) {} applyTheme(t || (window.CF_APP ? 'dark' : 'auto')); })();
  function toggleTheme() {
    var t = themeNow() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('cf_theme', t); } catch (e) {}
    applyTheme(t); render();
  }
  /* Colores de cada box (los elige su coach): principal = lo que se pulsa y los títulos;
     secundario (opcional) = títulos, firma, bordes, fondo de arriba y tele. Sin colores = naranja y negro de Wodia. */
  function hx2rgb(x) { x = String(x || '').replace('#', ''); return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)]; }
  function rgb2hx(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function cLum(x) { var k = [0.2126, 0.7152, 0.0722]; return hx2rgb(x).reduce(function (a, v, i) { v /= 255; return a + k[i] * (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); }, 0); }
  function cCon(a, b) { var x = cLum(a), y = cLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function cInk(x) { return cCon(x, '#16120c') >= cCon(x, '#ffffff') ? '#16120c' : '#ffffff'; }
  function cMix(a, b, t) { var p = hx2rgb(a), q = hx2rgb(b); return rgb2hx(p.map(function (v, i) { return v + (q[i] - v) * t; })); }
  // el color para textos sobre un fondo: se aclara u oscurece lo justo para que se lea (4,5 a 1)
  function cText(x, bg) { var to = cLum(bg) < 0.2 ? '#ffffff' : '#000000'; for (var t = 0; t <= 1.001; t += 0.05) { var c = cMix(x, to, t); if (cCon(c, bg) >= 4.5) return c; } return to; }
  function cHsl(x) {
    var c = hx2rgb(x).map(function (v) { return v / 255; }), mx = Math.max.apply(null, c), mn = Math.min.apply(null, c), l = (mx + mn) / 2, d = mx - mn, hh = 0, sa = 0;
    if (d) { sa = d / (1 - Math.abs(2 * l - 1)); hh = mx === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; hh *= 60; }
    return [hh, sa, l];
  }
  // ¿se parece al rojo de los avisos o al verde de «hecho» de la app?
  function cKind(x) { var q = cHsl(x); if (q[1] < 0.35 || q[2] < 0.2 || q[2] > 0.82) return ''; if (q[0] >= 345 || q[0] <= 14) return 'rojo'; if (q[0] >= 95 && q[0] <= 165) return 'verde'; return ''; }
  function cDist(a, b) { var p = hx2rgb(a), q = hx2rgb(b); return Math.sqrt(p.reduce(function (t, v, i) { return t + (v - q[i]) * (v - q[i]); }, 0)); }
  var BXT = null;
  function boxThemeBox() { return CLOUD && nbOn() && !admMode() && BX.cur && BX.me && BX.me.rol !== 'pausa' && BX.me.rol !== 'pendiente' ? BX.cur : null; }
  // de noche, un color muy oscuro se aclara lo justo para que se vea sobre el fondo
  function cNight(c) { for (var t = 0; t <= 1.001; t += 0.05) { var m = cMix(c, '#ffffff', t); if (cCon(m, '#1f2125') >= 2.4) return m; } return '#ffffff'; }
  function cTx(c, bgs) { return bgs.reduce(function (x, bg) { return cText(x, bg); }, c); }
  function cRgba(c, a) { return 'rgba(' + hx2rgb(c).join(',') + ',' + a + ')'; }
  var BG_L = ['#ffffff', '#faf7f2', '#f0ece4'], BG_D = ['#16181b', '#1f2125', '#272a2f'];
  // Reparto: el principal (botones, día elegido, iconos y tus datos) y el secundario (títulos, firma, bordes,
  // fondo de arriba). Sin secundario, todo va con el principal. Sin colores: naranja y negro de Wodia.
  function boxPal(c1, c2) {
    var n1 = cCon(c1, '#1f2125') >= 2.4 ? c1 : cNight(c1), s = c2 || c1, sn = c2 && cCon(c2, '#1f2125') >= 2.4 ? c2 : n1;
    return { p: c1, pi: cInk(c1), pt: cTx(c1, BG_L), pn: n1, pni: cInk(n1), pnt: cTx(n1, BG_D), s: s, st: cTx(s, BG_L), sn: sn, snt: cTx(sn, BG_D) };
  }
  function boxTheme() {
    var on = !admMode() && (!CLOUD || nbOn()), b = on ? boxThemeBox() : null, c1 = b && b.color1 || '', c2 = c1 && b.color2 || '', lg = b && b.logo || '';
    var k = (on ? '1' : '0') + c1 + c2 + lg.length + lg.slice(-16);
    if (k === BXT) return; BXT = k;
    var r = document.documentElement, st = r.style;
    r.classList.toggle('dz', on);
    ['--bxa-l', '--bxai-l', '--bxat-l', '--bxa-d', '--bxai-d', '--bxat-d', '--xs-l', '--xst-l', '--xg-l', '--xs-d', '--xst-d', '--xg-d', '--c2', '--c2ink'].forEach(function (x) { st.removeProperty(x); });
    if (!c1) return;
    var q = boxPal(c1, c2);
    st.setProperty('--bxa-l', q.p); st.setProperty('--bxai-l', q.pi); st.setProperty('--bxat-l', q.pt);
    st.setProperty('--bxa-d', q.pn); st.setProperty('--bxai-d', q.pni); st.setProperty('--bxat-d', q.pnt);
    st.setProperty('--xs-l', q.s); st.setProperty('--xst-l', q.st); st.setProperty('--xg-l', cRgba(q.s, 0.26));
    st.setProperty('--xs-d', q.sn); st.setProperty('--xst-d', q.snt); st.setProperty('--xg-d', cRgba(q.sn, 0.16));
    if (c2) { st.setProperty('--c2', c2); st.setProperty('--c2ink', cInk(c2)); }
  }
  // logo de fondo: el del box si tiene; si no tiene colores, el de Wodia (el grande, el de la pantalla de inicio)
  /* Logos con fondo liso (un JPG con su fondo blanco, por ejemplo): para el logo de fondo se quita ese fondo,
     también en los huecos de dentro, y así no se ve un cuadrado. Solo cambia cómo se ve: el logo guardado no se toca. */
  var LCUT = {};
  function logoKey(src) { return src.length + src.slice(-24); }
  function logoCut(src) {
    var k = logoKey(src);
    return new Promise(function (res) {
      if (k in LCUT) { res(LCUT[k]); return; }
      function done(d) { LCUT[k] = d; res(d); }
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth, hh = img.naturalHeight, s = Math.min(1, 256 / Math.max(w, hh, 1));
          w = Math.max(1, Math.round(w * s)); hh = Math.max(1, Math.round(hh * s));
          var cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
          var g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, hh);
          var id = g.getImageData(0, 0, w, hh), d = id.data, edge = [], x, y, i;
          for (x = 0; x < w; x++) { edge.push(x, (hh - 1) * w + x); }
          for (y = 1; y < hh - 1; y++) { edge.push(y * w, y * w + w - 1); }
          // si el borde ya es transparente, el logo ya tiene su forma
          var tr = edge.filter(function (p) { return d[p * 4 + 3] < 128; }).length;
          if (tr > edge.length * 0.1) { done(''); return; }
          // el color del fondo: el que más se repite en el borde (tiene que ser casi todo el borde)
          var B = {};
          edge.forEach(function (p) { var q = p * 4, c = (d[q] >> 4) + '-' + (d[q + 1] >> 4) + '-' + (d[q + 2] >> 4), o = B[c] || (B[c] = { n: 0, r: 0, g: 0, b: 0 }); o.n++; o.r += d[q]; o.g += d[q + 1]; o.b += d[q + 2]; });
          var top = Object.keys(B).map(function (c) { return B[c]; }).sort(function (a, b) { return b.n - a.n; })[0];
          var bg = [top.r / top.n, top.g / top.n, top.b / top.n];
          function dist(p) { var q = p * 4; return Math.sqrt((d[q] - bg[0]) * (d[q] - bg[0]) + (d[q + 1] - bg[1]) * (d[q + 1] - bg[1]) + (d[q + 2] - bg[2]) * (d[q + 2] - bg[2])); }
          var T = 42, near = edge.filter(function (p) { return dist(p) < T; }).length;
          if (near < edge.length * 0.6) { done(''); return; }
          // se quita todo lo del color del fondo, también los huecos de dentro (el centro de una «O», entre letras…)
          var N = w * hh, ds = new Float32Array(N), p;
          for (p = 0; p < N; p++) ds[p] = dist(p);
          for (p = 0; p < N; p++) {
            if (ds[p] < T) { d[p * 4 + 3] = 0; continue; }
            if (ds[p] >= T * 2.2) continue;
            // borde suave: solo junto a lo que se ha quitado
            x = p % w; y = (p - x) / w;
            if ((x > 0 && ds[p - 1] < T) || (x < w - 1 && ds[p + 1] < T) || (y > 0 && ds[p - w] < T) || (y < hh - 1 && ds[p + w] < T))
              d[p * 4 + 3] = Math.round(d[p * 4 + 3] * (ds[p] - T) / (T * 1.2));
          }
          g.putImageData(id, 0, 0);
          done(cv.toDataURL('image/png'));
        } catch (e) { done(''); }
      };
      img.onerror = function () { done(''); };
      img.src = src;
    });
  }
  function dzLogo() {
    var b = boxThemeBox();
    if (b && b.logo && /^data:image\/(png|jpeg|webp);base64,/.test(b.logo)) {
      var im = h('img', { alt: '' }), k = logoKey(b.logo);
      if (k in LCUT) im.src = LCUT[k] || b.logo;
      else { im.style.visibility = 'hidden'; logoCut(b.logo).then(function (d) { im.src = d || b.logo; im.style.visibility = ''; }); }
      return h('span', { class: 'dz-lg' }, [im]);
    }
    if (b && b.color1) return null;
    return h('span', { class: 'dz-lg dz-wd', html: logoSVG(true, 'lg', true) });
  }
  function boxIni(n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }
  function boxLogoEl(b, cls, c1) {
    if (b.logo && /^data:image\/(png|jpeg|webp);base64,/.test(b.logo)) { var im = h('img', { class: 'bxl bxl-img ' + (cls || '') + (/^data:image\/jpeg/.test(b.logo) ? ' op' : ''), alt: '' }); im.src = b.logo; logoTone(im); return im; }
    return h('span', { class: 'bxl bxl-i ' + (cls || ''), 'aria-hidden': 'true', style: c1 ? 'background:' + c1 + ';color:' + cInk(c1) : '', text: boxIni(b.nombre) });
  }
  // Logo del box: pequeño (hasta 256 px); si es PNG con fondo transparente se mantiene
  function boxLogoFile(file) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type || '')) { rej(new Error('no_imagen')); return; }
      var url = URL.createObjectURL(file), img = new Image(), png = /png|webp|svg|gif/.test(file.type || '');
      img.onload = function () {
        try {
          for (var m = 256; m >= 80; m = Math.round(m * 0.8)) {
            var w = img.naturalWidth || 256, hh = img.naturalHeight || 256, k = Math.min(1, m / Math.max(w, hh));
            var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(hh * k));
            var g = cv.getContext('2d');
            if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); }
            g.drawImage(img, 0, 0, cv.width, cv.height);
            var d = png ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.88);
            if (d.length >= 58000 && png) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); d = cv.toDataURL('image/jpeg', 0.88); }
            if (d.length < 58000) { URL.revokeObjectURL(url); res(d); return; }
          }
          throw new Error('logo_grande');
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('no_imagen')); };
      img.src = url;
    });
  }
  // Los colores principales de un logo (hasta 4, distintos entre sí)
  function logoColors(src) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () {
        try {
          var n = 48, cv = document.createElement('canvas'); cv.width = n; cv.height = n;
          var g = cv.getContext('2d'); g.drawImage(img, 0, 0, n, n);
          var d = g.getImageData(0, 0, n, n).data, B = {};
          for (var i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 160) continue;
            var k = (d[i] >> 5) + '-' + (d[i + 1] >> 5) + '-' + (d[i + 2] >> 5), x = B[k] || (B[k] = { n: 0, r: 0, g: 0, b: 0 });
            x.n++; x.r += d[i]; x.g += d[i + 1]; x.b += d[i + 2];
          }
          var L = Object.keys(B).map(function (k) { var x = B[k], c = rgb2hx([x.r / x.n, x.g / x.n, x.b / x.n]), q = cHsl(c); return { n: x.n, c: c, w: x.n * (0.35 + q[1]) * (q[2] > 0.94 || q[2] < 0.06 ? 0.25 : 1) }; });
          L.sort(function (a, b) { return b.w - a.w; });
          var out = [];
          L.forEach(function (x) { if (out.length < 4 && x.n >= 6 && out.every(function (o) { return cDist(o, x.c) > 70; })) out.push(x.c); });
          res(out);
        } catch (e) { rej(e); }
      };
      img.onerror = function () { rej(new Error('no_imagen')); };
      img.src = src;
    });
  }
  function topbar() {
    var dark = themeNow() === 'dark';
    var me = CLOUD && nbOn() ? myPerfil() : null;
    var adm = me && admMode();
    var bb = boxThemeBox(), idt = bb && (bb.logo || bb.color1);
    var brand = idt ? h('div', { class: 'brand bxb' }, [boxLogoEl(bb, 'sm', bb.color1), h('div', { class: 'bxb-t' }, [h('span', { class: 'bxb-n', text: bb.nombre }), h('span', { class: 'bxb-s', text: 'con Wodia' })])]) : h('div', { class: 'brand', html: brandHTML() });
    return h('header', { class: 'top' }, [brand, h('div', { class: 'tops' }, [chip(),
      adm ? null : h('button', { class: 'thm', type: 'button', 'aria-label': 'Cronómetro', title: 'Cronómetro', onclick: openTimerSetup, html: ICON.timer }),
      h('button', { class: 'thm', type: 'button', 'aria-label': dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro', title: dark ? 'Modo claro' : 'Modo oscuro', onclick: toggleTheme, html: dark ? ICON.sun : ICON.moon }),
      me ? chatBtn() : null,
      me ? bellBtn() : null,
      me ? h('button', { class: 'av-btn' + (S.view === 'perfil' ? ' on' : ''), type: 'button', 'aria-label': 'Mi perfil', title: 'Mi perfil', onclick: openPerfil }, avatarEl(me.foto, me.nombre ? me.nombre + ' ' + me.apellidos : (nbUser().email || '?'), 'sm')) : null])]);
  }
  function tabs() {
    var adm = CLOUD && admMode();
    var cur = S.view === 'day' ? S.dayRet : S.view === 'admin' && !adm ? 'box' : S.view === 'chat' ? S.chatRet : S.view === 'prog' ? (PG.ret || 'box') : S.view;
    if (cur === 'ses' || cur === 'mes') cur = 'diario';
    function tb(id, label) {
      return h('button', { type: 'button', 'data-tab': id, 'aria-current': cur === id ? 'true' : 'false', onclick: function () { if (S.view !== id && ltGuard(function () { var b = document.querySelector('nav.tabs button[data-tab="' + id + '"]'); if (b) b.click(); })) return; if (id === 'compes' && S.view !== 'compes') cpEnter(); if (id === 'conta' && S.view !== 'conta' && !Object.keys(CT.dirty).length && !CT.saving) CT.filas = null; if (ADM_TABS[id] && S.view !== id) { if (Date.now() - (BX.admAt || 0) > 60000) admForget(); if (id === 'abox') { BX.admOpen = {}; BX.admQ = ''; } if (id === 'acta') { BX.actQ = ''; BX.actMore = false; } if (id === 'adudas') BX.duF = ''; if (id === 'anuevos') BX.ejF = ''; } if (id === 'diario') id = diarioVista() === 'mes' ? 'mes' : 'ses'; if (S.view !== id) { var stu = stuMode(); if (stu && id === 'hoy') { BX.date = todayStr(); BX.tab = 'dia'; BX.stripStart = null; } S.view = id; render(); scrTo(0); if (id === 'box' || (stu && id === 'hoy')) boxRefresh(); } }, html: (id === 'compes' ? ICON.tribu : ICON[id]) + '<span>' + label + '</span>' + (id === 'compes' && CP.nuevas ? '<b class="tab-n" aria-hidden="true">' + (CP.nuevas > 9 ? '9+' : CP.nuevas) + '</b>' : '') + (id === 'adudas' && admDudN() ? '<b class="tab-n" aria-hidden="true">' + (admDudN() > 9 ? '9+' : admDudN()) + '</b>' : '') + (id === 'anuevos' && admEjN() ? '<b class="tab-n" aria-hidden="true">' + (admEjN() > 9 ? '9+' : admEjN()) + '</b>' : '') + (id === 'abox' && admPetN() ? '<b class="tab-n" aria-hidden="true">' + (admPetN() > 9 ? '9+' : admPetN()) + '</b>' : '') });
    }
    var stu = CLOUD && !adm && stuMode();
    var cps = CLOUD && nbOn() ? tb('compes', 'Tribu') : null;
    var items = adm ? [tb('admin', 'Resumen'), tb('abox', 'Boxes'), tb('acta', 'Cuentas'), tb('conta', '<span class="tl">Contabilidad</span><span class="ts">Contab.</span>'), tb('adudas', 'Dudas'), tb('anuevos', 'Nuevos'), tb('ex', 'Ejercicios'), cps] : stu ? [tb('hoy', 'Hoy'), tb('cal', 'Calendario'), tb('ex', 'Ejercicios'), tb('rm', 'Marcas'), cps, tb('box', 'Mi box')]
      : [tb('hoy', 'Hoy'), CLOUD ? tb('box', 'Box') : null, tb('diario', 'Mi diario'), tb('ex', 'Ejercicios'), tb('rm', 'Marcas'), cps, CLOUD && nbOn() ? null : tb('cp', 'Copia')];  // con cuenta, la copia está en Mi perfil
    var nTabs = items.filter(Boolean).length;
    return h('nav', { class: 'tabs' + (!adm && nTabs >= 7 ? ' t7' : '') + (adm ? ' t8' : ''), 'aria-label': 'Secciones' }, h('div', { class: 'in' }, items));
  }
  function newSession(fecha) {
    return { id: uid(), fecha: fecha || todayStr(), disc: S.lastDisc || 'crossfit', horas: [], titulo: '', notas: '', creado: Date.now(), mod: Date.now(), bloques: ['Calentamiento', 'Fuerza', 'WOD'].map(function (n) { return newBlock(n); }) };
  }

  /* ---------- Wodia Plus: sin Plus ves los entrenos de los últimos 7 días; de 7 a 29 días quedan bloqueados y a los 30 se borran ---------- */
  var PL = (function () { try { var o = JSON.parse(localStorage.getItem('cf_plus') || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })();
  function plUid() { return CLOUD && nbOn() ? nbUser().id : ''; }
  function plOn() { return !!(CLOUD && PL.activo); }
  function plMine() { return PL.u === plUid(); }
  // ¿se le aplica el límite a quien usa la app ahora? (sin Plus, sin box y sin ser administrador)
  function plLimit() { return !!(plOn() && plMine() && !PL.plus && !PL.box && !PL.admin); }
  function plAge(f) { var a = Date.parse(String(f) + 'T12:00:00'), b = Date.parse(todayStr() + 'T12:00:00'); return isNaN(a) ? 0 : Math.round((b - a) / 864e5); }
  function plLocked(s) { return plLimit() && plAge(s.fecha) >= 7; }
  function sesVis() { return plLimit() ? S.sessions.filter(function (s) { return plAge(s.fecha) < 7; }) : S.sessions; }
  function plLoad(force) {
    if (!CLOUD) return;
    if (!force && Date.now() - (S.plAt || 0) < 300000 && PL.u === plUid()) return;
    S.plAt = Date.now();
    var uid = plUid();
    var p = uid ? nbRpc('plus_estado', {}) : nbRaw('/rest/v1/rpc/plus_activo', { method: 'POST', body: {}, anon: true }).then(function (r) { return { activo: r === true }; });
    p.then(function (r) {
      if (!r || typeof r !== 'object' || uid !== plUid()) return;
      var pr = Number(r.precio), pa = Number(r.precio_anual), n = { u: uid, activo: !!r.activo, plus: !!r.plus, hasta: r.hasta || null, box: !!r.box, admin: !!r.admin, precio: pr > 0 ? pr : null, anual: pa > 0 ? pa : null };
      var ch = JSON.stringify(n) !== JSON.stringify({ u: PL.u, activo: !!PL.activo, plus: !!PL.plus, hasta: PL.hasta || null, box: !!PL.box, admin: !!PL.admin, precio: PL.precio || null, anual: PL.anual || null });
      PL = n; S.plOk = uid; try { localStorage.setItem('cf_plus', JSON.stringify(PL)); } catch (e) {}
      if (ch) { S.idx = null; if (S.view !== 'edit' && !modalEl) render(); }
      plPurge();
    }, function () { S.plAt = 0; });
  }
  // los entrenos de 30 días o más se borran (también en la cuenta; el servidor lo hace además cada noche)
  function plPurge() {
    // solo con el estado recién preguntado al servidor en esta sesión (nunca con lo guardado de otra vez)
    if (!plLimit() || !S.loaded || S.plOk !== plUid()) return;
    var old = S.sessions.filter(function (s) { return plAge(s.fecha) >= 30; });
    if (!old.length) return;
    if (Store.db) { old.forEach(function (s) { Store.db.doc('sesiones/' + s.id).delete(); }); return; }
    var o = localRead('sesiones');
    old.forEach(function (s) { delete o[s.id]; nbQueue('sesiones', s.id, null); });
    localWrite('sesiones', o); localNotify('sesiones');
  }
  function plEur(n) { var v = Number(n); return v > 0 ? (Math.round(v * 100) % 100 ? v.toFixed(2).replace('.', ',') : String(Math.round(v))) + ' €' : ''; }
  function plPrecios(sep) { var a = []; if (PL.precio) a.push(plEur(PL.precio) + (sep ? '/mes' : ' al mes')); if (PL.anual) a.push(plEur(PL.anual) + (sep ? '/año' : ' al año')); return a.join(' o '); }
  function plAhorro() { var d = PL.precio && PL.anual ? Math.round((PL.precio * 12 - PL.anual) * 100) / 100 : 0; return d > 0 ? d : 0; }
  function plStatus() {
    if (!plMine()) return plOn() ? ['Wodia Plus', 'Con Wodia Plus se guarda todo tu historial de entrenos.'] : null;
    if (PL.admin) return ['Eres el administrador', 'Tu cuenta guarda todo.'];
    if (PL.box) return ['Incluido con tu box', 'Tu box usa Wodia, así que se guarda todo tu historial de entrenos.'];
    if (PL.plus) return ['Tienes Wodia Plus', (PL.hasta ? 'Hasta el ' + fmtDate(PL.hasta) + '. ' : '') + 'Se guarda todo tu historial de entrenos.'];
    return plOn() ? ['Plan gratis', 'Ves tus entrenos de los últimos 7 días. Los de hace más de una semana quedan bloqueados y a los 30 días se borran.'] : ['De momento, todo gratis', 'Ahora mismo Wodia guarda todo tu historial sin pagar nada.'];
  }
  // aviso en Mi diario
  function plBanner() {
    if (!plLimit() || !S.loaded) return null;
    var lk = S.sessions.filter(function (s) { var a = plAge(s.fecha); return a >= 7 && a < 30; });
    if (!lk.length) return h('div', { class: 'pl-note' }, [h('span', { text: 'Sin Wodia Plus ves tus entrenos de los últimos 7 días.' }), h('button', { class: 'btn sm ghost', type: 'button', text: 'Wodia Plus ›', onclick: function () { openPlus(); } })]);
    var soon = lk.filter(function (s) { return plAge(s.fecha) >= 27; });
    var first = soon.reduce(function (a, s) { return !a || s.fecha < a ? s.fecha : a; }, '');
    return h('div', { class: 'pl-ban', role: 'status' }, [
      h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.lock }),
      h('div', { class: 'grow' }, [
        h('b', { text: plural(lk.length, 'entreno bloqueado', 'entrenos bloqueados') }),
        h('span', { text: 'Son de hace más de una semana. Con Wodia Plus los ves y se guardan para siempre.' }),
        first ? h('span', { class: 'pl-warn', text: (soon.length === 1 ? 'Uno se borrará el ' : soon.length + ' se borrarán a partir del ') + fmtDate(addDays(first, 30)) + '.' }) : null
      ]),
      h('button', { class: 'btn sm pri', type: 'button', text: 'Wodia Plus', onclick: function () { openPlus(); } })
    ]);
  }
  function openPlus() { if (S.view !== 'plus') S.plusRet = S.view === 'edit' ? 'ses' : S.view; S.view = 'plus'; render(); scrTo(0); plLoad(true); }
  function viewPlus() {
    var wrap = h('div', { class: 'pl' }), st = plStatus() || ['Wodia Plus', ''];
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Wodia Plus' }), h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: function () { S.view = S.plusRet && S.plusRet !== 'plus' ? S.plusRet : 'ses'; render(); scrTo(0); } })]));
    wrap.appendChild(h('div', { class: 'card pl-hero' }, [
      h('span', { class: 'pl-tag', html: ICON.lock + '<b>PLUS</b>' }),
      h('h3', { text: 'Todo tu historial de entrenos, para siempre' }),
      h('p', { class: 'muted', text: 'Apunta tus entrenos sin preocuparte: con Wodia Plus se guardan todos, los ves cuando quieras y en todos tus aparatos.' }),
      h('div', { class: 'pl-st' }, [h('b', { text: st[0] }), st[1] ? h('span', { text: st[1] }) : null])
    ]));
    function row(a, b, c) { return h('tr', null, [h('th', { scope: 'row', text: a }), h('td', { text: b }), h('td', { text: c })]); }
    wrap.appendChild(h('div', { class: 'card' }, [
      h('h3', { class: 'bx-h3', text: 'Gratis o Plus' }),
      h('table', { class: 'pl-tb' }, [
        h('thead', null, h('tr', null, [h('td'), h('th', { scope: 'col', text: 'Gratis' }), h('th', { scope: 'col', text: 'Plus' })])),
        h('tbody', null, [
          PL.precio || PL.anual ? row('Precio', 'Gratis', plPrecios(true)) : null,
          row('Entrenos a la vista', 'Últimos 7 días', 'Todos'),
          row('Entrenos guardados', '30 días', 'Siempre'),
          row('Marcas y porcentajes', 'Sí', 'Sí'),
          row('Ejercicios con dibujo', 'Sí', 'Sí'),
          row('Cronómetro', 'Sí', 'Sí')
        ])
      ]),
      h('p', { class: 'muted small', style: 'margin:10px 0 0', text: 'Sin Plus, los entrenos de hace más de una semana quedan bloqueados y a los 30 días se borran. Antes te avisamos aquí y por correo. Puedes guardar una copia de todos en Mi perfil, en «Copia de seguridad».' })
    ]));
    var free = plMine() && !PL.plus && !PL.box && !PL.admin;
    if (!plMine() || free) wrap.appendChild(h('div', { class: 'card' }, [
      h('h3', { class: 'bx-h3', text: 'Hazte Wodia Plus' }),
      PL.precio || PL.anual ? h('div', { class: 'pl-prices' }, [
        PL.precio ? h('div', { class: 'pl-opt' }, [h('b', { text: plEur(PL.precio) }), h('span', { text: 'al mes' })]) : null,
        PL.anual ? h('div', { class: 'pl-opt' }, [h('b', { text: plEur(PL.anual) }), h('span', { text: 'al año' }), plAhorro() ? h('em', { text: 'Ahorras ' + plEur(plAhorro()) }) : null]) : null
      ]) : null,
      h('p', { class: 'muted small', style: 'margin:0 0 10px', text: nbOn() ? 'Muy pronto podrás hacerte Wodia Plus desde aquí.' : 'Para tener Wodia Plus necesitas una cuenta de Wodia: entra con tu correo en la pestaña Box. Muy pronto podrás hacerte Plus desde aquí.' }),
      h('button', { class: 'btn pri wide', type: 'button', disabled: 'disabled', text: 'Muy pronto' }),
      h('p', { class: 'muted small', style: 'margin:12px 0 0', text: '¿Entrenas en un box que usa Wodia? Únete a él en la pestaña Box y lo tienes incluido.' })
    ]));
    return wrap;
  }
  // Mi perfil
  function plCard() {
    var st = plStatus(); if (!st) return null;
    return h('div', { class: 'card pf-plus' }, [h('h3', { class: 'bx-h3', text: 'Wodia Plus' }), h('p', { class: 'muted small', style: 'margin:0 0 10px', text: st[0] + '. ' + st[1] }), h('button', { class: 'btn', type: 'button', text: 'Ver Wodia Plus', onclick: function () { openPlus(); } })]);
  }
  // Panel del administrador (en Cuentas): encender o apagar, y dar o quitar Plus a mano
  function plAdminCard() {
    var c = h('div', { class: 'card pl-adm' });
    function err(e) { toast(nbMsg(e)); }
    function paint() {
      c.textContent = '';
      c.appendChild(h('h3', { class: 'bx-h3', text: 'Wodia Plus' }));
      c.appendChild(h('p', { class: 'muted small', style: 'margin:0 0 10px', text: plOn() ? 'Encendido. Quien entrena por libre sin Plus ve los entrenos de los últimos 7 días; los de 7 a 29 días quedan bloqueados y a los 30 se borran, con aviso en la app (y por correo a quien no tiene las notificaciones activadas). Los alumnos y coaches de un box guardan todo.' : 'Apagado: todo el mundo guarda todo su historial. Enciéndelo cuando esté listo el pago.' }));
      c.appendChild(h('button', { class: 'btn ' + (plOn() ? 'danger' : 'pri'), type: 'button', text: plOn() ? 'Apagar Wodia Plus' : 'Encender Wodia Plus', onclick: function () {
        var on = !plOn();
        ask(on ? { title: 'Encender Wodia Plus', text: 'Quien entrena por libre sin Plus solo verá los entrenos de los últimos 7 días, y los de 30 días o más se borrarán cada noche (con aviso antes). ¿Lo enciendes?', ok: 'Encender', danger: true } : { title: 'Apagar Wodia Plus', text: 'Todo el mundo volverá a ver y guardar todo su historial. Lo que ya se haya borrado no vuelve.', ok: 'Apagar' }).then(function (ok) {
          if (!ok) return;
          nbRpc('plus_admin_activar', { encender: on }).then(function () { PL.activo = on; try { localStorage.setItem('cf_plus', JSON.stringify(PL)); } catch (e) {} toast(on ? 'Wodia Plus encendido' : 'Wodia Plus apagado'); paint(); }, err);
        });
      } }));
      function eurIn(lab, ph, v) { return h('input', { class: 'i', type: 'text', inputmode: 'decimal', placeholder: ph, 'aria-label': lab, autocomplete: 'off', value: v ? String(v).replace('.', ',') : '' }); }
      function eurVal(inp, max) { var t = inp.value.trim().replace(/\s/g, '').replace('€', '').replace(',', '.'); if (t === '') return null; var v = Number(t); return isFinite(v) && v > 0 && v <= max && /^\d+(\.\d{1,2})?$/.test(t) ? v : NaN; }
      var pm = eurIn('Precio al mes en euros', 'Ej.: 2,99', PL.precio), pa = eurIn('Precio al año en euros', 'Ej.: 29,99', PL.anual);
      c.appendChild(h('h4', { class: 'pl-h4', text: 'Precios' }));
      c.appendChild(h('p', { class: 'muted small', style: 'margin:0 0 8px', text: PL.precio || PL.anual ? 'Ahora: ' + plPrecios(false) + '. Se enseña en la pantalla de Wodia Plus.' : 'Sin precio. Cuando lo pongas, se enseña en la pantalla de Wodia Plus. Puedes poner uno o los dos.' }));
      c.appendChild(h('div', { class: 'pl-prs' }, [
        h('label', { class: 'pl-pr' }, [h('span', { class: 'pl-prl', text: 'Al mes' }), h('div', { class: 'pl-eur' }, [pm, h('span', { 'aria-hidden': 'true', text: '€' })])]),
        h('label', { class: 'pl-pr' }, [h('span', { class: 'pl-prl', text: 'Al año' }), h('div', { class: 'pl-eur' }, [pa, h('span', { 'aria-hidden': 'true', text: '€' })])]),
        h('button', { class: 'btn wide', type: 'button', text: 'Guardar precios', onclick: function () {
          var vm = eurVal(pm, 999), va = eurVal(pa, 9999);
          if (vm !== vm) { toast('Escribe un precio al mes válido, por ejemplo 2,99'); pm.focus(); return; }
          if (va !== va) { toast('Escribe un precio al año válido, por ejemplo 29,99'); pa.focus(); return; }
          var txt = vm === null && va === null ? 'La pantalla de Wodia Plus dejará de enseñar precio.' : 'Wodia Plus costará ' + [vm !== null ? plEur(vm) + ' al mes' : '', va !== null ? plEur(va) + ' al año' : ''].filter(Boolean).join(' o ') + '. Es el precio que verá la gente en la app.' + (vm !== null && va !== null && va >= vm * 12 ? ' Ojo: al año sale igual o más caro que pagar 12 meses.' : '');
          ask({ title: vm === null && va === null ? 'Quitar los precios' : 'Guardar precios', text: txt, ok: vm === null && va === null ? 'Quitar' : 'Guardar' }).then(function (ok) {
            if (!ok) return;
            nbRpc('plus_admin_precios', { mes: vm, anio: va }).then(function () { PL.precio = vm; PL.anual = va; try { localStorage.setItem('cf_plus', JSON.stringify(PL)); } catch (e) {} toast(vm === null && va === null ? 'Precios quitados' : 'Precios guardados'); paint(); }, err);
          });
        } })
      ]));
      var em = h('input', { class: 'i', type: 'email', placeholder: 'Correo de la cuenta', 'aria-label': 'Correo de la cuenta', autocomplete: 'off' });
      var fin = h('input', { class: 'i', type: 'date', 'aria-label': 'Hasta qué día (vacío: sin fin)' });
      c.appendChild(h('h4', { class: 'pl-h4', text: 'Dar Wodia Plus a mano' }));
      c.appendChild(h('div', { class: 'pl-form' }, [em, h('label', { class: 'muted small' }, ['Hasta (vacío: sin fecha de fin)', fin]),
        h('button', { class: 'btn', type: 'button', text: 'Dar Plus', onclick: function () {
          var v = em.value.trim(); if (!/^\S+@\S+\.\S+$/.test(v)) { toast('Escribe un correo válido'); em.focus(); return; }
          nbRpc('plus_admin_dar', { correo: v, fin: fin.value || null, txt: '' }).then(function (r) {
            if (r === 'no_existe') { toast('No hay ninguna cuenta con ese correo'); return; }
            toast('Wodia Plus dado a ' + v); load();
          }, err);
        } })]));
      c.appendChild(h('h4', { class: 'pl-h4', text: 'Con Wodia Plus' + (BX.plL ? ' (' + BX.plL.length + ')' : '') }));
      if (!BX.plL) c.appendChild(h('p', { class: 'muted small', text: 'Cargando…' }));
      else if (!BX.plL.length) c.appendChild(h('p', { class: 'muted small', text: 'Todavía nadie.' }));
      else c.appendChild(h('div', { class: 'pl-list' }, BX.plL.map(function (x) {
        var cad = x.hasta && x.hasta < todayStr();
        return h('div', { class: 'pl-it' }, [
          h('div', { class: 'grow' }, [h('b', { text: x.nombre || x.email }), h('span', { class: 'muted small', text: (x.nombre ? x.email + ' · ' : '') + (x.hasta ? (cad ? 'Caducó el ' : 'Hasta el ') + fmtDate(x.hasta) : 'Sin fecha de fin') + (x.origen === 'pago' ? ' · Pagado' : ' · A mano') })]),
          h('button', { class: 'btn sm ghost', type: 'button', text: 'Quitar', onclick: function () {
            ask({ title: 'Quitar Wodia Plus', text: (x.nombre || x.email) + ' dejará de tener Wodia Plus.', ok: 'Quitar', danger: true }).then(function (ok) {
              if (ok) nbRpc('plus_admin_quitar', { correo: x.email }).then(function () { toast('Quitado'); load(); }, err);
            });
          } })
        ]);
      })));
    }
    function load() { nbRpc('plus_admin_lista', {}).then(function (r) { BX.plL = r || []; paint(); }, function (e) { BX.plL = []; paint(); err(e); }); }
    paint(); if (!BX.plL) load();
    return c;
  }

  /* ---------- índice por días ---------- */
  function sesCmp(a, b) { var x = a.horas[0] || '99:99', y = b.horas[0] || '99:99'; return x < y ? -1 : x > y ? 1 : (a.creado - b.creado); }
  function byDay() {
    if (S.idx) return S.idx;
    var m = {};
    sesVis().forEach(function (s) { (m[s.fecha] = m[s.fecha] || []).push(s); });
    Object.keys(m).forEach(function (k) { m[k].sort(sesCmp); });
    S.idx = m; return m;
  }
  function exLabel(name) { var ex = findEx(name); return ex ? ex.n : String(name || '').trim(); }
  function exNames(s) {
    var o = [], seen = {};
    s.bloques.forEach(function (b) { b.ejercicios.forEach(function (e) { var n = exLabel(e.nombre), k = norm(n); if (n && !seen[k]) { seen[k] = 1; o.push(n); } }); });
    return o;
  }
  function nClases(s) { return Math.max(1, s.horas.length); }
  function countClases(list) { return list.reduce(function (a, s) { return a + nClases(s); }, 0); }
  function groups(list) {
    var g = [], by = {};
    list.forEach(function (s) {
      var names = exNames(s), sig = s.disc + '#' + (names.length ? names.map(norm).join('|') : 'id:' + s.id);
      if (by[sig]) { by[sig].horas = by[sig].horas.concat(s.horas); by[sig].ss.push(s); }
      else { by[sig] = { horas: s.horas.slice(), ex: names, titulo: s.titulo, tag: tagOf(s), disc: s.disc, ss: [s] }; g.push(by[sig]); }
    });
    g.forEach(function (x) { x.horas = cleanHoras(x.horas); });
    return g;
  }
  function picOf(name) { var ex = findEx(name); return hasPic(ex) ? thumbHTML(ex) : ''; }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }

  /* ---------- semanas ---------- */
  // Entrenos con los ejercicios ocultos en la semana de «Mi diario» (se recuerda en este dispositivo)
  function dtOff() { if (!S.dtOff) { var a = []; try { a = JSON.parse(localStorage.getItem('cf_dtoff') || '[]'); } catch (e) {} S.dtOff = {}; (Array.isArray(a) ? a : []).forEach(function (id) { S.dtOff[id] = 1; }); } return S.dtOff; }
  function dtOffSet(ids, on) {
    var o = dtOff(); ids.forEach(function (id) { if (on) o[id] = 1; else delete o[id]; });
    try { localStorage.setItem('cf_dtoff', JSON.stringify(Object.keys(o).slice(-500))); } catch (e) {}
  }
  function dayTile(date, today) {
    var list = byDay()[date] || [], rest = !list.length;
    var cls = 'dt' + (rest ? ' rest' : '') + (date === today ? ' today' : '');
    var lab = longD(date) + (rest ? ', sin entreno' : ', ' + plural(countClases(list), 'clase', 'clases'));
    var kids = [h('button', { class: 'dn', type: 'button', 'aria-label': lab }, [h('span', { text: date === today ? 'HOY' : DN[wd(date)] }), h('b', { text: String(dayNum(date)) })])];
    if (rest) kids.push(h('span', { class: 'rs', 'aria-hidden': 'true', text: '·' }));
    else {
      var lines = 0, MAX = 5, gs = groups(list), seenD = {}, stripe = [], off = dtOff();
      gs.forEach(function (g) { if (!seenD[g.disc]) { seenD[g.disc] = 1; stripe.push(h('i', { style: 'background:' + dcol(g.disc) })); } });
      kids.unshift(h('span', { class: 'dstripe', 'aria-hidden': 'true' }, stripe));
      gs.slice(0, 3).forEach(function (g) {
        var hrs = g.horas.length > 3 ? g.horas.slice(0, 2).concat(['+' + (g.horas.length - 2)]) : g.horas;
        var ids = g.ss.map(function (x) { return x.id; }), hid = !!g.ex.length && ids.every(function (id) { return off[id]; }), s0 = g.ss[0];
        var tg = g.ex.length ? h('button', { class: 'grp-tg', type: 'button', 'aria-pressed': hid ? 'true' : 'false', title: hid ? 'Ver ejercicios' : 'Ocultar ejercicios',
          'aria-label': (hid ? 'Ver los ejercicios de ' : 'Ocultar los ejercicios de ') + (g.titulo || 'este entreno'), html: hid ? ICON.eye : ICON.eyeOff,
          onclick: function (ev) { ev.stopPropagation(); dtOffSet(ids, !hid); var sc = this.closest('.wk-strip'), x = sc ? sc.scrollLeft : 0, mon = sc ? sc.dataset.w : ''; if (mon) { S.us[mon] = 1; S.pos[mon] = x; } render(); } }) : null;
        var gk = [discChip(g.disc)];
        var hrsEl = hrs.length ? h('span', { class: 'hrs' }, hrs.map(function (x) { return h('span', { text: x.slice(0, 5) }); })) : h('span');
        if (hrs.length || tg) gk.push(tg ? h('span', { class: 'grp-r' }, [hrsEl, tg]) : hrsEl);
        if (hid) {
          // sin ejercicios: título, bloques, tipo y minutos
          if (g.titulo) gk.push(h('span', { class: 'gt', text: g.titulo }));
          var bn = s0.bloques.filter(function (b) { return b.nombre && (b.ejercicios.length || b.tipo); }).map(function (b) { return b.nombre; });
          if (bn.length) gk.push(h('span', { class: 'gb', text: bn.join(' · ') }));
          if (g.tag) gk.push(h('span', { class: 'wtag', text: g.tag }));
          var tm = totalMin(s0); if (tm) gk.push(h('span', { class: 'gm', text: tm + ' min' }));
        } else {
          if (g.tag) gk.push(h('span', { class: 'wtag', text: g.tag }));
          if (!g.ex.length) gk.push(h('span', { class: 'nx', text: g.titulo || 'Sin ejercicios' }));
          var shown = g.ex.slice(0, Math.max(0, MAX - lines));
          lines += shown.length;
          shown.forEach(function (n) { gk.push(h('span', { class: 'xl' }, [h('span', { class: 'mf tiny', html: picOf(n) }), h('span', { class: 'xn', text: n })])); });
          if (g.ex.length > shown.length) gk.push(h('span', { class: 'more', text: '+' + (g.ex.length - shown.length) + ' más' }));
        }
        kids.push(h('span', { class: 'grp' + (hid ? ' off' : ''), style: dvar(g.disc) }, gk));
      });
      if (gs.length > 3) kids.push(h('span', { class: 'more', text: '+' + (gs.length - 3) + ' entrenos' }));
    }
    // toda la miniatura abre el día (menos el botón de ocultar); con teclado, el botón del día
    var tile = h('div', { class: cls, 'data-d': date, title: lab }, kids);
    tile.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('.grp-tg')) return; openDay(date); });
    return tile;
  }
  function weekTitle(mon, today) {
    var sun = addDays(mon, 6), a = monIdx(mon) !== monIdx(sun) ? shortD(mon) : String(dayNum(mon));
    var t = a + ' – ' + shortD(sun);
    if (sun.slice(0, 4) !== today.slice(0, 4)) t += ' ' + sun.slice(0, 4);
    return t;
  }
  function weekCard(mon, today) {
    var m = byDay(), days = [], dd = 0, cl = 0, i;
    for (i = 0; i < 7; i++) { var d = addDays(mon, i), l = m[d] || []; days.push(d); if (l.length) { dd++; cl += countClases(l); } }
    var cur = mon === monday(today);
    var strip = h('div', { class: 'wk-strip', 'data-w': mon }, days.map(function (d) { return dayTile(d, today); }));
    function mark() { S.us[mon] = 1; }
    ['touchstart', 'pointerdown', 'wheel', 'keydown'].forEach(function (ev) { strip.addEventListener(ev, mark, { passive: true }); });
    strip.addEventListener('scroll', function () { if (S.us[mon]) S.pos[mon] = strip.scrollLeft; }, { passive: true });
    strip.addEventListener('keydown', function (ev) {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      var b = ev.target.closest ? ev.target.closest('.dt') : null; if (!b) return;
      var n = ev.key === 'ArrowRight' ? b.nextElementSibling : b.previousElementSibling, f = n && n.querySelector('.dn');
      if (f) { ev.preventDefault(); f.focus(); try { n.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
    });
    function go(dir) { mark(); try { strip.scrollBy({ left: dir * strip.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { strip.scrollLeft += dir * strip.clientWidth * 0.8; } }
    return h('section', { class: 'wk' + (cur ? ' cur' : ''), 'aria-label': 'Semana del ' + weekTitle(mon, today) }, [
      h('div', { class: 'wk-h' }, [
        h('div', { class: 'wk-tt' }, [h('span', { class: 'wk-t', text: weekTitle(mon, today) }), cur ? h('span', { class: 'tag', text: 'Esta semana' }) : null]),
        h('span', { class: 'wk-s', text: dd ? plural(dd, 'día', 'días') + ' · ' + plural(cl, 'clase', 'clases') : 'Sin entrenos' }),
        h('span', { class: 'wk-nav' }, [
          h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Días anteriores', text: '‹', onclick: function () { go(-1); } }),
          h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Días siguientes', text: '›', onclick: function () { go(1); } })
        ])
      ]),
      strip
    ]);
  }
  function weekList(today) {
    var set = {};
    set[monday(today)] = 1;
    Object.keys(byDay()).forEach(function (d) { set[monday(d)] = 1; });
    return Object.keys(set).sort().reverse();
  }
  // Mi diario: semana o mes (recuerda la última vista)
  function diarioVista() { var v = null; try { v = localStorage.getItem('cf_diario'); } catch (e) {} return v === 'mes' ? 'mes' : 'semana'; }
  function diarioSet(v) { try { localStorage.setItem('cf_diario', v === 'mes' ? 'mes' : 'semana'); } catch (e) {} }
  function diarioHead(wrap, v) {
    wrap.appendChild(h('div', { class: 'bar', style: 'margin-top:18px' }, [
      h('h2', { class: 'h grow', style: 'margin:0', text: 'Mi diario' }),
      h('button', { class: 'btn pri', type: 'button', text: '+ Nueva sesión', onclick: function () { openEditor(newSession(), true); } })
    ]));
    wrap.appendChild(h('div', { class: 'seg seg-w cal-seg', role: 'group', 'aria-label': 'Ver por semana o por mes', style: 'margin-top:12px' }, [['semana', 'Semana'], ['mes', 'Mes']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': v === o[0] ? 'true' : 'false', text: o[1], onclick: function () { if (v !== o[0]) { diarioSet(o[0]); S.view = o[0] === 'mes' ? 'mes' : 'ses'; render(); scrTo(0); } } });
    })));
  }
  function viewSes() {
    var today = todayStr(), wrap = h('div');
    diarioHead(wrap, 'semana');
    var plb = plBanner(); if (plb) wrap.appendChild(plb);
    wrap.appendChild(h('p', { class: 'muted small', style: 'margin:8px 0 0', text: 'Pulsa un día para ver su entreno o apuntar uno nuevo.' }));
    var box = h('div', { class: 'wks' });
    if (!S.loaded) box.appendChild(h('div', { class: 'empty', text: 'Cargando tus entrenos…' }));
    else {
      var weeks = weekList(today), shown = weeks.slice(0, S.wkN);
      shown.forEach(function (w) { box.appendChild(weekCard(w, today)); });
      if (weeks.length > shown.length) box.appendChild(h('button', { class: 'btn wide', type: 'button', text: 'Ver semanas anteriores', onclick: function () { S.wkN += 6; render(); } }));
    }
    wrap.appendChild(box);
    wrap.appendChild(h('button', { class: 'btn wide ghost tvbtn', type: 'button', style: 'margin-top:10px', onclick: function () { openProj(null, true); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.tv }), 'Usar este dispositivo como pantalla (TV)']));
    return wrap;
  }

  /* ---------- día ---------- */
  function openDay(d) {
    if (S.view !== 'day') S.dayRet = (S.view === 'mes' || S.view === 'hoy' || S.view === 'cal') ? S.view : 'ses';
    S.day = d; S.view = 'day'; render(); scrTo(0);
  }
  /* Calorías o metros en máquinas, carrera y Hyrox; «15/12» = hombre / mujer */
  var UNITS = { remo: ['cal', 'm'], skierg: ['cal', 'm'], 'air-bike': ['cal', 'm'], correr: ['m'], 'sled-push': ['m', 'reps'], 'sled-pull': ['m', 'reps'], 'sandbag-lunge': ['m', 'reps'], 'paseo-del-granjero': ['m', 'reps'], 'burpee-broad-jump': ['m', 'reps'] };
  var UNIT_LAB = { reps: 'Reps', cal: 'Calorías', m: 'Metros' }, UNIT_SHORT = { reps: 'reps', cal: 'cal', m: 'm' };
  function exUnits(name) { var ex = findEx(name); return ex && UNITS[ex.id] ? UNITS[ex.id] : null; }
  function exUnit(e) { var us = exUnits(e.nombre); if (!us) return 'reps'; return us.indexOf(e.ud) >= 0 ? e.ud : us[0]; }
  // Peso: si solo hay números (6, 9/6, 20-24) se le añade «kg»; si ya lleva letras o % (BW, 2×24 kg, 60 %), se deja como está
  function kgTxt(v) { v = String(v || '').trim(); if (!v) return ''; return /[a-záéíóúñ%]/i.test(v) ? v : v + ' kg'; }
  function withUnit(v, u) { v = String(v || '').trim(); if (!v) return ''; return /[a-záéíóúñ]/i.test(v) ? v : v + ' ' + UNIT_SHORT[u]; }
  function mfSplit(v) { var m = /^\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(String(v || '')); return m ? { h: m[1], m: m[2], rest: m[3].trim() } : null; }
  /* Lo que le toca a cada uno según el sexo de su perfil: «Para ti: 12 cal · 30 kg» */
  function forMe(e, b) {
    var sx = CLOUD && nbOn() ? myPerfil().sexo : '';
    if (sx !== 'f' && sx !== 'm') return '';
    var keys = (TCFG[(b && b.tipo) || ''] || TCFG['']).ex, out = [], r = keys.indexOf('reps') >= 0 && mfSplit(e.reps), p = keys.indexOf('peso') >= 0 && mfSplit(e.peso);
    if (r) out.push(withUnit((sx === 'f' ? r.m : r.h) + (r.rest ? ' ' + r.rest : ''), exUnit(e)));
    if (p) out.push((sx === 'f' ? p.m : p.h) + ' ' + (p.rest || 'kg'));
    return out.length ? 'Para ti: ' + out.join(' · ') : '';
  }
  function exSets(e) { return [e].concat((e.sets || []).map(function (x) { var o = Object.assign({}, e, x); delete o.sets; return o; })); }
  function exLines(e, b, tv) { return exSets(e).map(function (x) { return exDetail(x, b, tv); }).filter(Boolean); }
  function exDetail(e, b, tv) {
    var keys = (TCFG[(b && b.tipo) || ''] || TCFG['']).ex, on = {}, p = [], e0 = e;
    keys.forEach(function (k) { on[k] = true; });
    e = { minuto: on.minuto ? e.minuto : '', series: on.series ? e.series : '', reps: on.reps ? e.reps : '', peso: on.peso ? e.peso : '', tiempo: on.tiempo ? e.tiempo : '', descanso: on.descanso ? e.descanso : '' };
    if (e.minuto) p.push('Minuto ' + e.minuto);
    var u = exUnit(e0);  // remo, ski, bici… sin unidad elegida: la suya por defecto (cal)
    if (e.series && e.reps) p.push(e.series + ' × ' + (u === 'reps' ? e.reps : withUnit(e.reps, u)));
    else { if (e.series) p.push(e.series + ' series'); if (e.reps) p.push(withUnit(e.reps, u)); }
    if (on.pct && e0.pct && pctList(e0.pct).length) p.push(pctText(e0, !tv));
    if (e.peso) p.push(kgTxt(e.peso));
    if (e.tiempo) p.push(e.tiempo);
    if (e.descanso) p.push('descanso ' + e.descanso);
    return p.join(' · ');
  }
  function dayCard(s) {
    var hrs = s.horas.length ? s.horas.map(function (x) { return h('span', { text: fmtH(x) }); }) : [h('span', { class: 'no', text: 'Sin hora' })];
    var kids = [discChip(s.disc), h('div', { class: 'dc-h' }, [
      h('div', { class: 'hrs big' }, hrs),
      h('button', { class: 'btn sm', type: 'button', text: 'Editar', onclick: function () { openEditor(JSON.parse(JSON.stringify(s)), false); } })
    ]), h('div', { class: 'dc-act' }, [
      h('button', { class: 'btn sm pj-open', type: 'button', onclick: function () { projAsk(s); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.tv }), 'Proyectar']),
      Store.db ? h('button', { class: 'btn sm', type: 'button', onclick: function () { sendToScreen(s.id); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.cast }), 'Enviar a la pantalla']) : null
    ])];
    if (s.titulo) kids.push(h('div', { class: 'dc-t', text: s.titulo }));
    var any = false;
    s.bloques.forEach(function (b, bi) {
      if (!b.ejercicios.length && !b.res) return;
      any = true;
      var rows = b.ejercicios.map(function (e) {
        var ex = findEx(e.nombre), det = exDetail(e, b);
        var pic = h('span', { class: 'xt tiny', html: hasPic(ex) ? thumbHTML(ex) : '' });
        if (hasPic(ex)) liveAdd(pic, ex);
        var inner = [
          pic,
          h('span', { class: 'xb' }, [h('span', { class: 'xn', text: ex ? ex.n : (e.nombre || 'Ejercicio') })].concat(exLines(e, b).map(function (d) { return h('span', { class: 'xd', text: d }); }), [e.notas ? h('span', { class: 'xo', text: e.notas }) : null]))
        ];
        return ex ? h('button', { class: 'xr', type: 'button', onclick: function () { openDetail(ex); } }, inner) : h('div', { class: 'xr' }, inner);
      });
      var tl = b.tipo ? h('div', { class: 'db-t' }, [h('span', { class: 'ttag', text: tipoInfo(b.tipo)[1] }), tipoLine(b) ? h('span', { text: tipoLine(b) }) : null]) : null;
      var rs = b.res ? h('div', { class: 'db-r' }, [h('span', { text: ((TCFG[b.tipo] || {}).res || ['Resultado'])[0] }), h('b', { text: b.res })]) : null;
      kids.push(h('div', { class: 'db' }, [h('div', { class: 'db-h' }, [h('span', { text: b.nombre || 'Bloque' }), h('span', { class: 'db-hr' }, [b.min !== '' ? h('span', { class: 'dbm', text: b.min + ' min' }) : null, tmBtn(s, bi)])]), tl].concat(rows, [rs])));
    });
    if (!any) kids.push(h('p', { class: 'muted', text: 'Todavía no tiene ejercicios.' }));
    if (s.notas) kids.push(h('p', { class: 'dnote', text: s.notas }));
    var tm = totalMin(s);
    if (tm) kids.push(h('div', { class: 'dtot', text: tm + ' min de entreno' }));
    return h('article', { class: 'dc', style: dvar(s.disc) }, kids);
  }
  function viewDay() {
    var d = S.day || todayStr(), list = byDay()[d] || [], wrap = h('div');
    wrap.appendChild(h('div', { class: 'ed-top' }, [
      h('button', { class: 'btn sm', type: 'button', text: '← Volver', onclick: function () { S.view = S.dayRet || 'ses'; render(); scrTo(0); } }),
      h('div', { class: 'bar', style: 'gap:6px' }, [
        h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Día anterior', text: '‹', onclick: function () { openDay(addDays(d, -1)); } }),
        h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Día siguiente', text: '›', onclick: function () { openDay(addDays(d, 1)); } })
      ])
    ]));
    wrap.appendChild(h('h2', { class: 'h', style: 'margin:10px 0 6px', text: longD(d) + (d.slice(0, 4) !== todayStr().slice(0, 4) ? ' ' + d.slice(0, 4) : '') }));
    var cl = countClases(list);
    // sin Wodia Plus, un día de hace más de una semana está bloqueado: no se ve ni se apunta
    var lkd = plLimit() && plAge(d) >= 7, hid = lkd && S.sessions.some(function (s) { return s.fecha === d; });
    wrap.appendChild(h('p', { class: 'dsub', text: !S.loaded ? 'Cargando…' : hid ? 'Bloqueado' : list.length ? plural(list.length, 'entreno', 'entrenos') + ' · ' + plural(cl, 'clase', 'clases') : 'No hay entreno apuntado este día.' }));
    if (lkd && S.loaded) wrap.appendChild(h('div', { class: 'pl-ban' }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.lock }), h('div', { class: 'grow' }, [h('b', { text: hid ? 'Este día está bloqueado' : 'Día de hace más de una semana' }), h('span', { text: hid ? 'Es de hace más de una semana. Con Wodia Plus ves todos tus entrenos.' : 'Sin Wodia Plus solo apuntas y ves los entrenos de los últimos 7 días.' })]), h('button', { class: 'btn sm pri', type: 'button', text: 'Wodia Plus', onclick: function () { openPlus(); } })]));
    list.forEach(function (s) { wrap.appendChild(dayCard(s)); });
    if (!lkd) wrap.appendChild(h('button', { class: 'btn pri wide', type: 'button', style: 'margin-top:16px', text: list.length ? '+ Añadir otro entreno este día' : '+ Apuntar entreno este día', onclick: function () { openEditor(newSession(d), true); } }));
    return wrap;
  }

  /* ---------- meses ---------- */
  function monthList(today) {
    var cur = today.slice(0, 7), hi = cur, lo = cur, out = [];
    Object.keys(byDay()).forEach(function (d) { var k = d.slice(0, 7); if (k > hi) hi = k; if (k < lo) lo = k; });
    var y = +hi.slice(0, 4), mo = +hi.slice(5, 7);
    while (out.length < 600) {
      var k = y + '-' + p2(mo); out.push(k);
      if (k <= lo) break;
      mo--; if (!mo) { mo = 12; y--; }
    }
    return out;
  }
  /* Mi diario › Mes: un mes cada vez (flechas o deslizar), como un calendario de agenda: cada día dice con texto el tipo de clase.
     Al tocar un día se ve su entreno debajo (en la tablet, al lado) sin salir del mes; «Ver el entreno completo» abre el día. */
  var DSHORT = { crossfit: 'Cross', weightlifting: 'Halter.', gymnastics: 'Gimn.', calistenia: 'Calist.', funcional: 'Func.' };
  function discShort(d) { var k = discOk(d); return DSHORT[k] || discName(k); }
  function dmTipos(l) { var t = []; l.forEach(function (s) { for (var j = 0; j < nClases(s); j++) t.push(s.disc); }); return t; }
  // el entreno del día elegido
  function dmDay(ds, today) {
    var l = byDay()[ds] || [];
    var kids = [h('div', { class: 'dm-dh' }, [h('b', { text: cap(longD(ds)) }), ds === today ? h('span', { class: 'dm-hoyt', text: 'Hoy' }) : null])];
    if (!l.length) kids.push(h('p', { class: 'dm-nada', text: ds > today ? 'Todavía no tienes nada apuntado este día.' : ds === today ? 'Hoy todavía no has apuntado ningún entreno.' : 'Este día no apuntaste ningún entreno.' }));
    l.forEach(function (s) {
      var ex = exNames(s), sh = ex.slice(0, 4);
      kids.push(h('div', { class: 'dm-se', style: dvar(s.disc) }, [
        h('div', { class: 'dm-sk' }, [h('span', { class: 'dm-sn', text: discName(s.disc) }), s.horas.length ? h('span', { class: 'dm-sh', text: s.horas.map(function (x) { return x.replace('-', ' – '); }).join(' · ') }) : null]),
        s.titulo ? h('div', { class: 'dm-st', text: s.titulo }) : null,
        sh.length ? h('div', { class: 'dm-sx' }, sh.map(function (n) { var pic = picOf(n); return h('span', { class: 'dm-xi' }, [pic ? h('span', { class: 'dm-xp', 'aria-hidden': 'true', html: pic }) : null, h('span', { class: 'dm-xn', text: n })]); })
          .concat(ex.length > sh.length ? [h('span', { class: 'dm-xm', text: '+' + (ex.length - sh.length) + ' más' })] : [])) : null
      ]));
    });
    kids.push(h('button', { class: 'btn wide dm-open' + (l.length ? '' : ' pri'), type: 'button', text: l.length ? 'Ver el entreno completo' : '+ Apuntar un entreno', onclick: function () { openDay(ds); } }));
    return h('div', { class: 'dm-day', 'aria-live': 'polite' }, kids);
  }
  function monthCal(k, today, months) {
    var y = +k.slice(0, 4), mo = +k.slice(5, 7), nd = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    var m = byDay(), off = wd(k + '-01'), days = 0, cl = 0, cnt = {}, tcnt = {}, run = 0, best = 0, d, i, first = null, last = null;
    var grid = h('div', { class: 'dm-g' + (S.moDir ? ' in-' + S.moDir : '') }, ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(function (x) { return h('span', { class: 'dm-h', 'aria-hidden': 'true', text: x }); }));
    S.moDir = null;
    var cells = {}, dayBox = h('div', { class: 'dm-dayw' });
    function pick(ds) {
      S.moSel = ds;
      Object.keys(cells).forEach(function (x) { cells[x].classList.toggle('sel', x === ds); cells[x].setAttribute('aria-pressed', x === ds ? 'true' : 'false'); });
      dayBox.textContent = ''; dayBox.appendChild(dmDay(ds, today));
    }
    for (i = 0; i < off; i++) grid.appendChild(h('span', { class: 'dm-c dm-x', 'aria-hidden': 'true' }));
    for (d = 1; d <= nd; d++) {
      (function (ds) {
        var l = m[ds] || [], tipos = dmTipos(l);
        if (l.length) {
          days++; cl += tipos.length; run++; if (run > best) best = run;
          if (!first) first = ds; if (ds <= today) last = ds;
          l.forEach(function (s) { exNames(s).forEach(function (n) { var key = norm(n); if (!cnt[key]) cnt[key] = [n, 0]; cnt[key][1]++; }); });
          tipos.forEach(function (t) { tcnt[t] = (tcnt[t] || 0) + 1; });
        } else if (ds <= today) run = 0;
        var kids = [h('span', { class: 'dm-n', text: String(dayNum(ds)) })];
        tipos.slice(0, 2).forEach(function (t) {
          kids.push(h('span', { class: 'dm-p', style: dvar(t) }, [h('span', { class: 'dm-ps', text: discShort(t) }), h('span', { class: 'dm-pl', text: discName(t) })]));
        });
        if (tipos.length > 2) kids.push(h('span', { class: 'dm-more', text: '+' + (tipos.length - 2) }));
        var tx = longD(ds) + (l.length ? ', ' + tipos.map(discName).join(', ') : ', sin entreno');
        var b = h('button', { class: 'dm-c' + (l.length ? ' on' : '') + (ds === today ? ' today' : '') + (ds > today ? ' fut' : ''),
          type: 'button', 'aria-pressed': 'false', 'aria-label': tx, onclick: function () { pick(ds); } }, kids);
        cells[ds] = b; grid.appendChild(b);
      })(k + '-' + p2(d));
    }
    var rest = (7 - (off + nd) % 7) % 7;
    for (i = 0; i < rest; i++) grid.appendChild(h('span', { class: 'dm-c dm-x', 'aria-hidden': 'true' }));
    var name = MN[mo - 1].charAt(0).toUpperCase() + MN[mo - 1].slice(1);
    var idx = months.indexOf(k), older = months[idx + 1], newer = idx > 0 ? months[idx - 1] : null, curK = today.slice(0, 7);
    function go(x, dir) { if (x) { S.moK = x; S.moSel = null; S.moDir = dir; render(); } }
    var stats = days ? [plural(days, 'día', 'días'), plural(cl, 'clase', 'clases')].concat(best > 1 ? [best + ' días seguidos'] : []) : [k > curK ? 'Nada apuntado todavía' : 'Sin entrenos'];
    var card = h('section', { class: 'dm', 'aria-label': name + ' ' + y }, [
      h('div', { class: 'dm-nav' }, [
        h('div', { class: 'dm-tt' }, [h('h3', { class: 'dm-t' }, [name + ' ', h('span', { class: 'dm-y', text: String(y) })]),
          h('div', { class: 'dm-st2' }, stats.map(function (x) { return h('span', { class: 'dm-pill', text: x }); }))]),
        k !== curK && months.indexOf(curK) >= 0 ? h('button', { class: 'dm-hoy', type: 'button', text: 'Hoy', 'aria-label': 'Volver a este mes', onclick: function () { go(curK, k < curK ? 'r' : 'l'); } }) : null,
        h('button', { class: 'dm-arr', type: 'button', 'aria-label': 'Mes anterior', disabled: older ? null : 'disabled', text: '‹', onclick: function () { go(older, 'l'); } }),
        h('button', { class: 'dm-arr', type: 'button', 'aria-label': 'Mes siguiente', disabled: newer ? null : 'disabled', text: '›', onclick: function () { go(newer, 'r'); } })]),
      grid
    ]);
    var x0 = null, y0 = 0;
    grid.addEventListener('touchstart', function (e) { var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    grid.addEventListener('touchend', function (e) {
      if (x0 == null) return; var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) { if (dx > 0) go(older, 'l'); else go(newer, 'r'); }
    }, { passive: true });
    // resumen del mes: qué tipos y qué ejercicios
    var tl = Object.keys(tcnt).sort(function (a, b) { return tcnt[b] - tcnt[a]; }), tmax = tl.length ? tcnt[tl[0]] : 1;
    var top = Object.keys(cnt).map(function (x) { return cnt[x]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3);
    var res = days ? h('section', { class: 'dm-res', 'aria-label': 'Resumen de ' + name }, [
      h('h4', { class: 'dm-rh', text: 'Qué has entrenado' }),
      h('div', { class: 'dm-tb' }, tl.map(function (t) {
        return h('div', { class: 'dm-tr', style: dvar(t) }, [h('span', { class: 'dm-trn', text: discName(t) }),
          h('span', { class: 'dm-trb' }, [h('i', { style: 'width:' + Math.max(8, Math.round(100 * tcnt[t] / tmax)) + '%' })]), h('b', { text: String(tcnt[t]) })]);
      })),
      top.length ? h('h4', { class: 'dm-rh', text: 'Lo más hecho' }) : null,
      top.length ? h('div', { class: 'dm-top' }, top.map(function (x) { var pic = picOf(x[0]); return h('div', { class: 'dm-tc' }, [pic ? h('span', { class: 'dm-tp', 'aria-hidden': 'true', html: pic }) : null, h('span', { class: 'dm-tn', text: x[0] }), h('b', { text: '×' + x[1] })]); })) : null
    ]) : null;
    var sel = S.moSel && S.moSel.slice(0, 7) === k ? S.moSel : (k === curK ? today : (last || first || k + '-01'));
    pick(sel);
    return h('div', { class: 'dm-wrap' }, [card, dayBox, res]);
  }
  function viewMes() {
    var today = todayStr(), wrap = h('div');
    diarioHead(wrap, 'mes');
    var plb = plBanner(); if (plb) wrap.appendChild(plb);
    wrap.appendChild(h('p', { class: 'muted small', style: 'margin:8px 0 0', text: 'Toca un día para ver su entreno. Desliza el calendario para cambiar de mes.' }));
    if (!S.loaded) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return wrap; }
    var months = monthList(today);
    if (!S.moK || months.indexOf(S.moK) < 0) S.moK = months.indexOf(today.slice(0, 7)) >= 0 ? today.slice(0, 7) : months[0];
    wrap.appendChild(monthCal(S.moK, today, months));
    return wrap;
  }

  var EXIO = null;
  function exLazyOff() { if (EXIO) { EXIO.disconnect(); EXIO = null; } }
  function viewEx() {
    var wrap = h('div');
    var q = h('input', { class: 'i', type: 'search', placeholder: 'Buscar ejercicio (thruster, pull-up, sentadilla…)', value: S.q, 'aria-label': 'Buscar ejercicio', autocomplete: 'off' });
    var catsEl = h('div', { class: 'cats' });
    var grid = h('div', { class: 'lib' }), topEl = h('div', { class: 'ex-top' }), favEl = h('section', { class: 'ex-favs', 'aria-label': 'Mis favoritos' });
    // tarjeta: tocarla abre la ficha; la estrella de la esquina la marca o desmarca como favorita
    function card(e, sub) {
      var fav = isFav(e.id);
      var st = h('button', { class: 'lc-star', type: 'button', 'data-id': e.id, 'aria-pressed': fav ? 'true' : 'false', 'aria-label': (fav ? 'Quitar de favoritos: ' : 'Añadir a favoritos: ') + e.n, text: fav ? '★' : '☆' });
      st.addEventListener('click', function (ev) { ev.stopPropagation(); starTap(e, st); });
      return h('div', { class: 'lcw' }, [
        h('button', { class: 'lc', type: 'button', 'data-id': e.id, 'aria-label': e.n + (fav ? ' (favorito)' : '') + (exV2(e) !== e ? ', se puede ver ' + (e.v2.vista || 'de frente').toLowerCase() : ''), onclick: function () { openDetail(e); } }, [
          h('div', { class: 'pic', html: (hasPic(e) ? thumbHTML(e) : '<span class="nopic">sin dibujo</span>') + (exV2(e) !== e ? '<span class="lc-2v" aria-hidden="true">2 vistas</span>' : '') }),
          h('div', { class: 'n', text: e.n }), sub ? h('div', { class: 'lc-sub', text: sub }) : null
        ]), st]);
    }
    // al tocar una estrella: se guarda, se actualizan todas las estrellas de ese ejercicio y el bloque «Mis favoritos»;
    // la tarjeta tocada no se mueve de la pantalla aunque el bloque de arriba crezca o encoja
    function starTap(e, el) {
      var y0 = el.getBoundingClientRect().top;
      var on = favToggle(e);
      wrap.querySelectorAll('.lc-star[data-id="' + e.id + '"]').forEach(function (b) {
        b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '★' : '☆';
        b.setAttribute('aria-label', (on ? 'Quitar de favoritos: ' : 'Añadir a favoritos: ') + e.n);
      });
      wrap.querySelectorAll('.lc[data-id="' + e.id + '"]').forEach(function (b) { b.setAttribute('aria-label', e.n + (on ? ' (favorito)' : '')); });
      paintFavs();
      if (el.isConnected) { var d = el.getBoundingClientRect().top - y0; if (Math.abs(d) > 1) scrBy(d); }
    }
    function paintFavs() {
      favEl.textContent = '';
      if (norm(q.value)) { favEl.hidden = true; return; }
      favEl.hidden = false;
      var L = favList().sort(function (a, b) { return (S.favs[b.id] || 0) - (S.favs[a.id] || 0); });
      favEl.appendChild(h('div', { class: 'rk-h ex-favs-h' }, [h('span', { text: '★ Mis favoritos' }), L.length ? h('span', { class: 'muted small', text: plural(L.length, 'ejercicio', 'ejercicios') }) : null]));
      if (!L.length) { favEl.appendChild(h('p', { class: 'ex-favs-empty muted small', text: 'Toca la ☆ de cualquier ejercicio y aparecerá aquí.' })); return; }
      favEl.appendChild(h('div', { class: 'ex-top-l' }, L.map(function (x) { return card(x); })));
    }
    function cats() {
      if (S.cat === 'fav') S.cat = 'all';
      var items = [['all', 'Todos']].concat(Fig.CATS);
      if (lib().list.some(function (e) { return e.cat === 'otr'; })) items.push(['otr', 'Mis ejercicios']);
      catsEl.textContent = '';
      items.forEach(function (c) {
        catsEl.appendChild(h('button', { class: 'cat', type: 'button', 'aria-pressed': S.cat === c[0] ? 'true' : 'false', text: c[1], onclick: function () { S.cat = c[0]; cats(); paint(); } }));
      });
    }
    function paint() {
      var n = norm(q.value), L = lib().list.filter(function (e) {
        if (S.cat !== 'all' && e.cat !== S.cat && (e.also || []).indexOf(S.cat) < 0) return false;
        if (!n) return true;
        return [e.n].concat(e.alias || []).some(function (x) { return norm(x).indexOf(n) >= 0; });
      });
      // los favoritos ya salen en su bloque de arriba: la lista no se reordena al marcar uno
      grid.textContent = ''; topEl.textContent = '';
      exLazyOff(); wrap.querySelectorAll('.ex-more').forEach(function (x) { x.remove(); });
      paintFavs();
      if (!n && S.cat === 'all') {
        var mu = masUsados(10);
        if (mu.length) {
          topEl.appendChild(h('div', { class: 'rk-h', text: 'Tus más usados' }));
          topEl.appendChild(h('div', { class: 'ex-top-l' }, mu.map(function (x) { return card(x.ex, plural(x.n, 'vez', 'veces')); })));
        }
      }
      if (!L.length) {
        grid.style.display = 'block';
        grid.appendChild(h('div', { class: 'empty' }, ['No hay ningún ejercicio con ese nombre. ', h('br'), h('button', { class: 'btn sm', type: 'button', style: 'margin-top:10px', text: 'Añadir «' + (q.value.trim() || 'ejercicio') + '»', onclick: function () { openAddEx(q.value.trim()); } })]));
        return;
      }
      grid.style.display = '';
      // Se dibujan por tandas según bajas (más de 300 dibujos de golpe hacen lenta la pantalla en móviles normales).
      // Si se vuelve a un filtro que ya se había bajado (o se repinta al cerrar una ficha), se dibujan al menos los que ya había.
      if (!S.exShow) S.exShow = {};
      var key = n + '|' + S.cat, i = 0, min = S.exShow[key] || 0, B = 30;
      exLazyOff();
      function more() {
        var end = Math.min(L.length, Math.max(i + B, min)), frag = document.createDocumentFragment(); min = 0;
        for (; i < end; i++) frag.appendChild(card(L[i]));
        grid.appendChild(frag); S.exShow[key] = i;
        if (i >= L.length) { sent.remove(); exLazyOff(); return; }
        if (!sent.parentNode) grid.parentNode ? grid.parentNode.insertBefore(sent, grid.nextSibling) : wrap.appendChild(sent);
        requestAnimationFrame(watch);
      }
      var sent = h('div', { class: 'ex-more muted small', role: 'status', text: 'Cargando más ejercicios…' });
      function watch() {
        if (!sent.isConnected) return;
        if (!('IntersectionObserver' in window)) { while (i < L.length) more(); return; }
        exLazyOff();
        EXIO = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { exLazyOff(); more(); } }, { root: sent.closest('main'), rootMargin: '0px 0px 900px 0px' });
        EXIO.observe(sent);
      }
      more();
    }
    q.addEventListener('input', function () { S.q = q.value; paint(); });
    wrap.appendChild(h('div', { class: 'bar', style: 'margin-top:18px' }, [
      h('h2', { class: 'h grow', style: 'margin:0', text: 'Ejercicios' }),
      h('button', { class: 'btn', type: 'button', text: '+ Añadir', onclick: function () { openAddEx(''); } })
    ]));
    wrap.appendChild(h('div', { class: 'search' }, [q, catsEl]));
    wrap.appendChild(favEl);
    wrap.appendChild(topEl);
    wrap.appendChild(grid);
    cats(); paint();
    return wrap;
  }

  function buildBackup() {
    return JSON.stringify({
      app: 'crossfit-entrenos', version: 1, exportado: new Date().toISOString(),
      sesiones: S.sessions, ejercicios: S.custom, marcas: Object.keys(S.marcas).map(function (k) { return S.marcas[k]; }), favoritos: Object.keys(S.favs || {})
    }, null, 1);
  }
  function restore(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { toast('Ese archivo no se puede leer'); return; }
    if (!o || o.app !== 'crossfit-entrenos' || !Array.isArray(o.sesiones)) { toast('Ese archivo no es una copia de este diario'); return; }
    var ses = o.sesiones.slice(0, 2000), exs = Array.isArray(o.ejercicios) ? o.ejercicios.slice(0, 500) : [], mks = Array.isArray(o.marcas) ? o.marcas.slice(0, 500) : [];
    ask({ title: 'Restaurar copia', text: 'Se añadirán ' + ses.length + ' sesiones, ' + exs.length + ' ejercicios' + (mks.length ? ' y ' + mks.length + ' marcas' : '') + '. Si alguna ya existe, se sustituirá por la de la copia.', ok: 'Restaurar' }).then(function (ok) {
      if (!ok) return;
      var jobs = [];
      ses.forEach(function (d) { var id = okId(d && d.id) ? d.id : uid(); var n = normSes(id, d); jobs.push(['sesiones', id, serialize(n)]); });
      exs.forEach(function (d) { var id = okId(d && d.id) ? d.id : slug(d && d.nombre); var n = normCustom(id, d); var doc = { nombre: n.nombre, cat: n.cat, tip: n.tip, loop: n.loop, alias: n.alias, lab: n.lab, f: n.f, m: n.m, ik: n.ik, creado: Date.now() }; if (n.md) doc.md = n.md; if (n.ti != null) doc.ti = n.ti; jobs.push(['ejercicios', id, doc]); });
      mks.forEach(function (d) { if (!d || !okId(d.id)) return; var n = normMarca(d.id, d); if (n.kg > 0) jobs.push(['marcas', d.id, { kg: n.kg, fecha: n.fecha, nombre: n.nombre, hist: n.hist }]); });
      (Array.isArray(o.favoritos) ? o.favoritos.slice(0, 500) : []).forEach(function (id) { if (okId(id)) jobs.push(['favoritos', id, { t: Date.now() }]); });
      var done = 0;
      (function next() {
        if (!jobs.length) { toast('Copia restaurada (' + done + ')'); return; }
        var j = jobs.shift();
        Store.set(j[0], j[1], j[2]).then(function () { done++; setTimeout(next, jobs.length > 60 ? 40 : 0); }, function () { toast('Se detuvo la restauración'); });
      })();
    });
  }
  function markBackup() { try { localStorage.setItem('cf_lastbackup', String(Date.now())); } catch (e) {} }
  /* Descarga de la copia en la app instalada: en tablet abre «Compartir» para guardarla en Archivos o enviarla */
  function appDownload(name, text) {
    try {
      var blob = new Blob([text], { type: 'application/json' });
      if (navigator.canShare && window.File) {
        var f = new File([blob], name, { type: 'application/json' });
        if (navigator.canShare({ files: [f] })) {
          navigator.share({ files: [f], title: 'Copia de Wodia' }).then(function () { markBackup(); toast('Copia guardada'); }, function () {});
          return;
        }
      }
      var u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 1500);
      markBackup(); toast('Copia descargada');
    } catch (e) { toast('No se pudo descargar. Usa «Copiar texto».'); }
  }
  function viewCp() {
    var wrap = h('div'), area = h('textarea', { class: 'i copybox', readonly: 'readonly', hidden: 'hidden', 'aria-label': 'Copia en texto' });
    var where = Store.mode === 'db' ? 'Tus entrenos se guardan en esta página, dentro de tu cuenta de Claude. Entras tú solo y los datos siguen ahí cada vez que vuelves.' :
      nbOn() ? 'Tus entrenos se guardan en este dispositivo y en tu cuenta de Wodia (' + nbUser().email + '): si cambias de móvil, entra con tu correo y aparecen. La copia sigue siendo útil por si acaso.' :
      window.CF_APP ? 'Tus entrenos se guardan en este dispositivo. Guarda una copia de vez en cuando: si borras la app o cambias de tablet, con ella lo recuperas todo.' :
      'Ahora mismo los entrenos solo se guardan en este navegador. Si abres la página desde Claude se guardarán en tu cuenta.';
    var lastB = 0; try { lastB = +localStorage.getItem('cf_lastbackup') || 0; } catch (e) {}
    var fromPf = CLOUD && S.cpRet === 'perfil' && nbOn() && !admMode();
    wrap.appendChild(fromPf ? h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Copia de seguridad' }), h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: function () { S.cpRet = null; S.view = 'perfil'; render(); scrTo(0); } })]) : h('h2', { class: 'h', text: 'Copia de seguridad' }));
    var c1 = h('div', { class: 'card' }, [h('h4', { text: 'Dónde está todo' }), h('p', { text: where }),
      h('p', { class: 'muted small', text: S.sessions.length + ' sesiones · ' + S.custom.length + ' ejercicios propios' + (window.CF_APP ? ' · Última copia: ' + (lastB ? fmtDate(dStr(lastB - new Date(lastB).getTimezoneOffset() * 60000)) : 'nunca') : '') })]);
    wrap.appendChild(c1);
    var btns = h('div', { class: 'bar', style: 'margin-top:10px' });
    if (Store.dl || window.CF_APP) btns.appendChild(h('button', {
      class: 'btn pri', type: 'button', text: 'Descargar copia',
      onclick: function () {
        if (!Store.dl) { appDownload('wodia-copia-' + todayStr() + '.json', buildBackup()); return; }
        Store.dl.save({ filename: 'wodia-copia-' + todayStr() + '.json', data: buildBackup() }).then(function () { toast('Copia guardada'); }, function (e) {
          if (e && e.code === 'declined') return;
          toast('No se pudo descargar. Usa «Copiar texto».');
        });
      }
    }));
    btns.appendChild(h('button', {
      class: 'btn', type: 'button', text: 'Copiar texto',
      onclick: function () {
        var t = buildBackup(); area.value = t; area.hidden = false;
        var done = function () { markBackup(); toast('Copia en el portapapeles'); };
        try { navigator.clipboard.writeText(t).then(done, function () { area.focus(); area.select(); toast('Selecciona el texto y cópialo'); }); } catch (e) { area.focus(); area.select(); }
      }
    }));
    var c2 = h('div', { class: 'card' }, [h('h4', { text: 'Guardar una copia' }), h('p', { text: 'Guarda el archivo en tu móvil, en tu correo o en la nube. Con él puedes recuperar todo cuando quieras.' }), btns, area]);
    wrap.appendChild(c2);
    var file = h('input', { type: 'file', accept: '.json,application/json', hidden: 'hidden', onchange: function () {
      var f = file.files && file.files[0]; if (!f) return;
      var r = new FileReader(); r.onload = function () { restore(String(r.result || '')); }; r.onerror = function () { toast('No se pudo leer el archivo'); }; r.readAsText(f); file.value = '';
    } });
    var paste = h('textarea', { class: 'i', placeholder: 'Pega aquí el texto de la copia', 'aria-label': 'Texto de la copia' });
    var c3 = h('div', { class: 'card' }, [h('h4', { text: 'Recuperar una copia' }),
      h('div', { class: 'bar' }, [h('button', { class: 'btn', type: 'button', text: 'Elegir archivo', onclick: function () { file.click(); } }), file]),
      h('details', { class: 'cp-paste' }, [h('summary', { text: 'O pegar el texto' }), paste, h('div', { class: 'bar', style: 'margin-top:8px' }, h('button', { class: 'btn sm', type: 'button', text: 'Restaurar', onclick: function () { if (paste.value.trim()) restore(paste.value); } }))])]);
    wrap.appendChild(c3);
    if (!fromPf) wrap.appendChild(h('div', { class: 'card' }, [h('h4', { text: '¿Dudas?' }),
      h('p', { text: 'En el tutorial tienes un repaso rápido de todo lo que puedes hacer en Wodia' + (CLOUD && !admMode() ? ', y en las preguntas frecuentes, las dudas más comunes.' : '.') }),
      h('div', { class: 'bar', style: 'margin-top:10px' }, [
        h('button', { class: 'btn', type: 'button', text: 'Ver el tutorial', onclick: function () { openTutorial(tutRole() || 'libre'); } }),
        CLOUD && !admMode() ? h('button', { class: 'btn', type: 'button', text: 'Preguntas frecuentes', onclick: function () { goFaq(); } }) : null])]));
    return wrap;
  }

  /* ---------- editor de sesión ---------- */
  function openEditor(ses, isNew) {
    // un entreno ya publicado en el box se cambia como borrador del box (los alumnos ven el de antes hasta publicar)
    if (ses && !ses._bx && CLOUD && boxCoach() && BX.pub && BX.pub[ses.id]) { bxEditWod(ses.id, ses); return; }
    if (!ses || !ses._bx) S.bxEd = null;
    if (S.view !== 'edit') S.editRet = S.view; S.editing = ses; S.touched = false; S.isNew = !!isNew; S.view = 'edit'; drawEditor(); scrTo(0); }
  function backFromEditor() {
    var r = S.editRet || 'ses';
    S.bxEd = null; if (S.bxT) { clearTimeout(S.bxT); S.bxT = 0; }
    if (r === 'day' && S.editing) S.day = S.editing.fecha;
    S.editing = null; S.view = r; render(); scrTo(0);
  }
  function closeEditor() {
    if (S.bxEd) {
      var e0 = S.bxEd;
      if (!S.touched && !S.bxT) { backFromEditor(); return; }
      setStatus('Guardando borrador…');
      bxSave().then(function () {
        toast(e0.kind === 'aj' ? 'Guardado como borrador ✓ ' + memName(e0.alumno) + ' sigue viendo el de antes' : e0.pub ? 'Cambios guardados como borrador ✓ Los alumnos siguen viendo el de antes' : 'Guardado como borrador ✓');
        if (S.bxEd === e0) backFromEditor();
      }, function () {});
      return;
    }
    if (S.timer) { clearTimeout(S.timer); S.timer = 0; if (S.editing && S.touched) queueSave(S.editing); }
    if (S.editing && plLocked(S.editing)) toast('Guardado. Es de hace más de una semana, así que queda bloqueado: con Wodia Plus lo ves.');
    backFromEditor();
  }
  function openSplit() {
    var s = S.editing; if (!s) return;
    var hrs = cleanHoras(s.horas);
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Separar una clase' }),
      h('p', { class: 'muted', text: 'Elige la hora que quieres apuntar aparte. Tendrá una copia de este entreno y lo que cambies ahí no afectará a las demás horas.' }),
      h('div', { class: 'bar', style: 'margin-top:12px' }, hrs.map(function (hr) {
        return h('button', { class: 'btn', type: 'button', text: fmtH(hr), onclick: function () { closeModal(); doSplit(hr); } });
      }))
    ]));
  }
  function doSplit(hr) {
    var s = S.editing; if (!s) return;
    if (S.timer) { clearTimeout(S.timer); S.timer = 0; }
    var c = JSON.parse(JSON.stringify(s));
    c.id = uid(); c.creado = Date.now(); c.mod = Date.now(); c.horas = [hr];
    s.horas = cleanHoras(s.horas).filter(function (x) { return x !== hr; }); s.mod = Date.now();
    queueSave(s); queueSave(c);
    S.editing = c; S.touched = true; S.isNew = false; drawEditor(); scrTo(0);
    toast('Clase de las ' + hr.slice(0, 5) + ' separada. Lo que cambies aquí solo afecta a esa clase.');
  }
  function refreshTotal() { var el = $('#tot'); if (el) el.textContent = totalMin(S.editing); }
  function swap(arr, i, j) { var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  function mini(label, key, e, ph) {
    var hint = key === 'pct' ? h('span', { class: 'f-hint' }) : null;
    function upd() { if (hint) hint.textContent = pctList(e.pct).length ? (pctKg(e) || (e.nombre.trim() ? 'sin 1RM' : '')) : ''; }
    var inp = h('input', { class: 'i', value: e[key], placeholder: ph || '', maxlength: '30', autocapitalize: 'off', autocomplete: 'off', 'aria-label': label, inputmode: key === 'pct' ? 'decimal' : null,
      oninput: function () { e[key] = inp.value; upd(); touch(); } });
    upd();
    return h('label', { class: 'f' }, [label, inp, hint]);
  }
  function unitCtl(lab, e) {
    var inp = lab.querySelector('input'), txt = lab.firstChild, orig = txt.nodeValue;
    var seg = h('span', { class: 'useg', role: 'group', 'aria-label': 'Unidad' }), hint = h('span', { class: 'f-hint u-hint' });
    lab.appendChild(seg); lab.appendChild(hint);
    function upd() {
      var us = exUnits(e.nombre);
      seg.textContent = '';
      if (!us) { if (e.ud) e.ud = ''; txt.nodeValue = orig; inp.placeholder = EXF.reps[1]; hint.textContent = ''; seg.hidden = true; return; }
      var u = exUnit(e); e.ud = u;
      txt.nodeValue = UNIT_LAB[u]; inp.placeholder = u === 'cal' ? '15/12' : u === 'm' ? '500' : EXF.reps[1];
      hint.textContent = u === 'reps' ? '' : 'Hombre/mujer: ' + (u === 'cal' ? '15/12' : '1000/800');
      seg.hidden = us.length < 2;
      if (us.length > 1) us.forEach(function (x) {
        seg.appendChild(h('button', { type: 'button', 'aria-pressed': x === u ? 'true' : 'false', text: x === 'cal' ? 'Cal' : UNIT_LAB[x], onclick: function (ev) { ev.preventDefault(); e.ud = x; touch(); upd(); } }));
      });
    }
    upd();
    return upd;
  }
  function exEl(bi, ei) {
    var b = S.editing.bloques[bi], e = b.ejercicios[ei], ex0 = findEx(e.nombre);
    var updUnit = null;
    function miniU(label, key, e2, ph) { var el = mini(label, key, e2, ph); if (key === 'reps') updUnit = unitCtl(el, e2); return el; }
    if (ex0 && ex0.n !== e.nombre) e.nombre = ex0.n;
    var thumb = h('button', { class: 'thumb', type: 'button', 'aria-label': 'Ver el ejercicio' });
    var input = h('input', { class: 'i', value: e.nombre, placeholder: 'Ejercicio (p. ej. Thruster)', maxlength: '80', autocomplete: 'off', 'aria-label': 'Nombre del ejercicio', 'data-ex': bi + '-' + ei });
    var sugg = h('div', { class: 'sugg', hidden: 'hidden' });
    function paintThumb() {
      var ex = findEx(e.nombre);
      thumb.innerHTML = hasPic(ex) ? thumbHTML(ex) : '<span class="nopic">' + (e.nombre.trim() ? 'sin<br>dibujo' : 'dibujo') + '</span>';
      thumb._ex = ex;
    }
    function hide() { sugg.hidden = true; }
    function pick(ex) { e.nombre = ex.n; input.value = ex.n; paintThumb(); hide(); touch(); if (updUnit) updUnit(); }
    function pickBtn(ex, cls) {
      return h('button', { type: 'button', class: cls || '', onclick: function () { pick(ex); } }, [h('span', { class: 'st', html: hasPic(ex) ? thumbHTML(ex) : '' }), h('span', { class: 'sn', text: ex.n })]);
    }
    function show() {
      var q = input.value.trim(), cur = findEx(q);
      sugg.textContent = '';
      if (q && cur && norm(cur.n) === norm(q)) { hide(); return; }
      if (!q) {
        var kind = blkKind(b), have = {};
        b.ejercicios.forEach(function (x) { if (x.nombre) have[norm(x.nombre)] = 1; });
        var fv = favList(function (ex) { return have[norm(ex.n)]; }).slice(0, 8), fvIds = {};
        fv.forEach(function (ex) { fvIds[ex.id] = 1; });
        if (fv.length) { sugg.appendChild(h('div', { class: 'sg-h', text: '★ Tus favoritos' })); sugg.appendChild(h('div', { class: 'sg-grid' }, fv.map(function (ex) { return pickBtn(ex, 'sg-c'); }))); }
        var recs = kindRecs(kind).filter(function (ex) { return !have[norm(ex.n)] && !fvIds[ex.id]; }).slice(0, 8);
        sugg.appendChild(h('div', { class: 'sg-h', text: 'Recomendados para ' + KIND[kind].n }));
        sugg.appendChild(h('div', { class: 'sg-grid' }, recs.map(function (ex) { return pickBtn(ex, 'sg-c'); })));
      } else {
        var items = suggest(q);
        if (items.length) items.forEach(function (ex) { sugg.appendChild(pickBtn(ex)); });
        else sugg.appendChild(h('p', { class: 'sg-none', text: 'Ninguno se llama así. Si es un ejercicio nuevo, se queda con ese nombre.' }));
      }
      sugg.appendChild(h('button', { type: 'button', class: 'sg-all', text: 'Ver todos ›', onclick: function () { hide(); exPicker(bi, ei, q); } }));
      sugg.hidden = false;
      // que se vea entero: si queda tapado por abajo (barra de guardar o teclado), se baja la pantalla
      setTimeout(function () {
        if (sugg.hidden) return;
        var r = sugg.getBoundingClientRect(), vh = window.visualViewport ? window.visualViewport.height : window.innerHeight, sb = $('.savebar'), lim = vh - (sb ? sb.offsetHeight + 8 : 8);
        if (r.bottom > lim) scrBy(Math.min(r.bottom - lim, r.top - 70));
      }, 30);
    }
    input.addEventListener('input', function () { e.nombre = input.value; paintThumb(); show(); touch(); if (updUnit) updUnit(); });
    input.addEventListener('focus', show);
    input.addEventListener('blur', function () { setTimeout(hide, 200); });
    thumb.addEventListener('click', function () {
      if (thumb._ex) openDetail(thumb._ex); else if (e.nombre.trim()) openAddEx(e.nombre.trim());
    });
    paintThumb();
    var act = h('div', { class: 'exa' }, [
      h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Subir ejercicio', text: '↑', disabled: ei === 0 ? 'disabled' : null, onclick: function () { swap(b.ejercicios, ei, ei - 1); touch(); drawEditor(); } }),
      h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Bajar ejercicio', text: '↓', disabled: ei === b.ejercicios.length - 1 ? 'disabled' : null, onclick: function () { swap(b.ejercicios, ei, ei + 1); touch(); drawEditor(); } }),
      h('button', { class: 'ibtn x', type: 'button', 'aria-label': 'Quitar ejercicio', text: '✕', onclick: function () { b.ejercicios.splice(ei, 1); recalc(b); touch(); drawEditor(); } })
    ]);
    var note = h('input', { class: 'i note', value: e.notas, placeholder: 'Notas (técnica, sensaciones…)', maxlength: '300', 'aria-label': 'Notas del ejercicio', oninput: function () { e.notas = this.value; touch(); } });
    var cfg = TCFG[b.tipo || ''] || TCFG[''], canSets = blkKind(b) === 'fue' && cfg.ex.indexOf('reps') >= 0;
    var sets = (e.sets || []).map(function (st, si) {
      function miniS(label, key, x, ph) {
        var hint = key === 'pct' ? h('span', { class: 'f-hint' }) : null;
        function upd() { if (hint) hint.textContent = pctList(st.pct).length ? (pctKg({ nombre: e.nombre, pct: st.pct }) || (e.nombre.trim() ? 'sin 1RM' : '')) : ''; }
        var inp = h('input', { class: 'i', value: st[key] || '', placeholder: ph || '', maxlength: '30', autocapitalize: 'off', autocomplete: 'off', 'aria-label': label + ' (' + (si + 2) + '.ª fila)', inputmode: key === 'pct' ? 'decimal' : 'text', 'data-set': key === 'reps' ? bi + '-' + ei + '-s' + si : null,
          oninput: function () { st[key] = inp.value; upd(); touch(); } });
        upd();
        return h('label', { class: 'f' }, [label, inp, hint]);
      }
      return h('div', { class: 'set-x' }, [
        h('div', { class: 'set-h' }, [h('span', { text: 'Luego' }), h('button', { class: 'ibtn x', type: 'button', 'aria-label': 'Quitar esta fila de series', text: '✕', onclick: function () { e.sets.splice(si, 1); if (!e.sets.length) delete e.sets; touch(); drawEditor(); } })]),
        exGrid(b, st, miniS)
      ]);
    });
    var addSet = canSets && (e.sets || []).length < 8 ? h('button', { class: 'btn sm set-add', type: 'button', text: '+ Otra serie', title: 'Por ejemplo: 3 × 2 al 80 % y luego 3 × 4 al 70 %', onclick: function () {
      var last = (e.sets && e.sets.length) ? e.sets[e.sets.length - 1] : e;
      (e.sets = e.sets || []).push({ series: last.series || '', reps: '', pct: '', peso: '', descanso: last.descanso || '', minuto: '', tiempo: '' });
      touch(); drawEditor(bi + '-' + ei + '-s' + (e.sets.length - 1));
    } }) : null;
    return h('div', { class: 'ex' + (sets.length ? ' has-sets' : '') }, [
      h('div', { class: 'exh' }, [thumb, h('div', { class: 'nw' }, [input, sugg, act])]),
      exGrid(b, e, miniU)
    ].concat(sets, [addSet, note]));
  }
  function exPicker(bi, ei, q0) {
    var b = S.editing.bloques[bi], kind = blkKind(b), tab = q0 ? 'todos' : kind, sel = [], have = {};
    b.ejercicios.forEach(function (x) { if (x.nombre) have[norm(x.nombre)] = 1; });
    var q = h('input', { class: 'i exp-q', type: 'search', placeholder: 'Buscar por nombre (en español o inglés)', 'aria-label': 'Buscar ejercicio', autocomplete: 'off', value: q0 || '' });
    var list = h('div', { class: 'exp-list' }), add = h('button', { class: 'btn pri wide', type: 'button', text: 'Elige uno o varios' }); add.disabled = true;
    var tabs = h('div', { class: 'seg seg-w exp-tabs', role: 'group', 'aria-label': 'Tipo de ejercicio' });
    function upd() { add.disabled = !sel.length; add.textContent = sel.length ? 'Añadir ' + (sel.length === 1 ? '1 ejercicio' : sel.length + ' ejercicios') : 'Elige uno o varios'; }
    function row(ex) {
      var on = sel.indexOf(ex) >= 0;
      var r = h('button', { class: 'exp-r', type: 'button', 'aria-pressed': on ? 'true' : 'false' }, [
        h('span', { class: 'st', html: hasPic(ex) ? thumbHTML(ex) : '' }),
        h('span', { class: 'exp-n' }, [h('b', { text: ex.n }), h('span', { text: have[norm(ex.n)] ? 'Ya está en el bloque' : catName(ex.cat) })]),
        h('span', { class: 'exp-k', 'aria-hidden': 'true', text: on ? String(sel.indexOf(ex) + 1) : '' })]);
      r.onclick = function () { var k = sel.indexOf(ex); if (k >= 0) sel.splice(k, 1); else sel.push(ex); paint(); upd(); };
      return r;
    }
    function sec(title, arr) { if (!arr.length) return; list.appendChild(h('div', { class: 'rk-h exp-sh', text: title })); arr.forEach(function (ex) { list.appendChild(row(ex)); }); }
    function paint() {
      var top = list.scrollTop; list.textContent = '';
      Array.prototype.forEach.call(tabs.children, function (t) { t.setAttribute('aria-pressed', t.dataset.k === tab && !q.value.trim() ? 'true' : 'false'); });
      var txt = q.value.trim(), all = lib().list, shown = {};
      if (txt) {
        var r = suggest(txt, 60);
        if (r.length) sec('Resultados', r); else list.appendChild(h('p', { class: 'muted', style: 'padding:14px 4px', text: 'No hay ninguno con «' + txt + '». Prueba con otra palabra o en inglés.' }));
      } else if (tab === 'todos') {
        sec('★ Tus favoritos', favList());
        Fig.CATS.concat([['otr', 'Mis ejercicios']]).forEach(function (c) { sec(c[1], all.filter(function (ex) { return (ex.cat || 'otr') === c[0] || (c[0] === 'otr' && !Fig.CATS.some(function (x) { return x[0] === ex.cat; })); })); });
      } else {
        var K = KIND[tab], fv = favList(), recs = kindRecs(tab).filter(function (ex) { return !isFav(ex.id); });
        sec('★ Tus favoritos', fv);
        fv.concat(recs).forEach(function (ex) { shown[ex.id] = 1; });
        sec('Típicos ' + K.de, recs);
        K.cats.forEach(function (c) { sec('Más de ' + catName(c).toLowerCase(), all.filter(function (ex) { return !shown[ex.id] && (ex.cat === c || (ex.also || []).indexOf(c) >= 0) && (shown[ex.id] = 1); })); });
      }
      list.scrollTop = top;
    }
    [['cal', 'Calentamiento'], ['fue', 'Fuerza'], ['wod', 'WOD'], ['todos', 'Todos']].forEach(function (o) {
      var t = h('button', { type: 'button', text: o[1], onclick: function () { tab = o[0]; q.value = ''; list.scrollTop = 0; paint(); } }); t.dataset.k = o[0]; tabs.appendChild(t);
    });
    q.addEventListener('input', function () { list.scrollTop = 0; paint(); });
    add.onclick = function () {
      if (!sel.length) return;
      var names = sel.map(function (ex) { return ex.n; }), cur = b.ejercicios[ei], at = ei + 1;
      if (cur && !cur.nombre.trim()) { cur.nombre = names.shift(); }
      names.forEach(function (n) { b.ejercicios.splice(at++, 0, { nombre: n, tiempo: '', series: '', reps: '', peso: '', descanso: '', minuto: '', notas: '' }); });
      recalc(b); touch(); closeModal(); drawEditor();
      toast(sel.length === 1 ? 'Añadido: ' + sel[0].n : 'Añadidos ' + sel.length + ' ejercicios ✓');
    };
    paint(); upd();
    openModal(h('div', { class: 'sheet exp-sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Elegir ejercicios' }),
      h('p', { class: 'muted', style: 'margin:0 0 10px', text: 'Bloque «' + (b.nombre || 'sin nombre') + '». Marca uno o varios: se añaden en el orden en que los marcas.' }),
      q, tabs, list, h('div', { class: 'exp-foot' }, add)
    ]));
  }
  function blockEl(bi) {
    var s = S.editing, b = s.bloques[bi];
    var name = h('input', { class: 'bn', value: b.nombre, placeholder: 'Nombre del bloque', maxlength: '60', 'aria-label': 'Nombre del bloque', oninput: function () { b.nombre = this.value; touch(); } });
    if (!b.wod || typeof b.wod !== 'object') b.wod = {};
    if (b.tipo == null) b.tipo = '';
    var min = h('input', { class: 'i mn', type: 'number', inputmode: 'decimal', min: '0', step: 'any', value: b.min === '' ? '' : String(b.min), placeholder: 'min', 'aria-label': 'Minutos del bloque',
      oninput: function () { b.min = this.value === '' ? '' : Math.max(0, toNum(this.value, 0)); refreshTotal(); touch(); } });
    var exs = h('div', { class: 'exs' }, b.ejercicios.map(function (_, ei) { return exEl(bi, ei); }));
    exs.appendChild(h('button', { class: 'btn sm addex', type: 'button', text: '+ Ejercicio', onclick: function () {
      b.ejercicios.push({ nombre: '', tiempo: '', series: '', reps: '', peso: '', descanso: '', minuto: '', notas: '' }); recalc(b); touch(); drawEditor(bi + '-' + (b.ejercicios.length - 1));
    } }));
    return h('section', { class: 'block' }, [
      h('div', { class: 'bh' }, [name, min, h('span', { class: 'u', text: 'min' }), h('div', { class: 'ba' }, [
        h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Subir bloque', text: '↑', disabled: bi === 0 ? 'disabled' : null, onclick: function () { swap(s.bloques, bi, bi - 1); touch(); drawEditor(); } }),
        h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Bajar bloque', text: '↓', disabled: bi === s.bloques.length - 1 ? 'disabled' : null, onclick: function () { swap(s.bloques, bi, bi + 1); touch(); drawEditor(); } }),
        h('button', { class: 'ibtn x', type: 'button', 'aria-label': 'Quitar bloque', text: '✕', onclick: function () {
          var go = function () { s.bloques.splice(bi, 1); touch(); drawEditor(); };
          if (b.ejercicios.length) ask({ title: 'Quitar bloque', text: 'Se quitará «' + (b.nombre || 'Bloque') + '» con sus ' + b.ejercicios.length + ' ejercicios.', ok: 'Quitar', danger: true }).then(function (ok) { if (ok) go(); }); else go();
        } })
      ])]), typeRow(b, min), exs, resRow(b)
    ]);
  }
  function discPicker(s) {
    var box = h('div', { class: 'dpick', role: 'radiogroup', 'aria-label': 'Tipo de entreno' });
    function paint() {
      box.textContent = '';
      var L = discList(boxCoach()).map(function (x) { return [x.k, x.n]; });
      if (!L.some(function (x) { return x[0] === discOk(s.disc); })) L.unshift([discOk(s.disc), discName(s.disc)]);
      L.forEach(function (d) {
        box.appendChild(h('button', { class: 'dopt', type: 'button', role: 'radio', 'aria-checked': discOk(s.disc) === d[0] ? 'true' : 'false', style: dvar(d[0]),
          onclick: function () { s.disc = d[0]; s.dx = dxOk(d[0]); S.lastDisc = d[0]; touch(); paint(); } }, [h('i', { class: 'dd', 'aria-hidden': 'true' }), d[1]]));
      });
    }
    paint();
    return h('div', { class: 'f', style: 'margin-top:12px' }, [h('span', { text: 'Tipo de entreno' }), box]);
  }
  function drawEditor(focusKey) {
    var s = S.editing, app = $('#app'), sy = scrY();
    app.textContent = '';
    app.appendChild(topbar());
    var title = h('input', { class: 'title', value: s.titulo, placeholder: 'Nombre (opcional)', maxlength: '80', 'aria-label': 'Nombre de la sesión', oninput: function () { s.titulo = this.value; touch(); } });
    var date = h('input', { class: 'i', type: 'date', value: s.fecha, 'aria-label': 'Fecha', onchange: function () { if (this.value) { s.fecha = this.value; touch(); } } });
    var notes = h('textarea', { class: 'i', placeholder: 'Notas de la sesión', maxlength: '2000', 'aria-label': 'Notas de la sesión', value: s.notas, oninput: function () { s.notas = this.value; touch(); } });
    var blocks = h('div', null, s.bloques.map(function (_, bi) { return blockEl(bi); }));
    if (!Array.isArray(s.horas)) s.horas = [];
    var hrsBox = h('div', { class: 'hrsed' });
    var splitBtn = h('button', { class: 'btn sm ghost', type: 'button', text: 'Separar una clase', onclick: openSplit });
    function splitVis() { splitBtn.hidden = cleanHoras(s.horas).length < 2; }
    function paintHrs(focusLast) {
      hrsBox.textContent = '';
      s.horas.forEach(function (v, i) {
        var parts = String(v || '').split('-');
        var ini = h('input', { class: 'i tm', type: 'time', value: parts[0] || '', 'aria-label': 'Inicio de la clase ' + (i + 1) });
        var fin = h('input', { class: 'i tm', type: 'time', value: parts[1] || '', 'aria-label': 'Fin de la clase ' + (i + 1) });
        function upd(ev) {
          if (ev && ev.target === ini && ini.value && !fin.value) fin.value = addMin(ini.value, 60);
          s.horas[i] = ini.value + (fin.value ? '-' + fin.value : ''); touch(); splitVis();
        }
        ['input', 'change'].forEach(function (n) { ini.addEventListener(n, upd); fin.addEventListener(n, upd); });
        hrsBox.appendChild(h('span', { class: 'hc' }, [
          h('span', { class: 'hl', text: 'De' }), ini, h('span', { class: 'hl', text: 'a' }), fin,
          h('button', { class: 'ibtn x', type: 'button', 'aria-label': 'Quitar esta clase', text: '✕', onclick: function () { s.horas.splice(i, 1); touch(); paintHrs(); } })
        ]));
      });
      hrsBox.appendChild(h('button', { class: 'btn sm', type: 'button', text: s.horas.length ? '+ Otra clase' : '+ Añadir clase', onclick: function () { s.horas.push(nextHour(s.horas)); touch(); paintHrs(true); } }));
      hrsBox.appendChild(splitBtn); splitVis();
      if (focusLast) { var l = hrsBox.querySelectorAll('input'); if (l.length) l[l.length - 1].focus(); }
    }
    paintHrs();
    var chips = h('div', { class: 'chips' }, QUICK.map(function (n) {
      return h('button', { class: 'chipbtn', type: 'button', text: '+ ' + n, onclick: function () { s.bloques.push(newBlock(n === 'Otro' ? '' : n)); touch(); drawEditor(); } });
    }));
    var e = S.bxEd, dr = e ? drGet(e.id) : null, me = nbOn() ? nbUser().id : '', ban = null;
    if (e) {
      ban = e.kind === 'aj' ? ['Entreno de ' + memName(e.alumno), 'Solo cambia el suyo, y sigue viendo el de antes hasta que pulses «Guardar cambios». Se guarda solo como borrador mientras escribes.']
        : e.kind === 'ind' ? ['Entreno individual · borrador', 'Se guarda solo mientras escribes y lo ven los demás coaches. Cuando esté listo, pulsa «Enviar a alumnos».']
        : e.pub ? ['Cambiando un entreno publicado', 'Se guarda solo como borrador mientras escribes. Los alumnos siguen viendo el de antes hasta que pulses «Publicar cambios».' + (e.pubBy ? ' Lo publicó por última vez ' + memName(e.pubBy) + '.' : '')]
        : ['Borrador del box', 'Se guarda solo mientras escribes y lo ven los demás coaches. Los alumnos no lo verán hasta que pulses «Publicar».'];
      if (dr && dr.editor && dr.editor !== me) ban[1] += ' Último en editarlo: ' + memName(dr.editor) + ', ' + agoText(dr.actualizado) + '.';
    }
    var noDate = !!(e && e.kind !== 'box');
    var stTxt = e ? (S.touched ? 'Borrador guardado' : dr ? 'Borrador' : e.pub ? 'Sin cambios' : 'Nuevo') : (S.touched ? 'Guardado' : (S.isNew ? 'Nueva sesión' : 'Sin cambios'));
    var pubTxt = e ? (e.kind === 'aj' ? 'Guardar cambios' : e.kind === 'ind' ? 'Enviar a alumnos' : e.pub ? 'Publicar cambios' : 'Publicar') : 'Guardar sesión';
    app.appendChild(h('main', null, [
      h('div', { class: 'ed-top' }, [h('button', { class: 'btn sm', type: 'button', text: '← Volver', onclick: closeEditor }), h('span', { class: 'status', id: 'st', text: stTxt })]),
      ban ? h('div', { class: 'ind-ban' + (e.kind === 'box' ? ' dr' : '') }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: e.kind === 'box' ? ICON.diario : ICON.send }), h('span', null, [h('b', { text: ban[0] }), h('span', { text: ban[1] })])]) : null,
      title,
      discPicker(s),
      noDate ? h('div', { class: 'meta' }, [h('div', { class: 'total' }, [h('b', { id: 'tot', text: String(totalMin(s)) }), 'minutos de entreno'])]) : h('div', { class: 'meta' }, [h('label', { class: 'f', style: 'flex:1' }, ['Fecha', date]), h('div', { class: 'total' }, [h('b', { id: 'tot', text: String(totalMin(s)) }), 'minutos de entreno'])]),
      noDate ? null : h('div', { class: 'f hrsg', role: 'group', 'aria-label': 'Clases' }, [h('span', { text: 'Clases (inicio y fin)' }), hrsBox, h('span', { class: 'hint', text: 'Si varias clases hacen este mismo entreno, añade aquí todas.' })]),
      blocks, chips,
      h('label', { class: 'f', style: 'margin-top:18px' }, ['Notas', notes]),
      e ? h('div', { class: 'edfoot' }, [h('button', { class: 'btn danger', type: 'button', text: e.pub || e.kind === 'aj' ? 'Descartar cambios' : 'Descartar borrador', onclick: bxDiscard })]) : h('div', { class: 'edfoot' }, [
        h('button', { class: 'btn', type: 'button', text: 'Duplicar sesión', onclick: function () {
          var c = JSON.parse(JSON.stringify(s)); c.id = uid(); c.fecha = todayStr(); c.creado = Date.now(); c.mod = Date.now(); c.titulo = c.titulo ? c.titulo : '';
          if (S.timer) { clearTimeout(S.timer); S.timer = 0; if (S.touched) queueSave(s); }
          S.editing = c; S.touched = true; S.isNew = false; queueSave(c); drawEditor(); scrTo(0); toast('Sesión duplicada con la fecha de hoy');
        } }),
        h('button', { class: 'btn danger', type: 'button', text: 'Borrar sesión', onclick: function () {
          var inBox = CLOUD && BX.cur && boxCoach() && BX.pub[s.id];
          ask({ title: 'Borrar sesión', text: 'Se borrará esta sesión y no se puede deshacer.' + (inBox ? ' También se quitará de ' + BX.cur.nombre + ', con los resultados que hayan apuntado.' : ''), ok: 'Borrar', danger: true }).then(function (ok) {
            if (!ok) return;
            if (S.timer) { clearTimeout(S.timer); S.timer = 0; }
            delete Q[s.id];
            var wb = inBox ? boxDropWod({ id: s.id, fecha: BX.pub[s.id] || s.fecha }) : Promise.resolve();
            Store.del('sesiones', s.id).then(function () { return wb; }).then(function () { toast(inBox ? 'Sesión borrada y quitada del box' : 'Sesión borrada'); if (inBox) render(); }, function (e) { toast(inBox ? nbMsg(e) : 'No se pudo borrar'); });
            backFromEditor();
          });
        } })
      ]),
      e ? h('div', { class: 'savebar two' }, [h('button', { class: 'btn wide', type: 'button', text: 'Guardar borrador', onclick: bxSaveExit }), h('button', { id: 'savebtn', class: 'btn pri wide', type: 'button', text: pubTxt, onclick: saveSession })])
        : h('div', { class: 'savebar' }, h('button', { id: 'savebtn', class: 'btn pri wide', type: 'button', text: 'Guardar sesión', onclick: saveSession }))
    ]));
    scrTo(sy);
    if (focusKey) { var f = $('[data-ex="' + focusKey + '"]') || $('[data-set="' + focusKey + '"]'); if (f) { f.focus(); try { f.scrollIntoView({ block: 'center' }); } catch (e) {} } }
  }

  function markOverflow() {
    Array.prototype.forEach.call(document.querySelectorAll('.wk'), function (w) {
      var s = w.querySelector('.wk-strip'); if (s) w.classList.toggle('ovf', s.scrollWidth > s.clientWidth + 4);
    });
  }
  /* ---------- Armazón fijo: la cabecera y la barra de abajo no se mueven; solo se desplaza el contenido (main) ---------- */
  function scrEl() { return document.querySelector('#app > main'); }
  function scrY() { var m = scrEl(); return m ? m.scrollTop : 0; }
  function scrTo(y) { var m = scrEl(); if (m) m.scrollTop = Math.max(0, y || 0); }
  function scrBy(d) { var m = scrEl(); if (m) m.scrollTop += d; }
  function scrH() { var m = scrEl(); return m ? m.scrollHeight : 0; }
  function scrVH() { var m = scrEl(); return m ? m.clientHeight : 0; }
  /* iPhone: al cerrar el teclado o tras un tirón, la página entera puede quedarse desplazada y las barras se descolocan.
     Si no se está escribiendo, se devuelve todo a su sitio. */
  function vpTyping() { var a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); }
  function vpHeal() {
    if (vpTyping()) return;
    var de = document.documentElement, b = document.body;
    if (window.scrollY || window.scrollX || de.scrollTop || (b && b.scrollTop)) { window.scrollTo(0, 0); de.scrollTop = 0; if (b) b.scrollTop = 0; }
  }
  /* iPhone con Wodia en la pantalla de inicio (iOS 26): mientras la página es más corta que la pantalla, el sistema
     solo dibuja hasta unos 59 px antes del borde de abajo. Con la clase ios-pwa la página mide lo mismo que la pantalla
     (ver style.css) y el sistema le da la pantalla entera. Además, si tras cerrar el teclado se queda encogida, se recoloca. */
  if (navigator.standalone === true) document.documentElement.classList.add('ios-pwa');
  var vpMax = window.innerHeight;
  function vpRestore() {
    vpMax = Math.max(vpMax, window.innerHeight);
    if (vpTyping() || vpMax - window.innerHeight <= 4) return;
    var a = document.getElementById('app'); if (!a) return;
    var y = scrY(); a.style.display = 'none'; void a.offsetHeight; a.style.display = ''; scrTo(y);
  }
  var vpT = 0;
  function vpSoon() { clearTimeout(vpT); vpT = setTimeout(vpHeal, 120); }
  document.addEventListener('focusout', function () { vpSoon(); setTimeout(vpRestore, 140); setTimeout(function () { vpHeal(); vpRestore(); }, 500); });
  window.addEventListener('scroll', vpSoon, { passive: true });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', vpSoon);
  window.addEventListener('pageshow', vpSoon);
  window.addEventListener('resize', function () { if (!vpTyping()) vpMax = Math.max(vpMax, window.innerHeight); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { vpMax = window.innerHeight; }, 400); });
  var rzT = 0;
  window.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(markOverflow, 150); });
  function render() {
    if (S.view === 'edit') return;
    boxTheme();
    var app = $('#app'), sy = scrY();
    app.textContent = '';
    app.appendChild(topbar());
    if (PJO && (PJO.modo === 'win' || nbOn())) app.appendChild(pjoBar());
    if (CLOUD && !nbOn()) { app.appendChild(h('main', null, viewLogin())); scrTo(0); return; }
    if (roleUnknown()) {
      if (!BX.loading) boxLoad();
      app.appendChild(h('main', null, h('div', { class: 'boot-load', role: 'status' }, [h('span', { class: 'boot-spin', 'aria-hidden': 'true' }), h('p', { class: 'muted', text: 'Preparando tu Wodia…' })])));
      return;
    }
    var adm = admMode();
    if (adm && !ADM_VIEWS[S.view]) S.view = 'admin';
    if (!adm && (ADM_TABS[S.view] || S.view === 'conta') && BX.loaded) S.view = 'hoy';
    var stu = !adm && stuMode();
    if (stu && S.view === 'day') S.view = 'hoy';
    if (stu && (S.view === 'ses' || S.view === 'mes')) { calSet(S.view === 'ses' ? 'semana' : 'mes'); S.view = 'cal'; }
    if (!stu && !adm && S.view === 'cal') S.view = diarioVista() === 'mes' ? 'mes' : 'ses';
    if (!stu && (S.view === 'ses' || S.view === 'mes')) diarioSet(S.view === 'mes' ? 'mes' : 'semana');
    if (S.view === 'guia' && !(CLOUD && tutRole() === 'coach')) S.view = 'perfil';
    var v = S.view === 'guia' ? viewGuia() : S.view === 'faq' && CLOUD ? viewFaq() : S.view === 'prog' && CLOUD ? viewProg() : S.view === 'rank' && CLOUD ? viewRank() : S.view === 'compes' && CLOUD ? viewCompes() : S.view === 'chat' && CLOUD ? viewChat() : S.view === 'avisos' && CLOUD ? viewAvisos() : stu && S.view === 'hoy' ? viewStu('dia') : stu && S.view === 'cal' ? viewStu('cal') : S.view === 'perfil' && CLOUD ? viewPerfil() : S.view === 'plus' && CLOUD ? viewPlus() : S.view === 'admin' && CLOUD ? viewAdmin() : S.view === 'abox' && CLOUD ? viewAdmBoxes() : S.view === 'acta' && CLOUD ? viewAdmCuentas() : S.view === 'conta' && CLOUD ? viewConta() : S.view === 'adudas' && CLOUD ? viewAdmDudas() : S.view === 'anuevos' && CLOUD ? viewAdmNuevos() : S.view === 'box' && CLOUD ? viewBox() : S.view === 'rm' ? viewRm() : S.view === 'hoy' ? viewHoy() : S.view === 'ex' ? viewEx() : S.view === 'cp' ? viewCp() : S.view === 'mes' ? viewMes() : S.view === 'day' ? viewDay() : viewSes();
    var conv = chInConv();
    app.appendChild(h('main', null, conv ? v : [h('div', { class: 'dz-bg', 'aria-hidden': 'true' }, [h('i'), dzLogo()]), v]));
    app.classList.toggle('in-chat', conv);
    app.classList.toggle('in-conta', S.view === 'conta' && !conv);
    if (GU.volver && S.view !== 'guia' && !conv) { var gvb = guVolverBar(); if (gvb) app.appendChild(gvb); }
    if (!conv) app.appendChild(tabs());
    Array.prototype.forEach.call(app.querySelectorAll('.wk-strip'), function (el) {
      var w = el.getAttribute('data-w');
      if (S.us[w]) el.scrollLeft = S.pos[w] || 0;
      else { var t = el.querySelector('.today'); if (t) el.scrollLeft = Math.max(0, t.offsetLeft + t.offsetWidth + 14 - el.clientWidth); }
    });
    markOverflow();
    scrTo(sy);
    if (LG.on) setTimeout(lgTick, 0);
    if (ltDirty() && !ltShown() && !modalEl) setTimeout(function () { if (ltDirty() && !ltShown() && !modalEl) ltAsk(function () {}); }, 0);
    tutMaybe();
  }

  /* ---------- Pantalla: el entreno proyectado, esquemático y con los dibujos en movimiento ---------- */
  var PJ = { el: null, sesId: null, tv: false, focus: -1, hideT: 0, unsub: null, lastSent: null, lastJson: '', rs: null, rsSrc: '', solo: false, poll: 0, tvAt: null, tvKey: '', tvBusy: false, wl: null };
  function findSes(id) { if (PJ.rs && PJ.rs.id === id) return PJ.rs; for (var i = 0; i < S.sessions.length; i++) if (S.sessions[i].id === id) return S.sessions[i]; return null; }
  function projBlocks(s) { return s.bloques.filter(function (b) { return b.ejercicios.some(function (e) { return e.nombre.trim(); }); }); }
  function canFull() { try { return !!(document.fullscreenEnabled && document.documentElement.requestFullscreen); } catch (e) { return false; } }
  function pjFull() {
    if (!PJ.el || !canFull()) return;
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else { var p = PJ.el.requestFullscreen(); if (p && p.catch) p.catch(function () { toast('Este navegador no deja poner pantalla completa aquí'); }); }
    } catch (e) {}
  }
  function pjWake() {
    if (!PJ.el) return;
    PJ.el.classList.remove('idle'); clearTimeout(PJ.hideT);
    PJ.hideT = setTimeout(function () { if (PJ.el) PJ.el.classList.add('idle'); }, 3500);
  }
  function pjMove(d) {
    var s = PJ.sesId ? findSes(PJ.sesId) : null; if (!s) return;
    var n = projBlocks(s).length; if (!n) return;
    var f = PJ.focus + d;
    if (f < -1) f = n - 1; if (f > n - 1) f = -1;
    PJ.focus = f; drawProj();
  }
  function pjBx() { var b = boxThemeBox(); return b && b.color1 && b.color2 ? ' bxp' : ''; }
  function openProj(id, tv) {
    PJ.sesId = id || null; PJ.tv = !!tv; PJ.focus = -1; PJ.lastJson = '';
    if (!PJ.el) {
      PJ.el = h('div', { class: 'proj', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Entreno en pantalla', tabindex: '-1' });
      PJ.el.addEventListener('mousemove', pjWake);
      PJ.el.addEventListener('touchstart', pjWake, { passive: true });
      document.body.appendChild(PJ.el); document.body.classList.add('noscroll');
    }
    if (PJ.tv) { try { if (location.hash !== '#pantalla') location.hash = 'pantalla'; } catch (e) {} subTV(); pjTvStart(); }
    drawProj(); pjWake();
    try { PJ.el.focus(); } catch (e) {}
  }
  function closeProj() {
    if (!PJ.el) return;
    if (PJ.unsub) { try { PJ.unsub(); } catch (e) {} PJ.unsub = null; }
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
    pjTvStop();
    pjClkStop(); PJ.clk = null;
    PJ.el.remove(); PJ.el = null; PJ.sesId = null; PJ.tv = false; PJ.rs = null;
    if (PJ.solo) { try { window.close(); } catch (e) {} }
    document.body.classList.remove('noscroll');
    try { if (location.hash === '#pantalla') location.hash = ''; } catch (e) {}
  }
  document.addEventListener('keydown', function (ev) {
    if (!PJ.el) return;
    if (ev.key === 'Escape') { if (!document.fullscreenElement) closeProj(); return; }
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); pjMove(ev.key === 'ArrowRight' ? 1 : -1); }
    else if (ev.key === 'f' || ev.key === 'F') pjFull();
    pjWake();
  });
  /* Modo pantalla (TV): recibe el entreno que se envía desde el móvil */
  function subTV() {
    if (PJ.unsub || !Store.db) return;
    try {
      PJ.unsub = Store.db.doc('pantalla/actual').onSnapshot(function (snap) {
        var d = snap && snap.exists ? snap.data() : null;
        if (!d || !okId(d.sesion)) return;
        var t = toNum(d.envio, 0);
        if (PJ.lastSent === null) { PJ.lastSent = t; if (Date.now() - t > 12 * 3600e3) return; }
        else if (t === PJ.lastSent) return;
        PJ.lastSent = t; PJ.sesId = d.sesion; PJ.focus = -1; PJ.lastJson = ''; drawProj(); pjWake();
      }, function () {});
    } catch (e) {}
  }
  function sendToScreen(id) {
    if (!Store.db) { toast('Para enviar a otra pantalla hay que abrir la página desde Claude'); return; }
    Store.db.doc('pantalla/actual').set({ sesion: id, envio: Date.now() }).then(function () {
      toast('Enviado. En la otra pantalla abre la página en «Modo pantalla».');
    }, function () { toast('No se pudo enviar. Revisa la conexión.'); });
  }
  function pjEx(e, b) {
    var ex = findEx(e.nombre), fig = h('div', { class: 'pj-fig' }), det = exDetail(e, b, true);
    if (hasPic(ex)) { fig.innerHTML = thumbHTML(ex); liveAdd(fig, ex); }
    return h('div', { class: 'pj-ex' }, [fig, h('div', { class: 'pj-tx' }, [h('div', { class: 'pj-n', text: ex ? ex.n : e.nombre })].concat(
      exLines(e, b, true).map(function (d) { return h('div', { class: 'pj-d', text: d }); }),
      [e.notas ? h('div', { class: 'pj-o', text: e.notas }) : null]))]);
  }
  function pjBlock(b) {
    var exs = b.ejercicios.filter(function (e) { return e.nombre.trim(); }), line = b.tipo ? tipoLine(b) : '';
    return h('section', { class: 'pj-b' }, [
      h('div', { class: 'pj-bh' }, [h('span', { class: 'pj-bn', text: b.nombre || 'Bloque' }), b.min !== '' && b.min ? h('span', { class: 'pj-min', text: b.min + '′' }) : null]),
      h('div', { class: 'pj-bt' }, [b.tipo ? h('span', { class: 'pj-tag', text: tipoInfo(b.tipo)[1] }) : null, line ? h('span', { class: 'pj-line', text: line }) : null, (function () { var s = findSes(PJ.sesId), bi = s ? s.bloques.indexOf(b) : -1; return bi >= 0 ? tmBtn(s, bi, 'tmb pj-tmb') : null; })()]),
      h('div', { class: 'pj-exs', style: '--c:' + Math.min(3, Math.max(1, exs.length)) }, exs.map(function (e) { return pjEx(e, b); }))
    ]);
  }
  function pjControls(s, n) {
    var kids = [];
    if (s && n > 1) {
      kids.push(h('button', { class: 'pj-btn', type: 'button', 'aria-label': 'Bloque anterior', text: '‹', onclick: function () { pjMove(-1); } }));
      kids.push(h('span', { class: 'pj-pos', text: PJ.focus < 0 ? 'Todo' : 'Bloque ' + (PJ.focus + 1) + ' de ' + n }));
      kids.push(h('button', { class: 'pj-btn', type: 'button', 'aria-label': 'Bloque siguiente', text: '›', onclick: function () { pjMove(1); } }));
    }
    if (canFull()) kids.push(h('button', { class: 'pj-btn wide', type: 'button', text: 'Pantalla completa', onclick: pjFull }));
    if (PJ.tv && s) kids.push(h('button', { class: 'pj-btn wide', type: 'button', text: 'Elegir otro', onclick: function () { PJ.sesId = null; drawProj(); } }));
    kids.push(h('button', { class: 'pj-btn wide', type: 'button', text: 'Salir', onclick: closeProj }));
    return h('div', { class: 'pj-ctl' }, kids);
  }
  function drawProj() {
    if (!PJ.el) return;
    var s = PJ.sesId ? findSes(PJ.sesId) : null, el = PJ.el;
    PJ.lastJson = s ? JSON.stringify(serialize(s)) : '';
    el.textContent = '';
    if (PJ.clk) { drawClk(); return; }
    pjClkStop();
    if (!s) {
      var today = todayStr(), list = (byDay()[today] || []);
      el.className = 'proj wait' + (el.classList.contains('idle') ? ' idle' : '') + pjBx();
      el.appendChild(pjControls(null, 0));
      el.appendChild(h('div', { class: 'pj-wait' }, [
        pjBx() || (boxThemeBox() && boxThemeBox().logo) ? h('div', { class: 'pj-logo pj-bx' }, [boxLogoEl(boxThemeBox(), 'lg', boxThemeBox().color1), h('span', { text: boxThemeBox().nombre })]) : h('div', { class: 'pj-logo', html: brandHTML() }),
        h('h1', { text: PJ.tv || PJ.solo ? 'Pantalla lista' : 'Este entreno ya no existe' }),
        PJ.solo ? h('p', { text: 'Elige qué proyectar desde la ventana principal de Wodia.' }) : null,
        PJ.tv ? pjTvInfo() : null,
        PJ.tv && (Store.db || !pjTvOk() || list.length) ? h('p', { text: Store.db ? 'Desde el móvil, abre un entreno y pulsa «Enviar a la pantalla». O elige uno de hoy:' : pjTvOk() ? 'O elige uno de tu diario de hoy:' : 'Elige un entreno de hoy:' }) : null,
        PJ.tv && list.length ? h('div', { class: 'pj-pick' }, list.map(function (x) {
          return h('button', { type: 'button', class: 'pj-pickb', style: dvar(x.disc), onclick: function () { PJ.sesId = x.id; PJ.focus = -1; drawProj(); } },
            [discChip(x.disc), h('b', { text: (x.horas.length ? x.horas.map(function (v) { return v.slice(0, 5); }).join(' · ') + '  ' : '') + (x.titulo || exNames(x).slice(0, 3).join(', ') || 'Entreno') })]);
        })) : (PJ.tv && !pjTvOk() ? h('p', { class: 'pj-mute', text: 'Hoy no hay entrenos apuntados.' }) : null)
      ]));
      return;
    }
    var blocks = projBlocks(s);
    if (PJ.focus >= blocks.length) PJ.focus = -1;
    var shown = PJ.focus < 0 ? blocks : [blocks[PJ.focus]];
    el.className = 'proj' + (PJ.focus >= 0 || shown.length === 1 ? ' one' : '') + (el.classList.contains('idle') ? ' idle' : '') + pjBx();
    el.style.cssText = dvar(s.disc);
    var meta = [longD(s.fecha)].concat(s.horas.map(fmtH)), tm = totalMin(s);
    if (tm) meta.push(tm + ' min');
    el.appendChild(h('header', { class: 'pj-h' }, [
      h('div', { class: 'pj-tt' }, [discChip(s.disc), h('h1', { text: s.titulo || tagOf(s) || 'Entreno del día' }), h('div', { class: 'pj-meta', text: meta.join('  ·  ') })]),
      pjControls(s, blocks.length)
    ]));
    if (!shown.length) { el.appendChild(h('div', { class: 'pj-wait' }, h('h1', { text: 'Este entreno todavía no tiene ejercicios' }))); return; }
    el.appendChild(h('main', { class: 'pj-grid', style: '--cols:' + Math.min(4, shown.length) }, shown.map(pjBlock)));
  }
  function refreshProj() {
    if (!PJ.el || !PJ.sesId) return;
    var s = findSes(PJ.sesId), j = s ? JSON.stringify(serialize(s)) : '';
    if (j !== PJ.lastJson) drawProj();
  }
  /* El entreno que llega de fuera: de la tele del box (por internet) o de la ventana principal (ventana aparte) */
  function pjShowRemote(d) {
    if (!d || typeof d !== 'object') return;
    if (d.pjreloj && typeof d.pjreloj === 'object') { pjClkSet(d.pjreloj); return; }
    if (PJ.clk) { pjClkStop(); PJ.clk = null; }
    var src = String(d.pjid || ''), s = normSes('pj-remoto', d);
    if (src !== PJ.rsSrc || PJ.sesId !== s.id) PJ.focus = -1;
    if (typeof d.pjfocus === 'number' && d.pjfocus >= -1) PJ.focus = Math.floor(d.pjfocus);   // el coach ha mandado solo una parte (o todo: -1)
    PJ.rs = s; PJ.rsSrc = src; PJ.sesId = s.id; PJ.lastJson = '';
    drawProj(); pjWake();
  }
  function pjNoRemote() {
    if (PJ.clk) { pjClkStop(); PJ.clk = null; drawProj(); }
    if (!PJ.rs) return; PJ.rs = null; PJ.rsSrc = ''; PJ.sesId = null; PJ.focus = -1; drawProj();
  }
  /* El reloj que manda el coach: la tele cuenta sola con la hora de este aparato y se pone al día con cada cambio */
  function pjClkSet(c) {
    var P = c.plan && typeof c.plan === 'object' ? c.plan : {}, ph = Array.isArray(P.phases) ? P.phases.slice(0, 400) : [];
    var plan = { title: str(P.title, 60) || 'Cronómetro', tag: str(P.tag, 120), kind: str(P.kind, 20), up: !!P.up, cap: Math.max(0, toNum(P.cap, 0)), result: P.result === 'time' || P.result === 'rounds' || P.result === 'minute' ? P.result : null,
      exs: (Array.isArray(P.exs) ? P.exs : []).slice(0, 20).map(function (x) { return str(x, 80); }),
      phases: ph.map(function (q) { q = q && typeof q === 'object' ? q : {}; return { d: Math.max(1, toNum(q.d, 60)), lab: str(q.lab, 40), k: q.k === 'rest' ? 'rest' : 'work', ex: Math.floor(toNum(q.ex, -1)), sub: str(q.sub, 60) }; }) };
    if (!plan.phases.length) plan.phases = [{ d: 99 * 3600, lab: 'CRONÓMETRO', k: 'work', ex: -1, sub: '' }];
    var est = ['listo', 'marcha', 'pausa', 'fin'].indexOf(c.estado) >= 0 ? c.estado : 'listo';
    var nu = { plan: plan, estado: est, base: Math.max(0, toNum(c.base, 0)), desde: toNum(c.desde, 0), res: c.res && typeof c.res === 'object' ? { val: str(c.res.val, 40), why: str(c.res.why, 10), total: toNum(c.res.total, 0) } : null };
    var same = PJ.clk && JSON.stringify(PJ.clk.plan) === JSON.stringify(plan);
    PJ.clk = nu; PJ.rs = null; PJ.sesId = null;
    if (!same || !PJ.cr) drawProj(); else pjClkTick();
    pjWake();
  }
  function pjClkStop() { if (PJ.clkIv) { clearInterval(PJ.clkIv); PJ.clkIv = 0; } PJ.cr = null; }
  function drawClk() {
    var c = PJ.clk, P = c.plan, el = PJ.el;
    el.className = 'proj clk' + (el.classList.contains('idle') ? ' idle' : '') + pjBx();
    el.style.cssText = '';
    var r = PJ.cr = { lab: h('div', { class: 'tm-lab' }), time: h('div', { class: 'tm-time', 'aria-live': 'off' }), sub: h('div', { class: 'tm-sub' }), bar: h('i'), mark: '' };
    r.box = h('div', { class: 'pj-tmr' }, [
      h('header', { class: 'tm-h' }, [h('div', { class: 'tm-tt' }, [h('div', { class: 'tm-brand', html: brandHTML() }), h('div', { class: 'tm-name', text: P.title }), P.tag ? h('div', { class: 'tm-tag', text: P.tag }) : null]), pjControls(null, 0)]),
      h('main', { class: 'tm-mid' }, [r.lab, r.time, h('div', { class: 'tm-bar' }, r.bar), r.sub])
    ]);
    if (P.exs.length) { r.exs = h('div', { class: 'tm-exs' }, P.exs.map(function (x) { return h('span', { text: x }); })); r.box.appendChild(r.exs); }
    el.appendChild(r.box);
    pjClkTick();
    if (!PJ.clkIv) PJ.clkIv = setInterval(pjClkTick, 200);
  }
  function pjClkTick() {
    var c = PJ.clk, r = PJ.cr;
    if (!c || !r || !PJ.el) { pjClkStop(); return; }
    var P = c.plan, ms = c.base + (c.estado === 'marcha' ? Date.now() - c.desde : 0), k = 'prep', mark = '', run = c.estado === 'marcha';
    var st = c.estado === 'fin' ? { end: true, total: c.res ? c.res.total : ms / 1000 - TM_PREP } : tmAt(P, ms / 1000);
    if (c.estado === 'listo') {
      r.lab.textContent = 'LISTO'; r.time.textContent = fmtT(P.up ? 0 : P.phases[0].d);
      r.sub.textContent = 'El coach lo pone en marcha desde su móvil'; r.bar.style.width = '0%';
    } else if (st.end) {
      k = 'end'; mark = 'end';
      var cap = c.res ? c.res.why === 'cap' : !!st.capped;
      var early = !!(c.res && c.res.why === 'stop');   // el coach le ha dado a «Terminar»
      r.lab.textContent = cap ? 'TIME CAP' : early ? 'FIN' : '¡TIEMPO!';
      r.time.textContent = P.result === 'time' && !cap ? (c.res && c.res.val ? c.res.val : fmtT(st.total)) : P.up ? fmtT(cap ? P.cap : st.total) : early ? fmtT(st.total) : '0:00';
      r.sub.textContent = P.result === 'time' && !cap ? 'Tiempo final' : early && !P.up ? 'Tiempo hecho' : 'Se acabó'; r.bar.style.width = '100%';
      if (run && r.mark && r.mark !== 'end') horn();
    } else if (st.prep) {
      var n = Math.ceil(st.left);
      r.lab.textContent = c.estado === 'pausa' ? 'EN PAUSA' : 'PREPÁRATE'; r.time.textContent = String(n);
      r.sub.textContent = c.estado === 'pausa' ? 'El coach lo ha parado un momento' : 'Empieza en ' + n + ' s';
      r.bar.style.width = ((1 - st.left / TM_PREP) * 100) + '%';
      mark = 'p' + n; if (run && mark !== r.mark && n <= 3 && n >= 1) beep(660, 0.14);
    } else {
      var ph = st.ph; k = ph.k;
      r.lab.textContent = c.estado === 'pausa' ? 'EN PAUSA' : ph.lab;
      r.time.textContent = P.up ? fmtT(st.el) : fmtT(Math.ceil(st.left - 0.0001));
      r.sub.textContent = c.estado === 'pausa' ? ph.lab + (ph.sub ? ' · ' + ph.sub : '') : (ph.sub || '') + (P.up && P.cap ? (ph.sub ? ' · ' : '') + 'Límite ' + fmtT(P.cap) : '');
      r.bar.style.width = (P.up ? (P.cap ? st.el / P.cap : 0) : st.el / ph.d) * 100 + '%';
      if (r.exs) Array.prototype.forEach.call(r.exs.children, function (x, j) { x.classList.toggle('on', j === ph.ex); });
      var sec = Math.ceil(st.left);
      mark = 'f' + st.i + (!P.up && ph.d >= 10 && sec <= 3 ? '-' + sec : '');
      if (run && mark !== r.mark && r.mark) {
        if (r.mark.split('-')[0] !== 'f' + st.i) beep(ph.k === 'rest' ? 520 : 990, 0.5, 0.25); else beep(660, 0.14);
      }
    }
    r.box.dataset.k = c.estado === 'pausa' ? 'prep' : k;
    r.box.classList.toggle('paused', c.estado === 'pausa');
    r.mark = mark;
  }
  /* Modo pantalla con Wodia en la tele: pregunta cada pocos segundos si el coach ha mandado algo */
  function pjTvOk() { return !!(CLOUD && nbOn() && BX.cur && BX.me && (BX.me.rol === 'coach' || BX.me.rol === 'alumno')); }
  function pjTvSede() {
    if (!BX.cur || !sedesOn()) return null;
    var v = null; try { v = localStorage.getItem('cf_tv_sede_' + BX.cur.id); } catch (e) {}
    return sedeById(v) ? v : null;
  }
  /* Teles con nombre: si en una sede hay varias, cada una se pone nombre aquí y el coach le puede mandar algo solo a ella */
  function telesDe(sede) { return (BX.teles || []).filter(function (x) { return (x.sede_id || null) === (sede || null); }).sort(function (a, b) { return String(a.nombre).localeCompare(String(b.nombre), 'es'); }); }
  function teleById(id) { return (BX.teles || []).filter(function (x) { return x.id === id; })[0] || null; }
  function telesLoad() { return nbSelect('teles', 'select=*&box_id=eq.' + BX.cur.id + '&order=nombre').then(function (r) { BX.teles = r || []; }, function () {}); }
  function pjTvTele() {
    if (!BX.cur) return null;
    var v = null; try { v = localStorage.getItem('cf_tv_tele_' + BX.cur.id); } catch (e) {}
    var t = v ? teleById(v) : null;
    return t && (t.sede_id || null) === (sedesOn() ? pjTvSede() : null) ? t.id : null;
  }
  function pjTvTeleSet(id) {
    try { if (id) localStorage.setItem('cf_tv_tele_' + BX.cur.id, id); else localStorage.removeItem('cf_tv_tele_' + BX.cur.id); } catch (e) {}
    PJ.tvKey = ''; PJ.tvAt = null; drawProj(); pjTvTick();
  }
  function pjTvName() {
    var sede = sedesOn() ? pjTvSede() : null, tl = telesDe(sede), mine = pjTvTele(), kids = [];
    kids.push(h('p', { class: 'pj-mute', text: mine ? 'Esta tele se llama:' : 'Si hay varias teles' + (sedesOn() ? ' en esta sede' : '') + ', ponle nombre a esta. Así el coach le puede mandar algo solo a ella:' }));
    if (tl.length) kids.push(h('div', { class: 'pj-sedes' }, tl.map(function (x) {
      return h('button', { type: 'button', class: 'pj-btn wide' + (x.id === mine ? ' on' : ''), 'aria-pressed': x.id === mine ? 'true' : 'false', text: x.nombre, onclick: function () { pjTvTeleSet(x.id); } });
    }).concat([h('button', { type: 'button', class: 'pj-btn wide' + (!mine ? ' on' : ''), 'aria-pressed': !mine ? 'true' : 'false', text: 'Sin nombre', onclick: function () { pjTvTeleSet(''); } })])));
    var inp = h('input', { class: 'pj-in', type: 'text', maxlength: '30', placeholder: 'Ej.: Tele del rack', 'aria-label': 'Nombre nuevo para esta tele', autocomplete: 'off' });
    var ok = h('button', { class: 'pj-btn wide', type: 'button', text: tl.length ? 'Otro nombre' : 'Poner nombre' });
    ok.onclick = function () {
      var n = inp.value.trim(); if (!n) { inp.focus(); return; }
      ok.disabled = true;
      nbRpc('tele_crear', { p_box: BX.cur.id, p_sede: sede, p_nombre: n }).then(function (id) {
        return telesLoad().then(function () { pjTvTeleSet(id); });
      }, function (e) { ok.disabled = false; toast(nbMsg(e)); });
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok.onclick(); });
    kids.push(h('div', { class: 'pj-tnew' }, [inp, ok]));
    return kids;
  }
  function pjTvInfo() {
    if (!CLOUD) return null;
    if (!pjTvOk()) return h('p', { class: 'pj-mute', text: 'Para recibir el entreno desde el móvil del coach, entra en Wodia en esta tele con una cuenta del box.' });
    var cur = pjTvSede(), kids = [];
    if (!sedesOn() || cur) kids.push(h('p', { text: 'Esperando el entreno de ' + BX.cur.nombre + '. El coach lo manda desde su móvil con «Proyectar» › «En la tele».' }));
    if (sedesOn()) {
      kids.push(h('p', { class: 'pj-mute', text: cur ? 'Esta tele es de la sede:' : 'Elige de qué sede es esta tele:' }));
      kids.push(h('div', { class: 'pj-sedes' }, BX.sedes.map(function (x) {
        return h('button', { type: 'button', class: 'pj-btn wide' + (x.id === cur ? ' on' : ''), 'aria-pressed': x.id === cur ? 'true' : 'false', text: x.nombre, onclick: function () {
          try { localStorage.setItem('cf_tv_sede_' + BX.cur.id, x.id); } catch (e) {}
          PJ.tvKey = ''; PJ.tvAt = null; drawProj(); pjTvTick();
        } });
      })));
    }
    if (!sedesOn() || cur) kids = kids.concat(pjTvName());
    return h('div', { class: 'pj-tvi' }, kids);
  }
  function pjLock() { try { if (navigator.wakeLock && !PJ.wl && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function (l) { PJ.wl = l; l.addEventListener('release', function () { PJ.wl = null; }); }, function () {}); } catch (e) {} }
  // pregunta cada 4 s; con un reloj en pantalla, cada segundo (para que la pausa y el empezar lleguen enseguida)
  function pjTvStart() { pjTvStop(); if (!CLOUD) return; PJ.poll = setInterval(function () { if (Date.now() - (PJ.tvLast || 0) >= (PJ.clk && PJ.clk.estado !== 'fin' ? 900 : 3900)) pjTvTick(); }, 500); pjTvTick(); }
  function pjTvStop() {
    if (PJ.poll) { clearInterval(PJ.poll); PJ.poll = 0; }
    PJ.tvAt = null; PJ.tvKey = ''; PJ.tvBusy = false;
    if (PJ.wl) { try { PJ.wl.release(); } catch (e) {} PJ.wl = null; }
  }
  function pjTvTick() {
    if (!PJ.el || !PJ.tv || PJ.tvBusy) return;
    pjLock();
    var tele = pjTvOk() ? pjTvTele() : null;
    var key = !pjTvOk() ? 'fuera' : sedesOn() && !pjTvSede() ? 'sin-sede' : BX.cur.id + '|' + (pjTvSede() || '') + '|' + (tele || '');
    if (key !== PJ.tvKey) { PJ.tvKey = key; PJ.tvAt = null; if (!PJ.sesId) drawProj(); }
    if (key === 'fuera' || key === 'sin-sede' || document.visibilityState === 'hidden') return;
    PJ.tvBusy = true; PJ.tvLast = Date.now();
    (tele ? nbRpc('pantalla_ver_tele', { p_box: BX.cur.id, p_sede: pjTvSede(), p_tele: tele, p_desde: PJ.tvAt })
      : nbRpc('pantalla_ver', { p_box: BX.cur.id, p_sede: pjTvSede(), p_desde: PJ.tvAt })).then(function (r) {
      PJ.tvBusy = false;
      if (!PJ.el || !PJ.tv || PJ.tvKey !== key) return;
      r = r || {}; if (r.igual) return;
      var first = PJ.tvAt === null; PJ.tvAt = r.enviado || null;
      if (r.sesion && !(first && Date.now() - Date.parse(r.enviado) > 12 * 3600e3)) pjShowRemote(r.sesion);
      else pjNoRemote();
    }, function (e) {
      PJ.tvBusy = false;
      // la quitaron desde los ajustes del box: vuelve a ser una tele sin nombre
      if (tele && /tele_no_existe|tele_de_otra_sede/.test(String((e && e.message) || ''))) { try { localStorage.removeItem('cf_tv_tele_' + BX.cur.id); } catch (x) {} telesLoad().then(function () { PJ.tvKey = ''; drawProj(); }); }
    });
  }
  /* Lo que este aparato está proyectando fuera (teles del box o ventana aparte), para poder cambiarlo y pararlo.
     Teles: { modo: 'tv', box, teles: [{ sede, tele, part, id, t, j }] }: cada una es una sede entera (tele: null; sede null = el box)
     o una tele con nombre (tele: su id). part: el bloque que se manda (-1 = todo el entreno). */
  var PJO = null, PJC = null;
  function pjoLoad() {
    try {
      var v = JSON.parse(localStorage.getItem('cf_proyectando') || 'null'); if (!v || v.modo !== 'tv' || !v.box) return;
      var ts = Array.isArray(v.teles) ? v.teles : okId(v.id) ? [{ sede: v.sede || null, id: v.id, t: v.t, j: v.j }] : [];   // antes: una sola tele
      ts = ts.filter(function (x) { return x && okId(x.id) && typeof x.j === 'string'; }).map(function (x) {
        return { sede: x.sede || null, tele: x.tele || null, part: typeof x.part === 'number' ? x.part : -1, clk: typeof x.clk === 'number' ? x.clk : -1, pn: String(x.pn || ''), id: x.id, t: String(x.t || ''), j: x.j };
      });
      if (ts.length) PJO = { modo: 'tv', box: v.box, teles: ts };
    } catch (e) {}
  }
  function pjoSave() {
    try {
      if (PJO && PJO.modo === 'tv' && PJO.teles.length) localStorage.setItem('cf_proyectando', JSON.stringify({ modo: 'tv', box: PJO.box, teles: PJO.teles.map(function (x) { return { sede: x.sede, tele: x.tele, part: x.part, clk: x.clk, pn: x.pn, id: x.id, t: x.t, j: x.j }; }) }));
      else localStorage.removeItem('cf_proyectando');
    } catch (e) {}
  }
  // cómo se llama cada sitio en la barra de arriba: largo (si solo hay uno) o corto (en la lista)
  function pjWhere(x, corto) {
    var sd = x.sede ? sedeById(x.sede) : null, varias = sedesOn() && BX.sedes.length > 1;
    if (x.tele) { var t = teleById(x.tele), n = t ? t.nombre : 'Tele'; return corto ? n + (varias && sd ? ' · ' + sd.nombre : '') : 'En «' + n + '»' + (varias && sd ? ' (' + sd.nombre + ')' : ''); }
    var muchas = telesDe(x.sede).length > 0;
    if (corto) return sd ? sd.nombre + (muchas ? ' (todas)' : '') : muchas ? 'Todas las teles' : 'Tele del box';
    return (muchas ? 'En las teles' : 'En la tele') + (sd ? ' de ' + sd.nombre : ' del box');
  }
  // ¿este sitio (sede entera o tele) está en la lista?
  function pjSame(x, list) { return list.some(function (y) { return x.tele ? y.tele === x.tele : !y.tele && (y.sede || null) === (x.sede || null); }); }
  // apunta lo mandado a esos sitios (lo de antes en esos sitios se olvida; si es una sede, también lo de sus teles)
  function pjoPut(box, sitios, entry) {
    if (PJO && PJO.modo === 'win') pjoStop(true);
    if (!PJO || PJO.modo !== 'tv' || PJO.box !== box) PJO = { modo: 'tv', box: box, teles: [] };
    sitios.forEach(function (x) {
      PJO.teles = PJO.teles.filter(function (y) { return x.tele ? y.tele !== x.tele : (y.sede || null) !== (x.sede || null); });
      PJO.teles.push(Object.assign({ sede: x.sede || null, tele: x.tele || null }, entry));
    });
    // lo que ya no lleva el reloj deja de recibir el mando
    if (TM.cast) TM.cast.sitios = TM.cast.sitios.filter(function (y) { return PJO.teles.some(function (z) { return z.clk >= 0 && pjSame(z, [y]); }); });
    pjoSave();
  }
  function pjPartName(s, part) { var bl = part >= 0 ? projBlocks(s)[part] : null; return bl ? (bl.nombre || 'Bloque ' + (part + 1)) : ''; }
  function pjPayload(s, part) { var d = pjData(s); d.pjfocus = part >= 0 ? part : -1; return d; }
  function pjTitleP(s, part) { var n = pjPartName(s, part); return pjTitle(s) + (n ? ' · ' + n : ''); }
  function pjData(s) { var d = serialize(s); d.pjid = s.id; return d; }
  function pjTitle(s) { return s.titulo || tagOf(s) || 'Entreno del día'; }
  function pjWinOk() { try { return !!(window.BroadcastChannel && window.matchMedia && matchMedia('(pointer: fine)').matches); } catch (e) { return false; } }
  function pjChan() {
    if (!PJC && window.BroadcastChannel) {
      PJC = new BroadcastChannel('wodia-proyectar');
      PJC.onmessage = function (ev) {
        var m = ev.data || {};
        if (PJ.solo) { if (m.t === 'ver') pjShowRemote(m.s); else if (m.t === 'parar') { pjNoRemote(); try { window.close(); } catch (e) {} } return; }
        if (!PJO || PJO.modo !== 'win') return;
        if (m.t === 'hola') PJC.postMessage({ t: 'ver', s: JSON.parse(PJO.j) });
        else if (m.t === 'adios') { var o = PJO; setTimeout(function () { if (PJO === o && (!o.w || o.w.closed)) { PJO = null; render(); } }, 900); }
      };
    }
    return PJC;
  }
  function pjSoloStart() {  // esta ventana es la ventana aparte que se pasa a la tele
    PJ.solo = true; openProj(null, false);
    if (!pjChan()) return;
    PJC.postMessage({ t: 'hola' });
    window.addEventListener('pagehide', function () { try { PJC.postMessage({ t: 'adios' }); } catch (e) {} });
  }
  function projAsk(s) {
    var win = pjWinOk(), tv = boxCoach();
    if (!win && !tv) { openProj(s.id, false); return; }
    var part = -1, clk = -1, bl = projBlocks(s);
    // bloques con reloj (AMRAP, EMOM, For Time… o con sus minutos): su cronómetro se puede mandar a las teles
    var relojes = tv ? s.bloques.map(function (b, i) { return { b: b, i: i }; }).filter(function (x) { return x.b.tipo || pnum(x.b.min) > 0; }) : [];
    function opt(t, p, fn, extra) { return h('div', { class: 'pj-optw' }, [h('button', { class: 'pj-opt', type: 'button', onclick: function () { closeModal(); fn(); } }, [h('b', { text: t }), h('span', { class: 'muted small', text: p })]), extra || null]); }
    function send(sitios) { if (clk >= 0) projClk(s, clk, sitios); else projTv(s, sitios, part); }
    // las teles con nombre de una sede: botones para mandar solo a una
    function chips(sede) {
      var tl = telesDe(sede); if (!tl.length) return null;
      return h('div', { class: 'pj-tels', role: 'group', 'aria-label': 'Solo en una tele' }, [h('span', { class: 'muted small', text: 'Solo en:' })].concat(tl.map(function (x) {
        return h('button', { class: 'chip pj-tel', type: 'button', text: x.nombre, onclick: function () { closeModal(); send([{ sede: sede, tele: x.id }]); } });
      })));
    }
    function grupo(sede) { return telesDe(sede).length ? 'En todas sus teles a la vez. ' : ''; }
    var where = h('div', { class: 'pj-opts' });
    function paintWhere() {
      where.textContent = '';
      var kids = [opt('En esta pantalla', clk >= 0 ? 'El cronómetro de este bloque, en este aparato.' : 'El entreno ocupa toda la pantalla. Para volver a la app, pulsa «Salir».', function () {
        if (clk >= 0) { openTimer(tmFromBlock(s, clk)); return; }
        openProj(s.id, false); if (part >= 0) { PJ.focus = part; drawProj(); }
      })];
      var cue = clk >= 0 ? 'Lo pones en marcha desde este móvil. ' : '';
      if (tv) {
        if (sedesOn() && BX.sedes.length > 1) kids.push(opt('En todas las teles', 'Las teles de todas las sedes a la vez (' + BX.sedes.map(function (x) { return x.nombre; }).join(', ') + '). ' + (cue || 'Si cambias el entreno, se cambia en todas, y las paras todas juntas.'), function () { send(BX.sedes.map(function (x) { return { sede: x.id, tele: null }; })); }));
        if (sedesOn()) BX.sedes.forEach(function (x) { kids.push(opt((telesDe(x.id).length ? 'En las teles de ' : 'En la tele de ') + x.nombre, grupo(x.id) + (cue || 'Con Wodia abierta en «Modo pantalla». Tú sigues usando la app.'), function () { send([{ sede: x.id, tele: null }]); }, chips(x.id))); });
        else kids.push(opt(telesDe(null).length ? 'En las teles del box' : 'En la tele del box', grupo(null) + (cue || 'Con Wodia abierta en «Modo pantalla». Tú sigues usando la app.'), function () { send([{ sede: null, tele: null }]); }, chips(null)));
      }
      if (win && clk < 0) kids.push(opt('En una ventana aparte', 'Para el ordenador conectado a la tele: pasa la ventana a la tele y sigue trabajando aquí.', function () { projWin(s, part); }));
      kids.forEach(function (k) { where.appendChild(k); });
    }
    // qué se manda: todo el entreno, un bloque o el reloj de un bloque
    var parts = null, clks = null;
    function paintWhat() {
      if (parts) {
        parts.textContent = '';
        [{ i: -1, n: 'Todo' }].concat(bl.map(function (b, i) { return { i: i, n: b.nombre || 'Bloque ' + (i + 1) }; })).forEach(function (o) {
          parts.appendChild(h('button', { type: 'button', 'aria-pressed': clk < 0 && part === o.i ? 'true' : 'false', text: o.n, onclick: function () { part = o.i; clk = -1; paintWhat(); paintWhere(); } }));
        });
      }
      if (clks) {
        clks.textContent = '';
        clks.appendChild(h('span', { class: 'muted small', text: 'Reloj:' }));
        relojes.forEach(function (x) {
          clks.appendChild(h('button', { class: 'chip pj-tel pj-clk', type: 'button', 'aria-pressed': clk === x.i ? 'true' : 'false', onclick: function () { clk = clk === x.i ? -1 : x.i; paintWhat(); paintWhere(); } },
            [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.timer }), x.b.nombre || 'Bloque ' + (x.i + 1)]));
        });
      }
    }
    if (bl.length > 1) parts = h('div', { class: 'seg seg-w pj-parts', role: 'group', 'aria-label': 'Qué mandar' });
    if (relojes.length) clks = h('div', { class: 'pj-tels pj-clks', role: 'group', 'aria-label': 'Mandar el reloj de un bloque' });
    paintWhat(); paintWhere();
    var what = parts || clks;
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Proyectar' }), h('p', { class: 'muted small', style: 'margin:0 0 10px', text: '«' + pjTitle(s) + '»' }),
      what ? h('div', { class: 'rk-h eb-h', text: 'Qué' }) : null, parts, clks,
      what ? h('div', { class: 'rk-h eb-h', text: 'Dónde' }) : null,
      where]));
  }
  // manda el entreno (o una parte) a sedes enteras o a teles con nombre; este aparato las recuerda para cambiarlas y pararlas.
  // Mandar a una sede vale para todas sus teles y les quita lo suyo (igual que hace la base de datos).
  function projTv(s, sitios, part) {
    part = typeof part === 'number' ? part : -1;
    var box = BX.cur.id, d = pjPayload(s, part), j = JSON.stringify(d), err = null;
    Promise.all(sitios.map(function (x) {
      var call = x.tele ? nbRpc('pantalla_enviar_tele', { p_box: box, p_tele: x.tele, p_sesion: d }) : nbRpc('pantalla_enviar', { p_box: box, p_sede: x.sede, p_sesion: d });
      return call.then(function () { return x; }, function (e) { err = err || e; return null; });
    })).then(function (ok) {
      ok = ok.filter(Boolean);
      if (ok.length) { pjoPut(box, ok, { part: part, clk: -1, pn: pjPartName(s, part), id: s.id, t: pjTitleP(s, part), j: j }); render(); }
      if (err) toast((ok.length ? 'No llegó a todas las teles. ' : '') + nbMsg(err));
      else toast((ok.length > 1 ? 'En todas las teles ✓' : 'En la tele ✓') + ' Puedes seguir usando la app');
    });
  }
  // el reloj de un bloque en las teles: se abre el cronómetro en este móvil y hace de mando
  function projClk(s, bi, sitios) {
    var box = BX.cur.id, P = tmFromBlock(s, bi), err = null, name = s.bloques[bi].nombre || 'Bloque ' + (bi + 1);
    openTimer(P); TM.cast = { box: box, sid: s.id, bi: bi, sitios: [] };
    var d = tmCastData(), j = JSON.stringify(d);
    Promise.all(sitios.map(function (x) {
      var call = x.tele ? nbRpc('pantalla_enviar_tele', { p_box: box, p_tele: x.tele, p_sesion: d }) : nbRpc('pantalla_enviar', { p_box: box, p_sede: x.sede, p_sesion: d });
      return call.then(function () { return x; }, function (e) { err = err || e; return null; });
    })).then(function (ok) {
      ok = ok.filter(Boolean);
      if (ok.length) {
        pjoPut(box, ok, { part: -1, clk: bi, pn: 'Reloj · ' + name, id: s.id, t: pjTitle(s) + ' · Reloj de ' + name, j: j });
        if (TM.cast && TM.cast.sid === s.id && TM.cast.bi === bi) { TM.cast.sitios = TM.cast.sitios.concat(ok.filter(function (x) { return !pjSame(x, TM.cast.sitios); })); tmDraw(); }
        render();
      }
      if (err) toast((ok.length ? 'No llegó a todas las teles. ' : '') + nbMsg(err));
      else toast('Reloj en la tele ✓ Pulsa «Empezar» cuando estéis listos');
    });
  }
  // volver a abrir el mando de un reloj que está en las teles (por ejemplo, después de cerrar el cronómetro)
  function tmCastOpen(x) {
    var d = null; try { d = JSON.parse(x.j).pjreloj; } catch (e) {}
    if (!d || !d.plan || !Array.isArray(d.plan.phases)) return;
    var P = Object.assign({}, d.plan, { sid: x.id, bi: d.bi });
    openTimer(P);
    TM.started = d.estado !== 'listo'; TM.done = d.estado === 'fin'; TM.res = d.res || null;
    TM.acc = (+d.base || 0) + (d.estado === 'marcha' ? Math.max(0, Date.now() - (+d.desde || Date.now())) : 0);
    if (d.estado === 'marcha') { TM.run = true; TM.t0 = performance.now(); if (!TM.iv) TM.iv = setInterval(tmTick, 100); }
    TM.cast = { box: PJO.box, sid: x.id, bi: d.bi, sitios: PJO.teles.filter(function (y) { return y.clk === x.clk && y.id === x.id; }).map(function (y) { return { sede: y.sede, tele: y.tele }; }) };
    tmDraw();
  }
  function projWin(s, part) {
    part = typeof part === 'number' ? part : -1;
    var d = pjPayload(s, part), w = null;
    try { w = window.open(location.href.split('#')[0] + '#proyectar', 'wodia-proyectar', 'popup,width=1280,height=720'); } catch (e) {}
    if (!w) { toast('El navegador no ha dejado abrir la ventana: permite las ventanas emergentes para Wodia.'); return; }
    if (PJO && PJO.modo === 'tv') pjoStop(true);
    PJO = { modo: 'win', id: s.id, part: part, t: pjTitleP(s, part), j: JSON.stringify(d), w: w }; pjoSave();
    pjChan().postMessage({ t: 'ver', s: d });
    toast('Ventana abierta: pásala a la tele y pulsa «Pantalla completa»'); render();
  }
  // si el coach cambia el entreno que se está proyectando, la tele se pone al día sola
  function sesById(id) { for (var i = 0; i < S.sessions.length; i++) if (S.sessions[i].id === id) return S.sessions[i]; return null; }
  function pjoSync() {
    if (!PJO) return;
    if (PJO.modo === 'win') {
      var s = sesById(PJO.id); if (!s) return;
      var d = pjPayload(s, PJO.part), j = JSON.stringify(d); if (j === PJO.j) return;
      PJO.j = j; PJO.t = pjTitleP(s, PJO.part); pjChan().postMessage({ t: 'ver', s: d }); return;
    }
    var o = PJO, ch = false;
    o.teles.forEach(function (x) {
      if (x.clk >= 0) return;   // el reloj lo manda el cronómetro
      var s2 = sesById(x.id); if (!s2) return;
      var j2 = JSON.stringify(pjPayload(s2, x.part)); if (j2 === x.j) return;
      x.j = j2; x.t = pjTitleP(s2, x.part); x.pn = pjPartName(s2, x.part); x.cambio = true; ch = true;
    });
    if (!ch) return;
    pjoSave(); clearTimeout(o.tm);
    o.tm = setTimeout(function () {
      if (PJO !== o || !nbOn()) return;
      o.teles.forEach(function (x) {
        if (!x.cambio) return; x.cambio = false;
        // a una tele se le manda solo si sigue teniendo lo suyo; a una sede, sin quitar lo de sus teles
        (x.tele ? nbRpc('pantalla_enviar_tele', { p_box: o.box, p_tele: x.tele, p_sesion: JSON.parse(x.j) }) : nbRpc('pantalla_enviar', { p_box: o.box, p_sede: x.sede, p_sesion: JSON.parse(x.j) })).catch(function () {});
      });
    }, 1500);
  }
  // para lo que se está proyectando: todo, o un sitio ({ sede, tele }). Parar una sede para también sus teles.
  function pjoStop(quiet, sitio) {
    var o = PJO; if (!o) return;
    if (o.modo === 'win') {
      PJO = null; pjoSave();
      try { pjChan().postMessage({ t: 'parar' }); } catch (e) {}
      try { if (o.w && !o.w.closed) o.w.close(); } catch (e) {}
      if (!quiet) { toast('Has dejado de proyectar'); render(); }
      return;
    }
    var stop = !sitio ? o.teles.slice() : o.teles.filter(function (x) { return sitio.tele ? x.tele === sitio.tele : !x.tele && (x.sede || null) === (sitio.sede || null); });
    if (!stop.length) return;
    // lo que se quita de la lista: lo parado y, si se para una sede, sus teles con nombre
    var gone = function (x) { return stop.indexOf(x) >= 0 || (x.tele && stop.some(function (y) { return !y.tele && (y.sede || null) === (x.sede || null); })); };
    o.teles = o.teles.filter(function (x) { return !gone(x); });
    if (!o.teles.length) { clearTimeout(o.tm); PJO = null; }
    if (TM.cast) TM.cast.sitios = TM.cast.sitios.filter(function (y) { return PJO && PJO.teles.some(function (z) { return z.clk >= 0 && pjSame(z, [y]); }); });
    pjoSave();
    // si se paran todas: primero las sedes (paran también sus teles); las teles sueltas, solo si su sede no se para
    var calls = stop.filter(function (x) { return !x.tele || !stop.some(function (y) { return !y.tele && (y.sede || null) === (x.sede || null); }); });
    calls.forEach(function (x) {
      (x.tele ? nbRpc('pantalla_parar_tele', { p_box: o.box, p_tele: x.tele }) : nbRpc('pantalla_parar', { p_box: o.box, p_sede: x.sede })).catch(function (e) {
        // no se pudo: ese sitio sigue en la barra para volver a intentarlo
        if (!PJO) PJO = { modo: 'tv', box: o.box, teles: [] };
        if (PJO.modo === 'tv' && PJO.box === o.box && PJO.teles.indexOf(x) < 0) { PJO.teles.push(x); pjoSave(); render(); }
        toast(nbMsg(e));
      });
    });
    if (!quiet) { toast(!sitio && stop.length > 1 ? 'Has dejado de proyectar en todas las teles' : 'Has dejado de proyectar'); render(); }
  }
  function pjoBar() {
    var o = PJO, tv = h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.tv });
    if (o.modo === 'win' || o.teles.length < 2) {
      var x = o.modo === 'win' ? o : o.teles[0];
      return h('div', { class: 'pjo-bar', role: 'status' }, [tv,
        h('span', { class: 'grow', text: (o.modo === 'win' ? 'En la ventana aparte' : pjWhere(x, false)) + ': «' + (x.clk >= 0 ? x.pn : x.t) + '»' }),
        x.clk >= 0 ? h('button', { class: 'btn sm', type: 'button', text: 'Mando', 'aria-label': 'Abrir el mando del reloj', onclick: function () { tmCastOpen(x); } }) : null,
        h('button', { class: 'btn sm', type: 'button', text: x.clk >= 0 ? 'Parar' : 'Dejar de proyectar', onclick: function () { pjoStop(false); } })]);
    }
    // varias teles: cada una con su botón y uno para pararlas todas
    return h('div', { class: 'pjo-bar multi', role: 'status' }, [
      h('div', { class: 'pjo-top' }, [tv, h('span', { class: 'grow', text: 'Proyectando en ' + o.teles.length + ' teles' }),
        h('button', { class: 'btn sm', type: 'button', text: 'Parar todas', onclick: function () { pjoStop(false); } })]),
      h('ul', { class: 'pjo-list' }, o.teles.map(function (x) {
        return h('li', null, [h('span', { class: 'grow', text: pjWhere(x, true) + ': «' + (x.pn || x.t) + '»' }),
          x.clk >= 0 ? h('button', { class: 'btn sm ghost', type: 'button', text: 'Mando', 'aria-label': 'Abrir el mando del reloj', onclick: function () { tmCastOpen(x); } }) : null,
          h('button', { class: 'btn sm ghost', type: 'button', text: 'Parar', 'aria-label': 'Dejar de proyectar ' + pjWhere(x, false).toLowerCase(), onclick: function () { pjoStop(false, { sede: x.sede, tele: x.tele }); } })]);
      }))]);
  }

  /* ---------- Pantalla «Hoy»: lo que toca de un vistazo ---------- */
  var DLF = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  function nowMin() { var n = new Date(); return n.getHours() * 60 + n.getMinutes(); }
  function hm(m) { return p2(Math.floor(m / 60)) + ':' + p2(m % 60); }
  /* Próxima clase: la que está en curso o la siguiente que empieza (hasta una semana vista) */
  function nextClass() {
    var today = todayStr(), m = byDay(), now = nowMin(), k, best;
    for (k = 0; k < 8; k++) {
      var d = addDays(today, k), list = m[d] || [];
      best = null;
      list.forEach(function (s) {
        s.horas.forEach(function (hh) {
          var st = tMin(hh.slice(0, 5)), en = hh.length > 5 ? tMin(hh.slice(6, 11)) : st + 60;
          if (k === 0 && en <= now) return;
          var c = { s: s, d: d, k: k, st: st, en: en, live: k === 0 && st <= now && now < en };
          if (!best || c.st < best.st) best = c;
        });
      });
      if (best) return best;
    }
    return null;
  }
  function untilText(c) {
    if (c.live) return 'En curso · termina a las ' + hm(c.en);
    if (c.k === 0) {
      var left = c.st - nowMin(), hh = Math.floor(left / 60), mm = left % 60;
      return 'Empieza en ' + (hh ? hh + ' h ' : '') + (mm || !hh ? mm + ' min' : '').trim();
    }
    return (c.k === 1 ? 'Mañana' : 'El ' + DL[wd(c.d)]) + ' a las ' + hm(c.st);
  }
  var hoyTick = 0;
  function startHoyTick() {
    if (hoyTick) return;
    hoyTick = setInterval(function () {
      if (S.view !== 'hoy' || document.hidden) return;
      var el = $('#hoy-until'), c = nextClass();
      if (el && c) el.textContent = untilText(c);
    }, 30000);
  }
  function lastSessionBefore(day) {
    var best = null;
    sesVis().forEach(function (s) { if (s.fecha < day && (!best || s.fecha > best.fecha || (s.fecha === best.fecha && s.creado > best.creado))) best = s; });
    return best;
  }
  function repeatLast() {
    var today = todayStr(), src = lastSessionBefore(today);
    if (!src) { openEditor(newSession(today), true); return; }
    var c = JSON.parse(JSON.stringify(src));
    c.id = uid(); c.fecha = today; c.creado = Date.now(); c.mod = Date.now();
    c.bloques.forEach(function (b) { b.res = ''; });
    S.lastDisc = c.disc;
    openEditor(c, true);
    toast('Copia del entreno del ' + fmtDate(src.fecha) + '. Cámbialo y pulsa «Guardar sesión».');
  }
  function saveResult(s, bi, value) {
    var c = JSON.parse(JSON.stringify(s));
    if (!c.bloques[bi]) return;
    c.bloques[bi].res = String(value || '').slice(0, 80); c.mod = Date.now();
    flushSave(c).then(function () { toast('Resultado guardado ✓'); checkNewRm(c); }, function () { toast('No se pudo guardar el resultado'); });
  }
  function hsRows(b) {
    return b.ejercicios.filter(function (e) { return e.nombre.trim(); }).map(function (e) {
      var ex = findEx(e.nombre), pic = h('span', { class: 'hs-fig tiny', html: hasPic(ex) ? thumbHTML(ex) : '' }), det = exDetail(e, b);
      if (hasPic(ex)) liveAdd(pic, ex);
      var lines = [];
      exSets(e).forEach(function (x) { var d = exDetail(x, b), m = forMe(x, b); if (d) lines.push(h('span', { text: d })); if (m) lines.push(h('span', { class: 'for-me', text: m })); });
      var inner = [pic, h('span', { class: 'hs-ex' }, [h('b', { text: ex ? ex.n : e.nombre })].concat(lines, [e.notas ? h('em', { text: e.notas }) : null]))];
      return ex ? h('button', { class: 'hs-row', type: 'button', onclick: function () { openDetail(ex); } }, inner) : h('div', { class: 'hs-row' }, inner);
    });
  }
  function hoySession(s) {
    var kids = [h('div', { class: 'hs-top' }, [discChip(s.disc), h('div', { class: 'hrs' }, s.horas.map(function (x) { return h('span', { text: fmtH(x) }); }))])];
    if (s.titulo) kids.push(h('div', { class: 'hs-t', text: s.titulo }));
    s.bloques.forEach(function (b, bi) {
      var rows = hsRows(b);
      if (!rows.length) return;
      var cfg = TCFG[b.tipo || ''] || TCFG[''], line = b.tipo ? tipoLine(b) : '';
      var res = null;
      if (cfg.res && b.tipo && !boxCoach()) {  // el coach no apunta resultados (sus alumnos sí, en el box)
        var inp = h('input', { class: 'i', value: b.res || '', placeholder: cfg.res[1], maxlength: '80', 'aria-label': cfg.res[0], autocomplete: 'off' });
        res = h('div', { class: 'hs-res' }, [h('label', { class: 'f' }, [cfg.res[0], inp]), h('button', { class: 'btn sm', type: 'button', text: 'Guardar', onclick: function () { saveResult(s, bi, inp.value); } })]);
      }
      kids.push(h('div', { class: 'hs-b' }, [
        h('div', { class: 'hs-bh' }, [h('span', { text: b.nombre || 'Bloque' }), b.tipo ? h('span', { class: 'ttag', text: tipoInfo(b.tipo)[1] }) : null, line ? h('span', { class: 'hs-line', text: line }) : null, b.min ? h('span', { class: 'hs-min', text: b.min + '′' }) : null, tmBtn(s, bi)])
      ].concat(rows, [res])));
    });
    kids.push(h('div', { class: 'hs-act' }, [
      h('button', { class: 'btn pri', type: 'button', onclick: function () { projAsk(s); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.tv }), 'Proyectar']),
      h('button', { class: 'btn', type: 'button', text: 'Editar', onclick: function () { openEditor(JSON.parse(JSON.stringify(s)), false); } }),
      boxPubBtn(s),
      indSendBtn(s),
      boxDelBtn(s),
      Store.db ? h('button', { class: 'btn', type: 'button', onclick: function () { sendToScreen(s.id); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.cast }), 'Enviar a la pantalla']) : null
    ]));
    return h('article', { class: 'hs', style: dvar(s.disc) }, kids);
  }
  function weekStrip(today) {
    var mon = monday(today), m = byDay(), cells = [];
    for (var i = 0; i < 7; i++) {
      (function (d) {
        var l = m[d] || [], dots = [];
        l.forEach(function (s) { for (var j = 0; j < nClases(s) && dots.length < 5; j++) dots.push(h('i', { style: 'background:' + dcol(s.disc) })); });
        cells.push(h('button', { class: 'ws-d' + (d === today ? ' today' : '') + (l.length ? ' on' : ''), type: 'button', title: longD(d), 'aria-label': longD(d) + (l.length ? ', ' + plural(countClases(l), 'clase', 'clases') : ', sin entreno'), onclick: function () { openDay(d); } },
          [h('span', { class: 'ws-l', text: d === today ? 'HOY' : DN[wd(d)] }), h('b', { text: String(dayNum(d)) }), h('span', { class: 'ws-dots', 'aria-hidden': 'true' }, dots)]));
      })(addDays(mon, i));
    }
    return h('div', { class: 'ws' }, cells);
  }
  function hoyStats(today) {
    var mon = monday(today), m = byDay(), cl = 0, mins = 0, days = 0, cnt = {}, mk = today.slice(0, 7);
    for (var i = 0; i < 7; i++) { var l = m[addDays(mon, i)] || []; if (l.length) days++; l.forEach(function (s) { cl += nClases(s); mins += totalMin(s); }); }
    sesVis().forEach(function (s) { if (s.fecha.slice(0, 7) === mk) exNames(s).forEach(function (n) { var k = norm(n); if (!cnt[k]) cnt[k] = [n, 0]; cnt[k][1]++; }); });
    var top = Object.keys(cnt).map(function (k) { return cnt[k]; }).sort(function (a, b) { return b[1] - a[1]; })[0];
    function tile(big, lab, small) { return h('div', { class: 'st' }, [h('b', { text: big }), h('span', { text: lab }), small ? h('em', { text: small }) : null]); }
    return h('div', { class: 'sts' }, [
      tile(String(cl), cl === 1 ? 'clase esta semana' : 'clases esta semana', plural(days, 'día', 'días') + ' con entreno'),
      tile(String(Math.round(mins)), 'minutos esta semana', 'de entreno apuntado'),
      tile(top ? top[0] : '—', 'lo más repetido del mes', top ? '×' + top[1] : 'aún sin datos')
    ]);
  }
  function perfBan() {
    if (!(CLOUD && nbOn() && NB.perfil && !NB.perfil.nombre)) return null;
    return h('button', { class: 'pf-ban', type: 'button', onclick: function () { openPerfil('datos'); } }, [avatarEl(null, '?', 'sm'), h('span', null, [h('b', { text: 'Completa tu perfil' }), h('span', { text: 'Tu nombre y una foto para el ranking del box' })]), h('span', { class: 'bx-ban-go', text: '›' })]);
  }
  /* En «Hoy»: aviso para activar las notificaciones. Se puede cerrar con ✕ y vuelve a salir cuando te llega algo nuevo
     (un aviso en la campanita o un mensaje del chat), hasta que las actives. */
  function pushBanSeen() { var o = null; try { o = JSON.parse(localStorage.getItem('cf_pushban') || 'null'); } catch (e) {} return o && o.uid === nbUser().id ? o : null; }
  function pushBanNow() { var n = NB.notif && NB.notif.uid === nbUser().id ? NB.notif.list.reduce(function (m, x) { return Math.max(m, +x.id || 0); }, 0) : 0; return { uid: nbUser().id, n: n, c: chOn() ? chCount() : 0 }; }
  function pushBan() {
    if (!CLOUD || !nbOn() || !window.CF_APP) return null;
    var ios = isIOS(), st;
    if (pushOk()) {
      if (NB.push === undefined) { pushCheck(); return null; }
      if (NB.push === 'on') return null;
      st = NB.push === 'denied' ? 'bloq' : 'off';
    } else if (ios && navigator.standalone !== true) st = 'ios';
    else return null;
    var seen = pushBanSeen(), now = pushBanNow();
    if (seen) {
      if (now.c < seen.c) { seen.c = now.c; try { localStorage.setItem('cf_pushban', JSON.stringify(seen)); } catch (e) {} }
      if (now.n <= seen.n && now.c <= seen.c) return null;
    }
    var txt = st === 'ios' ? 'En iPhone: pulsa Compartir → «Añadir a pantalla de inicio» y abre Wodia desde ese icono. Luego actívalas en Mi perfil → Avisos.'
      : st === 'bloq' ? 'Las tienes bloqueadas. Permítelas para Wodia en los ajustes del móvil o del navegador.'
      : 'Así te llegan al momento los mensajes del box, tu plaza en la clase y los recordatorios, sin mirar el correo.';
    var nuevo = seen ? h('span', { class: 'pu-new', text: 'Tienes avisos nuevos' }) : null;
    return h('div', { class: 'pu-ban', role: 'region', 'aria-label': 'Notificaciones' }, [
      h('span', { class: 'pu-ic', 'aria-hidden': 'true', html: ICON.bell }),
      h('span', { class: 'pu-tx' }, [nuevo, h('b', { text: 'Activa las notificaciones' }), h('span', { text: txt })]),
      st === 'off' ? h('button', { class: 'btn sm pri', type: 'button', text: 'Activar', onclick: function (ev) { pushOn(ev.currentTarget); } }) : null,
      h('button', { class: 'pu-x', type: 'button', 'aria-label': 'Cerrar el aviso', title: 'Cerrar', text: '✕', onclick: function () {
        try { localStorage.setItem('cf_pushban', JSON.stringify(pushBanNow())); } catch (e) {}
        rerender(false); toast('Volverá a salir cuando te llegue algo nuevo');
      } })
    ]);
  }
  function viewHoy() {
    var today = todayStr(), list = byDay()[today] || [], n = new Date(), hr = n.getHours();
    var saludo = hr < 6 ? 'Buenas noches' : hr < 14 ? 'Buenos días' : hr < 21 ? 'Buenas tardes' : 'Buenas noches';
    var wrap = h('div', { class: 'hoy' });
    wrap.appendChild(h('div', { class: 'hoy-h' }, [h('span', { class: 'muted', text: saludo }), h('h2', { class: 'h', style: 'margin:2px 0 0', text: DLF[wd(today)] + ', ' + dayNum(today) + ' de ' + MN[monIdx(today)] })]));
    if (!S.loaded) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando tus entrenos…' })); return wrap; }
    var main = h('div', { class: 'hoy-main' }), side = h('div', { class: 'hoy-side' });
    // 1) próxima clase
    var c = nextClass();
    if (c) {
      main.appendChild(h('button', { class: 'nx', type: 'button', style: dvar(c.s.disc), onclick: function () { openDay(c.d); } }, [
        h('span', { class: 'nx-l', text: c.live ? 'Clase en curso' : 'Próxima clase' }),
        h('span', { class: 'nx-time', text: hm(c.st) + (c.en ? ' – ' + hm(c.en) : '') }),
        h('span', { class: 'nx-until', id: 'hoy-until', text: untilText(c) }),
        h('span', { class: 'nx-meta' }, [discChip(c.s.disc), tagOf(c.s) ? h('span', { class: 'ttag', text: tagOf(c.s) }) : null, h('span', { class: 'nx-sum', text: c.s.titulo || exNames(c.s).slice(0, 3).join(' · ') })])
      ]));
    }
    // coach: pasar lista justo debajo de su próxima clase
    var coach = boxCoach();  // el diario del coach es suyo: el entreno del box sale arriba
    var asis = asisCard(today); if (asis) main.appendChild(asis);
    var ban = boxHoyBanner(today); if (ban) main.appendChild(ban);
    // un solo aviso cada vez: primero el de las notificaciones; si no, el de completar el perfil
    var pu = pushBan() || perfBan(); if (pu) main.appendChild(pu);
    // 2) entreno de hoy
    main.appendChild(h('div', { class: 'hoy-sec' }, [h('h3', { text: coach ? 'En tu diario hoy' : list.length > 1 ? 'Entrenos de hoy' : 'Entreno de hoy' })]));
    if (list.length) { var op = wodNow(today, list.map(function (s) { return { s: s }; })).map(function (x) { return x.s; }); list.forEach(function (s) { main.appendChild(foldCard(hoySession(s), s, 'h:' + today + ':' + s.id, op.indexOf(s) >= 0)); }); }
    else {
      var last = lastSessionBefore(today);
      main.appendChild(h('div', { class: 'hoy-empty' }, [
        h('p', { text: coach ? 'Hoy no tienes nada apuntado en tu diario.' : 'Hoy todavía no hay ningún entreno apuntado.' }),
        h('div', { class: 'bar' }, [
          h('button', { class: 'btn ' + (coach ? '' : 'pri'), type: 'button', text: coach ? '+ Apuntar en mi diario' : '+ Apuntar entreno de hoy', onclick: function () { openEditor(newSession(today), true); } }),
          last ? h('button', { class: 'btn', type: 'button', text: 'Repetir el último (' + fmtDate(last.fecha) + ')', onclick: repeatLast }) : null
        ])
      ]));
    }
    if (list.length) main.appendChild(h('button', { class: 'btn ghost wide', type: 'button', style: 'margin-top:10px', text: '+ Añadir otro entreno hoy', onclick: function () { openEditor(newSession(today), true); } }));
    // 3) la semana  4) datos
    side.appendChild(h('div', { class: 'hoy-sec' }, [h('h3', { text: 'Esta semana' }), h('button', { class: 'lnk', type: 'button', text: 'Ver completa', onclick: function () { S.view = 'ses'; render(); scrTo(0); } })]));
    side.appendChild(weekStrip(today));
    side.appendChild(hoyStats(today));
    wrap.appendChild(h('div', { class: 'hoy-grid' }, [main, side]));
    startHoyTick();
    return wrap;
  }

  /* ---------- Bienvenida al abrir la app ---------- */
  function splash() {
    if (!window.CF_APP) return;
    var el = h('div', { class: 'splash' + (reduce ? ' still' : ''), 'aria-hidden': 'true' }, [
      h('div', { class: 'spl-logo', html: logoSVG(true, 'lg', true) }),
      h('div', { class: 'spl-w' }, [h('div', { class: 'spl-name', text: 'WODIA' }), h('div', { class: 'spl-sub', text: 'BOX TRAINING' })])
    ]);
    var done = false;
    function end() { if (done) return; done = true; el.classList.add('out'); setTimeout(function () { el.remove(); }, 380); }
    el.addEventListener('click', end);
    document.body.appendChild(el);
    setTimeout(end, reduce ? 700 : 1800);
  }

  /* ---------- Box conectado: cuenta, diario en la nube, WOD del box y ranking (Supabase) ---------- */
  var CLOUD = window.CF_APP && window.WODIA_CLOUD && window.WODIA_CLOUD.url && window.WODIA_CLOUD.key ? window.WODIA_CLOUD : null;
  var NB = { s: null, pend: {}, err: '', flushT: 0, flushing: false, pulling: false, lastPull: 0, applying: false };
  var NB_COLS = { sesiones: 1, ejercicios: 1, marcas: 1, favoritos: 1 };
  var NB_MSG = {
    fila_no_existe: 'Esa fila ya no existe: la han borrado desde otro aparato. Pulsa ↻ para actualizar.', fila_muy_larga: 'Hay demasiado texto en esa fila. Acorta las notas.',
    color_no_valido: 'Ese color no es válido. Elige otro.', logo_no_valido: 'Ese logo no se puede usar. Prueba con otra imagen (PNG o JPG).',
    contacto_no_valido: 'Pon un correo o un teléfono que funcione.', peticion_no_valida: 'Revisa los datos: falta el nombre del box, la ciudad o cómo contactarte.', demasiadas_peticiones: 'Ya has enviado 3 hoy. Si quieres mandar otra, prueba mañana.',
    codigo_no_existe: 'Ese código de box no existe. Revísalo con tu coach.', codigo_ocupado: 'Ese código ya lo usa otro box. Elige otro.',
    codigo_no_valido: 'El código del box tiene que tener de 5 a 20 letras o números.', nombre_box_corto: 'Pon el nombre del box.',
    reserva_no_abierta: 'Las reservas de esa semana se abren el domingo anterior a las 20:00.', clase_empezada: 'Esa clase ya ha empezado.',
    fuera_de_plazo: 'Ya no puedes borrarte: queda poco para la clase. Habla con tu coach.', clase_no_existe: 'Esa clase ya no está en el horario.',
    no_eres_del_box: 'Solo los del box pueden apuntarse.', horas_no_validas: 'Elige entre 0 y 48 horas.',
    falta_nombre: 'Pon tu nombre.', solo_coach: 'Eso solo lo puede hacer un coach.', ultimo_coach: 'El box tiene que tener al menos un coach.',
    sin_sesion: 'Tienes que entrar con tu correo.', solo_admin: 'Eso solo lo puede hacer el administrador de Wodia.',
    box_en_pausa: 'Ese box está en pausa ahora mismo. Habla con tu coach.', box_no_existe: 'Ese box ya no existe.', cuenta_no_existe: 'Esa cuenta ya no existe.',
    confirmacion_no_valida: 'No coincide. Escríbelo exactamente igual.', unico_coach: 'Eres el único coach de tu box. Antes de borrar tu cuenta, haz coach a otra persona en la lista de miembros de tu box (o escríbenos para cerrar el box).',
    datos_box_no_validos: 'Rellena los datos del box: nombre o razón social, NIF o CIF, dirección y quién acepta.', version_no_valida: 'Vuelve a abrir la app y prueba otra vez.', sin_sesion: 'Vuelve a entrar con tu cuenta.', duda_no_valida: 'Escribe tu duda (entre 3 y 1000 letras).', demasiadas_dudas: 'Ya has mandado 5 dudas hoy. Te contestamos y mañana puedes mandar más.',
    respuesta_no_valida: 'Escribe la respuesta (hasta 2000 letras).', duda_no_existe: 'Esa duda ya no existe.', no_borrar_admin: 'Esa cuenta es de administrador: no se puede borrar desde aquí.',
    correo_no_valido: 'Ese correo no es válido.',
    cuota_sin_pagar: 'No puedes reservar: tienes la cuota sin pagar. Paga en tu box y, cuando tu coach lo marque, podrás reservar.',
    matricula_sin_pagar: 'No puedes reservar: tienes la matrícula del box sin pagar. Págala en tu box y, cuando tu coach la marque, podrás reservar.',
    tarifa_sede: 'Tu tarifa no incluye clases en esa sede.', sede_nombre: 'Pon el nombre de la sede (hasta 30 letras).', sede_direccion: 'La dirección es demasiado larga.',
    sede_repetida: 'Ya hay una sede con ese nombre.', demasiadas_sedes: 'Como mucho puedes tener 5 sedes.', sede_no_existe: 'Esa sede ya no existe. Vuelve a abrir el horario.', sede_otro_box: 'Esa sede no es de este box.',
    bono_agotado: 'Ya has usado todas las clases de tu bono. Paga otro en tu box y, cuando tu coach lo cargue, podrás reservar.', bono_caducado: 'Tu bono ha caducado o no llega a ese día. Paga otro en tu box y, cuando tu coach lo cargue, podrás reservar.',
    bono_clases: 'Pon cuántas clases tiene el bono (de 1 a 200).', bono_caduca: 'Los días para usar el bono tienen que ser entre 1 y 730.', tarifa_tipo: 'Elige si es una cuota al mes o un bono.',
    tarifa_tipo_en_uso: 'Esta tarifa ya la tienen alumnos: no se puede cambiar de cuota a bono. Crea una tarifa nueva.', no_es_bono: 'La tarifa de ese alumno no es un bono.',
    tarifa_dia: 'Tu tarifa no incluye clases ese día.', tarifa_horario: 'Tu tarifa no incluye clases a esa hora.',
    tarifa_limite: 'Ya has reservado todas las clases que incluye tu tarifa en esa semana o ese mes.', tarifa_nombre: 'Pon un nombre a la tarifa (hasta 40 letras).',
    tarifa_precio: 'Revisa el precio.', tarifa_dias: 'Elige al menos un día.', tarifa_franjas: 'Revisa las franjas: la hora de inicio tiene que ser antes que la de fin.',
    tarifa_limite_valor: 'El número de clases tiene que ser entre 1 y 99.', demasiadas_tarifas: 'Como mucho 30 tarifas por box.', tarifa_no_existe: 'Esa tarifa ya no existe.',
    tipo_repetido: 'Ya hay un tipo de clase con ese nombre.', tipo_nombre_no_valido: 'Ponle un nombre de hasta 30 letras.', tipo_color_no_valido: 'Elige un color.',
    demasiados_tipos: 'Puedes tener hasta 30 tipos de clase propios.', tipo_no_existe: 'Ese tipo de clase ya no existe.', tipo_no_valido: 'Ese tipo de clase no se puede usar: puede que lo hayan borrado.',
    tele_no_existe: 'Esa tele ya no existe. Vuelve a abrir «Proyectar».', tele_de_otra_sede: 'Esa tele es de otra sede.', tele_repetida: 'Ya hay una tele con ese nombre en esta sede.', tele_nombre_no_valido: 'Pon un nombre de 1 a 30 letras.', demasiadas_teles: 'Como mucho 30 teles por box.',
    fecha_pago_no_valida: 'Revisa la fecha del pago.', sin_tarifa: 'Ese alumno no tiene tarifa.', sede_no_existe: 'Esa sede ya no existe. Vuelve a elegir la tele.', entreno_muy_largo: 'Ese entreno es demasiado largo para mandarlo a la tele.', no_eres_del_box: 'Esta cuenta no es del box.', sigue_en_el_box: 'Esa persona ha vuelto al box: su historial ya no se puede borrar desde aquí.',
    hora_no_valida: 'Elige una hora que no haya pasado y como mucho a 3 meses vista.', fecha_no_valida: 'Revisa «Se muestra hasta»: tiene que ser el día que sale o después, y como mucho 3 meses.',
    coach_no_valido: 'Esa persona no es coach de este box.',
    sin_alumnos: 'Elige al menos un alumno.', demasiados_alumnos: 'Como mucho 200 alumnos a la vez.', entreno_no_valido: 'Ese entreno no se puede enviar. Revísalo y vuelve a probar.',
    alumno_no_valido: 'Alguno de los elegidos ya no es alumno del box.', individual_no_existe: 'Ese entreno ya no está.', resultado_largo: 'El resultado es demasiado largo (como mucho 40 letras).', bloque_no_valido: 'Ese bloque ya no existe.', borrador_no_valido: 'Ese borrador no es válido.', borrador_no_existe: 'Ese borrador ya no está: puede que otro coach lo haya publicado o descartado.',
    info_larga: 'Algún dato es demasiado largo. Acórtalo un poco.', telefono_no_valido: 'El teléfono y el WhatsApp solo pueden llevar números, espacios y el +.', web_no_valida: 'Algún enlace (la web o una red social) no es válido.',
    comp_sin_nombre: 'Pon el nombre de la competición.', comp_fechas: 'Revisa las fechas: el último día no puede ser antes del primero (y como mucho 2 meses después).', comp_lugar: 'Pon dónde es, o márcala como online.',
    comp_modalidad: 'Marca al menos una modalidad.', comp_enlace: 'El enlace tiene que empezar por https:// (pega el enlace completo).', comp_cartel: 'El cartel es demasiado grande. Prueba con otra imagen.', comp_no_existe: 'Esa competición ya no está: puede que la hayan borrado.',
    tienda_sin_nombre: 'Pon el nombre de la tienda.', tienda_logo: 'El logo es demasiado grande. Prueba con otra imagen.', tienda_no_existe: 'Esa tienda ya no está: puede que la hayan borrado.',
    clase_no_existe: 'Esa clase no existe ese día.', lista_no_valida: 'La lista no se ha podido guardar. Vuelve a intentarlo.', lista_cerrada: 'Ya han pasado más de 24 horas: la lista está cerrada.', lista_no_abierta: 'La lista se puede pasar desde 1 hora antes de la clase.',
    tam_no_valido: 'Elige un tamaño para el título.',
    mensaje_vacio: 'Escribe algo antes de enviar.', mensaje_largo: 'El mensaje es demasiado largo (como mucho 2000 letras).', demasiados_mensajes: 'Estás enviando muchos mensajes seguidos. Espera un minuto.',
    chat_no_existe: 'Esa conversación ya no está.', mensaje_no_existe: 'Ese mensaje ya no está.', solo_miembros: 'Solo los del box pueden escribir.',
    ya_publicado: 'Ese anuncio ya se ha publicado: ya no se puede cambiar.', anuncio_no_existe: 'Ese anuncio ya no existe: lo han borrado.', estado_no_valido: 'No se ha podido guardar el anuncio.'
  };
  function nbLoad() {
    try { NB.s = JSON.parse(localStorage.getItem('cf_nube') || 'null'); } catch (e) { NB.s = null; }
    try { NB.pend = JSON.parse(localStorage.getItem('cf_pend') || '{}') || {}; } catch (e) { NB.pend = {}; }
  }
  function nbSaveSes() {
    try { if (NB.s) localStorage.setItem('cf_nube', JSON.stringify(NB.s)); else localStorage.removeItem('cf_nube'); } catch (e) {}
    if (NB.s && NB.s.user && NB.s.user.id) acctPut(NB.s.user.id, { email: NB.s.user.email || '', s: NB.s });
  }
  /* Varias cuentas en el mismo aparato */
  function acctAll() { try { var o = JSON.parse(localStorage.getItem('cf_cuentas') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function acctPut(id, patch) {
    var o = acctAll(), e = o[id] || { id: id };
    Object.keys(patch).forEach(function (k) { e[k] = patch[k]; });
    e.id = id; e.t = Date.now(); o[id] = e;
    try { localStorage.setItem('cf_cuentas', JSON.stringify(o)); } catch (err) {}
  }
  function acctDel(id) { var o = acctAll(); delete o[id]; try { localStorage.setItem('cf_cuentas', JSON.stringify(o)); } catch (e) {} }
  function acctList() { var o = acctAll(); return Object.keys(o).map(function (k) { return o[k]; }).filter(function (x) { return x && x.id && x.email; }).sort(function (a, b) { return (b.t || 0) - (a.t || 0); }); }
  function acctLabel(x) { return x.nombre ? x.nombre + (x.apellidos ? ' ' + x.apellidos.trim().charAt(0).toUpperCase() + '.' : '') : x.email; }
  /* Antes de dejar esta cuenta se sube todo lo pendiente */
  function nbPrepareLeave() {
    if (!nbOn()) return Promise.resolve();
    return nbFlush().then(function () { if (Object.keys(NB.pend).length) throw nbErr('pendiente', 0); });
  }
  function nbClearLocal() {
    NB.applying = true;
    Object.keys(NB_COLS).forEach(function (c) { localWrite(c, {}); localNotify(c); });
    NB.applying = false;
    NB.pend = {}; nbSavePend(); NB.err = ''; NB.lastPull = 0;
    try { localStorage.removeItem('cf_nube_linked'); localStorage.removeItem('cf_box'); localStorage.removeItem('cf_perfil'); localStorage.removeItem('cf_alumno'); } catch (e) {}
    NB.perfil = null; NB.ajustes = null; NB.notif = null; NB.dudas = null; NB.push = undefined; NB.anUid = null; NB.anSkip = null; BX.reset();
    CP.list = null; CP.stats = null; CP.nuevas = 0; CP.cart = {}; CP.q = ''; CP.f = 'todas'; TD.list = null; TD.stats = null;
  }
  function leaveMsg(e) { return e && e.message === 'pendiente' ? 'Aún hay cambios sin subir. Conéctate a internet y vuelve a probar.' : nbMsg(e); }
  function switchAccount(id) {
    var x = acctAll()[id];
    if (!x) return;
    if (!x.s || !x.s.refresh_token) { BX.email = x.email; BX.step = 'login'; if (nbOn()) { toast('Para usar ' + x.email + ' tienes que volver a entrar con su contraseña'); } render(); return; }
    if (navigator.onLine === false) { toast('Necesitas internet para cambiar de cuenta'); return; }
    toast('Cambiando de cuenta…');
    nbPrepareLeave().then(function () {
      nbClearLocal();
      NB.s = x.s; nbSaveSes();
      S.view = 'hoy'; render(); scrTo(0);
      return nbLink();
    }).then(function () { toast('Ahora estás como ' + acctLabel(acctAll()[id] || x) + ' ✓'); render(); }, function (e) { toast(leaveMsg(e)); render(); });
  }
  function addAccount() {
    if (navigator.onLine === false) { toast('Necesitas internet para añadir otra cuenta'); return; }
    nbPrepareLeave().then(function () {
      nbClearLocal();
      NB.s = null; nbSaveSes();
      BX.step = 'login'; BX.email = ''; S.view = 'hoy'; render(); scrTo(0);
    }, function (e) { toast(leaveMsg(e)); });
  }
  function nbSavePend() { try { localStorage.setItem('cf_pend', JSON.stringify(NB.pend)); } catch (e) {} }
  function nbOn() { return !!(CLOUD && NB.s && NB.s.user && NB.s.user.id); }
  function nbUser() { return nbOn() ? NB.s.user : null; }
  function nbLinked() { try { return localStorage.getItem('cf_nube_linked') || ''; } catch (e) { return ''; } }
  function nbErr(msg, status) { var e = new Error(msg || 'error'); e.status = status || 0; return e; }
  function nbMsg(e) {
    var m = String((e && e.message) || '');
    for (var k in NB_MSG) if (m.indexOf(k) >= 0) return NB_MSG[k];
    if (e && e.status === 0) return 'Sin conexión. Revisa internet y vuelve a probar.';
    if (/invalid login credentials|invalid_credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
    if (/email not confirmed|email_not_confirmed/i.test(m)) return 'Todavía no has confirmado tu correo: toca el enlace que te mandamos y vuelve a entrar.';
    if (/password should|weak_password|at least \d+ char/i.test(m)) return 'La contraseña es demasiado corta: pon al menos 8 caracteres.';
    if (/same_password|should be different/i.test(m)) return 'La contraseña nueva tiene que ser distinta de la anterior.';
    if (/not authori[sz]ed|address not/i.test(m)) return 'A ese correo todavía no se le pueden mandar correos (falta configurar el envío de correos).';
    if (/email rate limit|over_email_send_rate_limit|rate limit|too many|security purposes|seconds/i.test(m)) return 'Se han pedido demasiados correos seguidos. Espera un rato y vuelve a probar.';
    if (/expired|invalid|otp|token/i.test(m)) return 'El código no es correcto o ha caducado. Pide otro.';
    return 'Algo no ha ido bien: ' + m.slice(0, 90);
  }
  function nbHead(json, anon) {
    var hd = { apikey: CLOUD.key };
    if (!anon && NB.s && NB.s.access_token) hd.Authorization = 'Bearer ' + NB.s.access_token;
    else if (/^eyJ/.test(CLOUD.key)) hd.Authorization = 'Bearer ' + CLOUD.key;
    if (json) hd['Content-Type'] = 'application/json';
    return hd;
  }
  function nbRaw(path, opt) {
    opt = opt || {};
    var init = { method: opt.method || 'GET', headers: Object.assign(nbHead(opt.body !== undefined, opt.anon), opt.headers || {}) };
    if (opt.body !== undefined) init.body = JSON.stringify(opt.body);
    return fetch(CLOUD.url.replace(/\/+$/, '') + path, init).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) throw nbErr((j && (j.message || j.msg || j.error_description || j.error_code || j.error)) || ('HTTP ' + r.status), r.status);
        return j;
      });
    }, function () { throw nbErr('offline', 0); });
  }
  function nbSetSession(j) {
    if (!j || !j.access_token || !j.user) throw nbErr('sesión no válida', 500);
    NB.s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at ? j.expires_at * 1000 : Date.now() + toNum(j.expires_in, 3600) * 1000, user: { id: j.user.id, email: j.user.email || '' } };
    nbSaveSes();
  }
  var nbRefreshing = null;
  function nbRefresh() {
    if (!NB.s || !NB.s.refresh_token) return Promise.reject(nbErr('sin_sesion', 401));
    if (nbRefreshing) return nbRefreshing;
    nbRefreshing = nbRaw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: NB.s.refresh_token }, anon: true }).then(function (j) {
      nbRefreshing = null; nbSetSession(j);
    }, function (e) {
      nbRefreshing = null;
      if (e.status >= 400 && e.status < 500) { var lost = NB.s && NB.s.user && NB.s.user.id; NB.s = null; nbSaveSes(); if (lost) acctPut(lost, { s: null }); BX.reset(); toast('Tu sesión ha caducado. Vuelve a entrar con tu correo.'); rerender(true); }
      throw e;
    });
    return nbRefreshing;
  }
  function nbApi(path, opt) {
    opt = opt || {};
    var ready = NB.s && NB.s.expires_at && NB.s.expires_at - Date.now() < 60000 ? nbRefresh() : Promise.resolve();
    return ready.then(function () { return nbRaw(path, opt); }).catch(function (e) {
      if (e.status === 401 && NB.s && !opt.retried) return nbRefresh().then(function () { return nbRaw(path, Object.assign({}, opt, { retried: true })); });
      throw e;
    });
  }
  function qv(v) { return encodeURIComponent(v); }
  function nbSelect(table, query) { return nbApi('/rest/v1/' + table + '?' + query).then(function (r) { return r || []; }); }
  function nbSelectAll(table, query) {
    var out = [];
    function page(off) {
      return nbApi('/rest/v1/' + table + '?' + query + '&limit=1000&offset=' + off).then(function (rows) {
        rows = rows || []; out = out.concat(rows);
        return rows.length ? page(off + rows.length) : out;
      });
    }
    return page(0);
  }
  function nbUpsert(table, rows) { return nbApi('/rest/v1/' + table, { method: 'POST', body: rows, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }); }
  function nbDelete(table, query) { return nbApi('/rest/v1/' + table + '?' + query, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); }
  function nbRpc(fn, args) { return nbApi('/rest/v1/rpc/' + fn, { method: 'POST', body: args || {} }); }

  /* Entrar: el correo trae un código (y un enlace) */
  function nbSendCode(email) {
    return nbRaw('/auth/v1/otp?redirect_to=' + qv(location.origin + location.pathname), { method: 'POST', body: { email: email, create_user: true }, anon: true });
  }
  function nbVerify(email, code) {
    return nbRaw('/auth/v1/verify', { method: 'POST', body: { type: 'email', email: email, token: code }, anon: true }).then(function (j) { nbSetSession(j); return nbAfterLoginSoft(); });
  }
  /* ---------- Perfil ---------- */
  var PF0 = { nombre: '', apellidos: '', sexo: '', foto: null };
  function myPerfil() { if (!NB.perfil) { try { NB.perfil = JSON.parse(localStorage.getItem('cf_perfil') || 'null'); } catch (e) {} } return NB.perfil || PF0; }
  function nbPerfilLoad() {
    if (!nbOn()) return Promise.resolve();
    return nbSelect('perfiles', 'select=nombre,apellidos,sexo,foto&user_id=eq.' + nbUser().id).then(function (r) {
      NB.perfil = r[0] ? { nombre: r[0].nombre || '', apellidos: r[0].apellidos || '', sexo: r[0].sexo || '', foto: r[0].foto || null } : Object.assign({}, PF0);
      try { localStorage.setItem('cf_perfil', JSON.stringify(NB.perfil)); } catch (e) {}
      if (nbOn()) acctPut(nbUser().id, { nombre: NB.perfil.nombre, apellidos: NB.perfil.apellidos, foto: NB.perfil.foto });
      rerender(false);
    }, function () {});
  }
  function nbPerfilSave(p) {
    var row = { nombre: str(p.nombre, 40).trim(), apellidos: str(p.apellidos, 60).trim(), sexo: p.sexo === 'f' || p.sexo === 'm' ? p.sexo : '', foto: p.foto || null };
    return nbUpsert('perfiles', [row]).then(function () {
      NB.perfil = row; try { localStorage.setItem('cf_perfil', JSON.stringify(row)); } catch (e) {}
      if (nbOn()) acctPut(nbUser().id, { nombre: row.nombre, apellidos: row.apellidos, foto: row.foto });
    });
  }
  function shortName(nombre, inicial) { return (nombre || '').trim() + (inicial ? ' ' + inicial + '.' : ''); }
  function initials(t) { var p = String(t || '').trim().split(/\s+/); return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase(); }
  function avatarEl(foto, name, cls) {
    var lg = !!foto && /^data:image\/png/.test(foto);  // los logos se guardan en PNG: se ven enteros, con su forma
    var el = h('span', { class: 'av ' + (cls || '') + (lg ? ' av-logo' : ''), 'aria-hidden': 'true' });
    if (foto && /^data:image\//.test(foto)) { var im = h('img', { src: foto, alt: '' }); el.appendChild(im); if (lg) logoTone(im); }
    else el.textContent = initials(name);
    return el;
  }
  /* Logos con fondo transparente: si son casi negros (o casi blancos) se les pone un contorno suave en el modo
     en que no se verían, sin quitarles su forma. Se mira una vez por logo. */
  var LTONE = {};
  function logoTone(im) {
    var src = im.getAttribute('src') || '', k = src.length + src.slice(-24);
    function put(t) { if (t) im.classList.add(t); }
    if (k in LTONE) { put(LTONE[k]); return; }
    function run() {
      try {
        var n = 32, cv = document.createElement('canvas'); cv.width = n; cv.height = n;
        var g = cv.getContext('2d'); g.drawImage(im, 0, 0, n, n);
        var d = g.getImageData(0, 0, n, n).data, op = 0, tr = 0, dk = 0, lt = 0;
        function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
        for (var i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 128) { tr++; continue; }
          var L = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
          op++; if (L < 0.08) dk++; else if (L > 0.75) lt++;
        }
        // casi todo negro (no se vería de noche) o casi todo blanco (no se vería de día)
        var t = op && tr > n * n * 0.05 ? (dk / op > 0.45 ? 'lg-dk' : lt / op > 0.5 ? 'lg-lt' : '') : '';
        LTONE[k] = t; put(t);
      } catch (e) { LTONE[k] = ''; }
    }
    if (im.complete && im.naturalWidth) run(); else im.addEventListener('load', run, { once: true });
  }
  // ¿Parece un logo? (con el fondo transparente)
  function imgLooksLogo(file) {
    return new Promise(function (res) {
      if (!file || !/^image\//.test(file.type || '')) { res(false); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var lg = false;  // solo con transparencia: las fotos del móvil también son alargadas
        try {
          if (/png|webp|gif|svg/.test(file.type)) {
            var n = 48, cv = document.createElement('canvas'); cv.width = n; cv.height = n;
            var g = cv.getContext('2d'); g.drawImage(img, 0, 0, n, n);
            var d = g.getImageData(0, 0, n, n).data, tr = 0;
            for (var i = 3; i < d.length; i += 4) if (d[i] < 200) tr++;
            lg = tr > n * n * 0.04;
          }
        } catch (e) {}
        URL.revokeObjectURL(url); res(lg);
      };
      img.onerror = function () { URL.revokeObjectURL(url); res(false); };
      img.src = url;
    });
  }
  /* Foto: se recorta en cuadrado y se guarda pequeña (unos 10 KB). Logo: entero, con su forma y su fondo transparente (PNG) */
  function fileToAvatar(file, asLogo) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type || 'image/')) { rej(new Error('no_imagen')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          if (asLogo) {
            for (var m = 192; m >= 64; m = Math.round(m * 0.8)) {
              var w = img.naturalWidth || m, hh = img.naturalHeight || m, k = Math.min(1, m / Math.max(w, hh));
              var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(hh * k));
              cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
              var dl = cv.toDataURL('image/png');
              if (dl.length < 55000) { URL.revokeObjectURL(url); res(dl); return; }
            }
            // demasiado detallado para guardarlo como logo: se queda como foto
          }
          var S2 = 192, c = document.createElement('canvas'); c.width = c.height = S2;
          var s = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - s) / 2, sy = (img.naturalHeight - s) / 2;
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, S2, S2); g.drawImage(img, sx, sy, s, s, 0, 0, S2, S2);
          var q = 0.82, d = c.toDataURL('image/jpeg', q);
          while (d.length > 55000 && q > 0.4) { q -= 0.12; d = c.toDataURL('image/jpeg', q); }
          URL.revokeObjectURL(url); res(d);
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('no_imagen')); };
      img.src = url;
    });
  }
  function viewPerfil() {
    var p = Object.assign({}, myPerfil()), wrap = h('div', { class: 'bx perfil' });
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Mi perfil' }), h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: function () { S.view = S.perfilRet || 'hoy'; render(); } })]));
    var av = h('div', { class: 'pf-av' });
    function drawAv() { av.textContent = ''; av.appendChild(avatarEl(p.foto, (nm.value || '') + ' ' + (ap.value || ''), 'xl')); }
    var file = h('input', { type: 'file', accept: 'image/*', hidden: 'hidden', 'aria-label': 'Elegir foto' });
    var lastF = null, modo = h('div', { class: 'pf-modo' });
    function useAs(lg) {
      if (!lastF) return;
      fileToAvatar(lastF, lg).then(function (d) {
        p.foto = d; drawAv(); drawModo();
        if (lg && !/^data:image\/png/.test(d)) toast('Ese logo tiene demasiado detalle: se queda como foto.');
        else toast((lg ? 'Logo listo' : 'Foto lista') + '. Pulsa «Guardar» para quedártel' + (lg ? 'o' : 'a') + '.');
      }, function () { toast('Esa imagen no se puede usar. Prueba con otra.'); });
    }
    function drawModo() {
      modo.textContent = '';
      if (!lastF || !p.foto) return;
      var lg = /^data:image\/png/.test(p.foto);
      modo.appendChild(h('div', { class: 'seg', role: 'group', 'aria-label': 'Cómo se ve tu imagen' }, [['Foto', false], ['Logo', true]].map(function (o) {
        return h('button', { type: 'button', 'aria-pressed': lg === o[1] ? 'true' : 'false', text: o[0], onclick: function () { if (lg !== o[1]) useAs(o[1]); } });
      })));
      modo.appendChild(h('p', { class: 'muted small', text: lg ? 'Como logo se ve entero, con su forma y sin recortar.' : 'Como foto se recorta en un círculo. Si es el logo de tu box, elige «Logo».' }));
    }
    file.onchange = function () {
      var f = file.files && file.files[0]; if (!f) return;
      lastF = f; file.value = '';
      imgLooksLogo(f).then(useAs);
    };
    var nm = h('input', { class: 'i', value: p.nombre, maxlength: '40', autocomplete: 'given-name', placeholder: 'Ana', 'aria-label': 'Nombre', oninput: drawAvSoon });
    var ap = h('input', { class: 'i', value: p.apellidos, maxlength: '60', autocomplete: 'family-name', placeholder: 'García López', 'aria-label': 'Apellidos', oninput: drawAvSoon });
    function drawAvSoon() { if (!p.foto) drawAv(); prev.textContent = previewText(); heroN.textContent = pfFull(nm.value, ap.value); }
    function previewText() { var n = nm.value.trim(); return n ? 'En el ranking sales como «' + shortName(n, ap.value.trim().charAt(0).toUpperCase()) + '». Tus apellidos completos solo los ve tu coach.' : 'Pon tu nombre: es el que verán tus compañeros en el ranking.'; }
    var prev = h('p', { class: 'muted small', style: 'margin:8px 0 0' });
    var sx = p.sexo;
    var segs = [['f', 'Mujer'], ['m', 'Hombre'], ['', 'Prefiero no decirlo']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': sx === o[0] ? 'true' : 'false', text: o[1], onclick: function (ev) { sx = o[0]; Array.prototype.forEach.call(ev.currentTarget.parentNode.children, function (b) { b.setAttribute('aria-pressed', 'false'); }); ev.currentTarget.setAttribute('aria-pressed', 'true'); } });
    });
    var save = h('button', { class: 'btn pri wide', type: 'button', text: 'Guardar' });
    save.onclick = function () {
      if (!nm.value.trim()) { nm.focus(); toast('Pon tu nombre'); return; }
      busy(save, 'Guardando…');
      nbPerfilSave({ nombre: nm.value, apellidos: ap.value, sexo: sx, foto: p.foto }).then(function () {
        unbusy(save); toast('Perfil guardado ✓');
        if (BX.cur) boxLoadCur().then(function () {}, function () {});
        render();
      }, function (e) { unbusy(save); toast(nbMsg(e)); });
    };
    var heroN = h('b', { class: 'pf-hn', text: pfFull(p.nombre, p.apellidos) });
    drawAv(); prev.textContent = previewText();
    wrap.appendChild(h('div', { class: 'card pf-hero' }, [av, h('div', { class: 'pf-ht' }, [heroN, h('span', { class: 'muted small', text: pfRol() })])]));
    wrap.appendChild(pfFold('datos', 'user', h('div', { class: 'card pf-card' }, [
      h('h3', { class: 'bx-h3', text: 'Mis datos' }),
      h('div', { class: 'bar pf-fotos' }, [
        h('button', { class: 'btn sm', type: 'button', text: p.foto ? 'Cambiar foto' : 'Poner foto', onclick: function () { file.click(); } }),
        h('button', { class: 'btn sm ghost', type: 'button', text: 'Quitar foto', onclick: function () { p.foto = null; lastF = null; drawAv(); drawModo(); } }), file
      ]), modo,
      h('label', { class: 'f', style: 'margin-top:14px' }, ['Nombre', nm]),
      h('label', { class: 'f', style: 'margin-top:10px' }, ['Apellidos', ap]), admMode() ? null : prev,
      admMode() ? null : h('div', { class: 'f', style: 'margin-top:12px' }, ['Sexo (para separar el ranking)', h('div', { class: 'seg seg-w', role: 'group', 'aria-label': 'Sexo' }, segs)]),
      h('div', { style: 'margin-top:14px' }, save)
    ]), p.nombre ? null : ['acc', 'Falta tu nombre']));
    function add(c) { if (c) wrap.appendChild(c); }
    add(pfFold('box', 'abox', admMode() ? null : myBoxCard()));
    add(pfFold('plus', 'star', admMode() || !plOn() || (plMine() && PL.box) ? null : plCard()));
    if (!admMode() && boxIn() && !boxCoach()) {
      var tfc = tfCard(); if (tfc) add(pfFold('tarifa', 'card', tfc, tfDot()));
      else if (tfMine() === undefined) { var tfh = h('div', { hidden: 'hidden' }); wrap.appendChild(tfh); tfLoad().then(function () { var c = tfCard(); if (c && tfh.parentNode) tfh.parentNode.replaceChild(pfFold('tarifa', 'card', c, tfDot()), tfh); }); }
    }
    add(pfFold('avisos', 'bell', admMode() ? null : avisosCard()));
    add(pfFold('priv', 'eyeOff', !admMode() && stuMode() ? privCard() : null));
    add(pfFold('copia', 'cp', !admMode() ? copiaCard() : null));
    add(pfFold('tut', 'guia', tutCard()));
    add(pfFold('faq', 'adudas', admMode() ? null : faqCard()));
    add(pfFold('legal', 'doc', LG.on && !admMode() ? legalCard() : null));
    wrap.appendChild(pfFold('cuenta', 'lock', h('div', { class: 'card pf-acc' }, [
      h('h3', { class: 'bx-h3', text: 'Cuenta' }),
      h('p', { class: 'muted small', style: 'margin:0 0 4px', text: 'Correo: ' + nbUser().email }),
      admMode() ? h('div', { style: 'height:6px' }) : h('p', { class: 'bx-sync', id: 'nb-sync', style: 'margin:0 0 10px', text: syncText() }),
      h('div', { class: 'bar' }, [
        h('button', { class: 'btn', type: 'button', text: 'Cambiar contraseña', onclick: function () { askNewPassword('Cambiar contraseña', 'La usarás para entrar en Wodia desde cualquier aparato.'); } }),
        h('button', { class: 'btn danger', type: 'button', text: 'Cerrar sesión', onclick: nbLogout })
      ]),
      admMode() ? null : h('button', { class: 'lnk pf-del', type: 'button', text: 'Borrar mi cuenta', onclick: delAccount })
    ])));
    var me = nbUser().id, list = acctList();
    wrap.appendChild(pfFold('cuentas', 'box', h('div', { class: 'card pf-accs' }, [
      h('h3', { class: 'bx-h3', text: 'Cuentas en este aparato' }),
      h('p', { class: 'muted small', style: 'margin:0 0 6px', text: 'Pasa de una cuenta a otra sin cerrar ninguna. Antes de cambiar se sube todo lo que tengas pendiente.' })
    ].concat(list.map(function (x) {
      var cur = x.id === me;
      return h('div', { class: 'acc-r' + (cur ? ' cur' : '') }, [
        avatarEl(cur ? myPerfil().foto : x.foto, x.nombre ? x.nombre + ' ' + (x.apellidos || '') : x.email, 'sm'),
        h('span', { class: 'acc-t' }, [h('b', { text: cur ? myName() : acctLabel(x) }), h('span', { text: x.email })]),
        cur ? h('span', { class: 'chip', text: 'En uso' }) : h('button', { class: 'btn sm', type: 'button', text: x.s ? 'Cambiar' : 'Entrar', onclick: function () { switchAccount(x.id); } })
      ]);
    }), [h('button', { class: 'btn ghost wide', type: 'button', style: 'margin-top:10px', text: '+ Añadir otra cuenta', onclick: addAccount })]))));
    return wrap;
  }
  /* ---------- Textos legales (aviso, privacidad, condiciones y contrato para boxes). Apagados hasta que estén revisados ---------- */
  var LG = { on: !!(window.WODIA_LEGAL_ON && window.WODIA_LEGAL && window.WODIA_LEGAL.docs), st: null, busy: false, gate: false };
  var LG_NAMES = { aviso: 'Aviso legal', privacidad: 'Privacidad', condiciones: 'Condiciones de uso', contrato: 'Contrato para boxes' };
  function lgVer() { return (window.WODIA_LEGAL || {}).ver || ''; }
  function lgDoc(k) { return ((window.WODIA_LEGAL || {}).docs || {})[k] || null; }
  function lgBody(d) {
    var out = h('div', { class: 'lg-body' });
    (d.b || []).forEach(function (x) {
      var t = x[0], v = x[1];
      if (t === 'h') out.appendChild(h('h4', { class: 'lg-h', html: v }));
      else if (t === 'p') out.appendChild(h('p', { html: v }));
      else if (t === 'q') out.appendChild(h('blockquote', { class: 'lg-q', html: v }));
      else if (t === 'ul' || t === 'ol') out.appendChild(h(t, null, v.map(function (it) { return h('li', { html: it }); })));
      else if (t === 'tb') {
        var head = v[0] || [];
        out.appendChild(h('div', { class: 'lg-tb' }, v.slice(1).map(function (row) {
          return h('div', { class: 'lg-tr' }, row.map(function (cell, i) {
            return h('div', { class: 'lg-td' + (i ? '' : ' first') }, [i ? h('span', { class: 'lg-th', html: head[i] || '' }) : null, h('span', { html: cell })]);
          }));
        })));
      }
    });
    return out;
  }
  function lgOpen(k) {
    var d = lgDoc(k); if (!d) return;
    openModal(h('div', { class: 'sheet lg-sh' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: d.t }), lgBody(d),
      h('div', { style: 'margin-top:14px' }, h('button', { class: 'btn wide', type: 'button', text: 'Cerrar', onclick: closeModal }))
    ]));
  }
  function lgFold(k) { var d = lgDoc(k); return d ? h('details', { class: 'lg-fold' }, [h('summary', { text: 'Leer: ' + d.t }), lgBody(d)]) : null; }
  function lgLinks(keys) { return h('div', { class: 'lg-links' }, keys.map(function (k) { return h('button', { class: 'lnk', type: 'button', text: LG_NAMES[k], onclick: function () { lgOpen(k); } }); })); }
  function lgKey() { var bid = BX.cur && boxIn() ? BX.cur.id : ''; return nbUser().id + '|' + bid; }
  function lgTick() {
    if (!LG.on || !CLOUD || !nbOn() || admMode()) return;
    if (!LG.st || LG.st.k !== lgKey()) { lgLoad(); return; }
    lgCheck();
  }
  function lgLoad() {
    if (LG.busy) return;
    var k = lgKey(), bid = k.split('|')[1] || null;
    LG.busy = true;
    nbRpc('legal_estado', { p_box: bid }).then(function (j) {
      LG.busy = false; var had = LG.st && LG.st.k === k;
      LG.st = Object.assign({ k: k, box_id: bid }, j || {});
      if (!had && boxCoach() && S.view === 'box') rerender(true);
      lgCheck();
    }, function () { LG.busy = false; });
  }
  function lgCheck() {
    if (!LG.st || LG.st.usuario === lgVer() || LG.gate) return;
    // ¿la aceptó al crear la cuenta en este aparato? Se guarda ahora, sin volver a preguntar
    var pre = null; try { pre = JSON.parse(localStorage.getItem('cf_legal_alta') || 'null'); } catch (e) {}
    if (pre && pre.e === (nbUser().email || '').toLowerCase() && pre.v === lgVer()) {
      LG.gate = true;
      nbRpc('aceptar_textos', { p_version: lgVer() }).then(function () { LG.gate = false; LG.st.usuario = lgVer(); try { localStorage.removeItem('cf_legal_alta'); } catch (e) {} }, function () { LG.gate = false; });
      return;
    }
    if (modalEl) return;  // espera a que se cierre lo que haya abierto
    lgGate();
  }
  function lgGate() {
    LG.gate = true;
    var cb = h('input', { type: 'checkbox', 'aria-label': 'Tengo 14 años o más y acepto' }), ok = h('button', { class: 'btn pri wide', type: 'button', text: 'Aceptar y seguir' });
    ok.onclick = function () {
      if (!cb.checked) { toast('Marca la casilla para aceptar'); return; }
      busy(ok, 'Guardando…');
      nbRpc('aceptar_textos', { p_version: lgVer() }).then(function () { LG.st.usuario = lgVer(); LG.gate = false; closeModal(); toast('Gracias ✓'); render(); }, function (e) { unbusy(ok); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet lg-gate' }, [
      h('h3', { text: 'Textos legales' }),
      h('p', { class: 'muted', text: LG.st.usuario ? 'Hemos actualizado los textos legales de Wodia. Para seguir, léelos y acéptalos.' : 'Para seguir usando Wodia, lee y acepta sus textos legales.' }),
      lgFold('condiciones'), lgFold('privacidad'), lgFold('aviso'),
      h('label', { class: 'lg-chk' }, [cb, h('span', { text: 'Tengo 14 años o más y acepto las condiciones de uso y la política de privacidad.' })]),
      h('div', { style: 'margin-top:12px' }, ok),
      h('button', { class: 'lnk', type: 'button', style: 'margin-top:12px', text: 'Ahora no: cerrar sesión', onclick: function () { LG.gate = false; closeModal(); nbLogout(); } })
    ]));
    modalGuard = function () { return true; };  // no se cierra tocando fuera ni con Escape
  }
  // El box: un coach acepta el contrato con los datos del box. Hasta entonces, a sus coaches les sale el aviso.
  function lgBoxPending() { return LG.on && boxCoach() && BX.cur && LG.st && LG.st.box_id === BX.cur.id && LG.st.box !== lgVer(); }
  function lgBoxCard() {
    return h('div', { class: 'card lg-box' }, [
      h('div', { class: 'mb-h' }, [h('span', { class: 'an-ic', 'aria-hidden': 'true', html: ICON.doc }), h('h3', { class: 'bx-h3', text: LG.st.box ? 'Contrato actualizado' : 'Falta aceptar el contrato' })]),
      h('p', { class: 'muted small', style: 'margin:0 0 10px', text: 'Para usar Wodia en ' + BX.cur.nombre + ', un coach del box tiene que aceptar el contrato con los datos del box. Tus alumnos siguen usando la app con normalidad.' }),
      h('button', { class: 'btn pri', type: 'button', text: 'Revisar y aceptar', onclick: lgBoxSheet })]);
  }
  function lgBoxSheet() {
    function inp(lab, ph, max) { return h('input', { class: 'i', placeholder: ph, maxlength: max, 'aria-label': lab, autocomplete: 'off' }); }
    var fr = inp('Nombre o razón social del box', 'Ej.: Iron Valley SL', '120'), fn = inp('NIF o CIF', 'Ej.: B12345678', '20'), fd = inp('Dirección del box', 'Calle Mayor 5, Madrid', '200'), ff = inp('Quién acepta', 'Tu nombre y apellidos', '80');
    fn.setAttribute('autocapitalize', 'characters');
    var cb = h('input', { type: 'checkbox', 'aria-label': 'Acepto el contrato en nombre del box' }), ok = h('button', { class: 'btn pri grow', type: 'button', text: 'Aceptar el contrato' });
    ok.onclick = function () {
      var d = { razon: fr.value.trim(), nif: fn.value.trim().toUpperCase(), direccion: fd.value.trim(), firma: ff.value.trim() };
      if (d.razon.length < 2 || d.nif.length < 5 || d.direccion.length < 5 || d.firma.length < 2) { toast('Rellena los cuatro datos del box'); return; }
      if (!cb.checked) { toast('Marca la casilla para aceptar el contrato'); return; }
      busy(ok, 'Guardando…');
      nbRpc('aceptar_contrato_box', { p_box: BX.cur.id, p_version: lgVer(), p_datos: d }).then(function () { LG.st.box = lgVer(); closeModal(); toast('Contrato aceptado ✓'); render(); }, function (e) { unbusy(ok); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet eb lg-bs' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Contrato del box' }),
      h('p', { class: 'muted small', text: 'Son las condiciones del servicio y cómo trata Wodia los datos de tus alumnos por encargo del box.' }),
      lgFold('contrato'),
      h('div', { class: 'rk-h eb-h', text: 'Datos del box' }),
      h('label', { class: 'f' }, ['Nombre o razón social', fr]), h('label', { class: 'f' }, ['NIF o CIF', fn]),
      h('label', { class: 'f' }, ['Dirección', fd]), h('label', { class: 'f' }, ['Quién acepta', ff]),
      h('label', { class: 'lg-chk' }, [cb, h('span', { text: 'He leído el contrato y lo acepto en nombre del box, con poder para hacerlo.' })]),
      h('div', { class: 'bar', style: 'margin-top:12px' }, [ok, h('button', { class: 'btn ghost', type: 'button', text: 'Ahora no', onclick: closeModal })])
    ]));
  }
  function legalCard() {
    return h('div', { class: 'card pf-legal' }, [h('h3', { class: 'bx-h3', text: 'Textos legales' }),
      h('p', { class: 'muted small', style: 'margin:0 0 6px', text: 'Versión del ' + fmtDate(lgVer()) + (LG.st && LG.st.usuario === lgVer() ? '. Los aceptaste.' : '.') }),
      lgLinks(['condiciones', 'privacidad', 'aviso'].concat(boxCoach() ? ['contrato'] : []))]);
  }
  // Borrar la propia cuenta: se escribe BORRAR. Quien es el único coach de su box tiene que pasarlo antes a otro coach.
  function delAccount() {
    askText({ title: 'Borrar mi cuenta', text: 'Se borrará tu cuenta (' + nbUser().email + ') con todo lo tuyo: tu perfil, tu diario y tus marcas, tus reservas y resultados, y tu tarifa y tus pagos en el box. No se puede deshacer. Si quieres guardar tus entrenos, descarga antes tu copia de seguridad.',
      fields: [{ label: 'Escribe BORRAR para confirmarlo', value: '', max: 10 }], ok: 'Borrar mi cuenta', danger: true }).then(function (v) {
      if (!v) return;
      if (v[0].toUpperCase() !== 'BORRAR') { toast('Escribe BORRAR para confirmarlo'); return; }
      var me = nbUser(), others = acctList().filter(function (x) { return x.id !== me.id && x.s; });
      nbRpc('borrar_mi_cuenta', { p_confirma: v[0] }).then(function () {
        pushOff(true).catch(function () {}).then(function () {
          nbClearLocal(); acctDel(me.id);
          NB.s = null; nbSaveSes(); LG.st = null;
          BX.step = 'login'; S.view = 'hoy';
          toast('Tu cuenta se ha borrado');
          if (others.length) switchAccount(others[0].id); else render();
        });
      }, function (e) { toast(nbMsg(e)); });
    });
  }
  /* ---------- Mi perfil por apartados: cada uno sale con su título y se abre al tocarlo (uno a la vez) ---------- */
  var PF = { open: null };
  function pfFull(n, a) { return ((n || '').trim() + ' ' + (a || '').trim()).trim() || 'Tu nombre'; }
  function pfRol() {
    if (admMode()) return 'Administrador';
    var r = tutRole(), b = BX.cur;
    if (r === 'coach' && b) return 'Coach · ' + b.nombre;
    if (r === 'alumno' && b) return 'Alumno · ' + b.nombre;
    return (nbOn() && nbUser().email) || '';
  }
  function pfFold(key, ico, card, dot) {
    if (!card) return null;
    var hd = card.querySelector('.mb-h') || card.querySelector('h3.bx-h3'), title = hd ? hd.textContent.trim() : '';
    if (hd) hd.parentNode.removeChild(hd);
    var open = PF.open === key, bid = 'pf-b-' + key;
    var body = h('div', { class: 'pf-fbody', id: bid, role: 'region', 'aria-label': title });
    while (card.firstChild) body.appendChild(card.firstChild);
    body.hidden = !open;
    card.appendChild(h('button', { class: 'pf-fh', type: 'button', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': bid, onclick: function () { pfToggle(card, key); } }, [
      h('span', { class: 'an-ic', 'aria-hidden': 'true', html: ICON[ico] || '' }),
      h('span', { class: 'pf-ft', text: title }),
      dot ? h('span', { class: 'pf-dot ' + dot[0], role: 'img', 'aria-label': dot[1], title: dot[1] }) : null,
      h('span', { class: 'pf-chev', 'aria-hidden': 'true', text: '›' })
    ]));
    card.appendChild(body);
    card.classList.add('pf-fold'); if (open) card.classList.add('open');
    card.setAttribute('data-pf', key);
    return card;
  }
  function pfSet(c, on) {
    c.classList.toggle('open', on);
    var b = c.querySelector('.pf-fh'), body = c.querySelector('.pf-fbody');
    if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (body) body.hidden = !on;
  }
  function pfToggle(card, key) {
    var hd = card.querySelector('.pf-fh'), y0 = hd.getBoundingClientRect().top, on = !card.classList.contains('open');
    Array.prototype.forEach.call(document.querySelectorAll('.pf-fold.open'), function (c) { pfSet(c, false); });
    if (on) pfSet(card, true);
    PF.open = on ? key : null;
    scrBy(hd.getBoundingClientRect().top - y0);  // el título que tocas se queda donde estaba
  }
  function tfDot() {
    var t = tfMine();
    if (t && t.matricula_pend) return ['bad', 'Matrícula sin pagar'];
    if (tfBono(t)) return tfCad(t.bono_hasta) ? ['bad', 'Bono caducado'] : !(t.saldo > 0) ? ['bad', 'Bono gastado'] : t.saldo === 1 ? ['warn', 'Te queda 1 clase'] : null;
    if (!t || !t.vence || t.estado === 'al_dia') return null;
    return t.estado === 'pendiente' ? ['warn', 'Tienes que pagar tu cuota'] : ['bad', 'Cuota sin pagar'];
  }
  /* ---------- Tutorial de bienvenida: unas tarjetas para cada tipo de cuenta; se ve una vez y se repite desde Mi perfil ---------- */
  function tutRole() {
    if (!CLOUD) return 'libre';
    if (!nbOn() || !BX.loaded) return null;
    if (admMode()) return 'admin';
    var r = BX.me && BX.me.rol;
    if (BX.cur && (r === 'pendiente' || r === 'pausa' || !r)) return null;
    if (r === 'coach') return 'coach';
    if (r === 'alumno') return 'alumno';
    return BX.cur ? null : 'libre';
  }
  function tutKey(r) { var u = CLOUD && nbOn() ? nbUser() : null; return 'cf_tut_' + r + '_' + (u ? u.id : 'local'); }
  function tutSeen(r) { try { return localStorage.getItem(tutKey(r)) === '1'; } catch (e) { return true; } }
  function tutMark(r) { try { localStorage.setItem(tutKey(r), '1'); } catch (e) {} novMark(r); }
  /* Novedades: una sola vez, para quien ya había visto el tutorial antes de que existieran.
     Al añadir novedades nuevas, se pone otra entrada en NOVS (con su clave y, si es solo para algunos, sus tipos de cuenta).
     Quien hace el tutorial completo las da todas por vistas (ya van dentro). */
  var NOVS = [
    { k: 'ranking-box', roles: ['coach', 'alumno'], cards: function () {
      return CLOUD ? [{ ico: 'rm', t: 'Nuevo: el ranking del box', p: tutRole() === 'coach'
        ? 'En Box › «Ranking» tienes dos rankings: Puntos (cada entreno da hasta 100 puntos según el puesto y cuántos lo hacen, con RX y Escalado por separado) y Constancia (clases, rachas y marcas nuevas). Por semana, mes o temporada; la temporada la empiezas tú.'
        : 'En Mi box ves tu puesto. En Puntos, cada entreno te da hasta 100 según tu puesto y cuántos lo habéis hecho (RX y Escalado van por separado). En Constancia sumas por venir a clase, por tus rachas y por tus marcas nuevas.' }] : [];
    } },
    { k: 'horario-desplegables', roles: ['coach'], cards: function () {
      return CLOUD ? [{ ico: 'cal', t: 'Box › Horario más ordenado', p: '«+ Añadir clase» está ahora arriba del todo, para poner clases más rápido. Reservas, Sedes, Teles y Tipos de clase van en desplegables: pulsa el título para abrirlos y verás un resumen aunque estén cerrados.' }] : [];
    } },
    { k: 'tipos-clase', roles: ['coach'], cards: function () {
      return CLOUD ? [{ ico: 'cal', t: 'Novedad: tus propios tipos de clase', p: 'Además de Cross Training, Hyrox y los demás, ya puedes crear los tuyos con su nombre y su color: Open Box, Movilidad, Yoga… Está en Box › «Horario», en «Tipos de clase». Y si un día una clase es distinta, en Box › «Día» le cambias el tipo solo para ese día.' }] : [];
    } },
    { k: 'ej2v', cards: function (r) {
      var escribe = r === 'coach' || r === 'libre';
      return [
        { ico: 'ex', fig: ['sentadilla-sumo', 'sentadilla-sumo:2'], t: 'Novedad: ejercicios de frente', p: 'Los ejercicios con la marca «2 vistas» se ven también de frente o desde arriba: ábrelo en Ejercicios y pulsa el botón que hay encima del dibujo. Con «Lento» lo ves más despacio.' },
        CLOUD ? { ico: 'anuevos', t: '¿Falta algún ejercicio?', p: 'Créalo en Ejercicios con «+ Añadir»' + (escribe ? ' o escríbelo en tu entreno' : '') + '. Nos llega a nosotros y, si lo añadimos a Wodia con su dibujo, te avisamos en la campana.' } : null
      ];
    } },
    { k: 'asis-sedes', roles: ['coach'], cards: function () {
      return CLOUD && sedesOn() ? [{ ico: 'pin', t: 'Novedad: dos clases a la vez', p: 'Si coinciden dos clases de sedes distintas, en Hoy, arriba de «Asistencia», te sale un botón para cada sede con quién la da. Se abre primero la tuya, y con un toque pasas a la otra.' }] : [];
    } },
    { k: 'guia-directo', roles: ['coach'], cards: function () {
      // quien aún no ha visto la novedad de la guía la ve con esto incluido: esta no le sale después
      if (!novSeen('guia')) { try { localStorage.setItem(novKey('guia-directo'), '1'); } catch (e) {} return []; }
      return CLOUD ? [{ ico: 'guia', t: 'Novedad: la guía te lo enseña en directo', p: 'En cada tema de la «Guía completa del box» tienes «▶ Guíame en directo»: la app te lleva a la pantalla, oscurece todo menos el botón que toca y te explica qué hace, paso a paso, mientras lo haces tú.', btn: ['Abrir la guía', function () { closeModal(); openGuia(); }] }] : [];
    } },
    { k: 'guia', roles: ['coach'], cards: function () {
      return CLOUD ? [{ ico: 'guia', t: 'Novedad: guía completa del box', p: 'Cada cosa que puedes hacer en tu box, paso a paso: publicar entrenos, horario, reservas, tarifas, anuncios, la tele… Y con «▶ Guíame en directo», la app te lo enseña sobre la pantalla, señalando cada botón. Está en tu perfil › «Cómo funciona Wodia».', btn: ['Abrir la guía', function () { closeModal(); openGuia(); }] }] : [];
    } },
    { k: 'teles', roles: ['coach'], cards: function () {
      return [{ ico: 'tv', t: 'Novedad: cada tele con su nombre', p: 'Si en el box hay varias teles, ponle nombre a cada una en «Modo pantalla». Luego, en «Proyectar», eliges qué mandar (todo, una parte o el reloj del WOD, que pones en marcha desde tu móvil) y a qué tele.' }];
    } },
    { k: 'ejent', cards: function () {
      return [{ ico: 'ex', fig: ['back-lever', 'human-flag'], t: 'Novedad: cómo se llega a cada postura', p: 'Los ejercicios en los que se aguanta una postura (planchas, palancas, planche, banderas…) salen quietos. Ábrelo en Ejercicios y pulsa «Cómo se llega»: verás el camino hasta la postura y los pasos uno a uno.' }];
    } },
    { k: 'tarifas', roles: ['coach'], cards: function () {
      return CLOUD ? [{ ico: 'card', t: 'Novedad: tarifas y pagos', p: 'En Box, pestaña «Tarifas», crea las tarifas de tu box con su precio al mes y lo que incluyen (días, horario y número de clases). Asigna una a cada alumno y marca quién ha pagado: si alguien no paga en 7 días, no puede reservar.' }] : [];
    } },
    { k: 'sedes', roles: ['coach'], cards: function () {
      return CLOUD ? [{ ico: 'pin', t: 'Novedad: varias sedes', p: '¿Tu box tiene más de un local? En Box, pestaña «Horario», crea una sede para cada uno y elige en qué sede es cada clase. Tus alumnos verán arriba un botón para cada sede. El entreno del día es el mismo en todas.' }] : [];
    } },
    { k: 'sedes_al', roles: ['alumno'], cards: function () {
      return CLOUD && sedesOn() ? [{ ico: 'pin', t: 'Novedad: elige tu sede', p: 'Tu box tiene ' + BX.sedes.length + ' sedes. Arriba de las clases toca la tuya y la app la recuerda. En «Todas» ves las de todas las sedes; cada clase lleva su color.' }] : [];
    } },
    { k: 'tarifa_al', roles: ['alumno'], cards: function () {
      return CLOUD && tfMine() ? [{ ico: 'card', t: 'Novedad: tu tarifa', p: 'En tu perfil (tu foto, arriba a la derecha), en «Mi tarifa», ves lo que incluye y cuándo te toca pagar. Si una clase no entra en tu tarifa, en vez de «Reservar» te sale por qué.' }] : [];
    } },
    { k: 'plus', roles: ['libre'], cards: function () {
      return plOn() ? [{ ico: 'lock', t: 'Novedad: Wodia Plus', p: 'Gratis ves tus entrenos de los últimos 7 días; los de hace más de una semana quedan bloqueados y a los 30 días se borran (te avisamos antes). Con Wodia Plus se guarda todo. Lo tienes en Mi diario y en tu perfil.' }] : [];
    } },
    { k: 'pet', roles: ['libre'], cards: function () {
      return CLOUD ? [{ ico: 'box', t: 'Novedad: Wodia en tu box', p: '¿Te gustaría que tu gimnasio use Wodia? En Box, pulsa «Quiero Wodia en mi box», dinos cuál es y nos pondremos en contacto.' }] : [];
    } },
    { k: 'colores', roles: ['coach'], cards: function () {
      return CLOUD ? [{ ico: 'box', t: 'Novedad: los colores de tu box', p: 'Pon tu logo y los colores de tu box para que tus alumnos vean Wodia a tu estilo. En Box, arriba, pulsa «Colores del box». El segundo color es opcional: toca la «i» para ver cómo queda.' }] : [];
    } },
    { k: 'logo', roles: ['coach'], cards: function () {
      return CLOUD ? [{ ico: 'box', t: 'Novedad: tu logo, con su forma', p: 'El logo de tu box ya se ve entero, con su forma, sin recortar. Y si quieres, ponlo también como tu foto de perfil: en Mi perfil, pulsa «Poner foto» (o «Cambiar foto»), elige el logo y marca «Logo».' }] : [];
    } },
    { k: 'bonos', roles: ['coach'], cards: function () {
      return CLOUD ? [{ ico: 'card', t: 'Novedad: bonos y días sueltos', p: 'En Box, «Tarifas», al crear una tarifa elige «Bono de clases»: pones cuántas clases tiene (para un día suelto, 1) y, si quieres, cuántos días dura. Cuando el alumno pague, pulsa «Cargar bono». Cada reserva gasta una clase y, cuando se acaban, no puede reservar hasta que le cargues otro.' }] : [];
    } },
    { k: 'bonosal', roles: ['alumno'], cards: function () {
      var t = tfMine(); return CLOUD && tfBono(t) ? [{ ico: 'card', t: 'Tu bono de clases', p: 'Cada reserva gasta una clase de tu bono y, si te borras a tiempo, vuelve. Si vienes sin reservar y el coach te apunta al pasar lista, también gasta una. En tu perfil, en «Mi tarifa», ves cuántas te quedan.' }] : [];
    } },
    { k: 'matricula', roles: ['coach'], cards: function () {
      return CLOUD ? [{ ico: 'card', t: 'Novedad: matrícula del box', p: 'En Box, «Tarifas», pulsa «Matrícula» y pon su precio. La paga cada alumno al entrar y otra vez si pasa más de un mes sin pagar; mientras la deba, no puede reservar. Cuando te la pague, pulsa «Matrícula» al lado de su nombre. Los alumnos que ya tienen tarifa no tienen que pagarla ahora.' }] : [];
    } },
    { k: 'copia', roles: ['coach', 'libre'], cards: function () {
      return CLOUD && nbOn() ? [{ ico: 'cp', t: 'La copia, en tu perfil', p: 'La pestaña «Copia» ya no está abajo: la tienes en tu perfil (arriba a la derecha), en «Copia de seguridad». Así la barra de abajo queda más despejada.' }] : [];
    } },
    { k: 'priv', roles: ['alumno'], cards: function () {
      return CLOUD ? [
        { ico: 'eyeOff', t: 'Novedad: tu privacidad', p: 'Ahora puedes elegir que tus compañeros no vean tu nombre en «quién va» de las clases: en tu perfil, en «Privacidad». Saldrás como «Un compañero»; tu plaza cuenta igual y tus coaches siempre ven quién va.' },
        { ico: 'cp', t: 'La copia, en tu perfil', p: 'La pestaña «Copia» ya no está abajo: la tienes en tu perfil (arriba a la derecha), en «Copia de seguridad».' }
      ] : [];
    } }
  ];
  function novKey(k) { var u = CLOUD && nbOn() ? nbUser() : null; return 'cf_nov_' + k + '_' + (u ? u.id : 'local'); }
  function novSeen(k) { try { return localStorage.getItem(novKey(k)) === '1'; } catch (e) { return true; } }
  function novPend(r) { return NOVS.filter(function (n) { return (!n.roles || n.roles.indexOf(r) >= 0) && !novSeen(n.k); }); }
  // una novedad que hoy no tiene nada que enseñar (p. ej. Wodia Plus apagado) no se da por vista
  function novMark(r) { try { NOVS.forEach(function (n) { if (r && (!n.roles || n.roles.indexOf(r) >= 0) && !n.cards(r).filter(Boolean).length) return; localStorage.setItem(novKey(n.k), '1'); }); } catch (e) {} }
  function novCards(r) { var out = []; novPend(r).forEach(function (n) { out = out.concat(n.cards(r).filter(Boolean)); }); return out; }
  function tutEx(ids) { return ids.map(function (id) { var p = String(id).split(':'), e = Fig.catById && Fig.catById[p[0]]; if (e && p[1] === '2') e = exV2(e); return e && hasPic(e) ? '<span class="tut-fig">' + thumbHTML(e) + '</span>' : ''; }).join(''); }
  function tutCards(r) {
    var on = CLOUD && nbOn(), box = BX.cur ? BX.cur.nombre : 'tu box';
    var EJ = { ico: 'ex', fig: ['kettlebell-swing', 'dominada', 'wall-ball'], t: 'Ejercicios', p: 'Más de 400 ejercicios con su dibujo en movimiento, cómo se hacen y cómo ir progresando. Los que llevan «2 vistas» se ven también desde otro sitio (de frente, de lado o desde arriba). Los de aguantar una postura (planchas, palancas…) salen quietos: pulsa «Cómo se llega» para ver cómo llegar a ella. Toca la ☆ de los que más uses y te saldrán arriba.' };
    var FIN = { ico: 'compes', t: on ? 'Tribu y tu perfil' : 'Copia de tus entrenos', p: on ? 'En Tribu tienes competiciones y tiendas recomendadas. Arriba a la derecha está tu perfil, por apartados: toca uno para abrirlo. Ahí tienes tus datos, tus avisos' + (r === 'alumno' ? ', tu privacidad' : '') + ', la copia de seguridad y este tutorial, por si lo quieres volver a ver.' : 'En Copia puedes descargar una copia de todos tus entrenos y recuperarla cuando quieras. Desde ahí también puedes volver a ver este tutorial.' };
    var GUIA_FIN = { ico: 'guia', t: 'Y para verlo todo paso a paso…', p: 'Tienes la «Guía completa del box»: cada cosa explicada paso a paso (publicar entrenos, horario, reservas, tarifas, anuncios, la tele…) y, si quieres, la app te lo enseña en directo, señalando cada botón. Está en tu perfil (tu foto, arriba a la derecha) › «Cómo funciona Wodia».', btn: ['Abrir la guía ahora', function () { closeModal(); openGuia(); }] };
    var C = {
      alumno: [
        { brand: 1, t: 'Bienvenido a Wodia', p: 'Aquí tienes los entrenos de ' + box + ', tus clases y tu progreso. Te enseñamos lo básico en un minuto.' },
        { ico: 'hoy', t: 'Hoy', p: 'El entreno del día y las clases que hay. Toca una clase para apuntarte; si está llena, entras en la lista de espera y te avisamos si queda sitio.' },
        { ico: 'cal', t: 'Calendario', p: 'Los entrenos y las clases de cualquier día. Reserva con antelación y bórrate si al final no puedes ir.' },
        { ico: 'rm', t: 'Resultados y ranking', p: 'Después de entrenar apunta tu resultado: cada entreno te da hasta 100 puntos para el ranking del box, y venir a clase suma en el de constancia. Lo ves en Mi box. En Marcas guardas tus pesos máximos (1RM) y la app te calcula los kilos de cada porcentaje.' },
        EJ,
        sedesOn() ? { ico: 'pin', t: 'Tu sede', p: 'Tu box tiene ' + BX.sedes.length + ' sedes. Arriba de las clases toca la tuya y la app la recuerda. Las direcciones están en Mi box.' } : null,
        tfMine() ? { ico: 'card', t: 'Tu tarifa', p: 'En tu perfil (tu foto, arriba a la derecha), en «Mi tarifa», ves lo que incluye y cuándo te toca pagar. Si una clase no entra en tu tarifa, en vez de «Reservar» te sale por qué.' } : null,
        { ico: 'chat', t: 'Mi box, chat y avisos', p: 'En Mi box ves los anuncios de tus coaches, tu puesto en el ranking y tu asistencia. Con el bocadillo de arriba escribes a tus coaches y la campana te avisa de lo importante. Activa las notificaciones (te lo pide la app en «Hoy») y te llegará todo al móvil.' },
        FIN
      ],
      coach: [
        { brand: 1, t: 'Bienvenido, coach', p: 'Desde aquí publicas los entrenos de ' + box + ', llevas las clases y hablas con tus alumnos. Te lo enseñamos en un minuto.' },
        { ico: 'box', t: 'Box', p: 'Escribe el entreno de cada día: se queda en borrador hasta que lo publicas. Aquí también montas el horario de clases (puedes crear tus propios tipos de clase, cada uno con su color) y aceptas a los alumnos que piden entrar con el código del box. Con «Colores del box» pones tu logo y tus colores.' },
        { ico: 'hoy', t: 'Hoy y pasar lista', p: 'Las clases del día y quién va a cada una. Desde una hora antes de la clase puedes pasar lista y guardarla con un botón.' },
        { ico: 'mega', t: 'Anuncios y chat', p: 'Manda anuncios a todo el box, al momento o programados, y contesta a tus alumnos por el chat. La campana te avisa de lo que tienes pendiente.' },
        { ico: 'tv', t: 'Seguimiento y tele', p: 'Ves la asistencia y el progreso de cada alumno, y te avisamos de quién lleva tiempo sin venir. Con «Proyectar» pones el entreno (o solo una parte, o el reloj del WOD) en la tele del box, en una tele concreta o en todas a la vez, y sigues usando la app.', x: 'Si la tele va con cable al ordenador: pulsa la tecla de Windows + P y elige «Extender» (en Mac, que no esté en «Duplicar»). Si no, la tele copia lo que ves en el ordenador.' },
        { ico: 'card', t: 'Tarifas y pagos', p: 'En Box, «Tarifas»: crea tus cuotas al mes y tus bonos de clases (también días sueltos), asígnalos a tus alumnos y marca quién ha pagado.' },
        sedesOn() ? { ico: 'pin', t: 'Tus sedes', p: 'En Box, «Horario», cada clase es de una sede y arriba eliges cuál ver. El entreno del día es el mismo en todas. Si en Hoy coinciden dos clases, arriba de «Asistencia» eliges la sede.' } : null,
        { ico: 'diario', t: 'Mi diario', p: 'Tus propios entrenos, aparte de los del box. Al escribir cualquier entreno, tus ejercicios favoritos te salen los primeros.' },
        EJ,
        FIN,
        GUIA_FIN
      ],
      libre: [
        { brand: 1, t: 'Bienvenido a Wodia', p: 'Tu diario de entrenos: apuntas lo que haces, ves cómo mejoras y aprendes cada ejercicio. Te lo enseñamos en un minuto.' },
        { ico: 'diario', t: 'Mi diario', p: 'Apunta cada entreno por bloques: calentamiento, fuerza, WOD… Elige el tipo (AMRAP, EMOM, For Time, series…) y la app calcula los minutos y guarda tu resultado. Cada bloque, también el calentamiento, tiene su cronómetro.' },
        { ico: 'hoy', t: 'Hoy', p: 'El entreno que te toca hoy y cómo llevas la semana.' },
        EJ,
        { ico: 'rm', t: 'Marcas', p: 'Guarda tus pesos máximos (1RM) y mira cómo suben. La app te calcula los kilos de cada porcentaje para tus entrenos.' },
        on ? { ico: 'box', t: '¿Tu box usa Wodia?', p: 'En Box pon el código que te den en tu gimnasio y verás sus entrenos, sus clases y podrás reservar. Si todavía no lo usa, pulsa «Quiero Wodia en mi box» y nos lo cuentas.' } : null,
        plOn() ? { ico: 'lock', t: 'Wodia Plus', p: 'Gratis ves tus entrenos de los últimos 7 días; los de hace más de una semana quedan bloqueados y a los 30 días se borran. Con Wodia Plus se guarda todo tu historial.' } : null,
        FIN
      ],
      admin: [
        { brand: 1, t: 'Tu panel de Wodia', p: 'Esta cuenta es para gestionar la app, no para entrenar. Así está organizada.' },
        { ico: 'admin', t: 'Resumen', p: 'Cuánta gente abre Wodia cada día y cada semana, las altas nuevas y cuántas cuentas y boxes hay.' },
        { ico: 'abox', t: 'Boxes', p: 'Da de alta los gimnasios y sus coaches. Un semáforo te dice si cada box lo usa de verdad, y arriba te llegan las peticiones de «Quiero Wodia en mi box» y las del formulario de la web. Con «Colores» le pones su logo y sus colores. Si hace falta, pon un box en pausa o dalo de baja.' },
        { ico: 'acta', t: 'Cuentas', p: 'Busca a cualquier persona, mira cuándo entró por última vez y, si te lo piden, borra su cuenta.' },
        { ico: 'conta', t: 'Contabilidad', p: 'Las cuentas de Wodia como en un Excel: ingresos y gastos, gastos fijos, lo que paga cada box y el IVA de cada trimestre. Las hojas están enlazadas: al poner un box en «Pagado» o pulsar «Apuntar pago» en un gasto fijo (con la fecha que quieras, y lo puedes borrar), se apunta solo en «Movimientos» y sale en el Resumen. Se guarda solo y con «Excel» te lo bajas, con fórmulas, para la gestoría.' },
        { ico: 'adudas', t: 'Dudas', p: 'Las preguntas que la gente te manda desde «Preguntas frecuentes». Tu respuesta les llega a su campana.' },
        { ico: 'anuevos', t: 'Ejercicios nuevos', p: 'Cuando alguien crea o escribe un ejercicio que no está en Wodia, te llega aquí. Elige cuáles añadir y pídele a Claude que los dibuje.' },
        { ico: 'compes', t: 'Tribu', p: 'Publica competiciones y tiendas para toda la gente de Wodia.' }
      ]
    };
    return (C[r] || C.libre).filter(Boolean);
  }
  function openTutorial(r, opt) {
    opt = opt || {};
    var cards = opt.cards || tutCards(r), i = 0, n = cards.length;
    var ill = h('div', { class: 'tut-ill', 'aria-hidden': 'true' }), tt = h('h3', { class: 'tut-t', id: 'tut-t' }), pp = h('p', { class: 'tut-p' }), px = h('p', { class: 'tut-x', hidden: true });
    var step = h('p', { class: 'muted small tut-n' }), dots = h('div', { class: 'tut-dots' }), pb = h('button', { class: 'btn tut-btn', type: 'button', hidden: true });
    var prev = h('button', { class: 'btn ghost', type: 'button', text: '‹ Anterior' }), next = h('button', { class: 'btn pri grow', type: 'button' });
    var skip = h('button', { class: 'btn ghost tut-skip', type: 'button', text: 'Saltar' });
    var body = h('div', { class: 'tut-body', 'aria-live': 'polite' }, [ill, step, tt, pp, px, pb]);
    function paint() {
      var c = cards[i];
      ill.innerHTML = c.brand ? '<span class="tut-brand brand">' + brandHTML() + '</span>' : '<span class="tut-ico">' + (ICON[c.ico] || '') + '</span>' + (c.fig ? '<span class="tut-figs">' + tutEx(c.fig) + '</span>' : '');
      ill.className = 'tut-ill' + (c.fig ? ' con-fig' : '');
      tt.textContent = c.t; pp.textContent = c.p; px.textContent = c.x || ''; px.hidden = !c.x; step.textContent = (i + 1) + ' de ' + n;
      pb.hidden = !c.btn; pb.textContent = c.btn ? c.btn[0] : ''; pb.onclick = c.btn ? c.btn[1] : null;
      prev.hidden = i === 0; skip.hidden = i === n - 1;
      next.textContent = i === n - 1 ? (opt.fin || '¡Empezar!') : 'Siguiente ›';
      dots.textContent = '';
      cards.forEach(function (x, k) { dots.appendChild(h('button', { class: 'tut-dot' + (k === i ? ' on' : ''), type: 'button', 'aria-label': 'Ir a la tarjeta ' + (k + 1) + ' de ' + n + ': ' + x.t, 'aria-current': k === i ? 'step' : null, onclick: function () { go(k); } })); });
    }
    function go(k) { if (k < 0 || k >= n) return; i = k; paint(); }
    prev.onclick = function () { go(i - 1); };
    next.onclick = function () { if (i === n - 1) closeModal(); else go(i + 1); };
    skip.onclick = closeModal;
    var sheet = h('div', { class: 'sheet tut', 'aria-labelledby': 'tut-t' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar el tutorial', text: '✕', onclick: closeModal }),
      body, dots, h('div', { class: 'bar tut-bar' }, [skip, prev, next])]);
    // flechas del teclado mientras esté abierto (aunque se haya tocado fuera de los botones)
    function onKey(ev) {
      if (!document.body.contains(sheet)) { document.removeEventListener('keydown', onKey); return; }
      if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
      if (ev.key === 'ArrowRight') { ev.preventDefault(); go(i + 1); } else if (ev.key === 'ArrowLeft') { ev.preventDefault(); go(i - 1); }
    }
    document.addEventListener('keydown', onKey);
    // deslizar con el dedo para pasar de tarjeta
    var x0 = null, y0 = 0;
    body.addEventListener('pointerdown', function (ev) { x0 = ev.clientX; y0 = ev.clientY; });
    body.addEventListener('pointerup', function (ev) {
      if (x0 === null) return; var dx = ev.clientX - x0, dy = ev.clientY - y0; x0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? i + 1 : i - 1);
    });
    body.addEventListener('pointercancel', function () { x0 = null; });
    paint();
    if (opt.nov) novMark(r); else tutMark(r);
    openModal(sheet, function () { document.removeEventListener('keydown', onKey); });
    next.focus();
  }
  // La primera vez que alguien entra (o cambia de tipo de cuenta) le sale solo. Las pruebas automáticas no lo ven salvo que lo pidan.
  function tutMaybe() {
    if (PJ.solo || modalEl || S.view === 'edit' || ltDirty()) return;
    try { if (navigator.webdriver && localStorage.getItem('cf_tut_test') !== '1') return; } catch (e) { return; }
    var r = tutRole();
    if (!r) return;
    if (!tutSeen(r)) { setTimeout(function () { if (!modalEl && S.view !== 'edit' && tutRole() === r && !tutSeen(r)) openTutorial(r); }, 700); return; }
    // ya vio el tutorial: lo nuevo, una sola vez (el administrador no)
    if (r !== 'admin' && novCards(r).length) setTimeout(function () { if (!modalEl && S.view !== 'edit' && tutRole() === r && novCards(r).length) openTutorial(r, { cards: novCards(r), fin: '¡Entendido!', nov: 1 }); }, 700);
  }
  // Con cuenta, la copia de seguridad vive en Mi perfil (no tiene pestaña propia)
  function copiaCard() {
    return h('div', { class: 'card pf-cp' }, [
      h('h3', { class: 'bx-h3', text: 'Copia de seguridad' }),
      h('p', { class: 'muted small', style: 'margin:0 0 10px', text: 'Lo tuyo se guarda en tu cuenta de Wodia. Si quieres, guarda también una copia en tu móvil.' }),
      h('button', { class: 'btn', type: 'button', text: 'Abrir copia de seguridad', onclick: function () { S.cpRet = 'perfil'; S.view = 'cp'; render(); scrTo(0); } })]);
  }
  function tutCard() {
    var co = CLOUD && tutRole() === 'coach';
    return h('div', { class: 'card pf-tut' }, [
      h('h3', { class: 'bx-h3', text: 'Cómo funciona Wodia' }),
      h('p', { class: 'muted small', style: 'margin:0 0 10px', text: co ? 'El tutorial es un repaso rápido de la app. En la guía completa del box tienes cada cosa paso a paso, con un botón para ir directo a esa pantalla.' : 'Un repaso rápido de todo lo que puedes hacer en la app.' }),
      h('div', { class: 'bar' }, [
        co ? h('button', { class: 'btn pri', type: 'button', text: 'Guía completa del box', onclick: function () { openGuia(); } }) : null,
        h('button', { class: 'btn', type: 'button', text: 'Ver el tutorial', onclick: function () { openTutorial(tutRole() || 'libre'); } })])]);
  }
  /* ---------- Guía completa del box (coaches y dueños): cada tema con para qué sirve, los pasos, trucos y un botón «Ir ahí» ---------- */
  var GU = { cap: null, ret: 'perfil', volver: null, q: '' };
  // Los que ya ha abierto (en este aparato), para marcarlos con ✓
  function guVistos() { try { var v = JSON.parse(localStorage.getItem('cf_guia_vistos') || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function guVisto(id) { var v = guVistos(); if (v.indexOf(id) >= 0) return; v.push(id); try { localStorage.setItem('cf_guia_vistos', JSON.stringify(v)); } catch (e) {} }
  // Los botones «Ir ahí»: llevan a la pantalla y dejan abajo una barra para volver al tema
  function guBox(t, then) { return function () { S.view = 'box'; BX.tab = t; render(); scrTo(0); boxRefresh(); bxTabLoad(t); if (then) setTimeout(then, 80); }; }
  function guTab(id) { return function () { var b = document.querySelector('nav.tabs button[data-tab="' + id + '"]'); if (b) b.click(); else { S.view = id === 'diario' ? (diarioVista() === 'mes' ? 'mes' : 'ses') : id; render(); scrTo(0); } }; }
  function guMiembros() {
    BX.memOpen = true; var d = $('.bx-mems'); if (d) d.open = true;
    [60, 900].forEach(function (t) { setTimeout(function () { var e = $('.bx-mems'); if (e && S.view === 'box') { e.open = true; e.scrollIntoView({ block: 'start' }); } }, t); });
  }
  function guModal(fn) { return guBox('dia', function () { if (BX.cur) fn(BX.cur, function () { return boxLoad(); }); }); }
  var GUIA_G = ['Para empezar', 'Las clases', 'Los entrenos', 'El día a día', 'Tus alumnos', 'Cobros', 'La tele del box', 'Más cosas'];
  var GUIA = [
    { id: 'empezar', g: 0, ico: 'box', t: 'Prepara tu box', sub: 'Lo primero, antes de que entren tus alumnos',
      para: 'En unos minutos dejas tu box listo para que tus alumnos entren, reserven y vean los entrenos.',
      pasos: ['Ve a Box. Abajo del todo, en «Miembros», pulsa «Editar box» y rellena lo que quieras que vean tus alumnos: dirección, teléfono, WhatsApp, tus redes (Instagram, TikTok, Facebook y YouTube), la web y las normas del box.',
        'Pulsa «Colores del box» y pon tu logo y tus colores.',
        'En la pestaña «Horario», crea tus clases. Si tienes varios locales, crea antes las sedes.',
        'Si vas a llevar los cobros en Wodia, crea tus tarifas en la pestaña «Tarifas».',
        'Pulsa «Invitar» para mandar a tus alumnos el código del box.',
        'En Mi perfil › «Avisos», activa los avisos al móvil para enterarte de las solicitudes y los mensajes.'],
      trucos: ['Lo que dejes vacío en «Editar box» no les sale a tus alumnos.', 'En las redes vale el nombre (@tubox) o el enlace entero. Tus alumnos las ven como botones en «Mi box».', 'Preparar los entrenos y llevar el box es más cómodo en el ordenador: abre Wodia en el navegador y entra con tu cuenta.'],
      ir: [['Editar box', guModal(function (b, cb) { editBox(b, cb); })], ['Colores del box', guModal(function (b, cb) { boxColores(b, cb); })]] },
    { id: 'alumnos', g: 0, ico: 'user', t: 'Que entren tus alumnos', sub: 'El código del box, las solicitudes y los miembros',
      para: 'Tus alumnos entran con el código de tu box y tú decides a quién aceptas.',
      pasos: ['En Box, arriba, tienes el código para tus alumnos. Pulsa «Invitar» para mandárselo por WhatsApp o por donde quieras.',
        'Cada alumno se crea su cuenta, entra en Box y pone el código.',
        'Te llega un aviso y en Box sale «1 solicitud nueva». Púlsalo y, en «Quieren entrar», pulsa «Aceptar» o «Rechazar».',
        'En «Miembros» ves a todos los de tu box. Al lado de cada alumno tienes «Progreso» y «Quitar».'],
      trucos: ['Si cambias el código en «Editar box», el antiguo deja de valer para pedir entrar, pero los que ya están siguen dentro.', '¿Quieres otro coach en tu box? Escríbenos desde Preguntas frecuentes, en «¿No encuentras tu duda?», con su correo.'],
      ir: [['Box › Miembros', guBox('dia', guMiembros)]] },
    { id: 'colores', g: 0, ico: 'star', t: 'Colores y logo', sub: 'Wodia con el estilo de tu box',
      para: 'Tus alumnos verán la app con tu logo y tus colores.',
      pasos: ['En Box, arriba, pulsa «Colores del box».',
        'Sube tu logo. Se ve entero, con su forma, sin recortar.',
        'Elige el color principal: de la lista, con «Otro color» o uno sacado de tu logo. Va en los botones, el día elegido, los iconos y los números.',
        'Si quieres, elige un segundo color para los títulos, los bordes de las tarjetas y el fondo de arriba. Toca la «i» para ver cómo queda.',
        'Guarda. Lo verán todos los de tu box.'],
      trucos: ['Si un color es muy oscuro, de noche la app lo aclara sola para que se vea.', 'Puedes poner el logo también como tu foto: en Mi perfil › «Mis datos», pulsa «Poner foto» y marca «Logo».'],
      ir: [['Colores del box', guModal(function (b, cb) { boxColores(b, cb); })]] },
    { id: 'horario', g: 1, ico: 'cal', t: 'El horario de clases', sub: 'Crear las clases y sus plazas',
      para: 'Las clases se repiten cada semana. Con ellas tus alumnos reservan y tú pones el entreno a cada una.',
      pasos: ['Ve a Box › «Horario» y abre «+ Añadir clase», arriba del todo.',
        'Marca los días (L, M, X…), elige el tipo de clase (o crea uno tuyo con «+ Nuevo tipo de clase…») y pon a qué hora empieza y a qué hora acaba.',
        'Si quieres, ponle un nombre, las plazas (vacío = sin límite), el coach y la sede.',
        'Pulsa «Añadir clase». Te sale abajo, en «Clases de la semana», en cada día que marcaste. «+ Añadir clase» se queda abierto por si quieres poner otra.',
        'Para cambiar una clase, usa sus botones: la sede, «Coach», «Plazas» o «Quitar» para borrarla.'],
      trucos: ['En Box › «Calendario» ves la semana con todas las clases. Pulsa una sin entreno para ponérselo.', 'Cada tipo de clase tiene su color en el calendario. Los que más usa tu box salen primero en la lista.'],
      ir: [['Box › Horario', guBox('horario')]] },
    { id: 'tipos', g: 1, ico: 'cal', t: 'Tipos de clase', sub: 'Crea los tuyos con su nombre y su color',
      para: 'Además de los de Wodia (Cross Training, Hyrox, Funcional…), puedes crear los tuyos: Open Box, Movilidad, Yoga… Cada uno con su color.',
      pasos: ['Ve a Box › «Horario» y abre «Tipos de clase».',
        'Pulsa «+ Nuevo tipo de clase», escribe el nombre y elige un color (o «Otro color»). Abajo ves cómo quedará.',
        'Pulsa «Crear». Ya lo puedes elegir al añadir una clase y al escribir el entreno.',
        'Para cambiarle el nombre o el color, pulsa «Editar». Cambia en todas sus clases.',
        'Para borrarlo, pulsa «Editar» y luego «Borrar». Si alguna clase lo usa, eliges desde qué día deja de usarse y qué tipo pasan a ser esas clases.'],
      trucos: ['¿Un día concreto la clase es distinta? En Box › «Día», en la clase, pulsa «Cambiar» en la línea de su tipo. Solo cambia ese día y sale «Solo este día».', 'También puedes crear un tipo al añadir una clase: en «Tipo de clase», elige «+ Nuevo tipo de clase…».'],
      ir: [['Box › Horario', guBox('horario')]] },
    { id: 'reservas', g: 1, ico: 'mes', t: 'Reservas y lista de espera', sub: 'Cómo reservan tus alumnos',
      para: 'Tus alumnos reservan su plaza en cada clase desde la app. Tú solo eliges hasta cuándo se pueden borrar.',
      pasos: ['Las reservas de cada semana se abren el domingo anterior a las 20:00 y se cierran al empezar la clase.',
        'Si una clase se llena, los demás se apuntan a la lista de espera y entran solos cuando alguien se borra.',
        'En Box › «Horario», abre «Reservas» y elige hasta cuántas horas antes de la clase se pueden borrar.',
        'En Box › «Día», en «Clases de este día», ves cuántas plazas quedan en cada clase. Con «Ver apuntados» ves quiénes van y la lista de espera.'],
      trucos: ['Si un alumno tiene una tarifa, solo puede reservar las clases que entran en ella. En vez de «Reservar» le sale por qué.'],
      ir: [['Box › Horario', guBox('horario')]] },
    { id: 'sedes', g: 1, ico: 'pin', t: 'Varias sedes', sub: 'Si tu box tiene más de un local',
      para: 'Cada clase es de una sede y tus alumnos eligen cuál ver. El entreno del día es el mismo en todas.',
      pasos: ['En Box › «Horario», abre «Sedes», pulsa «+ Añadir sede» y ponle su nombre y su dirección.',
        'La primera sede se queda con las clases que ya tenías.',
        'Para pasar una clase a otra sede, pulsa el botón de la sede en esa clase (por ejemplo «Centro ▾») y elige la otra.',
        'Tus alumnos verán arriba un botón para cada sede, y la app recuerda la suya. En «Todas» ven las de todas las sedes.'],
      trucos: ['¿Una clase de una sede hace otro entreno? Ábrelo y pulsa «Separar una clase».', 'En «Tarifas» puedes hacer tarifas solo para una sede.', 'Si coinciden dos clases de sedes distintas, en «Hoy» eliges cuál con «A la misma hora», arriba de «Asistencia».'],
      ir: [['Box › Horario', guBox('horario')]] },
    { id: 'coach', g: 1, ico: 'user', t: 'Quién da cada clase', sub: 'El coach fijo y los cambios de un solo día',
      para: 'Cada clase puede tener su coach fijo, y si alguien falta lo cambias solo para ese día.',
      pasos: ['Al crear la clase en Box › «Horario», elige su coach. Queda para todas las semanas.',
        'Para cambiar el coach fijo, en «Horario» pulsa «Coach» en esa clase.',
        'Para cambiarlo solo un día: en Box › «Día», en esa clase, pulsa la línea del coach («Cambiar») y elige quién la da. Saldrá «Solo este día».',
        'Para quitar al coach marcado, púlsalo otra vez.'],
      trucos: ['El tipo de la clase también se puede cambiar solo un día: en la misma clase, pulsa «Cambiar» en la línea de su tipo.'],
      ir: [['Box › Día', guBox('dia')]] },
    { id: 'entreno', g: 2, ico: 'diario', t: 'Escribir el entreno', sub: 'Por bloques, con sus ejercicios',
      para: 'Cada clase tiene su entreno. Mientras lo escribes es un borrador: solo lo ven los coaches.',
      pasos: ['Ve a Box › «Día» y elige el día con las flechas ‹ ›.',
        'En «Clases de este día», pulsa «+ Añadir entreno» en la clase.',
        'Ponle título y escríbelo por bloques: calentamiento, fuerza, WOD… En cada bloque eliges el tipo: Normal, Series × reps, AMRAP, EMOM, For Time, Tabata…',
        'Añade los ejercicios de la biblioteca (más de 400, con su dibujo) y pon las repeticiones, el peso o un % del 1RM.',
        'En «Clases (inicio y fin)» añade todas las clases que hacen ese mismo entreno.',
        'Si aún no lo quieres publicar, pulsa «Guardar borrador». En la clase saldrá «Borrador · seguir» para seguir otro rato.'],
      trucos: ['Se guarda solo mientras escribes. Los demás coaches lo ven y saben quién lo editó el último.', 'En Box › «Calendario», «Copiar la semana anterior» repite los entrenos de la semana pasada en los mismos días y horas.'],
      ir: [['Box › Día', guBox('dia')], ['Box › Calendario', guBox('cal')]] },
    { id: 'publicar', g: 2, ico: 'send', t: 'Publicar el entreno', sub: 'Cuándo lo ven tus alumnos',
      para: 'Tus alumnos solo ven el entreno cuando lo publicas, y desde el día antes de su clase.',
      pasos: ['Cuando el entreno esté listo, ábrelo y pulsa «Publicar».',
        'Tus alumnos lo ven desde 24 horas antes de su clase. Hasta entonces les sale «Se verá…» con el día y la hora.',
        'Si cambias un entreno ya publicado, siguen viendo el de antes hasta que pulses «Publicar cambios».',
        'Si te arrepientes de los cambios, pulsa «Descartar cambios».'],
      trucos: ['A las 21:00 te avisamos si el entreno de mañana sigue en borrador o tiene cambios sin publicar.', '¿Una clase hace otra cosa ese día? En el entreno pulsa «Separar una clase» y ponle el suyo.'],
      ir: [['Box › Día', guBox('dia')]] },
    { id: 'individual', g: 2, ico: 'send', t: 'Entrenos individuales', sub: 'Un entreno solo para un alumno',
      para: 'Para quien prepara una competición, vuelve de una lesión o entrena por su cuenta.',
      pasos: ['Ve a Box › «Individuales» y pulsa «Nuevo entreno individual».',
        'Escríbelo como cualquier entreno y pulsa «Enviar a alumnos».',
        'Elige si es para «Un día» o «Cuando quiera», marca a quién se lo mandas y pulsa el botón de abajo para enviarlo. Solo lo ven ellos y los coaches del box.',
        'En «Individuales» ves si lo han hecho y su resultado.'],
      trucos: ['También puedes mandar cualquier entreno de tu diario con el botón «Enviar a alumnos».'],
      ir: [['Box › Individuales', guBox('ind')]] },
    { id: 'resultados', g: 2, ico: 'star', t: 'Resultados del día', sub: 'Cómo les ha ido a tus alumnos',
      para: 'Tus alumnos apuntan su resultado y se comparan en el ranking de cada entreno. Cada resultado da puntos para el ranking del box.',
      pasos: ['Cada alumno apunta su resultado en el entreno del box, en RX o en Escalado.',
        'Tú lo ves debajo de cada entreno, en Box › «Día»: el ranking del box, con RX y Escalado por separado.',
        'Para ver la evolución de un alumno, pulsa «Progreso» al lado de su nombre en «Miembros».'],
      trucos: ['Anima a tus alumnos a completar su perfil con su nombre y una foto: así se ven bien en el ranking.', 'Si han puesto si son mujer u hombre en su perfil, el ranking se puede ver por separado.', 'Al lado de cada resultado salen los puntos que da para el ranking del box.'],
      ir: [['Box › Día', guBox('dia')]] },
    { id: 'ranking', g: 2, ico: 'rm', t: 'El ranking del box', sub: 'Puntos y constancia por semana, mes o temporada',
      para: 'Hay dos rankings. Puntos: cada entreno da hasta 100 según el puesto y cuántos lo hacen. Constancia: clases, rachas y marcas nuevas, para que cualquiera pueda ir arriba.',
      pasos: ['Ve a Box › «Ranking».',
        'Arriba eliges «Puntos» o «Constancia», y si lo quieres ver por semana, por mes o por temporada. Con las flechas ves las semanas o los meses anteriores.',
        'En «Puntos», RX y Escalado van por separado, y puedes verlo de mujeres, de hombres o de todos.',
        'En cada entreno, el primero de su grupo se lleva 100 y el resto según cuántos son: con 10 personas, 100, 90, 80…',
        'En «Constancia» suman 1 punto por clase (como mucho 5 por semana), +2 por cada semana de racha (2 o más clases esa semana y la anterior) y +3 por marca personal nueva.',
        'En «Temporada», pulsa «Cambiar» para elegir desde qué día cuenta (si no, desde el 1 de enero).'],
      trucos: ['¿Un bloque que no quieres que sume? Al escribir el entreno, en ese bloque, quita «Suma puntos para el ranking del box». Su ranking del día se sigue viendo.', 'Tus alumnos ven su puesto en Mi box, y el ranking entero con «Ver el ranking».'],
      ir: [['Box › Ranking', guBox('rank')]] },
    { id: 'lista', g: 3, ico: 'hoy', t: 'Hoy y pasar lista', sub: 'Las clases del día y quién ha venido',
      para: 'En «Hoy» tienes a mano tu próxima clase y la asistencia de cada clase del día.',
      pasos: ['Abre «Hoy». En la tarjeta «Asistencia» pasas de una clase a otra con ‹ ›.',
        'Si tienes varias sedes y dos clases a la misma hora, arriba sale «A la misma hora»: toca la sede de la clase que quieras. Se abre primero la que das tú.',
        'Desde una hora antes de la clase pulsa «Pasar lista».',
        'Marca «✓ Vino» o «✗ No vino». Si vino alguien sin reservar, pulsa «+ Añadir a alguien que vino sin reservar».',
        'Pulsa «Guardar lista». Hasta que no la guardes, no cuenta.'],
      trucos: ['También puedes pasar lista desde Box › «Día», en la propia clase.', 'Dos coaches pueden pasar lista a la vez, cada uno desde su móvil: cada clase tiene su propia lista.'],
      ir: [['Hoy', guTab('hoy')]] },
    { id: 'anuncios', g: 3, ico: 'mega', t: 'Anuncios', sub: 'Avisar a todo el box',
      para: 'Un horario de verano, una quedada, un cierre por festivo… Les sale a todos al abrir la app.',
      pasos: ['Ve a Box › «Anuncios».',
        'Escribe el título (elige su tamaño) y el mensaje.',
        'Elige «Ahora» o «Programar» para que salga otro día a una hora.',
        'En «Se muestra hasta» decides hasta qué día les sale al abrir la app.',
        'Pulsa «Publicar ahora». Si aún no lo quieres mandar, «Guardar en borradores».'],
      trucos: ['Después de esa fecha sigue guardado en su campana.', 'A quien tenga los avisos activados le llega también al móvil.'],
      ir: [['Box › Anuncios', guBox('anuncios')]] },
    { id: 'chat', g: 3, ico: 'chat', t: 'Chat con tus alumnos', sub: 'Mensajes uno a uno',
      para: 'Tus alumnos te pueden escribir y tú les contestas desde la app.',
      pasos: ['Arriba, el bocadillo abre todas tus conversaciones. Las que esperan respuesta salen primero.',
        'Para escribir a alguien, pulsa «+ Escribir a un alumno».',
        'La campana de arriba te avisa de lo que tienes pendiente.'],
      trucos: ['Tu diario es solo tuyo: tus alumnos solo ven lo que publicas en Box.'],
      ir: [['Chat', function () { chOpen(); }]], on: function () { return chOn(); } },
    { id: 'seguimiento', g: 4, ico: 'eye', t: 'Seguimiento de tus alumnos', sub: 'Su progreso y quién lleva tiempo sin venir',
      para: 'Ves cómo va cada alumno y te enteras a tiempo de quién ha dejado de venir.',
      pasos: ['En Box › «Miembros», pulsa «Progreso» al lado de un alumno: su asistencia, sus marcas, sus resultados y los WOD que ha repetido.',
        'Si alguien lleva más de 2 semanas sin venir, en Box › «Día» te sale una tarjeta con quién es. Tócala para verlos a todos.',
        'Desde ahí pulsa «Escribirle» para mandarle un mensaje, o «Progreso».'],
      trucos: ['Además, los lunes te mandamos un aviso con quién lleva tiempo sin venir. Un mensaje a tiempo ayuda a que no se vayan.'],
      ir: [['Box › Miembros', guBox('dia', guMiembros)]] },
    { id: 'salir', g: 4, ico: 'user', t: 'Cuando un alumno se va', sub: 'Quitarlo del box y sus pagos',
      para: 'Si un alumno deja el box, lo quitas y su historial de pagos se queda guardado.',
      pasos: ['En Box › «Miembros», pulsa «Quitar» al lado del alumno.',
        'Sale del box y sus resultados se quitan del ranking.',
        'Sus pagos se guardan: los ves en «Tarifas» › «Antiguos alumnos». Si vuelve al box, recupera su historial.',
        'Si ya no lo necesitas, ábrelo en «Antiguos alumnos» y pulsa «Borrar historial».'],
      trucos: ['Si un alumno borra su cuenta de Wodia, sus pagos se borran con ella.'],
      ir: [['Box › Miembros', guBox('dia', guMiembros)]] },
    { id: 'tarifas', g: 5, ico: 'card', t: 'Tarifas', sub: 'Lo que cuesta cada cuota y lo que incluye',
      para: 'Cada tarifa tiene su precio al mes y lo que incluye. Así cada alumno solo reserva lo que paga.',
      pasos: ['Ve a Box › «Tarifas» y pulsa «+ Nueva tarifa».',
        'Ponle nombre y precio al mes.',
        'Elige «Cuota al mes» o «Bono de clases». En un bono pones cuántas clases tiene (para un día suelto, 1) y, si quieres, cuántos días dura.',
        'Marca lo que incluye: días, franjas horarias y, en las cuotas, número de clases por semana o por mes. Si tienes sedes, puedes hacerla solo para una.',
        'Guárdala. Puedes tener todas las que quieras.',
        'Si cobras matrícula, pulsa «Matrícula», debajo de tus tarifas, y pon su precio.'],
      trucos: ['Quien no tenga tarifa puede reservar todo, como siempre.', 'Con un bono, cada reserva gasta una clase; si el alumno se borra a tiempo, la clase vuelve.', 'Si alguien con bono viene sin reservar y lo añades al pasar lista, también se le gasta una clase. Si luego lo marcas como que no vino, la clase vuelve.'],
      ir: [['Box › Tarifas', guBox('tarifas')]] },
    { id: 'pagos', g: 5, ico: 'card', t: 'Cobros y pagos', sub: 'Quién ha pagado y quién no',
      para: 'Llevas al día quién ha pagado, y la app avisa sola a quien le toca pagar.',
      pasos: ['En Box › «Tarifas», en «Alumnos y pagos», asigna una tarifa a cada alumno con su fecha de pago.',
        'Cuando te pague, pulsa «Pagado». Si tiene un bono, pulsa «Cargar bono»: se le suman sus clases.',
        'Si alguien entra a mitad de mes, al darle la tarifa marca «Ya ha pagado»: te calcula la parte proporcional hasta el día de pago de todos. En «Pagado», si eliges otra fecha, también te dice lo que toca.',
        'El día del pago al alumno le sale un aviso y tiene 7 días. Si no paga, no puede reservar hasta que pulses «Pagado».',
        'Ahí ves quién está al día, quién está pendiente y quién está bloqueado. Para encontrar a alguien, escribe su nombre en el buscador.',
        'Para ver solo a los alumnos de una tarifa, elígela en «Tarifa», debajo de los filtros: te dice cuántos son y cuántos tienen el pago pendiente.',
        'Si un alumno tiene la matrícula pendiente, pulsa «Matrícula» a su lado cuando te la pague. Hasta entonces no puede reservar.',
        'Con «Historial» ves todos los pagos.'],
      trucos: ['El buscador también busca en «Antiguos alumnos».'],
      ir: [['Box › Tarifas', guBox('tarifas')]] },
    { id: 'tele', g: 6, ico: 'tv', t: 'Prepara la tele', sub: 'Una vez, en cada tele del box',
      para: 'Cualquier tele con navegador (Smart TV, Fire TV, una tablet o un ordenador) sirve de pantalla del box.',
      pasos: ['En la tele, abre Wodia y entra con tu cuenta de coach.',
        'En «Mi diario», pulsa «Usar este dispositivo como pantalla (TV)».',
        'Si tu box tiene varias sedes, elige de qué sede es esa tele.',
        'Si hay varias teles, ponle un nombre a cada una (por ejemplo «Tele del rack»). Así podrás mandar algo distinto a cada una.',
        'Listo: la tele se queda esperando lo que le mandes desde tu móvil.'],
      trucos: ['Las teles con nombre las ves en Box › «Horario», en «Teles»: ahí puedes cambiarles el nombre o quitarlas.', 'Si esa tele no puede abrir Wodia, mira el tema «Otras formas de conectar la tele»: con cable o duplicando la pantalla.'],
      ir: [['Mi diario', guTab('diario')]] },
    { id: 'proyectar', g: 6, ico: 'cast', t: 'Mandar el entreno a la tele', sub: 'Todo, una parte o a una tele concreta',
      para: 'Mandas el entreno desde tu móvil y sigues usando la app mientras se ve en la tele.',
      pasos: ['Abre el entreno (en «Hoy» o en Box › «Día») y pulsa «Proyectar».',
        'Arriba elige qué mandar: todo el entreno o solo una parte, como el calentamiento.',
        'Elige dónde: la tele del box, todas las teles, las de una sede o una tele concreta.',
        'Arriba te sale una barra con dónde se está viendo.',
        'Para quitarlo, pulsa «Dejar de proyectar». Si está en varias teles, «Parar todas» o «Parar» en una.'],
      trucos: ['Si cambias el entreno, se cambia también en la tele.', '¿Ordenador con cable a la tele? Elige «En una ventana aparte», pasa esa ventana a la tele y pulsa «Pantalla completa». En Windows, la tecla de Windows + P › «Extender».'],
      ir: [['Box › Día', guBox('dia')]] },
    { id: 'reloj', g: 6, ico: 'timer', t: 'El reloj del WOD en la tele', sub: 'Lo manejas desde tu móvil',
      para: 'La tele enseña el reloj en grande y tú lo arrancas, lo paras o lo reinicias desde tu móvil.',
      pasos: ['Pulsa «Proyectar» y, en «Reloj», elige el bloque (por ejemplo el WOD).',
        'Elige la tele o las teles. En tu móvil se abre el cronómetro.',
        'Pulsa «Empezar»: la tele hace la cuenta atrás de 10 segundos y arranca a la vez.',
        '«Pausa», «Seguir», «Reiniciar» y «Terminar» también llegan a la tele.',
        'Si cierras el cronómetro, el reloj sigue en la tele. Vuelve a abrirlo con «Mando» en la barra de arriba, o quítalo con «Parar».'],
      trucos: ['La tele cuenta con su propia hora: tenla con la hora automática.'],
      ir: [['Box › Día', guBox('dia')]] },
    { id: 'conectar', g: 6, ico: 'tv', t: 'Otras formas de conectar la tele', sub: 'Con cable o duplicando la pantalla (por Bluetooth no se puede)',
      para: 'Lo mejor es que la tele abra Wodia en «Modo pantalla» (tema «Prepara la tele»): no hace falta cable y sigues usando tu móvil. Si esa tele no puede, hay otras formas.',
      pasos: ['Con un ordenador y un cable HDMI a la tele: en el entreno pulsa «Proyectar» › «En una ventana aparte», pasa esa ventana a la tele y pulsa «Pantalla completa». La tele tiene que ser una segunda pantalla, no una copia: en Windows, tecla de Windows + P › «Extender»; en Mac, en Ajustes › Pantallas, que no esté en «Duplicar».',
        'Con el móvil y un cable: hace falta un adaptador de USB‑C a HDMI (iPhone 15 o posterior y muchos Android). En iPhone más antiguos, el adaptador de Lightning a HDMI de Apple. La tele copia todo lo que hay en el móvil.',
        'Duplicando la pantalla por wifi: en iPhone, con AirPlay a un Apple TV o a una tele compatible; en Android, con «Enviar pantalla» o «Smart View»; en Windows, con la tecla de Windows + K.',
        'Por Bluetooth no se puede: solo lleva sonido, no imagen. Sí sirve para sacar los pitidos del reloj por un altavoz.'],
      trucos: ['Con el cable desde el móvil o duplicando la pantalla, en la tele sale todo el móvil, también las notificaciones, y mientras no lo puedes usar para otra cosa. Con «Modo pantalla» no pasa.', 'Con cable, la tele no necesita internet: solo el ordenador o el móvil.'],
      ir: [['Hoy', guTab('hoy')]] },
    { id: 'diario', g: 7, ico: 'ex', t: 'Tu diario y los ejercicios', sub: 'Tus entrenos y la biblioteca',
      para: 'Además de llevar el box, Wodia es tu diario de entrenos.',
      pasos: ['«Mi diario» es solo tuyo: apunta ahí tus propios entrenos. Desde un entreno del box puedes pulsar «Guardar en mi diario».',
        'En «Ejercicios» tienes más de 400 con su dibujo, cómo se hacen y qué músculos trabajan.',
        'Toca la ☆ de los que más uses: te saldrán los primeros al escribir un entreno.',
        'Los de aguantar una postura (planchas, palancas…) salen quietos: pulsa «Cómo se llega» para ver cómo llegar a ella.',
        'En «Marcas» apuntas tus récords.'],
      ir: [['Ejercicios', guTab('ex')], ['Mi diario', guTab('diario')]] },
    { id: 'movil', g: 7, ico: 'phone', t: 'Wodia en el móvil y el ordenador', sub: 'Instalarla, los avisos y varias cuentas',
      para: 'Wodia funciona en el móvil, en la tablet y en el ordenador, con la misma cuenta.',
      pasos: ['Instálala en el móvil. En iPhone: Compartir › «Añadir a pantalla de inicio». En Android: menú ⋮ › «Instalar aplicación».',
        'Activa los avisos en Mi perfil › «Avisos». En iPhone, antes añádela a la pantalla de inicio.',
        'En el ordenador, abre Wodia en el navegador y entra con tu cuenta. Ocupa toda la pantalla y el menú flota abajo.',
        '¿Llevas más de una cuenta? En Mi perfil › «Cuentas en este aparato», pulsa «+ Añadir otra cuenta» y pasas de una a otra sin cerrar sesión.'],
      ir: [['Mi perfil › Avisos', function () { openPerfil('avisos'); }]] }
  ];
  // Guía en directo de cada tema: [pasos, mensaje final]. Cada paso: qué resaltar (el), qué decir (t), tap = sigue al pulsarlo, next = con «Siguiente»
  function gdNav(tab, t) { return { el: gdQ('nav.tabs button[data-tab="' + tab + '"]'), tap: 1, t: t }; }
  function gdBx(name, t) { return { el: gdQ('.bx-tabs button', name), tap: 1, t: t }; }
  function gdBox(t) { return gdNav('box', t || 'Pulsa «Box». Desde aquí llevas todo tu box.'); }
  // abre un desplegable de Box › Horario (si ya está abierto o no existe, este paso se salta)
  function gdHz(key, t) { return { el: gdQ('[data-hz="' + key + '"] .hz-fh'), tap: 1, salta: function () { return !!(BX.hzOpen && BX.hzOpen[key]) || !$('[data-hz="' + key + '"]'); }, t: t }; }
  function gdMiem(t) { return { el: gdQ('.bx-mems > summary'), tap: 1, salta: function () { var d = $('.bx-mems'); return !!(d && d.open); }, t: t || 'Abre «Miembros»: ahí están todos los de tu box.' }; }
  function gdCard(sel, titulo) { return function () { var L = document.querySelectorAll(sel); for (var i = 0; i < L.length; i++) { var t = L[i].querySelector('h3'); if (t && t.textContent.trim().toLowerCase() === titulo.toLowerCase() && L[i].getBoundingClientRect().height) return L[i]; } return null; }; }
  function gdHay(sel, dentro) { return function () { var L = document.querySelectorAll(sel); for (var i = 0; i < L.length; i++) if (L[i].querySelector(dentro) && L[i].getBoundingClientRect().height) return L[i]; return null; }; }
  var GUIA_VIVO = {
    empezar: [[
      gdBox(),
      { el: gdQ('.bx-colb'), next: 1, t: 'Con «Colores del box» pones tu logo y tus colores. Lo tienes explicado en el tema «Colores y logo».' },
      { el: gdQ('.bx-info button', 'Invitar'), next: 1, t: 'Este es el código de tu box. Con «Invitar» se lo mandas a tus alumnos.' },
      { el: gdQ('.bx-tabs button', 'Horario'), next: 1, t: 'En «Horario» creas tus clases.' },
      { el: gdQ('.bx-tabs button', 'Tarifas'), next: 1, t: 'Y en «Tarifas», lo que cobras, si llevas los cobros en Wodia.' },
      gdMiem('Ahora abre «Miembros».'),
      { el: gdQ('.bx-mems button', 'Editar box'), tap: 1, t: 'Pulsa «Editar box».' },
      { el: gdQ('.sheet.eb label', 'Dirección'), next: 1, usa: 1, t: 'Escribe la dirección de tu box. Lo que dejes vacío no les sale a tus alumnos.' },
      { el: gdQ('.sheet.eb .eb-2'), next: 1, usa: 1, t: 'Pon el teléfono, el WhatsApp, tus redes y la web, si quieres.' },
      { el: gdQ('.sheet.eb label', 'Normas del box'), next: 1, usa: 1, t: 'Y las normas del box: por ejemplo, que traigan toalla o que lleguen 5 minutos antes.' },
      { el: gdQ('.sheet.eb .bar .btn.pri'), tap: 1, next: 1, t: 'Cuando acabes, pulsa «Guardar».' }],
      '¡Listo! Te queda activar los avisos en Mi perfil › «Avisos» para enterarte de las solicitudes y los mensajes.'],
    alumnos: [[
      gdBox(),
      { el: gdQ('.bx-info button', 'Invitar'), tap: 1, next: 1, t: 'Este es el código para tus alumnos. Pulsa «Invitar» para mandárselo por WhatsApp o por donde quieras.' },
      gdMiem(),
      { el: gdQ('.bx-sol'), tap: 1, next: 1, t: 'Quien pide entrar sale en «Quieren entrar». Pulsa «Aceptar» o «Rechazar».', falta: 'Ahora no hay nadie esperando. Cuando alguien pida entrar, te saldrá aquí con «Aceptar» y «Rechazar».' },
      { el: gdHay('.bx-mems .bx-ma', 'button.danger'), next: 1, t: 'Al lado de cada alumno tienes «Progreso», para ver cómo va, y «Quitar», para sacarlo del box.', falta: 'Cuando tengas alumnos, al lado de cada uno tendrás «Progreso» y «Quitar».' }],
      '¡Listo! Cada vez que alguien pida entrar te llegará un aviso.'],
    colores: [[
      gdBox(),
      { el: gdQ('.bx-colb'), tap: 1, t: 'Pulsa «Colores del box».' },
      { el: gdQ('.bc-sh label', 'Subir logo'), next: 1, usa: 1, t: 'Sube tu logo. Se ve entero, con su forma, sin recortar.' },
      { el: gdQ('.bc-sh .bc-pal'), next: 1, usa: 1, t: 'Elige el color principal: de la lista, con «Otro color» o uno sacado de tu logo.' },
      { el: gdHay('.bc-sh .bc-top', '.bc-i'), next: 1, usa: 1, t: 'Si quieres, elige un segundo color. Toca la «i» para ver cómo queda.' },
      { el: gdQ('.bc-sh .bar .btn.pri'), tap: 1, next: 1, t: 'Pulsa «Guardar». Lo verán todos los de tu box.' }],
      '¡Listo! Si un día quieres quitarlos, en esa misma pantalla tienes «Volver a los colores de Wodia».'],
    horario: [[
      gdBox('Pulsa «Box». Ahí tienes todo lo de tu box.'),
      gdBx('Horario', 'Ahora pulsa «Horario». Aquí están las clases que se repiten cada semana.'),
      gdHz('add', 'Arriba del todo, pulsa «+ Añadir clase» para abrirlo.'),
      { el: gdQ('.h-add .h-days'), next: 1, usa: 1, t: 'Marca los días en que se repite la clase. Puedes marcar varios a la vez.' },
      { el: gdQ('.h-add label', 'Tipo de clase'), next: 1, usa: 1, t: 'Elige el tipo de clase. Cada tipo tiene su color en el calendario. ¿No está el tuyo? Elige «+ Nuevo tipo de clase…» al final de la lista.' },
      { el: gdQ('.h-add .row2'), next: 1, usa: 1, t: 'Pon a qué hora empieza y a qué hora acaba.' },
      { el: gdQ('.h-add label', 'Plazas'), next: 1, usa: 1, t: 'Las plazas: cuántos caben en la clase. Si lo dejas vacío, no hay límite.' },
      { el: gdQ('.h-add label', 'Coach'), next: 1, usa: 1, t: 'El coach que la da normalmente. Si un día falta, lo cambias solo para ese día desde Box › «Día».' },
      { el: gdQ('.h-add .btn.pri'), tap: 1, next: 1, chk: function () { var a = BX.hfOk || 0; return function () { return (BX.hfOk || 0) > a; }; },
        t: 'Cuando lo tengas, pulsa «Añadir clase» y se crea de verdad. Si solo estabas mirando, pulsa «Siguiente».' }],
      '¡Listo! Así se crean las clases de tu box. Las ves en esta misma pantalla, en cada día de la semana.'],
    tipos: [[
      gdBox('Pulsa «Box». Ahí tienes todo lo de tu box.'),
      gdBx('Horario', 'Ahora pulsa «Horario».'),
      gdHz('tipos', 'Abre «Tipos de clase».'),
      { el: gdQ('.tc-card'), next: 1, t: 'Estos son los tipos de clase de tu box: arriba los tuyos y abajo los de Wodia, con cuántas clases tiene cada uno.' },
      { el: gdQ('.tc-card button', '+ Nuevo tipo de clase'), tap: 1, t: 'Pulsa «+ Nuevo tipo de clase».' },
      { el: gdQ('.tc-sh label', 'Nombre'), next: 1, usa: 1, t: 'Escribe el nombre: Open Box, Movilidad, Yoga…' },
      { el: gdQ('.tc-sh .tc-pal'), next: 1, usa: 1, t: 'Elige su color. Con «Otro color» puedes elegir el que quieras.' },
      { el: gdQ('.tc-sh .tc-prev'), next: 1, t: 'Aquí ves cómo quedará en el horario y en el calendario.' },
      { el: gdQ('.tc-sh .btn.pri'), tap: 1, next: 1, chk: function () { var a = BX.tcOk || 0; return function () { return (BX.tcOk || 0) > a; }; },
        t: 'Cuando lo tengas, pulsa «Crear» y se crea de verdad. Si solo estabas mirando, pulsa «Siguiente».' }],
      '¡Listo! Ya puedes elegirlo al añadir una clase. Y si un día una clase es distinta, en Box › «Día» le cambias el tipo solo ese día.'],
    reservas: [[
      gdBox(),
      gdBx('Horario', 'Pulsa «Horario».'),
      gdHz('reservas', 'Abre «Reservas».'),
      { el: gdQ('.rs-aj'), next: 1, usa: 1, t: 'Aquí eliges hasta cuántas horas antes de la clase se pueden borrar tus alumnos. Las reservas de cada semana se abren el domingo anterior a las 20:00.' },
      gdBx('Día', 'Ahora pulsa «Día».'),
      { el: gdQ('.bx-cls'), next: 1, t: 'En «Clases de este día» ves cuántas plazas quedan en cada clase. Con «Ver apuntados» ves quiénes van y la lista de espera.', falta: 'Este día no hay clases. Cámbialo con las flechas ‹ › y verás las plazas de cada clase.' }],
      '¡Listo! Si una clase se llena, los demás entran solos en la lista de espera.'],
    sedes: [[
      gdBox(),
      gdBx('Horario', 'Pulsa «Horario».'),
      gdHz('sedes', 'Abre «Sedes».'),
      { el: gdQ('.sede-c:not(.tel-c)'), next: 1, t: 'En «Sedes» tienes tus locales. Con «+ Añadir sede» creas otro, con su nombre y su dirección.' },
      { el: gdQ('.h-row .sede-tb'), next: 1, t: 'Este botón dice de qué sede es cada clase. Desde él la pasas a otra sede.', falta: 'Cuando tengas más de una sede, cada clase tendrá un botón para elegir la suya.' },
      gdBx('Día', 'Ahora pulsa «Día».'),
      { el: gdQ('#app main .sede-seg'), next: 1, t: 'Arriba eliges qué sede ver. Tus alumnos ven lo mismo y la app recuerda la suya.', falta: 'Con dos o más sedes, aquí arriba te sale un botón para cada una.' }],
      '¡Listo! El entreno del día es el mismo en todas las sedes. Si una clase hace otro, usa «Separar una clase».'],
    coach: [[
      gdBox(),
      gdBx('Horario', 'Pulsa «Horario».'),
      { el: gdQ('.h-row .cc-btn'), next: 1, t: 'Este es el coach fijo de la clase. Desde aquí lo cambias para todas las semanas.', falta: 'Cuando tengas clases, cada una tendrá aquí su coach fijo.' },
      gdBx('Día', 'Ahora pulsa «Día».'),
      { el: gdQ('.bx-cls .cc-line:not(.ct-line)'), tap: 1, t: 'Para cambiarlo solo este día, pulsa la línea del coach en la clase.', falta: 'Este día no hay clases. Cambia de día con las flechas ‹ › y pulsa la línea del coach de una clase.' },
      { el: gdQ('.sheet .cc-opts'), next: 1, usa: 1, t: 'Elige quién la da ese día. Con «Como en el horario» vuelve el coach fijo.', falta: 'Al pulsar la línea del coach, eliges quién la da ese día. Con «Como en el horario» vuelve el coach fijo.' }],
      '¡Listo! Cuando cambias el coach de un día, en la clase sale «Solo este día».'],
    entreno: [[
      gdBox(),
      gdBx('Día', 'Pulsa «Día».'),
      { el: gdQ('#app main .bx-day'), next: 1, usa: 1, t: 'Elige el día con las flechas ‹ ›.' },
      { el: gdQ('.bx-cls button', '+ Añadir entreno'), tap: 1, t: 'En la clase, pulsa «+ Añadir entreno».', falta: 'Este día no hay ninguna clase sin entreno. Cambia de día con las flechas ‹ › y vuelve a empezar.' },
      { el: gdQ('#app input.title'), next: 1, usa: 1, t: 'Ponle un título, por ejemplo «WOD lunes».' },
      { el: gdQ('#app .hrsg'), next: 1, usa: 1, t: 'Aquí van las clases que hacen este entreno. Con «+ Otra clase» añades más.' },
      { el: gdQ('#app .bt'), next: 1, usa: 1, t: 'Cada bloque tiene su tipo: Normal, Series × reps, AMRAP, EMOM, For Time, Tabata…' },
      { el: gdQ('#app .addex'), next: 1, t: 'Con «+ Ejercicio» los eliges de la biblioteca: más de 400, con su dibujo. Luego pones repeticiones, peso o % del 1RM.' },
      { el: gdQ('.savebar .btn', 'Guardar borrador'), tap: 1, next: 1, t: 'Si aún no lo quieres publicar, pulsa «Guardar borrador». Solo lo ven los coaches.' }],
      '¡Listo! Cuando esté terminado, publícalo: lo tienes en el tema «Publicar el entreno».'],
    publicar: [[
      gdBox(),
      gdBx('Día', 'Pulsa «Día».'),
      { el: gdQ('.bx-cls .dr-go'), tap: 1, t: 'Este entreno está en borrador. Púlsalo para abrirlo.', falta: 'Este día no tienes ningún borrador. Escribe uno con «+ Añadir entreno» (tema «Escribir el entreno»).' },
      { el: gdQ('.savebar .btn.pri'), tap: 1, next: 1, t: 'Pulsa «Publicar». Tus alumnos lo verán desde 24 horas antes de su clase.', falta: 'Dentro del borrador, abajo, tienes «Publicar». Tus alumnos lo verán desde 24 horas antes de su clase.' }],
      '¡Listo! Si luego lo cambias, tus alumnos verán los cambios cuando pulses «Publicar cambios».'],
    individual: [[
      gdBox(),
      gdBx('Individuales', 'Pulsa «Individuales».'),
      { el: gdQ('.ind-top .btn.pri'), tap: 1, t: 'Pulsa «Nuevo entreno individual».' },
      { el: gdQ('#app input.title'), next: 1, usa: 1, t: 'Ponle un título. Luego escribe los bloques y los ejercicios como en cualquier entreno.' },
      { el: gdQ('.savebar .btn.pri'), tap: 1, t: 'Cuando lo tengas, pulsa «Enviar a alumnos».' },
      { el: gdQ('.ind-send .ind-when'), next: 1, usa: 1, t: 'Elige si es para «Un día» o para «Cuando quiera».', falta: 'Elige si es para un día o para cuando quiera.' },
      { el: function () { var a = $('.ind-send .ind-al'); return a ? a.parentElement : null; }, next: 1, usa: 1, t: 'Marca a quién se lo mandas.', falta: 'Aquí marcarás a qué alumnos se lo mandas.' },
      { el: gdQ('.ind-send .btn.pri.wide'), tap: 1, next: 1, t: 'Pulsa este botón para enviarlo.' }],
      '¡Listo! En «Individuales» verás si lo han hecho y su resultado.'],
    resultados: [[
      gdBox(),
      gdBx('Día', 'Pulsa «Día».'),
      { el: gdQ('#app main .rk, #app main .rk-empty'), next: 1, t: 'Debajo de cada entreno publicado está el ranking del box, con RX y Escalado por separado.', falta: 'Este día no hay ningún entreno publicado. Cuando lo haya, debajo verás el ranking.' },
      gdMiem(),
      { el: gdQ('.bx-mems button', 'Progreso'), next: 1, t: 'Con «Progreso» ves cómo va cada alumno: asistencia, marcas y resultados.', falta: 'Cuando tengas alumnos, al lado de cada uno tendrás «Progreso».' }],
      '¡Listo! Cuantos más resultados apunten tus alumnos, más completo estará el ranking.'],
    ranking: [[
      gdBox('Pulsa «Box».'),
      gdBx('Ranking', 'Ahora pulsa «Ranking».'),
      { el: gdQ('#app main .rk-modo'), next: 1, usa: 1, t: 'Aquí eliges el ranking: «Puntos» (los resultados de los entrenos) o «Constancia» (clases, rachas y marcas nuevas).' },
      { el: gdQ('#app main .rk-per'), next: 1, usa: 1, t: 'Y aquí, si lo ves por semana, por mes o por temporada. Con las flechas de debajo ves las semanas o los meses anteriores.' },
      { el: gdQ('#app main .rk-fil'), next: 1, usa: 1, t: 'En «Puntos», RX y Escalado van por separado, y puedes verlo de mujeres, de hombres o de todos.', falta: 'Esto sale en «Puntos»: RX y Escalado por separado, y mujeres, hombres o todos.' },
      { el: gdQ('#app main .rk-main, #app main .rk-vacio'), next: 1, t: 'Los tres primeros, en el podio, y debajo el resto con sus puntos.' },
      { el: gdQ('#app main .rk-pie button'), next: 1, t: 'Con «¿Cómo se puntúa?» tú y tus alumnos veis las reglas.' }],
      '¡Listo! Tus alumnos ven su puesto en Mi box. Cuantos más resultados apunten y más vengan, más vivo estará el ranking.'],
    lista: [[
      gdNav('hoy', 'Pulsa «Hoy».'),
      { el: gdQ('.as-card .as-sds'), next: 1, usa: 1, salta: function () { return !$('.as-card .as-sds'); }, t: 'Tienes dos clases a la misma hora en sedes distintas. Toca la sede de la clase que quieras: se abre primero la tuya.' },
      { el: gdQ('.as-card'), next: 1, usa: 1, t: 'En «Asistencia» tienes las clases de hoy. Pasa de una a otra con ‹ ›.', falta: 'Hoy no tienes clases. Cuando las haya, aquí verás la asistencia de cada una.' },
      { el: gdQ('.as-card button, .bx-cls button', 'Pasar lista'), tap: 1, t: 'Pulsa «Pasar lista».', falta: '«Pasar lista» sale aquí desde una hora antes de cada clase. También lo tienes en Box › «Día», en cada clase.' },
      { el: gdQ('.ls-sheet .ls-list'), next: 1, usa: 1, t: 'Marca «✓ Vino» o «✗ No vino» en cada alumno.', falta: 'Aquí marcarás «✓ Vino» o «✗ No vino» en cada alumno.' },
      { el: gdQ('.ls-sheet button', '+ Añadir a alguien'), tap: 1, next: 1, t: 'Si vino alguien sin reservar, añádelo aquí.', falta: 'Si vino alguien sin reservar, también lo puedes añadir.' },
      { el: gdQ('.ls-sheet .btn.pri', 'Guardar lista'), tap: 1, next: 1, t: 'Pulsa «Guardar lista». Hasta que no la guardes, no cuenta.' }],
      '¡Listo! También puedes pasar lista desde Box › «Día», en cada clase.'],
    anuncios: [[
      gdBox(),
      gdBx('Anuncios', 'Pulsa «Anuncios».'),
      { el: gdQ('.an-new label', 'Título'), next: 1, usa: 1, t: 'Escribe el título del anuncio.' },
      { el: gdQ('.an-new .an-tam'), next: 1, usa: 1, t: 'Elige de qué tamaño se ve el título.' },
      { el: gdQ('.an-new label', 'Mensaje'), next: 1, usa: 1, t: 'Escribe el mensaje: lo que quieres contar a todo el box.' },
      { el: gdQ('.an-new .an-seg'), next: 1, usa: 1, t: 'Elige «Ahora» o «Programar» para que salga otro día a una hora.' },
      { el: gdQ('.an-new label', 'Se muestra hasta'), next: 1, usa: 1, t: 'Hasta este día les sale al abrir la app. Después sigue guardado en su campana.' },
      { el: gdQ('.an-new .an-btns'), tap: 1, next: 1, t: 'Pulsa «Publicar ahora». Si aún no lo quieres mandar, «Guardar en borradores».' }],
      '¡Listo! A quien tenga los avisos activados le llega también al móvil.'],
    chat: [[
      { el: gdQ('.chat-b'), tap: 1, t: 'Pulsa el bocadillo de arriba: ahí están tus mensajes.' },
      { el: gdQ('#app main button', '+ Escribir a un alumno'), next: 1, t: 'Con «+ Escribir a un alumno» empiezas una conversación. Las que esperan respuesta salen las primeras.' },
      { el: gdQ('.bell'), next: 1, t: 'Y la campana te avisa de lo que tienes pendiente: solicitudes, mensajes y avisos.' }],
      '¡Listo! Tus alumnos también te pueden escribir desde su app.'],
    seguimiento: [[
      gdBox(),
      gdBx('Día', 'Pulsa «Día».'),
      { el: gdQ('#app main .in-card'), next: 1, t: 'Esta tarjeta te dice quién lleva más de 2 semanas sin venir. Desde ella los ves y les puedes escribir.', falta: 'Ahora nadie lleva más de 2 semanas sin venir. Cuando pase, te saldrá aquí arriba una tarjeta.' },
      gdMiem(),
      { el: gdQ('.bx-mems button', 'Progreso'), tap: 1, t: 'Pulsa «Progreso» al lado de un alumno.', falta: 'Cuando tengas alumnos, al lado de cada uno tendrás «Progreso».' },
      { el: gdQ('#app main .pg-hn'), next: 1, t: 'Aquí ves su asistencia, sus marcas, sus resultados y los WOD que ha repetido.', falta: 'En «Progreso» verás su asistencia, sus marcas, sus resultados y los WOD que ha repetido.' }],
      '¡Listo! Los lunes te mandamos además un aviso con quién lleva tiempo sin venir.'],
    salir: [[
      gdBox(),
      gdMiem(),
      { el: gdQ('.bx-mems button.danger', 'Quitar'), next: 1, t: 'Con «Quitar» sacas a un alumno del box. Antes te pregunta si estás seguro.', falta: 'Cuando tengas alumnos, al lado de cada uno tendrás «Quitar».' },
      gdBx('Tarifas', 'Ahora pulsa «Tarifas».'),
      { el: gdCard('.tf-c', 'Antiguos alumnos'), next: 1, t: 'En «Antiguos alumnos» se guardan los pagos de quien se va. Si vuelve, recupera su historial.', falta: 'Cuando quites a alguien que tenía pagos, saldrá aquí, en «Antiguos alumnos».' }],
      '¡Listo! Si un alumno borra su cuenta de Wodia, sus pagos se borran con ella.'],
    tarifas: [[
      gdBox(),
      gdBx('Tarifas', 'Pulsa «Tarifas».'),
      { el: gdQ('.tf-hd .btn.pri'), tap: 1, t: 'Pulsa «+ Nueva tarifa».' },
      { el: gdQ('.tf-ed label', 'Nombre'), next: 1, usa: 1, t: 'Ponle un nombre, por ejemplo «Solo mañanas».' },
      { el: gdQ('.tf-ed label', 'Precio'), next: 1, usa: 1, t: 'Y el precio al mes.' },
      { el: gdQ('.tf-ed .tf-days:not(.tf-sds)'), next: 1, usa: 1, t: 'Marca qué días incluye.' },
      { el: gdQ('.tf-ed .tf-frs'), next: 1, usa: 1, t: 'Si es solo para unas horas, añade la franja.' },
      { el: gdQ('.tf-ed .tf-lim'), next: 1, usa: 1, t: 'Y cuántas clases puede hacer por semana o por mes. Si lo dejas vacío, no hay límite.' },
      { el: gdQ('.tf-ed .bar .btn.pri'), tap: 1, next: 1, t: 'Pulsa «Guardar».' }],
      '¡Listo! Ahora asígnasela a tus alumnos: lo tienes en el tema «Cobros y pagos».'],
    pagos: [[
      gdBox(),
      gdBx('Tarifas', 'Pulsa «Tarifas».'),
      { el: gdQ('.tf-sum'), next: 1, t: 'Aquí ves cuántos están al día, pendientes, bloqueados o sin tarifa.', falta: 'Cuando tengas alumnos, aquí verás cuántos están al día, pendientes o bloqueados.' },
      { el: gdQ('.tf-q'), next: 1, usa: 1, t: 'Para encontrar a alguien, escribe su nombre.', falta: 'Cuando tengas alumnos, aquí podrás buscarlos por su nombre.' },
      { el: gdQ('.tf-row .tf-acts'), next: 1, t: '«Tarifa» le pone la tarifa y su fecha de pago. Cuando te pague, pulsa «Pagado». Con «Historial» ves todos sus pagos.', falta: 'Al lado de cada alumno tendrás «Tarifa», para ponerle la tarifa y su fecha de pago; «Pagado», para cuando te pague, e «Historial», con todos sus pagos.' }],
      '¡Listo! El día del pago al alumno le sale un aviso y tiene 7 días. Si no paga, no puede reservar hasta que pulses «Pagado».'],
    tele: [[
      gdNav('diario', 'Pulsa «Mi diario».'),
      { el: gdQ('.tvbtn'), next: 1, t: 'En la tele, pulsa «Usar este dispositivo como pantalla (TV)». Hazlo en la tele, no en tu móvil.' },
      gdBox(),
      gdBx('Horario', 'Pulsa «Horario».'),
      gdHz('teles', 'Abre «Teles».'),
      { el: gdQ('.tel-c'), next: 1, t: 'Aquí tienes tus teles con nombre: puedes cambiárselo o quitarlas.', falta: 'Cuando pongas nombre a tus teles, aquí podrás cambiárselo o quitarlas.' }],
      '¡Listo! Cuando la tele esté en «Modo pantalla», mándale el entreno con «Proyectar».'],
    proyectar: [[
      gdNav('hoy', 'Pulsa «Hoy». Ahí tienes el entreno del día.'),
      { el: gdQ('#app main button', 'Proyectar'), tap: 1, t: 'Pulsa «Proyectar» para mandar el entreno a la tele.', falta: 'Hoy no tienes ningún entreno para proyectar. Pulsa «Siguiente» para ver el resto de pasos.' },
      { el: gdQ('.sheet .pj-parts'), next: 1, usa: 1, t: 'Elige qué mandar: todo el entreno o solo una parte, como el calentamiento.', falta: 'Aquí eliges qué mandar: todo el entreno o solo una parte.' },
      { el: gdQ('.sheet .pj-clks'), next: 1, usa: 1, t: '¿Quieres el reloj del WOD en grande? Elige aquí su bloque y lo manejas desde tu móvil.', falta: 'Si el entreno tiene un AMRAP, un EMOM o un For Time, aquí puedes mandar su reloj a la tele.' },
      { el: gdQ('.sheet .pj-opts'), tap: 1, next: 1, t: 'Y elige dónde: en esta pantalla, en la tele del box, en las de una sede o en una tele concreta. Al tocarlo, se manda.' }],
      '¡Listo! Arriba te sale una barra con dónde se está viendo. Para quitarlo, pulsa «Dejar de proyectar».'],
    reloj: [[
      gdNav('hoy', 'Pulsa «Hoy».'),
      { el: gdQ('#app main button', 'Proyectar'), tap: 1, t: 'Pulsa «Proyectar».', falta: 'Hoy no tienes ningún entreno. Pulsa «Siguiente» para ver el resto de pasos.' },
      { el: gdQ('.sheet .pj-clks'), next: 1, usa: 1, t: 'En «Reloj», elige el bloque del WOD.', falta: 'Si el entreno tiene un AMRAP, un EMOM o un For Time, aquí eliges su reloj.' },
      { el: gdQ('.sheet .pj-opts'), tap: 1, next: 1, t: 'Elige la tele. En tu móvil se abre el cronómetro: pulsa «Empezar» y la tele arranca a la vez, después de 10 segundos de cuenta atrás.' }],
      '¡Listo! Si cierras el cronómetro, en la barra de arriba tienes «Mando» para volver a él y «Parar» para quitar el reloj.'],
    conectar: [[
      gdNav('hoy', 'Pulsa «Hoy».'),
      { el: gdQ('#app main button', 'Proyectar'), tap: 1, t: 'Pulsa «Proyectar».', falta: 'Hoy no tienes ningún entreno. Pulsa «Siguiente» para ver el resto.' },
      { el: gdQ('.sheet .pj-opt', 'En una ventana aparte'), next: 1, t: 'Si tienes un ordenador con cable a la tele, elige «En una ventana aparte»: pasa esa ventana a la tele y pulsa «Pantalla completa».', falta: 'En el ordenador, aquí te sale «En una ventana aparte»: es para el ordenador conectado a la tele con un cable HDMI.' }],
      'Si conectas el móvil con un cable o duplicas la pantalla, en la tele sale todo el móvil. Y por Bluetooth no se puede mandar la imagen.'],
    diario: [[
      gdNav('diario', 'Pulsa «Mi diario»: tus propios entrenos.'),
      { el: gdQ('#app main .btn.pri', '+ Nueva sesión'), next: 1, t: 'Con «+ Nueva sesión» apuntas un entreno tuyo. Tus alumnos no lo ven.' },
      gdNav('ex', 'Ahora pulsa «Ejercicios».'),
      { el: gdQ('#app main .search'), next: 1, usa: 1, t: 'Busca cualquier ejercicio. Al tocarlo ves su dibujo, cómo se hace y qué músculos trabaja.' },
      { el: gdQ('#app main .lc-star'), next: 1, t: 'Toca la ☆ de los que más uses: te saldrán los primeros al escribir un entreno.', tap: 1 },
      gdNav('rm', 'Y en «Marcas» apuntas tus récords. Púlsalo.')],
      '¡Listo! Los ejercicios en los que se aguanta una postura salen quietos: pulsa «Cómo se llega» para ver el camino.'],
    movil: [[
      { el: gdQ('.av-btn'), tap: 1, t: 'Pulsa tu foto, arriba a la derecha.' },
      { el: gdQ('.pf-avisos .pf-fh'), tap: 1, salta: function () { var c = $('.pf-avisos'); return !!(c && c.classList.contains('open')); }, t: 'Abre «Avisos».' },
      { el: gdQ('.pf-avisos'), next: 1, usa: 1, t: 'Actívalos para que te lleguen al móvil las solicitudes, los mensajes y los recordatorios. En iPhone, antes añade Wodia a la pantalla de inicio.' }],
      '¡Listo! Para instalar Wodia: en iPhone, Compartir › «Añadir a pantalla de inicio»; en Android, menú ⋮ › «Instalar aplicación».']
  };
  GUIA.forEach(function (c) { var v = GUIA_VIVO[c.id]; if (v) { c.vivo = v[0]; c.vivoFin = v[1]; } });
  function guList() { return GUIA.filter(function (c) { return !c.on || c.on(); }); }
  function openGuia(cap) { if (S.view !== 'guia') GU.ret = S.view; GU.cap = cap || null; GU.volver = null; GU.q = ''; S.view = 'guia'; render(); scrTo(0); }
  function guBack() { S.view = GU.ret && GU.ret !== 'guia' ? GU.ret : 'perfil'; GU.cap = null; render(); scrTo(0); }
  function viewGuia() {
    var L = guList(), c = null;
    L.forEach(function (x) { if (x.id === GU.cap) c = x; });
    return c ? viewGuiaCap(c, L) : viewGuiaIdx(L);
  }
  function viewGuiaIdx(L) {
    var wrap = h('div', { class: 'bx gu' }), seen = guVistos(), n = L.filter(function (x) { return seen.indexOf(x.id) >= 0; }).length;
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Guía del box' }),
      h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: guBack })]));
    wrap.appendChild(h('div', { class: 'card gu-intro' }, [
      h('span', { class: 'gu-ib', 'aria-hidden': 'true', html: ICON.guia }),
      h('div', { class: 'gu-it' }, [h('b', { text: 'Todo lo que puedes hacer en tu box, paso a paso' }),
        h('p', { class: 'muted small', text: 'Toca un tema para ver para qué sirve y cómo se hace. Con «▶ Guíame en directo» la app te lleva y te va señalando cada botón de verdad.' }),
        h('div', { class: 'gu-prog' }, [h('span', { class: 'gu-bar', role: 'img', 'aria-label': 'Has visto ' + n + ' de ' + L.length + ' temas' }, h('i', { style: 'width:' + Math.round(n * 100 / L.length) + '%' })),
          h('span', { class: 'muted small', text: n ? 'Has visto ' + n + ' de ' + L.length : L.length + ' temas' })])])]));
    var q = h('input', { class: 'i gu-q', type: 'search', placeholder: 'Busca qué quieres hacer', 'aria-label': 'Buscar en la guía', autocomplete: 'off', value: GU.q || '' });
    var listEl = h('div', { class: 'gu-list' }), none = h('p', { class: 'muted faq-none', hidden: 'hidden' });
    function row(x) {
      var ok = seen.indexOf(x.id) >= 0;
      return h('button', { class: 'gu-row', type: 'button', onclick: function () { GU.cap = x.id; render(); scrTo(0); } }, [
        h('span', { class: 'gu-ri', 'aria-hidden': 'true', html: ICON[x.ico] || ICON.guia }),
        h('span', { class: 'gu-rt' }, [h('b', { text: x.t }), h('span', { class: 'muted small', text: x.sub })]),
        ok ? h('span', { class: 'gu-ok', role: 'img', 'aria-label': 'Visto', text: '✓' }) : null,
        h('span', { class: 'cp-go', 'aria-hidden': 'true', text: '›' })]);
    }
    function paint() {
      var t = norm(q.value); GU.q = q.value;
      listEl.textContent = '';
      var hits = L.filter(function (x) { return !t || norm([x.t, x.sub, x.para].concat(x.pasos, x.trucos || []).join(' ')).indexOf(t) >= 0; });
      // primero los que lo llevan en el título
      if (t) hits = hits.filter(function (x) { return norm(x.t + ' ' + x.sub).indexOf(t) >= 0; }).concat(hits.filter(function (x) { return norm(x.t + ' ' + x.sub).indexOf(t) < 0; }));
      if (t) { if (hits.length) listEl.appendChild(h('div', { class: 'card gu-card' }, hits.map(row))); }
      else GUIA_G.forEach(function (g, i) {
        var gs = hits.filter(function (x) { return x.g === i; });
        if (!gs.length) return;
        listEl.appendChild(h('div', { class: 'gu-grp' }, [h('h3', { class: 'bx-h3 faq-g', text: g }), h('div', { class: 'card gu-card' }, gs.map(row))]));
      });
      none.hidden = !!hits.length;
      none.textContent = hits.length ? '' : 'No hay ningún tema con «' + q.value.trim() + '». Mira en las preguntas frecuentes o escríbenos tu duda.';
    }
    q.addEventListener('input', paint);
    wrap.appendChild(q); wrap.appendChild(none); wrap.appendChild(listEl);
    wrap.appendChild(h('div', { class: 'bar', style: 'margin-top:16px' }, [
      h('button', { class: 'btn', type: 'button', text: 'Ver el tutorial corto', onclick: function () { openTutorial(tutRole() || 'coach'); } }),
      h('button', { class: 'btn', type: 'button', text: 'Preguntas frecuentes', onclick: goFaq })]));
    paint();
    return wrap;
  }
  function viewGuiaCap(c, L) {
    guVisto(c.id);
    var i = L.indexOf(c), prev = L[i - 1], next = L[i + 1];
    function goCap(x) { return function () { GU.cap = x.id; render(); scrTo(0); }; }
    var wrap = h('div', { class: 'bx gu gu-cap' });
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [
      h('button', { class: 'btn sm', type: 'button', text: '‹ Todos los temas', onclick: function () { GU.cap = null; render(); scrTo(0); } }),
      h('span', { class: 'muted small', text: GUIA_G[c.g] + ' · ' + (i + 1) + ' de ' + L.length })]));
    wrap.appendChild(h('div', { class: 'gu-hd' }, [h('span', { class: 'gu-hi', 'aria-hidden': 'true', html: ICON[c.ico] || ICON.guia }),
      h('div', null, [h('h2', { class: 'h', style: 'margin:0', text: c.t }), h('p', { class: 'muted', style: 'margin:2px 0 0', text: c.sub })])]));
    wrap.appendChild(h('div', { class: 'card gu-para' }, [h('div', { class: 'rk-h', text: 'Para qué sirve' }), h('p', { text: c.para })]));
    wrap.appendChild(h('div', { class: 'card' }, [h('div', { class: 'rk-h', text: 'Paso a paso' }),
      h('ol', { class: 'gu-pasos' }, c.pasos.map(function (p) { return h('li', { text: p }); }))]));
    if (c.trucos && c.trucos.length) wrap.appendChild(h('div', { class: 'card gu-tips' }, [h('div', { class: 'rk-h', text: 'Trucos' }),
      h('ul', null, c.trucos.map(function (p) { return h('li', { text: p }); }))]));
    if (c.vivo) wrap.appendChild(h('button', { class: 'card gu-vivo', type: 'button', onclick: function () { gdStart(c); } }, [
      h('span', { class: 'gu-vp', 'aria-hidden': 'true', text: '▶' }),
      h('span', { class: 'gu-rt' }, [h('b', { text: 'Guíame en directo' }), h('span', { class: 'muted small', text: 'La app te lleva y te enseña cada botón de verdad, paso a paso.' })])]));
    if (c.ir && c.ir.length) wrap.appendChild(h('div', { class: 'bar gu-ir' }, c.ir.map(function (b, k) {
      return h('button', { class: 'btn' + (k || c.vivo ? '' : ' pri'), type: 'button', text: (k ? '' : 'Ir ahí: ') + b[0] + '\u00a0›', onclick: function () { GU.volver = c.id; b[1](); } });
    })));
    wrap.appendChild(h('div', { class: 'gu-nav' }, [
      prev ? h('button', { class: 'btn ghost', type: 'button', onclick: goCap(prev) }, [h('span', { class: 'muted small', text: 'Anterior' }), h('b', { text: '‹\u00a0' + prev.t })]) : h('span'),
      next ? h('button', { class: 'btn ghost gu-next', type: 'button', onclick: goCap(next) }, [h('span', { class: 'muted small', text: 'Siguiente' }), h('b', { text: next.t + '\u00a0›' })]) : null]));
    return wrap;
  }
  /* ---------- Guía en directo: la app resalta el botón de verdad, lo explica en un bocadillo y sigue cuando lo pulsas ---------- */
  var GD = null;
  // busca un elemento visible por su selector y, si se pide, por cómo empieza su texto
  function gdQ(sel, txt) {
    return function () {
      var L = document.querySelectorAll(sel);
      for (var i = 0; i < L.length; i++) {
        var e = L[i], r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (txt && (e.textContent || '').replace(/\s+/g, ' ').trim().indexOf(txt) !== 0) continue;
        return e;
      }
      return null;
    };
  }
  function gdStart(c) {
    gdStop(true);
    var root = h('div', { class: 'gd', role: 'dialog', 'aria-label': 'Guía en directo: ' + c.t });
    var bl = ['t', 'l', 'r', 'b'].map(function (k) { return h('div', { class: 'gd-bl gd-' + k }); });
    var ring = h('div', { class: 'gd-ring', 'aria-hidden': 'true' }), tapa = h('div', { class: 'gd-tapa', 'aria-hidden': 'true' });
    var num = h('span', { class: 'gd-n' }), tx = h('p', { class: 'gd-tx', 'aria-live': 'polite' }), tip = h('p', { class: 'gd-tip muted small' });
    var nx = h('button', { class: 'btn sm pri', type: 'button', text: 'Siguiente ›' }), sal = h('button', { class: 'btn sm ghost', type: 'button', text: 'Salir' });
    var at = h('button', { class: 'btn sm gd-at', type: 'button', text: '‹ Atrás' });
    var bub = h('div', { class: 'gd-bub' }, [h('div', { class: 'gd-top' }, [h('span', { class: 'gd-ic', 'aria-hidden': 'true', html: ICON.guia }), h('b', { text: c.t }), num]), tx, tip, h('div', { class: 'gd-bar' }, [sal, h('span', { class: 'gd-sp' }), at, nx])]);
    bl.forEach(function (x) { root.appendChild(x); }); root.appendChild(ring); root.appendChild(tapa); root.appendChild(bub);
    document.body.appendChild(root); document.body.classList.add('gd-on');
    GD = { c: c, i: -1, root: root, bl: bl, ring: ring, tapa: tapa, bub: bub, num: num, tx: tx, tip: tip, nx: nx, at: at, el: null, raf: 0, wait: 0, fin: false, hist: [], falta: {} };
    sal.onclick = function () { gdStop(); };
    at.onclick = function () { gdBack(); };
    tapa.onclick = function () { GD.tip.hidden = false; GD.tip.textContent = 'En este paso solo te lo enseñamos, no hace falta pulsarlo. Pulsa «Siguiente» para seguir.'; };
    nx.onclick = function () { if (GD.fin) { gdStop(); openGuia(c.id); } else gdGo(GD.i + 1); };
    // un toque en el botón resaltado: la app hace lo suyo y luego pasamos al siguiente paso
    GD.onClick = function (ev) {
      var st = GD && GD.c.vivo[GD.i];
      if (!st || !st.tap || !GD.el || !GD.el.contains(ev.target)) return;
      var i = GD.i, ok = st.chk ? st.chk() : null, t0 = Date.now();
      if (!ok) { setTimeout(function () { if (GD && GD.i === i) gdGo(i + 1); }, st.tras || 450); return; }
      // si el paso crea algo de verdad, espera a que esté hecho (si sale un aviso, se queda en el paso para corregirlo)
      (function mira() {
        if (!GD || GD.i !== i) return;
        if (ok()) { setTimeout(function () { if (GD && GD.i === i) gdGo(i + 1); }, 500); return; }
        if (Date.now() - t0 > 1800) { GD.tip.hidden = false; GD.tip.textContent = 'Todavía no se ha hecho: mira el aviso de arriba, corrígelo y vuelve a pulsar.'; }
        if (Date.now() - t0 < 8000) setTimeout(mira, 200);
      })();
    };
    GD.onKey = function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); ev.preventDefault(); gdStop(); } };
    document.addEventListener('click', GD.onClick, true);
    document.addEventListener('keydown', GD.onKey, true);
    gdGo(0);
    (function loop() { if (!GD) return; gdPaint(); GD.raf = requestAnimationFrame(loop); })();
  }
  // centra el botón moviendo solo hacia arriba o abajo la parte de la pantalla que tiene scroll (sin mover nada de lado)
  function gdScroll(e) {
    var did = false;
    for (var p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      var cs = getComputedStyle(p), pr, r;
      // tiras que se mueven de lado (como las pestañas de Box): que el botón quede a la vista
      if (/(auto|scroll)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 2) {
        pr = p.getBoundingClientRect(); r = e.getBoundingClientRect();
        var left = p.scrollLeft + (r.left - pr.left) - Math.max(0, (p.clientWidth - r.width) / 2);
        p.scrollLeft = Math.max(0, left);
      }
      if (did || !/(auto|scroll)/.test(cs.overflowY) || p.scrollHeight <= p.clientHeight + 2) continue;
      pr = p.getBoundingClientRect(); r = e.getBoundingClientRect();
      var top = p.scrollTop + (r.top - pr.top) - Math.max(0, (p.clientHeight - r.height) / 2);
      try { p.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); } catch (x) { p.scrollTop = Math.max(0, top); }
      if (p.scrollLeft && !/(auto|scroll)/.test(cs.overflowX)) p.scrollLeft = 0;
      did = true;
    }
  }
  function gdStop(quiet) {
    if (!GD) return;
    cancelAnimationFrame(GD.raf); clearInterval(GD.wait);
    document.removeEventListener('click', GD.onClick, true);
    document.removeEventListener('keydown', GD.onKey, true);
    if (GD.root.parentNode) GD.root.parentNode.removeChild(GD.root);
    document.body.classList.remove('gd-on');
    GD = null;
  }
  function gdGo(i, atras) {
    var c = GD.c, L = c.vivo;
    if (!atras) while (i < L.length && L[i].salta && L[i].salta()) i++;
    if (!atras && GD.i >= 0 && GD.i !== i) GD.hist.push(GD.i);
    clearInterval(GD.wait); GD.el = null; GD.i = i;
    gdAtras();
    if (i >= L.length) {
      GD.fin = true; GD.num.textContent = '';
      GD.tx.textContent = c.vivoFin || '¡Hecho! Ya sabes hacerlo. Cuando quieras, vuelve a la guía para repasar los pasos.';
      GD.tip.hidden = true; GD.nx.hidden = false; GD.nx.textContent = 'Volver a la guía';
      return;
    }
    var st = L[i];
    GD.fin = false;
    GD.num.textContent = (i + 1) + ' de ' + L.length;
    GD.tx.textContent = st.t;
    GD.tip.hidden = true;
    GD.nx.textContent = 'Siguiente ›';
    GD.nx.hidden = !!st.tap && !st.next;
    // espera a que el botón esté en pantalla (la app puede tardar un poco en pintarlo)
    var t0 = Date.now();
    function look() {
      var e = st.el();
      if (e) {
        clearInterval(GD.wait); GD.el = e; gdScroll(e); gdAtras();
        if (st.tap && !st.next) { GD.tip.hidden = false; GD.tip.textContent = 'Pulsa en lo que está resaltado.'; }
        return;
      }
      if (Date.now() - t0 > (atras && GD.falta[i] ? 0 : 1800)) {
        // no está en pantalla (por ejemplo, hoy no hay clases): se explica igual y se sigue con «Siguiente»
        clearInterval(GD.wait); GD.falta[i] = true;
        if (st.falta) { GD.tx.textContent = st.falta; GD.tip.hidden = true; }
        else { GD.tip.hidden = false; GD.tip.textContent = 'Ahora mismo no lo encuentro en tu pantalla. Pulsa «Siguiente» para seguir.'; }
        GD.nx.hidden = false;
      }
    }
    GD.wait = setInterval(look, 120); look();
  }
  // «Atrás»: vuelve al paso anterior si se puede ver desde aquí (si para llegar aquí se abrió una ventana, se cierra)
  function gdPrevOk() {
    if (!GD.hist.length) return false;
    var j = GD.hist[GD.hist.length - 1];
    return !!GD.falta[j] || !!GD.c.vivo[j].el();
  }
  function gdAtras() { GD.at.hidden = !gdPrevOk(); }
  function gdBack() {
    if (!gdPrevOk()) { gdAtras(); return; }
    var j = GD.hist.pop(), e = GD.c.vivo[j].el(), m = $('.modal');
    if (m && (!e || !m.contains(e))) closeModal();
    gdGo(j, true);
  }
  // coloca el oscurecido, el marco y el bocadillo alrededor del botón (cada fotograma: sigue al botón si la pantalla se mueve)
  function gdPaint() {
    var W = window.innerWidth, H = window.innerHeight, e = GD.el, r = null;
    if (e && !e.isConnected) { var st = GD.c.vivo[GD.i]; e = GD.el = st ? st.el() : null; }
    if (e) { var b = e.getBoundingClientRect(); if (b.width && b.height) r = { x: b.left - 6, y: b.top - 6, w: b.width + 12, h: b.height + 12 }; }
    var bl = GD.bl;
    if (!r) {
      bl[0].style.cssText = 'left:0;top:0;width:' + W + 'px;height:' + H + 'px';
      bl[1].style.cssText = bl[2].style.cssText = bl[3].style.cssText = 'display:none';
      GD.ring.style.display = 'none';
    } else {
      var x0 = Math.max(0, r.x), y0 = Math.max(0, r.y), x1 = Math.min(W, r.x + r.w), y1 = Math.min(H, r.y + r.h);
      bl[0].style.cssText = 'left:0;top:0;width:' + W + 'px;height:' + y0 + 'px';
      bl[3].style.cssText = 'left:0;top:' + y1 + 'px;width:' + W + 'px;height:' + Math.max(0, H - y1) + 'px';
      bl[1].style.cssText = 'left:0;top:' + y0 + 'px;width:' + x0 + 'px;height:' + Math.max(0, y1 - y0) + 'px';
      bl[2].style.cssText = 'left:' + x1 + 'px;top:' + y0 + 'px;width:' + Math.max(0, W - x1) + 'px;height:' + Math.max(0, y1 - y0) + 'px';
      GD.ring.style.cssText = 'display:block;left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px';
    }
    var stp = GD.c.vivo[GD.i], libre = stp && (stp.tap || stp.usa);
    GD.tapa.style.cssText = r && !libre ? 'display:block;left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px' : 'display:none';
    var bb = GD.bub, bw = Math.min(360, W - 24), bh = bb.offsetHeight;
    bb.style.width = bw + 'px';
    var left, top, arrow = '';
    if (!r) { left = (W - bw) / 2; top = (H - bh) / 2; }
    else {
      left = Math.max(12, Math.min(W - bw - 12, r.x + r.w / 2 - bw / 2));
      if (r.y + r.h + 14 + bh < H - 8) { top = r.y + r.h + 14; arrow = 'up'; }
      else if (r.y - 14 - bh > 8) { top = r.y - 14 - bh; arrow = 'down'; }
      else { top = Math.max(8, H - bh - 12); }
      bb.style.setProperty('--ax', Math.max(18, Math.min(bw - 18, r.x + r.w / 2 - left)) + 'px');
    }
    bb.style.left = left + 'px'; bb.style.top = top + 'px';
    bb.setAttribute('data-arrow', arrow);
  }
  // Barra para volver al tema después de pulsar «Ir ahí»
  function guVolverBar() {
    var c = null; GUIA.forEach(function (x) { if (x.id === GU.volver) c = x; });
    if (!c) { GU.volver = null; return null; }
    return h('div', { class: 'gu-vol', role: 'region', 'aria-label': 'Guía del box' }, [
      h('span', { class: 'gu-vi', 'aria-hidden': 'true', html: ICON.guia }),
      h('span', { class: 'gu-vt' }, [h('span', { class: 'muted small', text: 'Guía del box' }), h('b', { text: c.t })]),
      h('button', { class: 'btn sm pri', type: 'button', text: '‹ Ver los pasos', onclick: function () { var id = GU.volver; GU.volver = null; S.view = 'guia'; GU.cap = id; render(); scrTo(0); } }),
      h('button', { class: 'gu-vx', type: 'button', 'aria-label': 'Cerrar la barra de la guía', text: '✕', onclick: function () { GU.volver = null; render(); } })]);
  }
  /* ---------- Preguntas frecuentes (desde Mi perfil) y dudas que llegan al administrador ---------- */
  // r: a quién le sale (alumno, coach, libre); sin r, a todos
  function faqA(x) { return typeof x.a === 'function' ? x.a() : x.a; }
  var FAQ = [
    { g: 'Wodia Plus', r: ['libre'], on: plOn, q: '¿Qué es Wodia Plus?', a: function () { return 'Con Wodia Plus se guarda todo tu historial de entrenos, sin límite. Sin Plus ves los entrenos de los últimos 7 días: los de hace más de una semana quedan bloqueados y a los 30 días se borran. Antes te avisamos en Mi diario y por correo.' + (PL.precio || PL.anual ? ' Cuesta ' + plPrecios(false) + '.' : ''); } },
    { g: 'Wodia Plus', r: ['libre'], on: plOn, q: '¿Por qué no veo mis entrenos antiguos?', a: 'Porque son de hace más de una semana y están bloqueados. Con Wodia Plus los vuelves a ver todos. Si entrenas en un box que usa Wodia, únete a él en Box y lo tienes incluido.' },
    { g: 'Wodia Plus', r: ['libre'], on: plOn, q: '¿Puedo guardar mis entrenos antes de que se borren?', a: 'Sí: en Mi perfil, en «Copia de seguridad», pulsa «Descargar copia» y te llevas todos tus entrenos, también los bloqueados.' },
    { g: 'Wodia Plus', r: ['alumno', 'coach'], on: plOn, q: '¿Se borran mis entrenos?', a: 'No. Tu box usa Wodia, así que tienes Wodia Plus incluido y se guarda todo tu historial.' },
    { g: 'Clases y reservas', r: ['alumno'], q: '¿Cómo me apunto a una clase?', a: 'En Hoy o en Calendario, busca la clase y pulsa «Reservar plaza». Te saldrá arriba como «Tu próxima clase».' },
    { g: 'Clases y reservas', r: ['alumno'], q: 'La clase está llena, ¿qué hago?', a: 'Pulsa «Apuntarme a la lista de espera». Si alguien se borra, la plaza pasa a ti automáticamente y te avisamos.' },
    { g: 'Clases y reservas', r: ['alumno'], q: '¿Cómo me borro de una clase?', a: 'Toca la clase y pulsa «Borrarme». Tu box decide hasta cuántas horas antes se puede; si ya no te deja, habla con tu coach.' },
    { g: 'Clases y reservas', r: ['alumno'], q: '¿Me podéis recordar mis clases?', a: 'Sí. En Mi perfil, en «Avisos», elige con cuánto tiempo antes quieres el recordatorio.' },
    { g: 'Clases y reservas', r: ['alumno'], q: '¿Mis compañeros ven a qué clases voy?', a: 'Sí, en «Ver quién va». Si prefieres que no vean tu nombre, en Mi perfil, en «Privacidad», elige «No»: saldrás como «Un compañero». Tu plaza cuenta igual y tus coaches siempre ven quién va.' },
    { g: 'Clases y reservas', r: ['alumno'], on: function () { return !!tfMine(); }, q: '¿Por qué no puedo reservar una clase?', a: function () { return 'Si en vez de «Reservar» te sale «No entra en tu tarifa», «Fuera de tu horario»' + (sedesOn() ? ', «Otra sede»' : '') + ' o «Ya tienes tus clases», es que tu tarifa no la incluye: tócalo para ver por qué. Si pone «Cuota sin pagar», paga en tu box y, cuando tu coach lo marque, podrás reservar. Si pone «Bono gastado» o «Bono caducado», paga otro bono en tu box y, cuando tu coach lo cargue, podrás reservar.'; } },
    { g: 'Clases y reservas', r: ['alumno'], on: function () { return sedesOn(); }, q: '¿Cómo veo las clases de mi sede?', a: 'Arriba de las clases tienes un botón para cada sede: toca la tuya y la app la recuerda. En «Todas» salen las de todas las sedes, cada una con su color. La dirección de cada sede está en Mi box.' },
    { g: 'Clases y reservas', r: ['alumno'], on: function () { return !!tfMine(); }, q: '¿Dónde veo mi tarifa y cuándo pago?', a: 'En tu perfil (toca tu foto, arriba a la derecha), en «Mi tarifa»: lo que incluye, lo que llevas reservado y tu próximo pago. Cuando vence, te sale un aviso y tienes 7 días para pagar en tu box. Si tienes un bono, ahí ves cuántas clases te quedan.' },
    { g: 'Entrenos y resultados', r: ['alumno'], q: '¿Dónde veo el entreno de mañana?', a: 'En Hoy, toca el día en la tira de arriba, o entra en Calendario. Si pone que no está publicado, tu coach todavía no lo ha subido.' },
    { g: 'Entrenos y resultados', r: ['alumno'], q: '¿Cómo apunto mi resultado?', a: 'Abre el entreno del día, rellena tu resultado en el WOD y pulsa «Guardar resultado». Tu coach lo ve y sales en el ranking del box.' },
    { g: 'Entrenos y resultados', r: ['alumno'], q: '¿Cómo funciona el ranking del box?', a: 'En Mi box ves tu puesto y, con «Ver el ranking», el ranking entero. Hay dos. Puntos: cada entreno te da hasta 100 según tu puesto y cuántos lo habéis hecho (RX y Escalado, y chicas y chicos, van por separado). Constancia: 1 punto por clase (como mucho 5 por semana), +2 por cada semana de racha y +3 por cada marca personal nueva. Puedes verlo por semana, mes o temporada. En «¿Cómo se puntúa?» tienes las reglas.' },
    { g: 'Entrenos y resultados', r: ['alumno'], q: '¿Por qué no salgo en el ranking de puntos?', a: 'Tienes que apuntar tu resultado en el entreno del box, en sus casillas. Si lo hiciste en Escalado, sales en el ranking de Escalado.' },
    { g: 'Entrenos y resultados', r: ['alumno'], q: '¿Los demás ven mis marcas en el ranking?', a: 'No. En el ranking de constancia solo cuenta cuántas marcas personales nuevas has apuntado, no cuáles ni el peso. Si no quieres salir en el ranking de constancia de tus compañeros, en Mi perfil, en «Privacidad», elige «No» en «quién va».' },
    { g: 'Entrenos y resultados', r: ['alumno'], q: '¿Por qué salgo así en el ranking?', a: 'El ranking separa chicos y chicas: pon tu sexo en Mi perfil, en «Mis datos». Ahí también ves cómo sale tu nombre.' },
    { g: 'Entrenos y resultados', r: ['alumno'], q: 'Mi coach me ha mandado un entreno solo para mí, ¿dónde está?', a: 'Te llega un aviso a la campana: tócalo y se abre. Cuando lo hagas, apunta tu resultado.' },
    { g: 'Entrenos y resultados', r: ['alumno', 'libre'], q: '¿Para qué sirven las Marcas?', a: 'Guardas tus pesos máximos (1RM) de cada ejercicio. Cuando un entreno diga «al 70 %», la app te calcula los kilos.' },
    { g: 'Tu box', r: ['alumno'], q: '¿Cómo hablo con mi coach?', a: 'Con el bocadillo de arriba. Tu coach te contesta ahí mismo y te llega un aviso.' },
    { g: 'Tu box', r: ['alumno'], q: '¿Dónde veo los anuncios del box?', a: 'En Mi box y en la campana de avisos.' },
    { g: 'Tu box', r: ['alumno'], q: '¿Por qué la app tiene otros colores?', a: 'Porque tu box ha puesto sus colores y su logo. Los ves mientras estás en tu box; si sales, vuelven los de Wodia (naranja y negro, con su logo de fondo).' },
    { g: 'Tu box', r: ['alumno'], q: '¿Cómo salgo de mi box o me cambio a otro?', a: 'En Mi box, abajo del todo, pulsa «Salir del box». Se quitan tus resultados de su ranking y el box deja de ver tus reservas y tu asistencia; lo que sí guarda es el registro de tus pagos, por si vuelves o lo necesita para sus cuentas. Para entrar en otro, pide su código y ponlo en Box.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Cómo publico el entreno del día?', a: 'En Box elige el día y escribe el entreno. Se guarda solo como borrador (lo ven los demás coaches, no los alumnos) hasta que pulses «Publicar».' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Y si cambio un entreno ya publicado?', a: 'Los alumnos siguen viendo el de antes hasta que pulses «Publicar cambios».' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Qué pasa si se me olvida publicar?', a: 'A las 21:00 te avisamos si el entreno de mañana sigue en borrador o tiene cambios sin publicar.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Una clase puede tener un entreno distinto?', a: 'Sí: en el entreno pulsa «Separar una clase» y ponle el suyo.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Puedo mandar un entreno a un solo alumno?', a: 'Sí: desde el entreno, en «Enviar a alumnos», eliges a quién. Solo lo ven ellos, y tú ves si lo han hecho y su resultado.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Puedo usar Wodia en el ordenador?', a: 'Sí. Abre Wodia en el navegador del ordenador y entra con tu cuenta. En una pantalla grande ocupa toda la pantalla y el menú flota abajo, en una barra redondeada, así es más cómodo preparar los entrenos y llevar el box.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Puedo poner el entreno en las teles de dos sedes a la vez?', a: 'Sí. Pulsa «Proyectar» › «En todas las teles» y sale en la tele de cada sede. Si cambias el entreno, se cambia en todas. En la barra de arriba pulsa «Parar todas» para quitarlo de todas, o «Parar» al lado de una sede para quitarlo solo de esa.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Puedo poner el reloj del WOD en la tele?', a: 'Sí. Pulsa «Proyectar», en «Reloj» elige el bloque (por ejemplo el WOD) y luego la tele o las teles. En tu móvil se abre el cronómetro: al pulsar «Empezar», la tele hace la cuenta atrás de 10 segundos y arranca a la vez. «Pausa», «Seguir», «Reiniciar» y «Terminar» también llegan a la tele. Si cierras el cronómetro, el reloj sigue en la tele: vuelve a abrirlo con «Mando» en la barra de arriba, o quítalo con «Parar». La tele cuenta con su propia hora: tenla con la hora automática.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Puedo mandar algo distinto a cada tele?', a: 'Sí. En cada tele, en «Modo pantalla», ponle un nombre (por ejemplo «Tele del rack»). Luego, al pulsar «Proyectar», arriba eliges qué mandar: todo el entreno, solo una parte (como el calentamiento) o el reloj de un bloque. Y debajo de cada sede salen sus teles: pulsa una para mandárselo solo a ella. Si lo mandas a toda la sede, les llega a todas sus teles. Las teles con nombre las ves en Box › Horario, donde puedes cambiarles el nombre o quitarlas.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Dónde pongo las redes sociales del box?', a: 'En Box, abajo del todo, en «Miembros», pulsa «Editar box». Ahí tienes Instagram, TikTok, Facebook, YouTube y la web: vale el nombre (@tubox) o el enlace entero. Tus alumnos las ven como botones en «Mi box», en «Información». Lo que dejes vacío no sale.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Cómo pongo el entreno en la tele del box?', a: 'Pulsa «Proyectar» en el entreno y elige dónde. «En la tele del box»: abre Wodia en la tele (Smart TV, Fire TV, tablet u ordenador), entra con tu cuenta de coach y, en «Mi diario», pulsa «Usar este dispositivo como pantalla (TV)». Después mandas el entreno desde tu móvil y sigues usando la app. Si el box tiene varias sedes, en cada tele eliges de qué sede es, y con «En todas las teles» lo mandas a todas a la vez. Si hay varias teles, ponle nombre a cada una y podrás mandar algo distinto a cada tele. «En una ventana aparte»: si tienes un ordenador con cable a la tele, pasa esa ventana a la tele y pulsa «Pantalla completa»; en el ordenador sigues trabajando. Para eso la tele tiene que ser una segunda pantalla y no una copia: en Windows, pulsa la tecla de Windows + P y elige «Extender»; en Mac, en Ajustes › Pantallas, que la tele no esté en «Duplicar». «En esta pantalla»: el entreno ocupa todo el aparato hasta que pulsas «Salir». Para quitarlo de la tele, pulsa «Dejar de proyectar» en la barra de arriba; si está en varias teles, «Parar todas» o «Parar» en cada una. Ojo: si la tele solo copia la pantalla del móvil (Chromecast o AirPlay), enseña lo mismo que ves en el móvil.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Puedo conectar la tele con un cable?', a: 'Sí. Desde un ordenador con cable HDMI: en el entreno pulsa «Proyectar» › «En una ventana aparte», pasa esa ventana a la tele y pulsa «Pantalla completa» (en Windows, tecla de Windows + P › «Extender»). Desde el móvil, con un adaptador de USB‑C a HDMI (iPhone 15 o posterior y muchos Android) o el de Lightning a HDMI de Apple en iPhone más antiguos; así la tele copia todo el móvil. Con cable, la tele no necesita internet.' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Puedo duplicar la pantalla del móvil en la tele?', a: 'Sí, por wifi: en iPhone con AirPlay (a un Apple TV o a una tele compatible), en Android con «Enviar pantalla» o «Smart View», y en Windows con la tecla de Windows + K. Pero en la tele sale todo el móvil, también las notificaciones, y mientras no lo puedes usar para otra cosa. Es mejor que la tele abra Wodia en «Modo pantalla».' },
    { g: 'Entrenos del box', r: ['coach'], q: '¿Puedo poner Wodia en la tele por Bluetooth?', a: 'No. El Bluetooth solo lleva sonido, no imagen, y ningún móvil ni tele comparte la pantalla así. Sí puedes usarlo para sacar los pitidos del reloj por un altavoz. Para la imagen, usa «Modo pantalla», un cable o duplicar la pantalla por wifi.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cómo monto el horario de clases?', a: 'En Box › «Horario», abre «+ Añadir clase» (arriba del todo), elige los días, la hora y las plazas y pulsa «Añadir clase». Se repite cada semana.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cómo entran mis alumnos?', a: 'Dales el código del box (lo tienes en Mi perfil, en «Mi box»). Lo ponen en Box y te llega su solicitud para que la aceptes.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Hasta cuándo se pueden borrar de una clase?', a: 'Lo eliges tú en el horario, en «Horas para borrarse».' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cómo paso lista?', a: 'En Hoy, en la tarjeta «Asistencia», desde una hora antes de la clase. También en Box › «Día», con el botón «Pasar lista» de cada clase. Marca quién vino y pulsa «Guardar lista».' },
    { g: 'Clases y alumnos', r: ['coach'], on: function () { return sedesOn(); }, q: '¿Cómo paso lista si hay dos clases a la vez en sedes distintas?', a: 'En Hoy, arriba de la tarjeta «Asistencia», sale «A la misma hora» con un botón para cada sede y quién da cada clase. Se abre primero la tuya; toca la otra sede para pasar su lista. En Box › «Día», con «Todas», salen las dos clases, cada una con su «Pasar lista».' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Pueden pasar lista dos coaches a la vez?', a: 'Sí, cada uno desde su móvil y con su cuenta. Cada clase tiene su propia lista. Si dos coaches abren la misma, se guarda lo que marca cada uno; si los dos marcan a la misma persona, cuenta lo último que se guardó. Cualquier coach del box puede pasar la lista de cualquier clase.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Puedo cambiar el coach de una clase solo un día?', a: 'Sí: toca la clase y en «Coach de esta clase» elige quién la da ese día.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cómo funciona el ranking del box?', a: 'En Box › «Ranking» hay dos. Puntos: en cada entreno con ranking, el primero de su grupo se lleva 100 y el resto según cuántos son (con 10 personas, 100, 90, 80…); RX y Escalado, y chicas y chicos, van por separado. Constancia: 1 punto por clase (como mucho 5 por semana), +2 por cada semana de racha y +3 por cada marca personal nueva. Se ve por semana, mes o temporada.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Puedo quitar un bloque del ranking del box?', a: 'Sí. Al escribir el entreno, en ese bloque, quita «Suma puntos para el ranking del box». Sigue teniendo su ranking del día, pero no suma puntos.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cuándo empieza la temporada del ranking?', a: 'Si no eliges nada, el 1 de enero. En Box › «Ranking» › «Temporada», pulsa «Cambiar» y elige el día, por ejemplo cuando empezáis un ciclo o una competición interna.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Puedo crear mis propios tipos de clase?', a: 'Sí. En Box › «Horario», en «Tipos de clase», pulsa «+ Nuevo tipo de clase», ponle nombre y color y pulsa «Crear». También al añadir una clase, en «Tipo de clase» › «+ Nuevo tipo de clase…». Los que más usa tu box salen primero.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Puedo cambiar el tipo de una clase solo un día?', a: 'Sí: en Box › «Día», en esa clase, pulsa «Cambiar» en la línea de su tipo y elige otro. Solo cambia ese día; el horario sigue igual. Para volver, elige «Como en el horario».' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Qué pasa si borro un tipo de clase?', a: 'Si ninguna clase lo usa, se borra y ya. Si alguna lo usa, eliges desde qué día deja de usarse y qué tipo pasan a ser esas clases. Hasta ese día todo sigue igual y lo que ya pasó no cambia.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cómo sé quién lleva tiempo sin venir?', a: 'Si alguien lleva más de 2 semanas sin venir, en Box › «Día» te sale una tarjeta: tócala para ver quién es, escribirle o ver su progreso. Además, los lunes te mandamos un aviso.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cómo añado a otro coach?', a: 'Escríbenos aquí abajo, en «¿No encuentras tu duda?», con su correo y lo damos de alta en tu box.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cómo funcionan las tarifas?', a: 'En Box, pestaña «Tarifas», crea las tarifas de tu box con su precio al mes y lo que incluyen: días, franjas horarias y número de clases por semana o por mes. También puedes hacer bonos de clases y días sueltos: al crear la tarifa elige «Bono de clases». Luego, en «Alumnos y pagos», asigna una a cada alumno con su fecha de pago (o, si es un bono, cárgaselo cuando pague). Quien no tenga tarifa puede reservar todo, como siempre. Para encontrar rápido a un alumno, escribe su nombre en el buscador de «Alumnos y pagos»: también busca en «Antiguos alumnos». Y para ver solo a los de una tarifa, elígela en «Tarifa», debajo de los filtros.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Qué pasa con los pagos de un alumno que se va del box?', a: 'Se guardan. En Box, pestaña «Tarifas», lo verás en «Antiguos alumnos» con todos sus pagos, y si vuelve al box recupera su historial. Si ya no lo necesitas, ábrelo y pulsa «Borrar historial». Con «Historial» ves también todos los pagos de los alumnos que siguen en el box. Si un alumno borra su cuenta de Wodia, sus pagos se borran con ella.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Y si mi box tiene más de un local?', a: 'En Box, pestaña «Horario», en «Sedes», crea una para cada local con su dirección. La primera se queda con las clases que ya tenías; las de la otra las cambias con el botón «Sede» de cada clase. Tus alumnos eligen arriba qué sede ver. El entreno del día es el mismo en todas, y en «Tarifas» puedes hacer tarifas solo para una sede.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cómo hago un bono o un día suelto?', a: 'En Box, «Tarifas», pulsa «+ Nueva tarifa» y elige «Bono de clases». Pon cuántas clases tiene (para un día suelto, 1), su precio y, si quieres, cuántos días dura. Asígnaselo al alumno con «Tarifa» y, cuando pague, pulsa «Cargar bono». Cada reserva gasta una clase; si se borra a tiempo, la clase vuelve. Cuando se le acaban (o caduca), no puede reservar hasta que le cargues otro. Si recargas antes de que caduque, las clases que le quedaban se suman. Si alguien con bono viene sin reservar y lo añades al pasar lista, también se le gasta una clase.' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Y si alguien entra a mitad de mes?', a: 'Al darle la tarifa (botón «Tarifa» en «Alumnos y pagos»), pon de «Próximo pago» el día en que pagan todos (por ejemplo, el 1 del mes que viene) y marca «Ya ha pagado». Wodia calcula la parte proporcional de los días que quedan (por ejemplo, si entra el 20 y la cuota es de 55 €, unos 21 €) y puedes cambiar el importe. Al pulsar «Pagado», si eliges una fecha que no es justo un mes después, también te dice lo que toca y lo usas con «Usar».' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Cómo cobro la matrícula?', a: 'En Box, «Tarifas», pulsa «Matrícula» (debajo de tus tarifas) y pon su precio. La paga cada alumno con tarifa al entrar, y otra vez si pasa más de un mes sin pagar (desde que se le acabó la cuota o el bono). Mientras la deba, no puede reservar y le sale un aviso. Cuando te la pague, pulsa «Matrícula» al lado de su nombre en «Alumnos y pagos»: queda en su historial. Los alumnos que ya tenían tarifa cuando pusiste la matrícula no tienen que pagarla. Para dejar de cobrarla, pulsa «Matrícula» y «Quitar matrícula».' },
    { g: 'Clases y alumnos', r: ['coach'], q: '¿Qué pasa si un alumno no paga?', a: 'El día del pago le sale un aviso de que tiene que pagar y tiene 7 días. Si no paga, no puede reservar hasta que pulses «Pagado» en Tarifas. Ahí ves quién está al día, quién está pendiente y quién está bloqueado.' },
    { g: 'Comunicación', r: ['coach'], q: '¿Cómo mando un anuncio?', a: 'En Box, en «Anuncios»: escríbelo y publícalo al momento o prográmalo para otro día y hora.' },
    { g: 'Comunicación', r: ['coach'], q: '¿Cómo contesto a mis alumnos?', a: 'Con el bocadillo de arriba ves todas las conversaciones; las que esperan respuesta salen primero.' },
    { g: 'Comunicación', r: ['coach'], q: '¿Mis alumnos ven mi diario?', a: 'No. Mi diario es solo tuyo; ellos solo ven lo que publicas en Box.' },
    { g: 'Comunicación', r: ['coach'], q: '¿Puedo poner Wodia con los colores de mi box?', a: 'Sí. En Box, arriba, pulsa «Colores del box». Sube tu logo (se ve entero, con su forma) y elige el color principal: de la lista, con «Otro color» (el que quieras) o uno sacado de tu logo. El principal va en los botones, el día elegido, los iconos y los números; el secundario, que es opcional, en los títulos, los bordes de las tarjetas y el fondo de arriba. Toca la «i» para ver cómo queda con uno o con dos colores. Si un color es muy oscuro, de noche la app lo aclara sola para que se vea. Lo verán todos los de tu box. El verde de «hecho», el rojo de los avisos y los colores de cada tipo de clase no cambian nunca.' },
    { g: 'Tu diario', r: ['libre'], q: '¿Cómo apunto un entreno?', a: 'En Mi diario pulsa el día y añade el entreno por bloques. Elige el tipo de cada bloque (AMRAP, EMOM, For Time…) y la app calcula los minutos y guarda tu resultado.' },
    { g: 'Tu diario', r: ['libre'], q: '¿Puedo guardar una copia de mis entrenos?', a: 'Sí: en Mi perfil, en «Copia de seguridad», pulsa «Descargar copia». Si no has entrado con tu correo, está en la pestaña «Copia», abajo. La puedes recuperar cuando quieras.' },
    { g: 'Tu diario', r: ['libre'], q: '¿Cómo me uno a mi box?', a: 'Pide el código a tu coach y ponlo en Box. Cuando te acepte, verás sus entrenos y sus clases.' },
    { g: 'Tu diario', r: ['libre'], q: '¿Y si mi box no usa Wodia?', a: 'En Box, pulsa «Quiero Wodia en mi box» y dinos cuál es y dónde está. Nos pondremos en contacto para que lo puedan tener.' },
    { g: 'Cronómetro', q: '¿Hay cronómetro para el calentamiento?', a: 'Sí. Todos los bloques tienen su botón «Cronómetro». En un bloque «Normal», como el calentamiento o la vuelta a la calma, hace una cuenta atrás de los minutos del bloque; si no tiene minutos, cuenta hacia arriba. En AMRAP, EMOM, For Time… va según el tipo.' },
    { g: 'Ejercicios', q: '¿Cómo veo bien cómo se hace un ejercicio?', a: 'Ábrelo en Ejercicios: el dibujo se mueve solo, con «Lento» lo ves más despacio y debajo tienes los pasos uno a uno. En «Información» pone cómo se hace y qué músculos trabaja.' },
    { g: 'Ejercicios', q: '¿Qué significa «2 vistas»?', a: 'Que ese ejercicio se puede ver desde dos sitios: de lado, de frente o desde arriba. Ábrelo y, encima del dibujo, pulsa la vista que quieras; para volver, pulsa la otra.' },
    { g: 'Ejercicios', q: '¿Por qué algunos dibujos no se mueven?', a: 'Porque en esos ejercicios se aguanta una postura sin moverse: planchas, palancas, planche, banderas, colgados y estiramientos. Ábrelo y pulsa «Cómo se llega» (o toca el dibujo): verás cómo se llega a esa postura y, debajo, los pasos uno a uno.' },
    { g: 'Ejercicios', q: '¿Cómo marco un ejercicio como favorito?', a: 'En Ejercicios, toca la ☆ de su tarjeta. Te sale arriba, en «Mis favoritos».' },
    { g: 'Ejercicios', q: '¿Puedo añadir un ejercicio que no está?', a: CLOUD ? 'Sí: en Ejercicios pulsa «+ Añadir». Se guarda en tu lista sin dibujo y nos llega para revisarlo. Si lo añadimos a Wodia con su dibujo, te avisamos en la campana y ya te sale dibujado.' : 'Sí: en Ejercicios pulsa «+ Añadir». Se guarda en tu lista, sin dibujo.' },
    { g: 'Ejercicios', r: ['coach', 'libre'], q: '¿Y si escribo en un entreno un ejercicio que no está?', a: CLOUD ? 'Se guarda tal cual lo escribes y nos llega para revisarlo. Si lo añadimos a Wodia con su dibujo, te avisamos y en tus entrenos ya sale dibujado.' : 'Se guarda tal cual lo escribes, sin dibujo.' },
    { g: 'Ejercicios', q: '¿Por qué un ejercicio pone «sin dibujo»?', a: CLOUD ? 'Porque lo ha creado alguien y todavía no está en Wodia. Si lo añadimos con su dibujo, te avisamos en la campana.' : 'Porque lo has creado tú y no está en la lista de Wodia.' },
    { g: 'Tu cuenta', q: '¿Cómo cambio mi nombre o mi foto?', a: 'En Mi perfil, toca «Mis datos». Cuando termines, pulsa «Guardar».' },
    { g: 'Tu cuenta', q: '¿Puedo poner un logo en vez de una foto?', a: 'Sí, por ejemplo el logo de tu box. En Mi perfil, en «Mis datos», pulsa «Poner foto» (o «Cambiar foto») y elige el logo: si tiene el fondo transparente, la app lo pone como «Logo» y se ve entero, con su forma, en vez de recortado en un círculo. Puedes cambiar entre «Foto» y «Logo» antes de guardar.' },
    { g: 'Tu cuenta', q: '¿Cómo cambio mi contraseña?', a: 'En Mi perfil, en «Cuenta», pulsa «Cambiar contraseña».' },
    { g: 'Tu cuenta', q: '¿Cómo borro mi cuenta?', a: 'En Mi perfil, en «Cuenta», pulsa «Borrar mi cuenta» y escribe BORRAR. Se borra todo lo tuyo y no se puede deshacer: si quieres guardar tus entrenos, descarga antes tu copia de seguridad. Si eres el único coach de tu box, antes haz coach a otra persona.' },
    { g: 'Tu cuenta', on: function () { return LG.on; }, q: '¿Dónde están las condiciones de uso y la privacidad?', a: 'En Mi perfil, en «Textos legales». Ahí también ves la versión que aceptaste.' },
    { g: 'Tu cuenta', q: 'He olvidado mi contraseña', a: 'En la pantalla de entrar, pulsa «¿Has olvidado la contraseña?» y te mandamos un correo para poner una nueva.' },
    { g: 'Tu cuenta', r: ['alumno'], q: '¿Dónde está la copia de seguridad?', a: 'En Mi perfil, en «Copia de seguridad». Lo tuyo ya se guarda en tu cuenta de Wodia; la copia es por si quieres tenerlo también en tu móvil.' },
    { g: 'Tu cuenta', q: 'Si cambio de móvil, ¿pierdo mis cosas?', a: 'No. Todo se guarda en tu cuenta: entra con tu correo en el móvil nuevo y lo tendrás igual.' },
    { g: 'Tu cuenta', q: '¿Puedo tener varias cuentas en el mismo móvil?', a: 'Sí: en Mi perfil, en «Cuentas en este aparato», pulsa «+ Añadir otra cuenta». Pasas de una a otra sin cerrar sesión.' },
    { g: 'Tu cuenta', q: '¿Cómo borro mi cuenta?', a: 'Escríbenos aquí abajo, en «¿No encuentras tu duda?», y la borramos con todos tus datos.' },
    { g: 'La app', q: '¿Cómo pongo Wodia en el móvil como una app?', a: 'Abre Wodia en el navegador y añádela a la pantalla de inicio. En iPhone: Compartir → «Añadir a pantalla de inicio». En Android: menú ⋮ → «Instalar aplicación».' },
    { g: 'La app', r: ['alumno', 'coach'], q: '¿Cómo hago que me lleguen los avisos al móvil?', a: 'Pulsa «Activar» en el aviso que sale en «Hoy», o ve a Mi perfil → Avisos → «Notificación en este móvil». En iPhone, antes tienes que añadir Wodia a la pantalla de inicio (Compartir → «Añadir a pantalla de inicio») y abrirla desde ese icono. Hay que activarlas en cada móvil en el que uses Wodia.' },
    { g: 'La app', r: ['alumno', 'coach'], q: '¿Me siguen llegando avisos por correo?', a: 'Solo si no tienes activadas las notificaciones. En cuanto las activas, los avisos (tu plaza al salir de la lista de espera, los recordatorios de clase…) te llegan al móvil como una notificación de Wodia y dejan de llegarte por correo. Los correos de tu cuenta, como confirmarla o cambiar la contraseña, sí siguen llegando.' },
    { g: 'La app', r: ['alumno', 'coach'], q: 'He cerrado el aviso de activar las notificaciones. ¿Vuelve a salir?', a: 'Sí. Mientras no las actives, vuelve a salir en «Hoy» cada vez que te llega algo nuevo (un aviso en la campana o un mensaje). Para que deje de salir, actívalas.' },
    { g: 'La app', q: '¿Puedo volver a ver el tutorial?', a: function () { return 'Sí: en Mi perfil, toca «Cómo funciona Wodia» y pulsa «Ver el tutorial».' + (faqRole() === 'coach' ? ' Ahí también tienes la «Guía completa del box», con cada cosa paso a paso.' : ''); } },
    { g: 'La app', r: ['coach'], q: '¿Hay una guía para aprender a llevar mi box?', a: 'Sí: la «Guía completa del box». Está en Mi perfil › «Cómo funciona Wodia». Explica cada cosa paso a paso (publicar entrenos, horario, reservas, tarifas, anuncios, la tele…) y tiene un botón «Ir ahí» que te lleva a esa pantalla. Con «Guíame en directo», la app te lleva ella misma y te va señalando cada botón de verdad mientras lo haces.' }
  ];
  function faqRole() { var r = tutRole(); return r === 'admin' ? 'coach' : r || 'libre'; }
  function goFaq() { if (S.view !== 'faq') S.faqRet = S.view; S.view = 'faq'; NB.dudas = null; render(); scrTo(0); }
  function faqCard() {
    return h('div', { class: 'card pf-faq' }, [
      h('h3', { class: 'bx-h3', text: 'Preguntas frecuentes' }),
      h('p', { class: 'muted small', style: 'margin:0 0 10px', text: 'Las dudas más comunes y cómo resolverlas. Si no está la tuya, nos la puedes mandar.' }),
      h('button', { class: 'btn', type: 'button', text: 'Ver preguntas frecuentes', onclick: goFaq })]);
  }
  function misDudasLoad() {
    var u = nbUser(); if (!u) return;
    if (NB.dudas && NB.dudas.uid === u.id) return;
    NB.dudas = { uid: u.id, list: null };
    nbRpc('mis_dudas').then(function (j) { if (NB.dudas && NB.dudas.uid === u.id) { NB.dudas.list = Array.isArray(j) ? j : []; if (S.view === 'faq') faqPaintMine(); } }, function () { if (NB.dudas) NB.dudas.list = []; });
  }
  var faqMineEl = null;
  function faqPaintMine() {
    if (!faqMineEl) return;
    var L = NB.dudas && NB.dudas.list || [];
    faqMineEl.textContent = ''; faqMineEl.hidden = !L.length;
    if (!L.length) return;
    faqMineEl.appendChild(h('h3', { class: 'bx-h3', text: 'Tus dudas' }));
    L.forEach(function (d) {
      faqMineEl.appendChild(h('div', { class: 'faq-mia' }, [
        h('div', { class: 'faq-mt' }, [h('span', { class: 'muted small', text: agoText(d.creado) }), h('span', { class: 'chip' + (d.respuesta ? ' on' : ''), text: d.respuesta ? 'Respondida' : 'Enviada' })]),
        h('p', { class: 'faq-mq', text: d.texto }),
        d.respuesta ? h('div', { class: 'faq-resp' }, [h('b', { text: 'Respuesta' }), h('p', { text: d.respuesta })]) : h('p', { class: 'muted small', style: 'margin:0', text: 'Te avisaremos en la campana cuando te contestemos.' })
      ]));
    });
  }
  function viewFaq() {
    var wrap = h('div', { class: 'bx faq' }), role = faqRole();
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Preguntas frecuentes' }),
      h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: function () { S.view = S.faqRet && S.faqRet !== 'faq' ? S.faqRet : 'perfil'; render(); scrTo(0); } })]));
    var L = FAQ.filter(function (x) { return (!x.r || x.r.indexOf(role) >= 0) && (!x.on || x.on()); });
    var q = h('input', { class: 'i faq-q', type: 'search', placeholder: 'Busca tu duda', 'aria-label': 'Buscar en las preguntas', autocomplete: 'off' });
    var listEl = h('div', { class: 'faq-list' }), none = h('p', { class: 'muted faq-none', hidden: 'hidden' });
    function paint() {
      var t = norm(q.value), groups = [], by = {};
      L.forEach(function (x) {
        if (t && norm(x.q + ' ' + faqA(x)).indexOf(t) < 0) return;
        if (!by[x.g]) { by[x.g] = []; groups.push(x.g); }
        by[x.g].push(x);
      });
      listEl.textContent = '';
      groups.forEach(function (g) {
        listEl.appendChild(h('h3', { class: 'bx-h3 faq-g', text: g }));
        listEl.appendChild(h('div', { class: 'card faq-card' }, by[g].map(function (x) {
          var d = h('details', { class: 'faq-it' }, [h('summary', { text: x.q }), h('p', { text: faqA(x) })]);
          if (t) d.open = true;
          return d;
        })));
      });
      none.hidden = !!groups.length;
      none.textContent = groups.length ? '' : 'No hay ninguna pregunta con «' + q.value.trim() + '». Escríbenos tu duda aquí abajo.';
    }
    q.addEventListener('input', paint);
    if (role === 'coach' && tutRole() === 'coach') wrap.appendChild(h('button', { class: 'card gu-link', type: 'button', onclick: function () { openGuia(); } }, [
      h('span', { class: 'gu-ri', 'aria-hidden': 'true', html: ICON.guia }),
      h('span', { class: 'gu-rt' }, [h('b', { text: '¿Lo prefieres paso a paso?' }), h('span', { class: 'muted small', text: 'Guía completa del box: cada cosa explicada y un botón para ir directo.' })]),
      h('span', { class: 'cp-go', 'aria-hidden': 'true', text: '›' })]));
    wrap.appendChild(q); wrap.appendChild(none); wrap.appendChild(listEl);
    // ¿No encuentras tu duda?
    var ta = h('textarea', { class: 'i faq-ta', maxlength: '1000', placeholder: 'Cuéntanos qué te pasa o qué no encuentras', 'aria-label': 'Tu duda' });
    var send = h('button', { class: 'btn pri', type: 'button', text: 'Enviar duda' });
    send.onclick = function () {
      var t = ta.value.trim();
      if (t.length < 3) { ta.focus(); toast('Escribe tu duda'); return; }
      busy(send, 'Enviando…');
      nbRpc('duda_enviar', { p_texto: t }).then(function () {
        ta.value = ''; unbusy(send); toast('Duda enviada ✓ Te contestaremos en la campana');
        NB.dudas = null; misDudasLoad();
      }, function (e) { unbusy(send); toast(nbMsg(e)); });
    };
    wrap.appendChild(h('div', { class: 'card faq-ask' }, [
      h('h3', { class: 'bx-h3', text: '¿No encuentras tu duda?' }),
      h('p', { class: 'muted small', style: 'margin:0 0 8px', text: 'Escríbela y te contestamos. La respuesta te llega a la campana de avisos.' }),
      ta,
      h('div', { class: 'bar', style: 'margin-top:10px' }, [send, role === 'alumno' && chOn() ? h('button', { class: 'btn ghost', type: 'button', text: 'Escribir a mi coach', onclick: function () { chOpen(); } }) : null])
    ]));
    faqMineEl = h('div', { class: 'card faq-mias', hidden: 'hidden' });
    wrap.appendChild(faqMineEl);
    paint(); misDudasLoad(); faqPaintMine();
    return wrap;
  }
  // ---- Dudas en el panel del administrador
  function admDudN() {
    if (BX.admDu) return BX.admDu.filter(function (d) { return !d.leida; }).length;
    return BX.admRes ? +BX.admRes.dudas_sin_leer || 0 : 0;
  }
  var ROL_N = { alumno: 'Alumno', coach: 'Coach', libre: 'Por su cuenta' };
  function admResponder(d) {
    var ta = h('textarea', { class: 'i', maxlength: '2000', 'aria-label': 'Tu respuesta', placeholder: 'Escribe tu respuesta' });
    if (d.respuesta) ta.value = d.respuesta;
    var ok = h('button', { class: 'btn pri grow', type: 'button', text: 'Enviar respuesta' });
    ok.onclick = function () {
      if (!ta.value.trim()) { ta.focus(); toast('Escribe la respuesta'); return; }
      busy(ok, 'Enviando…');
      nbRpc('admin_duda_responder', { p_id: d.id, p_texto: ta.value.trim() }).then(function () { closeModal(); BX.admDu = null; BX.admRes = null; render(); toast('Respuesta enviada ✓ Le llega a su campana'); }, function (e) { unbusy(ok); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Responder' }),
      h('p', { class: 'muted small', text: (d.nombre || d.email) + ' preguntó: «' + d.texto + '»' }),
      ta,
      h('div', { class: 'bar', style: 'margin-top:12px' }, [ok, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: closeModal })])
    ]));
    setTimeout(function () { ta.focus(); }, 50);
  }
  function viewAdmDudas() {
    var wrap = h('div', { class: 'bx adm' });
    wrap.appendChild(admHead('Dudas' + (BX.admDu ? ' (' + BX.admDu.length + ')' : ''), 'Lo que pregunta la gente desde «Preguntas frecuentes». Tu respuesta le llega a su campana.'));
    if (admSolo(wrap) || admEnsure(wrap, { du: 1 })) return wrap;
    var er = admErrEl(); if (er) wrap.appendChild(er);
    var L = BX.admDu || [], nSin = L.filter(function (d) { return !d.leida; }).length;
    if (!BX.duF) BX.duF = nSin ? 'sin' : 'todas';
    var chips = h('div', { class: 'cats adm-fs', role: 'group', 'aria-label': 'Filtrar dudas' }, [['sin', 'Sin leer · ' + nSin], ['todas', 'Todas · ' + L.length]].map(function (f) {
      return h('button', { class: 'cat' + (BX.duF === f[0] ? ' on' : ''), type: 'button', 'aria-pressed': BX.duF === f[0] ? 'true' : 'false', text: f[1], onclick: function () { BX.duF = f[0]; render(); } });
    }));
    wrap.appendChild(chips);
    var M = L.filter(function (d) { return BX.duF !== 'sin' || !d.leida; });
    if (!M.length) { wrap.appendChild(h('p', { class: 'muted', style: 'margin-top:14px', text: L.length ? 'No tienes dudas sin leer.' : 'Todavía no ha llegado ninguna duda.' })); return wrap; }
    function act(fn, args, msg) { return function () { nbRpc(fn, args).then(function () { BX.admDu = null; BX.admRes = null; render(); if (msg) toast(msg); }, function (e) { toast(nbMsg(e)); }); }; }
    M.forEach(function (d) {
      wrap.appendChild(h('div', { class: 'card adm-du' + (d.leida ? '' : ' nueva') }, [
        h('div', { class: 'adm-duh' }, [
          h('span', { class: 'adm-un' }, [h('b', { text: d.nombre || d.email }), h('span', { class: 'muted small', text: d.email + ' · ' + agoText(d.creado) }), h('span', { class: 'adm-dn small', text: (ROL_N[d.rol] || '') + (d.box ? ' en ' + d.box : '') })]),
          d.leida ? null : h('span', { class: 'chip adm-pz', text: 'Nueva' })]),
        h('p', { class: 'adm-dut', text: d.texto }),
        d.respuesta ? h('div', { class: 'faq-resp' }, [h('b', { text: 'Tu respuesta · ' + agoText(d.respondida) }), h('p', { text: d.respuesta })]) : null,
        h('div', { class: 'bar' }, [
          h('button', { class: 'btn sm' + (d.respuesta ? '' : ' pri'), type: 'button', text: d.respuesta ? 'Responder otra vez' : 'Responder', onclick: function () { admResponder(d); } }),
          h('button', { class: 'btn sm', type: 'button', text: d.leida ? 'Marcar como no leída' : 'Marcar como leída', onclick: act('admin_duda_leida', { p_id: d.id, p_leida: !d.leida }) }),
          h('button', { class: 'btn sm danger', type: 'button', text: 'Borrar', onclick: function () {
            ask({ title: 'Borrar esta duda', text: 'Se borra de tu lista. A la persona no le llega nada.', ok: 'Borrar', danger: true }).then(function (ok) { if (ok) act('admin_duda_borrar', { p_id: d.id }, 'Duda borrada')(); });
          } })
        ])
      ]));
    });
    return wrap;
  }
  // ---- Ejercicios nuevos: los que la gente crea o escribe y no están en Wodia
  var EJ_EST = { nuevo: 'Nuevos', anadir: 'Para añadir', anadido: 'Añadidos', descartado: 'Descartados' };
  var EJ_ORI = { lista: 'lo creó en su lista', entreno: 'lo escribió en un entreno', box: 'en un entreno del box' };
  function admPetN() {
    if (BX.admPet) return BX.admPet.filter(function (x) { return !x.atendida; }).length;
    return BX.admRes ? +BX.admRes.peticiones || 0 : 0;
  }
  function admEjN() {
    if (BX.admEj) return BX.admEj.filter(function (e) { return e.estado === 'nuevo'; }).length;
    return BX.admRes ? +BX.admRes.ej_nuevos || 0 : 0;
  }
  function ejCatName(c) { if (!c) return ''; var f = (Fig.CATS || []).filter(function (x) { return x[0] === c; })[0]; return f ? f[1] : c === 'otr' ? 'Otros' : ''; }
  function viewAdmNuevos() {
    var wrap = h('div', { class: 'bx adm' });
    wrap.appendChild(admHead('Ejercicios nuevos' + (BX.admEj ? ' (' + BX.admEj.length + ')' : ''), 'Los que la gente crea o escribe en sus entrenos y no están en Wodia. Tú eliges cuáles se añaden con su dibujo.'));
    if (admSolo(wrap) || admEnsure(wrap, { ej: 1 })) return wrap;
    var er = admErrEl(); if (er) wrap.appendChild(er);
    var L = BX.admEj || [];
    // Los que ya están en Wodia con su dibujo se marcan solos y a quien los usa le llega un aviso
    var listos = L.filter(function (e) { return (e.estado === 'nuevo' || e.estado === 'anadir') && offEx(e.nombre); });
    if (listos.length && !BX.ejSync) {
      BX.ejSync = true;
      Promise.all(listos.map(function (e) { return nbRpc('admin_ej_anadido', { p_id: e.id, p_ex: offEx(e.nombre).id }); })).then(function () {
        BX.admEj = null; BX.admRes = null; if (S.view === 'anuevos') render();
        toast(listos.length === 1 ? '«' + listos[0].nombre + '» ya está en Wodia ✓ Se ha avisado a quien lo usa' : listos.length + ' ejercicios ya están en Wodia ✓ Se ha avisado a quien los usa');
        setTimeout(function () { BX.ejSync = false; }, 1500);
      }, function () {});
    }
    var cnt = { nuevo: 0, anadir: 0, anadido: 0, descartado: 0 };
    L.forEach(function (e) { if (cnt[e.estado] != null) cnt[e.estado]++; });
    if (!BX.ejF) BX.ejF = cnt.nuevo ? 'nuevo' : cnt.anadir ? 'anadir' : 'nuevo';
    wrap.appendChild(h('div', { class: 'cats adm-fs', role: 'group', 'aria-label': 'Filtrar ejercicios nuevos' }, ['nuevo', 'anadir', 'anadido', 'descartado'].map(function (k) {
      return h('button', { class: 'cat' + (BX.ejF === k ? ' on' : ''), type: 'button', 'aria-pressed': BX.ejF === k ? 'true' : 'false', text: EJ_EST[k] + ' · ' + cnt[k], onclick: function () { BX.ejF = k; render(); } });
    })));
    if (cnt.anadir && BX.ejF !== 'anadido' && BX.ejF !== 'descartado') wrap.appendChild(h('div', { class: 'card adm-ejnota' }, [
      h('b', { text: plural(cnt.anadir, 'ejercicio para añadir', 'ejercicios para añadir') }),
      h('p', { class: 'small', text: 'Los dibujos los hace Claude. Dile «añade los ejercicios pendientes de Wodia» y los dibujará y los meterá en la app. Cuando estén, a quien los usa le llega un aviso.' })]));
    var M = L.filter(function (e) { return e.estado === BX.ejF; });
    if (!M.length) {
      wrap.appendChild(h('p', { class: 'muted', style: 'margin-top:14px', text: !L.length ? 'Todavía nadie ha creado ni escrito un ejercicio que no esté en Wodia. Cuando pase, te llegará un aviso y saldrá aquí.'
        : BX.ejF === 'nuevo' ? 'No hay ejercicios nuevos por revisar.' : BX.ejF === 'anadir' ? 'No tienes ninguno apuntado para añadir.' : BX.ejF === 'anadido' ? 'Todavía no se ha añadido ninguno.' : 'No has descartado ninguno.' }));
      return wrap;
    }
    function act(est, msg) { return function (e) { return function () { nbRpc('admin_ej_estado', { p_id: e.id, p_estado: est }).then(function () { BX.admEj = null; BX.admRes = null; render(); if (msg) toast(msg); }, function (x) { toast(nbMsg(x)); }); }; }; }
    var anadir = act('anadir', 'Apuntado ✓ Pídele a Claude que lo dibuje'), descartar = act('descartado', 'Descartado'), volver = act('nuevo', 'Vuelve a «Nuevos»');
    M.forEach(function (e) {
      var meta = plural(+e.personas || 0, 'persona', 'personas') + ' · ' + (e.boxes && e.boxes.length ? e.boxes.join(', ') : 'sin box');
      var ori = (e.origenes || []).map(function (o) { return EJ_ORI[o]; }).filter(Boolean).join(' · ');
      var desc = [ejCatName(e.cat), e.tip].filter(Boolean).join(' · ');
      var off = e.estado === 'anadido' ? (exById(e.ex_id) || offEx(e.nombre)) : null;
      var btns = e.estado === 'nuevo' ? [h('button', { class: 'btn sm pri', type: 'button', text: 'Añadir a Wodia', onclick: anadir(e) }), h('button', { class: 'btn sm', type: 'button', text: 'Descartar', onclick: descartar(e) })]
        : e.estado === 'anadir' ? [h('button', { class: 'btn sm', type: 'button', text: 'Ya no añadir', onclick: volver(e) }), h('button', { class: 'btn sm', type: 'button', text: 'Descartar', onclick: descartar(e) })]
        : e.estado === 'descartado' ? [h('button', { class: 'btn sm', type: 'button', text: 'Recuperar', onclick: volver(e) })]
        : off ? [h('button', { class: 'btn sm', type: 'button', text: 'Ver en Wodia', onclick: function () { openDetail(off); } })] : [];
      wrap.appendChild(h('div', { class: 'card adm-du adm-ej' + (e.estado === 'nuevo' ? ' nueva' : '') }, [
        h('div', { class: 'adm-duh' }, [
          h('span', { class: 'adm-un' }, [h('b', { text: e.nombre }), h('span', { class: 'muted small', text: meta }),
            h('span', { class: 'adm-dn small', text: (e.quien ? 'El primero: ' + e.quien + ' · ' : '') + agoText(e.creado) })]),
          e.estado === 'nuevo' ? h('span', { class: 'chip adm-pz', text: 'Nuevo' }) : e.estado === 'anadir' ? h('span', { class: 'chip adm-ejp', text: 'Por dibujar' }) : e.estado === 'anadido' ? h('span', { class: 'chip adm-ejok', text: 'En Wodia' }) : null]),
        desc ? h('p', { class: 'adm-dut', text: desc }) : null,
        ori ? h('p', { class: 'muted small adm-ejo', text: 'Dónde: ' + ori }) : null,
        btns.length ? h('div', { class: 'bar' }, btns) : null
      ]));
    });
    return wrap;
  }
  function openPerfil(k) {
    k = typeof k === 'string' ? k : null;
    PF.open = k || (nbOn() && !myPerfil().nombre ? 'datos' : null);
    if (S.view !== 'perfil' && !(S.view === 'cp' && S.cpRet === 'perfil')) S.perfilRet = S.view; S.view = 'perfil'; render(); scrTo(0);
    if (k) setTimeout(function () { var e = document.querySelector('.pf-fold[data-pf="' + k + '"]'); if (e) e.scrollIntoView({ block: 'start' }); }, 120);
  }
  /* Correo y contraseña */
  function nbRedirect() { return '?redirect_to=' + qv(location.origin + location.pathname); }
  function nbAfterLoginSoft() {
    return nbLink().catch(function (e) { setTimeout(function () { toast('Has entrado, pero no se pudo cargar tu cuenta (' + nbMsg(e) + '). Se reintentará solo.'); }, 600); });
  }
  function nbSignIn(email, pw) {
    return nbRaw('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: pw }, anon: true }).then(function (j) { nbSetSession(j); render(); return nbAfterLoginSoft(); });
  }
  function nbSignUp(email, pw) {
    return nbRaw('/auth/v1/signup' + nbRedirect(), { method: 'POST', body: { email: email, password: pw }, anon: true }).then(function (j) {
      if (j && j.access_token) { nbSetSession(j); return nbAfterLoginSoft().then(function () { return 'dentro'; }); }
      var u = j && (j.user || j);
      if (u && Array.isArray(u.identities) && !u.identities.length) return 'existe';
      return 'confirmar';
    });
  }
  function nbRecover(email) { return nbRaw('/auth/v1/recover' + nbRedirect(), { method: 'POST', body: { email: email }, anon: true }); }
  function nbSetPassword(pw) { return nbApi('/auth/v1/user', { method: 'PUT', body: { password: pw } }); }
  function pwInput(label, auto) {
    var inp = h('input', { class: 'i', type: 'password', autocomplete: auto, autocapitalize: 'off', maxlength: '72', 'aria-label': label, placeholder: auto === 'new-password' ? 'Mínimo 8 caracteres' : '' });
    var eye = h('button', { class: 'pw-eye', type: 'button', 'aria-label': 'Mostrar contraseña', text: 'Ver', onclick: function () { var s = inp.type === 'password'; inp.type = s ? 'text' : 'password'; eye.textContent = s ? 'Ocultar' : 'Ver'; } });
    return { el: h('label', { class: 'f', style: 'margin-top:10px' }, [label, h('span', { class: 'pw-w' }, [inp, eye])]), inp: inp };
  }
  function askNewPassword(title, text) {
    var p = pwInput('Contraseña nueva', 'new-password');
    var save = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar contraseña' });
    save.onclick = function () {
      if (p.inp.value.length < 8) { p.inp.focus(); toast('Pon al menos 8 caracteres'); return; }
      busy(save, 'Guardando…');
      nbSetPassword(p.inp.value).then(function () { closeModal(); toast('Contraseña guardada ✓ Ya puedes entrar con ella en cualquier aparato'); }, function (e) { unbusy(save); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: title }), h('p', { class: 'muted', text: text }), p.el,
      h('div', { class: 'bar', style: 'margin-top:14px' }, [save, h('button', { class: 'btn ghost', type: 'button', text: 'Ahora no', onclick: closeModal })])
    ]));
    setTimeout(function () { try { p.inp.focus(); } catch (e) {} }, 60);
  }
  /* Pegar el enlace del correo dentro de la app (en iPhone/iPad el enlace se abre en Safari, no en la app) */
  function nbVerifyLink(text) {
    var m = /[?&#]token=([^&\s]+)/.exec(text), t = /[?&#]type=([a-z_]+)/.exec(text);
    if (!m) return Promise.reject(nbErr('invalid', 400));
    var hash = decodeURIComponent(m[1]), type = t ? t[1] : 'magiclink';
    return nbRaw('/auth/v1/verify', { method: 'POST', body: { type: type, token_hash: hash }, anon: true }).then(function (j) { nbSetSession(j); return nbAfterLoginSoft(); });
  }
  /* Vuelta desde el enlace del correo: la dirección trae la sesión */
  function nbFromHash() {
    var hs = location.hash || '';
    if (!CLOUD || !/access_token=|error_description=/.test(hs)) return;
    var p = {};
    hs.replace(/^#/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) { try { p[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) {} } });
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    var recovery = p.type === 'recovery';
    S.view = recovery ? 'hoy' : 'box';
    if (!p.access_token) { setTimeout(function () { toast('Ese enlace ya no vale o ya se usó. Pide otro.'); }, 900); return; }
    NB.s = { access_token: p.access_token, refresh_token: p.refresh_token || '', expires_at: p.expires_at ? +p.expires_at * 1000 : Date.now() + toNum(p.expires_in, 3600) * 1000, user: null };
    return nbRaw('/auth/v1/user').then(function (u) {
      NB.s.user = { id: u.id, email: u.email || '' }; nbSaveSes();
      render();
      if (recovery) setTimeout(function () { askNewPassword('Pon tu contraseña nueva', 'Con ella entrarás en Wodia desde cualquier aparato.'); }, 400);
      else toast(p.type === 'signup' ? 'Correo confirmado ✓ ¡Bienvenido!' : '¡Dentro! ✓');
      return nbAfterLoginSoft();
    }, function () { NB.s = null; nbSaveSes(); toast('No se pudo entrar con el enlace. Entra con tu correo y contraseña.'); rerender(true); });
  }
  /* Después de entrar: une el diario de este aparato con el de la cuenta y carga el box */
  var nbLinking = null;
  function nbLink() {
    if (nbLinking) return nbLinking;
    nbLinking = nbAfterLogin().then(function (r) { nbLinking = null; return r; }, function (e) { nbLinking = null; NB.err = nbMsg(e); refreshSync(); throw e; });
    return nbLinking;
  }
  function nbAfterLogin() {
    var u = nbUser(); if (!u) return Promise.resolve();
    var linked = nbLinked(), p = Promise.resolve();
    if (linked && linked !== u.id) {
      // este aparato era de otra cuenta: sus datos siguen en su cuenta, aquí se quitan
      NB.applying = true;
      Object.keys(NB_COLS).forEach(function (c) { localWrite(c, {}); localNotify(c); });
      NB.applying = false; NB.pend = {}; nbSavePend();
      try { localStorage.removeItem('cf_box'); } catch (e) {}
      linked = '';
    }
    if (!linked) {
      // primera vez con esta cuenta en este aparato: lo apuntado aquí se sube sin pisar lo más nuevo de la cuenta
      p = nbSelectAll('entrenos', 'select=col,id,data&order=col,id').then(function (rows) {
        var cloud = {};
        rows.forEach(function (r) { cloud[r.col + '/' + r.id] = r.data; });
        Object.keys(NB_COLS).forEach(function (c) {
          var o = localRead(c);
          Object.keys(o).forEach(function (id) {
            var k = c + '/' + id, cd = cloud[k], d = o[id];
            if (!d || typeof d !== 'object') return;
            if (!cd || (c === 'sesiones' && toNum(d.mod, 0) > toNum(cd.mod, 0))) NB.pend[k] = { col: c, id: id, data: d, v: Math.random() };
          });
        });
        nbSavePend();
        try { localStorage.setItem('cf_nube_linked', u.id); } catch (e) {}
      });
    }
    return p.then(function () { return nbPull(true); }).then(function () { nbPerfilLoad(); boxLoad(); });
  }
  function nbLogout() {
    var n = Object.keys(NB.pend).length, me = nbUser(), others = acctList().filter(function (x) { return x.id !== me.id && x.s; });
    ask({ title: 'Cerrar sesión', text: (n ? 'Hay ' + plural(n, 'cambio', 'cambios') + ' sin subir que se perderán. ' : '') + 'Se cierra la sesión de ' + me.email + ' en este aparato. Sus entrenos siguen guardados en su cuenta.' + (others.length ? ' Pasarás a ' + acctLabel(others[0]) + '.' : ''), ok: 'Cerrar sesión', danger: true }).then(function (ok) {
      if (!ok) return;
      pushOff(true).then(function () {
        nbRaw('/auth/v1/logout?scope=local', { method: 'POST' }).catch(function () {});
        nbClearLocal();
        acctDel(me.id);
        NB.s = null; nbSaveSes();
        BX.step = 'login'; if (S.view === 'perfil' || S.view === 'avisos') S.view = 'hoy';
        toast('Sesión cerrada');
        if (others.length) switchAccount(others[0].id); else render();
      });
    });
  }

  /* Diario en la nube: cada cambio se guarda aquí al momento y se sube en cuanto hay internet */
  function nbQueue(col, id, data) {
    if (!CLOUD || !NB_COLS[col] || NB.applying || !(nbOn() || nbLinked())) return;
    NB.pend[col + '/' + id] = { col: col, id: id, data: data || null, v: Math.random() };
    nbSavePend(); nbFlushSoon();
  }
  function nbFlushSoon(ms) { clearTimeout(NB.flushT); NB.flushT = setTimeout(nbFlush, ms == null ? 600 : ms); }
  function nbFlush() {
    if (!nbOn() || NB.flushing) return Promise.resolve();
    var keys = Object.keys(NB.pend); if (!keys.length) return Promise.resolve();
    NB.flushing = true; refreshSync();
    var ups = [], dels = [], jobs = [];
    keys.forEach(function (k) { var p = NB.pend[k]; (p.data ? ups : dels).push([k, p]); });
    function done(list) { list.forEach(function (x) { var cur = NB.pend[x[0]]; if (cur && cur.v === x[1].v) delete NB.pend[x[0]]; }); nbSavePend(); }
    for (var i = 0; i < ups.length; i += 150) (function (chunk) {
      jobs.push(function () { return nbUpsert('entrenos', chunk.map(function (x) { return { col: x[1].col, id: x[1].id, data: x[1].data }; })).then(function () { done(chunk); }); });
    })(ups.slice(i, i + 150));
    dels.forEach(function (x) { jobs.push(function () { return nbDelete('entrenos', 'col=eq.' + qv(x[1].col) + '&id=eq.' + qv(x[1].id)).then(function () { done([x]); }); }); });
    var chain = Promise.resolve();
    jobs.forEach(function (j) { chain = chain.then(j); });
    return chain.then(function () {
      NB.flushing = false; NB.err = '';
      if (Object.keys(NB.pend).length) nbFlushSoon(200);
      refreshSync();
    }, function (e) { NB.flushing = false; NB.err = nbMsg(e); refreshSync(); nbFlushSoon(30000); });
  }
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    var ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (var i = 0; i < ka.length; i++) if (!Object.prototype.hasOwnProperty.call(b, ka[i]) || !same(a[ka[i]], b[ka[i]])) return false;
    return true;
  }
  function nbPull(force) {
    if (!nbOn() || NB.pulling) return Promise.resolve();
    if (nbLinked() !== nbUser().id) return nbLink();
    if (!force && Date.now() - NB.lastPull < 30000) return Promise.resolve();
    NB.pulling = true;
    return nbFlush().then(function () { return nbSelectAll('entrenos', 'select=col,id,data&order=col,id'); }).then(function (rows) {
      NB.pulling = false; NB.lastPull = Date.now();
      var by = {};
      Object.keys(NB_COLS).forEach(function (c) { by[c] = {}; });
      rows.forEach(function (r) { if (by[r.col] && okId(r.id) && r.data && typeof r.data === 'object') by[r.col][r.id] = r.data; });
      NB.applying = true;
      Object.keys(by).forEach(function (c) {
        var o = by[c];
        Object.keys(NB.pend).forEach(function (k) { var p = NB.pend[k]; if (p.col !== c) return; if (p.data) o[p.id] = p.data; else delete o[p.id]; });
        if (!same(localRead(c), o)) { localWrite(c, o); localNotify(c); }
      });
      NB.applying = false;
      refreshSync(); plLoad();
    }, function (e) { NB.pulling = false; NB.applying = false; NB.err = nbMsg(e); refreshSync(); });
  }
  function syncText() {
    if (!nbOn()) return '';
    var n = Object.keys(NB.pend).length;
    if (n && NB.err) return 'Hay ' + plural(n, 'cambio', 'cambios') + ' por subir. ' + NB.err;
    if (n) return 'Subiendo ' + plural(n, 'cambio', 'cambios') + '…';
    return 'Tu diario está guardado en tu cuenta ✓';
  }
  function refreshSync() { var el = $('#nb-sync'); if (el) { el.textContent = syncText(); el.classList.toggle('warn', !!(NB.err && Object.keys(NB.pend).length)); } }

  /* ---------- el box ---------- */
  var BX = { boxes: [], cur: null, mem: [], me: null, wods: {}, res: {}, pub: {}, date: '', loaded: false, loading: false, err: '', step: 'mail', email: '', sentAt: 0, draft: {}, rx: {}, poll: 0, hor: [], weeks: {}, tab: 'dia', wk: '', mes: '', resv: {}, resvLd: {}, rsOpen: {} };
  BX.reset = function () { BX.hf = null; BX.tipos = []; BX.ct = {}; discRegBox([]); BX.resv = {}; BX.resvLd = {}; BX.rsOpen = {}; BX.hor = []; BX.weeks = {}; BX.tab = 'dia'; BX.wk = ''; BX.mes = ''; BX.perf = {}; BX.admin = false; BX.mine = {}; BX.adm = null; BX.admRes = null; BX.admCt = null; BX.admAt = 0; BX.admLd = false; BX.admErr = ''; BX.actQ = ''; BX.actF = 'todas'; BX.actMore = false; BX.admAltMore = false; BX.admQ = ''; BX.admOpen = {}; BX.admDu = null; BX.duF = ''; BX.boxes = []; BX.cur = null; BX.mem = []; BX.me = null; BX.wods = {}; BX.res = {}; BX.pub = {}; BX.loaded = false; BX.loading = false; BX.err = ''; BX.draft = {}; BX.rx = {}; BX.an = null; BX.anDraft = null; BX.mb = null; BX.fold = {}; BX.rkOpen = {}; BX.ind = null; BX.indF = 'pend'; BX.indMore = false; BX.dr = null; BX.rf = {}; BX.inact = null; BX.tf = null; BX.tfs = null; BX.tfF = 'todos'; BX.tfQ = ''; BX.sedes = []; BX.sedeF = null; BX.teles = []; };
  /* ---------- Alumno de un box: solo ve lo que publica su box ---------- */
  function stuCached() { try { var u = nbUser(); return !!u && localStorage.getItem('cf_alumno') === u.id; } catch (e) { return false; } }
  function stuMode() {
    if (!CLOUD || !nbOn()) return false;
    if (!BX.loaded) return stuCached();
    return !!(BX.cur && BX.me && BX.me.rol === 'alumno');
  }
  function stuRemember() {
    try { if (BX.cur && BX.me && BX.me.rol === 'alumno') localStorage.setItem('cf_alumno', nbUser().id); else localStorage.removeItem('cf_alumno'); } catch (e) {}
    try { localStorage.setItem('cf_rolok', nbUser().id); } catch (e) {}
  }
  // La primera vez que se entra en este móvil todavía no se sabe qué tipo de cuenta es: se espera a saberlo
  function roleUnknown() {
    if (!CLOUD || !nbOn() || BX.loaded || BX.err) return false;
    try { return localStorage.getItem('cf_rolok') !== nbUser().id; } catch (e) { return false; }
  }
  function boxOpenDay(d) { BX.tab = 'dia'; if (stuMode()) S.view = 'hoy'; boxGo(d); scrTo(0); }
  function boxCoach() { return !!(nbOn() && BX.cur && BX.me && BX.me.rol === 'coach'); }
  function boxIn() { return !!(nbOn() && BX.cur && BX.me && (BX.me.rol === 'coach' || BX.me.rol === 'alumno')); }
  function boxMembers() { return BX.mem.filter(function (m) { return m.rol !== 'pendiente'; }); }
  function boxPending() { return BX.mem.filter(function (m) { return m.rol === 'pendiente'; }); }
  function rerender(force) {
    if (modalEl && S.view !== 'edit') S.rrPend = true;
    if (S.view === 'edit' || modalEl || TM.plan) return;
    var a = document.activeElement;
    if (!force && a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && $('#app').contains(a)) return;
    render();
  }
  function boxLoad() {
    if (!nbOn()) return Promise.resolve();
    BX.loading = true;
    var u = nbUser();
    actHoy();
    return nbRpc('reclamar').catch(function () { return 0; }).then(function () {
      return Promise.all([
        nbRpc('soy_admin').catch(function () { return false; }),
        nbSelect('miembros', 'select=box_id,rol,nombre&user_id=eq.' + u.id),
        nbSelect('boxes', 'select=*&order=nombre')
      ]);
    }).then(function (r) {
      BX.admin = r[0] === true; admRemember();
      BX.mine = {}; r[1].forEach(function (m) { BX.mine[m.box_id] = m.rol; });
      BX.boxes = r[2].filter(function (b) { return BX.mine[b.id]; });
      var want = ''; try { want = localStorage.getItem('cf_box') || ''; } catch (e) {}
      var ok = BX.boxes.filter(function (b) { return BX.mine[b.id] !== 'pendiente'; });
      BX.cur = BX.boxes.filter(function (b) { return b.id === want; })[0] || ok[0] || BX.boxes[0] || null;
      if (!BX.cur) return;
      try { localStorage.setItem('cf_box', BX.cur.id); } catch (e) {}
      if (BX.cur.pausado) { BX.mem = []; BX.me = { rol: 'pausa' }; return; }
      if (BX.mine[BX.cur.id] === 'pendiente') { BX.mem = []; BX.me = { rol: 'pendiente' }; return; }
      return boxLoadCur();
    }).then(function () { BX.loading = false; BX.loaded = true; BX.err = ''; stuRemember(); rerender(true); chSum(); cpCheck(); inactLoad(); anAfterBox(); }, function (e) { BX.loading = false; BX.err = nbMsg(e); rerender(true); anAfterBox(); });
  }
  function anAfterBox() { if (NB.anWait) { NB.anWait = false; setTimeout(anCheck, 300); } }
  function tiposLoad(id) { return nbSelect('tipos_clase', 'select=id,clave,nombre,color,hasta,creado&box_id=eq.' + id + '&order=creado'); }
  function boxLoadCur() {
    var id = BX.cur.id, u = nbUser();
    return Promise.all([
      nbSelect('miembros', 'select=*&box_id=eq.' + id + '&order=nombre'),
      nbSelect('wods', 'select=id,fecha&box_id=eq.' + id + '&fecha=gte.' + addDays(todayStr(), -60) + '&order=fecha'),
      nbSelect('horario', 'select=*&box_id=eq.' + id + '&order=dia,inicio').catch(function () { return []; }),
      nbSelect('sedes', 'select=*&box_id=eq.' + id + '&order=orden,creado').catch(function () { return []; }),
      nbSelect('teles', 'select=*&box_id=eq.' + id + '&order=nombre').catch(function () { return []; }),
      tiposLoad(id).catch(function () { return []; })
    ]).then(function (r) {
      BX.hor = r[2] || []; BX.sedes = r[3] || []; BX.teles = r[4] || []; BX.tipos = r[5] || []; discRegBox(BX.tipos);
      BX.mem = r[0];
      BX.me = BX.mem.filter(function (m) { return m.user_id === u.id; })[0] || null;
      BX.pub = {}; r[1].forEach(function (w) { BX.pub[w.id] = w.fecha; });
      return boxLoadPerf().then(function () { return boxLoadDay(BX.date || todayStr()); });
    });
  }
  function boxLoadPerf() {
    if (!BX.cur) return Promise.resolve();
    return nbRpc('perfiles_box', { p_box: BX.cur.id }).then(function (j) { BX.perf = {}; (Array.isArray(j) ? j : []).forEach(function (x) { BX.perf[x.user_id] = x; }); }, function () {});
  }
  function boxLoadDay(d, keepDate) {  // keepDate: cargar ese día sin cambiar el día que se está viendo
    if (!keepDate) BX.date = d;
    if (!BX.cur) return Promise.resolve();
    var id = BX.cur.id;
    return nbSelect('wods', 'select=*&box_id=eq.' + id + '&fecha=eq.' + d).then(function (ws) {
      BX.wods[d] = ws.filter(function (w) { return okId(w.id); }).map(function (w) { return { id: w.id, fecha: w.fecha, editor: w.editor || null, act: w.actualizado || null, s: normSes(w.id, Object.assign({}, w.sesion || {}, { fecha: w.fecha })) }; }).sort(function (a, b) { return sesCmp(a.s, b.s); });
      if (boxCoach()) { BX.wods[d].forEach(function (w) { BX.pub[w.id] = w.fecha; }); wodSyncDiary(BX.wods[d]); }
      if (!BX.wods[d].length) return;
      return boxLoadRes(BX.wods[d]);
    });
  }
  function boxLoadRes(list) {
    var ids = list.map(function (w) { return '"' + qv(w.id) + '"'; }).join(',');
    return nbSelect('resultados', 'select=*&box_id=eq.' + BX.cur.id + '&wod_id=in.(' + ids + ')&order=actualizado').then(function (rs) {
      list.forEach(function (w) { BX.res[w.id] = []; });
      rs.forEach(function (r) { (BX.res[r.wod_id] = BX.res[r.wod_id] || []).push(r); });
      // alguien nuevo en el ranking: se recarga la lista de miembros
      var known = {}; BX.mem.forEach(function (m) { known[m.user_id] = 1; });
      if (rs.some(function (r) { return !known[r.user_id]; })) return nbSelect('miembros', 'select=*&box_id=eq.' + BX.cur.id + '&order=nombre').then(function (m) { BX.mem = m; return boxLoadPerf(); });
    });
  }
  function boxGo(d) {
    BX.date = d; render();
    boxLoadDay(d).then(function () { rerender(true); }, function (e) { toast(nbMsg(e)); });
  }
  function boxRefresh() {
    if (!boxIn() || !BX.wods[BX.date]) return;
    var id = BX.cur.id;
    Promise.all([
      nbSelect('miembros', 'select=*&box_id=eq.' + id + '&order=nombre'),
      nbSelect('boxes', 'select=*&id=eq.' + id).catch(function () { return []; }),
      nbSelect('horario', 'select=*&box_id=eq.' + id + '&order=dia,inicio').catch(function () { return null; }),
      nbSelect('sedes', 'select=*&box_id=eq.' + id + '&order=orden,creado').catch(function () { return null; }),
      nbSelect('teles', 'select=*&box_id=eq.' + id + '&order=nombre').catch(function () { return null; }),
      tiposLoad(id).catch(function () { return null; })
    ]).then(function (r) {
      BX.mem = r[0]; if (r[3]) BX.sedes = r[3]; if (r[4]) BX.teles = r[4]; if (r[5]) { BX.tipos = r[5]; discRegBox(BX.tipos); }
      if (r[1] && r[1][0] && BX.cur && BX.cur.id === id) Object.assign(BX.cur, r[1][0]);
      if (r[2]) BX.hor = r[2];
      if (stuMode() && S.view === 'box') mbLoad(true);
      return boxLoadPerf();
    }, function () {}).then(function () { return boxLoadDay(BX.date); }).then(function () { return boxWeekResv(BX.date, true).catch(function () {}); }).then(function () { return BX.tab === 'anuncios' && boxCoach() ? anLoadBox(true).catch(function () {}) : null; }).then(function () { return (stuMode() && /^(hoy|box)$/.test(S.view)) || (boxCoach() && S.view === 'box' && BX.tab === 'ind') ? indLoad(true) : null; }).then(function () { return boxCoach() && S.view === 'box' ? drLoad(true) : null; }).then(function () { if (S.view === 'box' || (stuMode() && /^(hoy|day)$/.test(S.view))) rerender(false); }, function () {});
  }
  function boxPoll() {
    clearInterval(BX.poll);
    BX.poll = setInterval(function () { if ((S.view === 'box' || (stuMode() && S.view === 'hoy')) && document.visibilityState === 'visible' && !modalEl && !TM.plan) boxRefresh(); }, 30000);
  }

  /* El coach publica una sesión de su diario en el box (si ya estaba, se actualiza) */
  function boxPublish(s, quiet) {
    if (!boxCoach()) return Promise.resolve();
    var ses = serialize(JSON.parse(JSON.stringify(s)));
    ses.bloques = ses.bloques.map(function (b) { return Object.assign({}, b, { res: '' }); });
    var old = BX.pub[s.id];
    return nbUpsert('wods', [{ box_id: BX.cur.id, id: s.id, fecha: s.fecha, sesion: ses }]).then(function () {
      BX.pub[s.id] = s.fecha;
      if (old && old !== s.fecha) delete BX.wods[old];
      delete BX.wods[s.fecha];
      BX.weeks = {};
      if (quiet === 'silent') {}
      else if (!quiet) toast((old ? 'Actualizado' : 'Publicado') + ' en ' + BX.cur.nombre + ' ✓');
      else toast('Actualizado también en el box ✓');
      if (BX.date === s.fecha) return boxLoadDay(s.fecha);
    }).then(function () { rerender(true); }, function (e) { toast('No se pudo publicar. ' + nbMsg(e)); });
  }
  /* ---------- Coach: eliminar un entreno (del box, de su diario o de los dos) ---------- */
  function boxDropWod(w) {
    if (drGet(w.id)) { nbRpc('borrador_borrar', { p_box: BX.cur.id, p_id: w.id }).catch(function () {}); drDrop(w.id); }  // sus cambios en borrador también
    return nbDelete('wods', 'box_id=eq.' + BX.cur.id + '&id=eq.' + qv(w.id)).then(function () {
      delete BX.pub[w.id]; delete BX.res[w.id]; BX.weeks = {};
      BX.wods[w.fecha] = (BX.wods[w.fecha] || []).filter(function (x) { return x.id !== w.id; });
    });
  }
  function dropOwn(s) {
    delete Q[s.id];
    if (S.editing && S.editing.id === s.id) { if (S.timer) { clearTimeout(S.timer); S.timer = 0; } S.editing = null; }
    return Store.del('sesiones', s.id);
  }
  function coachDelete(w, own) {
    var name = '«' + ((w && w.s.titulo) || (own && own.titulo) || (w && tagOf(w.s)) || (own && tagOf(own)) || 'este entreno') + '»';
    var who = {}; if (w) (BX.res[w.id] || []).forEach(function (r) { who[r.user_id] = 1; });
    var nr = Object.keys(who).length;
    function done(msg) { toast(msg); render(); }
    function fail(e) { toast(nbMsg(e)); }
    if (!w) {
      ask({ title: 'Eliminar sesión', text: 'Se borrará ' + name + ' de tu diario. No se puede deshacer.', ok: 'Eliminar', danger: true }).then(function (ok) {
        if (ok) dropOwn(own).then(function () { done('Sesión eliminada'); }, function () { toast('No se pudo borrar'); });
      });
      return;
    }
    var warn = nr ? ' Se borrarán también los resultados de ' + plural(nr, 'persona', 'personas') + '.' : '';
    var btns = [
      h('button', { class: 'btn danger wide', type: 'button', text: own ? 'Eliminar del box y de mi diario' : 'Eliminar del box', onclick: function (ev) {
        busy(ev.currentTarget, 'Eliminando…');
        boxDropWod(w).then(function () { return own ? dropOwn(own) : null; }).then(function () { closeModal(); done('Entreno eliminado'); }, function (e) { closeModal(); fail(e); });
      } })
    ];
    if (own) btns.push(h('button', { class: 'btn wide', type: 'button', text: 'Quitar solo del box (sigue en mi diario)', onclick: function (ev) {
      busy(ev.currentTarget, 'Quitando…');
      boxDropWod(w).then(function () { closeModal(); done('Quitado del box. Sigue en tu diario'); }, function (e) { closeModal(); fail(e); });
    } }));
    btns.push(h('button', { class: 'btn ghost wide', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } }));
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Eliminar entreno' }),
      h('p', { class: 'muted', text: 'Los alumnos dejarán de ver ' + name + ' del ' + DL[wd(w.fecha)] + ' ' + dayNum(w.fecha) + '.' + warn }),
      h('div', { class: 'del-opts' }, btns)
    ]));
  }
  function boxUnpublish(w) {
    ask({ title: 'Quitar del box', text: 'Se quitará «' + (w.s.titulo || 'este entreno') + '» del box y también los resultados que hayan apuntado. Tu sesión sigue en tu diario.', ok: 'Quitar', danger: true }).then(function (ok) {
      if (!ok) return;
      nbDelete('wods', 'box_id=eq.' + BX.cur.id + '&id=eq.' + qv(w.id)).then(function () {
        delete BX.pub[w.id]; delete BX.res[w.id]; BX.weeks = {};
        BX.wods[w.fecha] = (BX.wods[w.fecha] || []).filter(function (x) { return x.id !== w.id; });
        toast('Quitado del box'); render();
      }, function (e) { toast(nbMsg(e)); });
    });
  }
  function boxCopyId(w) { return 'bx-' + String(BX.cur.id).slice(0, 8) + '-' + w.id.slice(0, 90); }
  function myRes(w) {
    var me = nbUser().id, o = {};
    (BX.res[w.id] || []).forEach(function (r) { if (r.user_id === me) o[r.bloque] = r; });
    return o;
  }
  function resText(r) { return r.valor + (r.rx ? ' · RX' : ' · Escalado'); }
  /* Guarda el WOD del box en tu diario, con tus resultados */
  function boxToDiary(w) {
    var id = boxCopyId(w), old = findSes(id), mine = myRes(w);
    var c = JSON.parse(JSON.stringify(w.s));
    c.id = id; c.creado = old ? old.creado : Date.now(); c.mod = Date.now();
    if (!c.titulo) c.titulo = 'WOD · ' + BX.cur.nombre;
    c.bloques.forEach(function (b, bi) { if (mine[bi]) b.res = resText(mine[bi]); else if (old && old.bloques[bi]) b.res = old.bloques[bi].res; });
    flushSave(c).then(function () { toast(old ? 'Actualizado en tu diario ✓' : 'Guardado en tu diario ✓'); rerender(true); }, function () { toast('No se pudo guardar en tu diario'); });
  }
  function boxSaveRes(w, bi, valor, rx, btn, det) {
    valor = String(valor || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    var me = nbUser().id, key = w.id + '/' + bi;
    var job = valor ? nbUpsert('resultados', [{ box_id: BX.cur.id, wod_id: w.id, bloque: bi, valor: valor, rx: !!rx, det: det || null }]) :
      nbDelete('resultados', 'box_id=eq.' + BX.cur.id + '&wod_id=eq.' + qv(w.id) + '&bloque=eq.' + bi + '&user_id=eq.' + me);
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    job.then(function () { return boxLoadRes([w]); }).then(function () {
      delete BX.draft[key]; delete BX.rx[key]; if (BX.rf) delete BX.rf[key];
      toast(valor ? 'Resultado guardado ✓' : 'Resultado quitado');
      // si ya tenías este WOD en tu diario, también se apunta allí
      var cp = findSes(boxCopyId(w));
      if (cp && cp.bloques[bi]) { var c = JSON.parse(JSON.stringify(cp)); c.bloques[bi].res = valor ? resText({ valor: valor, rx: !!rx }) : ''; c.mod = Date.now(); flushSave(c); }
      if (valor && w.s.bloques[bi] && w.s.bloques[bi].tipo === 'rm') { var c2 = JSON.parse(JSON.stringify(w.s)); c2.bloques.forEach(function (b, i) { b.res = i === bi ? valor : ''; }); checkNewRm(c2); }
      render();
    }, function (e) { if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; } toast(nbMsg(e)); });
  }

  /* Ranking: cada tipo de bloque se puntúa según su definición (el coach puede cambiarlo en un bloque concreto) */
  var PUNT = {
    tiempo: ['Tiempo', 'Gana el más rápido. Los que no acaban en el tiempo límite van detrás, por repeticiones hechas.'],
    rondas: ['Rondas + reps', 'Gana quien haga más rondas; si empatan, más repeticiones.'],
    minutos: ['Minutos completados', 'Gana quien complete más minutos (o intervalos) dentro de su tiempo.'],
    deathby: ['Minutos + reps', 'Gana quien aguante más minutos; si empatan, más repeticiones en el minuto que no completó.'],
    tabata: ['Peor ronda de cada ejercicio', 'Se suma la ronda más baja de cada ejercicio. Gana quien sume más.'],
    kilos: ['Kilos', 'Gana quien levante más peso.'],
    reps: ['Repeticiones', 'Gana quien haga más repeticiones.'],
    metros: ['Metros', 'Gana quien haga más metros.'],
    calorias: ['Calorías', 'Gana quien haga más calorías.']
  };
  var PUNT_DEF = { fortime: 'tiempo', rft: 'tiempo', chipper: 'tiempo', escalera: 'tiempo', amrap: 'rondas', emom: 'minutos', deathby: 'deathby', tabata: 'tabata', rm: 'kilos', series: 'kilos', emomf: 'kilos', intervalos: 'reps' };
  var PUNT_ALT = ['tiempo', 'rondas', 'reps', 'kilos', 'minutos', 'metros', 'calorias'];  // lo que el coach puede elegir a mano
  // En fuerza solo hay resultado y ranking si es 1RM (series, EMOM de fuerza, 3RM, 5RM… no)
  function conRanking(b) {
    if (!b || !PUNT_DEF[b.tipo] || b.tipo === 'series' || b.tipo === 'emomf') return false;
    if (b.tipo === 'rm') { var rr = pnum((b.wod || {}).rmReps); return !(rr > 1); }
    return true;
  }
  function puntOf(b) { var d = PUNT_DEF[b && b.tipo]; if (!d) return null; var p = b.wod && b.wod.punt; return p && (p === d || PUNT_ALT.indexOf(p) >= 0) ? p : d; }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n >= 0 ? n : null; }
  // cuántos minutos o intervalos tiene un EMOM (minutos ÷ cada cuánto)
  function emomTotal(b) { var d = num(b.wod && b.wod.dur), c = num(b.wod && b.wod.cada) || 1; return d && c ? Math.floor(d / c) : null; }
  function tabataEx(b) { return (b.ejercicios || []).map(function (e) { return (e.nombre || '').trim(); }).filter(Boolean); }
  // Del formulario (o del cronómetro) al resultado: texto para enseñar + datos para ordenar
  function resBuild(m, f, b) {
    var d = { m: m };
    if (m === 'tiempo') {
      if (f.cap) { var r = num(f.reps); if (r == null) return null; d.fin = false; d.reps = Math.round(r); return { det: d, valor: 'CAP · ' + d.reps + ' reps' }; }
      var mi = num(f.min) || 0, se = num(f.seg) || 0; if (!mi && !se) return null; if (se >= 60) return { err: 'Los segundos van de 0 a 59.' };
      d.fin = true; d.t = Math.round(mi * 60 + se); return { det: d, valor: Math.floor(d.t / 60) + ':' + p2(d.t % 60) };
    }
    if (m === 'rondas') { var ro = num(f.r), rp = num(f.reps) || 0; if (ro == null && !rp) return null; d.r = Math.round(ro || 0); d.reps = Math.round(rp); return { det: d, valor: d.r + ' + ' + d.reps }; }
    if (m === 'minutos') {
      var tot = emomTotal(b), ud = num(b.wod && b.wod.cada) > 1 ? 'intervalos' : 'min';
      if (tot && f.modo === 'todo') { d.ok = tot; d.de = tot; return { det: d, valor: tot + '/' + tot + ' ' + ud }; }
      if (tot && f.modo === 'fallos') {
        var fl = (f.fail || []).filter(function (x) { return x >= 1 && x <= tot; }).sort(function (a, c) { return a - c; });
        if (!fl.length) return { err: 'Toca los minutos que no completaste (o pulsa «Completé todos»).' };
        d.ok = tot - fl.length; d.de = tot; d.fail = fl; return { det: d, valor: d.ok + '/' + tot + ' ' + ud };
      }
      var ok = num(f.ok), de = num(f.de) || tot; if (ok == null) return null; d.ok = Math.round(ok); if (de) { d.de = Math.round(de); if (d.ok > d.de) return { err: 'No puedes completar más de ' + d.de + '.' }; }
      return { det: d, valor: d.ok + (d.de ? '/' + d.de : '') + ' ' + ud };
    }
    if (m === 'deathby') { var mn = num(f.min); if (mn == null) return null; d.min = Math.round(mn); d.reps = Math.round(num(f.reps) || 0); return { det: d, valor: d.min + ' min' + (d.reps ? ' + ' + d.reps + ' reps' : '') }; }
    if (m === 'tabata') {
      var n = Math.max(1, tabataEx(b).length), arr = [];
      for (var i = 0; i < n; i++) { var x = num(f['e' + i]); if (x == null) return null; arr.push(Math.round(x)); }
      d.ex = arr; d.tot = arr.reduce(function (a, c) { return a + c; }, 0);
      var tx = arr.length > 1 ? d.tot + ' (' + arr.join(' · ') + ')' : d.tot + ' reps';
      return { det: d, valor: tx.length > 40 ? d.tot + ' reps' : tx };
    }
    if (m === 'kilos') { var kg = num(f.n); if (!kg) return null; d.kg = Math.round(kg * 100) / 100; return { det: d, valor: String(d.kg).replace('.', ',') + ' kg' }; }
    var v = num(f.n); if (v == null) return null; d.n = Math.round(v * 10) / 10;
    return { det: d, valor: d.n.toLocaleString('es-ES') + (m === 'metros' ? ' m' : m === 'calorias' ? ' cal' : ' reps') };
  }
  // Para ordenar: cuanto más alto, mejor
  function resKey(m, det) {
    if (!det || det.m !== m) return null;
    if (m === 'tiempo') return det.fin ? 1e9 - (+det.t || 0) : (+det.reps || 0);
    if (m === 'rondas') return (+det.r || 0) * 10000 + (+det.reps || 0);
    if (m === 'minutos') return +det.ok || 0;
    if (m === 'deathby') return (+det.min || 0) * 10000 + (+det.reps || 0);
    if (m === 'tabata') return +det.tot || 0;
    if (m === 'kilos') return +det.kg || 0;
    return +det.n || 0;
  }
  // Resultados antiguos (texto libre): se leen los números como antes
  var RE_TODO = /complet|hech[oa]|todo|terminad|acabad|^\s*(s[ií]|ok|✓)\s*$/i;
  function rankKeyText(m, v, b) {
    var s = String(v || '').toLowerCase(), nums = (s.match(/\d+(?:[.,]\d+)?/g) || []).map(function (x) { return parseFloat(x.replace(',', '.')); });
    if (!nums.length) return m === 'minutos' && RE_TODO.test(s) ? (emomTotal(b) || 999) : null;
    if (m === 'tiempo') {
      var cap = /cap|l[ií]mite/.test(s), t = /(\d+)\s*(?::|'|’|min)\s*(\d{1,2})(?:\s*:\s*(\d{1,2}))?/.exec(s);
      if (t && !cap) return 1e9 - (t[3] != null ? (+t[1]) * 3600 + (+t[2]) * 60 + (+t[3]) : (+t[1]) * 60 + (+t[2]));
      return cap ? nums[nums.length - 1] : nums[0];
    }
    if (m === 'rondas' || m === 'deathby') return nums[0] * 10000 + (nums[1] || 0);
    return nums[0];
  }
  function rankKey(b, r) { var m = puntOf(b) || 'reps', k = resKey(m, r.det); return k != null ? k : rankKeyText(m, r.valor, b); }
  function rankList(b, rows) {
    var withK = rows.map(function (r, i) { return { r: r, k: rankKey(b, r), i: i }; });
    withK.sort(function (a, c) { if (a.k == null && c.k == null) return a.i - c.i; if (a.k == null) return 1; if (c.k == null) return -1; return c.k - a.k || a.i - c.i; });
    var pos = 0, last = null;
    withK.forEach(function (x, i) { if (x.k == null) { x.pos = null; return; } if (last === null || x.k !== last) { pos = i + 1; last = x.k; } x.pos = pos; });
    return withK;
  }
  // Rellenar las casillas desde un resultado guardado o desde lo que trae el cronómetro
  function resFields(m, r, txt, b) {
    var f = {}, d = r && r.det && r.det.m === m ? r.det : null;
    if (d) {
      if (m === 'tiempo') { if (d.fin) { f.min = String(Math.floor(d.t / 60)); f.seg = String(d.t % 60); } else { f.cap = true; f.reps = String(d.reps); } }
      else if (m === 'rondas') { f.r = String(d.r); f.reps = String(d.reps); }
      else if (m === 'minutos') { var tt = emomTotal(b); if (tt && d.de === tt && d.ok === tt) f.modo = 'todo'; else if (tt && d.de === tt && d.fail && d.fail.length) { f.modo = 'fallos'; f.fail = d.fail.slice(); } else { f.modo = 'num'; f.ok = String(d.ok); if (d.de) f.de = String(d.de); } }
      else if (m === 'deathby') { f.min = String(d.min); f.reps = d.reps ? String(d.reps) : ''; }
      else if (m === 'tabata') (d.ex || []).forEach(function (x, i) { f['e' + i] = String(x); });
      else f.n = String(m === 'kilos' ? d.kg : d.n);
      return f;
    }
    var s = String(txt != null ? txt : r ? r.valor : '' || ''), nums = (s.match(/\d+(?:[.,]\d+)?/g) || []);
    if (!s) return f;
    if (m === 'tiempo') { if (/cap/i.test(s)) { f.cap = true; if (nums.length) f.reps = nums[nums.length - 1]; } else { var t = /(\d+)\s*[:'’]\s*(\d{1,2})/.exec(s); if (t) { f.min = t[1]; f.seg = String(+t[2]); } } }
    else if (m === 'rondas' || m === 'deathby') { if (m === 'rondas') { f.r = nums[0] || ''; f.reps = nums[1] || ''; } else { f.min = nums[0] || ''; f.reps = nums[1] || ''; } }
    else if (m === 'minutos') { if (!nums.length && RE_TODO.test(s) && emomTotal(b)) f.modo = 'todo'; else { f.modo = 'num'; f.ok = nums[0] || ''; if (nums[1]) f.de = nums[1]; } }
    else if (m === 'tabata') nums.slice(0, Math.max(1, tabataEx(b).length)).forEach(function (x, i) { f['e' + i] = x; });
    else f.n = nums[0] || '';
    return f;
  }
  // Las casillas según cómo se puntúa el bloque
  function resForm(m, b, f, onChange) {
    function box(k, lab, ph, mode, unit) {
      var inp = h('input', { class: 'i', value: f[k] || '', placeholder: ph || '0', inputmode: mode || 'numeric', maxlength: '7', autocomplete: 'off', 'aria-label': lab, 'data-k': k });
      inp.addEventListener('input', function () { f[k] = inp.value; onChange(); });
      return h('label', { class: 'rf-f' }, [h('span', { class: 'rf-l', text: lab }), unit ? h('span', { class: 'rf-u' }, [inp, h('i', { text: unit })]) : inp]);
    }
    if (m === 'tiempo') {
      var capB = h('button', { class: 'chip cp-f rf-cap', type: 'button', 'aria-pressed': f.cap ? 'true' : 'false', text: 'No acabé (time cap)' });
      var wrap = h('div', { class: 'rf' });
      var pinta = function () {
        wrap.textContent = '';
        wrap.appendChild(f.cap ? box('reps', 'Repeticiones hechas', '150') : h('div', { class: 'rf-row' }, [box('min', 'Minutos', '12'), h('b', { class: 'rf-sep', 'aria-hidden': 'true', text: ':' }), box('seg', 'Segundos', '34')]));
        wrap.appendChild(capB);
      };
      capB.onclick = function () { f.cap = !f.cap; capB.setAttribute('aria-pressed', f.cap ? 'true' : 'false'); pinta(); onChange(); };
      pinta(); return wrap;
    }
    if (m === 'rondas') return h('div', { class: 'rf' }, h('div', { class: 'rf-row' }, [box('r', 'Rondas', '5'), h('b', { class: 'rf-sep', 'aria-hidden': 'true', text: '+' }), box('reps', 'Reps', '12')]));
    if (m === 'minutos') {
      var tot = emomTotal(b), inter = num(b.wod && b.wod.cada) > 1, lab = inter ? 'Intervalos completados' : 'Minutos completados';
      // sin saber cuántos minutos tiene el bloque: se escribe el número
      if (!tot || f.modo === 'num') return h('div', { class: 'rf' }, h('div', { class: 'rf-row' }, [box('ok', lab, tot ? String(tot) : '10'), tot ? h('span', { class: 'rf-de', text: 'de ' + tot }) : box('de', 'De', '12')]));
      var em = h('div', { class: 'rf rf-emom' });
      var pintaE = function () {
        em.textContent = '';
        var todo = h('button', { class: 'chip cp-f rf-todo', type: 'button', 'aria-pressed': f.modo === 'todo' ? 'true' : 'false', text: '✓ Completé ' + (inter ? 'todos los intervalos' : 'todos los minutos') + ' (' + tot + '/' + tot + ')' });
        var fal = h('button', { class: 'chip cp-f', type: 'button', 'aria-pressed': f.modo === 'fallos' ? 'true' : 'false', text: 'Fallé ' + (inter ? 'algún intervalo' : 'algún minuto') });
        todo.onclick = function () { f.modo = f.modo === 'todo' ? '' : 'todo'; pintaE(); onChange(); };
        fal.onclick = function () { f.modo = f.modo === 'fallos' ? '' : 'fallos'; f.fail = f.fail || []; pintaE(); onChange(); };
        em.appendChild(h('div', { class: 'cp-fl' }, [todo, fal]));
        if (f.modo === 'fallos') {
          var fails = f.fail = f.fail || [];
          em.appendChild(h('p', { class: 'rf-h', text: 'Toca ' + (inter ? 'los intervalos' : 'los minutos') + ' en los que no hiciste las reps que tocaban:' }));
          var cnt = h('p', { class: 'rf-cnt', 'aria-live': 'polite' });
          var upd = function () { cnt.textContent = 'Completados: ' + (tot - fails.length) + ' de ' + tot; };
          var grid = h('div', { class: 'rf-mins', role: 'group', 'aria-label': inter ? 'Intervalos' : 'Minutos' });
          for (var i = 1; i <= tot; i++) (function (n) {
            var bad = fails.indexOf(n) >= 0;
            var bt = h('button', { class: 'rf-min' + (bad ? ' bad' : ''), type: 'button', 'aria-pressed': bad ? 'true' : 'false', 'aria-label': (inter ? 'Intervalo ' : 'Minuto ') + n + (bad ? ': no completado' : ': completado') }, [h('b', { text: String(n) }), h('i', { 'aria-hidden': 'true', text: bad ? '✗' : '✓' })]);
            bt.onclick = function () {
              var k = fails.indexOf(n); if (k >= 0) fails.splice(k, 1); else fails.push(n);
              var nb = fails.indexOf(n) >= 0; bt.classList.toggle('bad', nb); bt.setAttribute('aria-pressed', nb ? 'true' : 'false');
              bt.setAttribute('aria-label', (inter ? 'Intervalo ' : 'Minuto ') + n + (nb ? ': no completado' : ': completado')); bt.lastChild.textContent = nb ? '✗' : '✓';
              upd(); onChange();
            };
            grid.appendChild(bt);
          })(i);
          em.appendChild(grid); upd(); em.appendChild(cnt);
        }
      };
      pintaE(); return em;
    }
    if (m === 'deathby') return h('div', { class: 'rf' }, h('div', { class: 'rf-row' }, [box('min', 'Último minuto completo', '11'), h('b', { class: 'rf-sep', 'aria-hidden': 'true', text: '+' }), box('reps', 'Reps del siguiente', '0')]));
    if (m === 'tabata') {
      var ex = tabataEx(b); if (!ex.length) ex = [''];
      return h('div', { class: 'rf' }, [h('p', { class: 'rf-h', text: ex.length > 1 ? 'Tu peor ronda (la que menos reps hiciste) de cada ejercicio:' : 'Tu peor ronda (la que menos reps hiciste):' }),
        h('div', { class: 'rf-row wrap' }, ex.map(function (n, i) { return box('e' + i, n || 'Reps', '12'); }))]);
    }
    if (m === 'kilos') return h('div', { class: 'rf' }, box('n', b.tipo === 'rm' ? 'Mejor marca' : 'Peso', '100', 'decimal', 'kg'));
    return h('div', { class: 'rf' }, box('n', PUNT[m][0], m === 'metros' ? '2000' : '150', 'decimal', m === 'metros' ? 'm' : m === 'calorias' ? 'cal' : 'reps'));
  }
  var RES_PH = { fortime: '12:34 o CAP + 20', rft: '12:34 o CAP + 20', chipper: '18:20 o CAP + 30', escalera: '9:45', amrap: '5 + 12', rm: '100 kg', series: '80 kg', emomf: '70 kg', deathby: '12', tabata: '64 reps', emom: 'Completado', intervalos: 'Resultado' };
  function memPerf(id) { return (BX.perf && BX.perf[id]) || null; }
  function memName(id) {
    var p = memPerf(id); if (p) return shortName(p.nombre, p.inicial);
    for (var i = 0; i < BX.mem.length; i++) if (BX.mem[i].user_id === id) return BX.mem[i].nombre;
    return 'Antiguo miembro';
  }
  function memFull(m) { var p = memPerf(m.user_id); return p ? (p.apellidos != null && p.apellidos !== '' ? p.nombre + ' ' + p.apellidos : shortName(p.nombre, p.inicial)) : m.nombre; }
  function memAvatar(id, cls) { var p = memPerf(id); return avatarEl(p && p.foto, p ? p.nombre + ' ' + (p.inicial || '') : memName(id), cls || 'xs'); }
  /* Puntos de un entreno para el ranking del box (lo mismo que calcula el servidor): por separado RX y Escalado, y chicas y chicos,
     el 1.º se lleva 100 y el resto según cuántos sois: 100 × (personas − los que lo hicieron mejor) ÷ personas */
  function memRol(u) { for (var i = 0; i < BX.mem.length; i++) if (BX.mem[i].user_id === u) return BX.mem[i].rol; return ''; }
  function wodPts(b, rows) {
    var out = {}, g = {};
    if (!conRanking(b) || (b.wod && b.wod.noRk)) return out;
    var m = puntOf(b) || 'reps';
    rows.forEach(function (r) {
      var k = resKey(m, r.det); if (k == null || memRol(r.user_id) !== 'alumno') return;
      var p = memPerf(r.user_id), key = (r.rx ? 'rx' : 'esc') + '|' + ((p && p.sexo) || '');
      (g[key] = g[key] || []).push({ u: r.user_id, k: k });
    });
    Object.keys(g).forEach(function (key) {
      var l = g[key], n = l.length;
      l.forEach(function (x) { var mej = l.filter(function (y) { return y.k > x.k; }).length; out[x.u] = Math.round(100 * (n - mej) / n); });
    });
    return out;
  }
  function rankEl(b, rows) {
    var me = nbUser().id, pts = wodPts(b, rows);
    var hasSex = rows.some(function (r) { var p = memPerf(r.user_id); return p && p.sexo; });
    var sx = hasSex ? (BX.sexo || 'all') : 'all';
    var shown = sx === 'all' ? rows : rows.filter(function (r) { var p = memPerf(r.user_id); return p && p.sexo === sx; });
    function group(lab, list) {
      if (!list.length) return null;
      return h('div', { class: 'rk-g' }, [h('div', { class: 'rk-h', text: lab + ' · ' + list.length })].concat(rankList(b, list).map(function (x) {
        return h('div', { class: 'rk-r' + (x.r.user_id === me ? ' me' : '') + (x.pos === 1 ? ' is-top' : '') }, [
          h('span', { class: 'rk-p', text: x.pos ? String(x.pos) : '–' }), memAvatar(x.r.user_id), h('span', { class: 'rk-n', text: memName(x.r.user_id) + (x.r.user_id === me ? ' (tú)' : '') }), pts[x.r.user_id] != null ? h('span', { class: 'rk-pt', title: 'Puntos para el ranking del box', text: pts[x.r.user_id] + ' pts' }) : null, h('b', { class: 'rk-v', text: x.r.valor })
        ]);
      })));
    }
    if (!rows.length) return h('p', { class: 'rk-empty', text: boxCoach() ? 'Tus alumnos todavía no han apuntado resultados.' : 'Todavía no hay resultados. ¡Sé el primero!' });
    var filt = hasSex ? h('div', { class: 'seg rk-sx', role: 'group', 'aria-label': 'Filtrar ranking' }, [['all', 'Todos'], ['f', 'Mujeres'], ['m', 'Hombres']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': sx === o[0] ? 'true' : 'false', text: o[1], onclick: function () { BX.sexo = o[0]; render(); } });
    })) : null;
    var body = shown.length ? h('div', { class: 'rk' }, [group('RX', shown.filter(function (r) { return r.rx; })), group('Escalado', shown.filter(function (r) { return !r.rx; }))]) : h('p', { class: 'rk-empty', text: 'Nadie en este grupo todavía.' });
    return h('div', { class: 'rk-w' }, [filt, body]);
  }
  // Ranking plegado: botón «Ver ranking (n)» que abre y cierra la lista (se recuerda)
  function rankFold(w, b, bi, rows) {
    var key = w.id + '/' + bi; BX.rkOpen = BX.rkOpen || {};
    if (!rows.length) return h('p', { class: 'rk-empty', text: boxCoach() ? 'Tus alumnos todavía no han apuntado resultados.' : 'Todavía no hay resultados. ¡Sé el primero!' });
    var open = !!BX.rkOpen[key], me = nbUser().id, mine = rows.filter(function (r) { return r.user_id === me; })[0], pos = '';
    if (mine) { var g = rankList(b, rows.filter(function (r) { return r.rx === mine.rx; })).filter(function (x) { return x.r.user_id === me; })[0]; if (g && g.pos) pos = ' · vas ' + g.pos + '.º' + (mine.rx ? '' : ' en escalado'); }
    var bt = h('button', { class: 'rk-tg', type: 'button', 'aria-expanded': open ? 'true' : 'false', onclick: function () { BX.rkOpen[key] = !open; rerender(true); } }, [
      h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.rm }), h('span', { class: 'rk-tl', text: (open ? 'Ocultar ranking' : 'Ver ranking') + ' (' + rows.length + ')' + pos }), h('span', { class: 'rk-ch', 'aria-hidden': 'true', text: '›' })]);
    return h('div', { class: 'rk-fold' + (open ? ' open' : '') }, [bt, open ? rankEl(b, rows) : null]);
  }
  /* ---------- Ranking del box: puntos por entreno y constancia, por semana, mes o temporada ---------- */
  var RK = { modo: 'puntos', per: 'mes', off: 0, rx: true, sx: null, ret: null };
  function rkSexoYo() { var p = memPerf(nbUser().id); return p && p.sexo ? p.sexo : 'all'; }
  function rkTempDesde() {
    var t = todayStr(), d = (BX.cur && BX.cur.rk_desde) || (t.slice(0, 4) + '-01-01'), lim = addDays(t, -400);
    return d > t ? t : d < lim ? lim : d;
  }
  function rkFecha(d) { return dayNum(d) + ' de ' + MN[monIdx(d)] + (d.slice(0, 4) !== todayStr().slice(0, 4) ? ' de ' + d.slice(0, 4) : ''); }
  function rkPeriodo(per, off) {
    var t = todayStr();
    if (per === 'sem') {
      var l = addDays(monday(t), 7 * off), dm = addDays(l, 6);
      return { per: per, d: l, h: dm, nav: true, lab: off === 0 ? 'Esta semana' : off === -1 ? 'La semana pasada' : 'Semana del ' + dayNum(l) + ' ' + MN[monIdx(l)].slice(0, 3) + ' al ' + dayNum(dm) + ' ' + MN[monIdx(dm)].slice(0, 3),
        sub: dayNum(l) + ' ' + MN[monIdx(l)].slice(0, 3) + ' – ' + dayNum(dm) + ' ' + MN[monIdx(dm)].slice(0, 3) };
    }
    if (per === 'mes') {
      var y = +t.slice(0, 4), m = +t.slice(5, 7) - 1 + off; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
      var d = y + '-' + p2(m + 1) + '-01', nd = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      return { per: per, d: d, h: d.slice(0, 8) + p2(nd), nav: true, lab: cap(MN[m]) + (String(y) !== t.slice(0, 4) ? ' ' + y : ''), sub: off === 0 ? 'Este mes' : off === -1 ? 'El mes pasado' : String(y) };
    }
    var dd = rkTempDesde();
    return { per: per, d: dd, h: t, lab: 'Temporada', sub: 'Desde el ' + rkFecha(dd) };
  }
  function rkKey(P) { return BX.cur.id + '|' + P.d + '|' + P.h; }
  function rkData(P) {
    var c = BX.rk && BX.rk[rkKey(P)];
    if (c && !c.d && !c.busy && !c.err) c.d = { puntos: [], const: [], mios: [], bloques: 0 };  // respuesta vacía: ranking vacío
    return c || null;
  }
  function rkLoad(P, force) {
    if (!BX.cur) return;
    BX.rk = BX.rk || {};
    var k = rkKey(P), c = BX.rk[k];
    if (c && (c.busy || (!force && Date.now() - c.t < 60000))) return;
    BX.rk[k] = { t: Date.now(), d: c && c.d, busy: true };
    nbRpc('ranking_box', { p_box: BX.cur.id, p_desde: P.d, p_hasta: P.h }).then(function (r) { BX.rk[k] = { t: Date.now(), d: r }; rerender(false); },
      function () { BX.rk[k] = { t: Date.now(), d: c && c.d, err: true }; rerender(false); });
  }
  // ordenar y poner puestos (los que empatan en todo comparten puesto)
  function rkOrden(l, f) {
    l.sort(function (a, b) { for (var i = 0; i < f.length; i++) { var x = (b[f[i]] || 0) - (a[f[i]] || 0); if (x) return x; } return memName(a.u).localeCompare(memName(b.u), 'es'); });
    l.forEach(function (x, i) { var p = l[i - 1]; x.pos = p && f.every(function (k) { return (p[k] || 0) === (x[k] || 0); }) ? p.pos : i + 1; });
    return l;
  }
  // la lista que toca: puntos (RX o Escalado, y chicas, chicos o todos) o constancia
  function rkLista(D, modo, rx, sx) {
    if (!D) return [];
    if (modo === 'const') return rkOrden((D.const || []).map(function (x) { return Object.assign({}, x); }), ['pts', 'clases', 'marcas']);
    var l = (D.puntos || []).filter(function (x) { return !!x.rx === !!rx; }).filter(function (x) {
      if (sx === 'all') return true; var p = memPerf(x.u); return p && p.sexo === sx;
    }).map(function (x) { return Object.assign({}, x); });
    return rkOrden(l, ['pts', 'oros', 'mejor']);
  }
  function rkDet(x, modo) {
    if (modo === 'const') return [plural(x.clases, 'clase', 'clases'), x.racha ? 'racha de ' + plural(x.racha, 'semana', 'semanas') : null, x.marcas ? plural(x.marcas, 'marca nueva', 'marcas nuevas') : null].filter(Boolean).join(' · ');
    return plural(x.n, 'entreno', 'entrenos') + (x.oros ? ' · ' + plural(x.oros, 'vez 1.º', 'veces 1.º') : '');
  }
  function rkInfo() {
    openModal(h('div', { class: 'sheet rk-info' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Cómo se puntúa' }),
      h('h4', { class: 'rk-ih', text: 'Puntos' }),
      h('ul', null, [
        h('li', { text: 'En cada entreno con ranking, el primero de su grupo se lleva 100 puntos y los demás, según cuántos lo habéis hecho: con 10 personas, 100, 90, 80…; con 4, 100, 75, 50 y 25.' }),
        h('li', { text: 'Se compara por separado RX y Escalado, y chicas y chicos. Por eso hay un ranking de RX y otro de Escalado.' }),
        h('li', { text: 'Si empatáis, os lleváis los mismos puntos. En el total, si empatáis, va delante quien haya quedado 1.º más veces.' }),
        h('li', { text: 'Cuentan los resultados apuntados en el entreno del box. El coach puede quitar un bloque del ranking.' })]),
      h('h4', { class: 'rk-ih', text: 'Constancia' }),
      h('ul', null, [
        h('li', { text: '1 punto por cada clase a la que vienes (como mucho 5 por semana).' }),
        h('li', { text: '+2 por cada semana de racha: si vienes 2 o más días esa semana y también la anterior.' }),
        h('li', { text: '+3 por cada marca personal nueva que apuntas en «Marcas» (como mucho 2 por semana). Solo se ve cuántas, no cuáles ni el peso.' })]),
      h('p', { class: 'muted small', text: 'Puedes verlo por semana, por mes o por temporada. La temporada empieza el día que elija tu coach (si no, el 1 de enero).' })
    ]));
  }
  function rkTemporada() {
    var inp = h('input', { class: 'i', type: 'date', value: rkTempDesde(), max: todayStr(), 'aria-label': 'La temporada empieza el' });
    function save(v) {
      nbRpc('box_rk_desde', { p_box: BX.cur.id, p_desde: v }).then(function () { BX.cur.rk_desde = v; BX.rk = {}; closeModal(); toast('Temporada guardada'); render(); },
        function (e) { toast(nbMsg(e)); });
    }
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Inicio de la temporada' }),
      h('p', { class: 'muted', text: 'El ranking de la temporada suma desde este día. Ponlo, por ejemplo, el día que empezáis un ciclo o una competición interna.' }),
      h('label', { class: 'f' }, ['La temporada empieza el', inp]),
      h('div', { class: 'bar', style: 'margin-top:14px' }, [
        h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar', onclick: function () { if (/^\d{4}-\d{2}-\d{2}$/.test(inp.value) && inp.value <= todayStr()) save(inp.value); else toast('Elige un día de hoy o de antes'); } }),
        h('button', { class: 'btn ghost', type: 'button', text: 'Desde el 1 de enero', onclick: function () { save(null); } })])
    ]));
  }
  function rkSeg(lab, opts, cur, set, cls) {
    return h('div', { class: 'seg seg-w ' + (cls || ''), role: 'group', 'aria-label': lab }, opts.map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': cur === o[0] ? 'true' : 'false', text: o[1], onclick: function () { if (cur !== o[0]) { set(o[0]); render(); } } });
    }));
  }
  function rkPodio(top, modo, me) {
    var orden = [top[1], top[0], top[2]].filter(Boolean);
    return h('div', { class: 'rk-podio', role: 'list', 'aria-label': 'Los tres primeros' }, orden.map(function (x) {
      return h('div', { class: 'rk-pd p' + Math.min(x.pos, 3) + (x.u === me ? ' me' : ''), role: 'listitem', 'aria-label': x.pos + '.º ' + memName(x.u) + ', ' + x.pts + ' puntos' }, [
        h('div', { class: 'rk-pda' }, [memAvatar(x.u, 'md'), h('span', { class: 'rk-pdn', text: String(x.pos) })]),
        h('b', { class: 'rk-pdnm', text: memName(x.u) + (x.u === me ? ' (tú)' : '') }),
        h('span', { class: 'rk-pdp', text: x.pts + ' pts' }),
        h('span', { class: 'rk-pdd', text: rkDet(x, modo) }),
        h('i', { class: 'rk-pdb', 'aria-hidden': 'true' })]);
    }));
  }
  function rankView(wrap) {
    var coach = boxCoach(), me = nbUser().id;
    if (RK.sx == null) RK.sx = coach ? 'all' : rkSexoYo();
    var P = rkPeriodo(RK.per, RK.off); rkLoad(P);
    var C = rkData(P), D = C && C.d;
    wrap.appendChild(rkSeg('Qué ranking ver', [['puntos', 'Puntos'], ['const', 'Constancia']], RK.modo, function (v) { RK.modo = v; }, 'rk-modo'));
    var hd = h('div', { class: 'card rk-hd' }, [
      rkSeg('Periodo', [['sem', 'Semana'], ['mes', 'Mes'], ['temp', 'Temporada']], RK.per, function (v) { RK.per = v; RK.off = 0; }, 'rk-per'),
      h('div', { class: 'rk-nav' }, [
        P.nav ? h('button', { class: 'dm-arr', type: 'button', 'aria-label': RK.per === 'sem' ? 'Semana anterior' : 'Mes anterior', text: '‹', onclick: function () { RK.off--; render(); } }) : null,
        h('div', { class: 'rk-tt' }, [h('b', { text: P.lab }), h('span', { text: P.sub })]),
        P.nav ? h('button', { class: 'dm-arr', type: 'button', 'aria-label': RK.per === 'sem' ? 'Semana siguiente' : 'Mes siguiente', disabled: RK.off >= 0 ? 'disabled' : null, text: '›', onclick: function () { if (RK.off < 0) { RK.off++; render(); } } }) : null,
        !P.nav && coach ? h('button', { class: 'btn sm', type: 'button', text: 'Cambiar', onclick: rkTemporada }) : null])]);
    if (RK.modo === 'puntos') {
      var hasSex = boxMembers().some(function (m) { var p = memPerf(m.user_id); return m.rol === 'alumno' && p && p.sexo; });
      if (!hasSex) RK.sx = 'all';
      hd.appendChild(h('div', { class: 'rk-fil' }, [
        rkSeg('RX o Escalado', [['rx', 'RX'], ['esc', 'Escalado']], RK.rx ? 'rx' : 'esc', function (v) { RK.rx = v === 'rx'; }, 'rk-rx'),
        hasSex ? rkSeg('Chicas o chicos', [['f', 'Mujeres'], ['m', 'Hombres'], ['all', 'Todos']], RK.sx, function (v) { RK.sx = v; }, 'rk-sx') : null]));
    }
    wrap.appendChild(hd);
    if (!D) { wrap.appendChild(h('div', { class: 'empty', text: C && C.err ? 'No se ha podido cargar el ranking. Prueba otra vez en un momento.' : 'Cargando el ranking…' })); return; }
    var l = rkLista(D, RK.modo, RK.rx, RK.sx), mine = l.filter(function (x) { return x.u === me; })[0];
    // tu puesto
    if (!coach) {
      var yo;
      if (mine) yo = h('div', { class: 'card rk-yo' }, [h('div', { class: 'rk-yop' }, [h('b', { text: mine.pos + '.º' }), h('span', { text: 'de ' + l.length })]),
        h('div', { class: 'rk-yot' }, [h('b', { text: mine.pts + ' puntos' }), h('span', { text: rkDet(mine, RK.modo) }),
          RK.modo === 'const' ? h('span', { class: 'rk-yod', text: [Math.max(0, mine.pts - 2 * mine.rachas - 3 * mine.marcas) + ' por clases', mine.rachas ? 2 * mine.rachas + ' por racha' : null, mine.marcas ? 3 * mine.marcas + ' por marcas' : null].filter(Boolean).join(' · ') }) : null])]);
      else yo = h('div', { class: 'card rk-yo none' }, [h('p', { text: RK.modo === 'const' ? 'Todavía no tienes puntos de constancia en este periodo. Cada clase a la que vienes suma.' : 'Todavía no tienes puntos ' + (RK.rx ? 'en RX' : 'en Escalado') + ' en este periodo. Apunta tu resultado en el entreno del box y sumarás.' })]);
      wrap.appendChild(yo);
      if (RK.modo === 'puntos') {
        var mios = (D.mios || []).filter(function (x) { return !!x.rx === !!RK.rx; });
        if (mios.length) wrap.appendChild(h('details', { class: 'card rk-mios' }, [h('summary', { text: 'Tus puntos, entreno a entreno (' + mios.length + ')' })].concat(mios.map(function (x) {
          var nom = x.nom || (x.tipo ? tipoInfo(x.tipo)[0] : '') || x.titulo || 'Entreno';
          return h('div', { class: 'rk-mi' }, [h('span', { class: 'rk-mid', text: DL[wd(x.fecha)].slice(0, 3) + ' ' + dayNum(x.fecha) }), h('span', { class: 'rk-min', text: nom }),
            h('span', { class: 'rk-mip', text: x.pos + '.º de ' + x.n }), h('b', { text: x.pts + ' pts' })]);
        }))));
      }
    }
    if (!l.length) {
      wrap.appendChild(h('div', { class: 'card rk-vacio' }, [h('p', { text: RK.modo === 'const' ? 'Nadie suma puntos de constancia en este periodo todavía.' : (D.bloques ? 'Nadie de este grupo ha apuntado resultados ' + (RK.rx ? 'en RX' : 'en Escalado') + ' en este periodo.' : 'Todavía no hay entrenos con ranking en este periodo.') })]));
    } else {
      var top = l.filter(function (x) { return x.pos <= 3; }).slice(0, 3);
      wrap.appendChild(h('div', { class: 'card rk-main' }, [rkPodio(top, RK.modo, me),
        l.length > top.length ? h('div', { class: 'rk-lista', role: 'list' }, l.slice(top.length).map(function (x) {
          return h('div', { class: 'rk-fila' + (x.u === me ? ' me' : ''), role: 'listitem' }, [h('span', { class: 'rk-p', text: String(x.pos) }), memAvatar(x.u, 'sm'),
            h('span', { class: 'rk-fn' }, [h('b', { text: memName(x.u) + (x.u === me ? ' (tú)' : '') }), h('span', { text: rkDet(x, RK.modo) })]), h('b', { class: 'rk-fp', text: x.pts + ' pts' })]);
        })) : null]));
    }
    wrap.appendChild(h('div', { class: 'rk-pie' }, [h('button', { class: 'btn sm', type: 'button', text: '¿Cómo se puntúa?', onclick: rkInfo }),
      RK.modo === 'puntos' && D.bloques ? h('span', { class: 'muted small', text: plural(D.bloques, 'entreno con ranking', 'entrenos con ranking') + ' en este periodo' }) : null]));
  }
  // pantalla completa (alumnos, desde «Mi box»)
  function viewRank() {
    var wrap = h('div', { class: 'bx rkv' });
    wrap.appendChild(h('div', { class: 'pg-hd' }, [h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: function () { S.view = RK.ret && RK.ret !== 'rank' ? RK.ret : 'box'; render(); scrTo(0); } }),
      h('h2', { class: 'h', style: 'margin:0', text: 'Ranking del box' })]));
    if (!BX.cur) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return wrap; }
    rankView(wrap);
    return wrap;
  }
  function rkOpen() { RK.ret = S.view === 'rank' ? RK.ret : S.view; S.view = 'rank'; render(); scrTo(0); }
  // tarjeta en «Mi box» del alumno: tu puesto este mes
  function rkCard() {
    var P = rkPeriodo('mes', 0); rkLoad(P);
    var C = rkData(P), D = C && C.d, me = nbUser().id, sx = rkSexoYo();
    var card = h('div', { class: 'card mb-c rk-card' }, [h('div', { class: 'mb-h' }, [h('span', { class: 'an-ic', 'aria-hidden': 'true', html: ICON.rm }), h('h3', { class: 'bx-h3', text: 'Ranking de ' + MN[monIdx(P.d)] })])]);
    if (!D) { card.appendChild(h('p', { class: 'muted', text: C && C.err ? 'No se ha podido cargar.' : 'Cargando…' })); }
    else {
      var rx = (D.puntos || []).filter(function (x) { return x.u === me; }).sort(function (a, b) { return b.pts - a.pts; })[0];
      var lp = rx ? rkLista(D, 'puntos', rx.rx, sx) : [], yp = lp.filter(function (x) { return x.u === me; })[0];
      var lc = rkLista(D, 'const'), yc = lc.filter(function (x) { return x.u === me; })[0];
      card.appendChild(h('div', { class: 'mb-nums rk-cn' }, [
        h('div', null, [h('b', { text: yp ? yp.pos + '.º' : '–' }), h('span', { text: yp ? 'en puntos ' + (yp.rx ? 'RX' : 'Escalado') + ' · ' + yp.pts + ' pts' : 'en puntos: apunta tus resultados' })]),
        h('div', null, [h('b', { text: yc ? yc.pos + '.º' : '–' }), h('span', { text: yc ? 'en constancia · ' + yc.pts + ' pts' : 'en constancia: ven a clase' })])]));
    }
    card.appendChild(h('button', { class: 'btn sm', type: 'button', style: 'margin-top:10px', text: 'Ver el ranking ›', onclick: function () { RK.modo = 'puntos'; RK.per = 'mes'; RK.off = 0; rkOpen(); } }));
    return card;
  }
  function boxResEl(w, b, bi) {
    var key = w.id + '/' + bi, rows = (BX.res[w.id] || []).filter(function (r) { return r.bloque === bi; }), mine = myRes(w)[bi];
    if (boxCoach()) return h('div', { class: 'bx-res' }, [rankFold(w, b, bi, rows)]);  // el coach solo ve el ranking de sus alumnos
    var m = puntOf(b) || 'reps';
    BX.rf = BX.rf || {};
    // lo que trae el cronómetro (texto) se pasa a las casillas
    if (typeof BX.draft[key] === 'string') { BX.rf[key] = resFields(m, null, BX.draft[key], b); delete BX.draft[key]; }
    var f = BX.rf[key] || (BX.rf[key] = resFields(m, mine, null, b));
    var rx = BX.rx[key] != null ? BX.rx[key] : (mine ? mine.rx : true);
    var segRx = h('button', { type: 'button', 'aria-pressed': rx ? 'true' : 'false', text: 'RX' }), segSc = h('button', { type: 'button', 'aria-pressed': rx ? 'false' : 'true', text: 'Escalado' });
    function setRx(v) { rx = v; BX.rx[key] = v; segRx.setAttribute('aria-pressed', v ? 'true' : 'false'); segSc.setAttribute('aria-pressed', v ? 'false' : 'true'); }
    segRx.onclick = function () { setRx(true); }; segSc.onclick = function () { setRx(false); };
    var save = h('button', { class: 'btn pri sm', type: 'button', text: 'Guardar' });
    var err = h('p', { class: 'rf-err', role: 'alert', hidden: true });
    var form = resForm(m, b, f, function () { err.hidden = true; });
    form.setAttribute('data-bx', key);
    save.onclick = function () {
      var out = resBuild(m, f, b);
      if (out && out.err) { err.textContent = out.err; err.hidden = false; return; }
      if (!out) { if (mine) { boxSaveRes(w, bi, '', rx, save, null); return; } err.textContent = 'Rellena tu resultado.'; err.hidden = false; return; }
      boxSaveRes(w, bi, out.valor, rx, save, out.det);
    };
    form.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') save.click(); });
    return h('div', { class: 'bx-res' }, [
      h('div', { class: 'rf-top' }, [h('span', { class: 'rf-t', text: mine ? 'Tu resultado ✓ ' + mine.valor : 'Tu resultado' }), h('span', { class: 'rf-how', text: 'Se puntúa por ' + PUNT[m][0].toLowerCase() })]),
      form, err,
      h('div', { class: 'rf-bar' }, [h('div', { class: 'seg', role: 'group', 'aria-label': 'Cómo lo hiciste' }, [segRx, segSc]), save]),
      rankFold(w, b, bi, rows)
    ]);
  }
  function boxTmBtn(w, bi) {
    return h('button', { class: 'tmb', type: 'button', title: 'Cronómetro', onclick: function () {
      var P = tmFromBlock(w.s, bi); P.sid = null;
      P.onSave = function (v) { BX.draft[w.id + '/' + bi] = v; render(); var el = document.querySelector('[data-bx="' + w.id + '/' + bi + '"]'); if (el) { var fi = el.querySelector('input'); if (fi) fi.focus(); el.scrollIntoView({ block: 'center' }); } };
      openTimer(P);
    } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.timer }), 'Cronómetro']);
  }
  function boxWodCard(w, lite, opt) {
    var s = w.s, kids = [h('div', { class: 'hs-top' }, [discChip(s.disc), opt && opt.tag ? opt.tag : h('div', { class: 'hrs' }, s.horas.map(function (x) { return h('span', { text: fmtH(x) }); }))])];
    if (s.titulo) kids.push(h('div', { class: 'hs-t', text: s.titulo }));
    s.bloques.forEach(function (b, bi) {
      var rows = hsRows(b); if (!rows.length) return;
      var cfg = TCFG[b.tipo || ''] || TCFG[''], line = b.tipo ? tipoLine(b) : '';
      kids.push(h('div', { class: 'hs-b' }, [
        h('div', { class: 'hs-bh' }, [h('span', { text: b.nombre || 'Bloque' }), b.tipo ? h('span', { class: 'ttag', text: tipoInfo(b.tipo)[1] }) : null, line ? h('span', { class: 'hs-line', text: line }) : null, b.min ? h('span', { class: 'hs-min', text: b.min + '′' }) : null, b.tipo && !lite ? boxTmBtn(w, bi) : null])
      ].concat(rows, [cfg.res && b.tipo && !lite ? (opt && opt.res ? opt.res(b, bi) : conRanking(b) ? boxResEl(w, b, bi) : null) : null])));
    });
    if (s.notas) kids.push(h('p', { class: 'bx-notes', text: s.notas }));
    if (lite) return h('article', { class: 'hs lite', style: dvar(s.disc) }, kids);
    if (opt && opt.act) { kids.push(h('div', { class: 'hs-act' }, opt.act)); return h('article', { class: 'hs ind', style: dvar(s.disc) }, kids); }
    var own = findSes(w.id), copy = findSes(boxCopyId(w)), act = [];
    if (boxCoach()) {
      var wdr = drGet(w.id);
      if (wdr) { kids[0].appendChild(h('span', { class: 'dr-chip', text: 'Cambios sin publicar' })); }
      if (wdr || w.editor) kids.push(h('p', { class: 'bx-ed' }, [wdr ? h('span', { text: 'Cambios sin publicar de ' + memName(wdr.editor) + ' (' + agoText(wdr.actualizado) + '). Los alumnos ven la versión anterior.' }) : null, w.editor ? h('span', { text: 'Publicado por ' + memName(w.editor) + (w.act ? ', ' + agoText(w.act) : '') + '.' }) : null]));
      act.push(h('button', { class: 'btn' + (wdr ? ' pri' : ''), type: 'button', text: wdr ? 'Seguir cambios' : 'Editar', onclick: function () { S.editRet = 'box'; bxEditWod(w.id, own || w.s); } }));
      if (own) act.push(h('button', { class: 'btn', type: 'button', onclick: function () { projAsk(own); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.tv }), 'Proyectar']));
      act.push(h('button', { class: 'btn danger', type: 'button', text: 'Eliminar', onclick: function () { coachDelete(w, own); } }));
    }
    if (!own && !stuMode()) act.push(h('button', { class: 'btn' + (copy ? '' : ' pri'), type: 'button', text: copy ? 'Actualizar en mi diario' : 'Guardar en mi diario', onclick: function () { boxToDiary(w); } }));
    kids.push(h('div', { class: 'hs-act' }, act));
    return h('article', { class: 'hs', style: dvar(s.disc) }, kids);
  }
  function memberRow(m) {
    var me = nbUser().id, isMe = m.user_id === me, acts = [];
    function quitar(title, text, done) {
      ask({ title: title, text: text, ok: 'Quitar', danger: true }).then(function (ok) {
        if (ok) nbRpc('quitar_miembro', { p_box: BX.cur.id, p_user: m.user_id }).then(function () { BX.tfs = null; return boxLoadCur(); }).then(function () { toast(done); render(); }, function (e) { toast(nbMsg(e)); });
      });
    }
    if (boxCoach() && m.rol === 'pendiente') {
      acts.push(h('button', { class: 'btn pri sm', type: 'button', text: 'Aceptar', onclick: function (ev) {
        busy(ev.currentTarget, '…');
        nbRpc('aceptar_miembro', { p_box: BX.cur.id, p_user: m.user_id }).then(function () { BX.tfs = null; return boxLoadCur(); }).then(function () { toast(m.nombre + ' ya está dentro ✓'); render(); }, function (e) { toast(nbMsg(e)); });
      } }));
      acts.push(h('button', { class: 'btn sm', type: 'button', text: 'Rechazar', onclick: function () { quitar('Rechazar solicitud', m.nombre + ' no entrará en el box.', 'Solicitud rechazada'); } }));
    } else if (boxCoach() && !isMe && m.rol === 'alumno') {
      acts.push(h('button', { class: 'btn sm', type: 'button', text: 'Progreso', onclick: function () { progOpen(m.user_id); } }));
      acts.push(h('button', { class: 'btn sm danger', type: 'button', text: 'Quitar', onclick: function () { quitar('Quitar del box', 'Se quitará a ' + m.nombre + ' del box y sus resultados del ranking. Sus pagos se guardan en «Antiguos alumnos».', 'Quitado'); } }));
    }
    var shown = boxCoach() || isMe ? memFull(m) : memName(m.user_id);
    return h('div', { class: 'bx-m' }, [memAvatar(m.user_id, 'xs'), h('span', { class: 'bx-mn', text: shown + (isMe ? ' (tú)' : '') }), m.rol === 'coach' ? h('span', { class: 'chip', text: 'Coach' }) : null, h('span', { class: 'bx-ma' }, acts)]);
  }
  function askText(o) {
    return new Promise(function (res) {
      var inputs = o.fields.map(function (f) { return h('input', { class: 'i', type: f.email ? 'email' : null, inputmode: f.email ? 'email' : null, value: f.value || '', placeholder: f.ph || '', maxlength: f.max || '60', autocomplete: 'off', 'aria-label': f.label, autocapitalize: f.email ? 'off' : f.upper ? 'characters' : 'sentences' }); });
      function end(v) { closeModal(); res(v); }
      openModal(h('div', { class: 'sheet' }, [
        h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { end(null); } }),
        h('h3', { text: o.title }), o.text ? h('p', { class: 'muted', text: o.text }) : null
      ].concat(o.fields.map(function (f, i) { return h('label', { class: 'f', style: 'margin-top:10px' }, [f.label, inputs[i]]); }), [
        h('div', { class: 'bar', style: 'margin-top:14px' }, [
          h('button', { class: 'btn ' + (o.danger ? 'danger' : 'pri') + ' grow', type: 'button', text: o.ok || 'Guardar', onclick: function () { end(inputs.map(function (x) { return x.value.trim(); })); } }),
          h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { end(null); } })
        ])
      ])));
    });
  }
  function codeFrom(name) { var c = norm(name).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10); return (c.length >= 3 ? c : 'BOX') + String(Math.floor(10 + Math.random() * 90)); }
  function shareCode(b) {
    if (!b || !b.codigo) b = BX.cur;
    var txt = 'Únete a ' + b.nombre + ' en Wodia: abre ' + location.origin + location.pathname + ' , entra en «Box» y pon el código ' + b.codigo;
    if (navigator.share) { navigator.share({ title: 'Wodia · ' + b.nombre, text: txt }).catch(function () {}); return; }
    try { navigator.clipboard.writeText(txt).then(function () { toast('Invitación copiada ✓'); }, function () { toast('Código: ' + b.codigo); }); } catch (e) { toast('Código: ' + b.codigo); }
  }
  function copyCode(b) {
    try { navigator.clipboard.writeText(b.codigo).then(function () { toast('Código copiado: ' + b.codigo); }, function () { toast('Código: ' + b.codigo); }); } catch (e) { toast('Código: ' + b.codigo); }
  }
  /* En «Mi perfil»: avisos (plaza al salir de la lista de espera y recordatorio de clase): al móvil y, sin notificaciones, por correo */
  function ajLoad() {
    var u = nbUser(), aj = NB.ajustes;
    if (aj && aj.uid === u.id) return aj;
    if (!NB.ajLoading) {
      NB.ajLoading = true;
      // (si la base aún no tiene «oculto_clases», se pide sin ella y no se ofrece la opción de privacidad)
      nbSelect('ajustes', 'select=aviso_plaza,recordatorio_h,por_correo' + (NB.privOld ? '' : ',oculto_clases') + '&user_id=eq.' + u.id).catch(function (e) {
        if (NB.privOld || !e || e.status !== 400) throw e;
        NB.privOld = true; return nbSelect('ajustes', 'select=aviso_plaza,recordatorio_h,por_correo&user_id=eq.' + u.id);
      }).then(function (r) {
        NB.ajustes = { uid: u.id, aviso_plaza: !r[0] || r[0].aviso_plaza !== false, recordatorio_h: r[0] && r[0].recordatorio_h ? +r[0].recordatorio_h : null, por_correo: !r[0] || r[0].por_correo !== false, oculto_clases: !!(r[0] && r[0].oculto_clases) };
        NB.ajLoading = false; rerender(false);
      }, function () { NB.ajustes = { uid: u.id, err: true }; NB.ajLoading = false; rerender(false); });
    }
    return null;
  }
  /* ---------- Notificaciones en el móvil (Web Push) ---------- */
  function b64uBytes(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var r = atob(s), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  function pushOk() { return !!(CLOUD && CLOUD.vapid && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window); }
  function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function pushReg(wait) { return navigator.serviceWorker.getRegistration().then(function (r) { return r || (wait ? navigator.serviceWorker.ready : null); }); }
  function pushCheck() {
    if (!pushOk() || NB.pushChecking) return;
    NB.pushChecking = true;
    pushReg(false).then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; }).then(function (sub) {
      NB.pushSub = sub; NB.push = sub ? 'on' : (Notification.permission === 'denied' ? 'denied' : 'off');
      NB.pushChecking = false;
      if (sub && nbOn()) { var j = sub.toJSON(); nbRpc('push_guardar', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }).catch(function () {}); }
      rerender(false);
    }, function () { NB.push = 'off'; NB.pushChecking = false; rerender(false); });
  }
  function pushOn(btn) {
    if (btn) busy(btn, 'Activando…');
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') { NB.push = p === 'denied' ? 'denied' : 'off'; throw new Error('permiso'); }
      return pushReg(true);
    }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(CLOUD.vapid) }); }).then(function (sub) {
        var j = sub.toJSON();
        return nbRpc('push_guardar', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }).then(function () {
          NB.pushSub = sub; NB.push = 'on';
          try { reg.showNotification('Wodia', { body: 'Listo: así te llegarán los avisos de tu box.', icon: './icons/icon-192.png', badge: './icons/badge-96.png', tag: 'wodia-prueba' }); } catch (e) {}
          toast('Notificaciones activadas ✓'); render();
        });
      });
    }).catch(function (e) {
      render();
      toast(e && e.message === 'permiso' ? (NB.push === 'denied' ? 'Las notificaciones están bloqueadas para Wodia en este aparato.' : 'No has dado permiso para las notificaciones.') : 'No se pudieron activar: ' + (e && e.message ? e.message : e));
    });
  }
  function pushOff(silent) {
    if (!pushOk()) return Promise.resolve();
    var t = new Promise(function (r) { setTimeout(r, 4000); });
    return Promise.race([t, pushReg(false).then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; }).then(function (sub) {
      if (!sub) return;
      var ep = sub.endpoint;
      return (nbOn() ? nbRpc('push_quitar', { p_endpoint: ep }).catch(function () {}) : Promise.resolve()).then(function () { return sub.unsubscribe(); });
    }).then(function () { NB.pushSub = null; NB.push = 'off'; if (!silent) { toast('Notificaciones quitadas en este aparato'); render(); } }, function () {})]);
  }
  function pushRow() {
    var lab = 'Notificación en este móvil', ctl;
    if (!pushOk()) {
      ctl = h('span', { class: 'av-note', text: !window.CF_APP ? 'Solo en la app de Wodia' : isIOS() ? 'En iPhone/iPad: añade Wodia a la pantalla de inicio (Compartir → «Añadir a pantalla de inicio») y actívalas desde ahí' : 'Este navegador no las admite' });
    } else if (NB.push === undefined) { pushCheck(); ctl = h('span', { class: 'av-note', text: '…' }); }
    else if (NB.push === 'on') ctl = h('div', { class: 'av-push' }, [h('span', { class: 'av-ok', text: '✓ Activadas' }), h('button', { class: 'stu-lnk', type: 'button', text: 'Quitar', onclick: function () { pushOff(); } })]);
    else if (NB.push === 'denied') ctl = h('span', { class: 'av-note', text: 'Bloqueadas: permítelas para Wodia en los ajustes del navegador o del móvil' });
    else ctl = h('button', { class: 'btn sm pri', type: 'button', text: 'Activar', onclick: function (ev) { pushOn(ev.currentTarget); } });
    return h('div', { class: 'av-row' }, [h('span', { class: 'av-l', text: lab }), ctl]);
  }
  /* ---------- La campanita: avisos guardados ---------- */
  function nfLoad() {
    if (!CLOUD || !nbOn() || NB.nfLoading) return Promise.resolve();
    NB.nfLoading = true;
    var uid = nbUser().id;
    return nbSelect('notificaciones', 'select=id,tipo,titulo,texto,fecha,creado,leida,anuncio_id,individual_id,ex_id&tipo=neq.chat&order=creado.desc&limit=30').then(function (r) {
      NB.nfLoading = false;
      if (!nbOn() || nbUser().id !== uid) return;
      NB.notif = { uid: uid, list: r };
      // anuncios sin leer: salen en una ventana (y siempre una vez al entrar, por si se unió después)
      var first = NB.anUid !== uid; NB.anUid = uid;
      if (first || r.some(function (x) { return x.tipo === 'anuncio' && x.anuncio_id && !x.leida && !(NB.anSkip || {})[x.anuncio_id]; })) setTimeout(anCheck, 400);
      if (S.view === 'avisos') nfRead(); else rerender(false);
    }, function () { NB.nfLoading = false; NB.notif = NB.notif || { uid: uid, list: [], err: true }; });
  }
  function nfUnread() { var n = NB.notif; if (!n || !nbOn() || n.uid !== nbUser().id) return 0; return n.list.filter(function (x) { return !x.leida; }).length; }
  function nfRead() {
    if (!nfUnread()) return;
    NB.notif.list.forEach(function (x) { x.leida = true; });
    nbRpc('notif_leidas').catch(function () {});
    rerender(false);
  }
  function bellBtn() {
    if (!NB.notif || NB.notif.uid !== nbUser().id) { nfLoad(); if (NB.push === undefined) pushCheck(); }
    var n = nfUnread();
    return h('button', { class: 'thm bell' + (S.view === 'avisos' ? ' on' : ''), type: 'button', 'aria-label': n ? 'Avisos: ' + plural(n, 'nuevo', 'nuevos') : 'Avisos', title: 'Avisos', onclick: function () {
      if (S.view !== 'avisos') S.avisosRet = S.view;
      S.view = 'avisos'; render(); scrTo(0); nfLoad(); nfRead();
    } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.bell }), n ? h('b', { class: 'bell-n', text: n > 9 ? '9+' : String(n) }) : null]);
  }
  function agoText(ts) {
    var m = Math.round((Date.now() - new Date(ts).getTime()) / 60000);
    if (m < 1) return 'ahora'; if (m < 60) return 'hace ' + m + ' min';
    var hh = Math.round(m / 60); if (hh < 24) return 'hace ' + plural(hh, 'hora', 'horas');
    var d = Math.round(hh / 24); return d === 1 ? 'ayer' : 'hace ' + d + ' días';
  }
  function viewAvisos() {
    var wrap = h('div', { class: 'bx avisos' });
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Avisos' }),
      h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: function () { S.view = S.avisosRet && S.avisosRet !== 'avisos' ? S.avisosRet : 'hoy'; render(); scrTo(0); } })]));
    var nf = NB.notif && NB.notif.uid === nbUser().id ? NB.notif : null;
    if (!nf) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return wrap; }
    if (!nf.list.length) wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: 'Aquí te saldrán los anuncios de tu box, los entrenos que te envíe tu coach, cuando consigas plaza al salir de la lista de espera y los recordatorios de tus clases.' })]));
    else wrap.appendChild(h('div', { class: 'card nf-list' }, nf.list.map(function (x) {
      var an = x.tipo === 'anuncio' || x.tipo === 'borrador';
      return h('button', { class: 'nf' + (x.leida ? '' : ' new') + (an ? ' anuncio' : ''), type: 'button', onclick: function () {
        if (x.tipo === 'anuncio') anPopup([{ id: x.anuncio_id, titulo: x.titulo, texto: x.texto, creado: x.creado }], 0, true);
        else if (x.tipo === 'borrador') goAnuncio(x.anuncio_id);
        else if (x.tipo === 'individual') goInd(x.individual_id);
        else if (x.tipo === 'inactivos') goInact();
        else if (x.tipo === 'duda') { BX.admDu = null; BX.duF = 'sin'; S.view = 'adudas'; render(); scrTo(0); }
        else if (x.tipo === 'duda_resp') goFaq();
        else if (x.tipo === 'ej_nuevo') { BX.admEj = null; BX.ejF = 'nuevo'; S.view = 'anuevos'; render(); scrTo(0); }
        else if (x.tipo === 'peticion') { BX.admPet = null; BX.admRes = null; S.view = 'abox'; render(); scrTo(0); }
        else if (x.tipo === 'ej_listo') { var ex = (x.ex_id && exById(x.ex_id)) || null; S.view = 'ex'; render(); scrTo(0); if (ex) openDetail(ex); }
        else if (x.tipo === 'plus') { if (CLOUD) openPlus(); }
        else if (x.fecha) goDay(x.fecha);
      } }, [
        h('span', { class: 'nf-ic ' + x.tipo, 'aria-hidden': 'true', html: an ? ICON.mega : x.tipo === 'individual' ? ICON.send : x.tipo === 'entreno_borrador' ? ICON.diario : x.tipo === 'duda' || x.tipo === 'duda_resp' ? ICON.adudas : x.tipo === 'ej_nuevo' ? ICON.anuevos : x.tipo === 'peticion' ? ICON.abox : x.tipo === 'ej_listo' ? ICON.ex : ICON.bell }),
        h('span', { class: 'nf-m' }, [h('b', { text: x.titulo }), h('span', { text: x.texto }), h('i', { text: agoText(x.creado) })])]);
    })));
    wrap.appendChild(h('button', { class: 'btn ghost wide', type: 'button', style: 'margin-top:10px', text: 'Elegir cómo me llegan los avisos', onclick: function () { openPerfil('avisos'); } }));
    return wrap;
  }
  // Abre un día del box (desde un aviso o una notificación)
  function goDay(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    BX.date = d; BX.stripStart = null; BX.tab = 'dia';
    S.view = stuMode() ? 'hoy' : CLOUD ? 'box' : 'hoy';
    render(); scrTo(0);
    if (BX.cur) boxLoadDay(d).then(function () { rerender(true); }, function () {});
  }
  function hashDay() {
    if (location.hash === '#plus') { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} if (CLOUD) openPlus(); return true; }
    var mc = /^#chat=([0-9a-f-]{36})$/i.exec(location.hash || '');
    if (mc) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} if (CLOUD && nbOn()) goChat(mc[1]); return true; }
    var mi = /^#ind=([0-9a-f-]{36})$/i.exec(location.hash || '');
    if (mi) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} if (CLOUD && nbOn()) goInd(mi[1]); return true; }
    var m = /^#dia=(\d{4}-\d{2}-\d{2})$/.exec(location.hash || '');
    if (!m) return false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (CLOUD && nbOn()) goDay(m[1]);
    return true;
  }
  /* ---------- Tablón de anuncios ---------- */
  // Tamaño de la letra del título que elige el coach en cada anuncio
  var AN_TAM = [['s', 'Pequeño'], ['m', 'Normal'], ['l', 'Grande'], ['xl', 'Muy grande']];
  function anTam(a) { var t = a && a.tam; return t === 's' || t === 'l' || t === 'xl' ? t : 'm'; }
  function anFecha(d) { return DLF[wd(d)].toLowerCase() + ' ' + dayNum(d) + ' de ' + MN[monIdx(d)]; }
  function anAgo(ts) { var t = agoText(ts); return t === 'ahora' ? 'ahora mismo' : t; }
  function anLocal(ts) { var x = new Date(ts); return { d: dStr(x.getTime() - x.getTimezoneOffset() * 6e4), hr: ('0' + x.getHours()).slice(-2) + ':' + ('0' + x.getMinutes()).slice(-2) }; }
  function anCuando(ts) { var l = anLocal(ts); return (l.d === todayStr() ? 'hoy' : l.d === addDays(todayStr(), 1) ? 'mañana, ' + anFecha(l.d) : 'el ' + anFecha(l.d)) + ' a las ' + l.hr; }
  function anQuien(uid) { if (!uid) return 'un coach'; if (nbOn() && uid === nbUser().id) return 'ti'; var m = memOf(uid); return m && m.nombre ? m.nombre : 'un coach'; }
  // Al abrir la app: los anuncios en vigor que no ha leído salen en una ventana, uno detrás de otro
  function anCheck() {
    if (!CLOUD || !nbOn() || NB.anBusy || modalEl || S.view === 'edit' || TM.plan) return;
    if (!BX.loaded && !BX.err) { NB.anWait = true; return; }
    var uid = nbUser().id; NB.anBusy = true;
    Promise.all([
      nbSelect('anuncios', 'select=id,box_id,titulo,texto,hasta,creado,publicado,autor,tam&estado=eq.publicado&hasta=gte.' + todayStr() + '&order=publicado.asc&limit=20'),
      nbSelect('anuncios_vistos', 'select=anuncio_id&user_id=eq.' + uid)
    ]).then(function (r) {
      NB.anBusy = false;
      if (!nbOn() || nbUser().id !== uid || modalEl || S.view === 'edit' || TM.plan) return;
      var seen = {}, skip = NB.anSkip || {};
      r[1].forEach(function (v) { seen[v.anuncio_id] = 1; });
      var pend = r[0].filter(function (a) { return a.autor !== uid && !seen[a.id] && !skip[a.id]; });
      if (pend.length) anPopup(pend, 0);
    }, function () { NB.anBusy = false; });
  }
  function anPopup(list, i, fromBell) {
    var a = list[i], bx = a.box_id && (BX.boxes || []).filter(function (b) { return b.id === a.box_id; })[0];
    var last = i + 1 >= list.length;
    var tt = h('h3', { class: 'an-tt tam-' + anTam(a), text: a.titulo });
    if (a.tam == null && a.id && nbOn()) nbSelect('anuncios', 'select=tam&id=eq.' + a.id).then(function (r) { if (r && r[0] && r[0].tam) { a.tam = r[0].tam; tt.className = 'an-tt tam-' + anTam(a); } }, function () {});
    openModal(h('div', { class: 'sheet an-pop' }, [
      h('div', { class: 'an-k' }, [h('span', { class: 'an-ic', 'aria-hidden': 'true', html: ICON.mega }), h('span', { text: bx ? 'Anuncio de ' + bx.nombre : 'Anuncio de tu box' }), list.length > 1 ? h('i', { text: (i + 1) + ' de ' + list.length }) : null]),
      tt,
      h('p', { class: 'an-t', text: a.texto }),
      h('p', { class: 'muted small', style: 'margin:0 0 16px', text: 'Publicado ' + anAgo(a.publicado || a.creado) }),
      h('button', { class: 'btn pri wide', type: 'button', text: fromBell ? 'Cerrar' : last ? 'Entendido' : 'Entendido · ver el siguiente', onclick: function () { closeModal(); } })
    ]), function () {
      if (a.id) anSeen(a.id);
      if (!last) setTimeout(function () { if (!modalEl) anPopup(list, i + 1, fromBell); }, 200);
    });
  }
  function anSeen(id) {
    NB.anSkip = NB.anSkip || {}; NB.anSkip[id] = 1;
    if (NB.notif) NB.notif.list.forEach(function (x) { if (x.anuncio_id === id && x.tipo === 'anuncio') x.leida = true; });
    nbRpc('anuncio_visto', { p_anuncio: id }).catch(function () {});
    rerender(false);
  }
  // Desde el aviso de borrador de la campanita: abre ese borrador en Box → Anuncios
  function goAnuncio(id) {
    BX.tab = 'anuncios'; S.view = 'box'; render(); scrTo(0);
    anLoadBox(true).then(function () {
      var a = BX.an && BX.an.list.filter(function (x) { return x.id === id; })[0];
      if (a && a.estado !== 'publicado') anEdit(a); else rerender(true);
    }, function (e) { toast(nbMsg(e)); });
  }
  // Coach: todos los anuncios del box (borradores, programados y publicados) y quién ha visto cada uno
  function anLoadBox(force) {
    var id = BX.cur && BX.cur.id; if (!id) return Promise.resolve();
    if (BX.an && BX.an.box === id && !force) return Promise.resolve();
    return nbRpc('anuncios_box', { p_box: id }).then(function (list) {
      list = list || [];
      var ids = list.filter(function (a) { return a.estado === 'publicado'; }).map(function (a) { return a.id; });
      return (ids.length ? nbSelect('anuncios_vistos', 'select=anuncio_id,user_id&anuncio_id=in.(' + ids.join(',') + ')') : Promise.resolve([])).then(function (v) {
        if (!BX.cur || BX.cur.id !== id) return;
        var seen = {}; v.forEach(function (x) { (seen[x.anuncio_id] = seen[x.anuncio_id] || {})[x.user_id] = 1; });
        BX.an = { box: id, list: list, seen: seen };
      });
    }, function (e) { BX.an = { box: id, list: [], seen: {}, err: true }; throw e; });
  }
  function anNew() { var t = todayStr(); return { id: null, t: '', x: '', tam: 'm', cuando: 'ahora', d: addDays(t, 1), hr: '09:00', h: addDays(t, 7), hAuto: true }; }
  function anEdit(a) {
    var l = a.sale ? anLocal(a.sale) : null;
    BX.anDraft = { id: a.id, t: a.titulo, x: a.texto, tam: anTam(a), cuando: l ? 'prog' : 'ahora', d: l ? l.d : addDays(todayStr(), 1), hr: l ? l.hr : '09:00', h: a.hasta, hAuto: false, estado: a.estado, autor: a.autor, editor: a.editor, editado: a.editado, creado: a.creado };
    render();
    var f = $('.an-new'); if (f) f.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
  function anBase(dr) { return dr.cuando === 'prog' && /^\d{4}-\d{2}-\d{2}$/.test(dr.d) ? dr.d : todayStr(); }
  function anFixHasta(dr) { var b = anBase(dr); if (dr.hAuto || !dr.h || dr.h < b || dr.h > addDays(b, 90)) { dr.h = addDays(b, 7); dr.hAuto = true; } }
  function anDest(a) { var me = nbUser().id; return boxMembers().filter(function (m) { return m.user_id !== me && m.user_id !== (a && a.autor); }).length; }
  function viewBoxAnuncios(wrap) {
    var today = todayStr(), dr = BX.anDraft || (BX.anDraft = anNew());
    anFixHasta(dr);
    var ti = h('input', { class: 'i', maxlength: '80', placeholder: 'Ej.: El sábado cerramos', value: dr.t, 'aria-label': 'Título del anuncio' });
    var tx = h('textarea', { class: 'i', maxlength: '1000', rows: '4', placeholder: 'Escribe aquí lo que quieres contar a todo el box', 'aria-label': 'Mensaje del anuncio' }); tx.value = dr.x;
    var pv = h('b', { class: 'an-prev-t an-tt tam-' + anTam(dr), text: dr.t || 'Título del anuncio' });
    ti.oninput = function () { dr.t = ti.value; pv.textContent = ti.value.trim() || 'Título del anuncio'; }; tx.oninput = function () { dr.x = tx.value; };
    var tbs = AN_TAM.map(function (o) {
      var b = h('button', { type: 'button', class: 'an-tb', 'aria-pressed': anTam(dr) === o[0] ? 'true' : 'false' }, [h('span', { class: 'an-tb-a tam-' + o[0], 'aria-hidden': 'true', text: 'Aa' }), h('span', { text: o[1] })]);
      b.onclick = function () { dr.tam = o[0]; tbs.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); pv.className = 'an-prev-t an-tt tam-' + o[0]; };
      return b;
    });
    var tamBox = h('div', { class: 'f' }, ['Tamaño del título', h('div', { class: 'an-tam', role: 'group', 'aria-label': 'Tamaño del título' }, tbs),
      h('div', { class: 'an-prev', 'aria-hidden': 'true' }, [h('span', { class: 'an-prev-k', text: 'Así lo verán en el anuncio:' }), pv])]);
    var seg = h('div', { class: 'seg seg-w an-seg', role: 'group', 'aria-label': 'Cuándo sale' }, [['ahora', 'Ahora'], ['prog', 'Programar']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': dr.cuando === o[0] ? 'true' : 'false', text: o[1], onclick: function () { dr.cuando = o[0]; anFixHasta(dr); render(); } });
    }));
    var kids = [h('h3', { class: 'bx-h3', text: dr.id ? (dr.estado === 'programado' ? 'Editar anuncio programado' : 'Editar borrador') : 'Nuevo anuncio' })];
    if (dr.id) kids.push(h('p', { class: 'muted small', style: 'margin:0 0 10px', text: 'Escrito por ' + anQuien(dr.autor) + (dr.editor ? ' · cambiado por ' + anQuien(dr.editor) + ' ' + anAgo(dr.editado) : '') + '. Todavía no lo ha visto ningún alumno.' }));
    else kids.push(h('p', { class: 'muted small', style: 'margin:0 0 10px', text: 'Les saldrá a todos los del box nada más abrir la app, se guardará en su campanita y, si tienen activadas las notificaciones, les llegará al móvil.' }));
    kids.push(h('label', { class: 'f' }, ['Título', ti]), tamBox, h('label', { class: 'f' }, ['Mensaje', tx]), h('div', { class: 'f' }, ['Cuándo sale', seg]));
    var dd, hh;
    if (dr.cuando === 'prog') {
      dd = h('input', { class: 'i', type: 'date', min: today, max: addDays(today, 90), value: dr.d, 'aria-label': 'Día que sale' });
      hh = h('input', { class: 'i', type: 'time', step: '300', value: dr.hr, 'aria-label': 'Hora a la que sale' });
      dd.onchange = function () { dr.d = dd.value; var old = dr.h; anFixHasta(dr); if (dr.h !== old) { hs.value = dr.h; hs.min = anBase(dr); hs.max = addDays(anBase(dr), 90); } upd(); };
      hh.oninput = hh.onchange = function () { dr.hr = hh.value; upd(); };
      kids.push(h('div', { class: 'an-when' }, [h('label', { class: 'f' }, ['Día', dd]), h('label', { class: 'f' }, ['Hora', hh])]));
    }
    var hs = h('input', { class: 'i', type: 'date', min: anBase(dr), max: addDays(anBase(dr), 90), value: dr.h, 'aria-label': 'Se muestra hasta' });
    hs.oninput = hs.onchange = function () { dr.h = hs.value; dr.hAuto = false; upd(); };
    var note = h('p', { class: 'muted small an-note' });
    function upd() {
      var okH = /^\d{4}-\d{2}-\d{2}$/.test(dr.h), hasta = okH ? 'hasta el ' + anFecha(dr.h) : '';
      if (dr.cuando === 'prog') note.textContent = /^\d{4}-\d{2}-\d{2}$/.test(dr.d) && /^\d{2}:\d{2}$/.test(dr.hr || '') ? 'Saldrá ' + anCuando(dr.d + 'T' + dr.hr + ':00') + ' y les aparecerá al abrir la app ' + hasta + '. Después seguirá guardado en su campanita.' : 'Elige el día y la hora.';
      else note.textContent = okH ? 'Les saldrá al abrir la app ' + hasta + '. Después seguirá guardado en su campanita.' : '';
    }
    upd();
    kids.push(h('label', { class: 'f' }, ['Se muestra hasta', hs]), note);
    var pb = h('button', { class: 'btn pri wide', type: 'button', text: dr.cuando === 'prog' ? 'Programar' : 'Publicar ahora', onclick: function () { anSave(dr.cuando === 'prog' ? 'programado' : 'publicado', pb); } });
    var bb = h('button', { class: 'btn wide', type: 'button', text: 'Guardar en borradores', onclick: function () { anSave('borrador', bb); } });
    kids.push(h('div', { class: 'an-btns' }, [pb, bb, dr.id ? h('button', { class: 'btn ghost wide', type: 'button', text: 'Cancelar cambios', onclick: function () { BX.anDraft = null; render(); } }) : null]));
    wrap.appendChild(h('div', { class: 'card an-new' + (dr.id ? ' editing' : '') }, kids));
    var an = BX.an && BX.an.box === BX.cur.id ? BX.an : null;
    if (!an) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); anLoadBox().then(function () { rerender(true); }, function (e) { toast(nbMsg(e)); }); return; }
    if (an.err) { wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: 'No se han podido cargar los anuncios.' })])); return; }
    var bor = an.list.filter(function (a) { return a.estado === 'borrador'; }), pro = an.list.filter(function (a) { return a.estado === 'programado'; }), pub = an.list.filter(function (a) { return a.estado === 'publicado'; });
    function actions(a) {
      var bor = a.estado === 'borrador';
      var ed = h('button', { class: 'btn sm', type: 'button', text: 'Editar', onclick: function () { anEdit(a); } });
      var pr = h('button', { class: 'btn sm', type: 'button', text: 'Programar', onclick: function () { anProgramar(a); } });
      var py = h('button', { class: 'btn sm pri', type: 'button', text: 'Publicar ya', onclick: function (ev) { anPublishNow(a, ev.currentTarget); } });
      var bo = h('button', { class: 'btn sm danger', type: 'button', text: 'Borrar', onclick: function () { anDelete(a); } });
      return h('div', { class: 'an-acts' + (bor ? ' four' : '') }, bor ? [pr, py, ed, bo] : [ed, py, bo]);
    }
    function by(a) { return 'Escrito por ' + anQuien(a.autor) + (a.editor ? ' · cambiado por ' + anQuien(a.editor) + ' ' + anAgo(a.editado) : ' ' + anAgo(a.creado)); }
    if (bor.length) {
      wrap.appendChild(h('h3', { class: 'bx-h3 an-h', text: 'Borradores (' + bor.length + ')' }));
      bor.forEach(function (a) {
        wrap.appendChild(h('div', { class: 'card an-c bor' + (dr.id === a.id ? ' sel' : '') }, [
          h('div', { class: 'an-ch' }, [h('b', { class: 'an-tt tam-' + anTam(a), text: a.titulo }), h('span', { class: 'chip', text: 'Borrador' })]),
          h('p', { class: 'an-t', text: a.texto }),
          h('p', { class: 'muted small', style: 'margin:0', text: by(a) + (a.sale ? ' · propuesto para ' + anCuando(a.sale) : '') }),
          actions(a)]));
      });
    }
    if (pro.length) {
      wrap.appendChild(h('h3', { class: 'bx-h3 an-h', text: 'Programados (' + pro.length + ')' }));
      pro.forEach(function (a) {
        wrap.appendChild(h('div', { class: 'card an-c pro' + (dr.id === a.id ? ' sel' : '') }, [
          h('div', { class: 'an-ch' }, [h('b', { class: 'an-tt tam-' + anTam(a), text: a.titulo }), h('span', { class: 'chip on', text: 'Programado' })]),
          h('p', { class: 'an-sale', text: 'Sale ' + anCuando(a.sale) }),
          h('p', { class: 'an-t', text: a.texto }),
          h('p', { class: 'muted small', style: 'margin:0', text: 'Se mostrará hasta el ' + anFecha(a.hasta) + ' · ' + by(a) }),
          actions(a)]));
      });
    }
    wrap.appendChild(h('h3', { class: 'bx-h3 an-h', text: 'Publicados' }));
    if (!pub.length) { wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: 'Todavía no has publicado ningún anuncio.' })])); return; }
    var mem = boxMembers();
    pub.forEach(function (a) {
      var dest = mem.filter(function (m) { return m.user_id !== a.autor; }), s = an.seen[a.id] || {};
      var vis = dest.filter(function (m) { return s[m.user_id]; }).length, on = a.hasta >= today;
      var pct = dest.length ? Math.round(vis * 100 / dest.length) : 0;
      wrap.appendChild(h('div', { class: 'card an-c' + (on ? '' : ' off') }, [
        h('div', { class: 'an-ch' }, [h('b', { class: 'an-tt tam-' + anTam(a), text: a.titulo }), h('span', { class: 'chip' + (on ? ' on' : ''), text: on ? 'Activo' : 'Terminado' })]),
        h('p', { class: 'an-t', text: a.texto }),
        h('p', { class: 'muted small', style: 'margin:0', text: 'Publicado ' + anAgo(a.publicado || a.creado) + ' · ' + (on ? 'sale hasta el ' : 'salió hasta el ') + anFecha(a.hasta) }),
        h('div', { class: 'an-f' }, [
          h('div', { class: 'an-v' }, [h('b', { text: 'Visto por ' + vis + ' de ' + dest.length }), h('span', { class: 'an-bar', role: 'img', 'aria-label': pct + ' %' }, h('i', { style: 'width:' + pct + '%' }))]),
          h('button', { class: 'btn sm danger', type: 'button', text: 'Borrar', onclick: function () { anDelete(a); } })
        ])
      ]));
    });
    wrap.appendChild(h('button', { class: 'btn ghost wide', type: 'button', text: 'Actualizar', onclick: function (ev) { busy(ev.currentTarget, 'Actualizando…'); anLoadBox(true).then(function () { render(); }, function (e) { toast(nbMsg(e)); render(); }); } }));
  }
  function anRpcSave(o) {
    var pr = { p_id: o.id || null, p_box: BX.cur.id, p_titulo: o.t, p_texto: o.x, p_hasta: o.h, p_estado: o.estado, p_sale: o.sale || null };
    if (o.tam) pr.p_tam = o.tam;
    return nbRpc('anuncio_guardar', pr);
  }
  function anAfter(msg) {
    toast(msg);
    return anLoadBox(true).catch(function () {}).then(function () { render(); });
  }
  function anSave(estado, btn) {
    var dr = BX.anDraft, t = (dr.t || '').trim(), x = (dr.x || '').trim(), today = todayStr(), sale = null;
    if (!t) { toast('Ponle un título al anuncio'); var f1 = $('input[aria-label="Título del anuncio"]'); if (f1) f1.focus(); return; }
    if (!x) { toast('Escribe el mensaje del anuncio'); var f2 = $('textarea[aria-label="Mensaje del anuncio"]'); if (f2) f2.focus(); return; }
    if (dr.cuando === 'prog') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dr.d) || !/^\d{2}:\d{2}$/.test(dr.hr || '')) { toast('Elige el día y la hora a la que sale'); return; }
      var at = new Date(dr.d + 'T' + dr.hr + ':00');
      if (estado === 'programado' && at.getTime() < Date.now() + 60000) { toast('Esa hora ya ha pasado: elige una más tarde'); return; }
      if (dr.d > addDays(today, 90)) { toast('Se puede programar como mucho a 3 meses vista'); return; }
      if (at.getTime() > Date.now() + 60000) sale = at.toISOString();
      else if (estado === 'borrador') sale = null;
    }
    var base = sale ? dr.d : today;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dr.h || '') || dr.h < base || dr.h > addDays(base, 90)) { toast(dr.h && dr.h < base ? '«Se muestra hasta» tiene que ser el día que sale o después' : 'Elige hasta qué día se muestra (como mucho 3 meses)'); return; }
    var o = { id: dr.id, t: t, x: x, h: dr.h, estado: estado, sale: sale, tam: anTam(dr) };
    function go() {
      busy(btn, estado === 'borrador' ? 'Guardando…' : estado === 'programado' ? 'Programando…' : 'Publicando…');
      anRpcSave(o).then(function () {
        BX.anDraft = null;
        var nc = boxMembers().filter(function (m) { return m.rol === 'coach' && m.user_id !== nbUser().id; }).length;
        return anAfter(estado === 'publicado' ? 'Anuncio publicado ✓' : estado === 'programado' ? 'Programado: saldrá ' + anCuando(sale) + ' ✓' : 'Guardado en borradores ✓' + (nc ? ' Los otros coaches tienen un aviso para revisarlo.' : ''));
      }, function (e) { unbusy(btn); toast(nbMsg(e)); if (/ya_publicado|anuncio_no_existe/.test(String(e && e.message))) { BX.anDraft = null; anLoadBox(true).catch(function () {}).then(function () { render(); }); } });
    }
    if (estado !== 'publicado') { go(); return; }
    ask({ title: 'Publicar anuncio', text: '«' + t + '» les saldrá ahora a ' + plural(anDest(dr.id ? dr : null), 'persona', 'personas') + ' del box hasta el ' + anFecha(dr.h) + '.', ok: 'Publicar' }).then(function (ok) { if (ok) go(); });
  }
  // Desde un borrador: elegir día y hora y programarlo sin abrir el editor
  function anProgramar(a) {
    var today = todayStr();
    var l = a.sale && new Date(a.sale).getTime() > Date.now() + 60000 ? anLocal(a.sale) : { d: addDays(today, 1), hr: '09:00' };
    var dd = h('input', { class: 'i', type: 'date', min: today, max: addDays(today, 90), value: l.d, 'aria-label': 'Día que sale' });
    var hh = h('input', { class: 'i', type: 'time', step: '300', value: l.hr, 'aria-label': 'Hora a la que sale' });
    var hAuto = !(a.hasta >= l.d && a.hasta <= addDays(l.d, 90));
    var hs = h('input', { class: 'i', type: 'date', value: hAuto ? addDays(l.d, 7) : a.hasta, 'aria-label': 'Se muestra hasta' });
    var note = h('p', { class: 'muted small an-note' });
    function ok() { return /^\d{4}-\d{2}-\d{2}$/.test(dd.value) && /^\d{2}:\d{2}$/.test(hh.value); }
    function upd() {
      var b = /^\d{4}-\d{2}-\d{2}$/.test(dd.value) ? dd.value : today; hs.min = b; hs.max = addDays(b, 90);
      note.textContent = ok() && /^\d{4}-\d{2}-\d{2}$/.test(hs.value) ? 'Saldrá ' + anCuando(dd.value + 'T' + hh.value + ':00') + ' y se mostrará al abrir la app hasta el ' + anFecha(hs.value) + '.' : 'Elige el día y la hora.';
    }
    dd.onchange = function () { if (/^\d{4}-\d{2}-\d{2}$/.test(dd.value) && (hAuto || hs.value < dd.value || hs.value > addDays(dd.value, 90))) { hs.value = addDays(dd.value, 7); hAuto = true; } upd(); };
    hh.oninput = hh.onchange = upd; hs.oninput = hs.onchange = function () { hAuto = false; upd(); };
    var pb = h('button', { class: 'btn pri grow', type: 'button', text: 'Programar', onclick: function () {
      if (!ok()) { toast('Elige el día y la hora a la que sale'); return; }
      var at = new Date(dd.value + 'T' + hh.value + ':00');
      if (at.getTime() < Date.now() + 60000) { toast('Esa hora ya ha pasado: elige una más tarde'); return; }
      if (dd.value > addDays(today, 90)) { toast('Se puede programar como mucho a 3 meses vista'); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(hs.value) || hs.value < dd.value || hs.value > addDays(dd.value, 90)) { toast('«Se muestra hasta» tiene que ser el día que sale o después (como mucho 3 meses)'); return; }
      var sale = at.toISOString();
      busy(pb, 'Programando…');
      anRpcSave({ id: a.id, t: a.titulo, x: a.texto, h: hs.value, estado: 'programado', sale: sale }).then(function () {
        closeModal(); if (BX.anDraft && BX.anDraft.id === a.id) BX.anDraft = null;
        return anAfter('Programado: saldrá ' + anCuando(sale) + ' ✓');
      }, function (e) { unbusy(pb); toast(nbMsg(e)); if (/ya_publicado|anuncio_no_existe/.test(String(e && e.message))) { closeModal(); anLoadBox(true).catch(function () {}).then(function () { render(); }); } });
    } });
    openModal(h('div', { class: 'sheet an-prog' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Programar anuncio' }),
      h('p', { class: 'muted', style: 'margin:0 0 12px', text: '«' + a.titulo + '»' + (a.sale ? ' · hora propuesta: ' + anCuando(a.sale) : '') }),
      h('div', { class: 'an-when' }, [h('label', { class: 'f' }, ['Día', dd]), h('label', { class: 'f' }, ['Hora', hh])]),
      h('label', { class: 'f' }, ['Se muestra hasta', hs]), note,
      h('div', { class: 'bar', style: 'margin-top:6px' }, [pb, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
    upd();
  }
  function anPublishNow(a, btn) {
    var today = todayStr();
    if (a.hasta < today) { toast('La fecha «Se muestra hasta» ya ha pasado: dale a Editar y elige otra.'); return; }
    ask({ title: 'Publicar ya', text: '«' + a.titulo + '» les saldrá ahora a ' + plural(anDest(a), 'persona', 'personas') + ' del box hasta el ' + anFecha(a.hasta) + (a.estado === 'programado' ? ', sin esperar a su hora.' : '.'), ok: 'Publicar ya' }).then(function (ok) {
      if (!ok) return;
      busy(btn, 'Publicando…');
      anRpcSave({ id: a.id, t: a.titulo, x: a.texto, h: a.hasta, estado: 'publicado' }).then(function () { if (BX.anDraft && BX.anDraft.id === a.id) BX.anDraft = null; return anAfter('Anuncio publicado ✓'); },
        function (e) { unbusy(btn); toast(nbMsg(e)); anLoadBox(true).catch(function () {}).then(function () { render(); }); });
    });
  }
  function anDelete(a) {
    var txt = a.estado === 'publicado' ? 'Se borrará «' + a.titulo + '» y se quitará también de la campanita de todos. No se puede deshacer.' : 'Se borrará «' + a.titulo + '» y ya no saldrá. No se puede deshacer.';
    ask({ title: 'Borrar anuncio', text: txt, ok: 'Borrar', danger: true }).then(function (ok) {
      if (!ok) return;
      nbRpc('anuncio_borrar', { p_id: a.id }).then(function () { if (BX.anDraft && BX.anDraft.id === a.id) BX.anDraft = null; return anAfter('Anuncio borrado'); }, function (e) { toast(nbMsg(e)); });
    });
  }
  function ajSave(patch) {
    var prev = Object.assign({}, NB.ajustes);
    Object.assign(NB.ajustes, patch); render();
    var row = { aviso_plaza: NB.ajustes.aviso_plaza, recordatorio_h: NB.ajustes.recordatorio_h, por_correo: NB.ajustes.por_correo !== false };
    if (!NB.privOld) row.oculto_clases = NB.ajustes.oculto_clases === true;
    nbUpsert('ajustes', [row]).then(function () { toast('Guardado ✓'); }, function (e) { NB.ajustes = prev; render(); toast(nbMsg(e)); });
  }
  function ajYesNo(label, on, set) {
    return h('div', { class: 'av-row' }, [h('span', { class: 'av-l', text: label }),
      h('div', { class: 'seg', role: 'group', 'aria-label': label }, [
        h('button', { type: 'button', 'aria-pressed': on ? 'true' : 'false', text: 'Sí', onclick: function () { if (!on) set(true); } }),
        h('button', { type: 'button', 'aria-pressed': on ? 'false' : 'true', text: 'No', onclick: function () { if (on) set(false); } })])]);
  }
  // Alumno: si quiere salir con su nombre en «quién va» de las clases
  function privCard() {
    if (!CLOUD || !nbOn()) return null;
    var aj = ajLoad();
    if (!aj || aj.err || NB.privOld) return null;
    var on = !aj.oculto_clases;
    return h('div', { class: 'card pf-priv' }, [h('h3', { class: 'bx-h3', text: 'Privacidad' }),
      ajYesNo('Que mis compañeros vean mi nombre en «quién va» de las clases y en el ranking de constancia', on, function (v) { ajSave({ oculto_clases: !v }); }),
      h('p', { class: 'muted small', style: 'margin:8px 0 0', text: on ? 'Si eliges «No», en la lista de la clase saldrás como «Un compañero» y tus compañeros no te verán en el ranking de constancia. Tu plaza cuenta igual y tus coaches siempre ven quién va.' : 'En la lista de la clase sales como «Un compañero» y tus compañeros no te ven en el ranking de constancia (tú sí ves tu puesto). Tu plaza cuenta igual y tus coaches siempre ven quién va.' })]);
  }
  function avisosCard() {
    if (!CLOUD || !nbOn()) return null;
    var u = nbUser(), aj = ajLoad();
    if (!aj) {
      return h('div', { class: 'card pf-avisos' }, [h('h3', { class: 'bx-h3', text: 'Avisos' }), h('p', { class: 'muted small', text: 'Cargando…' })]);
    }
    if (aj.err) return null;
    var save = ajSave, yesNo = ajYesNo;
    var rec = aj.recordatorio_h, kids = [h('h3', { class: 'bx-h3', text: 'Avisos' }),
      h('div', { class: 'rk-h av-sec', text: 'Qué te avisamos' }),
      yesNo('Avisarme cuando salga de la lista de espera y tenga plaza', aj.aviso_plaza, function (v) { save({ aviso_plaza: v }); }),
      yesNo('Recordatorio antes de mis clases', !!rec, function (v) { save({ recordatorio_h: v ? 2 : null }); })];
    if (rec) {
      var sel = h('select', { class: 'i', 'aria-label': 'Cuánto antes del recordatorio' }, [1, 2, 3, 12, 24].map(function (n) { var o = h('option', { value: String(n), text: plural(n, 'hora', 'horas') + ' antes' }); if (n === rec) o.selected = true; return o; }));
      sel.onchange = function () { save({ recordatorio_h: +sel.value }); };
      kids.push(h('label', { class: 'f av-when' }, ['¿Cuánto antes?', sel]));
    }
    kids.push(h('div', { class: 'rk-h av-sec', text: 'Cómo te llegan' }));
    kids.push(pushRow());
    kids.push(yesNo('Por correo, si no tienes las notificaciones activadas (' + (u.email || 'tu correo') + ')', aj.por_correo !== false, function (v) { save({ por_correo: v }); }));
    kids.push(h('p', { class: 'muted small av-bell', text: 'Además, siempre quedan guardados en la campanita de arriba.' }));
    return h('div', { class: 'card pf-avisos' }, kids);
  }
  /* En «Mi perfil»: el código de cada box del que eres coach, por si se olvida */
  function myBoxCard() {
    if (!CLOUD || !nbOn()) return null;
    if (!BX.loaded) { if (!BX.loading && !BX.err) boxLoad(); return null; }
    var mine = (BX.boxes || []).filter(function (b) { return BX.mine[b.id] === 'coach' && b.codigo; });
    if (!mine.length) return null;
    return h('div', { class: 'card pf-box' }, [h('h3', { class: 'bx-h3', text: mine.length > 1 ? 'Mis boxes' : 'Mi box' })].concat(mine.map(function (b) {
      return h('div', { class: 'pf-boxr' }, [
        h('div', { class: 'pf-boxn' }, [h('b', { text: b.nombre }), h('span', { class: 'chip', text: 'Coach' })]),
        h('div', { class: 'muted small', text: 'Código para que tus alumnos entren' }),
        h('div', { class: 'bx-code-v pf-code', text: b.codigo }),
        h('div', { class: 'bar' }, [
          h('button', { class: 'btn sm', type: 'button', text: 'Copiar código', onclick: function () { copyCode(b); } }),
          h('button', { class: 'btn pri sm', type: 'button', text: 'Invitar', onclick: function () { shareCode(b); } })
        ])
      ]);
    })));
  }
  function busy(btn, t) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = t; }
  function unbusy(btn) { btn.disabled = false; btn.textContent = btn.dataset.t || btn.textContent; }

  /* Pantalla «Box» */
  function boxDayEl(wrap) {
    var d = BX.date || todayStr(), today = todayStr();
    if (lgBoxPending()) wrap.appendChild(lgBoxCard());
    if (boxCoach()) { inactCard(wrap); drCard(wrap); }
    wrap.appendChild(h('div', { class: 'bx-day' }, [
      h('button', { class: 'thm', type: 'button', 'aria-label': 'Día anterior', text: '‹', onclick: function () { boxGo(addDays(d, -1)); } }),
      h('div', { class: 'bx-dt' }, [h('b', { text: d === today ? 'Hoy' : d === addDays(today, 1) ? 'Mañana' : d === addDays(today, -1) ? 'Ayer' : DLF[wd(d)] }), h('span', { text: dayNum(d) + ' de ' + MN[monIdx(d)] })]),
      h('button', { class: 'thm', type: 'button', 'aria-label': 'Día siguiente', text: '›', onclick: function () { boxGo(addDays(d, 1)); } }),
      d !== today ? h('button', { class: 'btn sm', type: 'button', text: 'Hoy', onclick: function () { boxGo(today); } }) : null
    ]));
    var list = BX.wods[d], dcls0 = classesOf(d), dcls = sedeFilter(dcls0);
    if (list && dcls0.length) wrap.appendChild(h('div', { class: 'card bx-cls' }, [h('div', { class: 'rk-h', text: 'Clases de este día' }), sedeSeg(), dcls.length ? null : h('p', { class: 'muted', style: 'margin:6px 0 2px', text: 'Este día no hay clases en ' + (sedeById(sedeF()) || {}).nombre + '.' })].concat(dcls.map(function (c) { return clsRow(d, c, list); }),
      [boxCoach() ? null : h('p', { class: 'rs-rules', text: 'Las reservas de cada semana se abren el domingo anterior a las 20:00. ' + (rsCancelH() ? 'Puedes borrarte hasta ' + plural(rsCancelH(), 'hora', 'horas') + ' antes de la clase.' : 'Puedes borrarte hasta que empiece la clase.') })])));
    if (!list) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); boxLoadDay(d).then(function () { rerender(true); }, function (e) { toast(nbMsg(e)); }); }
    else if (!list.length && !dcls0.length) { if (!boxCoach()) wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: 'Tu coach todavía no ha publicado el entreno de este día.' })])); }  // al coach se lo dice la tarjeta de publicar
    else { var op = wodNow(d, list); list.forEach(function (w) { wrap.appendChild(wodFold(w, 'c:' + d + ':' + w.id, op.indexOf(w) >= 0)); }); }
    // coach: publicar sesiones de su diario de ese día
    if (boxCoach() && list) {
      var mine = (byDay()[d] || []).filter(function (s) { return !BX.pub[s.id] && s.id.indexOf('bx-') !== 0; });
      var pubs = mine.map(function (s) {
        return h('div', { class: 'bx-pubr' }, [h('span', { class: 'bx-pubn' }, [h('b', { text: s.titulo || tagOf(s) || 'Sesión' }), h('span', { class: 'muted small', text: s.horas.map(fmtH).join(' · ') || exNames(s).slice(0, 3).join(' · ') })]),
          h('span', { class: 'bx-puba' }, [
            h('button', { class: 'btn sm', type: 'button', text: 'Editar', onclick: function () { S.editRet = 'box'; openEditor(JSON.parse(JSON.stringify(s)), false); } }),
            h('button', { class: 'btn sm danger', type: 'button', text: 'Eliminar', onclick: function () { coachDelete(null, s); } }),
            h('button', { class: 'btn pri sm', type: 'button', text: 'Publicar', onclick: function (ev) { busy(ev.currentTarget, 'Publicando…'); boxPublish(s); } })])]);
      });
      var nada = !pubs.length && !list.length;
      wrap.appendChild(h('div', { class: 'card bx-pub' }, [h('h3', { class: 'bx-h3', text: 'Publicar el entreno de ' + (d === today ? 'hoy' : 'este día') }), pubs.length ? null : h('p', { class: 'muted small', text: nada ? 'Todavía no has publicado nada. Crea el entreno, guárdalo y pulsa «Publicar» para que lo vean tus alumnos.' : 'Si quieres publicar otro entreno este día, créalo aquí.' })].concat(pubs, [
        h('button', { class: 'btn wide' + (nada ? ' pri' : ' ghost'), type: 'button', style: 'margin-top:8px', text: '+ Crear el entreno de ' + (d === today ? 'hoy' : 'este día'), onclick: function () { S.editRet = 'box'; openEditor(newSession(d), true); } })
      ])));
    }
  }
  function viewStu(tab) {
    var wrap = h('div', { class: 'bx stu' });
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: BX.cur ? BX.cur.nombre : 'Tu box' }), h('span', { class: 'chip', text: tab === 'dia' ? 'Entrenos' : 'Calendario' })]));
    if (!BX.loaded) {
      if (!BX.loading && !BX.err) boxLoad();
      wrap.appendChild(BX.err ? h('div', { class: 'hoy-empty' }, [h('p', { text: BX.err }), h('button', { class: 'btn', type: 'button', text: 'Reintentar', onclick: function () { BX.err = ''; boxLoad(); render(); } })]) : h('div', { class: 'empty', text: 'Cargando los entrenos de tu box…' }));
      return wrap;
    }
    if (tab === 'dia') { var pb = perfBan(); if (pb) wrap.appendChild(pb); }
    boxPoll();
    if (tab === 'cal') viewBoxCal(wrap);
    else stuDayEl(wrap);
    return wrap;
  }
  /* ---------- Día del alumno (estilo app de box): tira de días, tu próxima clase y clases con plazas ---------- */
  function dayLabel(d) { var t = todayStr(); return d === t ? 'Hoy' : d === addDays(t, 1) ? 'Mañana' : DLF[wd(d)] + ' ' + dayNum(d); }
  // Entreno plegable con el mismo diseño: la cabecera (tipo, horas y título) abre y cierra; se recuerda lo que abre o cierra
  function wodFold(w, key, def, label) { return foldCard(boxWodCard(w), w.s, key, def, label); }
  function foldCard(card, s, key, def, label) {
    BX.fold = BX.fold || {};
    var open = key in BX.fold ? BX.fold[key] : def;
    var head = [], body = h('div', { class: 'hs-body' });
    Array.prototype.slice.call(card.children).forEach(function (el) { if (el.classList.contains('hs-top') || el.classList.contains('hs-t')) head.push(el); else body.appendChild(el); });
    var nb = s.bloques.filter(function (b) { return hsRows(b).length; }), min = nb.reduce(function (a, b) { return a + (+b.min || 0); }, 0);
    var sum = plural(nb.length, 'bloque', 'bloques') + (min ? ' · ' + min + '′' : '');
    var top = head[0];
    if (top) top.appendChild(h('span', { class: 'hs-chev', 'aria-hidden': 'true', text: '›' }));
    var hd = h('div', { class: 'hs-fh', role: 'button', tabindex: '0', 'aria-expanded': open ? 'true' : 'false', 'aria-label': (open ? 'Cerrar ' : 'Abrir ') + (s.titulo || discName(s.disc)) + ', ' + s.horas.map(fmtH).join(', ') },
      [label ? h('div', { class: 'hs-lab', text: label }) : null].concat(head, [h('div', { class: 'hs-sum', text: sum })]));
    function tog() { BX.fold[key] = !open; rerender(true); }
    hd.addEventListener('click', tog);
    hd.addEventListener('keydown', function (ev) { if (ev.target === hd && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); tog(); } });
    card.textContent = '';
    card.classList.add('fold'); if (open) card.classList.add('open');
    card.id = 'wod-' + key.replace(/[^a-zA-Z0-9-]/g, '_');
    card.appendChild(hd); card.appendChild(body);
    return card;
  }
  // Coach: el entreno que «toca» hoy: el de la clase en marcha; si no, el siguiente; si ya terminaron todas, el último. Otros días, ninguno.
  function wodNow(d, list) {
    if (d !== todayStr() || !list.length) return [];
    var now = Date.now(), win = list.map(function (w) {
      var hs = (w.s.horas || []).map(function (x) { var p = String(x).split('-'); return [rsTime(d, p[0]), rsTime(d, p[1] || p[0])]; }).filter(function (p) { return !isNaN(p[0]); });
      return { w: w, hs: hs };
    }).filter(function (x) { return x.hs.length; });
    if (!win.length) return [list[0]];  // sin horas: el primero
    var on = win.filter(function (x) { return x.hs.some(function (p) { return now >= p[0] && now < p[1]; }); });
    if (on.length) return on.map(function (x) { return x.w; });
    var nx = null, nxT = Infinity, ls = null, lsT = -Infinity;
    win.forEach(function (x) { x.hs.forEach(function (p) { if (p[0] > now && p[0] < nxT) { nxT = p[0]; nx = x.w; } if (p[1] <= now && p[1] > lsT) { lsT = p[1]; ls = x.w; } }); });
    return nx ? [nx] : ls ? [ls] : [];
  }
  // Hoy del coach: asistencia de la clase en marcha o la siguiente; las flechas pasan por las clases de hoy y de los días de antes y después
  function asisAll(today) {
    var out = [];
    for (var k = -7; k <= 7; k++) { var d = addDays(today, k); classesOf(d).forEach(function (c) { out.push({ d: d, c: c }); }); }
    return out;
  }
  // de varias clases a la misma hora (en sedes distintas), la que más te toca: la que das tú o la de la sede que estás viendo
  function asisMia(x, list) {
    var a = list.filter(function (y) { return y.d === x.d && y.c.inicio === x.c.inicio; });
    if (a.length < 2) return x;
    var me = nbUser() && nbUser().id, sf = sedeF();
    return a.filter(function (y) { return me && clsCoach(y.c, y.d) === me; })[0] || a.filter(function (y) { return sf !== 'todas' && y.c.sede_id === sf; })[0] || x;
  }
  function asisDef(today, all) {
    var now = Date.now(), hoy = all.filter(function (x) { return x.d === today; });
    if (hoy.length) { for (var i = 0; i < hoy.length; i++) if (now < rsTime(today, hoy[i].c.fin)) return asisMia(hoy[i], hoy); return hoy[hoy.length - 1]; }
    var past = all.filter(function (x) { return rsTime(x.d, x.c.fin) <= now; }), last = past[past.length - 1];
    if (last && now <= listaVentana(last.c, last.d).cierra) return last;
    return all.filter(function (x) { return rsTime(x.d, x.c.inicio) > now; })[0] || last || null;
  }
  function asisDia(d, today) { return d === today ? 'Hoy' : d === addDays(today, -1) ? 'Ayer' : d === addDays(today, 1) ? 'Mañana' : DLF[wd(d)] + ' ' + dayNum(d); }
  function asisCard(today) {
    if (!CLOUD || !nbOn() || !boxIn() || !boxCoach() || !BX.cur) return null;
    var all = asisAll(today); if (!all.length) return null;
    if (!BX.asisSel || BX.asisD !== today) { var df = asisDef(today, all); BX.asisSel = df ? { d: df.d, cid: df.c.id } : null; BX.asisD = today; }
    var ix = -1;
    if (BX.asisSel) all.forEach(function (x, i) { if (x.d === BX.asisSel.d && x.c.id === BX.asisSel.cid) ix = i; });
    if (ix < 0) { var df2 = asisDef(today, all); ix = all.indexOf(df2); if (ix < 0) ix = 0; BX.asisSel = { d: all[ix].d, cid: all[ix].c.id }; }
    var c = all[ix].c, d = all[ix].d, now = Date.now(), ready = rsReady(d);
    var st = rsTime(d, c.inicio), fin = rsTime(d, c.fin), dayCls = classesOf(d), j = 0;
    dayCls.forEach(function (x, k) { if (x.id === c.id) j = k; });
    var when = now >= fin ? 'Terminada' : now >= st ? 'En curso'
      : d === today ? 'Empieza en ' + (st - now < 3600e3 ? Math.max(1, Math.round((st - now) / 6e4)) + ' min' : Math.floor((st - now) / 3600e3) + ' h ' + Math.round(((st - now) % 3600e3) / 6e4) + ' min')
      : 'Empieza a las ' + hhmm(c.inicio);
    if (d !== today) when = asisDia(d, today) + ' · ' + when;
    var cuenta = dayCls.length > 1 ? (j + 1) + ' de ' + dayCls.length + (d === today ? ' clases hoy' : ' clases ' + (d === addDays(today, -1) ? 'ayer' : d === addDays(today, 1) ? 'mañana' : 'ese día')) : d === today ? 'Única clase de hoy' : 'Única clase ' + (d === addDays(today, -1) ? 'de ayer' : d === addDays(today, 1) ? 'de mañana' : 'de ese día');
    function nav(dir, lab) {
      var to = ix + dir, ok = to >= 0 && to < all.length, tx = ok ? all[to] : null;
      var aria = lab + (tx && tx.d !== d ? ' (' + asisDia(tx.d, today).toLowerCase() + ')' : '');
      return h('button', { class: 'thm as-nav', type: 'button', 'aria-label': aria, title: tx ? asisDia(tx.d, today) + ' · ' + clsName(tx.c, tx.d) + ' ' + hhmm(tx.c.inicio) : null, disabled: ok ? null : true, text: dir < 0 ? '‹' : '›', onclick: function () {
        if (!ok) return; var go = function () { BX.asisSel = { d: tx.d, cid: tx.c.id }; rerender(true); }; if (!ltGuard(go)) go();
      } });
    }
    var same = sedesOn() ? dayCls.filter(function (x) { return x.inicio === c.inicio; }) : [], me = nbUser() && nbUser().id;
    var sds = same.length > 1 ? h('div', { class: 'as-sds', role: 'group', 'aria-label': 'Clases a la misma hora' }, [h('span', { class: 'as-sdl muted small', text: 'A la misma hora:' })].concat(same.map(function (x) {
      var sd = sedeOf(x), co = clsCoach(x, d), m = co ? memOf(co) : null;
      return h('button', { class: 'as-sd', type: 'button', 'aria-pressed': x.id === c.id ? 'true' : 'false', onclick: function () {
        if (x.id === c.id) return; var go = function () { BX.asisSel = { d: d, cid: x.id }; rerender(true); }; if (!ltGuard(go)) go();
      } }, [sd ? sedeDot(sd) : null, h('b', { text: sd ? sd.nombre : clsName(x, d) }), m ? h('span', { class: 'as-sdc', text: co === me ? 'Tú' : m.nombre }) : null]);
    }))) : null;
    var kids = [h('div', { class: 'as-h' }, [h('h3', { class: 'bx-h3', text: 'Asistencia' }), h('span', { class: 'muted small', text: cuenta })]), sds,
      h('div', { class: 'as-cls' + (d !== today ? ' otro' : ''), style: dvar(clsDisc(c, d)) }, [nav(-1, 'Clase anterior'), h('div', { class: 'as-c' }, [h('b', { text: clsName(c, d) + ' · ' + clsTime(c) + sedeSuf(c) }), h('span', { class: 'as-w' + (when === 'En curso' ? ' live' : ''), text: when })]), nav(1, 'Clase siguiente')])];
    if (d !== today) kids.push(h('button', { class: 'btn ghost sm as-today', type: 'button', text: '← Volver a hoy', onclick: function () { var go = function () { BX.asisSel = null; BX.asisD = null; rerender(true); }; if (!ltGuard(go)) go(); } }));
    if (!ready) kids.push(h('p', { class: 'muted', text: 'Cargando…' }));
    else {
      var rl = rsList(c, d), pl = rl.filter(function (r) { return r.estado === 'plaza'; }), es = rl.filter(function (r) { return r.estado === 'espera'; }), cap = rsCap(c);
      kids.push(h('div', { class: 'as-occ' }, [h('b', { text: cap ? pl.length + '/' + cap + ' plazas' : plural(pl.length, 'apuntado', 'apuntados') }), es.length ? h('span', { class: 'muted small', text: ' · ' + es.length + ' en espera' }) : null,
        cap ? h('span', { class: 'stu-bar as-bar', style: dvar(clsDisc(c, d)), 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.min(100, Math.round(pl.length / cap * 100)) + '%' })) : null]));
      var lv = listaVentana(c, d);
      if (now >= lv.abre && ltSet(c, d, 'hoy')) kids.push(h('div', { class: 'rk-h', style: 'margin-top:12px', text: now <= lv.cierra ? 'Pasar lista' : 'Quién vino' }), ltEditor(true));
      else {
        if (!pl.length) kids.push(h('p', { class: 'muted', style: 'margin:6px 0 0', text: 'Todavía no se ha apuntado nadie.' }));
        else kids.push(h('div', { class: 'as-list' }, pl.map(function (r) { return h('div', { class: 'as-p' }, [memAvatar(r.user_id, 'sm'), h('span', { text: rsName(r.user_id) })]); })));
        if (es.length) kids.push(h('div', { class: 'rk-h', style: 'margin-top:10px', text: 'Lista de espera' }), h('div', { class: 'as-list' }, es.map(function (r, i) { return h('div', { class: 'as-p wait' }, [h('i', { class: 'as-n', text: String(i + 1) }), memAvatar(r.user_id, 'sm'), h('span', { text: rsName(r.user_id) })]); })));
        if (now < lv.abre) { var ab = fmtCierre(lv.abre); kids.push(h('p', { class: 'muted small', style: 'margin:10px 0 0', text: 'Podrás pasar lista ' + (ab.indexOf('hoy a las ') === 0 ? 'desde las ' + ab.slice(10) : ab.replace(' a las ', ' desde las ')) + ' (1 hora antes de la clase).' })); }
      }
    }
    kids.push(h('button', { class: 'btn ghost sm as-go', type: 'button', text: 'Ver en el box ›', onclick: function () { var go = function () { goDay(d); }; if (!ltGuard(go)) go(); } }));
    return h('div', { class: 'card as-card' }, kids);
  }
  function goClassWod(d, c) {
    BX.wodGo = { d: d, cid: c.id };
    if (BX.date === d && BX.wods[d]) { rerender(true); stuWodGo(); return; }
    BX.date = d; render();
    boxLoadDay(d).then(function () { rerender(true); stuWodGo(); }, function (e) { toast(nbMsg(e)); });
  }
  function stuWodGo() {
    var g = BX.wodGo; if (!g || BX.date !== g.d || !BX.wods[g.d]) return;
    BX.wodGo = null;
    var c = classesOf(g.d).filter(function (x) { return x.id === g.cid; })[0], w = c && wodForClass(BX.wods[g.d], c);
    if (w) { wodShow(g.d, w); return; }
    scrTo(0);
    var sw = c && g.d >= todayStr() ? seeWhen(g.d, c) : '';
    toast(sw ? 'El entreno de esa clase se verá ' + sw : 'Tu coach todavía no ha publicado el entreno de esa clase');
  }
  function wodShow(d, w, pre) {
    var key = (pre || 'd:') + d + ':' + w.id; BX.fold = BX.fold || {}; BX.fold[key] = true; rerender(true);
    setTimeout(function () { var el = document.getElementById('wod-' + key.replace(/[^a-zA-Z0-9-]/g, '_')); if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }, 60);
  }
  // Si hoy no tiene clase: «Tu próximo entreno» arriba (desplegable con su entreno, o cuándo se podrá ver)
  function nextWodEl(nx) {
    var lab = 'Tu próximo entreno · ' + dayLabel(nx.d) + ' · ' + hhmm(nx.c.inicio) + ' · ' + clsName(nx.c, nx.d) + sedeSuf(nx.c), list = BX.wods[nx.d];
    if (!list && !BX.nxLd) { BX.nxLd = 1; boxLoadDay(nx.d, true).then(function () { BX.nxLd = 0; rerender(true); }, function () { BX.nxLd = 0; }); }
    var w = list ? wodForClass(list, nx.c) : null;
    if (w) return wodFold(w, 'nx:' + nx.d + ':' + w.id, false, lab);
    var sw = seeWhen(nx.d, nx.c);
    return h('button', { class: 'stu-next', type: 'button', style: dvar(clsDisc(nx.c, nx.d)), onclick: function () { goClassWod(nx.d, nx.c); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.box }),
      h('span', { class: 'stu-nx' }, [h('span', { text: 'Tu próximo entreno' }), h('b', { text: dayLabel(nx.d) + ' · ' + hhmm(nx.c.inicio) + ' · ' + clsName(nx.c, nx.d) }), h('span', { class: 'stu-nx-s', text: !list ? 'Cargando…' : sw ? 'El entreno se verá ' + sw : 'Tu coach todavía no lo ha publicado' })]), h('span', { class: 'bx-ban-go', text: '›' })]);
  }
  function stuNext() {
    var t = todayStr(), now = Date.now();
    for (var i = 0; i < 14; i++) {
      var d = addDays(t, i), cs = classesOf(d);
      for (var j = 0; j < cs.length; j++) { var r = rsMine(cs[j], d); if (r && r.estado === 'plaza' && rsTime(d, cs[j].inicio) > now) return { d: d, c: cs[j] }; }
    }
    return null;
  }
  // Coach de una clase un día: la sustitución de ese día o el fijo del horario (solo si sigue siendo coach del box)
  function clsCoach(c, d) {
    var k = c.id + '|' + d, u = BX.cc && k in BX.cc ? BX.cc[k] : c.coach_id, m = u ? memOf(u) : null;
    return m && m.rol === 'coach' ? u : null;
  }
  function pickCoach(c, d) {
    var coaches = boxMembers().filter(function (m) { return m.rol === 'coach'; }), cur = d ? clsCoach(c, d) : (c.coach_id || null), fijo = c.coach_id && memOf(c.coach_id) ? c.coach_id : null;
    var ov = !!(d && BX.cc && (c.id + '|' + d) in BX.cc);  // ese día tiene un cambio puntual (otro coach o «sin coach»)
    function done(msg) { closeModal(); toast(msg); }
    // Pulsar otra vez el coach marcado lo quita: en el horario la clase queda sin coach; en un día, ese día va sin coach hasta que se elija otro
    function quitar() {
      if (!d) { choose(null); return; }
      nbRpc('clase_coach_quitar', { p_clase: c.id, p_fecha: d }).then(function () { return boxWeekResv(d, true); }).then(function () { done('Coach quitado: este día la clase va sin coach ✓'); render(); }, function (e) { toast(nbMsg(e)); });
    }
    function choose(u) {
      if (d) {
        nbRpc('clase_coach_poner', { p_clase: c.id, p_fecha: d, p_coach: u }).then(function () { return boxWeekResv(d, true); }).then(function () { done(u && u !== fijo ? 'Coach cambiado solo para este día ✓' : 'Coach como en el horario ✓'); render(); }, function (e) { toast(nbMsg(e)); });
      } else {
        nbApi('/rest/v1/horario?id=eq.' + qv(c.id), { method: 'PATCH', body: { coach_id: u }, headers: { Prefer: 'return=minimal' } }).then(function () { c.coach_id = u; done(u ? 'Coach de la clase: ' + memName(u) + ' ✓' : 'Coach quitado: la clase queda sin coach ✓'); render(); }, function (e) { toast(nbMsg(e)); });
      }
    }
    var opts = coaches.map(function (m) { return h('button', { class: 'cc-opt' + (m.user_id === cur ? ' sel' : ''), type: 'button', onclick: function () { if (m.user_id === cur) quitar(); else choose(m.user_id); } }, [memAvatar(m.user_id, 'sm'), h('span', { text: memFull(m) + (m.user_id === nbUser().id ? ' (tú)' : '') }), m.user_id === cur ? h('b', { text: '✓' }) : null]); });
    if (d) opts.push(h('button', { class: 'cc-opt' + (!ov ? ' sel' : ''), type: 'button', onclick: function () { choose(null); } }, [h('span', { class: 'cc-ic', text: '↺' }), h('span', { text: fijo ? 'Como en el horario (' + memName(fijo) + ')' : 'Como en el horario (sin coach)' })]));
    else opts.push(h('button', { class: 'cc-opt' + (!cur ? ' sel' : ''), type: 'button', onclick: function () { choose(null); } }, [h('span', { class: 'cc-ic', text: '–' }), h('span', { text: 'Sin asignar' })]));
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: d ? 'Coach de esta clase' : 'Coach fijo de la clase' }),
      h('p', { class: 'muted', style: 'margin:0 0 12px', text: clsName(c, d) + ' · ' + (d ? dayLabel(d) + ' · ' : 'cada ' + DLF[c.dia - 1].toLowerCase() + ' · ') + clsTime(c) + (d ? '. Solo cambia este día; el horario sigue igual.' : '. Será el coach de esta clase todas las semanas.') }),
      d && ov && !cur ? h('p', { class: 'cc-none', text: 'Ahora este día la clase va sin coach.' }) : null,
      h('div', { class: 'cc-opts' }, opts),
      cur ? h('p', { class: 'muted small', style: 'margin:10px 0 0', text: 'Para quitar al coach marcado, púlsalo otra vez.' }) : null
    ]));
  }
  function coachChip(u) { return h('span', { class: 'cc-chip' }, [memAvatar(u, 'xs'), h('span', { text: 'Coach: ' + memName(u) })]); }
  // Alumno: coach y «Ver quién va (n)» debajo de la clase
  function clsPeopleEl(d, c, pl, es) {
    var u = clsCoach(c, d);
    return h('div', { class: 'cc-line' }, [u ? coachChip(u) : null,
      h('button', { class: 'stu-lnk cc-who', type: 'button', text: pl.length ? 'Ver quién va (' + pl.length + ') ›' : 'Nadie apuntado aún', disabled: pl.length ? null : true, onclick: function () { whoSheet(d, c); } })]);
  }
  function whoList(d, c) {
    var me = nbUser().id, all = rsList(c, d), pl = all.filter(function (r) { return r.estado === 'plaza'; }), es = all.filter(function (r) { return r.estado === 'espera'; });
    var u = clsCoach(c, d), kids = [];
    kids.push(h('div', { class: 'rk-h', text: 'Coach' }), u ? h('div', { class: 'as-p cc-coach' }, [memAvatar(u, 'sm'), h('span', { text: memName(u) + (u === me ? ' (tú)' : '') })]) : h('p', { class: 'muted', style: 'margin:4px 0 0', text: 'Sin asignar todavía.' }));
    kids.push(h('div', { class: 'rk-h', style: 'margin-top:14px', text: 'Quién va · ' + pl.length + (rsCap(c) ? ' de ' + rsCap(c) : '') }));
    var hid = pl.filter(function (r) { return !r.user_id; }).length, vis = pl.filter(function (r) { return r.user_id; });
    kids.push(pl.length ? h('div', { class: 'as-list' }, vis.map(function (r) { return h('div', { class: 'as-p' + (r.user_id === me ? ' me' : '') }, [memAvatar(r.user_id, 'sm'), h('span', { text: memName(r.user_id) + (r.user_id === me ? ' (tú)' : '') })]); })
      .concat(hid ? [h('div', { class: 'as-p as-anon' }, [h('span', { class: 'av sm av-anon', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/></svg>' }), h('span', { text: hid > 1 ? hid + ' compañeros más' : 'Un compañero' })])] : []))
      : h('p', { class: 'muted', style: 'margin:4px 0 0', text: 'Todavía no se ha apuntado nadie.' }));
    if (es.length) kids.push(h('p', { class: 'muted small', style: 'margin:10px 0 0', text: '+ ' + plural(es.length, 'persona', 'personas') + ' en lista de espera' }));
    return h('div', { class: 'who' }, kids);
  }
  function whoSheet(d, c) {
    openModal(h('div', { class: 'sheet cs', style: dvar(clsDisc(c, d)) }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('div', { class: 'cs-h' }, [h('i', { class: 'cs-dot', 'aria-hidden': 'true' }), h('div', null, [h('h3', { text: clsName(c, d) }), h('p', { class: 'muted', text: dayLabel(d) + ' · ' + clsTime(c) + sedeSuf(c) })])]),
      h('div', { style: 'margin-top:14px' }, whoList(d, c))
    ]));
  }
  function stuRow(d, c, list, ready) {
    var today = todayStr(), now = Date.now(), start = rsTime(d, c.inicio), past = now >= start;
    var all = ready ? rsList(c, d) : [], pl = all.filter(function (r) { return r.estado === 'plaza'; }), es = all.filter(function (r) { return r.estado === 'espera'; });
    var cap = rsCap(c), full = cap != null && pl.length >= cap, me = ready ? rsMine(c, d) : null;
    var info = !ready ? '…' : cap != null ? (full ? 'Llena' : pl.length + '/' + cap + ' plazas') : plural(pl.length, 'apuntado', 'apuntados');
    if (ready && es.length) info += ' · ' + es.length + ' en espera';
    var w = list ? wodForClass(list, c) : null, sw = !w && d >= today ? seeWhen(d, c) : '';
    var wodTxt = w ? '✓ Entreno publicado' : sw ? 'Entreno: se verá ' + sw : d >= today && !past ? 'Entreno: aún sin publicar' : '';
    var act = [];
    if (ready) {
      if (past) act.push(h('span', { class: 'stu-s' + (me && me.estado === 'plaza' ? ' ok' : ''), text: me && me.estado === 'plaza' ? '✓ Fuiste' : 'Cerrada' }));
      else if (now < rsOpenAt(d)) { var so = rsOpenDay(d); act.push(h('span', { class: 'stu-s', text: 'Abre ' + (so === today ? 'hoy' : so === addDays(today, 1) ? 'mañana' : 'dom ' + dayNum(so)) + ' 20:00' })); }
      else if (me && me.estado === 'plaza') {
        act.push(h('span', { class: 'stu-s ok', text: '✓ Dentro' }));
        if (now <= start - rsCancelH() * 3600e3) act.push(h('button', { class: 'stu-lnk', type: 'button', text: 'Borrarme', onclick: function () { rsCancel(c, d, me); } }));
        else act.push(h('span', { class: 'stu-s small', text: 'Ya no puedes borrarte' }));
      } else if (me) {
        var pos = 0; es.forEach(function (r, i) { if (r.user_id === me.user_id) pos = i + 1; });
        act.push(h('span', { class: 'stu-s wait', text: 'Espera n.º ' + pos }));
        act.push(h('button', { class: 'stu-lnk', type: 'button', text: 'Salir', onclick: function () { rsCancel(c, d, me); } }));
      } else if (tfBlock(c, d)) act.push(tfNoBtn(tfBlock(c, d), 'stu-s'));
      else act.push(h('button', { class: 'btn sm' + (full ? '' : ' pri'), type: 'button', text: full ? 'Lista de espera' : 'Reservar', onclick: function (ev) { rsBook(c, d, ev.currentTarget); } }));
    }
    var pct = cap ? Math.min(100, Math.round(pl.length / cap * 100)) : 0;
    return h('div', { class: 'stu-cl' + (past ? ' past' : '') + (me && me.estado === 'plaza' ? ' mine' : ''), style: dvar(clsDisc(c, d)) }, [
      h('i', { class: 'stu-cb', 'aria-hidden': 'true' }),
      h('div', { class: 'stu-t' }, [h('b', { text: hhmm(c.inicio) }), h('span', { text: hhmm(c.fin) })]),
      h('div', { class: 'stu-m' }, [h('b', { text: clsName(c, d) }), sedeTag(c),
        cap != null && ready ? h('span', { class: 'stu-bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + pct + '%' })) : null,
        h('span', { class: 'stu-i' + (full ? ' full' : ''), text: info }),
        w ? h('button', { class: 'stu-w stu-wl', type: 'button', text: wodTxt + ' ›', onclick: function () { wodShow(d, w); } }) : wodTxt ? h('span', { class: 'stu-w', text: wodTxt }) : null,
        ready ? clsPeopleEl(d, c, pl, es) : null]),
      h('div', { class: 'stu-a' }, act)
    ]);
  }
  function stuDayEl(wrap) {
    var today = todayStr(), d = BX.date || today, s0 = BX.stripStart || today;
    tfNeed(); var tbn = tfBanner(); if (tbn) wrap.appendChild(tbn);
    if (d < s0 || d > addDays(s0, 6)) s0 = d;
    BX.stripStart = s0;
    var r1 = rsReady(s0), r2 = rsReady(addDays(s0, 6)), r3 = rsReady(today), r4 = rsReady(addDays(today, 7)), ready = r1 && r2;
    // tira de días
    var cells = [];
    for (var i = 0; i < 7; i++) (function (x) {
      var cs = classesOf(x), st = '', csf = sedeFilter(cs);
      if (ready) cs.forEach(function (c) { var r = rsMine(c, x); if (r) st = st === 'plaza' || r.estado === 'plaza' ? 'plaza' : 'espera'; });
      cells.push(h('button', { class: 'sd' + (x === d ? ' sel' : '') + (csf.length || st ? '' : ' off'), type: 'button', 'aria-pressed': x === d ? 'true' : 'false', 'aria-label': DLF[wd(x)] + ' ' + dayNum(x) + (st === 'plaza' ? ', tienes plaza' : st === 'espera' ? ', en lista de espera' : ''), onclick: function () { boxGo(x); } }, [
        h('span', { class: 'sd-w', text: x === today ? 'Hoy' : DL[wd(x)].slice(0, 3) }), h('b', { text: String(dayNum(x)) }), h('i', { class: 'sd-dot' + (st ? ' ' + st : ''), 'aria-hidden': 'true' })]));
    })(addDays(s0, i));
    wrap.appendChild(h('div', { class: 'stu-strip' }, [
      h('button', { class: 'thm sd-nav', type: 'button', 'aria-label': 'Días anteriores', text: '‹', onclick: function () { BX.stripStart = addDays(s0, -7); boxGo(addDays(s0, -7)); } }),
      h('div', { class: 'sd-days' }, cells),
      h('button', { class: 'thm sd-nav', type: 'button', 'aria-label': 'Días siguientes', text: '›', onclick: function () { BX.stripStart = addDays(s0, 7); boxGo(addDays(s0, 7)); } })
    ]));
    if (d !== today) wrap.appendChild(h('button', { class: 'btn sm stu-today', type: 'button', text: 'Volver a hoy', onclick: function () { BX.stripStart = null; boxGo(today); } }));
    // ¿tiene clase reservada este día? (abre su entreno; si hoy no tiene, arriba «Tu próximo entreno»)
    var mineD = ready ? classesOf(d).filter(function (c) { var r = rsMine(c, d); return r && r.estado === 'plaza'; }) : [];
    var noHoy = d === today && r3 && !classesOf(today).some(function (c) { var r = rsMine(c, today); return r && r.estado === 'plaza'; });
    // tu próxima clase
    if (r3 && r4 && noHoy && stuNext()) wrap.appendChild(nextWodEl(stuNext()));
    else if (r3 && r4) {
      var nx = stuNext();
      wrap.appendChild(nx ? h('button', { class: 'stu-next', type: 'button', style: dvar(clsDisc(nx.c, nx.d)), onclick: function () { goClassWod(nx.d, nx.c); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.box }),
        h('span', { class: 'stu-nx' }, [h('span', { text: 'Tu próxima clase' }), h('b', { text: dayLabel(nx.d) + ' · ' + hhmm(nx.c.inicio) + ' · ' + clsName(nx.c, nx.d) + sedeSuf(nx.c) }), h('span', { class: 'stu-nx-s', text: 'Ver el entreno' })]), h('span', { class: 'bx-ban-go', text: '›' })])
        : h('div', { class: 'stu-next none' }, [h('span', { class: 'stu-nx' }, [h('span', { text: 'Tu próxima clase' }), h('b', { text: 'Aún no has reservado ninguna' })])]));
    }
    // tus clases reservadas del día que estás mirando (si no son la de arriba)
    if (ready) {
      var nx2 = r3 && r4 ? stuNext() : null;
      classesOf(d).forEach(function (c) {
        var r = rsMine(c, d); if (!r || (nx2 && nx2.d === d && nx2.c.id === c.id)) return;
        if (d === today && Date.now() >= rsTime(d, c.fin)) return;  // la de hoy que ya terminó no se queda arriba (su entreno sigue abierto más abajo)
        var esp = r.estado === 'espera', pos = 0;
        if (esp) rsList(c, d).filter(function (x) { return x.estado === 'espera'; }).forEach(function (x, i) { if (x.user_id === r.user_id) pos = i + 1; });
        var dia = d === today ? 'Tu clase de hoy' : d === addDays(today, 1) ? 'Tu clase de mañana' : 'Tu clase del ' + DLF[wd(d)].toLowerCase() + ' ' + dayNum(d);
        wrap.appendChild(h('button', { class: 'stu-next mine' + (esp ? ' wait' : ''), type: 'button', style: dvar(clsDisc(c, d)), onclick: function () { goClassWod(d, c); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.cal }),
          h('span', { class: 'stu-nx' }, [h('span', { text: esp ? dia + ' · en lista de espera (n.º ' + pos + ')' : dia }), h('b', { text: clsTime(c) + ' · ' + clsName(c, d) + sedeSuf(c) }), h('span', { class: 'stu-nx-s', text: Date.now() >= rsTime(d, c.fin) ? 'Ya terminó · ver el entreno' : 'Ver el entreno' })]),
          h('span', { class: 'stu-ok', text: esp ? 'Espera' : '✓ Dentro' })]));
      });
    }
    // entrenos que le ha enviado su coach solo a él
    var il = indMine();
    if (!il) { if (BX.cur && boxIn() && !BX.indBusy) indLoad().then(function () { rerender(true); }, function () {}); }
    else {
      var ind = il.filter(function (x) { return x.fecha === d; }).concat(d === today ? il.filter(function (x) { return !x.fecha && !x.hecho; }) : []);
      if (ind.length) {
        wrap.appendChild(h('div', { class: 'rk-h stu-wh ind-h' }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.send }), ind.length > 1 ? 'Para ti · ' + ind.length + ' entrenos de tu coach' : 'Para ti · de tu coach']));
        indSort(ind).forEach(function (x) { wrap.appendChild(indFold(x, 'h:' + x.id, !!x.fecha)); });
      }
    }
    // clases del día
    var list = BX.wods[d], cls0 = classesOf(d), cls = sedeFilter(cls0), sf = sedeF();
    var card = h('div', { class: 'card stu-cls' }, [h('div', { class: 'rk-h', text: (d === today ? 'Hoy · ' : '') + DLF[wd(d)] + ' ' + dayNum(d) + ' de ' + MN[monIdx(d)] }), sedeSeg()]);
    if (!cls.length) card.appendChild(h('p', { class: 'muted', style: 'margin:6px 0 2px', text: cls0.length && sf !== 'todas' ? 'Este día no hay clases en ' + sedeById(sf).nombre + '.' : 'Este día no hay clases en el horario.' }));
    else cls.forEach(function (c) { card.appendChild(stuRow(d, c, list, ready)); });
    wrap.appendChild(card);
    // entreno del día
    if (!list) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); boxLoadDay(d).then(function () { rerender(true); }, function (e) { toast(nbMsg(e)); }); }
    else if (list.length) {
      wrap.appendChild(h('div', { class: 'rk-h stu-wh', text: list.length > 1 ? 'Entrenos del día' : 'Entreno del día' }));
      list.forEach(function (w) { var def = mineD.some(function (c) { return wodForClass([w], c); }); wrap.appendChild(wodFold(w, 'd:' + d + ':' + w.id, def)); });
    }
    else if (!cls0.length) wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: 'Tu coach todavía no ha publicado el entreno de este día.' })]));
    wrap.appendChild(h('p', { class: 'rs-rules', text: 'Las reservas de cada semana se abren el domingo anterior a las 20:00. ' + (rsCancelH() ? 'Puedes borrarte hasta ' + plural(rsCancelH(), 'hora', 'horas') + ' antes de la clase.' : 'Puedes borrarte hasta que empiece la clase.') }));
    var ajs = ajLoad();
    if (ajs && !ajs.err && !ajs.recordatorio_h) wrap.appendChild(h('button', { class: 'stu-lnk stu-rec', type: 'button', text: '¿Quieres un recordatorio antes de tus clases? Actívalo aquí', onclick: function () { openPerfil('avisos'); } }));
  }
  function viewBox() {
    var wrap = h('div', { class: 'bx' });
    var role = BX.me ? (BX.me.rol === 'coach' ? 'Coach' : BX.me.rol === 'alumno' ? 'Alumno' : BX.me.rol === 'pausa' ? 'En pausa' : 'Pendiente') : '';
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: BX.cur ? BX.cur.nombre : 'Mi box' }), BX.cur && role ? h('span', { class: 'chip', text: role }) : null]));
    if (!BX.loaded) {
      if (!BX.loading && !BX.err) boxLoad();
      wrap.appendChild(BX.err ? h('div', { class: 'hoy-empty' }, [h('p', { text: BX.err }), h('button', { class: 'btn', type: 'button', text: 'Reintentar', onclick: function () { BX.err = ''; boxLoad(); render(); } })]) : h('div', { class: 'empty', text: 'Cargando tu box…' }));
      wrap.appendChild(accountEl());
      return wrap;
    }
    if (!BX.cur) { wrap.appendChild(boxJoin()); wrap.appendChild(accountEl()); return wrap; }
    if (BX.me && BX.me.rol === 'pendiente') {
      wrap.appendChild(h('div', { class: 'card bx-wait' }, [
        h('h3', { class: 'bx-h3', text: 'Solicitud enviada' }),
        h('p', { text: 'Has pedido entrar en ' + BX.cur.nombre + '. Cuando tu coach te acepte, aquí verás los entrenos del box y el ranking.' }),
        h('p', { class: 'muted small', text: 'Mientras tanto puedes usar tu diario con normalidad.' }),
        h('div', { class: 'bar', style: 'margin-top:10px' }, [
          h('button', { class: 'btn pri', type: 'button', text: 'Comprobar si ya me han aceptado', onclick: function (ev) {
            busy(ev.currentTarget, 'Comprobando…'); BX.loaded = false;
            boxLoad().then(function () { if (stuMode()) { BX.date = todayStr(); BX.tab = 'dia'; S.view = 'hoy'; render(); scrTo(0); toast('Ya estás dentro de ' + BX.cur.nombre + ' ✓'); } });
          } }),
          h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar solicitud', onclick: function () {
            nbRpc('quitar_miembro', { p_box: BX.cur.id, p_user: nbUser().id }).then(function () { try { localStorage.removeItem('cf_box'); } catch (e) {} BX.reset(); return boxLoad(); }).then(function () { toast('Solicitud cancelada'); }, function (e) { toast(nbMsg(e)); });
          } })
        ])
      ]));
      wrap.appendChild(accountEl());
      return wrap;
    }
    // el administrador ha puesto el box en pausa
    if (BX.me && BX.me.rol === 'pausa') {
      wrap.appendChild(h('div', { class: 'card bx-wait bx-pausa' }, [
        h('h3', { class: 'bx-h3', text: BX.cur.nombre + ' está en pausa' }),
        h('p', { text: 'Ahora mismo no se pueden ver los entrenos del box, reservar clases ni usar el chat. Cuando el box vuelva a estar activo, lo verás todo como antes.' }),
        h('p', { class: 'muted small', text: 'Mientras tanto puedes usar tu diario con normalidad.' }),
        h('div', { class: 'bar', style: 'margin-top:10px' }, [h('button', { class: 'btn', type: 'button', text: 'Comprobar de nuevo', onclick: function (ev) {
          busy(ev.currentTarget, 'Comprobando…'); BX.loaded = false;
          boxLoad().then(function () { if (BX.me && BX.me.rol !== 'pausa') toast(BX.cur.nombre + ' vuelve a estar activo ✓'); else render(); });
        } })])
      ]));
      wrap.appendChild(accountEl());
      return wrap;
    }
    boxPoll();
    // cabecera: miembros, solicitudes y código
    var pend = boxPending();
    var info = [h('span', { text: plural(boxMembers().length, 'miembro', 'miembros') })];
    if (boxCoach() && pend.length) info.push(h('button', { class: 'btn pri sm', type: 'button', text: plural(pend.length, 'solicitud nueva', 'solicitudes nuevas'), onclick: function () { var d = $('.bx-mems'); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } } }));
    if (boxCoach()) info.push(h('button', { class: 'btn sm bx-colb', type: 'button', onclick: function () { boxColores(BX.cur, function () { return boxLoad(); }); } }, [h('span', { class: 'bx-cold', 'aria-hidden': 'true', style: 'background:' + (BX.cur.color1 || 'var(--acc)') + (BX.cur.color2 ? ';box-shadow:6px 0 0 ' + BX.cur.color2 : '') }), 'Colores del box']));
    if (boxCoach()) info.push(h('span', { class: 'bx-codew' }, ['Código para tus alumnos: ', h('b', { class: 'bx-code-v', text: BX.cur.codigo })]), h('button', { class: 'btn sm', type: 'button', text: 'Invitar', onclick: shareCode }));
    if (BX.boxes.length > 1) info.push(h('select', { class: 'i bx-sel', 'aria-label': 'Cambiar de box', onchange: function (ev) {
      try { localStorage.setItem('cf_box', ev.target.value); } catch (e) {}
      BX.loaded = false; BX.wods = {}; BX.res = {}; BX.resv = {}; BX.resvLd = {}; boxLoad(); render();
    } }, BX.boxes.map(function (b) { var o = h('option', { value: b.id, text: b.nombre + (BX.mine[b.id] === 'pendiente' ? ' (pendiente)' : '') }); if (b.id === BX.cur.id) o.selected = true; return o; })));
    wrap.appendChild(h('div', { class: 'bx-info' }, info));
    if (stuMode()) {
      myBoxEl(wrap);
    } else {
    wrap.appendChild(boxTabs());
    var tab = BX.tab || 'dia';
    if ((tab === 'horario' || tab === 'anuncios' || tab === 'ind' || tab === 'tarifas') && !boxCoach()) tab = BX.tab = 'dia';
    if (tab === 'semana' || tab === 'mes') { calSet(tab); tab = BX.tab = 'cal'; }
    if (tab === 'cal') viewBoxCal(wrap);
    else if (tab === 'horario') viewBoxHorario(wrap);
    else if (tab === 'anuncios') viewBoxAnuncios(wrap);
    else if (tab === 'ind') viewBoxInd(wrap);
    else if (tab === 'tarifas') viewBoxTarifas(wrap);
    else if (tab === 'rank') rankView(wrap);
    else boxDayEl(wrap);
    }
    // miembros
    var list2 = boxMembers().slice().sort(function (a, b) { return (a.rol === b.rol ? 0 : a.rol === 'coach' ? -1 : 1) || a.nombre.localeCompare(b.nombre, 'es'); });
    var memKids = [h('summary', { text: 'Miembros (' + list2.length + ')' + (boxCoach() && pend.length ? ' · ' + plural(pend.length, 'solicitud', 'solicitudes') : '') })];
    if (boxCoach() && pend.length) memKids.push(h('div', { class: 'bx-sol' }, [h('div', { class: 'rk-h', text: 'Quieren entrar' })].concat(pend.map(memberRow))));
    memKids = memKids.concat(list2.map(memberRow));
    memKids.push(h('div', { class: 'bar', style: 'margin-top:10px' }, [
      h('button', { class: 'btn sm', type: 'button', text: 'Mi perfil', onclick: openPerfil }),
      boxCoach() ? h('button', { class: 'btn sm', type: 'button', text: 'Editar box', onclick: function () { editBox(BX.cur, function () { return boxLoad(); }); } }) : null,
      boxCoach() ? h('button', { class: 'btn sm', type: 'button', text: 'Colores del box', onclick: function () { boxColores(BX.cur, function () { return boxLoad(); }); } }) : null,
      h('button', { class: 'btn sm', type: 'button', text: 'Unirme a otro box', onclick: function () {
        askText({ title: 'Unirme a otro box', text: 'Tu coach tendrá que aceptarte.', fields: [{ label: 'Código del box', ph: 'BOXNORTE26', max: '20', upper: true }] }).then(function (v) {
          if (v) nbRpc('unirse_box', { p_codigo: v[0], p_mi_nombre: myName() }).then(function (b) { try { localStorage.setItem('cf_box', b.id); } catch (e) {} BX.wods = {}; BX.res = {}; return boxLoad(); }).then(function () { toast('Solicitud enviada ✓'); }, function (e) { toast(nbMsg(e)); });
        });
      } }),
      h('button', { class: 'btn sm danger', type: 'button', text: 'Salir del box', onclick: function () {
        ask({ title: 'Salir del box', text: 'Dejarás de ver los entrenos de ' + BX.cur.nombre + ' y se quitarán tus resultados del ranking. El box guarda el registro de tus pagos. Tu diario no se toca.', ok: 'Salir', danger: true }).then(function (ok) {
          if (ok) nbRpc('quitar_miembro', { p_box: BX.cur.id, p_user: nbUser().id }).then(function () { try { localStorage.removeItem('cf_box'); } catch (e) {} BX.reset(); return boxLoad(); }).then(function () { toast('Has salido del box'); }, function (e) { toast(nbMsg(e)); });
        });
      } })
    ]));
    // abierta o cerrada se mantiene aunque la pantalla se vuelva a pintar
    wrap.appendChild(h('details', { class: 'card bx-mems', open: BX.memOpen ? '' : null, ontoggle: function (ev) { BX.memOpen = ev.currentTarget.open; } }, memKids));
    wrap.appendChild(accountEl());
    return wrap;
  }
  /* ---------- Horario fijo, semana y mes ---------- */
  function hhmm(t) { return String(t || '').slice(0, 5); }
  function clsTime(c) { return hhmm(c.inicio) + '–' + hhmm(c.fin); }
  // el tipo de una clase un día: el cambio de ese día, si lo hay; si no, el del horario (o el que tenía antes de cambiarlo desde un día)
  function clsDisc(c, d) {
    if (!d) return c.disc;
    var k = c.id + '|' + d;
    if (BX.ct && k in BX.ct) return BX.ct[k];
    return c.disc_hasta && c.disc_antes && d < c.disc_hasta ? c.disc_antes : c.disc;
  }
  function clsName(c, d) { return c.nombre || discName(clsDisc(c, d)); }
  /* ---------- Sedes: un box con varios locales. Con 2 o más, cada clase lleva su sede y arriba se elige cuál ver ---------- */
  var SEDE_COL = ['#2f6fe4', '#1f9d55', '#8b5cf6', '#e0373b', '#0ea5b7', '#d97706'];
  function sedesOn() { return (BX.sedes || []).length >= 2; }
  function sedeById(id) { var l = BX.sedes || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function sedeOf(c) { return c && c.sede_id && sedesOn() ? sedeById(c.sede_id) : null; }
  function sedeSuf(c) { var x = sedeOf(c); return x ? ' · ' + x.nombre : ''; }
  function sedeF() {  // la sede que se está viendo (se recuerda en cada aparato)
    if (!sedesOn() || !BX.cur) return 'todas';
    var v = BX.sedeF;
    if (v == null) { try { v = localStorage.getItem('cf_sede_' + BX.cur.id); } catch (e) {} }
    if (v !== 'todas' && !sedeById(v)) v = 'todas';
    return (BX.sedeF = v);
  }
  function sedeSet(v) { BX.sedeF = v; try { localStorage.setItem('cf_sede_' + BX.cur.id, v); } catch (e) {} render(); }
  function sedeFilter(cls) { var f = sedeF(); return f === 'todas' ? cls : cls.filter(function (c) { return !c.sede_id || c.sede_id === f || !sedeById(c.sede_id); }); }
  function sedeDot(x) { return h('i', { class: 'sede-dot', style: 'background:' + x.color, 'aria-hidden': 'true' }); }
  function sedeSeg() {
    if (!sedesOn()) return null;
    var f = sedeF();
    return tabsFit(h('div', { class: 'seg seg-w sede-seg', role: 'group', 'aria-label': 'Sede' }, BX.sedes.map(function (x) {
      return h('button', { type: 'button', 'aria-pressed': f === x.id ? 'true' : 'false', onclick: function () { sedeSet(x.id); } }, [sedeDot(x), x.nombre]);
    }).concat([h('button', { type: 'button', 'aria-pressed': f === 'todas' ? 'true' : 'false', text: 'Todas', onclick: function () { sedeSet('todas'); } })])));
  }
  function sedeTag(c) { var x = sedeOf(c); return x ? h('span', { class: 'sede-tag' }, [sedeDot(x), x.nombre]) : null; }
  function sedeTagBtn(c) {  // en el horario del coach: la etiqueta es el botón para cambiar la sede de la clase
    if (!sedesOn()) return null;
    var x = sedeOf(c);
    return h('button', { class: 'sede-tag sede-tb' + (x ? '' : ' none'), type: 'button', 'aria-label': 'Sede de ' + clsName(c) + ' ' + clsTime(c) + ': ' + (x ? x.nombre : 'sin sede') + '. Cambiar', onclick: function () { sedePick(c); } },
      [x ? sedeDot(x) : h('i', { class: 'sede-dot none', 'aria-hidden': 'true' }), x ? x.nombre : 'Sin sede', h('span', { class: 'sede-ch', 'aria-hidden': 'true', text: '▾' })]);
  }
  function sedeLoad() { return nbSelect('sedes', 'select=*&box_id=eq.' + BX.cur.id + '&order=orden,creado'); }
  function classesOf(d) { var dw = wd(d) + 1; return (BX.hor || []).filter(function (c) { return c.dia === dw; }).sort(function (x, y) { return x.inicio < y.inicio ? -1 : x.inicio > y.inicio ? 1 : 0; }); }
  function wodForClass(list, c) {
    var st = hhmm(c.inicio);
    return (list || []).filter(function (w) { return discOk(w.s.disc) === discOk(clsDisc(c, w.fecha || w.s.fecha)) && w.s.horas.some(function (x) { return x.slice(0, 5) === st; }); })[0] || null;
  }
  function seeWhen(d, c) {
    var v = addDays(d, -1), t = todayStr(), n = new Date(), now = p2(n.getHours()) + ':' + p2(n.getMinutes());
    if (v < t || (v === t && hhmm(c.inicio) <= now)) return '';
    return (v === t ? 'hoy' : v === addDays(t, 1) ? 'mañana' : 'el ' + DL[wd(v)] + ' ' + dayNum(v)) + ' a las ' + hhmm(c.inicio);
  }
  function normW(w) { return { id: w.id, fecha: w.fecha, s: normSes(w.id, Object.assign({}, w.sesion || {}, { fecha: w.fecha })) }; }
  function boxLoadWeek(mon) {
    return nbSelect('wods', 'select=*&box_id=eq.' + BX.cur.id + '&fecha=gte.' + mon + '&fecha=lte.' + addDays(mon, 6) + '&order=fecha').then(function (ws) {
      BX.weeks[mon] = ws.filter(function (w) { return okId(w.id); }).map(normW);
    });
  }
  function addForClass(d, c, list) {
    var s = newSession(d), cd = discOk(clsDisc(c, d)); s.disc = cd; s.dx = dxOk(cd);
    s.horas = classesOf(d).filter(function (x) { return discOk(clsDisc(x, d)) === cd && !wodForClass(list, x); }).map(function (x) { return hhmm(x.inicio) + '-' + hhmm(x.fin); });
    if (!s.horas.length) s.horas = [hhmm(c.inicio) + '-' + hhmm(c.fin)];
    bxOpen({ kind: 'box', id: s.id, pub: false }, s);
  }
  /* ---------- Inscripciones: plazas, lista de espera, apuntarse y borrarse ---------- */
  function rsKey(c, d) { return c.id + '|' + d; }
  function rsList(c, d) { return BX.resv[rsKey(c, d)] || []; }
  function rsMine(c, d) { var u = nbUser(), me = u && u.id; return rsList(c, d).filter(function (r) { return r.user_id === me; })[0] || null; }
  function rsTime(d, t) { return new Date(d + 'T' + hhmm(t) + ':00').getTime(); }
  function rsOpenDay(d) { return addDays(d, -(wd(d) + 1)); }
  function rsOpenAt(d) { return new Date(rsOpenDay(d) + 'T20:00:00').getTime(); }
  function rsCancelH() { var x = BX.cur && BX.cur.cancelar_horas; return x == null ? 2 : +x; }
  function rsCap(c) { return c.plazas == null ? null : +c.plazas; }
  function boxLoadResv(from, to, force) {
    var k = from + '|' + to;
    if (!BX.cur || (!force && BX.resvLd[k])) return Promise.resolve();
    BX.resvLd[k] = BX.resvLd[k] || 'p';
    return Promise.all([
      rsFetch(BX.cur.id, from, to),
      nbSelect('clase_coach', 'select=clase_id,fecha,coach_id&box_id=eq.' + BX.cur.id + '&fecha=gte.' + from + '&fecha=lte.' + to).catch(function () { return null; }),
      nbSelect('clase_tipo', 'select=clase_id,fecha,disc&box_id=eq.' + BX.cur.id + '&fecha=gte.' + from + '&fecha=lte.' + to).catch(function () { return null; })
    ]).then(function (res) {
      var rs = res[0], cc = res[1], ct = res[2];
      if (ct) { BX.ct = BX.ct || {}; Object.keys(BX.ct).forEach(function (key) { var f = key.slice(key.indexOf('|') + 1); if (f >= from && f <= to) delete BX.ct[key]; }); ct.forEach(function (x) { BX.ct[x.clase_id + '|' + x.fecha] = x.disc; }); }
      Object.keys(BX.resv).forEach(function (key) { var f = key.slice(key.indexOf('|') + 1); if (f >= from && f <= to) delete BX.resv[key]; });
      rs.forEach(function (r) { var key = r.clase_id + '|' + r.fecha; (BX.resv[key] = BX.resv[key] || []).push(r); });
      if (cc) { BX.cc = BX.cc || {}; Object.keys(BX.cc).forEach(function (key) { var f = key.slice(key.indexOf('|') + 1); if (f >= from && f <= to) delete BX.cc[key]; }); cc.forEach(function (x) { BX.cc[x.clase_id + '|' + x.fecha] = x.coach_id; }); }
      BX.resvLd[k] = 'ok';
    }, function (e) { delete BX.resvLd[k]; throw e; });
  }
  // Reservas de unos días: todas cuentan, pero quien ha elegido no salir llega sin nombre (user_id vacío) salvo para él y sus coaches
  function rsFetch(box, from, to) {
    function old() { return nbSelect('reservas', 'select=clase_id,fecha,user_id,estado,creado&box_id=eq.' + box + '&fecha=gte.' + from + '&fecha=lte.' + to + '&order=creado'); }
    if (NB.rsOld) return old();
    return nbRpc('reservas_box', { p_box: box, p_desde: from, p_hasta: to }).then(function (r) { return r || []; }, function (e) { if (e && (e.status === 404 || /PGRST202|reservas_box/.test(e.message || ''))) { NB.rsOld = true; return old(); } throw e; });
  }
  function boxWeekResv(d, force) { var m = monday(d); return boxLoadResv(m, addDays(m, 6), force); }
  // devuelve true si ya están cargadas las reservas de esa semana; si no, las pide
  function rsReady(d) {
    var m = monday(d), k = m + '|' + addDays(m, 6);
    if (BX.resvLd[k] === 'ok') return true;
    if (!BX.resvLd[k]) boxLoadResv(m, addDays(m, 6)).then(function () { rerender(true); }, function () { BX.resvLd[k] = 'err'; });
    return false;
  }
  function rsReload(d) { if (BX.tf) BX.tf.k = ''; return Promise.all([boxWeekResv(d, true), tfLoad(true)]).then(function () { BX.weeks = {}; render(); }, function () { render(); }); }
  function rsBook(c, d, btn) {
    busy(btn, '…');
    nbRpc('reservar', { p_clase: c.id, p_fecha: d }).then(function (est) {
      toast(est === 'plaza' ? '¡Plaza reservada! ✓' : 'La clase está llena: estás en la lista de espera');
      return rsReload(d);
    }, function (e) { toast(nbMsg(e)); return rsReload(d); });
  }
  function rsCancel(c, d, mine) {
    var go = function () {
      nbRpc('cancelar_reserva', { p_clase: c.id, p_fecha: d }).then(function () {
        toast(mine.estado === 'plaza' ? 'Te has borrado de la clase' : 'Has salido de la lista de espera');
        return rsReload(d);
      }, function (e) { toast(nbMsg(e)); return rsReload(d); });
    };
    if (mine.estado !== 'plaza') { go(); return; }
    ask({ title: 'Borrarme de la clase', text: 'Dejarás tu plaza en ' + clsName(c, d) + ' ' + clsTime(c) + ' del ' + DL[wd(d)] + ' ' + dayNum(d) + '. Si hay lista de espera, entrará el siguiente.', ok: 'Borrarme', danger: true }).then(function (ok) { if (ok) go(); });
  }
  function rsKick(c, d, r) {
    var nm = rsName(r.user_id);
    ask({ title: 'Quitar de la clase', text: 'Se quitará a ' + nm + ' de ' + clsName(c, d) + ' ' + clsTime(c) + ' del ' + DL[wd(d)] + ' ' + dayNum(d) + '.' + (r.estado === 'plaza' ? ' Si hay lista de espera, entrará el siguiente.' : ''), ok: 'Quitar', danger: true }).then(function (ok) {
      if (ok) nbRpc('coach_quitar_reserva', { p_clase: c.id, p_fecha: d, p_user: r.user_id }).then(function () { toast('Quitado de la clase'); return rsReload(d); }, function (e) { toast(nbMsg(e)); });
    });
  }
  function rsName(uid) { var m = memOf(uid); return m ? memFull(m) : memName(uid); }
  function memOf(uid) { return (BX.mem || []).filter(function (m) { return m.user_id === uid; })[0] || null; }
  function rsWhenOpen(d) { var s = rsOpenDay(d), t = todayStr(); return (s === t ? 'hoy' : s === addDays(t, 1) ? 'mañana' : 'el domingo ' + dayNum(s)) + ' a las 20:00'; }
  function rsLine(d, c) {
    if (!BX.me || (BX.me.rol !== 'coach' && BX.me.rol !== 'alumno')) return null;
    if (!rsReady(d)) return null;
    var key = rsKey(c, d), all = rsList(c, d), pl = all.filter(function (r) { return r.estado === 'plaza'; }), es = all.filter(function (r) { return r.estado === 'espera'; });
    var cap = rsCap(c), full = cap != null && pl.length >= cap, now = Date.now(), start = rsTime(d, c.inicio), past = now >= start;
    var occ = cap != null ? pl.length + '/' + cap + ' plazas' : plural(pl.length, 'apuntado', 'apuntados');
    if (es.length) occ += ' · ' + es.length + ' en espera';
    var kids = [h('span', { class: 'rs-occ' + (full ? ' full' : ''), text: occ })], extra = null;
    if (boxCoach()) {
      var lb = listaBtn(c, d); if (lb) kids.push(lb);
      if (all.length) kids.push(h('button', { class: 'btn sm', type: 'button', text: BX.rsOpen[key] ? 'Ocultar' : 'Ver apuntados', onclick: function () { BX.rsOpen[key] = !BX.rsOpen[key]; render(); } }));
      if (BX.rsOpen[key] && all.length) {
        var row = function (r, i) {
          return h('div', { class: 'rs-p' }, [h('span', { class: 'rs-n', text: (i + 1) + '.' }), memAvatar(r.user_id, 'xs'), h('span', { class: 'rs-nm', text: rsName(r.user_id) }),
            past ? null : h('button', { class: 'btn sm danger', type: 'button', text: 'Quitar', onclick: function () { rsKick(c, d, r); } })]);
        };
        extra = h('div', { class: 'rs-list' }, [h('div', { class: 'rk-h', text: 'Con plaza (' + pl.length + ')' })].concat(pl.map(row),
          es.length ? [h('div', { class: 'rk-h', style: 'margin-top:8px', text: 'Lista de espera (' + es.length + ')' })].concat(es.map(row)) : []));
      }
    } else {
      var me = rsMine(c, d);
      if (past) kids.push(h('span', { class: 'rs-st' + (me && me.estado === 'plaza' ? ' ok' : ''), text: me && me.estado === 'plaza' ? '✓ Ibas apuntado' : 'Cerrada' }));
      else if (now < rsOpenAt(d)) kids.push(h('span', { class: 'rs-st', text: 'Reservas: ' + rsWhenOpen(d) }));
      else if (me && me.estado === 'plaza') {
        kids.push(h('span', { class: 'rs-st ok', text: '✓ Tienes plaza' }));
        if (now <= start - rsCancelH() * 3600e3) kids.push(h('button', { class: 'btn sm', type: 'button', text: 'Borrarme', onclick: function () { rsCancel(c, d, me); } }));
        else kids.push(h('span', { class: 'rs-st small', text: 'Ya no puedes borrarte' }));
      } else if (me) {
        var pos = 0; es.forEach(function (r, i) { if (r.user_id === me.user_id) pos = i + 1; });
        kids.push(h('span', { class: 'rs-st wait', text: 'Lista de espera: n.º ' + pos }));
        kids.push(h('button', { class: 'btn sm', type: 'button', text: 'Salir', onclick: function () { rsCancel(c, d, me); } }));
      } else if (tfBlock(c, d)) kids.push(tfNoBtn(tfBlock(c, d), 'rs-st'));
      else kids.push(h('button', { class: 'btn sm' + (full ? '' : ' pri'), type: 'button', text: full ? 'Lista de espera' : 'Reservar', onclick: function (ev) { rsBook(c, d, ev.currentTarget); } }));
    }
    return h('div', { class: 'rs' }, [h('div', { class: 'rs-l' }, kids), extra]);
  }
  function clsRow(d, c, list, compact) {
    var w = wodForClass(list, c), today = todayStr(), st;
    if (w) st = h('button', { class: 'cls-st ok', type: 'button', text: '✓ ' + (w.s.titulo || tagOf(w.s) || 'Entreno'), onclick: function () { if (S.view === 'box' && (BX.tab || 'dia') === 'dia' && BX.date === d) wodShow(d, w, 'c:'); else boxOpenDay(d); } });
    else if (boxCoach()) { var drc = wodForClass(drBoxDay(d), c); st = drc ? h('button', { class: 'btn sm dr-go', type: 'button', title: 'Último en editarlo: ' + memName(drc.editor), text: 'Borrador · seguir', onclick: function () { drOpen(drc); } }) : h('button', { class: 'btn sm pri', type: 'button', text: '+ Añadir entreno', onclick: function () { addForClass(d, c, list); } }); }
    else { var sw = d >= today ? seeWhen(d, c) : ''; st = h('span', { class: 'cls-st', text: sw ? 'Se verá ' + sw : d >= today ? 'Aún sin publicar' : 'Sin entreno' }); }
    var top = h('div', { class: 'cls-r', style: dvar(clsDisc(c, d)) }, [h('i', { class: 'dd', 'aria-hidden': 'true' }), h('span', { class: 'cls-n' }, [h('b', { text: clsName(c, d) }), h('span', { text: clsTime(c) }), sedeTag(c)]), compact ? null : st]);
    var cu = !compact && boxCoach() ? clsCoach(c, d) : null, sub = !!(BX.cc && (c.id + '|' + d) in BX.cc);
    var cline = !compact && boxCoach() && rsReady(d) ? h('button', { class: 'cc-line cc-set', type: 'button', onclick: function () { pickCoach(c, d); } }, [cu ? coachChip(cu) : h('span', { class: 'cc-chip none', text: 'Sin coach' }), sub ? h('span', { class: 'cc-sub', text: 'Solo este día' }) : null, h('span', { class: 'cc-chg', text: 'Cambiar' })]) : null;
    var tsub = !!(BX.ct && (c.id + '|' + d) in BX.ct);
    var tline = !compact && boxCoach() && rsReady(d) ? h('button', { class: 'cc-line cc-set ct-line', type: 'button', 'aria-label': 'Tipo de la clase: ' + discName(clsDisc(c, d)) + (tsub ? ', solo este día' : '') + '. Cambiar solo este día', onclick: function () { pickTipo(c, d); } },
      [h('span', { class: 'dchip', style: dvar(clsDisc(c, d)) }, [h('i', { class: 'dd', 'aria-hidden': 'true' }), discName(clsDisc(c, d))]), tsub ? h('span', { class: 'cc-sub', text: 'Solo este día' }) : null, h('span', { class: 'cc-chg', text: 'Cambiar' })]) : null;
    return h('div', { class: 'cls-w' }, [top, cline, tline, compact ? null : rsLine(d, c)]);
  }
  // Si no caben, se deslizan de lado: la elegida se pone a la vista y un difuminado avisa de que hay más
  function tabsFit(el) {
    function upd() { var m = el.scrollWidth - el.clientWidth; el.classList.toggle('ml', el.scrollLeft > 2); el.classList.toggle('mr', m > 2 && el.scrollLeft < m - 2); }
    el.addEventListener('scroll', upd, { passive: true });
    requestAnimationFrame(function () {
      var a = el.querySelector('[aria-pressed="true"]');
      if (a && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, a.offsetLeft - (el.clientWidth - a.offsetWidth) / 2));
      upd();
    });
    return el;
  }
  // Si las pestañas no caben, una flecha al borde avisa de que hay más y lleva a ellas
  function tabsMore(el) {
    var w = h('div', { class: 'bx-tw' }, [el,
      h('button', { class: 'bx-tmore l', type: 'button', tabindex: '-1', 'aria-hidden': 'true', text: '‹', onclick: function () { el.scrollBy({ left: -el.clientWidth * 0.7, behavior: reduce ? 'auto' : 'smooth' }); } }),
      h('button', { class: 'bx-tmore r', type: 'button', tabindex: '-1', 'aria-hidden': 'true', text: '›', onclick: function () { el.scrollBy({ left: el.clientWidth * 0.7, behavior: reduce ? 'auto' : 'smooth' }); } })]);
    // se mide cuando ya está en pantalla (al pintar la vista todavía no tiene tamaño)
    function upd() { var m = el.scrollWidth - el.clientWidth, l = el.scrollLeft > 2, r = m > 2 && el.scrollLeft < m - 2; [el, w].forEach(function (x) { x.classList.toggle('ml', l); x.classList.toggle('mr', r); }); }
    el.addEventListener('scroll', upd, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(upd).observe(el); else setTimeout(upd, 60);
    return w;
  }
  function boxTabs() {
    var opts = [['dia', 'Día'], ['cal', 'Calendario'], ['rank', 'Ranking']];
    if (boxCoach()) opts.push(['horario', 'Horario'], ['anuncios', 'Anuncios'], ['ind', 'Individuales'], ['tarifas', 'Tarifas']);
    return tabsMore(tabsFit(h('div', { class: 'seg seg-w bx-tabs', role: 'tablist' }, opts.map(function (o) {
      return h('button', { type: 'button', role: 'tab', 'aria-pressed': (BX.tab || 'dia') === o[0] ? 'true' : 'false', text: o[1], onclick: function () {
        BX.tab = o[0]; render(); bxTabLoad(o[0]);
      } });
    }))));
  }
  function bxTabLoad(t) {
    if (t === 'anuncios') anLoadBox(true).then(function () { rerender(false); }, function () {});
    if (t === 'ind') indLoad(true).then(function () { rerender(false); }, function () {});
    if (t === 'tarifas') tfsLoad(true).then(function () { rerender(false); });
    if (t === 'dia' || t === 'ind') drLoad(true).then(function () { rerender(false); }, function () {});
  }
  /* ---------- Calendario del box: semana o mes ---------- */
  function calVista() { var v = null; try { v = localStorage.getItem('cf_cal'); } catch (e) {} return v === 'mes' ? 'mes' : 'semana'; }
  function calSet(v) { try { localStorage.setItem('cf_cal', v === 'mes' ? 'mes' : 'semana'); } catch (e) {} }
  function viewBoxCal(wrap) {
    var v = calVista();
    wrap.appendChild(h('div', { class: 'seg seg-w cal-seg', role: 'group', 'aria-label': 'Ver por semana o por mes' }, [['semana', 'Semana'], ['mes', 'Mes']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': v === o[0] ? 'true' : 'false', text: o[1], onclick: function () { if (v !== o[0]) { calSet(o[0]); render(); } } });
    })));
    var sg = sedeSeg(); if (sg) wrap.appendChild(sg);  // con varias sedes: cuál ver (la misma elección que en las clases del día)
    if (v === 'mes') viewBoxMonth(wrap); else viewBoxWeek(wrap);
  }
  // Bloque de una clase (semana y mes): color de la clase, barra de ocupación; lleno = tu reserva (alumno) o con entreno (coach)
  function calBlock(d, c, dl, ready, coach) {
    var today = todayStr(), w = wodForClass(dl, c);
    var all = ready ? rsList(c, d) : [], pl = all.filter(function (r) { return r.estado === 'plaza'; }), cap = rsCap(c);
    var me = !coach && ready ? rsMine(c, d) : null, on = coach ? !!w : !!(me && me.estado === 'plaza'), wait = !coach && me && me.estado === 'espera';
    var occ = cap ? pl.length + ' de ' + cap + ' plazas' : plural(pl.length, 'apuntado', 'apuntados');
    var sd = sedeOf(c), lab = clsName(c, d) + ' ' + clsTime(c) + (sd ? ', ' + sd.nombre : '') + ', ' + DLF[wd(d)] + ' ' + dayNum(d) + (ready ? ', ' + occ : '') + (coach ? (w ? ', con entreno' : ', sin entreno') : on ? ', tienes plaza' : wait ? ', en lista de espera' : '');
    var gone = Date.now() >= rsTime(d, c.inicio);
    return h('button', { class: 'wkg-k' + (on ? ' on' : '') + (wait ? ' wait' : '') + (gone && d === today ? ' gone' : ''), type: 'button', style: dvar(clsDisc(c, d)), 'aria-label': lab, title: lab,
      onclick: function () { if (!coach) clsSheet(d, c); else if (w) boxOpenDay(d); else addForClass(d, c, dl); } }, [
      h('b', null, [hhmm(c.inicio), on && !coach ? h('em', { class: 'wkg-ok', text: ' ✓' }) : null]), h('span', null, [sd ? h('i', { class: 'sede-dot wkg-sd', style: 'background:' + sd.color, 'aria-hidden': 'true' }) : null, clsName(c, d)]),
      ready && cap ? h('i', { class: 'wkg-bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.min(100, Math.round(pl.length / cap * 100)) + '%' })) : null]);
  }
  function calLegend(wrap, coach) {
    var sw = function (cls) { return h('i', { class: 'wkg-sw ' + cls, 'aria-hidden': 'true' }); };
    wrap.appendChild(h('div', { class: 'wkg-leg' }, coach
      ? [h('span', null, [sw(''), 'Sin entreno']), h('span', null, [sw('on'), 'Con entreno']), h('span', null, [h('i', { class: 'wkg-sw bar', 'aria-hidden': 'true' }), 'Plazas ocupadas'])]
      : [h('span', null, [sw(''), 'Libre']), h('span', null, [sw('on'), 'Tu reserva']), h('span', null, [sw('wait'), 'Lista de espera']), h('span', null, [h('i', { class: 'wkg-sw bar', 'aria-hidden': 'true' }), 'Plazas ocupadas'])]));
    wrap.appendChild(h('p', { class: 'cal-hint muted small', text: coach ? 'Pulsa una clase sin entreno para añadírselo, o una con entreno para ver ese día.' : 'Pulsa una clase para reservar y ver su entreno.' }));
  }
  function viewBoxWeek(wrap) {
    var today = todayStr(), mon = BX.wk || monday(BX.date || today), sun = addDays(mon, 6);
    BX.wk = mon;
    wrap.appendChild(h('div', { class: 'bx-day' }, [
      h('button', { class: 'thm', type: 'button', 'aria-label': 'Semana anterior', text: '‹', onclick: function () { BX.wk = addDays(mon, -7); render(); } }),
      h('div', { class: 'bx-dt' }, [h('b', { text: mon === monday(today) ? 'Esta semana' : 'Semana' }), h('span', { text: dayNum(mon) + ' ' + MN[monIdx(mon)].slice(0, 3) + ' – ' + dayNum(sun) + ' ' + MN[monIdx(sun)].slice(0, 3) })]),
      h('button', { class: 'thm', type: 'button', 'aria-label': 'Semana siguiente', text: '›', onclick: function () { BX.wk = addDays(mon, 7); render(); } }),
      mon !== monday(today) ? h('button', { class: 'btn sm', type: 'button', text: 'Hoy', onclick: function () { BX.wk = monday(today); render(); } }) : null
    ]));
    if (boxCoach()) wrap.appendChild(h('div', { class: 'bar', style: 'margin:0 0 12px' }, [
      h('button', { class: 'btn sm', type: 'button', text: 'Copiar la semana anterior', onclick: function () { copyPrevWeek(mon); } }),
      h('button', { class: 'btn sm', type: 'button', text: 'Editar horario', onclick: function () { BX.tab = 'horario'; render(); } })
    ]));
    var list = BX.weeks[mon];
    if (!list) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando la semana…' })); boxLoadWeek(mon).then(function () { rerender(true); }, function (e) { toast(nbMsg(e)); }); return; }
    if (!(BX.hor || []).length) { wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: boxCoach() ? 'Todavía no hay horario. Ponlo en «Horario» y cada semana te saldrán las clases para rellenar.' : 'Tu box todavía no ha puesto su horario.' })])); return; }
    var coach = boxCoach(), ready = rsReady(mon), days = [], hours = [], extra = [];
    for (var i = 0; i < 7; i++) days.push(addDays(mon, i));
    days.forEach(function (d) {
      var dl = list.filter(function (w) { return w.fecha === d; }), cls = sedeFilter(classesOf(d));
      cls.forEach(function (c) { var hr = +hhmm(c.inicio).slice(0, 2); if (hours.indexOf(hr) < 0) hours.push(hr); });
      if (coach) dl.forEach(function (w) { if (!cls.some(function (c) { return wodForClass([w], c); })) extra.push(w); });
    });
    hours.sort(function (x, y) { return x - y; });
    var g = h('div', { class: 'wkg' }), nowD = new Date(), nowH = nowD.getHours(), nowM = nowD.getMinutes();
    g.appendChild(h('div', { class: 'wkg-r wkg-hd' }, [h('span')].concat(days.map(function (d) {
      return h('button', { class: 'wkg-wd' + (d === today ? ' today' : ''), type: 'button', 'aria-label': 'Abrir el ' + DLF[wd(d)] + ' ' + dayNum(d), onclick: function () { boxOpenDay(d); } }, [h('span', { text: 'LMXJVSD'.charAt(wd(d)) }), h('b', { text: String(dayNum(d)) })]);
    }))));
    function block(d, c) { return calBlock(d, c, list.filter(function (w) { return w.fecha === d; }), ready, coach); }
    var lastFr = '', prevH = null;
    hours.forEach(function (hr) {
      var fr = hr < 14 ? 'm' : 't';
      if (fr !== lastFr) { g.appendChild(h('div', { class: 'wkg-band' }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: fr === 'm' ? ICON.sunrise : ICON.sunset }), fr === 'm' ? 'Mañana' : 'Tarde'])); lastFr = fr; }
      else if (prevH != null && hr > prevH + 1) g.appendChild(h('div', { class: 'wkg-gap', text: p2(prevH + 1) + ':00 – ' + p2(hr) + ':00 · sin clases' }));
      prevH = hr;
      g.appendChild(h('div', { class: 'wkg-r' }, [h('span', { class: 'wkg-ax', text: p2(hr) + ':00' })].concat(days.map(function (d) {
        var cs = sedeFilter(classesOf(d)).filter(function (c) { return +hhmm(c.inicio).slice(0, 2) === hr; });
        var kids = cs.map(function (c) { return block(d, c); });
        if (d === today && hr === nowH) kids.unshift(h('i', { class: 'wkg-now', 'aria-hidden': 'true', style: 'top:' + Math.round(nowM / 60 * 100) + '%' }));
        return h('div', { class: 'wkg-c' + (d === today ? ' today' : d < today ? ' past' : '') }, kids);
      }))));
    });
    wrap.appendChild(g);
    calLegend(wrap, coach);
    if (extra.length) {
      wrap.appendChild(h('div', { class: 'rk-h', style: 'margin-top:14px', text: 'Entrenos fuera del horario' }));
      extra.forEach(function (w) {
        wrap.appendChild(h('div', { class: 'cls-r', style: dvar(w.s.disc) }, [h('i', { class: 'dd' }), h('span', { class: 'cls-n' }, [h('b', { text: DLF[wd(w.fecha)] + ' ' + dayNum(w.fecha) + ' · ' + discName(w.s.disc) }), h('span', { text: w.s.horas.map(fmtH).join(' · ') || 'Sin hora' })]), h('button', { class: 'cls-st ok', type: 'button', text: '✓ ' + (w.s.titulo || tagOf(w.s) || 'Entreno'), onclick: function () { boxOpenDay(w.fecha); } })]));
      });
    }
  }
  function copyPrevWeek(mon) {
    var prev = addDays(mon, -7);
    Promise.all([boxLoadWeek(prev), boxLoadWeek(mon)]).then(function () {
      var src = BX.weeks[prev] || [], dst = BX.weeks[mon] || [];
      if (!src.length) { toast('La semana anterior no tiene entrenos publicados'); return; }
      return ask({ title: 'Copiar la semana anterior', text: 'Se copiarán ' + plural(src.length, 'entreno', 'entrenos') + ' a esta semana, en los mismos días y horas.' + (dst.length ? ' Esta semana ya tiene ' + plural(dst.length, 'entreno', 'entrenos') + ' y se mantienen.' : '') + ' Después puedes cambiar lo que quieras.', ok: 'Copiar' }).then(function (ok) {
        if (!ok) return;
        toast('Copiando…');
        var chain = Promise.resolve(), n = 0;
        src.forEach(function (w) {
          chain = chain.then(function () {
            var c = JSON.parse(JSON.stringify(w.s));
            c.id = uid(); c.fecha = addDays(w.fecha, 7); c.creado = Date.now(); c.mod = Date.now();
            c.bloques.forEach(function (b) { b.res = ''; });
            return flushSave(c).then(function () { return boxPublish(c, 'silent'); }).then(function () { n++; });
          });
        });
        return chain.then(function () { toast(plural(n, 'entreno copiado', 'entrenos copiados') + ' ✓'); BX.weeks = {}; render(); });
      });
    }).catch(function (e) { toast(nbMsg(e)); });
  }
  function viewBoxMonth(wrap) {
    var today = todayStr(), m = BX.mes || today.slice(0, 7);
    BX.mes = m;
    var first = m + '-01', y = +m.slice(0, 4), mi = +m.slice(5, 7) - 1;
    var prevM = (mi === 0 ? (y - 1) + '-12' : y + '-' + p2(mi)), nextM = (mi === 11 ? (y + 1) + '-01' : y + '-' + p2(mi + 2));
    wrap.appendChild(h('div', { class: 'bx-day' }, [
      h('button', { class: 'thm', type: 'button', 'aria-label': 'Mes anterior', text: '‹', onclick: function () { BX.mes = prevM; render(); } }),
      h('div', { class: 'bx-dt' }, [h('b', { text: MN[mi].charAt(0).toUpperCase() + MN[mi].slice(1) }), h('span', { text: String(y) })]),
      h('button', { class: 'thm', type: 'button', 'aria-label': 'Mes siguiente', text: '›', onclick: function () { BX.mes = nextM; render(); } }),
      m !== today.slice(0, 7) ? h('button', { class: 'btn sm', type: 'button', text: 'Hoy', onclick: function () { BX.mes = today.slice(0, 7); render(); } }) : null
    ]));
    if (!(BX.hor || []).length) { wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: boxCoach() ? 'Todavía no hay horario. Ponlo en «Horario».' : 'Tu box todavía no ha puesto su horario.' })])); return; }
    var lastD = addDays(nextM + '-01', -1), mk = first + '|' + lastD, coach = boxCoach(), wk = 'm:' + m;
    var ready = BX.resvLd[mk] === 'ok';
    if (BX.resvLd[mk] !== 'ok' && BX.resvLd[mk] !== 'p') boxLoadResv(first, lastD).then(function () { rerender(true); }, function () {});
    var list = coach ? BX.weeks[wk] : [];
    if (coach && !list) {
      list = [];
      if (!BX.weeks['p' + wk]) { BX.weeks['p' + wk] = 1; nbSelect('wods', 'select=*&box_id=eq.' + BX.cur.id + '&fecha=gte.' + first + '&fecha=lte.' + lastD + '&order=fecha').then(function (ws) {
        BX.weeks[wk] = ws.filter(function (w) { return okId(w.id); }).map(normW); delete BX.weeks['p' + wk]; rerender(true);
      }, function () { delete BX.weeks['p' + wk]; }); }
    }
    var grid = h('div', { class: 'cal' }, ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(function (x) { return h('span', { class: 'cal-wd', 'aria-hidden': 'true', text: x }); }));
    for (var i = 0, off = wd(first); i < off; i++) grid.appendChild(h('span', { class: 'cal-e' }));
    for (var d = first; d.slice(0, 7) === m; d = addDays(d, 1)) (function (d) {
      var cls = sedeFilter(classesOf(d)), dl = list.filter(function (w) { return w.fecha === d; });
      grid.appendChild(h('div', { class: 'cal-d' + (d === today ? ' today' : d < today ? ' past' : '') + (cls.length ? '' : ' off') }, [
        h('button', { class: 'cal-n', type: 'button', 'aria-label': 'Abrir el ' + DLF[wd(d)] + ' ' + dayNum(d), onclick: function () { boxOpenDay(d); } }, h('b', { text: String(dayNum(d)) }))].concat(cls.map(function (c) { return calBlock(d, c, dl, ready, coach); }))));
    })(d);
    wrap.appendChild(grid);
    calLegend(wrap, coach);
  }
  // Ventanita de una clase (alumno): plazas, reservar o borrarse y el entreno publicado
  function clsSheet(d, c) {
    var body = h('div'), conf = false, busyNow = false;
    var sheet = h('div', { class: 'sheet cs', style: dvar(clsDisc(c, d)) }, [h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }), body]);
    function after(p) { busyNow = true; fill(); return p.then(function (r) { return r; }, function (e) { toast(nbMsg(e)); }).then(function (r) { return rsReload(d).then(function () { return r; }); }).then(function () { busyNow = false; conf = false; if (modalEl && modalEl.contains(sheet)) fill(); }); }
    function fill() {
      body.textContent = '';
      var today = todayStr(), now = Date.now(), start = rsTime(d, c.inicio), past = now >= start, ready = rsReady(d), list = BX.wods[d];
      body.appendChild(h('div', { class: 'cs-h' }, [h('i', { class: 'cs-dot', 'aria-hidden': 'true' }), h('div', null, [
        h('h3', { text: clsName(c, d) }), h('p', { class: 'muted', text: (d === today ? 'Hoy · ' : d === addDays(today, 1) ? 'Mañana · ' : '') + DLF[wd(d)] + ' ' + dayNum(d) + ' de ' + MN[monIdx(d)] + ' · ' + clsTime(c) })])]));
      var box = h('div', { class: 'cs-r' });
      if (!ready) box.appendChild(h('p', { class: 'muted', text: 'Cargando plazas…' }));
      else {
        var all = rsList(c, d), pl = all.filter(function (r) { return r.estado === 'plaza'; }), es = all.filter(function (r) { return r.estado === 'espera'; });
        var cap = rsCap(c), full = cap != null && pl.length >= cap, me = rsMine(c, d);
        var occ = cap != null ? (full ? 'Llena · ' : '') + pl.length + '/' + cap + ' plazas' : plural(pl.length, 'apuntado', 'apuntados');
        if (es.length) occ += ' · ' + es.length + ' en espera';
        box.appendChild(h('div', { class: 'cs-occ' }, [h('span', { text: occ }), cap ? h('span', { class: 'stu-bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.min(100, Math.round(pl.length / cap * 100)) + '%' })) : null]));
        var act;
        if (past) act = h('p', { class: 'cs-st' + (me && me.estado === 'plaza' ? ' ok' : ''), text: me && me.estado === 'plaza' ? '✓ Fuiste a esta clase' : 'Esta clase ya ha pasado' });
        else if (now < rsOpenAt(d)) act = h('p', { class: 'cs-st', text: 'Las reservas de esta clase se abren ' + rsWhenOpen(d) + '.' });
        else if (me && me.estado === 'plaza') {
          var can = now <= start - rsCancelH() * 3600e3;
          act = h('div', null, [h('p', { class: 'cs-st ok', text: '✓ Tienes plaza' }),
            !can ? h('p', { class: 'muted small', text: 'Ya no puedes borrarte: queda poco para la clase.' })
            : conf ? h('div', { class: 'cs-conf' }, [h('p', { class: 'small', text: '¿Dejas tu plaza? Si hay lista de espera, entrará el siguiente.' }), h('div', { class: 'bar' }, [
                h('button', { class: 'btn danger grow', type: 'button', text: busyNow ? 'Borrando…' : 'Sí, borrarme', onclick: function () { if (!busyNow) after(nbRpc('cancelar_reserva', { p_clase: c.id, p_fecha: d }).then(function () { toast('Te has borrado de la clase'); })); } }),
                h('button', { class: 'btn ghost', type: 'button', text: 'No', onclick: function () { conf = false; fill(); } })])])
            : h('button', { class: 'btn wide', type: 'button', text: 'Borrarme', onclick: function () { conf = true; fill(); } })]);
        } else if (me) {
          var pos = 0; es.forEach(function (r, i) { if (r.user_id === me.user_id) pos = i + 1; });
          act = h('div', null, [h('p', { class: 'cs-st wait', text: 'Estás en la lista de espera: n.º ' + pos }), h('p', { class: 'muted small', text: 'Si alguien se borra, entras solo y te avisamos.' }),
            h('button', { class: 'btn wide', type: 'button', text: busyNow ? 'Saliendo…' : 'Salir de la lista de espera', onclick: function () { if (!busyNow) after(nbRpc('cancelar_reserva', { p_clase: c.id, p_fecha: d }).then(function () { toast('Has salido de la lista de espera'); })); } })]);
        } else act = h('button', { class: 'btn wide' + (full ? '' : ' pri'), type: 'button', text: busyNow ? 'Reservando…' : full ? 'Apuntarme a la lista de espera' : 'Reservar plaza', onclick: function () {
          if (!busyNow) after(nbRpc('reservar', { p_clase: c.id, p_fecha: d }).then(function (est) { toast(est === 'plaza' ? '¡Plaza reservada! ✓' : 'La clase está llena: estás en la lista de espera'); }));
        } });
        box.appendChild(act);
      }
      body.appendChild(box);
      if (ready) body.appendChild(h('div', { class: 'cs-who' }, whoList(d, c)));
      // entreno
      body.appendChild(h('div', { class: 'rk-h cs-wh', text: 'Entreno' }));
      if (!list) { body.appendChild(h('p', { class: 'muted', text: 'Cargando…' })); boxLoadDay(d, true).then(function () { if (modalEl && modalEl.contains(sheet)) fill(); }, function () {}); }
      else {
        var w = wodForClass(list, c), sw = !w && d >= today ? seeWhen(d, c) : '';
        body.appendChild(w ? boxWodCard(w, true) : h('p', { class: 'muted', text: sw ? 'Tu coach lo publicará y se verá ' + sw + '.' : d >= today ? 'Tu coach todavía no ha publicado el entreno de esta clase.' : 'No hubo entreno publicado para esta clase.' }));
      }
      body.appendChild(h('button', { class: 'btn ghost wide cs-day', type: 'button', text: 'Ver el día completo ›', onclick: function () { closeModal(); boxOpenDay(d); } }));
    }
    openModal(sheet, function () { rerender(true); });  // al cerrar, se redibuja lo de detrás (semana o mes)
    fill();
    if (!rsReady(d)) boxWeekResv(d).then(function () { if (modalEl && modalEl.contains(sheet)) fill(); }, function () {});
  }
  function editPlazas(c) {
    askText({ title: 'Plazas: ' + clsName(c) + ' ' + clsTime(c), text: 'Déjalo vacío para que no haya límite. Si subes las plazas, los que estén en lista de espera entran solos.', fields: [{ label: 'Plazas', value: c.plazas == null ? '' : String(c.plazas), ph: 'Sin límite', max: '3' }] }).then(function (v) {
      if (!v) return;
      var n = v[0] === '' ? null : Math.round(+v[0]);
      if (n != null && !(n >= 1 && n <= 200)) { toast('Las plazas van de 1 a 200 (o vacío = sin límite)'); return; }
      nbApi('/rest/v1/horario?id=eq.' + qv(c.id), { method: 'PATCH', body: { plazas: n }, headers: { Prefer: 'return=minimal' } }).then(function () {
        c.plazas = n; BX.resv = {}; BX.resvLd = {}; toast('Plazas guardadas ✓'); render();
      }, function (e) { toast(nbMsg(e)); });
    });
  }
  /* ---------- Tipos de clase: los de Wodia y los propios del box (nombre y color), ordenados por los que más usa el box ---------- */
  // withMine: con los tipos propios del box (sin los borrados)
  function discList(withMine) {
    var mine = withMine ? (BX.tipos || []).filter(function (t) { return !t.hasta && discMine(t.clave); }).map(function (t) { return [t.clave, t.nombre]; }) : [];
    var n = {}; (BX.hor || []).forEach(function (c) { n[c.disc] = (n[c.disc] || 0) + 1; });
    return mine.concat(DISC).map(function (x, i) { return { k: x[0], n: x[1], c: n[x[0]] || 0, i: i, mio: discMine(x[0]) }; })
      .sort(function (a, b) { return b.c - a.c || a.i - b.i; });
  }
  var TC_PAL = ['#e11d48', '#ea580c', '#d97706', '#65a30d', '#0d9488', '#0284c7', '#4f46e5', '#9333ea', '#db2777', '#78716c'];
  function tiposAfter(msg, then) {
    return Promise.all([tiposLoad(BX.cur.id), nbSelect('horario', 'select=*&box_id=eq.' + BX.cur.id + '&order=dia,inicio')]).then(function (r) {
      BX.tipos = r[0] || []; BX.hor = r[1] || []; discRegBox(BX.tipos);
      BX.weeks = {}; BX.resv = {}; BX.resvLd = {}; BX.ct = {};
      if (msg) toast(msg);
      if (then) then(); else render();
    });
  }
  function tiposCard(wrap) {
    var L = discList(true), mios = L.filter(function (x) { return x.mio; }), today = todayStr();
    var luego = (BX.tipos || []).filter(function (t) { return t.hasta && t.hasta > today; });
    var c = h('div', { class: 'card tc-card' }, [h('h3', { class: 'bx-h3', text: 'Tipos de clase' }),
      h('p', { class: 'muted small', style: 'margin:0 0 6px', text: 'Los que más usas salen primero al crear una clase. Además de los de Wodia, puedes crear los tuyos con su nombre y su color.' })]);
    c.appendChild(h('div', { class: 'rk-h', text: 'Tuyos' }));
    if (!mios.length && !luego.length) c.appendChild(h('p', { class: 'muted small tc-none', text: 'Todavía no tienes ninguno.' }));
    mios.forEach(function (x) {
      var t = (BX.tipos || []).filter(function (y) { return y.clave === x.k; })[0];
      c.appendChild(h('div', { class: 'tc-r', style: dvar(x.k) }, [h('i', { class: 'dd', 'aria-hidden': 'true' }),
        h('span', { class: 'tc-tx' }, [h('b', { text: x.n }), h('span', { class: 'muted small', text: x.c ? plural(x.c, 'clase', 'clases') : 'Sin clases todavía' })]),
        h('button', { class: 'btn sm', type: 'button', text: 'Editar', 'aria-label': 'Editar el tipo de clase ' + x.n, onclick: function () { tipoEdit(t); } })]));
    });
    luego.forEach(function (t) {
      c.appendChild(h('div', { class: 'tc-r off', style: dvar(t.clave) }, [h('i', { class: 'dd', 'aria-hidden': 'true' }),
        h('span', { class: 'tc-tx' }, [h('b', { text: t.nombre }), h('span', { class: 'muted small', text: 'Se usa hasta el ' + DLF[wd(addDays(t.hasta, -1))].toLowerCase() + ' ' + dayNum(addDays(t.hasta, -1)) + ' de ' + MN[monIdx(addDays(t.hasta, -1))] })])]));
    });
    c.appendChild(h('button', { class: 'btn sm' + (mios.length ? '' : ' pri'), type: 'button', style: 'margin-top:10px', text: '+ Nuevo tipo de clase', onclick: function () { tipoEdit(null); } }));
    c.appendChild(h('div', { class: 'rk-h', style: 'margin-top:14px', text: 'De Wodia' }));
    c.appendChild(h('div', { class: 'tc-wodia' }, L.filter(function (x) { return !x.mio; }).map(function (x) {
      return h('span', { class: 'dchip', style: dvar(x.k) }, [h('i', { class: 'dd', 'aria-hidden': 'true' }), x.n + (x.c ? ' · ' + x.c : '')]);
    })));
    wrap.appendChild(c);
  }
  // Crear o editar un tipo propio. done(t): al crearlo (por ejemplo, para elegirlo enseguida en la clase)
  function tipoEdit(t, done) {
    var col = t ? t.color : TC_PAL[(BX.tipos || []).filter(function (x) { return !x.hasta; }).length % TC_PAL.length];
    var nom = h('input', { class: 'i', maxlength: '30', value: t ? t.nombre : '', placeholder: 'Por ejemplo: Open Box, Movilidad, Yoga…', 'aria-label': 'Nombre del tipo de clase', autocomplete: 'off' });
    var otro = h('input', { type: 'color', class: 'tc-in', value: col, 'aria-label': 'Otro color' });
    var pal = h('div', { class: 'tc-pal', role: 'radiogroup', 'aria-label': 'Color' });
    var prev = h('div', { class: 'cls-r tc-prev' });
    function paint() {
      pal.textContent = '';
      TC_PAL.forEach(function (x) {
        pal.appendChild(h('button', { type: 'button', role: 'radio', class: 'tc-sw', 'aria-checked': x === col ? 'true' : 'false', 'aria-label': 'Color ' + x, style: 'background:' + x, onclick: function () { col = x; otro.value = x; paint(); } }));
      });
      var mine = TC_PAL.indexOf(col) < 0;
      pal.appendChild(h('label', { class: 'tc-otro' + (mine ? ' on' : ''), style: mine ? '--oc:' + col : null }, [otro, h('span', { text: 'Otro color' })]));
      prev.style.cssText = '--dc:' + cDay(col);
      prev.textContent = '';
      prev.appendChild(h('i', { class: 'dd', 'aria-hidden': 'true' }));
      prev.appendChild(h('span', { class: 'cls-n' }, [h('b', { text: nom.value.trim() || 'Tu tipo de clase' }), h('span', { text: '10:00–11:00' })]));
    }
    otro.addEventListener('input', function () { col = otro.value.toLowerCase(); paint(); });
    nom.addEventListener('input', paint);
    var sv = h('button', { class: 'btn pri', type: 'button', text: t ? 'Guardar' : 'Crear' });
    sv.onclick = function () {
      var n = nom.value.trim();
      if (!n) { toast('Ponle un nombre'); nom.focus(); return; }
      busy(sv);
      (t ? nbRpc('tipo_editar', { p_tipo: t.id, p_nombre: n, p_color: col }) : nbRpc('tipo_crear', { p_box: BX.cur.id, p_nombre: n, p_color: col })).then(function (r) {
        if (!t) BX.tcOk = (BX.tcOk || 0) + 1;
        closeModal();
        return tiposAfter(t ? 'Tipo de clase guardado ✓' : '«' + n + '» creado ✓', done ? function () { done(r); } : null);
      }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    var del = t ? h('button', { class: 'btn danger', type: 'button', text: 'Borrar', onclick: function () { closeModal(); tipoBorrar(t); } }) : null;
    paint();
    openModal(h('div', { class: 'sheet tc-sh' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: t ? 'Editar tipo de clase' : 'Nuevo tipo de clase' }),
      h('label', { class: 'f tc-f' }, ['Nombre', nom]),
      h('div', { class: 'tc-lab', text: 'Color' }), pal,
      h('div', { class: 'tc-lab', text: 'Así se verá' }), prev,
      t ? h('p', { class: 'muted small', text: 'Si le cambias el nombre o el color, cambia en todas sus clases, también en las que ya han pasado.' }) : null,
      h('div', { class: 'bar', style: 'margin-top:14px' }, [sv, del, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
    if (!t) setTimeout(function () { try { nom.focus(); } catch (e) {} }, 50);
  }
  // Borrar un tipo propio: si lo usan clases, se elige desde qué día dejan de serlo y a qué tipo pasan
  function tipoBorrar(t) {
    var today = todayStr(), cls = (BX.hor || []).filter(function (c) { return c.disc === t.clave; }).sort(function (a, b) { return a.dia - b.dia || (a.inicio < b.inicio ? -1 : 1); });
    function go(desde, nuevo, btn) {
      if (btn) busy(btn);
      nbRpc('tipo_borrar', { p_tipo: t.id, p_desde: desde, p_nuevo: nuevo }).then(function () {
        closeModal();
        var cuando = desde === today ? 'desde hoy' : 'desde el ' + DL[wd(desde)] + ' ' + dayNum(desde) + ' de ' + MN[monIdx(desde)];
        return tiposAfter(cls.length ? '«' + t.nombre + '» borrado: ' + cuando + ' esas clases son ' + discName(nuevo) + ' ✓' : '«' + t.nombre + '» borrado ✓');
      }, function (e) { if (btn) unbusy(btn); toast(nbMsg(e)); });
    }
    if (!cls.length) {
      ask({ title: 'Borrar «' + t.nombre + '»', text: 'Ninguna clase del horario lo usa. Lo que ya ha pasado se sigue viendo igual.', ok: 'Borrar', danger: true }).then(function (ok) { if (ok) go(today, null); });
      return;
    }
    var lista = cls.slice(0, 4).map(function (c) { return DLF[c.dia - 1].toLowerCase() + ' ' + hhmm(c.inicio) + (sedeOf(c) ? ' (' + sedeOf(c).nombre + ')' : ''); });
    var txt = lista.length > 1 ? lista.slice(0, -1).join(', ') + ' y ' + lista[lista.length - 1] : lista[0];
    if (cls.length > 4) txt += ' y ' + plural(cls.length - 4, 'clase más', 'clases más');
    var fecha = h('input', { class: 'i', type: 'date', min: today, max: addDays(today, 366), value: today, 'aria-label': 'Desde qué día' });
    var sel = h('select', { class: 'i', 'aria-label': 'Tipo nuevo' }, discList(true).filter(function (x) { return x.k !== t.clave; }).map(function (x) { return h('option', { value: x.k, text: x.n }); }));
    var nota = h('p', { class: 'muted small tc-nota' });
    function upd() {
      var d = fecha.value && fecha.value >= today ? fecha.value : today;
      nota.textContent = (d === today ? 'Desde hoy esas clases son «' + discName(sel.value) + '».' : 'Hasta el ' + DL[wd(addDays(d, -1))] + ' ' + dayNum(addDays(d, -1)) + ' de ' + MN[monIdx(addDays(d, -1))] + ' siguen siendo «' + t.nombre + '», y desde el ' + DL[wd(d)] + ' ' + dayNum(d) + ' pasan a «' + discName(sel.value) + '».') +
        ' Lo que ya ha pasado se sigue viendo igual, y los entrenos de esas clases desde ese día también cambian de tipo.';
    }
    fecha.addEventListener('change', upd); sel.addEventListener('change', upd); upd();
    var b = h('button', { class: 'btn danger', type: 'button', text: 'Borrar «' + t.nombre + '»' });
    b.onclick = function () { var d = fecha.value; if (!d || d < today) { toast('Elige un día de hoy en adelante'); return; } go(d, sel.value, b); };
    openModal(h('div', { class: 'sheet tc-sh' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Borrar «' + t.nombre + '»' }),
      h('p', { class: 'tc-aviso', text: 'Lo ' + (cls.length === 1 ? 'usa 1 clase' : 'usan ' + cls.length + ' clases') + ' del horario: ' + txt + '.' }),
      h('label', { class: 'f tc-f' }, ['¿Desde qué día dejan de ser «' + t.nombre + '»?', fecha]),
      h('label', { class: 'f tc-f' }, ['¿Qué tipo de clase pasan a ser?', sel]),
      nota,
      h('div', { class: 'bar', style: 'margin-top:14px' }, [b, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }
  // Cambiar el tipo de una clase solo un día (Box › Día)
  function pickTipo(c, d) {
    var cur = discOk(clsDisc(c, d)), base = c.disc_hasta && c.disc_antes && d < c.disc_hasta ? c.disc_antes : c.disc, ov = !!(BX.ct && (c.id + '|' + d) in BX.ct);
    function choose(k) {
      nbRpc('clase_tipo_poner', { p_clase: c.id, p_fecha: d, p_disc: k }).then(function () { return boxWeekResv(d, true); }).then(function () {
        closeModal(); toast(k && k !== base ? 'Tipo cambiado solo para este día ✓' : 'Tipo como en el horario ✓'); render();
      }, function (e) { toast(nbMsg(e)); });
    }
    var opts = discList(true).map(function (x) {
      return h('button', { class: 'cc-opt' + (x.k === cur ? ' sel' : ''), type: 'button', style: dvar(x.k), onclick: function () { if (x.k !== cur) choose(x.k); else closeModal(); } }, [h('i', { class: 'dd', 'aria-hidden': 'true' }), h('span', { text: x.n })]);
    });
    if (ov) opts.unshift(h('button', { class: 'cc-opt', type: 'button', onclick: function () { choose(null); } }, [h('span', { class: 'cc-ic', text: '↺' }), h('span', { text: 'Como en el horario (' + discName(base) + ')' })]));
    opts.push(h('button', { class: 'cc-opt', type: 'button', onclick: function () { closeModal(); tipoEdit(null, function (t) { if (t && t.clave) choose(t.clave); }); } }, [h('span', { class: 'cc-ic', text: '+' }), h('span', { text: 'Nuevo tipo de clase' })]));
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Tipo de esta clase' }),
      h('p', { class: 'muted', style: 'margin:0 0 12px', text: clsName(c, d) + ' · ' + dayLabel(d) + ' · ' + clsTime(c) + '. Solo cambia este día; el horario sigue igual.' }),
      h('div', { class: 'cc-opts tc-opts' }, opts),
      h('p', { class: 'muted small', style: 'margin:10px 0 0', text: 'Ese día la clase lleva el entreno de su nuevo tipo: si aún no lo tiene, te saldrá «+ Añadir entreno».' })
    ]));
  }
  function sedesCard(wrap) {
    var l = BX.sedes || [];
    var c = h('div', { class: 'card sede-c' }, [h('h3', { class: 'bx-h3', text: 'Sedes' }),
      h('p', { class: 'muted small', style: 'margin:0 0 6px', text: !l.length ? '¿Tu box tiene más de un local? Crea una sede para cada uno y elige en qué sede es cada clase. Tus alumnos verán las clases de cada sede.' : l.length === 1 ? 'Añade la otra sede para que tus alumnos puedan elegir cuál ver.' : 'Cada clase es de una sede. El entreno del día es el mismo en todas.' })]);
    l.forEach(function (x) {
      var n = (BX.hor || []).filter(function (k) { return k.sede_id === x.id; }).length;
      c.appendChild(h('div', { class: 'sede-r' }, [sedeDot(x),
        h('span', { class: 'sede-tx' }, [h('b', { text: x.nombre }), h('span', { class: 'muted small', text: (x.direccion ? x.direccion + ' · ' : '') + plural(n, 'clase', 'clases') })]),
        h('button', { class: 'btn sm', type: 'button', text: 'Editar', 'aria-label': 'Editar la sede ' + x.nombre, onclick: function () { sedeEdit(x); } })]));
    });
    if (l.length < 5) c.appendChild(h('button', { class: 'btn sm' + (l.length === 1 ? ' pri' : ''), type: 'button', style: 'margin-top:8px', text: '+ Añadir sede', onclick: function () { sedeEdit(null); } }));
    wrap.appendChild(c);
  }
  // las teles con nombre del box: se apuntan solas desde «Modo pantalla»; aquí se les cambia el nombre o se quitan
  function telesCard(wrap) {
    var l = BX.teles || [];
    if (!l.length) return;
    var grupos = sedesOn() ? BX.sedes.map(function (x) { return { sede: x, tl: telesDe(x.id) }; }).concat([{ sede: null, tl: telesDe(null) }]) : [{ sede: null, tl: telesDe(null) }];
    var c = h('div', { class: 'card sede-c tel-c' }, [h('h3', { class: 'bx-h3', text: 'Teles' }),
      h('p', { class: 'muted small', style: 'margin:0 0 6px', text: 'Cada tele se pone su nombre en «Modo pantalla». Al pulsar «Proyectar» puedes mandar algo solo a una de ellas.' })]);
    grupos.forEach(function (g) {
      if (!g.tl.length) return;
      if (sedesOn()) c.appendChild(h('div', { class: 'rk-h eb-h' }, [g.sede ? sedeDot(g.sede) : null, g.sede ? g.sede.nombre : 'Sin sede']));
      g.tl.forEach(function (x) {
        c.appendChild(h('div', { class: 'sede-r' }, [h('span', { class: 'ico tel-ico', 'aria-hidden': 'true', html: ICON.tv }),
          h('span', { class: 'sede-tx' }, [h('b', { text: x.nombre }), h('span', { class: 'muted small', text: x.visto ? 'Encendida por última vez ' + agoText(x.visto) : 'Todavía no se ha encendido' })]),
          h('button', { class: 'btn sm', type: 'button', text: 'Editar', 'aria-label': 'Editar la tele ' + x.nombre, onclick: function () { teleEdit(x); } })]));
      });
    });
    wrap.appendChild(c);
  }
  function teleEdit(x) {
    var fn = h('input', { class: 'i', value: x.nombre, maxlength: '30', 'aria-label': 'Nombre de la tele', autocomplete: 'off' });
    var sv = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar' });
    sv.onclick = function () {
      var nm = fn.value.trim(); if (!nm) { toast('Pon el nombre de la tele'); fn.focus(); return; }
      busy(sv, 'Guardando…');
      nbRpc('tele_renombrar', { p_box: BX.cur.id, p_tele: x.id, p_nombre: nm }).then(function () {
        return telesLoad().then(function () { closeModal(); toast('Tele guardada ✓'); render(); });
      }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    var del = h('button', { class: 'btn danger', type: 'button', text: 'Quitar', onclick: function () {
      ask({ title: 'Quitar tele', text: 'Se quitará «' + x.nombre + '». Si esa tele sigue en «Modo pantalla», pasará a recibir lo que mandes a ' + (x.sede_id && sedeById(x.sede_id) ? 'la sede ' + sedeById(x.sede_id).nombre : 'todo el box') + '.', ok: 'Quitar', danger: true }).then(function (ok) {
        if (ok) nbRpc('tele_borrar', { p_box: BX.cur.id, p_tele: x.id }).then(function () {
          if (PJO && PJO.modo === 'tv') { PJO.teles = PJO.teles.filter(function (y) { return y.tele !== x.id; }); if (!PJO.teles.length) PJO = null; pjoSave(); }
          return telesLoad().then(function () { closeModal(); toast('Tele quitada'); render(); });
        }, function (e) { toast(nbMsg(e)); });
      });
    } });
    openModal(h('div', { class: 'sheet eb sede-ed' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Editar tele' }),
      h('label', { class: 'f' }, ['Nombre', fn]),
      h('p', { class: 'muted small', text: (x.sede_id && sedeById(x.sede_id) ? 'Sede: ' + sedeById(x.sede_id).nombre + '. ' : '') + 'Cada tele elige su sede y su nombre en «Modo pantalla».' }),
      h('div', { class: 'bar', style: 'margin-top:14px' }, [sv, del, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }
  function sedeAfter(msg) {
    return Promise.all([sedeLoad(), nbSelect('horario', 'select=*&box_id=eq.' + BX.cur.id + '&order=dia,inicio')]).then(function (r) {
      BX.sedes = r[0] || []; BX.hor = r[1] || []; BX.tfs = null; BX.resv = {}; BX.resvLd = {};
      closeModal(); toast(msg); render();
    });
  }
  function sedeEdit(x) {
    var isNew = !x, l = BX.sedes || [];
    x = x || { nombre: '', direccion: '', color: SEDE_COL.filter(function (k) { return !l.some(function (y) { return y.color === k; }); })[0] || SEDE_COL[0] };
    var fn = h('input', { class: 'i', value: x.nombre, maxlength: '30', placeholder: l.length ? 'Ej.: Norte' : 'Ej.: Centro', 'aria-label': 'Nombre de la sede', autocomplete: 'off' });
    var fd = h('input', { class: 'i', value: x.direccion || '', maxlength: '200', placeholder: 'Calle Mayor 5, Madrid', 'aria-label': 'Dirección de la sede', autocomplete: 'off' });
    var col = x.color, cBox = h('div', { class: 'sede-cols', role: 'group', 'aria-label': 'Color de la sede' });
    function paint() {
      cBox.textContent = '';
      SEDE_COL.forEach(function (k, i) { cBox.appendChild(h('button', { type: 'button', class: 'bc-sw' + (k === col ? ' on' : ''), style: 'background:' + k, 'aria-pressed': k === col ? 'true' : 'false', 'aria-label': 'Color ' + (i + 1), onclick: function () { col = k; paint(); } })); });
    }
    paint();
    var first = isNew && !l.length, n0 = (BX.hor || []).filter(function (k) { return !k.sede_id; }).length;
    var sv = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar' });
    sv.onclick = function () {
      var nm = fn.value.trim(); if (!nm) { toast('Pon el nombre de la sede'); fn.focus(); return; }
      busy(sv, 'Guardando…');
      nbRpc('sede_guardar', { p_box: BX.cur.id, p_id: isNew ? null : x.id, p_nombre: nm, p_direccion: fd.value, p_color: col }).then(function () {
        return sedeAfter(first && n0 ? 'Sede creada ✓ ' + (n0 === 1 ? 'Tu clase es' : 'Tus ' + n0 + ' clases son') + ' de «' + nm + '»' : isNew ? 'Sede creada ✓' : 'Sede guardada ✓');
      }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    var nCl = isNew ? 0 : (BX.hor || []).filter(function (k) { return k.sede_id === x.id; }).length;
    var del = isNew ? null : h('button', { class: 'btn danger', type: 'button', text: 'Borrar', onclick: function () {
      ask({ title: 'Borrar sede', text: 'Se borrará «' + x.nombre + '».' + (nCl ? ' ' + (nCl === 1 ? 'Su clase se quedará' : 'Sus ' + nCl + ' clases se quedarán') + ' sin sede.' : ''), ok: 'Borrar', danger: true }).then(function (ok) {
        if (ok) nbRpc('sede_borrar', { p_id: x.id }).then(function () { return sedeAfter('Sede borrada'); }, function (e) { toast(nbMsg(e)); });
      });
    } });
    openModal(h('div', { class: 'sheet eb sede-ed' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: isNew ? 'Nueva sede' : 'Editar sede' }),
      h('label', { class: 'f' }, ['Nombre', fn]),
      h('label', { class: 'f' }, ['Dirección', fd]),
      h('p', { class: 'muted small', text: 'Tus alumnos la ven en «Mi box», con el enlace al mapa.' }),
      h('div', { class: 'rk-h eb-h', text: 'Color' }), cBox,
      first && n0 ? h('p', { class: 'muted small', style: 'margin-top:10px', text: 'Las clases que ya tienes en el horario se pondrán en esta sede. Luego cambias las de la otra con el botón «Sede» de cada clase.' }) : null,
      h('div', { class: 'bar', style: 'margin-top:14px' }, [sv, del, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }
  function sedePick(c) {
    function set(v) {
      nbApi('/rest/v1/horario?id=eq.' + qv(c.id), { method: 'PATCH', body: { sede_id: v }, headers: { Prefer: 'return=minimal' } }).then(function () {
        c.sede_id = v; closeModal(); toast('Sede guardada ✓'); render();
      }, function (e) { toast(nbMsg(e)); });
    }
    openModal(h('div', { class: 'sheet sede-pk' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Sede de la clase' }),
      h('p', { class: 'muted', style: 'margin:0 0 12px', text: clsName(c) + ' · cada ' + DLF[c.dia - 1].toLowerCase() + ' · ' + clsTime(c) })
    ].concat((BX.sedes || []).map(function (x) {
      return h('button', { class: 'sede-op', type: 'button', 'aria-pressed': c.sede_id === x.id ? 'true' : 'false', onclick: function () { set(x.id); } }, [sedeDot(x), h('span', { text: x.nombre }), c.sede_id === x.id ? h('b', { text: '✓' }) : null]);
    }), [h('button', { class: 'sede-op', type: 'button', 'aria-pressed': !c.sede_id ? 'true' : 'false', onclick: function () { set(null); } }, [h('i', { class: 'sede-dot none', 'aria-hidden': 'true' }), h('span', { text: 'Sin sede' }), !c.sede_id ? h('b', { text: '✓' }) : null])])));
  }
  /* Desplegables de Box › Horario: cada uno se abre y se cierra por su cuenta (se recuerda mientras la app está abierta).
     Cerrados enseñan su título y un resumen. card: la tarjeta ya hecha (su «h3.bx-h3» pasa a ser el título). */
  function hzFold(key, ico, sum, card) {
    if (!card) return null;
    var hd = card.querySelector('h3.bx-h3'), title = hd ? hd.textContent.replace(/^\+\s*/, '').trim() : '';
    if (hd) hd.parentNode.removeChild(hd);
    var O = BX.hzOpen || (BX.hzOpen = {}), open = !!O[key], bid = 'hz-b-' + key;
    var body = h('div', { class: 'hz-fbody', id: bid, role: 'region', 'aria-label': title });
    while (card.firstChild) body.appendChild(card.firstChild);
    body.hidden = !open;
    var btn = h('button', { class: 'hz-fh', type: 'button', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': bid }, [
      ico, h('span', { class: 'hz-tt' }, [h('b', { text: title }), sum ? h('span', { class: 'hz-sum', text: sum }) : null]),
      h('span', { class: 'hz-chev', 'aria-hidden': 'true', text: '›' })]);
    btn.onclick = function () {
      var on = !card.classList.contains('open'); O[key] = on;
      card.classList.toggle('open', on); btn.setAttribute('aria-expanded', on ? 'true' : 'false'); body.hidden = !on;
    };
    card.appendChild(btn); card.appendChild(body);
    card.classList.add('hz-fold'); if (open) card.classList.add('open');
    card.setAttribute('data-hz', key);
    return card;
  }
  function hzIco(k) { return h('span', { class: 'an-ic hz-ic', 'aria-hidden': 'true', html: ICON[k] || '' }); }
  function hzDots(l) { return h('span', { class: 'an-ic hz-ic hz-dots', 'aria-hidden': 'true' }, l.slice(0, 3).map(function (st) { return h('i', { class: 'dd', style: st }); })); }
  function hzGrab(fn) { var t = h('div'); fn(t); return t.firstChild; }
  function viewBoxHorario(wrap) {
    // «+ Añadir clase» va arriba del todo: se pinta al final (usa lo de abajo) y se pone en este hueco
    var addSlot = h('div');
    wrap.appendChild(addSlot);
    // ajustes de las reservas
    var hsel = h('select', { class: 'i', 'aria-label': 'Horas para borrarse' }, [0, 1, 2, 3, 4, 6, 8, 12, 24, 48].map(function (n) { var o = h('option', { value: String(n), text: n ? 'Hasta ' + plural(n, 'hora', 'horas') + ' antes' : 'Hasta que empiece la clase' }); if (n === rsCancelH()) o.selected = true; return o; }));
    hsel.onchange = function () {
      var n = +hsel.value;
      nbRpc('box_ajustes', { p_box: BX.cur.id, p_cancelar_horas: n }).then(function (b) { BX.cur.cancelar_horas = b && b.cancelar_horas != null ? b.cancelar_horas : n; toast('Guardado ✓'); render(); }, function (e) { toast(nbMsg(e)); render(); });
    };
    var rsH = rsCancelH();
    wrap.appendChild(hzFold('reservas', hzIco('cal'), rsH ? 'Se pueden borrar hasta ' + plural(rsH, 'hora', 'horas') + ' antes' : 'Se pueden borrar hasta que empieza la clase', h('div', { class: 'card rs-aj' }, [h('h3', { class: 'bx-h3', text: 'Reservas' }),
      h('p', { class: 'muted small', text: 'Los alumnos reservan su plaza en cada clase. Las reservas de cada semana se abren el domingo anterior a las 20:00 y se cierran al empezar la clase. Si una clase se llena, se apuntan a la lista de espera y entran solos cuando alguien se borra.' }),
      h('label', { class: 'f', style: 'margin-top:8px' }, ['Los alumnos pueden borrarse', hsel])])));
    var sds = BX.sedes || [];
    wrap.appendChild(hzFold('sedes', sds.length ? hzDots(sds.map(function (x) { return '--dc:' + (x.color || 'var(--acc)'); })) : hzIco('pin'),
      sds.length ? (sds.length <= 2 ? sds.map(function (x) { return x.nombre; }).join(' · ') : plural(sds.length, 'sede', 'sedes')) : 'Para boxes con más de un local', hzGrab(sedesCard)));
    var tls = BX.teles || [];
    if (tls.length) wrap.appendChild(hzFold('teles', hzIco('tv'), tls.length <= 2 ? tls.map(function (x) { return x.nombre; }).join(' · ') : plural(tls.length, 'tele', 'teles'), hzGrab(telesCard)));
    var tpL = discList(true), tpM = tpL.filter(function (x) { return x.mio; });
    wrap.appendChild(hzFold('tipos', hzDots(tpL.map(function (x) { return dvar(x.k); })),
      (tpM.length ? plural(tpM.length, 'tuyo', 'tuyos') + ' · ' : '') + (tpL.length - tpM.length) + ' de Wodia' + (tpM.length ? '' : ' · crea los tuyos'), hzGrab(tiposCard)));
    wrap.appendChild(h('h3', { class: 'bx-h3 hz-list', text: 'Clases de la semana' }));
    wrap.appendChild(h('p', { class: 'muted small', style: 'margin:0 0 10px', text: 'Se repiten cada semana: en «Semana» te salen para ponerles su entreno y en «Mes» las ve todo el box.' }));
    var sg = sedeSeg(); if (sg) wrap.appendChild(sg);
    var hoyH = todayStr();
    for (var dw = 1; dw <= 7; dw++) (function (dw) {
      var cls = sedeFilter((BX.hor || []).filter(function (c) { return c.dia === dw; }));
      if (!cls.length) return;
      wrap.appendChild(h('div', { class: 'card wk-d' }, [h('div', { class: 'wk-h' }, [h('b', { text: DLF[dw - 1] })])].concat(cls.map(function (c) {
        return h('div', { class: 'cls-r h-row', style: dvar(clsDisc(c, hoyH)) }, [h('i', { class: 'dd' }), h('span', { class: 'cls-n' }, [h('b', { text: clsName(c, hoyH) }), c.disc_hasta && c.disc_antes && c.disc_hasta > hoyH ? h('span', { class: 'tc-luego', text: 'Desde el ' + DL[wd(c.disc_hasta)] + ' ' + dayNum(c.disc_hasta) + ' de ' + MN[monIdx(c.disc_hasta)] + ': ' + discName(c.disc) }) : null, h('span', { text: clsTime(c) + (c.nombre ? ' · ' + discName(clsDisc(c, hoyH)) : '') + ' · ' + (c.plazas == null ? 'sin límite' : c.plazas + ' plazas') }), sedeTagBtn(c)]),
          h('button', { class: 'btn sm cc-btn', type: 'button', text: c.coach_id && clsCoach(c, '') ? 'Coach: ' + memName(c.coach_id) : 'Poner coach', onclick: function () { pickCoach(c, null); } }),
          h('button', { class: 'btn sm', type: 'button', text: 'Plazas', onclick: function () { editPlazas(c); } }),
          h('button', { class: 'btn sm danger', type: 'button', text: 'Quitar', onclick: function () {
            ask({ title: 'Quitar clase', text: 'Se quitará ' + clsName(c) + ' ' + clsTime(c) + ' de los ' + DL[dw - 1] + '. Los entrenos ya publicados no se tocan.', ok: 'Quitar', danger: true }).then(function (ok) {
              if (ok) nbDelete('horario', 'id=eq.' + qv(c.id)).then(function () { BX.hor = BX.hor.filter(function (x) { return x.id !== c.id; }); BX.resv = {}; BX.resvLd = {}; toast('Clase quitada'); render(); }, function (e) { toast(nbMsg(e)); });
            });
          } })]);
      }))));
    })(dw);
    // añadir clase (lo que vas rellenando se guarda en BX.hf: no se pierde si la pantalla se vuelve a pintar)
    var F = BX.hf || (BX.hf = { days: {} }), days = F.days;
    var dsel = h('div', { class: 'seg seg-w h-days', role: 'group', 'aria-label': 'Días' }, ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(function (l, i) {
      return h('button', { type: 'button', 'aria-pressed': days[i + 1] ? 'true' : 'false', text: l, 'aria-label': DLF[i], onclick: function (ev) { days[i + 1] = !days[i + 1]; ev.currentTarget.setAttribute('aria-pressed', days[i + 1] ? 'true' : 'false'); } });
    }));
    var tipo = h('select', { class: 'i', 'aria-label': 'Tipo de clase' }, discList(true).map(function (o) { return h('option', { value: o.k, text: o.n }); }).concat([h('option', { value: '__nuevo', text: '+ Nuevo tipo de clase…' })]));
    var ini = h('input', { class: 'i', type: 'time', value: '19:00', 'aria-label': 'Empieza' }), fin = h('input', { class: 'i', type: 'time', value: '20:00', 'aria-label': 'Acaba' });
    ini.addEventListener('change', function () { if (fixT(ini.value)) fin.value = addMin(fixT(ini.value), 60); });
    var nom = h('input', { class: 'i', maxlength: '40', placeholder: 'Opcional: Open Box, Iniciación…', 'aria-label': 'Nombre de la clase' });
    var csel = h('select', { class: 'i', 'aria-label': 'Coach de la clase' }, [h('option', { value: '', text: 'Sin asignar' })].concat(boxMembers().filter(function (m) { return m.rol === 'coach'; }).map(function (m) { return h('option', { value: m.user_id, text: memFull(m) + (m.user_id === nbUser().id ? ' (tú)' : '') }); })));
    var plz = h('input', { class: 'i', type: 'number', inputmode: 'numeric', min: '1', max: '200', value: '12', placeholder: 'Sin límite', 'aria-label': 'Plazas' });
    var ssel = (BX.sedes || []).length ? h('select', { class: 'i', 'aria-label': 'Sede de la clase' }, BX.sedes.map(function (x) { return h('option', { value: x.id, text: x.nombre }); }).concat([h('option', { value: '', text: 'Sin sede' })])) : null;
    if (ssel) ssel.value = sedeF() !== 'todas' ? sedeF() : BX.sedes[0].id;
    [['tipo', tipo], ['ini', ini], ['fin', fin], ['nom', nom], ['plz', plz], ['coach', csel], ['sede', ssel]].forEach(function (x) {
      var el = x[1]; if (!el) return;
      if (F[x[0]] != null && (el.tagName !== 'SELECT' || [].some.call(el.options, function (o) { return o.value === F[x[0]]; }))) el.value = F[x[0]];
      ['input', 'change'].forEach(function (ev) { el.addEventListener(ev, function () { F[x[0]] = el.value; if (x[0] === 'ini') F.fin = fin.value; }); });
    });
    var tipoAnt = tipo.value === '__nuevo' ? (discList(true)[0] || {}).k : tipo.value;
    if (tipo.value === '__nuevo') { tipo.value = tipoAnt; F.tipo = tipoAnt; }
    tipo.addEventListener('change', function () {
      if (tipo.value !== '__nuevo') { tipoAnt = tipo.value; return; }
      tipo.value = tipoAnt; F.tipo = tipoAnt;
      tipoEdit(null, function (t) { if (t && t.clave) { F.tipo = t.clave; render(); } });
    });
    var add = h('button', { class: 'btn pri wide', type: 'button', text: 'Añadir clase' });
    add.onclick = function () {
      var ds = Object.keys(days).filter(function (k) { return days[k]; }).map(Number);
      var a1 = fixT(ini.value), b1 = fixT(fin.value);
      if (!ds.length) { toast('Elige al menos un día'); return; }
      if (!a1 || !b1 || b1 <= a1) { toast('Revisa las horas: la clase tiene que acabar después de empezar'); return; }
      var pz = plz.value.trim() === '' ? null : Math.round(+plz.value);
      if (pz != null && !(pz >= 1 && pz <= 200)) { toast('Las plazas van de 1 a 200 (o déjalo vacío para que no haya límite)'); return; }
      busy(add, 'Añadiendo…');
      nbUpsert('horario', ds.map(function (dw) { return { box_id: BX.cur.id, dia: dw, disc: tipo.value, nombre: nom.value.trim(), inicio: a1, fin: b1, plazas: pz, coach_id: csel.value || null, sede_id: ssel && ssel.value ? ssel.value : null }; })).then(function () {
        return nbSelect('horario', 'select=*&box_id=eq.' + BX.cur.id + '&order=dia,inicio');
      }).then(function (r) { BX.hor = r; BX.hf = null; BX.hfOk = (BX.hfOk || 0) + 1; toast(plural(ds.length, 'clase añadida', 'clases añadidas') + ' ✓'); render(); }, function (e) { unbusy(add); toast(nbMsg(e)); });
    };
    var addCard = hzFold('add', h('span', { class: 'an-ic hz-ic hz-plus', 'aria-hidden': 'true', text: '+' }), 'Días, horas, tipo de clase, coach y plazas', h('div', { class: 'card h-add' }, [h('h3', { class: 'bx-h3', text: '+ Añadir clase' }),
      h('div', { class: 'f' }, ['Días', dsel]),
      h('label', { class: 'f', style: 'margin-top:10px' }, ['Tipo de clase', tipo]),
      h('div', { class: 'row2', style: 'margin-top:10px' }, [h('label', { class: 'f' }, ['Empieza', ini]), h('label', { class: 'f' }, ['Acaba', fin])]),
      h('label', { class: 'f', style: 'margin-top:10px' }, ['Nombre (opcional)', nom]),
      h('label', { class: 'f', style: 'margin-top:10px' }, ['Plazas (vacío = sin límite)', plz]),
      h('label', { class: 'f', style: 'margin-top:10px' }, ['Coach', csel]),
      ssel ? h('label', { class: 'f', style: 'margin-top:10px' }, ['Sede', ssel]) : null,
      h('div', { style: 'margin-top:12px' }, add)
    ]));
    addSlot.parentNode.replaceChild(addCard, addSlot);
  }
  /* Colores del box: principal (de la lista, con «Otro color» o sacado del logo) y, si se quiere, uno secundario */
  function boxColores(b, after) {
    // la lista del administrador no trae los colores ni el logo: se leen antes de abrir
    if (!b || !('color1' in b) || !('logo' in b)) {
      nbSelect('boxes', 'select=id,nombre,color1,color2,logo&id=eq.' + b.id).then(function (r) {
        if (!r || !r[0]) throw new Error('box_no_existe');
        boxColores(Object.assign({}, b, r[0]), after);
      }).catch(function (e) { toast(nbMsg(e)); });
      return;
    }
    var st = { c1: b.color1 || '', c2: b.color2 || '', lg: b.logo || '', slot: 'c1', info: false, pal: null };
    var PAL = ['#e8540f', '#e0373b', '#d6336c', '#8b5cf6', '#2f6fe4', '#0ea5b7', '#1f9d55', '#f5c518', '#22252b'];
    var body = h('div', { class: 'bc-body' }), dark = themeNow() === 'dark';
    function setC(v) {
      v = String(v || '').toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(v)) return;
      if (st.slot === 'c2' && !st.c1) st.c1 = v; else st[st.slot] = v;
      draw();
    }
    function logoCols() {
      if (!st.lg) { st.pal = null; return; }
      var lg = st.lg;
      logoColors(lg).then(function (cs) { if (st.lg === lg) { st.pal = cs; draw(); } }, function () { if (st.lg === lg) { st.pal = []; draw(); } });
    }
    function sw(c) { return h('button', { type: 'button', class: 'bc-sw' + (c === st[st.slot] ? ' on' : ''), style: 'background:' + c, 'aria-label': 'Poner ' + c.toUpperCase(), onclick: function () { setC(c); } }); }
    function pickIn(slot) {
      var inp = h('input', { type: 'color', value: st[slot] || (slot === 'c1' ? '#e8540f' : '#22252b'), 'aria-label': slot === 'c1' ? 'Otro color principal' : 'Otro color secundario' });
      inp.addEventListener('change', function () { st.slot = slot; setC(inp.value); });
      return inp;
    }
    function row(slot) {
      var c = st[slot], on = st.slot === slot;
      return h('div', { class: 'bc-row' + (on ? ' on' : '') }, [
        h('div', { class: 'bc-top' }, [
          h('button', { type: 'button', class: 'bc-sel', 'aria-pressed': on ? 'true' : 'false', onclick: function () { st.slot = slot; draw(); } }, [
            h('span', { class: 'bc-dot' + (c || slot === 'c1' ? '' : ' vacio'), style: 'background:' + (c || (slot === 'c1' ? '#e8540f' : '')) }),
            h('span', { class: 'bc-tx' }, [h('b', { text: slot === 'c1' ? 'Principal' : 'Secundario (opcional)' }),
              h('span', { class: 'muted small', text: c ? c.toUpperCase() + ' · ' + (slot === 'c1' ? 'botones, día elegido, iconos y tus números' : 'títulos, firma, bordes y fondo de arriba') : (slot === 'c1' ? 'Ahora: el naranja de Wodia' : 'Sin secundario: todo va con el principal') })])]),
          slot === 'c2' ? h('button', { type: 'button', class: 'bc-i', 'aria-label': 'Cómo se ve con dos colores', 'aria-expanded': st.info ? 'true' : 'false', text: 'i', onclick: function () { st.info = !st.info; draw(); } }) : null]),
        h('div', { class: 'bc-acts' }, [
          h('label', { class: 'btn sm bc-other' }, ['Otro color', pickIn(slot)]),
          slot === 'c2' && c ? h('button', { type: 'button', class: 'btn sm ghost', text: 'Quitar el secundario', onclick: function () { st.c2 = ''; st.slot = 'c1'; draw(); } }) : null])
      ]);
    }
    // vista previa con el diseño de la app: como se ve ahora (claro u oscuro)
    function prevEl(c1, c2, lb, real) {
      var wod = real && !c1 && !c2;  // sin colores: el naranja y el negro de Wodia
      var q = !wod ? boxPal(c1 || '#e8540f', c2) : { p: '#e8540f', pi: '#ffffff', pn: '#ff6a2b', pni: '#1a0e07', s: '#1b1c1e', st: '#1b1c1e', sn: '#f1efe9', snt: '#f1efe9' };
      var P = dark ? q.pn : q.p, PI = dark ? q.pni : q.pi, S2 = dark ? q.sn : q.s, ST = dark ? q.snt : q.st;
      var bg = dark ? '#16181b' : '#faf7f2', cd = dark ? '#1f2125' : '#ffffff', ln = dark ? '#2e3136' : '#e2ddd3', mu = dark ? '#9b9ba1' : '#6a6a70', ik = dark ? '#f1efe9' : '#1b1c1e';
      var wash = cRgba(S2, wod ? (dark ? 0.035 : 0.05) : (dark ? 0.16 : 0.26));
      return h('div', { class: 'bc-prev' }, [h('div', { class: 'bc-pl muted small', text: lb }),
        h('div', { class: 'bc-ph', style: 'background:linear-gradient(180deg,' + wash + ',transparent 70%),' + bg + ';color:' + ik + ';border-color:' + ln }, [
          h('div', { class: 'bc-hd', style: 'border-color:' + ln }, [boxLogoEl({ nombre: b.nombre, logo: st.lg }, 'sm', P), h('b', { text: b.nombre })]),
          h('div', { class: 'bc-bd' }, [
            h('div', null, [h('div', { class: 'bc-ti', style: 'color:' + ST, text: b.nombre }), h('i', { class: 'bc-fi', style: 'background:linear-gradient(90deg,' + S2 + ' 0 22px,transparent 22px 26px,' + P + ' 26px)' })]),
            h('div', { class: 'bc-days' }, ['L', 'M', 'X', 'J'].map(function (d, i) { return h('span', { style: i === 1 ? 'background:' + P + ';color:' + PI : 'color:' + mu, text: d }); })),
            h('div', { class: 'bc-t', style: 'color:' + mu }, [h('i', { style: 'background:' + S2 }), 'TU PRÓXIMA CLASE', h('i', { class: 'ln', style: 'background:' + S2 })]),
            h('div', { class: 'bc-c', style: 'background:' + cd + ';border-color:' + ln + ';border-top-color:' + S2 }, [
              h('span', { class: 'bc-ic', style: 'background:' + P + ';color:' + PI, html: ICON.cal }),
              h('span', { class: 'small', text: 'Mar 18:00' }), h('span', { class: 'bc-b', style: 'background:' + P + ';color:' + PI, text: 'Reservar' })])])])]);
    }
    function warns() {
      var w = [], k1 = st.c1 && cKind(st.c1), k2 = st.c2 && cKind(st.c2);
      function uso(k) { return k === 'rojo' ? 'los avisos («Llena», borrar…)' : 'lo que ya está hecho («✓ Dentro», «Fuiste»)'; }
      if (k1) w.push('Tu color principal se parece al ' + k1 + ' que usa la app para ' + uso(k1) + '. Se puede usar, pero algún alumno podría confundirlo.');
      if (k2) w.push('El secundario se parece al ' + k2 + ' que usa la app para ' + uso(k2) + '. Como solo va en títulos y bordes se puede usar, pero te recomendamos otro.');
      if (st.c1 && st.c2 && cDist(st.c1, st.c2) < 60) w.push('El secundario es casi igual que el principal: no se notará la diferencia.');
      return w;
    }
    function draw() {
      body.textContent = '';
      var file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', 'aria-label': st.lg ? 'Cambiar logo' : 'Subir logo' });
      file.addEventListener('change', function () {
        var f = file.files && file.files[0]; if (!f) return;
        boxLogoFile(f).then(function (d) { st.lg = d; st.pal = null; draw(); logoCols(); }, function (e) { toast(e && e.message === 'logo_grande' ? 'Ese logo es demasiado grande. Prueba con uno más sencillo.' : 'No se ha podido leer esa imagen.'); });
      });
      body.appendChild(h('div', { class: 'bc-logo' }, [boxLogoEl({ nombre: b.nombre, logo: st.lg }, 'lg', st.c1 || '#e8540f'), h('div', { class: 'bc-lgt' }, [h('b', { text: 'Logo' }),
        h('div', { class: 'bc-acts' }, [h('label', { class: 'btn sm bc-other' }, [st.lg ? 'Cambiar logo' : 'Subir logo', file]),
          st.lg ? h('button', { class: 'btn sm ghost', type: 'button', text: 'Quitar', onclick: function () { st.lg = ''; st.pal = null; draw(); } }) : null])])]));
      if (st.lg) body.appendChild(h('div', { class: 'bc-pal bc-pal-lg' }, [h('span', { class: 'muted small', text: st.pal == null ? 'Sacando los colores de tu logo…' : st.pal.length ? 'Colores de tu logo · toca uno para ponerlo en «' + (st.slot === 'c1' ? 'Principal' : 'Secundario') + '»' : 'No hemos encontrado colores en tu logo.' })].concat((st.pal || []).map(sw))));
      body.appendChild(row('c1'));
      body.appendChild(row('c2'));
      if (st.info) {
        var ej = st.c2 || (st.pal || []).filter(function (c) { return !st.c1 || cDist(c, st.c1) > 70; })[0] || '#22252b';
        body.appendChild(h('div', { class: 'bc-info', role: 'region', 'aria-label': 'Cómo se ve con dos colores' }, [h('b', { text: 'Con uno o con dos colores' }),
          h('p', { class: 'small', text: 'El secundario es opcional. Si lo pones, va en los títulos, en la firma de debajo del título, en el borde de las tarjetas, en el fondo de arriba y en la tele. Si no lo pones, todo eso va con el principal. Nunca va en botones ni en avisos, para que no se confunda con el verde, el rojo y el ámbar de la app.' }),
          h('div', { class: 'bc-two' }, [prevEl(st.c1, '', 'Con un color'), prevEl(st.c1, ej, 'Con dos colores' + (st.c2 ? '' : ' (ejemplo)'))])]));
      }
      body.appendChild(h('div', { class: 'bc-pal' }, [h('span', { class: 'muted small', text: 'Más colores · toca uno para ponerlo en «' + (st.slot === 'c1' ? 'Principal' : 'Secundario') + '»' })].concat(PAL.map(sw))));
      warns().forEach(function (t) { body.appendChild(h('p', { class: 'bc-warn', role: 'note', text: '⚠ ' + t })); });
      if (st.c1 && cCon(st.c1, '#1f2125') < 2.4) body.appendChild(h('p', { class: 'muted small', text: 'Tu principal es muy oscuro: de noche la app lo aclara un poco para que se vea.' }));
      if (st.c1 && st.c2 && cCon(st.c2, '#1f2125') < 2.4) body.appendChild(h('p', { class: 'muted small', text: 'Tu secundario es muy oscuro: de noche se usará el principal en su lugar para que se vea.' }));
      if (st.c1 && cInk(st.c1) !== '#ffffff') body.appendChild(h('p', { class: 'muted small', text: 'Con un color tan claro, la letra de los botones se pone oscura para que se lea bien.' }));
      body.appendChild(prevEl(st.c1, st.c2, 'Así lo verán tus alumnos', true));
    }
    var sv = h('button', { class: 'btn pri', type: 'button', text: 'Guardar' });
    sv.onclick = function () {
      busy(sv, 'Guardando…');
      nbRpc('box_colores', { p_box: b.id, p_color1: st.c1 || null, p_color2: st.c1 && st.c2 || null, p_logo: st.lg || null })
        .then(function () { closeModal(); return after(); })
        .then(function () { toast('Colores del box guardados ✓'); render(); }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    draw(); logoCols();
    openModal(h('div', { class: 'sheet bc-sh' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Colores del box' }),
      h('p', { class: 'muted small', style: 'margin:0 0 8px', text: 'Tus coaches y alumnos verán Wodia con estos colores y tu logo. Quien no es de tu box sigue viendo los de Wodia.' }),
      body,
      h('div', { class: 'bar', style: 'margin-top:14px' }, [sv,
        h('button', { class: 'btn ghost', type: 'button', text: 'Volver a los colores de Wodia', onclick: function () { st.c1 = ''; st.c2 = ''; st.slot = 'c1'; draw(); } }),
        h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: closeModal })])
    ]));
  }
  // enlace de una red del box: vale el enlace entero, «tiktok.com/@box» o solo el nombre («@box»)
  function redUrl(v, base) {
    v = String(v || '').trim();
    if (/^https?:\/\//i.test(v)) return v;
    if (/^[\w-]+(\.[\w-]+)+\//.test(v) || /^(www\.)?[\w-]+\.(com|es|be)\b/i.test(v)) return 'https://' + v;
    return base + encodeURIComponent(v.replace(/^@/, '').replace(/[^A-Za-z0-9._-]/g, ''));
  }
  function editBox(b, after) {
    function inp(label, val, ph, max, type) { var i = h('input', { class: 'i', value: val || '', placeholder: ph || '', maxlength: max, 'aria-label': label, autocomplete: 'off' }); if (type) i.setAttribute('type', type); return i; }
    var fn = inp('Nombre del box', b.nombre, '', '60'), fc = inp('Código para los alumnos', b.codigo, '', '20');
    fc.setAttribute('autocapitalize', 'characters'); fc.addEventListener('input', function () { fc.value = fc.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    var fd = inp('Dirección', b.direccion, 'Calle Mayor 5, Madrid', '200'), ft = inp('Teléfono', b.telefono, '600 123 456', '30', 'tel'), fw = inp('WhatsApp', b.whatsapp, '600 123 456', '30', 'tel');
    var fi = inp('Instagram', b.instagram, '@tubox', '100'), fwb = inp('Web', b.web, 'tubox.es', '200');
    var ftk = inp('TikTok', b.tiktok, '@tubox', '200'), ffb = inp('Facebook', b.facebook, 'facebook.com/tubox', '200'), fyt = inp('YouTube', b.youtube, '@tubox', '200');
    var fno = h('textarea', { class: 'i', rows: '4', maxlength: '1500', placeholder: 'Ej.: Trae toalla. Llega 5 minutos antes. Si no vas, bórrate para dejar el sitio.', 'aria-label': 'Normas del box' }); fno.value = b.normas || '';
    var sv = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar' });
    sv.onclick = function () {
      if (fn.value.trim().length < 2) { toast('Pon el nombre del box'); fn.focus(); return; }
      busy(sv, 'Guardando…');
      nbRpc('editar_box', { p_box: b.id, p_nombre: fn.value, p_codigo: fc.value }).then(function () {
        return nbRpc('box_info', { p_box: b.id, p_direccion: fd.value, p_telefono: ft.value, p_whatsapp: fw.value, p_instagram: fi.value, p_web: fwb.value, p_normas: fno.value, p_tiktok: ftk.value, p_facebook: ffb.value, p_youtube: fyt.value });
      }).then(function () { closeModal(); return after(); }).then(function () { toast('Box actualizado ✓'); }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet eb' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Editar box' }),
      h('label', { class: 'f' }, ['Nombre del box', fn]), h('label', { class: 'f' }, ['Código para los alumnos', fc]),
      h('p', { class: 'muted small', text: 'Si cambias el código, el antiguo deja de valer para pedir entrar (los que ya están siguen dentro).' }),
      h('div', { class: 'rk-h eb-h', text: 'Información para tus alumnos' }),
      h('p', { class: 'muted small', text: 'La ven en «Mi box». Lo que dejes vacío no sale.' }),
      h('label', { class: 'f' }, ['Dirección', fd]), h('div', { class: 'eb-2' }, [h('label', { class: 'f' }, ['Teléfono', ft]), h('label', { class: 'f' }, ['WhatsApp', fw])]),
      h('div', { class: 'eb-2' }, [h('label', { class: 'f' }, ['Instagram', fi]), h('label', { class: 'f' }, ['TikTok', ftk])]),
      h('div', { class: 'eb-2' }, [h('label', { class: 'f' }, ['Facebook', ffb]), h('label', { class: 'f' }, ['YouTube', fyt])]),
      h('label', { class: 'f' }, ['Web', fwb]),
      h('p', { class: 'muted small', text: 'En las redes vale el nombre (@tubox) o el enlace entero.' }),
      h('label', { class: 'f' }, ['Normas del box', fno]),
      h('div', { class: 'bar', style: 'margin-top:12px' }, [sv, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }
  /* ---------- Tarifas del box: cada box crea las suyas y el coach asigna una a cada alumno con su fecha de pago ---------- */
  var TF_DL = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function addMonth(s) { var y = +s.slice(0, 4), m = +s.slice(5, 7) + 1, d = +s.slice(8, 10); if (m > 12) { m = 1; y++; } var last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return y + '-' + p2(m) + '-' + p2(Math.min(d, last)); }
  function dDiff(a, b) { return Math.round((dParse(b) - dParse(a)) / 864e5); }
  // parte proporcional de una cuota al mes entre dos fechas: meses enteros + los días que sobran (según los días de ese mes)
  function tfProp(precio, desde, hasta) {
    if (precio == null || !desde || !hasta || hasta <= desde) return null;
    var m = 0, cur = desde;
    while (addMonth(cur) <= hasta && m < 36) { cur = addMonth(cur); m++; }
    var d = dDiff(cur, hasta), dm = dDiff(cur, addMonth(cur));
    return { m: m, d: d, dm: dm, imp: Math.round(Number(precio) * (m + d / dm) * 100) / 100 };
  }
  function tfPropTxt(p) { return (p.m ? plural(p.m, 'mes', 'meses') : '') + (p.m && p.d ? ' y ' : '') + (p.d ? plural(p.d, 'día', 'días') : ''); }
  function tfNum(v) { return v == null ? '' : String(v).replace('.', ','); }
  function tfEur(n) { var v = Number(n); return n == null || n === '' || isNaN(v) ? '' : (Math.round(v * 100) % 100 ? v.toFixed(2).replace('.', ',') : String(Math.round(v))) + ' €'; }
  function tfDias(t) {
    var d = (t.dias || []).slice().sort(); if (!d.length || d.length === 7) return 'Todos los días';
    var k = d.join(','); if (k === '6,7') return 'Sábados y domingos'; if (k === '1,2,3,4,5') return 'De lunes a viernes';
    return d.map(function (x) { return TF_DL[x - 1]; }).join(', ');
  }
  function tfHoras(t) { var f = t.franjas || []; return f.length ? f.map(function (x) { return x.desde + '–' + x.hasta; }).join(' y ') : 'A cualquier hora'; }
  function tfLim(t) {
    if (tfBono(t)) return (t.clases === 1 ? 'Una clase (día suelto)' : 'Bono de ' + t.clases + ' clases') + (t.caduca ? ', para usar en ' + plural(t.caduca, 'día', 'días') : '');
    return t.limite ? plural(t.limite, 'clase', 'clases') + ' por ' + (t.periodo === 'mes' ? 'mes' : 'semana') : 'Clases sin límite';
  }
  // bonos y días suelto: un número de clases que se paga de una vez (no hay cuota al mes)
  function tfBono(t) { return !!t && t.tipo === 'bono'; }
  function tfPrecio(t) { return t.precio == null ? '' : tfEur(t.precio) + (tfBono(t) ? '' : '/mes'); }
  // ¿está caducado el bono? (la fecha es el último día en que se puede usar)
  function tfCad(f, d) { return !!f && String(f).slice(0, 10) < (d || todayStr()); }
  function tfSedes(t) {  // «Solo Centro» si la tarifa vale en algunas sedes; vacío si vale en todas
    var l = (t && t.sedes || []).map(sedeById).filter(Boolean);
    return sedesOn() && l.length && l.length < BX.sedes.length ? 'Solo ' + l.map(function (x) { return x.nombre; }).join(' y ') : '';
  }
  function tfResumen(t) { return [tfSedes(t), tfDias(t), tfHoras(t), tfLim(t)].filter(Boolean).join(' · '); }
  // la tarifa del alumno (undefined: sin cargar; null: no tiene)
  function tfMine() { return BX.tf && BX.cur && BX.tf.k === BX.cur.id + '|' + todayStr() ? BX.tf.v : undefined; }
  function tfLoad(force) {
    if (!BX.cur || !boxIn() || boxCoach()) return Promise.resolve();
    var k = BX.cur.id + '|' + todayStr();
    if (!force && BX.tf && BX.tf.k === k) return Promise.resolve();
    if (BX.tfBusy) return BX.tfBusy;
    BX.tfBusy = nbRpc('mi_tarifa', { p_box: BX.cur.id }).then(function (v) { BX.tfBusy = null; BX.tf = { k: k, v: v && v.id ? v : null }; }, function () { BX.tfBusy = null; BX.tf = { k: k, v: null }; });
    return BX.tfBusy;
  }
  function tfNeed() { if (tfMine() === undefined && boxIn() && !boxCoach()) tfLoad().then(function () { rerender(true); }); }
  // ¿Por qué no puede reservar esta clase? ('' si puede)
  function tfBlock(c, d) {
    var t = tfMine(); if (!t || boxCoach()) return '';
    if (t.matricula_pend) return 'Matrícula sin pagar';
    if (tfBono(t)) {
      if (tfCad(t.bono_hasta) || tfCad(t.bono_hasta, d)) return 'Bono caducado';
      if (!(t.saldo > 0)) return 'Bono gastado';
    }
    if (t.estado === 'bloqueado') return 'Cuota sin pagar';
    if (sedesOn() && t.sedes && t.sedes.length && c.sede_id && sedeById(c.sede_id) && t.sedes.indexOf(c.sede_id) < 0) return 'Otra sede';
    if (t.dias && t.dias.length && t.dias.indexOf(wd(d) + 1) < 0) return 'No entra en tu tarifa';
    var f = t.franjas || [], hi = hhmm(c.inicio);
    if (f.length && !f.some(function (x) { return hi >= x.desde && hi < x.hasta; })) return 'Fuera de tu horario';
    if (tfBono(t)) return '';
    if (t.limite && t.periodo === 'mes' && d.slice(0, 7) === todayStr().slice(0, 7) && t.mes >= t.limite) return 'Ya tienes tus ' + t.limite + ' clases del mes';
    if (t.limite && t.periodo !== 'mes') {
      var m = monday(d), n = 0;
      for (var i = 0; i < 7; i++) (function (x) { classesOf(x).forEach(function (cc) { if (rsMine(cc, x)) n++; }); })(addDays(m, i));
      if (n >= t.limite) return 'Ya tienes tus ' + t.limite + ' clases de la semana';
    }
    return '';
  }
  function tfNoBtn(why, cls) {
    return h('button', { class: cls + ' tf-no', type: 'button', text: why, onclick: function () {
      var t = tfMine() || {};
      toast(why === 'Matrícula sin pagar' ? 'Tienes la matrícula del box sin pagar' + (t.matricula != null ? ' (' + tfEur(t.matricula) + ')' : '') + '. Págala en tu box y, cuando tu coach la marque, podrás reservar.' : why === 'Bono gastado' ? 'Ya has usado todas las clases de tu bono. Paga otro en tu box y, cuando tu coach lo cargue, podrás reservar.' : why === 'Bono caducado' ? 'Tu bono ' + (tfCad(t.bono_hasta) ? 'caducó' : 'caduca') + ' el ' + fmtDate(String(t.bono_hasta).slice(0, 10)) + '. Paga otro en tu box y, cuando tu coach lo cargue, podrás reservar.' : why === 'Cuota sin pagar' ? 'Tienes la cuota sin pagar. Paga en tu box y, cuando tu coach lo marque, podrás reservar.' : why === 'Otra sede' ? 'Tu tarifa «' + (t.nombre || '') + '» es solo para ' + tfSedes(t).replace(/^Solo /, '') + '.' : 'Tu tarifa «' + (t.nombre || '') + '» no incluye esta clase: ' + tfResumen(t).toLowerCase() + '.');
    } });
  }
  // aviso de pago para el alumno
  function tfGo() { openPerfil('tarifa'); }
  function tfBanner() {
    var t = tfMine();
    if (t && t.matricula_pend) return h('button', { type: 'button', class: 'tf-ban bad', onclick: tfGo }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.card }), h('div', { class: 'grow' }, [
      h('b', { text: 'Tienes la matrícula pendiente' }),
      h('span', { text: 'Para reservar, paga la matrícula del box' + (t.matricula != null ? ' (' + tfEur(t.matricula) + ')' : '') + '. Cuando tu coach la marque, podrás reservar.' }), h('span', { class: 'tf-more', text: 'Ver mi tarifa ›' })])]);
    if (tfBono(t)) {
      var bc = tfCad(t.bono_hasta), bs = t.saldo > 0 ? t.saldo : 0;
      if (!bc && bs > 1) return null;
      return h('button', { type: 'button', class: 'tf-ban ' + (bc || !bs ? 'bad' : 'warn'), onclick: tfGo }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.card }), h('div', { class: 'grow' }, [
        h('b', { text: bc ? 'Tu bono ha caducado' : !bs ? 'Se te ha acabado el bono' : 'Te queda 1 clase del bono' }),
        h('span', { text: bc || !bs ? 'Paga otro en tu box y, cuando tu coach lo cargue, podrás volver a reservar.' : 'Cuando la uses, paga otro en tu box para seguir reservando.' }), h('span', { class: 'tf-more', text: 'Ver mi tarifa ›' })])]);
    }
    if (!t || !t.vence || t.estado === 'al_dia') return null;
    if (t.estado === 'pendiente') return h('button', { type: 'button', class: 'tf-ban warn', onclick: tfGo }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.card }), h('div', { class: 'grow' }, [h('b', { text: 'Tienes que pagar tu cuota' }),
      h('span', { text: 'Venció el ' + fmtDate(t.vence) + '. Tienes hasta el ' + fmtDate(addDays(t.vence, 6)) + ' para pagar; después no podrás reservar. Paga en tu box: cuando tu coach lo marque, se quita este aviso.' }), h('span', { class: 'tf-more', text: 'Ver mi tarifa ›' })])]);
    return h('button', { type: 'button', class: 'tf-ban bad', onclick: tfGo }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.card }), h('div', { class: 'grow' }, [h('b', { text: 'No puedes reservar' }),
      h('span', { text: 'Tu cuota está sin pagar desde el ' + fmtDate(t.vence) + '. Paga en tu box y, cuando tu coach lo marque, podrás volver a reservar.' }), h('span', { class: 'tf-more', text: 'Ver mi tarifa ›' })])]);
  }
  // «Mi tarifa» en el perfil del alumno
  function tfCard() {
    var t = tfMine(); if (!t) return null;
    var c = h('div', { class: 'card mb-c tf-mine pf-tarifa', id: 'mi-tarifa' }, [h('div', { class: 'mb-h' }, [h('span', { class: 'an-ic', 'aria-hidden': 'true', html: ICON.card }), h('h3', { class: 'bx-h3', text: 'Mi tarifa' })])]);
    c.appendChild(h('div', { class: 'tf-mh' }, [h('b', { text: t.nombre }), t.precio != null ? h('span', { class: 'tf-pr', text: tfPrecio(t) }) : null]));
    if (BX.cur) c.appendChild(h('p', { class: 'muted small', style: 'margin:2px 0 0', text: BX.cur.nombre }));
    c.appendChild(h('p', { class: 'muted small', style: 'margin:4px 0 0', text: tfResumen(t) }));
    if (t.matricula_pend) c.appendChild(h('p', { class: 'small tf-pay bloqueado', style: 'margin:8px 0 0', text: 'Matrícula pendiente' + (t.matricula != null ? ' (' + tfEur(t.matricula) + ')' : '') + ': no puedes reservar hasta pagarla' }));
    if (tfBono(t)) {
      var bs = t.saldo > 0 ? t.saldo : 0, bc = tfCad(t.bono_hasta);
      c.appendChild(h('p', { class: 'small tf-pay ' + (bc || !bs ? 'bloqueado' : bs === 1 ? 'pendiente' : 'al_dia'), style: 'margin:8px 0 0', text: bc ? 'Tu bono caducó el ' + fmtDate(String(t.bono_hasta).slice(0, 10)) + ': no puedes reservar' : !bs ? 'Has usado todas las clases del bono: no puedes reservar' : 'Te ' + (bs === 1 ? 'queda 1 clase' : 'quedan ' + bs + ' clases') + (t.bono_hasta ? ', hasta el ' + fmtDate(String(t.bono_hasta).slice(0, 10)) : '') }));
      c.appendChild(h('p', { class: 'muted small', style: 'margin:4px 0 0', text: 'Cada reserva gasta una clase (también si vienes sin reservar y el coach te apunta al pasar lista). Si te borras a tiempo, la clase vuelve a tu bono.' }));
      return c;
    }
    if (t.limite) { var n = t.periodo === 'mes' ? t.mes : t.semana; c.appendChild(h('p', { class: 'small', style: 'margin:8px 0 0', text: (t.periodo === 'mes' ? 'Este mes' : 'Esta semana') + ': ' + n + ' de ' + t.limite + ' clases reservadas' })); }
    if (t.vence) c.appendChild(h('p', { class: 'small tf-pay ' + t.estado, style: 'margin:8px 0 0', text: t.estado === 'al_dia' ? 'Próximo pago: ' + fmtDate(t.vence) : t.estado === 'pendiente' ? 'Pago pendiente: venció el ' + fmtDate(t.vence) : 'Sin pagar desde el ' + fmtDate(t.vence) + ': no puedes reservar' }));
    return c;
  }
  // ---- coach ----
  function tfsLoad(force) {
    var id = BX.cur && BX.cur.id; if (!id) return Promise.resolve();
    if (!force && BX.tfs && BX.tfs.k === id) return Promise.resolve();
    return Promise.all([nbSelect('tarifas', 'select=*&box_id=eq.' + id + '&order=orden,creado'), nbRpc('tarifas_alumnos', { p_box: id }),
      nbRpc('pagos_antiguos', { p_box: id }).catch(function () { return []; })]).then(function (r) {
      BX.tfs = { k: id, t: r[0] || [], a: r[1] || [], o: r[2] || [] };
    }, function (e) { BX.tfs = { k: id, t: [], a: [], o: [], err: nbMsg(e) }; });
  }
  function tfStTxt(a, t) {
    if (a.estado === 'sin_tarifa') return 'Sin tarifa: reserva todo';
    if (tfBono(t)) {
      var cd = a.caduca ? String(a.caduca).slice(0, 10) : '';
      if (tfCad(cd)) return 'Bono caducado el ' + fmtDate(cd) + ': no puede reservar';
      if (!(a.saldo > 0)) return a.ultimo_pago ? 'Bono gastado: no puede reservar' : 'Sin cargar: pulsa «Cargar bono» cuando pague';
      return 'Le ' + (a.saldo === 1 ? 'queda 1 clase' : 'quedan ' + a.saldo + ' clases') + (cd ? ' · hasta el ' + fmtDate(cd) : '');
    }
    if (!a.vence) return 'Sin control de pagos';
    if (a.estado === 'al_dia') return 'Al día · paga el ' + fmtDate(a.vence);
    if (a.estado === 'pendiente') { var q = 7 - dDiff(a.vence, todayStr()); return 'Pendiente · venció el ' + fmtDate(a.vence) + ' · ' + (q === 1 ? 'mañana' : 'en ' + q + ' días') + ' no podrá reservar'; }
    return 'Bloqueado · sin pagar desde el ' + fmtDate(a.vence);
  }
  function viewBoxTarifas(wrap) {
    var D = BX.tfs && BX.tfs.k === BX.cur.id ? BX.tfs : null;
    if (!D) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); tfsLoad().then(function () { rerender(false); }); return; }
    if (D.err) wrap.appendChild(h('p', { class: 'muted small', text: D.err }));
    var c1 = h('div', { class: 'card tf-c' }, [h('div', { class: 'tf-hd' }, [h('h3', { class: 'bx-h3', text: 'Tarifas del box' }), h('button', { class: 'btn sm pri', type: 'button', text: '+ Nueva tarifa', onclick: function () { tfEdit(null); } })])]);
    if (!D.t.length) c1.appendChild(h('p', { class: 'muted small', style: 'margin:6px 0 0', text: 'Crea las tarifas de tu box: cuotas al mes con lo que incluyen (días, horario y número de clases) y bonos de clases o días sueltos. Luego asigna una a cada alumno. Quien no tenga tarifa puede reservar todo, como siempre.' }));
    D.t.forEach(function (t) {
      var n = D.a.filter(function (a) { return a.tarifa_id === t.id; }).length;
      c1.appendChild(h('button', { class: 'tf-it', type: 'button', 'aria-label': 'Editar la tarifa ' + t.nombre, onclick: function () { tfEdit(t); } }, [
        h('div', { class: 'grow' }, [h('b', { text: t.nombre }), h('span', { class: 'muted small', text: tfResumen(t) }), h('span', { class: 'muted small', text: plural(n, 'alumno', 'alumnos') })]),
        t.precio != null ? h('b', { class: 'tf-pr', text: tfPrecio(t) }) : null]));
    });
    var mp = BX.cur.matricula;
    c1.appendChild(h('button', { class: 'tf-it tf-mat', type: 'button', 'aria-label': 'Matrícula del box', onclick: tfMatEdit }, [
      h('div', { class: 'grow' }, [h('b', { text: 'Matrícula' }), h('span', { class: 'muted small', text: mp != null ? 'Se paga al entrar y otra vez si pasan más de un mes sin pagar' : 'Sin matrícula. Pulsa para ponerla.' })]),
      mp != null ? h('b', { class: 'tf-pr', text: tfEur(mp) }) : null]));
    wrap.appendChild(c1);
    // alumnos y pagos
    var A = D.a, cnt = { al_dia: 0, pendiente: 0, bloqueado: 0, sin_tarifa: 0 };
    A.forEach(function (a) { cnt[a.estado] = (cnt[a.estado] || 0) + 1; });
    var nMat = A.filter(function (a) { return a.matricula; }).length;
    var f = BX.tfF || 'todos';
    var c2 = h('div', { class: 'card tf-c' }, [h('h3', { class: 'bx-h3', text: 'Alumnos y pagos' })]);
    if (!A.length) { c2.appendChild(h('p', { class: 'muted small', text: 'Todavía no hay alumnos en el box.' })); wrap.appendChild(c2); tfAntiguos(wrap, D); return; }
    c2.appendChild(h('div', { class: 'tf-sum' }, [
      h('span', { class: 'tf-st al_dia', text: cnt.al_dia + ' al día' }), h('span', { class: 'tf-st pendiente', text: plural(cnt.pendiente, 'pendiente', 'pendientes') }),
      h('span', { class: 'tf-st bloqueado', text: plural(cnt.bloqueado, 'bloqueado', 'bloqueados') }), h('span', { class: 'tf-st sin_tarifa', text: cnt.sin_tarifa + ' sin tarifa' }), nMat ? h('span', { class: 'tf-st bloqueado', text: nMat + ' sin matrícula' }) : null]));
    var tq = h('input', { class: 'i tf-q', type: 'search', placeholder: 'Buscar alumno por nombre', 'aria-label': 'Buscar alumno por nombre', autocomplete: 'off', value: BX.tfQ || '' });
    c2.appendChild(tq);
    c2.appendChild(h('div', { class: 'seg seg-w tf-f', role: 'group', 'aria-label': 'Filtrar alumnos' }, [['todos', 'Todos'], ['pagar', 'Sin pagar'], ['sin', 'Sin tarifa']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': f === o[0] ? 'true' : 'false', text: o[1], onclick: function () { BX.tfF = o[0]; render(); } });
    })));
    // filtro por tarifa: ver solo a los alumnos de una tarifa (no sale con «Sin tarifa»)
    var ft = BX.tfT && D.t.some(function (x) { return x.id === BX.tfT; }) ? BX.tfT : '';
    if (f === 'sin') ft = '';
    if (D.t.length && f !== 'sin') {
      var nT = function (id) { return A.filter(function (a) { return a.tarifa_id === id; }).length; };
      var st = h('select', { class: 'i tf-ft', 'aria-label': 'Ver los alumnos de una tarifa', onchange: function (ev) { BX.tfT = ev.target.value; render(); } },
        [h('option', { value: '', text: 'Todas las tarifas' })].concat(D.t.map(function (x) { return h('option', { value: x.id, text: x.nombre + ' (' + nT(x.id) + ')' }); })));
      st.value = ft;
      c2.appendChild(h('label', { class: 'tf-ftl' }, [h('span', { class: 'small', text: 'Tarifa' }), st]));
    }
    var L = A.filter(function (a) { return (f === 'todos' || (f === 'pagar' ? a.estado === 'pendiente' || a.estado === 'bloqueado' || a.matricula : a.estado === 'sin_tarifa')) && (!ft || a.tarifa_id === ft); });
    if (ft) {
      var tSel = D.t.filter(function (x) { return x.id === ft; })[0], tot = L.length;
      var debe = L.filter(function (a) { return a.estado === 'pendiente' || a.estado === 'bloqueado' || a.matricula; }).length;
      c2.appendChild(h('p', { class: 'small tf-ftr', text: plural(tot, 'alumno', 'alumnos') + (f === 'pagar' ? ' sin pagar' : (debe ? ' · ' + debe + ' sin pagar' : '')) + (!tfBono(tSel) && tSel.precio != null && f !== 'pagar' ? ' · ' + tfEur(tSel.precio * tot) + ' al mes' : '') }));
    }
    if (!L.length) c2.appendChild(h('p', { class: 'muted small', style: 'margin:10px 0 0', text: ft ? (f === 'pagar' ? 'Nadie de esta tarifa tiene pagos pendientes.' : 'Nadie tiene esta tarifa todavía.') : f === 'pagar' ? 'Nadie tiene pagos pendientes.' : 'Todos tienen tarifa.' }));
    L.forEach(function (a) {
      var t = D.t.filter(function (x) { return x.id === a.tarifa_id; })[0];
      c2.appendChild(h('div', { class: 'tf-row', 'data-n': norm(a.nombre) }, [
        memAvatar(a.user_id, 'xs'),
        h('div', { class: 'grow' }, [h('b', { text: a.nombre }), h('span', { class: 'small', text: t ? t.nombre + (t.precio != null ? ' · ' + tfPrecio(t) : '') : '' }), h('span', { class: 'tf-st ' + a.estado, text: tfStTxt(a, t) }), a.matricula ? h('span', { class: 'tf-st bloqueado', text: 'Matrícula sin pagar: no puede reservar' }) : null]),
        h('div', { class: 'tf-acts' }, [
          h('button', { class: 'btn sm', type: 'button', text: 'Tarifa', 'aria-label': 'Tarifa de ' + a.nombre, onclick: function () { tfAsignar(a, D); } }),
          a.matricula ? h('button', { class: 'btn sm pri', type: 'button', text: 'Matrícula', 'aria-label': 'Marcar la matrícula de ' + a.nombre + ' como pagada', onclick: function () { tfMatPagar(a); } }) : null,
          tfBono(t) ? h('button', { class: 'btn sm' + (a.estado === 'al_dia' ? '' : ' pri'), type: 'button', text: 'Cargar bono', 'aria-label': 'Cargar bono a ' + a.nombre, onclick: function () { tfCargar(a, t); } }) :
          t && a.vence ? h('button', { class: 'btn sm' + (a.estado === 'al_dia' ? '' : ' pri'), type: 'button', text: 'Pagado', 'aria-label': 'Marcar pago de ' + a.nombre, onclick: function () { tfPagar(a, t); } }) : null,
          a.ultimo_pago ? h('button', { class: 'btn sm ghost', type: 'button', text: 'Historial', 'aria-label': 'Historial de pagos de ' + a.nombre, onclick: function () { tfHist(a, false); } }) : null])
      ]));
    });
    var none = h('p', { class: 'muted small', style: 'margin:10px 0 0', hidden: true });
    c2.appendChild(none);
    c2.appendChild(h('p', { class: 'muted small', style: 'margin:12px 0 0', text: 'Cuando vence la cuota, el alumno ve un aviso y tiene 7 días para pagar. Si no, no puede reservar hasta que marques el pago. Con un bono, cada reserva gasta una clase (y también venir sin reservar, si lo añades al pasar lista); cuando se acaba, no puede reservar hasta que le cargues otro.' + (BX.cur.matricula != null ? ' La matrícula se paga al entrar y otra vez si pasa más de un mes sin pagar; mientras la deba, no puede reservar.' : '') }));
    wrap.appendChild(c2);
    var cO = tfAntiguos(wrap, D);
    // busca en los alumnos y en los antiguos alumnos a la vez, sin recargar la pantalla
    function tfBuscar() {
      var q = norm(tq.value); BX.tfQ = tq.value;
      var vis = 0, visO = 0;
      Array.prototype.forEach.call(c2.querySelectorAll('.tf-row'), function (r) { r.hidden = !!q && r.dataset.n.indexOf(q) < 0; if (!r.hidden) vis++; });
      if (cO) { Array.prototype.forEach.call(cO.querySelectorAll('.tf-row'), function (r) { r.hidden = !!q && r.dataset.n.indexOf(q) < 0; if (!r.hidden) visO++; }); cO.hidden = !!q && !visO; }
      none.hidden = !(q && L.length && !vis);
      none.textContent = visO ? 'Nadie con ese nombre en el box. Mira en «Antiguos alumnos».' : 'Nadie con ese nombre.';
    }
    tq.oninput = tfBuscar;
    if (tq.value) tfBuscar();
  }
  // fecha de un pago, con el año: «12 mar 2027»
  function tfDia(ts) { try { return new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  // alumnos que se fueron del box: sus pagos se guardan
  function tfAntiguos(wrap, D) {
    var O = D.o || []; if (!O.length) return;
    var c = h('div', { class: 'card tf-c' }, [h('h3', { class: 'bx-h3', text: 'Antiguos alumnos' }),
      h('p', { class: 'muted small', style: 'margin:4px 0 0', text: 'Ya no están en el box, pero sus pagos se guardan por si vuelven o los necesitas para tus cuentas.' })]);
    O.forEach(function (o) {
      c.appendChild(h('div', { class: 'tf-row', 'data-n': norm(o.nombre) }, [
        avatarEl(null, o.nombre, 'xs'),
        h('div', { class: 'grow' }, [h('b', { text: o.nombre }), h('span', { class: 'muted small', text: plural(o.pagos, 'pago', 'pagos') + (o.total != null ? ' · ' + tfEur(o.total) + ' en total' : '') + (o.ultimo_pago ? ' · último pago: ' + tfDia(o.ultimo_pago) : '') })]),
        h('div', { class: 'tf-acts' }, [h('button', { class: 'btn sm', type: 'button', text: 'Historial', 'aria-label': 'Historial de pagos de ' + o.nombre, onclick: function () { tfHist(o, true); } })])
      ]));
    });
    wrap.appendChild(c);
    return c;
  }
  // historial de pagos de un alumno (o de un antiguo alumno, que se puede borrar)
  function tfHist(a, antiguo) {
    var list = h('div', { class: 'tf-hist' }, [h('p', { class: 'muted small', text: 'Cargando…' })]);
    var del = antiguo ? h('button', { class: 'btn danger', type: 'button', text: 'Borrar historial', onclick: function () {
      ask({ title: 'Borrar historial', text: 'Se borrarán todos los pagos de ' + a.nombre + ' en el box. No se puede deshacer.', ok: 'Borrar', danger: true }).then(function (ok) {
        if (ok) nbRpc('pagos_borrar_antiguo', { p_box: BX.cur.id, p_user: a.user_id }).then(function () { return tfAfter('Historial de ' + a.nombre + ' borrado'); }, function (e) { toast(nbMsg(e)); });
      });
    } }) : null;
    openModal(h('div', { class: 'sheet eb' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Pagos de ' + a.nombre }),
      antiguo ? h('p', { class: 'muted small', text: 'Ya no está en el box. Si vuelve, recupera su historial.' }) : null,
      list,
      h('div', { class: 'bar', style: 'margin-top:12px' }, [del, h('button', { class: 'btn ghost grow', type: 'button', text: 'Cerrar', onclick: function () { closeModal(); } })])
    ]));
    nbRpc('pagos_historial', { p_box: BX.cur.id, p_user: a.user_id }).then(function (r) {
      list.textContent = '';
      r = r || [];
      if (!r.length) { list.appendChild(h('p', { class: 'muted small', text: 'No hay pagos guardados.' })); return; }
      var tot = 0, hay = false;
      r.forEach(function (p) {
        if (p.importe != null) { tot += Number(p.importe); hay = true; }
        list.appendChild(h('div', { class: 'tf-hrow' }, [
          h('div', { class: 'grow' }, [h('b', { text: tfDia(p.creado) }), h('span', { class: 'muted small', text: p.matricula ? 'Matrícula' : p.clases ? (p.clases === 1 ? 'Día suelto' : 'Bono de ' + p.clases + ' clases') : 'Pagado hasta el ' + fmtDate(p.hasta) })]),
          h('b', { class: 'tf-pr', text: p.importe != null ? tfEur(p.importe) : '—' })]));
      });
      list.appendChild(h('p', { class: 'small', style: 'margin:10px 0 0', text: plural(r.length, 'pago', 'pagos') + (hay ? ' · ' + tfEur(tot) + ' en total' : '') }));
    }, function (e) { list.textContent = ''; list.appendChild(h('p', { class: 'muted small', text: nbMsg(e) })); });
  }
  function tfAfter(msg) { return tfsLoad(true).then(function () { closeModal(); rerender(false); if (msg) toast(msg); }); }
  function tfEdit(t) {
    var isNew = !t; t = t || { nombre: '', precio: null, dias: null, franjas: [], limite: null, periodo: 'semana', sedes: null, tipo: 'cuota', clases: null, caduca: null };
    var tp = tfBono(t) ? 'bono' : 'cuota';
    var enUso = !isNew && (BX.tfs ? BX.tfs.a : []).some(function (a) { return a.tarifa_id === t.id; });
    var sds = sedesOn() ? (t.sedes && t.sedes.length ? t.sedes.filter(sedeById) : BX.sedes.map(function (x) { return x.id; })) : null;
    var sBox = sds ? h('div', { class: 'tf-days tf-sds', role: 'group', 'aria-label': 'Sedes que incluye' }) : null;
    function paintSedes() {
      if (!sBox) return;
      sBox.textContent = '';
      BX.sedes.forEach(function (x) {
        var on = sds.indexOf(x.id) >= 0;
        sBox.appendChild(h('button', { type: 'button', class: 'tf-d tf-sd' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: function () {
          if (on) sds = sds.filter(function (k) { return k !== x.id; }); else sds.push(x.id);
          paintSedes();
        } }, [sedeDot(x), x.nombre]));
      });
    }
    paintSedes();
    var fn = h('input', { class: 'i', value: t.nombre, maxlength: '40', placeholder: 'Ej.: Solo mañanas', 'aria-label': 'Nombre de la tarifa', autocomplete: 'off' });
    var fp = h('input', { class: 'i', type: 'text', inputmode: 'decimal', value: t.precio != null ? String(t.precio).replace('.', ',') : '', placeholder: 'Ej.: 45', 'aria-label': 'Precio al mes en euros', autocomplete: 'off' });
    var dias = (t.dias && t.dias.length ? t.dias : [1, 2, 3, 4, 5, 6, 7]).slice();
    var dBox = h('div', { class: 'tf-days', role: 'group', 'aria-label': 'Días que incluye' });
    function paintDias() {
      dBox.textContent = '';
      TF_DL.forEach(function (l, i) {
        var on = dias.indexOf(i + 1) >= 0;
        dBox.appendChild(h('button', { type: 'button', class: 'tf-d' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', 'aria-label': DLF[i], text: l, onclick: function () {
          if (on) dias = dias.filter(function (x) { return x !== i + 1; }); else dias.push(i + 1);
          paintDias();
        } }));
      });
    }
    paintDias();
    var fr = (t.franjas || []).map(function (x) { return { desde: x.desde, hasta: x.hasta }; });
    var frBox = h('div', { class: 'tf-frs' });
    function paintFr() {
      frBox.textContent = '';
      if (!fr.length) frBox.appendChild(h('p', { class: 'muted small', style: 'margin:0', text: 'A cualquier hora. Añade una franja para limitarlo (por ejemplo, mañanas de 06:00 a 14:00).' }));
      fr.forEach(function (x, i) {
        var a = h('input', { class: 'i', type: 'time', value: x.desde, 'aria-label': 'Desde', onchange: function (ev) { x.desde = ev.target.value; } });
        var b = h('input', { class: 'i', type: 'time', value: x.hasta, 'aria-label': 'Hasta', onchange: function (ev) { x.hasta = ev.target.value; } });
        frBox.appendChild(h('div', { class: 'tf-fr' }, [h('span', { class: 'small', text: 'De' }), a, h('span', { class: 'small', text: 'a' }), b,
          h('button', { class: 'btn sm ghost', type: 'button', text: 'Quitar', 'aria-label': 'Quitar franja', onclick: function () { fr.splice(i, 1); paintFr(); } })]));
      });
      if (fr.length < 6) frBox.appendChild(h('button', { class: 'btn sm', type: 'button', text: '+ Añadir franja', onclick: function () { fr.push(fr.length ? { desde: '16:00', hasta: '22:00' } : { desde: '06:00', hasta: '14:00' }); paintFr(); } }));
    }
    paintFr();
    var fl = h('input', { class: 'i tf-n', type: 'number', min: '1', max: '99', inputmode: 'numeric', value: t.limite || '', placeholder: '—', 'aria-label': 'Número de clases' });
    var fper = h('select', { class: 'i', 'aria-label': 'Por semana o por mes' }, [h('option', { value: 'semana', text: 'por semana' }), h('option', { value: 'mes', text: 'por mes' })]);
    fper.value = t.periodo === 'mes' ? 'mes' : 'semana';
    // cuota al mes o bono de clases
    var fcl = h('input', { class: 'i tf-n', type: 'number', min: '1', max: '200', inputmode: 'numeric', value: t.clases || '', placeholder: '10', 'aria-label': 'Clases del bono' });
    var fca = h('input', { class: 'i tf-n', type: 'number', min: '1', max: '730', inputmode: 'numeric', value: t.caduca || '', placeholder: '—', 'aria-label': 'Días para usarlo' });
    var pLbl = h('span'), segT = h('div', { class: 'seg seg-w', role: 'group', 'aria-label': 'Tipo de tarifa' });
    var limBox = h('div', null, [h('div', { class: 'rk-h eb-h', text: 'Número de clases' }),
      h('div', { class: 'tf-lim' }, [h('span', { class: 'small', text: 'Máximo' }), fl, h('span', { class: 'small', text: 'clases' }), fper]),
      h('p', { class: 'muted small', text: 'Déjalo vacío para no poner límite. Cuentan las reservas, también las de la lista de espera.' })]);
    var bonoBox = h('div', null, [h('div', { class: 'rk-h eb-h', text: 'Clases del bono' }),
      h('div', { class: 'tf-lim' }, [fcl, h('span', { class: 'small', text: 'clases' })]),
      h('p', { class: 'muted small', text: 'Para un día suelto, pon 1 clase. Cada reserva gasta una; si el alumno se borra a tiempo, la clase vuelve.' }),
      h('div', { class: 'rk-h eb-h', text: 'Caduca' }),
      h('div', { class: 'tf-lim' }, [h('span', { class: 'small', text: 'Para usar en' }), fca, h('span', { class: 'small', text: 'días' })]),
      h('p', { class: 'muted small', text: 'Déjalo vacío si no caduca. Si caduca, las clases que sobren se pierden.' })]);
    function paintTipo() {
      segT.textContent = '';
      [['cuota', 'Cuota al mes'], ['bono', 'Bono de clases']].forEach(function (o) {
        segT.appendChild(h('button', { type: 'button', 'aria-pressed': tp === o[0] ? 'true' : 'false', text: o[1], onclick: function () {
          if (tp === o[0]) return;
          if (enUso) { toast('Esta tarifa ya la tienen alumnos. Para ' + (o[0] === 'bono' ? 'un bono' : 'una cuota') + ', crea una tarifa nueva.'); return; }
          tp = o[0]; paintTipo();
        } }));
      });
      pLbl.textContent = tp === 'bono' ? 'Precio del bono (€)' : 'Precio al mes (€)';
      fp.setAttribute('aria-label', tp === 'bono' ? 'Precio del bono en euros' : 'Precio al mes en euros');
      limBox.hidden = tp === 'bono'; bonoBox.hidden = tp !== 'bono';
      fn.placeholder = tp === 'bono' ? 'Ej.: Bono 10 clases' : 'Ej.: Solo mañanas';
    }
    paintTipo();
    var sv = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar' });
    sv.onclick = function () {
      var nm = fn.value.trim(); if (!nm) { toast('Pon un nombre a la tarifa'); fn.focus(); return; }
      var pt = fp.value.trim().replace(/\s/g, '').replace('€', '').replace(',', '.'), pr = pt === '' ? null : Number(pt);
      if (pr !== null && !(isFinite(pr) && pr >= 0 && pr <= 9999 && /^\d+(\.\d{1,2})?$/.test(pt))) { toast('Escribe un precio válido, por ejemplo 45'); fp.focus(); return; }
      if (!dias.length) { toast('Elige al menos un día'); return; }
      if (sds && !sds.length) { toast('Elige al menos una sede'); return; }
      for (var i = 0; i < fr.length; i++) if (!fr[i].desde || !fr[i].hasta || fr[i].desde >= fr[i].hasta) { toast('Revisa las franjas: la hora de inicio tiene que ser antes que la de fin'); return; }
      var lt = fl.value.trim(), lim = lt === '' ? null : parseInt(lt, 10), ncl = null, nca = null;
      if (tp === 'bono') {
        lim = null; ncl = parseInt(fcl.value.trim(), 10);
        if (!(ncl >= 1 && ncl <= 200)) { toast('Pon cuántas clases tiene el bono (de 1 a 200)'); fcl.focus(); return; }
        var ct = fca.value.trim(); nca = ct === '' ? null : parseInt(ct, 10);
        if (nca !== null && !(nca >= 1 && nca <= 730)) { toast('Los días para usarlo tienen que ser entre 1 y 730'); fca.focus(); return; }
      } else if (lim !== null && !(lim >= 1 && lim <= 99)) { toast('El número de clases tiene que ser entre 1 y 99'); fl.focus(); return; }
      busy(sv, 'Guardando…');
      nbRpc('tarifa_guardar', { p_box: BX.cur.id, p_id: isNew ? null : t.id, p_nombre: nm, p_precio: pr, p_dias: dias.length === 7 ? null : dias.slice().sort(), p_franjas: fr, p_limite: lim, p_periodo: fper.value, p_sedes: sds && sds.length < BX.sedes.length ? sds : null, p_tipo: tp, p_clases: ncl, p_caduca: nca })
        .then(function () { return tfAfter(isNew ? 'Tarifa creada ✓' : 'Tarifa guardada ✓'); }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    var del = isNew ? null : h('button', { class: 'btn danger', type: 'button', text: 'Borrar', onclick: function () {
      var n = (BX.tfs ? BX.tfs.a : []).filter(function (a) { return a.tarifa_id === t.id; }).length;
      ask({ title: 'Borrar tarifa', text: 'Se borrará «' + t.nombre + '».' + (n ? ' ' + plural(n, 'alumno se quedará', 'alumnos se quedarán') + ' sin tarifa y podrán reservar todo.' : ''), ok: 'Borrar', danger: true }).then(function (ok) {
        if (ok) nbRpc('tarifa_borrar', { p_id: t.id }).then(function () { return tfAfter('Tarifa borrada'); }, function (e) { toast(nbMsg(e)); });
      });
    } });
    openModal(h('div', { class: 'sheet eb tf-ed' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: isNew ? 'Nueva tarifa' : 'Editar tarifa' }),
      segT,
      h('label', { class: 'f' }, ['Nombre', fn]),
      h('label', { class: 'f' }, [pLbl, fp]),
      bonoBox,
      sBox ? h('div', { class: 'rk-h eb-h', text: 'Sedes' }) : null, sBox,
      h('div', { class: 'rk-h eb-h', text: 'Días que incluye' }), dBox,
      h('div', { class: 'rk-h eb-h', text: 'Horario' }), frBox,
      limBox,
      h('div', { class: 'bar', style: 'margin-top:12px' }, [sv, del, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }
  function tfAsignar(a, D) {
    if (!D.t.length) { toast('Primero crea una tarifa con «+ Nueva tarifa»'); return; }
    var sel = h('select', { class: 'i', 'aria-label': 'Tarifa' }, [h('option', { value: '', text: 'Sin tarifa (reserva todo)' })].concat(D.t.map(function (t) { return h('option', { value: t.id, text: t.nombre + (t.precio != null ? ' · ' + tfPrecio(t) : '') }); })));
    sel.value = a.tarifa_id || '';
    var dv = a.vence || addMonth(todayStr().slice(0, 8) + '01');  // por defecto, el día 1 del mes que viene
    var fd = h('input', { class: 'i', type: 'date', value: a.tarifa_id ? (a.vence || '') : dv, 'aria-label': 'Próximo pago' });
    // con un bono: no hay fecha de pago; si ya ha pagado, se le carga al guardar
    // si entra a mitad de mes: apuntar ya lo que paga hasta esa fecha (la parte proporcional)
    var ckC = h('input', { type: 'checkbox' });
    var fiC = h('input', { class: 'i', type: 'text', inputmode: 'decimal', placeholder: 'Ej.: 25', 'aria-label': 'Importe en euros', autocomplete: 'off' });
    var fiCTocado = false; fiC.oninput = function () { fiCTocado = true; };
    var propNota = h('p', { class: 'small tf-prop' });
    var pagaBox = h('div', null, [h('label', { class: 'tf-ck' }, [ckC, h('span', { text: 'Ya ha pagado: apuntar el pago hasta esa fecha' })]), h('label', { class: 'f' }, ['Importe (€)', fiC]), propNota]);
    var cuotaBox = h('div', null, [h('label', { class: 'f' }, ['Próximo pago', fd]),
      h('p', { class: 'muted small', text: 'Ese día le sale el aviso de que tiene que pagar y tiene 7 días; después no puede reservar hasta que marques el pago. Déjalo vacío si no quieres llevar los pagos.' }), pagaBox]);
    var ck = h('input', { type: 'checkbox', checked: 'checked' });
    var fi = h('input', { class: 'i', type: 'text', inputmode: 'decimal', placeholder: 'Ej.: 50', 'aria-label': 'Importe en euros', autocomplete: 'off' });
    var bonoNota = h('p', { class: 'muted small' });
    var bonoBox = h('div', null, [h('label', { class: 'tf-ck' }, [ck, h('span', { text: 'Ya lo ha pagado: cargarle el bono ahora' })]), h('label', { class: 'f' }, ['Importe (€)', fi]), bonoNota]);
    function selT() { return D.t.filter(function (x) { return x.id === sel.value; })[0]; }
    function paint() {
      var t = selT(), bn = tfBono(t), mismo = bn && sel.value === a.tarifa_id;
      cuotaBox.hidden = !sel.value || bn; bonoBox.hidden = !bn;
      pagaBox.hidden = !sel.value || bn || sel.value === a.tarifa_id || !fd.value;
      if (!pagaBox.hidden) {
        var pp = t && tfProp(t.precio, todayStr(), fd.value);
        if (!fiCTocado) fiC.value = pp ? tfNum(pp.imp) : t && t.precio != null ? tfNum(t.precio) : '';
        fiC.parentNode.hidden = !ckC.checked;
        propNota.hidden = !ckC.checked || !pp;
        if (pp) propNota.textContent = 'De hoy al ' + fmtDate(fd.value) + ': ' + tfPropTxt(pp) + (pp.m === 1 && !pp.d ? ', la cuota entera' : ' → parte proporcional: ' + tfEur(pp.imp)) + '. Puedes cambiar el importe.';
      }
      if (!bn) return;
      if (mismo) { bonoBox.hidden = true; return; }  // para cargarle otro, «Cargar bono» en la lista
      fi.value = t.precio != null ? String(t.precio).replace('.', ',') : '';
      fi.parentNode.hidden = !ck.checked;
      bonoNota.textContent = ck.checked ? 'Se le cargan ' + plural(t.clases, 'clase', 'clases') + (t.caduca ? ' para usar en ' + plural(t.caduca, 'día', 'días') : '') + ' y se apunta el pago.' : 'No podrá reservar hasta que le cargues el bono con «Cargar bono».';
    }
    sel.onchange = paint; ck.onchange = paint; ckC.onchange = paint; fd.addEventListener('change', paint); fd.addEventListener('input', paint); paint();
    var sv = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar' });
    sv.onclick = function () {
      var t = selT(), cargar = tfBono(t) && sel.value !== a.tarifa_id && ck.checked, im = null;
      if (cargar) {
        var it = fi.value.trim().replace(/\s/g, '').replace('€', '').replace(',', '.'); im = it === '' ? null : Number(it);
        if (im !== null && !(isFinite(im) && im >= 0 && /^\d+(\.\d{1,2})?$/.test(it))) { toast('Escribe un importe válido'); fi.focus(); return; }
      }
      var pagado = !pagaBox.hidden && ckC.checked && !!fd.value, imC = null;
      if (pagado) {
        var itC = fiC.value.trim().replace(/\s/g, '').replace('€', '').replace(',', '.'); imC = itC === '' ? null : Number(itC);
        if (imC !== null && !(isFinite(imC) && imC >= 0 && /^\d+(\.\d{1,2})?$/.test(itC))) { toast('Escribe un importe válido'); fiC.focus(); return; }
      }
      busy(sv, 'Guardando…');
      nbRpc('alumno_tarifa_poner', { p_box: BX.cur.id, p_user: a.user_id, p_tarifa: sel.value || null, p_vence: sel.value && !tfBono(t) && fd.value ? fd.value : null })
        .then(function () { return cargar ? nbRpc('bono_cargar', { p_box: BX.cur.id, p_user: a.user_id, p_importe: im }) : pagado ? nbRpc('pago_marcar', { p_box: BX.cur.id, p_user: a.user_id, p_hasta: fd.value, p_importe: imC }) : null; })
        .then(function () { return tfAfter(sel.value ? 'Tarifa de ' + a.nombre + ' guardada ✓' : a.nombre + ' ya no tiene tarifa'); }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet eb' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Tarifa de ' + a.nombre }),
      h('label', { class: 'f' }, ['Tarifa', sel]),
      cuotaBox, bonoBox,
      BX.cur.matricula != null && !a.tarifa_id ? h('p', { class: 'small tf-matn', text: 'Tendrá que pagar la matrícula (' + tfEur(BX.cur.matricula) + ') antes de reservar. Cuando te la pague, pulsa «Matrícula» en la lista.' }) : null,
      h('div', { class: 'bar', style: 'margin-top:12px' }, [sv, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }
  // el alumno paga un bono (o un día suelto): se le suman sus clases
  function tfCargar(a, t) {
    var fi = h('input', { class: 'i', type: 'text', inputmode: 'decimal', value: t.precio != null ? String(t.precio).replace('.', ',') : '', placeholder: 'Ej.: 50', 'aria-label': 'Importe en euros', autocomplete: 'off' });
    var cd = a.caduca ? String(a.caduca).slice(0, 10) : '', cad = tfCad(cd), resto = !cad && a.saldo > 0 ? a.saldo : 0;
    var sv = h('button', { class: 'btn pri grow', type: 'button', text: 'Cargar bono' });
    sv.onclick = function () {
      var it = fi.value.trim().replace(/\s/g, '').replace('€', '').replace(',', '.'), im = it === '' ? null : Number(it);
      if (im !== null && !(isFinite(im) && im >= 0 && /^\d+(\.\d{1,2})?$/.test(it))) { toast('Escribe un importe válido'); fi.focus(); return; }
      busy(sv, 'Guardando…');
      nbRpc('bono_cargar', { p_box: BX.cur.id, p_user: a.user_id, p_importe: im }).then(function (n) { return tfAfter('Bono cargado: a ' + a.nombre + ' le ' + (n === 1 ? 'queda 1 clase' : 'quedan ' + n + ' clases') + ' ✓'); }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet eb' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Cargar bono a ' + a.nombre }),
      h('p', { class: 'muted small', text: t.nombre + ' · ' + tfLim(t) }),
      h('label', { class: 'f' }, ['Importe (€)', fi]),
      h('p', { class: 'muted small', text: 'Se le suman ' + plural(t.clases, 'clase', 'clases') + (resto ? ' a las ' + resto + ' que le quedan' : '') + '.' + (cad ? ' Su bono anterior caducó: las clases que le sobraban se pierden.' : '') + (t.caduca ? ' Tendrá ' + plural(t.caduca, 'día', 'días') + ' para usarlas.' : '') }),
      h('div', { class: 'bar', style: 'margin-top:12px' }, [sv, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }
  // precio de la matrícula del box (vacío: sin matrícula)
  function tfMatEdit() {
    var mp = BX.cur.matricula;
    var fi = h('input', { class: 'i', type: 'text', inputmode: 'decimal', value: mp != null ? String(mp).replace('.', ',') : '', placeholder: 'Ej.: 30', 'aria-label': 'Precio de la matrícula en euros', autocomplete: 'off' });
    function guardar(v, btn) {
      busy(btn, 'Guardando…');
      nbRpc('box_matricula', { p_box: BX.cur.id, p_precio: v }).then(function () { BX.cur.matricula = v; return tfAfter(v == null ? 'Matrícula quitada' : 'Matrícula guardada ✓'); }, function (e) { unbusy(btn); toast(nbMsg(e)); });
    }
    var sv = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar' });
    sv.onclick = function () {
      var it = fi.value.trim().replace(/\s/g, '').replace('€', '').replace(',', '.'), im = Number(it);
      if (it === '' || !(isFinite(im) && im >= 0 && im <= 9999 && /^\d+(\.\d{1,2})?$/.test(it))) { toast('Escribe el precio de la matrícula'); fi.focus(); return; }
      guardar(im, sv);
    };
    var qt = mp != null ? h('button', { class: 'btn ghost', type: 'button', text: 'Quitar matrícula' }) : null;
    if (qt) qt.onclick = function () { guardar(null, qt); };
    openModal(h('div', { class: 'sheet eb' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Matrícula del box' }),
      h('label', { class: 'f' }, ['Precio (€)', fi]),
      h('p', { class: 'muted small', text: 'La paga cada alumno con tarifa al entrar, y otra vez si pasa más de un mes sin pagar (desde que se le acabó la cuota o el bono). Mientras la deba, no puede reservar. Cuando te la pague, pulsa «Matrícula» al lado de su nombre.' }),
      mp == null ? h('p', { class: 'muted small', text: 'Los alumnos que ya tienen tarifa no tendrán que pagarla ahora.' }) : null,
      h('div', { class: 'bar', style: 'margin-top:12px' }, [sv, qt, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }
  // el alumno ha pagado la matrícula
  function tfMatPagar(a) {
    var mp = BX.cur.matricula;
    var fi = h('input', { class: 'i', type: 'text', inputmode: 'decimal', value: mp != null ? String(mp).replace('.', ',') : '', placeholder: 'Ej.: 30', 'aria-label': 'Importe en euros', autocomplete: 'off' });
    var sv = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar pago' });
    sv.onclick = function () {
      var it = fi.value.trim().replace(/\s/g, '').replace('€', '').replace(',', '.'), im = it === '' ? null : Number(it);
      if (im !== null && !(isFinite(im) && im >= 0 && /^\d+(\.\d{1,2})?$/.test(it))) { toast('Escribe un importe válido'); fi.focus(); return; }
      busy(sv, 'Guardando…');
      nbRpc('matricula_pagar', { p_box: BX.cur.id, p_user: a.user_id, p_importe: im }).then(function () { return tfAfter('Matrícula de ' + a.nombre + ' pagada ✓'); }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet eb' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Matrícula de ' + a.nombre }),
      h('label', { class: 'f' }, ['Importe (€)', fi]),
      h('p', { class: 'muted small', text: 'Se apunta en su historial de pagos y ya puede reservar (si tiene la cuota o el bono al día).' }),
      h('div', { class: 'bar', style: 'margin-top:12px' }, [sv, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }
  function tfPagar(a, t) {
    var fi = h('input', { class: 'i', type: 'text', inputmode: 'decimal', value: t.precio != null ? String(t.precio).replace('.', ',') : '', placeholder: 'Ej.: 45', 'aria-label': 'Importe en euros', autocomplete: 'off' });
    var fd = h('input', { class: 'i', type: 'date', value: addMonth(a.vence || todayStr()), 'aria-label': 'Próximo pago' });
    // si no es justo un mes (o son varios), se propone lo que toca pagar
    var desde = a.vence || todayStr(), propBox = h('div', { class: 'tf-prop tf-propb', hidden: true });
    function propPaint() {
      var pp = tfProp(t.precio, desde, fd.value);
      propBox.textContent = '';
      propBox.hidden = !pp || (pp.m === 1 && !pp.d);
      if (propBox.hidden) return;
      propBox.appendChild(h('span', { class: 'small', text: 'Del ' + fmtDate(desde) + ' al ' + fmtDate(fd.value) + ': ' + tfPropTxt(pp) + ' → ' + tfEur(pp.imp) }));
      propBox.appendChild(h('button', { class: 'btn sm', type: 'button', text: 'Usar ' + tfEur(pp.imp), onclick: function () { fi.value = tfNum(pp.imp); toast('Importe: ' + tfEur(pp.imp)); } }));
    }
    fd.addEventListener('change', propPaint); fd.addEventListener('input', propPaint); propPaint();
    var sv = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar pago' });
    sv.onclick = function () {
      var it = fi.value.trim().replace(/\s/g, '').replace('€', '').replace(',', '.'), im = it === '' ? null : Number(it);
      if (im !== null && !(isFinite(im) && im >= 0 && /^\d+(\.\d{1,2})?$/.test(it))) { toast('Escribe un importe válido'); fi.focus(); return; }
      if (!fd.value) { toast('Elige la fecha del próximo pago'); fd.focus(); return; }
      busy(sv, 'Guardando…');
      nbRpc('pago_marcar', { p_box: BX.cur.id, p_user: a.user_id, p_hasta: fd.value, p_importe: im }).then(function () { return tfAfter('Pago de ' + a.nombre + ' guardado ✓'); }, function (e) { unbusy(sv); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet eb' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Pago de ' + a.nombre }),
      h('p', { class: 'muted small', text: t.nombre + (a.vence ? ' · le tocaba pagar el ' + fmtDate(a.vence) : '') }),
      h('label', { class: 'f' }, ['Importe (€)', fi]),
      h('label', { class: 'f' }, ['Próximo pago', fd]),
      propBox,
      h('p', { class: 'muted small', text: 'Hasta esa fecha queda al día. Si estaba bloqueado, ya puede volver a reservar. Si cambias la fecha, te calcula la parte proporcional.' }),
      h('div', { class: 'bar', style: 'margin-top:12px' }, [sv, h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: function () { closeModal(); } })])
    ]));
  }

  /* ---------- «Mi box» del alumno: anuncios, asistencia, información del box ---------- */
  function mbLoad(force) {
    var id = BX.cur && BX.cur.id, uid = nbUser().id, k = id + '|' + uid + '|' + todayStr();
    if (!id || (!force && BX.mb && BX.mb.k === k) || BX.mbBusy) return;
    BX.mbBusy = true;
    var today = todayStr(), from = addDays(monday(today), -7 * 11);
    Promise.all([
      nbSelect('anuncios', 'select=id,box_id,titulo,texto,hasta,publicado,creado,tam&box_id=eq.' + id + '&estado=eq.publicado&hasta=gte.' + today + '&order=publicado.desc&limit=20').catch(function () { return []; }),
      nbRpc('progreso', { p_box: id, p_user: uid }).then(function (p) { return (p && p.asist || []).map(function (a) { return { fecha: a.fecha, ok: true }; }); }, function () { return null; })
    ]).then(function (r) { BX.mbBusy = false; BX.mb = { k: k, an: r[0], rs: r[1] }; if (S.view === 'box') rerender(false); }, function () { BX.mbBusy = false; });
  }
  function mbStats(rs) {
    var today = todayStr(), now = Date.now(), byId = {};
    (BX.hor || []).forEach(function (c) { byId[c.id] = c; });
    var done = (rs || []).filter(function (r) { var c = byId[r.clase_id]; return r.ok || r.fecha < today || (r.fecha === today && c && now >= rsTime(r.fecha, c.inicio)); });
    var mes = done.filter(function (r) { return r.fecha.slice(0, 7) === today.slice(0, 7); }).length, wk = {};
    done.forEach(function (r) { var m = monday(r.fecha); wk[m] = (wk[m] || 0) + 1; });
    var w = monday(today), racha = 0;
    if (!wk[w]) w = addDays(w, -7);
    while (wk[w]) { racha++; w = addDays(w, -7); }
    var last = []; for (var i = 7; i >= 0; i--) { var m0 = addDays(monday(today), -7 * i); last.push({ m: m0, n: wk[m0] || 0 }); }
    return { mes: mes, racha: racha, last: last };
  }
  function myBoxEl(wrap) {
    var b = BX.cur; mbLoad();
    var mb = BX.mb && BX.mb.k && BX.mb.k.indexOf(b.id + '|') === 0 ? BX.mb : null;
    myIndEl(wrap);
    // anuncios
    var an = h('div', { class: 'card mb-c' }, [h('div', { class: 'mb-h' }, [h('span', { class: 'an-ic', 'aria-hidden': 'true', html: ICON.mega }), h('h3', { class: 'bx-h3', text: 'Anuncios' })])]);
    if (!mb) an.appendChild(h('p', { class: 'muted', text: 'Cargando…' }));
    else if (!mb.an.length) an.appendChild(h('p', { class: 'muted', style: 'margin:4px 0 0', text: 'Ahora mismo no hay anuncios. Los anteriores están en la campanita.' }));
    else mb.an.forEach(function (a) {
      an.appendChild(h('button', { class: 'mb-an', type: 'button', onclick: function () { anPopup([a], 0, true); } }, [h('b', { class: 'an-tt tam-' + anTam(a), text: a.titulo }), h('span', { text: a.texto }), h('i', { text: 'Publicado ' + anAgo(a.publicado || a.creado) + ' · hasta el ' + anFecha(a.hasta) })]));
    });
    wrap.appendChild(an);
    wrap.appendChild(rkCard());
    // asistencia
    var as = h('div', { class: 'card mb-c' }, [h('div', { class: 'mb-h' }, [h('span', { class: 'an-ic', 'aria-hidden': 'true', html: ICON.cal }), h('h3', { class: 'bx-h3', text: 'Tu asistencia' })])]);
    if (!mb) as.appendChild(h('p', { class: 'muted', text: 'Cargando…' }));
    else if (!mb.rs) as.appendChild(h('p', { class: 'muted', text: 'No se ha podido cargar.' }));
    else {
      var st = mbStats(mb.rs), mx = Math.max.apply(null, st.last.map(function (x) { return x.n; }).concat([3]));
      as.appendChild(h('div', { class: 'mb-nums' }, [
        h('div', null, [h('b', { text: String(st.mes) }), h('span', { text: st.mes === 1 ? 'clase este mes' : 'clases este mes' })]),
        h('div', null, [h('b', { text: String(st.racha) }), h('span', { text: st.racha === 1 ? 'semana seguida viniendo' : 'semanas seguidas viniendo' })])]));
      as.appendChild(h('div', { class: 'mb-wk', role: 'img', 'aria-label': 'Clases en las últimas 8 semanas: ' + st.last.map(function (x) { return x.n; }).join(', ') }, st.last.map(function (x, i) {
        return h('div', { class: 'mb-wc' + (i === st.last.length - 1 ? ' now' : '') }, [h('i', { text: x.n ? String(x.n) : '' }), h('span', { class: 'mb-wb' }, h('span', { style: 'height:' + Math.round(x.n / mx * 100) + '%' })), h('em', { text: i === st.last.length - 1 ? 'Esta' : dayNum(x.m) + ' ' + MN[monIdx(x.m)].slice(0, 3) })]);
      })));
      as.appendChild(h('p', { class: 'muted small', style: 'margin:8px 0 0', text: 'Cuenta las clases a las que has venido. Si el coach no pasa lista, cuenta tu reserva.' }));
      as.appendChild(h('button', { class: 'btn sm', type: 'button', style: 'margin-top:10px', text: 'Ver mi progreso ›', onclick: function () { progOpen(nbUser().id); } }));
    }
    wrap.appendChild(as);
    // información del box
    var inf = h('div', { class: 'card mb-c mb-inf' }, [
      h('div', { class: 'mb-id' }, [boxLogoEl(b, 'md', b.color1), h('div', null, [h('b', { text: b.nombre }), h('span', { class: 'muted small', text: plural(boxMembers().length, 'miembro', 'miembros') })])]),
      h('div', { class: 'mb-h' }, [h('span', { class: 'an-ic', 'aria-hidden': 'true', html: ICON.box }), h('h3', { class: 'bx-h3', text: 'Información' })])]);
    var sdl = sedesOn() ? BX.sedes : [];
    if (sdl.length) sdl.forEach(function (x) {
      inf.appendChild(h(x.direccion ? 'a' : 'div', { class: 'mb-dir mb-sede', href: x.direccion ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(x.direccion) : null, target: x.direccion ? '_blank' : null, rel: x.direccion ? 'noopener' : null }, [sedeDot(x),
        h('span', { class: 'mb-sd' }, [h('b', { text: x.nombre }), x.direccion ? h('span', { text: x.direccion }) : null]), x.direccion ? h('span', { class: 'bx-ban-go', 'aria-hidden': 'true', text: '›' }) : null]));
    });
    else if (b.direccion) inf.appendChild(h('a', { class: 'mb-dir', href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.direccion), target: '_blank', rel: 'noopener' }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.pin }), h('span', { text: b.direccion }), h('span', { class: 'bx-ban-go', text: '›' })]));
    // contacto: llamar y WhatsApp, grandes; redes: cada una con su color, para reconocerlas de un vistazo
    var cto = [], reds = [];
    if (b.telefono) cto.push(['tel:' + b.telefono.replace(/[^\d+]/g, ''), ICON.phone, 'Llamar', 'tel']);
    if (b.whatsapp) { var wn = b.whatsapp.replace(/\D/g, ''); if (wn.length === 9) wn = '34' + wn; cto.push(['https://wa.me/' + wn, ICON.chat, 'WhatsApp', 'wa']); }
    if (b.instagram) { var ig = b.instagram.trim(); reds.push([/^https?:\/\//i.test(ig) ? ig : 'https://instagram.com/' + ig.replace(/^@/, '').replace(/[^A-Za-z0-9._]/g, ''), ICON.cam, 'Instagram', 'ig']); }
    if (b.tiktok) reds.push([redUrl(b.tiktok, 'https://www.tiktok.com/@'), ICON.tiktok, 'TikTok', 'tt']);
    if (b.facebook) reds.push([redUrl(b.facebook, 'https://www.facebook.com/'), ICON.facebook, 'Facebook', 'fb']);
    if (b.youtube) reds.push([redUrl(b.youtube, 'https://www.youtube.com/@'), ICON.youtube, 'YouTube', 'yt']);
    if (b.web) { var wb = b.web.trim(); reds.push([/^https?:\/\//i.test(wb) ? wb : 'https://' + wb, ICON.globe, 'Web', 'web']); }
    if (cto.length) inf.appendChild(h('div', { class: 'mb-cto' }, cto.map(function (l) {
      return h('a', { class: 'mb-ct mb-' + l[3], href: l[0], target: l[3] === 'tel' ? null : '_blank', rel: 'noopener' }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: l[1] }), l[2]]);
    })));
    if (reds.length) inf.appendChild(h('div', { class: 'mb-reds' }, [h('div', { class: 'rk-h', text: 'Síguenos' }), h('div', { class: 'mb-rg' }, reds.map(function (l) {
      return h('a', { class: 'mb-rd', href: l[0], target: '_blank', rel: 'noopener', 'aria-label': l[2] + ' de ' + b.nombre }, [h('span', { class: 'mb-ri mb-' + l[3], 'aria-hidden': 'true', html: l[1] }), h('span', { class: 'mb-rn', text: l[2] })]);
    }))]));
    if (b.normas) inf.appendChild(h('div', { class: 'mb-nor' }, [h('div', { class: 'rk-h', text: 'Normas del box' }), h('p', { text: b.normas })]));
    inf.appendChild(h('div', { class: 'mb-nor' }, [h('div', { class: 'rk-h', text: 'Reservas' }), h('p', { text: 'Las reservas de cada semana se abren el domingo anterior a las 20:00. ' + (rsCancelH() ? 'Puedes borrarte hasta ' + plural(rsCancelH(), 'hora', 'horas') + ' antes de la clase.' : 'Puedes borrarte hasta que empiece la clase.') + ' Si una clase está llena, te apuntas a la lista de espera y entras solo si alguien se borra.' })]));
    wrap.appendChild(inf);
  }
  /* ---------- Borradores de entrenos: los ven y siguen todos los coaches del box (los alumnos nunca) ---------- */
  // tipo 'box' (entreno del box sin publicar o cambios a uno publicado: mismo id), 'individual' (sin enviar) y 'ajuste' (cambios a la copia de un alumno)
  function drK() { return BX.cur && nbOn() ? BX.cur.id + '|' + nbUser().id : ''; }
  function drList() { var k = drK(); return k && BX.dr && BX.dr.k === k ? BX.dr.list : null; }
  function drRow(r) {
    return { id: r.id, tipo: r.tipo, fecha: r.fecha || null, individual_id: r.individual_id || null, autor: r.autor || null, editor: r.editor || null, actualizado: r.actualizado, creado: r.creado,
      s: normSes(r.id, Object.assign({}, r.sesion || {}, { fecha: r.fecha || todayStr() })) };
  }
  function drLoad(force) {
    var k = drK();
    if (!k || !boxCoach()) return Promise.resolve();
    if (BX.drBusy) return BX.drBusy;
    if (!force && BX.dr && BX.dr.k === k) return Promise.resolve();
    BX.drBusy = nbSelect('borradores', 'select=*&box_id=eq.' + BX.cur.id + '&order=actualizado.desc&limit=200').then(function (r) {
      BX.drBusy = null; if (drK() === k) BX.dr = { k: k, list: (r || []).map(drRow) };
    }, function () { BX.drBusy = null; if (drK() === k && !(BX.dr && BX.dr.k === k)) BX.dr = { k: k, list: [], err: true }; });
    return BX.drBusy;
  }
  function drGet(id) { return (drList() || []).filter(function (x) { return x.id === id; })[0] || null; }
  function drPut(x) { var l = drList(); if (l) BX.dr.list = [x].concat(l.filter(function (y) { return y.id !== x.id; })); }
  function drDrop(id) { var l = drList(); if (l) BX.dr.list = l.filter(function (y) { return y.id !== id; }); }
  function drBoxDay(d) { return (drList() || []).filter(function (x) { return x.tipo === 'box' && x.fecha === d && !BX.pub[x.id]; }); }
  // Abre el editor en modo borrador: o = { kind: 'box' | 'ind' | 'aj', id, pub, pubBy, indId, alumno }
  function bxOpen(o, ses) {
    var s = JSON.parse(JSON.stringify(ses)); s._bx = true; s.id = o.id;
    if (S.bxT) { clearTimeout(S.bxT); S.bxT = 0; }
    S.bxEd = o;
    openEditor(s, !o.pub && !drGet(o.id));
  }
  // Cambiar un entreno ya publicado: sigue sus cambios en borrador si los hay; si no, empieza desde lo que ven los alumnos
  function bxEditWod(id, fallback) {
    drLoad().then(function () {
      var dr = drGet(id);
      if (dr) return { s: dr.s };
      return nbSelect('wods', 'select=*&box_id=eq.' + BX.cur.id + '&id=eq.' + qv(id)).then(function (r) {
        var w = r && r[0]; return w ? { s: normSes(id, Object.assign({}, w.sesion || {}, { fecha: w.fecha })), by: w.editor || null } : null;
      });
    }).then(function (x) {
      if (!x) { delete BX.pub[id]; openEditor(JSON.parse(JSON.stringify(fallback)), false); return; }
      bxOpen({ kind: 'box', id: id, pub: true, pubBy: x.by || null }, x.s);
    }, function (e) { toast(nbMsg(e)); });
  }
  function drOpen(x) {
    if (x.tipo === 'box') { bxOpen({ kind: 'box', id: x.id, pub: !!BX.pub[x.id] }, x.s); return; }
    if (x.tipo === 'individual') { bxOpen({ kind: 'ind', id: x.id }, x.s); return; }
    indLoad().then(function () {
      var iv = (indMine() || []).filter(function (y) { return y.id === x.individual_id; })[0];
      bxOpen({ kind: 'aj', id: x.id, indId: x.individual_id, alumno: iv ? iv.alumno : null }, x.s);
    });
  }
  // Guarda el borrador (mientras se escribe, en orden)
  function bxSave() {
    var e = S.bxEd, s = S.editing;
    if (!e || !s || !BX.cur) return Promise.reject(new Error('sin_borrador'));
    if (S.bxT) { clearTimeout(S.bxT); S.bxT = 0; }
    var tipo = e.kind === 'box' ? 'box' : e.kind === 'ind' ? 'individual' : 'ajuste', ses = indSes(s), me = nbUser().id, fecha = s.fecha;
    e.q = (e.q || Promise.resolve()).catch(function () {}).then(function () {
      return nbRpc('borrador_guardar', { p_box: BX.cur.id, p_id: e.id, p_tipo: tipo, p_fecha: tipo === 'box' ? fecha : null, p_sesion: ses, p_individual: tipo === 'ajuste' ? e.indId : null });
    }).then(function (t) {
      var old = drGet(e.id);
      drPut({ id: e.id, tipo: tipo, fecha: tipo === 'box' ? fecha : null, individual_id: tipo === 'ajuste' ? e.indId : null, autor: old ? old.autor : me, editor: me,
        actualizado: t || new Date().toISOString(), creado: old ? old.creado : new Date().toISOString(), s: normSes(e.id, Object.assign({}, ses, { fecha: fecha })) });
      if (S.bxEd === e) setStatus('Borrador guardado');
    }, function (err) { if (S.bxEd === e) setStatus('No se pudo guardar'); toast(indMsg(err)); throw err; });
    return e.q;
  }
  function bxSaveExit() {
    var e = S.bxEd; if (!e) return;
    setStatus('Guardando borrador…');
    bxSave().then(function () {
      toast('Borrador guardado ✓ ' + (e.kind === 'box' ? 'Lo tienes en Box › Día' : e.kind === 'ind' ? 'Lo tienes en Box › Individuales' : memName(e.alumno) + ' sigue viendo el de antes'));
      if (S.bxEd === e) backFromEditor();
    }, function () {});
  }
  function bxDiscard() {
    var e = S.bxEd; if (!e) return;
    var cambios = e.pub || e.kind === 'aj';
    if (!drGet(e.id) && !S.touched) { backFromEditor(); return; }
    ask({ title: cambios ? 'Descartar cambios' : 'Descartar borrador', ok: 'Descartar', danger: true,
      text: e.pub ? 'Se borrarán los cambios sin publicar, para todos los coaches. Los alumnos seguirán viendo el entreno publicado.' : e.kind === 'aj' ? 'Se borrarán los cambios sin guardar. ' + memName(e.alumno) + ' seguirá viendo el de antes.' : 'Se borrará este borrador para todos los coaches. No se puede deshacer.' }).then(function (ok) {
      if (!ok) return;
      if (S.bxT) { clearTimeout(S.bxT); S.bxT = 0; }
      (e.q || Promise.resolve()).catch(function () {}).then(function () { return nbRpc('borrador_borrar', { p_box: BX.cur.id, p_id: e.id }); }).then(function () {
        drDrop(e.id); toast(cambios ? 'Cambios descartados' : 'Borrador descartado'); if (S.bxEd === e) backFromEditor();
      }, function (err) { toast(nbMsg(err)); });
    });
  }
  // Publicar (box), guardar cambios (copia de un alumno) o enviar (individual nuevo)
  function bxPublish() {
    var e = S.bxEd, s = S.editing; if (!e || !s) return;
    var btn = $('#savebtn');
    ejAvisarSes(s, 'box', BX.cur && BX.cur.id);
    if (e.kind === 'ind') {
      bxSave().then(function () {
        var c = JSON.parse(JSON.stringify(s)); delete c._bx;
        indSend(c, function () { nbRpc('borrador_borrar', { p_box: BX.cur.id, p_id: e.id }).catch(function () {}); drDrop(e.id); if (S.bxEd === e) backFromEditor(); });
      }, function () {});
      return;
    }
    if (btn) busy(btn, e.kind === 'aj' ? 'Guardando…' : 'Publicando…');
    var oldDate = BX.pub[e.id];
    bxSave().then(function () { return nbRpc('borrador_publicar', { p_box: BX.cur.id, p_id: e.id }); }).then(function () {
      drDrop(e.id);
      if (e.kind === 'aj') {
        var x = (indMine() || []).filter(function (y) { return y.id === e.indId; })[0];
        if (x) x.s = normSes('in:' + x.id, Object.assign({}, indSes(s), { fecha: x.fecha || todayStr() }));
        toast('Cambios guardados ✓ ' + memName(e.alumno) + ' ya lo ve así');
      } else {
        // también en el diario de quien lo publica (así le sale en Hoy y lo puede proyectar)
        var own = findSes(e.id), c = JSON.parse(JSON.stringify(s)); delete c._bx;
        c.id = e.id; c.creado = own ? own.creado : Date.now(); c.mod = Date.now(); flushSave(c).catch(function () {});
        BX.pub[e.id] = s.fecha; if (oldDate) delete BX.wods[oldDate]; delete BX.wods[s.fecha]; BX.weeks = {};
        toast(e.pub ? 'Cambios publicados ✓ Los alumnos ya lo ven así' : 'Publicado en ' + BX.cur.nombre + ' ✓');
      }
      backFromEditor();
      if (e.kind === 'box' && BX.date) boxLoadDay(BX.date, true).then(function () { rerender(true); }, function () {});
    }, function (err) { if (btn) unbusy(btn); toast(indMsg(err)); });
  }
  // Si otro coach publicó cambios, la copia del diario de quien lo tenía se pone al día (lo que se proyecta y sale en su Hoy)
  function wodSig(s) { var c = serialize(JSON.parse(JSON.stringify(s))); return JSON.stringify([c.fecha, c.disc, c.horas, c.titulo || '', c.notas || '', c.bloques.map(function (b) { return Object.assign({}, b, { res: '' }); })]); }
  function wodSyncDiary(list) {
    (list || []).forEach(function (w) {
      var own = findSes(w.id), t = w.act ? Date.parse(w.act) : 0;
      if (!own || !t || t <= (own.mod || 0) + 1000 || wodSig(own) === wodSig(w.s)) return;
      var c = JSON.parse(JSON.stringify(w.s)); c.id = w.id; c.creado = own.creado; c.mod = t; queueSave(c);
    });
  }
  // Lista de borradores (Box › Día: todos; Individuales: los individuales)
  function drCard(wrap, only) {
    var l = drList();
    if (!l) { if (!BX.drBusy && boxCoach()) drLoad().then(function () { rerender(false); }, function () {}); return; }
    var items = l.filter(function (x) { return only === 'ind' ? x.tipo !== 'box' : true; }).sort(function (a, b) {
      var fa = a.tipo === 'box' ? a.fecha : '9999-99-99', fb = b.tipo === 'box' ? b.fecha : '9999-99-99';
      return fa < fb ? -1 : fa > fb ? 1 : (a.actualizado < b.actualizado ? 1 : -1);
    });
    if (!items.length) return;
    var card = h('div', { class: 'card dr-card' }, [h('div', { class: 'dr-h' }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.diario }), h('b', { text: 'Borradores (' + items.length + ')' }),
      h('span', { class: 'muted small', text: only === 'ind' ? 'Sin enviar o sin guardar' : 'Los alumnos no los ven' })])]);
    items.slice(0, BX.drMore ? 200 : 5).forEach(function (x) {
      var what;
      if (x.tipo === 'box') { var hr = (x.s.horas[0] || '').slice(0, 5); what = (BX.pub[x.id] ? 'Cambios sin publicar · ' : 'Sin publicar · ') + dayLabel(x.fecha) + (hr ? ' · ' + hr : ''); }
      else if (x.tipo === 'individual') what = 'Individual · sin enviar';
      else { var iv = (indMine() || []).filter(function (y) { return y.id === x.individual_id; })[0]; what = 'Ajuste para ' + (iv ? memName(iv.alumno) : 'un alumno') + ' · sin guardar'; }
      card.appendChild(h('div', { class: 'dr-r', style: dvar(x.s.disc) }, [h('i', { class: 'dd', 'aria-hidden': 'true' }),
        h('span', { class: 'dr-n' }, [h('b', { text: x.s.titulo || tagOf(x.s) || 'Entreno sin título' }), h('span', { text: what }), h('em', { text: 'Último en editarlo: ' + memName(x.editor) + ' · ' + agoText(x.actualizado) })]),
        h('button', { class: 'btn sm pri', type: 'button', text: 'Seguir', onclick: function () { drOpen(x); } })]));
    });
    if (items.length > 5 && !BX.drMore) card.appendChild(h('button', { class: 'btn sm ghost', type: 'button', style: 'margin-top:8px', text: 'Ver todos (' + items.length + ')', onclick: function () { BX.drMore = true; render(); } }));
    wrap.appendChild(card);
  }
  /* ---------- Entrenos individuales: el coach envía un entreno a uno o varios alumnos (una copia para cada uno; solo la ve ese alumno) ---------- */
  function indK() { return BX.cur && nbOn() ? BX.cur.id + '|' + nbUser().id : ''; }
  function indMine() { var k = indK(); return k && BX.ind && BX.ind.k === k ? BX.ind.list : null; }
  function indRow(r) {
    return { id: r.id, alumno: r.alumno, fecha: r.fecha || null, creado: r.creado, actualizado: r.actualizado, hecho: r.hecho || null, resultado: r.resultado || {},
      s: normSes('in:' + r.id, Object.assign({}, r.sesion || {}, { fecha: r.fecha || todayStr() })) };
  }
  function indLoad(force) {
    var k = indK();
    if (!k || !boxIn()) return Promise.resolve();
    if (BX.indBusy) return BX.indBusy;
    if (!force && BX.ind && BX.ind.k === k) return Promise.resolve();
    var q = 'select=id,alumno,fecha,sesion,creado,actualizado,hecho,resultado&box_id=eq.' + BX.cur.id + (boxCoach() ? '' : '&alumno=eq.' + nbUser().id) + '&order=creado.desc&limit=300';
    BX.indBusy = nbSelect('individuales', q).then(function (r) {
      BX.indBusy = null; if (indK() === k) BX.ind = { k: k, list: (r || []).map(indRow) };
    }, function () { BX.indBusy = null; if (indK() === k && !(BX.ind && BX.ind.k === k)) BX.ind = { k: k, list: [], err: true }; });
    return BX.indBusy;
  }
  // pendientes primero (los de día, por fecha; luego los de «cuando quiera»), después los hechos (el último primero)
  function indSort(l) {
    return l.slice().sort(function (a, b) {
      if (!!a.hecho !== !!b.hecho) return a.hecho ? 1 : -1;
      if (a.hecho) return a.hecho < b.hecho ? 1 : a.hecho > b.hecho ? -1 : 0;
      if (!!a.fecha !== !!b.fecha) return a.fecha ? -1 : 1;
      if (a.fecha && a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
      return a.creado < b.creado ? 1 : -1;
    });
  }
  function indHechoTxt(x) { var l = anLocal(x.hecho); return l.d === todayStr() ? 'hoy' : l.d === addDays(todayStr(), -1) ? 'ayer' : dayNum(l.d) + ' ' + MN[monIdx(l.d)].slice(0, 3); }
  function indLabel(x) {
    if (boxCoach()) return (x.fecha ? dayLabel(x.fecha) : 'Cuando quiera') + ' · ' + (x.hecho ? 'hecho ' + indHechoTxt(x) + ' ✓' : 'pendiente');
    return 'Para ti · ' + (x.fecha ? dayLabel(x.fecha) : 'cuando quieras') + (x.hecho ? ' · hecho ✓' : '');
  }
  function indCard(x) {
    var coach = boxCoach(), w = { id: 'in:' + x.id, fecha: x.fecha || todayStr(), s: x.s }, act = [];
    var adr = coach ? drGet('aj-' + x.id) : null;
    if (coach) {
      act.push(h('button', { class: 'btn' + (adr ? ' pri' : ''), type: 'button', text: adr ? 'Seguir ajuste' : 'Ajustar', onclick: function () { indEdit(x); } }));
      act.push(h('button', { class: 'btn', type: 'button', text: 'Cambiar día', onclick: function () { indDay(x); } }));
      act.push(h('button', { class: 'btn danger', type: 'button', text: 'Borrar', onclick: function () { indDel(x); } }));
    } else if (x.hecho) act.push(h('button', { class: 'btn', type: 'button', text: 'Volver a pendiente', onclick: function (ev) { indHecho(x, false, ev.currentTarget); } }));
    else act.push(h('button', { class: 'btn pri', type: 'button', text: 'Marcar como hecho', onclick: function (ev) { indHecho(x, true, ev.currentTarget); } }));
    var tag = h('div', { class: 'hrs' }, [h('span', { class: 'ind-tag' + (x.hecho ? ' ok' : ''), text: x.hecho ? 'Hecho ✓' : coach ? 'Pendiente' : x.fecha ? dayLabel(x.fecha) : 'Cuando quieras' }), adr ? h('span', { class: 'dr-chip', text: 'Ajuste sin guardar' }) : null]);
    return boxWodCard(w, false, { tag: tag, res: function (b, bi) { return indResEl(x, w, b, bi); }, act: act });
  }
  function indFold(x, key, def) { return foldCard(indCard(x), x.s, key, def, indLabel(x)); }
  function indResEl(x, w, b, bi) {
    var key = w.id + '/' + bi, mine = x.resultado && x.resultado[String(bi)];
    if (boxCoach()) return h('div', { class: 'bx-res' }, [h('p', { class: 'ind-res' + (mine ? '' : ' none') }, mine ? [h('span', { text: 'Su resultado: ' }), h('b', { text: resText(mine) })] : [h('span', { text: 'Todavía no ha apuntado resultado.' })])]);
    var val = BX.draft[key] != null ? BX.draft[key] : (mine ? mine.valor : '');
    var rx = BX.rx[key] != null ? BX.rx[key] : (mine ? mine.rx !== false : true);
    var inp = h('input', { class: 'i', value: val, placeholder: RES_PH[b.tipo] || 'Resultado', maxlength: '40', autocomplete: 'off', 'aria-label': 'Tu resultado', 'data-bx': key, oninput: function () { BX.draft[key] = inp.value; } });
    var segRx = h('button', { type: 'button', 'aria-pressed': rx ? 'true' : 'false', text: 'RX' }), segSc = h('button', { type: 'button', 'aria-pressed': rx ? 'false' : 'true', text: 'Escalado' });
    function setRx(v) { rx = v; BX.rx[key] = v; segRx.setAttribute('aria-pressed', v ? 'true' : 'false'); segSc.setAttribute('aria-pressed', v ? 'false' : 'true'); }
    segRx.onclick = function () { setRx(true); }; segSc.onclick = function () { setRx(false); };
    var save = h('button', { class: 'btn pri sm', type: 'button', text: 'Guardar' });
    save.onclick = function () { indSaveRes(x, bi, inp.value, rx, save, key); };
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') save.click(); });
    return h('div', { class: 'bx-res' }, [h('div', { class: 'bx-form' }, [h('label', { class: 'f' }, [mine ? 'Tu resultado ✓' : 'Tu resultado', inp]), h('div', { class: 'seg', role: 'group', 'aria-label': 'Cómo lo hiciste' }, [segRx, segSc]), save])]);
  }
  function indSaveRes(x, bi, valor, rx, btn, key) {
    valor = String(valor || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    btn.disabled = true; btn.textContent = 'Guardando…';
    nbRpc('individual_resultado', { p_id: x.id, p_bloque: bi, p_valor: valor, p_rx: !!rx }).then(function () {
      delete BX.draft[key]; delete BX.rx[key];
      if (valor) { x.resultado[String(bi)] = { valor: valor, rx: !!rx }; if (!x.hecho) x.hecho = new Date().toISOString(); } else delete x.resultado[String(bi)];
      toast(valor ? 'Resultado guardado ✓ Tu coach ya lo ve' : 'Resultado quitado');
      if (valor && x.s.bloques[bi] && x.s.bloques[bi].tipo === 'rm') { var c2 = JSON.parse(JSON.stringify(x.s)); c2.bloques.forEach(function (b, i) { b.res = i === bi ? valor : ''; }); checkNewRm(c2); }
      render();
    }, function (e) { btn.disabled = false; btn.textContent = 'Guardar'; toast(nbMsg(e)); });
  }
  function indHecho(x, v, btn) {
    if (btn) busy(btn, 'Guardando…');
    nbRpc('individual_hecho', { p_id: x.id, p_hecho: !!v }).then(function () {
      x.hecho = v ? (x.hecho || new Date().toISOString()) : null;
      toast(v ? '¡Hecho! ✓ Tu coach ya lo ve' : 'Vuelve a estar pendiente'); render();
    }, function (e) { if (btn) unbusy(btn); toast(nbMsg(e)); });
  }
  function indMsg(e) { return /fecha_no_valida/.test(String((e && e.message) || '')) ? 'Elige un día de hoy en adelante (como mucho a un año vista).' : nbMsg(e); }
  // «Un día» (con fecha) o «Cuando quiera» (sin día)
  function indWhenEl(fecha) {
    var today = todayStr(), mode = fecha === null ? 'libre' : 'dia', btns = [];
    var date = h('input', { class: 'i', type: 'date', min: today, value: fecha && fecha >= today ? fecha : today, 'aria-label': 'Día del entreno' });
    var dw = h('label', { class: 'f ind-dw' }, ['Día', date]), hint = h('p', { class: 'muted small ind-hint' });
    function paint() {
      btns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.m === mode ? 'true' : 'false'); });
      dw.hidden = mode !== 'dia';
      hint.textContent = mode === 'dia' ? 'Le saldrá en Hoy ese día y en «Mi box».' : 'Le saldrá en Hoy como pendiente hasta que lo marque hecho, y en «Mi box».';
    }
    var seg = h('div', { class: 'seg seg-w', role: 'group', 'aria-label': 'Cuándo lo hace' }, [['dia', 'Un día'], ['libre', 'Cuando quiera']].map(function (o) {
      var b = h('button', { type: 'button', text: o[1], onclick: function () { mode = o[0]; paint(); } }); b.dataset.m = o[0]; btns.push(b); return b;
    }));
    paint();
    return { el: h('div', { class: 'ind-when' }, [seg, dw, hint]), get: function () {
      if (mode === 'libre') return { ok: true, fecha: null };
      if (!date.value || date.value < today) { date.focus(); toast('Elige un día de hoy en adelante'); return { ok: false }; }
      return { ok: true, fecha: date.value };
    } };
  }
  function indSes(s) { var c = serialize(JSON.parse(JSON.stringify(s))); c.bloques = c.bloques.map(function (b) { return Object.assign({}, b, { res: '' }); }); return c; }
  function indSendBtn(s) {
    if (!boxCoach() || String(s.id).indexOf('bx-') === 0 || isIndId(s.id)) return null;
    return h('button', { class: 'btn', type: 'button', onclick: function () { indSend(s); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.send }), 'Enviar a alumnos']);
  }
  function indSend(s, onSent) {
    var al = boxMembers().filter(function (m) { return m.rol === 'alumno'; }).sort(function (a, b) { return memFull(a).localeCompare(memFull(b), 'es'); });
    if (!al.length) { toast('Todavía no hay alumnos en el box.'); return; }
    var sel = {}, when = indWhenEl(s.fecha >= todayStr() ? s.fecha : todayStr());
    var send = h('button', { class: 'btn pri wide', type: 'button', text: 'Elige a quién se lo envías' }); send.disabled = true;
    function count() { return al.filter(function (m) { return sel[m.user_id]; }).length; }
    var allBtn = h('button', { class: 'btn sm ghost', type: 'button', text: 'Elegir todos' });
    function upd() { var n = count(); send.disabled = !n; send.textContent = n ? 'Enviar a ' + plural(n, 'alumno', 'alumnos') : 'Elige a quién se lo envías'; allBtn.textContent = n === al.length ? 'Quitar todos' : 'Elegir todos'; }
    var rows = al.map(function (m) {
      var b = h('button', { class: 'ind-al', type: 'button', 'aria-pressed': 'false' }, [memAvatar(m.user_id, 'sm'), h('span', { class: 'ind-aln', text: memFull(m) }), h('b', { class: 'ind-chk', 'aria-hidden': 'true', text: '✓' })]);
      b.dataset.n = norm(memFull(m));
      b.onclick = function () { sel[m.user_id] = !sel[m.user_id]; b.setAttribute('aria-pressed', sel[m.user_id] ? 'true' : 'false'); upd(); };
      return b;
    });
    allBtn.onclick = function () { var all = count() !== al.length; al.forEach(function (m, i) { sel[m.user_id] = all; rows[i].setAttribute('aria-pressed', all ? 'true' : 'false'); }); upd(); };
    var search = al.length > 8 ? h('input', { class: 'i ind-q', type: 'search', placeholder: 'Buscar alumno', 'aria-label': 'Buscar alumno', autocomplete: 'off' }) : null;
    if (search) search.oninput = function () { var q = norm(search.value); rows.forEach(function (r) { r.hidden = !!q && r.dataset.n.indexOf(q) < 0; }); };
    send.onclick = function () {
      var ids = al.filter(function (m) { return sel[m.user_id]; }).map(function (m) { return m.user_id; }), wv = when.get();
      if (!ids.length || !wv.ok) return;
      busy(send, 'Enviando…');
      nbRpc('individual_enviar', { p_box: BX.cur.id, p_alumnos: ids, p_fecha: wv.fecha, p_sesion: indSes(s) }).then(function (n) {
        closeModal(); toast('Enviado a ' + plural(+n || ids.length, 'alumno', 'alumnos') + ' ✓ Les llega un aviso'); if (onSent) onSent(); return indLoad(true);
      }).then(function () { rerender(true); }, function (e) { unbusy(send); toast(indMsg(e)); });
    };
    openModal(h('div', { class: 'sheet ind-send' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Enviar a alumnos' }),
      h('p', { class: 'muted', style: 'margin:0 0 12px', text: (s.titulo ? '«' + s.titulo + '»' : 'Este entreno') + '. A cada alumno le llega su propia copia: solo la ve él, y luego puedes ajustarla a cada uno.' }),
      h('div', { class: 'ind-sh' }, [h('div', { class: 'rk-h', text: '¿A quién?' }), allBtn]),
      search, h('div', { class: 'ind-als' }, rows),
      h('div', { class: 'rk-h', style: 'margin-top:14px', text: '¿Cuándo?' }), when.el,
      h('div', { style: 'margin-top:14px' }, send)
    ]));
  }
  function indNew() { var s = newSession(todayStr()); s.horas = []; bxOpen({ kind: 'ind', id: 'ind-' + s.id }, s); }
  function indEdit(x) {
    var dr = drGet('aj-' + x.id), s = JSON.parse(JSON.stringify(dr ? dr.s : x.s)); s.fecha = x.fecha || todayStr();
    bxOpen({ kind: 'aj', id: 'aj-' + x.id, indId: x.id, alumno: x.alumno }, s);
  }
  function indDay(x) {
    var when = indWhenEl(x.fecha), ok = h('button', { class: 'btn pri wide', type: 'button', text: 'Guardar' });
    ok.onclick = function () {
      var wv = when.get(); if (!wv.ok) return;
      busy(ok, 'Guardando…');
      nbRpc('individual_dia', { p_id: x.id, p_fecha: wv.fecha }).then(function () {
        x.fecha = wv.fecha; x.s.fecha = wv.fecha || todayStr(); closeModal(); toast(wv.fecha ? 'Ahora es para ' + dayLabel(wv.fecha).toLowerCase() + ' ✓' : 'Ahora es para cuando quiera ✓'); render();
      }, function (e) { unbusy(ok); toast(indMsg(e)); });
    };
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Cambiar día' }),
      h('p', { class: 'muted', style: 'margin:0 0 12px', text: 'Entreno de ' + memName(x.alumno) + (x.s.titulo ? ': «' + x.s.titulo + '»' : '') + '.' }),
      when.el, h('div', { style: 'margin-top:14px' }, ok)
    ]));
  }
  function indDel(x) {
    var conRes = Object.keys(x.resultado || {}).length;
    ask({ title: 'Borrar entreno', text: 'Se borrará el entreno de ' + memName(x.alumno) + (conRes ? ', con su resultado' : '') + '. Dejará de verlo. No se puede deshacer.', ok: 'Borrar', danger: true }).then(function (ok) {
      if (!ok) return;
      nbRpc('individual_borrar', { p_id: x.id }).then(function () {
        var l = indMine(); if (l) BX.ind.list = l.filter(function (y) { return y.id !== x.id; });
        toast('Entreno borrado'); render();
      }, function (e) { toast(nbMsg(e)); });
    });
  }
  // Box › Individuales (coach): lo enviado a cada alumno, si lo ha hecho y su resultado
  function viewBoxInd(wrap) {
    var list = indMine();
    if (!list && !BX.indBusy) indLoad().then(function () { rerender(false); }, function () {});
    wrap.appendChild(h('div', { class: 'card ind-top' }, [
      h('p', { class: 'muted', style: 'margin:0 0 10px', text: 'Entrenos para un alumno en concreto: solo los ve él (y los coaches del box). Aquí ves si lo ha hecho y su resultado.' }),
      h('button', { class: 'btn pri wide', type: 'button', onclick: indNew }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.send }), 'Nuevo entreno individual']),
      h('p', { class: 'muted small', style: 'margin:8px 0 0', text: 'También puedes enviar cualquier entreno de tu diario con el botón «Enviar a alumnos».' })]));
    drCard(wrap, 'ind');
    if (!list) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return; }
    var f = BX.indF || 'pend', nP = list.filter(function (x) { return !x.hecho; }).length, nH = list.length - nP;
    if (list.length) wrap.appendChild(h('div', { class: 'seg seg-w ind-f', role: 'group', 'aria-label': 'Qué entrenos ver' }, [['pend', 'Pendientes (' + nP + ')'], ['hechos', 'Hechos (' + nH + ')'], ['todos', 'Todos']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': f === o[0] ? 'true' : 'false', text: o[1], onclick: function () { BX.indF = o[0]; render(); } });
    })));
    var shown = list.filter(function (x) { return f === 'todos' || (f === 'pend' ? !x.hecho : !!x.hecho); });
    if (!shown.length) {
      wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: !list.length ? 'Todavía no has enviado ningún entreno individual.' : f === 'pend' ? 'No hay entrenos pendientes: tus alumnos lo tienen todo hecho.' : 'Todavía nadie ha hecho ninguno.' })]));
      return;
    }
    var by = {};
    shown.forEach(function (x) { (by[x.alumno] = by[x.alumno] || []).push(x); });
    function nm(u) { var m = memOf(u); return m ? memFull(m) : memName(u); }
    Object.keys(by).sort(function (a, b) { var ma = !!memOf(a), mb = !!memOf(b); return ma !== mb ? (ma ? -1 : 1) : nm(a).localeCompare(nm(b), 'es'); }).forEach(function (u) {
      var all = list.filter(function (x) { return x.alumno === u; }), p = all.filter(function (x) { return !x.hecho; }).length;
      wrap.appendChild(h('div', { class: 'ind-who' }, [memAvatar(u, 'sm'), h('b', { text: nm(u) }), h('span', { class: 'muted small', text: p ? plural(p, 'pendiente', 'pendientes') + (all.length - p ? ' · ' + plural(all.length - p, 'hecho', 'hechos') : '') : plural(all.length, 'hecho', 'hechos') + ' ✓' })]));
      indSort(by[u]).forEach(function (x) { wrap.appendChild(indFold(x, 'c:' + x.id, false)); });
    });
  }
  // Mi box (alumno): «Tus entrenos»
  function myIndEl(wrap) {
    var il = indMine();
    if (!il && BX.cur && boxIn() && !BX.indBusy) indLoad().then(function () { if (S.view === 'box') rerender(false); }, function () {});
    var hd = h('div', { class: 'card mb-c ind-mb' }, [h('div', { class: 'mb-h' }, [h('span', { class: 'an-ic', 'aria-hidden': 'true', html: ICON.send }), h('h3', { class: 'bx-h3', text: 'Tus entrenos' })])]);
    wrap.appendChild(hd);
    if (!il) { hd.appendChild(h('p', { class: 'muted', text: 'Cargando…' })); return; }
    if (!il.length) { hd.appendChild(h('p', { class: 'muted', style: 'margin:4px 0 0', text: 'Cuando tu coach te envíe un entreno solo para ti, te saldrá aquí y en Hoy.' })); return; }
    var pend = indSort(il.filter(function (x) { return !x.hecho; })), hechos = indSort(il.filter(function (x) { return x.hecho; }));
    hd.appendChild(h('p', { class: 'muted', style: 'margin:2px 0 0', text: pend.length ? 'Te ' + (pend.length === 1 ? 'queda 1 entreno pendiente' : 'quedan ' + pend.length + ' entrenos pendientes') + ' de tu coach.' : '¡Lo tienes todo hecho! Cuando te envíe otro, te saldrá aquí.' }));
    pend.forEach(function (x) { wrap.appendChild(indFold(x, 'h:' + x.id, false)); });
    if (hechos.length) {
      wrap.appendChild(h('div', { class: 'rk-h stu-wh', text: 'Hechos · ' + hechos.length }));
      hechos.slice(0, BX.indMore ? 200 : 5).forEach(function (x) { wrap.appendChild(indFold(x, 'h:' + x.id, false)); });
      if (hechos.length > 5 && !BX.indMore) wrap.appendChild(h('button', { class: 'btn sm ghost', type: 'button', text: 'Ver todos los hechos (' + hechos.length + ')', onclick: function () { BX.indMore = true; render(); } }));
    }
  }
  // Abrir un entreno individual (desde la campanita o la notificación del móvil)
  function goInd(id, n) {
    if (!id || !CLOUD || !nbOn()) return;
    if (!BX.loaded || !BX.cur) { if ((n || 0) < 15) setTimeout(function () { goInd(id, (n || 0) + 1); }, 600); return; }
    function go() {
      var x = (indMine() || []).filter(function (y) { return y.id === id; })[0];
      if (!x) { toast('Ese entreno ya no está.'); return; }
      BX.fold = BX.fold || {};
      var key = (boxCoach() ? 'c:' : 'h:') + id;
      BX.fold[key] = true;
      if (boxCoach()) { BX.indF = x.hecho ? 'hechos' : 'pend'; BX.tab = 'ind'; S.view = 'box'; }
      else { BX.date = x.fecha || todayStr(); BX.stripStart = null; BX.tab = 'dia'; S.view = 'hoy'; }
      render();
      setTimeout(function () { var el = document.getElementById('wod-' + key.replace(/[^a-zA-Z0-9-]/g, '_')); if (el) el.scrollIntoView({ block: 'start' }); }, 350);
      if (!boxCoach()) boxLoadDay(BX.date).then(function () { rerender(true); }, function () {});
    }
    indLoad(true).then(go, go);
  }
  /* ---------- Compes: calendario de competiciones (las publica el administrador, las ve todo el mundo) ---------- */
  var CP = { list: null, loading: false, f: 'todas', q: '', pasadas: false, stats: null, nuevas: 0, vistoAntes: null, cart: {}, mes: '', dia: null };
  // vista: lista o mes entero (se acuerda en cada aparato)
  function cpVista() { try { return localStorage.getItem('cf_compes_vista') === 'mes' ? 'mes' : 'lista'; } catch (e) { return 'lista'; } }
  function cpVistaSet(v) { try { localStorage.setItem('cf_compes_vista', v); } catch (e) {} }
  var CP_MOD = [['individual', 'Individual'], ['parejas', 'Parejas'], ['trios', 'Tríos'], ['equipos', 'Equipos']];
  function cpOn() { return !!(CLOUD && nbOn()); }
  function cpKey() { return 'cf_compes_visto_' + nbUser().id; }
  function cpVisto() { try { return localStorage.getItem(cpKey()) || ''; } catch (e) { return ''; } }
  function cpFin(c) { return c.fin || c.inicio; }
  function cpProxima(c) { return cpFin(c) >= todayStr(); }
  function cpEsNueva(c, desde) { return cpProxima(c) && (!desde || Date.parse(c.creado) > Date.parse(desde)); }
  // el número de la pestaña: próximas publicadas desde la última vez que abriste Compes
  function cpCheck() {
    if (!cpOn()) return Promise.resolve();
    return Promise.all([nbSelect('competiciones', 'select=id,inicio,fin,creado&order=inicio.asc&limit=500'), nbSelect('tiendas', 'select=id,creado&limit=500').catch(function () { return []; })]).then(function (rr) {
      var r = rr[0], v = cpVisto(), n = S.view === 'compes' || admMode() ? 0 : (r || []).filter(function (c) { return cpEsNueva(c, v); }).length + (rr[1] || []).filter(function (t) { return !v || Date.parse(t.creado) > Date.parse(v); }).length;
      if (n !== CP.nuevas) { CP.nuevas = n; cpBadge(); }
    }, function () {});
  }
  function cpBadge() {
    var b = document.querySelector('nav.tabs button[data-tab="compes"]'); if (!b) return;
    var el = b.querySelector('.tab-n'), n = CP.nuevas;
    if (!n) { if (el) el.remove(); b.setAttribute('aria-label', 'Tribu'); return; }
    if (!el) { el = h('b', { class: 'tab-n', 'aria-hidden': 'true' }); b.appendChild(el); }
    el.textContent = n > 9 ? '9+' : String(n); b.setAttribute('aria-label', 'Tribu: ' + plural(n, 'novedad', 'novedades'));
  }
  function cpEnter() {
    CP.vistoAntes = cpVisto();
    try { localStorage.setItem(cpKey(), new Date().toISOString()); } catch (e) {}
    CP.nuevas = 0; cpLoad(); tdLoad();
  }
  function cpLoad() {
    if (!cpOn() || CP.loading) return Promise.resolve();
    CP.loading = true;
    return Promise.all([
      nbSelect('competiciones', 'select=id,nombre,inicio,fin,online,lugar,modalidades,enlace,notas,miniatura,creado,actualizado&order=inicio.asc&limit=500'),
      BX.admin ? nbRpc('comp_stats').catch(function () { return null; }) : Promise.resolve(null)
    ]).then(function (r) {
      CP.loading = false; CP.list = r[0] || []; CP.stats = r[1] || (BX.admin ? {} : null);
      if (S.view === 'compes') rerender(false);
    }, function (e) { CP.loading = false; if (!CP.list) CP.list = []; CP.err = nbMsg(e); if (S.view === 'compes') rerender(false); });
  }
  function cpMods(c) { return CP_MOD.filter(function (m) { return (c.modalidades || []).indexOf(m[0]) >= 0; }).map(function (m) { return m[1]; }); }
  function cpCorto(d) { return DL[wd(d)].slice(0, 3) + ' ' + dayNum(d); }
  function cpFechas(c) {
    var a = c.inicio, b = c.fin && c.fin !== c.inicio ? c.fin : null, y = a.slice(0, 4) !== todayStr().slice(0, 4) ? ' ' + a.slice(0, 4) : '';
    if (!b) return cpCorto(a) + ' ' + MN[monIdx(a)].slice(0, 3) + y;
    if (a.slice(0, 7) === b.slice(0, 7)) return cpCorto(a) + ' – ' + cpCorto(b) + ' ' + MN[monIdx(a)].slice(0, 3) + y;
    return cpCorto(a) + ' ' + MN[monIdx(a)].slice(0, 3) + ' – ' + cpCorto(b) + ' ' + MN[monIdx(b)].slice(0, 3) + y;
  }
  function cpFechasLargo(c) {
    var a = c.inicio, b = c.fin && c.fin !== c.inicio ? c.fin : null;
    function dia(d) { return DL[wd(d)] + ' ' + dayNum(d); }
    if (!b) return cap(dia(a) + ' de ' + MN[monIdx(a)] + ' de ' + a.slice(0, 4));
    var sm = a.slice(0, 7) === b.slice(0, 7), dos = addDays(a, 1) === b;
    if (sm) return cap((dos ? dia(a) + ' y ' : 'del ' + dia(a) + ' al ') + dia(b) + ' de ' + MN[monIdx(b)] + ' de ' + b.slice(0, 4));
    return cap((dos ? '' : 'del ') + dia(a) + ' de ' + MN[monIdx(a)] + (a.slice(0, 4) !== b.slice(0, 4) ? ' de ' + a.slice(0, 4) : '') + (dos ? ' y ' : ' al ') + dia(b) + ' de ' + MN[monIdx(b)] + ' de ' + b.slice(0, 4));
  }
  function cpLugar(c) { return c.online ? (c.lugar ? 'Online · ' + c.lugar : 'Online') : c.lugar; }
  function cpStat(st) { return st && +st.personas ? plural(+st.personas, 'persona ha entrado', 'personas han entrado') + ' en el enlace · ' + plural(+st.veces, 'vez', 'veces') : 'Nadie ha entrado aún en el enlace'; }
  function cpHost(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function cpCard(c, admin) {
    var nueva = cpEsNueva(c, CP.vistoAntes);
    var thumb = c.miniatura ? h('img', { class: 'cp-th', src: c.miniatura, alt: '' })
      : h('span', { class: 'cp-dt', 'aria-hidden': 'true' }, [h('b', { text: String(dayNum(c.inicio)) }), h('i', { text: MN[monIdx(c.inicio)].slice(0, 3) })]);
    return h('button', { class: 'cp-c' + (cpProxima(c) ? '' : ' past'), type: 'button', onclick: function () { cpOpen(c); } }, [
      thumb,
      h('span', { class: 'cp-m' }, [
        h('span', { class: 'cp-t' }, [h('b', { text: c.nombre }), nueva ? h('span', { class: 'chip cp-new', text: 'Nueva' }) : null]),
        h('span', { class: 'cp-w', text: cpFechas(c) }),
        h('span', { class: 'cp-l', text: cpLugar(c) }),
        h('span', { class: 'cp-mods' }, cpMods(c).map(function (m) { return h('span', { class: 'chip', text: m }); })),
        admin ? h('span', { class: 'cp-st', text: cpStat(CP.stats && CP.stats[c.id]) }) : null
      ]),
      h('span', { class: 'cp-go', 'aria-hidden': 'true', text: '›' })
    ]);
  }
  function viewCompes() {
    var wrap = h('div', { class: 'bx cp' }), admin = !!BX.admin, sec = cpSec();
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Tribu' }),
      admin ? h('button', { class: 'btn sm pri', type: 'button', text: '+ Añadir', 'aria-label': sec === 'tiendas' ? 'Añadir tienda' : 'Añadir competición', onclick: function () { if (sec === 'tiendas') tdForm(null); else cpForm(null); } }) : null]));
    // apartados: Competiciones y Tiendas (con un punto si hay novedades)
    var nc = (CP.list || []).filter(function (c) { return cpEsNueva(c, CP.vistoAntes); }).length, nt = (TD.list || []).filter(tdNueva).length;
    wrap.appendChild(h('div', { class: 'cp-secs', role: 'tablist', 'aria-label': 'Apartados de Tribu' }, [['compes', 'Competiciones', nc], ['tiendas', 'Tiendas', nt]].map(function (o) {
      return h('button', { class: 'cp-sb', type: 'button', role: 'tab', 'aria-selected': sec === o[0] ? 'true' : 'false', onclick: function () { if (sec !== o[0]) { cpSecSet(o[0]); render(); scrTo(0); } } },
        [o[1], o[2] && sec !== o[0] ? h('b', { class: 'cp-sn', 'aria-label': plural(o[2], 'nueva', 'nuevas'), text: String(o[2]) }) : null]);
    })));
    if (sec === 'tiendas') { if (!CP.list && !CP.loading) cpLoad(); tdView(wrap, admin); return wrap; }
    if (!TD.list && !TD.loading) tdLoad();
    wrap.appendChild(h('p', { class: 'muted small cp-intro', text: admin ? 'Las que publiques aquí las ve todo el mundo. Debajo de cada una ves cuánta gente ha entrado en su enlace.' : 'Competiciones abiertas para apuntarse. Pulsa una para ver el cartel y el enlace de inscripción.' }));
    if (!CP.list) { if (!CP.loading) cpLoad(); wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return wrap; }
    if (!CP.list.length) { wrap.appendChild(h('div', { class: 'empty', text: admin ? 'Todavía no hay ninguna. Pulsa «+ Añadir» para publicar la primera.' : 'Todavía no hay competiciones publicadas. Cuando haya, te saldrán aquí.' })); return wrap; }
    var vista = cpVista();
    wrap.appendChild(h('div', { class: 'seg cp-vista', role: 'group', 'aria-label': 'Cómo verlas' }, [['lista', 'Lista'], ['mes', 'Mes']].map(function (v) {
      return h('button', { type: 'button', 'aria-pressed': vista === v[0] ? 'true' : 'false', text: v[1], onclick: function () { if (vista !== v[0]) { cpVistaSet(v[0]); render(); } } });
    })));
    // filtros
    var fl = [['todas', 'Todas']].concat(CP_MOD).concat([['online', 'Online']]);
    var q = h('input', { class: 'i cp-q', type: 'search', placeholder: 'Buscar por nombre o lugar', 'aria-label': 'Buscar competición', autocomplete: 'off', value: CP.q || '' });
    wrap.appendChild(q);
    wrap.appendChild(h('div', { class: 'cp-fl', role: 'group', 'aria-label': 'Filtrar por modalidad' }, fl.map(function (f) {
      return h('button', { class: 'chip cp-f', type: 'button', 'aria-pressed': CP.f === f[0] ? 'true' : 'false', text: f[1], onclick: function () { CP.f = f[0]; render(); } });
    })));
    var box = h('div', { class: 'cp-list' });
    wrap.appendChild(box);
    function pinta() {
      var t = norm(CP.q || ''), f = CP.f;
      var L = CP.list.filter(function (c) {
        if (f === 'online' && !c.online) return false;
        if (f !== 'todas' && f !== 'online' && (c.modalidades || []).indexOf(f) < 0) return false;
        return !t || norm(c.nombre + ' ' + c.lugar + (c.online ? ' online' : '')).indexOf(t) >= 0;
      });
      if (vista === 'mes') { cpMes(box, L, admin, pinta); return; }
      var prox = L.filter(cpProxima), pas = L.filter(function (c) { return !cpProxima(c); }).reverse();
      box.textContent = '';
      if (!prox.length) box.appendChild(h('div', { class: 'empty', text: L.length || t || f !== 'todas' ? 'Ninguna próxima competición coincide.' : 'No hay próximas competiciones.' }));
      var mes = '';
      prox.forEach(function (c) {
        var m = c.inicio.slice(0, 7);
        if (m !== mes) { mes = m; box.appendChild(h('h3', { class: 'cp-mes', text: cap(MN[monIdx(c.inicio)]) + ' ' + c.inicio.slice(0, 4) })); }
        box.appendChild(cpCard(c, admin));
      });
      if (pas.length) {
        box.appendChild(h('button', { class: 'btn sm ghost cp-pas', type: 'button', 'aria-expanded': CP.pasadas ? 'true' : 'false', text: (CP.pasadas ? 'Ocultar' : 'Ver') + ' competiciones pasadas (' + pas.length + ')', onclick: function () { CP.pasadas = !CP.pasadas; pinta(); } }));
        if (CP.pasadas) pas.forEach(function (c) { box.appendChild(cpCard(c, admin)); });
      }
    }
    q.addEventListener('input', function () { CP.q = q.value; pinta(); });
    pinta();
    return wrap;
  }
  // El mes entero: los días con competición marcados; al tocar uno salen debajo las de ese día
  function cpMes(box, L, admin, repinta) {
    var hoy = todayStr(), k = CP.mes || hoy.slice(0, 7), y = +k.slice(0, 4), mo = +k.slice(5, 7);
    var nd = new Date(Date.UTC(y, mo, 0)).getUTCDate(), first = k + '-01', last = k + '-' + p2(nd), off = wd(first);
    if (CP.dia && CP.dia.slice(0, 7) !== k) CP.dia = null;
    var enMes = L.filter(function (c) { return c.inicio <= last && cpFin(c) >= first; });
    function ir(n) { var mm = mo + n, yy = y; if (mm < 1) { mm = 12; yy--; } if (mm > 12) { mm = 1; yy++; } CP.mes = yy + '-' + p2(mm); CP.dia = null; repinta(); }
    box.textContent = '';
    var nombre = cap(MN[mo - 1]) + ' ' + y;
    box.appendChild(h('div', { class: 'cpm-nav' }, [
      h('button', { class: 'thm', type: 'button', 'aria-label': 'Mes anterior', text: '‹', onclick: function () { ir(-1); } }),
      h('b', { class: 'cpm-t', 'aria-live': 'polite', text: nombre }),
      h('button', { class: 'thm', type: 'button', 'aria-label': 'Mes siguiente', text: '›', onclick: function () { ir(1); } }),
      k !== hoy.slice(0, 7) ? h('button', { class: 'btn sm ghost', type: 'button', text: 'Hoy', onclick: function () { CP.mes = hoy.slice(0, 7); CP.dia = null; repinta(); } }) : null
    ]));
    var grid = h('div', { class: 'mg cpm', role: 'group', 'aria-label': nombre }, ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(function (x) { return h('span', { class: 'mh', 'aria-hidden': 'true', text: x }); }));
    for (var i = 0; i < off; i++) grid.appendChild(h('span', { class: 'mc0' }));
    for (var d = 1; d <= nd; d++) (function (ds) {
      var cs = enMes.filter(function (c) { return c.inicio <= ds && cpFin(c) >= ds; });
      var marks = cs.slice(0, 3).map(function (c) {
        return h('span', { class: 'cpm-e' + (c.inicio === ds ? ' s' : '') + (cpFin(c) === ds ? ' e' : '') }, h('span', { class: 'cpm-en', text: c.nombre }));
      });
      if (cs.length > 3) marks.push(h('span', { class: 'cpm-more', text: '+' + (cs.length - 3) }));
      grid.appendChild(h('button', { class: 'cpm-d' + (cs.length ? ' on' : '') + (ds === hoy ? ' today' : '') + (ds < hoy ? ' past' : '') + (CP.dia === ds ? ' sel' : ''), type: 'button',
        'aria-pressed': CP.dia === ds ? 'true' : 'false',
        'aria-label': longD(ds) + (cs.length ? ': ' + cs.map(function (c) { return c.nombre; }).join(', ') : ', sin competiciones'),
        onclick: function () { CP.dia = CP.dia === ds ? null : ds; repinta(); } }, [h('span', { class: 'cpm-n', text: String(d) }), h('span', { class: 'cpm-es', 'aria-hidden': 'true' }, marks)]));
    })(k + '-' + p2(d));
    box.appendChild(grid);
    var sel = CP.dia ? enMes.filter(function (c) { return c.inicio <= CP.dia && cpFin(c) >= CP.dia; }) : enMes;
    box.appendChild(h('h3', { class: 'cp-mes', text: CP.dia ? cap(longD(CP.dia)) : 'En ' + MN[mo - 1] + ' (' + enMes.length + ')' }));
    if (!sel.length) box.appendChild(h('div', { class: 'empty', text: CP.dia ? 'Ese día no hay competiciones.' : 'No hay competiciones en ' + MN[mo - 1] + '.' }));
    sel.forEach(function (c) { box.appendChild(cpCard(c, admin)); });
    if (CP.dia) box.appendChild(h('button', { class: 'btn sm ghost cp-pas', type: 'button', text: 'Ver todas las de ' + MN[mo - 1], onclick: function () { CP.dia = null; repinta(); } }));
  }
  function cpOpen(c) {
    var admin = !!BX.admin;
    var pic = null;
    if (c.miniatura) {
      var im = h('img', { src: CP.cart[c.id] || c.miniatura, alt: 'Cartel de ' + c.nombre });
      pic = h('button', { class: 'cp-pic', type: 'button', 'aria-label': 'Ver el cartel más grande', onclick: function () { pic.classList.toggle('big'); } }, im);
      if (!CP.cart[c.id]) nbSelect('competiciones_cartel', 'select=img&id=eq.' + c.id).then(function (r) { if (r && r[0] && r[0].img) { CP.cart[c.id] = r[0].img; im.src = r[0].img; } }, function () {});
    }
    var go = h('a', { class: 'btn pri wide cp-link', href: c.enlace, target: '_blank', rel: 'noopener noreferrer' }, ['Ir a la inscripción ', h('span', { 'aria-hidden': 'true', text: '↗' })]);
    go.addEventListener('click', function () { nbRpc('comp_clic', { p_id: c.id }).catch(function () {}); });
    var mods = cpMods(c);
    openModal(h('div', { class: 'sheet cp-sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      pic,
      h('h3', { text: c.nombre }),
      h('div', { class: 'cp-inf' }, [
        h('div', null, [h('span', { class: 'cp-k', text: 'Cuándo' }), h('span', { text: cpFechasLargo(c) })]),
        h('div', null, [h('span', { class: 'cp-k', text: 'Dónde' }), h('span', { text: cpLugar(c) })]),
        h('div', null, [h('span', { class: 'cp-k', text: mods.length === 1 ? 'Modalidad' : 'Modalidades' }), h('span', { class: 'cp-mods' }, mods.map(function (m) { return h('span', { class: 'chip', text: m }); }))])
      ]),
      c.notas ? h('p', { class: 'cp-notas', text: c.notas }) : null,
      cpProxima(c) ? null : h('p', { class: 'muted small', text: 'Esta competición ya ha pasado.' }),
      go,
      h('p', { class: 'muted small cp-host', text: 'Se abre ' + (cpHost(c.enlace) || 'la web de la competición') + ', fuera de Wodia.' }),
      admin ? h('div', { class: 'cp-adm' }, [h('p', { class: 'cp-st', text: cpStat(CP.stats && CP.stats[c.id]) }),
        h('div', { class: 'bar' }, [h('button', { class: 'btn sm', type: 'button', text: 'Editar', onclick: function () { closeModal(); setTimeout(function () { cpForm(c); }, 60); } }),
          h('button', { class: 'btn sm danger', type: 'button', text: 'Borrar', onclick: function () { closeModal(); setTimeout(function () { cpDel(c); }, 60); } })])]) : null
    ]));
  }
  function cpDel(c) {
    ask({ title: 'Borrar competición', text: 'Se borrará «' + c.nombre + '» del calendario para todos, con su cartel y sus números de entradas. No se puede deshacer.', ok: 'Borrar', danger: true }).then(function (ok) {
      if (!ok) return;
      nbRpc('comp_borrar', { p_id: c.id }).then(function () { CP.list = (CP.list || []).filter(function (x) { return x.id !== c.id; }); toast('Competición borrada'); render(); }, function (e) { toast(nbMsg(e)); });
    });
  }
  // Cartel: uno grande (para verlo) y una miniatura para la lista
  function fileToCartel(file) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type || 'image/')) { rej(new Error('no_imagen')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var draw = function (max, lim, q0) {
            for (var m = max; m >= 160; m = Math.round(m * 0.8)) {
              var w = img.naturalWidth, hh = img.naturalHeight, k = Math.min(1, m / Math.max(w, hh));
              var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(hh * k));
              var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
              for (var q = q0; q > 0.35; q -= 0.1) { var d = cv.toDataURL('image/jpeg', q); if (d.length <= lim) return d; }
            }
            throw new Error('comp_cartel');
          };
          var r = { cartel: draw(1400, 640000, 0.85), mini: draw(300, 36000, 0.78) };
          URL.revokeObjectURL(url); res(r);
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('no_imagen')); };
      img.src = url;
    });
  }
  // Administrador: publicar o cambiar una competición
  function cpForm(c) {
    var nueva = !c; c = c || { nombre: '', inicio: '', fin: '', online: false, lugar: '', modalidades: [], enlace: '', notas: '', miniatura: null };
    var st = { mods: (c.modalidades || []).slice(), online: !!c.online, cart: null, mini: c.miniatura || null, cambia: false };
    var nom = h('input', { class: 'i', type: 'text', maxlength: '120', placeholder: 'Ej.: Madrid Throwdown 2027', 'aria-label': 'Nombre de la competición', value: c.nombre });
    var ini = h('input', { class: 'i', type: 'date', 'aria-label': 'Primer día', value: c.inicio || '' });
    var fin = h('input', { class: 'i', type: 'date', 'aria-label': 'Último día (si dura más de un día)', value: c.fin || '' });
    var onl = h('button', { class: 'chip cp-f', type: 'button', 'aria-pressed': st.online ? 'true' : 'false', text: 'Es online' });
    var lug = h('input', { class: 'i', type: 'text', maxlength: '120', placeholder: 'Ciudad, provincia', 'aria-label': 'Lugar', value: c.lugar || '' });
    var lugLab = h('span', { class: 'cp-fk', text: st.online ? 'Lugar (opcional)' : 'Lugar' });
    onl.onclick = function () { st.online = !st.online; onl.setAttribute('aria-pressed', st.online ? 'true' : 'false'); lugLab.textContent = st.online ? 'Lugar (opcional)' : 'Lugar'; };
    var mods = h('div', { class: 'cp-fl', role: 'group', 'aria-label': 'Modalidades' }, CP_MOD.map(function (m) {
      var b = h('button', { class: 'chip cp-f', type: 'button', 'aria-pressed': st.mods.indexOf(m[0]) >= 0 ? 'true' : 'false', text: m[1] });
      b.onclick = function () { var i = st.mods.indexOf(m[0]); if (i >= 0) st.mods.splice(i, 1); else st.mods.push(m[0]); b.setAttribute('aria-pressed', i >= 0 ? 'false' : 'true'); };
      return b;
    }));
    var enl = h('input', { class: 'i', type: 'url', inputmode: 'url', maxlength: '500', placeholder: 'https://…', 'aria-label': 'Enlace para apuntarse', value: c.enlace || '' });
    var not = h('textarea', { class: 'i', maxlength: '1000', rows: '3', placeholder: 'Categorías, precio, lo que quieras añadir (opcional)', 'aria-label': 'Notas' });
    not.value = c.notas || '';
    var file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    var prev = h('div', { class: 'cp-fpic' });
    function pintaCartel() {
      prev.textContent = '';
      if (st.mini) prev.appendChild(h('img', { src: st.mini, alt: 'Cartel' }));
      prev.appendChild(h('div', { class: 'bar' }, [
        h('button', { class: 'btn sm', type: 'button', text: st.mini ? 'Cambiar cartel' : 'Subir cartel', onclick: function () { file.click(); } }),
        st.mini ? h('button', { class: 'btn sm ghost', type: 'button', text: 'Quitar', onclick: function () { st.mini = null; st.cart = null; st.cambia = true; pintaCartel(); } }) : null
      ]));
    }
    file.onchange = function () {
      var f = file.files && file.files[0]; if (!f) return;
      toast('Preparando el cartel…');
      fileToCartel(f).then(function (r) { st.cart = r.cartel; st.mini = r.mini; st.cambia = true; pintaCartel(); }, function (e) { toast(e && e.message === 'comp_cartel' ? NB_MSG.comp_cartel : 'No se ha podido leer esa imagen.'); });
      file.value = '';
    };
    pintaCartel();
    var save = h('button', { class: 'btn pri wide', type: 'button', text: nueva ? 'Publicar competición' : 'Guardar cambios' });
    var err = h('p', { class: 'cp-err', role: 'alert', hidden: true });
    function fallo(t, el) { err.textContent = t; err.hidden = false; if (el && el.focus) el.focus(); }
    function limpia() { err.hidden = true; }
    save.onclick = function () {
      err.hidden = true;
      var n = nom.value.trim(), a = ini.value, b = fin.value || null, e = enl.value.trim();
      if (!n) return fallo(NB_MSG.comp_sin_nombre, nom);
      if (!a) return fallo('Pon el primer día de la competición.', ini);
      if (b && b < a) return fallo(NB_MSG.comp_fechas, fin);
      if (b === a) b = null;
      if (!st.online && !lug.value.trim()) return fallo(NB_MSG.comp_lugar, lug);
      if (!st.mods.length) return fallo(NB_MSG.comp_modalidad);
      if (!/^https?:\/\/\S+$/i.test(e)) { if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(e)) { e = 'https://' + e; enl.value = e; } else return fallo(NB_MSG.comp_enlace, enl); }
      busy(save, 'Guardando…');
      nbRpc('comp_guardar', { p_id: nueva ? null : c.id, p_nombre: n, p_inicio: a, p_fin: b, p_online: st.online, p_lugar: lug.value.trim(), p_modalidades: st.mods,
        p_enlace: e, p_notas: not.value.trim(), p_miniatura: st.cambia ? st.mini : null, p_cartel: st.cambia ? st.cart : null, p_cartel_cambia: st.cambia }).then(function (id) {
        if (st.cambia) { if (st.cart) CP.cart[id] = st.cart; else delete CP.cart[id]; }
        closeModal(); toast(nueva ? 'Competición publicada ✓ Ya la ve todo el mundo' : 'Cambios guardados ✓');
        CP.list = CP.list || []; return cpLoad();
      }).then(function () { render(); }, function (x) { unbusy(save); fallo(nbMsg(x)); });
    };
    function campo(lab, el, nota) { return h('label', { class: 'cp-fd' }, [typeof lab === 'string' ? h('span', { class: 'cp-fk', text: lab }) : lab, el, nota ? h('span', { class: 'muted small', text: nota }) : null]); }
    var formEl = h('div', { class: 'sheet cp-form' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: nueva ? 'Añadir competición' : 'Editar competición' }),
      campo('Nombre', nom),
      h('div', { class: 'cp-2' }, [campo('Primer día', ini), campo('Último día', fin, 'Vacío si es un solo día')]),
      h('div', { class: 'cp-fd' }, [h('span', { class: 'cp-fk', text: '¿Dónde?' }), h('div', { class: 'cp-fl' }, [onl])]),
      campo(lugLab, lug),
      h('div', { class: 'cp-fd' }, [h('span', { class: 'cp-fk', text: 'Modalidades' }), mods, h('span', { class: 'muted small', text: 'Marca todas las que tenga.' })]),
      campo('Enlace para apuntarse', enl, 'Pega aquí el enlace que te hayan pasado.'),
      campo('Notas', not),
      h('div', { class: 'cp-fd' }, [h('span', { class: 'cp-fk', text: 'Cartel' }), prev, file]),
      err, save,
      nueva ? null : h('button', { class: 'btn ghost danger wide', type: 'button', style: 'margin-top:8px', text: 'Borrar competición', onclick: function () { closeModal(); setTimeout(function () { cpDel(c); }, 60); } })
    ]);
    // el aviso de error se quita en cuanto tocas algo
    formEl.addEventListener('input', limpia); formEl.addEventListener('click', function (ev) { if (ev.target !== save && ev.target.closest && ev.target.closest('.cp-fl')) limpia(); });
    openModal(formEl);
  }
  /* ---------- Pasar lista (coach): desde 1 h antes de la clase hasta 24 h después de que acabe ---------- */
  // Las marcas no se guardan hasta pulsar «Guardar lista» (se guardan todas de golpe). Si el coach se va sin guardar, se le pregunta.
  function listaVentana(c, d) { var ini = rsTime(d, c.inicio), fin = rsTime(d, c.fin); return { abre: ini - 3600e3, cierra: fin + 24 * 3600e3, fin: fin }; }
  function listaBtn(c, d) {
    var v = listaVentana(c, d), now = Date.now();
    if (now < v.abre) return null;
    var open = now <= v.cierra;
    return h('button', { class: 'btn sm' + (open && now >= v.fin ? ' pri' : ''), type: 'button', text: open ? 'Pasar lista' : 'Ver lista', onclick: function () { listaSheet(c, d); } });
  }
  function fmtCierre(ms) {
    var dt = new Date(ms), d = dt.getFullYear() + '-' + p2(dt.getMonth() + 1) + '-' + p2(dt.getDate()), t = todayStr();
    return (d === t ? 'hoy' : d === addDays(t, 1) ? 'mañana' : d === addDays(t, -1) ? 'ayer' : DL[wd(d)] + ' ' + dayNum(d)) + ' a las ' + p2(dt.getHours()) + ':' + p2(dt.getMinutes());
  }
  var LT = { key: null, c: null, d: null, box: null, L: null, err: null, at: 0, pend: {}, add: [], saved: null, saving: false, where: null, el: null, paint: null, picking: false };
  function ltKey(c, d) { return (BX.cur ? BX.cur.id : '') + '|' + c.id + '|' + d; }
  function ltDirty() { return Object.keys(LT.pend).length > 0; }
  function ltShown() { return !!(LT.el && document.body.contains(LT.el)); }
  function ltPaint() { if (LT.paint && ltShown()) LT.paint(); }
  function ltLoad() {
    var k = LT.key; LT.at = Date.now();
    return nbRpc('lista_ver', { p_box: LT.box, p_clase: LT.c.id, p_fecha: LT.d }).then(function (r) { if (LT.key === k) { LT.L = r; LT.err = null; ltPaint(); } }, function (e) { if (LT.key === k) { LT.err = nbMsg(e); ltPaint(); } });
  }
  // Prepara la lista de esa clase; si es otra y hay cambios sin guardar, no la cambia (devuelve false)
  function ltSet(c, d, where) {
    var k = ltKey(c, d);
    if (LT.key !== k) {
      if (ltDirty()) return false;
      LT.key = k; LT.c = c; LT.d = d; LT.box = BX.cur.id; LT.L = null; LT.err = null; LT.pend = {}; LT.add = []; LT.saved = null; LT.picking = false;
      LT.where = where; ltLoad(); return true;
    }
    LT.where = where; LT.c = c;
    if (!ltDirty() && !LT.saving && Date.now() - LT.at > 30e3) ltLoad();
    return true;
  }
  function ltGente() { return ((LT.L && LT.L.gente) || []).concat(LT.add); }
  function ltSaved(g) { return g.local || g.vino == null ? null : g.vino; }
  function ltEff(g) { return g.user_id in LT.pend ? LT.pend[g.user_id] : ltSaved(g); }
  function ltMark(g, v) {
    var nv = ltEff(g) === v ? null : v;
    if (g.local && nv === null) { LT.add = LT.add.filter(function (x) { return x.user_id !== g.user_id; }); delete LT.pend[g.user_id]; }
    else if (nv === ltSaved(g)) delete LT.pend[g.user_id]; else LT.pend[g.user_id] = nv;
    ltPaint();
  }
  function ltTodos() {
    ltGente().forEach(function (g) { if (g.estado === 'plaza' && ltEff(g) == null) LT.pend[g.user_id] = true; });
    ltPaint();
  }
  function ltSave() {
    if (!ltDirty()) return Promise.resolve(true);
    if (LT.saving) return Promise.resolve(false);
    var k = LT.key, marcas = Object.keys(LT.pend).map(function (u) { return { user_id: u, vino: LT.pend[u] }; });
    LT.saving = true; ltPaint();
    return nbRpc('lista_guardar', { p_box: LT.box, p_clase: LT.c.id, p_fecha: LT.d, p_marcas: marcas }).then(function (r) {
      LT.saving = false;
      if (LT.key === k) { LT.pend = {}; LT.add = []; LT.picking = false; LT.saved = (r && r.guardada) || new Date().toISOString(); }
      toast('Lista guardada ✓');
      inactLoad();
      return ltLoad().then(function () { return true; });
    }, function (e) { LT.saving = false; ltPaint(); toast(nbMsg(e)); return false; });
  }
  function ltDiscard() { LT.pend = {}; LT.add = []; LT.picking = false; ltPaint(); }
  // Volver a donde se estaba pasando la lista
  function ltBack() {
    if (!LT.c) return;
    if (LT.where === 'hoy' && Math.abs(Date.parse(LT.d + 'T12:00:00') - Date.parse(todayStr() + 'T12:00:00')) <= 7 * 864e5 && !stuMode()) {
      var cls = classesOf(LT.d), i = -1;
      cls.forEach(function (x, j) { if (x.id === LT.c.id) i = j; });
      if (i >= 0) { BX.asisSel = { d: LT.d, cid: LT.c.id }; BX.asisD = todayStr(); S.view = 'hoy'; render(); var el = $('.as-card'); if (el) el.scrollIntoView({ block: 'start' }); return; }
    }
    listaSheet(LT.c, LT.d);
  }
  // Hay cambios sin guardar: Guardar / No guardar (y luego seguir con «go») o volver a la lista
  function ltAsk(go) {
    var n = Object.keys(LT.pend).length, c = LT.c, d = LT.d, done = false;
    function fin(fn) { if (done) return; done = true; closeModal(); if (fn) fn(); }
    var bG = h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar lista' });
    bG.onclick = function () { busy(bG, 'Guardando…'); ltSave().then(function (ok) { if (ok) fin(go); else unbusy(bG); }); };
    openModal(h('div', { class: 'sheet ls-ask' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Seguir pasando lista', text: '✕', onclick: function () { fin(ltBack); } }),
      h('h3', { text: 'No has guardado la lista' }),
      h('p', { class: 'muted', text: clsName(c, d) + ' ' + clsTime(c) + ' · ' + (d === todayStr() ? 'hoy' : DL[wd(d)] + ' ' + dayNum(d)) + '. Tienes ' + plural(n, 'cambio', 'cambios') + ' sin guardar.' }),
      h('div', { class: 'bar', style: 'margin-top:14px' }, [bG, h('button', { class: 'btn', type: 'button', text: 'No guardar', onclick: function () { ltDiscard(); fin(go); } })]),
      h('button', { class: 'btn ghost wide', type: 'button', style: 'margin-top:8px', text: 'Seguir pasando lista', onclick: function () { fin(ltBack); } })
    ]), function () { if (!done) { done = true; ltBack(); } });
  }
  // Si hay cambios sin guardar y la lista se ve, pregunta antes de hacer «go»
  function ltGuard(go) { if (ltDirty() && ltShown()) { ltAsk(go); return true; } return false; }
  window.addEventListener('beforeunload', function (ev) { if (ltDirty()) { ev.preventDefault(); ev.returnValue = ''; } });
  // La lista (la misma en la tarjeta de Hoy y en la ventana de Box)
  function ltEditor(inCard) {
    var wrap = h('div', { class: 'ls-b' + (inCard ? ' ls-card' : '') });
    LT.el = wrap;
    LT.paint = function () {
      wrap.textContent = '';
      if (LT.err) { wrap.appendChild(h('p', { class: 'cp-err', text: LT.err })); return; }
      var L = LT.L; if (!L) { wrap.appendChild(h('p', { class: 'muted', text: 'Cargando la lista…' })); return; }
      var open = !!L.abierta, gente = ltGente(), dirty = ltDirty();
      var si = 0, no = 0, sin = 0;
      gente.forEach(function (g) { var e = ltEff(g); if (e === true) si++; else if (e === false) no++; else if (g.estado === 'plaza') sin++; });
      wrap.appendChild(h('p', { class: 'ls-info' + (open ? '' : ' cerr'), text: open
        ? 'Marca quién vino y dale a «Guardar lista». Tienes hasta ' + fmtCierre(Date.parse(L.cierra)) + '. Si no la pasas, las reservas cuentan como que vinieron.'
        : 'La lista está cerrada. Los que tenían plaza y no se marcaron cuentan como que vinieron.' }));
      wrap.appendChild(h('div', { class: 'ls-sum', 'aria-live': 'polite' }, [h('span', { class: 'ok', text: '✓ ' + si + (si === 1 ? ' vino' : ' vinieron') }), h('span', { class: 'ko', text: '✗ ' + no + ' no ' + (no === 1 ? 'vino' : 'vinieron') }), sin ? h('span', { text: sin + ' sin marcar' }) : null]));
      if (open && sin && !LT.saving) wrap.appendChild(h('button', { class: 'btn wide ls-all', type: 'button', text: '✓ Han venido todos los que tenían plaza', onclick: ltTodos }));
      if (!gente.length) wrap.appendChild(h('p', { class: 'muted', style: 'margin:10px 0', text: 'Nadie reservó esta clase.' + (open ? ' Si vino alguien, añádelo abajo.' : '') }));
      var list = h('div', { class: 'ls-list' });
      gente.forEach(function (g) {
        var e = ltEff(g), chg = g.user_id in LT.pend;
        var tag = [g.estado === 'espera' ? 'En espera' : g.extra || g.local ? 'Sin reserva' : null, chg ? 'sin guardar' : null].filter(Boolean).join(' · ');
        var row = [memAvatar(g.user_id, 'xs'), h('span', { class: 'ls-n' }, [h('b', { text: rsName(g.user_id) || g.nombre }), tag ? h('i', { text: tag }) : null])];
        if (open) {
          var nm = rsName(g.user_id) || g.nombre || '';
          var bS = h('button', { class: 'ls-bt si', type: 'button', disabled: LT.saving ? true : null, 'aria-pressed': e === true ? 'true' : 'false', 'aria-label': nm + ': vino', text: '✓ Vino', onclick: function () { ltMark(g, true); } });
          var bN = h('button', { class: 'ls-bt no', type: 'button', disabled: LT.saving ? true : null, 'aria-pressed': e === false ? 'true' : 'false', 'aria-label': nm + ': no vino', text: '✗ No vino', onclick: function () { ltMark(g, false); } });
          row.push(h('span', { class: 'ls-bts' }, [bS, bN]));
        } else row.push(h('span', { class: 'ls-st ' + (e === false ? 'ko' : e === true || g.estado === 'plaza' ? 'ok' : ''), text: e === false ? '✗ No vino' : e === true ? '✓ Vino' : g.estado === 'plaza' ? '✓ Su reserva' : '—' }));
        list.appendChild(h('div', { class: 'ls-r' + (e === false ? ' ko' : e === true ? ' ok' : '') + (chg ? ' chg' : '') }, row));
      });
      wrap.appendChild(list);
      if (open && !LT.saving) {
        if (!LT.picking) wrap.appendChild(h('button', { class: 'btn ghost wide', type: 'button', style: 'margin-top:10px', text: '+ Añadir a alguien que vino sin reservar', onclick: function () {
          var dentro = {}; gente.forEach(function (g) { dentro[g.user_id] = true; });
          if (!boxMembers().some(function (m) { return m.rol === 'alumno' && !dentro[m.user_id]; })) { toast('Ya están todos tus alumnos en la lista.'); return; }
          LT.picking = true; ltPaint(); var q = $('.ls-pick input', wrap); if (q) q.focus(); else { var pk = $('.ls-pick', wrap); if (pk) pk.scrollIntoView({ block: 'nearest' }); }
        } }));
        else {
          var dentro = {}; gente.forEach(function (g) { dentro[g.user_id] = true; });
          var al = boxMembers().filter(function (m) { return m.rol === 'alumno' && !dentro[m.user_id]; }).sort(function (a, b) { return memFull(a).localeCompare(memFull(b), 'es'); });
          var rows = al.map(function (m) {
            var b = h('button', { class: 'ind-al', type: 'button' }, [memAvatar(m.user_id, 'sm'), h('span', { class: 'ind-aln', text: memFull(m) }), h('span', { class: 'cm-go', 'aria-hidden': 'true', text: '+' })]);
            b.dataset.n = norm(memFull(m));
            b.onclick = function () { LT.picking = false; LT.add.push({ user_id: m.user_id, nombre: memFull(m), estado: null, extra: true, vino: null, local: true }); LT.pend[m.user_id] = true; ltPaint(); };
            return b;
          });
          var q = al.length > 8 ? h('input', { class: 'i ind-q', type: 'search', placeholder: 'Buscar alumno', 'aria-label': 'Buscar alumno', autocomplete: 'off' }) : null;
          if (q) q.oninput = function () { var v = norm(q.value); rows.forEach(function (r) { r.hidden = !!v && r.dataset.n.indexOf(v) < 0; }); };
          wrap.appendChild(h('div', { class: 'ls-pick' }, [h('div', { class: 'rk-h', text: '¿Quién vino?' }), q, h('div', { class: 'ind-als' }, rows), h('button', { class: 'btn sm ghost', type: 'button', text: 'Cancelar', onclick: function () { LT.picking = false; ltPaint(); } })]));
        }
      }
      var when = LT.saved || L.guardada;
      if (open && (dirty || LT.saving)) {
        var n = Object.keys(LT.pend).length;
        var bG = h('button', { class: 'btn pri', type: 'button', text: LT.saving ? 'Guardando…' : 'Guardar lista', disabled: LT.saving ? true : null, onclick: function () { ltSave(); } });
        wrap.appendChild(h('div', { class: 'ls-save', role: 'region', 'aria-label': 'Guardar la lista' }, [
          h('span', { class: 'ls-sv-t' }, [h('b', { text: plural(n, 'cambio', 'cambios') + ' sin guardar' }), h('span', { class: 'muted small', text: 'Hasta que no le des a «Guardar lista» no cuenta.' })]),
          h('span', { class: 'ls-sv-b' }, [h('button', { class: 'btn', type: 'button', text: 'No guardar', disabled: LT.saving ? true : null, onclick: ltDiscard }), bG])
        ]));
      } else if (when) wrap.appendChild(h('p', { class: 'ls-ok' }, [h('b', { text: '✓ Lista guardada' }), h('span', { text: ' · ' + fmtCierre(Date.parse(when)) + (L.por && L.por !== ltMe() ? ' · por ' + L.por : '') })]));
      else if (open) wrap.appendChild(h('p', { class: 'muted small', style: 'margin:10px 0 0', text: 'Todavía no se ha guardado esta lista.' }));
    };
    LT.paint();
    return wrap;
  }
  function ltMe() { var u = nbUser(), m = boxMembers().filter(function (x) { return u && x.user_id === u.id; })[0]; return m ? m.nombre : null; }
  function listaSheet(c, d) {
    if (!ltSet(c, d, 'sheet')) { ltAsk(function () { listaSheet(c, d); }); return; }
    openModal(h('div', { class: 'sheet ls-sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { if (!ltGuard(function () {})) closeModal(); } }),
      h('h3', { text: 'Pasar lista' }), h('p', { class: 'muted', style: 'margin:-4px 0 10px', text: clsName(c, d) + ' ' + clsTime(c) + ' · ' + DL[wd(d)] + ' ' + dayNum(d) + ' de ' + MN[monIdx(d)] }),
      ltEditor(false)
    ]));
    modalGuard = function () { return ltGuard(function () {}); };
  }
  /* ---------- Alumnos que llevan 2 semanas o más sin venir (coach) ---------- */
  function inactLoad() {
    if (!boxCoach() || !BX.cur) return Promise.resolve();
    var id = BX.cur.id;
    return nbRpc('inactivos', { p_box: id }).then(function (r) { if (BX.cur && BX.cur.id === id) { BX.inact = r || []; if (S.view === 'box') rerender(false); } }, function () {});
  }
  function inactCard(wrap) {
    var L = BX.inact; if (!L || !L.length) return;
    wrap.appendChild(h('button', { class: 'card in-card', type: 'button', onclick: inactSheet }, [
      h('span', { class: 'in-ic', 'aria-hidden': 'true', text: '!' }),
      h('span', { class: 'in-t' }, [h('b', { text: L.length === 1 ? '1 alumno lleva más de 2 semanas sin venir' : L.length + ' alumnos llevan más de 2 semanas sin venir' }),
        h('span', { class: 'muted small', text: L.slice(0, 3).map(function (x) { return rsName(x.user_id) || x.nombre; }).join(', ') + (L.length > 3 ? ' y ' + (L.length - 3) + ' más' : '') + ' · Toca para ver y escribirles' })]),
      h('span', { class: 'cp-go', 'aria-hidden': 'true', text: '›' })]));
  }
  function haceDias(f) { var n = Math.round((Date.parse(todayStr() + 'T12:00:00') - Date.parse(f + 'T12:00:00')) / 864e5); return n === 1 ? 'ayer' : 'hace ' + n + ' días'; }
  function inactSheet() {
    var L = BX.inact || [];
    var rows = L.map(function (x) {
      var cu = (CH.list || []).filter(function (c) { return c.alumno === x.user_id; })[0];
      return h('div', { class: 'in-r' }, [
        memAvatar(x.user_id, 'sm'),
        h('div', { class: 'in-m' }, [h('b', { text: rsName(x.user_id) || x.nombre }),
          h('span', { class: 'muted small', text: x.ultima ? 'Última vez: ' + haceDias(x.ultima) + ' (' + DL[wd(x.ultima)] + ' ' + dayNum(x.ultima) + ' ' + MN[monIdx(x.ultima)].slice(0, 3) + ')' : 'No ha venido nunca (entró ' + haceDias(x.desde) + ')' }),
          x.proxima ? h('span', { class: 'in-px', text: '✓ Tiene reserva el ' + DL[wd(x.proxima)] + ' ' + dayNum(x.proxima) }) : null]),
        h('div', { class: 'in-a' }, [
          h('button', { class: 'btn sm pri', type: 'button', text: 'Escribirle', onclick: function () { closeModal(); chList().then(function () { var c = (CH.list || []).filter(function (k) { return k.alumno === x.user_id; })[0]; chGo(c ? c.id : (cu ? cu.id : null), x.user_id); }, function () { chGo(null, x.user_id); }); } }),
          h('button', { class: 'btn sm', type: 'button', text: 'Progreso', onclick: function () { closeModal(); progOpen(x.user_id); } })])
      ]);
    });
    openModal(h('div', { class: 'sheet in-sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Hace tiempo que no vienen' }),
      h('p', { class: 'muted', style: 'margin:-4px 0 12px', text: 'Alumnos que llevan 2 semanas o más sin venir a clase. Un mensaje a tiempo ayuda a que no se vayan.' }),
      rows.length ? h('div', { class: 'in-list' }, rows) : h('p', { class: 'muted', text: 'Ahora mismo vienen todos. 💪' })
    ]));
  }
  function goInact(n) {
    if (!CLOUD || !nbOn()) return;
    if (!BX.loaded || !BX.cur) { if ((n || 0) < 15) setTimeout(function () { goInact((n || 0) + 1); }, 600); return; }
    S.view = 'box'; BX.tab = 'dia'; render(); scrTo(0);
    inactLoad().then(function () { inactSheet(); });
  }
  /* ---------- Progreso de un alumno: asistencia, marcas, resultados y WODs que se repiten ---------- */
  var PG = { user: null, data: null, busy: false, ret: 'box', more: false };
  function progOpen(uid) {
    if (!BX.cur) return;
    if (S.view !== 'prog') PG.ret = S.view;
    PG.user = uid; PG.data = null; PG.more = false; S.view = 'prog'; render(); scrTo(0);
    var k = BX.cur.id + '|' + uid;
    nbRpc('progreso', { p_box: BX.cur.id, p_user: uid }).then(function (r) { if (PG.user === uid) { PG.data = r; PG.k = k; rerender(false); } }, function (e) { if (PG.user === uid) { PG.data = { err: nbMsg(e) }; rerender(false); } });
  }
  function progSem(fechas) {
    var today = todayStr(), wk = {};
    fechas.forEach(function (f) { var m = monday(f); wk[m] = (wk[m] || 0) + 1; });
    var out = []; for (var i = 11; i >= 0; i--) { var m0 = addDays(monday(today), -7 * i); out.push({ m: m0, n: wk[m0] || 0 }); }
    return out;
  }
  var GEN = ['wod', 'metcon', 'fuerza', 'calentamiento', 'accesorios', 'skill', 'tecnica', 'finisher', 'core', 'cardio', 'emom', 'amrap', 'for time', 'bloque', 'parte', 'entreno', 'cross training', 'gimnasticos', 'halterofilia', 'movilidad'];
  function progNombre(r) {
    var b = r.b || {}, n = String(b.nombre || '').trim(), k = norm(n).replace(/\s+\d+$/, '');
    if (n && GEN.indexOf(k) < 0) return n;
    var t = String(r.titulo || '').trim(), kt = norm(t);
    return t && GEN.indexOf(kt) < 0 ? t : null;
  }
  function progPos(r) {
    var b = r.b || {}, me = null, rows = (r.todos || []).map(function (t, i) { var x = { valor: t.valor, det: t.det, rx: t.rx, user_id: t.yo ? '__yo' : 'o' + i }; if (t.yo) me = x; return x; });
    if (!me) return null;
    var g = rankList(b, rows.filter(function (x) { return x.rx === me.rx; })), mine = g.filter(function (x) { return x.r === me; })[0];
    return mine && mine.pos ? { pos: mine.pos, de: g.length } : null;
  }
  function viewProg() {
    var wrap = h('div', { class: 'bx pg' }), uid = PG.user, me = uid === nbUser().id, coach = boxCoach();
    var back = h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: function () { S.view = PG.ret && PG.ret !== 'prog' ? PG.ret : 'box'; render(); scrTo(0); } });
    wrap.appendChild(h('div', { class: 'pg-hd' }, [back, memAvatar(uid, 'md'), h('div', { class: 'pg-hn' }, [h('h2', { class: 'h', style: 'margin:0', text: me ? 'Tu progreso' : rsName(uid) }), h('span', { class: 'muted small', text: me ? BX.cur.nombre : 'Progreso en ' + BX.cur.nombre })])]));
    var D = PG.data;
    if (!D) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return wrap; }
    if (D.err) { wrap.appendChild(h('div', { class: 'empty', text: D.err })); return wrap; }
    // asistencia
    var fechas = (D.asist || []).map(function (a) { return a.fecha; }), today = todayStr(), sem = progSem(fechas);
    var mes = fechas.filter(function (f) { return f.slice(0, 7) === today.slice(0, 7); }).length, d30 = fechas.filter(function (f) { return f > addDays(today, -30); }).length;
    var ult = fechas.length ? fechas[fechas.length - 1] : null;
    var as = h('div', { class: 'card pg-c' }, [h('h3', { class: 'bx-h3', text: 'Asistencia' }),
      h('div', { class: 'pg-tiles' }, [
        h('div', null, [h('b', { text: String(mes) }), h('span', { text: mes === 1 ? 'clase este mes' : 'clases este mes' })]),
        h('div', null, [h('b', { text: String(d30) }), h('span', { text: 'en los últimos 30 días' })]),
        h('div', null, [h('b', { class: 'sm', text: ult ? (ult === today ? 'Hoy' : haceDias(ult).replace(/^hace /, '').replace(/^ayer$/, 'Ayer')) : '—' }), h('span', { text: ult ? 'última vez' + (ult !== today && ult !== addDays(today, -1) ? '' : '') : 'aún no ha venido' })])
      ])]);
    var mx = Math.max.apply(null, sem.map(function (x) { return x.n; }).concat([3]));
    var tip = h('div', { class: 'ch-tip pg-tip', role: 'status', hidden: true });
    var bars = h('div', { class: 'pg-wk', role: 'list', 'aria-label': 'Clases por semana, últimas 12 semanas' }, sem.map(function (x, i) {
      var lab = (i === sem.length - 1 ? 'Esta semana' : 'Semana del ' + dayNum(x.m) + ' ' + MN[monIdx(x.m)].slice(0, 3)) + ': ' + plural(x.n, 'clase', 'clases');
      var col = h('div', { class: 'pg-col' + (i === sem.length - 1 ? ' now' : ''), role: 'listitem', tabindex: '0', 'aria-label': lab }, [
        h('i', { text: x.n && (i === sem.length - 1 || x.n === mx) ? String(x.n) : '' }), h('span', { class: 'pg-bar' }, h('span', { style: 'height:' + Math.round(x.n / mx * 100) + '%' })), h('em', { text: i % 3 === 2 || i === sem.length - 1 ? dayNum(x.m) + '/' + (monIdx(x.m) + 1) : '' })]);
      var on = function () { tip.textContent = lab; tip.hidden = false; tip.style.left = Math.max(0, Math.min(bars.clientWidth - 170, col.offsetLeft - 60)) + 'px'; };
      col.addEventListener('pointerenter', on); col.addEventListener('focus', on);
      col.addEventListener('pointerleave', function (ev) { if (ev.pointerType !== 'touch') tip.hidden = true; }); col.addEventListener('blur', function () { tip.hidden = true; });
      return col;
    }));
    as.appendChild(h('div', { class: 'pg-wkw' }, [h('div', { class: 'rk-h', text: 'Clases por semana' }), tip, bars]));
    as.appendChild(h('details', { class: 'pg-num' }, [h('summary', { text: 'Ver los números' }), h('table', { class: 'ch-tb' }, [h('thead', null, h('tr', null, [h('th', { text: 'Semana del' }), h('th', { text: 'Clases' })])),
      h('tbody', null, sem.slice().reverse().map(function (x) { return h('tr', null, [h('td', { text: dayNum(x.m) + ' ' + MN[monIdx(x.m)].slice(0, 3) }), h('td', { text: String(x.n) })]); }))])]));
    as.appendChild(h('p', { class: 'muted small', style: 'margin:8px 0 0', text: 'Cuenta las clases a las que ' + (me ? 'has venido' : 'ha venido') + '. Si el coach no pasa lista, cuenta la reserva.' }));
    wrap.appendChild(as);
    // marcas
    var mk = (D.marcas || []).map(function (m) { var d = m.data || {}; var hist = (d.hist || []).filter(function (x) { return x && +x.kg > 0; }).sort(function (a, b) { return String(a.fecha).localeCompare(String(b.fecha)); }); return { nombre: d.nombre || m.id, kg: +d.kg || 0, fecha: d.fecha, hist: hist }; })
      .filter(function (m) { return m.kg > 0; }).sort(function (a, b) { return String(b.fecha || '').localeCompare(String(a.fecha || '')); });
    var mc = h('div', { class: 'card pg-c' }, [h('h3', { class: 'bx-h3', text: 'Marcas (1RM)' })]);
    if (!mk.length) mc.appendChild(h('p', { class: 'muted', style: 'margin:0', text: me ? 'Aún no tienes marcas guardadas. Guárdalas en la pestaña Marcas y aquí verás cómo suben.' : 'Aún no tiene marcas guardadas.' }));
    mk.forEach(function (m) {
      var pts = m.hist.concat([{ kg: m.kg, fecha: m.fecha }]), first = pts[0], dif = m.kg - (+first.kg || m.kg);
      var spark = null;
      if (pts.length > 1) {
        var lo = Math.min.apply(null, pts.map(function (p) { return +p.kg; })), hi = Math.max.apply(null, pts.map(function (p) { return +p.kg; })), W = 90, H = 28;
        var xy = pts.map(function (p, i) { return [Math.round(i / (pts.length - 1) * (W - 6)) + 3, Math.round(H - 4 - (hi === lo ? 0.5 : (+p.kg - lo) / (hi - lo)) * (H - 8))]; });
        spark = h('span', { class: 'pg-sp', 'aria-hidden': 'true', html: '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '"><polyline points="' + xy.map(function (p) { return p.join(','); }).join(' ') + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + xy[xy.length - 1][0] + '" cy="' + xy[xy.length - 1][1] + '" r="3" fill="currentColor"/></svg>' });
      }
      mc.appendChild(h('div', { class: 'pg-mk' }, [h('div', { class: 'pg-mkn' }, [h('b', { text: exLabel(m.nombre) }), h('span', { class: 'muted small', text: dif > 0 ? '+' + fmtKg(dif) + ' kg desde ' + (first.fecha ? dayNum(first.fecha) + ' ' + MN[monIdx(first.fecha)].slice(0, 3) + ' ' + first.fecha.slice(0, 4) : 'el principio') : m.fecha ? 'Desde ' + dayNum(m.fecha) + ' ' + MN[monIdx(m.fecha)].slice(0, 3) + ' ' + m.fecha.slice(0, 4) : '' })]), spark, h('b', { class: 'pg-kg', text: fmtKg(m.kg) + ' kg' })]));
    });
    wrap.appendChild(mc);
    // resultados en el box
    var res = (D.res || []).filter(function (r) { return r.b && conRanking(r.b); });
    var rc = h('div', { class: 'card pg-c' }, [h('h3', { class: 'bx-h3', text: 'Resultados en el box' })]);
    if (!res.length) rc.appendChild(h('p', { class: 'muted', style: 'margin:0', text: me ? 'Cuando apuntes tus resultados en los WODs del box, saldrán aquí con tu puesto.' : 'Todavía no ha apuntado resultados.' }));
    var shown = PG.more ? res : res.slice(0, 8);
    shown.forEach(function (r) {
      var p = progPos(r), nm = progNombre(r) || (r.b && r.b.nombre) || 'WOD';
      rc.appendChild(h('div', { class: 'pg-r' }, [h('div', { class: 'pg-rd' }, [h('b', { text: String(dayNum(r.fecha)) }), h('i', { text: MN[monIdx(r.fecha)].slice(0, 3) })]),
        h('div', { class: 'pg-rm' }, [h('b', { text: nm }), h('span', { class: 'muted small', text: (r.titulo && r.titulo !== nm ? r.titulo + ' · ' : '') + tipoInfo(r.b.tipo)[1] + (r.rx ? ' · RX' : ' · Escalado') })]),
        h('div', { class: 'pg-rv' }, [h('b', { text: r.valor }), p && p.de > 1 ? h('span', { class: 'pg-pos' + (p.pos <= 3 ? ' pg-top' : ''), text: p.pos + '.º de ' + p.de }) : null])]));
    });
    if (res.length > 8) rc.appendChild(h('button', { class: 'btn sm ghost', type: 'button', style: 'margin-top:8px', text: PG.more ? 'Ver menos' : 'Ver todos (' + res.length + ')', onclick: function () { PG.more = !PG.more; render(); } }));
    wrap.appendChild(rc);
    // WODs que se repiten (benchmarks)
    var grp = {};
    res.forEach(function (r) { var nm = progNombre(r); if (!nm) return; var k = norm(nm) + '|' + (puntOf(r.b) || ''); (grp[k] = grp[k] || { nombre: nm, b: r.b, list: [] }).list.push(r); });
    var reps = Object.keys(grp).map(function (k) { return grp[k]; }).filter(function (g) { return g.list.length > 1; });
    var bc = h('div', { class: 'card pg-c' }, [h('h3', { class: 'bx-h3', text: 'WODs que se repiten' }),
      h('p', { class: 'muted small', style: 'margin:0 0 8px', text: 'Cuando el coach repite un WOD con el mismo nombre (por ejemplo «Fran»), aquí se ve si ' + (me ? 'has' : 'ha') + ' mejorado.' })]);
    if (!reps.length) bc.appendChild(h('p', { class: 'muted', style: 'margin:0', text: 'Todavía no hay ninguno repetido. Cuando ' + (me ? 'hagas' : 'haga') + ' el mismo WOD otra vez, saldrá aquí.' }));
    reps.forEach(function (g) {
      var L = g.list.slice().sort(function (a, b) { return a.fecha.localeCompare(b.fecha); });
      var keys = L.map(function (r) { return rankKey(r.b, r); }), best = -1, bk = null;
      keys.forEach(function (k, i) { if (k != null && (bk == null || k > bk)) { bk = k; best = i; } });
      var mej = keys[0] != null && keys[keys.length - 1] != null && keys[keys.length - 1] > keys[0];
      bc.appendChild(h('div', { class: 'pg-bm' }, [h('div', { class: 'pg-bmh' }, [h('b', { text: g.nombre }), mej ? h('span', { class: 'chip pg-up', text: '↑ Ha mejorado'.replace('Ha', me ? 'Has' : 'Ha') }) : null]),
        h('div', { class: 'pg-bml' }, L.map(function (r, i) {
          return h('span', { class: 'pg-bmi' + (i === best ? ' best' : '') }, [h('i', { text: dayNum(r.fecha) + ' ' + MN[monIdx(r.fecha)].slice(0, 3) + (r.fecha.slice(0, 4) !== today.slice(0, 4) ? ' ' + r.fecha.slice(2, 4) : '') }), h('b', { text: r.valor + (i === best && L.length > 1 ? ' ★' : '') })]);
        }).reduce(function (a, el, i) { if (i) a.push(h('span', { class: 'pg-arr', 'aria-hidden': 'true', text: '→' })); a.push(el); return a; }, []))]));
    });
    wrap.appendChild(bc);
    if (!me && coach) {
      var cu = (CH.list || []).filter(function (c) { return c.alumno === uid; })[0];
      wrap.appendChild(h('div', { class: 'bar', style: 'margin-top:4px' }, [h('button', { class: 'btn', type: 'button', text: 'Escribirle por el chat', onclick: function () { chList().then(function () { var c = (CH.list || []).filter(function (k) { return k.alumno === uid; })[0]; chGo(c ? c.id : (cu ? cu.id : null), uid); }, function () { chGo(null, uid); }); } })]));
    }
    return wrap;
  }
  /* ---------- Tribu › Tiendas: tiendas de material (las publica el administrador) ---------- */
  var TD = { list: null, stats: null, loading: false };
  function cpSec() { try { return localStorage.getItem('cf_tribu_sec') === 'tiendas' ? 'tiendas' : 'compes'; } catch (e) { return 'compes'; } }
  function cpSecSet(v) { try { localStorage.setItem('cf_tribu_sec', v); } catch (e) {} }
  function tdLoad() {
    if (!cpOn() || TD.loading) return Promise.resolve();
    TD.loading = true;
    return Promise.all([
      nbSelect('tiendas', 'select=id,nombre,enlace,logo,codigo,descuento,destacada,creado&order=nombre.asc&limit=500'),
      BX.admin ? nbRpc('tienda_stats').catch(function () { return null; }) : Promise.resolve(null)
    ]).then(function (r) {
      TD.loading = false; TD.list = r[0] || []; TD.stats = r[1] || (BX.admin ? {} : null);
      if (S.view === 'compes') rerender(false);
    }, function () { TD.loading = false; if (!TD.list) TD.list = []; if (S.view === 'compes') rerender(false); });
  }
  function tdOrden(L) {
    return L.slice().sort(function (a, b) { return (b.destacada ? 1 : 0) - (a.destacada ? 1 : 0) || String(a.nombre).localeCompare(String(b.nombre), 'es', { sensitivity: 'base' }); });
  }
  function tdNueva(t) { return !CP.vistoAntes || Date.parse(t.creado) > Date.parse(CP.vistoAntes); }
  function copiar(txt) {
    function viejo() {
      var ta = h('textarea', { style: 'position:fixed;opacity:0;top:0;left:0' }); ta.value = txt; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt).then(function () { return true; }, function () { return viejo(); });
    return Promise.resolve(viejo());
  }
  function tdCard(t, admin) {
    var logo = t.logo ? h('img', { class: 'td-lg', src: t.logo, alt: '' }) : h('span', { class: 'td-lg td-ini', 'aria-hidden': 'true', text: initials(t.nombre) });
    var go = h('a', { class: 'btn sm pri td-go', href: t.enlace, target: '_blank', rel: 'noopener noreferrer' }, ['Ir a la tienda ', h('span', { 'aria-hidden': 'true', text: '↗' })]);
    go.addEventListener('click', function () { nbRpc('tienda_clic', { p_id: t.id }).catch(function () {}); });
    var code = t.codigo ? h('button', { class: 'td-code', type: 'button', 'aria-label': 'Copiar el código de descuento ' + t.codigo, onclick: function () {
      copiar(t.codigo).then(function (ok) { toast(ok ? 'Código «' + t.codigo + '» copiado ✓ Pégalo al pagar' : 'Tu código es ' + t.codigo); });
    } }, [h('span', { class: 'td-ck', text: 'Código' }), h('b', { text: t.codigo }), h('span', { class: 'td-cp', text: 'Copiar' })]) : null;
    return h('div', { class: 'td-c' + (t.destacada ? ' dest' : '') }, [
      h('div', { class: 'td-top' }, [logo, h('div', { class: 'td-m' }, [
        h('div', { class: 'td-t' }, [h('b', { text: t.nombre }), t.destacada ? h('span', { class: 'chip td-dch', text: '★ Destacada' }) : null, tdNueva(t) ? h('span', { class: 'chip cp-new', text: 'Nueva' }) : null]),
        h('span', { class: 'td-host', text: cpHost(t.enlace) }),
        t.descuento ? h('span', { class: 'td-desc', text: t.descuento }) : null
      ])]),
      code, go,
      admin ? h('div', { class: 'td-adm' }, [h('span', { class: 'cp-st', text: cpStat(TD.stats && TD.stats[t.id]).replace(' en el enlace', '') }), h('div', { class: 'bar' }, [
        h('button', { class: 'btn sm ghost', type: 'button', 'aria-pressed': t.destacada ? 'true' : 'false', text: t.destacada ? '★ Quitar destacada' : '☆ Destacar', onclick: function (ev) {
          var b = ev.currentTarget; busy(b, '…');
          nbRpc('tienda_destacar', { p_id: t.id, p_destacada: !t.destacada }).then(function () { t.destacada = !t.destacada; toast(t.destacada ? '«' + t.nombre + '» sale ahora arriba ★' : 'Ya no está destacada'); render(); }, function (e) { unbusy(b); toast(nbMsg(e)); });
        } }),
        h('button', { class: 'btn sm', type: 'button', text: 'Editar', onclick: function () { tdForm(t); } })])]) : null
    ]);
  }
  function tdView(wrap, admin) {
    wrap.appendChild(h('p', { class: 'muted small cp-intro', text: admin ? 'Las tiendas que añadas las ve todo el mundo. Las destacadas salen arriba. Debajo de cada una ves cuánta gente ha entrado.' : 'Tiendas de material de entrenamiento. Si hay código de descuento, tócalo para copiarlo.' }));
    if (!TD.list) { if (!TD.loading) tdLoad(); wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return; }
    if (!TD.list.length) { wrap.appendChild(h('div', { class: 'empty', text: admin ? 'Todavía no hay ninguna. Pulsa «+ Añadir» para publicar la primera tienda.' : 'Todavía no hay tiendas. Cuando haya, te saldrán aquí.' })); return; }
    var L = tdOrden(TD.list), dest = L.filter(function (t) { return t.destacada; }), rest = L.filter(function (t) { return !t.destacada; });
    if (dest.length) { wrap.appendChild(h('h3', { class: 'cp-mes', text: 'Destacadas' })); wrap.appendChild(h('div', { class: 'td-grid' }, dest.map(function (t) { return tdCard(t, admin); }))); }
    if (rest.length) { wrap.appendChild(h('h3', { class: 'cp-mes', text: dest.length ? 'Todas las tiendas' : 'Tiendas' })); wrap.appendChild(h('div', { class: 'td-grid' }, rest.map(function (t) { return tdCard(t, admin); }))); }
  }
  // Logo: se reduce y se guarda pequeño (si es PNG con fondo transparente, se mantiene)
  function fileToLogo(file) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type || 'image/')) { rej(new Error('no_imagen')); return; }
      var url = URL.createObjectURL(file), img = new Image(), png = /png|webp|svg/.test(file.type || '');
      img.onload = function () {
        try {
          for (var m = 320; m >= 96; m = Math.round(m * 0.8)) {
            var w = img.naturalWidth || 320, hh = img.naturalHeight || 320, k = Math.min(1, m / Math.max(w, hh));
            var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(hh * k));
            var g = cv.getContext('2d');
            if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); }
            g.drawImage(img, 0, 0, cv.width, cv.height);
            var d = png ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.85);
            if (d.length > 75000 && png) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); d = cv.toDataURL('image/jpeg', 0.85); }
            if (d.length <= 75000) { URL.revokeObjectURL(url); res(d); return; }
          }
          throw new Error('tienda_logo');
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('no_imagen')); };
      img.src = url;
    });
  }
  // Administrador: añadir o cambiar una tienda
  function tdForm(t) {
    var nueva = !t; t = t || { nombre: '', enlace: '', logo: null, codigo: '', descuento: '', destacada: false };
    var st = { logo: t.logo || null, cambia: false, dest: !!t.destacada };
    var nom = h('input', { class: 'i', type: 'text', maxlength: '80', placeholder: 'Ej.: Rogue Fitness', 'aria-label': 'Nombre de la tienda', value: t.nombre });
    var enl = h('input', { class: 'i', type: 'url', inputmode: 'url', maxlength: '500', placeholder: 'https://…', 'aria-label': 'Web de la tienda', value: t.enlace || '' });
    var cod = h('input', { class: 'i', type: 'text', maxlength: '40', autocapitalize: 'characters', placeholder: 'Ej.: WODIA10', 'aria-label': 'Código de descuento', value: t.codigo || '' });
    var des = h('input', { class: 'i', type: 'text', maxlength: '80', placeholder: 'Ej.: 10 % en toda la web', 'aria-label': 'Qué descuento da', value: t.descuento || '' });
    var dst = h('button', { class: 'chip cp-f', type: 'button', 'aria-pressed': st.dest ? 'true' : 'false', text: '★ Destacada (sale arriba)' });
    dst.onclick = function () { st.dest = !st.dest; dst.setAttribute('aria-pressed', st.dest ? 'true' : 'false'); };
    var file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    var prev = h('div', { class: 'cp-fpic' });
    function pintaLogo() {
      prev.textContent = '';
      if (st.logo) prev.appendChild(h('img', { class: 'td-lg', src: st.logo, alt: 'Logo' }));
      prev.appendChild(h('div', { class: 'bar' }, [h('button', { class: 'btn sm', type: 'button', text: st.logo ? 'Cambiar logo' : 'Subir logo', onclick: function () { file.click(); } }),
        st.logo ? h('button', { class: 'btn sm ghost', type: 'button', text: 'Quitar', onclick: function () { st.logo = null; st.cambia = true; pintaLogo(); } }) : null]));
    }
    file.onchange = function () {
      var f = file.files && file.files[0]; if (!f) return;
      fileToLogo(f).then(function (d) { st.logo = d; st.cambia = true; pintaLogo(); }, function (e) { toast(e && e.message === 'tienda_logo' ? NB_MSG.tienda_logo : 'No se ha podido leer esa imagen.'); });
      file.value = '';
    };
    pintaLogo();
    var save = h('button', { class: 'btn pri wide', type: 'button', text: nueva ? 'Publicar tienda' : 'Guardar cambios' });
    var err = h('p', { class: 'cp-err', role: 'alert', hidden: true });
    function fallo(x, el) { err.textContent = x; err.hidden = false; if (el && el.focus) el.focus(); }
    save.onclick = function () {
      err.hidden = true;
      var n = nom.value.trim(), e = enl.value.trim();
      if (!n) return fallo(NB_MSG.tienda_sin_nombre, nom);
      if (!/^https?:\/\/\S+$/i.test(e)) { if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(e)) { e = 'https://' + e; enl.value = e; } else return fallo(NB_MSG.comp_enlace, enl); }
      busy(save, 'Guardando…');
      nbRpc('tienda_guardar', { p_id: nueva ? null : t.id, p_nombre: n, p_enlace: e, p_logo: st.cambia ? st.logo : null, p_logo_cambia: st.cambia,
        p_codigo: cod.value.trim(), p_descuento: des.value.trim(), p_destacada: st.dest }).then(function () {
        closeModal(); toast(nueva ? 'Tienda publicada ✓ Ya la ve todo el mundo' : 'Cambios guardados ✓'); return tdLoad();
      }).then(function () { render(); }, function (x) { unbusy(save); fallo(nbMsg(x)); });
    };
    function campo(lab, el, nota) { return h('label', { class: 'cp-fd' }, [h('span', { class: 'cp-fk', text: lab }), el, nota ? h('span', { class: 'muted small', text: nota }) : null]); }
    var formEl = h('div', { class: 'sheet cp-form' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: nueva ? 'Añadir tienda' : 'Editar tienda' }),
      campo('Nombre', nom),
      campo('Web de la tienda', enl, 'Pega el enlace de la tienda o de la sección que te interese.'),
      h('div', { class: 'cp-fd' }, [h('span', { class: 'cp-fk', text: 'Logo' }), prev, file]),
      campo('Código de descuento', cod, 'Opcional: solo si la marca os da uno.'),
      campo('¿Qué descuento da?', des, 'Opcional.'),
      h('div', { class: 'cp-fd' }, [h('div', { class: 'cp-fl' }, [dst])]),
      err, save,
      nueva ? null : h('button', { class: 'btn ghost danger wide', type: 'button', style: 'margin-top:8px', text: 'Borrar tienda', onclick: function () {
        closeModal();
        setTimeout(function () {
          ask({ title: 'Borrar tienda', text: 'Se quitará «' + t.nombre + '» para todos, con sus números de entradas. No se puede deshacer.', ok: 'Borrar', danger: true }).then(function (ok) {
            if (!ok) return;
            nbRpc('tienda_borrar', { p_id: t.id }).then(function () { TD.list = (TD.list || []).filter(function (x) { return x.id !== t.id; }); toast('Tienda borrada'); render(); }, function (e) { toast(nbMsg(e)); });
          });
        }, 60);
      } })
    ]);
    formEl.addEventListener('input', function () { err.hidden = true; });
    openModal(formEl);
  }
  /* ---------- Chat del alumno con su box (responde cualquier coach en nombre del box) ---------- */
  var CH = { box: null, sum: null, sumAsk: false, list: null, cur: null, alumno: null, msgs: [], last: 0, ts: null, more: false, loaded: false, esperando: false, sel: null, draft: {}, t: 0, tmp: 0, q: '' };
  function chOn() { return !!(CLOUD && boxIn()); }
  function chReset() {
    var b = BX.cur ? BX.cur.id : null;
    if (CH.box !== b) { CH.box = b; CH.sum = null; CH.list = null; CH.cur = null; CH.alumno = null; CH.msgs = []; CH.last = 0; CH.loaded = false; CH.draft = {}; }
  }
  function chSum() {
    if (!chOn()) return Promise.resolve();
    chReset(); var b = CH.box;
    return nbRpc('chat_resumen', { p_box: b }).then(function (r) { if (CH.box !== b || !r) return; CH.sum = r; chBadge();
      if (S.view === 'hoy' && !document.querySelector('.pu-ban') && pushBan()) rerender(false);  // mensaje nuevo: vuelve el aviso de activar las notificaciones
    }, function () {});
  }
  function chCount() { var s = CH.sum; if (!s || !chOn()) return 0; return boxCoach() ? (+s.esperando || 0) : (+s.sin_leer || 0); }
  function chLabel(n) { return n ? 'Mensajes: ' + (boxCoach() ? n + ' sin responder' : plural(n, 'nuevo', 'nuevos')) : 'Mensajes'; }
  // el número del icono se cambia sin volver a pintar la pantalla (por si estás escribiendo)
  function chBadge() {
    var b = document.querySelector('.chat-b'); if (!b) return;
    var n = chCount(), el = b.querySelector('.bell-n');
    if (!n) { if (el) el.remove(); }
    else { if (!el) { el = h('b', { class: 'bell-n' }); b.appendChild(el); } el.textContent = n > 9 ? '9+' : String(n); }
    b.setAttribute('aria-label', chLabel(n));
  }
  function chatBtn() {
    if (!chOn()) return null;
    chReset();
    if (!CH.sum && !CH.sumAsk) { CH.sumAsk = true; setTimeout(function () { chSum().then(function () { CH.sumAsk = false; }); }, 30); }
    var n = chCount();
    return h('button', { class: 'thm chat-b' + (S.view === 'chat' ? ' on' : ''), type: 'button', 'aria-label': chLabel(n), title: 'Mensajes', onclick: function () { chOpen(); } },
      [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.chat }), n ? h('b', { class: 'bell-n', text: n > 9 ? '9+' : String(n) }) : null]);
  }
  function chList() {
    if (!chOn()) return Promise.resolve();
    chReset(); var b = CH.box;
    return nbRpc('chat_lista', { p_box: b }).then(function (r) { if (CH.box === b) CH.list = r || []; }, function (e) { if (CH.box === b && !CH.list) CH.list = []; throw e; });
  }
  function chInConv() { return S.view === 'chat' && chOn() && (!boxCoach() || !!CH.alumno); }
  function chName(id) { var m = memOf(id); if (m) return memName(id); var c = (CH.list || []).filter(function (x) { return x.alumno === id; })[0]; return c && c.nombre ? c.nombre : 'Alumno'; }
  function chOpen() {
    if (!chOn()) return;
    if (S.view !== 'chat') S.chatRet = S.view;
    S.view = 'chat'; CH.cur = null; CH.alumno = boxCoach() ? null : nbUser().id; CH.msgs = []; CH.last = 0; CH.loaded = false; CH.sel = null;
    render(); scrTo(0);
    chList().then(function () {
      if (S.view !== 'chat') return;
      if (!boxCoach()) { var c = (CH.list || [])[0]; if (c) chGo(c.id, c.alumno); else { CH.loaded = true; rerender(false); } }
      else rerender(false);
    }, function (e) { toast(nbMsg(e)); rerender(false); });
    chTick();
  }
  // Abre una conversación (id vacío = todavía no hay mensajes con ese alumno)
  function chGo(id, alumno) {
    if (S.view !== 'chat') S.chatRet = S.view;
    S.view = 'chat'; CH.cur = id || null; CH.alumno = alumno || (boxCoach() ? '?' : nbUser().id); CH.msgs = []; CH.last = 0; CH.ts = null; CH.more = false; CH.sel = null; CH.esperando = false;
    CH.loaded = !id;
    render(); chBottom();
    if (id) chLoad(id);
    chTick();
  }
  function goChat(id, n) {
    if (!id || !CLOUD || !nbOn()) return;
    if (!BX.loaded || !BX.cur) { if ((n || 0) < 15) setTimeout(function () { goChat(id, (n || 0) + 1); }, 600); return; }
    if (!chOn()) return;
    chGo(id, null);
  }
  function chLoad(id) {
    return nbRpc('chat_ver', { p_chat: id }).then(function (r) {
      if (CH.cur !== id) return;
      CH.msgs = (r.mensajes || []).slice(); CH.last = CH.msgs.reduce(function (a, m) { return Math.max(a, +m.id || 0); }, 0);
      CH.ts = r.ahora; CH.more = CH.msgs.length >= 60; CH.esperando = !!r.esperando; CH.loaded = true;
      if (r.alumno) CH.alumno = r.alumno;
      var ta = $('#cm-ta'), keep = ta && document.activeElement === ta;
      if (keep) chRefill(true); else { render(); chBottom(); }
      chRead();
    }, function (e) { CH.loaded = true; toast(nbMsg(e)); if (/chat_no_existe/.test(String(e && e.message))) { CH.cur = null; CH.alumno = boxCoach() ? null : nbUser().id; } render(); });
  }
  function chMore(btn) {
    var id = CH.cur, first = CH.msgs.filter(function (m) { return !m.tmp; })[0]; if (!id || !first) return;
    busy(btn, 'Cargando…');
    var y0 = scrH() - scrY();
    nbRpc('chat_ver', { p_chat: id, p_antes: first.id }).then(function (r) {
      if (CH.cur !== id) return;
      var old = r.mensajes || [];
      CH.msgs = old.concat(CH.msgs); CH.more = old.length >= 60;
      chRefill(false);
      scrTo(scrH() - y0);
    }, function (e) { unbusy(btn); toast(nbMsg(e)); });
  }
  function chRead() {
    if (!CH.cur) return;
    var id = CH.cur;
    nbRpc('chat_leer', { p_chat: id }).then(function () {
      chSum();
    }, function () {});
  }
  // Nuevos mensajes y borrados desde la última vez
  function chPoll() {
    if (!CH.cur) {
      if (boxCoach()) return Promise.resolve();
      return chList().then(function () { var c = (CH.list || [])[0]; if (c && S.view === 'chat' && !CH.cur) { CH.cur = c.id; return chPoll(); } });
    }
    var id = CH.cur;
    return nbRpc('chat_ver', { p_chat: id, p_desde: CH.last, p_borr: CH.ts }).then(function (r) { if (CH.cur === id) chMerge(r); });
  }
  function chMerge(r) {
    var nuevos = 0, cambio = false, me = nbUser().id;
    if (r.ahora) CH.ts = r.ahora;
    if (!!r.esperando !== CH.esperando) { CH.esperando = !!r.esperando; cambio = true; }
    (r.mensajes || []).forEach(function (m) {
      var i = -1;
      for (var k = 0; k < CH.msgs.length; k++) if (CH.msgs[k].id === m.id) { i = k; break; }
      if (i >= 0) { if (!!CH.msgs[i].borrado !== !!m.borrado) { CH.msgs[i] = m; cambio = true; } return; }
      // el mío que aún sale como «Enviando…»
      if (m.autor === me) for (var t = 0; t < CH.msgs.length; t++) if (CH.msgs[t].tmp && CH.msgs[t].texto === m.texto) { CH.msgs.splice(t, 1); break; }
      CH.msgs.push(m); cambio = true; if (m.autor !== me) nuevos++;
      if (+m.id > CH.last) CH.last = +m.id;
    });
    if (cambio) { CH.msgs.sort(function (a, b) { return (a.tmp ? 1e15 + a.tmp : +a.id) - (b.tmp ? 1e15 + b.tmp : +b.id); }); chRefill(true); }
    if (nuevos && !document.hidden) chRead();
  }
  function chTick(now) {
    clearTimeout(CH.t);
    CH.t = setTimeout(function () {
      if (S.view !== 'chat' || !chOn()) return;
      var p = document.hidden ? Promise.resolve() : chInConv() ? chPoll() : chList().then(function () { if (S.view === 'chat' && !chInConv()) rerender(false); });
      p.then(function () { chTick(); }, function () { chTick(); });
    }, now ? 50 : chInConv() ? 4000 : 10000);
  }
  function chNearBottom() { return scrVH() + scrY() >= scrH() - 140; }
  function chBottom() { setTimeout(function () { scrTo(scrH()); }, 30); }
  function chRefill(stick) {
    var el = $('#cm-msgs'); if (!el) return;
    var low = chNearBottom();
    chFill(el);
    var pb = $('#cm-pend'); if (pb) pb.hidden = !(boxCoach() && CH.esperando);
    if (stick && low) chBottom();
  }
  function chHora(ts) { return anLocal(ts).hr; }
  function chDia(ts) { var d = anLocal(ts).d, t = todayStr(); return d === t ? 'Hoy' : d === addDays(t, -1) ? 'Ayer' : cap(anFecha(d)) + (d.slice(0, 4) !== t.slice(0, 4) ? ' de ' + d.slice(0, 4) : ''); }
  function chWhen(ts) { var d = anLocal(ts).d, t = todayStr(); if (d === t) return anLocal(ts).hr; if (d === addDays(t, -1)) return 'ayer'; if (d > addDays(t, -7)) return DLF[wd(d)].toLowerCase(); return dayNum(d) + '/' + (monIdx(d) + 1); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function chFill(el) {
    var coach = boxCoach(), me = nbUser().id, prevDay = '', prevKey = '';
    el.textContent = '';
    if (CH.more) el.appendChild(h('div', { class: 'cm-older' }, h('button', { class: 'btn sm ghost', type: 'button', text: 'Ver mensajes anteriores', onclick: function (ev) { chMore(ev.currentTarget); } })));
    if (!CH.msgs.length) {
      el.appendChild(h('div', { class: 'cm-empty' }, CH.loaded ? [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.chat }),
        h('p', { text: coach ? 'Todavía no os habéis escrito. Lo que pongas aquí le llegará a ' + chName(CH.alumno) + ' de parte de ' + BX.cur.nombre + '.' : '¿Tienes alguna duda? Escríbela aquí y te contestará un coach de ' + BX.cur.nombre + '.' })] : [h('p', { text: 'Cargando…' })]));
      return;
    }
    CH.msgs.forEach(function (m) {
      var day = m.tmp ? todayStr() : anLocal(m.creado).d;
      if (day !== prevDay) { el.appendChild(h('div', { class: 'cm-day' }, h('span', { text: m.tmp ? 'Hoy' : chDia(m.creado) }))); prevDay = day; prevKey = ''; }
      var mine = m.tmp || m.autor === me, right = coach ? !!m.de_box : !m.de_box;
      var key = (m.de_box ? 'b:' : 'a:') + (m.de_box ? m.nombre : '');
      var label = null;
      if (key !== prevKey && !mine) {
        if (coach && m.de_box) label = m.nombre || 'Coach';
        else if (!coach && m.de_box) label = BX.cur.nombre + (m.nombre ? ' · ' + m.nombre : '');
      }
      prevKey = mine ? 'yo' : key;
      var del = !!m.borrado, canDel = mine && !del && !m.tmp;
      var body = [del ? h('i', { class: 'cm-tx', text: 'Mensaje borrado' }) : h('span', { class: 'cm-tx', text: m.texto }), h('span', { class: 'cm-t', text: m.tmp ? (m.err ? 'No se ha enviado' : 'Enviando…') : chHora(m.creado) })];
      var bb = canDel ? h('button', { class: 'cm-bb', type: 'button', 'aria-expanded': CH.sel === m.id ? 'true' : 'false', 'aria-label': 'Tu mensaje de las ' + chHora(m.creado) + ': ' + m.texto + '. Pulsa para borrarlo', onclick: function () { CH.sel = CH.sel === m.id ? null : m.id; chRefill(false); } }, body)
        : h('div', { class: 'cm-bb' }, body);
      el.appendChild(h('div', { class: 'cm-m' + (right ? ' r' : '') + (mine ? ' me' : '') + (del ? ' del' : '') + (m.tmp ? ' tmp' : '') + (m.err ? ' err' : '') }, [
        label ? h('span', { class: 'cm-who', text: label }) : null, bb,
        canDel && CH.sel === m.id ? h('button', { class: 'btn sm danger cm-delb', type: 'button', text: 'Borrar mensaje', onclick: function () { chDel(m); } }) : null
      ]));
    });
  }
  function chDel(m) {
    ask({ title: 'Borrar mensaje', text: 'Se quitará el texto para todos y quedará «Mensaje borrado». No se puede deshacer.', ok: 'Borrar', danger: true }).then(function (ok) {
      if (!ok) return;
      nbRpc('chat_borrar', { p_id: m.id }).then(function () { m.borrado = true; m.texto = ''; CH.sel = null; chRefill(false); }, function (e) { toast(nbMsg(e)); });
    });
  }
  function chSend(ta, btn) {
    var v = ta.value.replace(/^\s+|\s+$/g, '');
    if (!v || !chOn()) return;
    if (v.length > 2000) { toast(NB_MSG.mensaje_largo); return; }
    var coach = boxCoach(), alumno = coach ? CH.alumno : null, box = BX.cur.id, key = CH.alumno || '';
    if (coach && (!alumno || alumno === '?')) return;
    var tmp = { tmp: ++CH.tmp, texto: v, de_box: coach, autor: nbUser().id, creado: new Date().toISOString() };
    CH.msgs.push(tmp); CH.loaded = true;
    ta.value = ''; CH.draft[key] = ''; ta.style.height = ''; btn.disabled = true; ta.focus();
    chRefill(false); chBottom();
    nbRpc('chat_enviar', { p_box: box, p_alumno: alumno, p_texto: v }).then(function (r) {
      if (CH.box !== box) return;
      var dup = CH.msgs.some(function (m) { return m.id === r.id; });
      if (dup) CH.msgs = CH.msgs.filter(function (m) { return m !== tmp; });
      else { tmp.id = r.id; tmp.creado = r.creado; delete tmp.tmp; }
      if (+r.id > CH.last && !CH.msgs.some(function (m) { return m.id > CH.last && m.id !== r.id && !m.tmp; })) CH.last = Math.max(CH.last, +r.id);
      if (!CH.cur) { CH.cur = r.chat_id; CH.ts = r.creado; }
      if (coach) CH.esperando = false;
      chRefill(true); chSum();
    }, function (e) {
      CH.msgs = CH.msgs.filter(function (m) { return m !== tmp; });
      if (!ta.value) { ta.value = v; CH.draft[key] = v; ta.dispatchEvent(new Event('input')); }
      chRefill(false); toast(nbMsg(e));
    });
  }
  function chBack() { S.view = S.chatRet && S.chatRet !== 'chat' ? S.chatRet : 'hoy'; CH.cur = null; CH.alumno = null; clearTimeout(CH.t); render(); scrTo(0); }
  function viewChat() {
    chReset();
    if (!chOn()) { var w = h('div', { class: 'bx cm' }); w.appendChild(h('div', { class: 'empty', style: 'margin-top:18px', text: 'El chat es para hablar con tu box. Entra en un box para usarlo.' })); return w; }
    return chInConv() ? chConvEl() : chInboxEl();
  }
  // Coach: todas las conversaciones del box
  function chInboxEl() {
    var wrap = h('div', { class: 'bx cm' });
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Mensajes' }),
      h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: chBack })]));
    wrap.appendChild(h('p', { class: 'muted small cm-intro', text: 'Lo que tus alumnos escriben a ' + BX.cur.nombre + '. Cualquier coach puede responder en nombre del box.' }));
    wrap.appendChild(h('div', { class: 'bar', style: 'margin-bottom:12px' }, [h('button', { class: 'btn sm pri', type: 'button', text: '+ Escribir a un alumno', onclick: chNew })]));
    var L = CH.list;
    if (!L) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return wrap; }
    if (!L.length) { wrap.appendChild(h('div', { class: 'empty', text: 'Todavía no hay mensajes. Cuando un alumno escriba al box, te saldrá aquí.' })); return wrap; }
    var q = null, rows = [];
    if (L.length > 6) {
      q = h('input', { class: 'i cm-q', type: 'search', placeholder: 'Buscar alumno', 'aria-label': 'Buscar alumno', autocomplete: 'off', value: CH.q || '' });
      wrap.appendChild(q);
    }
    function row(c) {
      var m = c.ultimo_msg || {}, who = m.mio ? 'Tú: ' : m.de_box && m.nombre ? m.nombre + ': ' : '';
      var prev = m.borrado ? who + 'mensaje borrado' : who + (m.texto || '');
      var b = h('button', { class: 'cm-r' + (c.sin_leer ? ' new' : ''), type: 'button', onclick: function () { chGo(c.id, c.alumno); } }, [
        memAvatar(c.alumno, 'sm'),
        h('span', { class: 'cm-rm' }, [
          h('span', { class: 'cm-rt' }, [h('b', { text: chName(c.alumno) }), h('i', { text: chWhen(c.ultimo) })]),
          h('span', { class: 'cm-rp' }, [h('span', { class: 'cm-rx' + (m.borrado ? ' del' : ''), text: prev }), c.sin_leer ? h('b', { class: 'cm-n', 'aria-label': plural(c.sin_leer, 'mensaje sin leer', 'mensajes sin leer'), text: c.sin_leer > 99 ? '99+' : String(c.sin_leer) }) : null])
        ])
      ]);
      b.dataset.n = norm(chName(c.alumno));
      rows.push(b); return b;
    }
    var pend = L.filter(function (c) { return c.esperando; }), rest = L.filter(function (c) { return !c.esperando; });
    var card = h('div', { class: 'card cm-list' });
    if (pend.length) { card.appendChild(h('div', { class: 'rk-h cm-sh pend' }, 'Sin responder (' + pend.length + ')')); pend.forEach(function (c) { card.appendChild(row(c)); }); }
    else card.appendChild(h('p', { class: 'cm-ok', text: '✓ Todo respondido' }));
    if (rest.length) { card.appendChild(h('div', { class: 'rk-h cm-sh' }, 'Respondidas')); rest.forEach(function (c) { card.appendChild(row(c)); }); }
    wrap.appendChild(card);
    var none = h('p', { class: 'muted small', hidden: true, style: 'margin:10px 2px', text: 'Ningún alumno coincide.' });
    wrap.appendChild(none);
    if (q) {
      var f = function () { var v = norm(q.value); CH.q = q.value; var n = 0; rows.forEach(function (r) { r.hidden = !!v && r.dataset.n.indexOf(v) < 0; if (!r.hidden) n++; }); none.hidden = n > 0; };
      q.addEventListener('input', f); f();
    }
    return wrap;
  }
  // Coach: elegir a qué alumno escribir
  function chNew() {
    var al = boxMembers().filter(function (m) { return m.rol === 'alumno'; }).sort(function (a, b) { return memFull(a).localeCompare(memFull(b), 'es'); });
    if (!al.length) { toast('Todavía no hay alumnos en el box.'); return; }
    var rows = al.map(function (m) {
      var b = h('button', { class: 'ind-al', type: 'button' }, [memAvatar(m.user_id, 'sm'), h('span', { class: 'ind-aln', text: memFull(m) }), h('span', { class: 'cm-go', 'aria-hidden': 'true', text: '›' })]);
      b.dataset.n = norm(memFull(m));
      b.onclick = function () { closeModal(); var c = (CH.list || []).filter(function (x) { return x.alumno === m.user_id; })[0]; chGo(c ? c.id : null, m.user_id); };
      return b;
    });
    var search = al.length > 8 ? h('input', { class: 'i ind-q', type: 'search', placeholder: 'Buscar alumno', 'aria-label': 'Buscar alumno', autocomplete: 'off' }) : null;
    if (search) search.oninput = function () { var q = norm(search.value); rows.forEach(function (r) { r.hidden = !!q && r.dataset.n.indexOf(q) < 0; }); };
    openModal(h('div', { class: 'sheet ind-send' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: function () { closeModal(); } }),
      h('h3', { text: 'Escribir a un alumno' }),
      h('p', { class: 'muted', style: 'margin:0 0 12px', text: 'Le escribes en nombre de ' + BX.cur.nombre + '. Los demás coaches también verán la conversación.' }),
      search, h('div', { class: 'ind-als' }, rows)
    ]));
  }
  // Una conversación
  function chConvEl() {
    var coach = boxCoach(), name = coach ? (CH.alumno === '?' ? 'Cargando…' : chName(CH.alumno)) : BX.cur.nombre;
    var wrap = h('div', { class: 'bx cm cm-conv' });
    var back = coach ? h('button', { class: 'btn sm', type: 'button', text: '‹ Mensajes', onclick: function () { CH.cur = null; CH.alumno = null; CH.sel = null; render(); scrTo(0); chList().then(function () { rerender(false); }, function () {}); chTick(); } })
      : h('button', { class: 'btn sm', type: 'button', text: '‹ Volver', onclick: chBack });
    wrap.appendChild(h('div', { class: 'cm-hd' }, [back,
      coach && CH.alumno !== '?' ? memAvatar(CH.alumno, 'sm') : !coach ? h('span', { class: 'cm-bx', 'aria-hidden': 'true', html: ICON.box || ICON.chat }) : null,
      h('div', { class: 'cm-hn' }, [h('b', { text: name }), h('span', { class: 'muted small', text: coach ? 'Le respondes en nombre de ' + BX.cur.nombre : 'Te responde cualquier coach del box' })])]));
    if (coach) {
      var pb = h('div', { class: 'cm-pend', id: 'cm-pend' }, [h('span', { text: 'Sin responder' }), h('button', { class: 'btn sm ghost', type: 'button', text: 'Marcar como respondida', onclick: function (ev) {
        var id = CH.cur, b = ev.currentTarget; if (!id) return; busy(b, '…');
        nbRpc('chat_atendido', { p_chat: id }).then(function () { CH.esperando = false; unbusy(b); pb.hidden = true; toast('Marcada como respondida ✓'); chSum(); }, function (e) { unbusy(b); toast(nbMsg(e)); });
      } })]);
      pb.hidden = !CH.esperando; wrap.appendChild(pb);
    }
    var list = h('div', { class: 'cm-msgs', id: 'cm-msgs', role: 'log', 'aria-live': 'polite', 'aria-label': 'Mensajes' });
    chFill(list); wrap.appendChild(list);
    var key = CH.alumno || '';
    var ta = h('textarea', { class: 'i cm-ta', id: 'cm-ta', rows: '1', maxlength: '2000', placeholder: coach ? 'Escribe a ' + name + '…' : 'Escribe tu duda…', 'aria-label': 'Escribe un mensaje' });
    ta.value = CH.draft[key] || '';
    var send = h('button', { class: 'btn pri cm-send', type: 'button', 'aria-label': 'Enviar', title: 'Enviar', html: ICON.send });
    var cnt = h('span', { class: 'cm-cnt', 'aria-live': 'polite' });
    function grow() {
      ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 150) + 'px';
      send.disabled = !ta.value.trim() || (coach && CH.alumno === '?');
      var n = ta.value.length; cnt.textContent = n > 1800 ? n + ' / 2000' : ''; cnt.hidden = n <= 1800;
    }
    ta.addEventListener('input', function () { CH.draft[key] = ta.value; grow(); });
    ta.addEventListener('keydown', function (e) {
      var fine = false; try { fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches; } catch (x) {}
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && (fine || e.metaKey || e.ctrlKey)) { e.preventDefault(); chSend(ta, send); }
    });
    send.addEventListener('click', function () { chSend(ta, send); });
    wrap.appendChild(h('div', { class: 'cm-comp' }, [h('div', { class: 'cm-cw' }, [ta, send]), cnt]));
    setTimeout(grow, 0);
    return wrap;
  }
  /* ---------- Gráficas del resumen del administrador (azul: en un box · naranja: por su cuenta) ---------- */
  // Apunta el día en que se abre la app (una vez al día por dispositivo), para la gráfica de gente activa por semana
  function actHoy() {
    if (!CLOUD || !nbOn()) return;
    var k = nbUser().id + '|' + todayStr(), v = null;
    try { v = localStorage.getItem('cf_act'); } catch (e) {}
    if (v === k) return;
    nbRpc('actividad_hoy').then(function () { try { localStorage.setItem('cf_act', k); } catch (e) {} }, function () {});
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function sv(tag, at, kids) {
    var el = document.createElementNS(SVGNS, tag), k;
    for (k in at) if (at[k] != null) el.setAttribute(k, at[k]);
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function chMax(v) { if (v <= 4) return 4; var x = v / 2, p = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), m = x / p; return 2 * (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  var CH_SER = [['box', 'En un box', 'var(--sv1)'], ['libre', 'Por su cuenta', 'var(--sv2)']];
  function chLegend(kind) {
    return h('div', { class: 'ch-lg' }, CH_SER.map(function (s) {
      return h('span', null, [h('i', { class: 'ch-k ' + kind, style: 'background:' + s[2], 'aria-hidden': 'true' }), s[1]]);
    }));
  }
  function chTip(box) { var t = box.querySelector('.ch-tip'); if (!t) { t = h('div', { class: 'ch-tip', role: 'status' }); box.appendChild(t); } return t; }
  function chTipShow(box, x, y, title, d) {
    var t = chTip(box); t.textContent = '';
    t.appendChild(h('b', { class: 'ch-tt', text: title }));
    CH_SER.forEach(function (s) { t.appendChild(h('span', { class: 'ch-tr' }, [h('strong', { text: String(d[s[0]] || 0) }), h('i', { class: 'ch-k line', style: 'background:' + s[2] }), s[1]])); });
    t.hidden = false;
    var bw = box.clientWidth, tw = t.offsetWidth, th = t.offsetHeight;
    t.style.left = Math.max(0, Math.min(bw - tw, x - tw / 2)) + 'px';
    t.style.top = Math.max(0, y - th - 10) + 'px';
  }
  // Con el dedo (iPad, móvil) el detalle se queda puesto hasta que tocas fuera
  var chOffFn = null;
  function chLeave(off) { return function (ev) { if (ev && ev.pointerType === 'touch') return; off(); }; }
  document.addEventListener('pointerdown', function (ev) { if (chOffFn && !(ev.target.closest && ev.target.closest('.ch-hit,.adm-rpb i'))) { var f = chOffFn; chOffFn = null; f(); } }, true);
  function chTipHide(box) { var t = box.querySelector('.ch-tip'); if (t) t.hidden = true; }
  function chTable(head, rows) {
    return h('details', { class: 'ch-tb' }, [h('summary', { text: 'Ver los números' }), h('table', null, [
      h('thead', null, h('tr', null, head.map(function (x) { return h('th', { text: x }); }))),
      h('tbody', null, rows.map(function (r) { return h('tr', null, r.map(function (x) { return h('td', { text: String(x) }); })); }))
    ])]);
  }
  // Columnas apiladas: cuentas nuevas por mes
  function chCols(box, data, opt) {
    opt = opt || {};
    var unit = opt.unit || ['cuenta nueva', 'cuentas nuevas'];
    box.querySelectorAll('svg').forEach(function (x) { x.remove(); });
    var W = Math.max(260, box.clientWidth || 320), H = 184, m = { l: 26, r: 4, t: 18, b: 22 }, pw = W - m.l - m.r, ph = H - m.t - m.b, n = data.length || 1;
    var tot = data.map(function (d) { return (+d.box || 0) + (+d.libre || 0); }), max = chMax(Math.max.apply(null, tot.concat([1]))), band = pw / n, bw = Math.min(24, band * 0.62);
    var y = function (v) { return m.t + ph - v / max * ph; };
    var svg = sv('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class: 'ch-svg', role: 'img', 'aria-label': (opt.aria || 'Cuentas nuevas por mes') + ': ' + data.map(function (d, i) { return d.full + ' ' + tot[i]; }).join(', ') });
    [0, max / 2, max].forEach(function (t) {
      svg.appendChild(sv('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'ch-grid' }));
      svg.appendChild(sv('text', { x: m.l - 6, y: y(t) + 4, class: 'ch-ax', 'text-anchor': 'end' }, [String(t)]));
    });
    var iMax = tot.indexOf(Math.max.apply(null, tot)), cols = [];
    data.forEach(function (d, i) {
      var x = m.l + band * i + (band - bw) / 2, b = +d.box || 0, l = +d.libre || 0, g = sv('g', { class: 'ch-col' });
      var segs = [[b, 'var(--sv1)'], [l, 'var(--sv2)']].filter(function (s) { return s[0] > 0; }), base = m.t + ph;
      segs.forEach(function (s, k) {
        var hgt = s[0] / max * ph - (k > 0 ? 2 : 0), top = base - hgt, r = k === segs.length - 1 ? Math.min(4, hgt, bw / 2) : 0;
        if (hgt <= 0) return;
        g.appendChild(sv('path', { d: 'M' + x + ',' + base + 'V' + (top + r) + (r ? 'Q' + x + ',' + top + ' ' + (x + r) + ',' + top : '') + 'H' + (x + bw - r) + (r ? 'Q' + (x + bw) + ',' + top + ' ' + (x + bw) + ',' + (top + r) : '') + 'V' + base + 'Z', fill: s[1] }));
        base = top - (k < segs.length - 1 ? 2 : 0);
      });
      if (tot[i] > 0 && (i === n - 1 || i === iMax)) g.appendChild(sv('text', { x: x + bw / 2, y: y(tot[i]) - 5, class: 'ch-val', 'text-anchor': 'middle' }, [String(tot[i])]));
      if (opt.every ? (n - 1 - i) % opt.every === 0 : (band >= 22 || (n - 1 - i) % 2 === 0)) svg.appendChild(sv('text', { x: x + bw / 2, y: H - 6, class: 'ch-ax', 'text-anchor': 'middle' }, [d.lab]));
      svg.appendChild(g); cols.push(g);
      var hit = sv('rect', { x: m.l + band * i, y: m.t, width: band, height: ph, fill: 'transparent', tabindex: '0', class: 'ch-hit', 'aria-label': d.full + ': ' + b + ' en un box, ' + l + ' por su cuenta' });
      function on() { chOffFn = off; cols.forEach(function (c, j) { c.classList.toggle('dim', j !== i); }); chTipShow(box, x + bw / 2, y(Math.max(tot[i], 0)), d.full + ' · ' + plural(tot[i], unit[0], unit[1]), d); }
      function off() { cols.forEach(function (c) { c.classList.remove('dim'); }); chTipHide(box); }
      hit.addEventListener('pointerenter', on); hit.addEventListener('focus', on); hit.addEventListener('pointerleave', chLeave(off)); hit.addEventListener('blur', off);
      svg.appendChild(hit);
    });
    svg.appendChild(sv('line', { x1: m.l, x2: W - m.r, y1: m.t + ph, y2: m.t + ph, class: 'ch-base' }));
    box.insertBefore(svg, box.firstChild);
  }
  // Líneas: gente que ha abierto la app cada semana
  function chLines(box, data) {
    box.querySelectorAll('svg').forEach(function (x) { x.remove(); });
    var W = Math.max(260, box.clientWidth || 320), H = 184, m = { l: 26, r: 30, t: 14, b: 22 }, pw = W - m.l - m.r, ph = H - m.t - m.b, n = data.length;
    var max = chMax(Math.max.apply(null, data.map(function (d) { return Math.max(+d.box || 0, +d.libre || 0); }).concat([1])));
    var x = function (i) { return n === 1 ? m.l + pw / 2 : m.l + i * pw / (n - 1); }, y = function (v) { return m.t + ph - v / max * ph; };
    var svg = sv('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class: 'ch-svg', role: 'img', 'aria-label': 'Gente activa por semana: ' + data.map(function (d) { return 'semana del ' + d.lab + ', ' + (d.box || 0) + ' en un box y ' + (d.libre || 0) + ' por su cuenta'; }).join('; ') });
    [0, max / 2, max].forEach(function (t) {
      svg.appendChild(sv('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'ch-grid' }));
      svg.appendChild(sv('text', { x: m.l - 6, y: y(t) + 4, class: 'ch-ax', 'text-anchor': 'end' }, [String(t)]));
    });
    var lab = n <= 4 ? data.map(function (_, i) { return i; }) : [0, Math.floor((n - 1) / 2), n - 1];
    lab.forEach(function (i) { svg.appendChild(sv('text', { x: x(i), y: H - 6, class: 'ch-ax', 'text-anchor': n === 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, [data[i].lab])); });
    var cross = sv('line', { y1: m.t, y2: m.t + ph, class: 'ch-cross', visibility: 'hidden' });
    svg.appendChild(cross);
    var ends = [];
    CH_SER.forEach(function (s) {
      if (n > 1) svg.appendChild(sv('path', { d: data.map(function (d, i) { return (i ? 'L' : 'M') + x(i) + ',' + y(+d[s[0]] || 0); }).join(''), class: 'ch-line', stroke: s[2] }));
      var li = n - 1, v = +data[li][s[0]] || 0;
      svg.appendChild(sv('circle', { cx: x(li), cy: y(v), r: 4, fill: s[2], class: 'ch-dot' }));
      ends.push(y(v));
    });
    // el número al final de cada línea (si se pisan, se quedan en la leyenda y al pasar el dedo)
    if (Math.abs(ends[0] - ends[1]) >= 13) CH_SER.forEach(function (s, k) { svg.appendChild(sv('text', { x: x(n - 1) + 8, y: ends[k] + 4, class: 'ch-val' }, [String(+data[n - 1][s[0]] || 0)])); });
    var hit = sv('rect', { x: m.l - 10, y: m.t, width: pw + 20, height: ph, fill: 'transparent', tabindex: '0', class: 'ch-hit', 'aria-label': 'Gente activa por semana. Usa las flechas para ir semana a semana.' }), cur = n - 1;
    function show(i) {
      cur = Math.max(0, Math.min(n - 1, i)); chOffFn = off;
      cross.setAttribute('x1', x(cur)); cross.setAttribute('x2', x(cur)); cross.setAttribute('visibility', 'visible');
      var d = data[cur]; chTipShow(box, x(cur), y(Math.max(+d.box || 0, +d.libre || 0)), 'Semana del ' + d.lab, d);
    }
    function off() { cross.setAttribute('visibility', 'hidden'); chTipHide(box); }
    hit.addEventListener('pointermove', function (ev) {
      var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * (W / r.width);
      show(n === 1 ? 0 : Math.round((px - m.l) / (pw / (n - 1))));
    });
    hit.addEventListener('pointerdown', function (ev) { var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * (W / r.width); show(n === 1 ? 0 : Math.round((px - m.l) / (pw / (n - 1)))); });
    hit.addEventListener('pointerleave', chLeave(off)); hit.addEventListener('blur', off); hit.addEventListener('focus', function () { show(cur); });
    hit.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); show(cur + (ev.key === 'ArrowRight' ? 1 : -1)); } });
    svg.appendChild(hit);
    box.insertBefore(svg, box.firstChild);
  }
  function chMonths(R) {
    var now = todayStr().slice(0, 7), first = R.primera_alta && R.primera_alta < now ? R.primera_alta : now, ms = [], k = now, by = {};
    (R.altas || []).forEach(function (a) { by[a.mes] = a; });
    for (var i = 0; i < 12; i++) { ms.unshift(k); if (k <= first) break; var yy = +k.slice(0, 4), mm = +k.slice(5, 7) - 1; if (mm < 1) { mm = 12; yy--; } k = yy + '-' + ('0' + mm).slice(-2); }
    return ms.map(function (mk) { var a = by[mk] || {}, mi = +mk.slice(5, 7) - 1; return { k: mk, lab: MN[mi].slice(0, 3), full: MN[mi] + ' ' + mk.slice(0, 4), box: +a.box || 0, libre: +a.libre || 0 }; });
  }
  function chWeeks(R) {
    var by = {}, cur = monday(todayStr()), start = R.actividad_desde ? monday(String(R.actividad_desde).slice(0, 10)) : cur, ws = [], k = cur;
    (R.semanas || []).forEach(function (w) { by[w.semana] = w; });
    for (var i = 0; i < 12; i++) { ws.unshift(k); if (k <= start) break; k = addDays(k, -7); }
    return ws.map(function (wk) { var w = by[wk] || {}; return { k: wk, lab: shortD(wk), box: +w.box || 0, libre: +w.libre || 0 }; });
  }
  function drawAdminCharts() {
    Array.prototype.forEach.call(document.querySelectorAll('.ch-box[data-ch]'), function (b) { if (b._data) (b.dataset.ch === 'cols' ? chCols : chLines)(b, b._data, b._opt); });
  }
  var chRz = 0;
  window.addEventListener('resize', function () { clearTimeout(chRz); chRz = setTimeout(function () { if (S.view === 'admin') drawAdminCharts(); }, 150); });
  /* ---------- Administración de Wodia: la cuenta de administrador es solo para gestionar ---------- */
  // Pestañas del administrador: Resumen (visitas y altas), Boxes, Cuentas, Ejercicios y Tribu. Nada de entrenos propios.
  var ADM_VIEWS = { admin: 1, abox: 1, acta: 1, conta: 1, adudas: 1, anuevos: 1, ex: 1, compes: 1, perfil: 1, avisos: 1 };
  var ADM_TABS = { admin: 1, abox: 1, acta: 1, adudas: 1, anuevos: 1 };
  function admCached() { try { var u = nbUser(); return !!u && localStorage.getItem('cf_admin') === u.id; } catch (e) { return false; } }
  function admMode() { if (!CLOUD || !nbOn()) return false; if (!BX.loaded) return admCached(); return !!BX.admin; }
  function admRemember() { try { var u = nbUser(); if (!u) return; if (BX.admin) localStorage.setItem('cf_admin', u.id); else if (localStorage.getItem('cf_admin') === u.id) localStorage.removeItem('cf_admin'); } catch (e) {} }
  function admForget() { BX.adm = null; BX.admRes = null; BX.admCt = null; BX.admDu = null; BX.admEj = null; BX.admPet = null; }
  // Carga lo que necesita cada pantalla; mientras, «Cargando…»
  function admEnsure(wrap, need) {
    var falta = (need.res && !BX.admRes) || (need.box && !BX.adm) || (need.ct && !BX.admCt) || (need.du && !BX.admDu) || (need.ej && !BX.admEj) || (need.pet && !BX.admPet);
    if (!falta) return false;
    wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' }));
    if (!BX.admLd) {
      BX.admLd = true; BX.admErr = '';
      var p = [];
      if (need.res && !BX.admRes) p.push(nbRpc('admin_resumen').then(function (j) { BX.admRes = j && typeof j === 'object' ? j : {}; }));
      if (need.box && !BX.adm) p.push(nbRpc('admin_boxes').then(function (j) { BX.adm = Array.isArray(j) ? j : []; }));
      if (need.ct && !BX.admCt) p.push(nbRpc('admin_cuentas').then(function (j) { BX.admCt = Array.isArray(j) ? j : []; }));
      if (need.du && !BX.admDu) p.push(nbRpc('admin_dudas').then(function (j) { BX.admDu = Array.isArray(j) ? j : []; }));
      if (need.ej && !BX.admEj) p.push(nbRpc('admin_ej_nuevos').then(function (j) { BX.admEj = Array.isArray(j) ? j : []; }));
      // (si la base aún no tiene las peticiones, la lista sale vacía y no falla nada)
      if (need.pet && !BX.admPet) p.push(nbRpc('admin_peticiones').then(function (j) { BX.admPet = Array.isArray(j) ? j : []; }, function () { BX.admPet = []; }));
      Promise.all(p).catch(function (e) { BX.admErr = nbMsg(e); }).then(function () {
        BX.admLd = false; BX.admAt = Date.now();
        if (need.res && !BX.admRes) BX.admRes = {};
        if (need.box && !BX.adm) BX.adm = [];
        if (need.ct && !BX.admCt) BX.admCt = [];
        if (need.du && !BX.admDu) BX.admDu = [];
        if (need.ej && !BX.admEj) BX.admEj = [];
        if (need.pet && !BX.admPet) BX.admPet = [];
        if (ADM_TABS[S.view]) rerender(true);
      });
    }
    return true;
  }
  function admReload() { admForget(); BX.admErr = ''; render(); }
  function admHead(title, sub) {
    return h('div', { class: 'ed-top adm-top', style: 'margin-top:18px' }, [
      h('div', { class: 'adm-tt' }, [h('h2', { class: 'h', style: 'margin:0', text: title }), sub ? h('p', { class: 'muted small adm-sub', text: sub }) : null]),
      h('button', { class: 'btn sm ghost', type: 'button', text: '↻ Actualizar', 'aria-label': 'Actualizar los datos', onclick: admReload })]);
  }
  function admErrEl() { return BX.admErr ? h('div', { class: 'hoy-empty' }, [h('p', { text: BX.admErr }), h('button', { class: 'btn', type: 'button', text: 'Reintentar', onclick: admReload })]) : null; }
  function admSolo(wrap) { if (BX.admin || !BX.loaded) return false; wrap.appendChild(h('div', { class: 'empty', text: 'Esta parte es solo para el administrador.' })); return true; }
  function admWhen(ts) { if (!ts) return 'nunca'; var d = (Date.now() - new Date(ts).getTime()) / 864e5; return d < 45 ? agoText(ts) : 'el ' + admFecha(ts); }
  function admFecha(ts) { var l = anLocal(ts); return shortD(l.d) + ' ' + l.d.slice(0, 4); }
  function admActivo(ts) { return !!ts && Date.now() - new Date(ts).getTime() < 30 * 864e5; }
  // Dónde está una cuenta: «Alumna en CrossBox Norte», «Ha pedido entrar en…», «Por su cuenta»
  function admDonde(boxes) {
    var L = Array.isArray(boxes) ? boxes : [];
    if (!L.length) return 'Por su cuenta';
    return L.map(function (b) { return (b.rol === 'coach' ? 'Coach en ' : b.rol === 'alumno' ? 'Alumno en ' : 'Ha pedido entrar en ') + b.box + (b.pausado ? ' (en pausa)' : ''); }).join(' · ');
  }
  // Recuadro con una cifra: con barrita de activos (meter) o con una línea debajo
  function admTile(n, lab, act, word) {
    n = +n || 0;
    if (word === undefined) return h('div', { class: 'adm-t' }, [h('b', { text: String(n) }), h('span', { class: 'adm-tl', text: lab }), act ? h('span', { class: 'adm-ts', text: act }) : null]);
    act = Math.min(+act || 0, n);
    return h('div', { class: 'adm-t' }, [h('b', { text: String(n) }), h('span', { class: 'adm-tl', text: lab }),
      h('span', { class: 'adm-mt', 'aria-hidden': 'true' }, h('i', { style: 'width:' + (n ? Math.round(act / n * 100) : 0) + '%' })),
      h('span', { class: 'adm-ts', text: n ? act + ' de ' + n + ' ' + word : 'nadie aún' })]);
  }
  function admDays(R) {
    var by = {}, hoy = todayStr(), out = [];
    (R.dias || []).forEach(function (d) { by[d.dia] = d; });
    for (var i = 29; i >= 0; i--) { var k = addDays(hoy, -i), d = by[k] || {}; out.push({ k: k, lab: shortD(k), full: (i === 0 ? 'Hoy, ' : i === 1 ? 'Ayer, ' : '') + DN[wd(k)].toLowerCase() + ' ' + shortD(k), box: +d.box || 0, libre: +d.libre || 0 }); }
    return out;
  }
  function admChart(kind, data, opt) { var b = h('div', { class: 'ch-box', 'data-ch': kind }); b._data = data; b._opt = opt || null; return b; }
  // Visitas: quién abre Wodia cada día y cada semana
  function admVisitasEl(R) {
    var V = R.visitas || {}, days = admDays(R), weeks = chWeeks(R);
    var desde = R.actividad_desde ? ' · se cuenta desde el ' + shortD(String(R.actividad_desde).slice(0, 10)) : '';
    return h('div', { class: 'card adm-sec adm-vis' }, [
      h('div', { class: 'adm-rh' }, [h('h3', { class: 'bx-h3', style: 'margin:0', text: 'Visitas' }), h('span', { class: 'muted small', text: 'Personas distintas que han abierto Wodia' + desde })]),
      h('div', { class: 'adm-ts4' }, [admTile(V.hoy, 'Hoy'), admTile(V.ayer, 'Ayer'), admTile(V.semana, 'Últimos 7 días'), admTile(V.mes, 'Últimos 30 días')]),
      h('div', { class: 'ch' }, [h('div', { class: 'ch-h' }, [h('b', { text: 'Cada día' }), h('span', { class: 'muted small', text: 'Los últimos 30 días' })]), chLegend('rect'),
        admChart('cols', days, { aria: 'Personas que han abierto Wodia cada día', unit: ['persona', 'personas'], every: 7 }),
        chTable(['Día', 'En un box', 'Por su cuenta', 'Total'], days.slice().reverse().map(function (d) { return [d.full, d.box, d.libre, d.box + d.libre]; }))]),
      h('div', { class: 'ch' }, [h('div', { class: 'ch-h' }, [h('b', { text: 'Cada semana' }), h('span', { class: 'muted small', text: 'Personas que la han abierto esa semana' })]), chLegend('line'),
        admChart('lines', weeks),
        weeks.length < 3 ? h('p', { class: 'muted small', style: 'margin:6px 0 0', text: 'Cada semana se añade un punto: en unas semanas verás cómo evoluciona.' }) : null,
        chTable(['Semana del', 'En un box', 'Por su cuenta'], weeks.slice().reverse().map(function (d) { return [d.lab, d.box, d.libre]; }))])
    ]);
  }
  // Altas: cuentas nuevas (las últimas, con dónde están) y por mes
  function admAltasEl(R) {
    var months = chMonths(R), L = R.ultimas_altas || [], lim = BX.admAltMore ? L.length : Math.min(L.length, 5);
    var list = h('div', { class: 'adm-alts' }, L.slice(0, lim).map(function (x) {
      return h('div', { class: 'adm-u' }, [
        h('span', { class: 'adm-un' }, [h('b', { text: x.nombre || 'Sin nombre' }), h('span', { class: 'muted small', text: x.email }), h('span', { class: 'adm-dn small', text: admDonde(x.boxes) })]),
        h('span', { class: 'muted small adm-when', text: agoText(x.alta) })]);
    }));
    return h('div', { class: 'card adm-sec adm-alt' }, [
      h('div', { class: 'adm-rh' }, [h('h3', { class: 'bx-h3', style: 'margin:0', text: 'Altas' }), h('span', { class: 'muted small', text: 'Cuentas nuevas en Wodia' })]),
      h('div', { class: 'adm-ts4 adm-ts3' }, [admTile(R.altas_hoy, 'Hoy'), admTile(R.altas_7, 'Últimos 7 días'), admTile(R.altas_30, 'Últimos 30 días')]),
      h('div', { class: 'rk-h', style: 'margin-top:14px', text: 'Las últimas' }),
      L.length ? list : h('p', { class: 'muted small', text: 'Todavía no se ha dado de alta nadie.' }),
      L.length > lim ? h('button', { class: 'btn sm ghost', type: 'button', style: 'margin-top:6px', text: 'Ver más (' + L.length + ')', onclick: function () { BX.admAltMore = true; render(); } }) : null,
      h('div', { class: 'ch', style: 'margin-top:14px' }, [h('div', { class: 'ch-h' }, [h('b', { text: 'Cada mes' }), h('span', { class: 'muted small', text: 'Según dónde están ahora' })]), chLegend('rect'),
        admChart('cols', months),
        chTable(['Mes', 'En un box', 'Por su cuenta', 'Total'], months.slice().reverse().map(function (d) { return [d.full, d.box, d.libre, d.box + d.libre]; }))])
    ]);
  }
  // Cuentas y boxes: cuánta gente hay y cuánta la usa
  function admTotalesEl(R) {
    var bx = R.boxes || [];
    var nBox = +R.en_boxes || 0, nLib = +R.libres_total || 0, nTot = +R.cuentas || 0;
    function go(v) { return function () { S.view = v; render(); scrTo(0); }; }
    return h('div', { class: 'card adm-sec adm-res' }, [
      h('div', { class: 'adm-rh' }, [h('h3', { class: 'bx-h3', style: 'margin:0', text: 'Cuentas y boxes' }), h('span', { class: 'muted small', text: 'Activos: los que la han usado en los últimos 30 días' })]),
      h('div', { class: 'adm-ts4' }, [
        admTile(bx.length, bx.length === 1 ? 'Box' : 'Boxes', bx.filter(function (b) { return admActivo(b.ultima); }).length, 'con uso'),
        admTile(nBox, 'En boxes', R.en_boxes_activos, 'activos'),
        admTile(nLib, 'Por su cuenta', R.libres_activos, 'activos'),
        admTile(nTot, 'Cuentas en total', R.cuentas_activas, 'activas')
      ]),
      h('div', { class: 'bar adm-go' }, [h('button', { class: 'btn sm', type: 'button', text: 'Ver boxes ›', onclick: go('abox') }), h('button', { class: 'btn sm', type: 'button', text: 'Ver cuentas ›', onclick: go('acta') })])
    ]);
  }
  function viewAdmin() {
    var wrap = h('div', { class: 'bx adm' });
    wrap.appendChild(admHead('Resumen', 'Sin contar las cuentas de administrador.'));
    if (admSolo(wrap) || admEnsure(wrap, { res: 1 })) return wrap;
    var e = admErrEl(); if (e) wrap.appendChild(e);
    var R = BX.admRes || {};
    wrap.appendChild(admVisitasEl(R));
    wrap.appendChild(admAltasEl(R));
    wrap.appendChild(admTotalesEl(R));
    setTimeout(drawAdminCharts, 0);
    return wrap;
  }
  // ---- Boxes: alta, coaches, pausa y baja
  /* Semáforo de cada box: ¿lo usan de verdad? (con los datos del Resumen) */
  var SALUD = { bien: { n: 'Van bien' }, flojo: { n: 'Flojos' }, parado: { n: 'Parados' }, nuevo: { n: 'Empezando' }, pausa: { n: 'En pausa' } };
  var SALUD_K = ['bien', 'flojo', 'parado', 'nuevo', 'pausa'];
  function boxSalud(b, r) {
    if (b.pausado) return { k: 'pausa', why: 'en pausa' };
    if (!r || r.wods7 == null) return null;
    var dias = Math.floor((Date.now() - new Date(b.creado).getTime()) / 864e5), al = +r.alumnos || 0, act = +r.alumnos_act || 0, w7 = +r.wods7 || 0;
    if (!+r.wods14 && !+r.resv14) return dias < 14 ? { k: 'nuevo', why: 'dado de alta ' + (dias < 1 ? 'hoy' : dias === 1 ? 'ayer' : 'hace ' + dias + ' días') + ', aún sin entrenos ni reservas' } : { k: 'parado', why: '2 semanas sin entrenos ni reservas' };
    if (w7 >= 3 && al && act * 2 >= al) return { k: 'bien', why: plural(w7, 'entreno', 'entrenos') + ' esta semana y ' + act + ' de ' + al + ' alumnos lo usan' };
    return { k: 'flojo', why: w7 < 3 ? (w7 ? 'solo ' + plural(w7, 'entreno', 'entrenos') : 'ningún entreno') + ' esta semana' : !al ? 'aún no tiene alumnos' : 'solo ' + act + ' de ' + al + ' alumnos lo usan' };
  }
  function boxUsoEl(r) {
    function hace(f) { if (!f) return 'ninguno todavía'; var d = Math.round((Date.parse(todayStr()) - Date.parse(f)) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : 'hace ' + d + ' días'; }
    var lr = +r.lista_res || 0, al = +r.alumnos || 0;
    function fila(t, v) { return h('div', { class: 'adm-ur' }, [h('span', { class: 'muted small', text: t }), h('span', { class: 'small', text: v })]); }
    return h('div', { class: 'adm-uso' }, [h('div', { class: 'rk-h', text: 'Uso del box (últimos 30 días)' }),
      fila('Entrenos', (+r.wods7 || 0) + ' esta semana · ' + (+r.wods30 || 0) + ' en 30 días · último ' + hace(r.ultimo_wod)),
      fila('Reservas', plural(+r.resv30 || 0, 'reserva', 'reservas') + (lr ? ' · vino el ' + Math.round((+r.lista_vino || 0) / lr * 100) + ' % (de las clases con lista)' : ' · sin pasar lista')),
      fila('Alumnos', (al ? (+r.alumnos_act || 0) + ' de ' + al + ' lo han usado' : 'ninguno todavía') + ' · ' + plural(+r.altas30 || 0, 'alta', 'altas') + ' · ' + plural(+r.bajas30 || 0, 'baja', 'bajas'))]);
  }
  function viewAdmBoxes() {
    var wrap = h('div', { class: 'bx adm' });
    wrap.appendChild(admHead('Boxes' + (BX.adm ? ' (' + BX.adm.length + ')' : ''), 'Da de alta los boxes, sus coaches y gestiona cada uno.'));
    if (admSolo(wrap) || admEnsure(wrap, { box: 1, res: 1, pet: 1 })) return wrap;
    var er = admErrEl(); if (er) wrap.appendChild(er);
    var fromPet = null;  // si el alta viene de una petición, al crear el box se marca como atendida
    // alta de un box
    var bn = h('input', { class: 'i', placeholder: 'CrossBox Norte', maxlength: '60', autocomplete: 'off', 'aria-label': 'Nombre del box' });
    var bc = h('input', { class: 'i', placeholder: 'NORTE26', maxlength: '20', autocapitalize: 'characters', autocomplete: 'off', 'aria-label': 'Código para los alumnos' });
    var be = h('input', { class: 'i', type: 'email', inputmode: 'email', autocapitalize: 'off', placeholder: 'coach@sugimnasio.com', autocomplete: 'off', 'aria-label': 'Correo del coach' });
    var touched = false;
    bc.addEventListener('input', function () { touched = true; });
    bn.addEventListener('input', function () { if (!touched) bc.value = bn.value.trim().length > 1 ? codeFrom(bn.value) : ''; });
    var mk = h('button', { class: 'btn pri wide', type: 'button', text: 'Dar de alta el box' });
    mk.onclick = function () {
      if (bn.value.trim().length < 2) { bn.focus(); toast('Pon el nombre del box'); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(be.value.trim())) { be.focus(); toast('Pon el correo del coach'); return; }
      busy(mk, 'Creando…');
      nbRpc('crear_box', { p_nombre: bn.value.trim(), p_codigo: bc.value || codeFrom(bn.value), p_coach_email: be.value.trim() }).then(function (b) {
        toast('Box creado ✓ El coach tiene que entrar con ' + be.value.trim().toLowerCase());
        BX.admQ = ''; BX.admSem = ''; if (!BX.admOpen) BX.admOpen = {}; if (b && b.id) BX.admOpen[b.id] = 1;
        (fromPet ? nbRpc('admin_peticion_atendida', { p_id: fromPet, p_ok: true }).catch(function () {}) : Promise.resolve()).then(admReload);
      }, function (e) { unbusy(mk); toast(nbMsg(e)); });
    };
    var altaDet = h('details', { class: 'card bx-mk' }, [h('summary', { text: '+ Dar de alta un box' }),
      h('p', { class: 'muted small', text: 'Cuando un gimnasio contrate Wodia. El coach entra con su correo y ya es coach de su box; sus alumnos piden entrar con el código.' }),
      h('label', { class: 'f' }, ['Nombre del box', bn]), h('label', { class: 'f', style: 'margin-top:10px' }, ['Código para los alumnos', bc]), h('label', { class: 'f', style: 'margin-top:10px' }, ['Correo del coach', be]),
      h('div', { style: 'margin-top:12px' }, mk)]);
    // «Quiero Wodia en mi box»: lo que pide la gente sin box
    var PT = BX.admPet || [], ptPend = PT.filter(function (x) { return !x.atendida; }), ptHechas = PT.filter(function (x) { return x.atendida; });
    function ptAct(fn, args, msg) { nbRpc(fn, args).then(function () { BX.admPet = null; BX.admRes = null; render(); if (msg) toast(msg); }, function (e) { toast(nbMsg(e)); }); }
    function ptItem(x) {
      var c = String(x.contacto || ''), mail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c), tel = !mail && /^[+\d][\d\s().-]{6,}$/.test(c);
      return h('div', { class: 'adm-pt' + (x.atendida ? ' ok' : '') }, [
        h('div', { class: 'adm-pth' }, [h('b', { text: x.box }), h('span', { class: 'chip', text: x.rol === 'dueno' ? 'Dueño' : x.rol === 'coach' ? (x.origen === 'web' ? 'Coach' : 'Coach o dueño') : 'Alumno' }), x.origen === 'web' ? h('span', { class: 'chip adm-ptweb', text: 'Desde la web' }) : null]),
        h('div', { class: 'small adm-ptw', text: x.ciudad + (x.socios ? ' · ' + x.socios + ' socios' : '') + ' · ' + agoText(x.creado) }),
        h('div', { class: 'muted small', text: [x.nombre, x.email].filter(Boolean).join(' · ') }),
        h('div', { class: 'adm-ptc' }, [h('span', { class: 'muted small', text: 'Contacto: ' }), mail || tel ? h('a', { href: (mail ? 'mailto:' : 'tel:') + c.replace(tel ? /[^\d+]/g : /^$/, ''), text: c }) : h('b', { text: c })]),
        x.nota ? h('p', { class: 'adm-ptn', text: '«' + x.nota + '»' }) : null,
        h('div', { class: 'bar' }, [
          x.atendida ? null : h('button', { class: 'btn sm pri', type: 'button', text: 'Dar de alta este box', onclick: function () {
            fromPet = x.id; altaDet.open = true; bn.value = x.box; touched = false; bc.value = codeFrom(x.box);
            if (mail && x.rol !== 'alumno') be.value = c;
            altaDet.scrollIntoView({ block: 'start', behavior: 'smooth' }); setTimeout(function () { (be.value ? mk : be).focus(); }, 350);
          } }),
          h('button', { class: 'btn sm', type: 'button', text: x.atendida ? 'Volver a pendiente' : 'Marcar atendida', onclick: function () { ptAct('admin_peticion_atendida', { p_id: x.id, p_ok: !x.atendida }, x.atendida ? 'Vuelve a pendientes' : 'Marcada como atendida ✓'); } }),
          h('button', { class: 'btn sm danger', type: 'button', text: 'Borrar', onclick: function () {
            ask({ title: 'Borrar esta petición', text: 'Se borra de tu lista. A la persona no le llega nada.', ok: 'Borrar', danger: true }).then(function (ok) { if (ok) ptAct('admin_peticion_borrar', { p_id: x.id }, 'Petición borrada'); });
          } })
        ])
      ]);
    }
    if (PT.length) wrap.appendChild(h('div', { class: 'card adm-pet' }, [
      h('div', { class: 'adm-peth' }, [h('h3', { class: 'bx-h3', text: 'Quieren Wodia' }), ptPend.length ? h('span', { class: 'chip adm-pz', text: plural(ptPend.length, 'pendiente', 'pendientes') }) : null]),
      h('p', { class: 'muted small', style: 'margin:0 0 6px', text: 'Gente que te pide Wodia para su gimnasio: desde la app («Quiero Wodia en mi box») o desde el formulario «Tengo un box» de la web.' }),
      ptPend.length ? h('div', { class: 'adm-pts' }, ptPend.map(ptItem)) : h('p', { class: 'muted small', text: 'No tienes ninguna pendiente.' }),
      ptHechas.length ? h('details', { class: 'adm-pt-ok' }, [h('summary', { text: 'Atendidas (' + ptHechas.length + ')' }), h('div', { class: 'adm-pts' }, ptHechas.map(ptItem))]) : null]));
    wrap.appendChild(altaDet);
    if (!BX.adm.length) { wrap.appendChild(h('p', { class: 'muted', style: 'margin-top:14px', text: 'Todavía no hay ningún box dado de alta.' })); return wrap; }
    if (!BX.admOpen) BX.admOpen = {};
    var stats = {}; ((BX.admRes || {}).boxes || []).forEach(function (x) { stats[x.id] = x; });
    var nPausa = BX.adm.filter(function (b) { return b.pausado; }).length;
    // buscador: nombre o código del box, nombre o correo de sus coaches
    var aq = h('input', { class: 'i adm-q', type: 'search', placeholder: 'Buscar box o coach', 'aria-label': 'Buscar box o coach', autocomplete: 'off', value: BX.admQ || '' });
    var aqn = h('p', { class: 'muted small adm-qn', 'aria-live': 'polite' });
    wrap.appendChild(aq); wrap.appendChild(aqn);
    if (nPausa) wrap.appendChild(h('p', { class: 'muted small', style: 'margin:4px 0 0', text: plural(nPausa, 'box en pausa', 'boxes en pausa') }));
    // semáforo: cuántos van bien, flojos y parados (tocar uno filtra)
    var sems = {}; BX.adm.forEach(function (b) { var x = boxSalud(b, stats[b.id]); if (x) sems[b.id] = x; });
    var cuenta = {}; Object.keys(sems).forEach(function (id) { cuenta[sems[id].k] = (cuenta[sems[id].k] || 0) + 1; });
    if (BX.admSem && !cuenta[BX.admSem]) BX.admSem = '';
    var semOrden = SALUD_K.filter(function (k) { return cuenta[k]; });
    if (semOrden.length) wrap.appendChild(h('div', { class: 'cats adm-sem', role: 'group', 'aria-label': 'Así van los boxes' }, [
      h('button', { class: 'cat' + (!BX.admSem ? ' on' : ''), type: 'button', 'aria-pressed': !BX.admSem ? 'true' : 'false', text: 'Todos · ' + BX.adm.length, onclick: function () { BX.admSem = ''; render(); } })
    ].concat(semOrden.map(function (k) {
      return h('button', { class: 'cat sem-' + k + (BX.admSem === k ? ' on' : ''), type: 'button', 'aria-pressed': BX.admSem === k ? 'true' : 'false', onclick: function () { BX.admSem = BX.admSem === k ? '' : k; render(); } }, [h('i', { class: 'sem-dot', 'aria-hidden': 'true' }), SALUD[k].n + ' · ' + cuenta[k]]);
    }))));
    var cards = [];
    function admFiltrar() {
      var q = norm(aq.value); BX.admQ = aq.value;
      var n = 0;
      cards.forEach(function (c) {
        var porBox = !q || c.box.indexOf(q) >= 0, porCoach = !!q && !porBox && c.coach.indexOf(q) >= 0;
        c.el.hidden = !(porBox || porCoach) || (!!BX.admSem && c.sem !== BX.admSem); if (!c.el.hidden) n++;
        if (porCoach) c.el.open = true; else if (c.auto) c.el.open = !!BX.admOpen[c.id];
        c.auto = porCoach;
      });
      aqn.textContent = !q ? '' : !n ? 'Ningún box coincide con «' + aq.value.trim() + '»' + (BX.admSem ? ' entre los «' + SALUD[BX.admSem].n.toLowerCase() + '».' : '.') : n === cards.length ? '' : 'Salen ' + n + ' de ' + cards.length + ' boxes.';
      aqn.hidden = !aqn.textContent;
    }
    aq.addEventListener('input', admFiltrar);
    function reload() { admForget(); return Promise.resolve(render()); }
    BX.adm.forEach(function (b) {
      var rows = [];
      b.coaches.forEach(function (c) {
        rows.push(h('div', { class: 'bx-m' }, [h('span', { class: 'bx-mn' }, [c.nombre, h('span', { class: 'muted small', text: ' · ' + c.email })]), h('span', { class: 'chip', text: 'Coach' }),
          h('span', { class: 'bx-ma' }, h('button', { class: 'btn sm danger', type: 'button', text: 'Quitar', onclick: function () {
            ask({ title: 'Quitar coach', text: c.nombre + ' dejará de ser coach de ' + b.nombre + ' y saldrá del box.', ok: 'Quitar', danger: true }).then(function (ok) {
              if (ok) nbRpc('quitar_miembro', { p_box: b.id, p_user: c.user_id }).then(reload).then(function () { toast('Coach quitado'); }, function (e) { toast(nbMsg(e)); });
            });
          } }))]));
      });
      b.invitados.forEach(function (em) {
        rows.push(h('div', { class: 'bx-m' }, [h('span', { class: 'bx-mn' }, [em, h('span', { class: 'muted small', text: ' · aún no ha entrado' })]), h('span', { class: 'chip', text: 'Coach' }),
          h('span', { class: 'bx-ma' }, h('button', { class: 'btn sm', type: 'button', text: 'Quitar', onclick: function () {
            nbRpc('admin_quitar_invitacion', { p_box: b.id, p_email: em }).then(reload).then(function () { toast('Quitado'); }, function (e) { toast(nbMsg(e)); });
          } }))]));
      });
      var nCo = b.coaches.length + b.invitados.length, r = stats[b.id];
      var linea = plural(nCo, 'coach', 'coaches') + ' · ' + plural(+b.alumnos || 0, 'alumno', 'alumnos') + (+b.pendientes ? ' · ' + plural(+b.pendientes, 'solicitud pendiente', 'solicitudes pendientes') : '');
      var uso = (r ? plural(+r.activos || 0, 'activo', 'activos') + ' en 30 días · último uso: ' + (r.ultima ? admWhen(r.ultima) : 'sin uso') + ' · ' : '') + 'alta el ' + admFecha(b.creado);
      var pausa = h('button', { class: 'btn sm', type: 'button', text: b.pausado ? 'Reactivar' : 'Poner en pausa', onclick: function () {
        if (b.pausado) {
          nbRpc('admin_pausar_box', { p_box: b.id, p_pausa: false }).then(reload).then(function () { toast(b.nombre + ' vuelve a estar activo ✓'); }, function (e) { toast(nbMsg(e)); });
          return;
        }
        ask({ title: 'Poner ' + b.nombre + ' en pausa', text: 'Mientras esté en pausa, sus coaches y alumnos no podrán ver los entrenos del box, reservar clases ni usar el chat, y nadie nuevo podrá pedir entrar. Su diario personal sigue funcionando. No se borra nada: puedes reactivarlo cuando quieras.', ok: 'Poner en pausa', danger: true }).then(function (ok) {
          if (ok) nbRpc('admin_pausar_box', { p_box: b.id, p_pausa: true }).then(reload).then(function () { toast(b.nombre + ' está en pausa'); }, function (e) { toast(nbMsg(e)); });
        });
      } });
      var baja = h('button', { class: 'btn sm danger', type: 'button', text: 'Dar de baja', onclick: function () {
        askText({ title: 'Dar de baja ' + b.nombre, danger: true, ok: 'Dar de baja',
          text: 'Se borra el box con todo lo suyo: entrenos publicados, horario, reservas, ranking, anuncios y chat. Las cuentas de sus coaches y alumnos no se borran (siguen con su diario). No se puede deshacer. Si solo quieres pararlo un tiempo, mejor ponlo en pausa. Para confirmar, escribe el nombre del box: ' + b.nombre,
          fields: [{ label: 'Nombre del box', ph: b.nombre, max: '60' }] }).then(function (v) {
          if (!v) return;
          if (norm(v[0]) !== norm(b.nombre)) { toast('No coincide con el nombre del box. No se ha borrado nada.'); return; }
          nbRpc('admin_borrar_box', { p_box: b.id, p_nombre: v[0] }).then(reload).then(function () { toast(b.nombre + ' dado de baja'); }, function (e) { toast(nbMsg(e)); });
        });
      } });
      var sa = sems[b.id];
      var det = h('details', { class: 'card adm-b' + (b.pausado ? ' pausa' : '') }, [
        h('summary', { class: 'adm-bs' }, [
          h('div', { class: 'adm-bh' }, [h('b', { class: 'adm-bn', text: b.nombre }), h('span', { class: 'bx-code-v', text: b.codigo }), b.pausado ? h('span', { class: 'chip adm-pz', text: 'En pausa' }) : null]),
          sa && sa.k !== 'pausa' ? h('div', { class: 'adm-sa sem-' + sa.k }, [h('i', { class: 'sem-dot', 'aria-hidden': 'true' }), h('b', { text: SALUD[sa.k].n }), h('span', { text: ' · ' + sa.why })]) : null,
          h('div', { class: 'muted small', text: linea }),
          h('div', { class: 'muted small', text: uso })
        ]),
        h('div', { class: 'adm-bd' }, [
          r && r.wods7 != null ? boxUsoEl(r) : null,
          b.pausado ? h('p', { class: 'adm-pzt small', text: 'En pausa' + (b.pausado_en ? ' desde el ' + admFecha(b.pausado_en) : '') + ': su gente no puede usar el box hasta que lo reactives.' }) : null,
          h('div', { class: 'adm-rows' }, rows.length ? rows : [h('p', { class: 'muted small', text: 'Sin coach. Añade uno.' })]),
          h('div', { class: 'bar', style: 'margin-top:8px' }, [
            h('button', { class: 'btn sm', type: 'button', text: '+ Añadir coach', onclick: function () {
              askText({ title: 'Añadir coach a ' + b.nombre, text: 'Cuando entre en Wodia con este correo será coach del box.', fields: [{ label: 'Correo del coach', ph: 'coach@sugimnasio.com', max: '120' }] }).then(function (v) {
                if (v && v[0]) nbRpc('admin_invitar_coach', { p_box: b.id, p_email: v[0] }).then(reload).then(function () { toast('Coach añadido ✓'); }, function (e) { toast(nbMsg(e)); });
              });
            } }),
            h('button', { class: 'btn sm', type: 'button', text: 'Editar', onclick: function () { editBox(b, reload); } }),
            h('button', { class: 'btn sm', type: 'button', text: 'Colores', onclick: function () { boxColores(b, reload); } }),
            h('button', { class: 'btn sm', type: 'button', text: 'Ver su gente', onclick: function () { BX.actQ = b.nombre; BX.actF = 'todas'; S.view = 'acta'; render(); scrTo(0); } })
          ]),
          h('div', { class: 'bar adm-bdz' }, [pausa, baja])
        ])
      ]);
      if (BX.admOpen[b.id]) det.open = true;
      var item = { id: b.id, sem: sa ? sa.k : '', el: det, auto: false, box: norm(b.nombre + ' ' + b.codigo), coach: norm(b.coaches.map(function (c) { return c.nombre + ' ' + c.email; }).concat(b.invitados).join(' ')) };
      det.addEventListener('toggle', function () { if (!item.auto) { if (det.open) BX.admOpen[b.id] = 1; else delete BX.admOpen[b.id]; } else if (!det.open) item.auto = false; });
      cards.push(item);
      wrap.appendChild(det);
    });
    admFiltrar();
    return wrap;
  }
  // ---- Cuentas: todas, con buscador y filtros; desde aquí se puede borrar una cuenta
  var ACT_F = [['todas', 'Todas'], ['box', 'En un box'], ['libre', 'Por su cuenta'], ['espera', 'Esperando entrar'], ['inact', 'Inactivas']];
  function admCtF(x, f) {
    var L = x.boxes || [], dentro = L.some(function (b) { return b.rol === 'coach' || b.rol === 'alumno'; });
    if (f === 'box') return dentro;
    if (f === 'libre') return !dentro;
    if (f === 'espera') return L.some(function (b) { return b.rol === 'pendiente'; });
    if (f === 'inact') return !admActivo(x.ultima);
    return true;
  }
  function admCtRow(x) {
    var act = admActivo(x.ultima), nom = x.nombre || 'Sin nombre';
    var borrar = h('button', { class: 'btn sm danger', type: 'button', text: 'Borrar la cuenta', onclick: function () {
      askText({ title: 'Borrar la cuenta de ' + nom, danger: true, ok: 'Borrar la cuenta', email: true,
        text: 'Se borra la cuenta y todo lo suyo: diario, marcas, perfil, resultados, reservas y mensajes. Si está en un box, sale de él. No se puede deshacer. Para confirmar, escribe su correo: ' + x.email,
        fields: [{ label: 'Su correo', ph: x.email, max: '120', email: true }] }).then(function (v) {
        if (!v) return;
        if (v[0].trim().toLowerCase() !== x.email) { toast('No coincide con su correo. No se ha borrado nada.'); return; }
        nbRpc('admin_borrar_cuenta', { p_user: x.id, p_email: v[0] }).then(function () { admForget(); render(); toast('Cuenta borrada'); }, function (e) { toast(nbMsg(e)); });
      });
    } });
    return h('details', { class: 'adm-ct' }, [
      h('summary', null, [
        h('span', { class: 'adm-un' }, [h('b', { text: nom }), h('span', { class: 'muted small', text: x.email }), h('span', { class: 'adm-dn small', text: admDonde(x.boxes) })]),
        h('span', { class: 'chip adm-st' + (act ? ' on' : ''), text: act ? 'Activa' : 'Inactiva' })]),
      h('div', { class: 'adm-ctd' }, [
        h('p', { class: 'muted small', text: 'Alta el ' + admFecha(x.alta) + ' · última vez: ' + admWhen(x.ultima) }),
        h('p', { class: 'muted small', text: 'Ha abierto Wodia ' + plural(+x.dias_30 || 0, 'día', 'días') + ' en los últimos 30 días' + (x.confirmada === false ? ' · todavía no ha confirmado su correo' : '') }),
        h('div', { class: 'bar' }, borrar)
      ])
    ]);
  }
  function viewAdmCuentas() {
    var wrap = h('div', { class: 'bx adm' });
    wrap.appendChild(admHead('Cuentas' + (BX.admCt ? ' (' + BX.admCt.length + ')' : ''), 'Todas las cuentas de Wodia, menos las de administrador.'));
    if (admSolo(wrap) || admEnsure(wrap, { ct: 1 })) return wrap;
    var er = admErrEl(); if (er) wrap.appendChild(er);
    wrap.appendChild(plAdminCard());
    var L = BX.admCt || [];
    if (!BX.actF) BX.actF = 'todas';
    var q = h('input', { class: 'i adm-q', type: 'search', placeholder: 'Buscar por nombre, correo o box', 'aria-label': 'Buscar cuenta', autocomplete: 'off', value: BX.actQ || '' });
    var chips = h('div', { class: 'cats adm-fs', role: 'group', 'aria-label': 'Filtrar cuentas' });
    var nEl = h('p', { class: 'muted small adm-qn', 'aria-live': 'polite' }), listEl = h('div', { class: 'adm-cts' });
    function paintChips() {
      chips.textContent = '';
      ACT_F.forEach(function (f) {
        var n = L.filter(function (x) { return admCtF(x, f[0]); }).length;
        chips.appendChild(h('button', { class: 'cat' + (BX.actF === f[0] ? ' on' : ''), type: 'button', 'aria-pressed': BX.actF === f[0] ? 'true' : 'false', text: f[1] + ' · ' + n, onclick: function () { BX.actF = f[0]; BX.actMore = false; paintChips(); paint(); } }));
      });
    }
    function paint() {
      var t = norm(q.value), M = L.filter(function (x) {
        if (!admCtF(x, BX.actF)) return false;
        if (!t) return true;
        return norm([x.nombre || '', x.email, (x.boxes || []).map(function (b) { return b.box; }).join(' ')].join(' ')).indexOf(t) >= 0;
      });
      var lim = BX.actMore ? M.length : Math.min(M.length, 40);
      listEl.textContent = '';
      M.slice(0, lim).forEach(function (x) { listEl.appendChild(admCtRow(x)); });
      if (M.length > lim) listEl.appendChild(h('button', { class: 'btn sm ghost', type: 'button', style: 'margin-top:8px', text: 'Ver todas (' + M.length + ')', onclick: function () { BX.actMore = true; paint(); } }));
      nEl.textContent = !L.length ? 'Todavía no hay ninguna cuenta.' : !M.length ? 'Ninguna cuenta coincide.' : (t || BX.actF !== 'todas') ? 'Salen ' + plural(M.length, 'cuenta', 'cuentas') + '.' : 'Las que la han usado hace menos, primero.';
    }
    q.addEventListener('input', function () { BX.actQ = q.value; BX.actMore = false; paint(); });
    wrap.appendChild(q); wrap.appendChild(chips); wrap.appendChild(nEl); wrap.appendChild(listEl);
    paintChips(); paint();
    return wrap;
  }
  /* ---------- Contabilidad de Wodia (solo el administrador): como una hoja de cálculo ----------
     Hojas: Panel, Resumen (con el IVA), Movimientos, Gastos fijos, Boxes y Ramas. Cada casilla se guarda sola.
     En la base cada fila es { hoja, datos }; las sumas, el IVA y las gráficas se calculan aquí. */
  var CT = { filas: null, boxes: [], ld: false, err: '', hoja: 'panel', anio: +todayStr().slice(0, 4), movAnio: '', dirty: {}, timers: {}, saving: 0, failed: false, seeding: false };
  var CT_HOJAS = [['panel', 'Panel'], ['resumen', 'Resumen'], ['mov', 'Movimientos'], ['fijo', 'Gastos fijos'], ['box', 'Boxes'], ['rama', 'Ramas']];
  var CT_COLOR = { verde: '#2e9d5a', turquesa: '#159a94', azul: '#2f7be0', morado: '#8a5cf0', naranja: '#f07a2a', amarillo: '#d4a106', rojo: '#d6453a', rosa: '#c63f9a', gris: '#8a8a90' };
  var CT_RAMAS0 = [
    ['Boxes', 'Ingreso', 'Lo que paga cada box por usar Wodia.', 'verde'],
    ['Wodia Plus', 'Ingreso', 'Atletas que pagan el Plus, al mes o al año.', 'turquesa'],
    ['Publicidad o Tribu', 'Ingreso', 'Competiciones, tiendas o marcas que pagan por salir en Wodia.', 'azul'],
    ['Otros ingresos', 'Ingreso', 'Ayudas, subvenciones o cualquier otro ingreso.', 'morado'],
    ['Herramientas', 'Gasto', 'Supabase, dominio, correo, IA para vídeos y voces, Canva…', 'naranja'],
    ['Tiendas de apps', 'Gasto', 'Apple Developer (99 $ al año) y Google Play (25 $, una sola vez).', 'amarillo'],
    ['Marca y legal', 'Gasto', 'OEPM, agente de marcas y abogado.', 'rojo'],
    ['Autónomo y gestoría', 'Gasto', 'Cuota de autónomo y gestor.', 'rosa'],
    ['Otros gastos', 'Gasto', 'Cualquier gasto que no encaje en las anteriores.', 'gris']];
  var CT_FORMA = ['Tarjeta', 'Transferencia', 'Bizum', 'Domiciliación', 'Efectivo', 'PayPal'];
  var CT_CADA = { 'Mensual': [1, 12], 'Trimestral': [1 / 3, 4], 'Anual': [1 / 12, 1], 'Una vez': [0, 1] };
  var CT_EST = { 'Activo': 'verde', 'De prueba': 'azul', 'En pausa': 'amarillo', 'De baja': 'gris' };
  var CT_LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  // Números: se escriben a la española («1.234,5» o «23,5») y se enseñan con dos decimales
  function ctNum(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v == null ? '' : v).replace(/[€\s]/g, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = Number(s);
    return isFinite(n) ? Math.round(n * 100) / 100 : null;
  }
  function ctN(v) { var n = ctNum(v); return n == null ? 0 : n; }
  function ctF(n) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function ctEur(n) { return ctF(n) + ' €'; }
  function ctEur0(n) { return (Math.round(+n || 0)).toLocaleString('es-ES') + ' €'; }
  function ctMes() { return todayStr().slice(0, 7); }
  function ctFechaTxt(s) { return s && /^\d{4}-\d\d-\d\d/.test(s) ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : ''; }

  // ---- Datos
  function ctRow(r) { return { id: r.id || null, hoja: r.hoja, d: r.datos && typeof r.datos === 'object' ? r.datos : {}, orden: +r.orden || 0, box_id: r.box_id || null }; }
  function ctRows(hoja) { return (CT.filas || []).filter(function (r) { return r.hoja === hoja && r.id; }).sort(function (a, b) { return a.orden - b.orden; }); }
  function ctRamas() { return ctRows('rama'); }
  function ctRama(id) { var L = ctRamas(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function ctRamaNom(id) { var r = ctRama(id); return r ? (r.d.nombre || 'Sin nombre') : ''; }
  function ctTipo(id) { var r = ctRama(id); return r ? (r.d.tipo === 'Ingreso' ? 'Ingreso' : 'Gasto') : ''; }
  function ctColor(k) { return CT_COLOR[k] || CT_COLOR.gris; }
  function ctIva(r) { return Math.round(ctN(r.d.base) * ctN(r.d.iva) / 100 * 100) / 100; }
  function ctTotal(r) { return r.d.base == null || r.d.base === '' ? null : Math.round((ctN(r.d.base) + ctIva(r)) * 100) / 100; }
  function ctAlMes(r) { if (ctNum(r.d.importe) == null) return null; var c = CT_CADA[r.d.cada]; return c ? Math.round(ctN(r.d.importe) * c[0] * 100) / 100 : 0; }
  function ctAlAnio(r) { if (ctNum(r.d.importe) == null) return null; var c = CT_CADA[r.d.cada]; return c ? Math.round(ctN(r.d.importe) * c[1] * 100) / 100 : 0; }
  // Boxes: los de Wodia salen solos (con lo que ya sabe la app) y, debajo, los que apuntes a mano
  function ctBoxRows() {
    var L = [], byBox = {};
    (CT.filas || []).forEach(function (r) { if (r.hoja === 'box' && r.box_id) byBox[r.box_id] = r; });
    (CT.boxes || []).forEach(function (b) {
      var r = byBox[b.id];
      if (!r) { r = { id: null, hoja: 'box', d: {}, orden: 0, box_id: b.id }; CT.filas.push(r); byBox[b.id] = r; }
      r.app = b; L.push(r);
    });
    return L.concat(ctRows('box').filter(function (r) { return !r.box_id; }));
  }
  function ctBoxVal(r, k) {
    if (Object.prototype.hasOwnProperty.call(r.d, k) || !r.app) return r.d[k];
    var b = r.app;
    if (k === 'nombre') return b.nombre;
    if (k === 'contacto') return b.coach || '';
    if (k === 'tel') return b.telefono || b.email || '';
    if (k === 'alta') return String(b.creado || '').slice(0, 10);
    if (k === 'estado') return b.pausado ? 'En pausa' : 'De prueba';
    return '';
  }
  // ---- Enlaces entre hojas: el cobro de un box y el pago de un gasto fijo se apuntan solos en «Movimientos»
  function ctBoxKey(r) { return r.box_id || r.id || ''; }
  function ctBoxMovs(r, mes) { var k = ctBoxKey(r); return k ? ctRows('mov').filter(function (m) { return m.d.box === k && (!mes || m.d.boxMes === mes); }) : []; }
  function ctPagado(r) { return r.d.pagado === ctMes() || ctBoxMovs(r, ctMes()).length > 0; }
  function ctCobrado(r, anio) { return ctBoxMovs(r).filter(function (m) { return String(m.d.fecha || '').slice(0, 4) === String(anio); }).reduce(function (s, m) { return s + ctN(m.d.base); }, 0); }
  function ctMesTxt(m) { return MN[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  // La rama que toca: la que se llama así y, si no, la primera de ingresos o de gastos
  function ctRamaDe(nombre, tipo) {
    var L = ctRamas(), n = nombre.toLowerCase(), i;
    for (i = 0; i < L.length; i++) if ((L[i].d.nombre || '').trim().toLowerCase() === n) return L[i].id;
    for (i = 0; i < L.length; i++) if ((L[i].d.tipo === 'Ingreso') === (tipo === 'Ingreso')) return L[i].id;
    return '';
  }
  function ctCobrarBox(r) {
    if (ctNum(r.d.cuota) == null) { toast('Pon primero la cuota de este box'); return Promise.resolve(false); }
    var k = ctBoxKey(r), save = Promise.resolve();
    if (!r.id && !r.box_id) return Promise.resolve(false);
    return save.then(function () {
      return ctAdd('mov', { fecha: todayStr(), rama: ctRamaDe('Boxes', 'Ingreso'), concepto: 'Cuota de ' + (ctBoxVal(r, 'nombre') || 'box') + ' · ' + ctMesTxt(ctMes()), base: ctN(r.d.cuota), iva: 21, estado: 'Pagado', box: k, boxMes: ctMes() });
    }).then(function (m) { if (m) toast('Cobro apuntado en «Movimientos» ✓'); return !!m; });
  }
  function ctDescobrarBox(r) {
    var L = ctBoxMovs(r, ctMes());
    function legacy() { if (r.d.pagado === ctMes()) { r.d.pagado = ''; ctTouch(r); } }
    if (!L.length) { legacy(); return Promise.resolve(true); }
    return ask({ title: 'Quitar el cobro', text: 'Se quita de «Movimientos» el cobro de ' + ctMesTxt(ctMes()) + ' de «' + (ctBoxVal(r, 'nombre') || 'este box') + '».', ok: 'Quitar', danger: true }).then(function (ok) {
      if (!ok) return false;
      return Promise.all(L.map(function (m) { return nbRpc('conta_borrar', { p_id: m.id }); })).then(function () {
        CT.filas = CT.filas.filter(function (x) { return L.indexOf(x) < 0; }); legacy(); toast('Cobro quitado'); return true;
      }, function (e) { toast(nbMsg(e)); return false; });
    });
  }
  // Gastos fijos: «Apuntar pago» lo pasa a «Movimientos» y adelanta el próximo pago
  function ctSumaMes(f, n) {
    var y = +f.slice(0, 4), m = +f.slice(5, 7) - 1 + n, d = +f.slice(8, 10), t = new Date(Date.UTC(y, m, 1));
    var last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    t.setUTCDate(Math.min(d, last)); return t.toISOString().slice(0, 10);
  }
  function ctFijoMovs(r) { return r.id ? ctRows('mov').filter(function (m) { return m.d.fijo === r.id; }) : []; }
  function ctFijoToca(r) { return !!(r.d.activo && r.d.proximo && r.d.proximo <= todayStr()); }
  // Apunta el pago con la fecha que elijas (por si no te dio tiempo ese día) y adelanta el próximo pago
  function ctApuntarFijo(r, fecha, btn) {
    var hoy = todayStr(), p = /^\d{4}-\d\d-\d\d$/.test(r.d.proximo || '') ? r.d.proximo : '', n = { 'Mensual': 1, 'Trimestral': 3, 'Anual': 12 }[r.d.cada];
    var antes = { prox: r.d.proximo || '', activo: !!r.d.activo };
    var nuevo = n ? ctSumaMes(p || fecha || hoy, n) : r.d.cada === 'Una vez' ? '' : (r.d.proximo || '');
    return ctAdd('mov', { fecha: fecha || hoy, rama: r.d.rama || ctRamaDe('Otros gastos', 'Gasto'), concepto: r.d.concepto || 'Gasto fijo', base: ctN(r.d.importe), iva: r.d.iva == null ? 21 : ctN(r.d.iva), estado: 'Pagado', fijo: r.id, proxAntes: antes.prox, proxDespues: nuevo, activoAntes: antes.activo }, btn).then(function (m) {
      if (!m) return null;
      r.d.proximo = nuevo; if (r.d.cada === 'Una vez') r.d.activo = false;
      ctTouch(r); toast('Pago apuntado en «Movimientos» ✓'); return m;
    });
  }
  // Borra un pago apuntado; si era el último, el próximo pago vuelve a como estaba
  function ctBorrarPagoFijo(r, m) {
    return ask({ title: 'Borrar el pago', text: 'Se borra de «Movimientos» el pago del ' + ctFechaTxt(m.d.fecha) + ' de «' + (r.d.concepto || 'este gasto fijo') + '». No se puede deshacer.', ok: 'Borrar', danger: true }).then(function (ok) {
      if (!ok) return false;
      return nbRpc('conta_borrar', { p_id: m.id }).then(function () {
        CT.filas = CT.filas.filter(function (x) { return x !== m; });
        if (Object.prototype.hasOwnProperty.call(m.d, 'proxDespues') && (r.d.proximo || '') === (m.d.proxDespues || '')) {
          r.d.proximo = m.d.proxAntes || ''; if (m.d.activoAntes) r.d.activo = true; ctTouch(r);
        }
        toast('Pago borrado'); return true;
      }, function (e) { toast(nbMsg(e)); return false; });
    });
  }
  // La ventana de los pagos de un gasto fijo: apuntar uno (con su fecha) y ver o borrar los ya apuntados
  function ctPagosFijo(r) {
    if (ctNum(r.d.importe) == null) { toast('Pon primero el importe'); return; }
    var hoy = todayStr(), p = /^\d{4}-\d\d-\d\d$/.test(r.d.proximo || '') ? r.d.proximo : '';
    var fi = h('input', { class: 'i', type: 'date', value: p && p <= hoy ? p : hoy, 'aria-label': 'Fecha del pago' });
    var lista = h('div', { class: 'ct-pl' });
    function pinta() {
      lista.textContent = '';
      var L = ctFijoMovs(r).sort(function (a, b) { return (a.d.fecha || '') < (b.d.fecha || '') ? 1 : -1; });
      if (!L.length) { lista.appendChild(h('p', { class: 'muted small', text: 'Todavía no has apuntado ningún pago.' })); return; }
      L.forEach(function (m) {
        lista.appendChild(h('div', { class: 'ct-pi' }, [
          h('span', { class: 'grow', text: ctFechaTxt(m.d.fecha) }), h('b', { text: ctEur(ctN(m.d.base)) }),
          h('button', { class: 'ct-del', type: 'button', text: '×', 'aria-label': 'Borrar el pago del ' + ctFechaTxt(m.d.fecha), title: 'Borrar este pago', onclick: function () { ctBorrarPagoFijo(r, m).then(function (ok) { if (ok) ctPaint(); ctPagosFijo(r); }); } })]));
      });
    }
    var ap = h('button', { class: 'btn pri grow', type: 'button', text: 'Apuntar pago' });
    ap.onclick = function () {
      if (!/^\d{4}-\d\d-\d\d$/.test(fi.value)) { fi.focus(); toast('Elige la fecha del pago'); return; }
      ctApuntarFijo(r, fi.value, ap).then(function (m) { if (m) { pinta(); ctPaint(); fi.value = hoy; } });
    };
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Pagos de «' + (r.d.concepto || 'Gasto fijo') + '»' }),
      h('p', { class: 'muted small', text: ctEur(ctN(r.d.importe)) + ' sin IVA · ' + (r.d.cada || '') + '. Si no lo apuntaste el día que pagaste, cambia la fecha.' }),
      h('label', { class: 'ct-pf' }, ['Fecha del pago', fi]),
      h('div', { class: 'bar', style: 'margin-top:10px' }, [ap, h('button', { class: 'btn ghost', type: 'button', text: 'Cerrar', onclick: closeModal })]),
      h('h3', { class: 'bx-h3', style: 'margin-top:18px', text: 'Ya apuntados' }), lista]));
    pinta();
  }
  function ctGo(hoja) { ctFlushAll(); CT.hoja = hoja; ctPaint(); var t = document.querySelector('.ct-tabs'); if (t && t.getBoundingClientRect().top < 0) t.scrollIntoView({ block: 'start' }); }
  function ctMovs(anio) { return ctRows('mov').filter(function (r) { return !anio || String(r.d.fecha || '').slice(0, 4) === String(anio); }); }

  function ctLoad() {
    if (CT.ld) return;
    CT.ld = true; CT.err = '';
    nbRpc('conta_todo').then(function (j) {
      CT.filas = ((j && j.filas) || []).map(ctRow); CT.boxes = (j && j.boxes) || [];
      if (!ctRamas().length) return ctSeed();
    }).catch(function (e) { CT.err = nbMsg(e); }).then(function () { CT.ld = false; if (S.view === 'conta') rerender(true); });
  }
  // La primera vez: las ramas de siempre
  function ctSeed() {
    var p = Promise.resolve();
    CT_RAMAS0.forEach(function (x, i) {
      p = p.then(function () { return nbRpc('conta_guardar', { p_id: null, p_hoja: 'rama', p_datos: { nombre: x[0], tipo: x[1], incluye: x[2], color: x[3] }, p_orden: i + 1, p_box: null }); })
        .then(function (r) { CT.filas.push(ctRow(r)); });
    });
    return p;
  }
  function ctKey(r) { return r.id || ('b' + r.box_id); }
  function ctTouch(r) {
    var k = ctKey(r);
    CT.dirty[k] = r; clearTimeout(CT.timers[k]);
    CT.timers[k] = setTimeout(function () { ctFlush(k); }, 650);
    ctStatus();
  }
  function ctFlush(k) {
    var r = CT.dirty[k]; if (!r) return Promise.resolve();
    delete CT.dirty[k]; clearTimeout(CT.timers[k]);
    if (r.app) r.d.nombre = r.app.nombre;   // por si algún día se borra el box de Wodia: la fila se queda con su nombre
    CT.saving++; ctStatus();
    return nbRpc('conta_guardar', { p_id: r.id, p_hoja: r.hoja, p_datos: r.d, p_orden: r.id ? r.orden : null, p_box: r.id ? null : r.box_id }).then(function (j) {
      CT.saving--; if (j && j.id) { r.id = j.id; r.orden = +j.orden || r.orden; }
      if (!Object.keys(CT.dirty).length) CT.failed = false;
      ctStatus();
    }, function (e) {
      CT.saving--; if (!CT.dirty[k]) CT.dirty[k] = r; CT.failed = true; ctStatus();
      toast('No se ha guardado: ' + nbMsg(e));
    });
  }
  function ctFlushAll() { return Promise.all(Object.keys(CT.dirty).map(ctFlush)); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') ctFlushAll(); });
  window.addEventListener('pagehide', function () { ctFlushAll(); });
  function ctStatus() {
    var el = document.getElementById('ct-st'); if (!el) return;
    var pend = Object.keys(CT.dirty).length;
    el.textContent = '';
    el.className = 'ct-st' + (CT.failed ? ' bad' : '');
    if (CT.failed && !CT.saving) {
      el.appendChild(document.createTextNode('Sin guardar · '));
      el.appendChild(h('button', { class: 'lnk', type: 'button', text: 'Reintentar', onclick: function () { CT.failed = false; ctFlushAll(); } }));
    } else el.textContent = CT.saving || pend ? 'Guardando…' : 'Guardado ✓';
  }
  function ctAdd(hoja, d, btn) {
    if (btn) busy(btn, 'Añadiendo…');
    return nbRpc('conta_guardar', { p_id: null, p_hoja: hoja, p_datos: d, p_orden: null, p_box: null }).then(function (j) {
      if (btn) unbusy(btn);
      var r = ctRow(j); CT.filas.push(r); return r;
    }, function (e) { if (btn) unbusy(btn); toast(nbMsg(e)); return null; });
  }
  function ctDel(r) {
    var txt = r.hoja === 'mov' ? (r.d.concepto || 'este movimiento') : r.hoja === 'fijo' ? (r.d.concepto || 'este gasto fijo') : r.hoja === 'rama' ? (r.d.nombre || 'esta rama') : (ctBoxVal(r, 'nombre') || 'este box');
    if (r.hoja === 'rama') {
      var n = (CT.filas || []).filter(function (x) { return (x.hoja === 'mov' || x.hoja === 'fijo') && x.d.rama === r.id; }).length;
      if (n) { toast('«' + txt + '» la usan ' + plural(n, 'fila', 'filas') + '. Cámbiales la rama antes de borrarla.'); return; }
    }
    ask({ title: 'Borrar la fila', text: 'Se borra «' + txt + '». No se puede deshacer.', ok: 'Borrar', danger: true }).then(function (ok) {
      if (!ok) return;
      var k = ctKey(r); delete CT.dirty[k]; clearTimeout(CT.timers[k]);
      (r.id ? nbRpc('conta_borrar', { p_id: r.id }) : Promise.resolve()).then(function () {
        CT.filas = CT.filas.filter(function (x) { return x !== r; }); ctPaint(); toast('Fila borrada');
      }, function (e) { toast(nbMsg(e)); });
    });
  }

  // ---- La rejilla tipo Excel: letras arriba, números de fila a la izquierda, casillas que se escriben
  // col: { k, t, w, type: text|num|date|sel|chk|calc, opts, calc(r), get(r), set(r, v), tint(r), ro(r), max }
  function ctGrid(cols, rows, o) {
    o = o || {};
    var wrap = h('div', { class: 'ct-gw' }), tb = h('tbody'), table = h('table', { class: 'ct-g' + (o.cls ? ' ' + o.cls : '') });
    var nar = ctNarrow();
    var colg = h('colgroup', null, [h('col', { style: 'width:40px' })].concat(cols.map(function (c) { var w = c.w || 120; if (nar) w = c.k === o.freeze ? Math.min(w, 150) : Math.round(w * 0.92); return h('col', { style: 'width:' + w + 'px' }); }), o.del ? [h('col', { style: 'width:40px' })] : []));
    table.appendChild(colg);
    table.appendChild(h('thead', null, [
      h('tr', { class: 'ct-lt' }, [h('th', { class: 'ct-rn' })].concat(cols.map(function (c, i) { return h('th', { class: c.k === o.freeze ? 'fz' : null, text: CT_LET.charAt(i) }); }), o.del ? [h('th')] : [])),
      h('tr', { class: 'ct-hd' }, [h('th', { class: 'ct-rn', text: '1' })].concat(cols.map(function (c) { return h('th', { class: (c.type === 'num' || c.type === 'calc' ? 'n' : '') + (c.k === o.freeze ? ' fz' : ''), text: c.t }); }), o.del ? [h('th')] : []))
    ]));
    rows.forEach(function (r, ri) { tb.appendChild(ctTr(cols, r, ri + 2, o)); });
    if (!rows.length && o.empty) tb.appendChild(h('tr', { class: 'ct-empty' }, [h('td', { class: 'ct-rn', text: '2' }), h('td', { colspan: String(cols.length + (o.del ? 1 : 0)), text: o.empty })]));
    if (o.foot) tb.appendChild(o.foot(rows.length + 2));
    table.appendChild(tb); wrap.appendChild(table);
    // Intro baja a la casilla de abajo, como en Excel
    table.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' || ev.isComposing || !ev.target.matches('input.ct-in')) return;
      ev.preventDefault();
      var td = ev.target.closest('td'), tr = td.parentNode, i = Array.prototype.indexOf.call(tr.children, td), nx = tr.nextElementSibling;
      while (nx && !(nx.children[i] && nx.children[i].querySelector('input,select'))) nx = nx.nextElementSibling;
      if (nx) { var f = nx.children[i].querySelector('input,select'); f.focus(); if (f.select) f.select(); } else ev.target.blur();
    });
    return wrap;
  }
  function ctTr(cols, r, n, o) {
    var tr = h('tr', { 'data-id': ctKey(r) }), calcs = [];
    tr.appendChild(h('td', { class: 'ct-rn', text: String(n) }));
    function refresh() { calcs.forEach(function (f) { f(); }); if (o.onChange) o.onChange(r); }
    cols.forEach(function (c) {
      var td = h('td', { class: 'ct-c t-' + (c.type || 'text') + (c.k === o.freeze ? ' fz' : '') }), get = c.get || function (x) { return x.d[c.k]; };
      function setv(v) { if (c.set) c.set(r, v); else r.d[c.k] = v; ctTouch(r); refresh(); }
      function tint() { var t = c.tint && c.tint(r); td.style.setProperty('--ct', t || 'transparent'); td.classList.toggle('tint', !!t); }
      var ro = c.ro && c.ro(r);
      if (c.type === 'calc' || ro) {
        var paint = function () { var v = c.calc ? c.calc(r) : get(r); td.textContent = v == null ? '' : v; tint(); var e = c.extra && c.extra(r); if (e) td.appendChild(e); };
        td.classList.add('ro'); if (c.type === 'calc') td.classList.add('n');
        calcs.push(paint); paint();
      } else if (c.type === 'sel') {
        var s = h('select', { class: 'ct-in', 'aria-label': c.t });
        var opts = typeof c.opts === 'function' ? c.opts(r) : c.opts;
        if (!c.req) s.appendChild(h('option', { value: '', text: '—' }));
        opts.forEach(function (op) {
          if (op.g) { s.appendChild(h('optgroup', { label: op.g }, op.o.map(function (x) { return h('option', { value: x[0], text: x[1] }); }))); return; }
          var v = Array.isArray(op) ? op : [op, op]; s.appendChild(h('option', { value: String(v[0]), text: v[1] }));
        });
        var cur = get(r); s.value = cur == null ? '' : String(cur);
        if (s.value !== (cur == null ? '' : String(cur)) && cur != null && cur !== '') { s.appendChild(h('option', { value: String(cur), text: String(cur) })); s.value = String(cur); }
        s.addEventListener('change', function () { setv(c.num ? (s.value === '' ? null : +s.value) : s.value); tint(); });
        td.appendChild(s); tint(); calcs.push(tint);
      } else if (c.type === 'chk') {
        var cb = h('input', { type: 'checkbox', class: 'ct-cb', 'aria-label': c.t });
        cb.checked = !!get(r);
        cb.addEventListener('change', function () { setv(cb.checked); });
        td.appendChild(cb);
      } else if (c.type === 'num') {
        var ni = h('input', { class: 'ct-in n', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': c.t, maxlength: '14' });
        var show = function () { var v = ctNum(get(r)); ni.value = v == null ? '' : ctF(v); };
        show();
        ni.addEventListener('focus', function () { var v = ctNum(get(r)); ni.value = v == null ? '' : String(v).replace('.', ','); setTimeout(function () { try { ni.select(); } catch (e) {} }, 0); });
        ni.addEventListener('input', function () { var v = ctNum(ni.value); if (ni.value.trim() === '' || v != null) { if (c.set) c.set(r, v); else r.d[c.k] = v; ctTouch(r); refresh(); } });
        ni.addEventListener('blur', function () { if (ni.value.trim() !== '' && ctNum(ni.value) == null) toast('Escribe un número, por ejemplo 23,50'); show(); });
        td.appendChild(ni);
      } else {
        var ti = h('input', { class: 'ct-in', type: c.type === 'date' ? 'date' : 'text', autocomplete: 'off', 'aria-label': c.t, maxlength: c.type === 'date' ? null : String(c.max || 160) });
        ti.value = get(r) || '';
        ti.addEventListener(c.type === 'date' ? 'change' : 'input', function () { setv(ti.value); });
        td.appendChild(ti);
        var ex = c.extra && c.extra(r); if (ex) td.appendChild(ex);
      }
      tr.appendChild(td);
    });
    if (o.del) tr.appendChild(h('td', { class: 'ct-x' }, (!o.canDel || o.canDel(r)) ? h('button', { class: 'ct-del', type: 'button', 'aria-label': 'Borrar fila', title: 'Borrar fila', text: '×', onclick: function () { ctDel(r); } }) : null));
    return tr;
  }
  function ctRamaOpts(tipo) {
    var L = ctRamas(), ing = L.filter(function (x) { return x.d.tipo === 'Ingreso'; }), gas = L.filter(function (x) { return x.d.tipo !== 'Ingreso'; });
    var m = function (x) { return [x.id, x.d.nombre || 'Sin nombre']; };
    if (tipo === 'Gasto') return gas.map(m);
    return [{ g: 'Ingresos', o: ing.map(m) }, { g: 'Gastos', o: gas.map(m) }];
  }
  function ctRamaTint(r) { var x = ctRama(r.d.rama); return x ? ctColor(x.d.color) : ''; }
  function ctSum(items) {
    return h('div', { class: 'ct-sum' }, items.map(function (it) {
      return h('div', { class: 'ct-sm' + (it.cls ? ' ' + it.cls : '') }, [h('span', { class: 'ct-sl', text: it.l }), h('b', { text: it.v })]);
    }));
  }

  // ---- Hojas
  function ctHojaMov() {
    var box = h('div');
    var years = {}; ctRows('mov').forEach(function (r) { var y = String(r.d.fecha || '').slice(0, 4); if (/^\d{4}$/.test(y)) years[y] = 1; });
    years[todayStr().slice(0, 4)] = 1;
    var ys = Object.keys(years).sort();
    if (CT.movAnio && !years[CT.movAnio]) CT.movAnio = '';
    var sumEl = h('div');
    function sums() {
      var L = ctMovs(CT.movAnio), i = 0, g = 0, pi = 0, pg = 0, sin = 0;
      L.forEach(function (r) { var t = ctTotal(r) || 0; if (!ctRama(r.d.rama)) { if (t) sin++; return; } if (ctTipo(r.d.rama) === 'Ingreso') { i += t; if (r.d.estado === 'Pendiente') pi += t; } else { g += t; if (r.d.estado === 'Pendiente') pg += t; } });
      sumEl.textContent = '';
      sumEl.appendChild(ctSum([{ l: 'Ingresos (con IVA)', v: ctEur(i) }, { l: 'Gastos (con IVA)', v: ctEur(g) }, { l: 'Te deben', v: ctEur(pi), cls: pi ? 'warn' : '' }, { l: 'Tienes por pagar', v: ctEur(pg), cls: pg ? 'warn' : '' }].concat(sin ? [{ l: 'Sin rama: no cuentan', v: String(sin), cls: 'warn' }] : [])));
    }
    box.appendChild(h('div', { class: 'cats ct-ys', role: 'group', 'aria-label': 'Año' }, [['', 'Todos']].concat(ys.map(function (y) { return [y, y]; })).map(function (y) {
      return h('button', { class: 'cat' + (CT.movAnio === y[0] ? ' on' : ''), type: 'button', 'aria-pressed': CT.movAnio === y[0] ? 'true' : 'false', text: y[1], onclick: function () { CT.movAnio = y[0]; if (y[0]) CT.anio = +y[0]; ctPaint(); } });
    })));
    box.appendChild(sumEl); sums();
    var rows = ctMovs(CT.movAnio).sort(function (a, b) { var x = a.d.fecha || '9999', y = b.d.fecha || '9999'; return x < y ? -1 : x > y ? 1 : a.orden - b.orden; });
    var cols = [
      { k: 'fecha', t: 'Fecha', type: 'date', w: 132 },
      { k: 'rama', t: 'Rama', type: 'sel', w: 170, opts: function () { return ctRamaOpts(); }, tint: function (r) { return ctRamaTint(r) || (ctNum(r.d.base) ? CT_COLOR.rojo : ''); } },
      { k: 'concepto', t: 'Concepto', w: 240, max: 200, extra: function (r) { return r.d.box ? h('span', { class: 'ct-tag', text: 'Box' }) : r.d.fijo ? h('span', { class: 'ct-tag', text: 'Fijo' }) : null; } },
      { k: 'base', t: 'Base (€, sin IVA)', type: 'num', w: 120 },
      { k: 'iva', t: '% IVA', type: 'sel', w: 82, num: true, req: true, opts: [[21, '21%'], [10, '10%'], [4, '4%'], [0, '0%']] },
      { k: 'ivae', t: 'IVA (€)', type: 'calc', w: 100, calc: function (r) { return r.d.base == null || r.d.base === '' ? '' : ctF(ctIva(r)); } },
      { k: 'total', t: 'Total (€)', type: 'calc', w: 110, calc: function (r) { var t = ctTotal(r); return t == null ? '' : ctF(t); } },
      { k: 'tipo', t: 'Tipo', type: 'calc', w: 86, calc: function (r) { return ctTipo(r.d.rama); }, tint: function (r) { var t = ctTipo(r.d.rama); return t === 'Ingreso' ? CT_COLOR.verde : t ? CT_COLOR.rojo : ''; } },
      { k: 'estado', t: 'Estado', type: 'sel', w: 116, req: true, opts: ['Pagado', 'Pendiente'], tint: function (r) { return r.d.estado === 'Pagado' ? CT_COLOR.verde : r.d.estado === 'Pendiente' ? CT_COLOR.naranja : ''; } },
      { k: 'forma', t: 'Forma de pago', type: 'sel', w: 136, opts: CT_FORMA },
      { k: 'factura', t: 'Factura o justificante', w: 170, max: 160 },
      { k: 'notas', t: 'Notas', w: 240, max: 400 }];
    box.appendChild(ctGrid(cols, rows, { del: true, freeze: 'concepto', onChange: sums, empty: 'Todavía no hay movimientos. Pulsa «+ Añadir movimiento».' }));
    var add = h('button', { class: 'btn sm ct-add', type: 'button', text: '+ Añadir movimiento' });
    add.onclick = function () {
      var f = CT.movAnio && CT.movAnio !== todayStr().slice(0, 4) ? CT.movAnio + '-01-01' : todayStr();
      ctAdd('mov', { fecha: f, iva: 21, estado: 'Pagado' }, add).then(function (r) { if (r) { ctPaint(); ctFocus(r, 1); } });
    };
    box.appendChild(h('div', { class: 'bar ct-bar' }, [add, h('span', { class: 'muted small', text: 'El IVA y el total se calculan solos. «Tipo» sale de la rama. Los cobros de «Boxes» y los pagos de «Gastos fijos» se apuntan aquí solos.' })]));
    return box;
  }
  function ctHojaFijo() {
    var box = h('div'), sumEl = h('div');
    function sums() {
      var L = ctRows('fijo'), m = 0, a = 0, t = 0, toca = 0;
      L.forEach(function (r) { var x = ctAlMes(r) || 0; t += x; if (r.d.activo) { m += x; a += ctAlAnio(r) || 0; } if (ctFijoToca(r)) toca++; });
      sumEl.textContent = '';
      sumEl.appendChild(ctSum([{ l: 'Al mes (los activos)', v: ctEur(m) }, { l: 'Al año (los activos)', v: ctEur(a) }, { l: 'Al mes si los activas todos', v: ctEur(t) }, { l: 'Pagos por apuntar', v: String(toca), cls: toca ? 'warn' : '' }]));
    }
    box.appendChild(sumEl); sums();
    var cols = [
      { k: 'concepto', t: 'Concepto', w: 230, max: 160 },
      { k: 'rama', t: 'Rama', type: 'sel', w: 170, opts: function () { return ctRamaOpts('Gasto'); }, tint: ctRamaTint },
      { k: 'importe', t: 'Importe (€, sin IVA)', type: 'num', w: 120 },
      { k: 'iva', t: '% IVA', type: 'sel', w: 82, num: true, req: true, opts: [[21, '21%'], [10, '10%'], [4, '4%'], [0, '0%']], get: function (r) { return r.d.iva == null ? 21 : r.d.iva; } },
      { k: 'cada', t: 'Cada cuánto', type: 'sel', w: 124, req: true, opts: Object.keys(CT_CADA) },
      { k: 'mes', t: 'Al mes (€)', type: 'calc', w: 100, calc: function (r) { var v = ctAlMes(r); return v == null ? '' : ctF(v); } },
      { k: 'anio', t: 'Al año (€)', type: 'calc', w: 100, calc: function (r) { var v = ctAlAnio(r); return v == null ? '' : ctF(v); } },
      { k: 'activo', t: 'Activo', type: 'chk', w: 72 },
      { k: 'proximo', t: 'Próximo pago', type: 'date', w: 132, tint: function (r) { return ctFijoToca(r) ? CT_COLOR.naranja : ''; } },
      { k: 'apunta', t: 'En «Movimientos»', type: 'calc', w: 190, calc: function () { return ''; }, extra: function (r) {
        var L = ctFijoMovs(r).sort(function (a, b) { return (a.d.fecha || '') < (b.d.fecha || '') ? 1 : -1; }), toca = ctFijoToca(r);
        var b = h('button', { class: 'btn sm ct-ap' + (toca ? '' : ' ghost'), type: 'button', text: '+ Apuntar pago', title: 'Apuntar un pago, con su fecha, en «Movimientos»' });
        b.onclick = function () { ctPagosFijo(r); };
        return h('span', { class: 'ct-apw' }, [b, L.length ? h('button', { class: 'lnk small', type: 'button', text: 'Último: ' + ctFechaTxt(L[0].d.fecha), title: 'Ver o borrar los pagos apuntados', onclick: function () { ctPagosFijo(r); } }) : null]);
      } },
      { k: 'notas', t: 'Notas', w: 280, max: 400 }];
    box.appendChild(ctGrid(cols, ctRows('fijo'), { del: true, freeze: 'concepto', onChange: sums, empty: 'Todavía no hay gastos fijos.' }));
    var add = h('button', { class: 'btn sm ct-add', type: 'button', text: '+ Añadir gasto fijo' });
    add.onclick = function () { ctAdd('fijo', { cada: 'Mensual', activo: true }, add).then(function (r) { if (r) { ctPaint(); ctFocus(r, 0); } }); };
    box.appendChild(h('div', { class: 'bar ct-bar' }, [add, h('span', { class: 'muted small', text: 'Solo cuentan los que tienen marcado «Activo». «Apuntar pago» lo pasa a «Movimientos» con la fecha que elijas y adelanta el próximo pago. Ahí mismo puedes borrar un pago apuntado.' })]));
    return box;
  }
  function ctHojaBox() {
    var box = h('div'), sumEl = h('div'), rows = ctBoxRows();
    function sums() {
      var act = rows.filter(function (r) { return ctBoxVal(r, 'estado') === 'Activo'; });
      var euros = act.reduce(function (s, r) { return s + ctN(r.d.cuota); }, 0), sin = act.filter(function (r) { return !ctPagado(r); }).length;
      sumEl.textContent = '';
      sumEl.appendChild(ctSum([{ l: 'Boxes activos', v: String(act.length) }, { l: 'Lo que pagan al mes (sin IVA)', v: ctEur(euros) }, { l: 'Activos sin pagar este mes', v: String(sin), cls: sin ? 'warn' : '' }]));
    }
    box.appendChild(sumEl); sums();
    var get = function (k) { return function (r) { return ctBoxVal(r, k); }; };
    var cols = [
      { k: 'nombre', t: 'Box', w: 190, max: 60, get: get('nombre'), ro: function (r) { return !!r.app; }, extra: function (r) { return r.app ? h('span', { class: 'ct-tag', text: 'En Wodia' + (r.app.pausado ? ' · en pausa' : '') }) : null; } },
      { k: 'ciudad', t: 'Ciudad', w: 120, max: 60, get: get('ciudad') },
      { k: 'contacto', t: 'Contacto', w: 150, max: 80, get: get('contacto') },
      { k: 'tel', t: 'Teléfono o correo', w: 190, max: 120, get: get('tel') },
      { k: 'cuota', t: 'Cuota al mes (€, sin IVA)', type: 'num', w: 128 },
      { k: 'alta', t: 'Fecha de alta', type: 'date', w: 132, get: get('alta') },
      { k: 'estado', t: 'Estado', type: 'sel', w: 116, req: true, opts: Object.keys(CT_EST), get: get('estado'), tint: function (r) { var e = ctBoxVal(r, 'estado'); return CT_EST[e] ? ctColor(CT_EST[e]) : ''; } },
      { k: 'pagado', t: 'Pagado este mes', type: 'sel', w: 128, req: true, opts: ['Pagado', 'Pendiente'], get: function (r) { return ctPagado(r) ? 'Pagado' : 'Pendiente'; }, set: function (r, v) {
        if ((v === 'Pagado') === ctPagado(r)) return;
        (v === 'Pagado' ? ctCobrarBox(r) : ctDescobrarBox(r)).then(function () { ctPaint(); });
      }, tint: function (r) { return ctPagado(r) ? CT_COLOR.verde : ctBoxVal(r, 'estado') === 'Activo' ? CT_COLOR.naranja : ''; } },
      { k: 'cobrado', t: 'Cobrado en ' + CT.anio + ' (€, sin IVA)', type: 'calc', w: 140, calc: function (r) { var v = ctCobrado(r, CT.anio); return v ? ctF(v) : ''; } },
      { k: 'notas', t: 'Notas', w: 260, max: 400 }];
    box.appendChild(ctGrid(cols, rows, { del: true, freeze: 'nombre', canDel: function (r) { return !r.app; }, onChange: sums, empty: 'Todavía no hay boxes.' }));
    var add = h('button', { class: 'btn sm ct-add', type: 'button', text: '+ Añadir box a mano' });
    add.onclick = function () { ctAdd('box', { estado: 'De prueba', alta: todayStr() }, add).then(function (r) { if (r) { ctPaint(); ctFocus(r, 0); } }); };
    box.appendChild(h('div', { class: 'bar ct-bar' }, [add, h('span', { class: 'muted small', text: 'Los boxes de Wodia salen solos. Al poner «Pagado», el cobro se apunta solo en «Movimientos» con su cuota. Cada mes vuelve a «Pendiente».' })]));
    return box;
  }
  function ctHojaRama() {
    var box = h('div');
    box.appendChild(h('p', { class: 'muted small ct-p', text: 'Las ramas ordenan tus ingresos y gastos. Si cambias el nombre de una, se cambia en todas sus filas.' }));
    var cols = [
      { k: 'nombre', t: 'Rama', w: 190, max: 40 },
      { k: 'tipo', t: 'Tipo', type: 'sel', w: 110, req: true, opts: ['Ingreso', 'Gasto'], tint: function (r) { return r.d.tipo === 'Ingreso' ? CT_COLOR.verde : r.d.tipo ? CT_COLOR.rojo : ''; } },
      { k: 'color', t: 'Color', type: 'sel', w: 120, req: true, opts: Object.keys(CT_COLOR).map(function (k) { return [k, k.charAt(0).toUpperCase() + k.slice(1)]; }), tint: function (r) { return ctColor(r.d.color); } },
      { k: 'suma', t: 'En ' + CT.anio + ' (€, sin IVA)', type: 'calc', w: 130, calc: function (r) { var v = ctMovs(CT.anio).reduce(function (s, m) { return s + (m.d.rama === r.id ? ctN(m.d.base) : 0); }, 0); return v ? ctF(v) : ''; } },
      { k: 'filas', t: 'Movimientos', type: 'calc', w: 104, calc: function (r) { var n = ctRows('mov').filter(function (m) { return m.d.rama === r.id; }).length; return n ? String(n) : ''; } },
      { k: 'incluye', t: 'Qué incluye', w: 380, max: 200 }];
    box.appendChild(ctGrid(cols, ctRamas(), { del: true, freeze: 'nombre' }));
    var add = h('button', { class: 'btn sm ct-add', type: 'button', text: '+ Añadir rama' });
    add.onclick = function () {
      var used = {}; ctRamas().forEach(function (x) { used[x.d.color] = 1; });
      var col = Object.keys(CT_COLOR).filter(function (k) { return !used[k]; })[0] || 'gris';
      ctAdd('rama', { nombre: '', tipo: 'Gasto', color: col }, add).then(function (r) { if (r) { ctPaint(); ctFocus(r, 0); } });
    };
    box.appendChild(h('div', { class: 'bar ct-bar' }, [add]));
    return box;
  }
  // Resumen del año: cada mes, por ramas, y el IVA por trimestres
  function ctResumen(anio) {
    var ram = ctRamas(), ing = ram.filter(function (x) { return x.d.tipo === 'Ingreso'; }), gas = ram.filter(function (x) { return x.d.tipo !== 'Ingreso'; });
    var M = [], i;
    for (i = 0; i < 12; i++) M.push({ mes: i, ing: 0, gas: 0, by: {}, ivaR: 0, ivaS: 0 });
    ctMovs(anio).forEach(function (r) {
      var m = +String(r.d.fecha).slice(5, 7) - 1; if (!(m >= 0 && m < 12) || !r.d.rama || !ctRama(r.d.rama)) return;
      var b = ctN(r.d.base), x = M[m];
      x.by[r.d.rama] = (x.by[r.d.rama] || 0) + b;
      if (ctTipo(r.d.rama) === 'Ingreso') { x.ing += b; x.ivaR += ctIva(r); } else { x.gas += b; x.ivaS += ctIva(r); }
    });
    var acc = 0;
    M.forEach(function (x) { x.res = x.ing - x.gas; acc += x.res; x.acc = acc; });
    var T = { ing: 0, gas: 0, res: 0, by: {} };
    M.forEach(function (x) { T.ing += x.ing; T.gas += x.gas; T.res += x.res; Object.keys(x.by).forEach(function (k) { T.by[k] = (T.by[k] || 0) + x.by[k]; }); });
    return { M: M, T: T, ing: ing, gas: gas };
  }
  function ctAnioSel() {
    var ys = {}, y0 = +todayStr().slice(0, 4);
    ys[y0] = 1; ys[y0 + 1] = 1;
    ctRows('mov').forEach(function (r) { var y = +String(r.d.fecha || '').slice(0, 4); if (y > 2000) ys[y] = 1; });
    var s = h('select', { class: 'i ct-anio', 'aria-label': 'Año' }, Object.keys(ys).sort().map(function (y) { return h('option', { value: y, text: y }); }));
    s.value = String(CT.anio);
    s.addEventListener('change', function () { CT.anio = +s.value; if (CT.movAnio) CT.movAnio = s.value; ctPaint(); });
    return h('label', { class: 'ct-al' }, ['Año ', s]);
  }
  function ctHojaResumen() {
    var R = ctResumen(CT.anio), box = h('div');
    box.appendChild(h('div', { class: 'ct-row' }, [ctAnioSel(), h('span', { class: 'muted small', text: 'Importes sin IVA. Salen solos de «Movimientos».' })]));
    var rcols = R.ing.concat(R.gas);
    var head = ['Mes', 'Ingresos', 'Gastos', 'Resultado', 'Acumulado'].concat(rcols.map(function (x) { return x.d.nombre || 'Sin nombre'; }));
    var t = h('table', { class: 'ct-g ct-ro' });
    t.appendChild(h('colgroup', null, [h('col', { style: 'width:40px' }), h('col', { style: 'width:110px' })].concat(head.slice(1).map(function () { return h('col', { style: 'width:118px' }); }))));
    t.appendChild(h('thead', null, [
      h('tr', { class: 'ct-lt' }, [h('th', { class: 'ct-rn' })].concat(head.map(function (x, i) { return h('th', { class: i ? null : 'fz', text: CT_LET.charAt(i) }); }))),
      h('tr', { class: 'ct-hd' }, [h('th', { class: 'ct-rn', text: '1' })].concat(head.map(function (x, i) {
        var rr = rcols[i - 5]; return h('th', { class: i ? 'n' : 'fz', style: rr ? '--ct:' + ctColor(rr.d.color) : null }, [rr ? h('i', { class: 'ct-dot', 'aria-hidden': 'true' }) : null, x]);
      })))]));
    var tb = h('tbody');
    function cell(v, cls) { return h('td', { class: 'ct-c ro n' + (cls ? ' ' + cls : ''), text: v }); }
    R.M.forEach(function (x, i) {
      tb.appendChild(h('tr', null, [h('td', { class: 'ct-rn', text: String(i + 2) }), h('td', { class: 'ct-c ro fz', text: MN[i].charAt(0).toUpperCase() + MN[i].slice(1) }), cell(ctF(x.ing)), cell(ctF(x.gas)), cell(ctF(x.res), x.res < 0 ? 'neg' : ''), cell(ctF(x.acc), x.acc < 0 ? 'neg' : '')]
        .concat(rcols.map(function (rr) { return cell(x.by[rr.id] ? ctF(x.by[rr.id]) : ''); }))));
    });
    tb.appendChild(h('tr', { class: 'ct-tot' }, [h('td', { class: 'ct-rn', text: '14' }), h('td', { class: 'ct-c ro fz', text: 'Total ' + CT.anio }), cell(ctF(R.T.ing)), cell(ctF(R.T.gas)), cell(ctF(R.T.res), R.T.res < 0 ? 'neg' : ''), cell('')]
      .concat(rcols.map(function (rr) { return cell(ctF(R.T.by[rr.id] || 0)); }))));
    t.appendChild(tb);
    box.appendChild(h('div', { class: 'ct-gw' }, t));
    // IVA por trimestre
    box.appendChild(h('h3', { class: 'bx-h3 ct-h3', text: 'IVA por trimestre' }));
    var q = [0, 1, 2, 3].map(function (k) { var a = { r: 0, s: 0 }; R.M.slice(k * 3, k * 3 + 3).forEach(function (x) { a.r += x.ivaR; a.s += x.ivaS; }); return a; });
    var qt = h('table', { class: 'ct-g ct-ro' });
    qt.appendChild(h('colgroup', null, [h('col', { style: 'width:40px' }), h('col', { style: 'width:150px' }), h('col', { style: 'width:170px' }), h('col', { style: 'width:170px' }), h('col', { style: 'width:150px' })]));
    qt.appendChild(h('thead', null, [h('tr', { class: 'ct-hd' }, [h('th', { class: 'ct-rn' }), h('th', { text: 'Trimestre' }), h('th', { class: 'n', text: 'IVA que cobras' }), h('th', { class: 'n', text: 'IVA que pagas' }), h('th', { class: 'n', text: 'Diferencia' })])]));
    var qb = h('tbody'), tr = 0, ts = 0;
    q.forEach(function (a, k) { tr += a.r; ts += a.s; var d = a.r - a.s; qb.appendChild(h('tr', null, [h('td', { class: 'ct-rn', text: String(k + 1) }), h('td', { class: 'ct-c ro', text: (k + 1) + 'º trimestre' }), cell(ctF(a.r)), cell(ctF(a.s)), cell(ctF(d), d < 0 ? 'neg' : '')])); });
    qb.appendChild(h('tr', { class: 'ct-tot' }, [h('td', { class: 'ct-rn', text: '5' }), h('td', { class: 'ct-c ro', text: 'Total ' + CT.anio }), cell(ctF(tr)), cell(ctF(ts)), cell(ctF(tr - ts), tr - ts < 0 ? 'neg' : '')]));
    qt.appendChild(qb);
    box.appendChild(h('div', { class: 'ct-gw' }, qt));
    box.appendChild(h('p', { class: 'muted small ct-p', text: 'La diferencia es, en principio, lo que le pagas a Hacienda cada trimestre (si sale en negativo, te la devuelven o la compensas). Confírmalo siempre con tu gestoría.' }));
    return box;
  }
  // Panel: el resumen de un vistazo, con gráficas
  function ctHojaPanel() {
    var R = ctResumen(CT.anio), box = h('div');
    var fijos = 0; ctRows('fijo').forEach(function (r) { if (r.d.activo) fijos += ctAlMes(r) || 0; });
    var bx = ctBoxRows().filter(function (r) { return ctBoxVal(r, 'estado') === 'Activo'; }).reduce(function (s, r) { return s + ctN(r.d.cuota); }, 0);
    var deben = 0, debes = 0, sinPagar = ctBoxRows().filter(function (r) { return ctBoxVal(r, 'estado') === 'Activo' && !ctPagado(r); }).length, toca = ctRows('fijo').filter(ctFijoToca).length;
    ctRows('mov').forEach(function (r) { if (r.d.estado !== 'Pendiente' || !ctRama(r.d.rama)) return; var t = ctTotal(r) || 0; if (ctTipo(r.d.rama) === 'Ingreso') deben += t; else debes += t; });
    box.appendChild(h('div', { class: 'ct-row' }, [ctAnioSel(), h('span', { class: 'muted small', text: 'Importes sin IVA. Toca un recuadro para ver de dónde sale.' })]));
    function tile(l, v, s, cls, go) { return h('button', { type: 'button', class: 'adm-t ct-t ct-go' + (cls ? ' ' + cls : ''), title: 'Ver en «' + { mov: 'Movimientos', resumen: 'Resumen', fijo: 'Gastos fijos', box: 'Boxes' }[go] + '»', onclick: function () { ctGo(go); } }, [h('span', { class: 'adm-tl', text: l }), h('b', { text: v }), s ? h('span', { class: 'adm-ts', text: s }) : null]); }
    var mg = R.T.ing ? Math.round(R.T.res / R.T.ing * 100) : null;
    box.appendChild(h('div', { class: 'ct-ts' }, [
      tile('Ingresos', ctEur0(R.T.ing), 'en ' + CT.anio, '', 'mov'),
      tile('Gastos', ctEur0(R.T.gas), 'en ' + CT.anio, '', 'mov'),
      tile('Beneficio', ctEur0(R.T.res), R.T.res < 0 ? 'pierdes dinero' : 'lo que te queda', R.T.res < 0 ? 'neg' : 'pos', 'resumen'),
      tile('Margen', mg == null ? '–' : mg + ' %', 'del dinero que entra', '', 'resumen'),
      tile('Gastos fijos', ctEur0(fijos), toca ? plural(toca, 'pago', 'pagos') + ' por apuntar' : 'al mes, los activos', toca ? 'warn' : '', 'fijo'),
      tile('Boxes', ctEur0(bx), sinPagar ? plural(sinPagar, 'box', 'boxes') + ' sin pagar este mes' : 'al mes, los activos', sinPagar ? 'warn' : '', 'box'),
      tile('Te deben', ctEur0(deben), 'cobros pendientes, con IVA', deben ? 'warn' : '', 'mov'),
      tile('Tienes por pagar', ctEur0(debes), 'pagos pendientes, con IVA', debes ? 'warn' : '', 'mov')]));
    var d = R.M.map(function (x) { return { lab: MN[x.mes].slice(0, 3), full: MN[x.mes] + ' ' + CT.anio, ing: x.ing, gas: x.gas, res: x.res, acc: x.acc }; });
    var c1 = h('div', { class: 'ch-box', 'data-ct': 'bars' }); c1._data = d;
    var c2 = h('div', { class: 'ch-box', 'data-ct': 'line' }); c2._data = d;
    box.appendChild(h('div', { class: 'ct-chs' }, [
      h('div', { class: 'card ct-ch' }, [h('h3', { class: 'bx-h3', text: 'Ingresos y gastos por mes' }), h('div', { class: 'ch-lg' }, [h('span', null, [h('i', { class: 'ch-k rect', style: 'background:var(--ct-in)' }), 'Ingresos']), h('span', null, [h('i', { class: 'ch-k rect', style: 'background:var(--ct-out)' }), 'Gastos'])]), c1]),
      h('div', { class: 'card ct-ch' }, [h('h3', { class: 'bx-h3', text: 'Beneficio acumulado del año' }), h('p', { class: 'muted small', style: 'margin:2px 0 0', text: 'Por encima de la raya, ganas; por debajo, pierdes.' }), c2])]));
    function porRama(title, L) {
      var tot = L.reduce(function (s, x) { return s + (R.T.by[x.id] || 0); }, 0);
      return h('div', { class: 'card ct-ch' }, [h('h3', { class: 'bx-h3', text: title }), h('div', { class: 'ct-rb' }, L.map(function (x) {
        var v = R.T.by[x.id] || 0, p = tot ? v / tot * 100 : 0;
        return h('div', { class: 'ct-rbr', style: '--ct:' + ctColor(x.d.color) }, [
          h('span', { class: 'ct-rbn' }, [h('i', { class: 'ct-dot', 'aria-hidden': 'true' }), x.d.nombre || 'Sin nombre']),
          h('span', { class: 'ct-rbv', text: ctEur0(v) + (tot ? ' · ' + Math.round(p) + ' %' : '') }),
          h('span', { class: 'ct-rbb', 'aria-hidden': 'true' }, h('i', { style: 'width:' + p.toFixed(1) + '%' }))]);
      }))]);
    }
    box.appendChild(h('div', { class: 'ct-chs' }, [porRama('Ingresos por rama', R.ing), porRama('Gastos por rama', R.gas)]));
    setTimeout(ctDrawCharts, 0);
    return box;
  }
  function ctDrawCharts() { Array.prototype.forEach.call(document.querySelectorAll('.ch-box[data-ct]'), function (b) { if (b._data) (b.dataset.ct === 'bars' ? ctBars : ctLine)(b, b._data); }); }
  var ctRz = 0;
  function ctNarrow() { return window.innerWidth < 620; }
  var ctWasNarrow = ctNarrow();
  window.addEventListener('resize', function () {
    clearTimeout(ctRz);
    ctRz = setTimeout(function () {
      if (S.view !== 'conta') return;
      var n = ctNarrow(), typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('.ct-g');
      if (n !== ctWasNarrow && !typing) { ctWasNarrow = n; ctPaint(); } else ctDrawCharts();
    }, 150);
  });
  function ctTipAt(box, x, y, title, lines) {
    var t = chTip(box); t.textContent = '';
    t.appendChild(h('b', { class: 'ch-tt', text: title }));
    lines.forEach(function (l) { t.appendChild(h('span', { class: 'ch-tr' }, [h('i', { class: 'ch-k rect', style: 'background:' + l[0] }), l[1] + ': ', h('strong', { text: l[2] })])); });
    t.hidden = false;
    var bw = box.clientWidth, tw = t.offsetWidth, th = t.offsetHeight;
    t.style.left = Math.max(0, Math.min(bw - tw, x - tw / 2)) + 'px'; t.style.top = Math.max(0, y - th - 10) + 'px';
  }
  function ctTick(v) { var a = Math.abs(v); return (v < 0 ? '-' : '') + (a >= 1000 ? (Math.round(a / 100) / 10).toLocaleString('es-ES') + ' mil' : Math.round(a).toLocaleString('es-ES')); }
  function ctScale(lo, hi) { var top = chMax(Math.max(hi, 1)), bot = lo < 0 ? -chMax(-lo) : 0; return [bot, top]; }
  function ctBars(box, data) {
    box.querySelectorAll('svg').forEach(function (x) { x.remove(); });
    var W = Math.max(260, box.clientWidth || 320), H = W >= 560 ? 260 : 200, m = { l: 40, r: 4, t: 12, b: 22 }, pw = W - m.l - m.r, ph = H - m.t - m.b, n = data.length;
    var sc = ctScale(0, Math.max.apply(null, data.map(function (d) { return Math.max(d.ing, d.gas); }))), max = sc[1];
    var y = function (v) { return m.t + ph - v / max * ph; }, band = pw / n, bw = Math.min(14, band * 0.34);
    var svg = sv('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class: 'ch-svg', role: 'img', 'aria-label': 'Ingresos y gastos por mes: ' + data.map(function (d) { return d.full + ', ingresos ' + ctEur(d.ing) + ', gastos ' + ctEur(d.gas); }).join('; ') });
    [0, max / 2, max].forEach(function (t) { svg.appendChild(sv('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'ch-grid' })); svg.appendChild(sv('text', { x: m.l - 6, y: y(t) + 4, class: 'ch-ax', 'text-anchor': 'end' }, [ctTick(t)])); });
    var gs = [];
    data.forEach(function (d, i) {
      var x0 = m.l + band * i + band / 2, g = sv('g', { class: 'ch-col' });
      [[d.ing, 'var(--ct-in)', -bw - 1], [d.gas, 'var(--ct-out)', 1]].forEach(function (s) {
        var hh = s[0] / max * ph; if (hh <= 0) return; var x = x0 + s[2], top = m.t + ph - hh, r = Math.min(3, hh, bw / 2);
        g.appendChild(sv('path', { d: 'M' + x + ',' + (m.t + ph) + 'V' + (top + r) + 'Q' + x + ',' + top + ' ' + (x + r) + ',' + top + 'H' + (x + bw - r) + 'Q' + (x + bw) + ',' + top + ' ' + (x + bw) + ',' + (top + r) + 'V' + (m.t + ph) + 'Z', fill: s[1] }));
      });
      svg.appendChild(g); gs.push(g);
      if (band >= 22 || i % 2 === 0) svg.appendChild(sv('text', { x: x0, y: H - 6, class: 'ch-ax', 'text-anchor': 'middle' }, [d.lab]));
      var hit = sv('rect', { x: m.l + band * i, y: m.t, width: band, height: ph, fill: 'transparent', tabindex: '0', class: 'ch-hit', 'aria-label': d.full + ': ingresos ' + ctEur(d.ing) + ', gastos ' + ctEur(d.gas) });
      function on() { chOffFn = off; gs.forEach(function (c, j) { c.classList.toggle('dim', j !== i); }); ctTipAt(box, x0, y(Math.max(d.ing, d.gas)), d.full.charAt(0).toUpperCase() + d.full.slice(1), [['var(--ct-in)', 'Ingresos', ctEur(d.ing)], ['var(--ct-out)', 'Gastos', ctEur(d.gas)], ['transparent', 'Resultado', ctEur(d.res)]]); }
      function off() { gs.forEach(function (c) { c.classList.remove('dim'); }); chTipHide(box); }
      hit.addEventListener('pointerenter', on); hit.addEventListener('focus', on); hit.addEventListener('pointerleave', chLeave(off)); hit.addEventListener('blur', off);
      svg.appendChild(hit);
    });
    svg.appendChild(sv('line', { x1: m.l, x2: W - m.r, y1: m.t + ph, y2: m.t + ph, class: 'ch-base' }));
    box.insertBefore(svg, box.firstChild);
  }
  function ctLine(box, data) {
    box.querySelectorAll('svg').forEach(function (x) { x.remove(); });
    var W = Math.max(260, box.clientWidth || 320), H = W >= 560 ? 260 : 200, m = { l: 40, r: 10, t: 12, b: 22 }, pw = W - m.l - m.r, ph = H - m.t - m.b, n = data.length;
    var vals = data.map(function (d) { return d.acc; }), sc = ctScale(Math.min.apply(null, vals.concat([0])), Math.max.apply(null, vals.concat([0])));
    var lo = sc[0], hi = sc[1], y = function (v) { return m.t + (hi - v) / (hi - lo) * ph; }, x = function (i) { return m.l + i * pw / (n - 1); };
    var svg = sv('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class: 'ch-svg', role: 'img', 'aria-label': 'Beneficio acumulado: ' + data.map(function (d) { return d.full + ' ' + ctEur(d.acc); }).join(', ') });
    (lo < 0 ? [lo, 0, hi] : [0, hi / 2, hi]).forEach(function (t) { svg.appendChild(sv('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: t === 0 ? 'ch-base' : 'ch-grid' })); svg.appendChild(sv('text', { x: m.l - 6, y: y(t) + 4, class: 'ch-ax', 'text-anchor': 'end' }, [ctTick(t)])); });
    [0, 3, 6, 9, 11].forEach(function (i) { svg.appendChild(sv('text', { x: x(i), y: H - 6, class: 'ch-ax', 'text-anchor': i === 0 ? 'start' : i === 11 ? 'end' : 'middle' }, [data[i].lab])); });
    var cross = sv('line', { y1: m.t, y2: m.t + ph, class: 'ch-cross', visibility: 'hidden' }); svg.appendChild(cross);
    svg.appendChild(sv('path', { d: data.map(function (d, i) { return (i ? 'L' : 'M') + x(i) + ',' + y(d.acc); }).join(''), class: 'ch-line', stroke: 'var(--ct-in)' }));
    var last = data[n - 1].acc;
    svg.appendChild(sv('circle', { cx: x(n - 1), cy: y(last), r: 4, fill: 'var(--ct-in)', class: 'ch-dot' }));
    var dot = sv('circle', { r: 4, fill: 'var(--ct-in)', class: 'ch-dot', visibility: 'hidden' }); svg.appendChild(dot);
    var hit = sv('rect', { x: m.l - 10, y: m.t, width: pw + 20, height: ph, fill: 'transparent', tabindex: '0', class: 'ch-hit', 'aria-label': 'Beneficio acumulado. Usa las flechas para ir mes a mes.' }), cur = n - 1;
    function show(i) {
      cur = Math.max(0, Math.min(n - 1, i)); chOffFn = off; var d = data[cur];
      cross.setAttribute('x1', x(cur)); cross.setAttribute('x2', x(cur)); cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', x(cur)); dot.setAttribute('cy', y(d.acc)); dot.setAttribute('visibility', 'visible');
      ctTipAt(box, x(cur), y(d.acc), d.full.charAt(0).toUpperCase() + d.full.slice(1), [['var(--ct-in)', 'Acumulado', ctEur(d.acc)], ['transparent', 'Ese mes', ctEur(d.res)]]);
    }
    function off() { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); chTipHide(box); }
    function at(ev) { var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * (W / r.width); show(Math.round((px - m.l) / (pw / (n - 1)))); }
    hit.addEventListener('pointermove', at); hit.addEventListener('pointerdown', at);
    hit.addEventListener('pointerleave', chLeave(off)); hit.addEventListener('blur', off); hit.addEventListener('focus', function () { show(cur); });
    hit.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); show(cur + (ev.key === 'ArrowRight' ? 1 : -1)); } });
    svg.appendChild(hit);
    box.insertBefore(svg, box.firstChild);
  }

  // ---- La pantalla
  function ctFocus(r, col) {
    setTimeout(function () {
      var tr = document.querySelector('.ct-g tr[data-id="' + ctKey(r) + '"]'); if (!tr) return;
      var f = tr.querySelectorAll('td.ct-c')[col]; f = f && f.querySelector('input,select'); if (!f) return;
      tr.scrollIntoView({ block: 'nearest' }); f.focus({ preventScroll: true });
    }, 30);
  }
  function ctPaint() {
    var el = document.getElementById('ct-body'); if (!el) return;
    var gw = el.querySelector('.ct-gw'), sl = gw ? gw.scrollLeft : 0;
    el.textContent = ''; el.appendChild(ctBody());
    gw = el.querySelector('.ct-gw'); if (gw && sl) gw.scrollLeft = sl;
    Array.prototype.forEach.call(document.querySelectorAll('.ct-tabs button'), function (b) { b.setAttribute('aria-pressed', b.dataset.h === CT.hoja ? 'true' : 'false'); });
  }
  function ctBody() {
    var f = { panel: ctHojaPanel, resumen: ctHojaResumen, mov: ctHojaMov, fijo: ctHojaFijo, box: ctHojaBox, rama: ctHojaRama }[CT.hoja] || ctHojaPanel;
    return f();
  }
  function viewConta() {
    var wrap = h('div', { class: 'bx adm ct' });
    var st = h('span', { class: 'ct-st', id: 'ct-st', 'aria-live': 'polite' });
    var xl = h('button', { class: 'btn sm', type: 'button', html: ICON.down + '<span>Excel</span>', 'aria-label': 'Descargar todas las cuentas en Excel', title: 'Descargar en Excel', onclick: function () { ctFlushAll().then(ctExcel); } });
    var re = h('button', { class: 'btn sm ghost', type: 'button', text: '↻', 'aria-label': 'Actualizar los datos', title: 'Actualizar', onclick: function () { ctFlushAll().then(function () { CT.filas = null; ctLoad(); render(); }); } });
    wrap.appendChild(h('div', { class: 'ed-top adm-top ct-top' }, [
      h('div', { class: 'adm-tt' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Contabilidad' }), h('p', { class: 'muted small adm-sub', text: 'Las cuentas de Wodia. Lo que escribes se guarda solo.' })]),
      h('div', { class: 'ct-acts' }, [st, xl, re])]));
    if (admSolo(wrap)) return wrap;
    if (!CT.filas) {
      if (CT.err && !CT.ld) { wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: CT.err }), h('button', { class: 'btn', type: 'button', text: 'Reintentar', onclick: function () { CT.err = ''; ctLoad(); render(); } })])); return wrap; }
      ctLoad(); wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return wrap;
    }
    wrap.appendChild(h('div', { class: 'ct-tabs', role: 'group', 'aria-label': 'Hojas' }, CT_HOJAS.map(function (x) {
      return h('button', { type: 'button', 'data-h': x[0], 'aria-pressed': CT.hoja === x[0] ? 'true' : 'false', text: x[1], onclick: function () { if (CT.hoja === x[0]) return; ctFlushAll(); CT.hoja = x[0]; ctPaint(); } });
    })));
    wrap.appendChild(h('div', { id: 'ct-body' }, ctBody()));
    setTimeout(ctStatus, 0);
    return wrap;
  }

  // ---- Descargar en Excel (.xlsx hecho aquí mismo: un zip sin comprimir con las hojas en XML)
  function ctCrc(u8) {
    var t = ctCrc.t; if (!t) { t = ctCrc.t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) crc = t[(crc ^ u8[i]) & 255] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function ctZip(files) {
    var enc = new TextEncoder(), parts = [], cen = [], off = 0;
    function u16(n) { return [n & 255, (n >>> 8) & 255]; }
    function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f[0]), data = enc.encode(f[1]), crc = ctCrc(data);
      var head = [].concat([0x50, 0x4b, 0x03, 0x04], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(head), name, data);
      cen.push(new Uint8Array([].concat([0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), name);
      off += head.length + name.length + data.length;
    });
    var cs = cen.reduce(function (s, x) { return s + x.length; }, 0);
    return new Blob(parts.concat(cen, [new Uint8Array([].concat([0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(files.length), u16(files.length), u32(cs), u32(off), u16(0)))]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function ctXml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  // Hoja: filas de casillas { v, s } (s: 1 título, 2 euros, 3 fecha, 4 euros en negrita, 5 título de tabla)
  function ctSheetXml(rows, widths) {
    function ref(c, r) { return (c >= 26 ? CT_LET.charAt(Math.floor(c / 26) - 1) : '') + CT_LET.charAt(c % 26) + (r + 1); }
    var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
    x += '<cols>' + widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>';
    rows.forEach(function (row, r) {
      x += '<row r="' + (r + 1) + '">';
      row.forEach(function (c, ci) {
        if (c && typeof c === 'object' && c.f) {
          var fv = c.v, str = typeof fv === 'string';
          x += '<c r="' + ref(ci, r) + '"' + (c.s ? ' s="' + c.s + '"' : '') + (str ? ' t="str"' : '') + '><f>' + ctXml(c.f) + '</f>' + (typeof fv === 'number' && isFinite(fv) ? '<v>' + fv + '</v>' : str ? '<v>' + ctXml(fv) + '</v>' : '') + '</c>';
          return;
        }
        if (c == null || c === '' || (typeof c === 'object' && (c.v == null || c.v === ''))) { if (c && c.s) x += '<c r="' + ref(ci, r) + '" s="' + c.s + '"/>'; return; }
        var v = typeof c === 'object' ? c.v : c, s = typeof c === 'object' && c.s ? ' s="' + c.s + '"' : '';
        if (typeof v === 'number') x += '<c r="' + ref(ci, r) + '"' + s + '><v>' + v + '</v></c>';
        else if (typeof v === 'boolean') x += '<c r="' + ref(ci, r) + '"' + s + ' t="b"><v>' + (v ? 1 : 0) + '</v></c>';
        else x += '<c r="' + ref(ci, r) + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + ctXml(v) + '</t></is></c>';
      });
      x += '</row>';
    });
    return x + '</sheetData></worksheet>';
  }
  function ctXDate(s) { if (!s || !/^\d{4}-\d\d-\d\d/.test(s)) return ''; return { v: (Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5, s: 3 }; }
  function ctXE(n, b) { return n == null || n === '' ? '' : { v: Math.round(ctN(n) * 100) / 100, s: b ? 4 : 2 }; }
  // Las hojas del Excel van enlazadas con fórmulas: el Resumen suma «Movimientos», el «Tipo» sale de «Ramas»…
  function ctCol(c) { return (c >= 26 ? CT_LET.charAt(Math.floor(c / 26) - 1) : '') + CT_LET.charAt(c % 26); }
  function ctFE(f, v, b) { return { f: f, v: Math.round((+v || 0) * 100) / 100, s: b ? 4 : 2 }; }
  function ctEntre(y, m1, m2) { return 'Movimientos!$A:$A,">="&DATE(' + y + ',' + m1 + ',1),Movimientos!$A:$A,"<"&DATE(' + y + ',' + m2 + ',1)'; }
  function ctExcel() {
    var H = function (L) { return L.map(function (t) { return { v: t, s: 1 }; }); };
    var sheets = [], Y = CT.anio;
    var R = ctResumen(Y), rc = R.ing.concat(R.gas);
    var res = [H(['Mes', 'Ingresos', 'Gastos', 'Resultado', 'Acumulado'].concat(rc.map(function (x) { return x.d.nombre || ''; })))];
    R.M.forEach(function (x, i) {
      var n = i + 2, m = i + 1;
      res.push([MN[i].charAt(0).toUpperCase() + MN[i].slice(1),
        ctFE('SUMIFS(Movimientos!$D:$D,Movimientos!$H:$H,"Ingreso",' + ctEntre(Y, m, m + 1) + ')', x.ing),
        ctFE('SUMIFS(Movimientos!$D:$D,Movimientos!$H:$H,"Gasto",' + ctEntre(Y, m, m + 1) + ')', x.gas),
        ctFE('B' + n + '-C' + n, x.res),
        ctFE(n === 2 ? 'D2' : 'E' + (n - 1) + '+D' + n, x.acc)]
        .concat(rc.map(function (rr, j) { return ctFE('SUMIFS(Movimientos!$D:$D,Movimientos!$B:$B,' + ctCol(5 + j) + '$1,' + ctEntre(Y, m, m + 1) + ')', x.by[rr.id] || 0); })));
    });
    res.push([{ v: 'Total ' + Y, s: 1 }, ctFE('SUM(B2:B13)', R.T.ing, 1), ctFE('SUM(C2:C13)', R.T.gas, 1), ctFE('SUM(D2:D13)', R.T.res, 1), '']
      .concat(rc.map(function (rr, j) { var L = ctCol(5 + j); return ctFE('SUM(' + L + '2:' + L + '13)', R.T.by[rr.id] || 0, 1); })));
    res.push([]); res.push(H(['IVA por trimestre', 'IVA que cobras', 'IVA que pagas', 'Diferencia']));
    [0, 1, 2, 3].forEach(function (k) {
      var a = 0, b = 0, n = 17 + k; R.M.slice(k * 3, k * 3 + 3).forEach(function (x) { a += x.ivaR; b += x.ivaS; });
      res.push([(k + 1) + 'º trimestre',
        ctFE('SUMIFS(Movimientos!$F:$F,Movimientos!$H:$H,"Ingreso",' + ctEntre(Y, k * 3 + 1, k * 3 + 4) + ')', a),
        ctFE('SUMIFS(Movimientos!$F:$F,Movimientos!$H:$H,"Gasto",' + ctEntre(Y, k * 3 + 1, k * 3 + 4) + ')', b),
        ctFE('B' + n + '-C' + n, a - b)]);
    });
    res.push([]); res.push(['Importes sin IVA. Todo sale de la hoja «Movimientos»: si cambias algo allí, esto se recalcula solo. Confirma el IVA con tu gestoría.']);
    sheets.push(['Resumen ' + Y, res, [18, 13, 13, 13, 13].concat(rc.map(function () { return 16; }))]);
    // Movimientos: el IVA, el total y el tipo son fórmulas; la columna «Box» enlaza con la hoja «Boxes»
    var bnom = {}; ctBoxRows().forEach(function (r) { var k = ctBoxKey(r); if (k) bnom[k] = ctBoxVal(r, 'nombre') || ''; });
    var fnom = {}; ctRows('fijo').forEach(function (r) { fnom[r.id] = r.d.concepto || ''; });
    var mv = [H(['Fecha', 'Rama', 'Concepto', 'Base (€, sin IVA)', '% IVA', 'IVA (€)', 'Total (€)', 'Tipo', 'Estado', 'Forma de pago', 'Factura o justificante', 'Notas', 'Box', 'Gasto fijo'])];
    ctRows('mov').sort(function (a, b) { return (a.d.fecha || '9') < (b.d.fecha || '9') ? -1 : 1; }).forEach(function (r, i) {
      var n = i + 2, hay = !(r.d.base == null || r.d.base === '');
      mv.push([ctXDate(r.d.fecha), ctRamaNom(r.d.rama), r.d.concepto || '', ctXE(r.d.base), r.d.iva == null ? '' : { v: ctN(r.d.iva) / 100, s: 5 },
        { f: 'IF(D' + n + '="","",ROUND(D' + n + '*E' + n + ',2))', v: hay ? ctIva(r) : '', s: 2 },
        { f: 'IF(D' + n + '="","",D' + n + '+F' + n + ')', v: hay ? ctTotal(r) : '', s: 2 },
        { f: 'IFERROR(VLOOKUP(B' + n + ',Ramas!$A:$B,2,FALSE),"")', v: ctTipo(r.d.rama) },
        r.d.estado || '', r.d.forma || '', r.d.factura || '', r.d.notas || '', r.d.box ? (bnom[r.d.box] || '') : '', r.d.fijo ? (fnom[r.d.fijo] || '') : '']);
    });
    sheets.push(['Movimientos', mv, [12, 20, 36, 15, 8, 12, 12, 10, 11, 15, 22, 36, 22, 26]]);
    var fx = [H(['Concepto', 'Rama', 'Importe (€, sin IVA)', '% IVA', 'Cada cuánto', 'Al mes (€)', 'Al año (€)', 'Activo', 'Próximo pago', 'Pagado en ' + Y + ' (€)', 'Notas'])], fL = ctRows('fijo');
    fL.forEach(function (r, i) {
      var n = i + 2, pag = ctFijoMovs(r).filter(function (m) { return String(m.d.fecha || '').slice(0, 4) === String(Y); }).reduce(function (s, m) { return s + ctN(m.d.base); }, 0);
      fx.push([r.d.concepto || '', ctRamaNom(r.d.rama), ctXE(r.d.importe), { v: (r.d.iva == null ? 21 : ctN(r.d.iva)) / 100, s: 5 }, r.d.cada || '',
        { f: 'IF(C' + n + '="","",IF(E' + n + '="Mensual",C' + n + ',IF(E' + n + '="Trimestral",C' + n + '/3,IF(E' + n + '="Anual",C' + n + '/12,0))))', v: ctAlMes(r) == null ? '' : ctAlMes(r), s: 2 },
        { f: 'IF(C' + n + '="","",IF(E' + n + '="Mensual",C' + n + '*12,IF(E' + n + '="Trimestral",C' + n + '*4,C' + n + ')))', v: ctAlAnio(r) == null ? '' : ctAlAnio(r), s: 2 },
        r.d.activo ? 'Sí' : 'No', ctXDate(r.d.proximo),
        ctFE('SUMIFS(Movimientos!$D:$D,Movimientos!$N:$N,A' + n + ',' + ctEntre(Y, 1, 13) + ')', pag), r.d.notas || '']);
    });
    if (fL.length) {
      var fe = fL.length + 1, fm = 0, fa = 0; fL.forEach(function (r) { if (r.d.activo) { fm += ctAlMes(r) || 0; fa += ctAlAnio(r) || 0; } });
      fx.push([]); fx.push([{ v: 'Total de los activos', s: 1 }, '', '', '', '', ctFE('SUMIFS(F2:F' + fe + ',H2:H' + fe + ',"Sí")', fm, 1), ctFE('SUMIFS(G2:G' + fe + ',H2:H' + fe + ',"Sí")', fa, 1)]);
    }
    sheets.push(['Gastos fijos', fx, [30, 20, 14, 8, 13, 12, 12, 8, 13, 14, 40]]);
    var bxs = [H(['Box', 'Ciudad', 'Contacto', 'Teléfono o correo', 'Cuota al mes (€, sin IVA)', 'Fecha de alta', 'Estado', 'Pagado este mes', 'Cobrado en ' + Y + ' (€, sin IVA)', 'Notas'])];
    ctBoxRows().forEach(function (r, i) {
      var n = i + 2;
      bxs.push([ctBoxVal(r, 'nombre') || '', ctBoxVal(r, 'ciudad') || '', ctBoxVal(r, 'contacto') || '', ctBoxVal(r, 'tel') || '', ctXE(r.d.cuota), ctXDate(ctBoxVal(r, 'alta')), ctBoxVal(r, 'estado') || '', ctPagado(r) ? 'Pagado' : 'Pendiente',
        ctFE('SUMIFS(Movimientos!$D:$D,Movimientos!$M:$M,A' + n + ',' + ctEntre(Y, 1, 13) + ')', ctCobrado(r, Y)), r.d.notas || '']);
    });
    sheets.push(['Boxes', bxs, [24, 14, 20, 26, 14, 13, 11, 14, 16, 40]]);
    var rm = [H(['Rama', 'Tipo', 'Qué incluye', 'En ' + Y + ' (€, sin IVA)'])];
    ctRamas().forEach(function (r, i) {
      var n = i + 2, v = ctMovs(Y).reduce(function (s, m) { return s + (m.d.rama === r.id ? ctN(m.d.base) : 0); }, 0);
      rm.push([r.d.nombre || '', r.d.tipo || '', r.d.incluye || '', ctFE('SUMIFS(Movimientos!$D:$D,Movimientos!$B:$B,A' + n + ',' + ctEntre(Y, 1, 13) + ')', v)]);
    });
    sheets.push(['Ramas', rm, [24, 10, 60, 16]]);

    var files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + ctXml(s[0]) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE3D6"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']
    ];
    sheets.forEach(function (s, i) { files.push(['xl/worksheets/sheet' + (i + 1) + '.xml', ctSheetXml(s[1], s[2])]); });
    var blob = ctZip(files), a = h('a', { href: URL.createObjectURL(blob), download: 'Wodia-contabilidad-' + todayStr() + '.xlsx' });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    toast('Excel descargado ✓');
  }

  function accountEl() {
    return h('div', { class: 'bx-acc' }, [
      h('span', { class: 'muted small', text: 'Has entrado como ' + nbUser().email }),
      h('span', { class: 'bx-sync', id: 'nb-sync', text: syncText() }),
      h('span', { class: 'bx-accb' }, [h('button', { class: 'btn sm ghost', type: 'button', text: 'Mi perfil', onclick: openPerfil })])
    ]);
  }
  function myName() { var p = myPerfil(); return p.nombre ? shortName(p.nombre, (p.apellidos || '').trim().charAt(0).toUpperCase()) : (nbUser().email || '').split('@')[0]; }
  function boxLogin() {
    var st = BX.step;
    if (st !== 'signup' && st !== 'forgot' && st !== 'sent-signup' && st !== 'sent-forgot') st = 'login';
    var card = h('div', { class: 'card bx-login' });
    function go(s) { BX.step = s; render(); }
    function mailInput() { return h('input', { class: 'i', type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', placeholder: 'tu@correo.com', value: BX.email || '', 'aria-label': 'Tu correo' }); }
    function okMail(inp) { var e = inp.value.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { inp.focus(); toast('Escribe bien tu correo'); return ''; } BX.email = e; return e; }
    function onEnter(inp, btn) { inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') btn.click(); }); }
    if (st === 'login' || st === 'signup') {
      card.appendChild(h('div', { class: 'seg seg-w', role: 'tablist' }, [
        h('button', { type: 'button', role: 'tab', 'aria-pressed': st === 'login' ? 'true' : 'false', text: 'Entrar', onclick: function () { go('login'); } }),
        h('button', { type: 'button', role: 'tab', 'aria-pressed': st === 'signup' ? 'true' : 'false', text: 'Crear cuenta', onclick: function () { go('signup'); } })
      ]));
    }
    if (st === 'login') {
      var m1 = mailInput(), p1 = pwInput('Contraseña', 'current-password'), b1 = h('button', { class: 'btn pri wide', type: 'button', text: 'Entrar' });
      b1.onclick = function () {
        var e = okMail(m1); if (!e) return;
        if (!p1.inp.value) { p1.inp.focus(); toast('Escribe tu contraseña'); return; }
        busy(b1, 'Entrando…');
        nbSignIn(e, p1.inp.value).then(function () { BX.step = 'login'; toast('¡Dentro! ✓'); render(); }, function (err) { unbusy(b1); toast(nbMsg(err)); });
      };
      onEnter(p1.inp, b1);
      card.appendChild(h('label', { class: 'f', style: 'margin-top:12px' }, ['Tu correo', m1]));
      card.appendChild(p1.el);
      card.appendChild(h('div', { style: 'margin-top:12px' }, b1));
      card.appendChild(h('div', { class: 'bar', style: 'margin-top:8px;justify-content:space-between' }, [
        h('button', { class: 'lnk', type: 'button', text: '¿Has olvidado la contraseña?', onclick: function () { BX.email = m1.value.trim().toLowerCase(); go('forgot'); } }),
        h('button', { class: 'lnk', type: 'button', text: 'Soy nuevo: crear cuenta', onclick: function () { BX.email = m1.value.trim().toLowerCase(); go('signup'); } })
      ]));
    } else if (st === 'signup') {
      var m2 = mailInput(), p2 = pwInput('Elige una contraseña', 'new-password'), b2 = h('button', { class: 'btn pri wide', type: 'button', text: 'Crear cuenta' });
      var lgc = LG.on ? h('input', { type: 'checkbox', 'aria-label': 'Tengo 14 años o más y acepto las condiciones y la privacidad' }) : null;
      b2.onclick = function () {
        var e = okMail(m2); if (!e) return;
        if (p2.inp.value.length < 8) { p2.inp.focus(); toast('La contraseña tiene que tener al menos 8 caracteres'); return; }
        if (lgc && !lgc.checked) { toast('Para crear la cuenta, marca que tienes 14 años o más y aceptas las condiciones'); return; }
        if (lgc) { try { localStorage.setItem('cf_legal_alta', JSON.stringify({ e: e, v: lgVer() })); } catch (x) {} }
        busy(b2, 'Creando…');
        nbSignUp(e, p2.inp.value).then(function (r) {
          if (r === 'dentro') { toast('¡Cuenta creada! ✓'); render(); return; }
          if (r === 'existe') { unbusy(b2); toast('Ese correo ya tiene cuenta: entra con tu contraseña o pulsa «¿Has olvidado la contraseña?»'); go('login'); return; }
          go('sent-signup');
        }, function (err) { unbusy(b2); toast(nbMsg(err)); });
      };
      onEnter(p2.inp, b2);
      card.appendChild(h('label', { class: 'f', style: 'margin-top:12px' }, ['Tu correo', m2]));
      card.appendChild(p2.el);
      if (lgc) card.appendChild(h('label', { class: 'lg-chk' }, [lgc, h('span', null, ['Tengo 14 años o más y acepto las ', h('button', { class: 'lnk', type: 'button', text: 'condiciones de uso', onclick: function (ev) { ev.preventDefault(); lgOpen('condiciones'); } }), ' y la ', h('button', { class: 'lnk', type: 'button', text: 'política de privacidad', onclick: function (ev) { ev.preventDefault(); lgOpen('privacidad'); } }), '.'])]));
      card.appendChild(h('div', { style: 'margin-top:12px' }, b2));
      card.appendChild(h('p', { class: 'muted small', style: 'margin-top:8px', text: 'Te mandaremos un correo para confirmar que es tuyo. Puedes abrirlo en cualquier aparato; después ya entras con tu correo y tu contraseña.' }));
    } else if (st === 'forgot') {
      var m3 = mailInput(), b3 = h('button', { class: 'btn pri wide', type: 'button', text: 'Enviarme el correo' });
      b3.onclick = function () {
        var e = okMail(m3); if (!e) return;
        busy(b3, 'Enviando…');
        nbRecover(e).then(function () { go('sent-forgot'); }, function (err) { unbusy(b3); toast(nbMsg(err)); });
      };
      onEnter(m3, b3);
      card.appendChild(h('h3', { class: 'bx-h3', text: 'Poner contraseña nueva' }));
      card.appendChild(h('p', { class: 'muted', text: 'Te mandamos un correo con un enlace para poner una contraseña nueva. Sirve también si tu cuenta aún no tiene contraseña.' }));
      card.appendChild(h('label', { class: 'f' }, ['Tu correo', m3]));
      card.appendChild(h('div', { style: 'margin-top:12px' }, b3));
      card.appendChild(h('div', { style: 'margin-top:8px' }, h('button', { class: 'lnk', type: 'button', text: '‹ Volver a entrar', onclick: function () { go('login'); } })));
    } else {
      var sentTo = h('p', { class: 'bx-sent', html: st === 'sent-signup' ? '📩 Te hemos mandado un correo a <b></b>. Toca el enlace para confirmar tu cuenta (da igual en qué aparato lo abras).' : '📩 Te hemos mandado un correo a <b></b>. Toca el enlace y pon tu contraseña nueva.' });
      sentTo.querySelector('b').textContent = BX.email;
      card.appendChild(h('h3', { class: 'bx-h3', text: 'Mira tu correo' }));
      card.appendChild(sentTo);
      card.appendChild(h('p', { class: 'muted small', style: 'margin-top:8px', text: st === 'sent-signup' ? 'Cuando lo hayas confirmado, entra aquí con tu correo y tu contraseña. Si no te llega, mira en «Spam».' : 'Si el enlace se abre en el navegador y no en la app, pon allí la contraseña y luego entra aquí con ella. Si no te llega, mira en «Spam».' }));
      card.appendChild(h('div', { style: 'margin-top:12px' }, h('button', { class: 'btn pri wide', type: 'button', text: 'Ya está: entrar', onclick: function () { go('login'); } })));
    }
    if (LG.on && (st === 'login' || st === 'signup')) card.appendChild(lgLinks(['aviso', 'privacidad', 'condiciones']));
    return card;
  }
  function boxJoin() {
    var wrap = h('div', { class: 'bx-join' }), pf = myPerfil(), need = !pf.nombre;
    var code = h('input', { class: 'i', placeholder: 'BOXNORTE26', maxlength: '20', autocapitalize: 'characters', autocomplete: 'off', 'aria-label': 'Código del box' });
    var nm = h('input', { class: 'i', placeholder: 'Ana', maxlength: '40', autocomplete: 'given-name', 'aria-label': 'Tu nombre' });
    var ap = h('input', { class: 'i', placeholder: 'García López', maxlength: '60', autocomplete: 'family-name', 'aria-label': 'Tus apellidos' });
    var join = h('button', { class: 'btn pri wide', type: 'button', text: 'Pedir entrar' });
    join.onclick = function () {
      if (code.value.trim().length < 5) { code.focus(); toast('Escribe el código que te ha dado tu coach'); return; }
      if (need && !nm.value.trim()) { nm.focus(); toast('Pon tu nombre (es el que sale en el ranking)'); return; }
      busy(join, 'Enviando…');
      var first = need ? nbPerfilSave(Object.assign({}, pf, { nombre: nm.value, apellidos: ap.value })) : Promise.resolve();
      first.then(function () { return nbRpc('unirse_box', { p_codigo: code.value, p_mi_nombre: myName() }); }).then(function (b) { try { localStorage.setItem('cf_box', b.id); } catch (e) {} toast('Solicitud enviada a ' + b.nombre + ' ✓'); return boxLoad(); }, function (e) { unbusy(join); toast(nbMsg(e)); });
    };
    var kids = [h('h3', { class: 'bx-h3', text: 'Unirme a mi box' }), h('p', { class: 'muted small', text: 'Pide el código a tu coach. Cuando te acepte, verás los entrenos del box.' }), h('label', { class: 'f' }, ['Código del box', code])];
    if (need) kids.push(h('label', { class: 'f', style: 'margin-top:10px' }, ['Tu nombre', nm]), h('label', { class: 'f', style: 'margin-top:10px' }, ['Tus apellidos (solo los verá tu coach)', ap]));
    else kids.push(h('p', { class: 'muted small', style: 'margin:10px 0 0' }, ['Entrarás como «' + myName() + '». ', h('button', { class: 'lnk', type: 'button', text: 'Cambiar mi perfil', onclick: function () { openPerfil('datos'); } })]));
    kids.push(h('div', { style: 'margin-top:12px' }, join));
    wrap.appendChild(h('div', { class: 'card' }, kids));
    wrap.appendChild(petCard());
    return wrap;
  }
  /* «Quiero Wodia en mi box»: quien no tiene box nos cuenta cuál es; le llega al administrador */
  function misPet() {
    var u = nbUser(), mp = NB.misPet;
    if (mp && mp.uid === u.id) return mp.list;
    if (!NB.misPetLd) { NB.misPetLd = true; nbRpc('mis_peticiones').then(function (j) { NB.misPet = { uid: u.id, list: Array.isArray(j) ? j : [] }; NB.misPetLd = false; rerender(false); }, function () { NB.misPet = { uid: u.id, list: [] }; NB.misPetLd = false; }); }
    return null;
  }
  function petCard() {
    var L = misPet() || [], last = L[0];
    return h('div', { class: 'card pet-c' }, [h('h3', { class: 'bx-h3', text: '¿Tu box todavía no usa Wodia?' }),
      last ? h('p', { class: 'pet-ok', text: 'Nos pediste Wodia para «' + last.box + '» ' + (agoText(last.creado) === 'ahora' ? 'hace un momento' : agoText(last.creado)) + '. ¡Gracias! Nos pondremos en contacto.' }) : null,
      h('p', { class: 'muted small', text: last ? '¿Quieres pedirlo también para otro box?' : 'Dinos cuál es y nos pondremos en contacto con ellos para que lo tengan. Si eres coach o el dueño, cuando lo demos de alta entrarás ya como coach de tu box.' }),
      h('button', { class: 'btn wide' + (last ? '' : ' pri'), type: 'button', text: last ? 'Pedirlo para otro box' : 'Quiero Wodia en mi box', onclick: petForm })]);
  }
  function petForm() {
    var bxI = h('input', { class: 'i', maxlength: '80', placeholder: 'Box Ejemplo', autocomplete: 'organization', 'aria-label': 'Nombre del box' });
    var ciI = h('input', { class: 'i', maxlength: '60', placeholder: 'Madrid', autocomplete: 'address-level2', 'aria-label': 'Ciudad' });
    var coI = h('input', { class: 'i', maxlength: '120', value: nbUser().email || '', autocomplete: 'email', 'aria-label': 'Teléfono o correo' });
    var ntI = h('textarea', { class: 'i', maxlength: '500', rows: '3', placeholder: 'Por ejemplo: cuántos sois, quién es el dueño…', 'aria-label': 'Algo más' });
    var rol = '';
    var segs = [['coach', 'Coach o dueño'], ['alumno', 'Alumno']].map(function (o) {
      return h('button', { type: 'button', 'aria-pressed': 'false', text: o[1], onclick: function (ev) { rol = o[0]; Array.prototype.forEach.call(ev.currentTarget.parentNode.children, function (b) { b.setAttribute('aria-pressed', 'false'); }); ev.currentTarget.setAttribute('aria-pressed', 'true'); } });
    });
    var send = h('button', { class: 'btn pri wide', type: 'button', text: 'Enviar' });
    send.onclick = function () {
      if (bxI.value.trim().length < 2) { bxI.focus(); toast('Pon el nombre del box'); return; }
      if (ciI.value.trim().length < 2) { ciI.focus(); toast('Pon la ciudad'); return; }
      if (!rol) { toast('Dinos si eres coach o alumno en ese box'); return; }
      if (coI.value.trim().length < 5) { coI.focus(); toast('Pon un teléfono o un correo para contactarte'); return; }
      busy(send, 'Enviando…');
      nbRpc('peticion_enviar', { p_box: bxI.value.trim(), p_ciudad: ciI.value.trim(), p_rol: rol, p_contacto: coI.value.trim(), p_nota: ntI.value.trim() || null }).then(function () {
        closeModal(); NB.misPet = null; toast('¡Gracias! Nos pondremos en contacto ✓'); render();
      }, function (e) { unbusy(send); toast(nbMsg(e)); });
    };
    openModal(h('div', { class: 'sheet pet-f' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: 'Quiero Wodia en mi box' }),
      h('p', { class: 'muted small', style: 'margin:0 0 12px', text: 'Nos llega a nosotros, no al box. Te contactaremos para contarte cómo lo pueden tener.' }),
      h('label', { class: 'f' }, ['Nombre del box', bxI]),
      h('label', { class: 'f', style: 'margin-top:10px' }, ['Ciudad', ciI]),
      h('div', { class: 'f', style: 'margin-top:10px' }, ['¿Qué eres en ese box?', h('div', { class: 'seg seg-w', role: 'group', 'aria-label': '¿Qué eres en ese box?' }, segs)]),
      h('label', { class: 'f', style: 'margin-top:10px' }, ['Teléfono o correo para contactarte', coI]),
      h('label', { class: 'f', style: 'margin-top:10px' }, ['¿Algo más? (si quieres)', ntI]),
      h('div', { style: 'margin-top:14px' }, send)
    ]));
    setTimeout(function () { bxI.focus(); }, 60);
  }
  /* Pantalla de entrada: antes de ver la app hay que entrar con el correo */
  function viewLogin() {
    var saved = acctList();
    return h('div', { class: 'login' }, [
      h('div', { class: 'login-logo', html: logoSVG(true, 'lg', true) }),
      h('div', { class: 'login-w' }, [h('div', { class: 'login-name', text: 'WODIA' }), h('div', { class: 'login-sub', text: 'BOX TRAINING' })]),
      saved.length ? h('div', { class: 'card login-accs' }, [h('h3', { class: 'bx-h3', text: 'Cuentas en este aparato' })].concat(saved.map(function (x) {
        return h('button', { class: 'acc-r acc-b', type: 'button', onclick: function () { switchAccount(x.id); } }, [
          avatarEl(x.foto, x.nombre ? x.nombre + ' ' + (x.apellidos || '') : x.email, 'sm'),
          h('span', { class: 'acc-t' }, [h('b', { text: acctLabel(x) }), h('span', { text: x.s ? x.email : x.email + ' · hay que volver a entrar' })]),
          h('span', { class: 'bx-ban-go', text: '›' })
        ]);
      }), [h('p', { class: 'muted small', style: 'margin:8px 0 0', text: 'O entra con otra cuenta:' })])) : null,
      boxLogin()
    ]);
  }
  /* En «Hoy»: aviso del WOD publicado en el box */
  function boxHoyBanner(today) {
    var goBox = function () { BX.date = today; BX.tab = 'dia'; S.view = 'box'; render(); scrTo(0); };
    // una fila: icono del box, qué hay hoy y la flecha (en pantallas anchas, también el texto de la flecha)
    var fila = function (cls, onclick, lab, tit, sub, go) {
      return h('button', { class: 'bx-ban' + (cls ? ' ' + cls : ''), type: 'button', onclick: onclick }, [
        h('span', { class: 'bx-ban-ic', 'aria-hidden': 'true', html: ICON.box }),
        h('span', { class: 'bx-ban-tx' }, [h('span', { class: 'bx-ban-l', text: lab }), h('b', { text: tit }), sub ? h('span', { class: 'bx-ban-s', text: sub }) : null]),
        h('span', { class: 'bx-ban-go' }, [go ? h('span', { class: 'bx-ban-gt', text: go }) : null, h('span', { class: 'bx-ban-ch', 'aria-hidden': 'true', text: '›' })])]);
    };
    if (nbOn() && BX.loaded && BX.cur && BX.me && (BX.me.rol === 'pendiente' || BX.me.rol === 'pausa')) {
      var pend = BX.me.rol === 'pendiente';
      return fila('bx-ban-w', function () { S.view = 'box'; render(); scrTo(0); },
        pend ? 'Has pedido entrar en ' + BX.cur.nombre : BX.cur.nombre + ' está en pausa',
        pend ? 'Esperando a que tu coach te acepte' : 'Ahora no puedes ver sus entrenos',
        pend ? 'Cuando te acepte, aquí verás los entrenos del box' : null, pend ? null : 'Ver en Box');
    }
    if (!boxIn()) return null;
    var l = BX.wods[today];
    if (boxCoach()) {
      if (!l) return null;
      var t0 = l.length ? (l[0].s.titulo || tagOf(l[0].s) || 'Entreno del día') : '';
      return fila(l.length ? '' : 'bx-ban-w', goBox, 'Hoy en ' + BX.cur.nombre,
        l.length ? t0 + (l.length > 1 ? ' (+' + (l.length - 1) + ')' : '') : 'Todavía no hay entreno publicado', null,
        l.length ? 'Ver en el box' : 'Añadir en el box');
    }
    if (!l || !l.length) return null;
    var w = l[0], t = w.s.titulo || tagOf(w.s) || 'Entreno del día';
    return fila('', function () { BX.date = today; S.view = 'box'; render(); scrTo(0); }, 'Hoy en ' + BX.cur.nombre,
      t + (l.length > 1 ? ' (+' + (l.length - 1) + ')' : ''), null, 'Ver y apuntar resultado');
  }
  function boxDelBtn(s) {
    if (!boxCoach() || !BX.pub[s.id]) return null;
    return h('button', { class: 'btn danger', type: 'button', text: 'Eliminar', onclick: function () { coachDelete({ id: s.id, fecha: BX.pub[s.id], s: s }, s); } });
  }
  function boxPubBtn(s) {
    if (!boxCoach() || s.id.indexOf('bx-') === 0 || BX.pub[s.id]) return null;
    var pub = !!BX.pub[s.id];
    return h('button', { class: 'btn', type: 'button', onclick: function (ev) { busy(ev.currentTarget, 'Publicando…'); boxPublish(s); } }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.box }), pub ? 'Actualizar en el box' : 'Publicar en el box']);
  }

  /* ---------- pestaña Marcas (1RM) ---------- */
  var RM_QUICK = ['sentadilla-trasera', 'sentadilla-frontal', 'peso-muerto', 'press-estricto', 'push-press', 'press-de-banca', 'clean', 'snatch', 'clean-and-jerk', 'sentadilla-overhead', 'power-clean', 'power-snatch'];
  function libById(id) { var L = lib().list; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function rmName(m) { var ex = libById(m.id); return ex ? ex.n : (m.nombre || m.id); }
  function viewRm() {
    var wrap = h('div');
    wrap.appendChild(h('div', { class: 'ed-top', style: 'margin-top:18px' }, [h('h2', { class: 'h', style: 'margin:0', text: 'Marcas' }), h('button', { class: 'btn pri', type: 'button', text: '+ Añadir', onclick: function () { rmEdit(''); } })]));
    wrap.appendChild(h('p', { class: 'muted', style: 'margin:6px 0 14px', text: 'Tu 1RM de cada ejercicio. Con él, los % de los bloques de fuerza se pasan a kilos, redondeados a 2,5 kg.' }));
    if (!S.loaded) { wrap.appendChild(h('div', { class: 'empty', text: 'Cargando…' })); return wrap; }
    var ids = Object.keys(S.marcas).filter(function (k) { return S.marcas[k].kg > 0; }).sort(function (x, y) { return rmName(S.marcas[x]).localeCompare(rmName(S.marcas[y]), 'es'); });
    function quick(list) {
      return h('div', { class: 'chips rm-quick' }, list.map(function (id) { var ex = libById(id); return ex ? h('button', { class: 'chipbtn', type: 'button', text: '+ ' + ex.n, onclick: function () { rmEdit(ex.n); } }) : null; }));
    }
    if (!ids.length) {
      wrap.appendChild(h('div', { class: 'hoy-empty' }, [h('p', { text: 'Todavía no tienes marcas. Empieza por los básicos:' }), quick(RM_QUICK.slice(0, 9))]));
      return wrap;
    }
    wrap.appendChild(h('div', { class: 'rm-grid' }, ids.map(function (id) {
      var m = S.marcas[id], ex = libById(id), prev = m.hist.length ? m.hist[m.hist.length - 1] : null;
      return h('button', { class: 'rm-card', type: 'button', onclick: function () { rmDetail(id); } }, [
        h('span', { class: 'rm-fig', html: ex && hasPic(ex) ? thumbHTML(ex) : '' }),
        h('span', { class: 'rm-tx' }, [h('span', { class: 'rm-n', text: rmName(m) }), h('span', { class: 'rm-d', text: (m.fecha ? fmtDate(m.fecha) : '') + (prev ? (m.fecha ? ' · ' : '') + 'antes ' + fmtKg(prev.kg) + ' kg' : '') })]),
        h('span', { class: 'rm-kg' }, [h('b', { text: fmtKg(m.kg) }), ' kg'])
      ]);
    })));
    var more = RM_QUICK.filter(function (id) { return !S.marcas[id] && libById(id); }).slice(0, 6);
    if (more.length) wrap.appendChild(quick(more));
    return wrap;
  }
  function rmDetail(id) {
    var m = S.marcas[id]; if (!m) return;
    var rows = [], p;
    for (p = 50; p <= 100; p += 5) rows.push(h('div', { class: 'rm-row' + (p === 100 ? ' is-top' : '') }, [h('span', { text: p + '%' }), h('b', { text: fmtKg(kgRound(m.kg * p / 100)) + ' kg' })]));
    var hist = m.hist.slice().reverse().slice(0, 6);
    // el dibujo del ejercicio en movimiento, al lado del peso: se mueve solo y al tocarlo se para
    var ex = libById(id), st = null, fig = null, big;
    if (ex && hasPic(ex)) {
      st = h('div', { class: 'rm-st' });
      if (Fig.period(ex) > 0) {
        st.innerHTML = Fig.svgFrame(ex, Fig.pose(ex, 0), { cls: 'fig', label: ex.n });
        var pl = h('span', { class: 'rm-pl', 'aria-hidden': 'true', text: '▶' });
        fig = h('button', { class: 'rm-anim', type: 'button' }, [st, pl]);
        var mark = function () { var on = anim.playing; fig.classList.toggle('paused', !on); fig.setAttribute('aria-label', (on ? 'Parar' : 'Mover') + ' el dibujo de ' + ex.n); };
        fig.onclick = function () { if (anim.playing) stopAnim(); else startAnim(); mark(); };
        mark();
      } else { st.innerHTML = figHTML(ex, 0); fig = h('div', { class: 'rm-anim' }, [st]); }
      big = h('div', { class: 'rm-head' }, [
        h('div', { class: 'rm-ht' }, [h('div', { class: 'rm-big' }, [h('b', { text: fmtKg(m.kg) }), h('span', { text: ' kg · 1RM' })]), m.fecha ? h('div', { class: 'rm-date', text: fmtDate(m.fecha) }) : null]),
        fig
      ]);
    } else big = h('div', { class: 'rm-big' }, [h('b', { text: fmtKg(m.kg) }), h('span', { text: ' kg · 1RM' + (m.fecha ? ' · ' + fmtDate(m.fecha) : '') })]);
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: rmName(m) }),
      big,
      h('div', { class: 'rm-tab', role: 'table', 'aria-label': 'Porcentajes del 1RM' }, rows),
      hist.length ? h('p', { class: 'muted small', style: 'margin-top:10px', text: 'Antes: ' + hist.map(function (x) { return fmtKg(x.kg) + ' kg' + (x.fecha ? ' (' + fmtDate(x.fecha) + ')' : ''); }).join(' · ') }) : null,
      h('div', { class: 'bar', style: 'margin-top:14px' }, [
        h('button', { class: 'btn pri grow', type: 'button', text: 'Nueva marca', onclick: function () { rmEdit(rmName(m)); } }),
        h('button', { class: 'btn danger', type: 'button', text: 'Quitar', onclick: function () {
          ask({ title: 'Quitar marca', text: 'Se quitará tu 1RM de ' + rmName(m) + '.', ok: 'Quitar', danger: true }).then(function (ok) {
            if (ok) Store.del('marcas', id).then(function () { delete S.marcas[id]; toast('Marca quitada'); render(); }, function () { toast('No se pudo quitar'); });
          });
        } })
      ])
    ]));
    if (st && ex && Fig.period(ex) > 0) { anim.ex = ex; anim.host = st; anim.t = 0; anim.speed = 1; if (!reduce) startAnim(); mark(); }
  }
  function rmEdit(name) {
    var dl = h('datalist', { id: 'rm-list' }, lib().list.map(function (e) { return h('option', { value: e.n }); }));
    var nm = h('input', { class: 'i', value: name || '', list: 'rm-list', placeholder: 'Ejercicio (p. ej. Back Squat)', 'aria-label': 'Ejercicio', autocomplete: 'off' });
    var cur = name ? rmOf(name) : 0;
    var kg = h('input', { class: 'i', inputmode: 'decimal', placeholder: '100', 'aria-label': '1RM en kilos', value: cur ? fmtKg(cur) : '' });
    var fe = h('input', { class: 'i', type: 'date', value: todayStr(), 'aria-label': 'Fecha' });
    function save() {
      var n = nm.value.trim(), v = pnum(kg.value);
      if (!n) { nm.focus(); return; }
      if (!(v > 0)) { kg.focus(); return; }
      var ex = findEx(n);
      setRm(ex ? ex.n : n, v, fe.value || todayStr()).then(function () { closeModal(); toast('Marca guardada: ' + (ex ? ex.n : n) + ' ' + fmtKg(v) + ' kg'); render(); }, function () { toast('No se pudo guardar'); });
    }
    openModal(h('div', { class: 'sheet' }, [
      h('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: closeModal }),
      h('h3', { text: cur ? 'Nueva marca' : 'Añadir marca (1RM)' }),
      h('label', { class: 'f' }, ['Ejercicio', nm]), dl,
      h('div', { class: 'row2', style: 'margin-top:10px' }, [h('label', { class: 'f' }, ['1RM (kg)', kg]), h('label', { class: 'f' }, ['Fecha', fe])]),
      h('div', { class: 'bar', style: 'margin-top:14px' }, [
        h('button', { class: 'btn pri grow', type: 'button', text: 'Guardar', onclick: save }),
        h('button', { class: 'btn ghost', type: 'button', text: 'Cancelar', onclick: closeModal })
      ])
    ]));
    if (name) kg.focus();
  }

  /* ---------- Cronómetro del WOD ---------- */
  var TM = { el: null, plan: null, run: false, t0: 0, acc: 0, iv: 0, rounds: 0, done: false, started: false, mark: '', wake: null, ac: null, r: null, res: null };
  var TM_PREP = 10;
  function tmMuted() { try { return localStorage.getItem('cf_mute') === '1'; } catch (e) { return false; } }
  function tmSetMute(v) { try { localStorage.setItem('cf_mute', v ? '1' : '0'); } catch (e) {} }
  function beep(freq, dur, vol) {
    if (tmMuted()) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!TM.ac) TM.ac = new AC();
      if (TM.ac.state === 'suspended') TM.ac.resume();
      var ac = TM.ac, o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = 'square'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
    } catch (e) {}
  }
  function horn() { beep(392, 1.1, 0.28); setTimeout(function () { beep(294, 1.1, 0.28); }, 140); }
  function fmtT(sec) { sec = Math.max(0, Math.floor(sec)); var hh = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s2 = sec % 60; return (hh ? hh + ':' + p2(m) : m) + ':' + p2(s2); }

  /* Plan: lista de fases (trabajo / descanso) más lo que se cuenta y se guarda al acabar */
  function tmPlan(kind, o) {
    var P = { title: o.title || 'Cronómetro', tag: o.tag || '', kind: kind, phases: [], up: false, cap: 0, rounds: false, roundsTotal: 0, result: null, exs: o.exs || [] };
    var nE = P.exs.length;
    function ph(d, lab, k, ex, sub) { P.phases.push({ d: d, lab: lab, k: k || 'work', ex: ex == null ? -1 : ex, sub: sub || '' }); }
    var i, r;
    if (kind === 'amrap') { ph(Math.max(1, o.dur || 12) * 60, 'AMRAP'); P.rounds = true; P.result = 'rounds'; }
    else if (kind === 'down') ph(Math.max(0.25, o.dur || 5) * 60, 'CUENTA ATRÁS');
    else if (kind === 'emom') {
      var ev = Math.max(0.25, o.cada || 1), n = Math.max(1, Math.round((o.dur || 10) / ev));
      for (i = 0; i < n; i++) ph(ev * 60, (ev === 1 ? 'MINUTO ' : 'RONDA ') + (i + 1) + ' DE ' + n, 'work', nE ? i % nE : -1);
    } else if (kind === 'fortime') {
      P.up = true; P.cap = (o.cap || 0) * 60; ph(P.cap || 99 * 3600, 'FOR TIME'); P.result = 'time';
      if (o.rondas) { P.rounds = true; P.roundsTotal = o.rondas; }
    } else if (kind === 'tabata') {
      var R = o.rondas || 8, nT = Math.max(1, nE);
      for (i = 0; i < nT; i++) for (r = 0; r < R; r++) {
        ph(o.trab || 20, 'TRABAJO', 'work', nE ? i : -1, 'Ronda ' + (r + 1) + ' de ' + R);
        if (!(i === nT - 1 && r === R - 1)) ph(o.desc || 10, 'DESCANSO', 'rest', nE ? (r === R - 1 ? i + 1 : i) : -1, 'Siguiente: ronda ' + (r === R - 1 ? 1 : r + 2));
      }
    } else if (kind === 'int') {
      var S = o.rondas || 5;
      for (i = 0; i < S; i++) { ph((o.trab || 3) * 60, 'TRABAJO', 'work', -1, 'Serie ' + (i + 1) + ' de ' + S); if (i < S - 1) ph((o.desc || 1) * 60, 'DESCANSO', 'rest', -1, 'Siguiente: serie ' + (i + 2)); }
    } else if (kind === 'deathby') {
      var inc = pnum(o.inc) || 1;
      for (i = 1; i <= 60; i++) ph(60, 'MINUTO ' + i, 'work', -1, (i * inc) + ' reps');
      P.result = 'minute';
    } else { P.up = true; ph(99 * 3600, 'CRONÓMETRO'); }
    return P;
  }
  function tmKind(t) {
    return t === 'amrap' ? 'amrap' : (t === 'emom' || t === 'emomf') ? 'emom' : (t === 'fortime' || t === 'chipper' || t === 'escalera' || t === 'rft') ? 'fortime' :
      t === 'tabata' ? 'tabata' : t === 'intervalos' ? 'int' : t === 'deathby' ? 'deathby' : 'free';
  }
  function tmFromBlock(s, bi) {
    var b = s.bloques[bi], w = b.wod || {}, t = b.tipo || '', kind = tmKind(t);
    var exs = b.ejercicios.filter(function (e) { return e.nombre.trim(); }).map(function (e) { var ex = findEx(e.nombre); return (e.reps ? e.reps + ' ' : '') + (ex ? ex.n : e.nombre); });
    var o = { title: b.nombre || 'Bloque', tag: tipoInfo(t)[1] + (tipoLine(b) ? ' · ' + tipoLine(b) : ''), exs: exs, dur: pnum(w.dur), cada: pnum(w.cada) || 1, cap: pnum(w.cap), rondas: t === 'rft' ? pnum(w.rondas) : 0, trab: pnum(w.trab), desc: pnum(w.desc), inc: w.inc };
    // Bloque «Normal» (calentamiento, vuelta a la calma…): cuenta atrás de sus minutos; sin minutos, cronómetro normal
    if (!t && pnum(b.min) > 0) { kind = 'down'; o.dur = pnum(b.min); o.tag = 'Cuenta atrás · ' + pnum(b.min) + ' min'; }
    else if (!t) o.tag = 'Cronómetro';
    if ((kind === 'amrap' || kind === 'emom') && !(o.dur > 0)) o.dur = pnum(b.min) || (kind === 'amrap' ? 12 : 10);
    if (kind === 'tabata') o.rondas = pnum(w.rondas) || 8;
    if (kind === 'int') o.rondas = pnum(w.rondas) || 5;
    var P = tmPlan(kind, o); P.sid = s.id; P.bi = bi; P.resLab = ((TCFG[t] || {}).res || ['Resultado'])[0];
    return P;
  }
  function tmBtn(s, bi, cls) {
    return h('button', { class: cls || 'tmb', type: 'button', title: 'Cronómetro', onclick: function (ev) { ev.stopPropagation(); openTimer(tmFromBlock(s, bi)); } },
      [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.timer }), 'Cronómetro']);
  }

  /* Estado en cada momento: cuenta atrás inicial, fase actual o final */
  function tmNow() { return TM.acc + (TM.run ? performance.now() - TM.t0 : 0); }
  function tmState() {
    var t = tmNow() / 1000;
    if (t < TM_PREP) return { prep: true, left: TM_PREP - t };
    if (TM.done) return { end: true, total: TM.res ? TM.res.total : t - TM_PREP };
    return tmAt(TM.plan, t);
  }
  // t: segundos desde «Empezar», con la cuenta atrás de 10 s (lo usan este móvil y la tele)
  function tmAt(P, t) {
    if (t < TM_PREP) return { prep: true, left: TM_PREP - t };
    var x = t - TM_PREP, acc = 0, i;
    for (i = 0; i < P.phases.length; i++) {
      var d = P.phases[i].d;
      if (x < acc + d) return { i: i, el: x - acc, left: acc + d - x, total: x, rest: P.up ? 0 : P.phases.slice(i + 1).reduce(function (a, q) { return a + q.d; }, acc + d - x), ph: P.phases[i] };
      acc += d;
    }
    return { end: true, total: acc, capped: P.up };
  }
  function tmTick() {
    if (!TM.el || !TM.r) return;
    var st = tmState(), P = TM.plan, r = TM.r, mark;
    if (st.end && !TM.done) { tmFinish(st.capped ? 'cap' : 'end'); return; }
    if (st.prep) {
      var c = Math.ceil(st.left);
      r.lab.textContent = TM.started ? 'PREPÁRATE' : 'LISTO';
      r.time.textContent = TM.started ? String(c) : fmtT(P.up ? 0 : P.phases[0].d);
      r.sub.textContent = TM.started ? 'Empieza en ' + c + ' s' : 'Pulsa «Empezar»: 10 segundos de cuenta atrás';
      r.bar.style.width = TM.started ? ((1 - st.left / TM_PREP) * 100) + '%' : '0%';
      TM.el.dataset.k = 'prep';
      mark = 'p' + c;
      if (TM.run && mark !== TM.mark && c <= 3 && c >= 1) beep(660, 0.14);
    } else if (!st.end) {
      var ph = st.ph;
      r.lab.textContent = ph.lab;
      r.time.textContent = P.up ? fmtT(st.el) : fmtT(Math.ceil(st.left - 0.0001));
      r.sub.textContent = (ph.sub ? ph.sub : '') + (P.up && P.cap ? (ph.sub ? ' · ' : '') + 'Límite ' + fmtT(P.cap) : '') + (!P.up && st.rest > st.left + 0.5 ? (ph.sub || (P.up && P.cap) ? ' · ' : '') + 'Total quedan ' + fmtT(Math.ceil(st.rest)) : '');
      r.bar.style.width = (P.up ? (P.cap ? st.el / P.cap : 0) : st.el / ph.d) * 100 + '%';
      TM.el.dataset.k = ph.k;
      if (r.exs) Array.prototype.forEach.call(r.exs.children, function (n, j) { n.classList.toggle('on', j === ph.ex); });
      var sec = Math.ceil(st.left);
      mark = 'f' + st.i + (!P.up && ph.d >= 10 && sec <= 3 ? '-' + sec : '');
      if (TM.run && mark !== TM.mark) {
        if (TM.mark.charAt(0) !== 'f' || TM.mark.split('-')[0] !== 'f' + st.i) beep(ph.k === 'rest' ? 520 : 990, 0.5, 0.25);
        else beep(660, 0.14);
      }
    }
    if (mark) TM.mark = mark;
    if (r.rounds) r.rounds.textContent = TM.rounds + (P.roundsTotal ? ' de ' + P.roundsTotal : '');
  }
  function tmStart() {
    if (TM.done) return;
    if (!TM.started) { TM.started = true; TM.acc = 0; beep(660, 0.05, 0.05); }
    TM.run = true; TM.t0 = performance.now();
    try { if (navigator.wakeLock && !TM.wake) navigator.wakeLock.request('screen').then(function (w) { TM.wake = w; }, function () {}); } catch (e) {}
    if (!TM.iv) TM.iv = setInterval(tmTick, 100);
    tmDraw(); tmCast();
  }
  function tmPause() { if (!TM.run) return; TM.acc = tmNow(); TM.run = false; tmDraw(); tmCast(); }
  function tmReset() { TM.run = false; TM.acc = 0; TM.started = false; TM.done = false; TM.rounds = 0; TM.mark = ''; TM.res = null; tmDraw(); tmCast(); }
  function tmFinish(why) {
    var st = tmState(), P = TM.plan, total = st.prep ? 0 : (st.end ? st.total : st.total);
    TM.acc = tmNow(); TM.run = false; TM.done = true;
    var val = '';
    if (P.result === 'time') val = why === 'cap' ? 'Time cap' + (TM.rounds ? ' · ' + TM.rounds + ' rondas' : '') : fmtT(total);
    else if (P.result === 'rounds') val = TM.rounds + (TM.rounds === 1 ? ' ronda' : ' rondas');
    else if (P.result === 'minute') val = String(Math.max(0, (st.i || 0)));
    TM.res = { total: total, val: val, why: why };
    if (why !== 'stop') horn();
    tmDraw(); tmCast();
  }
  /* El reloj en las teles: este cronómetro es el mando. Cada cambio (empezar, pausa, seguir, reiniciar, terminar) llega a las teles,
     que cuentan solas con la hora de su aparato. TM.cast = { box, sid, bi, sitios: [{ sede, tele }] } */
  function tmCastPlan(P) { return { title: P.title, tag: P.tag, kind: P.kind, phases: P.phases, up: P.up, cap: P.cap, rounds: P.rounds, roundsTotal: P.roundsTotal, result: P.result, exs: P.exs }; }
  function tmCastData() {
    var c = TM.cast;
    return { pjid: c.sid, pjreloj: { plan: tmCastPlan(TM.plan), bi: c.bi, estado: TM.done ? 'fin' : TM.run ? 'marcha' : TM.started ? 'pausa' : 'listo',
      base: Math.round(TM.acc), desde: TM.run ? Math.round(Date.now() - (performance.now() - TM.t0)) : 0, res: TM.res ? { val: TM.res.val, why: TM.res.why, total: TM.res.total } : null } };
  }
  function tmCast() {
    var c = TM.cast; if (!c || !c.sitios.length || !nbOn()) return;
    var d = tmCastData(), j = JSON.stringify(d);
    c.sitios.forEach(function (x) {
      (x.tele ? nbRpc('pantalla_enviar_tele', { p_box: c.box, p_tele: x.tele, p_sesion: d }) : nbRpc('pantalla_enviar', { p_box: c.box, p_sede: x.sede, p_sesion: d })).catch(function (e) { toast(nbMsg(e)); });
    });
    if (PJO && PJO.modo === 'tv') { PJO.teles.forEach(function (y) { if (y.clk >= 0 && pjSame(y, c.sitios)) y.j = j; }); pjoSave(); }
  }
  function closeTimer() {
    TM.cast = null;
    if (TM.iv) { clearInterval(TM.iv); TM.iv = 0; }
    try { if (TM.wake) TM.wake.release(); } catch (e) {}
    TM.wake = null; TM.run = false;
    if (TM.el) { TM.el.remove(); TM.el = null; }
    TM.r = null;
  }
  function openTimer(P) {
    closeTimer();
    TM.plan = P; TM.run = false; TM.acc = 0; TM.rounds = 0; TM.done = false; TM.started = false; TM.mark = ''; TM.res = null;
    TM.el = h('div', { class: 'tmr', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Cronómetro', tabindex: '-1' });
    document.body.appendChild(TM.el);
    tmDraw();
    TM.el.focus();
  }
  function tmDraw() {
    var P = TM.plan, el = TM.el; if (!el) return;
    el.textContent = '';
    var mute = tmMuted();
    el.appendChild(h('header', { class: 'tm-h' }, [
      h('div', { class: 'tm-tt' }, [h('div', { class: 'tm-brand', html: brandHTML() }), h('div', { class: 'tm-name', text: P.title }), P.tag ? h('div', { class: 'tm-tag', text: P.tag }) : null,
        TM.cast && TM.cast.sitios.length ? h('div', { class: 'tm-cast' }, [h('span', { class: 'ico', 'aria-hidden': 'true', html: ICON.tv }), 'También en: ' + TM.cast.sitios.map(function (x) { return pjWhere(x, true); }).join(', ')]) : null]),
      h('div', { class: 'tm-ctl' }, [
        h('button', { class: 'tm-ib', type: 'button', 'aria-label': mute ? 'Activar sonido' : 'Silenciar', title: mute ? 'Activar sonido' : 'Silenciar', html: mute ? ICON.mute : ICON.sound, onclick: function () { tmSetMute(!tmMuted()); tmDraw(); } }),
        h('button', { class: 'tm-ib', type: 'button', 'aria-label': 'Cerrar cronómetro', title: 'Cerrar', text: '✕', onclick: closeTimer })
      ])
    ]));
    if (TM.done) { el.appendChild(tmEnd()); el.dataset.k = 'end'; return; }
    var r = TM.r = { lab: h('div', { class: 'tm-lab' }), time: h('div', { class: 'tm-time', 'aria-live': 'off' }), sub: h('div', { class: 'tm-sub' }), bar: h('i') };
    var mid = h('main', { class: 'tm-mid' }, [r.lab, r.time, h('div', { class: 'tm-bar' }, r.bar), r.sub]);
    el.appendChild(mid);
    if (P.exs.length) { r.exs = h('div', { class: 'tm-exs' }, P.exs.map(function (x) { return h('span', { text: x }); })); el.appendChild(r.exs); }
    var foot = [];
    if (P.rounds) {
      r.rounds = h('b');
      foot.push(h('div', { class: 'tm-rounds' }, [
        h('button', { class: 'tm-rm', type: 'button', 'aria-label': 'Quitar una ronda', text: '−1', onclick: function () { if (TM.rounds > 0) TM.rounds--; tmTick(); } }),
        h('div', { class: 'tm-rc' }, [h('span', { text: 'Rondas' }), r.rounds]),
        h('button', { class: 'tm-plus', type: 'button', text: '+1 RONDA', onclick: function () { TM.rounds++; beep(880, 0.08, 0.12); tmTick(); if (P.roundsTotal && TM.rounds >= P.roundsTotal && TM.started && !TM.done) tmFinish('done'); } })
      ]));
    }
    var btns = [];
    if (!TM.run) btns.push(h('button', { class: 'tm-go', type: 'button', text: TM.started ? 'Seguir' : 'Empezar', onclick: tmStart }));
    else btns.push(h('button', { class: 'tm-go pause', type: 'button', text: 'Pausa', onclick: tmPause }));
    if (TM.started) btns.push(h('button', { class: 'tm-b', type: 'button', text: 'Reiniciar', onclick: tmReset }));
    if (TM.started && (P.up || P.result)) btns.push(h('button', { class: 'tm-b', type: 'button', text: 'Terminar', onclick: function () { tmFinish('stop'); } }));
    foot.push(h('div', { class: 'tm-btns' }, btns));
    el.appendChild(h('footer', { class: 'tm-f' }, foot));
    tmTick();
  }
  function tmEnd() {
    var P = TM.plan, R = TM.res || { val: '', total: 0 }, kids = [h('div', { class: 'tm-lab' , text: R.why === 'cap' ? 'TIME CAP' : '¡TIEMPO!' })];
    var inp = null;
    if (P.result === 'rounds') {
      kids.push(h('div', { class: 'tm-time sm', text: String(TM.rounds) }), h('div', { class: 'tm-sub', text: TM.rounds === 1 ? 'ronda completa' : 'rondas completas' }));
      inp = h('input', { class: 'i', inputmode: 'numeric', placeholder: '0', 'aria-label': 'Repeticiones de la ronda sin acabar', style: 'max-width:120px;text-align:center' });
      kids.push(h('label', { class: 'tm-extra' }, ['+ repeticiones de la ronda sin acabar', inp]));
    } else if (P.result === 'time') kids.push(h('div', { class: 'tm-time sm', text: R.why === 'cap' ? fmtT(P.cap) : R.val }), h('div', { class: 'tm-sub', text: R.why === 'cap' ? 'Se acabó el tiempo límite' : 'Tiempo final' }));
    else if (P.result === 'minute') kids.push(h('div', { class: 'tm-time sm', text: R.val }), h('div', { class: 'tm-sub', text: 'Último minuto completo' }));
    else kids.push(h('div', { class: 'tm-time sm', text: fmtT(R.total) }), h('div', { class: 'tm-sub', text: 'Tiempo total' }));
    var btns = [];
    if (P.onSave && P.result) {
      btns.push(h('button', { class: 'tm-go', type: 'button', text: 'Usar este resultado', onclick: function () {
        var v = R.val;
        if (P.result === 'rounds') { var extra = parseInt(inp && inp.value, 10); v = TM.rounds + (extra > 0 ? ' + ' + extra : ''); }
        if (R.why === 'cap' && P.result === 'time') v = 'CAP + ';
        closeTimer(); P.onSave(v);
      } }));
    } else if (P.sid && P.result && findSes(P.sid)) {
      btns.push(h('button', { class: 'tm-go', type: 'button', text: 'Guardar resultado', onclick: function () {
        var v = R.val;
        if (P.result === 'rounds') { var extra = parseInt(inp && inp.value, 10); v = TM.rounds + (extra > 0 ? ' + ' + extra : (TM.rounds === 1 ? ' ronda' : ' rondas')); }
        var s = findSes(P.sid); if (s) saveResult(s, P.bi, v);
        closeTimer();
      } }));
    }
    btns.push(h('button', { class: 'tm-b', type: 'button', text: 'Otra vez', onclick: tmReset }));
    btns.push(h('button', { class: 'tm-b', type: 'button', text: 'Cerrar', onclick: closeTimer }));
    return h('main', { class: 'tm-mid end' }, kids.concat([h('div', { class: 'tm-btns' }, btns)]));
  }

  /* Cronómetro libre: eliges el tipo y los tiempos */
  var TMF = { kind: 'amrap', dur: '12', cada: '1', trab: '20', desc: '10', rondas: '8', itrab: '3', idesc: '1', series: '5', down: '5' };
  function openTimerSetup() {
    closeTimer();
    TM.el = h('div', { class: 'tmr setup', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Cronómetro', tabindex: '-1' });
    document.body.appendChild(TM.el);
    tmSetupDraw(); TM.el.focus();
  }
  function tmSetupDraw() {
    var el = TM.el; if (!el) return; el.textContent = '';
    var kinds = [['amrap', 'AMRAP'], ['emom', 'EMOM'], ['fortime', 'For Time'], ['tabata', 'Tabata'], ['int', 'Intervalos'], ['down', 'Cuenta atrás'], ['free', 'Cronómetro']];
    function field(key, label, unit) {
      var inp = h('input', { class: 'i', inputmode: 'decimal', value: TMF[key], 'aria-label': label, oninput: function () { TMF[key] = inp.value; } });
      return h('label', { class: 'tm-fl' }, [h('span', { text: label }), h('span', { class: 'tm-fi' }, [inp, unit ? h('em', { text: unit }) : null])]);
    }
    var k = TMF.kind, fields = [];
    if (k === 'amrap' || k === 'down') fields.push(field(k === 'down' ? 'down' : 'dur', 'Duración', 'min'));
    if (k === 'emom') fields.push(field('dur', 'Duración', 'min'), field('cada', 'Cada', 'min'));
    if (k === 'fortime') fields.push(field('dur', 'Tiempo límite', 'min'));
    if (k === 'tabata') fields.push(field('trab', 'Trabajo', 's'), field('desc', 'Descanso', 's'), field('rondas', 'Rondas', ''));
    if (k === 'int') fields.push(field('itrab', 'Trabajo', 'min'), field('idesc', 'Descanso', 'min'), field('series', 'Series', ''));
    el.appendChild(h('header', { class: 'tm-h' }, [
      h('div', { class: 'tm-tt' }, [h('div', { class: 'tm-brand', html: brandHTML() }), h('div', { class: 'tm-name', text: 'Cronómetro' })]),
      h('div', { class: 'tm-ctl' }, [h('button', { class: 'tm-ib', type: 'button', 'aria-label': 'Cerrar cronómetro', title: 'Cerrar', text: '✕', onclick: closeTimer })])
    ]));
    el.appendChild(h('main', { class: 'tm-setup' }, [
      h('div', { class: 'tm-kinds', role: 'radiogroup', 'aria-label': 'Tipo' }, kinds.map(function (q) {
        return h('button', { class: 'tm-k' + (q[0] === k ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': q[0] === k ? 'true' : 'false', text: q[1], onclick: function () { TMF.kind = q[0]; if (q[0] === 'fortime' && TMF.dur === '12') TMF.dur = '15'; tmSetupDraw(); } });
      })),
      fields.length ? h('div', { class: 'tm-fields' }, fields) : h('p', { class: 'tm-sub', text: 'Cuenta hacia arriba sin límite.' }),
      h('button', { class: 'tm-go', type: 'button', text: 'Preparar', onclick: function () {
        var n = function (v, d) { var x = pnum(v); return x > 0 ? x : d; }, o = { title: kinds.filter(function (q) { return q[0] === k; })[0][1] };
        if (k === 'amrap') { o.dur = n(TMF.dur, 12); o.tag = o.dur + ' min'; }
        if (k === 'down') { o.dur = n(TMF.down, 5); o.tag = o.dur + ' min'; }
        if (k === 'emom') { o.dur = n(TMF.dur, 10); o.cada = n(TMF.cada, 1); o.tag = o.dur + ' min · cada ' + o.cada + ' min'; }
        if (k === 'fortime') { o.cap = n(TMF.dur, 0); o.tag = o.cap ? 'Límite ' + o.cap + ' min' : ''; }
        if (k === 'tabata') { o.trab = n(TMF.trab, 20); o.desc = n(TMF.desc, 10); o.rondas = Math.round(n(TMF.rondas, 8)); o.tag = o.trab + ' s / ' + o.desc + ' s × ' + o.rondas; }
        if (k === 'int') { o.trab = n(TMF.itrab, 3); o.desc = n(TMF.idesc, 1); o.rondas = Math.round(n(TMF.series, 5)); o.tag = o.rondas + ' × ' + o.trab + ' min / ' + o.desc + ' min'; }
        openTimer(tmPlan(k, o));
      } })
    ]));
  }
  document.addEventListener('keydown', function (ev) {
    if (!TM.el) return;
    if (ev.key === 'Escape') { ev.stopPropagation(); closeTimer(); }
    else if ((ev.key === ' ' || ev.key === 'Spacebar') && TM.plan && !TM.el.classList.contains('setup') && !/INPUT|BUTTON/.test((ev.target && ev.target.tagName) || '')) { ev.preventDefault(); if (TM.run) tmPause(); else tmStart(); }
  }, true);

  /* ---------- arranque ---------- */
  function boot() {
    splash(); pjoLoad();
    if (CLOUD) { nbLoad(); var fromLink = nbFromHash(); }
    render();
    Store.init().then(function () {
      render();
      try { if (location.hash === '#pantalla') openProj(null, true); else if (location.hash === '#proyectar') pjSoloStart(); } catch (e) {}
      if (CLOUD) {
        setTimeout(hashDay, 600);
        if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (ev) {
          var d = ev.data || {}; if (d.wodia === 'abrir' && d.url) { var m = /#dia=(\d{4}-\d{2}-\d{2})/.exec(d.url), mi = /#ind=([0-9a-f-]{36})/i.exec(d.url), mc = /#chat=([0-9a-f-]{36})/i.exec(d.url); nfLoad(); if (mc) goChat(mc[1]); else if (mi) goInd(mi[1]); else if (m) goDay(m[1]); else if (/#plus\b/.test(d.url) && CLOUD) openPlus(); }
          else if (d.wodia === 'push') { nfLoad(); if (S.view === 'chat') chTick(true); else chSum(); }
        });
        setInterval(function () { if (document.visibilityState === 'visible' && nbOn()) { nfLoad(); if (S.view !== 'chat') chSum(); } }, 60000);
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && nbOn()) { plLoad(); nfLoad(); actHoy(); cpCheck(); if (S.view === 'chat') chTick(true); else chSum(); } });
      }
      window.addEventListener('hashchange', function () { try { if (hashDay()) return; if (location.hash === '#pantalla' && !PJ.el) openProj(null, true); else if (CLOUD && /access_token=/.test(location.hash)) nbFromHash(); } catch (e) {} });
      var timer = setTimeout(function () { if (!S.fresh) { S.slow = true; if (S.view !== 'edit') render(); } }, 10000);
      Store.sub('sesiones', function (docs, meta) {
        if (docs === null) { S.slow = true; if (S.view !== 'edit') render(); return; }
        S.sessions = docs.filter(function (d) { return okId(d.id); }).map(function (d) { return normSes(d.id, d); }); S.idx = null;
        S.loaded = true; plLoad(); plPurge(); if (!(meta && meta.fromCache)) { S.fresh = true; clearTimeout(timer); }
        if (S.view !== 'edit') render();
        refreshProj(); pjoSync();
      });
      Store.sub('marcas', function (docs) {
        if (docs === null) return;
        var m = {}; docs.forEach(function (d) { if (okId(d.id)) m[d.id] = normMarca(d.id, d); });
        S.marcas = m;
        if (S.view !== 'edit' && !modalEl) render();
      });
      Store.sub('favoritos', function (docs) {
        if (docs === null) return;
        var f = {}; docs.forEach(function (d) { if (okId(d.id)) f[d.id] = toNum(d.t, 1) || 1; });
        var same = Object.keys(f).sort().join('|') === Object.keys(S.favs || {}).sort().join('|');
        S.favs = f;
        if (!same && S.view !== 'edit' && !modalEl) render();
      });
      Store.sub('ejercicios', function (docs) {
        if (docs === null) return;
        S.custom = docs.filter(function (d) { return okId(d.id); }).map(function (d) { return normCustom(d.id, d); });
        S.lib = null;
        if (S.view !== 'edit' && !modalEl) render();
      });
      if (CLOUD) {
        if (!fromLink && nbOn()) { if (nbLinked() === nbUser().id) { nbPerfilLoad(); nbPull(true).then(boxLoad); } else nbLink().catch(function () {}); }
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && nbOn()) { nbPull(false).catch(function () {}); if (S.view === 'box' || (stuMode() && S.view === 'hoy')) boxRefresh(); else if (boxIn() && !BX.wods[todayStr()]) boxLoadDay(todayStr()).then(function () { rerender(false); }, function () {}); } });
        window.addEventListener('online', function () { if (nbOn()) nbFlushSoon(100); });
        window.addEventListener('storage', function (ev) { if (ev.key === 'cf_nube' && ev.newValue && !nbOn()) { try { location.reload(); } catch (e) {} } });
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
