/* The page: turns the scroll position into a step, shows the matching picture (still first, live house once ready), and runs Explore and the form. */
import { story, fit, fovOf, STEPS, LAYERS } from './story.js'; import { paced } from './even.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, small = Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory || 8) < 4;
const steps = $$('.step'), services = $('#services'), canvas = $('#house'), NAME = Object.fromEntries($$('#list [data-layer]').map(d => [d.dataset.layer, $('button', d).textContent])), LAST = STEPS.length - 1;
/* how much of the light veil behind the words is needed at each step */
const VEIL = [0, .85, .7, ...LAYERS.map(() => .55), 1, 1, 1, .92, 0];
root.classList.add('js'); let stops = [], k = 0, seen = 0, speed = 0, stage = null, live = false, W = 1, H = 1;          // k: where the page is, seen: where the words are on their way there
const view = () => ({ aspect: W / H, tall: W / H < .95, short: H < 700 });

/* ---------- where are we ---------- */
function measure() {
  W = root.clientWidth; H = innerHeight; const y = scrollY; stops = steps.map(s => { const r = s.getBoundingClientRect(); return r.top + y + r.height / 2 - H / 2; }); stops[0] = 0; stops.push(services.getBoundingClientRect().top + y);
  const s = story(LAST, view()), f = fit(s.cam, s.area, W, H, fovOf(W / H)), metre = H / (2 * f.dist * Math.tan(fovOf(W / H) * Math.PI / 360)), pitch = 11.8 / 29 * metre, first = W / 2 + (-5.9 - s.cam.x) * metre, gut = parseFloat(getComputedStyle(services).paddingRight), n = Math.ceil((gut - first) / pitch), left = first + n * pitch, room = (W - left - gut) / pitch, span = room >= 10.6 ? 3 : Math.floor(room / 4), wide = !view().tall && pitch * span > 205;          // the metal seams set the columns of the page below
  root.style.setProperty('--seam', pitch.toFixed(2) + 'px'); root.classList.toggle('wide', wide); root.style.setProperty('--span', span); root.style.setProperty('--left', wide ? left.toFixed(1) + 'px' : 'var(--gut)'); readText();
}
function where(y) { let i = 0; while (i < stops.length - 2 && stops[i + 1] <= y) i++; return clamp(i + (y - stops[i]) / Math.max(1, stops[i + 1] - stops[i]), 0, LAST); }

/* ---------- one loop moves everything: first the words, then the house, then the red lines, all in the same picture ---------- */
let queued = false, last = 0, near = -1; const box = steps.map(s => s.firstElementChild), kept = new Map(), RAIL = [];
const put = (el, name, v) => { let m = kept.get(el); if (!m) kept.set(el, m = {}); if (m[name] !== v) { m[name] = v; name[0] === '-' ? el.style.setProperty(name, v) : el.classList.toggle(name, v); } };          // touches the page only when something really changed
function ask() { if (!queued) { queued = true; requestAnimationFrame(beat); } }
function beat(now) { queued = false; const dt = last ? clamp((now - last) / 1000, .001, .05) : 1 / 60; let more = follow(dt); if (live && stage.on) more = stage.frame(now) || more; last = more ? now : 0; if (more) ask(); }

