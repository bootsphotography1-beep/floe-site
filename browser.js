// floe in small: the window that floats beside the text, and the one to try.
// Rows, wording and geometry follow the app. The sites are made up, and nothing here asks the network for a page.
import { ICONS, MARKS } from "./icons.js";

const S = "cubic-bezier(.65,0,.35,1)", still = matchMedia("(prefers-reduced-motion: reduce)").matches,
  icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`,
  safe = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`),
  u = (n) => `calc(var(--u)*${n})`;

/* ---------- the made-up web ---------- */
const lines = (rows) => `<ul>${rows.map((r) => `<li>${r.map((c) => `<span>${c}</span>`).join("")}</li>`).join("")}</ul>`;
export const SITES = {
  new: { name: "New tab", url: "" },
  ice: { name: "Sea ice atlas", url: "seaice.example", tone: "indigo", page: "<h4>Sea ice atlas</h4><p>Drift ice reaches the northern coast in late January and stays until the end of March. On clear mornings it can be seen from the hills above the harbor.</p><h5>How it moves</h5><p>Wind and current push the floes south, about ten to twenty kilometers a day. They turn, meet and break apart along the way.</p><h5>Reading the charts</h5><p>Darker water is open. The palest areas are closed ice.</p>" },
  tide: { name: "Tide tables", url: "tides.example", tone: "teal", page: `<h4>Tide tables</h4><p>Harbor mouth, this week.</p>${lines([["<b>Day</b>", "<b>High</b>", "<b>Low</b>"], ["Monday", "4:12", "10:31"], ["Tuesday", "4:58", "11:09"], ["Wednesday", "5:41", "11:47"], ["Thursday", "6:22", "12:26"], ["Friday", "7:03", "1:05"], ["Saturday", "7:46", "1:47"]])}` },
  trains: { name: "Night trains", url: "nighttrains.example", tone: "plum", page: `<h4>Night trains</h4><p>Leaving this evening from the main station.</p>${lines([["21:04", "Harbor line", "Platform 2"], ["21:40", "Lakes and forest", "Platform 5"], ["22:15", "Northern coast", "Platform 1"], ["23:30", "Mountain pass", "Platform 4"]])}<p>Beds can be booked until an hour before.</p>` },
  tea: { name: "Tea notebook", url: "teanotes.example", tone: "moss", page: "<h4>Tea notebook</h4><p>Sencha, first harvest. Water at seventy degrees, one minute, and a little less for the second cup.</p><h5>This week</h5><p>The roasted one from the hill farm tastes of chestnuts. Keep the lid off while it steeps.</p><h5>To try next</h5><p>The first pot from the new clay teapot. Rinse it twice, and leave the leaves in for the third cup.</p><h5>Water</h5><p>From the spring behind the shrine if there is time. Otherwise let the tap run for a while.</p>" },
  maps: { name: "Paper maps", url: "papermaps.example", tone: "rust", page: "<h4>Paper maps</h4><p>Sheet 14 shows the coast road before the bridge was built. The ferry still runs on Sundays.</p><h5>Folding</h5><p>Long side first, then in thirds. The legend stays on the outside.</p><h5>Marked in pencil</h5><p>The tea house at the second bend, and a path that is not on sheet 15.</p>" },
  birds: { name: "Winter birds", url: "winterbirds.example", tone: "amber", page: `<h4>Winter birds</h4><p>Seen from the pier this month.</p>${lines([["Steller’s sea eagle", "2"], ["Harlequin duck", "14"], ["Slaty-backed gull", "31"], ["Red-crowned crane", "3"]])}` },
  rota: { name: "Rota", url: "rota.example", tone: "sky", page: `<h4>Rota</h4><p>Who opens the shop this week.</p>${lines([["Monday", "Aki", "8:00"], ["Tuesday", "Noor", "8:00"], ["Wednesday", "Aki", "9:30"], ["Thursday", "Sam", "8:00"], ["Friday", "Noor", "8:00"], ["Saturday", "Sam", "10:00"]])}<p>Swap a day by writing your name next to it.</p>` },
  orders: { name: "Orders", url: "orders.example", tone: "rose", page: `<h4>Orders</h4>${lines([["Paper, 120 g", "40"], ["Indigo ink", "6"], ["Twine", "12"]])}` },
};
// Two pages of the settings.
const TICK = '<i class="tick"><svg viewBox="0 0 16 16"><path d="m4 8.4 2.7 2.7L12 5.4"/></svg></i>', VIEWS = {
  import: `<h4>Import from another browser</h4><ul><li><span>Bookmarks as pinned sites</span>${TICK}</li><li><span>Browsing history</span>${TICK}</li></ul><b class="press">Import selected</b>`,
  guard: '<h4>Ads and trackers stop here</h4><p>The list comes with floe and is checked on your device.</p><ul><li><span>Ad &amp; tracker blocker</span><i class="switch"></i></li></ul>',
};
const BOX = { personal: ["Personal", "indigo"], work: ["Work", "rust"] };
const glyph = (tab, place) => tab.site === "new" ? `<i class="ic mark">${MARKS[place]}</i>`
  : `<i class="ic" style="--c:var(--box-${SITES[tab.site]?.tone ?? "sky"})"><svg viewBox="0 0 16 16"><path d="M3.5 9.2c1.5-2.6 3-2.6 4.5-.9s3 1.7 4.5-.9"/></svg></i>`;
