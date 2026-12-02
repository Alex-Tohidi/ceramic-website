import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { PROFILES } from "../data/profiles.js";
import { LIMITS, GEOMETRY, CLAYS, GLAZES, PRICING, COPY, ORDER_EMAIL } from "./config.js";
import { buildPendant, maxDiameter, aspectRatio } from "./geometry.js";
import { priceBreakdown, roundPrice } from "./pricing.js";

const $ = (id) => document.getElementById(id);
const profiles = PROFILES.filter((p) => p.enabled !== false);
const aud = (x, digits = 0) =>
  "$" + x.toLocaleString("en-AU", { minimumFractionDigits: digits, maximumFractionDigits: digits });

const state = {
  profile: profiles[0],
  frequency: LIMITS.frequency.default,
  diameter: LIMITS.diameterMm.default,
  clay: CLAYS[0],
  glaze: GLAZES[0],
};

// ------------------------------------------------------------ static copy
for (const id of ["variability-preview", "variability-checkout", "variability-dialog"]) $(id).textContent = COPY.variability;
$("shipping").textContent = COPY.shipping;

// --------------------------------------------------------------- profiles
function silhouette(curve) {
  // Plain profile (no pattern), drawn from the same curve the generator uses.
  const ratio = aspectRatio(curve);
  const W = 100, H = 92, pad = 6;
  const s = Math.min((W - 2 * pad) / 2, (H - 2 * pad) / (2 * ratio));
  const rim = Math.max(...curve.map((p) => p[0]));
  const zs = curve.map((p) => p[1]);
  const zMin = Math.min(...zs);
  const k = s / rim;
  const base = H - pad - 4;
  const right = curve.map(([r, z]) => [W / 2 + r * k, base - (z - zMin) * k]);
  const left = [...right].reverse().map(([x, y]) => [W - x, y]);
  const d = "M" + [...right, ...left].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L") + " Z";
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <line x1="${W / 2}" y1="0" x2="${W / 2}" y2="${base - (Math.max(...zs) - zMin) * k}" stroke="#7a6d63" stroke-width="1"/>
    <path d="${d}" fill="#e9dfd2" stroke="#a4532f" stroke-width="1.5" stroke-linejoin="round"/>
    <ellipse cx="${W / 2}" cy="${base}" rx="${rim * k}" ry="3" fill="#d8cbbb" stroke="#a4532f" stroke-width="1"/>
  </svg>`;
}

function renderProfiles() {
  const box = $("profiles");
  box.innerHTML = "";
  for (const p of profiles) {
    const b = document.createElement("button");
    b.className = "profile";
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(p === state.profile));
    const pic = p.thumbnail ? `<img src="${p.thumbnail}" alt="" style="width:100%;height:92px;object-fit:contain">` : silhouette(p.curve);
    b.innerHTML = `${pic}<div class="p-name">${p.name}</div><div class="p-sub">${p.label ?? ""}</div>`;
    b.addEventListener("click", () => {
      state.profile = p;
      renderProfiles();
      syncDiameterLimits();
      update();
    });
    box.appendChild(b);
  }
}

function renderSwatches(boxId, items, key, extra) {
  const box = $(boxId);
  box.innerHTML = "";
  for (const item of items) {
    const b = document.createElement("button");
    b.className = "swatch";
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(item === state[key]));
    b.title = item.note ?? "";
    b.innerHTML = `<span class="dot" style="background:${item.color}"></span>${item.name}${extra ? extra(item) : ""}`;
    b.addEventListener("click", () => {
      state[key] = item;
      renderSwatches(boxId, items, key, extra);
      update();
    });
    box.appendChild(b);
  }
}

// ---------------------------------------------------------------- sliders
const freq = $("freq");
freq.min = LIMITS.frequency.min;
freq.max = LIMITS.frequency.max;
freq.step = 1;
freq.value = state.frequency;
$("freq-min").textContent = LIMITS.frequency.min;
$("freq-max").textContent = LIMITS.frequency.max;
freq.addEventListener("input", () => { state.frequency = +freq.value; update(); });

const dia = $("dia");
dia.min = LIMITS.diameterMm.min;
dia.step = LIMITS.diameterMm.step;
dia.addEventListener("input", () => { state.diameter = +dia.value; update(); });

function syncDiameterLimits() {
  const step = LIMITS.diameterMm.step;
  const max = Math.floor(maxDiameter(state.profile.curve, LIMITS.printerZMm, LIMITS.diameterMm.max) / step) * step;
  dia.max = max;
  if (state.diameter > max) state.diameter = max;
  dia.value = state.diameter;
  $("dia-min").textContent = `${LIMITS.diameterMm.min / 10} cm`;
  $("dia-max").textContent = `${max / 10} cm`;
  $("dia-note").textContent = max < LIMITS.diameterMm.max ? `limited by the ${LIMITS.printerZMm / 10} cm print height` : "";
}

// ------------------------------------------------------------------ three
const viewer = $("viewer");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewer.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 1, 20000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minPolarAngle = 0.25;
controls.maxPolarAngle = 2.2;

scene.add(new THREE.HemisphereLight(0xfff8ee, 0x6f5a48, 0.7));
const key = new THREE.DirectionalLight(0xffffff, 3.0);
key.position.set(-1, 1.6, 1.2);
scene.add(key);
const rimLight = new THREE.DirectionalLight(0xffe2c4, 0.9);
rimLight.position.set(1.2, 0.4, -1);
scene.add(rimLight);

const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
const glazeMat = new THREE.MeshPhysicalMaterial({ roughness: 0.35, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
const pendant = new THREE.Group();
pendant.rotation.x = -Math.PI / 2; // geometry is z-up
scene.add(pendant);
const bodyMesh = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat);
const glazeMesh = new THREE.Mesh(new THREE.BufferGeometry(), glazeMat);
pendant.add(bodyMesh, glazeMesh);

// cord and warm bulb inside
const cord = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), new THREE.MeshStandardMaterial({ color: 0x2a2623, roughness: 0.6 }));
scene.add(cord);
const bulb = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff1cf }));
scene.add(bulb);
const bulbLight = new THREE.PointLight(0xffd9a0, 0, 0, 1.5);
scene.add(bulbLight);

function setGeometry(mesh, arr) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
  g.computeVertexNormals(); // unindexed, so every facet shades flat
  mesh.geometry.dispose();
  mesh.geometry = g;
}

let framedFor = null;
function frame(height, diameter) {
  const id = `${state.profile.id}`;
  const size = Math.max(height, diameter);
  controls.target.set(0, height * 0.45, 0);
  if (framedFor !== id) {
    const dist = size * 3.1;
    camera.position.set(dist * 0.55, height * 0.75, dist * 0.8);
    framedFor = id;
  } else {
    // keep the viewing angle, adjust distance to the new size
    const dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, size * 3.1);
  }
  controls.minDistance = size * 1.2;
  controls.maxDistance = size * 7;
  camera.far = size * 40;
  camera.near = size / 50;
  camera.updateProjectionMatrix();
}

function resize() {
  const w = viewer.clientWidth, h = viewer.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewer);

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

// ----------------------------------------------------------------- update
function openingFor(d) {
  return Math.max(GEOMETRY.openingRatio * d, GEOMETRY.openingMinMm);
}

let current = null;
function update() {
  const d = state.diameter;
  const model = buildPendant({
    curve: state.profile.curve,
    frequency: state.frequency,
    diameter: d,
    raiseFactor: GEOMETRY.raiseFactor,
    openingDiameter: openingFor(d),
    minCellWidth: GEOMETRY.minCellWidthMm,
    glazeMinNormalZ: GEOMETRY.glazeMinNormalZ,
  });
  setGeometry(bodyMesh, model.body);
  setGeometry(glazeMesh, model.glaze);
  bodyMat.color.set(state.clay.color);
  glazeMat.color.set(state.glaze.color);

  const h = model.stats.heightMm;
  cord.scale.set(1.6, h * 2, 1.6);
  cord.position.set(0, h + h, 0);
  bulb.scale.setScalar(Math.max(18, d * 0.09));
  bulb.position.set(0, h * 0.35, 0);
  bulbLight.position.copy(bulb.position);
  bulbLight.intensity = d * d * 0.02;
  frame(h, d);

  $("freq-out").textContent = state.frequency;
  $("dia-out").textContent = `${(d / 10).toFixed(1).replace(/\.0$/, "")} cm`;
  $("dims").innerHTML = `Ø ${(d / 10).toFixed(1)} cm · H ${(h / 10).toFixed(1)} cm<br>${model.stats.rings} tiers · top opening ${(openingFor(d) / 10).toFixed(1)} cm`;

  const pb = priceBreakdown(model.stats, state.clay, state.glaze, PRICING, state.profile);
  current = { model, pb };
  const shown = roundPrice(pb.total);
  $("price").textContent = `${aud(shown)} AUD`;
  $("price-sub").textContent = PRICING.gstRegistered ? "incl. GST, plus delivery" : "plus delivery";
  $("summary").innerHTML = [
    `${state.profile.name} (${state.profile.label ?? ""})`,
    `Frequency ${state.frequency}`,
    `Ø ${d / 10} cm × ${(h / 10).toFixed(1)} cm`,
    state.clay.name,
    `${state.glaze.name} glaze`,
  ].map((s) => `<li>${s}</li>`).join("");
  renderBreakdown(pb);
}

function renderBreakdown(pb) {
  const rows = [];
  let group = "";
  for (const l of pb.lines) {
    if (l.group !== group) {
      group = l.group;
      rows.push(`<tr class="group"><td colspan="2">${group}</td></tr>`);
    }
    rows.push(`<tr><td>${l.label}${l.detail ? `<div class="detail">${l.detail}</div>` : ""}</td><td class="amt">${aud(l.amount)}</td></tr>`);
  }
  rows.push(`<tr class="total"><td>Cost to make</td><td class="amt">${aud(pb.cost)}</td></tr>`);
  rows.push(`<tr><td>Studio margin</td><td class="amt">${aud(pb.margin)}</td></tr>`);
  rows.push(`<tr><td>Payment fees</td><td class="amt">${aud(pb.fees)}</td></tr>`);
  if (pb.gst) rows.push(`<tr><td>GST</td><td class="amt">${aud(pb.gst)}</td></tr>`);
  rows.push(`<tr class="total"><td>Price${PRICING.gstRegistered ? "" : " (GST not charged)"}</td><td class="amt">${aud(pb.total)}</td></tr>`);
  $("breakdown").innerHTML = rows.join("");
}

// ------------------------------------------------------------------ order
function orderText() {
  const s = current.model.stats;
  return [
    "Mogharnas pendant request",
    `Profile: ${state.profile.name} (${state.profile.id})`,
    `Frequency: ${state.frequency}`,
    `Diameter: ${state.diameter} mm (height ${s.heightMm.toFixed(0)} mm)`,
    `Clay: ${state.clay.name}`,
    `Glaze: ${state.glaze.name}`,
    `Quoted price: ${aud(roundPrice(current.pb.total))} AUD${PRICING.gstRegistered ? " incl. GST" : ""}, plus delivery`,
    `Design code: ${state.profile.id}/f${state.frequency}/d${state.diameter}/${state.clay.id}/${state.glaze.id}`,
  ].join("\n");
}

const dialog = $("order-dialog");
$("order").addEventListener("click", () => {
  const text = orderText();
  $("order-text").textContent = text;
  const mail = $("mail");
  if (ORDER_EMAIL) {
    mail.hidden = false;
    mail.href = `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent("Pendant request")}&body=${encodeURIComponent(text)}`;
  } else {
    mail.hidden = true;
  }
  dialog.showModal();
});
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(orderText());
    $("copy").textContent = "Copied";
  } catch {
    $("copy").textContent = "Select and copy above";
  }
  setTimeout(() => ($("copy").textContent = "Copy details"), 2000);
});

// -------------------------------------------------------------------- go
renderProfiles();
renderSwatches("clays", CLAYS, "clay");
renderSwatches("glazes", GLAZES, "glaze", (g) => (g.surchargePerLoad ? ` <span class="extra">+${aud(g.surchargePerLoad / PRICING.kiln.pendantsPerLoad)}</span>` : ""));
syncDiameterLimits();
resize();
update();
