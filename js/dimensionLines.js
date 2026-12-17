// Dimension lines on the 3D preview, drawn the way an architect dimensions an
// elevation: a thin line with short ticks at each end and the size in whole
// centimetres. One for the width and one for the height, kept beside the
// piece and turned towards the camera, so they read from any side. The
// figures are the ones the sliders set; nothing else is shown.

import * as THREE from "three";

const GAP = 0.08;  // gap between the piece and a line, as a share of its size
const TICK = 0.03; // half the length of an end tick, as a share of its size

/**
 * @param {object} o
 * @param {THREE.Scene} o.scene
 * @param {THREE.Camera} o.camera
 * @param {HTMLElement} o.viewer the box the canvas sits in
 * @param {"top"|"bottom"} [o.widthAt] where the width line goes: over the top
 *   of a standing piece, or under a hanging one
 */
export function dimensionLines({ scene, camera, viewer, widthAt = "top" }) {
  const color = getComputedStyle(viewer).getPropertyValue("--muted").trim() || "#8a8580";
  const material = new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9, toneMapped: false });
  const group = new THREE.Group();
  group.renderOrder = 10;
  scene.add(group);

  const widthLine = new THREE.LineSegments(new THREE.BufferGeometry(), material);
  const heightLine = new THREE.LineSegments(new THREE.BufferGeometry(), material);
  widthLine.renderOrder = heightLine.renderOrder = 10;
  group.add(widthLine, heightLine);

  const label = () => {
    const el = document.createElement("div");
    el.className = "dim-label";
    el.setAttribute("aria-hidden", "true");
    viewer.appendChild(el);
    return el;
  };
  const widthLabel = label();
  const heightLabel = label();

  const widthMid = new THREE.Vector3();
  const heightMid = new THREE.Vector3();
  const box = new THREE.Box3();
  const centre = new THREE.Vector3();
  const p = new THREE.Vector3();
  let ready = false;

  function segments(points) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    return g;
  }

  /** Set the lines around `object` and label them (sizes in mm). */
  function set(object, { widthMm, heightMm }) {
    object.updateMatrixWorld(true);
    box.setFromObject(object);
    if (box.isEmpty()) return;
    box.getCenter(centre);
    const w = box.max.x - box.min.x;
    const h = box.max.y - box.min.y;
    const size = Math.max(w, h);
    const gap = GAP * size, t = TICK * size;
    const x0 = -w / 2, x1 = w / 2, y0 = box.min.y, y1 = box.max.y;

    // the width, over the top (or under the bottom), with ticks
    const yw = widthAt === "bottom" ? y0 - gap : y1 + gap;
    widthLine.geometry.dispose();
    widthLine.geometry = segments([
      x0, yw, 0, x1, yw, 0,
      x0, yw - t, 0, x0, yw + t, 0,
      x1, yw - t, 0, x1, yw + t, 0,
    ]);
    widthMid.set(0, yw, 0);

    // the height, to the right, with ticks
    const xh = x1 + gap;
    heightLine.geometry.dispose();
    heightLine.geometry = segments([
      xh, y0, 0, xh, y1, 0,
      xh - t, y0, 0, xh + t, y0, 0,
      xh - t, y1, 0, xh + t, y1, 0,
    ]);
    heightMid.set(xh, (y0 + y1) / 2, 0);

    group.position.set(centre.x, 0, centre.z);
    widthLabel.textContent = `${Math.round(widthMm / 10)} cm`;
    heightLabel.textContent = `${Math.round(heightMm / 10)} cm`;
    ready = true;
  }

  function place(el, local, show) {
    if (!show) { el.style.visibility = "hidden"; return; }
    p.copy(local).applyMatrix4(group.matrixWorld).project(camera);
    const off = p.z > 1 || Math.abs(p.x) > 1.2 || Math.abs(p.y) > 1.2;
    el.style.visibility = off ? "hidden" : "visible";
    el.style.transform = `translate(${((p.x + 1) / 2) * viewer.clientWidth}px, ${((1 - p.y) / 2) * viewer.clientHeight}px) translate(-50%, -50%)`;
  }

  /** Call once a frame, before rendering. */
  function update() {
    if (!ready) return;
    // turn the lines to face the camera around the upright axis
    const dx = camera.position.x - group.position.x;
    const dz = camera.position.z - group.position.z;
    group.rotation.y = Math.atan2(dx, dz);
    group.updateMatrixWorld(true);
    // from straight above, the height line would point at the camera: hide it
    const flat = Math.hypot(dx, dz);
    const fromAbove = Math.abs(camera.position.y - box.getCenter(p).y) > 3 * flat;
    heightLine.visible = !fromAbove;
    place(widthLabel, widthMid, true);
    place(heightLabel, heightMid, !fromAbove);
  }

  /** Run `draw` with the lines hidden, for a picture of the piece alone. */
  function without(draw) {
    const was = group.visible;
    group.visible = false;
    try { draw(); } finally { group.visible = was; }
  }

  return { set, update, without };
}
