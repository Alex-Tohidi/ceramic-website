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
};
const heightOf = (d) => Math.round(d * L.heightPerDiameter);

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
dia.addEventListener("input", () => { state.diameter = +dia.value; update(); });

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
const windowMat = new THREE.MeshBasicMaterial({ color: 0x0d0c0b, side: THREE.DoubleSide });
const tower = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat);
const windows = new THREE.Mesh(new THREE.BufferGeometry(), windowMat);
scene.add(tower, windows);

// floor, and the pool of light the lamp under the tower throws through the arches
const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
floor.scale.setScalar(2400);
scene.add(floor);
const pool = new THREE.Mesh(
  new THREE.CircleGeometry(1, 64),
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(0xffc77a) }, uStrength: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec2 vUv; uniform vec3 uColor; uniform float uStrength; void main(){ float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(uColor, uStrength * pow(1.0 - clamp(d,0.0,1.0), 2.0)); }",
  }),
);
pool.rotation.x = -Math.PI / 2;
pool.position.y = 0.5;
scene.add(pool);
const inner = new THREE.PointLight(0xffc98a, 0, 0, 2);
scene.add(inner);

const MAX_H = heightOf(L.diameterMm.max);
const TARGET = new THREE.Vector3(0, MAX_H * 0.45, 0);
let view = "side";
function frame() {
  const dist = MAX_H * (view === "above" ? 1.5 : 2.3);
  controls.target.copy(TARGET);
  const dir = view === "above" ? new THREE.Vector3(0.001, 1, 0.001)
    : view === "night" ? new THREE.Vector3(0.35, 0.12, 0.93)
    : new THREE.Vector3(0.5, 0.22, 0.84);
  camera.position.copy(TARGET).addScaledVector(dir.normalize(), dist);
  controls.minDistance = MAX_H * 0.8;
  controls.maxDistance = MAX_H * 6;
  camera.updateProjectionMatrix();
  controls.update();
  lighting();
}

function lighting() {
  const night = view === "night";
  const lit = night && state.light.amount > 0;
  hemi.intensity = night ? 0.18 : 0.8;
  key.intensity = night ? 0.05 : 2.6;
  rim.intensity = night ? 0.3 : 0.9;
  renderer.toneMappingExposure = night ? 1.2 : 1;
  windowMat.color.set(lit ? 0xffcf8c : 0x0d0c0b);
  const h = heightOf(state.diameter);
  inner.intensity = lit ? h * h * 0.25 : 0;
  inner.position.set(0, h * 0.18, 0);
  pool.material.uniforms.uStrength.value = lit ? 0.55 : 0;
  pool.scale.setScalar(state.diameter * 1.6);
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
  const h = heightOf(d);
  const model = buildTower({ frequency: state.frequency, diameter: d, height: h, glaze: state.glaze.color });
  tower.geometry.dispose();
  tower.geometry = model.geometry;
  windows.geometry.dispose();
  windows.geometry = model.windowGeometry;
  lighting();
  setBackgroundTint(state.glaze.color);
  document.documentElement.style.setProperty("--glaze", state.glaze.color);
  document.documentElement.style.setProperty("--clay", "#ecebe6");

  $("freq-out").textContent = state.frequency;
  $("dia-out").textContent = cm(d);
  $("dims").innerHTML = `Ø ${cm(d)} · H ${cm(h)}<br>${state.frequency} levels · ${model.openings} arched openings`;

  const pb = babelPrice({ frequency: state.frequency, diameterMm: d, glaze: state.glaze, light: state.light }, BABEL_PRICING, L.diameterMm.max);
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
    `Ø ${cm(state.diameter)} × ${cm(heightOf(state.diameter))} high`,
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
    code: `babel/f${state.frequency}/d${state.diameter}/${state.glaze.id}/${state.light.id}`,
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
resize();
frame();
update();