/* reads the scroll position and tells the house where to go */
function update(snap) {
  const was = k, y = scrollY; k = where(y); if (snap === true || reduce || Math.abs(k - seen) > 1.6) { seen = k; speed = 0; if (stage) stage.far = true; }          // a long way at once: the house glides there by itself
  put(root, 'past', y > services.offsetTop + 60); if (!explore.on) { if (stage) stage.spinTo *= Math.exp(-Math.abs(k - was) * 3); show(); }
  if (live) { if (y < services.offsetTop + services.offsetHeight + 40 || explore.on) stage.start(); else stage.stop(); }
  words(); ask();
}
/* words and house follow the scroll as one: a wheel moves the page in jolts, this turns them into one flowing movement */
function follow(dt) {
  if (seen === k) return false; const o = 2 / .24, x = o * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = seen - k, t = (speed + o * d) * dt; speed = (speed - o * t) * e; seen = k + (d + t) * e; if (Math.abs(seen - k) < 6e-4 && Math.abs(speed) < 8e-3) { seen = k; speed = 0; } words(); if (live && !explore.on) show(); return seen !== k;
}
function words() {
  const i = Math.floor(seen), t = seen - i, now = Math.round(seen), veil = VEIL[i] + ((VEIL[i + 1] ?? 0) - VEIL[i]) * t;
  box.forEach((b, j) => { const d = Math.abs(seen - j); if (d > 1.3 && kept.get(b)?.['--o'] === '0.000') return; put(b, '--o', d > 1 ? '0.000' : clamp(j ? 1.9 - d * 3.6 : 1.25 - d * 2.1).toFixed(3)); if (!reduce && d < 1.3) put(b, '--y', ((j - seen) * 46).toFixed(1) + 'px'); });
  if (live) stage.veil = veil; else put($('#veil'), '--veil', veil.toFixed(3)); put(root, 'light', seen < .55 || seen > LAST - .45); put(root, 'inside', seen > .6 && seen < LAST - .55); put(root, 'layers', seen > 1.6 && seen < 10.5);
  if (now !== near) { near = now; steps.forEach((s, j) => put(s, 'now', j === now)); for (const b of RAIL) put(b, 'on', b.dataset.go === STEPS[now]); }
}
function show(now) { if (explore.on) return explore.show(now); if (live) stage.to(story(reduce ? Math.round(k) : paced(seen), view()), now); else still(Math.round(k)); }

/* ---------- stills: before the live house is ready, and for devices that cannot run it ---------- */
let shot = 0; const kind = () => W / H < .55 ? 'tall' : W / H < .95 ? 'mid' : 'wide';
function still(n) {
  if (n === shot) return; shot = n; const old = $$('.shot'); if (n === 0) return old.forEach(o => { o.classList.remove('on'); setTimeout(() => o.remove(), 800); });
  const im = new Image(); im.className = 'shot'; im.alt = ''; im.onload = () => { if (shot !== n) return; canvas.before(im); requestAnimationFrame(() => { im.classList.add('on'); old.forEach(o => setTimeout(() => o.remove(), 800)); }); }; im.onerror = () => { if (shot === n) { shot = -1; if (!live) setTimeout(() => shot === -1 && !live && update(), 1500); } }; im.src = `assets/still/${kind()}-${n}.webp`;
}
function giveUp(why) { console.info('Showing stills instead of the live house:', why); live = false; stage?.stop(); stage = null; root.classList.remove('live'); words(); root.classList.add('stills'); pool.forEach(l => l.show(0)); $('#load')?.remove(); $('#enter').textContent = 'See every layer'; shot = 0; explore.on ? explore.show() : still(Math.round(k)); }

/* ---------- the live house: only after the page itself is done ---------- */
async function start() {
  const bar = document.createElement('i'); bar.id = 'load'; $('#stage').append(bar);
  try {
    const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!probe) return giveUp('no graphics support'); probe.getExtension('WEBGL_lose_context')?.loseContext(); if (navigator.connection?.saveData) return giveUp('data saver is on');
    let part; for (let i = 0; !part; i++) try { part = await import('./scene.js' + (i ? '?' + i : '')); } catch (e) { if (i > 3) throw e; await new Promise(ok => setTimeout(ok, 500 * 2 ** i)); }          // a busy server gets more chances
    const { Stage } = part, s = new Stage(canvas, { small, reduce, base: 'assets/' }); s.onLost = () => giveUp('graphics were lost'); await s.load(p => bar.style.setProperty('--p', p.toFixed(3)));
    s.ask = ask; s.warm(story(paced(seen), view())); stage = s; live = true; window.stage = s; s.after.push(lines); s.start(); if (s.w !== canvas.clientWidth || s.h !== canvas.clientHeight) s.size(); show(true); words(); requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add('live'); setTimeout(() => $$('.shot').forEach(o => o.remove()), 1000); bar.remove(); $('#enter').textContent = 'Explore in 3D'; }));
  } catch (e) { console.warn(e); giveUp('it could not be loaded'); }
}

