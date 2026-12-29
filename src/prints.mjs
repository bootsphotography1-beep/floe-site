// Paints the indigo prints and the paper: node src/prints.mjs, or one of them: node src/prints.mjs peak
// A print is worked out as light and shade, then brought down to three tones. Wide washes use an ordered (Bayer)
// pattern, which reads as cloth, and everything with a shape uses error diffusion (Floyd and Steinberg).
import fs from "fs";
import zlib from "zlib";

const W = 960, H = 84, LINE = 54, FINE = 3, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const dice = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const BAYER = (() => { let m = [0]; for (let n = 1; n < 8; n *= 2) { const o = []; for (let y = 0; y < n * 2; y++) for (let x = 0; x < n * 2; x++) o.push(4 * m[(y % n) * n + (x % n)] + [0, 2, 3, 1][(y >= n) * 2 + (x >= n)]); m = o; } return m.map((v) => (v + 0.5) / 64); })();

// The crest of a range: a few midpoints, finer and finer.
function ridge(seed, rough = 0.5, deep = 9) {
  const rand = dice(seed); let p = [0, 0];
  for (let d = 0, much = 1; d < deep; d++, much *= rough) { const o = []; for (let i = 0; i < p.length - 1; i++) o.push(p[i], (p[i] + p[i + 1]) / 2 + (rand() - 0.5) * much); p = [...o, p.at(-1)]; }
  return (x) => { const at = clamp(x / W) * (p.length - 1), i = Math.min(p.length - 2, at | 0); return mix(p[i], p[i + 1], at - i); };
}
// Cedars: narrow crowns of uneven height, with branches that hang in steps.
function cedars(seed, wide, high, thin = 0) {
  const rand = dice(seed), list = [];
  for (let x = -wide; x < W + wide; x += wide * (0.55 + rand() * 0.7)) if (rand() >= thin) list.push([x, wide * (0.75 + rand() * 0.55), high * (0.55 + rand() * 0.6)]);
  const bins = [...Array(W + 1)].map((_, x) => list.filter(([at, w]) => Math.abs(x + 0.5 - at) < w * 0.5 + 1.5));
  return (x, up) => { for (const [at, w, h] of bins[clamp(Math.floor(x), 0, W)]) { const t = up / h; if (t < 0 || t > 1) continue; const step = 0.72 + 0.28 * (1 - ((t * 7) % 1)); if (Math.abs(x - at) < Math.max(0.35, w * 0.5 * (1 - t) ** 0.85 * step)) return true; } return false; };
}
// Bands of mist with round ends, the way old prints draw them.
const mist = (bands) => (x, y) => { let much = 0; for (const [cx, cy, long, r] of bands) { const dx = Math.max(0, Math.abs(x - cx) - long), d = Math.hypot(dx, y - cy) / r; much = Math.max(much, 1 - soft(0.82, 1.08, d)); } return much; };
function torii(x, y) { // feet at 0,0 and 1 high
  const a = Math.abs(x); if (y < 0) return false;
  if (y < 0.9 && Math.abs(a - mix(0.38, 0.3, y)) < 0.045) return true;
  if (a < 0.44 && y > 0.64 && y < 0.71) return true;
  if (a < 0.035 && y > 0.68 && y < 0.88) return true;
  const sag = 0.9 + 0.1 * (a / 0.62) ** 2; return a < 0.62 && y > sag - 0.09 && y < sag + 0.045;
}
// How much ink the sky holds: strongest a little above the land, and never the same from one place to the next.
const air = (n) => { const a = ridge(n, 0.42, 5), b = ridge(n + 1, 0.42, 6); return (x, y, from, to) => { const top = from + a(x) * 26, low = to - b(x) * 16; return soft(top, top + 22, y) * (1 - soft(low - 16, low, y)) * (0.55 + 0.45 * Math.sin(x * 0.012 + n)); }; };
const hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };

