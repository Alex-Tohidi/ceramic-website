// Pendant geometry, generated from the frequency, a profile curve and the
// diameter. Pure JavaScript with no dependencies, so it runs in the browser
// and in Node tests alike.
//
// How it follows the Grasshopper pipeline (KheperMuqarnas):
//
// 1. Pattern. The Kheper torus loops for frequency n cross on n - 1 rings
//    plus the centre. On the flat 20 mm disc, ring k sits at a normalised
//    radius sin^2(pi k / 2n) with n points, odd rings turned by half a step.
//    (Checked against the Rhino intersections to 0.015 mm in the plan.)
// 2. Mapping. The flat pattern is wrapped onto the profile surface: the disc
//    centre goes to the apex and the disc edge to the rim, measured along
//    the surface. Tier heights are whatever this gives, not equal.
// 3. Stepping. As in the "Stepped hexagonal-cell structure" script, every
//    ring is raised toward the ring above by t times the gap, each raised
//    point connects to the two points straddling it in the ring above, and
//    each cell closes as
//        bottom apex - P[k] - E[k] - top apex - E[k+1] - P[k+1].
//    Faces: a vertical riser quad, an upward "tread" triangle on top
//    (glazed) and a downward-pointing triangle below.
// 4. Top. Rings too small to print (cell narrower than minCellWidthMm) or
//    inside the cord opening are dropped, and a plain collar follows the
//    profile up to the opening.

const TWO_PI = Math.PI * 2;

/** Arc-length parametrised profile, scaled so the rim has the given radius. */
export function makeProfile(curve, rimRadius) {
  const pts = [...curve].sort((a, b) => b[1] - a[1]); // apex first
  const zMin = Math.min(...pts.map((p) => p[1]));
  const srcRim = pts[pts.length - 1][0];
  const scale = rimRadius / srcRim;
  const r = pts.map((p) => p[0] * scale);
  const z = pts.map((p) => (p[1] - zMin) * scale);
  const s = [0];
  for (let i = 1; i < pts.length; i++) {
    s.push(s[i - 1] + Math.hypot(r[i] - r[i - 1], z[i] - z[i - 1]));
  }
  const length = s[s.length - 1];

  function at(dist) {
    const d = Math.min(Math.max(dist, 0), length);
    let i = 1;
    while (i < s.length - 1 && s[i] < d) i++;
    const f = (d - s[i - 1]) / (s[i] - s[i - 1] || 1);
    return [r[i - 1] + (r[i] - r[i - 1]) * f, z[i - 1] + (z[i] - z[i - 1]) * f];
  }

  /** Arc length from the apex at which the radius first reaches `radius`. */
  function distAtRadius(radius) {
    for (let i = 1; i < r.length; i++) {
      if (r[i] >= radius) {
        const f = (radius - r[i - 1]) / (r[i] - r[i - 1] || 1);
        return s[i - 1] + (s[i] - s[i - 1]) * f;
      }
    }
    return length;
  }

  return { at, distAtRadius, length, height: z[0], scale };
}

/** Height / diameter ratio of a profile curve. */
export function aspectRatio(curve) {
  const zs = curve.map((p) => p[1]);
  const rim = Math.max(...curve.map((p) => p[0]));
  return (Math.max(...zs) - Math.min(...zs)) / (2 * rim);
}

/** Largest diameter that fits under the printer's Z limit and on the bed. */
export function maxDiameter(curve, printerZ, bedMax) {
  return Math.min(bedMax, printerZ / aspectRatio(curve));
}

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/**
 * Build the pendant.
 * @param {object} o
 * @param {number[][]} o.curve     profile [radius, height] points
 * @param {number} o.frequency     Kheper frequency n
 * @param {number} o.diameter      rim diameter in mm
 * @param {number} o.raiseFactor   t
 * @param {number} o.openingDiameter  top opening in mm
 * @param {number} o.minCellWidth  smallest printable cell width in mm
 * @param {number} o.glazeMinNormalZ
 * @param {boolean} [o.reverseGlaze]  glaze the walls instead of the roofs
 * @returns {{body: number[], glaze: number[], stats: object}}
 *   body / glaze are flat lists of triangle vertex coordinates (x, y, z),
 *   z up, in mm, rim centred on the origin.
 */
