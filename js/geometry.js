// Pendant geometry, generated from the frequency, a profile curve and the
// diameter. Pure JavaScript with no dependencies, so it runs in the browser
// and in Node tests alike.
//
// How it follows the Grasshopper pipeline (KheperMogharnas):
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

  // --- 1 + 2: rings, bottom (rim) to top -------------------------------
  const rings = [];
  for (let k = n; k >= 1; k--) {
    const rho = Math.sin((Math.PI * k) / (2 * n)) ** 2;
    // distance from the apex: disc centre -> apex, disc edge -> rim
    const [rr, zz] = prof.at(prof.length * rho);
    const cellWidth = (TWO_PI * rr) / n;
    if (rr < openR || cellWidth < o.minCellWidth) break;
    const off = (k % 2) * (Math.PI / n);
    const pts = [];
    for (let j = 0; j < n; j++) {
      const a = (TWO_PI * j) / n + off;
      pts.push({ a, p: [rr * Math.cos(a), rr * Math.sin(a), zz] });
    }
    rings.push({ k, r: rr, z: zz, off, s: prof.length * rho, pts });
  }
  if (rings.length < 2) {
    // Nothing printable: fall back to a plain shade.
    return plainShade(prof, openR, n);
  }

  // --- 3: elevate --------------------------------------------------------
  const L = rings.length;
  for (let i = 0; i < L; i++) {
    const dz = i + 1 < L ? rings[i + 1].z - rings[i].z : rings[i].z - rings[i - 1].z;
    rings[i].e = rings[i].pts.map(({ p }) => [p[0], p[1], p[2] + t * dz]);
  }

  // straddle: indices in ring i+1 just before and after each angle of ring i
  const step = TWO_PI / n;
  for (let i = 0; i < L - 1; i++) {
    const up = rings[i + 1];
    rings[i].targets = rings[i].pts.map(({ a }) => {
      const rel = (a - up.off) / step;
      const lo = Math.floor(rel + 1e-9);
      return [((lo % n) + n) % n, (((lo + 1) % n) + n) % n];
    });
  }

  const body = [];
  const glaze = [];
  let glazeArea = 0;
  let area = 0;
  const axisZ = -0.1 * prof.height;

  function tri(a, b, c, list, isGlaze = false) {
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
    if (isGlaze && nrm[2] / len >= o.glazeMinNormalZ) {
      target = glaze;
      glazeArea += a2;
    } else if (isGlaze) {
      target = body;
    }
    target.push(...a, ...b, ...c);
  }

  let cells = 0;
  for (let i = 0; i < L; i++) {
    const ring = rings[i];
    // bottom apex lookup: which raised point below straddles (k, k+1)
    const below = new Map();
    if (i > 0) {
      rings[i - 1].targets.forEach(([p, q], m) => {
        below.set(`${Math.min(p, q)}-${Math.max(p, q)}`, rings[i - 1].e[m]);
      });
    }
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      const P1 = ring.pts[k].p, P2 = ring.pts[k2].p;
      const E1 = ring.e[k], E2 = ring.e[k2];
      // riser (vertical quad)
      tri(P1, P2, E2, body);
      tri(P1, E2, E1, body);
      // tread (top apex shared by both raised points)
      if (i + 1 < L) {
        const [a1, b1] = ring.targets[k];
        const [a2, b2] = ring.targets[k2];
        const shared = [a1, b1].find((x) => x === a2 || x === b2);
        if (shared !== undefined) tri(E1, E2, rings[i + 1].pts[shared].p, body, true);
      }
      // lower triangle (bottom apex)
      const B = below.get(`${Math.min(k, k2)}-${Math.max(k, k2)}`);
      if (B) tri(B, P2, P1, body);
      cells++;
    }
  }

  // --- 4: plain collar from the top ring up to the opening ---------------
  const top = rings[L - 1];
  const nextRho = Math.sin((Math.PI * (top.k - 1)) / (2 * n)) ** 2;
  let sCollar = Math.max(prof.length * nextRho, 0);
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
  // connect raised top ring to the first collar circle
  const first = circle(sCollar);
  const half = Math.floor(q / 2);
  for (let j = 0; j < n; j++) {
    const E1 = top.e[j], E2 = top.e[(j + 1) % n];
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

  const height = prof.at(sOpen)[1];
  return {
    body,
    glaze,
    stats: {
      frequency: n,
      rings: L,
      cells,
      areaCm2: area / 100,
      glazeAreaCm2: glazeArea / 100,
      heightMm: height,
      diameterMm: o.diameter,
      openingMm: o.openingDiameter,
      collarStartRadiusMm: prof.at(sCollar)[0],
    },
  };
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
