import { browser, player, lightAt, SITES } from "./browser.js";
import { CELL } from "./pattern.js";
import { morning } from "./morning.js";
import { outline, sunrise } from "./art.js";
import { BAYER, clock as ticks, phone } from "./clock.js";

const $ = (id) => document.getElementById(id), root = document.documentElement,
  still = matchMedia("(prefers-reduced-motion: reduce)").matches, wide = matchMedia("(min-width: 1000px)"),
  S = "cubic-bezier(.65,0,.35,1)";

morning($("page"));

if (/Windows/.test(navigator.userAgentData?.platform ?? navigator.userAgent)) root.classList.add("on-windows");

// Each part begins when somebody gets there.
function once(node, margin, go) {
  new IntersectionObserver((seen, o) => { if (seen.some((s) => s.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: margin }).observe(node);
}
// What is not in the first view starts at the first scroll, or at once on a screen tall enough to show it.

// The page begins as a picture. While it stands there the page waits under it, held in place for as long as there is room.
const room = () => $("room").offsetHeight,
  // Where something is once the page has been let go.
  travel = (node, behavior) => scrollTo({ top: node.getBoundingClientRect().top - $("page").getBoundingClientRect().top + room(), behavior });
// The picture itself is drawn by dawn.js. This tells it how far somebody has come, and keeps still what is behind it.
// It gives back the moment the picture stands, or somebody goes on without it.
function dawn(box, loaded) {
  const canvas = box.firstElementChild, file = new URL("dawn.js", import.meta.url), far = window.Worker && canvas.transferControlToOffscreen?.(), worker = far && new Worker(file, { type: "module" });
  return new Promise((go) => {
    let was = -1, asked = 0, late, over = false;
    const hear = (what) => { if (what === "on") { clearTimeout(late); late = null; box.dataset.on = ""; } else go(); },
      here = worker ? null : import(file).then((m) => m.here(hear)), send = (what, own) => (worker ? worker.postMessage(what, own) : here.then((to) => to(what)));
    const look = () => {
      asked = 0; if (over) return;
      const p = Math.min(1, Math.max(0, scrollY / room())) || 0; if (p === was) return; was = p;
      const past = p >= 1; box.style.visibility = past ? "hidden" : ""; box.style.pointerEvents = p > 0.4 ? "none" : "";
      ticks.hold(p === 0); if (p) { root.classList.add("begun"); go(); }
      send({ gone: p, off: past || document.hidden });
    }, ask = () => { asked ||= requestAnimationFrame(look); },
    // Without the picture there is only the page. A page that nobody sees yet has all the time it needs.
    fail = () => { over = true; clearTimeout(late); root.classList.remove("splash"); worker?.terminate(); ticks.hold(false); go(); }, wait = () => { clearTimeout(late); if (!document.hidden) late = setTimeout(fail, 4300); };
    late = 1; wait();
    if (worker) { worker.onerror = fail; worker.onmessage = ({ data }) => hear(data); } else here.catch(fail);
    send({ canvas: far ?? canvas, paths: outline(), still, small: phone }, far && [far]);
    loaded.then(() => send({ loaded: true }));
    addEventListener("scroll", ask, { passive: true });
    document.addEventListener("visibilitychange", () => { if (over) return; send({ off: document.hidden || was >= 1 }); if (late) wait(); });
    new ResizeObserver(() => {
      const w = box.clientWidth, h = box.clientHeight, cell = CELL, C = Math.ceil(w / cell), H = Math.ceil(h / cell); if (!w) return;
      canvas.style.width = `${C * cell}px`; canvas.style.height = `${H * cell}px`;
      send({ size: { C, H, cell } }); was = -1; ask();
    }).observe(box);
    look();
  });
}
let opened = Promise.resolve();
if (root.classList.contains("splash")) {
  const loaded = Promise.all([document.fonts.ready, new Promise((go) => (document.readyState === "complete" ? go() : addEventListener("load", go, { once: true })))]);
  opened = dawn($("dawn"), loaded);
  // A click goes on, and so does the keyboard: nothing under the picture has the focus without being seen.
  $("dawn").addEventListener("click", () => scrollTo({ top: room(), behavior: still ? "auto" : "smooth" }));
  $("page").addEventListener("focusin", () => { if (scrollY < room()) scrollTo({ top: room(), behavior: "instant" }); });
  document.addEventListener("click", (e) => {
    const to = e.target.closest('a[href^="#"]')?.hash.slice(1), node = to && $(to); if (!node) return;
    e.preventDefault(); history.pushState(null, "", `#${to}`); travel(node, still || e.detail === 0 ? "instant" : "smooth");
    node.tabIndex = -1; node.focus({ preventScroll: true });
  });
}

// What is not in the first view starts at the first scroll, or once the picture stands on a screen tall enough to show it.
const below = (go) => { let on = false; const start = () => { if (!on) { on = true; go(); } }; addEventListener("scroll", start, { once: true, passive: true }); opened.then(() => once($("sea"), "80px", start)); };

// The parts further down come in one at a time in quiet moments, or all at once when somebody goes there.
const later = [...document.querySelectorAll(".later")], hurry = () => { for (const part of later.splice(0)) part.classList.remove("later"); };
if (location.hash) hurry();
for (const kind of ["scroll", "click", "keydown"]) addEventListener(kind, hurry, { once: true, capture: true, passive: true });

const prints = () => import("./prints.js").then((m) => { m.default(still); return m; });

/* ---------- the story ---------- */
// The window beside the text plays the scene of the part that is being read.
const lead = browser($("lead").firstElementChild, player.first, { prints }), play = player(lead, "start"), beats = [...document.querySelectorAll(".beat")];
function tell() {
  const float = $("float"), story = $("story"), vault = $("privacy");
  story.classList.add("told");
  const reader = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) if (isIntersecting) {
      for (const beat of beats) beat.classList.toggle("here", beat === target);
      if (!wide.matches) continue;
      play(target.dataset.scene);
      float.classList.toggle("late", ["boxes", "quick"].includes(target.dataset.scene));
      lead.ready(next(target));
    }
  }, { rootMargin: "-56% 0px -44%" });
  for (const beat of beats) reader.observe(beat);
  // It makes room when the lock comes, and is back when somebody goes back.
  new IntersectionObserver((seen) => { const s = seen.at(-1); story.classList.toggle("away", wide.matches && (s.isIntersecting || s.boundingClientRect.top < 0)); }, { rootMargin: "0px 0px -30%" }).observe(vault);
  // On a narrow page every part has its own window, in the room that was kept for it.
  const small = new Map(), start = () => {
    if (wide.matches) return;
    for (const beat of beats) {
      const frame = beat.querySelector(".frame"); if (!frame || small.has(beat)) continue;
      small.set(beat, true);
      const box = frame.appendChild(document.createElement("div")); box.className = "window"; box.ariaHidden = "true";
      once(frame, "500px", () => { const it = browser(box, player.start(beat.dataset.scene)); once(frame, "-24% 0px", () => player(it)(beat.dataset.scene)); });
    }
    play("start");
  };
  start(); wide.addEventListener("change", start);
}
const next = (beat) => player.pictures(beats[beats.indexOf(beat) + 1]?.dataset.scene);
tell();

