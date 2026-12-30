import { BAYER, clock, ease, phone } from "./sprites.js";
// Indigo prints made of small squares, and pictures that arrive the same way.
// A cell is there once the tide has passed its place in an ordered (Bayer) pattern, so nothing ever fades.
const dark = matchMedia("(prefers-color-scheme: dark)"), WIDE = 960, HIGH = 84, LINE = 54,
  ratio = () => devicePixelRatio || 1, rgba = (hex, a = 255) => ((a << 24) | ((hex & 255) << 16) | (hex & 0xff00) | (hex >> 16)) >>> 0;
let still = false;
// A thin wash of ink, and ink.
const INK = () => (dark.matches ? [0, rgba(0x3a568f), rgba(0x6f9bf5)] : [0, rgba(0x8ba3d3), rgba(0x1850b8)]);

const papers = new Map();
// A print comes as four grays. Here it is read once.
function read(name) {
  const key = `img/print-${name}-${dark.matches ? "dark" : "light"}.png`;
  if (!papers.has(key)) papers.set(key, (async () => {
    const img = new Image(); img.src = key; await img.decode();
    const c = Object.assign(document.createElement("canvas"), { width: WIDE, height: HIGH }).getContext("2d", { willReadFrequently: true });
    c.drawImage(img, 0, 0);
    const from = c.getImageData(0, 0, WIDE, HIGH).data, tone = new Uint8Array(WIDE * HIGH);
    for (let i = 0; i < tone.length; i++) tone[i] = Math.round(from[i * 4] / 85);
    return tone;
  })());
  return papers.get(key);
}

// What a print shows in the middle, and where that is on a wide and on a narrow page.
const HOME = { sun: [576, 0.735, 0.27], peak: [492, 0.52, 0.5], wood: [476, 0.52, 0.5] };
export async function print(canvas) {
  const name = canvas.dataset.print, c = canvas.getContext("2d", { willReadFrequently: true }), long = 1.9;
  let tone = await read(name), ink = INK(), cols = 0, from = 0, data, out, seen = false;
  const it = {
    t: 0, last: 0, every: phone ? 42 : 33,
    fit() {
      // Every cell is a whole number of screen pixels, or the pattern would beat.
      const w = canvas.parentNode.clientWidth ? document.documentElement.clientWidth : 0, cell = Math.round((w < 700 ? 2 : 3) * ratio()) / ratio(), [focus, wide, narrow] = HOME[name], n = Math.min(WIDE, Math.ceil(w / cell));
      if (!w || n === cols) return;
      cols = n; from = Math.round(Math.min(WIDE - cols, Math.max(0, focus - cols * (w < 700 ? narrow : wide))));
      canvas.width = cols; canvas.height = HIGH;
      canvas.style.width = `${cols * cell}px`; canvas.style.marginLeft = `${w / -2}px`; canvas.style.height = `${HIGH * cell}px`; canvas.style.setProperty("--cell", `${cell}px`);
      data = c.createImageData(cols, HIGH); out = new Uint32Array(data.data.buffer);
    },
    draw(t) {
      if (!cols) return;
      const p = still ? 1 : t / long, done = p >= 1, tide = ease(p) * 1.9;
      // After it is there, only the water moves, and it needs few pictures.
      it.every = done ? (phone ? 200 : 125) : phone ? 42 : 33;
      for (let y = done && it.done ? LINE + 1 : 0; y < HIGH; y++) {
        const water = y > LINE && name !== "sun" ? y - LINE : 0, sway = water && !still ? Math.round(Math.sin(y * 0.9 + t * 0.9) * Math.min(1.5, water * 0.09) + Math.sin(y * 0.37 - t * 0.6) * Math.min(1.2, water * 0.05)) : 0, far = Math.abs(y - LINE) / LINE * 0.42, row = y * WIDE + from, line = (y & 7) * 8;
        for (let x = 0; x < cols; x++) {
          const X = Math.min(WIDE - 1, Math.max(0, from + x + sway)) - from, v = tone[row + X];
          // It starts on the horizon, in the middle, and spreads.
          out[y * cols + x] = v && (done || BAYER[line + (x & 7)] < (tide - far - Math.abs(x / cols - 0.5) * 0.85) / 0.63) ? ink[v] : 0;
        }
      }
      it.done = done;
      c.putImageData(data, 0, 0);
      if (done && name === "sun") clock.stop(it);
    },
  };
  it.fit(); it.draw(0); canvas.dataset.on = "";
  new ResizeObserver(() => { const had = cols; it.fit(); if (cols !== had) { it.done = false; it.draw(it.t); } }).observe(document.documentElement);
  dark.addEventListener("change", async () => { tone = await read(name); ink = INK(); it.done = false; it.draw(it.t); });
  if (still) return;
  // It begins once a good part of it can be seen, and rests whenever it cannot.
  new IntersectionObserver((s) => {
    const { isIntersecting: here, intersectionRatio: much } = s.at(-1);
    if (much > 0.3 || (here && s.at(-1).boundingClientRect.top < 0)) seen = true;
    if (here && seen && !(it.done && name === "sun")) clock.start(it); else clock.stop(it);
  }, { threshold: [0, 0.32] }).observe(canvas);
}