export function buildPendant(o) {
  const n = Math.max(3, Math.round(o.frequency));
  const R = o.diameter / 2;
  const t = o.raiseFactor;
  const prof = makeProfile(o.curve, R);
  const openR = o.openingDiameter / 2;

  // --- 1 + 2: rings, indexed from the centre (k = 0) to the rim (k = n) --
  const ringAt = (k) => {
    const rho = Math.sin((Math.PI * k) / (2 * n)) ** 2;
    // distance from the apex: disc centre -> apex, disc edge -> rim
    const [r, z] = prof.at(prof.length * rho);
    return { k, r, z, s: prof.length * rho, off: (k % 2) * (Math.PI / n) };
  };
  const R_ = [];
  for (let k = 0; k <= n; k++) R_.push(ringAt(k));
  // innermost ring that is outside the opening and wide enough to print
  let k0 = 1;
  while (k0 < n - 1 && (R_[k0].r < openR || (TWO_PI * R_[k0].r) / n < o.minCellWidth)) k0++;
  if (k0 > n - 2) return plainShade(prof, openR, n);

  // --- 3: raise each ring toward the ring inside it -----------------------
  // P = point on the surface, E = raised by t of the step to the inner ring.
  for (let k = 1; k <= n; k++) R_[k].e = R_[k].z + t * (R_[k - 1].z - R_[k].z);
  const pt = (k, j, z) => {
    const g = R_[k];
    const a = (TWO_PI * j) / n + g.off;
    return [g.r * Math.cos(a), g.r * Math.sin(a), z];
  };
  // Ring k and ring k + 1 are offset by half a step. For point j of ring k,
  // the two straddling points of ring k + 1 have these indices:
  const outerPair = (k, j) => (R_[k].off === 0 ? [j - 1, j] : [j, j + 1]).map((x) => ((x % n) + n) % n);

  const body = [];
  const glaze = [];
  let glazeArea = 0;
  let area = 0;
  const axisZ = -0.1 * prof.height;

  // kind: "roof", "wall" or undefined (collar, always bare clay)
  const glazeKind = o.reverseGlaze ? "wall" : "roof";
  function tri(a, b, c, list, kind) {
    let nrm = cross(sub(b, a), sub(c, a));
    const len = Math.hypot(nrm[0], nrm[1], nrm[2]);
    if (len < 1e-9) return;
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cy = (a[1] + b[1] + c[1]) / 3;
    const cz = (a[2] + b[2] + c[2]) / 3;
    // wind outward: away from a point on the axis below the rim
    if (nrm[0] * cx + nrm[1] * cy + nrm[2] * (cz - axisZ) < 0) {
      [b, c] = [c, b];
      nrm = [-nrm[0], -nrm[1], -nrm[2]];
    }
    const a2 = len / 2;
    area += a2;
    let target = list;
    const isGlaze = kind === glazeKind && (kind !== "roof" || nrm[2] / len >= o.glazeMinNormalZ);
    if (isGlaze) {
      target = glaze;
      glazeArea += a2;
    }
    target.push(...a, ...b, ...c);
  }
  const quad = (a, b, c, d, list, g) => { tri(a, b, c, list, g); tri(a, c, d, list, g); };

  // --- cells, as in the Rhino sample mesh ---------------------------------
  // The flat lattice (each point joined to the two straddling points of the
  // next ring) becomes a grid of diamonds. A diamond has its inner tip u on
  // ring k-1, sides s1, s2 on ring k and outer tip w on ring k+1.
  //   roof : two triangles (s@E_k, w@E_k, u@P_k-1), sloping up to the inner
  //          tip: the upward, glazed face
  //   walls: a vertical face under each outer edge s-w, from the roof at
  //          E_k down to the next roofs (s@P_k, w@E_k+1)
  let cells = 0;
  for (let k = k0; k <= n - 1; k++) {
    for (let j = 0; j < n; j++) {
      // walls under the edges from side point s = (k, j) to its two outer
      // neighbours on ring k + 1
      const sTop = pt(k, j, R_[k].e);
      const sLow = pt(k, j, R_[k].z);
      for (const w of outerPair(k, j)) {
        quad(sTop, pt(k + 1, w, R_[k].e), pt(k + 1, w, R_[k + 1].e), sLow, body, "wall");
      }
      // roof of the diamond whose inner tip is u = (k-1, j') and whose
      // outer tip is w = (k+1, same angle). Built per side point s: the
      // triangle from s to the outer tip it shares with its neighbour.
      // inner tip may sit on ring k0 - 1: that ring is not patterned
      // further, but its points are on the surface and the collar starts there
      const [s1, s2] = outerPair(k - 1, j);
      const u = pt(k - 1, j, R_[k - 1].z);
      const w = pt(k + 1, j, R_[k].e); // rings k-1 and k+1 share angles
      tri(pt(k, s1, R_[k].e), w, u, body, "roof");
      tri(pt(k, s2, R_[k].e), w, u, body, "roof");
      cells++;
      if (k === k0) {
        // top row: close the gap between neighbouring inner tips
        tri(u, pt(k, s2, R_[k].e), pt(k - 1, (j + 1) % n, R_[k - 1].z), body, "roof");
      }
    }
  }
  // Bottom: no plain band. The shade is cut flat at the height of ring n-1,
  // just under the lowest full row of roofs, and dropped to z = 0 (as the
  // "cull and drop" Grasshopper script does). The walls of the last row run
  // straight down to the cut, so the pattern reaches the bottom edge.
  const zCut = R_[n - 1].z;

  // --- 4: plain collar from the top ring up to the opening ---------------
  const top = R_[k0 - 1];
  const kIn = Math.max(k0 - 2, 0);
  let sCollar = Math.max(top.s - 0.35 * (top.s - R_[kIn].s), 0);
  const sOpen = prof.distAtRadius(openR);
  if (sCollar < sOpen) sCollar = sOpen;
  const q = Math.max(4, Math.ceil(64 / n));
  const C = n * q;
  const circle = (dist) => {
    const [r, z] = prof.at(dist);
    const out = [];
    for (let c = 0; c < C; c++) {
      const a = (TWO_PI * c) / C + top.off;
      out.push([r * Math.cos(a), r * Math.sin(a), z]);
    }
    return out;
  };
  // connect the top ring (inner tips) to the first collar circle
  const first = circle(sCollar);
  const half = Math.floor(q / 2);
  for (let j = 0; j < n; j++) {
    const E1 = pt(k0 - 1, j, top.z), E2 = pt(k0 - 1, (j + 1) % n, top.z);
    const c0 = j * q;
    for (let c = c0; c < c0 + half; c++) tri(E1, first[c % C], first[(c + 1) % C], body);
    tri(E1, E2, first[(c0 + half) % C], body);
    for (let c = c0 + half; c < c0 + q; c++) tri(E2, first[c % C], first[(c + 1) % C], body);
  }
  // revolve the profile between the collar start and the opening
  const bands = Math.max(1, Math.ceil((sCollar - sOpen) / 4));
  let prev = first;
  for (let b = 1; b <= bands; b++) {
    const next = circle(sCollar - ((sCollar - sOpen) * b) / bands);
    for (let c = 0; c < C; c++) {
      const c2 = (c + 1) % C;
      tri(prev[c], prev[c2], next[c2], body);
      tri(prev[c], next[c2], next[c], body);
    }
    prev = next;
  }

  const cutBody = clipBelow(body, zCut);
  const cutGlaze = clipBelow(glaze, zCut);
  const height = prof.at(sOpen)[1] - zCut;
  return {
    body: cutBody,
    glaze: cutGlaze,
    stats: {
      frequency: n,
      rings: n - k0 + 1,
      cells,
      areaCm2: meshArea(cutBody) / 100 + meshArea(cutGlaze) / 100,
      glazeAreaCm2: meshArea(cutGlaze) / 100,
      glazeOn: o.reverseGlaze ? "walls" : "roofs",
      heightMm: height,
      diameterMm: o.diameter,
      openingMm: o.openingDiameter,
      collarStartRadiusMm: prof.at(sCollar)[0],
      cutMm: zCut,
    },
  };
}

