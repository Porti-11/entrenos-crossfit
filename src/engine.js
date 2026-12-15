/* Motor de dibujo: figuras de palitos vistas de lado, a partir de poses (sin imágenes externas). */
(function (root) {
  'use strict';
  var D = Math.PI / 180;
  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function pt(a, d) { d = d || [0, 0]; return [num(a && a[0], d[0]), num(a && a[1], d[1])]; }
  function dir(th) { return [Math.sin(th * D), Math.cos(th * D)]; }
  function add(p, q, k) { k = k == null ? 1 : k; return [p[0] + q[0] * k, p[1] + q[1] * k]; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function n1(x) { return (Math.round(num(x) * 10) / 10).toString(); }
  var LEN = { T: 52, H: 18, UA: 29, FA: 27, TH: 44, SH: 42, FT: 15 };

  /* Cadena de dos tramos hasta un objetivo; s=+1 dobla "hacia delante" en una pierna que cuelga. */
  function ik(O, T, l1, l2, s) {
    var dx = T[0] - O[0], dy = T[1] - O[1];
    var d = Math.sqrt(dx * dx + dy * dy) || 0.001;
    var dmax = l1 + l2 - 0.01, dmin = Math.abs(l1 - l2) + 0.01;
    var dd = Math.min(dmax, Math.max(dmin, d));
    var u = [dx / d, dy / d];
    var a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
    var h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    var p = [u[1], -u[0]], sg = s < 0 ? -1 : 1;
    return {
      j: [O[0] + u[0] * a + p[0] * h * sg, O[1] + u[1] * a + p[1] * h * sg],
      e: [O[0] + u[0] * dd, O[1] + u[1] * dd],
      gap: Math.max(0, d - dmax)
    };
  }
  function limb(O, spec, l1, l2) {
    if (!spec || typeof spec !== 'object') return null;
    // k: escala el brazo o la pierna (vista de frente o desde arriba: un miembro que apunta hacia quien mira se ve más corto)
    var kk = spec.k != null ? Math.max(0.1, Math.min(1.2, num(spec.k, 1))) : 1; l1 *= kk; l2 *= kk;
    if (spec.a) {
      var j = add(O, dir(num(spec.a[0])), l1);
      return { j: j, e: add(j, dir(num(spec.a[1])), l2), gap: 0 };
    }
    var T = spec.r ? add(O, pt(spec.r)) : pt(spec.t);
    return ik(O, T, l1, l2, num(spec.s, 1));
  }
  /* Puntos de enganche. fw: cuerpo visto de frente o desde arriba (hombros y cadera con anchura);
     tl / hl: largo del tronco y del cuello tal como se ven (más cortos si se inclinan hacia quien mira). */
  function anchors(hip, b, f) {
    var tl = f.tl != null ? Math.max(0, num(f.tl)) : LEN.T, hl = f.hl != null ? Math.max(0, num(f.hl)) : LEN.H;
    var sh = add(hip, dir(b), tl), head = add(sh, dir(b + num(f.hd)), hl);
    var sw = f.fw ? num(f.sw, 11) : 0, hw = f.fw ? num(f.hw, 7) : 0, sv = dir(b - 90);
    return { sh: sh, head: head, shL: add(sh, sv, -sw), shR: add(sh, sv, sw), hipL: add(hip, sv, -hw), hipR: add(hip, sv, hw), fw: !!f.fw };
  }
  function solve(f) {
    var hip = pt(f.hip), b = num(f.b, 180), K = anchors(hip, b, f), sh = K.sh;
    var arms = [limb(K.shL, f.A2, LEN.UA, LEN.FA), limb(K.shR, f.A, LEN.UA, LEN.FA)];
    var legs = [limb(K.hipL, f.L2, LEN.TH, LEN.SH), limb(K.hipR, f.L, LEN.TH, LEN.SH)];
    var ft = num(f.ft, 90), ft2 = num(f.ft2, ft), fl = LEN.FT * (f.fk != null ? Math.max(0, num(f.fk, 1)) : 1);
    var toes = [legs[0] && add(legs[0].e, dir(ft2), fl), legs[1] && add(legs[1].e, dir(ft), fl)];
    return { hip: hip, sh: sh, head: K.head, b: b, arms: arms, legs: legs, toes: toes, K: K, props: Array.isArray(f.P) ? f.P : [] };
  }
  function attach(p, P) {
    var a = p.at, base;
    if (Array.isArray(a)) base = pt(a);
    else if (a === 'sh') base = P.sh;
    else if (a === 'hip') base = P.hip;
    else if (a === 'hand2') base = (P.arms[0] || P.arms[1] || { e: P.sh }).e;
    else if (a === 'mid') { var m1 = (P.arms[1] || P.arms[0] || { e: P.sh }).e, m2 = (P.arms[0] || P.arms[1] || { e: P.sh }).e; base = [(m1[0] + m2[0]) / 2, (m1[1] + m2[1]) / 2]; }
    else base = (P.arms[1] || P.arms[0] || { e: P.sh }).e;
    var r = add(base, pt(p.o)), w = Math.max(0, Math.min(1, num(p.w)));
    if (w > 0 && Array.isArray(p.abs)) r = lerpP(r, pt(p.abs), w);
    return r;
  }

  function ln(x1, y1, x2, y2, cls, w) {
    return '<line class="' + cls + '" stroke-width="' + w + '" x1="' + n1(x1) + '" y1="' + n1(y1) + '" x2="' + n1(x2) + '" y2="' + n1(y2) + '"/>';
  }
  function circ(x, y, r, cls, w) {
    return '<circle class="' + cls + '"' + (w ? ' stroke-width="' + w + '"' : '') + ' cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(r) + '"/>';
  }

  function quad(c, u, v, L, W) {
    var q = [add(add(c, u, L), v, W), add(add(c, u, L), v, -W), add(add(c, u, -L), v, -W), add(add(c, u, -L), v, W)];
    return '<polygon class="ef" stroke-width="2.5" stroke-linejoin="round" points="' + q.map(function (z) { return n1(z[0]) + ',' + n1(z[1]); }).join(' ') + '"/>';
  }
  function drawProp(p, P, pts) {
    var k = p && p.k, out = '', c, r, q;
    if (k === 'bar' || k === 'db') {
      c = attach(p, P); r = Math.max(3, Math.min(40, num(p.r, k === 'db' ? 8 : 21)));
      out += circ(c[0], c[1], r, 'ef', 2.5) + circ(c[0], c[1], Math.max(1.5, r * 0.18), 'eh');
      pts.push([c[0], c[1], r]);
    } else if (k === 'ball') {
      c = attach(p, P); r = Math.max(4, Math.min(30, num(p.r, 13)));
      out += circ(c[0], c[1], r, 'ef', 2.5) + ln(c[0] - r, c[1], c[0] + r, c[1], 'e', 1.5) + ln(c[0], c[1] - r, c[0], c[1] + r, 'e', 1.5);
      pts.push([c[0], c[1], r]);
    } else if (k === 'kb') {
      c = attach(p, P);
      var rot = num(p.rot, 0), dv = dir(rot), pv = dir(rot + 90);
      var bc = add(c, dv, 16);
      var t1 = add(add(bc, dv, -7), pv, 6.5), t2 = add(add(bc, dv, -7), pv, -6.5);
      if (p.at === 'mid' && P.arms[0] && P.arms[1]) {
        // sujeta con las dos manos: el asa va de una mano a la otra
        var ha = P.arms[1].e, hb = P.arms[0].e, ta = ha[0] >= hb[0] ? t2 : t1, tb = ha[0] >= hb[0] ? t1 : t2;
        out += ln(ha[0], ha[1], hb[0], hb[1], 'e', 3) + ln(ta[0], ta[1], ha[0], ha[1], 'e', 3) + ln(tb[0], tb[1], hb[0], hb[1], 'e', 3) + circ(bc[0], bc[1], 12.5, 'ef', 2.5);
      } else
      out += ln(t1[0], t1[1], c[0], c[1], 'e', 3) + ln(t2[0], t2[1], c[0], c[1], 'e', 3) + circ(bc[0], bc[1], 12.5, 'ef', 2.5);
      pts.push([bc[0], bc[1], 14], [c[0], c[1], 3]);
    } else if (k === 'pbar') {
      var bx = num(p.x), by = num(p.y, -215), px = bx + 58;
      out += ln(bx, by, px, by, 'e', 4) + ln(px, by, px, 0, 'e', 4) + ln(px - 14, 0, px + 14, 0, 'e', 4) + circ(bx, by, 3.2, 'eh');
      pts.push([bx, by, 6], [px, 0, 14]);
    } else if (k === 'box') {
      var x0 = num(p.x0), x1 = num(p.x1, 90), h = Math.max(5, num(p.h, 50));
      out += '<rect class="ef" stroke-width="2.5" x="' + n1(x0) + '" y="' + n1(-h) + '" width="' + n1(x1 - x0) + '" height="' + n1(h) + '"/>';
      out += ln(x0, -h + 6, x1, -h + 6, 'e', 1.5);
      pts.push([x0, -h, 2], [x1, 0, 2]);
    } else if (k === 'bench') {
      var bx0 = num(p.x0, -40), bx1 = num(p.x1, 80), bh = num(p.h, 40);
      out += '<rect class="ef" stroke-width="2.5" x="' + n1(bx0) + '" y="' + n1(-bh - 9) + '" width="' + n1(bx1 - bx0) + '" height="9" rx="3"/>';
      out += ln(bx0 + 8, -bh, bx0 + 8, 0, 'e', 4) + ln(bx1 - 8, -bh, bx1 - 8, 0, 'e', 4);
      pts.push([bx0, -bh - 9, 2], [bx1, 0, 2]);
    } else if (k === 'wall') {
      var wx = num(p.x, 110), wh = num(p.h, 215);
      out += ln(wx, 0, wx, -wh, 'e', 4) + (p.nm ? '' : ln(wx - 22, -(wh - 12), wx, -(wh - 12), 'e', 2));
      pts.push([wx, -wh, 2], [wx - 22, -(wh - 12), 2]);
    } else if (k === 'rope') {
      c = attach(p, P);
      var rx = 48, cx = c[0] - rx + 4, cy = c[1];
      var over = p.m === 'over', ry = over ? 80 : 118;
      out += '<path class="e" stroke-width="2.2" d="M' + n1(cx - rx) + ' ' + n1(cy) + ' A' + rx + ' ' + ry + ' 0 0 ' + (over ? 1 : 0) + ' ' + n1(cx + rx) + ' ' + n1(cy) + '"/>';
      pts.push([cx - rx, over ? cy - ry : cy + ry, 2]);
    } else if (k === 'rope2') {
      c = attach(p, P);
      var ph = num(p.ph) * D, cx = c[0] - 22, cy = -105, ax = cx + 62 * Math.sin(ph), ay = cy - 107 * Math.cos(ph);
      var mx = (c[0] + ax) / 2, my = (c[1] + ay) / 2, L0 = Math.sqrt((ax - c[0]) * (ax - c[0]) + (ay - c[1]) * (ay - c[1])) || 1;
      var vx = 62 * Math.cos(ph), vy = 107 * Math.sin(ph), vl = Math.sqrt(vx * vx + vy * vy) || 1, bl = 0.3 * L0;
      var qx = mx - vx / vl * bl, qy = my - vy / vl * bl;
      out += '<path class="e" stroke-width="2.2" d="M' + n1(c[0]) + ' ' + n1(c[1]) + ' Q' + n1(qx) + ' ' + n1(qy) + ' ' + n1(ax) + ' ' + n1(ay) + '"/>';
      pts.push([ax, ay, 2], [(mx + qx) / 2, (my + qy) / 2, 2]);
    } else if (k === 'rings') {
      c = attach(p, P);
      var rx0 = num(p.x, c[0]), rtop = num(p.top, -300);
      out += ln(rx0, rtop, c[0], c[1] - 6, 'e', 1.6) + circ(c[0], c[1], 6.5, 'ef', 2.5);
      pts.push([rx0, rtop, 3], [c[0], c[1], 8]);
    } else if (k === 'crope') {
      var cx0 = num(p.x, 16), ctop = num(p.top, -300);
      out += '<path class="e" stroke-width="4" d="M' + n1(cx0) + ' ' + n1(ctop) + ' L' + n1(cx0) + ' -6 Q' + n1(cx0) + ' 0 ' + n1(cx0 + 10) + ' 0"/>';
      pts.push([cx0, ctop, 3], [cx0 + 10, 0, 2]);
    } else if (k === 'pbars') {
      var px0 = num(p.x), py0 = num(p.y, -118), pw = num(p.w, 22);
      out += ln(px0 - pw, py0, px0 + pw, py0, 'e', 4.5) + ln(px0 - pw + 5, py0, px0 - pw + 5, 0, 'e', 3) + ln(px0 + pw - 5, py0, px0 + pw - 5, 0, 'e', 3);
      pts.push([px0 - pw, py0, 3], [px0 + pw, 0, 3]);
    } else if (k === 'sled') {
      var sx = num(p.x, 30);
      out += '<rect class="ef" stroke-width="2.5" x="' + n1(sx) + '" y="-16" width="62" height="16" rx="3"/>';
      out += circ(sx + 36, -27, 11, 'ef', 2.5) + circ(sx + 36, -45, 11, 'ef', 2.5);
      out += ln(sx + 6, -16, sx + 6, -104, 'e', 4) + ln(sx + 6, -104, sx - 4, -108, 'e', 4);
      pts.push([sx - 4, -108, 3], [sx + 62, 0, 2], [sx + 36, -56, 2]);
    } else if (k === 'sledr') {
      c = attach(p, P);
      var sx2 = num(p.x, 150);
      out += '<rect class="ef" stroke-width="2.5" x="' + n1(sx2) + '" y="-16" width="48" height="16" rx="3"/>' + circ(sx2 + 24, -26, 10, 'ef', 2.5);
      out += '<path class="e" stroke-width="2" d="M' + n1(c[0]) + ' ' + n1(c[1]) + ' Q' + n1((c[0] + sx2) / 2) + ' ' + n1(Math.max(c[1], -10) + 6) + ' ' + n1(sx2) + ' -10"/>';
      pts.push([sx2 + 48, 0, 2], [sx2 + 24, -36, 2], [c[0], c[1], 2]);
    } else if (k === 'ski') {
      c = attach(p, P);
      var kx = num(p.x, 44);
      out += '<rect class="ef" stroke-width="2.5" x="' + n1(kx) + '" y="-234" width="14" height="234" rx="3"/>' + ln(kx - 12, 0, kx + 30, 0, 'e', 4) + circ(kx + 4, -222, 4, 'eh');
      out += ln(kx + 4, -222, c[0], c[1], 'e', 1.6) + ln(c[0] - 4, c[1] + 4, c[0] + 4, c[1] - 4, 'e', 4);
      pts.push([kx - 12, -234, 2], [kx + 30, 0, 2]);
    } else if (k === 'bike') {
      var hb = P.hip, bfx = num(p.fx, 74), bfy = num(p.fy, -52), bcx = num(p.cx, 18), bcy = num(p.cy, -30);
      c = attach({ at: 'hand' }, P);
      out += circ(bfx, bfy, 27, 'ef', 2.5) + ln(bfx - 18, bfy - 18, bfx + 18, bfy + 18, 'e', 1.4) + ln(bfx - 18, bfy + 18, bfx + 18, bfy - 18, 'e', 1.4);
      out += ln(hb[0], hb[1] + 9, bcx, bcy, 'e', 4) + ln(bcx, bcy, bfx, bfy, 'e', 4) + ln(bcx - 30, 0, bfx + 22, 0, 'e', 4) + ln(bcx, bcy, bcx - 22, 0, 'e', 3) + ln(bfx, bfy, bfx + 12, 0, 'e', 3);
      out += '<rect class="ef" stroke-width="2.5" x="' + n1(hb[0] - 13) + '" y="' + n1(hb[1] + 4) + '" width="26" height="7" rx="3"/>' + circ(bcx, bcy, 4.5, 'eh');
      out += ln(c[0], c[1], bfx - 26, bfy - 2, 'e', 3);
      pts.push([bfx + 27, bfy, 2], [bfx, bfy - 27, 2], [bcx - 30, 0, 2]);
    } else if (k === 'sbag') {
      c = attach(p, P);
      out += '<rect class="ef" stroke-width="2.5" x="' + n1(c[0] - 18) + '" y="' + n1(c[1] - 9) + '" width="36" height="16" rx="7"/>';
      pts.push([c[0] - 18, c[1] - 9, 2], [c[0] + 18, c[1] + 7, 2]);
    } else if (k === 'ghd') {
      var gx = num(p.x), gy = num(p.y, -80);
      out += '<rect class="ef" stroke-width="2.5" x="' + n1(gx - 16) + '" y="' + n1(gy) + '" width="32" height="10" rx="4"/>';
      out += ln(gx, gy + 10, gx, 0, 'e', 4) + ln(gx, gy + 14, gx + 70, gy - 14, 'e', 3.5) + ln(gx + 70, gy - 14, gx + 70, 0, 'e', 3.5) + ln(gx - 24, 0, gx + 82, 0, 'e', 4);
      out += circ(gx + 68, gy - 24, 6, 'ef', 2.5);
      pts.push([gx - 24, gy, 2], [gx + 82, 0, 2], [gx + 68, gy - 32, 2]);
    } else if (k === 'erg') {
      var hx = P.hip[0];
      out += ln(-70, -10, 112, -10, 'e', 4) + '<rect class="ef" stroke-width="2.5" x="' + n1(hx - 11) + '" y="-20" width="22" height="7" rx="3"/>' + circ(104, -36, 24, 'ef', 2.5) + ln(62, -46, 78, -22, 'e', 4);
      c = attach({ at: 'hand' }, P);
      out += ln(c[0], c[1], 104, -40, 'e', 1.5);
      pts.push([-70, -10, 2], [128, -36, 2], [104, -60, 2]);
    } else if (k === 'plate') {
      // disco visto de canto: rot = hacia dónde apunta su lado largo (0 = vertical)
      c = attach(p, P);
      var pro = num(p.rot, 0), pu = dir(pro), pv = dir(pro + 90), pl = Math.max(8, Math.min(30, num(p.r, 20)));
      out += quad(c, pu, pv, pl, 4.5) + quad(c, pu, pv, 5, 7.5);
      pts.push([c[0], c[1], pl + 2]);
    } else if (k === 'barF' || k === 'band' || k === 'ropeF') {
      // vistos de frente: barra (o palo) que pasa por las dos manos, goma entre las manos o comba que pasa por debajo o por encima
      var hR = attach({ at: 'hand' }, P), hL = attach({ at: 'hand2' }, P);
      if (k === 'barF') {
        var mx = (hR[0] + hL[0]) / 2 + num(p.dx), my = (hR[1] + hL[1]) / 2 + num(p.dy), hl = Math.max(10, num(p.l, 72)), pr = Math.max(4, num(p.r, 21));
        out += ln(mx - hl - (p.np ? 0 : 12), my, mx + hl + (p.np ? 0 : 12), my, 'e', p.np ? 4 : 3);
        if (!p.np) [-1, 1].forEach(function (sg) { var x = mx + sg * hl; out += '<rect class="ef" stroke-width="2.5" x="' + n1(x - 4.5) + '" y="' + n1(my - pr) + '" width="9" height="' + n1(2 * pr) + '" rx="2"/>'; });
        pts.push([mx - hl - 13, my - (p.np ? 3 : pr), 2], [mx + hl + 13, my + (p.np ? 3 : pr), 2]);
      } else if (k === 'band') {
        var bz = Array.isArray(p.to) ? pt(p.to) : hL;
        out += ln(hR[0], hR[1], bz[0], bz[1], 'e', num(p.w, 2.5)); pts.push([bz[0], bz[1], 2]);
      } else {
        var under = p.m !== 'over', cy0 = under ? num(p.y, 8) : num(p.y, -232), qy = 2 * cy0 - (hR[1] + hL[1]) / 2;
        out += '<path class="e" stroke-width="2.2" d="M' + n1(hR[0]) + ' ' + n1(hR[1]) + ' Q' + n1((hR[0] + hL[0]) / 2) + ' ' + n1(qy) + ' ' + n1(hL[0]) + ' ' + n1(hL[1]) + '"/>';
        pts.push([(hR[0] + hL[0]) / 2, cy0, 2]);
      }
    } else if (k === 'rect') {
      var rx1 = num(p.x), ry1 = num(p.y), rw = Math.max(1, num(p.w, 40)), rh = Math.max(1, num(p.h, 10));
      out += '<rect class="ef" stroke-width="2.5" x="' + n1(rx1) + '" y="' + n1(ry1) + '" width="' + n1(rw) + '" height="' + n1(rh) + '" rx="' + n1(num(p.rx, 3)) + '"/>';
      pts.push([rx1, ry1, 2], [rx1 + rw, ry1 + rh, 2]);
    } else if (k === 'ln') {
      var a = pt(p.a), z = pt(p.z);
      out += ln(a[0], a[1], z[0], z[1], 'e', 3); pts.push([a[0], a[1], 2], [z[0], z[1], 2]);
    }
    return out;
  }

  /* Dibuja una pose; devuelve el contenido SVG y los puntos para calcular el encuadre. */
  function draw(f, diag) {
    var P = solve(f || {}), pts = [], out = '', i, L, A2;
    function seg(a, b, cls, w) { return ln(a[0], a[1], b[0], b[1], cls, w); }
    function limbSvg(l, hipOrSh, cls, w) {
      if (!l) return '';
      pts.push([l.j[0], l.j[1], 3], [l.e[0], l.e[1], 3]);
      if (diag && l.gap > 0.5) diag.push('no llega ' + n1(l.gap));
      return seg(hipOrSh, l.j, cls, w) + seg(l.j, l.e, cls, w);
    }
    // lo que va detrás de la figura (bg: un banco visto desde arriba, un disco detrás de la cabeza)
    var pr = P.props;
    for (i = 0; i < pr.length && i < 8; i++) if (pr[i] && pr[i].bg) out += drawProp(pr[i], P, pts);
    // lejanos primero (de frente o desde arriba los dos lados se ven igual de cerca)
    var K = P.K, far = K.fw ? 's' : 'f', farH = K.fw ? 'h' : 'fh';
    out += limbSvg(P.legs[0], K.hipL, far, 5.5);
    if (P.legs[0]) { out += seg(P.legs[0].e, P.toes[0], far, 4.5); pts.push([P.toes[0][0], P.toes[0][1], 2]); }
    out += limbSvg(P.arms[0], K.shL, far, 5);
    if (P.arms[0]) out += circ(P.arms[0].e[0], P.arms[0].e[1], 3, farH);
    // tronco (de frente: con la línea de los hombros y la de la cadera)
    out += seg(P.hip, P.sh, 's', 7);
    if (K.fw) { out += seg(K.shL, K.shR, 's', 6) + seg(K.hipL, K.hipR, 's', 6); pts.push([K.shL[0], K.shL[1], 3], [K.shR[0], K.shR[1], 3]); }
    out += limbSvg(P.legs[1], K.hipR, 's', 5.5);
    if (P.legs[1]) { out += seg(P.legs[1].e, P.toes[1], 's', 4.5); pts.push([P.toes[1][0], P.toes[1][1], 2]); }
    out += limbSvg(P.arms[1], K.shR, 's', 5);
    if (P.arms[1]) out += circ(P.arms[1].e[0], P.arms[1].e[1], 3, 'h');
    out += seg(P.sh, P.head, 's', 4) + circ(P.head[0], P.head[1], 10, 'h');
    // nariz: marca hacia dónde mira la cara (delante del cuerpo)
    // fr: vista de frente (movimientos laterales): sin nariz
    var hb = P.b + num(f && f.hd), fw = dir(hb + (f && f.fl ? 90 : -90)), up = dir(hb), nb = add(P.head, fw, 8);
    if (!(f && f.fr)) out += '<polygon class="h" points="' + [add(nb, up, 3.8), add(add(P.head, fw, 15), up, -1.5), add(nb, up, -3.2)].map(function (z) { return n1(z[0]) + ',' + n1(z[1]); }).join(' ') + '"/>';
    pts.push([P.hip[0], P.hip[1], 4], [P.sh[0], P.sh[1], 4], [P.head[0], P.head[1], 10]);
    for (i = 0; i < pr.length && i < 8; i++) if (!(pr[i] && pr[i].bg)) out += drawProp(pr[i], P, pts);
    return { svg: out, pts: pts, pose: P };
  }

  /* Mezcla de poses para la animación. */
  function mix(a, b, t) {
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
    if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
      var o = [], i; for (i = 0; i < a.length; i++) o.push(mix(a[i], b[i], t)); return o;
    }
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      var r = {}, k;
      for (k in a) if (Object.prototype.hasOwnProperty.call(a, k)) r[k] = (k in b) ? ((k === 's' || k === 'k' || k === 'm' || (k === 'at' && !(Array.isArray(a[k]) && Array.isArray(b[k])))) ? (t < 0.5 ? a[k] : b[k]) : mix(a[k], b[k], t)) : a[k];
      for (k in b) if (Object.prototype.hasOwnProperty.call(b, k) && !(k in a)) r[k] = b[k];
      return r;
    }
    return t < 0.5 ? a : b;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpP(p, q, t) { return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; }
  function lerpA(a, b, t) { var d = ((((b - a) % 360) + 540) % 360) - 180; return a + d * t; }
  function angOf(p, q) { return Math.atan2(q[0] - p[0], q[1] - p[1]) / D; }
  function side(O, l) {
    var dx = l.e[0] - O[0], dy = l.e[1] - O[1], d = Math.sqrt(dx * dx + dy * dy) || 1, u = [dx / d, dy / d];
    return ((l.j[0] - O[0]) * u[1] - (l.j[1] - O[1]) * u[0]) >= 0 ? 1 : -1;
  }
  var LIMBS = [['A2', 'arms', 0, 'sh'], ['A', 'arms', 1, 'sh'], ['L2', 'legs', 0, 'hip'], ['L', 'legs', 1, 'hip']];
  /* Paso intermedio entre dos posturas: pies y manos apoyados se quedan quietos; lo demás gira por las articulaciones. */
  function blend(fa, fb, t, ikList) {
    fa = fa && typeof fa === 'object' ? fa : {}; fb = fb && typeof fb === 'object' ? fb : {};
    if (fa === fb || t <= 0) return fa;
    if (t >= 1) return fb;
    var A = solve(fa), B = solve(fb), o = {};
    o.hip = lerpP(A.hip, B.hip, t);
    o.b = lerpA(A.b, B.b, t);
    o.hd = lerp(num(fa.hd), num(fb.hd), t);
    if (fa.fr || fb.fr) o.fr = t < 0.5 ? fa.fr : fb.fr;
    if (fa.fw || fb.fw) { o.fw = 1; o.sw = lerp(fa.fw ? num(fa.sw, 11) : 0, fb.fw ? num(fb.sw, 11) : 0, t); o.hw = lerp(fa.fw ? num(fa.hw, 7) : 0, fb.fw ? num(fb.hw, 7) : 0, t); }
    if (fa.tl != null || fb.tl != null) o.tl = lerp(fa.tl != null ? num(fa.tl) : LEN.T, fb.tl != null ? num(fb.tl) : LEN.T, t);
    if (fa.hl != null || fb.hl != null) o.hl = lerp(fa.hl != null ? num(fa.hl) : LEN.H, fb.hl != null ? num(fb.hl) : LEN.H, t);
    if (fa.fk != null || fb.fk != null) o.fk = lerp(fa.fk != null ? num(fa.fk) : 1, fb.fk != null ? num(fb.fk) : 1, t);
    if (fa.fl || fb.fl) o.fl = t < 0.5 ? fa.fl : fb.fl; // la figura mira hacia el otro lado (vista desde el otro costado)
    var fta = num(fa.ft, 90), ftb = num(fb.ft, 90);
    o.ft = lerpA(fta, ftb, t);
    o.ft2 = lerpA(num(fa.ft2, fta), num(fb.ft2, ftb), t);
    var KO = anchors(o.hip, o.b, o);
    LIMBS.forEach(function (L) {
      var la = A[L[1]][L[2]], lb = B[L[1]][L[2]];
      var sa = fa[L[0]], sb = fb[L[0]], ka = sa && sa.k != null ? num(sa.k, 1) : 1, kb = sb && sb.k != null ? num(sb.k, 1) : 1, kk = lerp(ka, kb, t);
      if (!la && !lb) return;
      if (!la || !lb) { var src = t < 0.5 ? fa[L[0]] : fb[L[0]]; if (src) o[L[0]] = src; return; }
      var ak = L[3] === 'hip' ? (L[2] ? 'hipR' : 'hipL') : (L[2] ? 'shR' : 'shL'), Oa = A.K[ak], Ob = B.K[ak], dx = la.e[0] - lb.e[0], dy = la.e[1] - lb.e[1];
      if (dx * dx + dy * dy < 16 || (Array.isArray(ikList) && ikList.indexOf(L[0]) >= 0)) {
        // la articulación (rodilla o codo) sigue el camino entre sus dos posiciones: se elige el lado más cercano
        var O = L[3] === 'hip' ? (L[2] ? KO.hipR : KO.hipL) : (L[2] ? KO.shR : KO.shL), T = lerpP(la.e, lb.e, t), want = lerpP(la.j, lb.j, t);
        var l1 = (L[1] === 'arms' ? LEN.UA : LEN.TH) * kk, l2 = (L[1] === 'arms' ? LEN.FA : LEN.SH) * kk;
        var jp = ik(O, T, l1, l2, 1).j, jn = ik(O, T, l1, l2, -1).j;
        var dp = (jp[0] - want[0]) * (jp[0] - want[0]) + (jp[1] - want[1]) * (jp[1] - want[1]), dn = (jn[0] - want[0]) * (jn[0] - want[0]) + (jn[1] - want[1]) * (jn[1] - want[1]);
        o[L[0]] = { t: T, s: dp <= dn ? 1 : -1 };
      }
      else o[L[0]] = { a: [lerpA(angOf(Oa, la.j), angOf(Ob, lb.j), t), lerpA(angOf(la.j, la.e), angOf(lb.j, lb.e), t)] };
      if (kk !== 1 && o[L[0]]) o[L[0]].k = kk;
    });
    var pa = Array.isArray(fa.P) ? fa.P : [], pb = Array.isArray(fb.P) ? fb.P : [], same = pa.length === pb.length;
    for (var i = 0; same && i < pa.length; i++) same = !!(pa[i] && pb[i] && pa[i].k === pb[i].k);
    o.P = same ? mix(pa, pb, t) : (t < 0.5 ? pa : pb);
    return o;
  }
  var MC = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  /* Secuencia de movimiento: ex.m = [índice de f | {i, d, lin} | {p: postura, d, lin}]; d = segundos hasta la siguiente. */
  function motion(ex) {
    if (MC && ex && typeof ex === 'object' && MC.has(ex)) return MC.get(ex);
    var fs = (ex && Array.isArray(ex.f) ? ex.f : []).slice(0, 6).filter(function (x) { return x && typeof x === 'object'; });
    var md = Math.max(0.12, Math.min(3, num(ex && ex.md, 0.7))), steps = [], i, n = fs.length;
    function add(p, d, lin) { if (p && typeof p === 'object') steps.push({ p: p, d: Math.max(0, Math.min(4, num(d, md))), lin: !!lin }); }
    if (ex && Array.isArray(ex.m) && ex.m.length >= 2) {
      ex.m.slice(0, 32).forEach(function (s) {
        if (typeof s === 'number') add(fs[s | 0], md);
        else if (s && typeof s === 'object') {
          if (typeof s.i === 'number') add(fs[s.i | 0], s.d, s.lin);
          else if (s.p && typeof s.p === 'object') add(s.p, s.d, s.lin);
        }
      });
    } else if (n >= 2) {
      if (ex.loop) fs.forEach(function (p) { add(p, md); });
      else {
        add(fs[0], 0.22);
        for (i = 0; i < n - 1; i++) add(fs[i], md);
        add(fs[n - 1], 0.22);
        for (i = n - 1; i > 0; i--) add(fs[i], md);
      }
    } else if (n === 1) add(fs[0], 0);
    var total = 0; steps.forEach(function (s) { total += s.d; });
    var M = { steps: steps, total: steps.length > 1 ? total : 0 };
    if (MC && ex && typeof ex === 'object') MC.set(ex, M);
    return M;
  }
  function period(ex) { return motion(ex).total; }
  /* Cómo se llega a una postura que se aguanta (plancha, palancas, banderas…).
     ex.ent = { f: [posturas de antes], lab: [qué se hace en cada una; null = paso de paso, sin fotograma], d: [segundos hasta la siguiente],
                end: postura final (si no, la del ejercicio), ik }. Hasta 5 fotogramas antes de la postura final.
     Devuelve un ejercicio que va de la primera postura a la final una sola vez (quien lo usa para al llegar). */
  var EC = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function entry(ex) {
    if (!ex || typeof ex !== 'object' || !ex.ent || !Array.isArray(ex.ent.f) || !ex.ent.f.length) return null;
    if (EC && EC.has(ex)) return EC.get(ex);
    var en = ex.ent, hold = en.end || (Array.isArray(ex.f) ? ex.f[0] : null);
    if (!hold || typeof hold !== 'object') return null;
    var labs = Array.isArray(en.lab) ? en.lab : [], d = Array.isArray(en.d) ? en.d : [], md = Math.max(0.2, Math.min(3, num(en.md, 0.9)));
    var fs = [], lab = [], steps = [];
    en.f.slice(0, 24).forEach(function (p, k) {
      if (!p || typeof p !== 'object') return;
      var dk = Math.max(0.1, Math.min(3, num(d[k], md)));
      if (fs.length && (labs[k] === null || fs.length >= 5)) { steps.push({ p: p, d: dk }); return; }
      steps.push({ i: fs.length, d: dk }); fs.push(p); lab.push(String(labs[k] || ''));
    });
    if (!fs.length) return null;
    fs.push(hold); lab.push((ex.lab && ex.lab[0]) || 'Postura');
    var o = { id: ex.id, n: ex.n, cat: ex.cat, f: fs, lab: lab, loop: false, ik: en.ik || ex.ik, ng: ex.ng,
      m: [{ i: 0, d: 0.4 }].concat(steps, [{ i: fs.length - 1, d: 0 }]) };
    if (EC) EC.set(ex, o);
    return o;
  }
  function pose(ex, t) {
    var M = motion(ex), st = M.steps, n = st.length, i;
    if (!n) return {};
    if (n === 1 || M.total <= 0) return st[0].p;
    t = ((num(t) % M.total) + M.total) % M.total;
    for (i = 0; i < n; i++) {
      if (t < st[i].d || i === n - 1) {
        var u = st[i].d > 0 ? Math.min(1, t / st[i].d) : 1;
        return blend(st[i].p, st[(i + 1) % n].p, st[i].lin ? u : u * u * (3 - 2 * u), ex && ex.ik);
      }
      t -= st[i].d;
    }
    return st[0].p;
  }
  function seq(ex) {
    var f = (ex.f || []).slice(0, 6);
    if (f.length < 2) return f;
    return ex.loop ? f.concat([f[0]]).slice(0, f.length) : f.concat(f.slice(1, -1).reverse());
  }
  function at(ex, pos) { // pos en [0, seq.length)
    var s = seq(ex), n = s.length; if (!n) return {};
    var i = Math.floor(pos) % n, u = pos - Math.floor(pos);
    var e = u < 0.18 ? 0 : u > 0.82 ? 1 : (function (x) { return x * x * (3 - 2 * x); })((u - 0.18) / 0.64);
    return mix(s[i], s[(i + 1) % n], e);
  }
  var VC = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function view(ex) {
    if (VC && ex && typeof ex === 'object' && VC.has(ex)) return VC.get(ex);
    var r = viewCalc(ex);
    if (VC && ex && typeof ex === 'object') VC.set(ex, r);
    return r;
  }
  function viewCalc(ex) {
    var list = (ex.f || []).slice(0, 6), T = period(ex), i, j;
    if (T > 0) for (i = 0; i < 48; i++) list.push(pose(ex, T * i / 48));
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (i = 0; i < list.length; i++) {
      var d = draw(list[i]);
      for (j = 0; j < d.pts.length; j++) {
        var p = d.pts[j], r = (p[2] || 0) + 3;
        x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); y1 = Math.max(y1, p[1] + r);
      }
    }
    if (!isFinite(x0)) { x0 = -60; x1 = 60; y0 = -180; y1 = 4; }
    if (!ex.ng) y1 = Math.max(y1, 6);
    var pad = 14; x0 -= pad; x1 += pad; y0 -= pad; y1 += 4;
    var w = x1 - x0, h = y1 - y0;
    if (w < 110) { x0 -= (110 - w) / 2; w = 110; }
    if (h < 90) { y0 -= (90 - h); h = 90; }
    return { x: x0, y: y0, w: w, h: h };
  }
  /* SVG completo de una pose ya calculada (f) con el encuadre de la figura. */
  function svgFrame(ex, f, opts) {
    opts = opts || {};
    var v = view(ex), d = draw(f), ground = ex && ex.ng ? '' : ln(v.x + 4, 0, v.x + v.w - 4, 0, 'g', 2.5);
    var head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + n1(v.x) + ' ' + n1(v.y) + ' ' + n1(v.w) + ' ' + n1(v.h) + '"' +
      (opts.cls ? ' class="' + esc(opts.cls) + '"' : '') + ' role="img" aria-label="' + esc(opts.label || 'Ejercicio') + '">';
    var style = opts.style ? '<style>' + opts.style + '</style>' : '';
    return head + style + ground + d.svg + '</svg>';
  }
  function svgKey(ex, i, opts) { return svgFrame(ex, (ex.f || [])[i] || {}, opts); }

  var Fig = { LEN: LEN, solve: solve, draw: draw, mix: mix, seq: seq, at: at, blend: blend, motion: motion, period: period, entry: entry, pose: pose, view: view, svgFrame: svgFrame, svgKey: svgKey, LIB: [] };
  if (typeof module !== 'undefined' && module.exports) module.exports = Fig; else root.Fig = Fig;
})(typeof window !== 'undefined' ? window : globalThis);
