// What the page and the worker behind its opening share: one curve and one pattern.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// floe's S-curve, cubic-bezier(0.65, 0, 0.35, 1), worked out once.
const CURVE = Float32Array.from({ length: 257 }, (_, i) => {
  let a = 0, b = 1, t = 0;
  for (let k = 0; k < 20; k++) { t = (a + b) / 2; if (3 * (1 - t) ** 2 * t * 0.65 + 3 * (1 - t) * t * t * 0.35 + t ** 3 < i / 256) a = t; else b = t; }
  return 3 * (1 - t) * t * t + t ** 3;
});
export const ease = (x) => { x = clamp(x) * 256; const i = Math.min(255, Math.floor(x)); return CURVE[i] + (CURVE[i + 1] - CURVE[i]) * (x - i); };

// The ordered pattern that every wash of ink on the page is made with.
export const CELL = 3;
export const BAYER = (() => { let m = [0]; for (let n = 1; n < 8; n *= 2) { const o = []; for (let y = 0; y < n * 2; y++) for (let x = 0; x < n * 2; x++) o.push(4 * m[(y % n) * n + (x % n)] + [0, 2, 3, 1][(y >= n) * 2 + (x >= n)]); m = o; } return Float32Array.from(m, (v) => (v + 0.5) / 64); })();