/** Area of a flat triangle list, in mm². */
export function meshArea(arr) {
  let a = 0;
  for (let i = 0; i < arr.length; i += 9) {
    const p = [arr[i], arr[i + 1], arr[i + 2]];
    a += Math.hypot(...cross(sub([arr[i + 3], arr[i + 4], arr[i + 5]], p), sub([arr[i + 6], arr[i + 7], arr[i + 8]], p))) / 2;
  }
  return a;
}

/** Keep the part of each triangle above z = zc, then move it down by zc. */
function clipBelow(arr, zc) {
  const out = [];
  const eps = 1e-9;
  for (let i = 0; i < arr.length; i += 9) {
    const v = [[arr[i], arr[i + 1], arr[i + 2]], [arr[i + 3], arr[i + 4], arr[i + 5]], [arr[i + 6], arr[i + 7], arr[i + 8]]];
    const poly = [];
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3];
      const ina = a[2] >= zc - eps, inb = b[2] >= zc - eps;
      if (ina) poly.push(a);
      if (ina !== inb) {
        const f = (zc - a[2]) / (b[2] - a[2]);
        poly.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, zc]);
      }
    }
    for (let k = 1; k + 1 < poly.length; k++) {
      for (const q of [poly[0], poly[k], poly[k + 1]]) out.push(q[0], q[1], Math.max(q[2] - zc, 0));
    }
  }
  return out;
}

