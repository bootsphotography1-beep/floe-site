import { BAYER, CELL, clamp, ease } from "./pattern.js";
// The two pictures the page begins and ends with: dawn, while it loads, and sunset, under everything.
// The first is drawn by dawn.js in a worker, with what is in here. Both are worked out cell by cell, in a small set of inks. Nothing is blended: where two inks meet they share an ordered pattern.
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t,
  hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x51ed27, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; },
  noise = (x, k) => { const i = Math.floor(x), t = x - i; return mix(hash(i, k), hash(i + 1, k), t * t * (3 - 2 * t)); },
  ink = (hex) => (0xff000000 | ((hex & 255) << 16) | (hex & 0xff00) | (hex >> 16)) >>> 0;
const GOLD = ink(0xf3d49b), LIGHT = ink(0xfff4d7), GREEN = ink(0x89bb68), MINT = ink(0xdbf1ca), BAMBOO = ink(0xc6e5ae),
  ICE = ink(0xd9f7f7), MIST = ink(0xe6f7d9), SEA = ink(0x57a5a5), BLUE = ink(0x82c1ed), COAST = ink(0x397d97),
  PINE = ink(0x346960), TEAL = ink(0x173840), DEEP = ink(0x0f2629), INK = ink(0x0b1c1e);
const INDIGO = ink(0x20264b), PLUM = ink(0x6c4b6c), VIOLET = ink(0x815c78), ROSE = ink(0xa1676f),
  CORAL = ink(0xcb7b64), APRICOT = ink(0xf3be95), ORANGE = ink(0xff973e), AMBER = ink(0xffc45b),
  SLATE = ink(0x515379), RIDGE = ink(0x34385c), NAVY = ink(0x14243b);
export const CPU = { willReadFrequently: true };
const rest = () => new Promise((go) => setTimeout(go));
const pick = (x, y) => BAYER[(y & 7) * 8 + (x & 7)];

class Sheet {
  constructor(w, h) { this.w = w; this.h = h; this.px = new Uint32Array(w * h); }
  dot(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  show(canvas) {
    if (canvas.width !== this.w || canvas.height !== this.h) { canvas.width = this.w; canvas.height = this.h; }
    this.data ??= new ImageData(new Uint8ClampedArray(this.px.buffer), this.w, this.h);
    canvas.getContext("2d", CPU).putImageData(this.data, 0, 0);
  }
}
// Something with a real outline, brought down to cells.
function stencil(w, h, draw) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true });
  draw(c);
  const from = c.getImageData(0, 0, w, h).data;
  return (x, y) => x >= 0 && y >= 0 && x < w && y < h && from[(y * w + x) * 4 + 3] > 118;
}

