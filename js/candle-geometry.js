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
  return outlineOfLoops(patternLoops(frequency), bins, soften);
}

/** The same outline for any set of closed loops of [x, y] points. */
export function outlineOfLoops(loops, bins = 360, soften = 0.06) {
  const env = new Float64Array(bins);
  for (const loop of loops) {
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
export function offsetLoop(pts, d) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    return [p[0] - ty * d, p[1] + tx * d];
  });
}

/** A small repeatable random number from an integer seed, 0 to 1. */
const hash = (k) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Where the glaze stops on the outside of the wall: a wavy line just under
 * the face, with drips running down here and there, as when the top is
 * dipped. Returns the height of the glaze edge for each direction.
 */
export function glazeEdge(frequency, yLine, G) {
  const drips = [];
  const count = 2 * frequency + 3;
  for (let k = 0; k < count; k++) {
    drips.push({
      at: TWO_PI * hash(k + frequency * 31),
      len: G.dripMinMm + (G.dripMaxMm - G.dripMinMm) * hash(k * 7 + frequency) ** 1.6,
      width: 0.025 + 0.03 * hash(k * 13 + 5),
    });
  }
  return (theta) => {
    let d = 0;
    for (const dr of drips) {
      let dt = Math.abs(theta - dr.at) % TWO_PI;
      if (dt > Math.PI) dt = TWO_PI - dt;
      const x = dt / dr.width;
      if (x < 2.5) d = Math.max(d, dr.len * Math.exp(-x * x) );
    }
    const wave = 1.2 * Math.sin(theta * 3 + frequency) + 0.8 * Math.sin(theta * 11 + 2 * frequency);
    return yLine - d + wave;
  };
}

/**
 * @param {object} o  frequency, diameter, height, bulge, lean
 * @param {object} W  CANDLE_WALL
 * @param {object} G  CANDLE_GEOMETRY
 * @returns {{ positions:number[], indices:number[], glaze:number[], stats: object }}
 *   glaze: per vertex, 1 glazed, 0 bare clay
 */
