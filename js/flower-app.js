// Frequency Flower: the pendant's frequency pattern as a hinged sheet that
// gravity folds, live in the browser. The pattern and the solver are in
// js/flower-drape.js; this file is the 3D view, the flat plan and the controls.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Drape, FREQ, SUPPORTS, symmetryOptions, defaultSymmetry, dihedral } from "./flower-drape.js";
import { CLAYS } from "./config.js";
import "./site.js";

const $ = (id) => document.getElementById(id);
const cm = (mm) => `${(mm / 10).toFixed(1).replace(/\.0$/, "")} cm`;
const DIA = { min: 200, max: 400, step: 10, default: 300 };
const SUPPORT_NOTES = {
  centre: "A single cord at the middle",
  petals: "A small disc under the centre ring",
};
const C_UP = new THREE.Color("#e3a15a");
const C_DOWN = new THREE.Color("#6f9be8");
const C_FLAT = new THREE.Color("#5c574e");

const state = {
  n: FREQ.default,
  dia: DIA.default,
  support: "petals",
  fold: defaultSymmetry(FREQ.default),
  clay: CLAYS[0],
};
let sim;

// ------------------------------------------------------------- controls
const freq = $("freq");
Object.assign(freq, { min: FREQ.min, max: FREQ.max, step: 1, value: state.n });
$("freq-min").textContent = FREQ.min;
$("freq-max").textContent = FREQ.max;
// the sheet is rebuilt as the slider moves, once per frame at most
let pending = 0;
function rebuildSoon() {
  if (pending) return;
  pending = requestAnimationFrame(() => { pending = 0; rebuild(); });
}
freq.addEventListener("input", () => {
  state.n = +freq.value;
  state.fold = defaultSymmetry(state.n);
  $("freq-out").textContent = `${state.n} petals`;
  rebuildSoon();
});

const dia = $("dia");
Object.assign(dia, { min: DIA.min, max: DIA.max, step: DIA.step, value: state.dia });
$("dia-min").textContent = cm(DIA.min);
$("dia-max").textContent = cm(DIA.max);
dia.addEventListener("input", () => { state.dia = +dia.value; $("dia-out").textContent = cm(state.dia); rebuildSoon(); });