/* ---------- chalk lines from the words to the part ---------- */
const svg = $('#lines'), pool = [], line = i => pool[i] ??= (() => { const make = n => document.createElementNS('http://www.w3.org/2000/svg', n), p = make('path'), c = make('circle'); let was = ''; c.setAttribute('r', 4.5); p.setAttribute('pathLength', 1); svg.append(p, c); return { p, c, show(o, dot = o) { const v = o.toFixed(3) + dot.toFixed(3); if (v !== was) { was = v; p.style.opacity = o; c.style.opacity = dot; } } }; })(); let snapped = '', drawn = 1, TEXT = [];
/* where every heading ends. Read once per layout, never while things move; `y` is the shift the words had at that moment */
function readText() {
  const edge = el => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getClientRects()[0]; return b && { right: b.right, left: b.left, top: b.top, mid: b.top + b.height * .52 }; };
  TEXT = steps.map((s, j) => { const h = $('h3', s), p = $('p', s), y = parseFloat(kept.get(box[j])?.['--y']) || 0; if (!h) return null; const r = document.createRange(); if (p) r.selectNodeContents(p); return { y, head: edge(h), bend: p ? r.getBoundingClientRect().right + 16 : 0, items: $$('button[data-go]', s).map(b => ({ id: b.dataset.go, ...edge(b) })) }; });
}
/* level until it is clear of the words (x = bend), then straight to the part */
function draw(i, from, to, o, bend = 0) { const l = line(i), b = [Math.max(from[0], Math.min(bend, to[0])), from[1]], f = v => v.toFixed(1); l.p.setAttribute('d', `M${f(from[0])} ${f(from[1])}L${f(b[0])} ${f(b[1])}L${f(to[0])} ${f(to[1])}`); l.p.style.strokeDashoffset = 1 - drawn; l.c.setAttribute('cx', f(to[0])); l.c.setAttribute('cy', f(to[1])); l.show(drawn > .01 ? o : 0, o * clamp(drawn * 5 - 4)); }
/* the line is pulled from the word to the part, like a chalk line, and follows it */
let grow = 1; function lines(s, dt) {
  const n = Math.round(seen), id = STEPS[n], T = TEXT[n], o = clamp(1.6 - Math.abs(seen - n) * 4.4), tall = view().tall, layer = LAYERS.includes(id), on = !explore.on && live && T && o > 0 && (layer || (id === 'apart' && !tall)); let used = 0;
  if (on) {
    if (id !== snapped) { snapped = id; grow = reduce ? 1 : 0; } grow = Math.min(1, grow + dt / .55); drawn = 1 - (1 - grow) ** 3; const dy = (parseFloat(kept.get(box[n])?.['--y']) || 0) - T.y, r = T.head;
    if (layer) draw(used++, tall ? [r.left + 14, r.top - 4 + dy] : [r.right + 16, r.mid + dy], s.project(s.anchor(id)), o, tall ? 0 : T.bend); else for (const b of T.items) draw(used++, [b.right + 10, b.mid + dy], s.project(s.anchor(b.id)), o * .9, r.right + 18);
  } else if (o <= 0) snapped = '';
  for (let i = used; i < pool.length; i++) pool[i].show(0); return on && grow < 1;
}

