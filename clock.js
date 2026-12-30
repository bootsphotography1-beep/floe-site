export { BAYER, ease } from "./pattern.js";

// A phone gets fewer characters and fewer pictures a second.
export const phone = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 600;

// One clock for everything on the page that moves. Only what can be seen is on it, and each thing says how often it needs a turn.
const live = new Set();
let frame = 0, held = false;
function tick(now) {
  frame = 0;
  for (const it of live) {
    if (held) { it.last = now; continue; }
    const gone = now - it.last;
    if (gone < it.every - 2) continue;
    const step = Math.min(0.25, gone / 1000); it.last = now; it.t += step; it.draw(it.t, step);
  }
  wake();
}
const wake = () => { if (!frame && live.size && !document.hidden) frame = requestAnimationFrame(tick); };
document.addEventListener("visibilitychange", () => { const now = performance.now(); for (const it of live) it.last = now; wake(); });
export const clock = {
  start(it) { if (!live.has(it)) { it.last = performance.now() - it.every; live.add(it); } wake(); },
  stop(it) { live.delete(it); },
  // Nothing moves behind the picture that covers it.
  hold(on) { held = on; },
};
