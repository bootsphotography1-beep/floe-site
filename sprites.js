// Small solid things, drawn with characters. Each one is a real 3D shape: it is turned, lit and measured
// four by six times inside every character cell, and the character that fits what is there gets the place.
// What moves leaves a wake that calms down again.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t,
  hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }, TAU = Math.PI * 2;

// floe's S-curve, cubic-bezier(0.65, 0, 0.35, 1), worked out once.
const CURVE = Float32Array.from({ length: 257 }, (_, i) => {
  let a = 0, b = 1, t = 0;
  for (let k = 0; k < 20; k++) { t = (a + b) / 2; if (3 * (1 - t) ** 2 * t * 0.65 + 3 * (1 - t) * t * t * 0.35 + t ** 3 < i / 256) a = t; else b = t; }
  return 3 * (1 - t) * t * t + t ** 3;
});
export const ease = (x) => { x = clamp(x) * 256; const i = Math.min(255, Math.floor(x)); return lerp(CURVE[i], CURVE[i + 1], x - i); };
const part = (p, a, b) => ease((p - a) / (b - a));

// A phone gets fewer characters and fewer pictures a second.
export const phone = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 600;

// The ordered pattern that every wash of ink on the page is made with.
export const BAYER = (() => { let m = [0]; for (let n = 1; n < 8; n *= 2) { const o = []; for (let y = 0; y < n * 2; y++) for (let x = 0; x < n * 2; x++) o.push(4 * m[(y % n) * n + (x % n)] + [0, 2, 3, 1][(y >= n) * 2 + (x >= n)]); m = o; } return Float32Array.from(m, (v) => (v + 0.5) / 64); })();

// One clock for everything on the page that moves. Only what can be seen is on it, and each thing says how often it needs a turn.
const live = new Set();
let frame = 0, still = false;
function tick(now) {
  frame = 0;
  for (const it of live) {
    const gone = now - it.last;
    if (gone < it.every - 2) continue;
    it.last = now; it.t += Math.min(0.1, gone / 1000); it.draw(it.t, Math.min(0.1, gone / 1000));
  }
  wake();
}
const wake = () => { if (!frame && live.size && !document.hidden && !still) frame = requestAnimationFrame(tick); };
document.addEventListener("visibilitychange", () => { const now = performance.now(); for (const it of live) it.last = now; wake(); });
export const clock = {
  hold: (yes) => { still = yes; },
  start(it) { if (!live.has(it)) { it.last = performance.now() - it.every; live.add(it); } wake(); },
  stop(it) { live.delete(it); },
};

/* Shapes. A face is a flat ring of points with a normal and a paint from 0 (dark) to 1 (light). */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const face = (ring, paint = 1, from = [0, 0, 0]) => {
  let n = unit(cross(sub(ring[1], ring[0]), sub(ring[2], ring[0])));
  if (dot(n, sub(ring[0], from)) < 0) n = n.map((v) => -v);
  return { ring, n, paint };
};
const box = (w, h, d, x = 0, y = 0, z = 0, paint = 1) => {
  const [a, b, c] = [w / 2, h / 2, d / 2], p = (i, j, k) => [x + i * a, y + j * b, z + k * c], from = [x, y, z];
  return [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]].map(([axis, s]) => face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => p(...(axis === 0 ? [s, u, v] : axis === 1 ? [u, s, v] : [u, v, s]))), paint, from));
};
// A flat piece that faces the front.
const plate = (x0, y0, x1, y1, z, paint) => face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], paint, [0, 0, z - 1]);
const disc = (x, y, r, z, paint, n = 12) => face([...Array(n)].map((_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r, z]), paint, [0, 0, z - 1]);
function bar(outline, depth, paint = 1) {
  const n = outline.length, back = -depth / 2, top = depth / 2, mid = [0, 1].map((k) => outline.reduce((s, p) => s + p[k], 0) / n);
  return [face(outline.map(([x, y]) => [x, y, top]), paint, [...mid, 0]), face(outline.map(([x, y]) => [x, y, back]), paint, [...mid, 0]),
    ...outline.map(([x, y], i) => { const [u, v] = outline[(i + 1) % n]; return face([[x, y, back], [u, v, back], [u, v, top], [x, y, top]], paint, [...mid, 0]); })];
}
const rounded = (w, h, r, n = 3) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([x, y, q]) => [...Array(n + 1)].map((_, i) => { const a = (q + i / n) * (Math.PI / 2); return [x * (w / 2 - r) + Math.cos(a) * r, y * (h / 2 - r) + Math.sin(a) * r]; }));
function tube(path, r, sides = 8, paint = 1) {
  const rings = path.map((p, i) => {
    const along = unit(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])), out = [-along[1], along[0], 0];
    return [...Array(sides)].map((_, k) => { const a = (k / sides) * TAU; return [p[0] + out[0] * Math.cos(a) * r, p[1] + out[1] * Math.cos(a) * r, p[2] + Math.sin(a) * r]; });
  });
  return path.slice(1).flatMap((p, i) => { const from = p.map((v, k) => (v + path[i][k]) / 2); return [...Array(sides)].map((_, k) => face([rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]], paint, from)); });
}

