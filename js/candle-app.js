// The candle holder configurator: 3D preview, controls, price, basket.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  CANDLE_LIMITS as L, CANDLE_WALL, CANDLE_GEOMETRY, CANDLE_PRESETS,
  CANDLE_PRICING, CANDLE_COPY, CLAYS, GLAZES,
} from "./candle-config.js";
import { buildCandle, wallProfile } from "./candle-geometry.js";
import { candlePrice, roundPrice } from "./candle-pricing.js";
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

// Opens on candle holder 7, as in the owner's toolpath: a curved wall.
const start = CANDLE_PRESETS.find((p) => p.id === "curved");
const state = {
  frequency: L.frequency.default,
  diameter: L.diameterMm.default,
  height: L.heightMm.default,
  bulge: start.bulge,
  lean: start.lean,
  clay: CLAYS[0],
  glaze: GLAZES.find((g) => g.id === "brown") ?? GLAZES[0],
};

// Opened from the basket to change an item: start from its saved settings
// (js/basket-edit.js). Older items without them are read from the design code.
{
  const s = startSettings("candle", (code) => {
    const p = code.split("/");
    const curve = /^c(-?\d+)-(-?\d+)$/.exec(p[4] ?? "");
    if (p[0] !== "candle" || p.length < 7 || !curve) return null;
    return { frequency: p[1].slice(1), diameter: p[2].slice(1), height: p[3].slice(1), bulge: curve[1] / 100, lean: curve[2] / 100, clay: p[5], glaze: p[6] };
  });
  if (s) {
    state.frequency = Math.round(within(s.frequency, L.frequency, state.frequency));
    state.diameter = within(s.diameter, L.diameterMm, state.diameter);
    state.height = within(s.height, L.heightMm, state.height);
    state.bulge = within(s.bulge, { min: 0, max: 1 }, state.bulge);
    state.lean = within(s.lean, { min: -1, max: 1 }, state.lean);
    state.clay = byId(CLAYS, s.clay, state.clay);
    state.glaze = byId(GLAZES, s.glaze, state.glaze);
  }
}
const settings = () => ({
  product: "candle", frequency: state.frequency, diameter: state.diameter, height: state.height,
  bulge: state.bulge, lean: state.lean, clay: state.clay.id, glaze: state.glaze.id,
});

$("variability-checkout").textContent = CANDLE_COPY.variability;
$("shipping").textContent = CANDLE_COPY.shipping;
$("use").textContent = CANDLE_COPY.use;

// ------------------------------------------------------------- controls
function slider(id, range, key, after) {
  const el = $(id);
  Object.assign(el, { min: range.min, max: range.max, step: range.step ?? 1, value: state[key] });
  el.addEventListener("input", () => { state[key] = +el.value; after?.(); update(); });
  return el;
}
slider("freq", L.frequency, "frequency");
$("freq-min").textContent = L.frequency.min;
$("freq-max").textContent = L.frequency.max;
slider("dia", L.diameterMm, "diameter");
$("dia-min").textContent = cm(L.diameterMm.min);
$("dia-max").textContent = cm(L.diameterMm.max);
slider("height", L.heightMm, "height");
$("h-min").textContent = cm(L.heightMm.min);
$("h-max").textContent = cm(L.heightMm.max);

const bulge = slider("bulge", { min: 0, max: 1, step: 0.01 }, "bulge", renderShapes);
const lean = slider("lean", { min: -1, max: 1, step: 0.01 }, "lean", renderShapes);

// Each preset is drawn from the real wall: the section, floor to face.
function silhouette(p) {
  const H = 100, R = 50;
  const prof = wallProfile({ height: H, radius: R, bulge: p.bulge, lean: p.lean }, CANDLE_WALL);
  const pts = [];
  for (let i = 0; i <= 40; i++) pts.push([R * prof.scale(i / 40), (H * i) / 40]);
  const ox = 45, sc = 0.5, base = 60;
  const right = pts.map(([r, y]) => `${(ox + r * sc).toFixed(1)},${(base - y * sc).toFixed(1)}`);
  const left = pts.slice().reverse().map(([r, y]) => `${(ox - r * sc).toFixed(1)},${(base - y * sc).toFixed(1)}`);
  const top = base - H * sc;
  return `<svg viewBox="0 0 90 64" aria-hidden="true"><path d="M${right.join(" L")} L${left.join(" L")} Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.2"/><line x1="${ox - R * sc}" y1="${top}" x2="${ox + R * sc}" y2="${top}" stroke="currentColor" stroke-width="3"/></svg>`;
}
const near = (p) => Math.abs(p.bulge - state.bulge) < 0.005 && Math.abs(p.lean - state.lean) < 0.005;
function renderShapes() {
  const box = $("shapes");
  box.innerHTML = "";
  const presets = [...CANDLE_PRESETS];
  const match = presets.find(near);
  for (const p of presets) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "profile";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(p === match));
    b.innerHTML = `${silhouette(p)}<div class="p-name">${p.name}</div>`;
    b.addEventListener("click", () => {
      Object.assign(state, { bulge: p.bulge, lean: p.lean });
      bulge.value = p.bulge; lean.value = p.lean;
      renderShapes();
      update();
    });
    box.appendChild(b);
  }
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
    const extra = item.surchargePerLoad ? ` <span class="extra">+${aud(item.surchargePerLoad / CANDLE_PRICING.kiln.piecesPerLoad)}</span>` : "";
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
const hemi = new THREE.HemisphereLight(0xfff8ee, 0x5a4a3c, 0.5);
const key = new THREE.DirectionalLight(0xffffff, 2.4);
key.position.set(-1, 1.6, 1.1).multiplyScalar(600);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 100, far: 2000 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.6;
key.shadow.radius = 4;
const rim = new THREE.DirectionalLight(0xffe2c4, 0.9);
rim.position.set(1.2, 0.5, -1);
scene.add(hemi, key, rim);

