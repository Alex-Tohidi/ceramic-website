// Babel in Bloom tower, generated in the browser.
//
// The tower stands on a solid round base (no openings). Above it are n
// levels, one per circle of the torus pattern (the frequency). Each level is
// a hollow, lobed wall: n lobes, one per circle, with an arched opening cut
// right through the front of every lobe. Each level is a tube that runs down
// inside the level below it, so between two levels there is a ring of open
// cells, divided at the valleys between lobes. They are open at the top: from
// above you look down into voids, and the light inside shows through them and
// through the arches. The top level is closed with a star-shaped cap.
//
// Walls have real thickness, so the arches show their cut reveals.
// Units are mm, y is up, the floor is y = 0.

import * as THREE from "three";

const LOBE_DEPTH = 0.86; // valley radius / lobe radius
const SHOULDER = 0.5; // share of the lobe angle taken by its flat front
const TOP_RADIUS = 0.16; // the top level, as a share of the base radius

/** Lobed outline at radius r: per lobe a valley, two shoulders, as [x, z]. */
function outline(r, n) {
  const pts = [];
  const half = Math.PI / n;
  for (let j = 0; j < n; j++) {
    const a = (2 * Math.PI * j) / n;
    const sv = r * LOBE_DEPTH;
    pts.push([sv * Math.cos(a - half), sv * Math.sin(a - half)]);
    const rs = r * 0.97;
    pts.push([rs * Math.cos(a - half * SHOULDER), rs * Math.sin(a - half * SHOULDER)]);
    pts.push([rs * Math.cos(a + half * SHOULDER), rs * Math.sin(a + half * SHOULDER)]);
  }
  return pts; // face i -> i+1: i % 3 === 1 is a lobe front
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
    let half = Math.min(w * (small ? 0.2 : 0.32), h * (small ? 0.16 : 0.27));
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
      const g = new THREE.ExtrudeGeometry(shapeFor(w, h, i % 3 === 1 ? kind : null), { depth: t, bevelEnabled: false, curveSegments: 5 });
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
      for (let j = 0; j < ring.length; j += 3) {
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
