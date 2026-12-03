// The Babel in Bloom configurator: 3D preview, controls, price, basket.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { BABEL_LIMITS as L, BABEL_GLAZES, BABEL_LIGHTS, BABEL_PRICING, BABEL_COPY } from "./babel-config.js";
import { babelPrice, roundPrice } from "./babel-pricing.js";
import { buildTower } from "./babel-geometry.js";
import { setBackgroundTint } from "./site.js";
import { basket } from "./basket.js";
import { addLayerLines } from "./layerLines.js";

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

for (const id of ["variability-preview", "variability-checkout"]) $(id).textContent = BABEL_COPY.variability;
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
viewer.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 10, 30000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minPolarAngle = 0;
controls.maxPolarAngle = Math.PI * 0.53; // down to just under the floor line

const hemi = new THREE.HemisphereLight(0xfff8ee, 0x5a4a3c, 0.8);
const key = new THREE.DirectionalLight(0xffffff, 2.6);
key.position.set(-1, 1.5, 1.1);
const rim = new THREE.DirectionalLight(0xffe2c4, 0.9);
rim.position.set(1.2, 0.5, -1);
scene.add(hemi, key, rim);

const bodyMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
addLayerLines(bodyMat, { layerMm: 1.35, strength: 0.4 });
const tower = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat);
scene.add(tower);

// floor
const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
floor.scale.setScalar(2400);
scene.add(floor);
// The light: a round LED in the base shining up the hollow tower. Drawn as a
// column of warm point lights on the axis, so the inside of every wall
// glows and the light comes out through the arches and the open cells.
const glow = Array.from({ length: 5 }, () => new THREE.PointLight(0xffc27a, 0, 0, 2));
scene.add(...glow);
const warmFill = new THREE.AmbientLight(0xffb870, 0);
scene.add(warmFill);

const MAX_H = L.height.maxMm;
const TARGET = new THREE.Vector3(0, MAX_H * 0.45, 0);
let view = "side";
function frame() {
  // from above: close over the top of this tower, to look down into the cells
  const dist = view === "above" ? state.diameter * 2.6 : MAX_H * 2.1;
  TARGET.y = view === "above" ? heightOf() * 0.7 : MAX_H * 0.4;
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
  hemi.intensity = night ? 0.12 : 0.8;
  key.intensity = night ? 0.04 : 2.6;
  rim.intensity = night ? 0.2 : 0.9;
  renderer.toneMappingExposure = night ? 1.25 : 1;
  const h = heightOf();
  const base = L.baseHeightMm;
  const r = state.diameter / 2;
  glow.forEach((l, i) => {
    const f = (i + 0.3) / glow.length;
    l.position.set(0, base + (h - base) * f * 0.9, 0);
    // stronger low down, where the walls are wide; a little in daylight too
    l.intensity = lit ? r * r * (night ? 5 : 2) * (1 - f * 0.6) : 0;
  });
  warmFill.intensity = lit && night ? 0.08 : 0;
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
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

// ---------------------------------------------------------------- update
let current = null;
function update() {
  const d = state.diameter;
  const h = heightOf();
  const model = buildTower({ frequency: state.frequency, diameter: d, height: h, baseHeight: L.baseHeightMm, glaze: state.glaze.color });
  tower.geometry.dispose();
  tower.geometry = model.geometry;
  lighting();
  setBackgroundTint(state.glaze.color);
  document.documentElement.style.setProperty("--glaze", state.glaze.color);
  document.documentElement.style.setProperty("--clay", "#ecebe6");

  $("freq-out").textContent = state.frequency;
  $("dia-out").textContent = cm(d);
  $("h-out").textContent = cm(h);
  $("dims").innerHTML = `Ø ${cm(d)} · H ${cm(h)}<br>${state.frequency} levels · ${model.openings} arched openings`;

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
  renderer.render(scene, camera);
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
  basket.add({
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