const layer = CANDLE_PRICING.print.layerHeightMm;
// One piece of clay under one glaze: a single mesh and a single material.
// Bare clay below, the dipped glaze on top (js/candle-material.js).
const { material: bodyMat, uniforms: look } = candleMaterial();
addLayerLines(bodyMat, { layerMm: layer, strength: 0.45 });
const body = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat);
body.castShadow = true;
body.receiveShadow = true;
scene.add(body);

// the candle: a tea light, its flame and the light it gives
const SLAB = CANDLE_GEOMETRY.base.slabMm; // the candle stands on the base slab
const candle = new THREE.Group();
const cup = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 16, 40), new THREE.MeshStandardMaterial({ color: 0xc9c6c0, metalness: 0.8, roughness: 0.35 }));
cup.position.y = 8 + SLAB;
const wax = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 17.5, 1, 40), new THREE.MeshStandardMaterial({ color: 0xf3eee4, roughness: 0.7, emissive: 0xffb060, emissiveIntensity: 0 }));
wax.position.y = 15.6 + SLAB;
const flame = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
flame.scale.set(1, 2.6, 1);
flame.position.y = 25 + SLAB;
const FLAME = 30000; // candela, in millimetre units
const flameLight = new THREE.PointLight(0xffa64d, 0, 0, 2);
flameLight.position.y = 26 + SLAB;
flameLight.castShadow = true;
flameLight.shadow.mapSize.set(1024, 1024);
flameLight.shadow.bias = -0.002;
flameLight.shadow.radius = 3;
candle.add(cup, wax, flame, flameLight);
scene.add(candle);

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
floor.scale.setScalar(700);
floor.receiveShadow = true;
scene.add(floor);

// One camera view, from the side. The candle is lit or put out without
// moving the camera, so the piece stays as the visitor turned it.
let lit = false;
const TARGET = new THREE.Vector3();
function frame() {
  const H = L.heightMm.max;
  const D = L.diameterMm.max;
  TARGET.set(0, H * 0.36, 0);
  controls.target.copy(TARGET);
  camera.position.copy(TARGET).addScaledVector(new THREE.Vector3(0.5, 0.3, 0.84).normalize(), D * 2.5);
  controls.minDistance = D * 0.9;
  controls.maxDistance = D * 7;
  controls.update();
}

function lighting() {
  hemi.intensity = lit ? 0.04 : 0.5;
  key.intensity = lit ? 0.04 : 2.4;
  rim.intensity = lit ? 0.1 : 0.9;
  scene.environmentIntensity = lit ? 0.04 : 0.35;
  flameLight.intensity = lit ? FLAME : 0;
  flame.visible = lit;
  wax.material.emissiveIntensity = lit ? 0.6 : 0;
  renderer.toneMappingExposure = lit ? 1.25 : 1;
}

function resize() {
  const w = viewer.clientWidth, h = viewer.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewer);

// "Side" turns the camera back to the side. The candle button lights the
// candle or puts it out, and leaves the camera where it is.
const sideBtn = document.querySelector('.view-btn[data-view="side"]');
const litBtn = document.querySelector('.view-btn[data-view="lit"]');
sideBtn.addEventListener("click", frame);
litBtn.addEventListener("click", () => {
  lit = !lit;
  litBtn.setAttribute("aria-pressed", String(lit));
  litBtn.textContent = lit ? "Put out the candle" : "Light the candle";
  lighting();
});
const dims = dimensionLines({ scene, camera, viewer });
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  if (flame.visible) {
    const t = clock.getElapsedTime();
    const f = 1 + 0.06 * Math.sin(t * 11) + 0.04 * Math.sin(t * 17.3);
    flameLight.intensity = FLAME * f;
    flame.scale.y = 2.6 * f;
  }
  controls.update();
  dims.update();
  renderer.render(scene, camera);
});