export const nameOf = (tab) => tab.name ?? SITES[tab.site].name;

/* ---------- where everything stands ---------- */
// The list of the sidebar, from top to bottom, in the order of the app.
function places(state, tall) {
  const out = [], row = tall ? 4.2 : 3.6, by = (where) => state.tabs.filter((t) => t.where === where);
  let y = 0;
  const add = (id, kind, h, more) => { out.push({ id, kind, y, ...more }); y += h; };
  const [name, tone] = BOX[state.box ?? "personal"], pins = by("pin"), saved = by("saved");
  add("who", "who", 2.7, { text: name, tone });
  if (pins.length) {
    add("pinned", "head", 2.3, { text: "Pinned", n: pins.length });
    pins.forEach((tab, i) => out.push({ id: tab.id, kind: "tile", tab, col: i % 3, y: y + Math.floor(i / 3) * row }));
    y += Math.ceil(pins.length / 3) * row + 0.3;
  }
  if (saved.length) {
    add("saved", "head", 2.3, { text: "Saved" });
    for (const tab of saved) add(tab.id, "row", row, { tab });
    y += 0.35; add("part", "part", 0.75);
  }
  add("new", "new", row, { text: "New tab" });
  for (const folder of state.folders ?? []) {
    add(folder.id, "folder", row, { text: folder.name });
    for (const tab of state.tabs.filter((t) => t.where === folder.id)) add(tab.id, "row", row, { tab, deep: true });
  }
  const loose = by("tab"), pair = state.split;
  if (pair) { out.push({ id: "group", kind: "group", y: y - 0.05, h: row * 2 }); for (const id of pair) add(id, "row", row, { tab: state.tabs.find((t) => t.id === id), inner: true }); y += 0.4; }
  for (const tab of loose) if (!pair?.includes(tab.id)) add(tab.id, "row", row, { tab });
  return { out, high: y };
}

/* ---------- the window ---------- */
const PACE = { story: { move: 620, come: 480, go: 240 }, live: { move: 260, come: 200, go: 120 } };

