import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { PROFILES } from "../data/profiles.js";
import { LIMITS, GEOMETRY, CLAYS, GLAZES, PRICING, COPY, PENDANT_COST_UPLIFT } from "./config.js";
import { buildPendant, aspectRatio, stretchZ, kilnDistort } from "./geometry.js";
import { priceBreakdown, roundPrice } from "./pricing.js";
import { setBackgroundTint } from "./site.js";
import { startSettings, within, byId, saveToBasket, setUpEdit } from "./basket-edit.js";
import { addLayerLines } from "./layerLines.js";
import { dimensionLines } from "./dimensionLines.js";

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
  glazeOn: "roofs", // "walls" = reversed: walls glazed, roofs bare
  heightScale: LIMITS.heightScale.default, // 1 to 1.5, stretches the shade upward
  electrics: false, // bulb, cord, socket and chain included
  kilnShaped: false, // ordered with the wavy rim the kiln gives it
};
// which kiln-shaped example the 3D view shows; "Another one" picks a new one
let kilnSeed = Math.floor(Math.random() * 1e9);
let showKiln = false;

// Opened from the basket to change an item: start from its saved settings
// (js/basket-edit.js). Older items without them are read from the design code.
{
  const s = startSettings("pendant", (code) => {
    const p = code.split("/");
    if (p.length < 5 || p[1][0] !== "f" || p[2][0] !== "d") return null;
    return { profile: p[0], frequency: p[1].slice(1), diameter: p[2].slice(1), clay: p[3], glaze: p[4], glazeOn: p.includes("rev") ? "walls" : "roofs",
      heightScale: (p.find((x) => /^h[\d.]+$/.test(x)) ?? "h1").slice(1), electrics: p.includes("elec"), kilnShaped: p.includes("kiln") };
  });
  if (s) {
    state.profile = byId(profiles, s.profile, state.profile);
    state.frequency = Math.round(within(s.frequency, LIMITS.frequency, state.frequency));
    state.diameter = within(s.diameter, LIMITS.diameterMm, state.diameter);
    state.clay = byId(CLAYS, s.clay, state.clay);
    state.glaze = byId(GLAZES, s.glaze, state.glaze);
    state.glazeOn = s.glazeOn === "walls" ? "walls" : "roofs";
    state.heightScale = within(s.heightScale ?? 1, LIMITS.heightScale, state.heightScale);
    state.electrics = s.electrics === true;
    state.kilnShaped = s.kilnShaped === true;
    showKiln = state.kilnShaped;
  }
}
const settings = () => ({
  product: "pendant", profile: state.profile.id, frequency: state.frequency, diameter: state.diameter,
  clay: state.clay.id, glaze: state.glaze.id, glazeOn: state.glazeOn,
  heightScale: state.heightScale, electrics: state.electrics, kilnShaped: state.kilnShaped,
});

// ------------------------------------------------------------ static copy
for (const id of ["variability-checkout"]) $(id).textContent = COPY.variability;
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
    <line x1="${W / 2}" y1="0" x2="${W / 2}" y2="${base - (Math.max(...zs) - zMin) * k}" stroke="currentColor" stroke-opacity="0.35" stroke-width="1"/>
    <path d="${d}" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
    <ellipse cx="${W / 2}" cy="${base}" rx="${rim * k}" ry="3" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-width="1"/>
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
freq.addEventListener("input", () => { state.frequency = +freq.value; syncDiameterLimits(); update(); });

const dia = $("dia");
dia.min = LIMITS.diameterMm.min;
dia.step = LIMITS.diameterMm.step;
dia.addEventListener("input", () => { state.diameter = +dia.value; update(); });

const hs = $("height");
hs.min = LIMITS.heightScale.min;
hs.max = LIMITS.heightScale.max;
hs.step = LIMITS.heightScale.step;
hs.value = state.heightScale;
$("height-min").textContent = `× ${LIMITS.heightScale.min}`;
$("height-max").textContent = `× ${LIMITS.heightScale.max}`;
hs.addEventListener("input", () => { state.heightScale = +hs.value; syncDiameterLimits(); update(); });
$("height-reset").addEventListener("click", () => {
  state.heightScale = LIMITS.heightScale.default;
  hs.value = state.heightScale;
  syncDiameterLimits();
  update();
});

