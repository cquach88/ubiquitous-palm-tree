// Offline render of the Lost show: steps the visualizer one frame at a time against the song's
// own audio data, so the result is frame-accurate however slowly this machine draws.
//
//   node tools/render_show.cjs <repo root> <frames dir> [start s] [end s] [width] [height] [fps] [port]
//
// Writes frames as f_000000.jpg ... (numbered by frame of the whole song, so parts rendered
// separately line up). Join them with the song afterwards:
//
//   ffmpeg -framerate 30 -i frames/f_%06d.jpg -i visualizer/media/lost.mp3 -c:v libx264 \
//     -pix_fmt yuv420p -crf 20 -c:a aac -b:a 192k -shortest lost.mp4
//
// How: the page's clock, its animation frames, the song position and the analyser's data are
// replaced before the app loads. The app itself is not changed.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const a = process.argv;
const root = a[2], out = a[3], T0 = +(a[4] || 0), T1 = +(a[5] || 308.87), W = +(a[6] || 1280), H = +(a[7] || 720), FPS = +(a[8] || 30), PORT = +(a[9] || 8860);
const PRE = 5;                                        // seconds drawn before the start and thrown away, so trails and feedback are warm
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (f.endsWith('/')) f += 'index.html';
  fs.stat(f, (e, st) => {
    if (e) { r.writeHead(404); r.end(); return; }
    const type = f.endsWith('.mp3') ? 'audio/mpeg' : f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream';
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
    if (m) { const s = +m[1], e2 = m[2] ? +m[2] : st.size - 1;
      r.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${s}-${e2}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': e2 - s + 1 });
      fs.createReadStream(f, { start: s, end: e2 }).pipe(r);
    } else { r.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes' }); fs.createReadStream(f).pipe(r); }
  });
}).listen(PORT);

