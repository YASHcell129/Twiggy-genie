import * as T from "three";
const box = document.querySelector("#stage"),
  canvas = box.querySelector("canvas");
const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 40);
camera.position.z = 10;
const stack = new T.Group();
scene.add(stack, new T.HemisphereLight(0xfff7ee, 0xffbb99, 1.8));
function light(x, y, z, p) {
  const l = new T.DirectionalLight(0xfff7e8, p);
  l.position.set(x, y, z);
  scene.add(l);
}
light(-4, 6, 5, 2.1);
light(3, 3, -4, 3);
const layers = [];
function layer(y) {
  const g = new T.Group();
  stack.add(g);
  layers.push([g, y]);
  return g;
}
const sphere = new T.SphereGeometry(1, 24, 16),
  mats = new Map();
function mesh(g, geo, c, x = 0, y = 0, z = 0) {
  if (!mats.has(c))
    mats.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.54,
        side: T.DoubleSide,
      }),
    );
  const o = new T.Mesh(geo, mats.get(c));
  g.add(o);
  o.position.set(x, y, z);
  return o;
}
function ball(g, c, x, y, z, a, b, d) {
  const o = mesh(g, sphere, c, x, y, z);
  o.scale.set(a, b, d);
  return o;
}
function round(g, c, points, wave = 0) {
  const geo = new T.LatheGeometry(
    points.map(([x, y]) => new T.Vector2(x, y)),
    128,
  );
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i));
    p.setY(i, p.getY(i) + wave * (Math.sin(13 * a) + 0.42 * Math.sin(23 * a)));
  }
  geo.computeVertexNormals();
  mesh(g, geo, c);
}
round(layer(-1.18), 0xec8526, [
  [0, -0.29],
  [1.15, -0.29],
  [1.39, -0.23],
  [1.52, -0.1],
  [1.56, 0.12],
  [1.5, 0.21],
  [0, 0.21],
]);
const leaf = layer(-0.89);
for (let i = 0; i < 24; i++) {
  const a = (i * Math.PI) / 12;
  ball(
    leaf,
    i % 2 ? 0x78bc15 : 0x59a50e,
    1.33 * Math.sin(a),
    0.05 * Math.sin(9 * a),
    1.33 * Math.cos(a),
    0.43,
    0.112,
    0.38,
  ).rotation.set(0.24 * Math.cos(a), a, 0.24 * Math.sin(5 * a));
}
round(
  layer(-0.57),
  0x802d13,
  [
    [0, -0.25],
    [1.37, -0.25],
    [1.54, -0.18],
    [1.61, 0],
    [1.54, 0.18],
    [1.37, 0.25],
    [0, 0.25],
  ],
  0.022,
);
const cheese = layer(-0.245),
  slice = new T.PlaneGeometry(2.72, 2.72, 40, 40);
slice.rotateX(-Math.PI / 2);
const pts = slice.attributes.position;
for (let i = 0; i < pts.count; i++)
  pts.setY(
    i,
    -1.45 * Math.max(0, Math.hypot(pts.getX(i), pts.getZ(i)) - 1.46) ** 2,
  );
slice.computeVertexNormals();
mesh(cheese, slice, 0xffc000).rotation.y = 0.54;
const tomato = layer(-0.045);
for (let i = 0; i < 5; i++)
  ball(
    tomato,
    0xf32c0a,
    0.86 * Math.sin(i * 1.257),
    0,
    0.86 * Math.cos(i * 1.257),
    0.78,
    0.19,
    0.78,
  );
const onion = layer(0.18);
for (let i = 0; i < 5; i++)
  mesh(
    onion,
    new T.TorusGeometry(0.57, 0.093, 16, 56),
    0xc85286,
    0.87 * Math.sin(i * 1.257),
    0,
    0.87 * Math.cos(i * 1.257),
  ).rotation.x = 1.54;
