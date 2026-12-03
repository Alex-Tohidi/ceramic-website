// Babel in Bloom tower, generated in the browser.
//
// The plan is the same Kheper torus flat pattern as the Muqarnas pendant:
// for frequency n, ring k of the pattern sits at radius sin²(πk / 2n) with n
// points, odd rings turned half a step. The tower has n levels. Level 0 (the
// base) takes the outer ring n, each level up steps in to the next ring, so
// the tower narrows slowly at the bottom and quickly towards the summit, as
// the rings of the pattern do.
//
// Each level is a fluted wall: its outline zig-zags between the points of
// its ring (the flutes) and the points of the ring inside it. Every other
// face is cut with an arched opening, alternating level to level. The top
// of each level is a flat terrace up to the next level.
//
// Units are mm, y is up, the base sits on the floor at y = 0.

import * as THREE from "three";

const CORE = 0.1; // the summit keeps this share of the radius (a centre column)

/** Normalised ring radius, remapped so the centre stays a column. */
function ringRadius(k, n) {
  return CORE + (1 - CORE) * Math.sin((Math.PI * k) / (2 * n)) ** 2;
}

/** Zig-zag outline of the level that sits on ring m, as [x, z] points. */
function outline(m, n, R) {
  const tip = ringRadius(m, n) * R;
  const inner = ringRadius(m - 1, n) * R;
  const valley = inner + (tip - inner) * 0.35; // keeps the next level inside
  const off = (m % 2) * (Math.PI / n);
  const pts = [];
  for (let j = 0; j < n; j++) {
    const a = (2 * Math.PI * j) / n + off;
    const b = a + Math.PI / n;
    pts.push([tip * Math.cos(a), tip * Math.sin(a)]);
    pts.push([valley * Math.cos(b), valley * Math.sin(b)]);
  }
  return pts;
}

/**
 * @param {object} o
 * @param {number} o.frequency   5 to 17: circles in the plan, levels in the tower
 * @param {number} o.diameter    base diameter in mm
 * @param {number} o.height      total height in mm
 * @param {string} o.glaze       hex colour of the glaze
 * @returns {{ geometry: THREE.BufferGeometry, heightMm: number, levels: number, openings: number, windowGeometry: THREE.BufferGeometry }}
 */
export function buildTower({ frequency: n, diameter, height, glaze }) {
  const R = diameter / 2;
  const pos = [];
  const col = [];
  const glow = []; // the inner faces of the openings, lit when the light is on
  const white = new THREE.Color("#f4f2ec");
  const tint = new THREE.Color(glaze);
  const c = new THREE.Color();

  // Glaze sprayed like snow on a mountain: full at the base, thinning out,
  // the summit left white.
  const colourAt = (y) => {
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    const strength = 1 - THREE.MathUtils.smoothstep(t, 0.08, 0.92);
    return c.copy(white).lerp(tint, strength ** 0.8);
  };
  const tri = (a, b, d, out = pos, colour = true) => {
    for (const p of [a, b, d]) {
      out.push(p[0], p[1], p[2]);
      if (colour) {
        const k = colourAt(p[1]);
        col.push(k.r, k.g, k.b);
      }
    }
  };

  // level heights: wider levels are taller
  const ms = Array.from({ length: n }, (_, i) => n - i); // ring of each level
  const weights = ms.map((m) => ringRadius(m, n) ** 0.55);
  const wSum = weights.reduce((s, w) => s + w, 0);
  let y0 = 0;
  let openings = 0;

  ms.forEach((m, level) => {
    const h = (height * weights[level]) / wSum;
    const y1 = y0 + h;
    const ring = outline(m, n, R);

    // walls, one face per zig-zag segment
    for (let i = 0; i < ring.length; i++) {
      const A = ring[i];
      const B = ring[(i + 1) % ring.length];
      const w = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const map = (u, v) => [A[0] + ((B[0] - A[0]) * u) / w, y0 + v, A[1] + ((B[1] - A[1]) * u) / w];

      const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, h), new THREE.Vector2(0, h)]);
      const half = w * 0.26;
      const top = h * 0.72;
      const bottom = h * 0.2;
      const cut = (i + level) % 2 === 0 && half > 5 && top - bottom > half * 1.6;
      if (cut) {
        const cx = w / 2;
        const arch = new THREE.Path();
        arch.moveTo(cx - half, bottom);
        arch.lineTo(cx + half, bottom);
        arch.lineTo(cx + half, top - half);
        arch.absarc(cx, top - half, half, 0, Math.PI, false);
        arch.lineTo(cx - half, bottom);
        shape.holes.push(arch);
        openings++;
        // a dark/lit backing a little inside the opening, so the arch reads
        // as a hole into a hollow tower
        const inset = 0.92;
        const P = (u, v) => { const p = map(u, v); return [p[0] * inset, p[1], p[2] * inset]; };
        const steps = 8;
        const back = [P(cx - half, bottom), P(cx + half, bottom), P(cx + half, top - half)];
        for (let s = 0; s <= steps; s++) {
          const a = (Math.PI * s) / steps;
          back.push(P(cx + half * Math.cos(a), top - half + half * Math.sin(a)));
        }
        back.push(P(cx - half, top - half));
        for (let s = 1; s < back.length - 1; s++) tri(back[0], back[s], back[s + 1], glow, false);
      }
      const g = new THREE.ShapeGeometry(shape, 6);
      const p = g.attributes.position;
      const idx = g.index.array;
      for (let t = 0; t < idx.length; t += 3) {
        tri(...[idx[t], idx[t + 1], idx[t + 2]].map((k) => map(p.getX(k), p.getY(k))));
      }
      g.dispose();
    }

    // terrace on top, up to the next level (or a flat cap at the summit)
    const outer = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, z)));
    if (m > 1) outer.holes.push(new THREE.Path(outline(m - 1, n, R).map(([x, z]) => new THREE.Vector2(x, z)).reverse()));
    const g = new THREE.ShapeGeometry(outer, 1);
    const p = g.attributes.position;
    const idx = g.index.array;
    const at = (k) => [p.getX(k), y1, p.getY(k)];
    for (let t = 0; t < idx.length; t += 3) tri(at(idx[t]), at(idx[t + 2]), at(idx[t + 1]));
    g.dispose();

    y0 = y1;
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  const windowGeometry = new THREE.BufferGeometry();
  windowGeometry.setAttribute("position", new THREE.Float32BufferAttribute(glow, 3));
  return { geometry, windowGeometry, heightMm: height, levels: n, openings };
}
