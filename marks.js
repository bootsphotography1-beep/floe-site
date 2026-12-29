import { BAYER, clock, phone } from "./sprites.js";
// One mark, a short stroke of water, draws every texture on the page.
// How long and how dark a mark is always says something: depth, order, or what is kept.
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t,
  soft = (t) => { t = clamp(t); return t * t * (3 - 2 * t); },
  hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
const TONES = [0.2, 0.42, 0.72, 1];
let color = {}, still = false;

function colors() {
  const probe = document.body.appendChild(document.createElement("i"));
  for (const name of ["wave", "accent", "ink", "canvas", "raised", "line", "control", "second"]) { probe.style.color = `var(--${name})`; color[name] = getComputedStyle(probe).color; }
  probe.remove();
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
function marks(it, cw, ch, thick, at, ink = color.wave) {
  const { c, w, h } = it, cols = Math.ceil(w / cw), rows = Math.floor(h / ch), paths = TONES.map(() => new Path2D());
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const m = at(i, j, cols, rows);
    if (!m || m[0] < 0.06) continue;
    const long = Math.min(1, m[0]) * (cw - 3);
    paths[clamp(Math.round(m[1]), 0, 3)].rect(i * cw + (cw - long) / 2 + (m[2] ?? 0) * cw, j * ch + (ch - thick) / 2, long, thick);
  }
  c.fillStyle = ink;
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
    draw(t) {
      const { c, w, h } = it, water = document.querySelector(".water").clientHeight, wide = Math.max(w, 760), cw = w < 700 ? 13 : 17, ch = w < 700 ? 8 : 9;
      c.clearRect(0, 0, w, h);
      marks(it, cw, ch, 2, (i, j) => {
        const x = (i + 0.5) * cw, y = (j + 0.5) * ch, u = (x + (wide - w) / 2) / wide,
          top = water * (0.24 + 0.8 * Math.exp(-(((u - 0.63) / 0.27) ** 2))) + 12;
        if (y < top) return;
        const v = (y - top) / (h - top), wave = swell(u, v, t), hit = ring(it, x, y, t),
          d = (1 - v) ** 1.5 * (0.62 + 0.55 * wave) + hit * 0.9;
        if (hash(i, j) > 0.3 + d * 1.2) return;
        return [0.16 + d, (1 - v) * 2.1 + wave * 0.9 + hit * 2, 0];
      });
    },
  });
  rings(canvas.parentNode, it);
}

