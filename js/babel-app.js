// The Babel in Bloom configurator: 3D preview, controls, price, basket.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { BABEL_LIMITS as L, BABEL_GLAZES, BABEL_LIGHTS, BABEL_PRICING, BABEL_COPY } from "./babel-config.js";
import { babelPrice, roundPrice } from "./babel-pricing.js";
import { buildTower } from "./babel-geometry.js";
import { babelMaterial } from "./babel-material.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { setBackgroundTint } from "./site.js";
import { startSettings, within, byId, saveToBasket, setUpEdit } from "./basket-edit.js";
import { addLayerLines } from "./layerLines.js";
import { dimensionLines } from "./dimensionLines.js";

const $ = (id) => document.getElementById(id);
const aud = (x) => "$" + Math.round(x).toLocaleString("en-AU");
const cm = (mm) => `${(mm / 10).toFixed(1).replace(/\.0$/, "")} cm`;

const state = {
  frequency: L.frequency.default,
  diameter: L.diameterMm.default,
  glaze: BABEL_GLAZES[0],
  light: BABEL_LIGHTS[1],
  height: null, // null: follow the standard height for the diameter
};
const PHI = L.height.minPerDiameter;
const minHeight = (d) => Math.ceil((d * PHI) / L.height.step) * L.height.step;
const heightOf = () => state.height ?? minHeight(state.diameter);

// Opened from the basket to change an item: start from its saved settings
// (js/basket-edit.js). Older items without them are read from the design code.
{
  const s = startSettings("babel", (code) => {
    const p = code.split("/");
    if (p[0] !== "babel" || p.length < 6) return null;
    const d = +p[2].slice(1), h = +p[3].slice(1);
    return { frequency: p[1].slice(1), diameter: d, height: h > minHeight(d) ? h : null, glaze: p[4], light: p[5] };
  });
  if (s) {
    state.frequency = Math.round(within(s.frequency, L.frequency, state.frequency));
    state.diameter = within(s.diameter, L.diameterMm, state.diameter);
    state.height = s.height == null ? null : within(s.height, { min: minHeight(state.diameter), max: L.height.maxMm }, null);
    state.glaze = byId(BABEL_GLAZES, s.glaze, state.glaze);
    state.light = byId(BABEL_LIGHTS, s.light, state.light);
  }
}
const settings = () => ({
  product: "babel", frequency: state.frequency, diameter: state.diameter, height: state.height,
  glaze: state.glaze.id, light: state.light.id,
});

for (const id of ["variability-checkout"]) $(id).textContent = BABEL_COPY.variability;
$("shipping").textContent = BABEL_COPY.shipping;
$("timeline").textContent = BABEL_COPY.timeline;

// ------------------------------------------------------------- controls
const freq = $("freq");
Object.assign(freq, { min: L.frequency.min, max: L.frequency.max, step: 1, value: state.frequency });
$("freq-min").textContent = L.frequency.min;
$("freq-max").textContent = L.frequency.max;
freq.addEventListener("input", () => { state.frequency = +freq.value; update(); });

const dia = $("dia");
Object.assign(dia, { min: L.diameterMm.min, max: L.diameterMm.max, step: L.diameterMm.step, value: state.diameter });
$("dia-min").textContent = cm(L.diameterMm.min);
$("dia-max").textContent = cm(L.diameterMm.max);
dia.addEventListener("input", () => { state.diameter = +dia.value; syncHeight(); update(); });

const hgt = $("height");
Object.assign(hgt, { max: L.height.maxMm, step: L.height.step });
$("h-max").textContent = cm(L.height.maxMm);
hgt.addEventListener("input", () => {
  const v = +hgt.value;
  state.height = v <= minHeight(state.diameter) ? null : v;
  syncHeight();
  update();
});
$("height-reset").addEventListener("click", () => { state.height = null; syncHeight(); update(); });
function syncHeight() {
  const min = minHeight(state.diameter);
  if (state.height !== null && state.height < min) state.height = null;
  hgt.min = min;
  hgt.value = heightOf();
  $("h-min").textContent = cm(min);
  $("h-note").textContent = state.height === null ? "standard: golden ratio" : "";
  $("height-reset").hidden = state.height === null;
}

