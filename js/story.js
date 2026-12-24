/* What the scene shows at every point of the page. Pure functions: same input, same picture.
   k is the position in steps: 3.5 = half way between step 3 and step 4. */
export const LAYERS = ['insulation', 'structure', 'membrane', 'underlayment', 'flashing', 'panels', 'vents', 'gutters'];
export const STEPS = ['house', 'head', 'apart', ...LAYERS, 'chimney', 'seam', 'eave', 'close', 'plane'];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };

/* open: 0 closed, 1 apart. focus: layers above this one are lifted out of the way (8 = none).
   pack: 0 evenly spread, 1 stacked close, 2 tight fan. panel: extra gap between clips and panels. high: how far the other layers sink into the mist. air: haze over the surroundings.
   cam: middle of the subject, its half size in metres (the camera finds the distance that fits it), turn and tilt in degrees. area: free part of the screen, left top right bottom. */
const at = (name, o) => ({ k: typeof name === 'number' ? name : STEPS.indexOf(name), ...o });
const A = { hero: [.335, .10, .985, .93], side: [.375, .09, .985, .95], tall: [.36, .035, .99, .99], full: [0, 0, 1, 1] }, P = { hero: [.02, .43, .98, .95], side: [.0, .10, 1, .56], tall: [.02, .09, .98, .53], full: [0, 0, 1, 1] }, Q = { hero: [.02, .52, .98, .96], side: [.02, .115, .98, .47], tall: [.08, .115, .92, .43], full: [0, 0, 1, 1] };          // wide, tall, short phone
const layer = (i, y, yaw, pitch, hy = 1.55) => at(LAYERS[i], { air: .54, open: 1, focus: i, pack: 1, panel: 0, high: 1, cam: [0, y, 0, 5.7, hy, 3.6, yaw, pitch], area: 'side' });
const KEYS = [
  at('house', { air: 0, open: 0, focus: 8, pack: 0, panel: 0, high: 0, cam: [0, 3.7, 0, 5.8, 3.8, 3.9, 33, 4], area: 'hero' }),
  at('head', { air: 0.42, open: 0, focus: 8, pack: 0, panel: 0, high: 0, cam: [0, 5.1, 0, 5.4, 1.9, 3.6, 20, 20], area: 'side' }),
  at('apart', { air: 0.5, open: 1, focus: 8, pack: 0, panel: 0, high: 0, cam: [0, 7.75, 0, 5.9, 5.0, 4.3, 37, 12], area: 'tall' }),
  { ...layer(0, 4.0, 30, 30, 1.0), block: 1 }, layer(1, 5.4, 21, 20, 1.8), layer(2, 6.1, 9, 26), layer(3, 6.4, -5, 27), layer(4, 6.65, -17, 27), layer(5, 7.05, -29, 25), layer(6, 7.7, -16, 21, 1.7), layer(7, 5.4, 12, 13, 2.6),
  at(10.5, { air: .44, open: 1, focus: 4, rise: { L_clips: 1 }, pack: 1, panel: 0, high: .75, cam: [1.1, 5.5, .7, 3.9, 1.8, 2.4, 20, 19], area: 'side' }),          // the metal is out of the way before the camera moves in
  at('chimney', { air: 0.3, open: 1, focus: 4, rise: { L_clips: 1 }, pack: 2, panel: 0, high: .35, cam: [2.39, 5.72, 1.62, .74, .50, .55, 31, 27], area: 'side' }),
  at('seam', { air: 0.2, open: 1, focus: 4.54, pack: 2, panel: 0, high: 0, cam: [1.7, 4.62, 3.45, 1.2, .6, .7, 36, 17], area: 'side' }),
  at('eave', { air: 0.25, open: 1, focus: 8, pack: 2, panel: 0, high: 0, cam: [5.55, 3.90, 4.10, .42, .46, .36, 43, 12], area: 'side' }),
  at(13.42, { air: 0.12, open: 1, focus: 8, pack: .7, panel: 0, high: 0, cam: [0, 5.2, 0, 5.9, 4.6, 4.3, 30, 13], area: 'side' }),
  at(13.94, { air: 0, open: 0, focus: 8, pack: .7, panel: 0, high: 0, cam: [0, 3.9, 0, 5.8, 3.8, 3.9, 6, 9], area: 'side' }),
  at('plane', { air: 0, open: 0, focus: 8, pack: 0, panel: 0, high: 0, cam: [-3 * 11.8 / 29, 4.518, 2.976, 2.66, .2, .2, 0, 53.13], area: 'full' }),          // three panels to the left, so the chimney stays out of the corner
];

/* how high each layer is lifted out of the way at a keyframe, and between two of them. One layer: in the order of the building. Many at once (block): together, the upper ones a little ahead, so nothing overtakes. */
const rest = (o, n) => o.rise?.[n] ?? smooth(G[n].i - o.focus);
function rises(a, b, raw, focus) { const names = Object.keys(G); if (!b.block && !a.rise && !b.rise) return names.map(n => smooth(G[n].i - focus)); return names.map(n => { const A = rest(a, n), B = rest(b, n), late = B > A ? 1 - G[n].i / 7 : G[n].i / 7; return A + (B - A) * smooth(raw * 1.4 - late * .4); }); }

