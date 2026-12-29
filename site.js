const $ = (id) => document.getElementById(id), root = document.documentElement,
  still = matchMedia("(prefers-reduced-motion: reduce)").matches,
  S = "cubic-bezier(.65,0,.35,1)";

// Each part begins when somebody gets there.
function once(node, margin, go) {
  new IntersectionObserver((seen, o) => { if (seen.some((s) => s.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: margin }).observe(node);
}

// The water and everything under it start at the first scroll, or at once on a screen tall enough to show them.
const below = (go) => { let on = false; const start = () => { if (!on) { on = true; go(); } }; addEventListener("scroll", start, { once: true, passive: true }); once($("sea"), "80px", start); };

// The new tab: every place has five pictures of the day, taken in floe.
const view = $("view"), set = $("set"), time = $("time"), clock = $("clock"), stage = $("stage"), look = $("look"), load = $("load"),
  DAY = [[345, "dawn", "#f6d9dd"], [750, "day", "#fff8df"], [1050, "golden", "#ffd796"], [1164, "dusk", "#f0a08c"], [1365, "night", "#dfe6f7"]],
  layers = {};
let awake = false, room = null, shown = null, settled;

// The parts further down come in one at a time in quiet moments, or all at once when somebody goes there.
const later = [...document.querySelectorAll(".later")], hurry = () => { for (const part of later.splice(0)) part.classList.remove("later"); };
if (location.hash) hurry();
for (const kind of ["scroll", "click", "keydown"]) addEventListener(kind, hurry, { once: true, capture: true, passive: true });

// The prints. A picture is first seen when a good part of its frame is.
const prints = () => import("./prints.js").then((m) => { m.default(still); return m; }),
  met = new Promise((go) => new IntersectionObserver((seen, o) => { if (seen.some((s) => s.intersectionRatio > 0.15)) { o.disconnect(); go(); } }, { threshold: [0, 0.16] }).observe(stage));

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
  slide();
  const want = [mix < 1 && [DAY[i][1], 1], mix > 0 && [DAY[i + 1][1], mix < 1 ? mix : 1]].filter(Boolean)
    .map(([phase, much]) => [picture(place, phase), much]);
  await Promise.allSettled(want.map(([img]) => img.decode()));
  if (at !== +time.value || place !== set.place.value) return;
  const first = !shown, other = first || shown.place !== place;
  shown = { place, minute: at, a: want[0][0], b: want.at(-1)[0], mix: want.length > 1 ? want[1][1] : 0 };
  // A new place comes up as a print and then takes its colors. In the 3D scene, the screen does that.
  if (other && !still) {
    const { develop } = await prints(); if (first) await met;
    if (at !== +time.value || place !== set.place.value) return;
    if (first || !document.querySelector("#stage>canvas.on")) {
      stage.classList.remove("wait");
      const turned = develop(view, want.map(([img, much]) => [img, much]), { blank: first }); room?.set(shown);
      settled = turned; if (!(await turned)) return;
    }
  } else if (!still) (await prints()).halt();
  for (const img of layers[place].children) img.style.opacity = 0;
  want.forEach(([img, much], z) => { img.style.opacity = much; img.style.zIndex = z; });
  for (const [name, layer] of Object.entries(layers)) layer.classList.toggle("on", name === place);
  stage.classList.remove("wait");
  room?.set(shown);
}
const ready = () => { awake = true; for (const [, phase] of DAY) picture(set.place.value, phase); };

// The highlight slides to the chosen place.
function slide() {
  const field = set.querySelector("fieldset"), label = set.querySelector(":checked").parentNode, f = field.getBoundingClientRect(), l = label.getBoundingClientRect();
  if (!f.width) return;
  for (const [side, much] of [["--t", l.top - f.top], ["--l", l.left - f.left], ["--r", f.right - l.right], ["--b", f.bottom - l.bottom]]) field.style.setProperty(side, `${Math.max(0, much)}px`);
  set.classList.add("slides");
}

const now = new Date();
time.value = Math.min(1365, Math.max(345, now.getHours() * 60 + now.getMinutes()));
set.addEventListener("input", (e) => { if (e.target === time) ready(); show(); });
set.addEventListener("submit", (e) => e.preventDefault());
time.addEventListener("pointerenter", ready, { once: true });
time.addEventListener("focus", ready, { once: true });
addEventListener("resize", slide);
once(view, "400px", () => { awake = true; stage.classList.add("wait"); show(); prints().then((m) => { m.day($("rail")); $("rail").parentNode.classList.add("on"); }); });

// The desk on the ice. It comes as a separate file, and only when it can be drawn and somebody is near.
let waiting = null;
const step = (n) => { load.querySelectorAll("i").forEach((mark, i) => mark.classList.toggle("on", i < n)); if (waiting) waiting.level = n / 5; };
function closer(yes) {
  look.toggleAttribute("data-in", yes);
  const [a, b] = look.querySelectorAll("b");
  a.ariaHidden = String(yes); b.ariaHidden = String(!yes);
}
async function build() {
  const { sprite } = await sprites();
  // The card is always light, so what is in it is too.
  waiting ??= sprite(load.querySelector("canvas"), "desk", { night: false, cell: 4.6 });
  load.classList.add("on");
  // On a machine that cannot keep up, the picture is enough.
  const done = () => { load.classList.remove("on"); setTimeout(() => waiting.end(), 400); };
  setTimeout(done, 12000);
  try {
    step(1);
    const { default: make } = await import("./room.js");
    step(3);
    while (!shown) await new Promise((r) => setTimeout(r, 60));
    room = await make(stage, shown, { moved: closer, landed: () => burst(stage, 50, 50), lost: () => { room = null; look.classList.remove("on"); } });
    step(5);
    setTimeout(done, 420);
    room.set(shown);
    look.addEventListener("click", () => (room.inside ? room.back() : room.dive()));
    new IntersectionObserver(async (seen, o) => {
      if (!seen.some((s) => s.intersectionRatio > 0.45)) return;
      o.disconnect(); await met; await settled; room.back(); setTimeout(() => look.classList.add("on"), 900);
    }, { threshold: [0, 0.5] }).observe(stage);
  } catch { done(); }
}
// A phone with little memory, a slow line or data saver keeps the picture.
const net = navigator.connection, small = matchMedia("(pointer: coarse)").matches && (navigator.deviceMemory <= 3 || navigator.hardwareConcurrency < 4);
if (!still && !small && !net?.saveData && !/2g|3g/.test(net?.effectiveType) && window.WebGL2RenderingContext) once(stage, "260px", build);

// A few marks fly off where something lands.
function burst(box, x, y) {
  if (still) return;
  const at = box.appendChild(document.createElement("div"));
  at.className = "burst";
  at.style.left = x + "%"; at.style.top = y + "%";
  let last;
  for (let i = 0; i < 9; i++) {
    const turn = `rotate(${i * 40 + 10}deg)`;
    last = at.appendChild(document.createElement("i")).animate(
      [{ transform: `${turn} translateX(6px) scaleX(.4)`, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: `${turn} translateX(${26 + (i % 3) * 9}px) scaleX(1)`, opacity: 0 }],
      { duration: 560, easing: S, fill: "both" });
  }
  last.onfinish = () => at.remove();
}

// The bars and their numbers run in real time.
once($("speed"), "500px", () => $("speed").classList.add("near"));
const bars = $("bars"), again = $("again"), numbers = [...bars.querySelectorAll("dd")].map((dd) => ({ dd, span: dd.lastElementChild, text: dd.lastElementChild.textContent, ms: parseInt(dd.firstElementChild.style.getPropertyValue("--ms")) }));
let run = 0;
function play() {
  const mine = ++run;
  bars.classList.remove("play"); void bars.offsetWidth; bars.classList.add("play");
  again.classList.add("playing");
  const from = performance.now(), left = new Set(numbers);
  requestAnimationFrame(function tick(t) {
    if (mine !== run) return;
    for (const n of left) {
      const ms = Math.max(0, Math.round(t - from)), done = ms >= n.ms;
      n.span.textContent = done ? n.text : n.text.replace(n.ms, ms);
      if (done) { left.delete(n); if (n.dd.previousElementSibling.className) burst(n.dd, (n.dd.firstElementChild.offsetWidth / n.dd.offsetWidth) * 100, 50); }
    }
    if (left.size) requestAnimationFrame(tick); else again.classList.remove("playing");
  });
}

// The pointer tilts the window a little, and lifts the two pages.
const follow = (box, node, frame) => {
  let x = 0, y = 0, tx = 0, ty = 0, going = 0;
  const go = () => {
    x += (tx - x) * 0.09; y += (ty - y) * 0.09;
    node.style.setProperty("--x", x.toFixed(3)); node.style.setProperty("--y", y.toFixed(3));
    going = Math.abs(tx - x) + Math.abs(ty - y) > 0.004 ? requestAnimationFrame(go) : 0;
  };
  box.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    frame?.classList.add("tilts");
    const r = box.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width) * 2 - 1; ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    going ||= requestAnimationFrame(go);
  });
  box.addEventListener("pointerleave", () => { tx = ty = 0; going ||= requestAnimationFrame(go); });
};