/* ---------- pointing, turning, opening ---------- */
const tag = $('#tag'); let aim = 0, px = -1, py = -1, quiet = 0;
function hover(x, y, el) { if (x === px && y === py) return; px = x; py = y; if (aim || !live || (!explore.on && performance.now() < quiet)) return;          // only a real movement of the mouse counts, not the page sliding away under it
  aim = requestAnimationFrame(() => { aim = 0; const id = stage?.at(x, y); stage?.point(id); el.classList.toggle('over', !!id); tag.hidden = !id; if (id) { tag.textContent = NAME[id]; tag.style.transform = `translate(${clamp(x + 16, 8, W - tag.offsetWidth - 8)}px,${clamp(y - 44, 8, H - 40)}px)`; } }); }
function unhover(el) { cancelAnimationFrame(aim); aim = 0; tag.hidden = true; el.classList.remove('over'); stage?.point(null); }
{
  let from = null; canvas.addEventListener('pointerdown', e => { if (!live || e.button) return; from = { x: e.clientX, y: e.clientY, last: e.clientX, far: 0 }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
  canvas.addEventListener('pointermove', e => { if (!from) { if (e.pointerType === 'mouse') hover(e.clientX, e.clientY, canvas); return; } from.far = Math.max(from.far, Math.hypot(e.clientX - from.x, e.clientY - from.y)); if (from.far > 5) { stage.turn((from.last - e.clientX) * .28); unhover(canvas); } from.last = e.clientX; });
  const end = e => { canvas.classList.remove('held'); if (from && e.type === 'pointerup' && from.far < 6) { const id = stage.at(e.clientX, e.clientY); if (id && k > .3) explore.open(id); } from = null; }; for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, end); canvas.addEventListener('pointerleave', () => unhover(canvas));
}
const go = id => scrollTo({ top: stops[STEPS.indexOf(id)] + 1, behavior: reduce ? 'auto' : 'smooth' });
$('#rail').innerHTML = LAYERS.map(id => `<button data-go="${id}"><span>${NAME[id]}</span><i></i></button>`).join(''); RAIL.push(...$$('#rail button')); document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); const x = e.target.closest('[data-explore]'); if (x) explore.open(null, x); });

