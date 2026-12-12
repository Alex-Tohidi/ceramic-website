// Candle holder geometry. Pure JavaScript with no dependencies, so it runs in
// the browser and in Node tests alike. Millimetres, y up, the holder as it
// stands on the table: open at the floor, the patterned face on top.
//
// It follows the owner's Rhino and Grasshopper files: the face patterns from
// "Flat patterns.3dm" and the toolpath of candle holder 7. The piece is
// printed face down: first the pattern, then the wall grows up from it.
//
// 1. Face. The Kheper torus loops for the chosen frequency, projected flat
//    (data/candle-patterns.js). Each loop is a rib ribWidthMm wide and
//    faceDepthMm deep, all meeting at a solid hub in the centre.
// 2. Wall. In plan it follows the outermost loops of the pattern, lobe by
//    lobe, with the inward corners between the lobes softened so they print.
//    Lower down the whole outline is scaled by the two graph mappers of the
//    Grasshopper script: a bell curve (the belly) and a straight line (the
//    lean). At the face the outline is exactly the pattern's.
// 3. Printable. Printed face down, every bit of wall sits on the layer below
//    it. The Curve slider runs from straight to the deepest belly that still
//    leans no more than maxOverhangDeg from upright, so the whole slider
//    always does something and every design prints.
// Face and wall are one mesh: one piece of clay, one glaze.

import { CANDLE_PATTERNS } from "../data/candle-patterns.js";

const TWO_PI = Math.PI * 2;

/** The pattern's loops for a frequency, as arrays of [x, y] at radius 1. */
export function patternLoops(frequency) {
  const loops = CANDLE_PATTERNS[frequency];
  if (!loops) throw new Error(`No pattern for frequency ${frequency}`);
  return loops.map((flat) => {
    const pts = [];
    for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
    return pts;
  });
}

/**
 * The outer outline of the pattern in polar form, at radius 1: for each of
 * `bins` directions, how far out the pattern reaches. The inward corners
 * between lobes are rounded over about `soften` radians.
 */
export function patternOutline(frequency, bins = 360, soften = 0.06) {
  const env = new Float64Array(bins);
  for (const loop of patternLoops(frequency)) {
    for (let i = 0; i < loop.length; i++) {
      // walk each segment finely so no direction is missed
      const [x0, y0] = loop[i];
      const [x1, y1] = loop[(i + 1) % loop.length];
      for (let s = 0; s < 8; s++) {
        const x = x0 + ((x1 - x0) * s) / 8, y = y0 + ((y1 - y0) * s) / 8;
        const r = Math.hypot(x, y);
        let b = Math.round(((Math.atan2(y, x) + TWO_PI) % TWO_PI) / TWO_PI * bins) % bins;
        if (r > env[b]) env[b] = r;
      }
    }
  }
  // fill any empty direction from its neighbours
  for (let k = 0; k < 2; k++) for (let b = 0; b < bins; b++) if (env[b] === 0) env[b] = Math.max(env[(b + 1) % bins], env[(b + bins - 1) % bins]);
  // soften the inward corners: a closing (max, then min) over a small window,
  // then a light average
  const w = Math.max(1, Math.round((soften / TWO_PI) * bins));
  const pass = (src, fn) => {
    const out = new Float64Array(bins);
    for (let b = 0; b < bins; b++) {
      let v = src[b];
      for (let k = -w; k <= w; k++) v = fn(v, src[(b + k + bins) % bins]);
      out[b] = v;
    }
    return out;
  };
  const closed = pass(pass(env, Math.max), Math.min);
  const smooth = new Float64Array(bins);
  for (let b = 0; b < bins; b++) {
    let s = 0;
    for (let k = -2; k <= 2; k++) s += closed[(b + k + bins) % bins];
    smooth[b] = s / 5;
  }
  const at = (theta) => {
    const f = (((theta % TWO_PI) + TWO_PI) % TWO_PI) / TWO_PI * bins;
    const i = Math.floor(f) % bins, j = (i + 1) % bins, t = f - Math.floor(f);
    return smooth[i] * (1 - t) + smooth[j] * t;
  };
  let max = 0;
  for (let b = 0; b < bins; b++) max = Math.max(max, smooth[b]);
  return { at, max };
}

/**
 * The scale of the wall outline from the floor (u = 0) to the face (u = 1).
 * @param {object} o  height, radius (widest at the face), bulge 0..1, lean -1..1
 * @param {object} W  CANDLE_WALL
 */
