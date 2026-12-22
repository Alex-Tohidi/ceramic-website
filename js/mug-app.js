// The mug designer: 3D preview, Grasshopper-style sliders, price, basket.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  MUG_LIMITS as L, MUG_GRAPHS, MUG_GEOMETRY, MUG_PRICING, MUG_COPY, CLAYS, GLAZES,
} from "./mug-config.js";
import { buildMug, sineGraph, bulges, printableDepth } from "./mug-geometry.js";
import { mugPrice, roundPrice } from "./mug-pricing.js";
import { setBackgroundTint } from "./site.js";
import { startSettings, within, byId, saveToBasket, setUpEdit } from "./basket-edit.js";
import { ORDER_EMAIL } from "./config.js";
import { pending, attachLine } from "./attachments.js";
import { addLayerLines } from "./layerLines.js";
import { candleMaterial } from "./candle-material.js";
import { dimensionLines } from "./dimensionLines.js";

const $ = (id) => document.getElementById(id);
const aud = (x) => "$" + Math.round(x).toLocaleString("en-AU");
const cm = (mm) => `${(mm / 10).toFixed(1).replace(/\.0$/, "")} cm`;
const pct = (x) => `${Math.round(x * 100)}%`;

// Opens on the studio's standard mug: straight, 11 × 10 cm (js/mug-config.js).
const DEFAULTS = {
  width: L.widthMm.default,
  height: L.heightMm.default,
  multiplier: L.multiplier.default,
  sine: { ...MUG_GRAPHS.sine },
  handle: false, // the owner's standard mug is a cup without a handle
};

const state = {
  ...DEFAULTS,
  sine: { ...DEFAULTS.sine },
  clay: CLAYS[0],
  glaze: GLAZES.find((g) => g.id === "brown") ?? GLAZES[0],
};

// Opened from the basket to change an item: start from its saved settings
// (js/basket-edit.js). Older items without them are read from the design code.
{
  const s = startSettings("mug", (code) => {
    const p = code.split("/");
    const sine = p[3]?.slice(1).split("-").map(Number);
    if (p[0] !== "mug" || p.length < 8 || sine?.length !== 4) return null;
    const [crestX, crestY, crossX, crossY] = sine;
    return { width: p[1].slice(1), height: p[2].slice(1), sine: { crestX, crestY, crossX, crossY }, multiplier: p[4].slice(1), handle: p[5] === "handle", clay: p[6], glaze: p[7] };
  });
  if (s) {
    state.width = within(s.width, L.widthMm, state.width);
    state.height = within(s.height, L.heightMm, state.height);
    state.multiplier = within(s.multiplier, L.multiplier, state.multiplier);
    for (const k of ["crestX", "crestY", "crossX", "crossY"]) state.sine[k] = within(s.sine?.[k], { min: 0, max: 1 }, state.sine[k]);
    state.handle = Boolean(s.handle);
    state.clay = byId(CLAYS, s.clay, state.clay);
    state.glaze = byId(GLAZES, s.glaze, state.glaze);
  }
}
const settings = () => ({
  product: "mug", width: state.width, height: state.height, multiplier: state.multiplier,
  sine: { ...state.sine }, handle: state.handle, clay: state.clay.id, glaze: state.glaze.id,
});

$("care").textContent = MUG_COPY.care;
$("handle-note").textContent = MUG_COPY.handle;
$("variability-checkout").textContent = MUG_COPY.variability;
$("shipping").textContent = MUG_COPY.shipping;

// ------------------------------------------------------------- controls
function slider(id, range, key) {
  const el = $(id);
  Object.assign(el, { min: range.min, max: range.max, step: range.step ?? 1, value: state[key] });
  el.addEventListener("input", () => { state[key] = +el.value; update(); });
  return el;
}
const sliders = {
  width: slider("width", L.widthMm, "width"),
  height: slider("height", L.heightMm, "height"),
  multiplier: slider("multiplier", L.multiplier, "multiplier"),
};
$("w-min").textContent = cm(L.widthMm.min);
$("w-max").textContent = cm(L.widthMm.max);
$("h-min").textContent = cm(L.heightMm.min);
$("h-max").textContent = cm(L.heightMm.max);

