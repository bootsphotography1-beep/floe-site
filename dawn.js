import { clamp, ease } from "./pattern.js";
import { CPU, DEEP, DUSK, ICE, MAUVE, MIST, NAVY, PEACH, PINK, SEA, Sheet, land, mark, noise, pick, raft, rest, sea, sky, sun, wave } from "./art.js";
// Dawn, the picture the page begins with. It is drawn in a worker: the first use of any canvas waits for the graphics card,
// and neither the page that loads behind it nor somebody who scrolls should have to wait as well.
// A browser that cannot do that runs the same thing on the page.
let tell = (what) => postMessage(what);
let canvas, c, paths, still, small, cols = 0, rows = 0, cell = 3, scene = null, making = 0, was = "", shown = "", ready = 0, gone = 0, on = 0, off = false;
// Painted in short turns, so that a new size or a scroll is heard in between.
async function make({ C, H, cell: cell_ }) {
  if (!C || (C === cols && H === rows)) return;
  const mine = ++making, line = Math.round(H * 0.6), X = Math.round(C / 2), r = Math.round(Math.min(H * 0.235, C * 0.33)), Y = Math.round(line - r * 0.82), side = Math.ceil(30 / cell_), W = C + side * 2, R = C < 260 ? 14 : 24, long = Math.max(190, C * 0.62), step = Math.round(H * 0.085), tide = Math.round(H * 0.755),
    air = new Sheet(C, H), disc = new Sheet(C, line), low = new Sheet(C, H), mid = new Sheet(W, H), near = new Sheet(W, H), order = new Float32Array(C * H), far = Math.hypot(C / 2, H * 0.6),
    wash = { edge: ICE, line: SEA, fill: NAVY, R, high: H * 0.018 };
  for (const go of [
    () => sky(air, "dawn", line + 1), () => sun(disc, X, Y, r, "dawn"),
    () => { const logo = mark(paths, X, Y - r * 0.24, r * 1.28, C, line); disc.ink = new Uint8Array(C * line); for (let y = 0; y < line; y++) for (let x = 0; x < C; x++) disc.ink[y * C + x] = logo(x, y); },
    () => sea(low, "dawn", line, X, r),
    () => { land(low, "dawn", line); raft(low, Math.round(C * 0.14), Math.round(line * 1.1), Math.round(clamp(C * 0.06, 9, 34)), [MIST, SEA, DUSK]); },
    () => wave(mid, { ...wash, y: tide, long, k: 2.6 }),
    () => wave(mid, { ...wash, y: tide + step, long: long * 1.12, k: 5.2, edge: MAUVE, line: DUSK, fill: DEEP, off: R * 0.5 }),
    () => wave(near, { ...wash, y: tide + step * 2, long: long * 0.94, k: 0.4, edge: PEACH, line: PINK, off: R * 0.2 }),
    // When each cell leaves: far from the sun first, and always in the order of the pattern. It arrives the other way round.
    () => {
      for (let y = 0; y < H; y++) { const drift = noise(y * 0.06, 91) * 4; for (let x = 0; x < C; x++) order[y * C + x] = 0.04 + 0.95 * (0.5 * pick(x, y) + 0.36 * (1 - Math.min(1, Math.sqrt((x - X) ** 2 + (y - Y) ** 2) / far)) + 0.14 * noise(x * 0.05 + drift, 90 + (y >> 4))); }
    }]) { go(); await rest(); if (mine !== making) return; }
  cols = canvas.width = C; rows = canvas.height = H; cell = cell_; was = shown = "";
  const data = new ImageData(C, H);
  scene = { air, disc, low, mid, near, order, line, X, r, Y, side, down: Math.round(r * 0.95), all: new Uint32Array(C * H), data, out: new Uint32Array(data.data.buffer) };
}
// The same slow tide as at the end of the page, in whole cells.
const swing = (t, from, to, much) => (still ? 0 : Math.round((ease((t - from) / 8) - ease((t - to) / 8)) * much / cell));
function put(t) {
  if (!scene) return;
  const { air, disc, low, mid, near, order, line, X, r, Y, side, down, all, data, out } = scene, at = t % 24, drawn = Math.round(ready * 60) / 60, rise = Math.round((1 - ease(ready)) * down), middle = -swing(at, 0, 16, 16), front = swing(at, 8, 16, 24), bob = still || ready < 1 ? 0 : Math.round(Math.sin(t * 2.2) * 0.9),
    water = [middle, front, bob, ready < 1].join(), now = [water, rise, drawn].join();
  // Only what is different is worked out again: above the water while the sun comes up, below it afterwards.
  if (now !== was) {
    const W = mid.w, end = X - r * 0.66 + r * 1.34 * drawn, up = was.split(",").slice(3).join() !== [ready < 1, rise, drawn].join(), down_ = !was.startsWith(water);
    if (up) for (let y = 0, i = 0; y < line; y++) for (let x = 0, v = (y - rise) * cols; x < cols; x++, i++) {
      const lit = v >= 0 ? disc.px[v + x] : 0;
      // The mark is brushed on from left to right, as far as the page has come.
      all[i] = low.px[i] || (lit ? (disc.ink[v + x] && x < end ? NAVY : lit) : air.px[i]);
    }
    if (down_) for (let y = line, i = line * cols; y < rows; y++) for (let x = 0, v = y * W + side; x < cols; x++, i++) all[i] = near.px[v + clamp(x - front, -side, cols + side - 1)] || mid.px[v + clamp(x - middle, -side, cols + side - 1)] || low.px[i];
    const dot = (x, y, k) => { if (x >= 0 && x < cols && y >= 0 && y < rows) all[y * cols + x] = k; }, foot = Math.round(Y + r * 0.24) + rise, half = Math.round(r * 0.4);
    if (ready < 1) { if (up && foot < line - 2) for (let x = -half; x < half; x++) for (let y = 0; y < 3; y++) if ((x + half) / (half * 2) < ready || !((x + y) & 3)) dot(X + x, foot + y, NAVY); }
    else if (down_) {
      // The way on.
      const y0 = rows - Math.round(40 / cell);
      for (let y = -9; y < 12; y++) for (let x = -16; x <= 16; x++) if (Math.hypot(x / 1.5, y - 1) < 9.5) dot(X + x, y0 + y, NAVY);
      for (let i = -6; i <= 6; i++) for (let y = 0; y < 2; y++) dot(X + i, y0 + bob + 5 - Math.abs(i) + y, ICE);
    }
    was = now;
  }
  const come = ready < 1 && !still ? 1 - Math.min(1, ready * 1.5) : 0, look = [now, come, gone].join();
  if (look === shown) return; shown = look;
  const none = come && !gone ? NAVY : 0;
  for (let i = 0; i < out.length; i++) { const o = order[i]; out[i] = o > gone && o > come ? all[i] : none; }
  c.putImageData(data, 0, 0);
}