// Small pictures for each part. h goes from 0 to 1 while a pointer or finger is there.
const LINES = [0.62, 0.86, 0.48, 0.74, 0.92, 0.56, 0.8, 0.66, 0.5, 0.88, 0.7, 0.6];
const FIELDS = {
  // Two groups that never mix.
  apart: (i, j, n, m, t, h) => {
    const u = i / n, gap = 0.035 + h * 0.05, side = u < 0.5 ? -1 : 1; if (Math.abs(u - 0.5) < gap) return;
    const d = 0.5 + 0.42 * Math.sin((side < 0 ? i * 0.35 + j * 0.5 : j * 1.1 - i * 0.16) + t * 0.7);
    return side < 0 ? [0.35 + d * 0.6, 1 + d * 2] : [d * 0.75, 1 + d];
  },
  // A list: pins on top, and a folder that opens.
  folder: (i, j, n, m, t, h) => {
    const x = i / n; if (x < 0.07) return;
    if (j === 1) return i % 4 === 2 && x < 0.62 ? [1, 3] : i % 4 === 1 && x < 0.62 ? [0.5, 3] : 0;
    if (j < 3) return;
    const kid = j > 3 && j < 8, from = kid ? 0.16 : 0.07, open = kid ? soft((0.35 + 0.65 * h + 0.35 * Math.sin(t * 0.6)) * 2.2 - (j - 4) * 0.28) : 1;
    const to = from + LINES[j % 12] * 0.72 * open; if (x < from || x > to) return;
    return [0.92, j === 3 ? 3 : kid ? 1.8 : 0.9];
  },
  // One line is found among many.
  search: (i, j, n, m, t, h) => {
    const x = i / n; if (x < 0.07 || x > 0.07 + LINES[(j * 5) % 12] * 0.86) return;
    const pick = ((t * (0.42 + h * 0.5)) % (m - 2)) + 1, step = Math.floor(pick) + soft((pick % 1) * 3 - 2), near = clamp(1 - Math.abs(j - step));
    return [0.55 + near * 0.45, 0.5 + near * 2.5, near * 0.5];
  },
  // Tabs go to sleep one by one, and wake when you come back.
  sleep: (i, j, n, m, t, h) => {
    const block = Math.floor(i / 5); if (i % 5 === 4 || j < 1 || j > m - 2) return;
    const awake = Math.max(soft(h * 1.6 - block * 0.08), soft(Math.sin(t * 0.5 - block * 0.72) * 1.4 - 0.1));
    return [0.22 + awake * 0.74, 0.4 + awake * 2.6];
  },
  // The stream meets a line, and some of it stops there. Paused, it all goes through.
  block: (i, j, n, m, t, h) => {
    const wall = Math.round(n * 0.52), stop = hash(j, 7) < 0.46; if (i === wall) return [1 - h * 0.55, 3];
    const speed = 2.2 + hash(j, 3) * 2, k = i - t * speed, cell = Math.floor(k), on = hash(cell, j) > 0.42; if (!on) return;
    const past = i > wall && stop ? h : 1;
    return [0.85 * past, stop ? 0.9 : 2.2, k - cell - 0.5];
  },
  // Things from many sides settle into one place.
  bring: (i, j, n, m, t, h) => {
    const u = i / n, k = i - t * (1.6 + h * 2), cell = Math.floor(k), home = soft((u - 0.42) * 2.6), y = j / m;
    const lane = Math.abs(Math.sin(y * 9.5 + u * 1.2)) > 0.72 - home * 0.9; if (!lane || hash(cell, j) < 0.55 * (1 - home)) return;
    return [0.4 + home * 0.55, 0.8 + home * 2.2, (1 - home) * (k - cell - 0.5)];
  },
  // Words on the left, an even and unreadable field on the right.
  scramble: (i, j, n, m, t, h) => {
    const edge = n * (0.52 - h * 0.34) + Math.sin(j * 0.9 + t * 0.8) * 1.6, x = i / n;
    if (i > edge) { const beat = Math.floor(t * 1.6 + hash(i, j) * 5); return [0.35 + hash(i * 3 + beat, j) * 0.65, 1.2 + hash(i, j + beat) * 1.9]; }
    return x < 0.07 || x > LINES[(j * 7) % 12] || hash(i, j * 3) < 0.2 ? 0 : [0.9, 0.9];
  },
  // A key in the water.
  key: (i, j, n, m, t, h, cw, ch) => {
    const x = (i - n * 0.5) * cw + 34 - h * 14 + Math.sin(t * 0.5) * 3, y = (j - m / 2 + 0.5) * ch, r = Math.hypot(x, y),
      head = r < 31 && r > 13, stem = x > 28 && x < 104 && Math.abs(y) < 7, teeth = y >= 0 && y < 22 && ((x > 66 && x < 80) || (x > 88 && x < 104));
    if (head || stem || teeth) return [0.95, 3];
    const w = 0.5 + 0.5 * swell(i / n, j / m, t); return [w * 0.55, w * 1.1];
  },
  // Mostly open water: these are not covered.
  open: (i, j, n, m, t, h) => {
    const w = swell(i / n, j / m, t) + h * 0.25; return hash(i, j) > 0.16 + w * 0.22 ? 0 : [0.3 + w * 0.5, 0.8 + w];
  },
  // Deep water behind the picture of the app.
  deep: (i, j, n, m, t) => {
    const u = i / n, v = j / m, w = swell(u, v, t), d = v ** 1.3 * 0.75 + w * 0.3; return hash(i, j) > 0.25 + d ? 0 : [0.2 + d * 0.9, v * 1.6 + w * 0.7];
  },
};
function field(canvas) {
  const kind = canvas.dataset.field, box = canvas.parentNode, cw = kind === "deep" ? 17 : 11, ch = kind === "deep" ? 9 : 8, at = FIELDS[kind];
  let h = 0, to = 0, back;
  const it = add(canvas, { t: hash(kind.length, 3) * 9 + 3, draw(t, dt) {
    h += (to - h) * (1 - Math.exp(-dt * 7));
    it.c.clearRect(0, 0, it.w, it.h);
    marks(it, cw, ch, 2, (i, j, n, m) => at(i, j, n, m, t, h, cw, ch));
  } });
  if (still) return;
  box.addEventListener("pointerenter", (e) => { to = 1; clearTimeout(back); if (e.pointerType !== "mouse") back = setTimeout(() => (to = 0), 1800); });
  box.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") to = 0; });
}