function syncDiameterLimits() {
  const step = LIMITS.diameterMm.step;
  // Height follows the built shade (after the flat bottom cut), so the
  // limit depends on profile and frequency. Build once at a reference size
  // and scale: everything but the small cord opening scales with diameter.
  const ref = 300;
  const h = buildPendant({
    curve: state.profile.curve, frequency: state.frequency, diameter: ref,
    raiseFactor: GEOMETRY.raiseFactor, openingDiameter: openingFor(ref),
    minCellWidth: GEOMETRY.minCellWidthMm, glazeMinNormalZ: GEOMETRY.glazeMinNormalZ,
  }).stats.heightMm * state.heightScale;
  const max = Math.min(LIMITS.diameterMm.max, Math.floor((LIMITS.printerZMm * ref) / h / step) * step);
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
controls.minPolarAngle = 0; // free to look straight down from above
controls.maxPolarAngle = Math.PI; // and straight up from below

scene.add(new THREE.HemisphereLight(0xfff8ee, 0x6f5a48, 0.7));
const key = new THREE.DirectionalLight(0xffffff, 3.0);
key.position.set(-1, 1.6, 1.2);
scene.add(key);
const rimLight = new THREE.DirectionalLight(0xffe2c4, 0.9);
rimLight.position.set(1.2, 0.4, -1);
scene.add(rimLight);

const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
const glazeMat = new THREE.MeshPhysicalMaterial({ roughness: 0.35, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.3, side: THREE.FrontSide });
// the inside of the shade is bare clay, glaze only goes on the outside
const insideMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: THREE.BackSide });
addLayerLines(bodyMat, { layerMm: PRICING.print.layerHeightMm, strength: 0.6 });
addLayerLines(insideMat, { layerMm: PRICING.print.layerHeightMm, strength: 0.6 });
addLayerLines(glazeMat, { layerMm: PRICING.print.layerHeightMm, strength: 0.35 }); // glaze softens the ridges
const pendant = new THREE.Group();
pendant.rotation.x = -Math.PI / 2; // geometry is z-up
scene.add(pendant);
const bodyMesh = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat);
const glazeMesh = new THREE.Mesh(new THREE.BufferGeometry(), glazeMat);
// the glaze goes on the same roof faces inside the shade as well
const glazeInsideMat = new THREE.MeshPhysicalMaterial({ roughness: 0.35, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.3, side: THREE.BackSide });
addLayerLines(glazeInsideMat, { layerMm: PRICING.print.layerHeightMm, strength: 0.35 });
const glazeInside = new THREE.Mesh(new THREE.BufferGeometry(), glazeInsideMat);
pendant.add(bodyMesh, glazeMesh, glazeInside);

// Cord, socket and a crown-silvered bulb. The mirrored cap on the bottom of
// the bulb throws the light back up, so only the inside of the shade glows
// and nothing shines straight down. Sizes are a real A60 bulb, in mm.
const cord = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), new THREE.MeshStandardMaterial({ color: 0x2a2623, roughness: 0.6 }));
scene.add(cord);
const lamp = new THREE.Group();
scene.add(lamp);
const BULB_R = 30, SOCKET_L = 45, NECK_L = 22;
const socket = new THREE.Mesh(
  new THREE.CylinderGeometry(17, 17, SOCKET_L, 24),
  new THREE.MeshStandardMaterial({ color: 0x2b2724, roughness: 0.5 }),
);
socket.position.y = -SOCKET_L / 2;
const neck = new THREE.Mesh(
  new THREE.CylinderGeometry(BULB_R * 0.55, 14, NECK_L, 24, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xfff3d6 }),
);
neck.position.y = -SOCKET_L - NECK_L / 2;
const bulbCentreY = -SOCKET_L - NECK_L - BULB_R * 0.6;
const glass = new THREE.Mesh(
  new THREE.SphereGeometry(BULB_R, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xfff3d6 }),
);
glass.position.y = bulbCentreY;
const pmrem = new THREE.PMREMGenerator(renderer);
const chromeEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const crown = new THREE.Mesh(
  new THREE.SphereGeometry(BULB_R, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.12, envMap: chromeEnv }),
);
crown.position.y = bulbCentreY;
lamp.add(socket, neck, glass, crown);
// light leaves the bulb upward only (cone of about 80 degrees from vertical)
const bulbLight = new THREE.SpotLight(0xffd29a, 0, 0, Math.PI * 0.45, 0.7, 2);
bulbLight.position.set(0, bulbCentreY, 0);
bulbLight.target.position.set(0, bulbCentreY + 100, 0);
lamp.add(bulbLight, bulbLight.target);
// a little light bounced back down off the lit inside of the shade
const bounce = new THREE.PointLight(0xffd29a, 0, 0, 2);
bounce.position.set(0, bulbCentreY + 40, 0);
lamp.add(bounce);