function pages() {
  const desk = document.querySelector(".desk"), shot = desk.firstElementChild, art = shot.firstElementChild;
  for (const side of "ab") {
    const slot = shot.appendChild(document.createElement("div")), sheet = desk.appendChild(document.createElement("div"));
    slot.className = `slot ${side}`; sheet.className = `sheet ${side}`;
    slot.setAttribute("aria-hidden", "true"); sheet.setAttribute("aria-hidden", "true");
    const copy = sheet.appendChild(art.cloneNode(true)); copy.lastElementChild.alt = "";
  }
  desk.classList.add("apart");
  let landed = false, down;
  once(desk, "-28% 0px", async () => {
    await Promise.allSettled([...desk.querySelectorAll("img")].map((i) => i.decode()));
    desk.classList.add("land"); void desk.offsetWidth; desk.classList.remove("apart");
    setTimeout(() => { burst(desk, 59.7, 50); }, 1050);
    setTimeout(() => { desk.classList.remove("land"); landed = true; }, 1300);
  });
  desk.addEventListener("pointermove", (e) => { if (landed && e.pointerType === "mouse") desk.classList.add("lift"); });
  desk.addEventListener("pointerleave", () => desk.classList.remove("lift"));
  desk.addEventListener("click", () => { if (!landed) return; clearTimeout(down); desk.classList.add("lift"); down = setTimeout(() => { if (!desk.matches(":hover") || matchMedia("(hover: none)").matches) desk.classList.remove("lift"); }, 900); });
  follow(desk, desk);
}