export function browser(host, first, { live = false, prints, sizes = "(max-width: 999px) 92vw, 800px" } = {}) {
  const pace = live ? PACE.live : PACE.story, tag = live ? "button" : "div", press = live ? ' type="button"' : "";
  if (!host.querySelector(".fl")) host.innerHTML = `<div class="fl${live ? " live" : ""}"><div class="sky"></div><div class="tint"></div>
<div class="bar">${["arrow-left", "arrow-right", "refresh-cw"].map((n, i) => `<${tag} class="tool"${press}${live ? ` data-do="${["back", "forward", "reload"][i]}" aria-label="${["Back", "Forward", "Reload"][i]}"` : ""}>${icon(n)}</${tag}>`).join("")}<span class="ends">${["minus", "square", "x"].map(icon).join("")}</span></div>
<div class="field">${icon("search")}${live ? '<input type="text" class="url" aria-label="Address field" placeholder="Search or enter address" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">' : '<span class="url"></span>'}${icon("shield-check")}</div>
<div class="list"></div><div class="foot">${icon("settings-2")}${icon("download")}${icon("columns-2")}</div><div class="panes"></div><div class="over"></div></div>`;
  const fl = host.querySelector(".fl"), [sky, list, panes, over, url] = [".sky", ".list", ".panes", ".over", ".url"].map((s) => fl.querySelector(s)),
    items = new Map([...list.children].map((n) => [n.dataset.id, n])), pictures = new Map([...sky.children].map((n) => [n.dataset.name, n]));
  let state = null, turn = 0, seenSky = sky.dataset.now ?? "", seenPage = panes.dataset.now ?? "", seenOver = "";

  function fade(node, from, to, ms, then, delay = 0) {
    const a = node.animate([from, to], { duration: ms, delay, easing: S, fill: delay ? "backwards" : "none" });
    if (then) a.finished.then(then, () => {});
    return a;
  }

  /* The sidebar. A tab that stays keeps its element and moves; the others fade. */
  function shelf(calm) {
    const { out, high } = places(state, live && matchMedia("(pointer: coarse)").matches), keep = new Set(), quick = calm || still;
    list.style.setProperty("--high", high);
    // Where everything is now, also halfway through a move. Read all of it before anything is written.
    const at = (node) => { const m = new DOMMatrixReadOnly(getComputedStyle(node).transform); return [node.offsetLeft + m.m41, node.offsetTop + m.m42]; },
      moves = !quick && state.ready, was = new Map(moves ? [...items].map(([id, node]) => [id, at(node)]) : []);
    let before = null;
    for (const it of out) {
      const old = items.get(it.id); keep.add(it.id);
      const node = old ?? document.createElement("div"), tab = it.tab, on = tab && tab.id === state.active;
      node.dataset.id = it.id;
      node.className = `it ${it.kind}${on ? " on" : ""}${tab?.asleep ? " sleeps" : ""}${it.deep ? " deep" : ""}${it.inner ? " inner" : ""}`;
      const text = tab ? nameOf(tab) : it.text, sign = [it.kind, text, it.n, tab?.site, state.place, on, tab?.asleep, it.tone].join();
      // What the page was sent with is right as it is.
      if (old && !state.ready && !live && node.sign === undefined) node.sign = sign;
      if (node.sign !== sign) {
        node.sign = sign;
        const label = `<span class="name">${safe(text ?? "")}</span>`;
        node.innerHTML = it.kind === "who" ? `<i class="dot" style="background:var(--box-${it.tone})"></i>${label}`
          : it.kind === "head" ? label + (it.n ? `<span>${it.n}</span>` : "")
          : it.kind === "part" || it.kind === "group" ? ""
          : `<${tag} class="go"${press}${live && it.kind === "tile" ? ` aria-label="${safe(text)}"` : ""}${live && on ? ' aria-current="page"' : ""}>${tab ? glyph(tab, state.place) : icon(it.kind === "new" ? "plus" : "folder-open")}${label}${tab?.asleep && tab.where !== "pin" ? icon("history") : ""}</${tag}>`
            + (live && it.kind === "row" ? (tab.where === "saved" ? act("trash-2", "drop", `Remove ${text} from Saved`) : "") + (tab.where === "saved" && tab.asleep ? "" : act("x", "close", tab.where === "saved" ? `Close ${text} and keep it saved` : `Close ${text}`)) : "");
      }
      // A place on whole pixels. Only a move is a transform.
      node.style.marginTop = u(it.y); if (it.kind === "tile") node.style.setProperty("--col", it.col);
      if (it.h) node.style.height = u(it.h);
      if (before ? before.nextSibling !== node : list.firstChild !== node) { const held = node.contains(document.activeElement) && document.activeElement; before ? before.after(node) : list.prepend(node); held && held.isConnected && held.focus({ preventScroll: true }); }
      before = node; items.set(it.id, node);
    }
    if (moves) for (const [id, x, y] of out.map(({ id }) => { const n = items.get(id); return [id, n.offsetLeft, n.offsetTop]; })) {
      const node = items.get(id), from = was.get(id);
      if (!from) { fade(node, { opacity: 0 }, { opacity: 1 }, pace.come, null, pace.go / 2); continue; }
      for (const a of node.getAnimations()) if (a.id === "move") a.cancel();
      if (Math.abs(from[0] - x) + Math.abs(from[1] - y) > 0.5) node.animate([{ transform: `translate(${from[0] - x}px,${from[1] - y}px)` }, { transform: "none" }], { id: "move", duration: pace.move, easing: S });
    }
    for (const [id, node] of items) if (!keep.has(id)) {
      items.delete(id);
      if (quick) { node.remove(); continue; }
      node.inert = true; node.classList.add("leaves"); list.append(node);
      fade(node, { opacity: getComputedStyle(node).opacity }, { opacity: 0 }, pace.go, () => node.remove());
    }
  }
  const act = (name, what, label) => `<button class="act" type="button" data-do="${what}" aria-label="${safe(label)}">${icon(name)}</button>`;

  /* The page, or two of them. */
  function page(calm) {
    const ids = state.split ?? [state.active], tabs = ids.map((id) => state.tabs.find((t) => t.id === id)),
      now = state.view ?? tabs.map((t) => (t ? t.site + (t.q ?? "") : "none")).join("|") + (state.split ? "2" : "");
    if (now === seenPage) return;
    seenPage = panes.dataset.now = now;
    const quick = calm || still || !state.ready;
    for (const node of [...panes.children]) { if (quick) node.remove(); else { node.inert = true; fade(node, { opacity: getComputedStyle(node).opacity }, { opacity: 0 }, pace.go, () => node.remove()); } }
    tabs.forEach((tab, i) => {
      const node = document.createElement("div"), site = tab && SITES[tab.site];
      node.className = `pane${tabs.length > 1 ? ` half ${"ab"[i]}` : ""}${!state.view && (!tab || tab.site === "new") ? " bare" : ""}`;
      if (state.view) node.innerHTML = VIEWS[state.view];
      else if (!tab) node.innerHTML = '<p class="none">No tab is open.</p>';
      else if (tab.site === "new") node.innerHTML = `<div class="ask">${icon("search")}<span>Search or address</span></div>`;
      else if (tab.site === "found") node.innerHTML = `<h4>${safe(tab.q)}</h4><p>In floe, this would search the web. Here it stays on this page, so these are the sites there are to visit.</p><div class="found">${["ice", "tide", "trains", "tea", "maps", "birds"].map((id) => `<button type="button" data-visit="${id}">${SITES[id].name}<small>${SITES[id].url}</small></button>`).join("")}</div>`;
      else { node.innerHTML = site.page; node.style.setProperty("--c", `var(--box-${site.tone})`); }
      panes.append(node);
      if (!quick) fade(node, { opacity: 0, transform: `translate(${tabs.length > 1 ? (i ? "3%" : "-3%") : "0"},${tabs.length > 1 ? "0" : "1.6%"})` }, { opacity: 1, transform: "none" }, pace.come, null, pace.go / 2 + i * 70);
    });
  }

  /* What floe lays over the page for a moment. */
  let typing;
  function cover() {
    const now = state.over ?? "";
    if (now === seenOver) return;
    seenOver = now; clearTimeout(typing);
    for (const node of [...over.children]) { if (still) node.remove(); else fade(node, { opacity: getComputedStyle(node).opacity }, { opacity: 0 }, pace.go, () => node.remove()); }
    if (!now) return;
    const node = over.appendChild(document.createElement("div")); node.className = now;
    if (now === "find") {
      const word = "tide";
      node.innerHTML = `<div class="ask">${icon("search")}<span></span><i class="caret"></i></div><ol>${[["tide", "Tide tables", "Open tab"], ["ice", "Sea ice atlas", "Visited today"], ["trains", "Night trains", "Pinned"]].map(([id, name, where]) => `<li>${glyph({ site: id })}<span>${name}</span><small>${where}</small></li>`).join("")}</ol>`;
      const span = node.querySelector(".ask span"), hit = node.querySelector("li"); let n = still ? word.length : 0;
      const key = () => { span.textContent = word.slice(0, n); if (n++ < word.length) typing = setTimeout(key, 110); else hit.className = "hit"; };
      typing = setTimeout(key, still ? 0 : 520);
    }
    if (!still) fade(node, { opacity: 0, transform: "translateY(-6px) scale(.98)" }, { opacity: 1, transform: "none" }, 360, null, 260);
  }

  /* The place outside and its light: one picture, or two that mix. */
  const picture = (name) => {
    let img = pictures.get(name);
    if (!img) {
      img = new Image(); img.alt = ""; img.dataset.name = name; img.style.opacity = 0; img.sizes = sizes; img.decoding = "async";
      img.srcset = [800, 1600].map((w) => `img/sky/${name}-${w}.avif ${w}w`).join();
      pictures.set(name, img); sky.append(img);
    }
    return img;
  };
  async function light(calm) {
    const want = (Array.isArray(state.light) ? state.light : [[state.light, 1]]).filter(([, much]) => much > 0), key = want.map(([p, m]) => `${state.place}-${p}:${m.toFixed(3)}`).join();
    if (key === seenSky) return;
    const mine = ++turn, from = seenSky, layers = want.map(([phase, much]) => [picture(`${state.place}-${phase}`), much]);
    seenSky = key;
    await Promise.allSettled(layers.map(([img]) => img.decode()));
    if (mine !== turn) return;
    // A browser that cannot read these pictures keeps the plain color.
    if (layers.some(([img]) => !img.naturalWidth)) return;
    const other = from.split("-")[0] !== state.place, lay = () => { for (const img of pictures.values()) img.style.opacity = 0; layers.forEach(([img, much], z) => { img.style.opacity = much; img.style.zIndex = z; }); };
    // Cell by cell, in the order of the pattern everything here is printed with.
    if (!still && !calm && from && prints && !document.hidden && (other || !live)) {
      const { develop } = await prints();
      if (mine !== turn) return;
      if (!(await develop(sky, layers, { ink: live }))) return;
    } else if (prints && !still && live) (await prints()).halt(sky);
    if (mine === turn) lay();
  }

  function set(next, { calm = false } = {}) {
    state = { ...next, ready: !!state };
    const tab = state.tabs.find((t) => t.id === state.active);
    fl.dataset.ink = state.ink ?? "gunjo"; fl.classList.toggle("night", !!state.dark);
    const address = tab ? tab.q ?? SITES[tab.site]?.url ?? "" : "";
    if (live) { if (document.activeElement !== url || calm) url.value = address; } else url.textContent = address || "Search or enter address";
    fl.classList.toggle("at", !!address && tab.site !== "found"); fl.classList.toggle("finds", state.over === "find");
    shelf(calm); page(calm); cover(); light(calm);
  }
  set(first, { calm: true });
  return { set, fl, url, list, panes, get state() { return state; }, ready: (names) => { for (const n of names) picture(n).decode().catch(() => {}); } };
}