function radioButtons(box, items, isOn, onPick, render) {
  box.innerHTML = "";
  for (const it of items) {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(isOn(it)));
    render(b, it);
    b.addEventListener("click", () => onPick(it));
    box.appendChild(b);
  }
}
function renderSupports() {
  radioButtons($("supports"), Object.keys(SUPPORTS), (k) => k === state.support, (k) => {
    state.support = k;
    renderSupports();
    sim.setSupport(k);
    sim.drop();
    drawPins();
    summary();
  }, (b, k) => {
    b.className = "mode-btn";
    b.innerHTML = `${supportIcon(k)}<span>${SUPPORTS[k]}<small>${SUPPORT_NOTES[k]}</small></span>`;
  });
}
function supportIcon(k) {
  const dots = k === "centre" ? [[20, 20]] : [[20, 20], [24, 20], [16, 20], [20, 24], [20, 16]];
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="none" stroke="currentColor" stroke-opacity=".45"/>${dots.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="currentColor"/>`).join("")}</svg>`;
}
function renderFolds() {
  const opts = symmetryOptions(state.n);
  radioButtons($("folds"), opts, (d) => d === state.fold, (d) => {
    state.fold = d;
    renderFolds();
    sim.setSymmetry(d);
    sim.drop();
    summary();
  }, (b, d) => {
    b.className = "ff-chip";
    b.textContent = d === 1 ? "Free" : `${d}-fold`;
    b.title = d === 1 ? "No symmetry: the sheet finds its own way" : `The same fold every ${state.n / d} petals, ${d} times round`;
  });
  const d = state.fold;
  $("fold-note").textContent = (d === 1
    ? "Free: no symmetry is imposed, so the sheet finds its own way down."
    : `The folds repeat every ${state.n / d} ${state.n / d === 1 ? "petal" : "petals"}, ${d} times round.`)
    + (state.n % 2 === 0 ? " Folding every other petal the same way (" + state.n / 2 + "-fold) nearly locks the sheet flat." : "")
    + (opts.length === 1 ? ` ${state.n} is prime, so only the free fold fits it.` : "");
}
function renderClays() {
  radioButtons($("clays"), CLAYS, (c) => c === state.clay, (c) => {
    state.clay = c;
    renderClays();
    if (mesh) mesh.material.color.set(c.color);
    summary();
  }, (b, c) => {
    b.className = "swatch";
    b.title = c.note;
    b.innerHTML = `<span class="dot" style="background:${c.color}"></span>${c.name}`;
  });
}

for (const [id, key, fmt] of [["grav", "gravity", (v) => v], ["hinge", "hinge", (v) => v], ["edge", "edge", (v) => v]]) {
  const el = $(id);
  const show = () => { $(`${id}-out`).textContent = fmt(el.value); if (sim) sim.settings[key] = +el.value; };
  el.addEventListener("input", show);
  show();
}

$("redrop").addEventListener("click", () => sim.drop());
// the flat pattern, faint, at the height the sheet hangs from: on or off
let showPlan = true;
$("show-plan").addEventListener("click", (e) => {
  showPlan = !showPlan;
  e.currentTarget.setAttribute("aria-pressed", String(showPlan));
  if (planGroup) planGroup.visible = showPlan;
});
$("copy").addEventListener("click", async (e) => {
  const b = e.currentTarget, P = sim.P, lines = [];
  for (let i = 0; i < sim.M.count; i++) lines.push(`{${P[3 * i].toFixed(3)}, ${P[3 * i + 1].toFixed(3)}, ${P[3 * i + 2].toFixed(3)}}`);
  try { await navigator.clipboard.writeText(lines.join("\n")); b.textContent = `Copied ${lines.length} points`; }
  catch { b.textContent = "The browser blocked copying"; }
  setTimeout(() => { b.textContent = "Copy the folded points for Rhino"; }, 2200);
});

/** The design number the visitor quotes when they get in touch. */
function designNumber() {
  return ["FF", `F${state.n}`, `D${state.dia / 10}`, state.support === "centre" ? "C" : "R", state.fold === 1 ? "FREE" : `${state.fold}X`, state.clay.id === "porcelain" ? "POR" : "TER"].join("-");
}

function summary() {
  const items = [
    `Frequency ${state.n}`,
    `${cm(state.dia)} across`,
    SUPPORTS[state.support],
    state.fold === 1 ? "free fold" : `${state.fold}-fold`,
    state.clay.name,
  ];
  const code = designNumber();
  $("summary").innerHTML = items.map((s) => `<li>${s}</li>`).join("");
  $("design-no").textContent = code;
  const body = `Hello,\n\nI'd like to talk about a Frequency Flower.\n\nDesign number: ${code}\n${items.map((s) => `- ${s}`).join("\n")}\n\nWhat I have in mind:\n\n`;
  $("ask").href = `mailto:alex.tohidi@outlook.com?subject=${encodeURIComponent(`Frequency Flower ${code}`)}&body=${encodeURIComponent(body)}`;
}

$("copy-no").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(designNumber()); b.textContent = "Copied"; }
  catch { b.textContent = "Select it to copy"; }
  setTimeout(() => { b.textContent = "Copy"; }, 2000);
});

