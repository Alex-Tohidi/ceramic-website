// Wall piece geometry. Pure JavaScript with no dependencies, so it runs in
// the browser and in Node tests alike. Millimetres, as printed: the piece
// lies flat in the x, z plane, its back on the print bed at y = 0, and its
// front (the glazed face) at y = thickness. The app turns it onto the wall.
//
// It follows the owner's Rhino file "Flat patterns.3dm" and the wall pieces
// in the photographs:
//
// 1. Pattern. The Kheper torus loops for the chosen frequency, drawn flat
//    (data/wall-patterns.js). Each loop is printed as a rib ribWidthMm wide
//    and as tall as the piece is thick, all meeting at a solid hub in the
//    centre. The ribs are printed upright, so the pattern is the same at
//    every layer: nothing overhangs, and every design prints.
// 2. Rim. A wall rimMm wide that follows the outermost loops lobe by lobe,
//    with the inward corners between the lobes softened (as on the candle
//    holder), so the outside of the rim is the diameter chosen.
// 3. Glaze. Only the front is glazed: the tops of the ribs, hub and rim.
//    The glaze thins and breaks lighter over the rounded edges, runs a
//    millimetre or two down the sides, and pools where ribs cross.
// Pattern, hub and rim are one mesh: one piece of clay, one glaze.

import { WALL_PATTERNS } from "../data/wall-patterns.js";
import { outlineOfLoops, offsetLoop } from "./candle-geometry.js";

const TWO_PI = Math.PI * 2;

/** A point on a uniform periodic cubic B-spline, segment i, 0 <= t < 1. */
function bspline(cps, i, t) {
  const n = cps.length;
  const p0 = cps[i % n], p1 = cps[(i + 1) % n], p2 = cps[(i + 2) % n], p3 = cps[(i + 3) % n];
  const t2 = t * t, t3 = t2 * t;
  const b0 = (1 - t) ** 3 / 6;
  const b1 = (3 * t3 - 6 * t2 + 4) / 6;
  const b2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
  const b3 = t3 / 6;
  return [
    b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
    b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
  ];
}

/** Resample a closed polyline to `m` points evenly spaced along it. */
function resample(pts, m) {
  const n = pts.length;
  const cum = [0];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const L = cum[n];
  const out = [];
  let k = 0;
  for (let j = 0; j < m; j++) {
    const s = (L * j) / m;
    while (cum[k + 1] < s) k++;
    const a = pts[k], b = pts[(k + 1) % n];
    const u = (s - cum[k]) / (cum[k + 1] - cum[k] || 1);
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return { pts: out, length: L };
}

/** The frequencies there are patterns for. */
export const WALL_FREQUENCIES = Object.keys(WALL_PATTERNS).map(Number).sort((a, b) => a - b);

/**
 * The loops of the pattern for a frequency, as arrays of [x, y] at radius 1:
 * the first curve from the Rhino file, and n - 1 copies turned about the
 * centre.
 */
export function wallLoops(frequency, perSegment = 24) {
  const flat = WALL_PATTERNS[frequency];
  if (!flat) throw new Error(`No pattern for frequency ${frequency}`);
  const cps = [];
  for (let i = 0; i < flat.length; i += 2) cps.push([flat[i], flat[i + 1]]);
  const n = frequency;
  const first = [];
  for (let i = 0; i < cps.length; i++) for (let s = 0; s < perSegment; s++) first.push(bspline(cps, i, s / perSegment));
  const loops = [];
  for (let k = 0; k < n; k++) {
    const a = (TWO_PI * k) / n, c = Math.cos(a), s = Math.sin(a);
    loops.push(first.map(([x, y]) => [x * c - y * s, x * s + y * c]));
  }
  return loops;
}

/**
 * How much of the plan inside the rim is clay, from a raster of the ribs,
 * hub and rim at `cell` mm. Gives the volume, the glazed face, and the
 * share left open.
 */
function planRaster(ribs, hubR, rimIn, rimOut, R, cell) {
  const N = Math.ceil((2 * R) / cell) + 2;
  const grid = new Uint8Array(N * N);
  const toCell = (v) => Math.floor((v + R) / cell) + 1;
  const stamp = (x, y, rad) => {
    const r2 = rad * rad;
    const i0 = toCell(x - rad), i1 = toCell(x + rad), j0 = toCell(y - rad), j1 = toCell(y + rad);
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) {
      const cy = (j - 1 + 0.5) * cell - R - y;
      for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
        const cx = (i - 1 + 0.5) * cell - R - x;
        if (cx * cx + cy * cy <= r2) grid[j * N + i] = 1;
      }
    }
  };
  for (const { pts, width } of ribs) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (cell * 0.7)));
      for (let s = 0; s < steps; s++) stamp(a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps, width / 2);
    }
  }
  stamp(0, 0, hubR);
  let clay = 0, inside = 0, rim = 0;
  for (let j = 0; j < N; j++) {
    const y = (j - 1 + 0.5) * cell - R;
    for (let i = 0; i < N; i++) {
      const x = (i - 1 + 0.5) * cell - R;
      const r = Math.hypot(x, y);
      const t = Math.atan2(y, x);
      const ri = rimIn(t), ro = rimOut(t);
      if (r > ro) continue;
      if (r >= ri) { rim++; continue; }
      inside++;
      if (grid[j * N + i]) clay++;
    }
  }
  const a = cell * cell;
  return { clayMm2: clay * a, insideMm2: inside * a, rimMm2: rim * a };
}

