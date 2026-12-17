// The mug designer: 3D preview, Grasshopper-style sliders, price, basket.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  MUG_LIMITS as L, MUG_GRAPHS, MUG_GEOMETRY, MUG_PRICING, MUG_COPY, CLAYS, GLAZES,
} from "./mug-config.js";
import { buildMug } from "./mug-geometry.js";
import { mugPrice, roundPrice } from "./mug-pricing.js";
import { setBackgroundTint } from "./site.js";
import { basket } from "./basket.js";
import { ORDER_EMAIL } from "./config.js";
import { addLayerLines } from "./layerLines.js";
import { candleMaterial } from "./candle-material.js";
import { dimensionLines } from "./dimensionLines.js";

const $ = (id) => document.getElementById(id);
const aud = (x) => "$" + Math.round(x).toLocaleString("en-AU");
const cm = (mm) => `${(mm / 10).toFixed(1).replace(/\.0$/, "")} cm`;
const pct = (x) => `${Math.round(x * 100)}%`;

// The four sliders, in the order of the Grasshopper script, opening on its values.
const SLIDERS = [
  { key: "width", name: "Width", range: L.widthMm, digits: 0, unit: "mm", label: "Width, at the widest point" },
  { key: "height", name: "Height", range: L.heightMm, digits: 0, unit: "mm", label: "Height" },
  { key: "waves", name: "Sine wave", range: L.waves, digits: 2, unit: "", label: "Sine wave: bulges up the wall" },
  { key: "multiplier", name: "Multiplier", range: L.multiplier, digits: 3, unit: "", label: "Linear multiplier: depth of the bulge" },
];
const DEFAULTS = Object.fromEntries(SLIDERS.map((s) => [s.key, s.range.default]));

const state = {
  ...DEFAULTS,
  handle: true,
  clay: CLAYS[0],
  glaze: GLAZES.find((g) => g.id === "brown") ?? GLAZES[0],
};

$("care").textContent = MUG_COPY.care;
$("variability-checkout").textContent = MUG_COPY.variability;
$("shipping").textContent = MUG_COPY.shipping;

// ------------------------------------------------------------- controls
const rows = {};
for (const s of SLIDERS) {
  const row = document.createElement("div");
  row.className = "gh-slider";
  const id = `gh-${s.key}`;
  row.innerHTML = `<label class="gh-name" for="${id}">${s.name}</label>
    <div class="gh-rail">
      <input type="range" id="${id}" aria-label="${s.label}" />
      <span class="gh-grip" aria-hidden="true"></span>
      <output class="gh-val" for="${id}"></output>
    </div>
    <span class="gh-nub" aria-hidden="true"></span>`;
  const input = row.querySelector("input");
  Object.assign(input, { min: s.range.min, max: s.range.max, step: s.range.step, value: state[s.key] });
  input.addEventListener("input", () => { state[s.key] = +input.value; update(); });
  // a double click on the name sets that one slider back, as typing its value would
  row.querySelector(".gh-name").addEventListener("dblclick", () => { state[s.key] = DEFAULTS[s.key]; syncSliders(); update(); });
  rows[s.key] = { row, input, out: row.querySelector("output"), s };
  $("gh-sliders").appendChild(row);
}

function syncSliders() {
  for (const { row, input, out, s } of Object.values(rows)) {
    input.value = state[s.key];
    const p = (state[s.key] - s.range.min) / (s.range.max - s.range.min);
    row.style.setProperty("--p", `${(p * 100).toFixed(2)}%`);
    row.dataset.flip = String(p > 0.62);
    out.innerHTML = `${state[s.key].toFixed(s.digits)}${s.unit ? `<small>${s.unit}</small>` : ""}`;
    input.setAttribute("aria-valuetext", `${state[s.key].toFixed(s.digits)} ${s.unit}`.trim());
  }
  const atDefault = SLIDERS.every((s) => Math.abs(state[s.key] - DEFAULTS[s.key]) < 1e-9);
  $("defaults").dataset.atDefault = String(atDefault);
}

$("defaults").addEventListener("click", () => {
  Object.assign(state, DEFAULTS);
  syncSliders();
  update();
});

