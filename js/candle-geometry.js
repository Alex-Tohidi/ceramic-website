// Candle holder geometry. Pure JavaScript with no dependencies, so it runs in
// the browser and in Node tests alike. Millimetres, y up, the holder as it
// stands on the table: open at the floor, the patterned face on top.
//
// It follows the owner's Grasshopper toolpath for candle holder 7
// (ToolPath.3dm): the piece is printed face down, first 9 layers of the
// pattern, then the wall grows up from it.
//
// 1. Face. The plan of the Kheper torus: n circles that all pass through
//    the centre, each turned 360/n degrees from the last and just reaching
//    the wall. Each circle is a rib ribWidthMm wide and faceDepthMm deep.
// 2. Wall. Round at the face. Lower down its radius follows the two graph
//    mappers of the script: a bell curve (the bulge) and a straight line
//    (the lean). Shallow lobes, one per circle, swell out of the wall and
//    fade before the face, so the face stays round.
// 3. Printable. Printed face down, every bit of wall sits on the layer
//    below it. Where a curve would lean out further than maxOverhangDeg,
//    the bulge is eased back until it prints.

const TWO_PI = Math.PI * 2;

const smoothstep = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * The wall's shape. Returns r(theta, y) on the outside of the wall.
 * @param {object} o
 * @param {number} o.frequency
 * @param {number} o.radius   face radius, mm
 * @param {number} o.height   floor to the top of the face, mm
 * @param {number} o.bulge    0 to 1
 * @param {number} o.bulgeAt  0 to 1, where on the wall the widest point is
 * @param {number} o.lean     -1 to 1
 * @param {object} W          CANDLE_WALL
 */
export function wallShape(o, W) {
  const { frequency: n, radius: R, height: H } = o;
  const sigma = W.bulgeWidth;
  const p = o.bulgeAt;
  const g = (u) => Math.exp(-((u - p) ** 2) / (2 * sigma * sigma));
  const g0 = g(0), g1 = g(1);
  // bell, brought to zero at the floor and at the face, peak 1
  let peak = 0;
  for (let i = 0; i <= 200; i++) {
    const u = i / 200;
    peak = Math.max(peak, g(u) - (g0 * (1 - u) + g1 * u));
  }
  const bell = (u) => Math.max(0, g(u) - (g0 * (1 - u) + g1 * u)) / (peak || 1);

  const lobeOf = (bulge) => R * (W.lobeRatio + W.lobeCurveRatio * bulge);
  const make = (bulge) => {
    const amp = bulge * W.bulgeMaxRatio * R;
    const lobe = lobeOf(bulge);
    const radius = (u) => R * (1 + W.leanMaxRatio * o.lean * (1 - u)) + amp * bell(u);
    const lobeAt = (u) => lobe * (1 - smoothstep(0.72, 0.97, u));
    return {
      bulge,
      r(theta, y) {
        const u = Math.min(Math.max(y / H, 0), 1);
        return radius(u) + lobeAt(u) * (0.5 + 0.5 * Math.cos(n * theta));
      },
    };
  };

  // steepest lean of the wall from vertical, along the lobe crests and valleys
  const maxSlope = (shape) => {
    let m = 0;
    const steps = 160;
    for (const theta of [0, Math.PI / n]) {
      let prev = shape.r(theta, 0);
      for (let i = 1; i <= steps; i++) {
        const y = (H * i) / steps;
        const r = shape.r(theta, y);
        m = Math.max(m, Math.abs(r - prev) / (H / steps));
        prev = r;
      }
    }
    return m;
  };

  const limit = Math.tan((W.maxOverhangDeg * Math.PI) / 180);
  let shape = make(o.bulge);
  let limited = false;
  if (maxSlope(shape) > limit) {
    limited = true;
    let lo = 0, hi = o.bulge;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (maxSlope(make(mid)) > limit) hi = mid;
      else lo = mid;
    }
    shape = make(lo);
  }
  return { ...shape, limited, overhangDeg: (Math.atan(maxSlope(shape)) * 180) / Math.PI };
}

/**
 * @param {object} o  frequency, diameter, height, bulge, bulgeAt, lean
 * @param {object} W  CANDLE_WALL
 * @param {object} G  CANDLE_GEOMETRY
 * @returns {{ wall: {positions:number[], indices:number[]}, face: {positions:number[], indices:number[]}, stats: object }}
 */
