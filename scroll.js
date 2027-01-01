import { BAYER, CELL, clamp, ease } from "./pattern.js";
import { dots, mist, petal, pick, tide } from "./inks.js";
import { noise } from "./art.js";
import { phone } from "./clock.js";
// What moves with the scroll and with nothing else. Each thing says how far it has come, from 0 to 1, by where
// it stands in the window, so it goes back the same way. Nothing is drawn while the page rests.
const hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); },
  part = (p, a, b) => ease((p - a) / (b - a));

const all = [];
let asked = 0, last = 0;
function look(time) {
  asked = 0;
  // A phone gets 24 pictures a second, like the prints. The last one is never left out.
  if (phone && time - last < 40) { ask(); return; }
  last = time;
  // First everything is measured, then everything is drawn.
  const h = innerHeight, now = all.map((it) => { const p = clamp(it.far(it.node.getBoundingClientRect(), h)); return p > 0.998 ? 1 : p; });
  all.forEach((it, i) => { if (now[i] !== it.was) it.draw(it.was = now[i]); });
}
const ask = () => { asked ||= requestAnimationFrame(look); };
export function follow(node, far, draw) {
  if (!all.length) { addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); new ResizeObserver(ask).observe(document.body); }
  all.push({ node, far, draw, was: -1 }); ask();
}

/* ---------- mist before the lock ---------- */
// Three thin bands that drift apart and go into the paper. The outer two leave first.
const WAY = [[-20, -18, 0], [16, 0, 0.16], [20, 18, 0]];
function kasumi(box, still) {
  const bands = [...box.children];
  // Without motion one band is enough, and it stays.
  if (still) bands[0].style.display = bands[2].style.display = "none";
  const fit = () => bands.forEach((canvas, i) => canvas.clientWidth && dots(canvas, canvas.clientWidth, canvas.clientHeight, (u, v, b, x, y) => {
    // Round ends, a flat underside, and a little more mist where two layers meet.
    const long = 1 - Math.abs(u - 0.5) * 2, top = 0.5 + 0.34 * Math.sin(u * 9 + i * 2.1), body = 1 - Math.abs(v - 0.5) * 1.5 - (v < 0.34 ? (1 - top) * 0.7 : 0);
    return b < 0.86 * body * clamp(long * 3.2) ? pick(mist, u + 0.12 * Math.sin(u * 14 + i), x, y) : 0;
  }));
  fit(); new ResizeObserver(fit).observe(box);
  if (still) return;
  follow(document.getElementById("privacy"), (r, h) => (h - r.top) / (h * 0.55), (p) => bands.forEach((canvas, i) => {
    const [x, y, late] = WAY[i], u = part(p, late, late + 0.84);
    canvas.style.transform = `translate(${x * u}px,${y * u}px)`; canvas.style.opacity = 1 - u;
  }));
}