// Beside the text, one small floe for every part: read ones are full of ink, the next ones are thin, and this one fills.
{
  const box = $("tide"), canvas = box.firstElementChild, c = canvas.getContext("2d", { willReadFrequently: true }), parts = beats.slice(1), W = 5, H = 11, GAP = 4, dark = matchMedia("(prefers-color-scheme: dark)");
  canvas.width = W; canvas.height = parts.length * (H + GAP) - GAP;
  let was = "", asked = 0;
  const draw = () => {
    asked = 0;
    const line = innerHeight * 0.56, now = parts.map((part) => { const r = part.getBoundingClientRect(); return Math.round(Math.min(1, Math.max(0, (line - r.top) / r.height)) * 24) / 24; }), key = now.join() + dark.matches;
    box.classList.toggle("on", now[0] > 0);
    if (key === was || !now[0]) return; was = key;
    c.clearRect(0, 0, W, canvas.height); c.fillStyle = getComputedStyle(box).getPropertyValue("color");
    now.forEach((much, i) => {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if ((y === 0 || y === H - 1) && (x === 0 || x === W - 1)) continue;
        const full = Math.min(1, Math.max(0, much * 1.5 - (y / H) * 0.5)), k = BAYER[((y + i * 3) & 7) * 8 + (x & 7)];
        if (0.2 + full * 0.85 > k) c.fillRect(x, i * (H + GAP) + y, 1, 1);
      }
    });
  }, ask = () => { asked ||= requestAnimationFrame(draw); };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); dark.addEventListener("change", ask); ask();
}