export function wallProfile(o, W) {
  const H = o.height, R = o.radius;
  const sigma = W.bulgeWidth, p = W.bulgeAt;
  const g = (u) => Math.exp(-((u - p) ** 2) / (2 * sigma * sigma));
  const g0 = g(0), g1 = g(1);
  let peak = 0;
  for (let i = 0; i <= 200; i++) {
    const u = i / 200;
    peak = Math.max(peak, g(u) - (g0 * (1 - u) + g1 * u));
  }
  // bell, brought to zero at the floor and at the face, peak 1
  const bell = (u) => Math.max(0, g(u) - (g0 * (1 - u) + g1 * u)) / (peak || 1);
  const limit = Math.tan((W.maxOverhangDeg * Math.PI) / 180);
  // On a low, wide wall a full lean would use up the whole overhang allowance
  // and leave no room for a belly; lean takes at most about half of it there.
  const leanAmt = o.lean * Math.min(W.leanMaxRatio, (0.55 * limit * H) / R);
  const make = (amp) => (u) => 1 + leanAmt * (1 - u) + amp * bell(u);
  const slope = (k) => {
    let m = 0;
    const steps = 200;
    for (let i = 1; i <= steps; i++) {
      const d = Math.abs(k(i / steps) - k((i - 1) / steps)) * R / (H / steps);
      m = Math.max(m, d);
    }
    return m;
  };
  // the deepest belly that still prints
  let lo = 0, hi = W.bulgeMaxRatio;
  if (slope(make(hi)) <= limit) lo = hi;
  else for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (slope(make(mid)) > limit) hi = mid; else lo = mid;
  }
  const maxAmp = lo;
  const scale = make(o.bulge * maxAmp);
  return {
    scale,
    maxAmp,
    amp: o.bulge * maxAmp,
    overhangDeg: (Math.atan(slope(scale)) * 180) / Math.PI,
  };
}

/** Offset a closed polyline by d to its left (in plan). */
function offsetLoop(pts, d) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    return [p[0] - ty * d, p[1] + tx * d];
  });
}

/**
 * @param {object} o  frequency, diameter, height, bulge, lean
 * @param {object} W  CANDLE_WALL
 * @param {object} G  CANDLE_GEOMETRY
 * @returns {{ positions:number[], indices:number[], stats: object }}
 */