// The sine wave, as Grasshopper's graph mapper: the curve in a gridded box,
// with its two grips to drag. Across is the height of the mug (foot to rim),
// up is the width.
const GW = 300, GH = 200;
const gx = (x) => x * GW, gy = (y) => (1 - y) * GH;
{
  const lines = [];
  for (let i = 1; i < 10; i++) {
    lines.push(`<line class="${i === 5 ? "major" : ""}" x1="${gx(i / 10)}" y1="0" x2="${gx(i / 10)}" y2="${GH}"/>`);
    lines.push(`<line class="${i === 5 ? "major" : ""}" x1="0" y1="${gy(i / 10)}" x2="${GW}" y2="${gy(i / 10)}"/>`);
  }
  $("graph-grid").innerHTML = lines.join("");
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));
function setGrip(which, x, y) {
  const S = state.sine, other = which === "crest" ? S.crossX : S.crestX;
  x = clamp01(x);
  // the two grips never come closer across than the finest wave that prints
  if (Math.abs(x - other) < L.sineMinGap) {
    const side = x >= other ? 1 : -1;
    x = other + side * L.sineMinGap;
    if (x < 0 || x > 1) x = other - side * L.sineMinGap;
  }
  S[`${which}X`] = x;
  S[`${which}Y`] = clamp01(y);
  update();
}
for (const which of ["crest", "cross"]) {
  const grip = $(`grip-${which}`);
  const at = (e) => {
    const r = $("graph").getBoundingClientRect();
    setGrip(which, (e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
  };
  grip.addEventListener("pointerdown", (e) => { grip.setPointerCapture(e.pointerId); grip.classList.add("dragging"); e.preventDefault(); grip.focus(); });
  grip.addEventListener("pointermove", (e) => { if (grip.hasPointerCapture(e.pointerId)) at(e); });
  for (const ev of ["pointerup", "pointercancel"]) grip.addEventListener(ev, () => grip.classList.remove("dragging"));
  grip.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.05 : 0.01;
    setGrip(which, state.sine[`${which}X`] + d[0] * step, state.sine[`${which}Y`] + d[1] * step);
  });
}

function drawGraph() {
  const S = state.sine, pts = [];
  for (let i = 0; i <= 150; i++) {
    const t = i / 150;
    pts.push(`${gx(t).toFixed(1)},${gy(clamp01(sineGraph(t, S))).toFixed(1)}`);
  }
  $("graph-curve").setAttribute("d", `M${pts.join(" L")}`);
  $("graph-fill").setAttribute("d", `M0,${GH} L${pts.join(" L")} L${GW},${GH} Z`);
  const link = $("graph-link");
  link.setAttribute("x1", gx(S.crestX)); link.setAttribute("y1", gy(S.crestY));
  link.setAttribute("x2", gx(S.crossX)); link.setAttribute("y2", gy(S.crossY));
  for (const which of ["crest", "cross"]) {
    const g = $(`grip-${which}`);
    g.style.setProperty("--x", `${(S[`${which}X`] * 100).toFixed(2)}%`);
    g.style.setProperty("--y", `${((1 - S[`${which}Y`]) * 100).toFixed(2)}%`);
  }
  $("sine-out").textContent = waveWords();
}

// The depth in use: the one asked for, held back so the wall stays printable.
const depth = () => printableDepth(
  { width: state.width, height: state.height, sine: state.sine, multiplier: state.multiplier }, MUG_GRAPHS, MUG_GEOMETRY);

const sameSine = (a, b) => ["crestX", "crestY", "crossX", "crossY"].every((k) => Math.abs(a[k] - b[k]) < 1e-9);
function syncControls() {
  for (const [k, el] of Object.entries(sliders)) el.value = state[k];
  // the depth slider rests at the deepest wave that prints
  sliders.multiplier.value = depth();
  $("w-out").textContent = cm(state.width);
  $("h-out").textContent = cm(state.height);
  $("m-out").textContent = depth().toFixed(2);
  drawGraph();
  for (const o of document.querySelectorAll("#handles .mode-btn")) o.setAttribute("aria-checked", String((o.dataset.handle === "yes") === state.handle));
  const atDefault = ["width", "height", "multiplier", "handle"].every((k) => state[k] === DEFAULTS[k]) && sameSine(state.sine, DEFAULTS.sine);
  $("defaults").dataset.atDefault = String(atDefault);
}