// at(x, y, night) gives [light 0..1, has a shape]. y runs down, and the horizon is at LINE.
const PRINTS = {
  // Behind the window: the sun, or the moon, on far hills.
  sun: () => {
    const far = ridge(5, 0.52), near = ridge(12, 0.5), R = 33, X = 576, Y = LINE - 3, bands = mist([[X - 34, LINE - 15, 34, 2.1], [X + 40, LINE - 23, 26, 1.7], [X + 22, LINE - 8, 48, 1.9], [180, LINE - 20, 60, 2], [260, LINE - 13, 70, 2.2], [810, LINE - 17, 80, 2.2], [400, LINE - 9, 60, 1.8]]);
    return (x, y, night) => {
      const a = LINE - 7 - Math.abs(far(x)) * 22, b = LINE - 2 - Math.abs(near(x)) * 15, d = Math.hypot(x - X, y - Y), m = bands(x, y);
      let light = night ? 0 : 1, shape = 0;
      if (d < R) { const v = clamp((y - (Y - R)) / R); light = night ? mix(1, 0.42, v ** 1.1) : mix(0.08, 0.86, v ** 1.15); shape = v < 0.25 ? 1 : 0; }
      if (y > a) { const v = (y - a) / (LINE - a); light = night ? mix(0.3, 0.12, v) : mix(0.5, 0.94, v ** 0.8); shape = 0; }
      if (y > b) { const v = (y - b) / (LINE - b + 1); light = night ? mix(0.52, 0.1, v) : mix(0.3, 0.92, v ** 0.8); shape = 1; }
      return [mix(light, night ? 0 : 1, m), shape && m < 0.1];
    };
  },
  // The great mountain, and a gate in the water.
  peak: () => {
    const X = 512, wide = 205, top = 4, foot = LINE - 1, sky = air(61), tooth = [...Array(60)].map((_, i) => hash(i, 3)), hills = ridge(21, 0.5), wood = cedars(8, 3.4, 7), gx = 447, gy = LINE + 9, gh = 25,
      bands = mist([[X - 122, 37, 52, 2.4], [X - 96, 41.3, 34, 1.9], [X + 104, 34, 46, 2.2], [X + 140, 38.2, 44, 2], [205, 25, 58, 2.3], [240, 29.4, 40, 1.8], [812, 22, 60, 2.3], [776, 26.4, 36, 1.8]]);
    const land = (x, y, night) => {
      const d = Math.abs(x - X) / wide, slope = d < 0.05 ? top + (hash(Math.round(x / 3), 1) - 0.4) * 1.1 : top + (foot - top) * clamp((d - 0.05) / 0.95) ** 0.72, hill = LINE - 3.5 - Math.abs(hills(x)) * 12, m = bands(x, y);
      let light = night ? 0.4 * sky(x, y, 4, 66) : 1 - 0.27 * sky(x, y, 0, 56), shape = 0;
      if (y > slope) {
        const v = (y - top) / (foot - top), u = (x - X) / wide / (0.06 + v ** 1.39), i = Math.floor((u + 1) * 15), reach = 0.2 + tooth[i % 60] * 0.32 * (i % 2 ? 1 : 0.5), snow = v < reach && !(v > 0.07 && hash(i, 9) < 0.34 && Math.abs(((u + 1) * 15) % 1 - 0.5) < 0.2), side = x > X ? 1 : 0;
        light = night ? (snow ? 0.62 + side * 0.36 : mix(0.1, 0.4, v ** 1.6)) : (snow ? 0.99 - (1 - side) * 0.22 : mix(0.03, 0.92, soft(0.1, 1, v)));
        shape = 1;
      }
      if (y > hill) { const v = (y - hill) / (LINE - hill); light = night ? mix(0.04, 0.42, v) : mix(0.3, 0.97, v ** 0.8); shape = 1; }
      light = mix(light, night ? 0.05 : 1, m); if (m > 0.1) shape = 0;
      if (wood(x, LINE - 0.4 - y) && Math.abs(x - 480) > 74) { light = night ? 0.02 : 0.12; shape = 1; }
      return [light, shape];
    };
    return (x, y, night) => {
      if (torii((x - gx) / gh, (gy - y) / gh)) return [night ? 0.98 : 0, 1];
      if (y < LINE) return land(x, y, night);
      if (torii((x - gx - Math.sin(y * 1.7) * 0.7) / gh, (y - gy) / gh) && Math.floor(y) % 3) return [night ? 0.6 : 0.3, 1];
      return null;
    };
  },
  // Drift ice in front of snowy mountains. Every peak has a side in the light and a side in the shade.
  ice: () => {
    const rand = dice(77), R = 9.5, SX = 446, SY = 15, floes = [], sky = air(83), rough = ridge(33, 0.62, 9),
      far = [[60, 33, 1.1, 0.9], [168, 26, 0.8, 1], [262, 36, 1, 0.8], [352, 24, 0.9, 1.1], [430, 27, 0.7, 0.8], [505, 36, 0.8, 0.9], [688, 30, 0.8, 0.8], [770, 39, 1, 0.9], [868, 28, 0.9, 0.8], [940, 37, 0.8, 1]],
      near = [[8, 22, 0.6, 0.62], [118, 34, 0.78, 0.6], [210, 20, 0.5, 0.6], [312, 28, 0.6, 0.7], [398, 14, 0.4, 0.42], [572, 44, 0.86, 0.72], [640, 25, 0.5, 0.6], [728, 22, 0.5, 0.55], [826, 34, 0.7, 0.64], [905, 19, 0.5, 0.5]];
    for (let i = 0; i < 90; i++) { const deep = rand() ** 1.2, y = LINE + 2.4 + deep * 22, w = (5 + rand() * 9) * (0.5 + deep * 1.3), x = rand() * W; if (!floes.some((f) => Math.abs(f[0] - x) < (f[2] + w) * 1.05 && Math.abs(f[1] - y) < 3.2 + deep * 2.4)) floes.push([x, y, w, 0.8 + deep * 1.4 + rand() * 0.5, rand() * 9, 0.9 + deep * 1.2]); }
    const range = (list, x, y, night, pale) => {
      let best = null, top = 99;
      for (const p of list) { const [at, high, l, r] = p, c = LINE - high + Math.abs(x - at) * (x < at ? l : r) + rough(x * 1.7 % W) * 9; if (c < top) { top = c; best = p; } }
      if (y < top) return null;
      const [at, high] = best, down = y - (LINE - high), bend = (hash(Math.floor(down / 5), at) - 0.5) * 3.4, next = (hash(Math.floor(down / 5) + 1, at) - 0.5) * 3.4, spine = at + mix(bend, next, (down / 5) % 1) * Math.min(1, down / 6) + down * 0.2, left = x < spine, v = down / high, off = Math.abs(x - spine), rib = ((off * 0.17 + hash(Math.floor(down / 3.4 - off * 0.3), at) * 0.55 + hash(at, 2)) % 1 + 1) % 1, crest = y - top < 1.1, rock = crest && left && !night ? v < 0.75 : off > 1.4 && rib < 0.27 && v > 0.1;
      const day = left ? (crest && rock ? 0.12 : rock ? 0.42 : 1) : rock ? 0.0 : 0.3, dusk = left ? (rock ? 0.4 : 1) : rock ? 0 : 0.2;
      return night ? mix(dusk * (pale ? 0.62 : 1), 0.3, soft(0.45, 1, v)) : mix(mix(day, 1, pale ? 0.42 : 0), 0.97, soft(0.4, 1, v));
    };
    return (x, y, night) => {
      for (const [fx, fy, w, h, n, thick] of floes) {
        const edge = w * (0.86 + 0.14 * Math.sin(Math.atan2((y - fy) * 5, x - fx) * 3 + n) + 0.07 * Math.sin(x * 0.9 + n)), dx = (x - fx) / edge; if (Math.abs(dx) >= 1) continue;
        const r = h * Math.sqrt(1 - dx * dx * dx * dx), up = y - fy; if (up > -r && up < r) return [night ? 0.98 : 1, 1, 1]; if (up >= r && up < r + thick) return [night ? 0.42 : 0.1, 1, 1];
      }
      if (y >= LINE) return null;
      const d = Math.hypot(x - SX, y - SY), hit = range(near, x, y, night, false) ?? range(far, x, y, night, true);
      if (hit !== null) return [hit, 1];
      if (d < R) return [night ? 1 : mix(0.02, 0.5, (y - SY + R) / R / 2), 1];
      const halo = 1 - soft(R, R * (night ? 2.3 : 1.7), d); return [night ? 0.34 * sky(x, y, 4, 62) + 0.22 * halo : 1 - 0.3 * sky(x, y, -4, 58) * (1 - halo), 0];
    };
  },
  // Rows of cedars, each one further into the mist, around one house with a light on.
  wood: () => {
    const rows = [[0.3, 17, 6.4, 40], [0.5, 22, 8.2, 52], [0.76, 30, 10.5, 63], [1, 41, 14.5, 75]].map(([k, high, wide, seed], i) => ({ k, hill: ridge(seed, 0.48), high, at: LINE - 13 + i * 4.3, tree: cedars(seed, wide, high, i * 0.14) })), hx = 470, sky = air(29);
    const roof = (x, y) => { const u = Math.abs(x - hx), v = LINE - 1 - y; if (v < 0) return 0; if (v < 5 && u < 11) return v > 1 && v < 4 && (Math.abs(x - hx + 5) < 2 || Math.abs(x - hx - 1) < 2) ? 2 : 1; const t = (v - 4) / 9; return t >= 0 && t < 1 && u < mix(17, 7.4, t ** 0.62) ? 1 : 0; };
    return (x, y, night) => {
      if (y >= LINE) return null;
      const h = roof(x, y); if (h) return [h === 2 ? (night ? 1 : 0.98) : night ? 0.03 : 0.06, 1];
      for (let i = rows.length - 1; i >= 0; i--) {
        const r = rows[i], ground = r.at - r.hill(x) * 7, up = ground + 6 - y, near = Math.abs(x - hx); if (i === 3 && near < 46) continue; if (i === 2 && near < 21) continue;
        if (!r.tree(x, up) && up > 0) continue;
        if (up <= 0 && i === 3) continue;
        const v = clamp(up / r.high), body = night ? mix(0.5, [0.34, 0.2, 0.09, 0.0][i], soft(0, 0.55, v)) : mix(0.97, 1 - r.k, soft(0, 0.62, v));
        if (up <= 0) return [night ? 0.5 : 0.97, 0];
        return [body, i > 0];
      }
      return [night ? 0.5 * soft(14 + sky(x, 20, 0, 60) * 9, 50, y) : 1 - 0.2 * sky(x, y, -4, 50), 0];
    };
  },
};

