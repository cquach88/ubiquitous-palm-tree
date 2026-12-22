/* Pixelsea: the Mirrorsea visualizer's ideas, drawn as pixel art.
   The picture is rendered on a small grid of virtual pixels, snapped to a 16 color palette
   with ordered dithering, and scaled up in whole pixels. Everything the 3D visualizer does to
   its picture (video synth moves, mixer, trails, afterimage, circuit bend, analog TV) happens
   here on that same grid, so every effect comes out in pixels too. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var A = window.PXA, SH_SRC = window.PXS;
  var LS = { getItem: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
             setItem: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var canvas = $('view'), stage = $('stage');
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var QS = new URLSearchParams(location.search);
  var VISIT = QS.has('visitor');
  var touch = 'ontouchstart' in window;
  var NOPERF = QS.has('noperf');                    // for testing: never trade pixel size for speed
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sm(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function setStatus(s) { $('status').textContent = s; if (VISIT) $('vMsg').textContent = ''; }
  function fail(msg) { $('failText').textContent = msg; $('fail').style.display = 'flex'; }
  A.onStatus = setStatus;

  /* ---------- Scenes: every number here is a dial the engine blends between ---------- */
  var SCENES = [
    { name: 'Chrome Lagoon',
      skyTop: [0.08, 0.30, 0.78], skyHor: [0.98, 0.62, 0.42], sunCol: [1.0, 0.74, 0.42], sunAz: 0.10, sunEl: 0.17,
      terA: [0.16, 0.42, 0.14], terB: [0.56, 0.42, 0.28], water: [0.02, 0.24, 0.30],
      pilCol: [0.05, 0.07, 0.10], sphTint: [0.95, 0.97, 1.0], aur: [0.25, 1.0, 0.82],
      A: [9.0, 0.6, 0.0, 0.40], B: [3.0, 1.0, 0.0, 0.25], C: [0.005, 0.8, 0.0, 1.0], speed: 2.6 },
    { name: 'Violet Mesa',
      skyTop: [0.14, 0.04, 0.36], skyHor: [0.96, 0.34, 0.50], sunCol: [1.0, 0.46, 0.32], sunAz: -0.12, sunEl: 0.13,
      terA: [0.62, 0.26, 0.14], terB: [0.36, 0.12, 0.20], water: [0.10, 0.03, 0.20],
      pilCol: [0.10, 0.02, 0.12], sphTint: [1.0, 0.80, 0.45], aur: [1.0, 0.32, 0.9],
      A: [8.0, 1.0, 0.0, 0.30], B: [5.0, 0.8, 0.0, 0.12], C: [0.006, 0.9, 0.25, 1.0], speed: 2.2 },
    { name: 'Checker Infinity',
      skyTop: [0.02, 0.14, 0.50], skyHor: [0.56, 0.80, 0.96], sunCol: [1.0, 0.97, 0.90], sunAz: 0.16, sunEl: 0.30,
      terA: [0.74, 0.75, 0.80], terB: [0.40, 0.42, 0.50], water: [0.05, 0.10, 0.16],
      pilCol: [0.02, 0.02, 0.02], sphTint: [1.0, 1.0, 1.0], aur: [1.0, 0.88, 0.3],
      A: [12.0, 0.8, 0.85, 0.75], B: [6.0, 1.3, 1.0, 0.0], C: [0.004, 0.6, 0.0, 0.0], speed: 3.2 },
    { name: 'Mercury Dawn',
      skyTop: [0.34, 0.45, 0.62], skyHor: [1.0, 0.90, 0.70], sunCol: [1.0, 0.85, 0.60], sunAz: 0.05, sunEl: 0.10,
      terA: [0.25, 0.25, 0.22], terB: [0.50, 0.48, 0.42], water: [0.35, 0.38, 0.40],
      pilCol: [0.12, 0.12, 0.13], sphTint: [1.0, 1.0, 1.0], aur: [0.5, 0.72, 1.0],
      A: [7.0, 0.3, 0.2, 0.25], B: [0.0, 1.5, 0.0, 0.40], C: [0.011, 1.0, 0.0, 0.5], speed: 1.9 },
    { name: 'Emerald Midnight',
      skyTop: [0.0, 0.02, 0.08], skyHor: [0.02, 0.24, 0.30], sunCol: [0.70, 0.90, 1.0], sunAz: -0.16, sunEl: 0.30,
      terA: [0.02, 0.12, 0.10], terB: [0.08, 0.10, 0.16], water: [0.0, 0.05, 0.08],
      pilCol: [0.0, 0.03, 0.03], sphTint: [0.85, 1.0, 0.95], aur: [0.2, 1.0, 0.42],
      A: [10.0, 0.7, 0.55, 0.40], B: [0.0, 1.0, 0.0, 0.20], C: [0.005, 1.7, 1.0, 0.0], speed: 2.8 },
    { name: 'Arcade Dusk',
      skyTop: [0.05, 0.02, 0.20], skyHor: [1.0, 0.25, 0.55], sunCol: [1.0, 0.82, 0.25], sunAz: 0.0, sunEl: 0.15,
      terA: [0.10, 0.05, 0.30], terB: [0.02, 0.60, 0.75], water: [0.06, 0.02, 0.18],
      pilCol: [0.06, 0.0, 0.14], sphTint: [1.0, 0.7, 0.95], aur: [0.1, 0.95, 1.0],
      A: [11.0, 1.0, 0.0, 0.0], B: [0.0, 1.1, 0.0, 0.10], C: [0.004, 1.3, 0.8, 1.0], speed: 3.4, D: [0, 0, 0, 1] },   // a city: towers instead of mountains
    { name: 'Color Bars', bars: true,
      skyTop: [0.0, 0.0, 0.0], skyHor: [0.2, 0.2, 0.2], sunCol: [1, 1, 1], sunAz: 0, sunEl: 0.2,
      terA: [0.3, 0.3, 0.3], terB: [0.5, 0.5, 0.5], water: [0.1, 0.1, 0.1],
      pilCol: [0, 0, 0], sphTint: [1, 1, 1], aur: [1, 1, 1],
      A: [9.0, 0, 0, 0], B: [0, 1, 0, 0], C: [0.009, 0, 0, 0], speed: 2.0 }
  ];
  var BARS_IX = SCENES.length - 1;
  function lin(c) { return c.map(function (v) { return Math.pow(v, 2.2); }); }
  function flat(s) {
    return [].concat(lin(s.skyTop), lin(s.skyHor), lin(s.sunCol), [s.sunAz, s.sunEl], lin(s.terA), lin(s.terB), lin(s.water),
      lin(s.pilCol), lin(s.sphTint), lin(s.aur), s.A, s.B, s.C, [s.speed], s.D || [0, 0, 0, 0]);
  }
  var sceneIx = 0, P = flat(SCENES[0]), Pfrom = P.slice(), Pto = P.slice(), blend = 1, blendDur = 5, sceneClock = 0, barsOn = false;
  function setScene(i, instant, dur) {
    sceneIx = (i + SCENES.length) % SCENES.length;
    barsOn = !!SCENES[sceneIx].bars;
    Pfrom = P.slice(); Pto = flat(SCENES[sceneIx]); blend = instant ? 1 : 0; blendDur = dur || 5; sceneClock = 0;
    if (instant) P = Pto.slice();
    $('sceneName').textContent = SCENES[sceneIx].name;
    if (KN.scene) knobShow('scene', sceneIx);
  }

  /* ---------- Palettes ----------
     The scene palette is worked out from the scene's own dials (sky, sun, land, water and
     accent), through the same tone curve the picture goes through, so it follows a scene
     change color by color. The others are fixed sets. 'Free' skips the palette and keeps 16
     levels per channel. */
  function tone(c) {
    var r = c.map(function (v) { return Math.pow(1 - Math.exp(-Math.max(0, v) * 1.3), 0.4545); });
    var l = 0.299 * r[0] + 0.587 * r[1] + 0.114 * r[2];
    return r.map(function (v) { return clamp(l + (v - l) * 1.15, 0, 1); });
  }
  function mix3(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function mul3(a, b) { return [a[0] * b[0], a[1] * b[1], a[2] * b[2]]; }
  function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sc3(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  var BARS_PAL = [[0, 0, 0], [0.75, 0.75, 0.75], [0.75, 0.75, 0], [0, 0.75, 0.75], [0, 0.75, 0], [0.75, 0, 0.75], [0.75, 0, 0], [0, 0, 0.75],
                  [1, 1, 1], [0, 0.13, 0.30], [0.20, 0, 0.42], [0.38, 0.38, 0.38], [0.38, 0.38, 0], [0, 0.38, 0.38], [0.38, 0, 0.38], [0.11, 0.11, 0.11]];
  function scenePalette(p, out) {
    var skyTop = p.slice(0, 3), skyHor = p.slice(3, 6), sun = p.slice(6, 9), terA = p.slice(11, 14), terB = p.slice(14, 17),
        water = p.slice(17, 20), aur = p.slice(26, 29), amb = mix3(skyHor, skyTop, 0.5);
    var c = [
      sc3(skyTop, 0.06), skyTop, mix3(skyTop, skyHor, 0.42), skyHor, add3(skyHor, sc3(sun, 0.35)), sc3(sun, 1.5), add3(sc3(sun, 3), [0.6, 0.6, 0.6]),
      mul3(terA, sc3(amb, 0.7)), mul3(terA, add3(sc3(sun, 1.2), sc3(amb, 0.8))), mul3(terB, sc3(amb, 0.8)), mul3(terB, add3(sc3(sun, 1.4), amb)),
      mul3(water, [0.5 + 0.5 * amb[0], 0.5 + 0.5 * amb[1], 0.5 + 0.5 * amb[2]]), mix3(sc3(water, 0.75), skyHor, 0.5),
      sc3(aur, 0.9), add3(sc3(aur, 0.3), sc3(skyTop, 0.3)), sc3(mix3(aur, [1, 1, 1], 0.5), 1.7)
    ];
    for (var i = 0; i < 16; i++) { var t = tone(c[i]); out[i * 3] = t[0]; out[i * 3 + 1] = t[1]; out[i * 3 + 2] = t[2]; }
  }
  function hexPal(list) { return list.map(function (h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }); }
  var PALS = [
    { name: 'Scene' },
    { name: 'Handheld', c: hexPal(['#0f2a1d', '#2f5d3a', '#7fa650', '#d6e8a0']) },
    { name: '1-bit', c: hexPal(['#0b0a14', '#f4f1e6']) },
    { name: 'Hot cold', c: hexPal(['#0b0b1a', '#ff2e88', '#24e0ff', '#ffffff']) },
    { name: 'Dusk 8', c: hexPal(['#0d0b1e', '#2b1b4a', '#6a2c70', '#b83b5e', '#f08a5d', '#f9ed69', '#3fc1c9', '#f5f5f5']) },
    { name: 'Free' }
  ];
  var palA = new Float32Array(48), palB = new Float32Array(48), palTmp = new Float32Array(48), palTmp2 = new Float32Array(48), palN = 16;
  function buildPalette() {
    var pi = Math.round(KV.pal);
    if (pi === 0 || pi === 5) {
      // a scene change turns each color of the palette into its counterpart
      if (SH.on) { if (barsOn) for (var b = 0; b < 48; b++) palA[b] = BARS_PAL[(b / 3) | 0][b % 3]; else scenePalette(P, palA); }
      else if (blend < 1 && (SCENES[sceneIx].bars || fromBars)) {
        var k = blend * blend * (3 - 2 * blend);
        if (fromBars) for (var i = 0; i < 48; i++) palTmp[i] = BARS_PAL[(i / 3) | 0][i % 3]; else scenePalette(Pfrom, palTmp);
        if (SCENES[sceneIx].bars) for (i = 0; i < 48; i++) palTmp2[i] = BARS_PAL[(i / 3) | 0][i % 3]; else scenePalette(Pto, palTmp2);
        for (i = 0; i < 48; i++) palA[i] = palTmp[i] + (palTmp2[i] - palTmp[i]) * k;
      } else if (barsOn) { for (var j = 0; j < 48; j++) palA[j] = BARS_PAL[(j / 3) | 0][j % 3]; }
      else scenePalette(P, palA);
      palN = 16;
    } else {
      var c = PALS[pi].c;
      for (var q = 0; q < c.length; q++) { palA[q * 3] = c[q][0]; palA[q * 3 + 1] = c[q][1]; palA[q * 3 + 2] = c[q][2]; }
      palN = c.length;
    }
    // palette B: the two colors the opening is drawn in
    palB[0] = 0.02; palB[1] = 0.02; palB[2] = 0.05; palB[3] = 0.96; palB[4] = 0.95; palB[5] = 0.90;
    gradePalette();
  }
  /* The palette as it is shown. Colorize (a knob) and the Lost show's changes of colour
     (tint, brightness, colour cycling, solarize, negative, contrast, deep blacks, fades) are
     made to the 16 colours themselves, in the order the 3D show makes them to its picture,
     so every pixel stays on the palette while the palette moves. */
  var palO = new Float32Array(48);
  var GR = { colz: 0, pal: 0, desat: 0, tint: [0.8, 0.86, 0.95], bright: 1, cyc: 0, sol: 0, flip: 0, inv: 0, sat: 0, con: 0, blk: 0, mfade: 1 };
  function gradeReset() { GR.colz = 0; GR.desat = 0; GR.bright = 1; GR.cyc = 0; GR.sol = 0; GR.flip = 0; GR.inv = 0; GR.sat = 0; GR.con = 0; GR.blk = 0; GR.mfade = 1; }
  function lum3(c) { return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; }
  function hue3(c, a) {                               // turn a color around the gray axis
    var k = 0.57735, ca = Math.cos(a), sa = Math.sin(a), d = k * (c[0] + c[1] + c[2]) * (1 - ca);
    return [c[0] * ca + k * (c[2] - c[1]) * sa + k * d, c[1] * ca + k * (c[0] - c[2]) * sa + k * d, c[2] * ca + k * (c[1] - c[0]) * sa + k * d];
  }
  function ss(a, b, x) { return sm(a, b, x); }
  function cpal(t, ty, d) {                           // brightness mapped onto a palette: rainbow, thermal, chrome or neon
    var i, c;
    if (ty < 0.5) { c = []; for (i = 0; i < 3; i++) c.push((0.5 + 0.5 * Math.cos(6.2832 * (t * 1.6 + d + i * 0.335))) * ss(0, 0.12, t)); return c; }
    if (ty < 1.5) {
      c = mix3([0, 0, 0.06], [0.42, 0, 0.62], ss(0, 0.28, t)); c = mix3(c, [0.95, 0.14, 0.1], ss(0.25, 0.52, t));
      c = mix3(c, [1, 0.76, 0.1], ss(0.5, 0.78, t)); return mix3(c, [1, 1, 1], ss(0.78, 1, t));
    }
    if (ty < 2.5) { var h = (t * 2 - 0.0001) % 1; return t < 0.5 ? mix3([0.1, 0.05, 0.02], [1, 0.86, 0.6], h * h) : mix3([0.04, 0.08, 0.34], [0.9, 0.97, 1], h); }
    var b = t * 6 + d * 3, fb = Math.floor(b), e = Math.abs(b - fb - 0.5) * 2, n = [];
    for (i = 0; i < 3; i++) { var v = 0.5 + 0.5 * Math.cos(6.2832 * (fb * 0.23 + i * 0.335)); n.push(v * v * 1.5 * (0.2 + 0.8 * e * e * e) * ss(0.03, 0.12, t)); }
    return n;
  }
  function gradePalette() {
    var g = GR, colz = SH.on ? g.colz : KV.tint, cpi = SH.on ? g.pal : KV.tpal;
    if (!SH.on && colz < 0.003) { palO.set(palA); return; }
    for (var i = 0; i < palN; i++) {
      var c = [palA[i * 3], palA[i * 3 + 1], palA[i * 3 + 2]], l, cc, j;
      if (colz > 0.003) c = mix3(c, cpal(clamp(lum3(c), 0, 1), cpi, time * 0.05), Math.min(1, colz * 1.4));
      if (SH.on) {
        l = lum3(c);
        if (g.desat > 0.003) c = mix3(c, sc3(g.tint, l), g.desat);
        c = sc3(c, g.bright);
        if (g.cyc > 0.005) { var h = hue3(c, 6.2832 * (l * 1.3 + time * 0.12)), hl = lum3(h); c = mix3(c, [hl + (h[0] - hl) * (1 + 0.6 * g.cyc), hl + (h[1] - hl) * (1 + 0.6 * g.cyc), hl + (h[2] - hl) * (1 + 0.6 * g.cyc)], g.cyc); }
        if (g.sol > 0.005) c = mix3(c, c.map(function (v) { return Math.abs(Math.sin(clamp(v, 0, 1) * 4.7124)); }), g.sol);
        if (g.flip > 0.005) { var fl = hue3(c, Math.PI), fll = lum3(fl); c = mix3(c, [fll + (fl[0] - fll) * 1.3, fll + (fl[1] - fll) * 1.3, fll + (fl[2] - fll) * 1.3], g.flip * ss(0.28, 0.55, lum3(c))); }
        if (g.inv > 0.005) c = mix3(c, c.map(function (v) { return 1 - clamp(v, 0, 1); }), g.inv);
        if (g.sat > 0.005) { l = lum3(c); c = [l + (c[0] - l) * (1 + g.sat), l + (c[1] - l) * (1 + g.sat), l + (c[2] - l) * (1 + g.sat)]; }
        if (g.con > 0.005) for (j = 0; j < 3; j++) { cc = clamp(c[j], 0, 1); c[j] = c[j] + (cc * cc * (3 - 2 * cc) - c[j]) * g.con; c[j] = Math.max(c[j] - 0.035 * g.con, 0) * (1 + 0.06 * g.con); }
        if (g.blk > 0.005) for (j = 0; j < 3; j++) { c[j] = Math.max(c[j] - 0.09 * g.blk, 0) / (1 - 0.09 * g.blk); cc = clamp(c[j], 0, 1); c[j] = c[j] + (cc * cc * (1.6 - 0.6 * cc) - c[j]) * 0.75 * g.blk; }
        c = sc3(c, g.mfade);
      }
      palO[i * 3] = clamp(c[0], 0, 1); palO[i * 3 + 1] = clamp(c[1], 0, 1); palO[i * 3 + 2] = clamp(c[2], 0, 1);
    }
  }
  var fromBars = false;

  /* ---------- WebGL ---------- */
  var gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }) ||
           canvas.getContext('experimental-webgl');
  if (!gl) { fail('This browser could not start WebGL, which the visualizer needs. Try a current version of Safari, Chrome or Firefox.'); return; }
  var MAXTEX = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
  // Which graphics chip is drawing this? A browser with hardware acceleration off draws on
  // the processor, many times slower.
  var gpuName = '';
  try { var dbg = gl.getExtension('WEBGL_debug_renderer_info'); gpuName = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch (e) {}
  var softGpu = /swiftshader|llvmpipe|software|basic render/i.test(gpuName);

  var quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader compile failed');
    return s;
  }
  var vsh = null;
  function program(name, frag) {
    if (!vsh) vsh = compile(gl.VERTEX_SHADER, SH_SRC.VERT);
    var p = gl.createProgram();
    gl.attachShader(p, vsh);
    try { gl.attachShader(p, compile(gl.FRAGMENT_SHADER, frag)); } catch (e) { throw new Error(name + ': ' + e.message); }
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + (gl.getProgramInfoLog(p) || 'link failed'));
    return { prog: p, u: {} };
  }
  var cur = null;
  function use(p) { cur = p; gl.useProgram(p.prog); }
  function loc(n) { var l = cur.u[n]; if (l === undefined) l = cur.u[n] = gl.getUniformLocation(cur.prog, n); return l; }
  function u1(n, a) { gl.uniform1f(loc(n), a); }
  function u2(n, a, b) { gl.uniform2f(loc(n), a, b); }
  function u3(n, v, o) { o = o || 0; gl.uniform3f(loc(n), v[o], v[o + 1], v[o + 2]); }
  function u4(n, a, b, c, d) { gl.uniform4f(loc(n), a, b, c, d); }
  function utex(n, unit, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc(n), unit); }
  function mkTex(w, h, filter, data, fmt) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt || gl.RGBA, w, h, 0, fmt || gl.RGBA, gl.UNSIGNED_BYTE, data || null);
    return t;
  }
  function mkTarget(w, h) {
    var t = { w: w, h: h, tex: mkTex(w, h, gl.NEAREST), fbo: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return t;
  }
  function freeTarget(t) { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); } }
  function into(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); }
  function clearT(t) { into(t); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  function quadDraw() { gl.drawArrays(gl.TRIANGLES, 0, 3); }

  var specTexGL = mkTex(64, 1, gl.LINEAR, new Uint8Array(64), gl.LUMINANCE);
  var waveTexGL = mkTex(256, 1, gl.LINEAR, new Uint8Array(256).fill(128), gl.LUMINANCE);
  var logoTex = mkTex(1, 1, gl.NEAREST, new Uint8Array([0, 0, 0, 255])), logoAspect = 1.54;
  (function () {
    var im = new Image();
    im.onload = function () {
      gl.bindTexture(gl.TEXTURE_2D, logoTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      logoAspect = im.height / im.width;
    };
    im.src = 'logo.png';
  })();

  /* ---------- The pixel grid ----------
     Pixels (a knob) is how many virtual pixels fit across the short side of the screen. Each
     one is a whole number of real pixels, so they stay square and sharp. If frames fall
     behind, the pixels are made one step bigger (and smaller again when there is room). */
  var PIX_ROWS = [64, 90, 120, 144, 180, 216, 270, 360];
  var W = 0, H = 0, PXS = 4, perfPx = 0, RT = null, HN = 1, HCOLS = 1, HROWS = 1;
  function resize() {
    var w = stage.clientWidth || 320, h = stage.clientHeight || 480;
    var dpr = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(8.3e6 / (w * h)));
    var cw = Math.max(64, Math.round(w * dpr)), ch = Math.max(64, Math.round(h * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    var rows = PIX_ROWS[Math.round(KV.pixels)] || 144;
    var px = Math.max(1, Math.round(Math.min(cw, ch) / rows)) + perfPx;
    var nw = Math.ceil(cw / px), nh = Math.ceil(ch / px);
    PXS = px;
    if (nw === W && nh === H && RT) return;
    W = nw; H = nh;
    if (RT) { ['scn', 'pix', 'hist', 'stg', 'snap'].forEach(function (k) { freeTarget(RT[k]); }); ['fb', 'mx', 'tr', 'af'].forEach(function (k) { freeTarget(RT[k][0]); freeTarget(RT[k][1]); }); }
    HCOLS = Math.max(1, Math.min(6, Math.floor(MAXTEX / W))); HROWS = Math.max(1, Math.min(4, Math.floor(MAXTEX / H))); HN = HCOLS * HROWS;
    RT = { scn: mkTarget(W, H), pix: mkTarget(W, H), hist: null, stg: mkTarget(W, H), snap: mkTarget(W, H),
           fb: [mkTarget(W, H), mkTarget(W, H)], mx: [mkTarget(W, H), mkTarget(W, H)], tr: [mkTarget(W, H), mkTarget(W, H)], af: [mkTarget(W, H), mkTarget(W, H)] };
    histHead = 0; SH.snapHas = -1; SH.memOps = SH.mem ? ['all'] : null;
    if (hydraOn) hydraSize();
  }
  var histHead = 0;
  function needHist() { if (!RT.hist) RT.hist = mkTarget(W * HCOLS, H * HROWS); }

  /* ---------- Toggles ---------- */
  function mkToggle(key, btn, prefix, labels, def, onset) {
    var t = { v: def, labels: labels };
    var saved = LS.getItem('pixelsea.' + key);
    if (saved !== null && labels.indexOf(saved) >= 0) t.v = labels.indexOf(saved);
    t.show = function () { if (btn) { $(btn).textContent = prefix + labels[t.v]; } };
    t.set = function (v, save) {
      t.v = ((v % labels.length) + labels.length) % labels.length; t.show();
      if (save !== false) LS.setItem('pixelsea.' + key, labels[t.v]);
      if (onset) onset(t.v);
    };
    if (btn) $(btn).addEventListener('click', function () { t.set(t.v + 1); setStatus(prefix + labels[t.v]); });
    t.show();
    return t;
  }
  var TG = {
    logo: mkToggle('logo', 'logoBtn', 'Logo: ', ['Sky', 'Sun', 'Off'], 0),
    scope: mkToggle('scope', 'scopeBtn', 'Scope: ', ['Off', 'Trace', 'Bars', 'Ring', 'Blocks', 'Mirror'], 0),
    pulse: mkToggle('pulse', 'pulseBtn', 'Pulse: ', ['Kick drum', 'Tempo'], 0),
    shape: mkToggle('shapes', 'shapeBtn', 'Objects: ', ['Glass shapes', 'Orbs', 'Off'], 0),
    ridge: mkToggle('ridges', 'ridgeBtn', 'Ridges: ', ['On', 'Off'], 0),
    auto: mkToggle('auto', 'autoBtn', 'Auto scenes: ', ['On', 'Off'], 0)
  };

  /* ---------- Knobs ----------
     Hardware-style rotary knobs. Drag up or right to turn one up, down or left to turn it
     down (hold Shift for fine moves), or use the mouse wheel or the arrow keys. Double-click
     or double-tap to set it back to where it started. A stepped knob (Scene, Pixels, Type)
     clicks between positions, and a tap moves it on one. Each knob is remembered. */
  var KN = {}, KV = {};
  function pct(v) { return Math.round(v * 100) + '%'; }
  function offPct(v) { return v < 0.005 ? 'Off' : pct(v); }
  function inOut(v) { return v > 0.03 ? 'In ' + pct(v) : v < -0.03 ? 'Out ' + pct(-v) : 'Flat'; }
  var BEND_TYPES = ['Auto', 'Bits', 'Wrap', 'Tear', 'Swap', 'Smear', 'Repeat', 'All'];
  var WARP_TYPES = ['Tunnel', 'Swirl', 'Ripple', 'Pinch', 'Wobble', 'Mirrors'];
  var SLIT_DIRS = ['Down', 'Up', 'Across', 'Center', 'Bright'];
  var TINTS = ['Rainbow', 'Thermal', 'Chrome', 'Neon'];
  var KNOB_SPECS = [
    { id: 'scene', name: 'Scene', min: 0, max: SCENES.length - 1, step: 1, def: 0, labels: SCENES.map(function (c) { return c.name; }),
      set: function (v) { if (v !== sceneIx) { fromBars = barsOn; setScene(v, false); } } },
    { id: 'sens', name: 'Sensitivity', short: 'Sens', min: 0.5, max: 2.5, step: 0.05, def: 1, fmt: pct, set: function (v) { A.sens = v; } },
    { id: 'speed', name: 'Speed', min: 0.25, max: 2, step: 0.05, def: 1, fmt: pct },
    { id: 'pixels', name: 'Pixels', min: 0, max: PIX_ROWS.length - 1, step: 1, def: 3, labels: PIX_ROWS.map(function (r) { return r + 'p'; }), set: function () { if (RT) resize(); } },
    { id: 'dither', name: 'Dither', min: 0, max: 1, step: 0.01, def: 0.25, fmt: offPct },
    { id: 'pal', name: 'Palette', min: 0, max: PALS.length - 1, step: 1, def: 0, labels: PALS.map(function (p) { return p.name; }) },
    { id: 'analog', name: 'Analog TV', short: 'Analog', min: 0, max: 1, step: 0.01, def: 0.5, fmt: offPct },
    { id: 'grid', name: 'LCD grid', short: 'Grid', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'comp', name: 'Composite color', short: 'Composite', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'bend', name: 'Circuit bend', short: 'Bend', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'btype', name: 'Bend type', short: 'Type', min: 0, max: BEND_TYPES.length - 1, step: 1, def: 0, labels: BEND_TYPES },
    { id: 'ir', name: 'Infrared camera', short: 'IR', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'irc', name: 'Infrared color', short: 'IR color', min: 0, max: 1, step: 0.01, def: 0, fmt: function (v) { return v < 0.15 ? 'Green' : v > 0.85 ? 'Pink' : 'Mixed'; } },
    { id: 'mix', name: 'Dirty mixer', short: 'Mixer', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'sync', name: 'Mixer sync', short: 'Sync', min: 0, max: 1, step: 0.01, def: 0.5, fmt: function (v) { return v < 0.02 ? 'Locked' : pct(v); } },
    { id: 'loop', name: 'Mixer loop', short: 'Loop', min: -1, max: 1, step: 0.02, def: 0.3, fmt: inOut },
    { id: 'trails', name: 'Glitch trails', short: 'Trails', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'stutter', name: 'Trail stutter', short: 'Stutter', min: 0, max: 1, step: 0.01, def: 0.35, fmt: function (v) { return v < 0.02 ? 'Smooth' : pct(v); } },
    { id: 'rainbow', name: 'Trail rainbow', short: 'Rainbow', min: 0, max: 1, step: 0.01, def: 0.5, fmt: function (v) { return v < 0.02 ? 'Own colors' : pct(v); } },
    { id: 'after', name: 'Afterimage', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'linger', name: 'Afterimage linger', short: 'Linger', min: 0, max: 1, step: 0.01, def: 0.45, fmt: function (v) { return (0.25 + 2.75 * v * v).toFixed(1) + ' s'; } },
    { id: 'warp', name: 'Warp', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'wtype', name: 'Warp shape', short: 'Shape', min: 0, max: WARP_TYPES.length - 1, step: 1, def: 0, labels: WARP_TYPES },
    { id: 'feed', name: 'Feedback', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'fzoom', name: 'Feedback zoom', short: 'Zoom', min: -1, max: 1, step: 0.02, def: 0.35, fmt: inOut },
    { id: 'fspin', name: 'Feedback spin', short: 'Spin', min: -1, max: 1, step: 0.02, def: 0.15, fmt: function (v) { return v > 0.03 ? 'Left ' + pct(v) : v < -0.03 ? 'Right ' + pct(-v) : 'None'; } },
    { id: 'slit', name: 'Slit scan', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'sdir', name: 'Slit scan direction', short: 'Scan', min: 0, max: SLIT_DIRS.length - 1, step: 1, def: 0, labels: SLIT_DIRS },
    { id: 'sag', name: 'Sag and smear', short: 'Sag', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'tint', name: 'Colorize', min: 0, max: 1, step: 0.01, def: 0, fmt: offPct },
    { id: 'tpal', name: 'Colorize palette', short: 'Colors', min: 0, max: TINTS.length - 1, step: 1, def: 0, labels: TINTS }
  ];
  function kPt(a, r) { var t = a * Math.PI / 180; return (24 + r * Math.sin(t)).toFixed(2) + ' ' + (24 - r * Math.cos(t)).toFixed(2); }
  function kArc(a0, a1, r) { return a1 - a0 < 0.5 ? '' : 'M' + kPt(a0, r) + 'A' + r + ' ' + r + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + kPt(a1, r); }
  function knobText(k, v) { return k.labels ? k.labels[Math.round(v)] : k.fmt ? k.fmt(v) : String(v); }
  function knobShow(id, v) {
    var k = KN[id]; if (!k) return;
    k.v = v; KV[id] = v;
    var a = -135 + 270 * (v - k.min) / (k.max - k.min), txt = knobText(k, v);
    k.views.forEach(function (w) {
      w.ptr.setAttribute('transform', 'rotate(' + a.toFixed(1) + ' 24 24)');
      w.arc.setAttribute('d', kArc(-135, a, 20));
      w.dial.setAttribute('aria-valuenow', String(Math.round(v * 100) / 100));
      w.dial.setAttribute('aria-valuetext', txt);
      w.val.textContent = txt;
      w.dial.title = k.name + ': ' + txt;
    });
  }
  function knobSet(id, v, save) {
    var k = KN[id]; if (!k || typeof v !== 'number' || isNaN(v)) return;
    v = clamp(Math.round((v - k.min) / k.step) * k.step + k.min, k.min, k.max);
    v = Math.round(v * 1000) / 1000;
    if (v === k.v) return;
    if (v > k.min) k.last = v;
    knobShow(id, v);
    if (k.set) k.set(v);
    if (save !== false && id !== 'scene') LS.setItem('pixelsea.knob.' + id, String(v));
  }
  // B, V, T and M: an effect knob all the way down, or back to where it was
  function knobFlip(id) {
    var k = KN[id]; if (!k) return;
    knobSet(id, k.v > k.min ? k.min : (k.last > k.min ? k.last : (k.def > k.min ? k.def : 0.5)));
    setStatus(k.name + ': ' + knobText(k, k.v));
  }
  function knobValues() { var o = {}; KNOB_SPECS.forEach(function (k) { o[k.id] = KN[k.id].v; }); return o; }
  function mountKnob(id, host, mini) {
    var k = KN[id], NS = 'http://www.w3.org/2000/svg';
    var box = document.createElement('div'); box.className = 'knob' + (mini ? ' mini' : '');
    var dial = document.createElement('div'); dial.className = 'kdial'; dial.tabIndex = 0;
    dial.setAttribute('role', 'slider'); dial.setAttribute('aria-label', k.name);
    dial.setAttribute('aria-valuemin', String(k.min)); dial.setAttribute('aria-valuemax', String(k.max));
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('aria-hidden', 'true');
    function el(tag, at) { var e = document.createElementNS(NS, tag); for (var n in at) e.setAttribute(n, at[n]); svg.appendChild(e); return e; }
    el('path', { 'class': 'ktrack', d: kArc(-135, 135, 20) });
    var arc = el('path', { 'class': 'karc', d: '' });
    el('rect', { 'class': 'kcap', x: 12, y: 12, width: 24, height: 24 });
    var ptr = el('line', { 'class': 'kptr', x1: 24, y1: 22, x2: 24, y2: 10 });
    dial.appendChild(svg);
    var nm = document.createElement('div'); nm.className = 'kname'; nm.textContent = k.short || k.name;
    var val = document.createElement('div'); val.className = 'kval';
    box.appendChild(dial); box.appendChild(nm); box.appendChild(val);
    host.appendChild(box);
    k.views.push({ dial: dial, arc: arc, ptr: ptr, val: val });
    var drag = null, lastTap = 0;
    dial.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY, v: k.v, moved: false, acc: 0 };
      try { dial.setPointerCapture(e.pointerId); } catch (er) {}
      e.preventDefault(); dial.focus();
    });
    dial.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var d = (e.clientX - drag.x) - (e.clientY - drag.y);
      if (Math.abs(d) > 4) drag.moved = true;
      if (!drag.moved) return;
      if (k.labels) knobSet(id, drag.v + Math.round(d / 26));
      else knobSet(id, drag.v + d / (e.shiftKey ? 900 : 180) * (k.max - k.min));
    });
    function up() {
      if (!drag) return;
      var moved = drag.moved; drag = null;
      if (moved) return;
      var now = performance.now();
      if (now - lastTap < 320) { knobSet(id, k.def); lastTap = 0; return; }   // double tap: back to where it started
      lastTap = now;
      if (k.labels) knobSet(id, k.v >= k.max ? k.min : k.v + 1);
    }
    dial.addEventListener('pointerup', up);
    dial.addEventListener('pointercancel', function () { drag = null; });
    dial.addEventListener('wheel', function (e) { e.preventDefault(); knobSet(id, k.v + (e.deltaY < 0 ? 1 : -1) * k.step * (k.labels || e.shiftKey ? 1 : 3)); }, { passive: false });
    dial.addEventListener('keydown', function (e) {
      var s = k.step * (k.labels || e.shiftKey ? 1 : 5);
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') knobSet(id, k.v + s);
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') knobSet(id, k.v - s);
      else if (e.key === 'Home') knobSet(id, k.min);
      else if (e.key === 'End') knobSet(id, k.max);
      else if (e.key === 'Enter' || e.key === 'Delete') knobSet(id, k.def);
      else return;
      e.preventDefault(); e.stopPropagation();
    });
    knobShow(id, k.v);
  }
  KNOB_SPECS.forEach(function (k) {
    k.views = []; k.v = k.def; k.last = k.def; KN[k.id] = k; KV[k.id] = k.def;
    var s = k.id === 'scene' ? null : LS.getItem('pixelsea.knob.' + k.id);
    if (s !== null && !isNaN(parseFloat(s))) { k.v = clamp(parseFloat(s), k.min, k.max); KV[k.id] = k.v; if (k.v > k.min) k.last = k.v; }
    if (k.set && k.id !== 'scene' && k.id !== 'pixels') k.set(k.v);
    mountKnob(k.id, $('knobs'), false);
  });
  ['scene', 'pixels', 'pal', 'bend', 'trails', 'feed'].forEach(function (id) { mountKnob(id, $('vKnobs'), true); });

  /* ---------- Effect state, stepped once per frame ---------- */
  var time = 0, camZ = 0, tPrev = 0, frozen = false, framesDrawn = 0, fps = 60, fpsAcc = 0, fpsN = 0;
  var rings = [0, 1, 2, 3].map(function () { return { x: 0, z: 0, age: 99, str: 0 }; }), ringNext = 0;
  var punch = 0, turn = 0, turnT = 0, shapeAmt = 1, heave = 0, glint = 0, glintSeed = 0, ridgeAmt = 1;
  var BND = { sw: [0, 0, 0, 0, 0, 0], seed: 0, t: 0 };
  var MIX = { roll: 0, was: false }, TRL = { t: 0, seed: 0, was: false, step: false }, AFT = { was: false, burn: false, jx: 0, jy: 0 }, SYN = { was: false };
  var ST = { black: 0, white: 0, invert: 0, hold: false };        // the show's picture stages
  var REV = { open: 2, len: 0, line: 0, color: 1, flash: 0 };     // the opening (2 = fully open, not in use)

  function kickNow() { return TG.pulse.v === 0 ? A.kick.hit : A.beatHit; }
  function kickPower() { return TG.pulse.v === 0 ? A.kick.pulse : A.kickStr; }
  function stepState(dt) {
    var i, kick = kickNow(), kstr = kickPower();
    camStep();
    // scene blending
    sceneClock += dt;
    if (blend < 1) {
      blend = Math.min(1, blend + dt / blendDur);
      var k = blend * blend * (3 - 2 * blend);
      for (i = 0; i < P.length; i++) P[i] = Pfrom[i] + (Pto[i] - Pfrom[i]) * k;
      if (blend >= 1) fromBars = false;
    }
    if (TG.auto.v === 0 && !SH.on && !VISIT && !frozen && ((sceneClock > 26 && A.beatHit) || sceneClock > 36)) {
      fromBars = false; setScene((sceneIx + 1) % BARS_IX, false);
    }
    // camera travel
    var motion = calm ? 0.4 : 1;
    camZ += dt * P[41] * KV.speed * motion * (1 + 1.2 * A.bass + (calm ? 0 : 1.6 * A.beat));
    // kick rings on the water
    for (i = 0; i < 4; i++) rings[i].age += dt;
    if (kick) {
      var rg = rings[ringNext]; ringNext = (ringNext + 1) % 4;
      rg.x = camX(); rg.z = camZ + 15; rg.age = 0; rg.str = kstr;
      turnT += 0.6;
      if (!calm) punch = Math.max(punch, kstr * (0.5 + 0.5 * A.band4[0]));
      if (KV.after > 0.003) { AFT.burn = true; AFT.jx = (Math.random() - 0.5) * 6 / W; AFT.jy = (Math.random() - 0.5) * 4 / H; }
      if (KV.stutter > 0.02) TRL.step = true;
    }
    punch *= Math.exp(-dt * 9);
    turn += (turnT - turn) * Math.min(1, dt * 10);
    var wantShape = SH.on ? 1 : TG.shape.v === 2 ? 0 : 1;
    shapeAmt += (wantShape - shapeAmt) * Math.min(1, dt * 3);
    ridgeAmt += (((SH.on ? SH.ridges : TG.ridge.v === 0) ? 1 : 0) - ridgeAmt) * Math.min(1, dt * 4);
    if (!SH.on) glint *= Math.exp(-dt * 6);
    heave *= Math.exp(-dt * 5);
    // circuit bend: the music works the switches
    if (KV.bend > 0.003) {
      BND.t -= dt;
      var hit = A.snare.hit || kick || (A.hat.hit && Math.random() < 0.3);
      if (hit || BND.t < -1.2) {
        var ty = Math.round(KV.btype);
        BND.seed = Math.random() * 100; BND.t = 0.08 + Math.random() * 0.5 * (0.4 + KV.bend);
        for (i = 0; i < 6; i++) BND.sw[i] = ty === 0 ? (Math.random() < 0.22 + 0.25 * KV.bend ? 1 : 0) : ty === 7 ? 1 : (i === ty - 1 ? 1 : 0);
      }
    }
    // dirty mixer: the loop rolls when it is out of sync
    if (KV.mix > 0.003) {
      var dirt = KV.sync;
      if (dirt < 0.02) MIX.roll += (Math.round(MIX.roll) - MIX.roll) * Math.min(1, dt * 4);
      else MIX.roll += dt * dirt * (0.10 + 0.45 * dirt) * (1 + A.bass);
    }
    // glitch trails: stutter holds the echo buffer between steps (every kick takes a step)
    if (KV.trails > 0.003) {
      TRL.t -= dt;
      if (KV.stutter <= 0.02) TRL.step = true;
      else if (TRL.t <= 0) { TRL.step = true; }
      if (TRL.step) { TRL.t = KV.stutter * 0.22; TRL.seed = Math.random() * 50; }
    }
  }
  // The camera: x, height, roll, yaw, pitch, focal length, the picture's shape, whether the C
  // stands in the world, its height and its distance ahead. On its own it glides; the Lost
  // show holds composed shots (and leaves only a little of the glide in them).
  var CU = [0, 1.9, 0, 0, 0.03, 1.45, 1.78, 0, 4.9, 21];
  function camStep() {
    var motion = calm ? 0.4 : 1, cm = SH.on ? SH.cam : null, dr = cm ? cm.drift : 1, aspect = W / H;
    CU[0] = 1.4 * Math.sin(time * 0.13 * motion) * dr + (cm ? cm.x : 0);
    CU[1] = (cm ? cm.y : 1.9) + (0.5 * Math.sin(time * 0.21) + 0.25 * A.bass) * dr;
    CU[2] = 0.04 * Math.sin(time * 0.1) * motion * dr + (cm ? cm.roll : 0);
    CU[3] = (0.18 * Math.sin(time * 0.11) + 0.05 * Math.sin(time * 0.37)) * dr + (cm ? cm.yaw : 0);
    CU[4] = (cm ? cm.pitch : 0.03) + 0.05 * Math.sin(time * 0.17) * dr;
    CU[5] = (aspect < 1 ? 1.05 : 1.45) * (cm ? cm.focal : 1) * (1 - (calm || SH.on ? 0 : 0.045 * A.beat));
    CU[6] = aspect; CU[7] = SH.on && SH.cw > 0 ? 1 : 0; CU[8] = cm ? cm.cY : 4.9; CU[9] = cm ? cm.cDist : 21;
  }
  function camX() { return CU[0]; }

  /* ---------- Drawing one frame ---------- */
  var PR = {};
  function drawScene() {
    if (barsOn) {
      use(PR.bars); into(RT.scn);
      u2('uRes', W, H); u1('uLive', A.isLive ? 1 : 0);
      u4('uL0', A.energy, A.kick.env, A.hat.env, A.band4[2]);
      u4('uL1', A.band4[0], A.snare.env, A.treb, A.band4[1]);
      u4('uL2', A.beatEnv, A.level, 0, 0);
      utex('uWave', 1, waveTexGL);
      quadDraw();
      return;
    }
    use(PR.scene); into(RT.scn);
    var sh = SH.on, hero = sh ? SH.hero : null;
    u2('uRes', W, H); u1('uTime', time); u1('uCamZ', camZ); u1('uFocal', CU[5]);
    gl.uniform3f(loc('uCam'), CU[0], CU[1], CU[2]);
    u2('uLook', CU[3], CU[4]);
    u4('uHero', hero ? hero.x : 0, hero ? hero.y : 0, hero ? hero.z : 0, hero ? hero.r : 0);
    u4('uHero2', hero ? hero.kind || 0 : 0, hero && hero.thru ? 1 : 0, 0, 0);
    u4('uCW', sh ? SH.cw : 0, CU[8], CU[9], sh ? SH.cScale : 1);
    u4('uBell', sh ? SH.cglow : 0, 0, 0, 0);
    u4('uD', P[42], P[43], P[44], P[45]);
    u4('uAudio', A.bass, A.mid, A.treb, calm ? A.beat * 0.4 : A.beat);
    u4('uDrum', A.kick.env, A.snare.env, A.hat.env, A.energy);
    u3('uSkyTop', P, 0); u3('uSkyHor', P, 3); u3('uSunCol', P, 6);
    var az = P[9], el = P[10];
    gl.uniform3f(loc('uSun'), Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    u3('uTerA', P, 11); u3('uTerB', P, 14); u3('uWater', P, 17); u3('uPilCol', P, 20); u3('uSphTint', P, 23); u3('uAur', P, 26);
    u4('uA', P[29] * (sh ? SH.heave : 1 + 0.35 * heave), P[30], P[31], P[32]);   // in the Lost show the bass lifts the land
    u4('uB', P[33], P[34] * (sh ? SH.objK : 1), P[35], P[36]);
    u4('uC', P[37], P[38], P[39], P[40]);
    var rv = ringBuf;
    for (var i = 0; i < 4; i++) {
      var rg = rings[i];
      rv[i * 4] = rg.x; rv[i * 4 + 1] = rg.z; rv[i * 4 + 2] = 1 + rg.age * 24; rv[i * 4 + 3] = rg.age > 3 ? 0 : rg.str * Math.exp(-rg.age * 1.5);
    }
    gl.uniform4fv(loc('uRing[0]'), rv);
    u4('uObj', (sh ? SH.shapes : TG.shape.v === 0) ? 1 : 0, punch, turn, shapeAmt);
    u4('uLogoP', sh ? (SH.logo === 'pixel-sky' ? 1 : 0) : TG.logo.v === 0 ? 1 : TG.logo.v === 1 ? 2 : 0, logoAspect, 0.012 + 0.05 * A.beatEnv + 0.03 * A.snare.env, 0.5 * A.beatEnv + glint);
    u4('uScope', sh ? SH.scopeLook : TG.scope.v, 0.9, sh && SH.scopeHue != null ? ((SH.scopeHue % 1) + 1) % 1 : -1, 0);
    u4('uScope2', sh ? SH.sGain : 1, sh ? SH.pS[2] : 0, sh ? SH.pS[0] : 0, sh ? SH.pS[1] : 0);
    var cq = sh && SH.cMask > 0.005 ? showCScreen() : [0.5, 0.5, 0, 0];
    u4('uScope3', cq[0], cq[1], cq[2], cq[3] * (sh ? SH.cMask : 0));
    u4('uFx', ridgeAmt, glint, glintSeed, 0);
    utex('uSpec', 0, specTexGL); utex('uWave', 1, waveTexGL); utex('uLogo', 2, logoTex);
    quadDraw();
  }
  var ringBuf = new Float32Array(16);
  function draw(dt) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, specTexGL);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 1, gl.LUMINANCE, gl.UNSIGNED_BYTE, A.specTex);
    gl.bindTexture(gl.TEXTURE_2D, waveTexGL);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.LUMINANCE, gl.UNSIGNED_BYTE, A.waveTex);

    drawScene();
    var src = RT.scn, t;

    // slit scan keeps the last frames side by side in one image
    var slit = KV.slit > 0.003;
    if (slit) {
      needHist();
      histHead = (histHead + 1) % HN;
      use(PR.copy);
      gl.bindFramebuffer(gl.FRAMEBUFFER, RT.hist.fbo);
      var hx = (histHead % HCOLS) * W, hy = Math.floor(histHead / HCOLS) * H;
      gl.viewport(hx, hy, W, H);
      u2('uRes', W, H); u2('uOff', hx, hy); utex('uSrc', 0, src.tex);
      quadDraw();
    }
    // video synth stage
    var synOn = slit || KV.warp > 0.003 || KV.feed > 0.003 || KV.sag > 0.003;
    if (synOn) {
      if (!SYN.was) { clearT(RT.fb[0]); clearT(RT.fb[1]); }
      t = RT.fb[1]; use(PR.synth); into(t);
      u2('uRes', W, H); u2('uGrid', HCOLS, HROWS);
      u4('uWarp', KV.warp, KV.wtype, time, calm ? 0 : A.beatEnv);
      u4('uFbk', KV.feed, KV.fzoom * (1 + 0.6 * A.beatEnv), KV.fspin, 0.05 + 0.25 * A.treb);
      u4('uSlit', KV.slit, KV.sdir, histHead, HN);
      u2('uSag', KV.sag * (0.6 + 0.8 * A.bass), time);
      utex('uSrc', 0, src.tex); utex('uFb', 1, RT.fb[0].tex); utex('uHist', 2, slit ? RT.hist.tex : src.tex);
      quadDraw();
      RT.fb[1] = RT.fb[0]; RT.fb[0] = t; src = t;
    }
    SYN.was = synOn;
    // dirty mixer
    var mixOn = KV.mix > 0.003;
    if (mixOn) {
      if (!MIX.was) { clearT(RT.mx[0]); clearT(RT.mx[1]); }
      t = RT.mx[1]; use(PR.mixer); into(t);
      u2('uRes', W, H);
      u4('uMix', KV.mix, KV.sync, KV.loop * (1 + 0.5 * A.beatEnv), time);
      u2('uRoll', MIX.roll % 1, KV.sync * 0.11);
      utex('uSrc', 0, src.tex); utex('uLoop', 1, RT.mx[0].tex);
      quadDraw();
      RT.mx[1] = RT.mx[0]; RT.mx[0] = t; src = t;
    }
    MIX.was = mixOn;
    // glitch trails
    var trOn = KV.trails > 0.003;
    if (trOn) {
      if (!TRL.was) { clearT(RT.tr[0]); clearT(RT.tr[1]); }
      if (TRL.step) {
        t = RT.tr[1]; use(PR.trail); into(t);
        u2('uRes', W, H);
        u4('uTr', KV.trails, KV.rainbow * 1.1, TRL.seed, Math.round(5 + KV.trails * 19));
        utex('uSrc', 0, src.tex); utex('uPrev', 1, RT.tr[0].tex);
        quadDraw();
        RT.tr[1] = RT.tr[0]; RT.tr[0] = t; TRL.step = false;
      }
    }
    TRL.was = trOn;
    // afterimage
    var afOn = KV.after > 0.003;
    if (afOn) {
      if (!AFT.was) { clearT(RT.af[0]); clearT(RT.af[1]); }
      var life = 0.25 + 2.75 * KV.linger * KV.linger;
      t = RT.af[1]; use(PR.after); into(t);
      u2('uRes', W, H); u2('uJump', AFT.jx, AFT.jy);
      u4('uAf', 1 - Math.exp(-dt / life), AFT.burn ? 1 : 0, Math.max(dt / life, 1.5 / 255), 0);
      utex('uSrc', 0, src.tex); utex('uPrev', 1, RT.af[0].tex);
      quadDraw();
      RT.af[1] = RT.af[0]; RT.af[0] = t; AFT.burn = false;
    }
    AFT.was = afOn;

    // the pixel pass: palette, dither, bend, infrared, the show's stages
    buildPalette();
    use(PR.pixel); into(RT.pix);
    u2('uRes', W, H); u1('uTime', time);
    gl.uniform3fv(loc('uPal[0]'), palA); gl.uniform3fv(loc('uPalO[0]'), palO); gl.uniform3fv(loc('uPalB[0]'), palB);
    // (in the Lost show the dither is lighter: its stages pull the colours apart, and every dither dot would fringe)
    u4('uQ', KV.dither * (SH.on ? 0.14 : 0.36), palN, 2, REV.color);
    var pi = Math.round(KV.pal);
    u4('uQ2', pi === 5 ? 16 : 0, pi === 0 || pi === 5 ? 1 : 1.7, 0, 0);   // a fixed palette gets more contrast, so it uses all its colors
    var bl = KV.bend, bg = bl > 0.003 && (BND.t > 0 || bl > 0.85) ? 1 : 0, sw = BND.sw;
    u4('uBend', sw[0] * bg, sw[1] * bg, sw[2] * bg, sw[3] * bg);
    u4('uBend2', sw[4] * bg, sw[5] * bg, BND.seed, bl * bg);
    u4('uIr', KV.ir, KV.irc, 0, 0);
    u4('uMixIn', trOn ? KV.trails : 0, afOn ? KV.after : 0, 0, 0);
    u4('uRev', REV.open, REV.len, REV.line, REV.flash);
    u4('uStage', ST.black, ST.white, ST.invert, 0);
    utex('uSrc', 0, src.tex); utex('uTrail', 1, RT.tr[0].tex); utex('uAfter', 2, RT.af[0].tex); utex('uWave', 3, waveTexGL);
    quadDraw();

    // the Lost show's picture stages, and the frame it keeps for later
    var fin = RT.pix;
    if (SH.on) {
      use(PR.stage); into(RT.stg);
      u2('uRes', W, H);
      for (var si = 0; si < 15; si++) { var sk = 'ABCDEFGHIJKLMNO'.charAt(si); gl.uniform4fv(loc('uSh' + sk), SH['p' + sk]); }
      gl.uniform4fv(loc('uMemP'), SH.memP); gl.uniform4fv(loc('uMemQ'), SH.memQ); gl.uniform3fv(loc('uMem[0]'), SH.memU);
      utex('uImg', 0, RT.pix.tex); utex('uSnap', 1, RT.snap.tex);
      quadDraw();
      fin = RT.stg;
      showKeep();
    }

    // out to the screen
    use(PR.out); into(null);
    u2('uRes', canvas.width, canvas.height); u2('uPRes', W, H); u1('uPx', PXS);
    u4('uTv', KV.analog, time, KV.grid, KV.comp);
    u4('uTv2', (time * 0.07) % 1, 0, 0, 0);
    utex('uPix', 0, fin.tex);
    quadDraw();
    framesDrawn++;
  }

  /* ---------- Frame loop ---------- */
  var skipFrame = false, slowN = 0, fastN = 0, meterTick = 0, perfWas = 0, perfStuck = false;
  var meterBars = $('meter').children;
  document.addEventListener('visibilitychange', function () { skipFrame = true; });
  function frame(now) {
    requestAnimationFrame(frame);
    var raw = tPrev ? (now - tPrev) / 1000 : 0.016;
    tPrev = now;
    var dt = raw;
    if (dt > 0.25 || skipFrame) { dt = 0.016; skipFrame = false; }
    else {
      fpsAcc += raw; fpsN++;
      if (fpsN >= 40) {
        var avg = fpsAcc / fpsN; fps = 1 / avg; fpsAcc = 0; fpsN = 0;
        // frames falling behind: bigger pixels; plenty of room: back to the size asked for
        // (if bigger pixels did not help, the display itself is the limit, as on a phone saving
        // power at 30 frames a second: the step is taken back and not tried again)
        if (NOPERF) { slowN = 0; }
        else if (perfWas) { if (avg > perfWas * 0.88) { perfPx--; perfStuck = true; resize(); } perfWas = 0; slowN = 0; }
        else if (avg > 1 / 38) { fastN = 0; if (++slowN >= 2 && perfPx < 4 && !perfStuck) { perfWas = avg; perfPx++; slowN = 0; resize(); } }
        else if (avg < 1 / 55) { slowN = 0; if (++fastN >= 8 && perfPx > 0) { perfPx--; fastN = 0; resize(); } }
        else { slowN = 0; fastN = 0; }
      }
    }
    if (frozen) dt = 0;
    time += dt;
    var T = now / 1000;
    A.analyse(dt, time, T);
    showStep(dt, T);
    stepState(dt);
    if (!(SH.on && SH.hold)) draw(dt);         // (the show can repeat a frame: nothing new is drawn)
    if (hydraOn) hydraFrame(raw);
    if (++meterTick % 3 === 0) {
      for (var i = 0; i < 4; i++) meterBars[i].style.setProperty('--v', A.band4[i].toFixed(2));
      updateTransport(false);
      if (infoOn && meterTick % 15 === 0) infoDraw();
    }
  }

  /* ---------- The opening: the song reveals the picture ----------
     Driven by the song's own clock, so it stays in step whatever the loading did. A line of
     light that is the song's waveform, a window that opens out from it as the intro builds,
     color seeping into the two-color picture, and everything bursting open on the drop. At
     the end it closes back down to the line. */
  function revealStep(ct, S, rt) {
    var lineLen = rt < 0 ? 0 : 1 - Math.pow(1 - Math.min(1, rt / 1.8), 3);
    var prog = clamp((ct - 2.5) / (S.drop - 2.5), 0, 1);
    var open = 0.3 * Math.pow(prog, 1.3) + (0.1 * A.beatEnv + 0.03 * A.energy) * prog;
    var color = 0.1 + 0.35 * prog, line = rt < 0 ? 0 : 1, flash = 0;
    if (ct >= S.drop) {                               // the drop: the window bursts open
      var d = ct - S.drop, e = 1 - Math.pow(1 - Math.min(1, d / 1.1), 3);
      open = 0.3 + (1.8 - 0.3) * e;
      flash = d < 4 ? 0.85 * Math.exp(-d * 2.4) : 0;
      color = Math.min(1, 0.5 + d * 1.6);
      line = Math.exp(-d * 1.3);
    }
    if (S.close && ct >= S.close) {                   // the outro: it closes back to the line, then black
      var c = sm(S.close, S.end - 1.2, ct);
      open = 1.8 * Math.pow(1 - c, 2.2);
      color = 1 - 0.55 * c;
      line = Math.max(line, sm(0.55, 0.9, c)) * (1 - sm(S.end - 1.0, S.end, ct));
      if (open < 1.5) lineLen = 1;
    }
    REV.open = open; REV.len = lineLen; REV.line = line; REV.color = color; REV.flash = calm ? flash * 0.3 : flash;
  }
  function revealOff() { REV.open = 2; REV.len = 0; REV.line = 0; REV.color = 1; REV.flash = 0; }

  /* ---------- Lost show ----------
     The Mirrorsea visualizer's Lost show, played here. show.js holds that show's plan, copied
     as it stands: for any moment of the song it says which scene, camera shot, logo, objects,
     scope, Hydra preset, effect levels and picture stages the show wants. This is the part
     that plays it on the pixel grid, the same way the 3D visualizer's own showStep does:
       scenes and show palettes   the 3D scenes' dials, drawn by this landscape (its cities too)
       camera shots, the C, the close glass object   the same numbers, in this world
       effect knobs               the same knobs here (warp, feedback, mixer, trails and the rest)
       changes of colour          made to the 16 colours of the palette, so pixels stay on it
       picture stages             the STAGE pass: whole pixels slipping, tearing, collapsing
       Hydra presets              the same code, drawn on the pixel grid
     The song was measured ahead of time for the Mirrorsea show (band loudness twenty times a
     second, each bell, hat and off-beat bass hit); the same file is read here. Nothing is
     saved: when the show stops every control goes back to where it was. */
  var SW = window.PXShow, LOSTSONG = SW.song, SH = SW.SH;
  (function () {
    var init = { on: false, want: LS.getItem('pixelsea.lostShow') !== 'off', loading: false, ctLast: -1, ctAt: 0, tPrev: -1, t: 0, sec: -1,
      hold: false, slot: -1, offHit: false, sceneCur: -1, bars: false, hydKey: '', hydUser: false,
      cam: null, hero: null, objK: 1, heave: 1, cglow: 0, cw: 0, cScale: 1, logo: 'off', shapes: true, ridges: true, scopeLook: 0, scopeHue: null,
      sGain: 1, cMask: 0, cRay: 0, cClear: 0, rayHero: null, bellSeed: 0, bellIx: 0, hatE: 0, hatIx: 0, ripSeed: 1,
      snapNow: false, snapHas: -1, snapWant: -1, mem: null, memOps: null, memU: new Float32Array(30), memP: [0, 0, 0, 0], memQ: [0.5, 0.5, 0, 0], pS: [0, 0, 0, 0] };
    for (var k in init) SH[k] = init[k];
    'ABCDEFGHIJKLMNO'.split('').forEach(function (c) { SH['p' + c] = [0, 0, 0, 0]; });
  })();
  var fe = SW.fe, hsh = SW.hsh;
  function showLoad() {
    if (SH.loading || SH.data) return;
    SH.loading = true;
    // (without the measurements the show still runs: its bells, hats and off-beat hits are just silent)
    function bare() { var z = new Uint8Array(2), env = {}; ['kick', 'body', 'growl', 'bell', 'air'].forEach(function (k) { env[k] = z; }); SH.data = { rate: 20, env: env, off: [], bells: [], hats: [], bare: true }; }
    if (!window.fetch) { bare(); return; }
    fetch('../visualizer/media/lost.show.json').then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (d) {
      var env = {};
      function dec(b) { var bin = atob(b), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
      for (var k in d.env) env[k] = dec(d.env[k]);
      SH.data = { rate: d.rate, env: env, off: d.offbeat || [], bells: d.bells || [], hats: d.hats || [] };
    }).catch(bare);
  }
  function showScene(i, secs) {                       // secs = 0 cuts, otherwise the scenes blend over that long
    if (SH.sceneCur === i) return;
    SH.sceneCur = i;
    Pfrom = P.slice(); Pto = (typeof i === 'string' ? SW.SPAL[i] : SW.SCENES[i]).slice();   // a show palette, or one of the 3D scenes
    if (secs > 0) { blend = 0; blendDur = secs; } else { P = Pto.slice(); blend = 1; }
  }
  function showHydra(h) {                             // null, or [preset number, where]. Here Hydra draws on the screen only
    if (h && h[1] === 'objects') h = null;            // (on the objects, their own faces flash with the spectrum instead)
    var key = h ? String(h[0]) : '';
    if (key === SH.hydKey || !hydra) return;
    SH.hydKey = key;
    if (h) { try { hydra.eval(SW.HYDRA[h[0]][1]); } catch (e) { h = null; } }
    hydraOn = !!h;
    hydraCv.classList.toggle('on', hydraOn);
  }
  function showBegin() {
    SH.on = true;
    SH.tPrev = -1; SH.sec = -1; SH.sceneCur = -1; SH.cam = null; SH.heave = 1; SH.scopeHue = null;
    SH.bellE = 0; SH.bellIx = 0; SH.burstE = 0; SH.hatE = 0; SH.hatIx = 0; SH.snapHas = -1; SH.mem = null; SH.memOps = null; SH.memP[0] = 0;
    SH.hydUser = hydraOn; SH.hydKey = hydraOn ? 'user' : '';
    loadHydra(function () {});
    document.body.classList.add('showing');
  }
  function showEnd() {
    window.sv = null; window.sz = 0;
    SH.on = false; SH.hold = false; SH.bars = false; SH.cam = null; SH.hero = null; SH.heave = 1; SH.memP[0] = 0;
    for (var id in KN) KV[id] = KN[id].v;             // every effect back to its knob
    gradeReset();
    barsOn = !!SCENES[sceneIx].bars; fromBars = false;
    Pfrom = P.slice(); Pto = flat(SCENES[sceneIx]); blend = 0; blendDur = 3;
    if (hydra) { if (SH.hydUser) hydraRun($('hydraCode').value); else if (hydraOn) hydraStop(); }
    if (!VISIT || !V.started || V.done) revealOff();
    document.body.classList.remove('showing');
  }
  var SLIT_MAP = [2, 1, 3, 4];                        // the 3D visualizer's Across, Up, Out, Bright
  var LOOK_MAP = [1, 5, 5, 3, 1, 4, 2, 2, 4, 4, 1, 3];   // its scope looks, as the nearest of the looks here
  function showStep(dt, T) {
    var act = SH.want && A.isLost() && (!VISIT || V.started);
    if (act && !SH.data) { showLoad(); act = !!SH.data; }
    if (act !== SH.on) { if (act) showBegin(); else showEnd(); }
    if (VISIT) visitStep(T);
    if (!SH.on) { if (REV.flash > 0 && !VISIT) REV.flash = 0; return; }
    // the song's clock, smoothed between its updates, less the time the sound takes to come out
    var el = A.audioEl, ct = el.currentTime, now = T * 1000, s = SH, k2;
    if (ct !== s.ctLast) { s.ctLast = ct; s.ctAt = now; }
    var lat = A.ctx ? (A.ctx.outputLatency || A.ctx.baseLatency || 0) : 0;
    var t = ct + (el.paused ? 0 : Math.min(0.1, (now - s.ctAt) / 1000)) - lat;
    var t0 = s.tPrev, jump = t0 < 0 || t < t0 - 0.05 || t > t0 + 0.6;
    s.tPrev = t; s.t = t;
    var g = fe('growl', t), ai = fe('air', t);        // the bass growl and the air (hats, risers), 0 to 1
    var q = SW.plan(t, g, ai, s);
    if (s.dbg) for (k2 in s.dbg) q[k2] = s.dbg[k2];   // for testing: hold any part of the plan
    s.sec = q.sec;
    if (q.rev) revealStep(t, LOSTSONG, VISIT ? V.lineT(T) : t); else revealOff();
    // ---- work the visualizer's own controls ----
    var first = s.sceneCur === -1 || jump;            // a start or a seek cuts straight there
    showScene(q.scene, first ? 0 : q.cut);
    s.bars = !!q.bars; barsOn = s.bars;
    s.logo = q.logo; s.cw = q.logo === 'glass3d' || q.logo === 'prismatic' ? 1 : q.logo === 'orb' ? 2 : 0;
    s.shapes = !!q.shapes; s.ridges = !!q.ridges;
    s.scopeLook = q.scope === 'off' ? 0 : (LOOK_MAP[q.look] || 1);
    showHydra(q.hyd);
    KV.analog = 0.55 * q.analog; KV.speed = q.speed;
    // the off-beat bass hits work the damage (the straight kick still drives the rings and objects)
    s.offHit = !jump && SW.anyIn(s.data.off, t0, t);
    s.burstE = s.offHit ? 1 : s.burstE * Math.exp(-dt * 9);
    KV.bend = calm ? 0 : Math.min(1, q.bend + (q.burst || 0) * s.burstE); KV.btype = q.btype < 6 ? q.btype + 1 : 0; KV.ir = q.ir; KV.irc = q.irc;
    KV.mix = q.mix; KV.sync = q.dirt; KV.loop = q.loop;
    KV.trails = q.trails; KV.stutter = q.stut; KV.rainbow = q.hue; KV.after = q.after; KV.linger = q.linger;
    KV.warp = calm ? 0 : q.warp; KV.wtype = q.wtype; KV.feed = q.feed; KV.fzoom = q.fzoom; KV.fspin = q.fspin; KV.slit = q.slit; KV.sdir = SLIT_MAP[q.sdir] || 0;
    KV.sag = q.sag; KV.comp = q.comp;
    // the bells: each one is a glint on the glass, in a new place
    var bl = s.data.bells, hit = 0;
    if (jump) { s.bellIx = 0; while (s.bellIx < bl.length && bl[s.bellIx][0] <= t) s.bellIx++; }
    while (s.bellIx < bl.length && bl[s.bellIx][0] <= t) { hit = Math.max(hit, 0.4 + 0.6 * bl[s.bellIx][1]); s.bellIx++; }
    if (hit > 0) { s.bellE = Math.max(s.bellE, hit); s.bellSeed += 1; }
    s.bellE *= Math.exp(-dt * 4.5);
    // the hats: each one a short flick (the plan decides what it moves)
    var hl = s.data.hats, hh = 0;
    if (jump) { s.hatIx = 0; while (s.hatIx < hl.length && hl[s.hatIx][0] <= t) s.hatIx++; }
    while (s.hatIx < hl.length && hl[s.hatIx][0] <= t) { hh = Math.max(hh, hl[s.hatIx][1]); s.hatIx++; }
    s.hatE = Math.max(s.hatE * Math.exp(-dt * 11), hh);
    if (hh > 0 && q.hatGlint) { s.bellE = Math.max(s.bellE, q.hatGlint * hh); s.bellSeed += 1; }
    glint = Math.min(0.9, 0.35 * (q.bell || 0) * s.bellE); glintSeed = s.bellSeed;
    // the camera: a new shot cuts, or eases over camT seconds
    if (!q.cam) s.cam = null;
    else if (!s.cam || first || !(q.camT > 0)) s.cam = q.cam;
    else { var ck = 1 - Math.exp(-dt * 3 / q.camT), c2 = {}; for (k2 in q.cam) c2[k2] = s.cam[k2] + (q.cam[k2] - s.cam[k2]) * ck; s.cam = c2; }
    s.cglow = q.cglow || 0;
    s.cRay = (q.rays || 0) + (q.bellRays || 0) * s.bellE; s.cClear = q.cclear || 0; s.rayHero = q.raysAt === 'hero' && q.hero ? q.hero : null;
    s.hero = q.hero || null;
    s.objK = first ? (q.objs == null ? 1 : q.objs) : s.objK + ((q.objs == null ? 1 : q.objs) - s.objK) * Math.min(1, dt * 1.6);
    window.sz = q.hz || 0; window.sv = q.hv || null;  // for the show's own Hydra code
    if (q.hv && q.hv.edge) { window.sv = {}; for (k2 in q.hv) window.sv[k2] = q.hv[k2]; window.sv.edge = q.hv.edge * 0.2; }   // (on pixel art every pixel has an edge: far less of the edge light)
    s.heave = q.heave || 1; s.scopeHue = q.scopeHue == null ? null : q.scopeHue;
    s.pS = q.scope === 'full' ? [1, -0.2, q.sthick || 0, 0] : q.cover ? [q.cover[0], q.cover[1], q.sthick || 0, 0] : [0, 0, q.sthick || 0, 0];
    s.sGain = q.sgain || 1; s.cMask = q.cmask || 0; s.cScale = q.cscale || 1;
    // changes of colour go to the palette
    var hb = calm ? 0 : s.burstE;
    GR.colz = q.colz; GR.pal = q.pal; GR.desat = q.desat; GR.tint = q.tint; GR.bright = q.bright;
    GR.cyc = q.cyc || 0; GR.sol = Math.min(1, (q.sol || 0) + (q.hitSol || 0) * hb); GR.flip = Math.min(1, (q.flip || 0) + (q.hitFlip || 0) * hb);
    GR.inv = Math.min(1, (q.inv || 0) + (hb > 0.5 ? q.hitInv || 0 : 0)); GR.sat = q.sat || 0; GR.con = q.con || 0; GR.blk = q.blk || 0; GR.mfade = q.mfade;
    // the last finished frame before a cut, for what follows to be burned over or rolled in behind
    if (q.snap != null && t < q.snap) { s.snapWant = q.snap; s.snapNow = true; }
    var has = q.snap != null && s.snapHas === q.snap && t >= q.snap && !calm;
    if (s.offHit) s.ripSeed = (s.ripSeed + 1.618) % 97;   // each off-beat hit tears a different three strips
    // the picture stages (the same numbers the 3D show hands its own last pass)
    var cs = s.cRay > 0.005 || s.cClear > 0.005 ? showCScreen() : [0.5, 0.5, 0, 0], cx = cs[0], cy = cs[1], cr = cs[2], vis = cs[3];
    if (s.rayHero && s.cRay > 0.005) {                // the rays come out of the close glass object instead
      var hp = showProject(s.rayHero.x - CU[0], s.rayHero.y - CU[1], s.rayHero.z);
      if (hp) { cx = hp[0]; cy = hp[1]; cr = s.rayHero.r * hp[2]; vis = 1; } else vis = 0;
    }
    s.pA = [q.blur * 4 + q.pix * 0.35, 0, 0, q.chroma + (calm ? 0 : (q.hatChroma || 0) * s.hatE)];
    s.pB = [q.snow, 0, q.tunnel, q.flash]; s.pC = [0, 0, 0, q.scan]; s.pD = [time, q.vshift, 0, 0];
    s.pE = [0, 0, q.bleed || 0, calm ? 0 : (q.track || 0)];
    s.pF = [q.intf || 0, 0, q.drift || 0, 0];
    s.pG = [0, q.glow || 0, 0, q.smear || 0];
    s.pH = [q.xband || 0, calm ? 0 : (q.wow || 0), calm ? 0 : (q.brk || 0), vis * s.cRay];
    s.pI = q.zone ? [q.zone[0], q.zone[1], q.zone[2] || 0.04, 1] : [0, 0, 0, 0];
    s.pJ = [cx, cy, cr, vis * s.cClear];
    s.pK = [has ? (q.burn || 0) : 0, has && q.wipe ? 1 : 0, q.burnHue || 0, q.burnHard ? 1 : 0];
    s.pL = [calm ? 0 : Math.min(1.5, (q.rip || 0) + (q.hitRip || 0) * hb), q.ripSeed != null ? q.ripSeed : s.ripSeed, 0, calm ? 0 : (q.hskew || 0)];
    s.pM = [q.split || 0, q.splitA || 0, calm ? 0 : (q.collapse || 0), q.echo || 0];
    s.pN = [q.echoN || 0, q.echoD || 0.05, has && q.under === 1 ? 1 : 0, has && q.under === 2 ? 1 : 0];
    s.pO = [q.wide ? 1 : 0, calm ? 0 : (q.sparks || 0), q.glint || 0, calm ? 0 : (q.squeeze || 0)];
    showMem(q.mem, q.hero, t, dt, jump);
    if (s.memP[0] > 0 && q.under === 2) s.pN[3] = 1;   // (what tears shows a kept moment too)
    if (jump) s.snapHas = -1;
    // frames repeated at a sixteenth note: draw only the first frame of each slot
    var hold = q.hold;
    if (q.repeat > 0) { var sl = Math.floor(t / q.repeat); hold = sl === s.slot; s.slot = sl; } else s.slot = -1;
    s.hold = !!hold && framesDrawn > 0;
  }
  /* The tape recorded over itself. The screen is ten bands of uneven height. A band can stop
     showing the picture and show instead what was there at some earlier moment (the kept frame,
     which is recorded a band at a time); each off-beat bass hit makes more of them stick, knocks
     the stuck ones sideways, and sometimes records a stuck band over again, slip and all. They
     let go after a while, each at its own speed. The plan says how hard all of this goes. */
  var MEMTOP = [0.07, 0.15, 0.24, 0.31, 0.43, 0.5, 0.61, 0.72, 0.84, 1.0];
  function showMem(m, hero, t, dt, jump) {
    var s = SH, i, b, n, k, need, got = 0;
    if (!m || calm) { s.mem = null; s.memOps = null; s.memP[0] = 0; return; }
    if (!s.mem || jump) {
      s.mem = { b: [], seed: 7 };
      for (i = 0; i < 10; i++) s.mem.b.push({ a: 0, rest: 0, kick: 0, until: 0, rec: 0, fade: 0.1 });
      s.memOps = ['all'];                             // begin with the whole of this frame
    }
    var M = s.mem, ops = s.memOps || (s.memOps = []);
    function rnd() { M.seed = (M.seed * 1.618 + 0.731) % 97; return hsh(M.seed); }
    function stick(b, i, hold) { b.rec = 1; ops.push(i); b.until = t + hold; b.rest = (rnd() - 0.5) * (m.slip || 0); b.kick = 0; b.fade = 0.04 + 0.5 * rnd() * rnd(); }
    for (i = 0; i < 10; i++) { b = M.b[i]; if (b.rec) { b.rec = 0; b.a = 1; } if (b.a > 0.5) got++; }   // (what was asked for last frame is on the tape now)
    if (s.offHit || m.hit) {
      n = m.stick || 0; n = Math.floor(n) + (rnd() < n - Math.floor(n) ? 1 : 0);
      for (k = 0; k < n; k++) {
        i = Math.floor(rnd() * 10) % 10; b = M.b[i];
        if (b.a < 0.5 && !b.rec) { stick(b, i, m.hold[0] + rnd() * (m.hold[1] - m.hold[0])); got++; }
        else if (b.a >= 0.5 && rnd() < (m.regen || 0)) ops.push(i);
      }
      for (i = 0; i < 10; i++) {
        b = M.b[i];
        if (b.a > 0.5) { b.kick = (rnd() - 0.5) * 2 * (m.jolt || 0); if (rnd() < 0.3) b.rest += (rnd() - 0.5) * (m.slip || 0); }
      }
    }
    need = Math.round((m.all || 0) * 10);             // at least this many are stuck, come what may
    for (k = 0; k < 10 && got < need; k++) {
      i = (k * 7 + 3) % 10; b = M.b[i];
      if (b.a < 0.5 && !b.rec) { stick(b, i, 1 + 2 * rnd()); got++; }
    }
    for (i = 0; i < 10; i++) {
      b = M.b[i];
      if (b.a > 0 && !b.rec && t > b.until && (got > need || b.a < 0.999)) { if (b.a > 0.999) got--; b.a = Math.max(0, b.a - dt / b.fade); }
      b.kick *= Math.exp(-dt * 10);
      s.memU[i * 3] = MEMTOP[i]; s.memU[i * 3 + 1] = b.a; s.memU[i * 3 + 2] = b.rest + b.kick;
    }
    s.memP = [1, m.flat || 0, m.hue || 0, 0];
    s.memQ = [0.5, 0.5, 0, 0];
    if (m.spare && hero) {                            // the glass stays clear of it
      var pr = showProject(hero.x - CU[0], hero.y - CU[1], hero.z);
      if (pr) s.memQ = [pr[0], pr[1], hero.r * pr[2] * (m.spareR || 1), m.spare];
    } else if (m.spareC > 0) { var cs = showCScreen(); if (cs[3] > 0) s.memQ = [cs[0], cs[1], cs[2] * 1.25, m.spareC]; }
  }
  function showKeep() {                               // straight after a finished frame is drawn: keep it, or the bands of it that were asked for
    var s = SH, ops = s.memOps, i, y0, y1;
    if (!(s.snapNow || (ops && ops.length))) return;
    use(PR.copy); into(RT.snap);
    u2('uRes', W, H); u2('uOff', 0, 0); utex('uSrc', 0, RT.stg.tex);
    if (s.snapNow || (ops && ops[0] === 'all')) { quadDraw(); s.snapHas = s.snapNow ? s.snapWant : -1; }
    else {
      gl.enable(gl.SCISSOR_TEST);
      for (i = 0; i < ops.length; i++) {
        y0 = ops[i] ? Math.round(MEMTOP[ops[i] - 1] * H) : 0; y1 = Math.round(MEMTOP[ops[i]] * H);
        gl.scissor(0, y0, W, Math.max(1, y1 - y0)); quadDraw();
      }
      gl.disable(gl.SCISSOR_TEST);
      s.snapHas = -1;
    }
    s.snapNow = false; if (ops) ops.length = 0;
  }
  function camBasis() {                               // the camera's forward, right and up, from its yaw, pitch and roll
    var cyw = Math.cos(CU[3]), syw = Math.sin(CU[3]), cp = Math.cos(CU[4]), sp = Math.sin(CU[4]);
    var fx = syw * cp, fy = sp, fz = cyw * cp, rl = Math.sqrt(fz * fz + fx * fx) || 1, rx = fz / rl, rz = -fx / rl;
    var ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;
    var cr2 = Math.cos(CU[2]), sr2 = Math.sin(CU[2]);
    var r2x = rx * cr2 + ux * sr2, r2y = uy * sr2, r2z = rz * cr2 + uz * sr2;
    return [fx, fy, fz, r2x, r2y, r2z, fy * r2z - fz * r2y, fz * r2x - fx * r2z, fx * r2y - fy * r2x];
  }
  function showProject(vx, vy, vz) {                  // a point (given from the camera, along the world's axes) on the screen: x, y, and the screen heights one unit is there
    var b = camBasis(), zz = vx * b[0] + vy * b[1] + vz * b[2];
    if (zz < 0.6) return null;
    return [0.5 + (vx * b[3] + vy * b[4] + vz * b[5]) / zz * CU[5] / (2 * CU[6]), 0.5 + (vx * b[6] + vy * b[7] + vz * b[8]) / zz * CU[5] / 2, CU[5] / 2 / zz];
  }
  function showCScreen() {                            // the C on the screen: x, y, half its height (in screen heights), 1 if it is in front of us
    if (!(CU[7] > 0)) return [0.5, 0.5, 0, 0];
    var p = showProject(-CU[0], CU[8] - CU[1], CU[9]);
    return p && p[2] * 2 / CU[5] < 1 / 1.5 ? [p[0], p[1], 4 * SH.cScale * p[2], 1] : [0.5, 0.5, 0, 0];
  }
  $('showBtn').textContent = 'Lost show: ' + (SH.want ? 'On' : 'Off');
  function showToggle() {
    SH.want = !SH.want; LS.setItem('pixelsea.lostShow', SH.want ? 'on' : 'off');
    $('showBtn').textContent = 'Lost show: ' + (SH.want ? 'On' : 'Off');
    $('vShow').textContent = 'Show: ' + (SH.want ? 'On' : 'Off'); $('vShow').setAttribute('aria-pressed', String(SH.want));
    setStatus(SH.want ? 'Lost show on: it plays whenever Lost does.' : 'Lost show off: Lost plays with your own settings.');
  }
  $('showBtn').addEventListener('click', showToggle);
  $('vShow').addEventListener('click', showToggle);

  /* ---------- Visitor mode: black, a play button, then the song reveals the world ----------
     The music starts on the click (browsers only allow sound after one). If Lost cannot be
     loaded, the built-in chip tune plays instead, with its own drop. */
  var V = { started: false, done: false, clickT: 0, visT: 0, chip: false, dock: false, ready: false,
            lineT: function (T) { return V.visT ? T - V.visT : -1; } };
  var CHIPSONG = { drop: 15.0 };
  function visitStep(T) {
    if (!V.started || V.done) { if (!SH.on) { REV.open = 0; REV.len = 0; REV.line = 0; REV.flash = 0; } return; }
    if (!V.visT && T > V.clickT + 0.6) V.visT = T;
    var ct = V.chip ? (A.mode === 'chip' ? T - V.clickT : 0) : A.audioEl ? A.audioEl.currentTime : 0;
    var S = V.chip ? CHIPSONG : LOSTSONG;
    if (!SH.on) revealStep(ct, S, V.lineT(T));
    if (!V.chip && ct > LOSTSONG.end + 0.4 && A.onEnded) { A.onEnded(); return; }
    if (!V.dock && ct > S.drop + 2.5) { V.dock = true; $('vDock').hidden = false; wake(); }
  }
  function visitInit() {
    document.body.classList.add('visitor');
    $('vStart').hidden = false;
    REV.open = 0; REV.len = 0; REV.line = 0;
    var enter = QS.get('enter');
    if (enter && /^https?:\/\//i.test(enter)) $('vEnter').href = enter;
    var btn = $('vPlay'), ringLen = 560;
    $('vProg').style.strokeDasharray = String(ringLen); $('vProg').style.strokeDashoffset = String(ringLen);
    function progress(f) { $('vProg').style.strokeDashoffset = String(ringLen * (1 - clamp(f, 0, 1))); }
    function ready() { if (!V.ready) { V.ready = true; btn.disabled = false; progress(1); } }
    // the song starts loading right away, so the button's frame can fill as it arrives
    var probe = new Audio(); probe.preload = 'auto'; probe.src = A.lostUrl;
    probe.addEventListener('progress', function () { try { if (probe.duration > 0 && probe.buffered.length) progress(0.15 + 0.85 * Math.min(1, probe.buffered.end(probe.buffered.length - 1) / Math.min(probe.duration, 40))); } catch (e) {} });
    probe.addEventListener('canplay', ready);
    probe.addEventListener('error', function () { V.chip = true; $('vMsg').textContent = ''; ready(); });
    setTimeout(ready, 5000);
    progress(0.1);
    function go() {
      if (!V.ready) return;
      V.started = true; V.done = false; V.dock = false; V.visT = 0; V.clickT = performance.now() / 1000;
      A.setVolume(parseFloat($('vVol').value));
      $('vStart').classList.add('gone'); $('vDock').hidden = true;
      if (V.chip) A.startChip();
      else {
        var pr = A.startLost();
        if (A.audioEl) A.audioEl.addEventListener('error', function () { if (!V.chip && V.started) { V.chip = true; V.clickT = performance.now() / 1000; A.startChip(); } }, { once: true });
        if (pr && pr.catch) pr.catch(function () {});
      }
    }
    btn.addEventListener('click', go);
    A.onEnded = function () { if (!V.started) return; V.done = true; V.started = false; $('vStart').classList.remove('gone'); $('vDock').hidden = true; A.stop(); };
    function vol(e) { var v = parseFloat(e.target.value); A.setVolume(v); $('vVol').value = v; $('vVol2').value = v; }
    $('vVol').addEventListener('input', vol); $('vVol2').addEventListener('input', vol);
    $('vPause').addEventListener('click', function () {
      if (V.chip) { if (A.mode === 'chip') { A.stop(); $('vPause').textContent = 'Play'; } else { A.startChip(); $('vPause').textContent = 'Pause'; } return; }
      var el = A.audioEl; if (!el) return;
      if (el.paused) { el.play().catch(function () {}); $('vPause').textContent = 'Pause'; } else { el.pause(); $('vPause').textContent = 'Play'; }
    });
  }

  /* ---------- Controls ---------- */
  function fmtTime(s) { if (!(s >= 0) || !isFinite(s)) return '0:00'; s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  var seeking = false;
  function updateTransport(force) {
    var el = A.audioEl, on = A.mode === 'file' && !!el;
    if ($('transport').hidden === on) $('transport').hidden = !on;
    if (!on) return;
    if (!seeking) $('seek').value = el.duration > 0 ? String(Math.round(el.currentTime / el.duration * 1000)) : '0';
    $('tCur').textContent = fmtTime(el.currentTime); $('tDur').textContent = fmtTime(el.duration);
    $('playBtn').textContent = el.paused ? 'Play' : 'Pause';
  }
  function refreshButtons() {
    var m = A.mode;
    $('micBtn').textContent = m === 'mic' ? 'Stop mic' : 'Listen with mic';
    $('tabBtn').textContent = m === 'tab' ? 'Stop capture' : 'Capture computer audio';
    $('chipBtn').textContent = m === 'chip' ? 'Stop chip tune' : 'Demo: Chip tune';
    $('lostBtn').textContent = A.isLost() ? 'Stop Lost' : 'Demo: Lost';
    ['micBtn', 'tabBtn', 'chipBtn', 'lostBtn'].forEach(function (b) { $(b).classList.remove('on'); });
    if (m === 'mic') $('micBtn').classList.add('on'); if (m === 'tab') $('tabBtn').classList.add('on');
    if (m === 'chip') $('chipBtn').classList.add('on'); if (A.isLost()) $('lostBtn').classList.add('on');
    updateTransport(true);
    wakeLock();
  }
  A.onChange = function () {
    refreshButtons();
    if (A.audioEl && !A.audioEl._px) {
      A.audioEl._px = true;
      A.audioEl.addEventListener('ended', function () { if (A.onEnded) A.onEnded(); if (!A.audioEl.loop && !VISIT) { A.mode = 'idle'; refreshButtons(); setStatus('The song ended. Pick a music source.'); } });
    }
  };
  var IDLE = 'Silent preview. Pick a music source: the mic, computer audio, a song file, or a demo.';
  $('micBtn').addEventListener('click', function () { if (A.mode === 'mic') { A.stop(); setStatus(IDLE); } else A.startMic(); });
  if (A.canCapture) $('tabBtn').hidden = false;
  $('tabBtn').addEventListener('click', function () { if (A.mode === 'tab') { A.stop(); setStatus(IDLE); } else A.startCapture(); });
  $('chipBtn').addEventListener('click', function () { if (A.mode === 'chip') { A.stop(); setStatus(IDLE); } else A.startChip(); });
  $('lostBtn').addEventListener('click', function () { if (A.isLost()) { A.stop(); setStatus(IDLE); } else A.startLost(); });
  $('fileLabel').addEventListener('click', function () { A.ensureCtx(); });
  $('fileInput').addEventListener('change', function () { A.loadFile(this.files && this.files[0]); this.value = ''; });
  $('playBtn').addEventListener('click', function () {
    var el = A.audioEl; if (!el) return;
    A.ensureCtx();
    if (el.paused) el.play().catch(function () { setStatus('Playback was blocked. Press Play again.'); }); else el.pause();
  });
  $('stopBtn').addEventListener('click', function () { A.stop(); if (A.audioEl) A.audioEl.currentTime = 0; setStatus(IDLE); });
  $('seek').addEventListener('input', function () { seeking = true; });
  $('seek').addEventListener('change', function () { var el = A.audioEl; if (el && el.duration > 0) el.currentTime = el.duration * this.value / 1000; seeking = false; });
  $('nextBtn').addEventListener('click', function () { fromBars = barsOn; setScene(sceneIx + 1, false); });
  $('moreBtn').addEventListener('click', function () {
    var on = !document.body.classList.contains('more');
    document.body.classList.toggle('more', on); this.setAttribute('aria-expanded', String(on));
    LS.setItem('pixelsea.more', on ? '1' : '0');
  });
  if (LS.getItem('pixelsea.more') === '1') { document.body.classList.add('more'); $('moreBtn').setAttribute('aria-expanded', 'true'); }
  var fsOK = !!(stage.requestFullscreen && document.fullscreenEnabled);
  if (!fsOK) $('fullBtn').hidden = true;
  function fullToggle() { try { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen().catch(function () {}); } catch (e) {} }
  $('fullBtn').addEventListener('click', fullToggle);
  document.addEventListener('fullscreenchange', function () { $('fullBtn').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; resize(); });
  var lastSize = '';
  window.addEventListener('resize', function () {
    var sz = stage.clientWidth + 'x' + stage.clientHeight;
    if (sz !== lastSize) { lastSize = sz; perfPx = 0; slowN = 0; fastN = 0; perfWas = 0; perfStuck = false; }
    if (RT) resize();
  });

  /* ---------- Hide UI ----------
     Hides every control and panel. Moving the mouse or tapping shows only a small "Show
     controls" button in the corner for a few seconds; it, H or Esc brings it all back. */
  var peekTimer = null;
  function hideUi(on) {
    document.body.classList.toggle('hideui', on);
    if (!on) document.body.classList.remove('peek');
  }
  $('hideBtn').addEventListener('click', function () { hideUi(true); });
  $('showUi').addEventListener('click', function () { hideUi(false); });
  // The controls step out of the way while music plays; any touch or key brings them back.
  var quietTimer = null;
  function wake() {
    document.body.classList.remove('quiet');
    clearTimeout(quietTimer);
    quietTimer = setTimeout(function () { if (A.live() && !panelOpen()) document.body.classList.add('quiet'); }, VISIT ? 4000 : 6000);
    if (document.body.classList.contains('hideui')) {
      document.body.classList.add('peek'); clearTimeout(peekTimer);
      peekTimer = setTimeout(function () { document.body.classList.remove('peek'); }, 3000);
    }
  }
  function panelOpen() { return !$('hydraPanel').hidden || !$('presetPanel').hidden; }
  ['pointerdown', 'pointermove', 'keydown', 'focusin'].forEach(function (ev) { window.addEventListener(ev, wake, { passive: true }); });

  /* ---------- Keep the screen awake while music drives the visuals ---------- */
  var lock = null;
  function wakeLock() {
    if (!navigator.wakeLock) return;
    if (A.live() && !lock && document.visibilityState === 'visible') {
      navigator.wakeLock.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); }).catch(function () {});
    } else if (!A.live() && lock) { lock.release().catch(function () {}); lock = null; }
  }
  document.addEventListener('visibilitychange', wakeLock);

  /* ---------- Info ---------- */
  var infoOn = false;
  function infoDraw() {
    var bt = A.bt, src = { idle: 'silent preview', chip: 'chip demo', mic: 'microphone', tab: 'computer audio', file: A.songName || 'song file' }[A.mode];
    $('infoText').textContent = [
      'Pixelsea',
      'grid     ' + W + ' x ' + H + ' pixels, each ' + PXS + ' px' + (perfPx ? ' (made bigger to keep pace)' : ''),
      'screen   ' + canvas.width + ' x ' + canvas.height + ', ' + fps.toFixed(0) + ' fps',
      'palette  ' + PALS[Math.round(KV.pal)].name + (Math.round(KV.pal) === 5 ? ' (4096 colors)' : ' (' + palN + ' colors)'),
      'scene    ' + SCENES[sceneIx].name,
      'source   ' + src,
      'tempo    ' + (A.isLive && bt.locked ? (60 / bt.P).toFixed(1) + ' BPM (locked, ' + bt.conf.toFixed(2) + ')' : 'not locked'),
      'kicks    ' + (A.usingKickMap() ? 'mapped ahead of time (' + A.kickTimes().length + ')' : 'heard live') + ', ' + A.kick.count + ' so far',
      'show     ' + (SH.on ? 'Lost show (the Mirrorsea show, build ' + SW.build + '), section ' + SH.sec + ' of 17, ' + SH.t.toFixed(1) + ' s' + (SH.data && SH.data.bare ? ' (no song measurements)' : '') : 'off'),
      'graphics ' + (gpuName || 'unknown') + (softGpu ? ' (drawn on the processor: slow)' : '')
    ].join('\n');
  }
  $('infoBtn').addEventListener('click', function () { infoOn = !infoOn; $('info').classList.toggle('on', infoOn); if (infoOn) infoDraw(); });
  $('infoCopy').addEventListener('click', function () { try { navigator.clipboard.writeText($('infoText').textContent); setStatus('Info copied.'); } catch (e) {} });

  /* ---------- Presets ---------- */
  var presets = [];
  try { presets = JSON.parse(LS.getItem('pixelsea.presets') || '[]') || []; } catch (e) { presets = []; }
  if (!Array.isArray(presets)) presets = [];
  function presetNow(name) {
    return { name: name, scene: sceneIx, knobs: knobValues(), logo: TG.logo.v, scope: TG.scope.v, shape: TG.shape.v, ridge: TG.ridge.v, pulse: TG.pulse.v, auto: TG.auto.v };
  }
  function presetApply(p) {
    if (!p || typeof p !== 'object') return;
    if (p.knobs) for (var id in p.knobs) if (id !== 'scene' && KN[id]) knobSet(id, Number(p.knobs[id]));
    ['logo', 'scope', 'shape', 'ridge', 'pulse', 'auto'].forEach(function (k) { if (typeof p[k] === 'number') TG[k].set(p[k]); });
    if (typeof p.scene === 'number') { fromBars = barsOn; setScene(clamp(Math.round(p.scene), 0, SCENES.length - 1), false, 2); }
    setStatus('Preset: ' + p.name);
  }
  function presetStore() { LS.setItem('pixelsea.presets', JSON.stringify(presets)); }
  function presetDraw() {
    var ul = $('presetList'); ul.textContent = '';
    if (!presets.length) { var e = document.createElement('li'); e.className = 'empty'; e.textContent = 'No presets yet. Set up a look and press Save current.'; ul.appendChild(e); return; }
    presets.forEach(function (p, i) {
      var li = document.createElement('li');
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pname'; b.textContent = (i < 9 ? (i + 1) + '  ' : '') + p.name;
      b.addEventListener('click', function () { presetApply(p); });
      var d = document.createElement('button'); d.type = 'button'; d.textContent = 'Delete'; d.setAttribute('aria-label', 'Delete preset ' + p.name);
      d.addEventListener('click', function () { presets.splice(i, 1); presetStore(); presetDraw(); });
      li.appendChild(b); li.appendChild(d); ul.appendChild(li);
    });
  }
  function presetPanel(on) { $('presetPanel').hidden = !on; if (on) { $('hydraPanel').hidden = true; presetDraw(); } }
  $('presetBtn').addEventListener('click', function () { presetPanel($('presetPanel').hidden); });
  $('presetClose').addEventListener('click', function () { presetPanel(false); });
  $('presetSave').addEventListener('click', function () {
    var name = $('presetName').value.trim() || SCENES[sceneIx].name + ' ' + (presets.length + 1);
    presets.push(presetNow(name.slice(0, 40))); presetStore(); presetDraw(); $('presetName').value = '';
  });
  $('presetExport').addEventListener('click', function () {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ pixelsea: 1, presets: presets }, null, 1)], { type: 'application/json' }));
    a.download = 'pixelsea-presets.json'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });
  $('presetImport').addEventListener('click', function () { $('presetFile').click(); });
  $('presetFile').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = '';
    if (!f) return;
    f.text().then(function (txt) {
      var d = JSON.parse(txt), list = Array.isArray(d) ? d : d.presets;
      if (!Array.isArray(list)) throw new Error('no presets');
      list.forEach(function (p) { if (p && typeof p.name === 'string' && p.knobs) presets.push({ name: p.name.slice(0, 40), scene: p.scene, knobs: p.knobs, logo: p.logo, scope: p.scope, shape: p.shape, ridge: p.ridge, pulse: p.pulse, auto: p.auto }); });
      presetStore(); presetDraw(); setStatus('Presets imported.');
    }).catch(function () { setStatus('That file is not a Pixelsea preset file.'); });
  });

  /* ---------- Hydra ----------
     Hydra (hydra.ojack.xyz, by Olivia Jack, AGPL-3.0) runs as a layer over the visualizer,
     on the same pixel grid. It is loaded only when first switched on (from the Mirrorsea
     visualizer's copy on the website). Each frame Hydra gets our picture as source s0 and the
     music values as globals. Its own timer and microphone are off: it steps with ours. */
  var hydra = null, hydraOn = false, hydraLoading = false, hydraCv = $('hydraView'), s0Canvas = document.createElement('canvas'), s0Ctx = null;
  var HYDRA_HEAD = '// Hydra over the visualizer. s0 = its picture. Ctrl+Enter to run.\n';
  var HYDRA_PRESETS = [
    ['Kaleidoscope', 'src(s0)\n  .kaleid(() => 3 + Math.round(bass * 5))\n  .rotate(() => time * 0.05 + snare * 0.4)\n  .modulate(osc(8, 0.05), () => 0.01 + kick * 0.07)\n  .out()'],
    ['Echo trails', 'src(s0)\n  .blend(src(o0).scale(() => 1.01 + kick * 0.06).rotate(() => 0.002 + snare * 0.03), () => 0.65 + mid * 0.25)\n  .hue(() => hat * 0.15)\n  .out()'],
    ['Liquid warp', 'src(s0)\n  .modulate(noise(() => 2 + mid * 4, 0.15), () => 0.01 + bass * 0.05 + kick * 0.06)\n  .out()'],
    ['Pixel crunch', 'src(s0)\n  .pixelate(() => 90 - kick * 60 - snare * 14, () => 50 - kick * 34 - snare * 8)\n  .contrast(() => 1 + hat * 0.6)\n  .out()'],
    ['Neon edges', 'src(s0)\n  .diff(src(s0).scrollX(() => 0.006 + bass * 0.006).scrollY(0.004))\n  .color(4.5, 4.5, 4.5)\n  .add(src(s0).color(0.6, 0.6, 0.66), 1)\n  .out()'],
    ['Glitch slices', 'src(s0)\n  .modulateScrollX(osc(40, 0).thresh(0.5).rotate(Math.PI / 2), () => kick * 0.15 + snare * 0.1)\n  .modulateScrollY(osc(30, 0).thresh(0.6), () => hat * 0.04)\n  .out()'],
    ['Mirror hall', "setFunction({ name: 'mirrors', type: 'coord', inputs: [{ type: 'float', name: 'n', default: 2 }],\n  glsl: 'return 1.0 - abs(mod(_st * n, 2.0) - 1.0);' })\nsrc(s0)\n  .mirrors(2)\n  .scale(() => 1 + kick * 0.03)\n  .out()"],
    ['Rolling bars', 'osc(() => 6 + bass * 34, 0.18, () => 0.5 + treb * 1.5)\n  .rotate(Math.PI / 2)\n  .modulate(osc(() => 2 + mid * 6, 0.1), () => 0.04 + kick * 0.3)\n  .thresh(0.5, 0.01)\n  .mult(src(s0))\n  .out()'],
    ['Checkerboard', 'osc(() => 20 + Math.round(bass * 4) * 10, 0.06, 0).thresh(0.5, 0.01)\n  .diff(osc(() => 12 + Math.round(mid * 4) * 6, 0.04, 0).rotate(Math.PI / 2).thresh(0.5, 0.01))\n  .rotate(() => snare * 0.2)\n  .mult(src(s0), 0.8)\n  .out()']
  ];
  HYDRA_PRESETS.forEach(function (pr, i) { var o = document.createElement('option'); o.value = String(i); o.textContent = (i + 1) + '  ' + pr[0]; $('hydraPreset').appendChild(o); });
  (function () { var o = document.createElement('option'); o.value = 'custom'; o.textContent = 'Your code'; $('hydraPreset').appendChild(o); })();
  $('hydraCode').value = LS.getItem('pixelsea.hydraCode') || HYDRA_HEAD + HYDRA_PRESETS[0][1];
  function hydraSay(msg, isErr) { $('hydraMsg').textContent = msg; $('hydraMsg').classList.toggle('err', !!isErr); }
  function hydraSize() {
    if (!hydra) return;
    if (hydraCv.width !== W || hydraCv.height !== H) hydra.setResolution(W, H);
    s0Canvas.width = W; s0Canvas.height = H; s0Ctx = s0Canvas.getContext('2d'); s0Ctx.imageSmoothingEnabled = false;
  }
  function loadHydra(cb) {
    if (hydra) { cb(); return; }
    if (hydraLoading) return;
    hydraLoading = true; hydraSay('Loading Hydra...');
    var sc = document.createElement('script');
    sc.src = '../visualizer/vendor/hydra/hydra-synth.js';
    sc.onload = function () {
      try {
        hydraCv.width = W; hydraCv.height = H;
        s0Canvas.width = W; s0Canvas.height = H; s0Ctx = s0Canvas.getContext('2d'); s0Ctx.imageSmoothingEnabled = false;
        hydra = new window.Hydra({ canvas: hydraCv, makeGlobal: true, autoLoop: false, detectAudio: false, enableStreamCapture: false });
        window.s0.init({ src: s0Canvas, dynamic: true });
        hydraSize(); hydraLoading = false; cb();
      } catch (e) { hydraLoading = false; hydraSay('Hydra could not start: ' + (e.message || e), true); }
    };
    sc.onerror = function () { hydraLoading = false; hydraSay('Hydra could not be loaded here. It is available on the website, next to the Mirrorsea visualizer.', true); };
    document.head.appendChild(sc);
  }
  function hydraRun(code) {
    loadHydra(function () {
      try {
        hydra.eval(code);
        hydraOn = true; hydraCv.classList.add('on'); hydraSay('Running.');
        LS.setItem('pixelsea.hydraCode', code);
      } catch (e) { hydraSay(String(e.message || e), true); }
    });
  }
  function hydraStop() { hydraOn = false; hydraCv.classList.remove('on'); hydraSay('Off.'); }
  function hydraFrame(raw) {
    if (!hydra) return;
    window.kick = A.kick.env; window.snare = A.snare.env; window.hat = A.hat.env;
    window.bass = A.bass; window.mid = A.mid; window.treb = A.treb; window.energy = A.energy;
    window.b0 = A.band4[0]; window.b1 = A.band4[1]; window.b2 = A.band4[2]; window.b3 = A.band4[3];
    window.fft = A.spec;
    try { if (A.bt.locked) hydra.synth.bpm = 60 / A.bt.P; } catch (e) {}
    hydraSource();
    try { hydra.tick(Math.min(100, raw * 1000)); } catch (e) { hydraSay(String(e.message || e), true); }
  }
  // Hydra's source s0 is the pixel picture itself (before the Analog TV), pixel for pixel
  var s0Buf = null, s0Img = null;
  function hydraSource() {
    try {
      if (!s0Buf || s0Buf.length !== W * H * 4) { s0Buf = new Uint8Array(W * H * 4); s0Img = s0Ctx.createImageData(W, H); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, (SH.on ? RT.stg : RT.pix).fbo);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, s0Buf);
      var d = s0Img.data, row = W * 4;
      for (var y = 0; y < H; y++) d.set(s0Buf.subarray((H - 1 - y) * row, (H - y) * row), y * row);   // (the top row first)
      for (var a = 3; a < d.length; a += 4) d[a] = 255;
      s0Ctx.putImageData(s0Img, 0, 0);
    } catch (e) {}
  }
  function hydraPanel(on) { $('hydraPanel').hidden = !on; if (on) $('presetPanel').hidden = true; }
  $('hydraBtn').addEventListener('click', function () { hydraPanel($('hydraPanel').hidden); });
  $('hydraClose').addEventListener('click', function () { hydraPanel(false); });
  $('hydraRun').addEventListener('click', function () { hydraRun($('hydraCode').value); });
  $('hydraOff').addEventListener('click', hydraStop);
  $('hydraPreset').addEventListener('change', function () {
    if (this.value === 'custom') return;
    var code = HYDRA_HEAD + HYDRA_PRESETS[+this.value][1];
    $('hydraCode').value = code; hydraRun(code);
  });
  $('hydraCode').addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); hydraRun(this.value); }
    e.stopPropagation();
  });
  $('hydraCode').addEventListener('input', function () { $('hydraPreset').value = 'custom'; });

  /* ---------- Keys ---------- */
  window.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key.toLowerCase();
    if (k === 'escape') { if (panelOpen()) { hydraPanel(false); presetPanel(false); } else hideUi(false); return; }
    if (VISIT) { if (k === ' ' && V.started) { $('vPause').click(); e.preventDefault(); } return; }
    if (k === ' ') { if (A.audioEl && A.mode === 'file') { $('playBtn').click(); e.preventDefault(); } }
    else if (k === 'n') $('nextBtn').click();
    else if (k === 'a') $('autoBtn').click();
    else if (k === 'l') $('logoBtn').click();
    else if (k === 's') $('scopeBtn').click();
    else if (k === 'k') $('pulseBtn').click();
    else if (k === 'o') $('shapeBtn').click();
    else if (k === 'r') $('ridgeBtn').click();
    else if (k === 'p') $('presetBtn').click();
    else if (k === 'h') hideUi(!document.body.classList.contains('hideui'));
    else if (k === 'f') fullToggle();
    else if (k === 'i') $('infoBtn').click();
    else if (k === 'b') knobFlip('bend');
    else if (k === 'v') knobFlip('analog');
    else if (k === 't') knobFlip('trails');
    else if (k === 'm') knobFlip('mix');
    else if (k === '`') hydraPanel($('hydraPanel').hidden);
    else if (k === '0' && hydraOn) hydraStop();
    else if (k >= '1' && k <= '9') {
      var n = +k - 1;
      if (hydraOn || !$('hydraPanel').hidden) { if (HYDRA_PRESETS[n]) { $('hydraPreset').value = String(n); $('hydraCode').value = HYDRA_HEAD + HYDRA_PRESETS[n][1]; hydraRun($('hydraCode').value); } }
      else if (presets[n]) presetApply(presets[n]);
    }
  });

  /* ---------- Warm-up with a loading screen ----------
     Phones build each graphics program for their chip the first time it is used, which can
     take a second or more each. Building them one at a time with a pause between lets the
     bar move and keeps the page responsive, instead of freezing on the first frame. */
  var BUILD = [['scene', SH_SRC.SCENE, 'The landscape'], ['bars', SH_SRC.BARS, 'Color bars'], ['synth', SH_SRC.SYNTH, 'Video synth'], ['mixer', SH_SRC.MIXER, 'Mixer'],
               ['trail', SH_SRC.TRAIL, 'Trails'], ['after', SH_SRC.AFTER, 'Afterimage'], ['pixel', SH_SRC.PIXEL, 'Palette and dither'], ['stage', SH_SRC.STAGE, 'Show stages'], ['out', SH_SRC.OUT, 'Analog TV'], ['copy', SH_SRC.COPY, 'Frame memory']];
  function loaderSet(f, step) {
    $('ldFill').style.width = Math.round(f * 100) + '%'; $('ldStep').textContent = step;
    $('loader').setAttribute('aria-valuenow', String(Math.round(f * 100)));
  }
  function build(i) {
    if (i >= BUILD.length) { start(); return; }
    var b = BUILD[i];
    loaderSet(0.05 + 0.9 * i / BUILD.length, b[2]);
    setTimeout(function () {
      try { PR[b[0]] = program(b[0], b[1]); }
      catch (err) { window.__vizError = String(err.message || err); fail('The graphics chip in this device rejected part of the picture. Details: ' + window.__vizError); return; }
      build(i + 1);
    }, 0);
  }
  function start() {
    resize();
    setScene(0, true);
    loaderSet(1, 'Ready');
    $('loader').classList.add('done');
    setStatus(softGpu ? 'This browser is drawing on the processor (hardware acceleration is off), so it will be slow. ' + IDLE : IDLE);
    refreshButtons();
    requestAnimationFrame(frame);
    window.__viz.ready = true;
  }
  if (VISIT) visitInit();
  window.__viz = {
    ready: false, setScene: function (i, inst) { fromBars = barsOn; setScene(i, inst); }, freeze: function (v) { frozen = v; }, count: SCENES.length,
    knob: knobSet, knobs: knobValues, live: function () { return KV; }, grade: GR, toggle: function (k, v) { TG[k].set(v, false); }, audio: A, show: SH,
    state: function () { return { W: W, H: H, px: PXS, fps: fps, frames: framesDrawn, scene: sceneIx, time: time, rev: REV, stage: ST, perfPx: perfPx }; }
  };
  build(0);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