// Turn and place: three angles and a spot.
function place(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  return [c * e, b * d * e - a * f, a * d * e + b * f, c * f, b * d * f + a * e, a * d * f - b * e, -d, b * c, a * c, x, y, z];
}
const both = (m, n) => {
  const o = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = m[i * 3] * n[j] + m[i * 3 + 1] * n[3 + j] + m[i * 3 + 2] * n[6 + j];
  for (let i = 0; i < 3; i++) o[9 + i] = m[i * 3] * n[9] + m[i * 3 + 1] * n[10] + m[i * 3 + 2] * n[11] + m[9 + i];
  return o;
};

/* Characters. Which one fits is measured from the font that is really used. */
const FONT = 'ui-monospace,"SF Mono",Menlo,"Cascadia Mono",Consolas,"Roboto Mono",monospace',
  SIGNS = " .,'`\":;-_~=+^/\\|()[]<>!?*ilrcvoxzfLeauJTYVPbdqS0%8&#", FILL = [".", ".", "-", "-", "~", "=", "lfoe", "floe", "oefl", "oe0a"], FOAM = [".", "-", "~", "~=", "=+"], ALL = [...new Set(SIGNS + FILL.join("") + FOAM.join(""))];
let shapes = null;
const fits = new Map();
// Everything small is drawn without the graphics card: it is quicker to start, and a frame is only a few hundred copies.
const paper = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true });
function measure(px, w, h, wide) {
  const top = new Float32Array(6), n = ALL.length; shapes = new Float32Array(n * 6);
  for (let y = 0, k = 3; y < h; y++) { const row = Math.min(2, Math.floor((y * 3) / h)) * 2; for (let x = 0; x < wide; x++, k += 4) if (px[k]) shapes[Math.floor(x / w) * 6 + row + (x % w < w / 2 ? 0 : 1)] += px[k]; }
  for (let i = 0; i < n * 6; i++) top[i % 6] = Math.max(top[i % 6], shapes[i]);
  for (let i = 0; i < n * 6; i++) shapes[i] /= top[i % 6] || 1;
}
function fit(v) {
  let key = 0; for (let i = 0; i < 6; i++) key = key * 5 + Math.round(v[i] * 4);
  let best = fits.get(key);
  if (best === undefined) {
    let near = 9; best = 0;
    for (let i = 0; i < SIGNS.length; i++) { let far = 0; for (let k = 0; k < 6; k++) { const d = shapes[i * 6 + k] - v[k]; far += d * d; } if (far < near) { near = far; best = i; } }
    fits.set(key, best);
  }
  return best;
}
const code = Object.fromEntries(ALL.map((s, i) => [s, i]));