// Below the horizon the land stands on its head, broken up by the water, and gets lost.
function light(at, x, y, night) {
  const own = at(x, y, night); if (own?.[2]) return own;
  let [v, shape] = own ?? [0, 0];
  if (!own) {
    const down = (y - LINE) / (H - LINE), wave = Math.sin(y * 2.1 + Math.sin(x * 0.045) * 2) * (0.6 + down * 3.4), from = at(x + wave, LINE - 0.6 - (y - LINE) * 1.55, night) ?? [night ? 0 : 1, 0], glint = Math.sin(y * TAU / 3.1 + Math.sin(x * 0.06 + y * 0.4) * 1.6) * 0.5 + 0.5;
    v = night ? from[0] * mix(0.72, 0.3, down) * (0.5 + glint * 0.6) + 0.04 : 1 - (1 - from[0]) * mix(0.78, 0.34, down) * (0.5 + glint * 0.6) - (at.wet ? 0.3 : 0.1) * glint * (1 - down);
    shape = 0; v = mix(v, night ? 0 : 1, soft(at.wet ? 0.5 : 0.28, 1, down));
  }
  return [mix(night ? 0 : 1, v, own?.[1] ? 1 : soft(1, 12, y)), shape];
}

// Three tones, no more: paper, a thin wash of ink, and ink.
function print(at, night) {
  const ink = new Float32Array(W * H), shape = new Uint8Array(W * H), out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = 0, s = 0;
    for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const [v, k] = light(at, x + (i + 0.5) / FINE, y + (j + 0.5) / FINE, night); sum += night ? v : 1 - v; s += k ? 1 : 0; }
    ink[y * W + x] = clamp(sum / FINE / FINE); shape[y * W + x] = s > 4 ? 1 : 0;
  }
  const step = (v) => (v < 0.25 ? 0 : v < 0.72 ? 1 : 2), much = [0, 0.48, 1];
  for (let y = 0; y < H; y++) { const back = y % 2, d = back ? -1 : 1; for (let i = 0; i < W; i++) {
    const x = back ? W - 1 - i : i, k = y * W + x, v = ink[k];
    if (!shape[k]) { const b = BAYER[(y & 7) * 8 + (x & 7)]; out[k] = v < 0.48 ? (v / 0.48 > b ? 1 : 0) : (v - 0.48) / 0.52 > b ? 2 : 1; continue; }
    const got = step(v); out[k] = got; const err = (v - much[got]) * 0.94;
    for (const [dx, dy, part] of [[d, 0, 7], [-d, 1, 3], [0, 1, 5], [d, 1, 1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && X < W && Y < H && shape[Y * W + X]) ink[Y * W + X] += (err * part) / 16; }
  } }
  return out;
}