function inject() {
  const R = window.__R = { manual: false, vnow: 0, vBase: 0, dBase: 0, pos: 0, playing: false, q: [], pcm: null, sr: 0, sm: new WeakMap() };
  // --- the clock and the animation frames ---
  const realNow = performance.now.bind(performance), realRAF = window.requestAnimationFrame.bind(window), realDate = Date.now.bind(Date);
  performance.now = () => R.manual ? R.vnow : realNow();
  Date.now = () => R.manual ? R.dBase + (R.vnow - R.vBase) : realDate();
  window.requestAnimationFrame = (cb) => { if (!R.manual) return realRAF(cb); R.q.push(cb); return 1; };
  R.go = () => { R.vnow = R.vBase = realNow(); R.dBase = realDate(); R.manual = true; };
  R.sync = () => { R.vnow = Math.max(R.vnow, realNow()); };
  R.step = (dtMs, pos) => { R.vnow += dtMs; if (pos != null) R.pos = pos; const q = R.q; R.q = []; for (const cb of q) cb(R.vnow); };
  // --- the song: never really played; its position is whatever frame is being drawn ---
  const P = HTMLMediaElement.prototype;
  Object.defineProperty(P, 'currentTime', { get() { return R.pos; }, set(v) { R.pos = +v; }, configurable: true });
  Object.defineProperty(P, 'paused', { get() { return !R.playing; }, configurable: true });
  P.play = function () { R.playing = true; this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')); return Promise.resolve(); };
  P.pause = function () { if (R.playing) { R.playing = false; this.dispatchEvent(new Event('pause')); } };
  ['outputLatency', 'baseLatency'].forEach((k) => { try { Object.defineProperty(AudioContext.prototype, k, { get() { return 0; }, configurable: true }); } catch (e) {} });
  // --- the analyser: the same numbers the browser's own would give at this point of the song ---
  R.load = async (url) => {
    R.sr = new AudioContext().sampleRate;
    const buf = await (await fetch(url)).arrayBuffer();
    const au = await new OfflineAudioContext(2, 2, R.sr).decodeAudioData(buf);
    const L = au.getChannelData(0), Rr = au.numberOfChannels > 1 ? au.getChannelData(1) : L, m = new Float32Array(au.length);
    for (let i = 0; i < m.length; i++) m[i] = 0.5 * (L[i] + Rr[i]);
    R.pcm = m; return [R.sr, au.duration];
  };
  function win(n) {                                   // the last n samples heard
    const o = new Float32Array(n);
    if (!R.pcm || !R.playing) return o;
    const end = Math.round(R.pos * R.sr);
    for (let i = 0; i < n; i++) { const j = end - n + i; o[i] = j >= 0 && j < R.pcm.length ? R.pcm[j] : 0; }
    return o;
  }
  const AP = AnalyserNode.prototype;
  AP.getByteTimeDomainData = function (arr) {
    const x = win(this.fftSize);
    for (let i = 0; i < arr.length; i++) arr[i] = Math.max(0, Math.min(255, Math.floor(128 * (1 + (x[i] || 0)))));
  };
  AP.getFloatFrequencyData = function (arr) {
    const N = this.fftSize, x = win(N), re = new Float64Array(N), im = new Float64Array(N);
    for (let n = 0; n < N; n++) re[n] = x[n] * (0.42 - 0.5 * Math.cos(2 * Math.PI * n / N) + 0.08 * Math.cos(4 * Math.PI * n / N));   // Blackman
    for (let i = 1, j = 0; i < N; i++) {              // bit reversal
      let bit = N >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
    }
    for (let len = 2; len <= N; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < N; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const ur = re[i + k], ui = im[i + k], h = i + k + len / 2;
          const vr = re[h] * cr - im[h] * ci, vi = re[h] * ci + im[h] * cr;
          re[i + k] = ur + vr; im[i + k] = ui + vi; re[h] = ur - vr; im[h] = ui - vi;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
    let sm = R.sm.get(this);
    if (!sm) { sm = new Float64Array(N / 2); R.sm.set(this, sm); }
    const tau = this.smoothingTimeConstant;
    for (let k = 0; k < arr.length && k < N / 2; k++) {
      sm[k] = tau * sm[k] + (1 - tau) * Math.hypot(re[k], im[k]) / N;
      arr[k] = sm[k] > 0 ? 20 * Math.log10(sm[k]) : -Infinity;
    }
  };
  // --- one frame out: whichever canvas is on top ---
  R.grab = (w, h, q) => {
    if (!R.cv) { R.cv = document.createElement('canvas'); R.cv.width = w; R.cv.height = h; R.cx = R.cv.getContext('2d'); }
    const hv = document.getElementById('hydraView');
    // a frame the show holds is not drawn again, so the canvas has nothing new to give: keep the last picture
    const sh = window.__lostShow;
    if (!(sh && sh.on && sh.hold && R.had)) R.cx.drawImage(hv && hv.classList.contains('on') ? hv : document.getElementById('view'), 0, 0, w, h);
    R.had = true;
    return R.cv.toDataURL('image/jpeg', q);
  };
}

(async () => {
  const t00 = Date.now();
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: W + 2, height: H } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(inject);
  await p.addInitScript(() => { try { localStorage.setItem('mirrorsea.lostShow', 'on'); } catch (e) {} });
  await p.goto(`http://localhost:${PORT}/visualizer/`);
  await p.waitForFunction(() => document.getElementById('loader').classList.contains('done'), null, { timeout: 300000 });
  console.log('audio', await p.evaluate(() => window.__R.load('media/lost.mp3')));
  await p.evaluate(() => { document.body.classList.add('hideui'); window.__R.go(); });
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: W, height: H });   // a new window size lets the app's quality control look upward again
  await p.waitForTimeout(300);
  await p.evaluate(() => { window.__R.sync(); document.getElementById('demoBtn').click(); });
  const dt = 1000 / FPS, n0 = Math.round(T0 * FPS), n1 = Math.round(T1 * FPS), pre = Math.max(0, n0 - PRE * FPS);
  // the show's data and Hydra load in real time: hold the song at the first frame until the show is running
  for (let i = 0; i < 400; i++) {
    const st = await p.evaluate(([d, pos]) => { window.__R.step(d, pos); const s = window.__lostShow, h = window.__viz.hydra(); return [s.on, h.loaded]; }, [dt, pre / FPS]);
    if (st[0] && st[1] && i > 20) break;
    await p.waitForTimeout(100);
    if (i === 399) throw new Error('the show did not start');
  }
  console.log('show running after', ((Date.now() - t00) / 1000).toFixed(0), 's; stats', JSON.stringify(await p.evaluate(() => { const s = window.__viz.stats(); return { w: s.w, h: s.h, cw: s.cw, ch: s.ch, fx: s.fx }; })));
  // the app picks its own drawing resolution from how fast frames come; at a steady pace it climbs to full
  let last = '', same = 0;
  for (let i = 0; i < 3000 && same < 240; i++) {
    const st = await p.evaluate(([d, pos]) => { window.__R.step(d, pos); const s = window.__viz.stats(); return s.w + 'x' + s.h + ' of ' + s.cw + 'x' + s.ch; }, [dt, pre / FPS]);
    if (st === last) same++; else { same = 0; last = st; console.log('drawing at', st, 'after', i, 'frames'); }
    const m = /^(\d+)x\d+ of (\d+)x/.exec(st); if (m && +m[1] >= +m[2] * 0.99 && same > 30) break;
  }
  const t0 = Date.now();
  for (let n = pre; n < n1; n++) {
    const keep = n >= n0, file = path.join(out, 'f_' + String(n).padStart(6, '0') + '.jpg');
    const url = await p.evaluate(([d, pos, k, w, h]) => { window.__R.step(d, pos); return k ? window.__R.grab(w, h, 0.9) : ''; }, [dt, n / FPS, keep, W, H]);
    if (keep) fs.writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    if ((n - pre) % 150 === 149) console.log('frame', n, 'song', (n / FPS).toFixed(1), 's;', ((Date.now() - t0) / (n - pre + 1)).toFixed(0), 'ms a frame');
  }
  console.log('done', n0, 'to', n1, 'in', ((Date.now() - t00) / 60000).toFixed(1), 'min; errors', errs);
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