function toGeometry({ positions, indices, glaze }) { // one indexed mesh
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("glaze", new THREE.Float32BufferAttribute(glaze, 1));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- update
let current = null;
function update() {
  const model = buildCandle({
    frequency: state.frequency, diameter: state.diameter, height: state.height,
    bulge: state.bulge, lean: state.lean,
  }, CANDLE_WALL, CANDLE_GEOMETRY);
  body.geometry.dispose();
  body.geometry = toGeometry(model);

  // the glaze over the clay: a little of the body shows through
  look.uClay.value.set(state.clay.color);
  look.uGlaze.value.set(state.glaze.color);
  setBackgroundTint(state.glaze.color);
  document.documentElement.style.setProperty("--glaze", state.glaze.color);
  document.documentElement.style.setProperty("--clay", state.clay.color);

  const s = model.stats;
  $("freq-out").textContent = `${state.frequency} circles`;
  $("dia-out").textContent = cm(state.diameter);
  $("h-out").textContent = cm(state.height);
  $("bulge-out").textContent = state.bulge < 0.005 ? "straight" : pct(state.bulge);
  $("lean-out").textContent = Math.abs(state.lean) < 0.005 ? "upright" : state.lean > 0 ? `${pct(state.lean)} out` : `${pct(-state.lean)} in`;
  $("printable").textContent = `Printable: the wall leans at most ${Math.round(s.overhangDeg)}° from upright. The full curve is the deepest belly that prints at this height.`;
  dims.set(body, { widthMm: s.maxDiameterMm, heightMm: state.height });

  const pb = candlePrice(s, state.clay, state.glaze, CANDLE_PRICING);
  current = { model, pb };
  $("price").textContent = `${aud(roundPrice(pb.total))} AUD`;
  $("price-sub").textContent = CANDLE_PRICING.gstRegistered ? "incl. GST, plus delivery" : "plus delivery";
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
  rows.push(`<tr><td>Margin<div class="detail">${pct(CANDLE_PRICING.margin)} of the price</div></td><td class="amt">${aud(pb.margin)}</td></tr>`);
  rows.push(`<tr><td>Payment fees</td><td class="amt">${aud(pb.fees)}</td></tr>`);
  if (pb.gst) rows.push(`<tr><td>GST</td><td class="amt">${aud(pb.gst)}</td></tr>`);
  rows.push(`<tr class="total"><td>Price${CANDLE_PRICING.gstRegistered ? "" : " (GST not charged)"}</td><td class="amt">${aud(pb.total)}</td></tr>`);
  $("breakdown").innerHTML = rows.join("");
}

function wallWords() {
  const m = CANDLE_PRESETS.find(near);
  if (m) return `${m.name} wall`;
  return `Wall: curve ${pct(state.bulge)}, lean ${state.lean.toFixed(2)}`;
}

function specs() {
  return [
    `Pattern of ${state.frequency} circles`,
    `Ø ${cm(state.diameter)} × ${cm(state.height)} high`,
    wallWords(),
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
      "Hello, I would like to order this candle holder:",
      "",
      ...specs().map((x) => `- ${x}`),
      `- Price shown: ${aud(roundPrice(current.pb.total))} AUD`,
      ...(request ? ["", `My requests: ${request}`] : []),
      ...(pending.list().length ? ["", `${attachLine(pending.list())} (attached to this email)`] : []),
    ];
    location.href = `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent("Candle holder order")}&body=${encodeURIComponent(lines.join("\n"))}`;
    return;
  }
  const r2 = (x) => Math.round(x * 100);
  saveToBasket({
    settings: settings(),
    code: `candle/f${state.frequency}/d${state.diameter}/h${state.height}/c${r2(state.bulge)}-${r2(state.lean)}/${state.clay.id}/${state.glaze.id}`,
    title: "Candle holder",
    price: roundPrice(current.pb.total),
    thumb: thumbnail(),
    href: "products/candle-holder.html",
    specs: specs(),
  });
  const el = $("added");
  el.hidden = false;
  clearTimeout(addedTimer);
  addedTimer = setTimeout(() => (el.hidden = true), 6000);
});

// -------------------------------------------------------------------- go
renderShapes();
renderSwatches("clays", CLAYS, "clay");
renderSwatches("glazes", GLAZES, "glaze");
resize();
frame();
lighting();
update();
setUpEdit();