const dark = matchMedia("(prefers-color-scheme: dark)");
const INKS = { day: [0x072e9b, 0x1850b8, 0x5c80c4], night: [0xc6daff, 0x90b7ff, 0x5f86d8] }, WAKE = [0.34, 0.5, 0.68, 0.85];
const sheets = new Map();
// Every character in every ink, once, so a frame only copies.
const sheet = (...at) => { const steps = making(...at); let s; do s = steps.next(); while (!s.done); return s.value; };
// The same in small steps, so that nothing else has to wait for it.
function* making(cw, ch, ratio, night) {
  const key = [cw, ch, ratio, night].join(); let s = sheets.get(key);
  if (s) return s;
  const w = Math.round(cw * ratio), h = Math.round(ch * ratio), inks = INKS[night ? "night" : "day"], tones = [[inks[0], 1], [inks[1], 1], [inks[2], 1], ...WAKE.map((a) => [inks[1], a])],
    wide = w * ALL.length, c = paper(wide, h * tones.length);
  c.font = `600 ${h * 0.92}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "alphabetic";
  const squeeze = Math.min(1.12, (w * 1.02) / c.measureText("0").width); c.scale(squeeze, 1);
  yield;
  for (let i = 0; i < ALL.length; i++) { c.fillText(ALL[i], (i * w + w / 2) / squeeze, h * 0.76); if (i % 14 === 13) yield; }
  yield;
  // The first row is what the font gives. It is measured once, and then every ink is mixed from it.
  const px = c.getImageData(0, 0, wide, h * tones.length), from = px.data.slice(0, wide * h * 4), to = px.data;
  yield;
  if (!shapes) measure(from, w, h, wide);
  tones.forEach(([ink, alpha], j) => { for (let k = 0, o = j * from.length; k < from.length; k += 4, o += 4) { const a = from[k + 3]; if (!a) continue; to[o] = ink >> 16; to[o + 1] = (ink >> 8) & 255; to[o + 2] = ink & 255; to[o + 3] = a * alpha; } });
  c.putImageData(px, 0, 0);
  s = c.canvas;
  sheets.set(key, s);
  return s;
}

/* One sprite: a canvas, a cell size, and a pose for every moment. */
const NX = 4, NY = 6, LAMP = unit([-0.42, 0.72, 0.72]);
const cells = (w, want = w < 260 ? 5 : 6) => { const ratio = Math.min(2, devicePixelRatio || 1); return [Math.round(want * ratio) / ratio, Math.round(want * 1.66 * ratio) / ratio, ratio]; };
class Sprite {
  constructor(canvas, make, more = {}) {
    Object.assign(this, { canvas, c: canvas.getContext("2d", { willReadFrequently: true }), t: 0, last: 0, every: 100, turn: 0, from: -1, n: 0, lean: 0, leanTo: 0, wait: 2.4, shown: false, ...make, ...more });
    new ResizeObserver(() => { this.fit(); this.draw(this.t, 0); }).observe(canvas);
    new IntersectionObserver((s) => {
      const here = s.at(-1).isIntersecting;
      if (here && !still && !this.over) clock.start(this); else clock.stop(this);
    }).observe(canvas);
  }
  fit() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, [cw, ch, ratio] = cells(w, this.cell);
    if (!w || !h) { this.cols = 0; return; }
    this.cw = cw; this.ch = ch; this.ratio = ratio;
    this.cols = Math.floor(w / this.cw); this.rows = Math.floor(h / ch);
    this.canvas.width = Math.round(w * ratio); this.canvas.height = Math.round(h * ratio);
    this.ox = Math.round(((w - this.cols * this.cw) / 2) * ratio); this.oy = Math.round((h - this.rows * ch) * ratio);
    this.w = w; this.h = h; this.W = this.cols * NX; this.H = this.rows * NY;
    this.deep = new Float32Array(this.W * this.H); this.ink = new Float32Array(this.W * this.H); this.id = new Uint8Array(this.W * this.H);
    this.trail = new Float32Array(this.cols * this.rows); this.was = new Uint16Array(this.cols * this.rows);
  }
  // Something happens now, if nothing else is happening.
  act() { if (this.from < 0 && !still) { this.from = this.t; clock.start(this); } }
  end() { this.over = true; clock.stop(this); }
  paint(parts, mark) {
    const { W, H, deep, ink, id } = this, size = Math.min(this.w / this.wide, this.h / this.high), sx = size / (this.cw / NX), sy = size / (this.ch / NY), far = 7, X = this.W / 2 + (this.dx ?? 0) * sx, Y = this.H * (this.floor ?? 0.5);
    let n = 0;
    const night = this.night ?? dark.matches;
    for (const [mesh, m] of parts) for (const f of mesh) {
      n = (n % 250) + 1;
      const nx = m[0] * f.n[0] + m[1] * f.n[1] + m[2] * f.n[2], ny = m[3] * f.n[0] + m[4] * f.n[1] + m[5] * f.n[2], nz = m[6] * f.n[0] + m[7] * f.n[1] + m[8] * f.n[2], r = f.ring, k = r.length, q = this.q ??= new Float32Array(120);
      let ox = 0, oy = 0, oz = 0;
      for (let i = 0; i < k; i++) {
        const [a, b, c] = r[i], x = m[0] * a + m[1] * b + m[2] * c + m[9], y = m[3] * a + m[4] * b + m[5] * c + m[10], z = m[6] * a + m[7] * b + m[8] * c + m[11], s = far / (far - z);
        if (!i) { ox = x; oy = y; oz = z; }
        q[i * 3] = X + x * s * sx; q[i * 3 + 1] = Y - y * s * sy; q[i * 3 + 2] = s;
      }
      if (nx * -ox + ny * -oy + nz * (far - oz) <= 0) continue;
      const light = clamp(0.2 + 0.86 * Math.max(0, nx * LAMP[0] + ny * LAMP[1] + nz * LAMP[2])) * f.paint, tone = night ? 0.1 + light * 0.9 : 1.02 - light * 0.92;
      for (let i = 1; i < k - 1; i++) this.tri(q, 0, i * 3, i * 3 + 3, W, H, deep, ink, id, tone, n, mark);
    }
  }
  tri(q, a, b, c, W, H, deep, ink, id, tone, n, mark) {
    const ax = q[a], ay = q[a + 1], bx = q[b], by = q[b + 1], cx = q[c], cy = q[c + 1], area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-4) return;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5)), k = 1 / area;
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * W + x0; x <= x1; x++, i++) {
      const px = x + 0.5, py = y + 0.5, u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * k, v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * k, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      const z = u * q[a + 2] + v * q[b + 2] + w * q[c + 2];
      if (z <= deep[i]) continue;
      deep[i] = z; ink[i] = tone; id[i] = n;
      if (mark) this.touched = 1;
    }
  }
  // Where the thing has been between two pictures. This keeps the wake whole when it moves fast.
  wash(much) {
    const { cols, rows, deep, W, trail } = this;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const at = (j * NY + 2) * W + i * NX + 1;
      if (deep[at] || deep[at + W * 2 + 1]) trail[j * cols + i] = Math.max(trail[j * cols + i], much);
    }
    deep.fill(0);
  }
  draw(t, dt) {
    if (!this.cols) return;
    let p = 0;
    if (still) t = 1.1;
    else if (this.from >= 0) { p = (t - this.from) / this.long; if (p >= 1) { p = 0; this.from = -1; this.n++; this.wait = t + this.rest; } }
    else if (t > this.wait && this.auto !== false) { this.from = t; }
    const busy = this.from >= 0;
    this.every = phone ? (busy ? 42 : 100) : (busy ? 33 : 66);
    this.lean += (this.leanTo - this.lean) * (1 - Math.exp(-dt * 5));
    const { W, cols, rows, deep, ink, id, trail, was, c, ratio } = this, night = this.night ?? dark.matches;
    // The wake sinks away.
    const calm = Math.exp(-dt * 1.9); for (let i = 0; i < trail.length; i++) trail[i] = trail[i] < 0.03 ? 0 : trail[i] * calm;
    deep.fill(0);
    if (busy && dt) {
      const steps = phone ? 2 : 3, before = this.p ?? 0, speed = Math.sin(p * Math.PI);
      for (let i = 1; i <= steps; i++) { this.paint(this.pose(lerp(before, p, i / steps), t)); this.wash(speed); }
    }
    this.p = p;
    this.paint(this.pose(p, t));
    const s = sheet(this.cw, this.ch, ratio, night), gw = Math.round(this.cw * ratio), gh = Math.round(this.ch * ratio), v = this.v ??= new Float32Array(6), beat = busy && this.cipher ? Math.floor(t * 14) : 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const at = j * NY * W + i * NX;
      let full = 0, sum = 0, low = 9, high = 0, first = 0, mixed = false, front = 0, back = 9;
      for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) {
        let got = 0;
        for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 2; xx++) {
          const k = at + (y * 2 + yy) * W + x * 2 + xx;
          if (deep[k]) { full++; front = Math.max(front, deep[k]); back = Math.min(back, deep[k]); got += ink[k]; first ||= id[k]; if (id[k] !== first) mixed = true; low = Math.min(low, ink[k]); high = Math.max(high, ink[k]); }
        }
        v[y * 2 + x] = got / 4; sum += got;
      }
      let glyph = 0, tone = 0;
      if (full >= 3) {
        const mean = sum / full;
        const step = front - back > 0.022, over = front - 0.012, stands = (k) => (step ? deep[k] > over : deep[k] > 0);
        if (full < 21 || step) {
          // The outline: always strong, and shaped like the edge. One thing in front of another has one too.
          for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) { let n = 0; for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 2; xx++) if (stands(at + (y * 2 + yy) * W + x * 2 + xx)) n++; v[y * 2 + x] = n / 4 * (0.62 + mean * 0.38); }
          glyph = fit(v);
        } else if (mixed && high - low > 0.16) {
          // A crease between two sides.
          for (let k = 0; k < 6; k++) v[k] = clamp((v[k] - low * 0.75) / (high - low * 0.75)) * (0.35 + high * 0.6);
          glyph = fit(v);
        } else {
          const set = FILL[Math.min(FILL.length - 1, Math.floor(clamp(mean) * FILL.length))]; glyph = code[set[Math.floor(hash(i + beat * 3, j + beat) * set.length)]];
          tone = mean > 0.42 ? 1 : 2;
        }
        if (full < 21 || step) tone = 0;
      } else {
        let w = trail[j * cols + i]; const foam = this.foam?.(i / cols, j / rows, t, i, j) ?? 0; w = Math.max(w, foam);
        const grain = hash(i, j * 7 + 3);
        if (w > 0.05 && w > grain * 0.42) { const set = FOAM[Math.min(4, Math.floor(w * 5 * (0.6 + grain * 0.5)))]; glyph = code[set[Math.floor(grain * 97) % set.length]]; tone = 3 + Math.min(3, Math.floor(w * 4)); }
      }
      const key = glyph ? tone * 100 + glyph + 1 : 0, here = j * cols + i;
      if (key === was[here]) continue;
      was[here] = key;
      const x = this.ox + i * gw, y = this.oy + j * gh;
      c.clearRect(x, y, gw, gh);
      if (key) c.drawImage(s, glyph * gw, tone * gh, gw, gh, x, y, gw, gh);
    }
  }
}

/* The things. */
// A piece of ice, low and wide like the one in the mark. Now and then it rolls over, as ice does.
function floe() {
  const n = 11, spin = [...Array(n)].map((_, i) => (i / n) * TAU + (hash(i, 1) - 0.5) * 0.3),
    ring = (r, y, wild, k) => spin.map((a, i) => [Math.cos(a) * r * 1.62 * (1 - wild / 2 + hash(i, k) * wild), y + (hash(i, k + 5) - 0.5) * 0.12, Math.sin(a) * r * 0.86 * (1 - wild / 2 + hash(i, k + 2) * wild)]),
    keel = ring(0.5, -0.42, 0.3, 3), edge = ring(1, -0.06, 0.16, 8), lip = ring(0.93, 0.1, 0.16, 8), top = ring(0.5, 0.34, 0.34, 12).map(([x, y, z]) => [x + 0.22, y + clamp(x * 0.22, -0.1, 0.24), z]), peak = [0.42, 0.62, 0], foot = [0, -0.5, 0], mesh = [];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    mesh.push(face([keel[i], keel[k], foot], 0.8));
    for (const [a, b, paint] of [[keel, edge, 0.72], [edge, lip, 0.86], [lip, top, 1]]) mesh.push(face([a[i], a[k], b[k]], paint), face([a[i], b[k], b[i]], paint));
    mesh.push(face([top[i], top[k], peak], 1));
  }
  return {
    wide: 3.9, high: 2.3, floor: 0.8, long: 2.6, rest: 7.5, wait: 4.5,
    pose(p, t) { const e = ease(p), up = Math.sin(e * Math.PI); return [[mesh, place(0, Math.sin(t * 0.9) * 0.05 + up * 0.34, 0, 0.3 + Math.sin(t * 0.7) * 0.05 + e * TAU, 0, 0)].map((m, i) => (i ? both(m, place(0, 0, 0, 0, Math.sin(t * 0.22) * 0.4 + this.lean * 0.5 + 0.35, Math.sin(t * 0.8) * 0.05)) : m))]; },
    // The water it lies in.
    foam(u, v, t, i, j) { const row = this.rows - 1 - j; if (row > 2) return 0; const d = Math.abs(u - 0.5) * 2, w = 0.5 + 0.5 * Math.sin(i * 0.42 - t * 1.1 + row * 1.7) * Math.cos(i * 0.13 + t * 0.4); return clamp((1 - d) * 1.5) * w * [0.8, 0.5, 0.26][row]; },
  };
}
// A pile of tabs. The front one turns over, and lies next to the others: two pages, side by side.
function tabs() {
  const W = 1.5, H = 1.86, D = 0.07, card = (lines, dim = 1) => {
    const z = D / 2 + 0.012, m = [...bar(rounded(W, H, 0.13), D, dim), plate(-W / 2 + 0.12, H / 2 - 0.3, W / 2 - 0.12, H / 2 - 0.13, z, 0.12)];
    lines.forEach((to, i) => m.push(plate(-W / 2 + 0.16, H / 2 - 0.62 - i * 0.25, -W / 2 + 0.16 + to * (W - 0.32), H / 2 - 0.52 - i * 0.25, z, 0.4)));
    return m;
  }, front = card([0.9, 0.7, 0.96, 0.52]), page = card([0.6, 0.94, 0.8, 0.9]), rest = [card([]), card([])];
  return {
    wide: 4.5, high: 2.9, floor: 0.54, long: 2.3, rest: 4.6, wait: 1.6,
    pose(p, t) {
      const e = ease(p), open = this.n % 2 ? 1 - e : e, up = Math.sin(e * Math.PI), way = this.n % 2 ? -1 : 1,
        all = place(-0.1 - 0.12 * open, Math.sin(t * 0.8) * 0.03, 0, 0.2 + Math.sin(t * 0.6) * 0.03, lerp(-0.52, -0.2, open) + Math.sin(t * 0.4) * 0.07 + this.lean * 0.3, 0), x = lerp(0, -0.78, open);
      return [[rest[1], both(all, place(x + 0.62 * (1 - open * 0.5), 0.34, -1.1, 0, 0, 0))], [rest[0], both(all, place(x + 0.31 * (1 - open * 0.5), 0.17, -0.55, 0, 0, 0))], [page, both(all, place(x, 0, 0))],
        [front, both(all, place(lerp(-0.31, 0.9, open), lerp(-0.17, 0, open), lerp(0.55, 0, open) + up * 0.95, 0, way * e * TAU, up * -0.16))]];
    },
  };
}
// A lock. The bow lifts, the whole thing turns once, and it closes again.
function lock() {
  const body = [...bar(rounded(1.7, 1.3, 0.2), 0.62, 0.92), disc(0, 0.1, 0.17, 0.33, 0, 12), face([[-0.075, 0.05, 0.33], [0.075, 0.05, 0.33], [0.12, -0.34, 0.33], [-0.12, -0.34, 0.33]], 0, [0, 0, 0])],
    path = [[-0.52, -0.2, 0], [-0.52, 0.1, 0], [-0.52, 0.42, 0], ...[...Array(11)].map((_, i) => { const a = Math.PI - ((i + 0.5) / 11) * Math.PI; return [Math.cos(a) * 0.52, 0.45 + Math.sin(a) * 0.54, 0]; }), [0.52, 0.42, 0], [0.52, 0.1, 0]], bow = tube(path, 0.125, 9, 0.98);
  return {
    wide: 4.4, high: 3.5, floor: 0.71, long: 3, rest: 5.5, wait: 1.4, cipher: true,
    pose(p, t) {
      const up = part(p, 0, 0.26) - part(p, 0.78, 1), swing = part(p, 0.12, 0.42) - part(p, 0.6, 0.86), all = place(0, Math.sin(t * 0.8) * 0.03, 0, 0.2, Math.sin(t * 0.45) * 0.34 - 0.34 + this.lean * 0.45 + part(p, 0.14, 0.88) * TAU, Math.sin(t * 0.55) * 0.02);
      return [[body, all], [bow, both(all, both(place(-0.52, 0.6 + up * 0.34, 0, 0, swing * 1.9, 0), place(0.52, 0, 0)))]];
    },
  };
}
// The desk that is on its way. Its screen fills up as the scene arrives.
function desk() {
  const top = box(2.5, 0.1, 1.05, 0, -0.42, 0.1, 0.8), legs = [-1.08, 1.08].flatMap((x) => [-0.3, 0.5].flatMap((z) => box(0.12, 0.66, 0.12, x, -0.8, z, 0.6))), stand = [...box(0.16, 0.3, 0.1, 0, -0.24, -0.12, 0.7), ...box(0.7, 0.05, 0.36, 0, -0.35, -0.08, 0.7)], shell = bar(rounded(2.05, 1.24, 0.1), 0.1, 1);
  return {
    wide: 3.7, high: 2.7, floor: 0.52, auto: false, long: 2, rest: 9, level: 0, seen: 0,
    pose(p, t) { this.seen += (this.level - this.seen) * 0.2; const all = place(0, 0, 0, 0.32, t * 1.5 - 0.6, 0), y = -0.52 + this.seen * 1.04; return [[top, all], [legs, all], [stand, all], [shell, both(all, place(0, 0.5, -0.1))], [[plate(-0.92, -0.52, 0.92, y, 0.063, 0.06)], both(all, place(0, 0.5, -0.1))]]; },
  };
}
const THINGS = { floe, tabs, lock, desk };
export function sprite(canvas, kind = canvas.dataset.sprite, more) {
  const it = new Sprite(canvas, THINGS[kind](), more), box = canvas.closest("[data-touch]") ?? canvas;
  canvas.dataset.on = "";
  if (still) return it;
  // The ice comes up from behind the window. Everything else fades in, however late it is.
  if (!canvas.matches(".perch")) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: "cubic-bezier(.65,0,.35,1)" });
  // A tap, or a pointer that comes by, sets it going. It also leans toward the pointer.
  box.addEventListener("pointerdown", () => it.act());
  box.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") it.act(); });
  box.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const r = canvas.getBoundingClientRect(); it.leanTo = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); });
  box.addEventListener("pointerleave", () => { it.leanTo = 0; });
  return it;
}

// Between two parts a ribbon of water turns over along the line, from the middle out, and is gone.
export function ribbon(canvas) {
  if (still) return;
  const c = canvas.getContext("2d", { willReadFrequently: true }), ratio = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight, cw = phone ? 6.5 : 7, ch = Math.round(cw * 1.66 * ratio) / ratio, gw = Math.round(cw * ratio), gh = Math.round(ch * ratio);
  if (!w) return;
  canvas.width = w * ratio; canvas.height = h * ratio;
  const cols = Math.ceil((w * ratio) / gw), rows = Math.floor((h * ratio) / gh), s = sheet(gw / ratio, ch, ratio, dark.matches), long = phone ? 1.7 : 2.1, reach = phone ? 0.5 : 0.36, top = Math.round((h * ratio - rows * gh) / 2);
  const it = {
    t: 0, last: 0, every: phone ? 42 : 33,
    draw(t) {
      c.clearRect(0, 0, canvas.width, canvas.height);
      const p = t / long; if (p >= 1) { clock.stop(it); canvas.remove(); return; }
      const front = ease(p) * (1 + reach);
      for (let i = 0; i < cols; i++) {
        const d = Math.abs((i + 0.5) / cols - 0.5) * 2, off = (front - d) / reach; if (off <= 0 || off >= 1) continue;
        // A strip that turns about the line: wide when it faces us, thin when it is on edge, bright on one side.
        const tall = Math.sin(off * Math.PI) ** 0.8, a = d * cols * 0.15 - t * 5, flat = Math.cos(a), high = Math.abs(flat) * tall * (rows * 0.5 - 0.4), mid = rows / 2 + Math.sin(a * 0.5) * tall * 0.7, face = flat > 0;
        for (let j = 0; j < rows; j++) {
          const y = Math.abs(j + 0.5 - mid); if (y > Math.max(0.5, high) || hash(i, j) > tall * 3) continue;
          const rim = y > high - 0.8, set = high < 0.8 ? "~" : rim ? (j < mid ? "_" : '"') : face ? "lfoe" : "=~";
          c.drawImage(s, code[set[Math.floor(hash(i, j + 9) * set.length)]] * gw, (face ? (rim ? 0 : 1) : 3 + Math.round(tall * 2)) * gh, gw, gh, i * gw, top + j * gh, gw, gh);
        }
      }
    },
  };
  clock.start(it);
  return it;
}

export default function start(reduced, go) {
  still = reduced;
  const all = [], idle = window.requestIdleCallback ?? ((go) => setTimeout(go, 30)), left = [...document.querySelectorAll("canvas[data-sprite]")];
  // The ice comes first. The rest is made one at a time in quiet moments, once somebody goes on.
  const next = () => new Promise((done) => {
    const c = left.shift(); if (!c) return;
    const steps = making(...cells(c.clientWidth), dark.matches), go = () => { if (steps.next().done) { all.push(sprite(c)); done(); } else idle(go, { timeout: 300 }); };
    idle(go, { timeout: 300 });
  }), first = next(), more = () => next().then(more);
  go(() => first.then(more));
  dark.addEventListener("change", () => { for (const it of all) { it.was?.fill(0); it.c.clearRect(0, 0, it.canvas.width, it.canvas.height); it.draw(it.t, 0); } });
  return first;
}