const table = [...Array(256)].map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function png(name, w, h, bits, type, rows, more = []) {
  const chunk = (kind, data) => { const b = Buffer.concat([Buffer.from(kind), data]), o = Buffer.alloc(data.length + 12); let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); o.writeUInt32BE(data.length); b.copy(o, 4); o.writeUInt32BE((c ^ 0xffffffff) >>> 0, data.length + 8); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = bits; head[9] = type;
  const file = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), ...more.map((m) => chunk(...m)), chunk("IDAT", zlib.deflateSync(rows, { level: 9, memLevel: 9 })), chunk("IEND", Buffer.alloc(0))]);
  fs.writeFileSync(new URL(`../img/${name}.png`, import.meta.url), file); console.log(name, file.length);
}
// Four grays: the page gives them its own inks.
const only = process.argv[2];
for (const [name, make] of Object.entries(PRINTS)) for (const night of [false, true]) {
  if (only && only !== name) continue;
  const at = Object.assign(make(), { wet: name === "ice" }), p = print(at, night), long = W / 4 + 1, rows = Buffer.alloc(long * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) rows[y * long + 1 + (x >> 2)] |= p[y * W + x] << (6 - (x & 3) * 2);
  png(`print-${name}-${night ? "dark" : "light"}`, W, H, 2, 0, rows);
}
// The paper: a few fibers and specks, so faint that they are felt more than seen.
if (!only || only === "paper") for (const [name, tone] of [["light", [13, 43, 82]], ["dark", [232, 237, 245]]]) {
  const N = 256, rand = dice(9), much = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { const v = rand(); much[i] = v > 0.92 ? 2 : v > 0.8 ? 1 : 0; }
  for (let f = 0; f < 40; f++) { let x = rand() * N, y = rand() * N, a = rand() * TAU; for (let i = 0; i < 9 + rand() * 16; i++) { much[((y + N) % N | 0) * N + ((x + N) % N | 0)] = 3; a += (rand() - 0.5) * 0.5; x += Math.cos(a); y += Math.sin(a) * 0.6; } }
  const long = N / 4 + 1, rows = Buffer.alloc(long * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) rows[y * long + 1 + (x >> 2)] |= much[y * N + x] << (6 - (x & 3) * 2);
  png(`paper-${name}`, N, N, 2, 3, rows, [["PLTE", Buffer.from([...tone, ...tone, ...tone, ...tone])], ["tRNS", Buffer.from(name === "light" ? [0, 5, 9, 6] : [0, 4, 7, 5])]]);
}
