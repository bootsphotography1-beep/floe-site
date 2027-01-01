import { BAYER, CELL, clamp } from "./pattern.js";

// The same inks for the prints, the brush and its wake. Each cell gets one
// ink; the ratio of neighboring inks changes along the stroke.
export const rgba = (hex) => (0xff000000 | ((hex & 255) << 16) | (hex & 0xff00) | (hex >> 16)) >>> 0;
const green = rgba(0x89bb68), blue = rgba(0x82c1ed), gold = rgba(0xf3d49b),
  mint = rgba(0xdbf1ca), teal = rgba(0x173840), sakura = rgba(0xdeb9bf),
  coral = rgba(0xcb7b64), apricot = rgba(0xf3be95), plum = rgba(0x6c4b6c);
export const tide = [teal, green, teal, blue, plum, coral, apricot, gold];
const sky = [blue, mint, green, blue, sakura, apricot, coral];
export const petal = [rgba(0xdd7d99), rgba(0xf2a9bd), sakura];
const grove = [teal, green, teal, plum, coral];
export const mist = [blue, mint, green, blue, sakura, gold];
const borders = [
  [mint, green, teal, blue, sakura], [blue, teal, green, mint, gold],
  [green, gold, apricot, coral, plum], [gold, sakura, plum, coral, apricot],
  [coral, plum, blue, teal, mint], [blue, teal, green, gold, coral], tide,
];
const disc = [plum, coral, apricot, gold];

export function pick(inks, t, x, y) {
  const pos = clamp(t) * (inks.length - 1), i = Math.floor(pos);
  // Transpose the screen for hue so sparse marks don't all get the same ink.
  return inks[i + (pos - i > BAYER[(x & 7) * 8 + ((y + 3) & 7)])];
}

// Color the existing print masks once. The water can then reuse whole rows.
export function colorPrint(name, tone, width, focus, line) {
  return Uint32Array.from(tone, (value, i) => {
    const x = i % width, y = Math.floor(i / width), dx = x - focus;
    if (!value) {
      // Two narrow banks of cloud either side of the disk.
      if (name !== "sun") return 0;
      const u = Math.abs(dx - (dx < 0 ? -52 : 61)) / 39;
      const v = Math.abs(y - (dx < 0 ? 37 : 30) - Math.sin(dx / 9)) / 4;
      if (BAYER[(y & 7) * 8 + (x & 7)] >= .52 * (1 - u - v)) return 0;
      return pick(sky, .64 + dx / 260, x, y);
    }
    if (name === "sun" && Math.hypot(dx, y - line + 3) < 33) {
      return pick(disc, (y - 14) / 38 + dx / 175 + (value === 1 ? .16 : 0), x, y);
    }
    if (name === "sun") return pick(value === 1 ? sky : tide, .5 + .48 * Math.sin(dx / 65 + y / 46), x, y);
    if (Math.abs(dx + 6) < 17 && y > line - 14 && y <= line && value === 2) return plum;
    const u = .5 + .42 * Math.sin(dx / 90) + .07 * Math.sin(dx / 19 + y / 14);
    if (value === 1) return pick(mist, .8 - y / 90 + .15 * Math.sin(dx / 36), x, y);
    return pick(grove, u, x, y);
  });
}

// Small, transparent cell grids, rendered at their final size by CSS.
export function dots(canvas, w, h, paint) {
  const cols = canvas.width = Math.ceil(w / CELL), rows = canvas.height = Math.ceil(h / CELL);
  const c = canvas.getContext("2d"), data = c.createImageData(cols, rows);
  const pixels = new Uint32Array(data.data.buffer);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const u = x / cols, v = y / rows, b = BAYER[(y & 7) * 8 + (x & 7)];
    pixels[y * cols + x] = paint(u, v, b, x, y);
  }
  c.putImageData(data, 0, 0);
}

export function waterInk(c, w, h) {
  const grid = document.createElement("canvas");
  dots(grid, w, h, (u, v, b, x, y) => pick(tide, u + .14 * (v - .5), x, y));
  c.imageSmoothingEnabled = false;
  const pattern = c.createPattern(grid, "repeat");
  pattern.setTransform(new DOMMatrix().scale(CELL));
  return pattern;
}

// Low, broken lines of mist at the section breaks, with glints at the
// edges of the scenery. Keep the middle of the landscape clear.
export function accents() {
  const observe = new ResizeObserver((entries) => {
    for (const { target: canvas } of entries) {
      const border = canvas.classList.contains("boundary"), phase = Number(canvas.dataset.phase);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) continue;
      dots(canvas, w, h, (u, v, b, x, y) => {
        if (border) {
          const ridge = 4 + Math.sin(u * 10 + phase) * 1.2, d = Math.abs(y - ridge);
          const strength = Math.sin(u * Math.PI) * (.56 + .25 * Math.sin(phase + u * 14));
          if (b > strength * clamp(1 - d / 4)) return 0;
          return pick(borders[phase % borders.length], u, x, y);
        }
        const distance = Math.min(v, 1 - v) + .035 * Math.sin(u * 13 + v * 5);
        return b < .3 * clamp(1 - distance * 9) ? pick(sky, u, x, y) : 0;
      });
    }
  });
  const add = (host, name, phase = 0) => {
    const canvas = document.createElement("canvas");
    canvas.className = name;
    canvas.dataset.phase = phase;
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
    observe.observe(canvas);
  };
  document.querySelectorAll(".beat:not(.hero), #try").forEach((el, i) => add(el, "boundary", i));
  add(document.querySelector("#lead .sky"), "glints");
}
