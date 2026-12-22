// The wall piece configurator: 3D preview on a wall, controls, price, basket.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  WALL_LIMITS as L, WALL_GEOMETRY, WALL_PRICING, WALL_COPY, CLAYS, GLAZES,
  wallMaxFrequency, wallPiecesPerLoad,
} from "./wall-config.js";
import { buildWall } from "./wall-geometry.js";
import { wallPrice, roundPrice } from "./wall-pricing.js";
import { setBackgroundTint } from "./site.js";
import { startSettings, within, byId, saveToBasket, setUpEdit } from "./basket-edit.js";
import { ORDER_EMAIL } from "./config.js";
import { wallMaterial } from "./wall-material.js";
import { dimensionLines } from "./dimensionLines.js";

const $ = (id) => document.getElementById(id);
const aud = (x) => "$" + Math.round(x).toLocaleString("en-AU");
const cm = (mm) => `${(mm / 10).toFixed(1).replace(/\.0$/, "")} cm`;
const pct = (x) => `${Math.round(x * 100)}%`;

// Opens on Alter 8: frequency 8 in copper green on porcelain.
const state = {
  frequency: L.frequency.default,
  diameter: L.diameterMm.default,
  thickness: L.thicknessMm.default,
  clay: CLAYS[0],
  glaze: GLAZES.find((g) => g.id === "green") ?? GLAZES[0],
};

// Opened from the basket to change an item: start from its saved settings
// (js/basket-edit.js). Older items without them are read from the design code.
{
  const s = startSettings("wall", (code) => {
    const p = code.split("/");
    if (p[0] !== "wall" || p.length < 6) return null;
    return { frequency: p[1].slice(1), diameter: p[2].slice(1), thickness: p[3].slice(1), clay: p[4], glaze: p[5] };
  });
  if (s) {
    state.frequency = Math.round(within(s.frequency, L.frequency, state.frequency));
    state.diameter = within(s.diameter, L.diameterMm, state.diameter);
    state.thickness = within(s.thickness, L.thicknessMm, state.thickness);
    state.clay = byId(CLAYS, s.clay, state.clay);
    state.glaze = byId(GLAZES, s.glaze, state.glaze);
  }
}
const settings = () => ({
  product: "wall", frequency: state.frequency, diameter: state.diameter, thickness: state.thickness,
  clay: state.clay.id, glaze: state.glaze.id,
});

$("variability-checkout").textContent = WALL_COPY.variability;
$("shipping").textContent = WALL_COPY.shipping;
$("use").textContent = WALL_COPY.use;

// ------------------------------------------------------------- controls
function slider(id, range, key, after) {
  const el = $(id);
  Object.assign(el, { min: range.min, max: range.max, step: range.step ?? 1, value: state[key] });
  el.addEventListener("input", () => { state[key] = +el.value; after?.(); schedule(); });
  return el;
}
const freq = slider("freq", L.frequency, "frequency");
$("freq-min").textContent = L.frequency.min;
slider("dia", L.diameterMm, "diameter", fitFrequency);
$("dia-min").textContent = cm(L.diameterMm.min);
$("dia-max").textContent = cm(L.diameterMm.max);
slider("thick", L.thicknessMm, "thickness");
$("t-min").textContent = cm(L.thicknessMm.min);
$("t-max").textContent = cm(L.thicknessMm.max);