/* ---------- Explore: the visitor holds the camera ---------- */
const BEHIND = ['main', 'header', 'footer', '#rail', '#enter', '.skip'];
const explore = {
  on: false, apart: true, id: null, yaw: 34, pitch: 16, zoom: 1, back: null,
  open(id, from) { Object.assign(this, { on: true, back: from || document.activeElement, apart: true, zoom: 1, yaw: 34, pitch: 16 }); $('#explore').hidden = false; root.classList.add('exploring'); for (const s of BEHIND) $(s).inert = true; if (stage) { stage.spinTo = 0; stage.start(); } unhover(canvas); this.pick(id || null); $('#explore').focus({ preventScroll: true }); },
  close() { this.on = false; $('#explore').hidden = true; root.classList.remove('exploring'); for (const s of BEHIND) $(s).inert = false; unhover($('#pad')); update(true); this.back?.focus?.({ preventScroll: true }); },
  pick(id) { this.id = id; if (id) this.apart = true; for (const d of $$('#list [data-layer]')) { const b = $('button', d), on = d.dataset.layer === id; b.setAttribute('aria-expanded', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' }); } this.show(); },
  view(apart) { this.apart = apart; if (apart) this.show(); else { this.pick(null); this.show(); } },
  show(now) {
    $('#shut').setAttribute('aria-pressed', !this.apart); $('#apart').setAttribute('aria-pressed', this.apart); const i = LAYERS.indexOf(this.id), step = i >= 0 ? STEPS.indexOf(this.id) : this.apart ? 2 : 0; if (!live) return still(step);
    const base = story(step, view()), cam = { ...base.cam, yaw: this.yaw, pitch: this.pitch }; if (i < 0 && this.apart) Object.assign(cam, { y: 7.3, hy: 5.7 });
    stage.to({ ...base, cam, air: this.apart ? .5 : .1, area: view().tall ? [.02, .18, .98, Math.max(.5, $('#panel').getBoundingClientRect().top / H - .03)] : [Math.min(.44, 400 / W + .05), .06, .97, .82], zoom: this.zoom, free: true }, now);
  },
  spin(dx, dy) { this.yaw -= dx; this.pitch = clamp(this.pitch + dy, -1, 84); this.show(); }, scale(f) { this.zoom = clamp(this.zoom * f, .28, 1.5); this.show(); }, reset() { Object.assign(this, { zoom: 1, yaw: 34, pitch: 16, apart: true }); this.pick(null); },
};
{
  const pad = $('#pad'), P = new Map(); let far = 0, gap = 0; const span = () => { const [a, b] = [...P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  pad.addEventListener('pointerdown', e => { if (e.button) return; P.set(e.pointerId, [e.clientX, e.clientY]); pad.setPointerCapture(e.pointerId); pad.classList.add('held'); if (P.size === 1) far = 0; else { far = 99; gap = span(); } });
  pad.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') hover(e.clientX, e.clientY, pad); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) { far += Math.hypot(dx, dy); if (far > 5) { unhover(pad); explore.spin(dx * .32, dy * .22); } } else { const g = span(); if (gap) explore.scale(gap / Math.max(20, g)); gap = g; explore.spin(dx * .16, dy * .11); } });
  const end = e => { if (!P.delete(e.pointerId)) return; gap = 0; if (P.size) return; pad.classList.remove('held'); if (e.type === 'pointerup' && far < 6 && live) { const id = stage.at(e.clientX, e.clientY); if (id) explore.pick(id === explore.id ? null : id); } }; for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, end); pad.addEventListener('pointerleave', () => unhover(pad));
  $('#explore').addEventListener('wheel', e => { if (e.target.closest('#panel')) return; e.preventDefault(); explore.scale(Math.exp(clamp(e.deltaY, -160, 160) * .0014)); }, { passive: false });
  document.addEventListener('keydown', e => {
    if (!explore.on) return; if (e.key === 'Escape') return explore.close(); if (e.key === 'Tab') { const f = $$('#explore button, #pad').filter(x => x.offsetParent !== null || x === pad), a = f.indexOf(document.activeElement), to = e.shiftKey ? (a <= 0 ? f.at(-1) : null) : a === f.length - 1 ? f[0] : null; if (to) { to.focus(); e.preventDefault(); } return; }
    if (document.activeElement !== pad) return; const m = { ArrowLeft: [14, 0], ArrowRight: [-14, 0], ArrowUp: [0, 7], ArrowDown: [0, -7] }[e.key]; if (m) explore.spin(...m); else if (e.key === '+' || e.key === '=') explore.scale(.82); else if (e.key === '-') explore.scale(1.22); else if (e.key === '0') explore.reset(); else return; e.preventDefault();
  });
  $('#list').addEventListener('click', e => { const d = e.target.closest('button')?.parentElement; if (d) explore.pick(d.dataset.layer === explore.id ? null : d.dataset.layer); });
  $('#leave').onclick = () => explore.close(); $('#shut').onclick = () => explore.view(false); $('#apart').onclick = () => explore.view(true); $('#minus').onclick = () => explore.scale(1.25); $('#plus').onclick = () => explore.scale(.8); $('#reset').onclick = () => explore.reset();
}

/* ---------- the request form: checks the answers, then hands them over as text ---------- */
{
  const form = $('#form'), done = $('#ready'), rules = { name: v => v ? '' : 'Please tell us your name.', reach: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.replace(/\D/g, '').length >= 10 ? '' : 'Please give a full phone number or an email address.', town: v => v ? '' : 'Which town is the house in?' };
  const check = n => { const i = form.elements[n], m = rules[n](i.value.trim()); $(`#${n}-e`).textContent = m; if (m) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', n + '-e'); } else i.removeAttribute('aria-invalid'); return !m; };
  for (const n in rules) form.elements[n].addEventListener('input', () => form.elements[n].hasAttribute('aria-invalid') && check(n));
  form.addEventListener('submit', e => { e.preventDefault(); const bad = Object.keys(rules).filter(n => !check(n)); if (bad.length) return form.elements[bad[0]].focus(); const v = n => form.elements[n].value.trim(), text = `Roof check request\nAbout: ${v('topic')}\nName: ${v('name')}\nReach me at: ${v('reach')}\nTown: ${v('town')}${v('note') ? '\nNote: ' + v('note') : ''}`; $('#text').textContent = text; $('#mail').href = 'mailto:hello@lapwell.example?subject=' + encodeURIComponent('Roof check request') + '&body=' + encodeURIComponent(text); form.hidden = true; done.hidden = false; done.focus({ preventScroll: true }); });
  $('#again').onclick = () => { done.hidden = true; form.hidden = false; form.elements.name.focus(); }; $('#copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText($('#text').textContent); b.textContent = 'Copied'; } catch { const r = document.createRange(); r.selectNodeContents($('#text')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, press Ctrl+C'; } setTimeout(() => b.textContent = 'Copy the text', 2200); };
}

/* ---------- go ---------- */
addEventListener('scroll', () => { quiet = performance.now() + 160; if (!explore.on && !tag.hidden) unhover(canvas); update(); }, { passive: true });
function refit() { const at = k, i = Math.floor(at); measure(); if (Math.abs(where(scrollY) - at) > .15 && at > .2 && at < LAST) scrollTo({ top: stops[i] + (at - i) * ((stops[i + 1] ?? stops[i]) - stops[i]), behavior: 'instant' }); update(true); if (live && !explore.on) show('size'); stage?.size(); }          // a new window size is no journey: the house stands in its new frame at once
           // turning the phone keeps you at the same layer
/* a phone's address bar slides in and out while scrolling: that is not a new window */
const touch = matchMedia('(pointer: coarse)').matches, fits = () => root.clientWidth === rw && Math.abs(innerHeight - H) < (touch ? 120 : 1); let rw = 0; new ResizeObserver(() => { if (fits()) return; rw = root.clientWidth; refit(); }).observe(root); addEventListener('resize', () => { if (!fits()) { rw = root.clientWidth; refit(); } }); document.fonts?.ready.then(() => { measure(); update(true); });
addEventListener('pageshow', e => { if (!e.persisted) return; const n = Math.round(k); if (n < LAST && Math.abs(k - n) > .01) scrollTo({ top: stops[n], behavior: 'instant' }); update(true); if (stage) stage.snap = true; });          // back button: the nearest finished view, not something in between
/* the house always has the shape of the place it is shown in, whatever changed it and whenever: a new window size, a turned phone, a side panel, even while it was still loading.
   Only when a phone's address bar takes a little height away, the picture keeps its size and is cropped at the bottom, so nothing jumps while scrolling. */
function shape() { if (!stage) return; const w = canvas.clientWidth, h = canvas.clientHeight, bar = touch && w === stage.w && h < stage.h && stage.h - h < 160; if (!w || !h || bar || (w === stage.w && h === stage.h)) return; if (!explore.on) show('size'); stage.size(); }
new ResizeObserver(shape).observe(canvas);
document.addEventListener('visibilitychange', () => { if (!document.hidden && live) { stage.snap = true; ask(); } });
document.addEventListener('focusin', e => { const i = steps.indexOf(e.target.closest('.step')); if (i > 0 && Math.round(k) !== i && e.target.matches(':focus-visible')) scrollTo({ top: stops[i], behavior: 'instant' }); });          // keyboard: the step you tab into comes into view
if (!location.hash) scrollTo({ top: 0, behavior: 'instant' }); measure(); $('#enter').hidden = false; update(true);
/* the 3D waits for the page itself, but not forever: a stuck font or picture must not keep it away */
let begun = false; const begin = () => { if (begun) return; begun = true; window.requestIdleCallback ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 200); }; document.readyState === 'complete' ? begin() : (addEventListener('load', begin, { once: true }), setTimeout(begin, 5000));