/* ---------- the circle around the lock ---------- */
const OPEN = 1.96, ROUND = 5.5, TAU = Math.PI * 2;
function enso(box, still) {
  const canvas = box.firstElementChild, c = canvas.getContext("2d", { willReadFrequently: true });
  let cols = 0, rows = 0, data, out, list = [], at = still ? 1 : 0;
  const draw = () => {
    if (!cols) return;
    out.fill(0);
    for (const [x, y, fx, fy, t, ink] of list) {
      const u = part(at, t * 0.3, t * 0.3 + 0.7);
      out[Math.round(fy + (y - fy) * u) * cols + Math.round(fx + (x - fx) * u)] = ink;
    }
    c.putImageData(data, 0, 0);
  };
  const fit = () => {
    const w = box.clientWidth, h = box.clientHeight, over = Math.round(Math.min(39, h * 0.22) / CELL), wide = Math.floor(w / CELL), high = Math.round(h / CELL) + over * 2;
    if (!w || (wide === cols && high === rows)) return;
    cols = canvas.width = wide; rows = canvas.height = high;
    canvas.style.width = `${cols * CELL}px`; canvas.style.height = `${rows * CELL}px`; canvas.style.left = `${(w - cols * CELL) / 2}px`; canvas.style.top = `${-over * CELL}px`;
    data = c.createImageData(cols, rows); out = new Uint32Array(data.data.buffer); list = [];
    const X = cols / 2, Y = rows / 2, R = Math.min(h * (h < 200 ? 0.6 : 0.53) / CELL, cols * 0.42);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      // One stroke, clockwise from below: heavy where the brush lands, dry where it leaves.
      const dx = x + 0.5 - X, dy = y + 0.5 - Y, turn = (Math.atan2(dy, dx) - OPEN + TAU * 2) % TAU, t = turn / ROUND;
      if (t > 1) continue;
      const body = R * (0.1 - 0.045 * t + 0.014 * Math.sin(t * 9)) * Math.min(1, 0.5 + t * 14), v = (Math.hypot(dx, dy) - R * (0.955 + 0.05 * t + 0.012 * Math.sin(turn * 2))) / body;
      if (Math.abs(v) > 1) continue;
      const dry = clamp((t - 0.42) / 0.58), hair = noise(v * 4 + 9 + t * 1.5, 23), ink = (1.12 - Math.abs(v) ** 3 * 0.6) * (1 - dry * (0.25 + hair * 0.95));
      if (ink <= BAYER[(y & 7) * 8 + (x & 7)]) continue;
      const a = Math.atan2(dy, dx) + (hash(x, y) - 0.5) * 1.8, far = 0.36 + 0.62 * hash(y, x + 7) ** 0.8;
      list.push([x, y, X + Math.cos(a) * far * Math.min(X - 1, R * 1.9), Y + Math.sin(a) * far * (Y - 1), t, pick(tide, t * 0.94 + v * 0.05, x, y)]);
    }
    canvas.dataset.dots = list.length;
    draw();
  };
  fit(); new ResizeObserver(fit).observe(box);
  if (!still) follow(document.getElementById("privacy"), (r, h) => (h - r.top) / (h * 0.65), (p) => { p = Math.round(p * 120) / 120; if (p !== at) { at = p; draw(); } });
}

/* ---------- petals under the window ---------- */
// Where each one rests across the page and down the paper, how far it falls, how far it is carried, when it goes and how it lies.
const FALL = [[0.05, 78, 58, -26, 0.05, 0.5], [0.19, 50, 42, 30, 0, 2.3], [0.35, 88, 72, -34, 0.1, 3.9], [0.52, 62, 50, 24, 0.03, 1.2], [0.66, 92, 76, -22, 0.15, 5.5], [0.81, 56, 44, 32, 0.07, 2.7], [0.94, 84, 64, -30, 0.12, 0.2]];
function petals(box, still) {
  const list = (phone ? FALL.slice(0, 6) : FALL).map(([x, y, fall, carried, late, lie], i, { length }) => {
    const canvas = document.createElement("canvas"), n = phone ? 9 : 11, size = n * CELL;
    // A narrow foot, a round body and the notch at the tip.
    dots(canvas, size, size, (u, v, b, X, Y) => {
      const a = X + 0.5 - n / 2, d = Y + 0.5 - n / 2, s = (a * Math.cos(lie) + d * Math.sin(lie)) / n + 0.5, side = Math.abs(d * Math.cos(lie) - a * Math.sin(lie)) / n;
      if (s < 0 || s > 1 || side > 0.37 * Math.sin(2.7 * clamp(s) ** 1.4) + 0.02 || (s > 0.72 && side < (s - 0.72) * 0.6)) return 0;
      return pick(petal, s * 0.9 + 0.1 * Math.sin(i), X, Y);
    });
    canvas.style.cssText = `width:${size}px;height:${size}px;left:${phone ? 4 + (i / (length - 1)) * 86 : x * 100}%;top:${y}px`;
    box.append(canvas);
    return { canvas, fall, carried, late };
  });
  if (still) return;
  const high = box.offsetHeight;
  // On a tall screen the end of the page comes first, so the last of them lands before that.
  follow(document.getElementById("try"), (r, h) => { const top = r.bottom - high, last = Math.max(h * 0.55, h - document.getElementById("end").offsetHeight - high + 24); return (h - top) / (h - last); },
    (p) => { for (const { canvas, fall, carried, late } of list) {
      const u = part(p, late, late + 0.85);
      canvas.style.transform = `translate(${(-carried * (1 - u)).toFixed(2)}px,${(-fall * (1 - u)).toFixed(2)}px)`; canvas.style.opacity = Math.min(1, u * 5);
    } });
}

export default (still, once) => {
  const $ = (id) => document.getElementById(id);
  once($("kasumi"), "700px", () => kasumi($("kasumi"), still));
  once($("seal"), "900px", () => enso($("seal"), still));
  once($("try"), "500px", () => petals($("petals"), still));
};
