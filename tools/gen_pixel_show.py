import re, sys
ref = open(sys.argv[1]).read().split('\n')
def at(pat, start=0):
    for i in range(start, len(ref)):
        if ref[i].startswith(pat): return i
    raise SystemExit('missing ' + pat)
def rng(a, b): return '\n'.join(ref[a:b])
i_sc = at('  var SCENES = ['); i_sc_end = at('    // not a landscape', i_sc)
scenes = rng(i_sc, i_sc_end).rstrip().rstrip(',') + '\n  ];'
i_bar = at('  function bar(n)'); i_hsh = at('  function hsh(n)')
i_fe = at('  function fe(name, t)'); i_any = at('  function anyIn('); i_any_end = at('  function showScene(')
i_73 = at('  function planB73('); i_recut = at('  function planRecut('); i_75 = at('  function planB75('); i_step = at('  function showStep(')
i_hy = at('  var HYDRA_PRESETS = ['); i_hy_end = at('  ];', i_hy) + 1
build = re.search(r"ver: '(b\d+)'", '\n'.join(ref)).group(1)
out = f'''/* Pixelsea: the Lost show.
   This file is the Mirrorsea visualizer's Lost show, copied as it stands (the plan the 3D
   visualizer runs, build {build[1:]}, with every earlier cut it is built on): for any moment of
   the song, plan(t) says which scene, camera shot, logo, objects, scope, Hydra preset, effect
   levels and picture stages the show wants. Nothing in the plans is changed. The pixel
   visualizer reads the same plan and plays it on its own grid and palette (see showStep in
   app.js), so the two shows stay the same show. It is generated from visualizer/index.html by
   tools/gen_pixel_show.py; to pick up a newer cut, run that again instead of editing here. */
(function () {{
  'use strict';
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var V = {{ song: {{ drop: 32.24, close: 296, end: 305.4 }} }};
  // the running state the plans read: the measured song, and the decaying bell and off-beat hits
  var SH = {{ data: null, bellE: 0, burstE: 0, bendT: -1 }};
  function sm(a, b, x) {{ x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }}
  // the 3D visualizer's scenes, which the plans name by number (0 Chrome Lagoon, 1 Golden Hour
  // City, 2 Violet Mesa, 3 Mercury Dawn, 4 Neon Skyline, 5 Emerald Midnight, 6 Prism Void)
{scenes}
  function lin(c) {{ return c.map(function (v) {{ return Math.pow(v, 2.2); }}); }}
  // (laid out the way the pixel visualizer's own scenes are: no pillars or checker floor, and a
  // banded sun wherever the sun sits low)
  function flat(s) {{
    return [].concat(lin(s.skyTop), lin(s.skyHor), lin(s.sunCol), [s.sunAz, s.sunEl], lin(s.terA), lin(s.terB), lin(s.water),
      lin(s.pilCol), lin(s.sphTint), lin(s.aur), s.A, [0, s.B[1], 0, s.B[3]], [s.C[0], s.C[1], s.C[2], s.sunEl < 0.25 ? 1 : 0], [s.speed], s.D || [0, 0, 0, 0]);
  }}
  var PALE = [0.8, 0.86, 0.95], DEEP = [0.2, 0.42, 1.0];
{ref[i_bar]}
{ref[i_hsh]}
{rng(i_fe, i_any_end)}
{rng(i_73, i_recut)}
{rng(i_75, i_step)}
  // the 3D visualizer's Hydra presets, which the plans name by number
{rng(i_hy, i_hy_end)}
  window.PXShow = {{ SH: SH, plan: plan{build.upper()}, build: '{build[1:]}', SPAL: SPAL, SCENES: SCENES.map(flat), song: V.song, HYDRA: HYDRA_PRESETS,
                    fe: fe, anyIn: anyIn, hsh: hsh, shot: shot, calm: calm }};
}})();
'''
open(sys.argv[2], 'w').write(out)