/* ---------- the story ---------- */
const T = (id, where = "tab", more) => ({ id, site: id, where, ...more });
export const SCENES = {
  start: [{ place: "alpine", light: "dawn", ink: "gunjo", active: "blank", tabs: [T("ice"), T("tide"), T("trains"), T("tea"), T("birds"), T("blank", "tab", { site: "new" })] }],
  split: [{ place: "coast", light: "day", ink: "asagi", active: "ice", split: ["ice", "tide"], tabs: [T("trains", "pin"), T("birds", "pin"), T("ice"), T("tide"), T("tea"), T("maps")] }],
  saved: [
    { place: "bamboo", light: "golden", ink: "rokusho", active: "tea", tabs: [T("trains", "pin"), T("birds", "pin"), T("maps", "saved", { asleep: true }), T("ice"), T("tide"), T("tea")] },
    { wait: 1300, place: "bamboo", light: "golden", ink: "rokusho", active: "tea", tabs: [T("trains", "pin"), T("birds", "pin"), T("tea", "saved"), T("maps", "saved", { asleep: true }), T("ice"), T("tide")] }],
  boxes: [
    { place: "coast", light: "dusk", ink: "bengara", dark: true, active: "maps", folders: [{ id: "weekend", name: "Weekend" }], tabs: [T("trains", "pin"), T("birds", "pin"), T("maps", "weekend"), T("tea", "weekend"), T("ice")] },
    { wait: 1700, place: "coast", light: "dusk", ink: "bengara", dark: true, box: "work", active: "rota", folders: [{ id: "shop", name: "Shop" }], tabs: [T("tide", "pin"), T("rota", "shop"), T("orders", "shop"), T("mail", "tab", { site: "new" })] }],
  hours: ["dawn", "day", "golden", "dusk", "night"].map((light, i) => ({ wait: i && 1500, place: "sakura", light, ink: "shikon", dark: i > 2, active: "blank", tabs: [T("trains", "pin"), T("birds", "pin"), T("ice"), T("tea"), T("blank", "tab", { site: "new" })] })),
  quick: [{ place: "alpine", light: "night", ink: "gunjo", dark: true, over: "find", active: "blank", tabs: [T("trains", "pin"), T("ice"), T("tide"), T("blank", "tab", { site: "new" })] }],
  bring: ["import", "guard"].map((view, i) => ({ wait: i && 2200, place: "coast", light: "dawn", ink: "sumi", view, active: "blank", tabs: [T("trains", "pin"), T("birds", "pin"), T("ice"), T("tide"), T("blank", "tab", { site: "new" })] })),
};