$("defaults").addEventListener("click", () => {
  Object.assign(state, DEFAULTS, { sine: { ...DEFAULTS.sine } });
  update();
});

for (const b of document.querySelectorAll("#handles .mode-btn")) {
  b.addEventListener("click", () => {
    state.handle = b.dataset.handle === "yes";
    update();
  });
}

function renderSwatches(boxId, items, key) {
  const box = $(boxId);
  box.innerHTML = "";
  for (const item of items) {
    const b = document.createElement("button");
    b.className = "swatch";
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(item === state[key]));
    b.title = item.note ?? "";
    const extra = item.surchargePerLoad ? ` <span class="extra">+${aud(item.surchargePerLoad / MUG_PRICING.kiln.piecesPerLoad)}</span>` : "";
    b.innerHTML = `<span class="dot" style="background:${item.color}"></span>${item.name}${extra}`;
    b.addEventListener("click", () => { state[key] = item; renderSwatches(boxId, items, key); update(); });
    box.appendChild(b);
  }
}

// ---------------------------------------------------------------- three
const viewer = $("viewer");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewer.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 5, 20000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.maxPolarAngle = Math.PI * 0.53;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
const hemi = new THREE.HemisphereLight(0xfff8ee, 0x5a4a3c, 0.5);
const key = new THREE.DirectionalLight(0xffffff, 2.4);
key.position.set(-1, 1.6, 1.1).multiplyScalar(800);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 100, far: 3000 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.6;
key.shadow.radius = 4;
const rim = new THREE.DirectionalLight(0xffe2c4, 0.9);
rim.position.set(1.2, 0.5, -1);
scene.add(hemi, key, rim);

// One piece of clay under one glaze (the candle holder's dipped-glaze shader)
const { material: bodyMat, uniforms: look } = candleMaterial();
addLayerLines(bodyMat, { layerMm: 1, strength: 0.45 }); // the script prints 1 mm layers
const body = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat);
body.castShadow = true;
body.receiveShadow = true;
body.rotation.y = -Math.PI / 5; // the handle turned a little towards the viewer
scene.add(body);

// a dark table that fades out into the room, so it has no edge
const fade = document.createElement("canvas");
fade.width = fade.height = 256;
{
  const g = fade.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.25, "#aaa");
  grad.addColorStop(0.6, "#333");
  grad.addColorStop(0.9, "#000");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
}
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(1, 64),
  new THREE.MeshLambertMaterial({ color: 0x2a2622, transparent: true, alphaMap: new THREE.CanvasTexture(fade), depthWrite: false }),
);
floor.rotation.x = -Math.PI / 2;
floor.scale.setScalar(1100);
floor.receiveShadow = true;
scene.add(floor);

let view = "section"; // "Profile": straight at the side, where the wave reads best
const TARGET = new THREE.Vector3();
// The camera stands back far enough for the piece as it is now, so a small
// mug and a tall vase both fill the view. `turn` also sets the direction.
function frame(turn = false) {
  const size = Math.max(state.height, state.width + (state.handle ? 60 : 0), 110);
  const dist = size * (view === "above" ? 2.9 : 3.1);
  const target = new THREE.Vector3(0, view === "above" ? state.height * 0.6 : state.height * 0.5, 0);
  const dir = turn
    ? (view === "above" ? new THREE.Vector3(0.001, 1, 0.001)
      : view === "section" ? new THREE.Vector3(0, 0.02, 1)
      : new THREE.Vector3(0.5, 0.32, 0.84))
    : camera.position.clone().sub(controls.target);
  TARGET.copy(target);
  controls.target.copy(TARGET);
  camera.position.copy(TARGET).addScaledVector(dir.normalize(), dist);
  controls.minDistance = size * 1.2;
  controls.maxDistance = size * 7;
  controls.update();
  // "Profile" looks straight at the side, so the outline is the drawn wave
  body.rotation.y = view === "section" ? 0 : -Math.PI / 5;
}