/**
 * The share of the face inside the rim that is open, for a frequency and
 * diameter. Used to keep enough openings in every design.
 */
export function openShare(frequency, diameter, G) {
  return buildWall({ frequency, diameter, thickness: 20 }, G, { meshless: true }).stats.openShare;
}

/** The highest frequency that keeps at least G.minOpenShare of the face open. */
export function maxFrequency(diameter, G, limits) {
  // the open share falls as the frequency rises, so stop at the first miss
  let best = limits.min;
  for (let f = limits.min; f <= limits.max; f++) {
    if (openShare(f, diameter, G) < G.minOpenShare) break;
    best = f;
  }
  return best;
}

/**
 * @param {object} o  frequency, diameter, thickness (mm)
 * @param {object} G  WALL_GEOMETRY
 * @param {object} [opt] meshless: true for the numbers only
 * @returns {{ positions:number[], indices:number[], glaze:number[], pool:number[], stats:object }}
 *   glaze: per vertex, 1 glazed, 0 bare clay. pool: 1 where glaze pools.
 */
export function buildWall(o, G, opt = {}) {
  const n = o.frequency;
  const H = o.thickness;
  const w = G.ribWidthMm;
  const T = G.rimMm;
  const R = o.diameter / 2;

  const unit = wallLoops(n);
  const outline = outlineOfLoops(unit);
  // The outside of the rim reaches the diameter. The ribs run 1 mm into the
  // rim so they print as one piece with it (as on the candle holder).
  const S = (R - T - w / 2 + 1) / outline.max;
  const rimIn = (t) => S * outline.at(t) + w / 2 - 1;
  const rimOut = (t) => rimIn(t) + T;

  // ribs: each loop scaled and resampled about every 1.5 mm
  const ribs = unit.map((loop) => {
    const scaled = loop.map(([x, y]) => [x * S, y * S]);
    let L = 0;
    for (let i = 0; i < scaled.length; i++) {
      const a = scaled[i], b = scaled[(i + 1) % scaled.length];
      L += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const m = Math.min(900, Math.max(120, Math.ceil(L / 1.5)));
    return { ...resample(scaled, m), width: w };
  });
  const rimSegs = Math.min(1440, Math.max(360, Math.ceil((TWO_PI * R) / 1.5)));
  const rimPts = [];
  for (let j = 0; j < rimSegs; j++) {
    const t = (TWO_PI * j) / rimSegs, r = rimIn(t) + T / 2;
    rimPts.push([r * Math.cos(t), r * Math.sin(t)]);
  }
  const rim = { pts: rimPts, width: T, length: 0 };
  const hubR = w * G.hubRatio;

  const plan = planRaster(ribs, hubR, rimIn, rimOut, R, o.diameter > 260 ? 1 : 0.75);
  const faceMm2 = plan.clayMm2 + plan.rimMm2; // the glazed front, in plan
  let perim = 0; // edge length of the front, for the glaze run down the sides
  for (const r of ribs) perim += 2 * r.length;
  for (let j = 0; j < rimSegs; j++) {
    const a = rimPts[j], b = rimPts[(j + 1) % rimSegs];
    perim += 2 * Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const volume = faceMm2 * H; // mm³: ribs, hub and rim are upright walls
  const stats = {
    frequency: n,
    loops: n,
    volumeCm3: volume / 1000,
    // as the pendant's price expects: surface that, at the wall thickness,
    // holds this much clay (cm²), and the area glazed (cm², one side)
    areaCm2: volume / G.priceWallMm / 100,
    glazeAreaCm2: (faceMm2 + perim * 0.5 * G.glazeRunMm) / 100,
    faceCm2: faceMm2 / 100,
    openShare: 1 - plan.clayMm2 / plan.insideMm2,
    diameterMm: o.diameter,
    thicknessMm: H,
  };
  if (opt.meshless) return { positions: [], indices: [], glaze: [], pool: [], stats };

  // ------------------------------------------------- where glaze pools
  // Near a crossing, or where a rib meets the rim or the hub, the glaze
  // gathers: a grid of every centreline point, by rib.
  const cellSz = w * 1.5;
  const buckets = new Map();
  const key = (x, y) => `${Math.floor(x / cellSz)},${Math.floor(y / cellSz)}`;
  const all = [...ribs, rim];
  all.forEach((r, id) => r.pts.forEach(([x, y], i) => {
    if (i % 2) return; // every other point is plenty
    const k = key(x, y);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(x, y, id);
  }));
  const poolAt = (x, y, id) => {
    const cx = Math.floor(x / cellSz), cy = Math.floor(y / cellSz);
    let best = Infinity;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const b = buckets.get(`${cx + dx},${cy + dy}`);
      if (!b) continue;
      for (let k = 0; k < b.length; k += 3) {
        if (b[k + 2] === id) continue;
        const d = Math.hypot(b[k] - x, b[k + 1] - y);
        if (d < best) best = d;
      }
    }
    const hub = Math.hypot(x, y) - hubR;
    best = Math.min(best, Math.max(0, hub) * 1.4);
    // 1 right on a crossing, 0 a rib's width away
    const t = Math.min(1, Math.max(0, (best - 0.25 * w) / (1.1 * w)));
    return 1 - t * t * (3 - 2 * t);
  };

  // ------------------------------------------------------------- mesh
  const positions = [], indices = [], glaze = [], pool = [];
  const vert = (x, y, z, g, p) => { positions.push(x, y, z); glaze.push(g); pool.push(p); return glaze.length - 1; };
  const triNormalY = (a, b, c) => {
    const P = positions;
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2];
    const vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
    return { y: uz * vx - ux * vz, len: Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) };
  };
  // flip a run of triangles so that triangle `probe` faces +y (or -y)
  const orient = (from, probe, up) => {
    const ny = triNormalY(indices[probe], indices[probe + 1], indices[probe + 2]).y;
    if ((ny > 0) !== up) for (let k = from; k < indices.length; k += 3) {
      const t = indices[k + 1]; indices[k + 1] = indices[k + 2]; indices[k + 2] = t;
    }
  };

  // The section of a rib: upright sides, a top with rounded edges. Each
  // point: lateral offset d (to the left of the loop), height y, glaze g.
  const section = (width, H) => {
    const rr = Math.min(G.edgeRoundMm, width * 0.3);
    const run = G.glazeRunMm;
    const h = width / 2;
    const pts = [[h, 0, 0], [h, Math.max(0, H - rr - run), 0]];
    const arcSteps = 5;
    for (let k = 0; k <= arcSteps; k++) {
      const a = (Math.PI / 2) * (k / arcSteps);
      pts.push([h - rr + rr * Math.cos(a), H - rr + rr * Math.sin(a), 0.42 + 0.5 * (k / arcSteps) ** 1.5]);
    }
    pts.push([0, H, 1]);
    for (let k = arcSteps; k >= 0; k--) {
      const a = (Math.PI / 2) * (k / arcSteps);
      pts.push([-(h - rr + rr * Math.cos(a)), H - rr + rr * Math.sin(a), 0.42 + 0.5 * (k / arcSteps) ** 1.5]);
    }
    pts.push([-h, Math.max(0, H - rr - run), 0], [-h, 0, 0]);
    return pts;
  };

  const tube = (r, id, topY = H) => {
    const sec = section(r.width, topY);
    const m = r.pts.length;
    const offs = sec.map(([d]) => offsetLoop(r.pts, d));
    const pools = r.pts.map(([x, y]) => poolAt(x, y, id));
    const start = glaze.length;
    for (let j = 0; j < sec.length; j++) {
      const [, y, g] = sec[j];
      for (let i = 0; i < m; i++) {
        const [px, pz] = offs[j][i];
        vert(px, y, pz, g, g > 0.3 ? pools[i] : 0);
      }
    }
    const from = indices.length;
    const top = sec.findIndex((s) => s[0] === 0); // the centre of the top
    let probe = -1;
    for (let j = 0; j < sec.length - 1; j++) {
      for (let i = 0; i < m; i++) {
        const i1 = (i + 1) % m;
        const a = start + j * m + i, b = start + j * m + i1, c = start + (j + 1) * m + i, d = start + (j + 1) * m + i1;
        if (j === top && probe < 0) probe = indices.length;
        indices.push(a, c, b, b, c, d);
      }
    }
    orient(from, probe, true);
    // the back, on the wall
    const b0 = glaze.length;
    for (let i = 0; i < m; i++) {
      vert(offs[0][i][0], 0, offs[0][i][1], 0, 0);
      vert(offs[sec.length - 1][i][0], 0, offs[sec.length - 1][i][1], 0, 0);
    }
    const fromB = indices.length;
    for (let i = 0; i < m; i++) {
      const i1 = (i + 1) % m;
      indices.push(b0 + 2 * i, b0 + 2 * i1, b0 + 2 * i + 1, b0 + 2 * i + 1, b0 + 2 * i1, b0 + 2 * i1 + 1);
    }
    orient(fromB, fromB, false);
  };
  // The ribs' tops sit a hair (G.ribDropMm) below the hub's and the rim's,
  // where they run into them. Level with them, the screen cannot tell which
  // face is in front, and the centre flickers as the piece turns.
  ribs.forEach((r, id) => tube(r, id, H - G.ribDropMm));
  tube(rim, ribs.length);

  // the hub where every loop meets: a solid disc, its edge rounded like a rib
  const hubLoop = [];
  const hs = 64;
  for (let j = 0; j < hs; j++) hubLoop.push([(hubR - w / 2) * Math.cos((TWO_PI * j) / hs), (hubR - w / 2) * Math.sin((TWO_PI * j) / hs)]);
  tube({ pts: hubLoop, width: w }, -1);
  // the flat top inside the rounded edge, meeting the edge's flat part
  // without overlapping it
  const capR = hubR - w + Math.min(G.edgeRoundMm, w * 0.3);
  const c0 = vert(0, H, 0, 1, 1);
  const ring = glaze.length;
  for (let j = 0; j < hs; j++) {
    const t = (TWO_PI * j) / hs;
    vert(capR * Math.cos(t), H, capR * Math.sin(t), 1, 1);
  }
  const fromH = indices.length;
  for (let j = 0; j < hs; j++) indices.push(c0, ring + j, ring + ((j + 1) % hs));
  orient(fromH, fromH, true);

  return { positions, indices, glaze, pool, stats };
}
