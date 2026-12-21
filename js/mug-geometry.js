// The mug, as one mesh of clay plus an optional handle. Pure maths, no
// three.js, so the tests can run it in Node.
//
// The profile is the Grasshopper definition's (js/mug-config.js): the radius
// at height t (0 foot, 1 rim) is Linear(Sine(t)), scaled so the widest point
// is the chosen width. The wall is a closed section swept around: the floor
// underneath, the outside up, a round rim, the inside down and the inside
// floor. A vertex attribute "glaze" (0 to 1) says where the glaze is:
// everywhere but the foot.

const TAU = Math.PI * 2;

/**
 * Grasshopper's sine graph: it passes through its two grips, the first at a
 * crest and the second where the wave crosses its middle line. The distance
 * between them is a quarter of a wave.
 */
export function sineGraph(t, S) {
  const q = S.crossX - S.crestX || 1e-6;
  return S.crossY + (S.crestY - S.crossY) * Math.cos((Math.PI / 2) * (t - S.crestX) / q);
}

/**
 * Linear(Sine(t)): the radius before scaling, never below a small floor.
 * A negative multiplier turns the wave over about its middle line, so crests
 * become troughs and the wave keeps the same height either way.
 */
export function graphValue(t, { sine, multiplier }, Gr) {
  const S = sine ?? Gr.sine;
  const y = sineGraph(t, S);
  const wave = multiplier < 0 ? 2 * S.crossY - y : y;
  return Math.max(0.02, Math.abs(multiplier) * wave + Gr.linear.B);
}

/** How many bulges the sine graph makes from foot to rim. */
export function bulges(S) {
  return 1 / (2 * Math.abs(S.crossX - S.crestX));
}

/**
 * The centre line of the wall: radius(z) in mm, from the slider values.
 * The outside of the widest point is width / 2.
 */
export function profile(p, Gr, G) {
  const N = 200;
  let max = 0;
  for (let i = 0; i <= N; i++) max = Math.max(max, graphValue(i / N, p, Gr));
  const k = (p.width / 2 - G.wallMm / 2) / max;
  const radius = (z) => k * graphValue(Math.min(1, Math.max(0, z / p.height)), p, Gr);
  return { radius, scale: k };
}

/** The steepest lean of the wall from upright, either way, in degrees. */
export function steepestDeg(p, Gr, G) {
  const prof = profile(p, Gr, G), N = 400, H = p.height;
  let steep = 0;
  for (let i = 0; i < N; i++) {
    const dr = prof.radius((H * (i + 1)) / N) - prof.radius((H * i) / N);
    steep = Math.max(steep, Math.abs(Math.atan2(dr, H / N)));
  }
  return (steep * 180) / Math.PI;
}

/**
 * The deepest wave that still prints: the multiplier nearest the one asked
 * for, on the same side of 0, whose wall leans no more than
 * G.maxOverhangDeg. A negative multiplier turns the wave over. The lean only
 * grows as the multiplier moves away from 0, so a bisection finds it.
 */
export function printableDepth(p, Gr, G) {
  if (steepestDeg(p, Gr, G) <= G.maxOverhangDeg) return p.multiplier;
  let lo = 0, hi = p.multiplier;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (steepestDeg({ ...p, multiplier: mid }, Gr, G) <= G.maxOverhangDeg) lo = mid; else hi = mid;
  }
  return lo;
}

// Points along the centre line, with the unit normal pointing outwards.
function centreLine(p, prof, from, n) {
  const H = p.height, out = [];
  for (let i = 0; i <= n; i++) {
    const z = from + ((H - from) * i) / n;
    const r = prof.radius(z);
    const dz = 0.25, dr = prof.radius(Math.min(H, z + dz)) - prof.radius(Math.max(0, z - dz));
    const len = Math.hypot(dr, 2 * dz);
    out.push({ r, z, nr: (2 * dz) / len, nz: -dr / len });
  }
  return out;
}

// The section, as [r, z, glaze] pairs in the plane.
function section(p, prof, G) {
  const H = p.height, h = G.wallMm / 2, B = G.baseMm;
  const pts = [];
  const r0 = prof.radius(0) + h;
  const N = 8;
  for (let k = 0; k <= N; k++) pts.push([(r0 * k) / N, 0, 0]); // underneath
  const n = Math.max(80, Math.ceil(H / 0.75));
  for (const c of centreLine(p, prof, 0, n).slice(1)) { // outside, up
    const z = Math.max(0, c.z + c.nz * h);
    pts.push([c.r + c.nr * h, z, z > G.footBareMm ? 1 : 0]);
  }
  const top = centreLine(p, prof, H - 0.01, 1)[1]; // the round rim
  const a0 = Math.atan2(top.nz, top.nr);
  for (let k = 1; k < 10; k++) {
    const a = a0 + (Math.PI * k) / 10;
    pts.push([top.r + Math.cos(a) * h, H + Math.sin(a) * h, 1]);
  }
  const inner = centreLine(p, prof, B, n).reverse(); // inside, down
  for (const c of inner) pts.push([c.r - c.nr * h, Math.max(B, c.z - c.nz * h), 1]);
  const rf = pts[pts.length - 1][0];
  for (let k = 1; k <= N; k++) pts.push([rf * (1 - k / N), B, 1]); // inside floor
  return pts;
}