function renderGlazes() {
  const box = $("glazes");
  box.innerHTML = "";
  for (const g of BABEL_GLAZES) {
    const b = document.createElement("button");
    b.className = "swatch";
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(g === state.glaze));
    b.title = g.note;
    b.innerHTML = `<span class="dot" style="background:linear-gradient(0deg, ${g.color} 35%, #f2f0ea)"></span>${g.name}${g.surcharge ? ` <span class="extra">+${aud(g.surcharge)}</span>` : ""}`;
    b.addEventListener("click", () => { state.glaze = g; renderGlazes(); update(); });
    box.appendChild(b);
  }
}

function renderLights() {
  const box = $("lights");
  box.innerHTML = "";
  for (const l of BABEL_LIGHTS) {
    const b = document.createElement("button");
    b.className = "mode-btn";
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(l === state.light));
    const icon = l.amount
      ? `<svg viewBox="0 0 40 28" aria-hidden="true"><path class="c" d="M12 24h16l-2-8h-12zM14 16h12l-1.5-6h-9zM16.5 10h7l-1-5h-5z"/><ellipse cx="20" cy="25" rx="13" ry="2.6" fill="#ffd9a0"/></svg>`
      : `<svg viewBox="0 0 40 28" aria-hidden="true"><path class="c" d="M12 24h16l-2-8h-12zM14 16h12l-1.5-6h-9zM16.5 10h7l-1-5h-5z"/></svg>`;
    b.innerHTML = `${icon}<span>${l.name}${l.amount ? ` <span class="extra">+${aud(l.amount)}</span>` : ""}<small>${l.note}</small></span>`;
    b.addEventListener("click", () => { state.light = l; renderLights(); update(); });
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
const camera = new THREE.PerspectiveCamera(30, 1, 10, 30000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minPolarAngle = 0;
controls.maxPolarAngle = Math.PI * 0.53; // down to just under the floor line

// A soft studio room for the glaze to reflect, as in the studio renders.
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const hemi = new THREE.HemisphereLight(0xfff8ee, 0x5a4a3c, 0.5);
const key = new THREE.DirectionalLight(0xffffff, 2.4);
key.position.set(-1, 1.5, 1.1).multiplyScalar(2000);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -900, right: 900, top: 900, bottom: -900, near: 500, far: 6000 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 1.5;
key.shadow.radius = 4;
const rim = new THREE.DirectionalLight(0xffe2c4, 0.9);
rim.position.set(1.2, 0.5, -1);
scene.add(hemi, key, rim);

const { material: bodyMat, uniforms: look } = babelMaterial();
addLayerLines(bodyMat, { layerMm: 1.35, strength: 0.4 });
const tower = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat);
tower.castShadow = true;
tower.receiveShadow = true;
scene.add(tower);

// floor
// A dark floor for the tower's shadow, fading out into the room, so it has no edge
const fade = document.createElement("canvas");
fade.width = fade.height = 256;
{
  const g = fade.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.2, "#aaa");
  grad.addColorStop(0.55, "#333");
  grad.addColorStop(0.85, "#000");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
}
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(1, 64),
  new THREE.MeshLambertMaterial({ color: 0x2a2622, transparent: true, alphaMap: new THREE.CanvasTexture(fade), depthWrite: false }),
);
floor.rotation.x = -Math.PI / 2;
floor.scale.setScalar(1500);
floor.receiveShadow = true;
scene.add(floor);
// The light: a round LED in the base shining up the hollow tower. The inside
// of every wall glows in the shader (js/babel-material.js); outside, a warm
// pool of light falls on the floor from the lowest arches.
const pool = new THREE.Mesh(
  new THREE.CircleGeometry(1, 64),
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, // plain alpha: the canvas is see-through to the page
    uniforms: { uColor: { value: new THREE.Color(0xffa850) }, uStrength: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 uColor; uniform float uStrength; varying vec2 vUv; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(uColor, clamp(uStrength * pow(1.0 - clamp(d, 0.0, 1.0), 2.2), 0.0, 1.0)); }",
  }),
);
pool.rotation.x = -Math.PI / 2;
pool.position.y = 0.5;
scene.add(pool);

const MAX_H = L.height.maxMm;
const TARGET = new THREE.Vector3(0, MAX_H * 0.45, 0);
let view = "side";
function frame() {
  // from above: close over the top of this tower, to look down into the cells
  const dist = view === "above" ? state.diameter * 2.6 : MAX_H * 2.35;
  TARGET.y = view === "above" ? heightOf() * 0.7 : MAX_H * 0.44;
  controls.target.copy(TARGET);
  const dir = view === "above" ? new THREE.Vector3(0.001, 1, 0.001)
    : view === "night" ? new THREE.Vector3(0.35, 0.12, 0.93)
    : new THREE.Vector3(0.5, 0.22, 0.84);
  camera.position.copy(TARGET).addScaledVector(dir.normalize(), dist);
  controls.minDistance = state.diameter * 1.2;
  controls.maxDistance = MAX_H * 6;
  camera.updateProjectionMatrix();
  controls.update();
  lighting();
}