export function buildCandle(o, W, G) {
  const n = o.frequency;
  const R = o.diameter / 2;
  const H = o.height;
  const T = G.wallMm;
  const shape = wallShape({ ...o, radius: R }, W);

  // ------------------------------------------------------------- wall
  const segs = n * 28;
  const rows = Math.max(24, Math.min(90, Math.round(H / 2)));
  const wall = { positions: [], indices: [] };
  const P = wall.positions, I = wall.indices;
  const ring = (y, inset) => {
    const start = P.length / 3;
    for (let j = 0; j < segs; j++) {
      const t = (TWO_PI * j) / segs;
      const r = shape.r(t, y) - inset;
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
  for (let i = 0; i <= rows; i++) outer.push(ring((H * i) / rows, 0));
  for (let i = 0; i <= rows; i++) inner.push(ring((H * i) / rows, T));
  for (let i = 0; i < rows; i++) strip(outer[i], outer[i + 1], false); // faces out
  wall.outerIndexCount = I.length; // the outside comes first, for glazing it apart
  for (let i = 0; i < rows; i++) strip(inner[i], inner[i + 1], true); // faces in
  // rims at the floor and the top: separate rings so their edges stay sharp
  const capFloor = [ring(0, 0), ring(0, T)];
  const capTop = [ring(H, 0), ring(H, T)];
  strip(capFloor[0], capFloor[1], true); // faces down
  strip(capTop[0], capTop[1], false); // faces up

  // area and volume of the wall, from its plan at each row
  let wallVol = 0, wallOuterArea = 0, perimTop = 0;
  for (let i = 0; i <= rows; i++) {
    const y = (H * i) / rows;
    let aOut = 0, aIn = 0, per = 0;
    for (let j = 0; j < segs; j++) {
      const t0 = (TWO_PI * j) / segs, t1 = (TWO_PI * (j + 1)) / segs;
      const r0 = shape.r(t0, y), r1 = shape.r(t1, y);
      aOut += 0.5 * r0 * r1 * Math.sin(t1 - t0);
      aIn += 0.5 * (r0 - T) * (r1 - T) * Math.sin(t1 - t0);
      per += Math.hypot(r1 * Math.cos(t1) - r0 * Math.cos(t0), r1 * Math.sin(t1) - r0 * Math.sin(t0));
    }
    const w = i === 0 || i === rows ? 0.5 : 1;
    wallVol += w * (aOut - aIn) * (H / rows);
    wallOuterArea += w * per * (H / rows);
    if (i === rows) perimTop = per;
  }

  // ------------------------------------------------------------- face
  // n circles through the centre, reaching the inside of the wall; the ribs
  // run half a rib into the wall so they print as one piece with it.
  const face = { positions: [], indices: [] };
  const FP = face.positions, FI = face.indices;
  const w = G.ribWidthMm;
  const rho = (R - T / 2 - w / 2) / 2; // each rib reaches into the middle of the wall
  const yTop = H - 0.4, yBot = H - G.faceDepthMm; // just under the rim: no flicker where they meet
  const cseg = 72;
  for (let k = 0; k < n; k++) {
    const a = (TWO_PI * k) / n;
    const cx = rho * Math.cos(a), cz = rho * Math.sin(a);
    const pt = (t, rr, y) => [cx + rr * Math.cos(t), y, cz + rr * Math.sin(t)];
    // each side of the rib gets its own vertices: crisp edges, smooth curves
    const side = (r0, y0, r1, y1, out) => {
      const s = FP.length / 3;
      for (let j = 0; j < cseg; j++) {
        const t = (TWO_PI * j) / cseg;
        FP.push(...pt(t, r0, y0), ...pt(t, r1, y1));
      }
      for (let j = 0; j < cseg; j++) {
        const j1 = (j + 1) % cseg;
        const a0 = s + 2 * j, b0 = a0 + 1, a1 = s + 2 * j1, b1 = a1 + 1;
        if (out) FI.push(a0, b0, a1, b0, b1, a1);
        else FI.push(a0, a1, b0, b0, a1, b1);
      }
    };
    const ro = rho + w / 2, ri = rho - w / 2;
    side(ro, yBot, ro, yTop, true); // outside of the ring
    side(ri, yBot, ri, yTop, false); // inside of the ring
    side(ri, yTop, ro, yTop, false); // top, facing up
    side(ri, yBot, ro, yBot, true); // underside, facing down
  }
  // the hub where every circle meets, a solid disc as printed
  {
    const hr = w * 1.4, hs = 40;
    const s0 = FP.length / 3;
    FP.push(0, yTop, 0, 0, yBot, 0);
    for (let j = 0; j < hs; j++) {
      const t = (TWO_PI * j) / hs;
      FP.push(hr * Math.cos(t), yTop, hr * Math.sin(t), hr * Math.cos(t), yBot, hr * Math.sin(t));
    }
    const sideStart = FP.length / 3;
    for (let j = 0; j < hs; j++) {
      const t = (TWO_PI * j) / hs;
      FP.push(hr * Math.cos(t), yTop, hr * Math.sin(t), hr * Math.cos(t), yBot, hr * Math.sin(t));
    }
    for (let j = 0; j < hs; j++) {
      const j1 = (j + 1) % hs;
      const at = s0 + 2 + 2 * j, at1 = s0 + 2 + 2 * j1;
      FI.push(s0, at1, at); // top, facing up
      FI.push(s0 + 1, at + 1, at1 + 1); // underside
      const a = sideStart + 2 * j, a1 = sideStart + 2 * j1;
      FI.push(a + 1, a, a1 + 1, a, a1, a1 + 1); // side, facing out
    }
  }
  const ribArea = n * TWO_PI * rho * (2 * G.faceDepthMm + 2 * w); // all four sides
  const ribVol = n * TWO_PI * rho * w * G.faceDepthMm;

  // widest point, for the dimensions and the price
  let maxR = 0;
  for (let i = 0; i <= 100; i++) for (const t of [0, Math.PI / n]) maxR = Math.max(maxR, shape.r(t, (H * i) / 100));

  const volume = wallVol + ribVol; // mm³
  return {
    wall,
    face,
    stats: {
      frequency: n,
      // as the pendant's price expects: surface that, at the wall thickness,
      // holds this much clay (cm²), and the area glazed (cm², one side)
      areaCm2: volume / T / 100,
      volumeCm3: volume / 1000,
      faceGlazeCm2: (ribArea / 2 + perimTop * G.faceDepthMm) / 100,
      wallGlazeCm2: wallOuterArea / 100,
      maxDiameterMm: 2 * maxR,
      bulgeApplied: shape.bulge,
      limited: shape.limited,
      overhangDeg: shape.overhangDeg,
    },
  };
}