function plainShade(prof, openR, n) {
  const body = [];
  let area = 0;
  const C = 96;
  const sOpen = prof.distAtRadius(openR);
  const bands = 48;
  const circle = (d) => {
    const [r, z] = prof.at(d);
    return Array.from({ length: C }, (_, c) => [r * Math.cos((TWO_PI * c) / C), r * Math.sin((TWO_PI * c) / C), z]);
  };
  let prev = circle(prof.length);
  for (let b = 1; b <= bands; b++) {
    const next = circle(prof.length - ((prof.length - sOpen) * b) / bands);
    for (let c = 0; c < C; c++) {
      const c2 = (c + 1) % C;
      for (const [a, bb, cc] of [[prev[c], next[c], next[c2]], [prev[c], next[c2], prev[c2]]]) {
        body.push(...a, ...bb, ...cc);
        area += Math.hypot(...cross(sub(bb, a), sub(cc, a))) / 2;
      }
    }
    prev = next;
  }
  return {
    body,
    glaze: [],
    stats: { frequency: n, rings: 0, cells: 0, areaCm2: area / 100, glazeAreaCm2: 0, heightMm: prof.at(sOpen)[1] },
  };
}

/** Plain revolved profile (no pattern), for the small preview. */
export function buildPlainProfile(curve, diameter, openingDiameter) {
  const prof = makeProfile(curve, diameter / 2);
  return plainShade(prof, openingDiameter / 2, 0).body;
}

/**
 * Stretch a built pendant upward by `scale` (1 = as drawn, 1.5 = half as
 * tall again). Only z changes, so the pattern, diameter and opening stay as
 * they are; clay and glaze areas are measured again on the stretched mesh.
 */
export function stretchZ(model, scale = 1) {
  if (!(scale > 0) || scale === 1) return model;
  const stretch = (arr) => {
    const out = arr.slice();
    for (let i = 2; i < out.length; i += 3) out[i] *= scale;
    return out;
  };
  const body = stretch(model.body);
  const glaze = stretch(model.glaze);
  const glazeArea = meshArea(glaze) / 100;
  return {
    body,
    glaze,
    stats: {
      ...model.stats,
      areaCm2: meshArea(body) / 100 + glazeArea,
      glazeAreaCm2: glazeArea,
      heightMm: model.stats.heightMm * scale,
      cutMm: model.stats.cutMm != null ? model.stats.cutMm * scale : undefined,
      heightScale: scale,
    },
  };
}

/** Small seeded random number generator (mulberry32), 0 <= x < 1. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Kiln-shaped: the shade is fired standing on its rim, the rim grips the
 * shelf while the clay shrinks and softens, so it comes out wavy and a
 * little out of round. Each point moves outward or inward by a smooth
 * random wave around the circle, strongest at the rim and fading to nothing
 * at the top. The same seed always gives the same shape.
 * @param {object} model    buildPendant / stretchZ result (z up, rim at z = 0)
 * @param {number} seed     any whole number
 * @param {number} [amount] largest share of the radius the rim moves (0.12 = 12%)
 */
export function kilnDistort(model, seed, amount = 0.12) {
  const rnd = seeded(seed);
  const H = model.stats.heightMm || 1;
  // a few low waves around the circle: 2 lobes (oval) up to 5
  const waves = [2, 3, 4, 5].map((k) => ({ k, a: amount * (0.35 + 0.65 * rnd()) / Math.pow(k - 1, 0.8), p: rnd() * 2 * Math.PI }));
  const norm = waves.reduce((s, w) => s + w.a, 0);
  for (const w of waves) w.a *= amount / norm; // the waves together never pass `amount`
  const tilt = (rnd() - 0.5) * 0.03; // the rim sits slightly higher on one side
  const tiltDir = rnd() * 2 * Math.PI;
  const move = (arr) => {
    const out = arr.slice();
    for (let i = 0; i < out.length; i += 3) {
      const x = out[i], y = out[i + 1], z = out[i + 2];
      const fade = Math.pow(Math.max(0, 1 - z / H), 1.8); // 1 at the rim, 0 at the top
      if (fade < 1e-6) continue;
      const th = Math.atan2(y, x);
      let f = 0;
      for (const w of waves) f += w.a * Math.cos(w.k * th + w.p);
      const s = 1 + f * fade;
      const r = Math.hypot(x, y);
      out[i] = x * s;
      out[i + 1] = y * s;
      out[i + 2] = z + fade * tilt * r * Math.cos(th - tiltDir);
    }
    return out;
  };
  return { ...model, body: move(model.body), glaze: move(model.glaze), stats: { ...model.stats, kilnShaped: true } };
}