const SKY = {
  dusk: [[0, INDIGO], [0.20, INDIGO], [0.38, PLUM], [0.49, VIOLET], [0.60, ROSE], [0.74, CORAL], [0.96, APRICOT], [1, GOLD]],
  dawn: [[0, GREEN], [0.23, BAMBOO], [0.5, BLUE], [0.78, ICE], [1, GOLD]],
};
// Where the same inks of dusk stand once the sun is down: indigo has come most of the way.
const LATE = [0, 0.44, 0.64, 0.75, 0.85, 0.93, 0.99, 1];
function wash(s, stops, line) {
  for (let y = 0; y < line; y++) {
    const v = y / line, i = Math.min(stops.length - 2, stops.findLastIndex(([at]) => at <= v)), way = (v - stops[i][0]) / (stops[i + 1][0] - stops[i][0]);
    for (let x = 0; x < s.w; x++) s.px[y * s.w + x] = stops[i + (way > pick(x, y))][1];
  }
}
// Long, thin clouds.
function clouds(w, line, put) {
  for (const [u, v, long, high, k] of [[0.13, 0.4, 0.34, 9, 3], [0.88, 0.33, 0.3, 8, 5], [0.72, 0.62, 0.2, 5, 8]]) {
    const X = u * w, Y = v * line, L = long * w * 0.5;
    for (let y = -high; y <= high; y++) for (let x = Math.floor(X - L); x < X + L; x++) {
      const d = 1 - Math.abs(x - X) / L, much = d * (0.95 - Math.abs(y + (noise(x * 0.03, k) - 0.5) * 9) / high * 1.5);
      if (much > pick(x, y + Math.round(Y)) && noise(x * 0.09 + y * 3.1, k + y) > 0.34) put(x, y + Math.round(Y), y > 0);
    }
  }
}
function sky(s, kind, line) {
  wash(s, SKY[kind], line);
  clouds(s.w, line, (x, y) => s.dot(x, y, LIGHT));
}
// Dusk gets deeper from 0 to 1. The stops move down the sky, so the same pattern carries every step.
function evening(s, line) {
  const lit = [];
  clouds(s.w, line, (x, y, low) => { if (x >= 0 && x < s.w && y >= 0 && y < s.h) lit.push([y * s.w + x, low, pick(y + 5, x)]); });
  return (deep) => {
    wash(s, SKY.dusk.map(([at, c], i) => [mix(at, LATE[i], deep), c]), line);
    for (const [i, low, p] of lit) s.px[i] = deep > p ? (low ? ROSE : VIOLET) : low ? CORAL : ROSE;
  };
}
function sun(s, X, Y, r, kind = "dawn") {
  const dusk = kind === "dusk";
  const far = r * (dusk ? 2.15 : 1.6);
  for (let y = Math.max(0, Math.floor(Y - far)); y < Math.min(s.h, Y + far); y++) for (let x = Math.max(0, Math.floor(X - far)); x < Math.min(s.w, X + far); x++) {
    const d = Math.hypot(x + 0.5 - X, y + 0.5 - Y);
    if (d > r) {
      // The warm air is brightest near the disc and along the horizon.
      const falloff = (far - d) / (far - r);
      const light = dusk ? falloff ** 2 * clamp(0.82 + 0.36 * (y - Y) / r) : falloff ** 1.5 * 0.62;
      const glow = dusk && pick(y + 3, x) > falloff ** 3 ? APRICOT : GOLD;
      // The faintest dots of the evening glow would line up in columns on the dark sky.
      if (light > pick(x, y) && (!dusk || light > 0.06)) s.dot(x, y, glow);
      continue;
    }
    // Lower down it stands behind bands of haze.
    const v = (y - Y) / r, wave = Math.sin(x * 0.03 + 1) * 0.02;
    const p = pick(x, y);
    let c = v * 0.5 + 0.5 > p ? GOLD : LIGHT;
    if (dusk) {
      const heat = 1 - (d / r) ** 2 - 0.32 * v;
      c = heat > 0.65 ? (heat - 0.65 > 0.55 * p ? GOLD : AMBER) : (heat > 0.65 * p ? AMBER : ORANGE);
    }
    for (const [at, wide, much] of [[0.12, 0.035, 1], [0.44, 0.08, 0.92], [0.78, 0.16, 0.8]]) if (Math.abs(v + wave - at) < wide && much > p) c = dusk ? CORAL : MINT;
    s.px[y * s.w + x] = c;
  }
}
// The brush mark of floe, filled by hand, row by row.
export const outline = () => [...document.querySelectorAll("#mark path")].map((path) => path.getAttribute("d"));
function mark(paths, X, Y, w, cols, rows) {
  const k = w / 470, on = new Uint8Array(cols * rows), sum = new Uint8Array(cols * rows), more = Math.max(0, 0.55 - k), SUB = 3;
  for (const path of paths) {
    const rings = path.split("M").slice(1).map((d) => d.match(/-?[\d.]+/g).map((n, i) => (i & 1 ? (n - 14 - 66) * k + Y : (n - 29) * k + X - w / 2)));
    const cuts = (y) => {
      const at = [];
      for (const r of rings) for (let i = 0, n = r.length; i < n; i += 2) { const x = r[i], y0 = r[i + 1], x1 = r[(i + 2) % n], y1 = r[(i + 3) % n]; if (y0 <= y !== y1 <= y) at.push([x + ((y - y0) / (y1 - y0)) * (x1 - x), y1 > y0 ? 1 : -1]); }
      return at.sort((a, b) => a[0] - b[0]);
    };
    for (let y = Math.max(0, Math.floor(Y - 70 * k)); y < Math.min(rows, Y + 70 * k); y++) for (let v = 0; v < SUB; v++) {
      const row = new Uint8Array(cols * SUB), at = y + (v + 0.5) / SUB;
      // A thin line is never thinner than a cell.
      for (const by of more ? [-more, 0, more] : [0]) { let deep = 0, from = 0; for (const [x, way] of cuts(at + by)) { if (!deep) from = x; deep += way; if (!deep) row.fill(1, Math.max(0, Math.round((from - more) * SUB)), Math.max(0, Math.round((x + more) * SUB))); } }
      for (let x = 0; x < row.length; x++) if (row[x]) sum[y * cols + ((x / SUB) | 0)]++;
    }
    for (let i = 0; i < sum.length; i++) { if (sum[i] > 4) on[i] = 1; sum[i] = 0; }
  }
  return (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && on[y * cols + x];
}
const crest = (x, k, parts) => parts.reduce((sum, [long, high], i) => sum + (noise(x / long, k + i) - 0.5) * high, 0);
function land(s, kind, line) {
  const dusk = kind === "dusk";
  const W = s.w, u = Math.max(0.55, Math.min(1, W / 480)), snow = dusk ? [SLATE, RIDGE, INDIGO] : [LIGHT, ICE, BLUE];
  const hills = dusk ? [RIDGE, NAVY] : [PINE, TEAL];
  // The mountain loses its bright snow in silhouette at dusk.
  const at = dusk ? 0.21 : 0.8, half = W * (dusk ? 0.2 : 0.24);
  for (let x = Math.floor(W * at - half); x < W * at + half; x++) {
    const d = 1 - Math.abs(x - W * at) / half, top = line - Math.round((d ** 0.7 * 27 + crest(x, 31, [[26, 15], [9, 7], [4, 3]]) * d) * u);
    for (let y = Math.max(0, top); y < line; y++) {
      const side = noise(x * 0.075 + (y - top) * 0.06, 41), shade = side * 0.9 + (y - top) / (40 * u) * 0.45;
      s.dot(x, y, shade > 0.72 + (pick(x, y) - 0.5) * 0.5 ? snow[2] : shade > 0.42 + (pick(x, y) - 0.5) * 0.5 ? snow[1] : snow[0]);
    }
  }
  for (let x = 0; x < W; x++) {
    const v = x / W, back = line - Math.round((5 + 12 * Math.exp(-(((v - (dusk ? 0.76 : 0.16)) / 0.15) ** 2)) + crest(x, 51, [[60, 9], [18, 4]])) * u), front = line - Math.round((1 + crest(x, 61, [[80, 9], [24, 4]]) + 7 * Math.abs(v - 0.5)) * u);
    for (let y = back; y < line + (dusk ? 1 : 6); y++) if (y >= 0) s.dot(x, y, y < front && 0.75 - (y - back) / (26 * u) > pick(x, y) ? hills[0] : hills[1]);
  }
}
// Open water, in short strokes: lit under the sun, and further out in the signs that everything else on the page is drawn with.
const SIGNS = ["00000/11111/00000/11111", "1/0/0/1", "0100/1010/0001", "0/0/0/1"].map((t) => t.split("/"));
function sea(s, line, X, r, kind = "dawn") {
  const dusk = kind === "dusk";
  for (let y = line; y < s.h; y++) for (let x = 0; x < s.w; x++) s.px[y * s.w + x] = TEAL;
  for (let y = line + 4, j = 0; y < s.h; y += 3 + (j % 3), j++) {
    const deep = (y - line) / (s.h - line);
    if (j % 5 === 3) {
      for (let x = Math.floor(hash(j, 7) * 9); x < s.w; x += 11) { const a = hash(x, j); if (a > 0.5 || noise(x * 0.02, j) < 0.42) continue; SIGNS[Math.floor(a * 8)].forEach((row, v) => [...row].forEach((on, i) => { if (+on) s.dot(x + i, y + v - 1, a > 0.25 ? (dusk ? SLATE : BLUE) : SEA); })); }
      continue;
    }
    for (let x = -Math.floor(hash(j, 3) * 14); x < s.w;) {
      const long = 3 + Math.floor(hash(x, j) * (4 + deep * 7)), lit = Math.exp(-(((x - X) / (r * (0.55 + deep * 1.1))) ** 2)), there = noise(x * 0.016, j * 3) + lit * 0.42;
      if (there > 0.52) {
        const a = hash(x, j + 40);
        const c = dusk
          ? (lit > a ? CORAL : a > 0.55 ? SLATE : COAST)
          : lit * 1.25 > a ? (a > 0.3 ? GOLD : LIGHT) : a > 0.55 ? BLUE : a > 0.3 ? COAST : SEA;
        for (let i = 0; i < long; i++) s.dot(x + i, y, c);
      }
      x += long + 2 + Math.floor(hash(x, j + 9) * 5);
    }
  }
}
// Broken horizontal reflections under the sun. The ripples spread toward
// the viewer while the bright center breaks up into coral and rose.
// The ripples are worked out once. After that it only gets narrower.
function reflection(s, line, tide, X, r, left, hidden) {
  const ripples = new Float32Array(s.w * s.h);
  for (let y = line + 2; y < tide; y++) for (let x = 0; x < s.w; x++) ripples[(y - line) * s.w + x] = noise((x + left) / (5 + 7 * (y - line) / (tide - line)), y) * 0.7 + hash(y, 21) * 0.3;
  return (wide) => { s.px.fill(0); for (let y = line + 2; y < tide; y++) {
    const depth = (y - line) / (tide - line), width = r * (0.85 + depth * 0.6) * wide;
    const shift = (hash(y, 18) - 0.5) * width * (0.18 + depth * 0.36);
    for (let x = Math.floor(X - width); x < X + width; x++) {
      const reach = 1 - Math.abs(x - X - shift) / width;
      const light = reach * (0.92 - depth * 0.58) + ripples[(y - line) * s.w + x - left] - 0.82;
      if (light <= 0.25 * pick(x, y) || hidden(x, y)) continue;
      const c = light > 0.75 ? GOLD : light > 0.55 ? AMBER : light > 0.35 ? APRICOT : light > 0.18 ? CORAL : ROSE;
      s.dot(x - left, y - line, c);
    }
  } };
}
function raft(s, X, Y, w, [top, side, low]) {
  const h = Math.max(2, Math.round(w * 0.075)), thick = Math.max(2, Math.round(w * 0.085));
  for (let x = -w; x <= w; x++) {
    const d = Math.sqrt(1 - (x / w) ** 2), a = Math.round(-h * d ** 0.55 - noise(x * 0.2, 71)), b = Math.round(h * d ** 0.55), e = b + Math.round(thick * d ** 0.4);
    for (let y = a; y <= e; y++) s.dot(X + x, Y + y, y <= b ? (y - a) / (h * 7) > pick(X + x, Y + y) ? side : top : (y - b) / thick > pick(X + x, Y + y) ? low : side);
  }
}
// Seigaiha: circles in rows like tiles on a roof, each one in front of the two behind it.
function wave(s, { y, high, long, k, edge, line, fill, R, off = 0, until = s.h, open }) {
  const up = (x) => y + (Math.sin((x / long) * TAU + k) * 0.62 + Math.sin((x / long) * TAU * 1.9 + k * 2.3) * 0.3) * high, step = R / 2;
  for (let x = 0; x < s.w; x++) {
    const top = Math.round(up(x));
    for (let Y = Math.max(0, top); Y < until; Y++) {
      let c = fill;
      const X = x - off, v = Y - y + R * 6;
      // The circle in front is the lowest one that reaches this cell.
      for (let row = Math.floor(v / step) + 2, i = 0; i < 5; i++, row--) {
        const cx = (Math.round(X / (2 * R) - (row & 1) / 2) + (row & 1) / 2) * 2 * R, d = Math.hypot(X - cx, v - row * step);
        if (d < R && v <= row * step + 0.5) { const gap = R / 4.6, ring = (R - 0.6 - d) / gap; c = Math.abs(ring - Math.round(ring)) * gap < 0.52 && d > R * 0.1 ? line : fill; break; }
      }
      // It runs out into the dark, so that words can stand there.
      if (c === line && open && (Y - open) / (until - open) > pick(x, Y)) c = fill;
      s.px[Y * s.w + x] = c;
    }
    for (let i = 0; i < 2; i++) if (i === 0 || (x & 3) !== 3) s.dot(x, top + i, i && (x & 1) ? fill : edge);
  }
}

// The name comes out of the water: every dot waits under the first wave, where its reflection would be,
// and rises to its place. The first letter is there first.
const NAME = 0.4;
function letters(whole, left, wide, foot, tide) {
  const { w, h } = whole, s = new Sheet(w, h), from = [], to = [], ink = [], wait = [], side = [];
  whole.px.forEach((c, i) => {
    if (!c) return;
    const x = i % w, y = (i - x) / w;
    to.push(y); side.push(x, (hash(x, y) - 0.5) * 16); ink.push(c);
    from.push(Math.max(tide + 3, foot + (foot - y) * 0.3));
    wait.push(0.56 * clamp((x - left) / wide) + 0.18 * pick(x, y));
  });
  return (p) => {
    if (p >= 1) return whole;
    s.px.fill(0);
    for (let i = 0; i < ink.length; i++) {
      const u = ease((p - wait[i]) / 0.26);
      if (u) s.dot(Math.round(side[i * 2] + side[i * 2 + 1] * (1 - u)), Math.round(mix(from[i], to[i], u)), ink[i]);
    }
    return s;
  };
}

/* ---------- the end: sunset, and the name in the water ---------- */
// It gives back a function that takes how far the page has come, from 0 to 1. The sky, the sun, its reflection and
// the name are only drawn again when a cell of them changes.
const FADE = 22, part = (p, a, b) => ease((p - a) / (b - a));
export function sunset(box) {
  const [air, star, front, glint, name, mid, near] = box.querySelectorAll("canvas");
  let was = 0, at = 1, paint = null;
  const draw = async () => {
    const w = box.clientWidth, h = box.clientHeight, cell = CELL, cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
    if (!w || was === cols * 1e4 + rows) return;
    const mine = was = cols * 1e4 + rows; paint = null;
    const line = Math.round(rows * 0.45), X = Math.round(cols / 2), r = Math.round(Math.min(rows * 0.195, cols * 0.26)), Y = line - Math.round(r * 0.48), small = cols < 260, tide = Math.round(rows * (small ? 0.68 : 0.725)),
      put = (canvas, sheet, side = 0, top = 0) => { sheet.show(canvas); canvas.style.width = `${sheet.w * cell}px`; canvas.style.height = `${sheet.h * cell}px`; canvas.style.left = `${side * -cell}px`; canvas.style.top = `${top * cell}px`; },
      // Its first rows come out of the page above it.
      open = (sheet) => { for (let y = 0; y < FADE; y++) for (let x = 0; x < cols; x++) if (y / FADE < pick(x, y)) sheet.px[y * cols + x] = 0; };
    // The sky, and the sun on a sheet of its own. It starts a little higher and stops while its mark is still over the hills.
    const high = new Sheet(cols, line + 1), deepen = evening(high, line + 1), rise = Math.max(0, Math.min(Math.round(r * 0.4), Y - r - FADE - 2)), sink = Math.round(r * 0.34),
      disc = new Sheet(cols, Y + r + 2), low = new Sheet(cols, line + 1);
    sun(disc, X, Y, r, "dusk");
    const logo = mark(outline(), X, Y - r * 0.26, r * 1.28, cols, line);
    for (let y = 0; y < line; y++) for (let x = 0; x < cols; x++) if (logo(x, y)) disc.px[y * cols + x] = INK;
    await rest(); if (was !== mine) return;
    // What stands still: the land and the sea.
    const a = new Sheet(cols, rows);
    sea(a, line, X, r, "dusk"); land(a, "dusk", line);
    const bare = a.px.slice();
    raft(a, Math.round(cols * 0.075), Math.round(line * 1.09), Math.round(clamp(cols * 0.06, 9, 34)), [APRICOT, ROSE, PLUM]);
    raft(a, Math.round(cols * 0.91), Math.round(line * 1.07), Math.round(clamp(cols * 0.068, 10, 36)), [ROSE, SLATE, RIDGE]);
    put(front, a);
    const reach = Math.ceil(r * 1.45) + 1, path = new Sheet(reach * 2, tide - line), shine = reflection(path, line, tide, X, r, X - reach, (x, y) => a.px[y * cols + x] !== bare[y * cols + x]);
    await rest(); if (was !== mine) return;
    // The name, as a block of ice.
    await document.fonts.load('700 100px "Work Sans"').catch(() => {});
    const face = (size) => `700 ${size}px "Work Sans",sans-serif`, probe = document.createElement("canvas").getContext("2d");
    probe.font = face(100);
    const wide = probe.measureText("floe").width / 100 + 0.24, size = Math.min((cols * (small ? 0.88 : 0.78)) / wide, (tide - rows * 0.395) / 0.7), foot = tide + Math.round(size * 0.035), top = foot - size * 0.74, left = Math.round((cols - size * wide) / 2),
      thick = Math.max(2, Math.round(size * 0.028)), word = stencil(cols, rows, (c) => { c.font = face(size); let x = left; for (const ch of "floe") { c.fillText(ch, x, foot); x += c.measureText(ch).width + size * 0.08; } }), b = new Sheet(cols, rows);
    for (let y = Math.max(0, Math.floor(top) - 2); y < Math.min(rows, foot + thick + 3); y++) for (let x = 0; x < cols; x++) {
      if (word(x, y)) {
        const v = (y - top) / (foot - top), p = pick(x, y);
        b.px[y * cols + x] = (y - tide + size * 0.16) / (size * 0.36) > p ? TEAL : (v - 0.05) * 1.6 > p ? GOLD : ICE;
      } else for (let i = 1; i <= thick; i++) if (word(x - i, y - Math.round(i * 0.55))) { b.px[y * cols + x] = i <= thick * 0.45 ? CORAL : PLUM; break; }
    }
    const gather = letters(b, left, Math.round(size * wide), foot, tide);
    await rest(); if (was !== mine) return;
    // The waves are wider than the page, for as far as they will go.
    const side = Math.ceil(30 / cell), W = cols + side * 2, R = cols < 260 ? 13 : 24, step = Math.round(rows * 0.052), long = Math.max(190, cols * 0.62), last = rows - Math.round((small ? 84 : 76) / cell), c = new Sheet(W, rows), d = new Sheet(W, rows);
    wave(c, { y: tide, high: rows * 0.016, long, k: 0.6, edge: GOLD, line: ROSE, fill: TEAL, R });
    wave(c, { y: tide + step, high: rows * 0.017, long: long * 1.12, k: 3.9, edge: APRICOT, line: COAST, fill: DEEP, R, off: R * 0.5 });
    put(mid, c, side);
    await rest(); if (was !== mine) return;
    wave(d, { y: tide + step * 2, high: rows * 0.017, long: long * 0.94, k: 1.9, edge: GOLD, line: SEA, fill: DEEP, R, off: R * 0.2, open: tide + step * 2.4, until: last });
    for (let y = last; y < rows; y++) d.px.fill(DEEP, y * W, (y + 1) * W);
    put(near, d, side);
    put(air, high); put(star, low); put(glint, path, reach - X, line); put(name, b);
    let sky_, down_, wide_, name_;
    paint = () => {
      const deep = Math.round(part(at, 0.15, 1) * 64) / 64, down = Math.round(mix(-rise, sink, part(at, 0.1, 1))), narrow = Math.round(part(at, 0.4, 1) * 32) / 32,
        // The letters stand in the lower half, so their 35 parts of the way begin when the first of them comes into view.
        come = Math.round(clamp((at - NAME) / 0.35) * 200) / 200;
      if (deep !== sky_) { sky_ = deep; deepen(deep); open(high); high.show(air); }
      if (down !== down_) {
        down_ = down; low.px.fill(0);
        const from = Math.max(0, -down) * cols, to = Math.max(0, down) * cols;
        low.px.set(disc.px.subarray(from, Math.min(disc.px.length, from + low.px.length - to)), to);
        open(low); low.show(star);
      }
      if (narrow !== wide_) { wide_ = narrow; shine(1 - narrow * 0.55); path.show(glint); }
      if (come !== name_) { name_ = come; gather(come).show(name); }
    };
    paint();
    box.dataset.on = "";
  };
  let wait; new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(draw, was ? 160 : 0); }).observe(box);
  return (p) => { at = p; paint?.(); };
}
export { DEEP, BLUE, ICE, MINT, MIST, TEAL, GOLD, GREEN, SEA, Sheet, land, mark, noise, pick, raft, rest, sea, sky, sun, wave };