function setGeometry(mesh, arr) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
  g.computeVertexNormals(); // unindexed, so every facet shades flat
  mesh.geometry.dispose();
  mesh.geometry = g;
}

// The camera looks at a fixed point in a fixed room: the pendant hangs from
// a ceiling, its top opening always at y = 0, so a larger diameter really
// looks larger. Only the view buttons move the camera; changing profile,
// frequency or size keeps the angle and distance the visitor chose.
const MAX_H = LIMITS.printerZMm;
const SCENE = Math.max(LIMITS.diameterMm.max, MAX_H);
const CEILING_Y = MAX_H * 1.3;
const TARGET = new THREE.Vector3(0, -MAX_H * 0.5, 0);
cord.scale.set(1.6, CEILING_Y, 1.6);
cord.position.set(0, CEILING_Y / 2, 0);

// A ring-shaped LED on the ceiling around the cord, out of view. It is only
// light, no visible fitting: it washes the outside of the shell from above,
// so the upward faces catch a soft glow as in a real room.
const RING = { radius: 110, lights: 8, intensity: 60000, color: 0xffe6c8 };
const ceilingRing = new THREE.Group();
for (let i = 0; i < RING.lights; i++) {
  const a = (2 * Math.PI * i) / RING.lights;
  const l = new THREE.PointLight(RING.color, RING.intensity / RING.lights, 0, 2);
  l.position.set(RING.radius * Math.cos(a), CEILING_Y - 5, RING.radius * Math.sin(a));
  ceilingRing.add(l);
}
scene.add(ceilingRing);

function frame() {
  const dist = SCENE * 3.0;
  controls.target.copy(TARGET);
  const dir = new THREE.Vector3(0.5, -0.42, 0.72);
  camera.position.copy(TARGET).addScaledVector(dir.normalize(), dist);
  controls.minDistance = SCENE * 0.9;
  controls.maxDistance = SCENE * 6;
  camera.near = SCENE / 50;
  camera.far = SCENE * 40;
  camera.updateProjectionMatrix();
  controls.update();
}

function resize() {
  const w = viewer.clientWidth, h = viewer.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewer);

// "As designed" / "Shaped by the kiln": the same side view, with or without
// a randomly kiln-shaped rim. Showing it ticks the order option and back.
function setKiln(on, newShape = false) {
  if (newShape) kilnSeed = (kilnSeed * 7919 + 104729) % 1e9;
  showKiln = on;
  state.kilnShaped = on;
  syncKiln();
  update();
}
function syncKiln() {
  for (const o of document.querySelectorAll(".view-btn[data-kiln]")) o.setAttribute("aria-pressed", String((o.dataset.kiln === "true") === showKiln));
  $("kiln-again").hidden = !showKiln;
  $("kiln").setAttribute("aria-checked", String(state.kilnShaped));
}
for (const b of document.querySelectorAll(".view-btn[data-kiln]")) {
  b.addEventListener("click", () => {
    const on = b.dataset.kiln === "true";
    setKiln(on, on && showKiln); // pressing it again shows another one
  });
}
$("kiln-again").addEventListener("click", () => setKiln(true, true));
$("kiln").addEventListener("click", () => setKiln(!state.kilnShaped));
$("kiln-note").textContent = COPY.kiln + " ";
{
  const see = document.createElement("a");
  see.href = "#media-title";
  see.textContent = COPY.kilnSee;
  $("kiln-note").append(see);
}
const dims = dimensionLines({ scene, camera, viewer, widthAt: "bottom" }); // the pendant hangs
renderer.setAnimationLoop(() => {
  controls.update();
  dims.update();
  renderer.render(scene, camera);
});