// The logo is traced in short straight steps. At this size they are rounded off, and real corners stay.
function smooth(d) {
  const path = new Path2D();
  for (const ring of d.split("Z").filter((r) => r.trim())) {
    const p = [...ring.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]), n = p.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    path.moveTo(...mid(p[n - 1], p[0]));
    p.forEach((q, i) => {
      const a = p[(i + n - 1) % n], b = p[(i + 1) % n], to = mid(q, b);
      let turn = Math.abs(Math.atan2(b[1] - q[1], b[0] - q[0]) - Math.atan2(q[1] - a[1], q[0] - a[0])); if (turn > Math.PI) turn = TAU - turn;
      if (turn > 1.15) { path.lineTo(...q); path.lineTo(...to); } else path.quadraticCurveTo(...q, ...to);
    });
    path.closePath();
  }
  return path;
}

// The name in outline, with water rising in it.
function name(canvas) {
  const word = smooth(document.querySelector("#word path").getAttribute("d"));
  let level = still ? 1 : 0, reached = still;
  const it = add(canvas, {
    draw(t, dt) {
      const { c, w, h } = it, k = w / 384.5;
      if (reached) level = Math.min(1, level + dt / 2.4);
      c.clearRect(0, 0, w, h);
      c.save(); c.scale(k, k); c.translate(-61.6, -196.5);
      c.strokeStyle = color.wave; c.lineWidth = 1.2 / k; c.globalAlpha = 0.75; c.stroke(word); c.globalAlpha = 1; c.clip(word); c.translate(61.6, 196.5); c.scale(1 / k, 1 / k);
      const cw = w < 700 ? 9 : 14, ch = w < 700 ? 5 : 7, rise = 1 - soft(level) * 0.66;
      marks(it, cw, ch, w < 700 ? 1.5 : 2.4, (i, j, n, m) => {
        const u = i / n, v = (j + 0.5) / m, top = rise + Math.sin(u * 9 + t * 0.9) * 0.022 + Math.sin(u * 23 - t * 1.3) * 0.01, hit = ring(it, i * cw, j * ch, t);
        if (v < top - hit * 0.12) return;
        const d = (v - top) / (1 - top); return [0.6 + d * 0.9 + hit, 1.3 + d * 2.2 + swell(u, v, t) * 0.5];
      }, color.accent);
      c.restore();
    },
  });
  rings(canvas, it);
  if (!still) new IntersectionObserver((s, o) => { if (s.some((x) => x.isIntersecting)) { reached = true; o.disconnect(); } }, { threshold: 0.35 }).observe(canvas);
}

// Ink that comes up as a denser pattern, not as a paler color.
let inks = [], inkOf = "";
function ink(c, much) {
  const level = Math.round(clamp(much) * 32); if (level === 32) return color.accent;
  if (inkOf !== color.accent) { inks = []; inkOf = color.accent; }
  return (inks[level] ??= (() => {
    const k = Math.min(2, devicePixelRatio || 1), size = Math.round(3 * k), p = Object.assign(document.createElement("canvas"), { width: size * 8, height: size * 8 }), g = p.getContext("2d");
    g.fillStyle = color.accent; BAYER.forEach((b, i) => { if (b < level / 32) g.fillRect((i & 7) * size, (i >> 3) * size, size, size); });
    const made = c.createPattern(p, "repeat"); made.setTransform(new DOMMatrix().scale(1 / k)); return made;
  })());
}

