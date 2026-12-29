// A desk on a sheet of ice. Its screen is the new tab, and the camera can go right up to it.
import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HemisphereLight, IcosahedronGeometry,
  InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  PointLight, Quaternion, CatmullRomCurve3, Scene, ShaderMaterial, Shape, SphereGeometry, Texture, TubeGeometry, Vector3, WebGLRenderer,
} from "three";

const rand = ((n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; })(2026);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
// floe's S-curve, cubic-bezier(0.65, 0, 0.35, 1).
function ease(x) {
  let a = 0, b = 1, t = x;
  for (let i = 0; i < 22; i++) { t = (a + b) / 2; const at = 3 * (1 - t) ** 2 * t * 0.65 + 3 * (1 - t) * t * t * 0.35 + t ** 3; if (at < x) a = t; else b = t; }
  return 3 * (1 - t) * t * t + t ** 3;
}
const mat = (color, more = {}) => new MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...more });
const mesh = (geometry, material, x = 0, y = 0, z = 0, shade = true) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = shade; m.receiveShadow = true; return m; };

function rounded(w, h, r) {
  const s = new Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// A flat piece that lies on the ground, with soft edges.
function slab(w, d, h, r, material, x, y, z) {
  const b = Math.min(0.03, h / 3), g = new ExtrudeGeometry(rounded(w - b * 2, d - b * 2, r), { depth: h - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); g.translate(0, b, 0);
  return mesh(g, material, x, y, z);
}
function ice(radius, n, wild, high, top, side) {
  const s = new Shape(), at = [...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.24, r = radius * (1 - wild / 2 + rand() * wild); return [Math.cos(a) * r * 1.16, Math.sin(a) * r]; });
  const mid = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  at.forEach((p, i) => { const before = at[(i + n - 1) % n], after = at[(i + 1) % n], a = mid(p, before, 0.2), b = mid(p, after, 0.2); if (i) s.lineTo(...a); else s.moveTo(...a); s.quadraticCurveTo(...p, ...b); });
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: high, bevelSize: 0.07, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.translate(0, -high - 0.06, 0);
  const m = new Mesh(g, [top, side]); m.receiveShadow = true;
  return m;
}
const spot = new Object3D();
function many(geometry, material, list, shade = true) {
  const m = new InstancedMesh(geometry, material, list.length);
  list.forEach(({ at, turn = [0, 0, 0], size = [1, 1, 1], color }, i) => {
    spot.position.set(...at); spot.rotation.set(...turn); spot.scale.set(...size); spot.updateMatrix(); m.setMatrixAt(i, spot.matrix); if (color) m.setColorAt(i, new Color(color));
  });
  m.castShadow = shade; m.receiveShadow = shade;
  return m;
}
const pick = (list) => list[Math.floor(rand() * list.length)];

function sakura() {
  const g = new Group(), bark = mat("#5B4A4A");
  const limb = (points, r) => g.add(mesh(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 18, r, 7), bark));
  limb([[0, 0, 0], [0.06, 0.6, 0.02], [-0.06, 1.2, 0], [0.12, 1.8, 0.05]], 0.1);
  limb([[-0.04, 1.05, 0], [-0.42, 1.55, 0.12], [-0.82, 1.8, 0.2]], 0.055);
  limb([[0.1, 1.6, 0.04], [0.55, 2.0, -0.05], [1.05, 2.12, 0.05]], 0.055);
  limb([[0.02, 1.4, 0], [0.05, 1.8, -0.4], [0.1, 2.05, -0.75]], 0.045);
  const puffs = [], heads = [[-0.85, 1.9, 0.2, 0.42], [-0.4, 2.15, 0.05, 0.42], [0.15, 2.4, 0, 0.55], [0.65, 2.35, 0.1, 0.46], [1.1, 2.15, 0.05, 0.38], [0.1, 2.2, -0.75, 0.42]];
  for (const [x, y, z, r] of heads) for (let i = 0; i < 44; i++) {
    const a = rand() * 6.28, b = Math.acos(rand() * 2 - 1), d = r * (0.55 + rand() * 0.5), k = 0.065 + rand() * 0.085;
    puffs.push({ at: [x + Math.sin(b) * Math.cos(a) * d * 1.15, y + Math.cos(b) * d * 0.72, z + Math.sin(b) * Math.sin(a) * d], turn: [a, b, 0], size: [k, k, k], color: pick(["#F2B8CB", "#F7CEDB", "#E9A1BB", "#FBE1E9"]) });
  }
  g.add(many(new IcosahedronGeometry(1, 1), mat("#ffffff"), puffs));
  return g;
}
function bamboo() {
  const g = new Group(), poles = [], leaves = [];
  for (let i = 0; i < 9; i++) {
    const x = (i % 5) * 0.36 - 0.75 + rand() * 0.2, z = Math.floor(i / 5) * 0.42 - 0.3 + rand() * 0.2, n = 5 + Math.floor(rand() * 2.4), r = 0.045 + rand() * 0.025, lean = (rand() - 0.5) * 0.08, tint = pick(["#7FA36C", "#93B47E", "#6B915F"]);
    for (let k = 0; k < n; k++) poles.push({ at: [x + lean * k * 0.42, k * 0.42 + 0.2, z], turn: [0, 0, -lean], size: [r, 0.4, r], color: tint });
    for (let k = 0; k < 20; k++) { const y = n * 0.42 * (0.45 + rand() * 0.55), a = rand() * 6.28; leaves.push({ at: [x + lean * (y / 0.42) * 0.42 + Math.cos(a) * 0.17, y, z + Math.sin(a) * 0.17], turn: [0.5 + rand() * 0.4, -a, 1.2 + rand() * 0.7], size: [0.035, 0.32, 0.012], color: pick(["#8DB277", "#A7C690", "#6F9A62"]) }); }
  }
  g.add(many(new CylinderGeometry(1, 1.06, 1, 9), mat("#ffffff"), poles), many(new ConeGeometry(1, 1, 5), mat("#ffffff"), leaves));
  return g;
}
function alpine() {
  const g = new Group(), green = [], snow = [], trunks = [];
  for (const [x, z, k] of [[-0.55, 0.1, 1], [0.35, -0.3, 1.32], [0.95, 0.25, 0.72]]) {
    trunks.push({ at: [x, 0.16 * k, z], size: [0.07 * k, 0.34 * k, 0.07 * k] });
    for (let i = 0; i < 5; i++) { const r = (0.56 - i * 0.098) * k, y = (0.45 + i * 0.36) * k, turn = [0, i * 1.1 + x, 0]; green.push({ at: [x, y, z], turn, size: [r, 0.56 * k, r], color: pick(["#2E5A5E", "#366468", "#29525A"]) }); snow.push({ at: [x, y + 0.125 * k, z], turn, size: [r * 0.7, 0.36 * k, r * 0.7] }); }
  }
  g.add(many(new CylinderGeometry(1, 1, 1, 7), mat("#5A4B47"), trunks), many(new ConeGeometry(1, 1, 9), mat("#ffffff", { flatShading: true }), green), many(new ConeGeometry(1, 1, 9), mat("#F7FBFF", { flatShading: true }), snow));
  return g;
}
function coast() {
  const g = new Group(), stone = mat("#ffffff", { flatShading: true }), white = mat("#FBF6EC"), blue = mat("#1850B8");
  g.add(many(new IcosahedronGeometry(1, 1), stone, [[-0.5, 0.2, 0.42, 0.3], [0.75, 0.12, 0.3, 0.36], [0.4, 0.55, 0.22, 0.22], [-0.25, 0.62, 0.16, 0.17], [0.05, 0, 0.5, 0.3], [1.05, 0.5, 0.17, 0.18]].map(([x, z, r, h]) => ({ at: [x, h * 0.35, z], turn: [rand(), rand() * 6, 0], size: [r, h, r * 0.9], color: pick(["#7C8FA8", "#8FA1B6", "#6C8099"]) }))));
  g.add(mesh(new CylinderGeometry(0.2, 0.3, 1.6, 24), white, 0, 1.0, 0), mesh(new CylinderGeometry(0.245, 0.262, 0.3, 24), blue, 0, 1.12, 0), mesh(new CylinderGeometry(0.29, 0.27, 0.07, 24), blue, 0, 1.83, 0));
  g.lamp = mesh(new CylinderGeometry(0.14, 0.14, 0.24, 16), mat("#FFF2CC", { emissive: "#FFD98A", emissiveIntensity: 0.4 }), 0, 1.98, 0, false);
  g.add(g.lamp, mesh(new ConeGeometry(0.24, 0.24, 24), blue, 0, 2.22, 0));
  g.add(many(new ConeGeometry(1, 1, 4), mat("#A9B07E"), [...Array(26)].map(() => { const a = rand() * 6.28, r = 0.62 + rand() * 0.6; return { at: [Math.cos(a) * r, 0.11, Math.sin(a) * r * 0.7], turn: [(rand() - 0.5) * 0.7, 0, (rand() - 0.5) * 0.7], size: [0.018, 0.26 + rand() * 0.1, 0.018] }; })));
  return g;
}