// ----------------------------------------------------------------- update
function openingFor(d) {
  return Math.max(GEOMETRY.openingRatio * d, GEOMETRY.openingMinMm);
}

let current = null;
function update() {
  const d = state.diameter;
  const model = stretchZ(buildPendant({
    curve: state.profile.curve,
    frequency: state.frequency,
    diameter: d,
    raiseFactor: GEOMETRY.raiseFactor,
    openingDiameter: openingFor(d),
    minCellWidth: GEOMETRY.minCellWidthMm,
    glazeMinNormalZ: GEOMETRY.glazeMinNormalZ,
    reverseGlaze: state.glazeOn === "walls",
  }), state.heightScale);
  const shown3d = showKiln ? kilnDistort(model, kilnSeed) : model;
  setGeometry(bodyMesh, shown3d.body);
  setGeometry(glazeMesh, shown3d.glaze);
  glazeInside.geometry = glazeMesh.geometry;
  bodyMat.color.set(state.clay.color);
  insideMat.color.set(state.clay.color);
  glazeInsideMat.color.set(state.glaze.color);
  glazeMat.color.set(state.glaze.color);
  setBackgroundTint(state.glaze.color);
  document.documentElement.style.setProperty("--glaze", state.glaze.color);
  document.documentElement.style.setProperty("--clay", state.clay.color);

  const h = model.stats.heightMm;
  pendant.position.y = -h; // hang from the top opening at y = 0
  lamp.position.set(0, -4, 0); // socket sits in the top opening
  bulbLight.intensity = h * h * 0.6;
  bounce.intensity = h * h * 0.08;

  $("freq-out").textContent = state.frequency;
  $("dia-out").textContent = `${(d / 10).toFixed(1).replace(/\.0$/, "")} cm`;
  $("height-reset").disabled = state.heightScale === LIMITS.heightScale.default;
  $("height-out").textContent = `× ${state.heightScale.toFixed(2)} · ${(h / 10).toFixed(1)} cm`;
  dims.set(pendant, { widthMm: d, heightMm: h });

  const pb = priceBreakdown(model.stats, state.clay, state.glaze, PRICING, state.profile, { electrics: state.electrics, uplift: PENDANT_COST_UPLIFT });
  current = { model, pb };
  const shown = roundPrice(pb.total);
  $("price").textContent = `${aud(shown)} AUD`;
  $("price-sub").textContent = PRICING.gstRegistered ? "incl. GST, plus delivery" : "plus delivery";
  $("summary").innerHTML = [
    `${state.profile.name} (${state.profile.label ?? ""})`,
    `Frequency ${state.frequency}`,
    `Ø ${d / 10} cm × ${(h / 10).toFixed(1)} cm`,
    state.clay.name,
    `${state.glaze.name} glaze${state.glazeOn === "walls" ? ", reversed" : ""}`,
    state.electrics ? "With bulb, electrics and chain" : "Shade only, no electrics",
    ...(state.kilnShaped ? ["Kiln-shaped rim, one of a kind"] : []),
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
  if (pb.extras) rows.push(`<tr><td>Reversed glazing<div class="detail">Extra hand work glazing the walls</div></td><td class="amt">${aud(pb.extras)}</td></tr>`);
  if (pb.electrics) rows.push(`<tr><td>${PRICING.electrics.label}<div class="detail">${PRICING.electrics.detail}</div></td><td class="amt">${aud(pb.electrics)}</td></tr>`);
  if (pb.gst) rows.push(`<tr><td>GST</td><td class="amt">${aud(pb.gst)}</td></tr>`);
  rows.push(`<tr class="total"><td>Price${PRICING.gstRegistered ? "" : " (GST not charged)"}</td><td class="amt">${aud(pb.total)}</td></tr>`);
  $("breakdown").innerHTML = rows.join("");
}

// ------------------------------------------------------------ glaze mode
$("rev-extra").textContent = PRICING.reverseGlazeExtra ? `+${aud(PRICING.reverseGlazeExtra)}` : "";
for (const b of document.querySelectorAll(".mode-btn[data-glaze-on]")) {
  b.addEventListener("click", () => {
    state.glazeOn = b.dataset.glazeOn;
    for (const o of document.querySelectorAll(".mode-btn[data-glaze-on]")) o.setAttribute("aria-checked", String(o === b));
    update();
  });
}

// ------------------------------------------------------------- electrics
const elec = $("electrics");
$("electrics-label").textContent = `Include ${PRICING.electrics.label.toLowerCase()}`;
$("electrics-extra").textContent = `+${aud(PRICING.electrics.price)}`;
$("electrics-detail").textContent = "Bulb, cord, socket and chain, wired and tested";
$("electrics-note").textContent = COPY.electrics;
const syncElectrics = () => elec.setAttribute("aria-checked", String(state.electrics));
elec.addEventListener("click", () => { state.electrics = !state.electrics; syncElectrics(); update(); });
syncElectrics();

// ----------------------------------------------------------------- basket
function designCode() {
  return `${state.profile.id}/f${state.frequency}/d${state.diameter}/${state.clay.id}/${state.glaze.id}${state.glazeOn === "walls" ? "/rev" : ""}${state.heightScale !== 1 ? `/h${state.heightScale}` : ""}${state.electrics ? "/elec" : ""}${state.kilnShaped ? "/kiln" : ""}`;
}

/** Small JPEG of the current 3D view, for the basket. */
function thumbnail(size = 240) {
  dims.without(() => renderer.render(scene, camera));
  const src = renderer.domElement;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  ctx.fillStyle = getComputedStyle(viewer).getPropertyValue("--viewer-flat").trim() || "#eeeeec";
  ctx.fillRect(0, 0, size, size);
  const s = Math.min(src.width, src.height);
  ctx.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL("image/jpeg", 0.8);
}

let addedTimer = 0;
$("add").addEventListener("click", () => {
  const s = current.model.stats;
  saveToBasket({
    code: designCode(),
    settings: settings(),
    title: "Pendant light Muqarnas",
    price: roundPrice(current.pb.total),
    thumb: thumbnail(),
    href: `products/pendant-light-muqarnas.html`,
    specs: [
      `${state.profile.name} profile`,
      `Frequency ${state.frequency}`,
      `Ø ${state.diameter / 10} cm × ${(s.heightMm / 10).toFixed(1)} cm high`,
      state.clay.name,
      `${state.glaze.name} glaze${state.glazeOn === "walls" ? ", reversed (on the walls)" : ""}`,
      ...(state.heightScale !== 1 ? [`Height × ${state.heightScale.toFixed(2)}`] : []),
      ...(state.kilnShaped ? ["Kiln-shaped: wavy, uneven rim, one of a kind"] : []),
      state.electrics ? `With ${PRICING.electrics.label.toLowerCase()} (Edison system, crown silver globe)` : "Shade only: no bulb, electrics or chain",
    ],
  });
  const el = $("added");
  el.hidden = false;
  clearTimeout(addedTimer);
  addedTimer = setTimeout(() => (el.hidden = true), 6000);
});

// -------------------------------------------------------------------- go
renderProfiles();
renderSwatches("clays", CLAYS, "clay");
renderSwatches("glazes", GLAZES, "glaze", (g) => (g.surchargePerLoad ? ` <span class="extra">+${aud(g.surchargePerLoad / PRICING.kiln.pendantsPerLoad)}</span>` : ""));
for (const o of document.querySelectorAll(".mode-btn[data-glaze-on]")) o.setAttribute("aria-checked", String(o.dataset.glazeOn === state.glazeOn));
syncKiln();
syncDiameterLimits();
resize();
frame();
update();
setUpEdit();