// What is drawn with characters comes once the water is there. Until then the graphics card is busy, and everything would wait for it.
let drawn, afloat;
const sprites = () => (drawn ??= import("./sprites.js").then((m) => { afloat = m.default(still, below); return m; }));
const calm = window.requestIdleCallback ?? ((go) => setTimeout(go, 60)), start = async () => {
  await Promise.allSettled(document.querySelector(".water").getAnimations().map((a) => a.finished));
  await new Promise((go) => calm(go)); await sprites(); await afloat;
  if (!still) document.querySelector(".perch").animate([{ transform: "translateY(72%)" }, { transform: "none" }], { duration: 1700, easing: S });
  const { print } = await prints(), [sun, ...rest] = document.querySelectorAll(".print");
  print(sun);
  below(() => { for (const canvas of rest) once(canvas, "500px", () => print(canvas)); });
  // Now there is time for what is further down.
  const next = () => { later.shift()?.classList.remove("later"); if (later.length) calm(next); }; calm(next);
};
if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true });
async function flow(part) {
  const { ribbon } = await sprites(), canvas = document.createElement("canvas");
  canvas.className = "ribbon"; canvas.setAttribute("aria-hidden", "true"); part.append(canvas); ribbon(canvas);
}

if (!still) {
  again.hidden = false;
  again.addEventListener("click", play);
  once(bars, "-20% 0px", play);
  once(document.querySelector(".desk"), "560px", pages);
  follow(document.querySelector(".hero"), document.querySelector(".tilt"), document.querySelector(".floe"));

  // What is below the first view floats up when it is reached, one after another.
  const soft = document.querySelectorAll("section:not(.hero) :is(.intro>*,.first>*,.cells>div:not(.show,.first,.still)>*,.still>*,.day,.note,.again),footer>div,footer>p"),
    lines = document.querySelectorAll("section:not(.hero),footer"), strips = document.querySelectorAll(".strip");
  const up = new IntersectionObserver((seen) => {
    let i = 0;
    for (const { target: node, isIntersecting: here, boundingClientRect: r } of seen) {
      const hides = node.matches(".strip") ? "wait" : node.matches("section,footer") ? "rule" : "rise";
      if (!here) { if (r.top > 0 && !node.seen) node.classList.add(hides); continue; }
      up.unobserve(node); node.seen = true;
      if (!node.classList.contains(hides)) continue;
      if (hides === "rule") { node.classList.add("ruled"); flow(node); }
      if (hides === "rise") {
        node.classList.add("risen"); node.style.transitionDelay = `${Math.min(i++, 9) * 55}ms`;
        node.addEventListener("transitionend", () => { node.classList.remove("risen"); node.style.transitionDelay = ""; }, { once: true });
      }
      node.classList.remove(hides);
    }
  }, { rootMargin: "0px 0px -7% 0px" });
  below(() => { for (const node of [...soft, ...lines, ...strips]) up.observe(node); });
}

below(() => import("./marks.js").then((m) => m.default(still)));
