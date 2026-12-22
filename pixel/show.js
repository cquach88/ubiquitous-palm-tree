/* Pixelsea: the Lost show.
   This file is the Mirrorsea visualizer's Lost show, copied as it stands (the plan the 3D
   visualizer runs, build 84, with every earlier cut it is built on): for any moment of
   the song, plan(t) says which scene, camera shot, logo, objects, scope, Hydra preset, effect
   levels and picture stages the show wants. Nothing in the plans is changed. The pixel
   visualizer reads the same plan and plays it on its own grid and palette (see showStep in
   app.js), so the two shows stay the same show. It is generated from visualizer/index.html by
   tools/gen_pixel_show.py; to pick up a newer cut, run that again instead of editing here. */
(function () {
  'use strict';
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var V = { song: { drop: 32.24, close: 296, end: 305.4 } };
  // the running state the plans read: the measured song, and the decaying bell and off-beat hits
  var SH = { data: null, bellE: 0, burstE: 0, bendT: -1 };
  function sm(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  // the 3D visualizer's scenes, which the plans name by number (0 Chrome Lagoon, 1 Golden Hour
  // City, 2 Violet Mesa, 3 Mercury Dawn, 4 Neon Skyline, 5 Emerald Midnight, 6 Prism Void)
  var SCENES = [
    { name: 'Chrome Lagoon',
      skyTop: [0.08, 0.30, 0.78], skyHor: [0.98, 0.62, 0.42], sunCol: [1.0, 0.74, 0.42], sunAz: 0.22, sunEl: 0.15,
      terA: [0.16, 0.42, 0.14], terB: [0.56, 0.42, 0.28], water: [0.02, 0.24, 0.30],
      pilCol: [0.05, 0.07, 0.10], sphTint: [0.95, 0.97, 1.0], aur: [0.25, 1.0, 0.82],
      A: [9.0, 0.0, 0.0, 0.55], B: [4.0, 1.0, 0.0, 0.25], C: [0.009, 0.8, 0.0], speed: 2.6 },
    { name: 'Golden Hour City',
      skyTop: [0.10, 0.20, 0.48], skyHor: [1.0, 0.58, 0.32], sunCol: [1.0, 0.70, 0.40], sunAz: -0.15, sunEl: 0.07,
      terA: [0.22, 0.20, 0.22], terB: [0.40, 0.32, 0.30], water: [0.04, 0.14, 0.22],
      pilCol: [0.05, 0.05, 0.08], sphTint: [1.0, 0.92, 0.80], aur: [1.0, 0.62, 0.30],
      A: [8.0, 0.0, 0.0, 0.40], B: [5.0, 1.0, 0.0, 0.20], C: [0.010, 0.9, 0.2], speed: 2.5, D: [0, 0, 0, 1] },
    { name: 'Violet Mesa',
      skyTop: [0.14, 0.04, 0.36], skyHor: [0.96, 0.34, 0.50], sunCol: [1.0, 0.46, 0.32], sunAz: -0.20, sunEl: 0.10,
      terA: [0.62, 0.26, 0.14], terB: [0.36, 0.12, 0.20], water: [0.10, 0.03, 0.20],
      pilCol: [0.10, 0.02, 0.12], sphTint: [1.0, 0.80, 0.45], aur: [1.0, 0.32, 0.9],
      A: [8.0, 1.0, 0.0, 0.30], B: [5.0, 0.8, 0.0, 0.12], C: [0.011, 0.9, 0.25], speed: 2.2 },
    { name: 'Mercury Dawn',
      skyTop: [0.34, 0.45, 0.62], skyHor: [1.0, 0.90, 0.70], sunCol: [1.0, 0.85, 0.60], sunAz: 0.05, sunEl: 0.08,
      terA: [0.25, 0.25, 0.22], terB: [0.50, 0.48, 0.42], water: [0.35, 0.38, 0.40],
      pilCol: [0.12, 0.12, 0.13], sphTint: [1.0, 1.0, 1.0], aur: [0.5, 0.72, 1.0],
      A: [7.0, 0.0, 0.2, 0.25], B: [2.5, 1.5, 0.0, 0.40], C: [0.017, 1.0, 0.0], speed: 1.9, D: [1, 0, 0, 0] },
    { name: 'Neon Skyline',
      skyTop: [0.01, 0.01, 0.05], skyHor: [0.22, 0.08, 0.32], sunCol: [0.85, 0.65, 1.0], sunAz: 0.20, sunEl: 0.06,
      terA: [0.05, 0.05, 0.08], terB: [0.12, 0.09, 0.16], water: [0.02, 0.01, 0.06],
      pilCol: [0.02, 0.01, 0.04], sphTint: [1.0, 1.0, 1.0], aur: [1.0, 0.28, 0.80],
      A: [9.0, 0.0, 0.0, 0.25], B: [5.0, 1.1, 0.0, 0.15], C: [0.010, 1.2, 0.5], speed: 2.6, D: [0, 0, 1, 1] },
    { name: 'Emerald Midnight',
      skyTop: [0.0, 0.02, 0.08], skyHor: [0.02, 0.24, 0.30], sunCol: [0.70, 0.90, 1.0], sunAz: -0.28, sunEl: 0.32,
      terA: [0.02, 0.12, 0.10], terB: [0.08, 0.10, 0.16], water: [0.0, 0.05, 0.08],
      pilCol: [0.0, 0.03, 0.03], sphTint: [0.85, 1.0, 0.95], aur: [0.2, 1.0, 0.42],
      A: [10.0, 0.0, 0.55, 0.40], B: [6.0, 1.0, 0.0, 0.20], C: [0.008, 1.7, 1.0], speed: 2.8, D: [0, 1, 0, 0] },
    { name: 'Prism Void',
      skyTop: [0.0, 0.0, 0.03], skyHor: [0.07, 0.05, 0.13], sunCol: [0.7, 0.72, 0.9], sunAz: 0.25, sunEl: 0.04,
      terA: [0.03, 0.03, 0.05], terB: [0.07, 0.07, 0.10], water: [0.0, 0.0, 0.015],
      pilCol: [0.02, 0.02, 0.03], sphTint: [1.0, 1.0, 1.0], aur: [0.6, 0.5, 1.0],
      A: [7.0, 0.0, 0.0, 0.0], B: [5.0, 1.2, 0.0, 0.06], C: [0.012, 1.0, 0.35], speed: 2.4, D: [1, 1, 1, 0] }
  ];
  function lin(c) { return c.map(function (v) { return Math.pow(v, 2.2); }); }
  // (laid out the way the pixel visualizer's own scenes are: no pillars or checker floor, and a
  // banded sun wherever the sun sits low)
  function flat(s) {
    return [].concat(lin(s.skyTop), lin(s.skyHor), lin(s.sunCol), [s.sunAz, s.sunEl], lin(s.terA), lin(s.terB), lin(s.water),
      lin(s.pilCol), lin(s.sphTint), lin(s.aur), s.A, [0, s.B[1], 0, s.B[3]], [s.C[0], s.C[1], s.C[2], s.sunEl < 0.25 ? 1 : 0], [s.speed], s.D || [0, 0, 0, 0]);
  }
  var PALE = [0.8, 0.86, 0.95], DEEP = [0.2, 0.42, 1.0];
  function bar(n) { return 0.26 + 2 * (n - 1); }
  function hsh(n) { var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function fe(name, t) {                              // a band's level at song time t, 0 to 1
    var a = SH.data.env[name], x = Math.max(0, Math.min(a.length - 1.001, t * SH.data.rate)), i = Math.floor(x);
    return (a[i] + (a[i + 1] - a[i]) * (x - i)) / 255;
  }
  function anyIn(list, t0, t1) {                      // is there an event in (t0, t1] of a sorted list?
    var lo = 0, hi = list.length;
    while (lo < hi) { var m = (lo + hi) >> 1; if (list[m] <= t0) lo = m + 1; else hi = m; }
    return lo < list.length && list[lo] <= t1;
  }
  function planB73(t, g, ai, s) {                    // the first cut (build 73), kept as it was
    var scene = 6, cut = 0, logo = 'glass3d', shapes = true, ridges = true, scope = 'off', look = 0, hyd = null;
    // Analog TV stays at full the whole way; every section carries some glitch, rainbow trails and afterimage
    var analog = 1, bend = 0, btype = 6, ir = 0, irc = 0, mix = 0.12, dirt = 0.4, loop = 0.3, trails = 0.14, stut = 0.35, hue = 0.45;
    var after = 0.22, linger = 0.45, speed = 1;
    var warp = 0, wtype = 0, feed = 0, fzoom = 0.35, fspin = 0.15, slit = 0, sdir = 0, sag = 0, colz = 0, pal = 0, comp = 0;
    var blur = 0, desat = 0, tint = PALE, bright = 1, chroma = 0, snow = 0, pix = 0, tunnel = 0, flash = 0, scan = 0, vshift = 0, mfade = 1;
    var repeat = 0, hold = false, bars = false, sec, rev = false;
    s.bendT = -1;
    if (t < bar(17)) {                                // 1 Fog: the original opening. Black, the white line of the song's own sound,
      sec = 1; scene = 5; rev = true;                 //   a window that opens from it, and colour when the beat drops
      mix = 0.1; dirt = 0.25; trails = 0; after = 0; speed = 0.6 + 0.4 * sm(8, 30, t);
    } else if (t < bar(25)) {                         // 2 First steps: Emerald Midnight, the objects, Pulse grid
      sec = 2; scene = 5; hyd = [8, 'objects']; rev = t < V.song.drop + 4;
      bend = 0.1; btype = 2; mix = 0.14; trails = 0.14; after = 0.22;
      if (t >= bar(21)) { bright = 0.85; scope = 'overlay'; look = 0; bend = 0.16; }
      if (t > 47.27) { bright = 0.55; speed = 0.2; }  // the kick stops: everything hangs
    } else if (t < bar(40)) {                         // 3 Descent: Neon Skyline, the bass starts the damage
      sec = 3; scene = 4; logo = 'orb'; hyd = [8, 'objects'];
      bend = 0.18 + 0.45 * g; btype = 2; mix = 0.2 + 0.25 * g; dirt = 0.5; speed = 1.25; tunnel = 0.35;
      trails = 0.16; hue = 0.45; after = 0.28;
      if (t >= bar(31)) { scope = 'overlay'; look = 6; after = 0.35; trails = 0.2; hue = 0.55; }   // the bells come in
    } else if (t < bar(45)) {                         // 4 Clearing
      sec = 4;
      if (t < 80.3) {                                 // the stutter roll: frames repeat, the hold slips
        scene = 4; logo = 'orb'; hyd = [8, 'objects']; repeat = 0.125; bend = 0.55; btype = 5; mix = 0.35; dirt = 0.7;
        vshift = (hsh(Math.floor((t - bar(40)) / 0.125)) - 0.5) * 0.12;
      } else {                                        // Mercury Dawn: wide, the emblem in the sky
        scene = 3; cut = 1.6; logo = 'pixel-sky'; hyd = [6, 'objects']; scope = 'overlay'; look = 0; speed = 0.8;
        mix = 0.12; trails = 0.2; hue = 0.65; after = 0.25; bend = 0.08; btype = 3;
      }
    } else if (t < bar(49) - 0.06) {                  // 5 First steps again, damage left on it
      sec = 5; scene = 5; hyd = [8, 'objects']; chroma = 0.003; scope = 'overlay'; look = 7;
      bend = 0.18; btype = 2; mix = 0.16; trails = 0.18; hue = 0.5; after = 0.32; comp = 0.35;
      if (t > 95.3 && t < 95.8) hold = true;          // freeze on the near silence...
      else if (t >= 95.8) mfade = 0;                  // ...then black, until the pickup
    } else if (t < bar(61)) {                         // 6 Deeper: Prism Void, the heaviest damage, infrared at its peak
      sec = 6; scene = 6; logo = 'orb';
      var pk = t >= bar(53) && t < bar(57);
      hyd = pk ? [5, 'screen'] : [7, 'objects'];
      bend = 0.35 + 0.5 * g; btype = 4; mix = 0.32 + 0.3 * g; dirt = 0.65; loop = 0.5;
      trails = pk ? 0.7 : 0.45; stut = 0.45; hue = 0.35; after = pk ? 0.5 : 0.35; linger = 0.5;
      ir = pk ? 0.85 : 0; irc = 0; tunnel = 0.6; speed = 1.5;
      warp = pk ? 0.2 + 0.3 * g : 0; wtype = 0; feed = pk ? 0.3 : 0.45; fzoom = 0.5; fspin = 0.25; sag = 0.25;
      if (t >= bar(57)) { scope = 'overlay'; look = 5; btype = 1; }
    } else if (t < bar(65)) {                         // 7 Losing the signal: the test pattern, then snow
      sec = 7; scene = 6; bars = true; logo = 'orb';
      var kl = sm(bar(61), bar(65) + 0.1, t);
      mix = 0.3 + 0.55 * kl; dirt = 0.5 + 0.5 * kl; bend = 0.15 + 0.3 * kl; btype = 0; pix = 1 + 9 * kl * kl;
      snow = 0.85 * sm(bar(63), bar(65) + 0.1, t); speed = 0.5; trails = 0.2; hue = 0.5; after = 0.3;
      comp = 0.3 + 0.7 * kl; sag = 0.7 * kl;
    } else if (t < bar(81)) {                         // 8 Lost: nothing, a heartbeat on the scope, then the world again
      sec = 8; scene = 6;
      if (t < 132) {                                  // black, one unstable scanline
        logo = 'off'; shapes = false; bright = 0; trails = 0; after = 0; mix = 0;
        scan = t < 128.5 ? sm(bar(65), 128.5, t) : 1; snow = t < 128.5 ? 0.9 * (1 - sm(bar(65), 128.5, t)) : 0;
      } else if (t < bar(71)) {                       // the pad returns: the scope alone, pumping
        logo = 'off'; shapes = false; scope = 'full'; look = 3; mfade = sm(132, 135, t); speed = 0.5;
        mix = 0.14; dirt = 0.3; trails = 0.2; hue = 0.6; after = 0.35; linger = 0.6; feed = 0.7; fzoom = 0.45; fspin = 0.3;
      } else {                                        // the world comes back; the C rises; the riser lifts it
        var r = sm(bar(77), 160, t);
        logo = 'orb'; shapes = t >= bar(75); scope = 'overlay'; look = r > 0 ? 1 : 3; hyd = t >= bar(77) ? [1, 'screen'] : null;
        if (t >= bar(77)) { scene = 2; cut = 7; }
        mfade = sm(bar(71), bar(73), t); blur = 0.5 * (1 - sm(bar(71), bar(75), t));
        speed = 0.6 + 1.6 * r; flash = 0.1 * ai * r; trails = 0.16 + 0.1 * r; hue = 0.5; after = 0.3;
        mix = 0.14 + 0.2 * r; dirt = 0.3 + 0.4 * r; bend = 0.25 * r; btype = 2;
        [158.26, 158.76, 159.27].forEach(function (th) { if (t > th) flash += 0.3 * Math.exp(-(t - th) * 10); });
        if (t > 159.76) { mfade = 0.35; speed = 0.2; }   // the held breath before the drop
      }
    } else if (t < bar(96)) {                         // 9 Bittersweet: Violet Mesa, both voices at once
      sec = 9;
      var dk = t >= bar(89) && t < bar(92);
      scene = dk ? 4 : 2; cut = t >= bar(89) ? 1 : 0; logo = dk ? 'orb' : 'glass3d';
      hyd = dk ? [1, 'screen'] : [8, 'objects'];
      bend = 0.16 + 0.36 * g + (dk ? 0.15 : 0); btype = dk ? 4 : 2; mix = 0.18 + 0.22 * g; dirt = 0.5;
      trails = dk ? 0.14 : 0.24; hue = 0.5; stut = 0.3; after = 0.38; linger = 0.45; scope = 'overlay'; look = dk ? 5 : 7;
      speed = 1.3; tunnel = dk ? 0.5 : 0; if (dk) { warp = 0.18; wtype = 1; }
    } else if (t < 192.2) {                           // 10 The muffled bar: frosted glass
      sec = 10; scene = 2; hyd = [8, 'objects']; blur = 0.6; desat = 0.85; tint = PALE; speed = 0.5; sag = 0.45; comp = 0.4;
    } else if (t < bar(105)) {                        // 11 First steps, hardened: Emerald Midnight in neon edges, damage frozen on
      sec = 11; scene = 5; logo = 'orb'; hyd = t >= bar(104) ? [5, 'screen'] : [4, 'screen'];
      bend = 0.28; btype = 2; s.bendT = 192.2; chroma = 0.003; after = 0.32; mix = 0.18; trails = 0.16; hue = 0.5;
      colz = 0.3; pal = 2;
      if (t >= bar(102)) { scope = 'overlay'; look = 9; }
    } else if (t < bar(113)) {                        // 12 Underwater: Chrome Lagoon, blurred and blue, warping
      sec = 12; scene = 0; hyd = [2, 'screen'];
      blur = 0.45 * (1 - sm(bar(112), bar(113) - 0.15, t)); desat = 0.85 * (1 - 0.5 * sm(bar(112), bar(113), t)); tint = DEEP;
      speed = 0.35; vshift = 0.008 * Math.sin(t * 0.5); bright = 0.85; after = 0.35; linger = 0.75; trails = 0.12; mix = 0.14; dirt = 0.3;
      warp = 0.35; wtype = 4; slit = 0.3; sdir = 1;
    } else if (t < bar(121)) {                        // 13 Bells alone: Mercury Dawn; the emblem in the sky, rings on the objects
      sec = 13; scene = 3; logo = 'pixel-sky'; hyd = [6, 'objects']; scope = 'overlay'; look = 11; speed = 0.7;
      trails = 0.2; hue = 0.7; stut = 0.1; after = 0.28; mix = 0.1; dirt = 0.25;
    } else if (t < 256.2) {                           // 14 Rising: into Golden Hour City through the kaleidoscope
      sec = 14; scene = 1; cut = 11;
      var rr = sm(bar(121), bar(128), t);
      hyd = t >= bar(123) && t < bar(128) ? [0, 'screen'] : [6, 'objects'];
      speed = 0.8 + 1.4 * rr; scope = 'overlay'; look = 1; trails = 0.16 + 0.08 * rr; hue = 0.5; snow = 0.1 * ai * rr;
      after = 0.28; mix = 0.12 + 0.2 * rr; dirt = 0.3 + 0.4 * rr; bend = 0.25 * rr; btype = 2;
      feed = 0.22 * rr; fzoom = 0.5; fspin = 0.2 + 0.3 * rr;
      mfade = 1 - 0.92 * sm(bar(128), 255.6, t);      // the pull back: nearly bare
    } else if (t < bar(145)) {                        // 15 The way back: everything
      sec = 15;
      flash = t < 256.7 ? Math.exp(-(t - 256.2) * 12) : 0;   // the hardest cut
      var px = t >= bar(137) && t < bar(141), ko = sm(bar(141), bar(142), t);
      scene = t < bar(137) ? 1 : 0; cut = t >= bar(137) ? 1.5 : 0;
      logo = px ? 'pixel-sky' : 'glass3d';
      hyd = px ? [3, 'screen'] : [8, 'objects'];
      btype = t < bar(133) ? 2 : 6; bend = Math.min(0.5, 0.16 + 0.34 * g) * (1 - 0.6 * ko); mix = (0.18 + 0.2 * g) * (1 - 0.6 * ko); dirt = 0.5;
      trails = 0.24; hue = 0.55; stut = 0.3; after = 0.38 - 0.1 * ko; linger = 0.45;
      scope = 'overlay'; look = ko > 0.5 ? 0 : 7; speed = 1.4;
    } else if (t < bar(149)) {                        // 16 Walking out: the first steps again, the bells still ringing
      sec = 16; scene = 5; hyd = [8, 'objects']; scope = 'overlay'; look = 0; trails = 0.18; hue = 0.55; after = 0.28; bend = 0.1; btype = 2; mix = 0.14; comp = 0.3;
    } else {                                          // 17 Afterglow: back to Prism Void; the C sinks; out of focus, then black
      sec = 17; scene = 6; cut = 5; logo = t < 300 ? 'glass3d' : 'off'; shapes = t < 300; hyd = [6, 'objects'];
      var ka = sm(301, 305.3, t);
      speed = 0.45; blur = 0.8 * ka; mix = 0.16; dirt = 0.3; mfade = 1 - sm(303.4, 305.3, t); after = 0.32; linger = 0.6; trails = 0.14; hue = 0.5;
      scope = 'overlay'; look = 3; sag = 0.4 * ka; feed = 0.4; fzoom = -0.4; fspin = 0.1;
    }
    return { scene: scene, cut: cut, logo: logo, shapes: shapes, ridges: ridges, scope: scope, look: look, hyd: hyd, analog: analog, bend: bend, btype: btype, ir: ir, irc: irc, mix: mix, dirt: dirt, loop: loop, trails: trails, stut: stut, hue: hue, after: after, linger: linger, speed: speed, warp: warp, wtype: wtype, feed: feed, fzoom: fzoom, fspin: fspin, slit: slit, sdir: sdir, sag: sag, colz: colz, pal: pal, comp: comp, blur: blur, desat: desat, tint: tint, bright: bright, chroma: chroma, snow: snow, pix: pix, tunnel: tunnel, flash: flash, scan: scan, vshift: vshift, mfade: mfade, repeat: repeat, hold: hold, bars: bars, sec: sec, rev: rev };
  }
  /* The recut. An art-direction pass over the first cut, on five rules:
     - Two voices. The bass and kick move the world itself: the land heaves, the horizon bends,
       the picture tears for an instant on the off-beat hits. The bells are light: each one puts
       a small hard glint on the glass, somewhere new. They can both be there at once.
     - One palette a section; the whole spectrum is kept for light through glass at the end.
     - Few layers: one subject, one movement, one atmosphere. Damage is an event, not a state.
     - The camera is composed: a handful of held shots, changed when the music's view changes.
     - The waveform has a course: the opening line, then the land (the water's ridges), then the
       horizon, then nothing, and at the end the line again.
     The ending does not resolve: the clearest picture of the film arrives at 4:32 and is lost again. */
  function spal(base, o) { var s = {}, b = SCENES[base], k; for (k in b) s[k] = b[k]; for (k in o) s[k] = o[k]; return flat(s); }
  var SPAL = {
    emerald: spal(5, { skyTop: [0.0, 0.05, 0.06], skyHor: [0.03, 0.22, 0.19], sunCol: [0.55, 0.9, 0.85], sunEl: 0.2,
      terA: [0.01, 0.07, 0.06], terB: [0.03, 0.12, 0.11], water: [0.0, 0.05, 0.06], aur: [0.5, 1.0, 0.9],
      A: [10.0, 0.0, 0.15, 0.3], C: [0.008, 0.6, 0.6], D: [1, 0, 0, 0] }),
    abyss: spal(5, { skyTop: [0.0, 0.02, 0.03], skyHor: [0.01, 0.12, 0.11], sunCol: [0.4, 0.8, 0.75], sunEl: 0.12,
      terA: [0.0, 0.04, 0.04], terB: [0.02, 0.09, 0.08], water: [0.0, 0.03, 0.04], aur: [0.4, 1.0, 0.85],
      A: [10.0, 0.0, 0.1, 0.2], C: [0.010, 0.0, 0.3], D: [1, 0, 0, 0] }),
    plum: spal(4, { skyTop: [0.02, 0.0, 0.04], skyHor: [0.26, 0.04, 0.16], sunCol: [0.9, 0.25, 0.6],
      terA: [0.07, 0.01, 0.06], terB: [0.14, 0.03, 0.09], water: [0.03, 0.0, 0.04], aur: [1.0, 0.15, 0.7],
      C: [0.010, 0.0, 0.2], D: [1, 0, 0, 0] }),
    grey: spal(3, { skyTop: [0.10, 0.10, 0.12], skyHor: [0.5, 0.5, 0.53], sunCol: [0.85, 0.85, 0.9],
      terA: [0.10, 0.10, 0.11], terB: [0.24, 0.24, 0.25], water: [0.10, 0.10, 0.12], aur: [0.75, 0.78, 0.85],
      A: [7.0, 0.0, 0.1, 0.2], C: [0.017, 0.0, 0.0], D: [1, 0, 0, 0] }),
    silver: spal(6, { skyTop: [0.0, 0.0, 0.01], skyHor: [0.03, 0.03, 0.05], sunCol: [0.6, 0.62, 0.72],
      terA: [0.02, 0.02, 0.03], terB: [0.05, 0.05, 0.07], water: [0.0, 0.0, 0.01], aur: [0.8, 0.84, 0.95],
      C: [0.012, 0.0, 0.5], D: [1, 0, 0, 0] }),
    crimson: spal(2, { skyTop: [0.02, 0.0, 0.0], skyHor: [0.3, 0.02, 0.03], sunCol: [1.0, 0.25, 0.1], sunEl: 0.04,
      terA: [0.08, 0.01, 0.01], terB: [0.2, 0.02, 0.03], water: [0.04, 0.0, 0.005], aur: [1.0, 0.12, 0.08],
      sphTint: [1.0, 0.9, 0.88], A: [8.0, 1.0, 0.0, 0.08], C: [0.011, 0.0, 0.1], D: [1, 0, 0, 0] }),
    dawn: spal(3, { skyTop: [0.01, 0.02, 0.10], skyHor: [0.10, 0.10, 0.28], sunCol: [1.0, 0.7, 0.5], sunAz: 0.0, sunEl: 0.02,
      terA: [0.02, 0.02, 0.06], terB: [0.05, 0.05, 0.12], water: [0.01, 0.02, 0.08], aur: [0.9, 0.92, 1.0],
      A: [7.0, 0.0, 0.0, 0.15], C: [0.014, 0.0, 0.4], D: [1, 0, 0, 0] }),
    amber: spal(3, { skyTop: [0.08, 0.05, 0.14], skyHor: [0.9, 0.52, 0.42], sunCol: [1.0, 0.74, 0.36], sunAz: 0.0, sunEl: 0.05,
      terA: [0.14, 0.08, 0.08], terB: [0.3, 0.17, 0.15], water: [0.12, 0.06, 0.09], aur: [1.0, 0.8, 0.42],
      A: [7.0, 0.0, 0.0, 0.2], C: [0.014, 0.0, 0.1], D: [1, 0, 0, 0] }),
    reveal: spal(3, { skyTop: [0.02, 0.07, 0.30], skyHor: [0.42, 0.60, 0.95], sunCol: [1.0, 0.9, 0.7], sunAz: 0.0, sunEl: 0.10,
      terA: [0.04, 0.05, 0.09], terB: [0.34, 0.38, 0.46], water: [0.02, 0.05, 0.15], aur: [0.75, 0.88, 1.0],
      A: [9.0, 0.0, 0.6, 0.1], C: [0.005, 0.0, 0.0], D: [1, 0, 0, 0] }),
    outro: spal(5, { skyTop: [0.0, 0.03, 0.04], skyHor: [0.04, 0.13, 0.12], sunCol: [0.6, 0.7, 0.7], sunEl: 0.2,
      terA: [0.01, 0.04, 0.04], terB: [0.03, 0.07, 0.07], water: [0.0, 0.03, 0.035], aur: [0.7, 0.8, 0.8],
      A: [10.0, 0.0, 0.1, 0.2], C: [0.010, 0.25, 0.4], D: [1, 0, 0, 0] })
  };
  // the camera's held shots: x, height, yaw, pitch, roll, focal (times the usual), drift (how much of the
  // usual sway is left), and the C's distance ahead and height
  function shot(o) {
    var c = { x: 0, y: 1.9, yaw: 0, pitch: 0.03, roll: 0, focal: 1, drift: 0.3, cDist: 21, cY: 4.9 };
    for (var k in o) c[k] = o[k];
    return c;
  }
  function mixn(a, b, k) { return a + (b - a) * k; }
  function planDefaults() {
    return { scene: 'emerald', cut: 0, logo: 'glass3d', shapes: false, ridges: true, scope: 'off', look: 0, hyd: null,
      analog: 1, bend: 0, btype: 2, ir: 0, irc: 0, mix: 0, dirt: 0.3, loop: 0.3, trails: 0, stut: 0.2, hue: 0,
      after: 0, linger: 0.45, speed: 1, warp: 0, wtype: 0, feed: 0, fzoom: 0.35, fspin: 0.15, slit: 0, sdir: 0,
      sag: 0, colz: 0, pal: 0, comp: 0, blur: 0, desat: 0, tint: PALE, bright: 1, chroma: 0, snow: 0, pix: 0,
      tunnel: 0, flash: 0, scan: 0, vshift: 0, mfade: 1, repeat: 0, hold: false, bars: false, sec: 0, rev: false,
      cam: shot({}), camT: 0, heave: 1, bell: 1, scopeHue: null, burst: 0 };
  }
  function planB75(t, g, ai, s) {
    var q = planB73(t, g, ai, s), k, r, d, ph;
    var bn = Math.floor((t - 0.26) / 2) + 1, bp = (t - bar(bn)) / 2;   // the bar, and how far through it
    var kk = fe('kick', t), be = s.bellE || 0;        // the kick's level, and the last bell still ringing
    var CLOSE = { y: 2.0, pitch: 0.12, focal: 1.1, cDist: 13, cY: 5.2, drift: 0.3 },
        LOOM = { y: 0.8, pitch: 0.08, focal: 1.0, cDist: 10, cY: 5.6, drift: 0.45 },
        SIDE = { y: 2.6, yaw: 0.3, pitch: 0.04, focal: 1.2, cDist: 16, cY: 4.6, drift: 0.5 },
        WIDE = { y: 3.4, pitch: 0.0, focal: 0.85, cDist: 30, cY: 6, drift: 0.6 },
        SKIM = { y: 0.75, yaw: 0.36, pitch: 0.09, focal: 1.2, cDist: 15, cY: 4.2, drift: 0.5 };
    q.cam = null; q.camT = 0; q.heave = 1; q.bell = 1.4; q.scopeHue = null; q.burst = 0;
    q.sol = 0; q.cyc = 0; q.bleed = 0.25; q.track = 0; q.intf = 0; q.inv = 0; q.drift = 0; q.hitSol = 0; q.hitInv = 0; q.sat = 0.3;
    switch (q.sec) {
    case 1:                                           // the opening, as it was; the tape is not quite steady
      q.cam = shot({ y: 3.2, pitch: 0.02, focal: 0.85, cDist: 70, cY: 6 }); q.bleed = 0; q.sat = 0; q.track = 0.3 * sm(14, 30, t);
      break;
    case 2:                                           // colour arrives all at once at the drop, and settles
      d = t - V.song.drop; k = sm(bar(17), bar(25), t);
      q.cam = shot({ y: mixn(3.2, 2.4, k), pitch: 0.03, focal: 0.9, cDist: mixn(60, 30, k), cY: 5.8, drift: 0.5 });
      q.heave = 1 + 0.25 * g;
      q.cyc = d > 0 ? 0.6 * Math.exp(-d / 4) : 0; q.bleed = 0.5; q.intf = 0.15;
      if (t >= bar(21)) { q.drift = 0.25; q.colz = 0.2 * kk; q.pal = 3; q.burst = 0.3; }
      break;
    case 3:                                           // the descent: the neon city, then violet coming into it
      ph = Math.floor((bn - 25) / 4);
      q.cam = shot(ph % 2 === 0 ? SKIM : { y: 2.2, yaw: -0.12, pitch: 0.05, focal: 0.95, cDist: 24, cY: 5.2, drift: 0.6 });
      q.heave = 1 + 0.6 * g; q.burst = 0.3;
      q.bleed = 0.6; q.intf = 0.1 + 0.2 * g; q.track = 0.2; q.drift = 0.2;
      if (ph === 1) { q.colz = 0.3 * g; q.pal = 1; q.hitSol = 0.5; }            // the growl burns thermal
      if (ph >= 2) { q.scene = 2; q.cut = 7; q.cyc = 0.35 * be; q.bell = 1.8; }
      if (bn === 39) { q.sol = 0.7 * bp; q.drift = 0.6 * bp; }                   // coming apart into the roll
      break;
    case 4:
      if (t < 80.3) {                                 // the stutter roll: every repeated frame in another palette
        q.cam = shot(SKIM); q.sol = 0.5; q.drift = 0.8; q.track = 0.8;
        if (!calm) { q.colz = 0.5; q.pal = Math.floor(hsh(Math.floor((t - bar(40)) / 0.125) + 3) * 4); }
      } else {                                        // the clearing: the bells turn the colours
        q.cam = shot({ y: 3.4, pitch: 0.12, focal: 0.85, drift: 0.5 });
        q.slit = 0.3; q.sdir = 2; q.cyc = 0.2 + 0.4 * be; q.feed = 0.2; q.fzoom = 0.3; q.bleed = 0.5; q.track = 0.2;
      }
      break;
    case 5:                                           // the first place again, through a worse tape
      q.cam = shot({ y: 2.6, pitch: 0.03, focal: 0.9, cDist: 34, cY: 5.5, drift: 0.5 });
      q.heave = 1 + 0.3 * g; q.burst = 0.3; q.track = 0.6; q.bleed = 0.7; q.drift = 0.35; q.colz = 0.22; q.pal = 3;
      q.feed = 0.2; q.fzoom = -0.35;
      break;
    case 6:                                           // deeper
      q.heave = 1 + 0.8 * g; q.burst = 0.3; q.bleed = 0.6; q.track = 0.2;
      if (bn < 53) {
        q.cam = shot({ y: 0.7, yaw: bn < 51 ? 0.3 : -0.3, pitch: 0.08, focal: 1.1, cDist: 13, cY: 4.4, drift: 0.5 });
        q.hitSol = 0.4; q.intf = 0.2; q.hitInv = 0.9; q.drift = 0.3;
      } else if (bn < 57) {                           // the vortex: green night vision one bar, pink the next
        q.irc = bn % 2; q.intf = 0.3; q.hitSol = 0.5; q.slit = 0.3; q.sdir = 3; q.drift = 0.5 * g;
      } else {                                        // it burns thermal and starts to fall apart
        k = sm(bar(57), bar(61), t);
        q.cam = shot({ y: 1.2, pitch: 0.1, focal: 1.3, cDist: 11, cY: 4.6, drift: 0.6 });
        q.colz = 0.3 + 0.3 * g; q.pal = bn % 2 ? 1 : 0; q.fspin = 0.5; q.slit = 0.4; q.sdir = 3;
        q.sol = 0.3 * k; q.track = 0.5 + 0.5 * k; q.drift = 0.6 * k;
      }
      break;
    case 7:                                           // losing the signal: the picture starts to roll
      k = sm(bar(61), bar(65) + 0.1, t);
      q.track = 1; q.bleed = 1; q.drift = 0.5 + 0.5 * k; q.intf = 0.5 * (1 - k);
      if (t >= bar(62)) q.vshift = ((t - bar(62)) * (0.25 + 1.4 * k)) % 1;
      break;
    case 8:
      if (t < 132) { q.bleed = 0; break; }
      if (t < bar(71)) {                              // the rings alone, turning through every colour
        q.cyc = 0.5; q.slit = 0.35; q.sdir = 2; q.bleed = 0.5; q.intf = 0.2 * sm(132, 140, t);
        break;
      }
      r = sm(bar(77), 160, t);
      if (t < bar(75)) {                              // close on the glass as it comes up out of the dark
        q.logo = 'glass3d'; q.shapes = false; q.bell = 2;
        q.cam = shot({ y: 2.4, pitch: 0.25, focal: 1.5, cDist: 7, cY: 4.2, drift: 0.15 });
      } else { q.cam = shot({ y: 0.9, pitch: 0.08, focal: 1.0, cDist: 12, cY: 5.2, drift: 0.4 }); q.camT = 5; q.bell = 1.8; }
      q.sol = 0.6 * r * r; q.intf = 0.3 * r; q.feed = 0.25 * r; q.fzoom = 0.5; q.fspin = 0.4 * r; q.drift = 0.5 * r;
      q.heave = 1 + 0.5 * r * g; q.track = 0.5 * r; q.bleed = 0.4 + 0.4 * r;
      break;
    case 9:                                           // both voices at once
      var dk = bn >= 89 && bn < 92;
      q.heave = 1 + 0.9 * g; q.burst = 0.35; q.bell = 2; q.bleed = 0.6; q.drift = 0.25;
      q.track = 0.2;
      if (dk) { q.drift = 0.4; q.sat = 0.5; break; }   // the liquid bars, as they were
      q.cam = shot([LOOM, SIDE, WIDE][Math.floor((bn - 81) / 2) % 3]);
      q.intf = 0.15 + 0.25 * g; q.cyc = 0.3 * be;
      if (bn >= 85 && bn < 89) { q.colz = 0.15 + 0.15 * g; q.pal = 0; q.scope = 'overlay'; q.look = 0; }
      if (bn >= 92) { q.scene = 6; q.cut = 5; q.colz = 0.3 * g; q.pal = 1; q.hitInv = 0.9; q.slit = 0.3; q.sdir = 0; }
      break;
    case 10: q.bleed = 0.8; q.sat = 0; break;
    case 11:                                          // hardened: from above, then down beside the C
      q.cam = shot(bn < 101 ? { y: 13, pitch: -0.75, focal: 1.0, drift: 0.3 } : { y: 1.0, yaw: 0.3, pitch: 0.1, focal: 1.2, cDist: 13, cY: 4.6, drift: 0.5 });
      q.track = 0.6; q.bleed = 0.6; q.cyc = 0.3; q.drift = 0.3; q.intf = 0.3;
      if (bn >= 103) { q.colz = 0.45; q.pal = 3; }
      break;
    case 12: q.bleed = 0; q.sat = 0; break;           // underwater: as it was
    case 13: q.cyc = 0.3 * be; q.bleed = 0.4; break;   // each bell turns the colours a little
    case 14:
      r = sm(bar(121), bar(128), t);
      q.sol = 0.5 * r * r; q.intf = 0.2 * r; q.drift = 0.4 * r; q.track = 0.4 * r; q.bleed = 0.4;
      break;
    case 15:                                          // the way back: everything, changing every two bars
      ph = Math.floor((bn - 129) / 2);
      q.heave = 1 + 0.7 * g; q.burst = 0.4; q.bell = 2.2; q.bleed = 0.6; q.drift = 0.2;
      q.track = 0.2; q.intf = 0.15 + 0.25 * g; q.sat = 0.5;
      if (ph === 0) { q.scene = 1; q.cam = shot(CLOSE); q.feed = 0.2; q.fzoom = 0.4; q.colz = 0.12; q.pal = 0; }
      else if (ph === 1) { q.scene = 1; q.cam = shot(LOOM); q.hitSol = 0.6; q.hitInv = 0.9; }
      else if (ph === 2) { q.scene = 6; q.cut = 3; q.cam = shot(SIDE); q.cyc = 0.2; q.feed = 0.25; q.fzoom = 0.4; q.fspin = 0.4; }
      else if (ph === 3) { q.scene = 6; q.cut = 3; q.hyd = [0, 'screen']; q.sol = 0.3; q.warp = 0.2; q.wtype = 0; }
      else if (ph < 6) { q.colz = bn % 2 ? 0.4 : 0; q.pal = 1; q.slit = 0.4; q.sdir = 1; q.hitSol = 0.5; }   // the pixel bars, as they were, hotter
      else {                                          // the last four bars: the glass, close, in every colour there is
        k = sm(bar(141), bar(145), t);
        q.scene = 6; q.cut = 2; q.logo = 'glass3d'; q.hyd = [8, 'objects']; q.bell = 2.6;
        q.cam = shot({ y: 2.0, pitch: 0.12, focal: 1.1, cDist: mixn(13, 9, k), cY: 5.2, drift: 0.3 });
        q.cyc = 0.25; q.feed = 0.25; q.fzoom = 0.5; q.fspin = 0.3; q.trails = 0.3; q.hue = 0.7; q.flash = Math.max(q.flash, 0.08 * kk);
        q.intf = 0.3; q.sat = 0.6;
      }
      break;
    case 16:                                          // walking out: the C goes back into the distance
      k = sm(bar(145), bar(149), t);
      q.cam = shot({ y: 2.0, pitch: 0.12 - 0.07 * k, focal: mixn(1.1, 1.0, k), cDist: mixn(13, 40, k), cY: 5.2, drift: 0.3 });
      q.track = 0.5 + 0.4 * k; q.bleed = 0.8; q.sag = 0.3 * k; q.drift = 0.3 + 0.4 * k; q.slit = 0.25; q.cyc = 0.3 * (1 - k); q.desat = 0.2 * k;
      break;
    default:                                          // afterglow; the window closes back to the line
      q.cam = shot({ y: 2.0, pitch: 0.05, focal: 1.0, cDist: 40, drift: 0.4 });
      q.track = 0.6; q.bleed = 0.8; q.cyc = 0.25; q.rev = t >= V.song.close;
      if (q.rev) { q.blur = 0; q.sag = 0; q.mfade = 1 - sm(V.song.end - 1.0, V.song.end, t); }
    }
    return q;
  }
  /* The fourth cut: the third, with its best moments pushed further. More light and depth
     (a glow off the highlights, harder contrast, the C lit from inside), the C made an event
     (out of static, split into rainbow echoes, grown until the land is seen through it),
     worse malfunctions that are part of the motion (rolls that catch on a phrase, the signal
     dropping out before a downbeat, feedback swallowing the picture), a mirror hall made of
     the scene itself in the climax, and more of the view from above over the neon-edged water. */
  function planB76(t, g, ai, s, o) {
    var q = planB75(t, g, ai, s), k, x, r, ph;
    var bn = Math.floor((t - 0.26) / 2) + 1;
    var CLOSE = { y: 2.0, pitch: 0.12, focal: 1.1, cDist: 13, cY: 5.2, drift: 0.3 }, TOP = { y: 13, pitch: -0.75, focal: 1.0, drift: 0.3 };
    function hall() {                                 // four mirrors, and the C itself in each of them: keep the picture clean enough to read
      q.hyd = [15, 'screen']; q.logo = 'glass3d'; q.cam = shot({ y: 2.4, pitch: 0.25, focal: 1.3, cDist: 8, cY: 4.2, drift: 0.15 });
      q.cglow = 1.2; q.con = 0.5; q.bend = 0.05; q.mix = 0; q.trails = 0.12; q.after = 0.12; q.burst = 0.2; q.sol = 0; q.warp = 0; q.feed = 0;
    }
    function gap(at, len) { return t >= at && t < at + len ? Math.min(1, (t - at) / 0.05, (at + len - t) / 0.04) : 0; }
    function roll(at, amt) { x = (t - at) / 0.5; return !calm && x >= 0 && x < 1 ? amt * (1 - x) * (1 - x) : 0; }   // the picture slips and catches
    function runway() {                               // from above: the water's lines run away like a road, in neon edges
      q.cam = shot(TOP); q.hyd = [4, 'screen']; q.colz = 0.3; q.pal = 2; q.track = Math.max(q.track, 0.6); q.cyc = 0.3; q.intf = 0.3; q.drift = 0.3;
    }
    q.con = 0; q.glow = 0; q.cglow = 0;
    switch (q.sec) {
    case 2: q.vshift += roll(bar(21), 0.3); q.glow = 0.3; break;
    case 3:
      q.vshift += roll(bar(29), 0.3) + roll(bar(33), -0.4) + roll(bar(37), 0.3);
      if (bn >= 33) { q.trails = 0.26; q.hue = 0.75; q.cglow = 0.6; q.glow = 0.3; }   // colour hangs behind whatever moves
      if (bn === 39) q.sol *= 0.5;                    // less of it comes apart before the roll, so the roll is the event
      break;
    case 4:
      if (t < 80.3) {
        // the stutter roll, played like a drum roll: the picture repeats in eighth notes for
        // two beats, sixteenths for one, thirty-seconds for the last, slipping one small
        // notch upward on every repeat; the colour changes once a beat and ends in chrome,
        // which is where the clearing begins. One gesture, in order, nothing at random.
        x = Math.min(0.999, Math.max(0, (t - bar(40)) / 2)); k = Math.floor(x * 4);
        q.repeat = k < 2 ? 0.25 : k < 3 ? 0.125 : 0.0625;
        r = k < 2 ? Math.floor(x * 8) : k < 3 ? 4 + Math.floor((x - 0.5) * 16) : 8 + Math.floor((x - 0.75) * 32);   // repeats so far
        q.vshift = calm ? 0 : 0.009 * r;
        q.colz = calm ? 0 : 0.35; q.pal = [3, 1, 0, 2][k];
        q.bend = 0.2; q.mix = 0.2; q.dirt = 0.5; q.sol = 0.15; q.drift = 0.25 + 0.25 * x; q.track = 0.3;
      }
      break;
    case 5: if (bn >= 47) runway(); break;
    case 6:
      if (bn < 53) { q.warp = 0.12 + 0.3 * g; q.wtype = 4; q.heave = 1 + 1.2 * g; q.con = 0.3; }   // the land buckles
      else if (bn >= 59) { k = sm(bar(59), bar(61), t); q.feed = 0.5 + 0.45 * k; q.fzoom = 0.5 + 0.4 * k; q.fspin = 0.5; }   // feedback eats the picture
      break;
    case 7: q.track = 1 + sm(bar(61), bar(65) + 0.1, t); break;
    case 8:
      if (t >= bar(71) && t < bar(75)) {              // the C comes up out of static, lit from inside
        q.snow = 0.85 * (1 - sm(bar(71), bar(73) + 1, t)); q.blur = 0; q.mfade = 1;
        q.cglow = 0.8 * sm(bar(71), bar(72), t); q.con = 0.4; q.glow = 0.4;
      } else if (t >= bar(75)) {                      // and splits into echoes of itself as the riser lifts it
        r = sm(bar(77), 160, t);
        q.cglow = 0.8; q.slit = 0.5 * r; q.sdir = 2; q.after = 0.3 + 0.25 * r; q.trails = 0.2 + 0.3 * r; q.hue = 0.8; q.glow = 0.4;
      }
      break;
    case 9: q.vshift += roll(bar(85), 0.3) + roll(bar(93), -0.4); q.cglow = 0.7; q.glow = 0.3; break;
    case 15:
      ph = Math.floor((bn - 129) / 2);
      q.con = 0.5; q.glow = 0.5; q.cglow = 1.0; q.after = Math.min(q.after, 0.2); q.tunnel = 0.2;
      if (ph === 0) { q.bend *= 0.4; q.mix *= 0.4; q.bright = 0.78; q.con = 0.7; q.colz = 0; q.feed = 0; q.cglow = 1.3; }   // the C first, clear and lit, the city darker behind it
      else if (ph === 2) { runway(); q.feed = 0; q.scene = 5; q.cut = 0.6; }   // over the emerald water, as at 3:14
      else if (ph === 3) hall();
      else if (ph === 4 || ph === 5) { q.track = 1.4; q.vshift += roll(bar(139), 0.4); }
      else if (ph >= 6) {                             // the C comes right up to the glass of the screen, clear, throwing rainbow echoes outward
        k = sm(bar(141), bar(145), t);
        q.cam = shot({ y: mixn(2.0, 2.4, k), pitch: mixn(0.12, 0.25, k), focal: mixn(1.1, 1.5, k), cDist: mixn(13, 6.5, k), cY: mixn(5.2, 4.2, k), drift: 0.2 });
        q.hyd = null; q.bend = 0.04; q.mix = 0.04; q.burst = 0.45; q.cglow = 1.2; q.feed = 0.4; q.fzoom = 0.6; q.fspin = 0.05;
        q.cyc = 0.15; q.intf = 0.25; q.trails = 0.15; q.after = 0.15; q.con = 0.6; q.glow = 0.6; q.bright = 0.95;
        if (t > bar(145) - 0.8) { r = sm(bar(145) - 0.8, bar(145), t); q.feed = 0.4 + 0.55 * r; q.fzoom = 0.6 + 0.3 * r; }   // and the feedback takes it
      }
      break;
    }
    // three times the signal all but goes, and comes back on the downbeat
    k = (o && o.noGap33 ? 0 : gap(bar(33) - 0.36, 0.36)) + gap(bar(89) - 0.36, 0.36) + (o && o.noGap137 ? 0 : gap(bar(137) - 0.36, 0.36));
    if (k > 0 && !calm) {
      q.snow = Math.max(q.snow, 0.75 * k); q.bright *= 1 - 0.7 * k; q.track = 2 * k + q.track * (1 - k);
      q.desat = Math.max(q.desat, 0.6 * k); q.sat *= 1 - k;
    }
    return q;
  }
  /* The fifth cut (build 80): the fourth, seen from more places, with its scenes turning into
     one another. The camera tips the horizon on end, looks straight up at the C, looks back at
     where it has been, watches the land go by sideways, flies through the opening of the C and
     passes close by single pieces of glass that the light really goes through. Blacks are deep
     under the colour. The signal goes wrong in more ways (bands at different exposures, a band
     broken into slipped blocks, the tape running unevenly, highlights smearing), and it can
     leave one part of the picture alone while it wrecks the rest. Scenes change by something
     happening to the picture: the last frame stays burned into the next, a rolling picture
     brings the new one in behind its seam, the colours slam together on a downbeat, a glass
     object fills the frame and the frosted bar is the view through it, and in the climax the
     scene is found to be one room of a mirror hall that the camera then falls back into. */
  function planB80(t, g, ai, s, o) {
    var q = planB76(t, g, ai, s, { noGap33: true, noGap137: o && o.x83 }), k, x, e, r, d, ph, PI = Math.PI, nx = o && o.x82;   // (nx: the sixth cut does these parts its own way)
    var bn = Math.floor((t - 0.26) / 2) + 1;
    var kk = fe('kick', t);
    var SKIM = { y: 0.75, yaw: 0.36, pitch: 0.09, focal: 1.2, cDist: 15, cY: 4.2, drift: 0.5 },
        LOOM = { y: 0.8, pitch: 0.08, focal: 1.0, cDist: 10, cY: 5.6, drift: 0.45 },
        HALL = { y: 2.4, pitch: 0.25, focal: 1.3, cDist: 8, cY: 4.2, drift: 0.15 };
    function ghost(at, amt, len) {                    // the last picture before a cut stays burned into what follows
      if (t >= at - 1 && t < at + len) { q.snap = at; if (t >= at) { x = 1 - (t - at) / len; q.burn = amt * x * x; } }
    }
    function rollIn(at, len) {                        // the picture rolls, and the next scene comes in behind the seam
      if (calm || t < at - 1 || t >= at + len) return;
      q.snap = at;
      if (t >= at) { x = (t - at) / len; q.wipe = 1; q.vshift = x * x * (3 - 2 * x); }
    }
    function slam(at) { d = t - at; if (d >= 0 && d < 1.5) q.drift += 5 * Math.exp(-d * 5); }   // three colours, far apart, come together on the beat
    q.blk = q.rev ? 0 : 0.35;
    switch (q.sec) {
    case 2:                                           // one piece of glass comes up close, and hangs there when the kick stops
      if (bn >= 22) {
        x = Math.min(1, (t - bar(22)) / (47.3 - bar(22))); e = 1 - (1 - x) * (1 - x);
        q.hero = { x: mixn(-2.4, -1.5, e), y: 2.5, z: mixn(24, 3.0, e), r: 1.5 * Math.min(1, x * 6), kind: 3, thru: 1 };
        if (t > 47.27) { q.bend = 0; q.mix = 0.04; q.bright = 0.85; }
      }
      ghost(bar(25), 0.9, 3.5);
      break;
    case 3:
      ghost(bar(25), 0.9, 3.5);
      if (!nx) rollIn(bar(33), 0.7);
      if (bn < 33) { if (nx) break;                                  // the horizon tips up on end, holds, and goes on over until the city hangs from the sky
        e = sm(bar(27), bar(29), t); r = (PI / 2) * (e + sm(bar(31), bar(33), t));
        q.cam = shot({ y: mixn(0.75, 1.7, e), yaw: 0.36 * (1 - e), pitch: 0.09, focal: mixn(1.2, 1.0, e), cDist: 15, cY: 4.4, drift: 0.4, roll: r });
        q.con = 0.4 * e; q.blk = 0.35 + 0.35 * e;
      } else if (bn < 35) {                           // a piece of glass passes close by; the signal breaks above and below it and leaves it alone
        x = (t - bar(33)) / 4;
        q.cam = shot({ y: 2.2, pitch: 0.06, focal: 1.0, cDist: 26, cY: 5.4, drift: 0.2 });
        q.hero = { x: mixn(2.3, 1.9, x), y: 2.7, z: mixn(18, -1.2, x), r: 1.7, kind: 8, thru: 1 };
        q.zone = [0.2, 0.8, 0.06]; q.brk = 0.8; q.xband = 0.7; q.track = 1.0; q.bell = 2.2;
        q.mix = 0.04; q.bend = 0.04; q.scope = 'off';
      } else if (bn < 37) {                           // under the C: it comes over the top of us, lit, throwing its colours
        e = sm(bar(35), bar(37), t);
        q.cam = shot({ y: 0.8, pitch: mixn(0.1, 1.0, e), focal: mixn(1.0, 0.8, e), cDist: mixn(16, 2.6, e), cY: 4.8, drift: 0.2 });
        q.cglow = 1.2; q.rays = 0.7 * e; q.scope = 'off'; q.mix = 0.08;
      } else if (bn < 39 && !nx) {                    // the land going by sideways, like from a train
        q.cam = shot({ x: -3, y: 1.1, yaw: 1.35, pitch: 0.07, focal: 1.0, drift: 0.3 });
        q.smear = 0.6; q.xband = 0.5; q.scope = 'off';
      } else q.cam = shot(SKIM);
      break;
    case 4:
      if (t < 80.3) {
        // the stutter roll, without a single held frame: on every hit (eighth notes for two
        // beats, sixteenths for one, thirty-seconds for the last) the picture jumps up a notch
        // and settles, its colours pull apart and close again, and the palette changes; the
        // world never stops moving underneath. The last beat goes to chrome, where the clearing begins.
        x = Math.min(0.999, Math.max(0, (t - bar(40)) / 2)); k = Math.floor(x * 4);
        d = k < 2 ? x * 8 : k < 3 ? 4 + (x - 0.5) * 16 : 8 + (x - 0.75) * 32;   // hits so far, and how far into this one
        r = Math.floor(d); e = 1 - (d - r); e = e * e;
        q.repeat = 0; q.hold = false;
        q.vshift = calm ? 0 : 0.012 * r + (k < 2 ? 0.07 : k < 3 ? 0.045 : 0.025) * e;
        q.colz = calm ? 0 : k < 3 ? 0.35 : 0.35 + 0.25 * (x - 0.75) * 4; q.pal = k < 2 ? [3, 1][r % 2] : k < 3 ? [0, 1, 0, 3][r % 4] : 2;
        q.drift = 0.25 + 0.25 * x + 0.9 * e; q.flash = Math.max(q.flash, k < 3 ? 0.07 * e : 0);
        q.con = 0.45; q.blk = 0.7; q.sat = 0.5;
      } else {                                        // the clearing: one great crystal in an empty place, the bells in it
        e = sm(80.3, bar(45), t);
        q.blk = 1; q.con = 0.6; q.bright = 0.75; q.feed = 0; q.bell = 2.4; q.smear = 0.4;
        q.cam = shot({ y: 3.0, pitch: 0.1, focal: 0.9, drift: 0.4 });
        q.hero = { x: mixn(1.7, 0.3, e), y: 3.3, z: mixn(10, 4.6, e), r: 2.0, kind: 8, thru: 1 };
      }
      break;
    case 5:                                           // a worse tape: it runs unevenly, in bands; the camera rises until it is looking down
      q.wow = 0.9; q.xband = 0.6;
      if (bn < 47) {
        e = sm(bar(45), bar(47), t);
        q.cam = shot({ y: mixn(2.6, 13, e), pitch: mixn(0.03, -0.75, e), focal: mixn(0.9, 1.0, e), cDist: 34, cY: 5.5, drift: mixn(0.5, 0.3, e) });
      } else q.cam = shot({ y: 13, pitch: -0.75, focal: 1.0, drift: 0.3, roll: 0.14 * (t - bar(47)) });   // and the road turns under us
      break;
    case 6:
      q.blk = 0.5;
      if (bn >= 51 && bn < 53 && !nx) {               // banking hard over the buckling land, one way and then the other
        x = bn < 52 ? 1 : -1;
        q.cam = shot({ y: 0.9, yaw: -0.3 * x, pitch: 0.08, focal: 1.1, cDist: 13, cY: 4.4, drift: 0.5, roll: 0.65 * x });
      } else if (bn >= 53 && bn < 57) {               // the vortex turns the camera right over, once, faster as it goes
        x = (t - bar(53)) / 8;
        q.cam = shot({ roll: 2 * PI * Math.pow(x, 1.5), drift: 0.3 });
      } else if (bn >= 57) { k = sm(bar(57), bar(61), t); q.brk = 0.3 + 0.3 * k; }
      break;
    case 7: k = sm(bar(61), bar(65) + 0.1, t); q.brk = 0.7; q.xband = 0.6 * (1 - k); break;
    case 8:
      if (t >= 132 && t < bar(71)) { q.blk = 0.6; q.smear = 0.6; }
      ghost(bar(71), 0.9, 4);                         // the rings stay on the tube as the C comes up through them
      if (t >= bar(71) && t < bar(75)) { q.cclear = 1; q.rays = 0.7 * sm(bar(72), bar(75), t); q.blk = 0.5; }   // the static clears around the C first
      else if (t >= bar(75)) {                        // the riser takes us in under it, until it stands over us
        k = sm(bar(76), 159.6, t);
        q.cam = shot({ y: mixn(0.9, 0.7, k), pitch: mixn(0.08, 0.9, k), focal: mixn(1.0, 0.82, k), cDist: mixn(12, 3.0, k), cY: mixn(5.2, 5.4, k), drift: 0.3 });
        q.camT = t < bar(77) ? 5 : 0; q.rays = 0.4; q.blk = 1; q.con = 0.5; q.bright *= 0.8; q.sol *= 0.4;
      }
      break;
    case 9:
      slam(bar(81)); q.blk = 0.5;
      if (bn >= 83 && bn < 85 && !nx) {               // banking from side to side
        x = Math.cos((t - bar(83)) * PI / 2);
        q.cam = shot({ y: 2.6, yaw: 0.3 * x, pitch: 0.04, focal: 1.2, cDist: 16, cY: 4.6, drift: 0.4, roll: 0.5 * x });
      } else if (bn >= 85 && bn < 87) {               // looking back at the C as it is left behind
        x = (t - bar(85)) / 4;
        q.cam = shot({ y: 1.6, yaw: PI, pitch: 0.1, focal: 1.0, cDist: -mixn(5, 22, x), cY: 5.0, drift: 0.3 }); q.rays = 0.6;
      } else if (bn >= 87 && bn < 89) {               // and up, over the whole of it
        e = sm(bar(87), bar(89), t);
        q.cam = shot({ y: mixn(3.4, 9, e), pitch: mixn(0.0, -0.4, e), focal: 0.85, cDist: 30, cY: 6, drift: 0.5 });
      } else if (bn >= 92) {                          // one piece of glass comes straight at us until there is nothing else
        x = sm(bar(93), bar(96), t);
        q.cam = shot({ y: LOOM.y, pitch: LOOM.pitch, focal: 1.0, cDist: LOOM.cDist, cY: LOOM.cY, drift: 0.45 * (1 - x), roll: 0.3 * Math.sin((t - bar(92)) * PI / 4) * (1 - x) });
        if (x > 0) q.hero = { x: mixn(1.6, 0.0, x), y: mixn(2.4, 1.1, x), z: mixn(22, 1.0, x * x), r: 2.2 * Math.min(1, x * 8), kind: 3, thru: 1 };
      }
      break;
    case 10:                                          // the muffled bar is the view through that glass
      q.cam = shot({ y: LOOM.y, pitch: LOOM.pitch, focal: 1.0, cDist: LOOM.cDist, cY: LOOM.cY, drift: 0 });
      q.hero = { x: 0, y: 1.1, z: 1.0, r: 2.2, kind: 3, thru: 1 };
      break;
    case 11:
      q.xband = 0.5;
      if (bn < 101) q.cam = shot({ y: 13, pitch: -0.75, focal: 1.0, drift: 0.3, roll: 0.11 * (t - 192.2) });   // the road turns like the hand of a clock
      break;
    case 12:                                          // underwater, as it was; the tape sways, and one thing drifts through
      q.wow = 0.6; q.blk = 0;
      if (bn >= 109 && !nx) {
        x = (t - bar(109)) / 8;
        q.hero = { x: mixn(6, -4.5, x), y: 2.6 + 0.4 * Math.sin(t * 0.5), z: 6.5, r: 1.3 * Math.min(1, 5 * x, 5 * (1 - x)), kind: 6, thru: 1 };
      }
      ghost(bar(113), 0.75, 5);
      break;
    case 13:                                          // before dawn: the blue still on the tube, a crystal hanging in the first light
      ghost(bar(113), 0.75, 5);
      k = sm(bar(113), bar(121), t);
      q.blk = 1; q.con = 0.5; q.bright = 0.78; q.smear = 0.5; q.bell = 2.4;
      q.cam = shot({ y: 2.2, pitch: 0.2, focal: 0.9, drift: 0.3 });
      q.hero = { x: mixn(-2.6, -1.6, k), y: 3.1, z: mixn(9, 5, k), r: 1.8, kind: 8, thru: 1 };
      break;
    case 14: r = sm(bar(121), bar(128), t); q.blk = 0.9; q.con = 0.4; q.bright *= 0.88; q.rays = 0.5 * r; break;
    case 15:
      if (nx) break;
      ph = Math.floor((bn - 129) / 2);
      slam(256.2); q.blk = 0.6;
      if (ph === 0) q.rays = 0.5;
      else if (ph === 1) {                            // straight at the C, and through the opening in it
        x = (t - bar(131)) / 4;
        q.cam = shot({ x: 0.5, y: 4.8, pitch: 0.0, focal: 0.85, cDist: mixn(13, -4, x * x), cY: 4.8, cTurn: 0, drift: 0.1 });
        q.logo = 'orb'; q.cglow = 1.4; q.rays = 0.8 * (1 - x);
      } else if (ph === 2) {                          // over the water, the road turning; then the picture falls into itself...
        x = sm(bar(134), bar(135), t);
        q.cam = shot({ y: 13, pitch: -0.75, focal: 1.0, drift: 0.3, roll: 0.2 * (t - bar(133)) });
        q.feed = 0.85 * x; q.fzoom = 0.6; q.fspin = 0.3 * x;
      } else if (ph < 6) {
        // ...and is one room of a hall of mirrors. We pull back until the hall is five rooms
        // across, and then fall into the middle one, turning once over, until it is the world again.
        q.logo = 'glass3d'; q.hyd = [16, 'screen'];
        q.cglow = 1.2; q.con = 0.5; q.bend = 0.05; q.mix = 0; q.trails = 0.12; q.after = 0.12; q.burst = 0.2; q.sol = 0; q.warp = 0; q.feed = 0;
        q.colz = 0; q.slit = 0; q.track = 0.3; q.blk = 1; q.smear = 0.4;
        if (ph > 3) { q.scene = 6; q.cut = 3; q.bright = 0.8; q.con = 0.7; }
        if (ph === 3) { e = sm(bar(135), bar(137) - 0.5, t); q.cam = shot(HALL); }
        else {
          e = 1 - sm(bar(137), bar(141), t);
          q.cam = shot({ y: 2.4, pitch: 0.25, focal: 1.3, cDist: 8, cY: 4.2, drift: 0.15, roll: 2 * PI * (1 - e) });
          q.cyc = 0.35; q.hitSol = 0.35; q.intf = 0.3;
        }
        q.hz = Math.exp(Math.log(5) * e) * (1 - 0.05 * kk * e);
      } else {                                        // arriving: the C right up against the glass of the screen
        k = sm(bar(141), bar(145), t);
        q.cam = shot({ y: 2.4, pitch: 0.25, focal: mixn(1.3, 1.5, k), cDist: mixn(8, 6.0, k), cY: 4.2, drift: 0.2 });
        q.rays = 0.8;
      }
      break;
    case 16:
      k = sm(bar(145), bar(149), t);
      q.wow = 0.7 * k; q.objs = 1 - sm(bar(146), bar(148), t);
      break;
    case 17: q.objs = 0; q.wow = 0.7; break;          // nothing comes between us and the end
    }
    if (calm && q.cam) q.cam.roll = 0;
    return q;
  }
  /* The sixth cut (build 82): the fifth, with its effects made to cause one another, and its
     camera made to travel instead of turning the world on its side. The glass changes the
     picture: when a piece of it goes by, the picture stays split into its spectrum. At the
     first drop the song's own wave grows until it is bigger than the land, the land goes dark
     behind it, and for two bars there is only a country made of its lines; then the ground
     comes back up from the bottom of the picture and it is somewhere else. Nothing flips to
     its negative any more: the off-beat hits tear strips out of the picture, and the bright
     parts flip colour while the blacks stay black. The signal fails in more ways that lead
     somewhere: the hold slips and catches, the picture leans over, the old picture goes on
     playing in the part that has not come back yet, and twice the whole picture collapses to
     a line that the next thing opens out of. In the climax the C stands in the sea as tall as
     a tower and we fly through it; the other side is the neon water, which turns out to be
     the door at the end of a corridor of mirrors; we fly down the corridor and the door opens
     on the C. */
  function planB82(t, g, ai, s, o) {
    var q = planB80(t, g, ai, s, { x82: true, x83: o && o.x83 }), k, x, e, r, d, ph, n, i, PI = Math.PI;
    var bn = Math.floor((t - 0.26) / 2) + 1, bp = (t - bar(bn)) / 2;
    var kk = fe('kick', t), be = s.bellE || 0;
    var TOP = { y: 13, pitch: -0.75, focal: 1.0, drift: 0.3 };
    function ghost(at, amt, len, hue) {               // the last picture before a cut, burned hard into what follows, in other colours
      if (t >= at - 1 && t < at + len) { q.snap = at; q.burnHue = hue; q.burnHard = 1; q.burn = t >= at ? amt * Math.pow(1 - (t - at) / len, 1.3) : 0; }
    }
    function slips(t0, t1, every, amt) {              // the vertical hold slips and catches, one way and then the other
      if (calm || t < t0 || t >= t1) return 0;
      x = (t - t0) / every; i = Math.floor(x); x -= i;
      return amt * Math.pow(1 - x, 3) * (i % 2 ? -1 : 1);
    }
    // the off-beat hits no longer flip the picture to its negative: they tear strips out of it,
    // and the bright parts flip to their opposite colours while the blacks stay where they are
    if (q.hitInv) { q.hitRip = 1.0; q.hitFlip = 0.8; }
    q.hitInv = 0; q.inv = 0;
    switch (q.sec) {
    case 3:
      if (bn < 27) {                                  // the drop: the glass that hung there goes by us, and the picture stays in the colours it made
        d = t - bar(25);
        if (d < 0.7) { x = d / 0.7; q.hero = { x: mixn(0.9, 2.1, x), y: mixn(1.4, 1.0, x), z: mixn(2.8, -1.6, x), r: 1.5, kind: 3, thru: 1 }; }
        q.split = 1.3 * Math.exp(-d * 0.8); q.splitA = 0.3 + 0.4 * d; q.blk = 0.8; q.con = 0.35;
      } else if (bn < 33) {
        // the wave: it grows until it is bigger than the land (27, 28), the land goes dark behind it from the
        // sky down, and for two bars (29, 30) there is nothing but a country made of its lines, coming at us and
        // leaving every colour behind it; then (31, 32) the ground comes back up from the bottom, and it is a new place
        k = sm(bar(27), bar(29), t); e = sm(bar(31), bar(33) - 0.4, t);
        q.scope = 'overlay'; q.look = bn < 29 ? 1 : 2;
        q.sgain = bn < 29 ? 1 + 1.6 * k : mixn(1.7 + 0.7 * g, 1.4, e); q.sthick = 0.4 * k * (1 - 0.5 * e);
        q.scopeHue = 0.11 * t;                        // (its lines turn through every colour as they come)
        q.cover = [1, e > 0 ? mixn(-0.12, 1.2, e) : mixn(1.2, -0.12, k)];
        if (bn >= 29) { q.scene = 2; q.cut = 0; q.cam = shot({ y: 1.3, pitch: 0.06, focal: 1.0, cDist: 26, cY: 5.4, drift: 0.3 }); q.speed = 1.8; }
        q.trails = (0.22 + 0.15 * k) * (1 - 0.5 * e); q.hue = mixn(0.9, 0.6, e); q.after = 0.25; q.linger = 0.5;
        q.feed = 0.22 * k * (1 - 0.7 * e); q.fzoom = 0.55; q.fspin = 0.05;
        q.cyc = 0; q.colz = 0; q.hitSol = 0; q.sol = 0; q.tunnel = 0; q.bend = mixn(q.bend, 0.05 + 0.1 * g, k); q.mix = mixn(q.mix, 0, k);
        q.intf *= 1 - k; q.bleed = mixn(0.6, 0.3, k); q.warp = 0;
        q.hitRip = 0.9; q.blk = 0.6 + 0.4 * k; q.con = 0.4; q.glow = 0.4;
      } else if (bn >= 37 && bn < 39) {               // skimming past one enormous piece of glass; when it has gone by, the picture is still split
        x = (t - bar(37)) / 4;
        q.cam = shot({ y: 1.3, yaw: 0.5, pitch: 0.12, focal: 0.95, cDist: 40, cY: 6, drift: 0.2 });
        q.hero = { x: 5.2, y: 3.6, z: mixn(26, -5.5, x), r: 4.2, kind: 8, thru: 1 };
        q.scope = 'off'; q.mix = 0.05; q.bend = 0.05; q.split = 1.3 * sm(0.5, 0.85, x); q.splitA = 0.2;
      } else if (bn === 39) { q.split = 1.3 * (1 - 0.6 * bp); q.splitA = 0.2 + bp; }
      break;
    case 4:
      if (t >= 80.3) {                                // the crystal stands clear of the emblem, to one side
        e = sm(80.3, bar(45), t);
        q.hero = { x: mixn(-3.6, -2.3, e), y: 3.0, z: mixn(10, 4.4, e), r: 2.2, kind: 8, thru: 1 };
        if (t >= bar(45) - 1) q.snap = bar(45);
      }
      break;
    case 5:                                           // the first place comes back from the top of the picture down; below the line the clearing is still playing, in pieces
      x = sm(bar(45), bar(47) - 0.6, t);
      if (x < 1 && !calm) { q.snap = bar(45); q.under = 1; q.zone = [1.1 - 1.36 * x, 1.5, 0.02]; q.brk = 0.9; q.track = Math.max(q.track, 1.5); }
      break;
    case 6:
      if (bn < 53) {                                  // something huge and dark crosses the storm of colour, with the storm inside it
        x = (t - bar(49)) / 8;
        q.hero = { x: mixn(4.6, -3.6, x), y: 3.0 + 0.3 * Math.sin(t * 0.7), z: mixn(11, 6.5, x), r: 3.0 * Math.min(1, x * 8, (1 - x) * 8), kind: 8, thru: 1 };
        q.mix = 0.1; q.bend = 0.12 + 0.2 * g; q.loop = 0.3;
      } else if (bn >= 57) {
        // the stripes do not just sit there: the hold slips and catches, harder every bar; the picture leans
        // over; it comes apart into its spectrum; and on the last beat the whole of it collapses to a line
        k = sm(bar(57), bar(61), t);
        q.vshift += slips(bar(57), bar(61) - 0.5, 1.0, 0.08 + 0.3 * k);
        q.hskew = 0.9 * k * k; q.split = 1.5 * k; q.splitA = 1.57;
        q.collapse = sm(bar(61) - 0.42, bar(61) - 0.04, t);
      }
      break;
    case 7:                                           // the test pattern opens out of that line; at the end it collapses to the one that is left in the dark
      q.collapse = Math.max(1 - sm(bar(61), bar(61) + 0.3, t), sm(bar(65) - 0.5, bar(65) - 0.03, t));
      q.vshift += slips(bar(61) + 1, bar(63), 2.0, 0.2);
      break;
    case 8:
      if (t >= bar(71) - 1) ghost(bar(71), 1.1, 4.5, 2.6);   // the rings stay on the tube, in other colours, over the static the C comes out of
      if (t >= bar(71)) q.cmask = 1;                  // the wave goes behind the glass, and comes out at its edges in separate colours
      if (t >= bar(77)) {                             // the riser pulls the three colours further and further apart; the drop slams them together
        r = sm(bar(77), 159.6, t);
        q.hyd = null; q.slit = 0; q.feed = 0.12 * r; q.sol = 0.12 * r * r; q.after = 0.22; q.trails = 0.22; q.mix = 0.1; q.bend = 0.15 * r;
        q.drift = 0.5 * r + 2.2 * r * r; q.bleed = 0.4; q.intf = 0.15 * r;
        if (t >= bar(78)) q.scope = 'off';            // nothing but the three of it, coming apart
      }
      break;
    case 9:
      if (bn >= 83 && bn < 85) {                      // down until the water is all there is, going by underneath
        e = sm(bar(83), bar(85), t);
        q.cam = shot({ y: mixn(1.8, 0.45, e), pitch: mixn(0.02, -0.24, e), focal: mixn(1.0, 1.5, e), cDist: 30, cY: 6, drift: 0.2 });
        q.speed = 1.3 + 1.3 * e;
      }
      break;
    case 11:
      if (bn >= 101) {                                // down out of the sky and in between the lines of light, lower and faster, until we go under
        e = sm(bar(101), bar(105) - 0.2, t);
        q.cam = shot({ y: mixn(13, 0.5, e), pitch: mixn(-0.75, 0.0, Math.pow(e, 0.7)), focal: mixn(1.0, 0.8, e), drift: 0.3 * (1 - e), roll: 0.887 * (1 - e) });
        q.hyd = [4, 'screen']; q.scope = 'off'; q.colz = 0.3; q.pal = 2; q.speed = 1 + 1.6 * e;
      }
      ghost(bar(105), 1.0, 6, 1.8);
      break;
    case 12:                                          // the lines of light are still on the tube when we are under the water
      ghost(bar(105), 1.0, 6, 1.8);
      if (t >= bar(113) - 1) ghost(bar(113), 1.1, 6, 2.4);
      break;
    case 13:
      // the camera does not move. Every bell leaves another horizon above the last, in its own colour,
      // and the emblem with it, until the sky is ruled with them
      ghost(bar(113), 1.1, 6, 2.4);
      n = 0; r = SH.data.bells;
      for (i = 0; i < r.length && r[i][0] <= t; i++) if (r[i][0] >= bar(113)) n++;
      q.echo = 0.6 + 0.4 * be; q.echoN = Math.min(5, 0.4 + n / 6); q.echoD = 0.04 + 0.022 * sm(bar(113), bar(121), t);
      k = sm(bar(113), bar(121), t);
      q.hero = { x: mixn(-3.2, -2.1, k), y: 3.0, z: mixn(8, 4.2, k), r: 2.1, kind: 8, thru: 1 };
      break;
    case 14: k = 1 - sm(bar(121), bar(124), t); if (k > 0) { q.echo = 0.7 * k; q.echoN = 5; q.echoD = 0.062 + 0.05 * (1 - k); } break;   // and they drift up and away
    case 15:
      ph = Math.floor((bn - 129) / 2);
      d = t - 256.2; if (d < 1.5) q.drift += 5 * Math.exp(-d * 5);
      q.blk = 0.6;
      if (ph < 2) {
        // the C stands in the sea ahead, as tall as a tower. We go straight at it, rising, for four bars;
        // its edges leave the picture, and we pass through the middle of it
        x = Math.min(1, d / (bar(133) - 256.2));
        e = 4 * 3.6 + 0.4; r = 44 * Math.pow(1 - x, 1.15) - 1.5 * x; k = mixn(2.6, e, sm(0, 0.85, x));
        q.scene = 1; q.cut = 0; q.logo = 'glass3d'; q.cscale = 3.6; q.cmask = 1;
        q.cam = shot({ x: -2.4 * sm(0.25, 0.85, x), y: k, pitch: Math.atan2(e - k, Math.max(r, 9)) * 0.85, focal: 0.85, cDist: r, cY: e, cTurn: 0, drift: 0.05 });
        q.cglow = mixn(1.4, 0.15, sm(0.2, 0.65, x)); q.rays = 0.6 * (1 - sm(0.3, 0.7, x)); q.bright = 0.8; q.con = 0.7; q.blk = 0.9; q.colz = 0; q.feed = 0;
        k = 0.5 * (1 - sm(0.2, 0.6, x));              // the nearer it comes, the less stands between us and it
        q.hitSol = 0.3; q.bend *= k; q.mix *= k; q.burst *= 2 * k; q.speed = 1.4 + 1.2 * x;
      } else if (ph === 2) {                          // through: the other side is the water from above, in lines of light, and the picture is still in the glass's colours
        d = t - bar(133); x = sm(bar(134), bar(135), t);
        q.scene = 5; q.cut = 0; q.cam = shot({ y: 13, pitch: -0.75, focal: 1.0, drift: 0.3, roll: 0.2 * d });
        q.hyd = [17, 'screen']; q.hv = { door: 1, z: 0, n: 2, ox: 0, oy: 0, edge: 1, trail: 0 };
        q.split = 1.9 * Math.exp(-d * 0.8); q.splitA = 1.2 + 0.3 * d;
        q.feed = 0.6 * x; q.fzoom = 0.6; q.fspin = 0.3 * x;
      } else if (ph < 6) {
        // ...which is the door at the far end of a corridor of mirrors: it draws away from us (135, 136),
        // and then we fly down the corridor, faster all the time, until the door comes up and opens on the C
        q.logo = 'glass3d'; q.hyd = [17, 'screen'];
        q.con = 0.5; q.bend = 0.05; q.mix = 0; q.trails = 0.12; q.after = 0.12; q.burst = 0.2; q.sol = 0; q.warp = 0; q.feed = 0;
        q.slit = 0; q.track = 0.3; q.blk = 1; q.smear = 0.4;
        if (ph === 3) {
          d = t - bar(135); e = sm(bar(135), bar(137) - 0.5, t);
          q.scene = 5; q.cut = 0; q.cam = shot({ y: 13, pitch: -0.75, focal: 1.0, drift: 0.3, roll: 0.2 * (t - bar(133)) });
          q.colz = 0.3; q.pal = 2; q.cyc = 0.3; q.intf = 0.3; q.drift = 0.3;
          q.feed = 0.6 * (1 - sm(0, 1.4, d)); q.fzoom = 0.6; q.fspin = 0.3;
          q.hv = { door: Math.exp(Math.log(0.17) * e), z: 0.3 * d * e, n: 2, ox: 0.05 * e * Math.sin(d * 0.9), oy: 0.035 * e * Math.sin(d * 1.3 + 1), edge: 1, trail: 0.5 * e };
        } else {
          d = t - bar(137); x = d / 8;
          q.scene = 6; q.cut = 0; q.cam = shot({ y: 2.4, pitch: 0.25, focal: 1.3, cDist: 8, cY: 4.2, drift: 0.15 });
          q.colz = 0; q.cglow = 1.2; q.bright = 0.8; q.con = 0.7; q.cyc = 0.35; q.hitSol = 0.35; q.intf = 0.3;
          q.hv = { door: 0.17 * Math.exp(Math.log(1 / 0.17) * Math.pow(x, 2.4)), z: 1.2 + 0.6 * d + 0.1 * d * d + 0.04 * kk, n: 2,
                   ox: 0.05 * (1 - x) * Math.sin((d + 4) * 0.9), oy: 0.035 * (1 - x) * Math.sin((d + 4) * 1.3 + 1), edge: 0.15 * (1 - x), trail: 0.55 * (1 - sm(0.82, 1, x)) };
        }
      } else {                                        // arriving: the C right up against the glass of the screen
        k = sm(bar(141), bar(145), t);
        q.cam = shot({ y: 2.4, pitch: 0.25, focal: mixn(1.3, 1.5, k), cDist: mixn(8, 6.0, k), cY: 4.2, drift: 0.2 });
        q.rays = 0.8;
      }
      break;
    }
    if (calm && q.cam) q.cam.roll = 0;
    return q;
  }
  /* The seventh cut (build 83): the sixth, with five passages made again and the rest left alone.
     - 1:36 to 1:52 is a tape recorded over itself. Four programmes follow one another (the void,
       the neon city, the water from above, the C close up), and bands of the screen go on showing
       moments of the earlier ones. Each off-beat bass hit makes more bands stick and knocks the
       stuck ones sideways; in the gaps between hits rainbow afterimages pile up, and the next hit
       wipes them; the hats pull one colour out of place; glass stays clear in the middle of it.
       The tape gets worse at putting the picture back, until every band has run into a stripe,
       and those are the stripes of the next passage.
     - The riser before 2:40 no longer spends the drop: the picture is pressed into a narrowing
       band that leans and slips, and the whole screen only comes back when the bass does.
     - 4:04 to 4:15 is the wave, not the kaleidoscope: the city goes dark behind it, another copy
       of it is stacked on with every other beat, the stack bends and tears, and all of it is
       pressed into the one white line the film began with. Dark. The hat lights the line. The
       drop opens on a whole picture at once.
     - The climax's hall of mirrors is the fifth cut's and the sixth's together: the flat wall of
       mirrored rooms comes first, its rooms swing back into the walls of the corridor, and we go
       down the corridor into the C. The static before it is in every other room, not over all. */
  function planB83(t, g, ai, s) {
    var q = planB82(t, g, ai, s, { x83: true }), k, x, e, r, d, ph, n, u, m, PI = Math.PI;
    var bn = Math.floor((t - 0.26) / 2) + 1, bp = (t - bar(bn)) / 2, beat = (t - 0.26) / 0.5;
    var kk = fe('kick', t), he = s.hatE || 0, hb = s.burstE || 0;
    var DROP = 256.23;
    function slips(t0, t1, every, amt) {              // the vertical hold slips and catches, one way and then the other
      if (calm || t < t0 || t >= t1) return 0;
      var sx = (t - t0) / every, si = Math.floor(sx); sx -= si;
      return amt * Math.pow(1 - sx, 3) * (si % 2 ? -1 : 1);
    }
    function gap(at, len) { return t >= at && t < at + len ? Math.min(1, (t - at) / 0.05, (at + len - t) / 0.04) : 0; }
    q.hatChroma = 0;
    switch (q.sec) {
    case 3: q.hatChroma = 0.007; break;               // the hats pull the red and the blue a little apart
    case 6:
      if (t < bar(57) + 1.2) {
        x = Math.min(1, Math.max(0, (t - bar(49)) / 16));   // how far through the tape we are
        ph = Math.min(3, Math.floor(x * 4));
        m = { stick: [0.8, 1.0, 1.25, 2.0][ph], hold: [[0.35, 0.9], [0.5, 1.3], [0.8, 1.9], [2, 4]][ph], jolt: 0.1 + 0.22 * x, slip: 0.04 + 0.16 * x,
              regen: 0.1 + 0.45 * x, all: [0, 0.2, 0.4, 0.6][ph], hue: 0.5 + 1.1 * x, flat: 0 };
        if (ph === 2) m.flat = 0.22 * sm(bar(53), bar(55), t);
        if (ph === 3) { m.flat = 0.22 + 0.78 * Math.pow(sm(bar(55), bar(57) - 0.3, t), 1.5); m.all = 0.6 + 0.4 * sm(bar(55) + 1, bar(57) - 0.6, t); }
        if (t >= bar(57)) { m.stick = 0; m.all = 0; m.flat = 1; m.hold = [0, 0.01]; }   // the stripes let go, each in its own time
        q.mem = m; q.under = ph >= 2 ? 2 : 0;       // (later on, whatever tears shows a kept moment as well)
        if (bn < 57) {
          q.hyd = [7, 'objects']; q.logo = 'orb'; q.scope = 'off';
          q.ir = 0; q.warp = 0; q.slit = 0; q.sag = 0; q.feed = 0; q.sol = 0; q.hitSol = 0; q.cyc = 0; q.colz = 0; q.tunnel = 0.2;
          q.bend = 0.05 + 0.1 * g; q.btype = 4; q.mix = 0.05; q.loop = 0.3; q.dirt = 0.4; q.burst = 0.1;
          q.intf = 0.05; q.bleed = 0.3; q.drift = 0.15; q.sat = 0.35; q.inv = 0; q.hitFlip = 0;
          q.blk = 1; q.con = 0.6; q.glow = 0.4; q.bright = 0.92; q.heave = 1 + 0.8 * g;
          q.hitRip = [0.45, 0.6, 0.8, 0.8][ph]; q.track = 0.2 + 1.3 * hb * (0.25 + 0.75 * x);   // the tracking goes with each hit, worse as it goes on
          q.hatChroma = 0.012;
          // between the hits the colour piles up behind everything that moves; a hit takes it all away at once
          q.after = hb > 0.45 ? 0 : 0.38; q.linger = 0.6; q.trails = hb > 0.45 ? 0 : 0.17; q.hue = 0.9; q.stut = 0.2;
          q.hero = null; q.camT = 0; q.cglow = 0.9; q.rays = 0;
          if (ph === 0) {                             // the void, low and fast, the C ahead
            e = (t - bar(49)) / 4;
            q.scene = 6; q.cut = 0; q.speed = 2.2; q.cam = shot({ y: 0.9, pitch: 0.1, focal: 0.95, cDist: mixn(30, 13, e), cY: 5.2, drift: 0.4 }); q.rays = 0.4;
          } else if (ph === 1) {                      // the neon city going by; one piece of glass comes through, clear
            e = (t - bar(51)) / 4;
            q.scene = 4; q.cut = 0; q.speed = 1.8; q.cam = shot({ y: 0.75, yaw: 0.36, pitch: 0.09, focal: 1.2, cDist: 15, cY: 4.2, drift: 0.5 });
            if (e > 0.3) { u = (e - 0.3) / 0.7; q.hero = { x: mixn(1.2, 2.6, u), y: 2.1, z: mixn(15, -1.4, u), r: 1.6, kind: 8, thru: 1 }; m.spare = 1; m.spareR = 1.15; }
          } else if (ph === 2) {                      // the water from above, turning
            q.scene = 5; q.cut = 0; q.speed = 1.4; q.cam = shot({ y: 13, pitch: -0.75, focal: 1.0, drift: 0.3, roll: 0.16 * (t - bar(53)) });
            q.colz = 0.3; q.pal = 2; q.cglow = 0;
          } else {                                    // the C, close and lit: the last thing the tape can still put together
            e = (t - bar(55)) / 4;
            q.scene = 6; q.cut = 0; q.speed = 1.2; q.logo = 'glass3d'; q.cglow = 1.3; q.rays = 0.6;
            q.cam = shot({ y: 2.4, pitch: 0.25, focal: mixn(1.2, 1.4, e), cDist: 8, cY: 4.2, drift: 0.15 });
            m.spareC = 1 - sm(bar(56), bar(56) + 1.2, t);
          }
        }
      }
      break;
    case 8:
      if (t >= bar(77)) {
        // the riser: the picture is pressed into a band that gets narrower, leans, and slips; nothing
        // flashes, and nothing is as bright as what the bass will bring
        r = sm(bar(77), 159.6, t);
        q.flash = 0; q.sol = 0; q.snow = 0;
        q.squeeze = 0.68 * Math.pow(r, 1.3);
        q.hskew = 0.22 * r * r; q.track = 0.4 + 1.2 * r; q.vshift += slips(bar(78), 159.7, 1.0, 0.04 + 0.1 * r);
        q.drift = 0.4 * r + 1.3 * r * r; q.bright *= 1 - 0.2 * r; q.sat = 0.3; q.glow = 0.25; q.rays = 0.2;
        if (t > 159.76) { q.squeeze = 0.68 + 0.28 * sm(159.76, 160.1, t); q.mfade = 0.6; }   // the held breath: almost a line
      }
      break;
    case 9: q.hatChroma = 0.007; q.cglow = (q.cglow || 0) + 0.5 * he; break;   // a hat catches the glass
    case 14:
      q.hyd = [6, 'objects']; q.mfade = 1; q.sol = 0; q.snow = 0; q.blk = 1; q.con = 0.5; q.feed = 0; q.rays = 0;
      if (bn < 123) { k = 1 - sm(bar(121), bar(122), t); q.echo = 0.7 * k; q.echoN = 5; q.echoD = 0.062 + 0.05 * (1 - k); }   // the bells' echoes drift up and away
      else {
        // the wave. The city goes dark behind it from the sky down; with every other beat another
        // copy of it is stacked on, above and below; the stack leans, bends and tears on the beat;
        // then all of it is pressed flat into one white line
        d = t - bar(123); k = sm(bar(123), bar(124), t); u = sm(bar(125), bar(127), t); e = sm(bar(127), 255.2, t);
        n = Math.floor(d); x = d - n;
        q.scope = 'overlay'; q.look = 0; q.sgain = 1.3 - 0.35 * sm(0, 3, d); q.sthick = 0.8; q.scopeHue = 0.09 * t;   // (the wave is one thin line again, and then many)
        q.cover = [1, mixn(1.2, -0.12, k)];
        q.echo = 1.5; q.echoN = Math.min(8, n + Math.min(1, x * 8)); q.echoD = -(0.085 + 0.012 * u * Math.sin(t * 2.1));
        q.rip = calm ? 0 : 0.9 * u * (1 - e) * Math.exp(-(beat - Math.floor(beat)) * 0.5 * 11); q.ripSeed = Math.floor(beat) * 1.618 % 97;
        q.hskew = 0.3 * u * (1 - e); q.wow = 0.8 * u; q.track = 0.3 + 0.9 * u * (1 - e); q.vshift += slips(bar(125), bar(127), 2.0, 0.05 * u);
        q.bend = 0.04 + 0.2 * u * (1 - e); q.btype = 2; q.mix = 0.04; q.dirt = 0.3;
        q.trails = 0.2; q.hue = 0.8; q.after = 0.25; q.intf = 0.1 * u; q.drift = 0.2 + 0.5 * u * (1 - e); q.bleed = 0.4; q.glow = 0.65; q.sat = 0.6; q.cyc = 0;
        q.collapse = 0.985 * Math.pow(e, 1.5); q.wide = 1;
      }
      break;
    case 15:
      ph = Math.floor((bn - 129) / 2); d = t - DROP;
      q.flash = 0; q.hatChroma = 0.006;
      if (ph < 2) {
        // the drop opens on the whole picture at once: no white before it, and the three colours only a little apart
        u = sm(0.4, 3, d);                            // (the damage comes back in after the picture has been seen)
        q.drift = 0.2 + (d < 1.2 ? 0.8 * Math.exp(-d * 6) : 0);
        q.intf = mixn(0.03, q.intf, u); q.sat = mixn(0.25, q.sat, u); q.trails = mixn(0.08, q.trails, u); q.after = mixn(0.08, q.after, u);
        q.bend *= u; q.mix *= u; q.burst *= u; q.hitSol *= u; q.hitRip = (q.hitRip || 0) * u; q.hitFlip = (q.hitFlip || 0) * u;
        q.con = 0.85; q.blk = 1; q.rays = Math.max(q.rays || 0, 0.8 * (1 - u));
        q.cglow = (q.cglow || 0) + 0.5 * he;
      } else if (ph === 2) {
        q.hyd = [18, 'screen']; q.hv = { door: 1, z: 0, n: 2, ox: 0, oy: 0, fold: 1, mw: 1, edge: 1, trail: 0, snow: 0 };
      } else if (ph < 6) {
        q.logo = 'glass3d'; q.hyd = [18, 'screen'];
        q.con = 0.5; q.bend = 0.05; q.mix = 0; q.trails = 0.12; q.after = 0.12; q.burst = 0.2; q.sol = 0; q.warp = 0; q.feed = 0;
        q.slit = 0; q.track = 0.3; q.blk = 1; q.smear = 0.4; q.colz = 0; q.cyc = 0; q.hitSol = 0; q.drift = 0.2;
        if (bn === 135) {
          // the water is one room of a flat wall of mirrored rooms: it draws back until the wall is five rooms across
          d = t - bar(135); e = 1 - Math.pow(1 - Math.min(1, d / 1.7), 3);
          q.scene = 5; q.cut = 0; q.cam = shot({ y: 13, pitch: -0.75, focal: 1.0, drift: 0.3, roll: 0.2 * (t - bar(133)) });
          q.colz = 0.3; q.pal = 2; q.cyc = 0.3; q.intf = 0.3; q.drift = 0.3;
          q.feed = 0.6 * (1 - sm(0, 1.0, d)); q.fzoom = 0.6; q.fspin = 0.3;
          q.hv = { door: Math.exp(Math.log(0.2) * e), z: 0, n: 2, ox: 0, oy: 0, fold: 0, mw: 3, edge: 1 - 0.5 * e, trail: 0.3 * e, snow: 0 };
        } else if (bn === 136) {
          // every room cuts at once to the C, lit, close: the wall of ornament; and then static, in every other room
          d = t - bar(136);
          q.scene = 1; q.cut = 0; q.cam = shot({ y: 2.4, pitch: 0.25, focal: 1.3, cDist: 8, cY: 4.2, drift: 0.15 });
          q.cglow = 1.2; q.bright = 0.8; q.con = 0.75; q.cyc = 0.2; q.intf = 0.25;
          q.hv = { door: 0.2 * (1 - 0.04 * kk), z: 0, n: 2, ox: 0, oy: 0, fold: 0, mw: 3, edge: 0.12, trail: 0.2, snow: 0.95 * gap(bar(137) - 0.4, 0.4) };
        } else {
          // the rooms swing back and are the walls of a corridor (137, 138), the whole of it turning
          // once over as it goes; then down the corridor, faster all the time, into the door (139, 140)
          d = t - bar(137); x = d / 8; e = sm(0, 4.2, d);
          q.scene = 6; q.cut = 3; q.cam = shot({ y: 2.4, pitch: 0.25, focal: 1.3, cDist: 8, cY: 4.2, drift: 0.15, roll: 2 * PI * sm(bar(137), bar(141), t) });
          q.cglow = 1.2; q.bright = 0.8; q.con = 0.8; q.cyc = 0.15 + 0.2 * e; q.hitSol = 0.35; q.intf = 0.3;
          u = Math.max(0, (d - 4) / 4);
          q.hv = { door: 0.2 * Math.exp(Math.log(1 / 0.2) * Math.pow(u, 2.2)), z: 0.12 * d * d * e + 0.04 * kk * e, n: 2,
                   ox: 0.04 * e * (1 - u) * Math.sin(d * 0.9), oy: 0.03 * e * (1 - u) * Math.sin(d * 1.3 + 1), fold: e * e * (3 - 2 * e), mw: 3,
                   edge: 0.12 * (1 - u), trail: (0.15 + 0.3 * e) * (1 - sm(0.8, 1, u)), snow: 0 };
        }
      }
      break;
    }
    if (t >= 255.2 && t < DROP) {
      // dark, but for what is left of the line; the hat lights it, silver, split into colours; then the drop
      q.collapse = 0.985; q.wide = 1; q.flash = 0; q.rip = 0; q.hskew = 0; q.vshift = 0; q.track = 0; q.split = 0; q.drift = 0; q.squeeze = 0;
      q.mfade = t < 255.26 ? 1 : 0.1 * Math.exp(-(t - 255.26) * 4);
      d = t - 255.72; q.glint = d >= 0 ? Math.exp(-d * 5) : 0;
    }
    if (calm && q.cam) q.cam.roll = 0;
    return q;
  }
  /* Build 84: build 83 with 1:28 to 2:00 made as three new things, and the world given back
     wherever the processing had buried it.
     - 1:28 to 1:36: the land seen from above as lines of light on black, and copies of those
       lines lifting off it one above another, further apart as the synth builds.
     - 1:36 to 1:52: one enormous piece of glass hangs in the dark void. The bass riff hits it:
       every off-beat note knocks it out of place and it springs back in the gap, leaving its
       colours behind it; the land heaves under it; on the bar lines the signal breaks for an
       instant. At the end we go through it.
     - 1:52 to 2:00: the other side is still and clear: first light, floating glass, the C. Each
       note of the melody is a light on the glass and a ray out of it, and the song's wave is one
       thin string behind the C. Then the signal goes, and that is what the test pattern takes away.
     - A definition pass: less feedback, fewer overlapping copies and less colour laid over
       colour at 0:50, 2:45, 3:03, the bells (3:45 to 4:04), and the arrival at 4:40, so the
       glass and the land can be seen. The analog look itself stays.
     - The riser's band shakes, its colours pull apart, sparks get out of it, and it ends as a
       white line; the wave before the last drop spreads until it fills the screen before it is
       pressed flat; and at 4:24 the world breaks into mirrored planes, two, three, four, five
       across, which are the hall of mirrors.
     - Small sounds have their own answers: hats are small glints on the glass, bells throw
       light out of it. */
  function planB84(t, g, ai, s) {
    var q = planB83(t, g, ai, s), k, x, e, r, d, ph, n, u, i, a, PI = Math.PI;
    var bn = Math.floor((t - 0.26) / 2) + 1, bp = (t - bar(bn)) / 2, beat = (t - 0.26) / 0.5;
    var kk = fe('kick', t), be = s.bellE || 0, hb = s.burstE || 0;
    var DROP = 256.23;
    function clean() {                                // a clear picture to build on: the analog look, and nothing that buries what is there
      q.hyd = null; q.hv = null; q.ir = 0; q.warp = 0; q.slit = 0; q.sag = 0; q.feed = 0; q.sol = 0; q.hitSol = 0; q.cyc = 0; q.colz = 0; q.tunnel = 0;
      q.bend = 0.03; q.mix = 0.03; q.burst = 0; q.loop = 0.3; q.dirt = 0.3; q.intf = 0.05; q.bleed = 0.3; q.drift = 0.12; q.sat = 0.35; q.inv = 0;
      q.hitFlip = 0; q.hitRip = 0; q.hitInv = 0; q.rip = 0; q.track = 0.2; q.trails = 0.1; q.hue = 0.9; q.stut = 0.2; q.after = 0.15; q.linger = 0.5;
      q.blk = 1; q.con = 0.6; q.glow = 0.4; q.bright = 0.92; q.smear = 0; q.xband = 0; q.wow = 0; q.brk = 0; q.split = 0; q.hskew = 0; q.collapse = 0;
      q.snow = 0; q.pix = 0; q.flash = 0; q.vshift = 0; q.chroma = 0.002; q.comp = 0; q.desat = 0; q.blur = 0; q.mem = null; q.under = 0; q.echo = 0;
      q.scope = 'off'; q.cover = null; q.sgain = 1; q.sthick = 0; q.cmask = 0; q.scopeHue = null; q.hero = null; q.rays = 0; q.cglow = 0; q.zone = null;
      q.snap = null; q.burn = 0; q.wipe = 0; q.heave = 1; q.camT = 0; q.shapes = true; q.objs = 1; q.bars = false; q.bell = 1.4; q.hatChroma = 0.006;
    }
    switch (q.sec) {
    case 3:
      q.hatGlint = 0.5;
      if (bn >= 27 && bn < 29) {                      // the wave takes the land without the feedback filling every dark place
        q.feed *= 0.3; q.trails = Math.min(q.trails, 0.2); q.after = 0.18; q.sthick *= 0.6;
        q.cover = [1, mixn(1.2, -0.12, sm(bar(27), bar(28) + 0.6, t))];
      }
      break;
    case 5:
      // the land from high up, in its coloured contours, under a black sky; its lines lift off
      // it into the dark in layers, each in its own colour, further apart as the synth builds
      d = t - bar(45); k = sm(bar(45), 95.3, t);
      clean();
      q.scene = 5; q.cut = 0; q.speed = 0.9; q.heave = 1 + 0.3 * g; q.bell = 2;
      q.cam = shot({ y: 8, pitch: -0.2, focal: 1.0, drift: 0.2 });
      q.hyd = [19, 'screen']; q.hv = { lift: 0.02 + 0.09 * Math.pow(k, 1.4), layers: 1 + 3 * sm(0.05, 0.75, k), grow: 0.05 * k, tint: 0.2, base: 1, cut: 0.3 };
      q.colz = 0.3; q.pal = 2; q.cyc = 0.3; q.intf = 0.15; q.con = 0.7; q.bright = 0.85;
      break;
    case 6:
      clean();
      if (bn < 57) {
        // the glass in the void. Each off-beat bass note knocks it (back, aside, larger) and it
        // rings back to where it was; harder as it goes on, and nearer
        x = Math.min(1, Math.max(0, (t - bar(49)) / 16)); e = x * x * (3 - 2 * x); u = sm(bar(56) + 1, bar(57), t);
        var hx = 0, hy = 0, hz = 0, hr = 0, hl = SH.data.off;
        for (i = 0; i < hl.length && hl[i] <= t; i++) {
          a = t - hl[i];
          if (a < 0.7) { r = Math.exp(-a * 7) * Math.cos(a * 27); hx += (hsh(i * 3.1) - 0.5) * 1.5 * r; hy += (hsh(i * 5.7) - 0.5) * 0.8 * r; hz += 1.3 * r; hr += 0.1 * Math.exp(-a * 9); }
        }
        a = calm ? 0 : 0.5 + 0.7 * x;
        q.scene = 6; q.cut = 0; q.logo = 'off'; q.speed = 1.6; q.heave = 1 + 1.0 * g;
        q.cam = shot({ y: 1.1, pitch: 0.17, focal: 0.95, cDist: 60, cY: 6, drift: 0.25 });
        q.hero = { x: 1.2 + hx * a, y: 3.5 + hy * a, z: mixn(10, 5.5, e) + hz * a - 8 * u * u, r: 3.4 * (1 + hr * a), kind: 8, thru: 1 };   // (at the end we go through it)
        q.after = 0.42; q.linger = 0.5; q.trails = 0.14; q.hue = 0.9;   // it leaves its colours where it was
        q.warp = calm ? 0 : 0.16 * hb; q.wtype = 4; q.bell = 2.2; q.hatGlint = 0.55; q.glow = 0.5; q.con = 0.7; q.bright = 0.95;
        if (bn >= 51) {                               // on the bar lines the signal breaks, and is back at once
          d = t - bar(bn);
          q.rip = 0.9 * Math.exp(-d * 9) * (0.5 + 0.5 * x); q.ripSeed = bn * 1.618; q.track = 0.2 + 1.2 * Math.exp(-d * 8) * x; q.split = 0.6 * Math.exp(-d * 5) * x; q.splitA = 0.3;
        }
        q.split = Math.max(q.split, 1.3 * u); q.splitA = 0.3;
      } else {
        // first light, floating glass, the C. Every note of the melody is a light on the glass and
        // a ray out of it; the wave is one string behind the C. Then the signal goes
        d = t - bar(57); e = d / 8; k = sm(bar(59), bar(61), t);
        q.scene = 'reveal'; q.cut = 0; q.logo = 'glass3d'; q.speed = 0.7; q.heave = 1 + 0.3 * g;
        q.cam = shot({ y: mixn(1.6, 2.2, e), pitch: 0.14, focal: 1.05, cDist: mixn(17, 11, e), cY: 5.0, drift: 0.3 });
        q.hero = { x: mixn(-3.0, -2.2, e), y: 2.6 + 0.2 * Math.sin(t * 0.8), z: mixn(7, 4.2, e), r: 1.5, kind: 3, thru: 1 };
        q.bell = 2.8; q.bellRays = 0.6; q.rays = 0.1; q.cglow = 0.8 + 0.5 * be; q.sat = 0.2; q.bleed = 0.25;
        q.scope = 'overlay'; q.look = 0; q.sgain = 0.35; q.sthick = 0; q.cmask = 1;
        q.trails = 0.1; q.after = 0.2; q.linger = 0.6; q.glow = 0.5; q.bright = 0.95;
        q.split = 0.9 * Math.exp(-d * 1.4); q.splitA = 0.3;
        q.track = 0.2 + 1.3 * k; q.bleed = 0.25 + 0.55 * k; q.drift = 0.12 + 0.6 * k; q.wow = 0.6 * k; q.hskew = 0.5 * k * k; q.snow = 0.2 * k * k;
        q.hitRip = 0.9 * k; q.xband = 0.5 * k; q.brk = 0.5 * sm(bar(60), bar(61), t);
        q.collapse = sm(bar(61) - 0.42, bar(61) - 0.04, t);
      }
      break;
    case 8:
      if (t >= bar(77)) {
        // the riser: the band shakes, its three colours cannot stay together, the land goes by
        // faster and faster, sparks get out; and at the last it is one white line
        r = sm(bar(77), 159.6, t);
        q.bright /= 1 - 0.2 * r;
        q.squeeze = Math.max(0, 0.68 * Math.pow(r, 1.3) + (calm ? 0 : 0.02 * r * r * (hsh(Math.floor(t * 30)) - 0.5)));
        q.drift = 0.5 * r + 2.4 * r * r * r; q.chroma = 0.004 * r; q.speed = 0.8 + 4 * r * r; q.smear = 0.5 * r; q.sparks = r * r; q.glow = 0.25 + 0.4 * r;
        if (t > 159.76) { q.squeeze = 0.68; q.collapse = 0.985 * sm(159.76, 160.1, t); q.wide = 1; q.mfade = 1; q.sparks = 1.6; }
      }
      break;
    case 9:
      q.hatGlint = 0.6;
      if (bn >= 83 && bn < 89) {                      // the land and the C, not a wash of pink over them
        q.mix *= 0.5; q.bend *= 0.6; q.colz = 0; q.cyc *= 0.5; q.intf *= 0.5; q.after = Math.min(q.after, 0.22); q.trails = Math.min(q.trails, 0.16);
        q.mix *= 0.6; q.sat = 0.15; q.con = 0.8; q.blk = 1; q.bleed = 0.3; q.glow = 0.2;
      } else if (bn >= 92) {                          // the glass coming at us, not three copies of it
        q.slit = 0; q.colz *= 0.4; q.trails = Math.min(q.trails, 0.14); q.after = Math.min(q.after, 0.16); q.mix *= 0.5; q.bend *= 0.5; q.intf *= 0.5;
        q.hitRip = Math.min(q.hitRip || 0, 0.45); q.hitFlip = (q.hitFlip || 0) * 0.5; q.con = 0.6; q.blk = 1;
      }
      break;
    case 13:
      // the bells: the glass and the land, clear. Each bell is a light on the glass and a ray out of the crystal
      k = sm(bar(113), bar(121), t);
      q.echo = 0; q.smear = 0.15; q.trails = 0.1; q.after = 0.16; q.mix = 0.04; q.scope = 'off'; q.con = 0.8; q.blk = 1; q.bright = 0.72; q.bleed = 0.3;
      q.cyc = 0.12 * be; q.burn = (q.burn || 0) * 0.55; q.bell = 2.8; q.bellRays = 0.3; q.raysAt = 'hero'; q.glow = 0.2; q.cglow = Math.min(q.cglow || 0, 0.5);
      q.hero = { x: mixn(-2.6, -1.7, k), y: 3.0, z: mixn(7.5, 3.8, k), r: 2.3, kind: 8, thru: 1 };
      break;
    case 14:
      if (bn < 123) {                                 // the great wave over the city, clear
        q.echo = 0; q.mix = 0.06; q.bend = Math.min(q.bend, 0.08); q.trails = 0.14; q.after = 0.18; q.con = 0.65; q.blk = 1; q.intf = 0.05; q.drift = 0.15; q.track = 0.2;
      } else {
        // dark, and one bright wave (4:04); a copy with every beat, each its own colour (4:07);
        // they spread until they fill the screen, crossing and tearing (4:10); and all at once
        // they are pressed into the line (4:13)
        d = t - bar(123); k = sm(bar(123), bar(124), t); u = sm(249.5, 253.2, t); e = sm(253.2, 255.2, t);
        n = Math.max(0, (d - 2.6) / 0.5); x = n - Math.floor(n);
        q.sgain = 1.7 - 0.6 * sm(2.5, 5, d); q.glow = 0.3 + 0.35 * k; q.sat = 0.3 + 0.3 * sm(2, 4, d); q.bright *= 0.68 + 0.32 * k;   // (the city goes down, it does not flare)
        q.echo = d < 2.6 ? 0 : 1.5; q.echoN = Math.min(8, Math.floor(n) + Math.min(1, x * 8)); q.echoD = -(0.07 + 0.075 * u + 0.01 * u * Math.sin(t * 2.1));
        q.rip = calm ? 0 : 0.9 * u * (1 - e) * Math.exp(-(beat - Math.floor(beat)) * 0.5 * 11);
        q.hskew = 0.3 * u * (1 - e); q.wow = 0.8 * u; q.track = 0.3 + 0.9 * u * (1 - e); q.bend = 0.04 + 0.2 * u * (1 - e); q.intf = 0.25 * u; q.drift = 0.2 + 0.5 * u * (1 - e);
        q.collapse = 0.985 * Math.pow(e, 2.6);
      }
      break;
    case 15:
      ph = Math.floor((bn - 129) / 2); q.hatGlint = 0.6;
      if (ph === 2) {
        // through the C, the water from above; and it breaks into mirrored planes, two across,
        // three, four, five, each a little off the others in colour: they are the hall
        d = t - bar(133); n = 1;
        for (i = 1; i <= 4; i++) { x = Math.min(1, Math.max(0, (d - i + 0.03) / 0.22)); n += x * x * (3 - 2 * x); }
        q.scene = 5; q.cut = 0; q.cam = shot({ y: 13, pitch: -0.75, focal: 1.0, drift: 0.3, roll: 0.2 * d });
        q.feed = 0; q.colz = 0.3; q.pal = 2; q.cyc = 0.2; q.intf = 0.2; q.con = 0.7; q.blk = 1; q.bright = 0.85; q.trails = 0.12; q.after = 0.12; q.mix = 0; q.bend = 0.04;
        q.split = 1.2 * Math.exp(-d * 1.2); q.splitA = 1.2 + 0.3 * d;
        q.hv = { door: 1 / n, z: 0, n: 2, ox: 0, oy: 0, fold: 0, mw: 3, edge: 0.6, trail: 0.15, snow: 0, tint: 0.5 * sm(0.9, 3, d) };
      } else if (bn === 135) {
        q.feed = 0; q.hv = { door: 0.2 * (1 - 0.03 * kk), z: 0, n: 2, ox: 0, oy: 0, fold: 0, mw: 3, edge: 0.5, trail: 0.25, snow: 0, tint: 0.5 };
      } else if (bn === 136 && q.hv) q.hv.tint = 0.3;
      else if (ph >= 6 && t < bar(145) - 0.8) {       // the C, with the wave behind it and not across it
        q.cmask = 1; q.sgain = 0.6; q.feed = 0.18; q.trails = 0.1; q.after = 0.1;
      }
      break;
    }
    if (t >= 255.2 && t < DROP) q.sparks = 0;
    if (calm && q.cam) q.cam.roll = 0;
    return q;
  }
  // the 3D visualizer's Hydra presets, which the plans name by number
  var HYDRA_PRESETS = [
    ['Kaleidoscope',
     'src(s0)\n  .kaleid(() => 3 + Math.round(bass * 5))\n  .rotate(() => time * 0.05 + snare * 0.4)\n  .modulate(osc(8, 0.05), () => 0.01 + kick * 0.07)\n  .saturate(() => 1 + treb * 1.2)\n  .out()'],
    ['Echo trails',
     'src(s0)\n  .blend(src(o0).scale(() => 1.01 + kick * 0.06).rotate(() => 0.002 + snare * 0.03), () => 0.65 + mid * 0.25)\n  .hue(() => hat * 0.15)\n  .out()'],
    ['Liquid warp',
     'src(s0)\n  .modulate(noise(() => 2 + mid * 4, 0.15), () => 0.01 + bass * 0.05 + kick * 0.06)\n  .saturate(() => 1.1 + treb)\n  .out()'],
    ['Pixel crunch',
     'src(s0)\n  .pixelate(() => 180 - kick * 130 - snare * 30, () => 100 - kick * 72 - snare * 16)\n  .contrast(() => 1 + hat * 0.6)\n  .out()'],
    ['Neon edges',
     'src(s0)\n  .diff(src(s0).scrollX(() => 0.003 + bass * 0.003).scrollY(0.002))\n  .color(4.5, 4.5, 4.5)\n  .saturate(() => 2 + treb * 2)\n  .add(src(s0).color(0.6, 0.6, 0.66), 1)\n  .brightness(() => kick * 0.25 + hat * 0.12)\n  .out()'],
    ['Glitch slices',
     'src(s0)\n  .modulateScrollX(osc(40, 0).thresh(0.5).rotate(Math.PI / 2), () => kick * 0.15 + snare * 0.1)\n  .modulateScrollY(osc(30, 0).thresh(0.6), () => hat * 0.04)\n  .out()'],
    ['Rings (for objects)',
     'osc(() => 15 + bass * 40, 0.1, () => 0.8 + treb)\n  .kaleid(() => 4 + Math.round(mid * 4))\n  .modulate(noise(3), () => 0.05 + kick * 0.2)\n  .out()'],
    ['Noise flow (for objects)',
     'noise(() => 3 + mid * 4, 0.2)\n  .color(0.6, 0.3, 1)\n  .modulate(osc(3), () => 0.1 + kick * 0.3)\n  .saturate(() => 1.5 + treb * 2)\n  .out()'],
    ['Pulse grid (for objects)',
     'shape(4, () => 0.25 + kick * 0.45, 0.05)\n  .repeat(() => 4 + Math.round(bass * 4), () => 4 + Math.round(bass * 4))\n  .color(() => 0.2 + snare, 1, 0.8)\n  .rotate(() => time * 0.1 + hat * 0.3)\n  .out()'],
    ['Capture over scene (s1)',
     'src(s1)\n  .blend(src(s0), () => 0.35 + kick * 0.3)\n  .modulate(noise(2), () => bass * 0.03)\n  .out()'],
    ['Capture on objects (s1)',
     '// set "Shows on" to Objects\nsrc(s1)\n  .kaleid(() => 2 + Math.round(kick * 2 + bass * 2))\n  .out()'],
    // video oscillator patterns: the music bends each oscillator's frequency
    ['Rolling bars (oscillator)',
     'osc(() => 6 + bass * 34, 0.18, () => 0.5 + treb * 1.5)\n  .rotate(Math.PI / 2)\n  .modulate(osc(() => 2 + mid * 6, 0.1), () => 0.04 + kick * 0.3)\n  .contrast(1.4)\n  .out()'],
    ['Moire rings (oscillator)',
     'osc(() => 60 + bass * 40, 0.03, 0).kaleid(100)\n  .diff(osc(() => 64 + mid * 40, -0.02, 0).kaleid(100)\n    .scrollX(() => 0.06 + kick * 0.12).scrollY(() => snare * 0.08))\n  .thresh(0.5, 0.12)\n  .color(() => 0.5 + hat, 0.9, 1.4)\n  .out()'],
    ['Checkerboard (oscillator)',
     'osc(() => 20 + Math.round(bass * 4) * 10, 0.06, 0).thresh(0.5, 0.01)\n  .diff(osc(() => 12 + Math.round(mid * 4) * 6, 0.04, 0).rotate(Math.PI / 2).thresh(0.5, 0.01))\n  .rotate(() => snare * 0.2)\n  .color(1, () => 0.3 + kick * 0.7, () => 0.9 - kick * 0.5)\n  .out()'],
    ['Folded bands (oscillator)',
     "setFunction({ name: 'wavefold', type: 'color', inputs: [{ type: 'float', name: 'gain', default: 2 }],\n  glsl: 'return vec4(abs(mod(_c0.rgb * gain + 1.0, 2.0) - 1.0), _c0.a);' })\nosc(() => 3 + mid * 5, 0.08, 1.3)\n  .modulate(noise(1.5, 0.1), () => 0.05 + bass * 0.15)\n  .wavefold(() => 1.5 + bass * 5 + kick * 2)\n  .out()"],
    ['Mirror hall',
     "setFunction({ name: 'mirrors', type: 'coord', inputs: [{ type: 'float', name: 'n', default: 2 }],\n  glsl: 'return 1.0 - abs(mod(_st * n, 2.0) - 1.0);' })\nsrc(s0)\n  .mirrors(2)\n  .scale(() => 1 + kick * 0.03)\n  .saturate(() => 1.1 + treb * 0.6)\n  .out()"],
    // the mirror hall with one whole, upright picture in the middle of it. Fewer mirrors and the
    // middle one grows until it is the scene itself: a way into the hall, or out of it.
    // (sz is how many pictures fit across; the Lost show turns it, and it is 3 otherwise)
    ['Mirror dive',
     "setFunction({ name: 'mirrorc', type: 'coord', inputs: [{ type: 'float', name: 'n', default: 3 }],\n  glsl: 'return 1.0 - abs(mod((_st - 0.5) * n + 0.5, 2.0) - 1.0);' })\nsrc(s0)\n  .mirrorc(() => window.sz || 3)\n  .scale(() => 1 + kick * 0.03)\n  .blend(src(o0).scale(() => 1.04 + kick * 0.03), 0.22)\n  .out()"],
    ['Mirror corridor',
     "// a corridor walled with mirrors of the picture; the picture itself is the door at the far end\n" +
     "setFunction({ name: 'corridor', type: 'coord', inputs: [{ type: 'float', name: 'door', default: 0.25 }, { type: 'float', name: 'z', default: 0 }, { type: 'float', name: 'n', default: 2 }, { type: 'float', name: 'ox', default: 0 }, { type: 'float', name: 'oy', default: 0 }],\n" +
     "  glsl: 'vec2 p = _st - 0.5 - vec2(ox, oy); float r = max(abs(p.x), abs(p.y)) * 2.0; if (r <= door) return p / door + 0.5; float s = 1.0 - abs(mod(n * 0.5 / r + z, 2.0) - 1.0); return abs(p.x) > abs(p.y) ? vec2(s, 0.5 + 0.5 * p.y / abs(p.x)) : vec2(0.5 + 0.5 * p.x / abs(p.y), s);' })\n" +
     "setFunction({ name: 'hallshade', type: 'color', inputs: [{ type: 'float', name: 'door', default: 0.25 }, { type: 'float', name: 'z', default: 0 }, { type: 'float', name: 'ox', default: 0 }, { type: 'float', name: 'oy', default: 0 }],\n" +
     "  glsl: 'vec2 p = gl_FragCoord.xy / resolution - 0.5 - vec2(ox, oy); float r = max(abs(p.x), abs(p.y)) * 2.0; if (r <= door) return _c0; float dp = clamp((r - door) / max(1.0 - door, 0.001), 0.0, 1.0); float sh = 0.16 + 0.84 * smoothstep(0.0, 0.6, dp); float fr = exp(-abs(r - door) * 140.0); float cn = exp(-abs(abs(p.x) - abs(p.y)) * 220.0) * dp; vec3 pr = 0.5 + 0.5 * cos(6.2832 * (0.35 / r + z * 0.5 + vec3(0.0, 0.33, 0.67))); return vec4(_c0.rgb * sh + pr * (fr * 0.9 + cn * 0.22), _c0.a);' })\n" +
     "setFunction({ name: 'lighter', type: 'combine', inputs: [{ type: 'float', name: 'amount', default: 0.8 }],\n  glsl: 'return vec4(max(_c0.rgb, _c1.rgb * amount), 1.0);' })\n" +
     "var V = (k, d) => () => (window.sv && window.sv[k] != null ? window.sv[k] : (typeof d === 'function' ? d() : d))\n" +
     "var hall = () => src(s0).corridor(V('door', 0.25), V('z', () => time * 0.4), V('n', 2), V('ox', () => 0.06 * Math.sin(time * 0.5)), V('oy', () => 0.04 * Math.cos(time * 0.37)))\n" +
     "hall()\n" +
     "  .hallshade(V('door', 0.25), V('z', () => time * 0.4), V('ox', () => 0.06 * Math.sin(time * 0.5)), V('oy', () => 0.04 * Math.cos(time * 0.37)))\n" +
     "  .add(hall().diff(hall().scrollX(0.004).scrollY(0.002)).color(4.5, 4.5, 4.5).saturate(3), V('edge', 0))\n" +
     "  .lighter(src(o0).scale(() => 1.03 + kick * 0.02).hue(0.012), V('trail', 0.5))\n" +
     "  .out()"],
    // the mirror hall and the mirror corridor as one thing. With fold at 0 it is a flat wall of
    // mirrored rooms, the middle one upright (1 / door rooms across); as fold goes to 1 the rooms
    // around the middle one swing back into the four walls of a corridor, and the middle room is
    // the door at its far end. mw is how many mirrored panels each wall is across.
    ['Mirror fold',
     "setFunction({ name: 'foldhall', type: 'coord', inputs: [{ type: 'float', name: 'door', default: 0.2 }, { type: 'float', name: 'z', default: 0 }, { type: 'float', name: 'n', default: 2 }, { type: 'float', name: 'ox', default: 0 }, { type: 'float', name: 'oy', default: 0 }, { type: 'float', name: 'fold', default: 1 }, { type: 'float', name: 'mw', default: 1 }],\n" +
     "  glsl: 'vec2 p = _st - 0.5 - vec2(ox, oy); float r = max(abs(p.x), abs(p.y)) * 2.0; if (r <= door) return p / door + 0.5; vec2 fl = 1.0 - abs(mod(p / door + 0.5, 2.0) - 1.0); float s = 1.0 - abs(mod(n * 0.5 / r + z, 2.0) - 1.0); float a = abs(p.x) > abs(p.y) ? p.y / abs(p.x) : p.x / abs(p.y); float w = 1.0 - abs(mod(a * 0.5 * mw + 0.5, 2.0) - 1.0); vec2 co = abs(p.x) > abs(p.y) ? vec2(s, w) : vec2(w, s); return mix(fl, co, fold);' })\n" +
     "setFunction({ name: 'foldshade', type: 'color', inputs: [{ type: 'float', name: 'door', default: 0.2 }, { type: 'float', name: 'z', default: 0 }, { type: 'float', name: 'ox', default: 0 }, { type: 'float', name: 'oy', default: 0 }, { type: 'float', name: 'fold', default: 1 }, { type: 'float', name: 'snow', default: 0 }, { type: 'float', name: 'tint', default: 0 }],\n" +
     "  glsl: 'vec2 p = gl_FragCoord.xy / resolution - 0.5 - vec2(ox, oy); float r = max(abs(p.x), abs(p.y)) * 2.0; vec3 c = _c0.rgb; if (tint > 0.003) { vec2 rt = floor(p / door + 0.5); float ha = (rt.x + 2.0 * rt.y) * tint * (1.0 - fold); vec3 k3 = vec3(0.57735); c = c * cos(ha) + cross(k3, c) * sin(ha) + k3 * dot(k3, c) * (1.0 - cos(ha)); } if (snow > 0.003) { vec2 rm = floor(p / door + 0.5); float nz = fract(sin(dot(floor(gl_FragCoord.xy / 2.0) + floor(time * 30.0) * vec2(17.0, 31.0), vec2(12.9898, 78.233))) * 43758.5453); c = mix(c, vec3(nz * 0.8), snow * mod(rm.x + rm.y, 2.0)); } if (r <= door) return vec4(c, _c0.a); float dp = clamp((r - door) / max(1.0 - door, 0.001), 0.0, 1.0); float sh = mix(1.0, 0.16 + 0.84 * smoothstep(0.0, 0.6, dp), fold); float fr = exp(-abs(r - door) * 140.0); float cn = exp(-abs(abs(p.x) - abs(p.y)) * 220.0) * dp; vec3 pr = 0.5 + 0.5 * cos(6.2832 * (0.35 / r + z * 0.5 + vec3(0.0, 0.33, 0.67))); return vec4(c * sh + pr * (fr * 0.9 + cn * 0.22) * fold, _c0.a);' })\n" +
     "setFunction({ name: 'lighter', type: 'combine', inputs: [{ type: 'float', name: 'amount', default: 0.8 }],\n  glsl: 'return vec4(max(_c0.rgb, _c1.rgb * amount), 1.0);' })\n" +
     "var V = (k, d) => () => (window.sv && window.sv[k] != null ? window.sv[k] : (typeof d === 'function' ? d() : d))\n" +
     "var hall = () => src(s0).foldhall(V('door', 0.2), V('z', () => time * 0.4), V('n', 2), V('ox', () => 0.06 * Math.sin(time * 0.5)), V('oy', () => 0.04 * Math.cos(time * 0.37)), V('fold', () => 0.5 + 0.5 * Math.sin(time * 0.3)), V('mw', 3))\n" +
     "hall()\n" +
     "  .foldshade(V('door', 0.2), V('z', () => time * 0.4), V('ox', () => 0.06 * Math.sin(time * 0.5)), V('oy', () => 0.04 * Math.cos(time * 0.37)), V('fold', () => 0.5 + 0.5 * Math.sin(time * 0.3)), V('snow', 0), V('tint', 0))\n" +
     "  .add(hall().diff(hall().scrollX(0.004).scrollY(0.002)).color(4.5, 4.5, 4.5).saturate(3), V('edge', 0))\n" +
     "  .lighter(src(o0).scale(() => 1.03 + kick * 0.02).hue(0.012), V('trail', 0.4))\n" +
     "  .out()"],
    // the picture in neon edges, and copies of its outlines lifted off it one above another, each
    // a little larger and in its own colour: a landscape coming away from itself in layers
    ['Lifted contours',
     "var V = (k, d) => () => (window.sv && window.sv[k] != null ? window.sv[k] : (typeof d === 'function' ? d() : d))\n" +
     "var lift = V('lift', () => 0.05 + 0.03 * Math.sin(time * 0.4)), grow = V('grow', 0.02), tint = V('tint', 0.2), layers = V('layers', 4)\n" +
     "var ln = (k) => src(s0).scale(() => 1 + k * grow()).scrollY(() => -k * lift())\n" +
     "var ed = (k) => ln(k).diff(ln(k).scrollX(0.003).scrollY(0.002)).color(3.5, 3.5, 3.5).saturate(3).luma(V('cut', 0.3), 0.1).hue(() => k * tint())\n" +
     "var am = (k) => () => Math.max(0, Math.min(1, layers() - k + 1)) * Math.pow(0.9, k)\n" +
     "src(s0).diff(src(s0).scrollX(0.003).scrollY(0.002)).color(4.5, 4.5, 4.5).saturate(3)\n" +
     "  .add(src(s0).color(0.6, 0.6, 0.66), V('base', 1))\n" +
     "  .add(ed(1), am(1)).add(ed(2), am(2)).add(ed(3), am(3)).add(ed(4), am(4))\n" +
     "  .out()"]
  ];
  window.PXShow = { SH: SH, plan: planB84, build: '84', SPAL: SPAL, SCENES: SCENES.map(flat), song: V.song, HYDRA: HYDRA_PRESETS,
                    fe: fe, anyIn: anyIn, hsh: hsh, shot: shot, calm: calm };
})();