// Smaller pieces offer fewer loops, so the face never closes up.
function fitFrequency() {
  const max = wallMaxFrequency(state.diameter);
  freq.max = max;
  $("freq-max").textContent = max;
  if (state.frequency > max) state.frequency = max;
  freq.value = state.frequency;
  $("freq-note").textContent = max < L.frequency.max
    ? `Up to ${max} loops at ${cm(state.diameter)} across; a larger piece takes more.`
    : `Every pattern, ${L.frequency.min} to ${max}, at this size.`;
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
    const extra = item.surchargePerLoad ? ` <span class="extra">+${aud(item.surchargePerLoad / wallPiecesPerLoad(state.diameter, state.thickness))}</span>` : "";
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
const camera = new THREE.PerspectiveCamera(30, 1, 40, 20000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
// it hangs on a wall: look at it from the front half only
controls.minAzimuthAngle = -1.25;
controls.maxAzimuthAngle = 1.25;
controls.minPolarAngle = Math.PI * 0.2;
controls.maxPolarAngle = Math.PI * 0.8;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
const hemi = new THREE.HemisphereLight(0xfff6ea, 0x3a3029, 0.1);
// The light: a spot high above and a little in front of the wall, aimed
// down at the piece. It is not drawn; only its light and shadows show,
// grazing the ribs and throwing their shadows down the wall.
const spot = new THREE.SpotLight(0xfff1df, 0, 0, 0.24, 1, 0);
spot.castShadow = true;
spot.shadow.mapSize.set(2048, 2048);
spot.shadow.bias = -0.0002;
spot.shadow.normalBias = 0.5;
spot.shadow.radius = 5;
spot.shadow.camera.near = 200;
spot.shadow.camera.far = 4000;
const fill = new THREE.DirectionalLight(0xdfe6ff, 0.12); // a little sky from the room
fill.position.set(1, 0.2, 1.5);
scene.add(hemi, spot, spot.target, fill);

// the wall: warm, dark plaster that catches the light and the shadows
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(6000, 6000),
  new THREE.MeshStandardMaterial({ color: 0x2c2722, roughness: 0.96, metalness: 0, envMapIntensity: 0.25 }),
);
wall.position.z = -0.6;
wall.receiveShadow = true;
scene.add(wall);

// One piece of clay under one glaze: a single mesh and a single material.
const { material: bodyMat, uniforms: look } = wallMaterial({ layerMm: WALL_PRICING.print.layerHeightMm });
const body = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat);
body.castShadow = true;
body.receiveShadow = true;
// built lying flat, front up: turn it so the front faces the room
body.rotation.x = Math.PI / 2;
scene.add(body);

const CENTRE = new THREE.Vector3(0, 0, 0);
function placeLight() {
  const D = state.diameter;
  // about 55° above level, slightly to the left, as a picture light would
  spot.position.set(-0.25 * D - 120, 1.35 * D + 900, 0.95 * D + 620);
  spot.target.position.set(0, -0.05 * D, 0);
  spot.intensity = 7;
  spot.target.updateMatrixWorld();
}

let view = "front";
function frame() {
  const D = state.diameter;
  const dist = view === "close" ? D * 1.5 + 60 : D * 2.6 + 260;
  const target = view === "close"
    ? new THREE.Vector3(state.diameter * 0.18, state.diameter * 0.12, state.thickness / 2)
    : CENTRE.clone().setZ(state.thickness / 2);
  controls.target.copy(target);
  const dir = view === "close" ? new THREE.Vector3(-0.42, 0.22, 0.88)
    : new THREE.Vector3(0.05, 0.08, 1);
  camera.position.copy(target).addScaledVector(dir.normalize(), dist);
  controls.minDistance = L.diameterMm.max * 0.6;
  controls.maxDistance = L.diameterMm.max * 6;
  controls.update();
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
const dims = dimensionLines({ scene, camera, viewer, widthAt: "bottom" });

// The height (wall to front), over the top of the piece: a short line out
// from the wall with ticks, labelled to the millimetre, as "2.4 cm high".
// Seen straight on, the line is end-on, but its label still reads.
const heightDim = (() => {
  const color = getComputedStyle(viewer).getPropertyValue("--muted").trim() || "#8a8580";
  const line = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9, toneMapped: false }),
  );
  line.renderOrder = 10;
  scene.add(line);
  const label = document.createElement("div");
  label.className = "dim-label";
  label.setAttribute("aria-hidden", "true");
  viewer.appendChild(label);
  const mid = new THREE.Vector3(), p = new THREE.Vector3(), box = new THREE.Box3();
  let ready = false;
  return {
    set(object, depthMm) {
      object.updateMatrixWorld(true);
      box.setFromObject(object);
      if (box.isEmpty()) return;
      const size = box.max.y - box.min.y;
      const y = box.max.y + 0.08 * size, t = 0.03 * size;
      const z0 = box.min.z, z1 = box.max.z;
      line.geometry.dispose();
      line.geometry = new THREE.BufferGeometry();
      line.geometry.setAttribute("position", new THREE.Float32BufferAttribute([
        0, y, z0, 0, y, z1,
        0, y - t, z0, 0, y + t, z0,
        0, y - t, z1, 0, y + t, z1,
      ], 3));
      mid.set(0, y + 0.5 * t, (z0 + z1) / 2);
      label.textContent = `${cm(depthMm)} high`;
      ready = true;
    },
    update() {
      if (!ready) return;
      p.copy(mid).project(camera);
      const off = p.z > 1 || Math.abs(p.x) > 1.2 || Math.abs(p.y) > 1.2;
      label.style.visibility = off ? "hidden" : "visible";
      label.style.transform = `translate(${((p.x + 1) / 2) * viewer.clientWidth}px, ${((1 - p.y) / 2) * viewer.clientHeight}px) translate(-50%, -100%)`;
    },
    without(draw) {
      const was = line.visible;
      line.visible = false;
      try { draw(); } finally { line.visible = was; }
    },
  };
})();

