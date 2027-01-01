import { waterInk } from "./inks.js";
import { clock, phone } from "./clock.js";
// The sea under the window, drawn with one mark: a short stroke of water. How long and how dark it is says how deep.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  soft = (t) => { t = clamp(t); return t * t * (3 - 2 * t); },
  hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
const TONES = [0.2, 0.42, 0.72, 1];
let still = false;

// Clip a shared ink pattern to the original brush silhouette. The path
// stays smooth while the individual colors inside it sit on the 3px grid.
function brush(box) {
  const svg = box.querySelector("svg"), view = svg.viewBox.baseVal;
  const path = new Path2D(svg.querySelector("path").getAttribute("d"));
  const canvas = box.querySelector("canvas");
  const c = canvas.getContext("2d");
  new ResizeObserver(() => {
    const w = box.clientWidth, h = box.clientHeight, ratio = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    c.scale(canvas.width / view.width, canvas.height / view.height);
    c.translate(-view.x, -view.y);
    c.clip(path);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.fillStyle = waterInk(c, w, h);
    c.fillRect(0, 0, w, h);
  }).observe(box);
}

// Everything that moves is on the clock of the page, and only while it is on screen. A phone gets 30 pictures a second.
const all = new Map(), pace = phone ? 33 : 11;
const seen = new IntersectionObserver((list) => {
  for (const { target, isIntersecting } of list) { const it = all.get(target); if (!isIntersecting) clock.stop(it); else if (still) it.draw(it.t, 0); else clock.start(it); }
});
const sized = new ResizeObserver((list) => { for (const { target } of list) { const it = all.get(target); size(it); it.draw(it.t, 0); } });
function size(it) {
  const { canvas } = it, ratio = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
  it.w = w; it.h = h; it.c.setTransform(ratio, 0, 0, ratio, 0, 0); it.fit?.();
}
function add(canvas, it) {
  Object.assign(it, { canvas, c: canvas.getContext("2d"), t: it.t ?? 3, last: 0, every: pace });
  all.set(canvas, it);
  if (!still) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: "cubic-bezier(.65,0,.35,1)" });
  sized.observe(canvas); seen.observe(canvas);
  return it;
}

// at(i, j) gives [how long 0..1, how dark 0..3, shift in cells].
function marks(it, cw, ch, thick, at) {
  const { c, w, h } = it, cols = Math.ceil(w / cw), rows = Math.floor(h / ch), paths = TONES.map(() => new Path2D());
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const m = at(i, j, cols, rows);
    if (!m || m[0] < 0.06) continue;
    const long = Math.min(1, m[0]) * (cw - 3);
    paths[clamp(Math.round(m[1]), 0, 3)].rect(i * cw + (cw - long) / 2 + (m[2] ?? 0) * cw, j * ch + (ch - thick) / 2, long, thick);
  }
  c.fillStyle = it.ink;
  paths.forEach((p, k) => { c.globalAlpha = TONES[k]; c.fill(p); });
  c.globalAlpha = 1;
}

// Rings that spread from a touch or a moving pointer.
function rings(box, it) {
  it.rings = [];
  if (still) return;
  let px = 0, py = 0;
  const drop = (e, much) => {
    const r = it.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (much < 1 && Math.hypot(x - px, y - py) < 70) return;
    px = x; py = y; it.rings.push({ x, y, t: it.t, much }); if (it.rings.length > 7) it.rings.shift();
  };
  box.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") drop(e, 0.5); });
  box.addEventListener("pointerdown", (e) => drop(e, 1));
}
function ring(it, x, y, t) {
  let sum = 0;
  for (const r of it.rings) {
    const age = t - r.t; if (age > 2.6) continue;
    const off = (Math.hypot(x - r.x, (y - r.y) * 1.7) - age * 210) / 30;
    if (off > -3 && off < 3) sum += Math.exp(-off * off) * Math.exp(-age * 1.3) * r.much;
  }
  return sum;
}
const swell = (u, v, t) => Math.sin(u * 8.2 + t * 0.55 + v * 2.6) * 0.5 + Math.sin(u * 21 - t * 0.8 + v * 6) * 0.3 + Math.sin((u * 3 - v * 4) * 4 + t * 0.35) * 0.2;

// The sea under the window. It begins under the stroke and thins out with depth.
function sea(canvas) {
  const it = add(canvas, {
    fit() { this.ink = waterInk(this.c, this.w, this.h); },
    draw(t) {
      const { c, w, h } = it, water = document.querySelector(".water").clientHeight, wide = Math.max(w, 760), cw = w < 700 ? 13 : 17, ch = w < 700 ? 8 : 9;
      c.clearRect(0, 0, w, h);
      marks(it, cw, ch, 2, (i, j) => {
        const x = (i + 0.5) * cw, y = (j + 0.5) * ch, u = (x + (wide - w) / 2) / wide,
          top = water * (0.24 + 0.8 * Math.exp(-(((u - 0.63) / 0.27) ** 2))) + 12;
        if (y < top) return;
        const v = (y - top) / (h - top), wave = swell(u, v, t), hit = ring(it, x, y, t),
          d = (1 - v) ** 1.5 * (0.62 + 0.55 * wave) + hit * 0.9;
        if (hash(i, j) > (0.3 + d * 1.2) * soft(Math.min(u, 1 - u) * 7)) return;
        return [0.16 + d, (1 - v) * 2.1 + wave * 0.9 + hit * 2, 0];
      });
    },
  });
  rings(canvas.parentNode, it);
}

export default function start(reduced) {
  still = reduced;
  brush(document.querySelector(".water"));
  sea(document.getElementById("sea"));
}