// The light for a minute of the day: it stays for a while and then changes, so no two suns stand in the sky for long.
export const DAY = [[345, "dawn", "#f6d9dd"], [750, "day", "#fff8df"], [1050, "golden", "#ffd796"], [1164, "dusk", "#f0a08c"], [1365, "night", "#dfe6f7"]];
export function lightAt(minute) {
  const i = Math.min(Math.max(DAY.findLastIndex(([m]) => m <= minute), 0), DAY.length - 2), way = (minute - DAY[i][0]) / (DAY[i + 1][0] - DAY[i][0]),
    t = Math.min(1, Math.max(0, (way - 0.3) / 0.4)), mix = t * t * (3 - 2 * t), near = DAY[i + (mix > 0.5)];
  // The one below stays whole while the next one comes in over it.
  return { light: mix < 1 ? [[DAY[i][1], 1], [DAY[i + 1][1], mix]] : [[DAY[i + 1][1], 1]], near: near[1], sun: near[2] };
}

// Plays a scene step by step. The day goes round once and ends on the hour it is here.
export function player(it, now = "") {
  let timer;
  return (name) => {
    if (name === now) return; now = name; clearTimeout(timer);
    let steps = SCENES[name];
    if (name === "hours") { const d = new Date(), { near } = lightAt(d.getHours() * 60 + d.getMinutes()), last = steps.find((s) => s.light === near); steps = still ? [last] : [...steps, ...(near === "night" ? [] : [last])]; }
    else if (still) steps = steps.slice(-1);
    const go = (i) => { it.set(steps[i]); if (steps[i + 1]) timer = setTimeout(go, steps[i + 1].wait || 1500, i + 1); };
    go(0);
  };
}
// What a window shows before its scene plays, and the pictures a scene needs.
player.first = SCENES.start[0];
player.start = (name) => (still && name !== "hours" ? SCENES[name].at(-1) : SCENES[name][0]);
player.pictures = (name) => [...new Set((SCENES[name] ?? []).map((s) => `${s.place}-${s.light}`))];