export function story(k, view) {
  k = Number.isNaN(k) ? 0 : clamp(k, 0, STEPS.length - 1); let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].k <= k) i++;
  const a = KEYS[i], b = KEYS[i + 1], raw = clamp((k - a.k) / (b.k - a.k)), t = lerp(raw, raw * raw * (3 - 2 * raw), .75), R = view.tall ? view.short ? Q : P : A, n = key => lerp(a[key], b[key], t), wide = o => o.k === STEPS.length - 1 ? o.cam.with(3, Math.min(o.cam[3], 1.5 * (view.aspect || 1))) : o.cam, A_ = wide(a), B_ = wide(b), cam = A_.map((x, j) => lerp(x, B_[j], t));      // the last view stays on the metal at every screen shape
  const near = clamp(Math.round(k), 0, STEPS.length - 1), active = LAYERS.includes(STEPS[near]) ? STEPS[near] : null;
  return { step: near, active, open: n('open'), focus: n('focus'), rise: rises(a, b, raw, n('focus')), spread: b.block ? 0 : .7, pack: n('pack'), panel: n('panel'), high: n('high'), air: n('air'), cam: { x: cam[0], y: cam[1], z: cam[2], hx: cam[3], hy: cam[4], hz: cam[5], yaw: cam[6], pitch: cam[7] }, area: R[a.area].map((x, j) => lerp(x, R[b.area][j], t)) };
}

/* Height of every group: evenly spread, stacked close, tight fan. `late`: the upper layers start first, so no piece ever passes through the one above (checked by tools/pieces.mjs). `i` is its place in the build order; the decking follows the trusses a little later. */
const G = {
  L_insulation: { i: 0, late: 0.54, up: [0, 0, 0] }, L_structure: { i: 1, late: 0.54, up: [.9, .35, 0] }, L_deck: { i: 1.3, late: 0.49, up: [1.65, .8, .05] }, L_membrane: { i: 2, late: 0.32, up: [2.5, 1.08, .12] }, L_underlayment: { i: 3, late: 0.29, up: [3.3, 1.34, .19] }, L_flashing: { i: 4, late: 0.17, up: [4.05, 1.6, .26] },
  L_clips: { i: 4.5, late: .16, up: [4.55, 1.78, .29] }, L_panels: { i: 5, late: 0.04, up: [4.95, 1.98, .36], panel: 1 }, L_vents: { i: 6, late: 0, panel: 1, up: [5.9, 2.4, .47], out: [.55, .14, .02], down: [-.75, -.32, -.05], far: [1.5, -1.0] }, L_gutters: { i: 7, late: 0.2, up: [0, 0, 0], out: [1.05, .42, .10], down: [-.12, 0, 0], far: [2.6, .3] },
};
/* how far a piece has moved: t of the whole layer, o its place in the wave (0 first, 1 last), w the length of the wave. The same formula runs on the graphics chip. */
export const turnOf = (t, o, w = .7) => smooth(t * (1 + w) - o * w);
const WAVE = .4, LONG = 1.54, RAISE = 6.4, mix3 = (a, p) => p <= 1 ? lerp(a[0], a[1], p) : lerp(a[1], a[2], p - 1);
/* up/out/down follow `open`; raise is the extra lift of everything above the layer in focus. total = both, used for shading and tests. */
export function lifts(s) {
  const r = {};
  for (const [j, [n, g]] of Object.entries(G).entries()) {
    const open = clamp(s.open * LONG - g.late), away = s.rise ? s.rise[j] : smooth(g.i - s.focus), side = n === 'L_gutters', up = mix3(g.up, s.pack) + (g.panel ? s.panel : 0), raise = side ? 0 : RAISE;
    r[n] = { i: g.i, open, wave: WAVE, spread: s.spread ?? .7, away, up, raise, out: s.open && g.out ? mix3(g.out, s.pack) : 0, down: s.open && g.down ? mix3(g.down, s.pack) : 0, farOut: g.far?.[0] || 0, farDown: g.far?.[1] || 0, total: smooth(open) * (up + raise * away) };
  }
  return r;
}

/* Tall screens need a wider lens, or the camera would have to stand in the neighbour's garden. */
export const fovOf = a => 28 + 18 * clamp((1.1 - a) / .6);

/* Camera distance that fits the whole box into the free area, and the shift that centres it there. Exact for perspective: every corner is checked. */
export function fit({ hx, hy, hz, yaw, pitch }, [l, t, r, b], W, H, fov) {
  const T = Math.tan(fov * Math.PI / 360), a = W / H, y = yaw * Math.PI / 180, p = pitch * Math.PI / 180, cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p); let dist = 0;
  for (const i of [-hx, hx]) for (const j of [-hy, hy]) for (const k of [-hz, hz]) { const right = i * cy - k * sy, away = i * sy + k * cy, near = away * cp + j * sp, up = j * cp - away * sp; dist = Math.max(dist, near + Math.abs(right) / (T * a * (r - l)), near + Math.abs(up) / (T * (b - t))); }
  return { dist, sx: l + r - 1, sy: 1 - t - b };
}