function resize() {
  const w = viewer.clientWidth, h = viewer.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewer);

for (const b of document.querySelectorAll(".view-btn")) {
  b.addEventListener("click", () => {
    view = b.dataset.view;
    for (const o of document.querySelectorAll(".view-btn")) o.setAttribute("aria-pressed", String(o === b));
    frame(true);
  });
}
const dims = dimensionLines({ scene, camera, viewer });
// The lines measure the mug itself, not the handle: a plain box of the chosen
// width and height stands in for it.
const dimBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
renderer.setAnimationLoop(() => {
  controls.update();
  dims.update();
  renderer.render(scene, camera);
});

function toGeometry({ positions, indices, glaze }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("glaze", new THREE.Float32BufferAttribute(glaze, 1));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- update
let current = null;
let framed = false;
function update() {
  syncControls();
  const d = depth();
  const shape = { width: state.width, height: state.height, sine: state.sine, multiplier: d };
  const model = buildMug({ ...shape, handle: state.handle }, MUG_GRAPHS, MUG_GEOMETRY);
  body.geometry.dispose();
  body.geometry = toGeometry(model);

  look.uClay.value.set(state.clay.color);
  look.uGlaze.value.set(state.glaze.color);
  setBackgroundTint(state.glaze.color);
  document.documentElement.style.setProperty("--glaze", state.glaze.color);
  document.documentElement.style.setProperty("--clay", state.clay.color);

  const s = model.stats;
  $("readout").innerHTML = [
    ["Holds", s.capacityMl >= 1000 ? `${(s.capacityMl / 1000).toFixed(1)} L` : `${Math.round(s.capacityMl / 10) * 10} ml`],
    ["Rim", cm(s.rimMm)],
    ["Foot", cm(s.footMm)],
    ["Steepest", `${Math.round(s.overhangDeg)}°`],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  const held = Math.abs(d) < Math.abs(state.multiplier) - 0.005;
  $("printable").classList.toggle("warn", held);
  $("printable").textContent = held
    ? `Depth is held at ${d.toFixed(2)}: any deeper and the wall would lean more than ${MUG_GEOMETRY.maxOverhangDeg}° from upright, which clay cannot print. For a deeper wave, use fewer waves or a taller, narrower mug.`
    : `Printable: the wall leans at most ${Math.round(s.overhangDeg)}° from upright (the limit is ${MUG_GEOMETRY.maxOverhangDeg}°). Holds is filled to 1 cm under the rim.`;
  dimBox.scale.set(state.width, state.height, state.width);
  dimBox.position.set(0, state.height / 2, 0);
  dims.set(dimBox, { widthMm: state.width, heightMm: state.height });
  frame(!framed);
  framed = true;

  // the same mug priced both ways, so the difference the handle makes shows
  const priceOf = (handle) => mugPrice(s, { width: state.width, height: state.height, handle }, state.clay, state.glaze, MUG_PRICING);
  const withH = priceOf(true), withoutH = priceOf(false);
  const pb = state.handle ? withH : withoutH;
  $("handle-yes").textContent = `${aud(roundPrice(withH.total))} · made separately, attached by hand`;
  $("handle-no").textContent = `${aud(roundPrice(withoutH.total))} · a cup to hold in both hands`;
  $("handle-out").textContent = `+${aud(withH.handle)}`;
  current = { model, pb };
  $("price").textContent = `${aud(roundPrice(pb.total))} AUD`;
  $("price-sub").textContent = MUG_PRICING.gstRegistered ? "incl. GST, plus delivery" : "plus delivery";
  $("summary").innerHTML = specs().map((x) => `<li>${x}</li>`).join("");
  renderBreakdown(pb);
}

function renderBreakdown(pb) {
  const rows = [];
  let group = "";
  for (const l of pb.lines) {
    if (l.group !== group) { group = l.group; rows.push(`<tr class="group"><td colspan="2">${group}</td></tr>`); }
    rows.push(`<tr><td>${l.label}${l.detail ? `<div class="detail">${l.detail}</div>` : ""}</td><td class="amt">${aud(l.amount)}</td></tr>`);
  }
  rows.push(`<tr class="group"><td colspan="2">Price</td></tr>`);
  rows.push(`<tr><td>Cost</td><td class="amt">${aud(pb.cost)}</td></tr>`);
  rows.push(`<tr><td>Margin<div class="detail">${pct(MUG_PRICING.margin)} of the price</div></td><td class="amt">${aud(pb.margin)}</td></tr>`);
  rows.push(`<tr><td>Payment fees</td><td class="amt">${aud(pb.fees)}</td></tr>`);
  if (pb.gst) rows.push(`<tr><td>GST</td><td class="amt">${aud(pb.gst)}</td></tr>`);
  if (pb.handle) rows.push(`<tr><td>Handle<div class="detail">Made separately and attached by hand</div></td><td class="amt">${aud(pb.handle)}</td></tr>`);
  rows.push(`<tr class="total"><td>Price${MUG_PRICING.gstRegistered ? "" : " (GST not charged)"}</td><td class="amt">${aud(pb.total)}</td></tr>`);
  $("breakdown").innerHTML = rows.join("");
}

// the two grips of the wave: x, y of each, enough to rebuild it
// "2.5 waves": how many times the wall swells from foot to rim
function waveWords() {
  const n = bulges(state.sine);
  return `${n.toFixed(n < 10 ? 1 : 0).replace(/\.0$/, "")} ${Math.abs(n - 1) < 0.05 ? "wave" : "waves"}`;
}
const sineCode = () => { const S = state.sine; return [S.crestX, S.crestY, S.crossX, S.crossY].map((v) => v.toFixed(3)).join(", "); };

function specs() {
  return [
    `${cm(state.width)} wide × ${cm(state.height)} high`,
    `${waveWords()}, depth ${depth().toFixed(2)} (wave ${sineCode()})`,
    state.handle ? "With a handle, made separately and attached by hand" : "Without a handle",
    state.clay.name,
    `${state.glaze.name} glaze`,
  ];
}

// ---------------------------------------------------------------- basket
function thumbnail(size = 240) {
  dims.without(() => renderer.render(scene, camera));
  const src = renderer.domElement;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  ctx.fillStyle = getComputedStyle(viewer).getPropertyValue("--viewer-flat").trim() || "#1b1a17";
  ctx.fillRect(0, 0, size, size);
  const s = Math.min(src.width, src.height);
  ctx.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL("image/jpeg", 0.8);
}

let addedTimer = 0;
$("add").addEventListener("click", () => {
  // On a page shared on its own there is no basket: the button opens an
  // email to the studio with the design written out.
  if ($("add").dataset.order === "email") {
    const request = document.getElementById("special-request")?.value.trim();
    const lines = [
      "Hello, I would like to order this mug:",
      "",
      ...specs().map((x) => `- ${x}`),
      `- Price shown: ${aud(roundPrice(current.pb.total))} AUD`,
      ...(request ? ["", `My requests: ${request}`] : []),
      ...(pending.list().length ? ["", `${attachLine(pending.list())} (attached to this email)`] : []),
    ];
    location.href = `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent("Mug order")}&body=${encodeURIComponent(lines.join("\n"))}`;
    return;
  }
  saveToBasket({
    settings: settings(),
    code: `mug/w${state.width}/h${state.height}/s${sineCode().replace(/, /g, "-")}/m${depth().toFixed(2)}/${state.handle ? "handle" : "cup"}/${state.clay.id}/${state.glaze.id}`,
    title: "Mug",
    price: roundPrice(current.pb.total),
    thumb: thumbnail(),
    href: "products/mugs.html",
    specs: specs(),
  });
  const el = $("added");
  el.hidden = false;
  clearTimeout(addedTimer);
  addedTimer = setTimeout(() => (el.hidden = true), 6000);
});

// -------------------------------------------------------------------- go
renderSwatches("clays", CLAYS, "clay");
renderSwatches("glazes", GLAZES, "glaze");
resize();
update();
setUpEdit();