// "Still taking shape": letters like floes in a tight pack. Press one flat and it spreads, and the rest make room.
async function shape(box) {
  const face = "460 200px Junicode"; await document.fonts.load(face);
  const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); box.append(canvas);
  const c0 = canvas.getContext("2d"); c0.font = face;
  const spring = (v) => ({ v, s: 0 }), rows = box.textContent.trim().split(" ").map((word) => ({
    high: spring(1), cells: [...word].map((ch) => { const m = c0.measureText(ch), gw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, gh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; return { ch, gw, gh, l: m.actualBoundingBoxLeft, a: m.actualBoundingBoxAscent, base: (gw / gh) ** 0.45, wide: spring((gw / gh) ** 0.45), on: spring(0) }; }) }));
  const go = (p, to, dt) => { p.s += ((to - p.v) * 95 - p.s * 13) * dt; p.v += p.s * dt; };
  let hand = null, press = 0, hold = 0;
  const it = add(canvas, {
    draw(t, dt) {
      // Under a finger the letters answer at once.
      it.every = hand ? 11 : pace; dt = Math.min(0.034, dt);
      const { c, w, h } = it, pad = w < 600 ? 10 : Math.min(26, w * 0.03), gap = w < 600 ? 5 : 7, W = w - pad * 2, H = h - pad * 2;
      press += ((hold ? 1.35 : hand ? 0.9 : 0.55) - press) * Math.min(1, dt * 9);
      const x = hand ? hand.x : 0.5 + 0.42 * Math.sin(t * 0.43), y = hand ? hand.y : 0.5 + 0.4 * Math.sin(t * 0.31 + 1);
      let sum = 0; for (const r of rows) sum += r.high.v;
      const room = H - gap * (rows.length - 1); let top = 0; c.clearRect(0, 0, w, h);
      for (const r of rows) {
        const rh = (r.high.v / sum) * room, dy = (y * H - (top + rh / 2)) / (H / rows.length), g = still ? 0 : Math.exp(-dy * dy * 2.2) * press;
        if (dt) go(r.high, 1 - 0.46 * Math.min(1.25, g), dt);
        let ws = 0; for (const q of r.cells) ws += q.wide.v;
        const space = W - gap * (r.cells.length - 1); let left = 0;
        for (const q of r.cells) {
          const cw = Math.max(4, (q.wide.v / ws) * space), dx = (x * W - (left + cw / 2)) / (W / r.cells.length), f = g * Math.exp(-dx * dx * 1.5);
          if (dt) { go(q.wide, q.base * (1 + 1.5 * f), dt); go(q.on, still ? 0 : clamp(f * 2.6 - 0.35), dt); }
          const X = pad + left, Y = pad + top, on = soft((q.on.v - 0.38) * 3.4), rad = Math.min(12, cw / 2, rh / 2);
          c.beginPath(); c.roundRect(X, Y, cw, Math.max(4, rh), rad);
          c.fillStyle = color.raised; c.fill(); if (on > 0.015) { c.fillStyle = ink(c, on); c.fill(); }
          c.strokeStyle = color.line; c.lineWidth = 1; c.stroke();
          const ix = Math.min(16, cw * 0.17), iy = Math.min(16, rh * 0.15), sx = (cw - ix * 2) / q.gw, sy = (rh - iy * 2) / q.gh;
          if (sx > 0 && sy > 0) {
            c.save(); c.translate(X + ix, Y + iy); c.scale(sx, sy); c.font = face;
            c.globalAlpha = 1 - on; c.fillStyle = color.ink; c.fillText(q.ch, q.l, q.a);
            c.globalAlpha = on; c.fillStyle = color.canvas; c.fillText(q.ch, q.l, q.a); c.restore();
          }
          left += cw + gap;
        }
        top += rh + gap;
      }
    },
  });
  box.classList.add("drawn");
  if (still) return;
  const place = (e) => { const r = canvas.getBoundingClientRect(); hand = { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) }; };
  let away; const leave = () => { hold = 0; clearTimeout(away); away = setTimeout(() => (hand = null), 700); };
  canvas.addEventListener("pointermove", (e) => { clearTimeout(away); place(e); });
  canvas.addEventListener("pointerdown", (e) => { clearTimeout(away); place(e); hold = 1; });
  for (const end of ["pointerup", "pointercancel", "pointerleave"]) canvas.addEventListener(end, (e) => { hold = 0; if (e.pointerType !== "mouse" || end === "pointerleave") leave(); });
}

export default function start(reduced) {
  still = reduced; colors();
  // One drawing per idle moment, so setting them up never holds the page.
  const jobs = [() => sea(document.getElementById("sea")), ...[...document.querySelectorAll("[data-field]")].map((c) => () => field(c)), () => name(document.getElementById("name")), () => shape(document.getElementById("shape"))];
  const next = () => { jobs.shift()(); if (jobs.length) (window.requestIdleCallback || setTimeout)(next, window.requestIdleCallback ? { timeout: 200 } : 16); };
  next();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { colors(); for (const it of all.values()) it.draw(it.t, 0); });
}