// It comes as quickly as the page does, but never in one jump, and never keeps anybody waiting.
let want = 0.55, begun = 0, t = 0, last = 0, told = false;
const frame = self.requestAnimationFrame?.bind(self) ?? ((go) => setTimeout(() => go(performance.now()), 16));
let asked = false; const wake = () => { if (!asked && !off && scene) { asked = true; frame(draw); } };
function draw(now) {
  asked = false;
  if (off) return;
  const gap = now - last, every = ready < 1 ? (small ? 66 : 33) : 110;
  if (gap >= every - 2) {
    const dt = Math.min(0.25, gap / 1000); last = now; t += dt;
    if (still) ready = 1; else if (ready < 1) { begun += dt; if (begun > 3) want = 1; ready = Math.min(want, ready + dt / 1.25); }
    // The page takes its cover away once there is a picture to see.
    if (on < 3 && ++on === 3) tell("on");
  }
  put(t);
  if (ready === 1 && !told) { told = true; tell("opened"); }
  if (!still || on < 3) wake();
}
function hear(data) {
  if (data.canvas) { ({ canvas, paths, still, small } = data); c = canvas.getContext("2d", CPU); }
  if (data.loaded) want = 1;
  if (data.off !== undefined) { off = data.off; last = performance.now(); }
  if (data.gone !== undefined) { gone = data.gone; if (gone) ready = 1; }
  if (data.size) make(data.size).then(wake);
  wake();
}
export const here = (answer) => { tell = answer; return hear; };
if (typeof document === "undefined") onmessage = ({ data }) => hear(data);