//        minute, paper,     sun,     how much, sky fill, how much, lamp, marks
const LIGHT = [
  [345, "#F2DEDD", "#FFCDB8", 1.9, "#DDE2F6", 1.75, 0.5, "#8D8FC4"],
  [750, "#D6E7F5", "#FFF4E0", 2.25, "#E6F0FC", 1.6, 0, "#1850B8"],
  [1050, "#F7E0C3", "#FFCB92", 2.15, "#EDE4F2", 1.6, 0.25, "#B9693F"],
  [1164, "#9A7AAA", "#F08F86", 1.5, "#A79AD6", 1.5, 0.9, "#54387C"],
  [1365, "#0F1E3E", "#9FBBF5", 1.0, "#5C76B8", 1.35, 1, "#6F9BF5"],
];

export default async function room(stage, first, { moved, landed, lost }) {
  const phone = matchMedia("(pointer: coarse)").matches;
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "low-power" }), canvas = renderer.domElement;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  canvas.setAttribute("aria-hidden", "true");
  const scene = new Scene(), camera = new PerspectiveCamera(20, 16 / 9, 0.05, 80), world = new Group();
  scene.background = new Color(); scene.add(world);
  const sky = new HemisphereLight("#fff", "#C9D6E6", 1.5), sun = new DirectionalLight("#fff", 2), lamp = new PointLight("#FFC26B", 0, 5, 1.6);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -4.4, right: 4.4, top: 4.4, bottom: -4.4, near: 1, far: 24 });
  scene.add(sky, sun, sun.target);

  // The ice, what lies under it, and three small pieces that broke off.
  const snow = mat("#F6F9FC"), cut = mat("#A9CBE8", { roughness: 0.55 }), deep = new MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.13, depthWrite: false });
  world.add(ice(2.55, 13, 0.16, 0.34, snow, cut));
  const under = new Mesh(new CylinderGeometry(3.2, 3.2, 0.01, 40), deep); under.scale.set(1.12, 1, 0.94); under.position.y = -0.52; scene.add(under);
  const AT = [[-3.5, 1.7, 0.42], [3.35, -1.75, 0.55], [-1.5, 3.05, 0.3], [-2.9, -2.3, 0.34]], bits = AT.map(([x, z, r]) => { const b = ice(r, 7, 0.3, 0.16, snow, cut); b.position.set(x, -0.3, z); scene.add(b); return b; });

  // The desk.
  const desk = new Group(), wood = mat("#D8B98F"), navy = mat("#0D2B52", { roughness: 0.7 }), cream = mat("#FFFCF8");
  desk.position.set(0.32, 0, 0.02); desk.rotation.y = 0.36; world.add(desk);
  desk.add(slab(2.75, 1.15, 0.09, 0.12, wood, 0, 0.62, 0.12));
  for (const x of [-1.16, 1.16]) for (const z of [-0.28, 0.52]) desk.add(mesh(new CylinderGeometry(0.045, 0.032, 0.62, 10), wood, x, 0.31, z));
  const W = 2.24, H = W * 9 / 16, high = 1.55, near = 0.062;
  const body = new ExtrudeGeometry(rounded(W + 0.09, H + 0.09, 0.09), { depth: 0.06, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 10 });
  desk.add(mesh(body, cream, 0, high, -0.18 - 0.028));
  desk.add(mesh(new CylinderGeometry(0.05, 0.05, 0.3, 14), cream, 0, 0.82, -0.18), slab(0.7, 0.36, 0.035, 0.1, cream, 0, 0.71, -0.14));
  const glass = new ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, mixed: { value: 0 }, old: { value: null }, turn: { value: 1 } },
    vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    // One place turns into the next cell by cell, in the pattern of the prints.
    fragmentShader: "varying vec2 v;uniform sampler2D a,b,old;uniform float mixed,turn;float two(vec2 p){p=floor(p);return fract(p.x/2.+p.y*p.y*.75);}float eight(vec2 p){return (two(p*.25)*.25+two(p*.5))*.25+two(p);}void main(){vec2 at=floor(v*vec2(208.,117.));gl_FragColor=vec4(mix(texture2D(old,v).rgb,mix(texture2D(a,v).rgb,texture2D(b,v).rgb,mixed),step(eight(at)+.004,turn)),1.);}",
  });
  const screen = new Mesh(new PlaneGeometry(W, H), glass); screen.position.set(0, high, near - 0.18); desk.add(screen);
  desk.add(slab(0.92, 0.3, 0.035, 0.06, cream, -0.1, 0.71, 0.36), slab(0.16, 0.24, 0.045, 0.075, navy, 0.62, 0.71, 0.37));
  desk.add(mesh(new CylinderGeometry(0.085, 0.07, 0.17, 20), mat("#1850B8"), 1.08, 0.795, 0.3), slab(0.42, 0.3, 0.05, 0.02, navy, -1.08, 0.71, 0.24), slab(0.38, 0.28, 0.05, 0.02, mat("#E7A9BC"), -1.06, 0.76, 0.25));
  desk.add(slab(0.95, 0.85, 0.17, 0.24, mat("#1850B8"), 0, 0, 1.22));

  // A paper lantern. It lights up when the sun goes.
  const paper = mat("#FFF3DA", { emissive: "#FFC872", emissiveIntensity: 0 }), light = new Group();
  light.position.set(-1.5, 0, 1.3); light.rotation.y = 0.3;
  light.add(slab(0.5, 0.5, 0.07, 0.04, navy, 0, 0, 0), mesh(new BoxGeometry(0.36, 0.62, 0.36), paper, 0, 0.4, 0), slab(0.48, 0.48, 0.06, 0.04, navy, 0, 0.71, 0));
  for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) light.add(mesh(new BoxGeometry(0.03, 0.66, 0.03), navy, x, 0.4, z));
  lamp.position.set(-1.32, 0.75, 1.62); world.add(light, lamp);

  // What grows there depends on the place.
  const places = { sakura: sakura(), bamboo: bamboo(), alpine: alpine(), coast: coast() };
  for (const g of Object.values(places)) { g.position.set(-1.92, 0, -0.42); g.visible = false; world.add(g); }
  const bitsOf = { sakura: ["#F4BDD0", 0.05, 0.4], bamboo: ["#7FA866", 0.045, 0.3], alpine: ["#FFFFFF", 0.028, 0.45] };
  const falling = new InstancedMesh(new PlaneGeometry(1, 0.72), new MeshBasicMaterial({ side: DoubleSide }), 46), drops = [...Array(46)].map(() => [rand(), rand(), rand(), rand()]);
  falling.frustumCulled = false; world.add(falling);

  // The water: the same mark as on the rest of the page.
  const row = []; for (let z = -8; z <= 8; z += 0.36) for (let x = -11; x <= 11; x += 0.66) { const r = Math.hypot(x / 1.16, z); if (r > 2.95 && r < 8.2 && !AT.some(([a, b, c]) => Math.hypot(x - a, z - b) < c * 1.2 + 0.28) && rand() < 0.86 - (r - 2.9) * 0.11) row.push([x + rand() * 0.2, z, r, rand()]); }
  const ink = new MeshBasicMaterial({ color: "#1850B8", transparent: true, opacity: 0.62 }), water = new InstancedMesh(new BoxGeometry(1, 0.012, 0.045), ink, row.length); water.frustumCulled = false; scene.add(water);
  const boat = new Group(), fold = mat("#FFFCF8", { flatShading: true, side: DoubleSide, emissive: "#8A97AD", emissiveIntensity: 0.35 });
  { const hull = new ConeGeometry(0.3, 0.3, 4, 1, true); hull.rotateX(Math.PI); hull.scale(1.7, 1, 0.62); const sail = new ConeGeometry(0.16, 0.34, 4); sail.scale(1.3, 1, 0.4); boat.add(mesh(hull, fold, 0, 0, 0), mesh(sail, fold, 0, 0.14, 0)); boat.position.y = -0.17; boat.scale.setScalar(1.15); scene.add(boat); }

  // Pictures are shown exactly as they are.
  const skins = new Map();
  const skin = (img) => { let t = skins.get(img); if (!t) { const c = document.createElement("canvas"); c.width = /-800\./.test(img.currentSrc) ? 800 : 1600; c.height = (c.width * 9) / 16; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); t = new Texture(c); t.colorSpace = NoColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; skins.set(img, t); } return t; };

  // Where the camera stands: k = 0 is out on the water, k = 1 is right at the screen.
  let k = 1, from = 1, to = 1, start = 0, long = 0, inside = true, running = 0, visible = true, clock = 0, last = 0;
  let spin = 0, tip = 0, spinTo = 0, tipTo = 0, held = null, lean = 0, leanTo = 0, minute = first.minute, minuteTo = first.minute, place = null, grow = 1, next = null, dead = false, turned = 1;
  const eye = new Vector3(), goal = new Vector3(), at = new Quaternion(), far = new Vector3(), P = new Vector3(), helper = new PerspectiveCamera();
  const c1 = new Color(), c2 = new Color();
  const tint = (into, i, j, t, col) => into.copy(c1.set(LIGHT[i][col])).lerp(c2.set(LIGHT[j][col]), t);
  function daylight() {
    let i = LIGHT.findLastIndex((l) => l[0] <= minute); i = clamp(i, 0, LIGHT.length - 2);
    const j = i + 1, t = clamp((minute - LIGHT[i][0]) / (LIGHT[j][0] - LIGHT[i][0])), n = (c) => lerp(LIGHT[i][c], LIGHT[j][c], t);
    tint(scene.background, i, j, t, 1); tint(sun.color, i, j, t, 2); tint(sky.color, i, j, t, 4); tint(ink.color, i, j, t, 7); deep.color.copy(ink.color);
    sun.intensity = n(3); sky.intensity = n(5);
    // The sun crosses from left to right, and the moon takes over late.
    const way = clamp((minute - 330) / 850), a = lerp(-1.25, 1.35, way), up = 0.42 + Math.sin(way * Math.PI) * 0.75, late = clamp((minute - 1120) / 160), angle = lerp(a, -0.7, late);
    sun.position.set(Math.sin(angle) * 9, lerp(up, 0.95, late) * 9, Math.cos(angle) * 5 + 2.5);
    const glow = n(6); lamp.intensity = glow * 7; paper.emissiveIntensity = 0.12 + glow * 1.05; places.coast.lamp.material.emissiveIntensity = 0.3 + glow * 2;
  }
  function look(k) {
    const A = camera.aspect, tall = Math.tan((camera.fov * Math.PI) / 360), dist = lerp(17.6, 20.5, clamp((16 / 9 - A) / 0.45)), turn = 0.62 + spin + lean * 0.05, rise = 0.5 + tip;
    P.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)).multiplyScalar(dist);
    helper.position.copy(P).add(goal.set(-0.1, 0.78, 0)); helper.up.set(0, 1, 0);
    const out = helper.position;
    world.updateMatrixWorld(true); screen.getWorldPosition(eye); screen.getWorldQuaternion(at);
    // The eye turns to the screen well before the camera gets there, so it never leaves the picture.
    goal.lerp(eye, 1 - (1 - k) ** 3);
    const aim = far.copy(goal);
    const d = A <= 16 / 9 ? H / 2 / tall : W / 2 / tall / A;
    eye.add(goal.set(0, 0, d * 0.999).applyQuaternion(at));
    camera.position.lerpVectors(out, eye, k); if (k === 1) camera.quaternion.copy(at); else camera.lookAt(aim);
  }
  function water_(t) {
    row.forEach(([x, z, r, n], i) => {
      const w = Math.sin(x * 0.7 + z * 1.3 + t * 0.7) * 0.5 + Math.sin(x * 1.9 - t * 0.9 + n * 3) * 0.3, long = 0.5 * clamp(1.25 - (r - 2.9) * 0.2) * (0.62 + w * 0.6);
      spot.position.set(x + Math.sin(t * 0.25 + z) * 0.12, -0.36 + w * 0.03, z); spot.rotation.set(0, 0, 0); spot.scale.set(Math.max(0.001, long), 1, 1); spot.updateMatrix(); water.setMatrixAt(i, spot.matrix);
    });
    water.instanceMatrix.needsUpdate = true;
  }
  function fall(t) {
    const kind = bitsOf[place]; falling.visible = !!kind; if (!kind) return; falling.material.color.set(kind[0]);
    drops.forEach(([a, b, c, d], i) => {
      const y = 1 - ((b + t * (0.05 + d * 0.03) * (kind[2] / 0.4)) % 1), s = kind[1] * (0.7 + c * 0.7) * Math.min(1, y * 9, (1 - y) * 9) * grow;
      const wide = place === "alpine" ? 5.2 : 3.4; spot.position.set((place === "alpine" ? 0 : -0.9) + (a - 0.5) * wide + (1 - y) * 0.7 + Math.sin(t * 0.8 + a * 9) * 0.12, y * 2.7 + 0.02, (c - 0.5) * 3.6 + Math.cos(t * 0.6 + b * 9) * 0.12);
      if (place === "alpine") spot.quaternion.copy(camera.quaternion); else spot.rotation.set(t * (0.6 + a) + b * 6, a * 6, t * 0.7 + c * 6);
      spot.scale.setScalar(Math.max(0.0001, s)); spot.updateMatrix(); falling.setMatrixAt(i, spot.matrix);
    });
    falling.instanceMatrix.needsUpdate = true;
  }
  function draw(now) {
    running = 0;
    if (dead) return;
    // Out on the water a phone needs 30 pictures a second, and all of them while the camera flies.
    if (now - last < (phone && !long ? 30 : 11) && now > last) return wake();
    if (phone) pace(now - last);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; clock += dt;
    if (long) { const p = clamp((now - start) / long); k = lerp(from, to, ease(p)); if (p === 1) { long = 0; k = to; if (to === 1) arrive(); } }
    const soft = 1 - Math.exp(-dt * 6);
    spin += (spinTo - spin) * soft; tip += (tipTo - tip) * soft; lean += (leanTo - lean) * soft * 0.6;
    minute += (minuteTo - minute) * (1 - Math.exp(-dt * 7));
    if (turned < 1) { turned = Math.min(1, turned + dt / 0.9); glass.uniforms.turn.value = ease(turned); }
    // The old place goes down before the new one comes up.
    if (next) { grow -= dt / 0.32; if (grow <= 0) { places[place].visible = false; place = next; next = null; places[place].visible = true; grow = 0; } }
    else if (grow < 1) grow = Math.min(1, grow + dt / 0.75);
    const g = places[place]; g.scale.setScalar(Math.max(0.001, ease(clamp(grow)))); g.rotation.z = Math.sin(clock * 0.8) * 0.012;
    const calm = 1 - k;
    world.position.y = Math.sin(clock * 0.9) * 0.045 * calm; world.rotation.set(Math.sin(clock * 0.7) * 0.012 * calm, 0, Math.sin(clock * 0.55 + 1) * 0.014 * calm);
    bits.forEach((b, i) => { b.position.y = -0.3 + Math.sin(clock * 1.1 + i * 2) * 0.035; b.rotation.y = Math.sin(clock * 0.2 + i) * 0.2; });
    boat.position.x = 3.75 + Math.sin(clock * 0.16) * 0.5; boat.position.z = 0.75 + Math.sin(clock * 0.16 + 0.5) * 0.35; boat.rotation.set(Math.sin(clock * 1.2) * 0.06, 0.5 + Math.sin(clock * 0.16) * 0.25, Math.sin(clock) * 0.08);
    daylight(); water_(clock); fall(clock); look(k);
    renderer.render(scene, camera);
    wake();
  }
  // A phone that cannot keep up gets a coarser picture, and then the still one.
  let slow = 0, coarse = false;
  function pace(ms) {
    if (ms > 400) return;
    slow = slow * 0.96 + (ms > 55 ? 1 : 0) * 0.04;
    if (slow < 0.6) return;
    slow = 0;
    if (coarse) { dead = true; canvas.classList.remove("on"); moved(false); lost(); return; }
    coarse = true; size();
  }
  const wake = () => { if (!running && !dead && visible && !document.hidden && (long || !inside)) running = requestAnimationFrame(draw); };
  function arrive() { inside = true; canvas.classList.remove("on"); landed(); }
  function go(end, ms) { if (dead) return; from = k; to = end; long = ms; start = last = performance.now(); inside = false; canvas.classList.add("on"); moved(end === 1); wake(); }

  function size() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1 : phone ? 1.75 : 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix(); if (!inside && !long) wake();
  }
  new ResizeObserver(size).observe(stage);
  new IntersectionObserver((s) => { visible = s.at(-1).isIntersecting; last = performance.now(); wake(); }).observe(stage);
  document.addEventListener("visibilitychange", () => { last = performance.now(); wake(); });
  canvas.addEventListener("webglcontextlost", () => { dead = true; canvas.classList.remove("on"); moved(false); lost(); });

  // Drag to look around, tap to go to the screen.
  canvas.addEventListener("pointerdown", (e) => { held = { x: e.clientX, y: e.clientY, spin: spinTo, tip: tipTo, far: 0 }; if (e.pointerType === "mouse") canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    if (!held) { if (e.pointerType === "mouse") leanTo = ((e.clientX - r.left) / r.width) * 2 - 1; return; }
    const dx = e.clientX - held.x, dy = e.clientY - held.y; held.far = Math.max(held.far, Math.hypot(dx, dy));
    spinTo = clamp(held.spin - (dx / r.width) * 1.9, -0.95, 0.75); if (e.pointerType === "mouse") tipTo = clamp(held.tip + (dy / r.height) * 0.7, -0.22, 0.3);
  });
  canvas.addEventListener("pointerup", () => { const h = held; held = null; if (h && h.far < 7 && !long) dive(); });
  canvas.addEventListener("pointercancel", () => { held = null; });
  canvas.addEventListener("pointerleave", () => { leanTo = 0; });

  function set(s) {
    const u = glass.uniforms, a = skin(s.a), b = skin(s.b);
    if (place && s.place !== (next ?? place)) { u.old.value = u.mixed.value > 0.5 ? u.b.value : u.a.value; u.turn.value = turned = 0; next = s.place; if (inside && !long) { places[place].visible = false; place = next; next = null; places[place].visible = true; grow = 1; } }
    u.a.value = a; u.b.value = b; u.mixed.value = s.mix; u.old.value ??= a; minuteTo = s.minute;
    if (inside && !long) { minute = minuteTo; u.turn.value = turned = 1; }
    wake();
  }
  const dive = () => go(1, 1700), back = () => { go(0, 2300); };

  place = first.place; places[place].visible = true; set(first); size(); stage.append(canvas);
  // The first picture is made before anybody sees it, so nothing stutters.
  daylight(); water_(0); look(1);
  for (const g of Object.values(places)) g.visible = true;
  await renderer.compileAsync(scene, camera);
  for (const [n, g] of Object.entries(places)) g.visible = n === place;
  renderer.render(scene, camera);
  return { set, dive, back, get inside() { return inside || to === 1; } };
}
