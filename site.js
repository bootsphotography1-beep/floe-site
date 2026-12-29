// The new tab: every place has five pictures of the day, taken in floe.
const view = document.getElementById("view"), set = document.getElementById("set"),
  time = document.getElementById("time"), clock = document.getElementById("clock"),
  DAY = [[345, "dawn", "#f6d9dd"], [750, "day", "#fff8df"], [1050, "golden", "#ffd796"], [1164, "dusk", "#f0a08c"], [1365, "night", "#dfe6f7"]],
  layers = {};
let awake = false;

function picture(place, phase) {
  const layer = (layers[place] ??= view.appendChild(document.createElement("div")));
  let img = layer.querySelector(`[data-phase=${phase}]`);
  if (!img) {
    img = new Image();
    img.dataset.phase = phase;
    img.alt = "";
    img.style.opacity = 0;
    img.sizes = "(max-width: 1344px) 88vw, 1176px";
    img.srcset = [800, 1600].map((w) => `img/${place}-${phase}-${w}.avif ${w}w`).join();
    layer.append(img);
  }
  return img;
}

async function show() {
  const at = +time.value, place = set.place.value;
  let i = DAY.findLastIndex(([minute]) => minute <= at);
  i = Math.min(Math.max(i, 0), DAY.length - 2);
  // The light stays for a while and then changes, so no two suns stand in the sky for long.
  const way = (at - DAY[i][0]) / (DAY[i + 1][0] - DAY[i][0]),
    t = Math.min(1, Math.max(0, (way - 0.3) / 0.4)), mix = t * t * (3 - 2 * t),
    near = DAY[i + (mix > 0.5)];
  const hour = Math.floor(at / 60), words = `${hour % 12 || 12}:${String(at % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
  clock.value = words;
  time.setAttribute("aria-valuetext", words);
  time.style.setProperty("--sun", near[2]);
  view.setAttribute("aria-label", `A new tab in floe: ${set.querySelector(":checked").nextSibling.textContent} at ${words}`);
  if (!awake) return;
  const want = [mix < 1 && [DAY[i][1], 1], mix > 0 && [DAY[i + 1][1], mix < 1 ? mix : 1]].filter(Boolean)
    .map(([phase, much]) => [picture(place, phase), much]);
  await Promise.allSettled(want.map(([img]) => img.decode()));
  if (at !== +time.value || place !== set.place.value) return;
  for (const img of layers[place].children) img.style.opacity = 0;
  want.forEach(([img, much], z) => { img.style.opacity = much; img.style.zIndex = z; });
  for (const [name, layer] of Object.entries(layers)) layer.classList.toggle("on", name === place);
}
const ready = () => { awake = true; for (const [, phase] of DAY) picture(set.place.value, phase); };

const now = new Date();
time.value = Math.min(1365, Math.max(345, now.getHours() * 60 + now.getMinutes()));
set.addEventListener("input", (e) => { if (e.target === time) ready(); show(); });
set.addEventListener("submit", (e) => e.preventDefault());
time.addEventListener("pointerenter", ready, { once: true });
time.addEventListener("focus", ready, { once: true });

// Each part begins when somebody gets there.
function once(node, margin, go) {
  new IntersectionObserver((seen, o) => { if (seen.some((s) => s.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: margin }).observe(node);
}
once(view, "400px", () => { awake = true; show(); });

const bars = document.getElementById("bars"), again = document.getElementById("again");
const play = () => { bars.classList.remove("play"); void bars.offsetWidth; bars.classList.add("play"); };
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  again.hidden = false;
  again.addEventListener("click", play);
  once(bars, "-20% 0px", play);
}
