// Babel in Bloom tower, generated in the browser.
//
// The tower stands on a solid round base (no openings). Above it are n
// levels, one per circle of the torus pattern (the frequency). Each level is
// a hollow wall of n pointed petals, one per circle, each petal two curves
// meeting at a sharp tip, with an arched opening cut right through each curve. Each level is a tube that runs down
// inside the level below it, so between two levels there is a ring of open
// cells, divided at the valleys between lobes. They are open at the top: from
// above you look down into voids, and the light inside shows through them and
// through the arches. The top level is closed with a star-shaped cap.
//
// Walls have real thickness, so the arches show their cut reveals.
// Units are mm, y is up, the floor is y = 0.

import * as THREE from "three";

const LOBE_DEPTH = 0.8; // valley radius / petal tip radius
const BULGE = 0.11; // how far each petal curve bows out, as a share of its length
const TOP_RADIUS = 0.16; // the top level, as a share of the base radius
// Points along each petal curve, from the valley (0) to the tip (1). The
// middle stretch is one wide face, so an arch can be cut through it.
const ARC_T = [0, 0.1, 0.25, 0.75, 0.9];
export const PER_PETAL = ARC_T.length * 2; // outline points per petal
const ARCH_FACES = [2, 2 + ARC_T.length]; // the middle face of each curve

/**
 * Petal outline at tip radius r, as [x, z]. As in the torus pattern, each
 * petal is two curves (arcs of neighbouring circles) that bow outwards and
 * meet in a single sharp point at the tip; neighbouring petals meet in a
 * valley between them.
 */
function outline(r, n) {
  const pts = [];
  const half = Math.PI / n;
  const at = (rad, a) => [rad * Math.cos(a), rad * Math.sin(a)];
  for (let j = 0; j < n; j++) {
    const a = (2 * Math.PI * j) / n;
    const v0 = at(r * LOBE_DEPTH, a - half);
    const tip = at(r, a);
    const v1 = at(r * LOBE_DEPTH, a + half);
    const curve = (A, B) => { // from a valley A towards the tip B
      const dx = B[0] - A[0], dz = B[1] - A[1];
      const len = Math.hypot(dx, dz);
      let nx = dz / len, nz = -dx / len; // bow away from the axis
      if (nx * (A[0] + B[0]) + nz * (A[1] + B[1]) < 0) { nx = -nx; nz = -nz; }
      // the bow is fullest near the valley and runs straight into the tip,
      // so the two curves of a petal meet at a sharp point
      return ARC_T.map((u) => { // u: 0 at the valley, 1 at the tip
        const bow = (27 / 4) * BULGE * len * u * (1 - u) ** 2;
        return [A[0] + dx * u + nx * bow, A[1] + dz * u + nz * bow];
      });
    };
    pts.push(...curve(v0, tip)); // valley ... towards the tip
    pts.push(tip, ...curve(v1, tip).slice(1).reverse()); // tip ... towards the next valley
  }
  return pts; // index j * PER_PETAL is a valley, + ARC_T.length the tip
}

/**
 * @param {object} o
 * @param {number} o.frequency  circles in the plan = levels
 * @param {number} o.diameter   base diameter, mm
 * @param {number} o.height     total height including the base, mm
 * @param {number} o.baseHeight solid base, mm
 * @param {string} o.glaze      hex colour of the sprayed glaze
 */
