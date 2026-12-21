/* Pixelsea audio: the same listening as the Mirrorsea visualizer.
   Sources (microphone, computer audio, a song file, the demo songs), and the analysis that
   turns sound into numbers the picture can use: a 64 band spectrum with auto contrast, group
   levels, kick, snare and hat detectors, a whole-song kick map and a tempo tracker. */
(function () {
  'use strict';
  var LOST = { src: '../visualizer/media/lost.mp3', kicks: '../visualizer/media/lost.kicks.json' };

  var A = window.PXA = {
    spec: new Float32Array(64), specTex: new Uint8Array(64), waveTex: new Uint8Array(256),
    bass: 0, mid: 0, treb: 0, beat: 0, beatEnv: 0, energy: 0, level: 0, beatHit: false, kickStr: 0,
    band4: [0, 0, 0, 0], sens: 1, mode: 'idle', volume: 0.8, lostUrl: LOST.src,
    onStatus: function () {}, onChange: function () {}
  };

  /* ---------- Audio ----------
     analyser is a silent tap. Sources you should hear (the demos, a loaded song) are also
     routed to the speakers; captured sources (mic, computer audio) are not, so there is no
     echo or feedback. */
  var ctx = null, analyser = null, master = null, audioEl = null, elSrc = null, objUrl = null;
  var stream = null, streamSrc = null, streamGain = null, chip = null;
  var fdb = new Float32Array(1024), td = new Uint8Array(2048), spec = A.spec, specTex = A.specTex, waveTex = A.waveTex;
  var waveF = new Float32Array(256).fill(128);
  var bandDb = new Float32Array(64), prevDb = new Float32Array(64);
  var bass = 0, mid = 0, treb = 0, beat = 0, beatEnv = 0, energy = 0, lastBeat = 0, kickStr = 0;
  var specRaw = new Float32Array(64);
  var bMean = new Float32Array(64), bVar = new Float32Array(64), bandPow = new Float32Array(64);
  var B4 = [0, 10, 26, 46, 64], band4T = [0.5, 0.5, 0.5, 0.5], energyT = 0.5;
  var gMean = new Float32Array(8), gVar = new Float32Array(8), gN = new Float32Array(8), bN = new Float32Array(64);
  var band4 = A.band4;
  var groove = 0, fluxSorted = new Float32Array(45), fluxHist = new Float32Array(45), fluxPos = 0, fluxPrev = 0, beatHit = false, level = 0;

  // one group's level: summed power of bands [a, b) in dB, auto-contrasted against its own
  // typical level and variation (memory 'mem' seconds)
  function groupLevel(g, a, b, dt, mem) {
    var p = 0; for (var q = a; q < b; q++) p += bandPow[q];
    var x = 10 * Math.log10(p + 1e-12);
    if (x < -95) return 0;                    // silence: show nothing and learn nothing from it
    gN[g]++;
    var al = Math.max(Math.min(1, dt / (mem || 2.5)), 1 / (gN[g] + 1));
    if (gMean[g] !== gMean[g]) gMean[g] = x;
    var dm = x - gMean[g];
    gMean[g] += dm * al; gVar[g] += (dm * dm - gVar[g]) * al;
    if (gMean[g] + 2 * Math.sqrt(gVar[g]) < -90) return 0;
    return Math.max(0, Math.min(1, 0.5 + (x - gMean[g]) / (1.7 * Math.max(1.0, Math.sqrt(gVar[g])) / A.sens)));
  }
  // Separate hit detectors for the snare range and the hi-hat range, so different drums
  // drive different parts of the picture.
  function makeOnset() { return { hist: new Float32Array(45), sorted: new Float32Array(45), pos: 0, prev: 0, pulse: 0, env: 0, last: 0, count: 0, hit: false, hitAt: 0 }; }
  var snareD = A.snare = makeOnset(), hatD = A.hat = makeOnset();

  /* ---------- Kick drum detector ----------
     1. A candidate is a sudden rise in the kick range (about 30 to 110 Hz) that stands clear
        of the recent median.
     2. It only counts as a kick if the pitch of the newly added low sound drops by at least
        10% within about 50 ms: a kick drum's "boom" sweeps downward, while a bass note holds
        its pitch. The sound that was already playing is subtracted first. */
  var kickD = A.kick = makeOnset();
  var KF = 12, NB = 22;
  var kfDb = new Float32Array(KF * NB), kfT = new Float64Array(KF), kfN = 0, kickPend = [];
  var BAND_HZ = []; for (var bh = 0; bh < 64; bh++) BAND_HZ.push(30 * Math.pow(400, (bh + 0.5) / 64));
  function addedPitch(fNow, fPre) {
    var a = (fNow % KF) * NB, b = (fPre % KF) * NB, sw = 0, sf = 0;
    for (var q = 0; q < NB; q++) {
      var pw = Math.pow(10, kfDb[a + q] / 10) - Math.pow(10, kfDb[b + q] / 10);
      if (pw > 0) { sw += pw; sf += pw * BAND_HZ[q]; }
    }
    return sw > 0 ? sf / sw : 0;
  }

  /* ---------- Kick map: every kick in a song file, found ahead of time ----------
     A song played from a file is analyzed as a whole first, so every kick is known exactly and
     the bass line never counts. Live sound and a file still being analyzed use the live
     detector. (x: mono samples, sr: about 11 kHz. Returns [time, strength] pairs.) */
  function findKicks(x, sr, done, slice) {
    var n = 1; while (n < sr * 0.046) n *= 2;
    var hop = n >> 3, H = n >> 1, fr = Math.max(0, Math.floor((x.length - n) / hop));
    var win = new Float32Array(n), re = new Float32Array(n), im = new Float32Array(n);
    for (var i = 0; i < n; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n);
    var rev = new Uint32Array(n), bits = Math.round(Math.log2(n));
    for (i = 0; i < n; i++) { var r = 0; for (var b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
    var cw = new Float32Array(n >> 1), sw = new Float32Array(n >> 1);
    for (i = 0; i < n >> 1; i++) { cw[i] = Math.cos(-2 * Math.PI * i / n); sw[i] = Math.sin(-2 * Math.PI * i / n); }
    var df = sr / n, k0 = Math.ceil(20 / df), k1 = Math.ceil(250 / df), kl0 = Math.ceil(35 / df), kl1 = Math.ceil(120 / df);
    var K = k1 - k0, P = new Float32Array(fr * K), low = new Float32Array(fr);
    var f = 0;
    function chunk() {
      var stop = Math.min(fr, f + (slice || 300));      // small slices on the page, so the picture never stutters
      for (; f < stop; f++) {
        var o = f * hop;
        for (var i = 0; i < n; i++) { var j = rev[i]; re[j] = x[o + i] * win[i]; im[j] = 0; }
        for (var s = 2; s <= n; s <<= 1) {
          var h = s >> 1, st = n / s;
          for (var q = 0; q < h; q++) {
            var wr = cw[q * st], wi = sw[q * st];
            for (var p = q; p < n; p += s) {
              var u = p + h, tr = re[u] * wr - im[u] * wi, ti = re[u] * wi + im[u] * wr;
              re[u] = re[p] - tr; im[u] = im[p] - ti; re[p] += tr; im[p] += ti;
            }
          }
        }
        var lp = 0;
        for (var k = k0; k < k1; k++) {
          var pw = re[k] * re[k] + im[k] * im[k];
          P[f * K + k - k0] = pw;
          if (k >= kl0 && k < kl1) lp += pw;
        }
        low[f] = 10 * Math.log10(lp + 1e-9);
      }
      if (f < fr) { setTimeout(chunk, 0); return; }
      done(pick());
    }
    function cen(g) {
      var sw = 0, sf = 0;
      for (var k = 0; k < K; k++) { var pw = P[g * K + k]; sw += pw; sf += pw * (k + k0) * df; }
      return sw > 0 ? sf / sw : 0;
    }
    function pick() {
      var d = new Float32Array(fr), W = Math.round(1 / (hop / sr)), c = [];
      for (var i = 3; i < fr; i++) d[i] = Math.max(0, low[i] - low[i - 3]);
      var cs = new Float64Array(fr + 1); for (i = 0; i < fr; i++) cs[i + 1] = cs[i] + d[i];
      var late = Math.round(0.052 * sr / hop);
      for (i = 3; i < fr - late - 3; i++) {
        var a = Math.max(0, i - (W >> 1)), b = Math.min(fr, i + (W >> 1));
        if (d[i] < (cs[b] - cs[a]) / (b - a) + 4) continue;
        var mx = true; for (var j = i - 3; j <= i + 3; j++) if (d[j] > d[i]) { mx = false; break; }
        if (!mx) continue;
        var c0 = cen(i + 1), c1 = cen(i + late);
        if (!(c0 > 80 && c1 <= c0 * 0.8)) continue;
        var lv = -1e9; for (j = i; j <= i + late; j++) lv = Math.max(lv, low[j]);
        c.push({ t: (i * hop + H) / sr, l: lv, d: d[i] });
      }
      // one kick per 0.12 s: it sounds where the low end jumps the most
      var m = [];
      for (i = 0; i < c.length; i++) {
        var last = m[m.length - 1];
        if (last && c[i].t - last.t < 0.12) { if (c[i].d > last.d) { last.t = c[i].t; last.d = c[i].d; } last.l = Math.max(last.l, c[i].l); }
        else m.push({ t: c[i].t, l: c[i].l, d: c[i].d });
      }
      var ls = m.map(function (e) { return e.l; }).sort(function (p, q) { return p - q; });
      var top = ls.length ? ls[Math.floor(ls.length * 0.9)] : 0, out = [];
      for (i = 0; i < m.length; i++) {
        var lm = -1e9;
        for (j = 0; j < m.length; j++) if (Math.abs(m[j].t - m[i].t) < 8) lm = Math.max(lm, m[j].l);
        if (m[i].l >= lm - 12 && m[i].l >= top - 20)
          out.push([Math.round(m[i].t * 1000) / 1000, Math.round(Math.max(0.5, Math.min(1, 1 + (m[i].l - top) / 20)) * 100) / 100]);
      }
      return out;
    }
    if (fr) chunk(); else done([]);
  }

  var kickMap = null, kickMapSrc = '', kickIx = 0, kickPrevT = -1, kickJob = 0;
  function mapKicks(T) {
    var ct = audioEl.currentTime;
    if (ct < kickPrevT - 0.05 || ct > kickPrevT + 1) {          // a seek, the loop, or the start
      var lo = 0, hi = kickMap.length;
      while (lo < hi) { var mi = (lo + hi) >> 1; if (kickMap[mi][0] < ct - 0.02) lo = mi + 1; else hi = mi; }
      kickIx = lo;
    }
    kickPrevT = ct;
    while (kickIx < kickMap.length && kickMap[kickIx][0] <= ct) {
      var e = kickMap[kickIx++], late = ct - e[0];
      if (late > 0.15) continue;
      kickD.hit = true; kickD.hitAt = T - late; kickD.pulse = e[1]; kickD.count++;
    }
  }
  function analyzeKicks(buf, src) {                   // buf: the song file's bytes
    var job = ++kickJob;
    try {
      var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      var oc = new OAC(1, 1, 11025);
      var ok = function (ab) {
        if (job !== kickJob) return;
        var n = ab.length, x = new Float32Array(n), ch = ab.numberOfChannels;
        for (var c = 0; c < ch; c++) { var d = ab.getChannelData(c); for (var i = 0; i < n; i++) x[i] += d[i] / ch; }
        var got = function (k) {
          if (job !== kickJob || !k || !k.length) return;
          kickMap = k; kickMapSrc = src; kickPrevT = -1; A.kickMapReady = true;
        };
        // in a background thread when the browser allows it, so drawing is never held up
        try {
          var wu = URL.createObjectURL(new Blob([findKicks.toString() +
            '\nonmessage = function (e) { findKicks(e.data.x, e.data.sr, function (k) { postMessage(k); }, 1e9); };'], { type: 'text/javascript' }));
          var wk = new Worker(wu);
          wk.onmessage = function (e) { got(e.data); wk.terminate(); URL.revokeObjectURL(wu); };
          wk.onerror = function () { wk.terminate(); URL.revokeObjectURL(wu); findKicks(x, ab.sampleRate, got); };
          wk.postMessage({ x: x, sr: ab.sampleRate });
        } catch (e) { findKicks(x, ab.sampleRate, got); }
      };
      var pr = oc.decodeAudioData(buf, ok, function () {});
      if (pr && pr.catch) pr.catch(function () {});
    } catch (e) {}
  }
  A.findKicks = findKicks;
  function usingMap() { return !!(kickMap && A.mode === 'file' && audioEl && audioEl.src === kickMapSrc); }
  A.usingKickMap = usingMap;
  A.kickTimes = function () { return usingMap() ? kickMap : null; };
  function kickFrame(T, flux) {
    kickD.hit = false;
    if (usingMap()) { mapKicks(T); return; }
    var slot = (kfN % KF) * NB;
    for (var q = 0; q < NB; q++) kfDb[slot + q] = bandDb[q];
    kfT[kfN % KF] = T;
    // step 1: candidates (onsetStep looks at the previous frame's value, so the peak is frame kfN - 1)
    onsetStep(kickD, flux, T, 0, 0.18, 4, 1.8);
    if (kickD.hit) { kickD.hit = false; kickPend.push({ f: kfN - 1, t: kfT[(kfN - 1 + KF) % KF], s: kickD.pulse }); }
    // step 2: confirm a candidate once about 50 ms have passed
    while (kickPend.length && (T - kickPend[0].t > 0.045 || kfN - kickPend[0].f >= KF - 3)) {
      var c = kickPend.shift();
      if (kfN - c.f >= KF - 3 || c.f < 2) continue;    // too old to look back on: skip
      var p0 = addedPitch(c.f, c.f - 2), p1 = addedPitch(kfN, c.f - 2);
      if (p0 > 0 && p1 > 0 && p1 <= p0 * 0.9) { kickD.hit = true; kickD.hitAt = c.t; kickD.pulse = Math.max(0.6, c.s); kickD.count++; }
    }
    kfN++;
  }
  function onsetStep(o, flux, t, dt, gap, floor, k) {
    o.hist[o.pos] = flux; o.pos = (o.pos + 1) % o.hist.length;
    o.sorted.set(o.hist); o.sorted.sort();
    var med = o.sorted[22], q75 = o.sorted[33];
    var thr = med + (k / A.sens) * Math.max(q75 - med, 1.5) + floor;
    o.hit = false;
    if (o.prev > thr && o.prev >= flux && t - o.last > gap) {
      o.pulse = Math.min(1, 0.55 + 0.45 * (o.prev - thr) / (thr + 1)); o.last = t; o.hit = true;
      if (o !== kickD) o.count++;
    }
    o.prev = flux;
  }
  function onsetDecay(o, dt, rate) {
    o.pulse *= Math.exp(-dt * rate);
    o.env += (o.pulse - o.env) * Math.min(1, dt * (o.pulse > o.env ? 40 : 14));
  }
  function resetLevels() {
    // levels start from the first frame of real audio (NaN = not yet seen), not a fixed guess
    for (var i = 0; i < 64; i++) { prevDb[i] = -100; bMean[i] = NaN; bVar[i] = 36; bN[i] = 0; }
    for (i = 0; i < 8; i++) { gMean[i] = NaN; gVar[i] = 36; gN[i] = 0; }
    fluxHist.fill(0); fluxPrev = 0; trackReset();
    snareD.hist.fill(0); snareD.prev = 0; hatD.hist.fill(0); hatD.prev = 0; kickD.hist.fill(0); kickD.prev = 0; kickPend.length = 0;
  }
  A.resetLevels = resetLevels;

  function ensureCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = A.ctx = new AC();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      // light smoothing keeps kick transients; the per-band envelopes do the rest
      analyser.smoothingTimeConstant = 0.3;
      analyser.minDecibels = -100; analyser.maxDecibels = 0;
      master = ctx.createGain(); master.gain.value = A.volume; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') { ctx.resume().catch(function () {}); }
    return true;
  }
  A.ensureCtx = ensureCtx;
  A.setVolume = function (v) { A.volume = v; if (master) master.gain.value = v; };
  function live() {
    if (!ctx || ctx.state !== 'running') return false;
    if (A.mode === 'chip' || A.mode === 'mic' || A.mode === 'tab') return true;
    return A.mode === 'file' && audioEl && !audioEl.paused;
  }
  A.live = live;
  function say(s) { A.onStatus(s); }

  /* ---------- Chip demo: a short original loop, synthesized in the browser ----------
     Square wave leads, a triangle bass and noise drums, so the page has music without loading
     a file. The kick sweeps down in pitch like a real one, which is what the detector hears. */
  var BPM = 128, S16 = 60 / BPM / 4;
  var CH = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 65]];
  var ROOT = [33, 29, 36, 31];
  var TUNE = [0, 2, 3, 2, 1, 3, 2, 0, 3, 1, 2, 3, 0, 1, 3, 2];
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function env(g, t, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function blip(type, f, t, dur, peak, dest) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    env(g, t, peak, dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function hiss(t, type, f, q, peak, dur) {
    var s = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = chip.noise; flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    env(g, t, peak, dur);
    s.connect(flt); flt.connect(g); g.connect(chip.out);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  function schedule(step, t) {
    var barAbs = Math.floor(step / 16), bar = barAbs % 4, s = step % 16, ch = CH[bar];
    var ph = barAbs % 32;                                  // 32 bars: intro, build, drop, break, drop
    var drums = (ph >= 8 && ph < 22) || ph >= 24, bassOn = ph >= 4 && !(ph >= 22 && ph < 24), lead = ph >= 16 && ph < 22 || ph >= 28;
    if (drums && s % 4 === 0) {
      var k = blip('sine', 170, t, 0.30, 0.95, chip.out);
      k.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      hiss(t, 'lowpass', 900, 0.5, 0.25, 0.03);
    }
    if (drums && (s === 4 || s === 12)) { hiss(t, 'bandpass', 1900, 0.8, 0.55, 0.13); blip('triangle', 190, t, 0.07, 0.25, chip.out); }
    if (ph >= 6 && ph < 22 || ph >= 24) {
      if (s % 4 === 2) hiss(t, 'highpass', 8000, 0.7, 0.20, 0.06);
      else if (s % 2 === 1 && ph >= 8) hiss(t, 'highpass', 10000, 0.7, 0.07, 0.025);
    }
    if (ph >= 22 && ph < 24 && s % 2 === 0) hiss(t, 'highpass', 2000 + 500 * ((ph - 22) * 16 + s), 0.7, 0.06 + 0.004 * ((ph - 22) * 16 + s), 0.05);   // riser
    if (bassOn && [0, 3, 6, 8, 11, 14].indexOf(s) >= 0) blip('triangle', mtof(ROOT[bar] + (s === 11 ? 12 : 0)), t, S16 * 1.7, 0.5, chip.out);
    var note = ch[(s * 3 + (barAbs >> 2)) % 4] + (s % 8 >= 4 ? 12 : 0) + 12;
    blip('square', mtof(note), t, 0.11, (ph < 4 ? 0.05 : 0.035) * (s % 4 === 0 ? 1 : 0.45), chip.send);   // accented on the beat
    if (lead && s % 2 === 0) {
      var n = ch[TUNE[(s / 2 + bar * 3) % 16]] + 24;
      var o = blip('square', mtof(n), t, S16 * 1.9, 0.06, chip.send);
      o.frequency.setValueAtTime(mtof(n) * 1.006, t + 0.06);
    }
  }
  function startChip() {
    if (!ensureCtx()) { say('This browser has no Web Audio support, so only the silent preview is available.'); return; }
    stopAudio();
    var out = ctx.createGain(), comp = ctx.createDynamicsCompressor(), send = ctx.createGain();
    var dl = ctx.createDelay(1.0), fb = ctx.createGain();
    out.gain.value = 0.7; dl.delayTime.value = S16 * 3; fb.gain.value = 0.33;
    send.connect(out); send.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(out);
    out.connect(comp); comp.connect(analyser); comp.connect(master);
    var nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = nb.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    chip = { out: out, comp: comp, send: send, noise: nb, next: ctx.currentTime + 0.08, step: 0 };
    chip.timer = setInterval(function () {
      if (!chip) return;
      while (chip.next < ctx.currentTime + 0.3) { schedule(chip.step, chip.next); chip.next += S16; chip.step++; }
    }, 50);
    A.mode = 'chip'; resetLevels();
    say('Chip demo playing: a built-in loop generated in your browser.');
    A.onChange();
  }
  A.startChip = startChip;

  function stopStream() {
    if (streamSrc) { try { streamSrc.disconnect(); } catch (e) {} streamSrc = null; }
    if (streamGain) { try { streamGain.disconnect(); } catch (e) {} streamGain = null; }
    if (stream) { stream.getTracks().forEach(function (t) { t.onended = null; t.stop(); }); stream = null; }
  }
  function stopAudio() {
    if (chip) {
      clearInterval(chip.timer);
      try { chip.out.gain.setTargetAtTime(0, ctx.currentTime, 0.03); } catch (e) {}
      var c = chip.comp; setTimeout(function () { try { c.disconnect(); } catch (e) {} }, 400);
      chip = null;
    }
    stopStream();
    if (audioEl) audioEl.pause();
    A.mode = 'idle';
    A.onChange();
  }
  A.stop = stopAudio;
  function attachStream(s, kind, boost) {
    stopAudio();
    stream = s;
    streamSrc = ctx.createMediaStreamSource(s);
    streamGain = ctx.createGain(); streamGain.gain.value = boost;
    streamSrc.connect(streamGain); streamGain.connect(analyser);   // not to the speakers
    resetLevels();
    A.mode = kind;
    s.getAudioTracks().forEach(function (t) {
      t.onended = function () { if (A.mode === kind) { stopAudio(); say('Audio source ended. Pick another one.'); } };
    });
    A.onChange();
  }
  A.startMic = function () {
    if (!ensureCtx()) { say('This browser has no Web Audio support.'); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say('This browser cannot open the microphone here (it needs a secure https page).'); return; }
    say('Asking for the microphone...');
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (s) {
      attachStream(s, 'mic', 2.5);
      say('Listening through the microphone. Play music near this device.');
    }).catch(function (err) {
      say(err && err.name === 'NotAllowedError' ? 'Microphone access was not allowed. Allow it in the browser to listen to the room.' : 'The microphone could not be opened.');
    });
  };
  A.canCapture = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !('ontouchstart' in window);
  A.startCapture = function () {
    if (!ensureCtx()) { say('This browser has no Web Audio support.'); return; }
    say('Pick a tab or screen, and switch on "Share audio" in the dialog.');
    navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (s) {
      // only the sound is used; drop the picture right away
      s.getVideoTracks().forEach(function (t) { t.stop(); s.removeTrack(t); });
      if (!s.getAudioTracks().length) {
        s.getTracks().forEach(function (t) { t.stop(); });
        say('That share had no sound. Try again and switch on "Share audio" (sharing a browser tab works best).');
        return;
      }
      attachStream(s, 'tab', 1.5);
      say('Following the computer audio you shared.');
    }).catch(function () { say('Nothing was shared.'); });
  };

  function ensureEl() {                              // the one audio element that plays song files
    if (audioEl) return;
    audioEl = A.audioEl = new Audio();
    audioEl.preload = 'auto';
    elSrc = ctx.createMediaElementSource(audioEl);
    elSrc.connect(analyser); elSrc.connect(master);
    audioEl.addEventListener('error', function () {
      if (A.mode !== 'file') return;
      A.mode = 'idle';
      say(A.isLostSrc() ? 'Lost could not be loaded here. It plays on the website; the chip demo works anywhere.' : 'That file would not play. Try an MP3, M4A or WAV file.');
      A.onChange();
    });
    ['play', 'pause', 'ended', 'loadedmetadata'].forEach(function (ev) { audioEl.addEventListener(ev, function () { A.onChange(); }); });
  }
  A.isLostSrc = function () { return !!audioEl && /media\/lost\.mp3$/.test(audioEl.src); };
  A.isLost = function () { return A.mode === 'file' && A.isLostSrc(); };
  A.startLost = function (onPlay) {
    if (!ensureCtx()) { say('This browser has no Web Audio support.'); return; }
    stopAudio(); ensureEl();
    if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; }
    audioEl.loop = false;
    if (!A.isLostSrc()) audioEl.src = LOST.src;
    audioEl.currentTime = 0;
    A.mode = 'file'; A.songName = 'Lost by ch4rl33'; resetLevels();
    var want = audioEl.src;
    if (kickMapSrc !== want && window.fetch) fetch(LOST.kicks).then(function (r) { return r.ok ? r.json() : null; }).then(function (k) {
      if (k && k.length && audioEl.src === want) { kickMap = k; kickMapSrc = want; kickPrevT = -1; A.kickMapReady = true; }
    }).catch(function () {});
    return audioEl.play().then(function () { say('Playing Lost by ch4rl33.'); A.onChange(); if (onPlay) onPlay(); }).catch(function () {
      if (A.mode === 'file') say('Press Play to start Lost.'); A.onChange();
    });
  };
  A.loadFile = function (f) {
    if (!f) return;
    if (!ensureCtx()) { say('This browser has no Web Audio support, so songs cannot be analyzed here.'); return; }
    stopAudio(); ensureEl();
    if (objUrl) URL.revokeObjectURL(objUrl);
    objUrl = URL.createObjectURL(f);
    audioEl.loop = true;
    audioEl.src = objUrl;
    A.mode = 'file'; A.songName = f.name || 'your song'; resetLevels();
    A.kickMapReady = false;
    var kSrc = audioEl.src;
    if (f.arrayBuffer) f.arrayBuffer().then(function (b) { analyzeKicks(b, kSrc); }, function () {});
    audioEl.play().then(function () { say('Playing ' + A.songName); A.onChange(); }).catch(function () {
      say('Loaded ' + A.songName + '. Press Play to start.'); A.onChange();
    });
  };

  /* ---------- Beat tracking ----------
     Onset strength is written into a 6 second grid at 100 Hz. Every half second the grid's
     autocorrelation picks the tempo (70 to 180 BPM, gently favoring ~120), and a phase search
     finds where the beats fall. Confidence decides whether to lock. */
  var GR = 100, GL = 600;
  var bt = A.bt = { grid: new Float32Array(GL), lin: new Float32Array(GL), sm: new Float32Array(GL), head: 0, gt: 0,
                    start: 0, P: 0.5, last: 0, conf: 0, locked: false, nextEval: 0, fired: -9 };
  function trackReset() {
    bt.grid.fill(0); bt.gt = 0; bt.start = performance.now() / 1000; bt.locked = false; bt.conf = 0;
    bt.nextEval = 0; bt.fired = -9;
  }
  function trackPush(T, o) {
    if (!bt.gt || T - bt.gt > 1) bt.gt = T;
    var k = 0;
    while (bt.gt < T) { bt.head = (bt.head + 1) % GL; bt.grid[bt.head] = 0; bt.gt += 1 / GR; k++; }
    k = Math.max(1, k);
    for (var j = 0; j < k; j++) { var c = (bt.head - j + GL) % GL; if (o / k > bt.grid[c]) bt.grid[c] = o / k; }
  }
  function trackEvaluate() {
    var o = bt.lin, sm = bt.sm, i, j, mean = 0;
    for (i = 0; i < GL; i++) o[i] = bt.grid[(bt.head + 1 + i) % GL];      // oldest to newest
    for (i = 0; i < GL; i++) {
      var acc = 0;
      for (j = -2; j <= 2; j++) { var q = Math.min(GL - 1, Math.max(0, i + j)); acc += o[q] * (3 - Math.abs(j)); }
      sm[i] = acc / 9; mean += sm[i];
    }
    mean /= GL;
    var e0 = 1e-9;
    for (i = 0; i < GL; i++) { sm[i] = Math.max(0, sm[i] - mean); e0 += sm[i] * sm[i]; }
    function ac(l) { var r = 0; for (var n = l; n < GL; n++) r += sm[n] * sm[n - l]; return r / e0; }
    var best = 0, lag = 50, lo = Math.floor(GR * 60 / 180), hiL = Math.ceil(GR * 60 / 70);
    for (var l = lo; l <= hiL; l++) {
      var bpm = 60 * GR / l, wgt = Math.exp(-0.5 * Math.pow(Math.log(bpm / 120) / Math.LN2 / 0.9, 2));
      var sc = (ac(l) + (2 * l < GL ? 0.5 * ac(2 * l) : 0)) * wgt;
      if (sc > best) { best = sc; lag = l; }
    }
    var a1 = ac(lag - 1), b1 = ac(lag), c1 = ac(lag + 1), den = a1 - 2 * b1 + c1;
    // (the fine adjustment is at most one step either way: on a nearly flat curve it could
    // come out huge or negative, and a beat period of zero or less would never end the loop below)
    var fl = lag + (den < 0 ? Math.max(-1, Math.min(1, 0.5 * (a1 - c1) / den)) : 0);
    var bestV = -1, bestPh = 0;
    for (var h = 0; h < Math.floor(fl) * 2; h++) {
      var ph = h / 2, v = 0;
      for (var m = 0; ; m++) {
        var idx = Math.round(GL - 1 - ph - m * fl);
        if (!(idx >= 1) || m > GL) break;
        v += sm[idx] + 0.5 * (sm[idx - 1] + sm[Math.min(GL - 1, idx + 1)]);
      }
      if (v > bestV) { bestV = v; bestPh = ph; }
    }
    bt.conf = best;
    bt.P = fl / GR;
    bt.last = bt.gt - bestPh / GR;
    // hysteresis: steady music locks above 0.62 and stays locked down to 0.52
    var s = Math.sqrt(A.sens);
    bt.locked = bt.locked ? best > 0.52 / s : best > 0.62 / s;
  }
  resetLevels();
  function fireBeat(t, strength) { beat = Math.max(beat, strength); lastBeat = t; beatHit = true; kickStr = strength; }
  function smoothstep(e0, e1, x) { var u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return u * u * (3 - 2 * u); }

  /* ---------- Analysis ----------
     Mastered tracks are loud and compressed: the spectrum barely moves in absolute terms. So
     each of the 64 bands follows its own typical level and how much it usually varies, and is
     drawn relative to that. Drums are found by spectral flux (sudden rises) against an
     adaptive threshold, which works on compressed music where plain loudness barely changes.
     dt: seconds since the last frame, t: picture time, T: wall clock seconds. */
  A.analyse = function (dt, t, T) {
    var i, rb = 0, rm = 0, rt = 0, sens = A.sens;
    beatHit = false;
    var isLive = live();
    if (isLive) {
      analyser.getFloatFrequencyData(fdb);
      analyser.getByteTimeDomainData(td);
      var hz = ctx.sampleRate / analyser.fftSize;
      var aStat = Math.min(1, dt / 2.5), atk = Math.min(1, dt * 40), rel = dt * 3.2;
      var flux = 0, fluxKick = 0, fluxLo = 0, fluxMid = 0, fluxHi = 0, loudest = -120;
      for (i = 0; i < 64; i++) {
        var a = Math.floor(30 * Math.pow(400, i / 64) / hz);
        var b = Math.max(a + 1, Math.ceil(30 * Math.pow(400, (i + 1) / 64) / hz));
        var d = -120;
        for (var k = a; k < b && k < 1024; k++) if (fdb[k] > d) d = fdb[k];
        if (!(d > -120)) d = -120;
        d += i * 0.12;                       // gentle tilt: music has less energy up high
        bandDb[i] = d;
        if (d > loudest) loudest = d;
        if (d > -100) {                      // learn only from real sound, never from silence
          if (bMean[i] !== bMean[i]) bMean[i] = d;
          bN[i]++;
          var bAl = Math.max(aStat, 1 / (bN[i] + 1)), dm = d - bMean[i];
          bMean[i] += dm * bAl; bVar[i] += (dm * dm - bVar[i]) * bAl;
        }
        if (bMean[i] !== bMean[i]) { bandPow[i] = 0; spec[i] = Math.max(0, spec[i] - rel); prevDb[i] = d; continue; }
        var sdv = Math.max(1.2, Math.sqrt(bVar[i]));
        var v = Math.max(0, Math.min(1, 0.5 + (d - bMean[i]) / (2.4 * sdv / sens)));
        v = Math.pow(v, 1.25) * smoothstep(-92, -64, bMean[i] + 2 * sdv);   // silent bands stay flat
        bandPow[i] = Math.pow(10, d / 10);
        spec[i] = v > spec[i] ? spec[i] + (v - spec[i]) * atk : Math.max(v, spec[i] - rel);
        var rise = Math.max(0, d - prevDb[i]);
        flux += rise * (i < 16 ? 1 : 0.25);
        if (i < 14 && Math.min(d, prevDb[i]) > -80) fluxKick += Math.min(rise, 10);
        if (i < 16) fluxLo += rise;
        else if (i >= 22 && i < 45) fluxMid += rise;         // about 250 Hz to 2 kHz: snares, claps
        else if (i >= 50) fluxHi += rise;                    // above about 3 kHz: hi-hats, cymbals
        prevDb[i] = d;
      }
      level = Math.max(0, Math.min(1, (loudest + 85) / 60));

      // onsets: a peak in spectral flux that stands clear of the recent median
      fluxHist[fluxPos] = flux; fluxPos = (fluxPos + 1) % fluxHist.length;
      fluxSorted.set(fluxHist); fluxSorted.sort();
      var med = fluxSorted[fluxSorted.length >> 1], q75 = fluxSorted[Math.floor(fluxSorted.length * 0.75)];
      var thr = med + (1.5 / sens) * Math.max(q75 - med, 1.5) + 3;
      var onset = fluxPrev > thr && fluxPrev >= flux, fluxPrevPeak = fluxPrev;
      fluxPrev = flux;
      kickFrame(T, fluxKick);
      onsetStep(snareD, fluxMid > fluxLo * 1.2 ? fluxMid : 0, t, dt, 0.2, 10, 3);
      onsetStep(hatD, fluxHi, t, dt, 0.1, 5, 2.5);
      trackPush(T, flux);
      if (T >= bt.nextEval && T - bt.start > 2.5) { trackEvaluate(); bt.nextEval = T + 0.5; }

      if (bt.locked) {
        // Locked to the tempo: pulse on the beat grid. A real onset just before a grid beat
        // fires it early; otherwise the grid fires on time, so buried kicks still land.
        var nextG = bt.last + Math.ceil((T - bt.last) / bt.P - 1e-6) * bt.P, prevG = nextG - bt.P;
        if (onset && nextG - T < 0.09 && Math.abs(nextG - bt.fired) > bt.P * 0.5) { bt.fired = nextG; fireBeat(t, 1); }
        else if (T - prevG < 0.12 && Math.abs(prevG - bt.fired) > bt.P * 0.5) { bt.fired = prevG; fireBeat(t, 0.9); }
      } else if (onset && fluxPrevPeak > thr * 1.4 && t - lastBeat > 0.35) {
        fireBeat(t, 0.45);                                // no steady tempo: only strong accents, gently
      }

      var z = 0;
      for (i = 1; i < 1000; i++) if (td[i - 1] < 128 && td[i] >= 128) { z = i; break; }
      var wk = Math.min(1, dt * 18);
      for (i = 0; i < 256; i++) { waveF[i] += (td[z + i * 4] - waveF[i]) * wk; waveTex[i] = waveF[i]; }
      rb = groupLevel(0, 0, 18, dt); rm = groupLevel(1, 18, 45, dt); rt = groupLevel(2, 45, 64, dt);
      for (var gq = 0; gq < 4; gq++) band4T[gq] = groupLevel(3 + gq, B4[gq], B4[gq + 1], dt);
      energyT = groupLevel(7, 0, 64, dt, 6);
    } else {
      // silent preview: a slow pulse, a soft backbeat and ticking hats, so every reaction can be seen
      var ph = (t * 1.5) % 1, kick = Math.exp(-ph * 5);
      for (i = 0; i < 64; i++) {
        var sv = 0.26 + 0.22 * Math.sin(t * 1.3 + i * 0.35) + 0.18 * Math.sin(t * 2.9 - i * 0.11);
        spec[i] = Math.max(0, Math.min(1, sv * (1 - i / 64 * 0.4) + (i < 10 ? kick * 0.4 : 0)));
      }
      for (i = 0; i < 256; i++) waveTex[i] = 128 + 46 * Math.sin(i * 0.11 + t * 2.0) * Math.sin(i * 0.021 + t * 0.7);
      rb = 0.2 + 0.5 * kick; rm = 0.35 + 0.15 * Math.sin(t * 0.9); rt = 0.3 + 0.2 * Math.sin(t * 2.3);
      if (ph < dt * 1.5 && t - lastBeat > 0.3) { beat = 0.7; lastBeat = t; beatHit = true; kickStr = 0.7; }
      var ph2 = (ph + 0.5) % 1, ph4 = (ph * 4) % 1;
      snareD.hit = ph2 < dt * 1.5; if (snareD.hit) snareD.pulse = 0.6;
      kickD.hit = ph < dt * 1.5; if (kickD.hit) { kickD.pulse = 0.7; kickD.hitAt = T; }
      hatD.hit = ph4 < dt * 6; if (hatD.hit) hatD.pulse = 0.4;
      level = 0;
    }
    bass += (rb - bass) * Math.min(1, dt * 14);
    mid += (rm - mid) * Math.min(1, dt * 9);
    treb += (rt - treb) * Math.min(1, dt * 12);
    var eT = isLive ? energyT : rb * 0.6 + rm * 0.4;
    energy += (eT - energy) * Math.min(1, dt * 1.5);   // slow, for camera motion
    onsetDecay(snareD, dt, 7); onsetDecay(hatD, dt, 14); onsetDecay(kickD, dt, 9);
    for (var bq = 0; bq < 4; bq++) {
      var tgt = isLive ? band4T[bq] : (bq === 0 ? rb : bq === 3 ? rt : rm);
      band4[bq] += (tgt - band4[bq]) * Math.min(1, dt * (tgt > band4[bq] ? 30 : 6));
    }
    beat *= Math.exp(-dt * 9);
    beatEnv += (beat - beatEnv) * Math.min(1, dt * (beat > beatEnv ? 30 : 9));
    // While a steady beat is present, the low bands duck between kicks and slam back up on
    // each one (sidechain style), so the kick reads clearly even under sustained bass.
    groove += (((isLive ? bt.locked : true) ? 1 : 0) - groove) * Math.min(1, dt * 2);
    for (i = 0; i < 64; i++) {
      var w = Math.max(0, 1 - i / 30) * groove;
      specRaw[i] = Math.min(1, spec[i] * (1 - 0.7 * w * (1 - beatEnv)) + beatEnv * 0.3 * w);
    }
    for (i = 0; i < 64; i++) {
      var sm = (specRaw[Math.max(0, i - 1)] + 2 * specRaw[i] + specRaw[Math.min(63, i + 1)]) / 4;
      specTex[i] = Math.round(sm * 255);
    }
    A.bass = bass; A.mid = mid; A.treb = treb; A.beat = beat; A.beatEnv = beatEnv; A.energy = energy;
    A.level = level; A.beatHit = beatHit; A.kickStr = kickStr; A.isLive = isLive;
  };
})();