for (const b of document.querySelectorAll("#handles .mode-btn")) {
  b.addEventListener("click", () => {
    state.handle = b.dataset.handle === "yes";
    for (const o of document.querySelectorAll("#handles .mode-btn")) o.setAttribute("aria-checked", String(o === b));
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
key.position.set(-1, 1.6, 1.1).multiplyScalar(600);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -200, right: 200, top: 200, bottom: -200, near: 100, far: 2000 });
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
floor.scale.setScalar(500);
floor.receiveShadow = true;
scene.add(floor);

let view = "side";
const TARGET = new THREE.Vector3();
function frame() {
  const H = L.heightMm.max, W = L.widthMm.max + 50;
  const size = Math.max(H, W);
  const dist = view === "above" ? size * 2.3 : size * 2.6;
  TARGET.set(0, view === "above" ? state.height * 0.6 : H * 0.4, 0);
  controls.target.copy(TARGET);
  const dir = view === "above" ? new THREE.Vector3(0.001, 1, 0.001)
    : view === "section" ? new THREE.Vector3(0, 0.02, 1)
    : new THREE.Vector3(0.5, 0.32, 0.84);
  camera.position.copy(TARGET).addScaledVector(dir.normalize(), dist);
  controls.minDistance = size * 0.9;
  controls.maxDistance = size * 6;
  controls.update();
  // "Profile" looks straight at the side, so the outline is the script's curve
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
    frame();
  });
}
const dims = dimensionLines({ scene, camera, viewer });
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
function update() {
  syncSliders();
  const model = buildMug({
    width: state.width, height: state.height, waves: state.waves, multiplier: state.multiplier, handle: state.handle,
  }, MUG_GRAPHS, MUG_GEOMETRY);
  body.geometry.dispose();
  body.geometry = toGeometry(model);

  look.uClay.value.set(state.clay.color);
  look.uGlaze.value.set(state.glaze.color);
  setBackgroundTint(state.glaze.color);
  document.documentElement.style.setProperty("--glaze", state.glaze.color);
  document.documentElement.style.setProperty("--clay", state.clay.color);

  const s = model.stats;
  $("readout").innerHTML = [
    ["Holds", `${Math.round(s.capacityMl / 10) * 10} ml`],
    ["Rim", cm(s.rimMm)],
    ["Foot", cm(s.footMm)],
    ["Steepest", `${Math.round(s.overhangDeg)}°`],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  const steep = s.overhangDeg > MUG_GEOMETRY.maxOverhangDeg;
  $("printable").classList.toggle("warn", steep);
  $("printable").textContent = steep
    ? `The wall leans out ${Math.round(s.overhangDeg)}° from upright. Past about ${MUG_GEOMETRY.maxOverhangDeg}° the clay can sag as it prints; the studio will check it with you before printing.`
    : `Printable: the wall leans out at most ${Math.round(s.overhangDeg)}° from upright. Holds is filled to 1 cm under the rim.`;
  dims.set(body, { widthMm: s.maxWidthMm, heightMm: s.heightMm });

  const P = state.handle ? MUG_PRICING : { ...MUG_PRICING, labour: MUG_PRICING.labour.filter((l) => !l.handle) };
  const pb = mugPrice(s, state.clay, state.glaze, P);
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
  rows.push(`<tr class="total"><td>Price${MUG_PRICING.gstRegistered ? "" : " (GST not charged)"}</td><td class="amt">${aud(pb.total)}</td></tr>`);
  $("breakdown").innerHTML = rows.join("");
}

function specs() {
  return [
    `${cm(state.width)} wide × ${cm(state.height)} high`,
    `Sine wave ${state.waves.toFixed(2)}, multiplier ${state.multiplier.toFixed(3)}`,
    state.handle ? "With a handle" : "Without a handle",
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
    ];
    location.href = `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent("Mug order")}&body=${encodeURIComponent(lines.join("\n"))}`;
    return;
  }
  basket.add({
    code: `mug/w${state.width}/h${state.height}/s${state.waves.toFixed(2)}/m${state.multiplier.toFixed(3)}/${state.handle ? "handle" : "cup"}/${state.clay.id}/${state.glaze.id}`,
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
frame();
update();