const bun = layer(0.28);
round(bun, 0xf08a2a, [
  [0, 0],
  [1.42, 0],
  [1.55, 0.035],
  [1.62, 0.13],
  ...Array.from({ length: 33 }, (_, i) => [
    1.63 * Math.cos((i * Math.PI) / 64),
    0.19 + 1.06 * Math.sin((i * Math.PI) / 64),
  ]),
]);
for (let i = 0; i < 62; i++) {
  const a = i * 2.4,
    r = Math.sqrt(i / 62) * 1.4,
    x = r * Math.sin(a),
    z = r * Math.cos(a);
  if (z > 1 && Math.abs(x) < 0.91) continue;
  const seed = ball(
    bun,
    0xffe4a5,
    x,
    0.2 + 1.06 * Math.sqrt(1 - (r / 1.63) ** 2),
    z,
    0.094,
    0.03,
    0.044,
  );
  seed.rotation.set(-0.52 * Math.cos(a), a, 0.38 * Math.sin(i), "YXZ");
}
for (const s of [-1, 1]) {
  ball(bun, 0x331709, s * 0.46, 0.59, 1.45, 0.085, 0.138, 0.086);
  ball(bun, 0xffffff, s * 0.46 - 0.018, 0.64, 1.531, 0.023, 0.026, 0.02);
  ball(bun, 0xff6345, s * 0.74, 0.38, 1.405, 0.142, 0.064, 0.046).rotation.y =
    s * 0.45;
}
mesh(
  bun,
  new T.TorusGeometry(0.152, 0.032, 12, 36, Math.PI),
  0x391609,
  0,
  0.55,
  1.628,
).rotation.z = Math.PI;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let dirty = true,
  spin = 0,
  tilt = 0,
  down = null,
  last = 0,
  visible = true,
  spread = 0;
box.onpointerdown = (e) => {
  down = e.clientX;
  box.setPointerCapture(e.pointerId);
};
box.onpointermove = (e) => {
  if (down !== null) {
    spin += (e.clientX - down) * 0.013;
    down = e.clientX;
  } else if (!reduce.matches)
    tilt =
      (e.clientX - box.getBoundingClientRect().left) / box.clientWidth - 0.5;
};
box.onpointerup = box.onpointercancel = () => {
  down = null;
};
box.onpointerleave = () => (tilt = 0);
box.onkeydown = (e) => {
  if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    spin += e.key === "ArrowLeft" ? -0.4 : 0.4;
  }
};
new ResizeObserver(() => {
  renderer.setSize(box.clientWidth, box.clientHeight, false);
  dirty = true;
}).observe(box);
new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(box);
renderer.setAnimationLoop((ms) => {
  if (!visible || document.hidden || ms - last < 30) return;
  const still = reduce.matches || document.body.classList.contains("paused");
  if (
    !dirty &&
    still &&
    last &&
    spin === stack.rotation.y &&
    spread === Number(box.dataset.open)
  )
    return;
  dirty = false;
  last = ms;
  const t = still ? 0 : ms * 0.001;
  const target =
    Number(box.dataset.open) * (still ? 1 : Math.max(0, 1 - scrollY / 430));
  spread = still ? target : spread + (target - spread) * 0.12;
  stack.rotation.set(
    0.18 + Math.sin(t) * 0.04,
    spin + (still ? 0 : tilt * 0.53 + 0.14 * Math.sin(t)),
    -0.17 + 0.045 * Math.sin(t * 1.5),
  );
  stack.position.y = 0.045 + 0.09 * Math.sin(2 * t);
  stack.scale.setScalar(1.19 - 0.21 * spread);
  layers.forEach(([g, y], i) => {
    g.position.y = y + (i - 3) * spread * (0.235 + 0.022 * Math.sin(t * 2 + i));
    g.rotation.y = spread * Math.sin(t + i) * 0.12;
  });
  renderer.render(scene, camera);
  box.classList.add("ready");
});