// ---------------------------------------------------------- flat plan (SVG)
// The loops of the torus pattern are drawn as the two families of spirals
// through the ring points; the centre ring of equal triangles is filled.
function drawPlan() {
  const n = state.n, K = n - 1;
  const scale = 100 / Math.sin((Math.PI * K) / (2 * n)) ** 2;
  const pt = (k, a) => [scale * Math.sin((Math.PI * k) / (2 * n)) ** 2 * Math.cos(a), scale * Math.sin((Math.PI * k) / (2 * n)) ** 2 * Math.sin(a)];
  const f = (v) => v.toFixed(2);
  // Catmull-Rom through points, as cubic Beziers
  const smooth = (P) => {
    let d = `M${f(P[0][0])} ${f(P[0][1])}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, P.length - 1)];
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d;
  };
  let loops = "", rings = "", centre = "";
  for (let j = 0; j < n; j++) {
    const a0 = (2 * Math.PI * j) / n + Math.PI / n; // ring 1 is turned half a step
    for (const dir of [1, -1]) {
      const P = [[0, 0]];
      for (let k = 1; k <= K; k++) P.push(pt(k, a0 + dir * (k - 1) * (Math.PI / n)));
      loops += `<path d="${smooth(P)}"/>`;
    }
    const p = pt(1, a0), q = pt(1, a0 + (2 * Math.PI) / n);
    centre += `M0 0L${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}Z`;
  }
  for (let k = 1; k <= K; k++) {
    const off = (k % 2) * (Math.PI / n);
    rings += `<polygon points="${Array.from({ length: n }, (_, j) => pt(k, (2 * Math.PI * j) / n + off).map(f).join(",")).join(" ")}"/>`;
  }
  // the centre ring is tiny at high frequency: show it in a magnified inset
  const zoom = Math.min(24 / (pt(2, 0)[0] || 1), 60);
  $("plan").innerHTML = `
    <g class="rings">${rings}</g>
    <g class="loops">${loops}</g>
    <path class="centre" d="${centre}"/>
    <defs><clipPath id="inset-clip"><circle r="25.5"/></clipPath></defs>
    <g class="inset" transform="translate(148 -40) scale(1.4)">
      <circle r="26" class="inset-bg"/>
      <g clip-path="url(#inset-clip)"><g transform="scale(${zoom.toFixed(2)})" stroke-width="${(0.6 / zoom).toFixed(3)}">
        <g class="rings">${rings}</g><g class="loops">${loops}</g><path class="centre" d="${centre}"/>
      </g></g>
      <circle r="26" class="inset-ring"/>
    </g>
    <text x="148" y="12" class="inset-label">Centre, ×${Math.round(zoom)}</text>`;
  $("freq-out").textContent = `${n} petals`;
}

// ---------------------------------------------------------------- 3D view
const viewer = $("viewer");
let renderer, scene, camera, below, controls, mesh, lines, pins, planGroup, meshGeo, lineGeo;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  viewer.prepend(renderer.domElement);
  $("load").remove();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 1, 20000);
  camera.up.set(0, 0, 1);
  // the small view from below, drawn into the corner box (#below)
  below = new THREE.PerspectiveCamera(32, 1, 1, 20000);
  below.up.set(0, 1, 0);
  // as on the other product pages: turn and zoom only, no panning, so the
  // piece always stays in the middle of the view
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minPolarAngle = 0; // straight down from above
  controls.maxPolarAngle = Math.PI; // and straight up from below
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x3a3026, 1.1));
  const key = new THREE.DirectionalLight(0xfff1e0, 2.2);
  key.position.set(300, -260, 520);
  const under = new THREE.DirectionalLight(0xffd2a8, 0.7);
  under.position.set(-260, 220, -480);
  scene.add(key, under);
} catch (err) {
  $("load").textContent = `The 3D view could not start in this browser (${err.message}).`;
}

// frame the hanging sheet from the side, a little above
function frame() {
  if (!camera) return;
  const R = state.dia / 2;
  const target = new THREE.Vector3(0, 0, -R * 0.45);
  // step back on narrow (portrait) screens so the whole sheet fits
  const f = Math.max(1, 1.1 / (camera.aspect || 1));
  camera.position.set(R * 2.4 * f, -R * 2.9 * f, R * 0.9 * f);

  controls.target.copy(target);
  controls.minDistance = R * 1.6;
  controls.maxDistance = R * 12;
  camera.lookAt(target);
  controls.update();
}

function rebuild() {
  sim = new Drape(state.n, state.dia / 2, state.support, state.fold);
  for (const id of ["grav", "hinge", "edge"]) sim.settings[{ grav: "gravity", hinge: "hinge", edge: "edge" }[id]] = +$(id).value;
  renderFolds();
  summary();
  drawPlan();
  $("dia-out").textContent = cm(state.dia);
  if (!scene) return;
  const M = sim.M;
  if (mesh) { scene.remove(mesh, lines); meshGeo.dispose(); lineGeo.dispose(); }
  meshGeo = new THREE.BufferGeometry();
  meshGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(M.count * 3), 3));
  meshGeo.setIndex(M.T.flat());
  mesh = new THREE.Mesh(meshGeo, new THREE.MeshStandardMaterial({ color: state.clay.color, roughness: 0.62, metalness: 0, side: THREE.DoubleSide, flatShading: true }));
  lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(M.E.length * 6), 3));
  lineGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(M.E.length * 6), 3));
  lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 }));
  scene.add(mesh, lines);
  buildPlanGhost();
  drawPins();
  paintLines();
  // keep the visitor's own view while the frequency changes; a new size reframes
  if (framedDia !== state.dia) { framedDia = state.dia; frame(); }
}
let framedDia = 0;

// the flat pattern, faint, at the height the sheet hangs from
function buildPlanGhost() {
  if (planGroup) { scene.remove(planGroup); planGroup.traverse((o) => o.geometry?.dispose()); }
  planGroup = new THREE.Group();
  const M = sim.M, pos = [];
  for (const [a, b] of M.E) pos.push(M.V[a][0], M.V[a][1], 0, M.V[b][0], M.V[b][1], 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  planGroup.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xebe5da, transparent: true, opacity: 0.13 })));
  planGroup.visible = showPlan;
  scene.add(planGroup);
}
function drawPins() {
  if (!scene) return;
  if (pins) scene.remove(pins);
  pins = new THREE.Group();
  const R = state.dia / 2, g = new THREE.SphereGeometry(Math.max(2.5, R * 0.018), 14, 10);
  const m = new THREE.MeshBasicMaterial({ color: 0xebe5da });
  const cord = new THREE.LineBasicMaterial({ color: 0xebe5da, transparent: true, opacity: 0.5 });
  for (const i of sim.pinned) {
    const [x, y] = sim.M.V[i];
    const s = new THREE.Mesh(g, m);
    s.position.set(x, y, 0);
    pins.add(s);
    pins.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, 0), new THREE.Vector3(x, y, R * 1.6)]), cord));
  }
  scene.add(pins);
}

const tmp = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
const H4 = { a: 0, b: 1, c: 2, d: 3 };
// fold colours, always on: ridges that fold up in amber, valleys in cobalt
function paintLines() {
  if (!lines) return;
  const M = sim.M, P = sim.P, lc = lineGeo.attributes.color.array;
  M.E.forEach((_, k) => {
    let c = C_FLAT;
    const hi = M.eH[k];
    if (hi >= 0) {
      const h = M.H[hi];
      [h.a, h.b, h.c, h.d].forEach((i, j) => { tmp[j][0] = P[3 * i]; tmp[j][1] = P[3 * i + 1]; tmp[j][2] = P[3 * i + 2]; });
      const d = dihedral(tmp, H4);
      c = d > 0.04 ? C_UP : d < -0.04 ? C_DOWN : C_FLAT;
    }
    lc[6 * k] = lc[6 * k + 3] = c.r; lc[6 * k + 1] = lc[6 * k + 4] = c.g; lc[6 * k + 2] = lc[6 * k + 5] = c.b;
  });
  lineGeo.attributes.color.needsUpdate = true;
}

function sync() {
  if (!mesh) return;
  const P = sim.P, M = sim.M;
  meshGeo.attributes.position.array.set(P);
  meshGeo.attributes.position.needsUpdate = true;
  meshGeo.computeVertexNormals();
  meshGeo.computeBoundingSphere();
  const la = lineGeo.attributes.position.array;
  M.E.forEach(([a, b], k) => {
    la[6 * k] = P[3 * a]; la[6 * k + 1] = P[3 * a + 1]; la[6 * k + 2] = P[3 * a + 2];
    la[6 * k + 3] = P[3 * b]; la[6 * k + 4] = P[3 * b + 1]; la[6 * k + 5] = P[3 * b + 2];
  });
  lineGeo.attributes.position.needsUpdate = true;
  lineGeo.computeBoundingSphere();
}

function hud() {
  const s = sim.stats(), M = sim.M;
  $("dims").innerHTML = `${M.T.length.toLocaleString("en-AU")} triangles · ${M.H.length.toLocaleString("en-AU")} hinges<br>Drop ${cm(s.drop)} · spread ${cm(s.spread)}`;
}

// the main view, then the view from below in its corner box, without the
// faint flat pattern and the cord, which would cover the sheet
const boxEl = $("below");
function render() {
  const w = viewer.clientWidth, h = viewer.clientHeight;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
  renderer.render(scene, camera);
  const v = viewer.getBoundingClientRect(), b = boxEl.getBoundingClientRect();
  if (!b.width) return;
  const x = b.left - v.left, y = h - (b.top - v.top) - b.height;
  const plan = planGroup?.visible, pinsOn = pins?.visible;
  if (planGroup) planGroup.visible = false;
  if (pins) pins.visible = false;
  renderer.setScissorTest(true);
  renderer.setScissor(x, y, b.width, b.height);
  renderer.setViewport(x, y, b.width, b.height);
  // fill the box with the sheet as it hangs now, looking straight up
  const P = sim.P;
  let r = 1, zMin = 0;
  for (let i = 0; i < P.length; i += 3) {
    r = Math.max(r, Math.hypot(P[i], P[i + 1]));
    zMin = Math.min(zMin, P[i + 2]);
  }
  below.position.set(0, 0, zMin - (r * 1.12) / Math.tan(THREE.MathUtils.degToRad(16)));
  below.lookAt(0, 0, zMin);
  below.aspect = b.width / b.height;
  below.updateProjectionMatrix();
  renderer.render(scene, below);
  renderer.setScissorTest(false);
  if (planGroup) planGroup.visible = plan;
  if (pins) pins.visible = pinsOn;
}

function resize() {
  if (!renderer) return;
  const w = viewer.clientWidth, h = viewer.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewer);

// --------------------------------------------------------------- start up
renderSupports();
renderClays();
rebuild();
resize();
frame();

let frameNo = 0;
function tick() {
  sim.step();
  if (++frameNo % 6 === 0) { paintLines(); hud(); }
  sync();
  if (renderer) { controls.update(); render(); }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