renderer.setAnimationLoop(() => {
  controls.update();
  dims.update();
  heightDim.update();
  renderer.render(scene, camera);
});

function toGeometry({ positions, indices, glaze, pool }) { // one indexed mesh
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("glaze", new THREE.Float32BufferAttribute(glaze, 1));
  g.setAttribute("pool", new THREE.Float32BufferAttribute(pool, 1));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- update
// Rebuilding a large, fine pattern takes a moment: while a slider is being
// dragged, rebuild at most once a frame.
let pending = false;
function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; update(); });
}

let current = null;
function update() {
  const model = buildWall({ frequency: state.frequency, diameter: state.diameter, thickness: state.thickness }, WALL_GEOMETRY);
  body.geometry.dispose();
  body.geometry = toGeometry(model);
  placeLight();

  look.uClay.value.set(state.clay.color);
  look.uGlaze.value.set(state.glaze.color);
  setBackgroundTint(state.glaze.color);
  document.documentElement.style.setProperty("--glaze", state.glaze.color);
  document.documentElement.style.setProperty("--clay", state.clay.color);

  const s = model.stats;
  $("freq-out").textContent = `${state.frequency} loops`;
  $("dia-out").textContent = cm(state.diameter);
  $("t-out").textContent = cm(state.thickness);
  $("open").textContent = `${pct(s.openShare)} of the face is open.`;
  dims.set(body, { widthMm: state.diameter, heightMm: state.diameter });
  heightDim.set(body, state.thickness);

  const pb = wallPrice(s, state.clay, state.glaze, WALL_PRICING);
  current = { model, pb };
  $("price").textContent = `${aud(roundPrice(pb.total))} AUD`;
  $("price-sub").textContent = WALL_PRICING.gstRegistered ? "incl. GST, plus delivery" : "plus delivery";
  $("summary").innerHTML = specs().map((x) => `<li>${x}</li>`).join("");
  renderBreakdown(pb);
  renderSwatches("glazes", GLAZES, "glaze"); // the surcharge share follows the size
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
  rows.push(`<tr><td>Margin<div class="detail">${pct(WALL_PRICING.margin)} of the price</div></td><td class="amt">${aud(pb.margin)}</td></tr>`);
  rows.push(`<tr><td>Payment fees</td><td class="amt">${aud(pb.fees)}</td></tr>`);
  if (pb.gst) rows.push(`<tr><td>GST</td><td class="amt">${aud(pb.gst)}</td></tr>`);
  rows.push(`<tr class="total"><td>Price${WALL_PRICING.gstRegistered ? "" : " (GST not charged)"}</td><td class="amt">${aud(pb.total)}</td></tr>`);
  $("breakdown").innerHTML = rows.join("");
}

function specs() {
  return [
    `Pattern of ${state.frequency} loops`,
    `Ø ${cm(state.diameter)} × ${cm(state.thickness)} high`,
    state.clay.name,
    `${state.glaze.name} glaze, on the front`,
  ];
}

// ---------------------------------------------------------------- basket
function thumbnail(size = 240) {
  dims.without(() => heightDim.without(() => renderer.render(scene, camera)));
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
      "Hello, I would like to order this wall piece:",
      "",
      ...specs().map((x) => `- ${x}`),
      `- Price shown: ${aud(roundPrice(current.pb.total))} AUD`,
      ...(request ? ["", `My requests: ${request}`] : []),
    ];
    location.href = `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent("Wall piece order")}&body=${encodeURIComponent(lines.join("\n"))}`;
    return;
  }
  saveToBasket({
    settings: settings(),
    code: `wall/f${state.frequency}/d${state.diameter}/t${state.thickness}/${state.clay.id}/${state.glaze.id}`,
    title: "Wall piece",
    price: roundPrice(current.pb.total),
    thumb: thumbnail(),
    href: "products/wall-pieces.html",
    specs: specs(),
  });
  const el = $("added");
  el.hidden = false;
  clearTimeout(addedTimer);
  addedTimer = setTimeout(() => (el.hidden = true), 6000);
});

// -------------------------------------------------------------------- go
fitFrequency();
renderSwatches("clays", CLAYS, "clay");
resize();
frame();
update();
setUpEdit();