export function buildCandle(o, W, G) {
  const n = o.frequency;
  const H = o.height;
  const T = G.wallMm;
  const w = G.ribWidthMm;
  const outline = patternOutline(n);
  // The outside of the wall at the face reaches diameter / 2. The ribs run
  // 1 mm into the wall so they print as one piece with it.
  const S = (o.diameter / 2 - T - w / 2 + 1) / outline.max; // pattern scale
  const innerAt = (theta) => S * outline.at(theta) + w / 2 - 1;
  const prof = wallProfile({ height: H, radius: o.diameter / 2, bulge: o.bulge, lean: o.lean }, W);

  const positions = [], indices = [];
  const P = positions, I = indices;

  // ------------------------------------------------------------- wall
  const segs = 360;
  const rows = Math.max(24, Math.min(90, Math.round(H / 2)));
  const rOut = (theta, y) => (innerAt(theta) + T) * prof.scale(y / H);
  const rIn = (theta, y) => rOut(theta, y) - T;
  const ring = (y, fn) => {
    const start = P.length / 3;
    for (let j = 0; j < segs; j++) {
      const t = (TWO_PI * j) / segs;
      const r = fn(t, y);
      P.push(r * Math.cos(t), y, r * Math.sin(t));
    }
    return start;
  };
  const strip = (a, b, flip) => {
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % segs;
      if (flip) I.push(a + j, a + j1, b + j, b + j, a + j1, b + j1);
      else I.push(a + j, b + j, a + j1, b + j, b + j1, a + j1);
    }
  };
  const outer = [], inner = [];
  for (let i = 0; i <= rows; i++) outer.push(ring((H * i) / rows, rOut));
  for (let i = 0; i <= rows; i++) inner.push(ring((H * i) / rows, rIn));
  for (let i = 0; i < rows; i++) {
    strip(outer[i], outer[i + 1], false); // faces out
    strip(inner[i], inner[i + 1], true); // faces in
  }
  // rims at the floor and the top: separate rings so their edges stay sharp
  const floorRim = [ring(0, rOut), ring(0, rIn)];
  const topRim = [ring(H, rOut), ring(H, rIn)];
  strip(floorRim[0], floorRim[1], true); // faces down
  strip(topRim[0], topRim[1], false); // faces up

  // area and volume of the wall, from its plan at each row
  let wallVol = 0, wallArea = 0;
  for (let i = 0; i <= rows; i++) {
    const y = (H * i) / rows;
    let aOut = 0, aIn = 0, per = 0;
    for (let j = 0; j < segs; j++) {
      const t0 = (TWO_PI * j) / segs, t1 = (TWO_PI * (j + 1)) / segs;
      const o0 = rOut(t0, y), o1 = rOut(t1, y);
      aOut += 0.5 * o0 * o1 * Math.sin(t1 - t0);
      aIn += 0.5 * (o0 - T) * (o1 - T) * Math.sin(t1 - t0);
      per += Math.hypot(o1 * Math.cos(t1) - o0 * Math.cos(t0), o1 * Math.sin(t1) - o0 * Math.sin(t0));
    }
    const k = i === 0 || i === rows ? 0.5 : 1;
    wallVol += k * (aOut - aIn) * (H / rows);
    wallArea += k * 2 * per * (H / rows); // inside and out
  }

  // ------------------------------------------------------------- face
  const yTop = H - 0.4, yBot = H - G.faceDepthMm; // just under the rim: no flicker where they meet
  let ribVol = 0, ribArea = 0;
  for (const loop of patternLoops(n)) {
    const pts = loop.map(([x, y]) => [x * S, y * S]);
    const a = offsetLoop(pts, w / 2), b = offsetLoop(pts, -w / 2);
    const m = pts.length;
    // one band of quads between two loops at given heights
    const band = (l0, y0, l1, y1, flip) => {
      const s = P.length / 3;
      for (let j = 0; j < m; j++) P.push(l0[j][0], y0, l0[j][1], l1[j][0], y1, l1[j][1]);
      for (let j = 0; j < m; j++) {
        const j1 = (j + 1) % m;
        const a0 = s + 2 * j, b0 = a0 + 1, a1 = s + 2 * j1, b1 = a1 + 1;
        if (flip) I.push(a0, a1, b0, b0, a1, b1);
        else I.push(a0, b0, a1, b0, b1, a1);
      }
    };
    // orientation: make "a" the outside of a counter-clockwise loop
    let area2 = 0;
    for (let j = 0; j < m; j++) { const p = pts[j], q = pts[(j + 1) % m]; area2 += p[0] * q[1] - q[0] * p[1]; }
    const ccw = area2 > 0;
    const out = ccw ? b : a, ins = ccw ? a : b;
    band(out, yBot, out, yTop, false); // outside of the rib
    band(ins, yBot, ins, yTop, true); // inside of the rib
    band(ins, yTop, out, yTop, true); // top
    band(ins, yBot, out, yBot, false); // underside
    let len = 0;
    for (let j = 0; j < m; j++) len += Math.hypot(pts[(j + 1) % m][0] - pts[j][0], pts[(j + 1) % m][1] - pts[j][1]);
    ribVol += len * w * G.faceDepthMm;
    ribArea += len * (2 * G.faceDepthMm + 2 * w);
  }
  // the hub where every loop meets: a solid disc, as printed
  {
    const hr = w * 1.6, hs = 40;
    const c0 = P.length / 3;
    P.push(0, yTop, 0, 0, yBot, 0);
    const rim = P.length / 3;
    for (let j = 0; j < hs; j++) {
      const t = (TWO_PI * j) / hs;
      P.push(hr * Math.cos(t), yTop, hr * Math.sin(t), hr * Math.cos(t), yBot, hr * Math.sin(t));
    }
    const side = P.length / 3;
    for (let j = 0; j < hs; j++) {
      const t = (TWO_PI * j) / hs;
      P.push(hr * Math.cos(t), yTop, hr * Math.sin(t), hr * Math.cos(t), yBot, hr * Math.sin(t));
    }
    for (let j = 0; j < hs; j++) {
      const j1 = (j + 1) % hs;
      const at = rim + 2 * j, at1 = rim + 2 * j1;
      I.push(c0, at1, at); // top, facing up
      I.push(c0 + 1, at + 1, at1 + 1); // underside
      const s0 = side + 2 * j, s1 = side + 2 * j1;
      I.push(s0 + 1, s0, s1 + 1, s0, s1, s1 + 1); // side, facing out
    }
  }

  // widest point, for the dimensions
  let maxR = 0;
  for (let i = 0; i <= 60; i++) for (let j = 0; j < 72; j++) maxR = Math.max(maxR, rOut((TWO_PI * j) / 72, (H * i) / 60));

  const volume = wallVol + ribVol; // mm³
  return {
    positions,
    indices,
    stats: {
      frequency: n,
      // as the pendant's price expects: surface that, at the wall thickness,
      // holds this much clay (cm²), and the area glazed (cm², one side)
      areaCm2: volume / T / 100,
      volumeCm3: volume / 1000,
      glazeAreaCm2: (wallArea / 2 + ribArea / 2) / 100,
      maxDiameterMm: 2 * maxR,
      overhangDeg: prof.overhangDeg,
      bellAmp: prof.amp,
      maxBellAmp: prof.maxAmp,
    },
  };
}