export function buildTower({ frequency: n, diameter, height, baseHeight = 100, glaze }) {
  const R = diameter / 2;
  const t = THREE.MathUtils.clamp(diameter * 0.015, 3.5, 7); // wall thickness
  const pos = [];
  const col = [];
  const white = new THREE.Color("#f4f2ec");
  const tint = new THREE.Color(glaze);
  const c = new THREE.Color();
  const colourAt = (y) => {
    const s = THREE.MathUtils.clamp(y / height, 0, 1);
    const strength = 1 - THREE.MathUtils.smoothstep(s, 0.12, 0.92);
    return c.copy(white).lerp(tint, strength ** 0.8);
  };
  const shadow = new THREE.Color("#2b2622");
  let dark = false; // the floor inside the tower, seen down the open cells
  const push = (p, m = 1) => {
    pos.push(p[0], p[1], p[2]);
    const k = dark ? shadow : colourAt(p[1]);
    col.push(k.r * m, k.g * m, k.b * m);
  };
  // Inside the open cells the light from outside falls off with depth. The
  // renderer has no shadows, so this is baked into the colour (occ gives a
  // 0..1 multiplier from the local coordinates).
  const addGeometry = (g, map, flip = false, occ = null) => {
    const p = g.attributes.position;
    const idx = g.index ? g.index.array : [...Array(p.count).keys()];
    for (let i = 0; i < idx.length; i += 3) {
      const ks = [idx[i], idx[i + 1], idx[i + 2]];
      const tri = ks.map((k) => [map(p.getX(k), p.getY(k), p.getZ(k)), occ ? occ(p.getX(k), p.getY(k), p.getZ(k)) : 1]);
      if (flip) tri.reverse();
      tri.forEach(([q, m]) => push(q, m));
    }
    g.dispose();
  };
  const falloff = (depth, width) => 0.22 + 0.78 * Math.exp(-Math.max(0, depth) / Math.max(width * 0.7, 1));

  // ------------------------------------------------------------ base
  const base = new THREE.CylinderGeometry(R, R, baseHeight, 96, 1, true);
  addGeometry(base, (x, y, z) => [x, y + baseHeight / 2, z]);
  dark = true;
  addGeometry(new THREE.CircleGeometry(R, 96), (x, y) => [x, baseHeight, -y]);
  dark = false;

  // --------------------------------------------------------- levels
  // radii taper from the base to the top; every level steps in by at least
  // a cell's width so the voids between levels stay open
  const radii = [];
  for (let k = 0; k < n; k++) {
    const f = n === 1 ? 0 : k / (n - 1);
    let r = R * (1 - (1 - TOP_RADIUS) * f ** 1.15) * 0.98;
    if (k) r = Math.min(r, radii[k - 1] - 2.2 * t / LOBE_DEPTH);
    radii.push(Math.max(r, R * 0.06));
  }
  // band heights: wider levels are taller
  const tower = height - baseHeight;
  const weights = radii.map((r) => r ** 0.6);
  const wSum = weights.reduce((s, w) => s + w, 0);
  const ys = [baseHeight];
  for (const w of weights) ys.push(ys[ys.length - 1] + (tower * w) / wSum);

  let openings = 0;
  const shapeFor = (w, h, kind) => {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, h), new THREE.Vector2(0, h)]);
    if (!kind) return shape;
    const cx = w / 2;
    const small = kind === "inner";
    let half = Math.min(w * (small ? 0.22 : 0.36), h * (small ? 0.16 : 0.27));
    const bottom = h * (small ? 0.26 : 0.13);
    const top = h * (small ? 0.74 : 0.87);
    if (half < 4) return shape; // too small to cut
    const hole = new THREE.Path();
    if (half < 9) {
      // small square windows high up, as on the top column
      half = Math.min(half, 6);
      const yMid = h * 0.55;
      hole.moveTo(cx - half, yMid - half);
      hole.lineTo(cx + half, yMid - half);
      hole.lineTo(cx + half, yMid + half);
      hole.lineTo(cx - half, yMid + half);
      hole.lineTo(cx - half, yMid - half);
    } else {
      hole.moveTo(cx - half, bottom);
      hole.lineTo(cx + half, bottom);
      hole.lineTo(cx + half, top - half);
      hole.absarc(cx, top - half, half, 0, Math.PI, false);
      hole.lineTo(cx - half, bottom);
    }
    shape.holes.push(hole);
    if (!small) openings++;
    return shape;
  };

  /** Wall along an outline between y0 and y1, thickness t inward. Faces
   * inside a cell darken with depth below the cell's open top (cellTop),
   * on the outer side (inner bands) or the inner side (outer bands). */
  const wall = (ring, y0, y1, kind, cell) => {
    const h = y1 - y0;
    for (let i = 0; i < ring.length; i++) {
      const A = ring[i];
      const B = ring[(i + 1) % ring.length];
      const dx = B[0] - A[0], dz = B[1] - A[1];
      const w = Math.hypot(dx, dz);
      const ux = dx / w, uz = dz / w;
      // inward normal: towards the axis
      let nx = -uz, nz = ux;
      if (nx * (A[0] + B[0]) + nz * (A[1] + B[1]) > 0) { nx = -nx; nz = -nz; }
      const g = new THREE.ExtrudeGeometry(shapeFor(w, h, ARCH_FACES.includes(i % PER_PETAL) ? kind : null), { depth: t, bevelEnabled: false, curveSegments: 5 });
      const occ = cell && ((u, v, d) => {
        const inCell = cell.side === "out" ? d < t * 0.5 : d > t * 0.5;
        return inCell ? falloff(cell.top - (y0 + v), cell.width) : 1;
      });
      addGeometry(g, (u, v, d) => [A[0] + ux * u + nx * d, y0 + v, A[1] + uz * u + nz * d], false, occ);
    }
  };

  for (let k = 0; k < n; k++) {
    const ring = outline(radii[k], n);
    // the band where this level shows, its lobe fronts cut with arches
    const width = k < n - 1 ? (radii[k] - radii[k + 1]) * LOBE_DEPTH : radii[k];
    wall(ring, ys[k], ys[k + 1], "outer", k < n - 1 ? { side: "in", top: ys[k + 1], width } : null);
    // the part running down inside the level below, with smaller openings
    if (k > 0) wall(ring, ys[k - 1], ys[k], "inner", { side: "out", top: ys[k], width: (radii[k - 1] - radii[k]) * LOBE_DEPTH });
    // cell walls at the valleys, out to the level below
    if (k > 0) {
      const outer = outline(radii[k - 1], n);
      for (let j = 0; j < ring.length; j += PER_PETAL) {
        const a = outer[j], b = ring[j];
        const dx = a[0] - b[0], dz = a[1] - b[1];
        const len = Math.hypot(dx, dz) - t;
        if (len <= 1) continue;
        const ux = dx / Math.hypot(dx, dz), uz = dz / Math.hypot(dx, dz);
        const g = new THREE.BoxGeometry(len, ys[k] - ys[k - 1], t * 0.8);
        const mx = b[0] + ux * (t * 0.5 + len / 2), mz = b[1] + uz * (t * 0.5 + len / 2);
        const ang = Math.atan2(uz, ux);
        const cos = Math.cos(ang), sin = Math.sin(ang);
        const hh = ys[k] - ys[k - 1];
        addGeometry(g, (x, y, z) => [mx + x * cos - z * sin, (ys[k - 1] + ys[k]) / 2 + y, mz + x * sin + z * cos], false,
          (x, y) => falloff(hh / 2 - y, len));
      }
    }
  }
  // star cap on the top level
  const top = outline(radii[n - 1], n);
  const cap = new THREE.ShapeGeometry(new THREE.Shape(top.map(([x, z]) => new THREE.Vector2(x, z))), 1);
  addGeometry(cap, (x, y) => [x, ys[n] - 0.5, y], true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return { geometry, heightMm: height, levels: n, openings, levelTops: ys };
}
