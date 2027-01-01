import { BAYER, CELL, clamp } from "./pattern.js";

// One sky behind the whole page. Anchor each wash to its section so the colors
// still meet at the right places when a window stacks or a disclosure opens.
export function morning(page) {
  const canvas = document.createElement("canvas");
  canvas.className = "morning";
  canvas.setAttribute("aria-hidden", "true");
  page.prepend(canvas);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const base = "#E6F7D9", mid = "#C6E5AE", green = "#89BB68", mint = "#DBF1CA",
    ice = "#D9F7F7", blue = "#82C1ED", gold = "#F3D49B";
  const draw = () => {
    const cell = CELL, width = page.clientWidth, top = page.getBoundingClientRect().top;
    const at = (selector) => (page.querySelector(selector).getBoundingClientRect().top - top) / cell;
    const hero = at("#features"), saved = at('[data-scene="saved"]'), work = at('[data-scene="boxes"]'),
      day = at("#day"), speed = at("#speed"), bring = at('[data-scene="bring"]'),
      forest = at("#privacy"), demo = at("#try"), end = at("footer");
    const w = canvas.width = Math.ceil(width / cell), h = canvas.height = Math.ceil(end) + 22;
    canvas.style.width = `${w * cell}px`;
    canvas.style.height = `${h * cell}px`;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    const stops = [[0, mid], [hero * .55, base], [hero, gold], [saved, mint],
      [work, mid], [day, ice], [speed, "#BCE2F4"], [bring, ice], [forest, gold],
      [demo, mid], [demo + (end - demo) * .3, ice], [end, gold]];
    for (const [y, color] of stops) sky.addColorStop(y / h, color);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    function wash(x, y, rx, ry, color) {
      ctx.save();
      ctx.translate(w * x, y);
      ctx.scale(w * rx, ry);
      const glow = ctx.createRadialGradient(0, 0, .1, 0, 0, 1);
      glow.addColorStop(0, color);
      glow.addColorStop(1, color + "00");
      ctx.fillStyle = glow;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    const narrow = width < 1000, browser = at(".pin");
    wash(-.1, hero * .13, .7, hero * .87, green);
    wash(.82, hero * (narrow ? .51 : .28), .68, hero * .8, blue);
    wash(narrow ? .27 : .73, narrow ? browser + 15 : hero * .19, .26, hero * .32, ice);
    wash(.82, hero, .64, hero * .42, gold);
    wash(1, saved, .75, work - hero, green);
    wash(.95, day, .7, speed - saved, blue);
    wash(.05, day, .48, speed - work, base);
    wash(.98, speed, .56, bring - work, gold);
    wash(.9, bring, .7, forest - speed, blue);
    wash(.96, demo, .69, end - demo, ice);
    wash(1, (demo + end) / 2, .78, (end - demo) * .57, blue);

    // Mix a coarse ordered print into the wash, mostly around the sun and
    // near the horizons. Keep the printed cells quiet in the reading column.
    const pixels = ctx.getImageData(0, 0, w, h), data = pixels.data;
    const boundaries = [hero, saved, work, day, speed, bring, forest, demo, end];
    const header = at("#story"), sun = narrow ? browser + 15 : hero * .19;
    for (let y = 0; y < h; y++) {
      const edge = clamp(1 - Math.min(...boundaries.map((b) => Math.abs(y - b))) / (narrow ? 16 : 38));
      const sky = clamp(1 - Math.abs(y - sun) / (narrow ? 30 : 70));
      for (let x = 0; x < w; x++) {
        const u = x / w, glow = sky * clamp(1 - Math.abs(u - (narrow ? .27 : .73)) * 3);
        const side = narrow ? 0 : clamp((u - .32) * 3) * clamp((y - header) / 24);
        const amount = clamp(.12 + .48 * edge + .32 * side + .58 * glow);
        const threshold = BAYER[(y & 7) * 8 + (x & 7)];
        const i = (y * w + x) * 4;
        for (let k = i; k < i + 3; k++) {
          const print = Math.floor(data[k] / 42 + threshold) * 42;
          data[k] += (print - data[k]) * amount;
        }
        // A lower bound on weighted sRGB also bounds linear luminance
        // (the transfer curve is convex). Leave the artwork side saturated.
        const light = .2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2];
        if (light < 198) {
          const lift = (198 - light) / (255 - light) * (y >= demo ? 1 : 1 - side);
          for (let k = i; k < i + 3; k++) data[k] += (255 - data[k]) * lift;
        }
      }
    }
    ctx.putImageData(pixels, 0, 0);
  };
  const resize = new ResizeObserver(draw);
  for (const node of page.querySelectorAll("header, .beat, .pin, #privacy, #try")) resize.observe(node);
}