/**
 * @param {{width:number,height:number,sine?:object,multiplier:number,handle?:boolean}} p
 * @param {object} Gr  MUG_GRAPHS
 * @param {object} G   MUG_GEOMETRY
 */
export function buildMug(p, Gr, G) {
  const prof = profile(p, Gr, G);
  const sec = section(p, prof, G);
  const segs = 128;
  const positions = [], glaze = [], indices = [];
  for (let i = 0; i <= segs; i++) {
    const th = (TAU * i) / segs, c = Math.cos(th), s = Math.sin(th);
    for (const [r, z, g] of sec) { positions.push(r * c, z, -r * s); glaze.push(g); }
  }
  const n = sec.length;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  let handle = null;
  if (p.handle !== false) {
    handle = buildHandle(p, prof, G);
    const base = positions.length / 3;
    for (let i = 0; i < handle.positions.length; i += 3) {
      positions.push(handle.positions[i], handle.positions[i + 1], handle.positions[i + 2]);
      glaze.push(1);
    }
    for (const ix of handle.indices) indices.push(ix + base);
  }
  return { positions, indices, glaze, stats: mugStats(p, prof, G, handle) };
}

// The handle: a flat strap along a cubic curve, from high on the wall out
// and down to low on the wall, on the +x side.
export function buildHandle(p, prof, G) {
  const H = p.height;
  // a taller piece gets a stouter handle
  const grow = Math.min(G.handle.maxScale, Math.max(1, H / G.handle.growsFromMm));
  const h = { ...G.handle, widthMm: G.handle.widthMm * grow, thickMm: G.handle.thickMm * grow, reachMm: G.handle.reachMm * grow };
  const zt = H * h.top, zb = H * h.bottom;
  const at = (z) => prof.radius(z) + G.wallMm / 2 - 1.5; // just into the wall
  let widest = 0;
  for (let i = 0; i <= 20; i++) widest = Math.max(widest, prof.radius(zb + ((zt - zb) * i) / 20));
  const out = widest + G.wallMm / 2 + h.reachMm;
  const P = [[at(zt), zt], [out + 6, zt + 8], [out + 6, zb - 4], [at(zb), zb]];
  const bez = (u) => {
    const v = 1 - u, w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    return [0, 1].map((k) => w.reduce((s, wi, i) => s + wi * P[i][k], 0));
  };
  const N = 40, M = 16, positions = [], indices = [];
  let length = 0, prev = null;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const [r, z] = bez(u);
    const [r2, z2] = bez(Math.min(1, u + 1e-3)), [r1, z1] = bez(Math.max(0, u - 1e-3));
    const tl = Math.hypot(r2 - r1, z2 - z1);
    const nr = -(z2 - z1) / tl, nz = (r2 - r1) / tl;
    if (prev) length += Math.hypot(r - prev[0], z - prev[1]);
    prev = [r, z];
    for (let j = 0; j < M; j++) {
      const a = (TAU * j) / M;
      const ca = Math.cos(a) * (h.thickMm / 2), sa = Math.sin(a) * (h.widthMm / 2);
      positions.push(r + nr * ca, z + nz * ca, sa);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + ((j + 1) % M);
      indices.push(a, b, a + M, b, b + M, a + M);
    }
  }
  return { positions, indices, volumeMm3: Math.PI * (h.widthMm / 2) * (h.thickMm / 2) * length, reachMm: out + 6 + h.thickMm / 2 };
}

/** Clay, glaze, capacity and the steepest overhang, from the slider values. */
export function mugStats(p, prof, G, handle = null) {
  const H = p.height, t = G.wallMm, B = G.baseMm, h = t / 2;
  const N = 400;
  let wall = 0, outside = 0, inside = 0, capacity = 0, steepest = 0, maxR = 0;
  for (let i = 0; i < N; i++) {
    const z0 = (H * i) / N, z1 = (H * (i + 1)) / N, zm = (z0 + z1) / 2;
    const r0 = prof.radius(z0), r1 = prof.radius(z1), rm = (r0 + r1) / 2;
    const ds = Math.hypot(r1 - r0, z1 - z0);
    wall += TAU * rm * ds;
    if (zm > G.footBareMm) outside += TAU * (rm + h) * ds;
    if (zm > B) inside += TAU * (rm - h) * ds;
    if (zm > B && zm < H - G.headroomMm) capacity += Math.PI * (rm - h) ** 2 * (z1 - z0);
    // the lean from upright, outwards or inwards
    steepest = Math.max(steepest, Math.abs((Math.atan2(r1 - r0, z1 - z0) * 180) / Math.PI));
    maxR = Math.max(maxR, r0 + h, r1 + h);
  }
  const floor = Math.PI * (prof.radius(B) - h) ** 2;
  const base = Math.PI * (prof.radius(0) + h) ** 2 * (B / t); // the floor is thicker than the wall
  const handleArea = handle ? handle.volumeMm3 / t : 0;
  return {
    areaCm2: (wall + base + handleArea) / 100,
    handleAreaCm2: handleArea / 100,
    glazeAreaCm2: (outside + inside + floor + handleArea * 2) / 100,
    capacityMl: capacity / 1000,
    overhangDeg: steepest,
    rimMm: (prof.radius(H) - h) * 2, // the opening, inside
    footMm: (prof.radius(0) + h) * 2,
    maxWidthMm: maxR * 2,
    heightMm: H + h,
  };
}