/* ---------- the one to try ---------- */
const set = $("set"), time = $("time"), clock = $("clock"), flip = $("flip"), pinit = $("pinit"), saveit = $("saveit");
let demo = null, count = 0, gone = null, hide;
const tab = (site, where = "tab", more) => ({ id: `${site}-${count++}`, site, where, past: [], next: [], ...more });
const my = { place: "sakura", dark: matchMedia("(prefers-color-scheme: dark)").matches, tabs: [tab("trains", "pin"), tab("birds", "pin"), tab("maps", "saved", { asleep: true }), tab("ice"), tab("tide"), tab("new")] };
my.active = my.tabs.at(-1).id;
const now = new Date();
time.value = Math.min(1365, Math.max(345, now.getHours() * 60 + now.getMinutes()));
const active = () => my.tabs.find((t) => t.id === my.active);

function show(calm) {
  const at = +time.value, hour = Math.floor(at / 60), words = `${hour % 12 || 12}:${String(at % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`, { light, sun } = lightAt(at);
  clock.value = words; time.setAttribute("aria-valuetext", words); time.style.setProperty("--sun", sun);
  my.place = set.place.value; my.light = light; flip.setAttribute("aria-pressed", my.dark);
  const it = active();
  pinit.disabled = saveit.disabled = !it || it.site === "new" || it.site === "found";
  pinit.textContent = it?.where === "pin" ? "Unpin tab" : "Pin tab";
  saveit.textContent = it?.where === "saved" ? "Remove from Saved" : "Move to Saved";
  if (!demo) return;
  demo.set(my, { calm });
  demo.fl.querySelector("[data-do=back]").disabled = !it?.past.length;
  demo.fl.querySelector("[data-do=forward]").disabled = !it?.next.length;
}
const open = (id) => { my.active = id; const it = active(); if (it) it.asleep = false; };
// Closing a kept tab only lets its page go. Any other one leaves the list.
function close(id) {
  const it = my.tabs.find((t) => t.id === id), i = my.tabs.indexOf(it);
  if (it.where === "tab") my.tabs.splice(i, 1); else it.asleep = true;
  if (my.active === id) { const near = [...my.tabs.slice(i), ...my.tabs.slice(0, i).reverse()].find((t) => !t.asleep); my.active = near?.id ?? null; }
}
function drop(id) {
  const i = my.tabs.findIndex((t) => t.id === id), it = my.tabs[i];
  gone = { it, i, was: my.active }; my.tabs.splice(i, 1);
  if (my.active === id) my.active = my.tabs.find((t) => !t.asleep)?.id ?? null;
  const toast = demo.fl.querySelector(".toast"); toast.firstElementChild.textContent = `Removed ${SITES[it.site].name}`; toast.classList.add("on");
  clearTimeout(hide); hide = setTimeout(() => toast.classList.remove("on"), 6000);
}
function visit(site, q) {
  let it = active();
  if (!it) { it = tab("new"); my.tabs.push(it); my.active = it.id; }
  if (it.site === site && it.q === q) return;
  it.past.push([it.site, it.q]); it.next = []; [it.site, it.q] = [site, q]; it.name = site === "found" ? q : undefined;
}
function step(from, to) {
  const it = active(), was = it?.[from].pop(); if (!was) return;
  it[to].push([it.site, it.q]); [it.site, it.q] = was; it.name = it.site === "found" ? it.q : undefined;
}
const found = (text) => { const q = text.trim().toLowerCase(); return q ? Object.entries(SITES).filter(([id, s]) => !["new", "rota", "orders"].includes(id) && s.url && (s.name.toLowerCase().includes(q) || s.url.includes(q.replace(/^https?:\/\//, "")))).slice(0, 4) : []; };

function begin() {
  if (demo) return;
  const box = $("demo").firstElementChild;
  show(true);
  demo = browser(box, my, { live: true, prints, sizes: "(max-width: 700px) 92vw, 1200px" });
  const { fl, url, list } = demo, toast = fl.appendChild(document.createElement("div")), tips = document.createElement("div");
  toast.className = "toast"; toast.setAttribute("role", "status"); toast.innerHTML = '<span></span><button type="button" data-do="undo">Undo</button>';
  tips.className = "sugg";
  const fold = () => tips.remove(), offer = () => {
    const hits = document.activeElement === url && url.value !== (SITES[active()?.site]?.url ?? "") ? found(url.value) : [];
    if (!hits.length) return fold();
    tips.innerHTML = hits.map(([id, s]) => `<button type="button" data-visit="${id}">${s.name}<small>${s.url}</small></button>`).join("");
    fl.append(tips);
  };
  fl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const row = b.closest(".it"), id = row?.dataset.id, does = b.dataset.do, calm = e.detail === 0;
    if (b.dataset.visit) { visit(b.dataset.visit); fold(); url.blur(); }
    else if (does === "back") step("past", "next"); else if (does === "forward") step("next", "past");
    else if (does === "reload") { if (!still) demo.panes.lastElementChild?.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 260, easing: S }); }
    else if (does === "undo") { if (gone) { my.tabs.splice(gone.i, 0, gone.it); my.active = gone.was; gone = null; } toast.classList.remove("on"); }
    else if (does === "close") close(id); else if (does === "drop") drop(id);
    else if (id === "new") { const it = tab("new"); my.tabs.push(it); open(it.id); }
    else if (id) open(id); else return;
    show(calm);
    if (id === "new") { list.scrollTop = list.scrollHeight; if (matchMedia("(pointer: fine)").matches) url.focus({ preventScroll: true }); }
    // Focus stays in the list when the row it was on is gone.
    else if (calm && !b.isConnected) list.querySelector(".on .go, .new .go")?.focus({ preventScroll: true });
  });
  url.addEventListener("focus", () => url.select());
  url.addEventListener("input", offer);
  url.addEventListener("blur", () => setTimeout(() => { if (!fl.contains(document.activeElement) || !tips.contains(document.activeElement)) { fold(); show(true); } }, 160));
  fl.addEventListener("keydown", (e) => {
    const all = [...tips.querySelectorAll("button")], i = all.indexOf(document.activeElement);
    if (e.target === url && e.key === "Enter") {
      const text = url.value.trim(); if (!text) return;
      const [hit] = found(text).filter(([, s]) => s.name.toLowerCase().startsWith(text.toLowerCase()) || s.url.startsWith(text.toLowerCase().replace(/^https?:\/\//, "")));
      hit ? visit(hit[0]) : visit("found", text.slice(0, 60)); fold(); url.blur(); show(true);
    } else if (e.key === "Escape" && (e.target === url || i >= 0)) { fold(); show(true); url.blur(); }
    else if (/^Arrow(Up|Down)$/.test(e.key) && (e.target === url || i >= 0) && all.length) { e.preventDefault(); const j = i + (e.key === "ArrowDown" ? 1 : -1); j < 0 ? url.focus() : all[Math.min(j, all.length - 1)].focus(); }
  });
  show(true);
  prints().then((m) => { m.day($("rail")); $("rail").parentNode.classList.add("on"); });
}
// The highlight slides to the chosen place.
function slide() {
  const field = set.querySelector("fieldset"), label = set.querySelector(":checked").parentNode, f = field.getBoundingClientRect(), l = label.getBoundingClientRect();
  if (!f.width) return;
  for (const [side, much] of [["--t", l.bottom - f.top - 2], ["--l", l.left - f.left + 13], ["--r", f.right - l.right + 13], ["--b", f.bottom - l.bottom]]) field.style.setProperty(side, `${Math.max(0, much)}px`);
  set.classList.add("slides");
}
// What is done with the keyboard is done at once.
let keys = false;
for (const kind of ["keydown", "pointerdown"]) set.addEventListener(kind, () => { keys = kind === "keydown"; set.classList.toggle("keys", keys); }, true);
set.addEventListener("input", () => { slide(); show(keys); });
set.addEventListener("submit", (e) => e.preventDefault());
addEventListener("resize", slide);
const ahead = () => demo?.ready(["dawn", "day", "golden", "dusk", "night"].map((h) => `${my.place}-${h}`));
for (const kind of ["pointerenter", "focus"]) time.addEventListener(kind, ahead, { once: true });
flip.addEventListener("click", (e) => { my.dark = !my.dark; show(e.detail === 0); });
pinit.addEventListener("click", (e) => { const it = active(); it.where = it.where === "pin" ? "tab" : "pin"; show(e.detail === 0); });
saveit.addEventListener("click", (e) => { const it = active(); it.where = it.where === "saved" ? "tab" : "saved"; show(e.detail === 0); });
show(true);
once($("try"), "700px", () => { begin(); slide(); });

/* ---------- what moves with the page ---------- */
// A few marks fly off where something lands.
function burst(box, x, y) {
  const at = box.appendChild(document.createElement("div"));
  at.className = "burst"; at.style.left = x + "%"; at.style.top = y + "%";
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
function race() {
  const bars = $("bars"), left = new Set([...bars.querySelectorAll("dd")].map((dd) => ({ dd, span: dd.lastElementChild, text: dd.lastElementChild.textContent, ms: parseInt(dd.firstElementChild.style.getPropertyValue("--ms")) })));
  bars.classList.add("play");
  const from = performance.now();
  requestAnimationFrame(function tick(t) {
    for (const n of left) {
      const ms = Math.max(0, Math.round(t - from)), done = ms >= n.ms;
      n.span.textContent = done ? n.text : n.text.replace(n.ms, ms);
      if (done) { left.delete(n); if (n.dd.previousElementSibling.className) burst(n.dd, (n.dd.firstElementChild.offsetWidth / n.dd.offsetWidth) * 100, 50); }
    }
    if (left.size) requestAnimationFrame(tick);
  });
}

// What is drawn with characters comes once the water is there. Until then the graphics card is busy, and everything would wait for it.
let drawn, afloat;
const sprites = () => (drawn ??= import("./sprites.js").then((m) => { afloat = m.default(still, below); return m; })),
  // A quiet moment, but a busy computer does not get to put it off for long.
  calm = window.requestIdleCallback ? (go) => requestIdleCallback(go, { timeout: 400 }) : (go) => setTimeout(go, 60), start = async () => {
    await opened; await Promise.allSettled(document.querySelector(".water").getAnimations().map((a) => a.finished));
    await new Promise((go) => calm(go)); await sprites(); await afloat;
    if (!still) document.querySelector(".perch").animate([{ transform: "translateY(-28%)", opacity: 0 }, { transform: "translateY(-100%)", opacity: 1 }], { duration: 1400, easing: S });
    const { print } = await prints(), [sun, ...rest] = document.querySelectorAll(".print");
    print(sun);
    below(() => { for (const canvas of rest) once(canvas, "500px", () => print(canvas)); });
    // Now there is time for round corners, and for what is further down.
    root.classList.add("calm");
    if (wide.matches) lead.ready(next(beats[0]));
    const on = () => { later.shift()?.classList.remove("later"); if (later.length) calm(on); }; calm(on);
  };
if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true });
async function flow(part) {
  const { ribbon } = await sprites(), canvas = document.createElement("canvas");
  canvas.className = "ribbon"; canvas.setAttribute("aria-hidden", "true"); part.append(canvas); ribbon(canvas);
}

if (!still) {
  once($("bars"), "-20% 0px", race);
  // The stage is a card until the lock is close enough to read.
  const vault = $("privacy");
  new IntersectionObserver((seen, o) => {
    const { isIntersecting: here, boundingClientRect: r } = seen.at(-1);
    if (here || r.top < 0) { vault.classList.remove("shut"); o.disconnect(); } else vault.classList.add("shut");
  }, { rootMargin: "0px 0px -26%" }).observe(vault);
  // What is below the first view comes up when it is reached, one after another.
  const soft = document.querySelectorAll(".vault .top>div>*,.vault .three>*,.vault .links,.intro>*,.day"), lines = [$("try")],
    up = new IntersectionObserver((seen) => {
      let i = 0;
      for (const { target: node, isIntersecting: here, boundingClientRect: r } of seen) {
        const line = node === lines[0];
        if (!here) { if (r.top > 0 && !node.seen && !line) node.classList.add("rise"); continue; }
        up.unobserve(node); node.seen = true;
        if (line) { flow(node); continue; }
        if (!node.classList.contains("rise")) continue;
        node.classList.add("risen"); node.style.transitionDelay = `${Math.min(i++, 6) * 50}ms`;
        node.addEventListener("transitionend", () => { node.classList.remove("risen"); node.style.transitionDelay = ""; }, { once: true });
        node.classList.remove("rise");
      }
    }, { rootMargin: "0px 0px -7% 0px" });
  below(() => { for (const node of [...soft, ...lines]) up.observe(node); });
}

// The last picture is painted before anybody gets there, and drifts only while it is seen.
once($("art"), "1200px", () => sunrise($("art")));
new IntersectionObserver((s) => $("art").classList.toggle("on", s.at(-1).isIntersecting)).observe($("art"));

below(() => import("./marks.js").then((m) => m.default(still)));