export function buildCandle(o, W, G) {
  const n = o.frequency;
  const H = o.height; // table to the top of the face, base included
  const T = G.wallMm;
  const w = G.ribWidthMm;
  const B = G.base;
  const y0 = B.slabMm; // the shell stands on the slab
  const Hs = H - y0; // height of the shell
  const outline = patternOutline(n);
  // The outside of the wall at the face reaches diameter / 2. The ribs run
  // 1 mm into the wall so they print as one piece with it.
  const S = (o.diameter / 2 - T - w / 2 + 1) / outline.max; // pattern scale
  const innerAt = (theta) => S * outline.at(theta) + w / 2 - 1;
  const prof = wallProfile({ height: Hs, radius: o.diameter / 2, bulge: o.bulge, lean: o.lean }, W);

  const positions = [], indices = [], glaze = [];
  const P = positions, I = indices, Gz = glaze;
  const vert = (x, y, z, g) => { P.push(x, y, z); Gz.push(g); return Gz.length - 1; };

  const rOut = (theta, y) => (innerAt(theta) + T) * prof.scale((y - y0) / Hs);
  const rIn = (theta, y) => rOut(theta, y) - T;

  // ------------------------------------------------------- glaze line
  const faceBot = H - G.faceDepthMm;
  const edge = glazeEdge(n, faceBot - G.glazeBelowFaceMm, G);
  const soft = 1.2;
  const gOut = (theta, y) => {
    const e = edge(theta);
    return Math.min(1, Math.max(0, (y - e + soft) / (2 * soft)));
  };
  const gIn = (theta, y) => Math.min(1, Math.max(0, (y - (faceBot - 3) + soft) / (2 * soft)));

  // ------------------------------------------------------- air holes
  // Two rings of 2n holes: n in line with the outermost points of the
  // pattern, n halfway between them, one ring under the face, one near the
  // foot.
  let peak = 0, best = -1;
  for (let i = 0; i < 360; i++) {
    const t = (TWO_PI / n) * (i / 360);
    const v = outline.at(t);
    if (v > best) { best = v; peak = t; }
  }
  const hr = G.holeMm / 2;
  const rowsY = [faceBot - G.holeTopBelowFaceMm, y0 + G.holeBottomAboveFootMm];
  const holes = [];
  for (const yh of rowsY) for (let k = 0; k < 2 * n; k++) {
    const th = peak + (Math.PI / n) * k;
    holes.push({ th, yh, r: rOut(th, yh) });
  }
  const inHole = (theta, y) => {
    for (const h of holes) {
      let dt = theta - h.th;
      dt = ((dt % TWO_PI) + 3 * Math.PI) % TWO_PI - Math.PI;
      const dx = dt * h.r, dy = y - h.yh;
      if (dx * dx + dy * dy < hr * hr) return true;
    }
    return false;
  };

  // ------------------------------------------------------------- wall
  // fine rows and columns where the holes are, so they come out round
  const ys = new Set();
  const coarse = Math.max(16, Math.round(Hs / 2.5));
  for (let i = 0; i <= coarse; i++) ys.add(+(y0 + (Hs * i) / coarse).toFixed(3));
  for (const yh of rowsY) for (let d = -hr - 1.5; d <= hr + 1.5; d += 0.6) {
    const y = yh + d;
    if (y > y0 && y < H) ys.add(+y.toFixed(3));
  }
  const rowY = [...ys].sort((a, b) => a - b);
  const segs = 720;
  const grid = (fn, gfn) => rowY.map((y) => {
    const start = Gz.length;
    for (let j = 0; j < segs; j++) {
      const t = (TWO_PI * j) / segs;
      const r = fn(t, y);
      vert(r * Math.cos(t), y, r * Math.sin(t), gfn(t, y));
    }
    return start;
  });
  const outer = grid(rOut, gOut), inner = grid(rIn, gIn);
  for (let i = 0; i < rowY.length - 1; i++) {
    const yc = (rowY[i] + rowY[i + 1]) / 2;
    const a = outer[i], b = outer[i + 1], c = inner[i], d = inner[i + 1];
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % segs;
      if (inHole((TWO_PI * (j + 0.5)) / segs, yc)) continue;
      I.push(a + j, b + j, a + j1, b + j, b + j1, a + j1); // outside, facing out
      I.push(c + j, c + j1, d + j, d + j, c + j1, d + j1); // inside, facing in
    }
  }
  // rims at the foot and the top: separate rings so their edges stay sharp
  const rim = (y, g, flip) => {
    const a = Gz.length;
    for (let j = 0; j < segs; j++) {
      const t = (TWO_PI * j) / segs;
      const ro = rOut(t, y), ri = rIn(t, y);
      vert(ro * Math.cos(t), y, ro * Math.sin(t), g);
      vert(ri * Math.cos(t), y, ri * Math.sin(t), g);
    }
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % segs;
      const o0 = a + 2 * j, i0 = o0 + 1, o1 = a + 2 * j1, i1 = o1 + 1;
      if (flip) I.push(o0, o1, i0, i0, o1, i1);
      else I.push(o0, i0, o1, i0, i1, o1);
    }
  };
  rim(y0, 0, true); // foot, facing down
  rim(H, 1, false); // top, facing up
  // the side of each hole, through the wall
  for (const h of holes) {
    const m = 28, a = Gz.length;
    for (let j = 0; j < m; j++) {
      const ang = (TWO_PI * j) / m;
      const th = h.th + (Math.cos(ang) * hr) / h.r, y = h.yh + Math.sin(ang) * hr;
      const ro = rOut(th, y), ri = rIn(th, y), g = gOut(th, y);
      vert(ro * Math.cos(th), y, ro * Math.sin(th), g);
      vert(ri * Math.cos(th), y, ri * Math.sin(th), g);
    }
    for (let j = 0; j < m; j++) {
      const j1 = (j + 1) % m;
      const o0 = a + 2 * j, i0 = o0 + 1, o1 = a + 2 * j1, i1 = o1 + 1;
      I.push(o0, o1, i0, i0, o1, i1);
    }
  }

  // area and volume of the wall, from its plan at each row
  let wallVol = 0, wallOuterArea = 0, glazedOuter = 0;
  const vrows = 60;
  for (let i = 0; i <= vrows; i++) {
    const y = y0 + (Hs * i) / vrows;
    let aOut = 0, aIn = 0, per = 0, perG = 0;
    for (let j = 0; j < 180; j++) {
      const t0 = (TWO_PI * j) / 180, t1 = (TWO_PI * (j + 1)) / 180;
      const o0 = rOut(t0, y), o1 = rOut(t1, y);
      aOut += 0.5 * o0 * o1 * Math.sin(t1 - t0);
      aIn += 0.5 * (o0 - T) * (o1 - T) * Math.sin(t1 - t0);
      const seg = Math.hypot(o1 * Math.cos(t1) - o0 * Math.cos(t0), o1 * Math.sin(t1) - o0 * Math.sin(t0));
      per += seg;
      perG += seg * gOut(t0, y);
    }
    const k = i === 0 || i === vrows ? 0.5 : 1;
    wallVol += k * (aOut - aIn) * (Hs / vrows);
    wallOuterArea += k * per * (Hs / vrows);
    glazedOuter += k * perG * (Hs / vrows);
  }
  wallVol -= holes.length * Math.PI * hr * hr * T;

  // ------------------------------------------------------------- face
  const yTop = H - 0.4, yBot = faceBot; // just under the rim: no flicker where they meet
  let ribVol = 0, ribArea = 0;
  for (const loop of patternLoops(n)) {
    const pts = loop.map(([x, y]) => [x * S, y * S]);
    const a = offsetLoop(pts, w / 2), b = offsetLoop(pts, -w / 2);
    const m = pts.length;
    // one band of quads between two loops at given heights
    const band = (l0, ya, l1, yb, flip) => {
      const s0 = Gz.length;
      for (let j = 0; j < m; j++) { vert(l0[j][0], ya, l0[j][1], 1); vert(l1[j][0], yb, l1[j][1], 1); }
      for (let j = 0; j < m; j++) {
        const j1 = (j + 1) % m;
        const a0 = s0 + 2 * j, b0 = a0 + 1, a1 = s0 + 2 * j1, b1 = a1 + 1;
        if (flip) I.push(a0, a1, b0, b0, a1, b1);
        else I.push(a0, b0, a1, b0, b1, a1);
      }
    };
    // orientation: make "out" the outside of a counter-clockwise loop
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
  // the hub where every loop meets: a solid disc, as printed. Its top sits
  // 0.3 mm above the tops of the ribs that cross under it: level with them,
  // the screen cannot tell which face is in front and the centre flickers.
  const disc = (cx, cz, rad, ya, yb, g, segsN = 40) => {
    const c0 = vert(cx, ya, cz, g); vert(cx, yb, cz, g);
    const ring0 = Gz.length;
    for (let j = 0; j < segsN; j++) { const t = (TWO_PI * j) / segsN; vert(cx + rad * Math.cos(t), ya, cz + rad * Math.sin(t), g); vert(cx + rad * Math.cos(t), yb, cz + rad * Math.sin(t), g); }
    const side = Gz.length;
    for (let j = 0; j < segsN; j++) { const t = (TWO_PI * j) / segsN; vert(cx + rad * Math.cos(t), ya, cz + rad * Math.sin(t), g); vert(cx + rad * Math.cos(t), yb, cz + rad * Math.sin(t), g); }
    for (let j = 0; j < segsN; j++) {
      const j1 = (j + 1) % segsN;
      const at = ring0 + 2 * j, at1 = ring0 + 2 * j1;
      I.push(c0, at1, at); // top, facing up
      I.push(c0 + 1, at + 1, at1 + 1); // underside
      const s0 = side + 2 * j, s1 = side + 2 * j1;
      I.push(s0 + 1, s0, s1 + 1, s0, s1, s1 + 1); // side, facing out
    }
  };
  disc(0, 0, w * 1.6, yTop + 0.3, yBot, 1);

  // ------------------------------------------------------------- base
  // A clay slab with two low printed walls that follow the foot of the
  // shell, one just inside it and one just outside, so the shell drops into
  // place. The candle stands on the slab. Proportions from the owner's base
  // toolpath for candle holder 7.
  const footOut = (t) => rOut(t, y0), footIn = (t) => rIn(t, y0);
  const bsegs = 240;
  // a closed band between two outlines (radius functions) from ya to yb
  const ringWall = (rA, rB, ya, yb) => {
    const surf = (rf, flip) => {
      const s0 = Gz.length;
      for (let j = 0; j < bsegs; j++) {
        const t = (TWO_PI * j) / bsegs, r = rf(t);
        vert(r * Math.cos(t), ya, r * Math.sin(t), 0); vert(r * Math.cos(t), yb, r * Math.sin(t), 0);
      }
      for (let j = 0; j < bsegs; j++) {
        const j1 = (j + 1) % bsegs;
        const a0 = s0 + 2 * j, b0 = a0 + 1, a1 = s0 + 2 * j1, b1 = a1 + 1;
        if (flip) I.push(a0, a1, b0, b0, a1, b1);
        else I.push(a0, b0, a1, b0, b1, a1);
      }
    };
    const cap = (y, flip) => {
      const s0 = Gz.length;
      for (let j = 0; j < bsegs; j++) {
        const t = (TWO_PI * j) / bsegs, ra = rA(t), rb = rB(t);
        vert(rb * Math.cos(t), y, rb * Math.sin(t), 0); vert(ra * Math.cos(t), y, ra * Math.sin(t), 0);
      }
      for (let j = 0; j < bsegs; j++) {
        const j1 = (j + 1) % bsegs;
        const o0 = s0 + 2 * j, i0 = o0 + 1, o1 = s0 + 2 * j1, i1 = o1 + 1;
        if (flip) I.push(o0, o1, i0, i0, o1, i1);
        else I.push(o0, i0, o1, i0, i1, o1);
      }
    };
    surf(rB, false); // outside
    if (rA) surf(rA, true); // inside
    cap(yb, false); // top
    cap(ya, true); // bottom
  };
  const innerWallOut = (t) => footIn(t) - B.innerGapMm;
  const innerWallIn = (t) => innerWallOut(t) - B.wallMm;
  const outerWallIn = (t) => footOut(t) + B.outerGapMm;
  const outerWallOut = (t) => outerWallIn(t) + B.wallMm;
  const slabOut = (t) => outerWallOut(t) + B.slabMarginMm;
  ringWall(innerWallIn, innerWallOut, y0, y0 + B.innerWallMm);
  ringWall(outerWallIn, outerWallOut, y0, y0 + B.outerWallMm);
  ringWall(() => 0.001, slabOut, 0, y0); // the slab, a solid plate
  const perim = (rf) => {
    let p = 0;
    for (let j = 0; j < 180; j++) {
      const t0 = (TWO_PI * j) / 180, t1 = (TWO_PI * (j + 1)) / 180;
      p += Math.hypot(rf(t1) * Math.cos(t1) - rf(t0) * Math.cos(t0), rf(t1) * Math.sin(t1) - rf(t0) * Math.sin(t0));
    }
    return p;
  };
  let slabArea = 0;
  for (let j = 0; j < 180; j++) { const r = slabOut((TWO_PI * j) / 180); slabArea += 0.5 * r * r * (TWO_PI / 180); }
  const baseVol = slabArea * y0 + perim(innerWallOut) * B.wallMm * B.innerWallMm + perim(outerWallIn) * B.wallMm * B.outerWallMm;

  // widest point, for the dimensions
  let maxR = 0;
  for (let i = 0; i <= 60; i++) for (let j = 0; j < 72; j++) maxR = Math.max(maxR, rOut((TWO_PI * j) / 72, y0 + (Hs * i) / 60));
  for (let j = 0; j < 72; j++) maxR = Math.max(maxR, slabOut((TWO_PI * j) / 72));

  const volume = wallVol + ribVol + baseVol; // mm³
  return {
    positions,
    indices,
    glaze,
    stats: {
      frequency: n,
      // as the pendant's price expects: surface that, at the wall thickness,
      // holds this much clay (cm²), and the area glazed (cm², one side)
      areaCm2: volume / T / 100,
      volumeCm3: volume / 1000,
      glazeAreaCm2: (glazedOuter + ribArea / 2) / 100,
      wallAreaCm2: wallOuterArea / 100,
      holes: holes.length,
      maxDiameterMm: 2 * maxR,
      overhangDeg: prof.overhangDeg,
      bellAmp: prof.amp,
      maxBellAmp: prof.maxAmp,
    },
  };
}