function lighting() {
  const night = view === "night";
  const lit = state.light.amount > 0;
  hemi.intensity = night ? 0.05 : 0.5;
  key.intensity = night ? 0.03 : 2.4;
  rim.intensity = night ? 0.12 : 0.9;
  scene.environmentIntensity = night ? 0.05 : 0.35;
  renderer.toneMappingExposure = night ? 1.2 : 1;
  look.uGlow.value = lit ? (night ? 2.6 : 0.3) : 0;
  pool.material.uniforms.uStrength.value = lit ? (night ? 0.55 : 0.12) : 0;
  pool.scale.setScalar(state.diameter * 1.7);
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
renderer.setAnimationLoop(() => { controls.update(); dims.update(); renderer.render(scene, camera); });

// ---------------------------------------------------------------- update
let current = null;
function update() {
  const d = state.diameter;
  const h = heightOf();
  const model = buildTower({ frequency: state.frequency, diameter: d, height: h, baseHeight: L.baseHeightMm });
  look.uGlaze.value.set(state.glaze.color);
  look.uTop.value = h;
  look.uBaseY.value = L.baseHeightMm;
  look.uR.value = d / 2;
  tower.geometry.dispose();
  tower.geometry = model.geometry;
  lighting();
  setBackgroundTint(state.glaze.color);
  document.documentElement.style.setProperty("--glaze", state.glaze.color);
  document.documentElement.style.setProperty("--clay", "#ecebe6");

  $("freq-out").textContent = state.frequency;
  $("dia-out").textContent = cm(d);
  $("h-out").textContent = cm(h);
  dims.set(tower, { widthMm: d, heightMm: h });

  const pb = babelPrice({ frequency: state.frequency, diameterMm: d, heightMm: h, glaze: state.glaze, light: state.light }, BABEL_PRICING, { d: L.quotedDiameterMm, h: L.quotedHeightMm });
  current = { model, pb, h };
  $("price").textContent = `${aud(roundPrice(pb.total))} AUD`;
  $("price-sub").textContent = BABEL_PRICING.gstRegistered ? "incl. GST, plus delivery" : "plus delivery";
  $("summary").innerHTML = specs().map((s) => `<li>${s}</li>`).join("");

  const rows = [];
  let group = "";
  for (const l of pb.lines) {
    if (l.group !== group) { group = l.group; rows.push(`<tr class="group"><td colspan="2">${group}</td></tr>`); }
    rows.push(`<tr><td>${l.label}${l.detail ? `<div class="detail">${l.detail}</div>` : ""}</td><td class="amt">${aud(l.amount)}</td></tr>`);
  }
  if (pb.gst) rows.push(`<tr><td>GST</td><td class="amt">${aud(pb.gst)}</td></tr>`);
  rows.push(`<tr class="total"><td>Price${BABEL_PRICING.gstRegistered ? "" : " (GST not charged)"}<div class="detail">All work at ${aud(BABEL_PRICING.dayRate)} per day</div></td><td class="amt">${aud(pb.total)}</td></tr>`);
  $("breakdown").innerHTML = rows.join("");
}

function specs() {
  return [
    `Frequency ${state.frequency}, ${state.frequency} levels`,
    `Ø ${cm(state.diameter)} × ${cm(heightOf())} high${state.height === null ? " (golden ratio)" : ""}`,
    "Porcelain",
    `${state.glaze.name} glaze, white summit`,
    state.light.amount ? state.light.name : "No light",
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
  saveToBasket({
    settings: settings(),
    code: `babel/f${state.frequency}/d${state.diameter}/h${heightOf()}/${state.glaze.id}/${state.light.id}`,
    title: "Babel in Bloom",
    price: roundPrice(current.pb.total),
    thumb: thumbnail(),
    href: "products/babel-in-bloom.html",
    specs: specs(),
  });
  const el = $("added");
  el.hidden = false;
  clearTimeout(addedTimer);
  addedTimer = setTimeout(() => (el.hidden = true), 6000);
});

// -------------------------------------------------------------------- go
renderGlazes();
renderLights();
syncHeight();
resize();
frame();
update();
setUpEdit();
