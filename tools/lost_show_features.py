"""Measure a song for the Lost show: band envelopes at 20 per second, bell hits,
off-beat bass hits and hats. Usage: python lost_show_features.py song.mp3 kicks.json out.json
(needs numpy and ffmpeg)."""
import base64, json, subprocess, sys
import numpy as np

sr = 44100
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '2', '-ar', str(sr), '-f', 'f32le', '-'],
                     capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)
M = x.mean(1); S = (x[:, 0] - x[:, 1]) / 2
hop, n = 441, 4096                                    # 10 ms steps
win = np.hanning(n); fr = (len(M) - n) // hop
freqs = np.fft.rfftfreq(n, 1 / sr)
bands = {'kick': (30, 90), 'body': (90, 250), 'growl': (250, 700), 'bell': (2000, 5000), 'air': (7000, 16000)}
idx = {k: (freqs >= a) & (freqs < b) for k, (a, b) in bands.items()}
E = {k: np.zeros(fr) for k in bands}; flux = {k: np.zeros(fr) for k in ('bell', 'low', 'air')}
loud = np.zeros(fr); width = np.zeros(fr); prev = None
for i in range(fr):
    seg = M[i * hop:i * hop + n]
    mag = np.abs(np.fft.rfft(seg * win))
    for k in bands: E[k][i] = (mag[idx[k]] ** 2).sum()
    if prev is not None:
        d = np.maximum(0, np.log1p(mag * 50) - np.log1p(prev * 50))
        flux['bell'][i] = d[idx['bell']].sum()
        flux['low'][i] = d[(freqs >= 90) & (freqs < 700)].sum()
        flux['air'][i] = d[idx['air']].sum() * idx['bell'].sum() / idx['air'].sum()
    prev = mag
    rm = np.sqrt(np.mean(seg ** 2) + 1e-12)
    loud[i] = rm * rm
    width[i] = np.sqrt(np.mean(S[i * hop:i * hop + n] ** 2) + 1e-12) / rm
t = (np.arange(fr) * hop + n / 2) / sr

def env20(v, lo=-48.0):                               # dB below the song's loudest, as 0..255
    db = 10 * np.log10(v + 1e-12); db -= np.percentile(db, 99.5)
    g = np.interp(np.arange(0, t[-1], 0.05), t, db)
    return np.clip((g - lo) / -lo * 255, 0, 255).astype(np.uint8)

def onsets(f, gap, k=1.6, floor_pct=60):
    med = np.array([np.median(f[max(0, i - 50):i + 50]) for i in range(len(f))])
    thr = med * k + np.percentile(f, floor_pct) * 0.5
    out, last = [], -9
    for i in range(1, len(f) - 1):
        if f[i] > thr[i] and f[i] >= f[i - 1] and f[i] >= f[i + 1] and t[i] - last > gap:
            out.append(round(float(t[i] - n / 2 / sr + 0.012), 3)); last = t[i]
    return out

kicks = np.array([k[0] for k in json.load(open(sys.argv[2]))])
bell = onsets(flux['bell'], 0.09)
belldb = 10 * np.log10(np.interp(bell, t, E['bell']) + 1e-12) - np.percentile(10 * np.log10(E['bell'] + 1e-12), 99.5)
ti = lambda b: int(np.argmin(np.abs(t - n / 2 / sr - b + 0.012)))
# a bell is bright in 2 to 5 kHz without the burst of air that a hat or snare brings, so
# each hit: [time, loudness 0..1, how bell-like 0..1]
bell = [[b, round(float(min(1, (d + 30) / 26)), 2), round(float(min(1, flux['bell'][ti(b)] / (2.5 * flux['air'][ti(b)] + 1e-9))), 2)]
        for b, d in zip(bell, belldb) if d > -30]
low = onsets(flux['low'], 0.1)
off = [b for b in low if np.min(np.abs(kicks - b)) > 0.07 and np.interp(b, t, 10 * np.log10(E['growl'] + E['body'] + 1e-12)) > np.percentile(10 * np.log10(E['growl'] + E['body'] + 1e-12), 99.5) - 16]
# hats (and anything else that is one short burst of air): [time, strength 0..1]
hat = onsets(flux['air'], 0.09, k=2.2, floor_pct=75)
hs = np.array([flux['air'][ti(b)] for b in hat]); hs = hs / (np.percentile(hs, 95) + 1e-9)
hat = [[round(b + 0.03, 3), round(float(min(1, v)), 2)] for b, v in zip(hat, hs) if v > 0.25]   # (the burst is a little after the first rise)
out = {'rate': 20, 'n': int(len(env20(loud))),
       'env': {k: base64.b64encode(env20(E[k]).tobytes()).decode() for k in bands},
       'loud': base64.b64encode(env20(loud).tobytes()).decode(),
       'width': base64.b64encode(np.clip(np.interp(np.arange(0, t[-1], 0.05), t, width) * 200, 0, 255).astype(np.uint8).tobytes()).decode(),
       'bells': bell, 'offbeat': off, 'hats': hat}
json.dump(out, open(sys.argv[3], 'w'), separators=(',', ':'))
print('frames', out['n'], 'bells', len(bell), 'offbeat bass', len(off), 'hats', len(hat))