// One picture turns into another: first in ink on paper, then in its own colors.
const busy = new WeakMap();
export const halt = (view) => busy.get(view)?.();
export function develop(view, next, { blank = false, ink = true } = {}) {
  halt(view);
  const w = view.clientWidth, h = view.clientHeight, much = Math.min(2, ratio()), W = Math.round(w * much), H = Math.round(h * much), size = Math.max(2, Math.round((w < 700 ? 3 : 5) * much)), cols = Math.ceil(W / size), rows = Math.ceil(H / size);
  const make = (a, b) => Object.assign(document.createElement("canvas"), { width: a, height: b });
  const canvas = make(W, H), c = canvas.getContext("2d"), sheet = make(cols, rows), s = sheet.getContext("2d", { willReadFrequently: true }), full = make(W, H), f = full.getContext("2d");
  // The picture the way the page will show it.
  const cover = (g, img, a, b) => { const k = Math.max(a / img.naturalWidth, b / img.naturalHeight), x = img.naturalWidth * k, y = img.naturalHeight * k; g.drawImage(img, (a - x) / 2, (b - y) / 2, x, y); };
  for (const [img, a] of next) { f.globalAlpha = a; cover(f, img, W, H); s.globalAlpha = a; cover(s, img, cols, rows); }
  // Its print, by error diffusion, on the paper of the page.
  const px = s.getImageData(0, 0, cols, rows), to = new Uint32Array(px.data.buffer), g = new Float32Array(cols * rows), paper = dark.matches ? rgba(0x0a1830) : rgba(0xfef8ec), tones = dark.matches ? [paper, rgba(0x3a568f), rgba(0x90b7ff)] : [rgba(0x1850b8), rgba(0x8ba3d3), paper];
  let low = 1, high = 0;
  for (let i = 0; i < g.length; i++) { const k = i * 4; g[i] = (px.data[k] * 0.3 + px.data[k + 1] * 0.59 + px.data[k + 2] * 0.11) / 255; low = Math.min(low, g[i]); high = Math.max(high, g[i]); }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x, v = i in g ? g[i] : 0, n = (v - low) / (high - low || 1), k = n < 0.3 ? 0 : n < 0.72 ? 1 : 2, err = (n - [0.08, 0.52, 0.95][k]) * (high - low) * 0.9;
    to[i] = tones[k];
    if (x + 1 < cols) g[i + 1] += err * 7 / 16;
    if (y + 1 < rows) { if (x) g[i + cols - 1] += err * 3 / 16; g[i + cols] += err * 5 / 16; if (x + 1 < cols) g[i + cols + 1] += err / 16; }
  }
  s.globalAlpha = 1; s.putImageData(px, 0, 0);
  c.imageSmoothingEnabled = false;
  canvas.className = "turning"; canvas.setAttribute("aria-hidden", "true"); view.append(canvas);
  // Only the cells that turn now are drawn: 64 steps, each one in its own places.
  const steps = [...Array(64)].map(() => []); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) steps[Math.floor(BAYER[y * 8 + x] * 64)].push([x, y]);
  const cells = (a, b) => { c.beginPath(); for (let k = a; k < b; k++) for (const [x, y] of steps[k]) for (let Y = y; Y < rows; Y += 8) for (let X = x; X < cols; X += 8) c.rect(X * size, Y * size, size, size); };
  return new Promise((done) => {
    let a = 0, b = 0;
    const from = performance.now(), long = blank ? 1.7 : ink ? 1.25 : 0.9, it = {
      t: 0, last: 0, every: phone ? 33 : 24,
      // By the clock on the wall: where pictures come slowly it takes bigger steps, not more time.
      draw() {
        const p = (performance.now() - from) / 1000 / long, A = ink ? Math.round(ease(p / 0.56) * 64) : 0, B = Math.round(ease(ink ? (p - 0.4) / 0.6 : p) * 64);
        if (A > a) { c.save(); cells(a, A); c.clip(); c.drawImage(sheet, 0, 0, cols * size, rows * size); c.restore(); a = A; }
        if (B > b) { c.save(); cells(b, B); c.clip(); c.drawImage(full, 0, 0); c.restore(); b = B; }
        if (p >= 1) end(true);
      },
    };
    const end = (all) => { if (busy.get(view) !== quit) return; clock.stop(it); busy.delete(view); done(all); requestAnimationFrame(() => requestAnimationFrame(() => canvas.remove())); }, quit = () => { clock.stop(it); busy.delete(view); canvas.remove(); done(false); };
    busy.set(view, quit); clock.start(it);
  });
}

// The day under the slider, in six inks and no blends.
export function day(canvas) {
  const STOPS = [[0, 0xc49bc6], [0.3, 0x5aa0de], [0.55, 0x7db4df], [0.72, 0xf0a563], [0.82, 0x8b4a86], [1, 0x1d2c5e]], rgb = (n) => [n >> 16, (n >> 8) & 255, n & 255], c = canvas.getContext("2d");
  const draw = () => {
    const w = canvas.clientWidth, cell = Math.round(2 * ratio()) / ratio(), cols = Math.floor(w / cell), rows = 5; if (!cols) return;
    canvas.width = cols; canvas.height = rows;
    const px = c.createImageData(cols, rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const u = x / (cols - 1), i = Math.min(STOPS.length - 2, STOPS.findLastIndex(([at]) => at <= u)), way = (u - STOPS[i][0]) / (STOPS[i + 1][0] - STOPS[i][0]), [r, g, b] = rgb(STOPS[i + (BAYER[(y & 7) * 8 + (x & 7)] < way)][1]);
      px.data.set([r, g, b, 255], (y * cols + x) * 4);
    }
    c.putImageData(px, 0, 0);
  };
  new ResizeObserver(draw).observe(canvas); draw();
}

export default (reduced) => { still = reduced; };
