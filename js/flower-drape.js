// Frequency Flower: the pendant's frequency pattern as a hinged sheet that
// gravity folds. Pure JavaScript with no dependencies, so it runs in the
// browser and in Node tests alike.
//
// The idea comes from the Lab's "Triangle disk drape", which hangs the equal
// triangle grid of the Flower of Life. Here the grid is the Kheper torus
// pattern of the pendants instead (see js/geometry.js):
//
//  - frequency n: n loops pass through the centre and cross on n rings.
//    Ring k sits at radius R * sin^2(pi k / 2n) with n points, odd rings
//    turned by half a step. Ring n is the rim; the sheet is cut at ring
//    n - 1, as the pendant is.
//  - The centre joins the n points of ring 1: a ring of n equal triangles,
//    one per petal. Every band between two rings holds 2n triangles: the
//    loop crossings and the chords along each ring. Bands are all different,
//    so triangles grow and shrink as they move out to the rim.
//  - Every edge is a hinge. Edges keep their length (or stretch a little,
//    with a softer setting), hinges can resist folding, and gravity pulls
//    every free point down. Solved by position-based dynamics.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

export const FREQ = { min: 3, max: 31, default: 27 };

/**
 * The flat pattern for frequency n on a disc of radius R (mm).
 * @returns {{n, R, V: number[][], ring: number[], idx: (k:number, j:number)=>number,
 *   T: number[][], E: number[][], H: object[], eH: number[], rest: number[], rim: number[]}}
 *   V: flat points [x, y]; ring[i]: ring of point i; T: triangles; E: edges;
 *   H: hinges {a, b, c, d} (edge a-b, wings c and d); eH[e]: hinge of edge e or -1.
 */
export function buildPattern(n, R) {
  n = Math.max(FREQ.min, Math.round(n));
  const V = [[0, 0]];
  const ring = [0];
  // The last band (ring n - 1 to the rim) is a sliver as thin as the centre
  // triangles; as the pendant does, the sheet is cut at ring n - 1, and the
  // pattern scaled so that ring sits at radius R.
  const K = n - 1;
  const scale = R / Math.sin((Math.PI * K) / (2 * n)) ** 2;
  const rho = (k) => scale * Math.sin((Math.PI * k) / (2 * n)) ** 2;
  for (let k = 1; k <= K; k++) {
    const off = (k % 2) * (Math.PI / n);
    for (let j = 0; j < n; j++) {
      const a = (2 * Math.PI * j) / n + off;
      V.push([rho(k) * Math.cos(a), rho(k) * Math.sin(a)]);
      ring.push(k);
    }
  }
  const idx = (k, j) => (k === 0 ? 0 : 1 + (k - 1) * n + (((j % n) + n) % n));

  const T = [];
  // ring of equal triangles round the centre
  for (let j = 0; j < n; j++) T.push([0, idx(1, j), idx(1, j + 1)]);
  // bands: point j + s of the outer ring sits between points j and j + 1 of
  // the inner ring (s = 1 when the inner ring is turned, else 0)
  for (let k = 1; k < K; k++) {
    const s = k % 2;
    for (let j = 0; j < n; j++) {
      T.push([idx(k, j), idx(k, j + 1), idx(k + 1, j + s)]);
      T.push([idx(k + 1, j + s - 1), idx(k + 1, j + s), idx(k, j)]);
    }
  }

  // edges and hinges
  const em = new Map();
  for (const t of T) {
    for (let j = 0; j < 3; j++) {
      const a = t[j], b = t[(j + 1) % 3];
      const key = a < b ? a * 100000 + b : b * 100000 + a;
      if (!em.has(key)) em.set(key, { a, b, o: [] });
      em.get(key).o.push({ a, b, c: t[(j + 2) % 3] });
    }
  }
  const E = [], H = [], eH = [];
  for (const e of em.values()) {
    E.push([e.a, e.b]);
    if (e.o.length === 2) {
      eH.push(H.length);
      H.push({ a: e.o[0].a, b: e.o[0].b, c: e.o[0].c, d: e.o[1].c });
    } else eH.push(-1);
  }
  const rest = E.map(([a, b]) => Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1]));
  const rim = [];
  for (let j = 0; j < n; j++) rim.push(idx(K, j));
  return { n, K, R, V, ring, idx, T, E, H, eH, rest, rim, count: V.length };
}

/** Rotations that map the pattern onto itself, as point index maps. */
function rotationMaps(M, fold) {
  const { n, ring, V } = M;
  const step = n / fold; // in petals
  const maps = [];
  for (let m = 0; m < fold; m++) {
    const map = new Int32Array(V.length);
    for (let i = 0; i < V.length; i++) {
      if (i === 0) { map[i] = 0; continue; }
      const k = ring[i], j = (i - 1 - (k - 1) * n);
      map[i] = M.idx(k, j + m * step);
    }
    maps.push(map);
  }
  return maps;
}

/** Fold symmetries for frequency n: the divisors of n below n (n-fold locks it flat). */
export function symmetryOptions(n) {
  const out = [];
  for (let d = n - 1; d >= 1; d--) if (n % d === 0) out.push(d);
  return out;
}
/**
 * The default fold rhythm. Full alternation (n / 2) nearly locks the sheet
 * flat, as 6-fold does the Flower of Life disc, so start as the Lab
 * simulator does: 3-fold where the frequency allows it, else 2-fold, else free.
 */
export function defaultSymmetry(n) {
  return n % 3 === 0 && n > 3 ? 3 : n % 2 === 0 ? 2 : 1;
}

export const SUPPORTS = {
  centre: "From the centre point",
  petals: "From the ring of centre triangles",
};

/**
 * A live simulation, on flat typed arrays so frequency 31 (about 900 points
 * and 2,600 hinges) still runs at screen rate. Settings, 0 to 100 as the
 * sliders: gravity, hinge (stiffness), edge (stiffness; 100 = rigid panels).
 */
export class Drape {
  constructor(n, R, support = "centre", fold = defaultSymmetry(n)) {
    const M = (this.M = buildPattern(n, R));
    this.settings = { gravity: 60, hinge: 20, edge: 100 };
    const N = M.count;
    this.invMass = new Float64Array(N).fill(1);
    this.P = new Float64Array(3 * N);
    this.Q = new Float64Array(3 * N);
    this.Hf = Int32Array.from(M.H.flatMap((h) => [h.a, h.b, h.c, h.d]));
    this.Ef = Int32Array.from(M.E.flat());
    this.restF = Float64Array.from(M.rest);
    this.setSupport(support);
    this.setSymmetry(fold);
    this.drop();
  }

  setSupport(kind) {
    const M = this.M;
    this.support = kind;
    const pinned = new Set();
    if (kind === "petals") { pinned.add(0); for (let j = 0; j < M.n; j++) pinned.add(M.idx(1, j)); }
    else pinned.add(0);
    this.pinned = pinned;
    this.W = Float64Array.from(this.invMass, (w, i) => (pinned.has(i) ? 0 : w));
    // Long-range tethers: no point may end up further from a pin than it
    // is on the flat sheet. Gravity then cannot stretch the sheet out
    // through its many small triangles, whatever the frequency.
    const V = M.V, pins = [...pinned];
    this.tethers = [];
    for (let i = 0; i < M.count; i++) {
      if (pinned.has(i)) continue;
      for (const p of pins) this.tethers.push(i, p, Math.hypot(V[i][0] - V[p][0], V[i][1] - V[p][1]));
    }
  }

  setSymmetry(fold) {
    this.fold = fold;
    this.maps = fold >= 2 ? rotationMaps(this.M, fold) : [];
    this.rot = this.maps.map((_, k) => [Math.cos((k * 2 * Math.PI) / fold), Math.sin((k * 2 * Math.PI) / fold)]);
  }

  /** Back to the flat sheet, nudged so the folds can start. */
  drop() {
    const { V, R } = this.M, W = this.W, P = this.P;
    const m = this.fold >= 2 ? this.fold : 3;
    V.forEach((v, i) => {
      let z = 0;
      if (W[i]) {
        const r = Math.hypot(v[0], v[1]), th = Math.atan2(v[1], v[0]);
        z = -0.01 * r + 0.012 * r * Math.cos(m * th) + (this.fold < 2 ? 0.004 * R * Math.sin(i * 12.9898) : 0);
      }
      P[3 * i] = v[0]; P[3 * i + 1] = v[1]; P[3 * i + 2] = z;
    });
    this.Q.set(P);
  }

  /** Average every point with its rotated copies (free points only). */
  symmetrise(A) {
    const maps = this.maps, N = maps.length;
    if (N < 2) return;
    const W = this.W, n = this.M.count, out = new Float64Array(3 * n);
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < N; k++) {
        const j = 3 * maps[k][i], [c, s] = this.rot[k];
        x += A[j] * c + A[j + 1] * s; y += -A[j] * s + A[j + 1] * c; z += A[j + 2];
      }
      out[3 * i] = x / N; out[3 * i + 1] = y / N; out[3 * i + 2] = z / N;
    }
    for (let i = 0; i < n; i++) if (W[i]) { A[3 * i] = out[3 * i]; A[3 * i + 1] = out[3 * i + 1]; A[3 * i + 2] = out[3 * i + 2]; }
  }

  /** One frame: three sub-steps of ten constraint passes. */
  step() {
    const n = this.M.count, W = this.W, P = this.P, Q = this.Q, Hf = this.Hf, Ef = this.Ef, rest = this.restF;
    // gravity in mm/s^2, scaled to the sheet so every size falls alike
    const g = this.settings.gravity * 100 * (this.M.R / 270);
    const sh = this.settings.hinge / 100, hk = 0.006 * sh * sh, ek = this.settings.edge / 100, h = 1 / 180;
    const G = new Float64Array(12);
    for (let ss = 0; ss < 3; ss++) {
      for (let i = 0; i < n; i++) {
        if (!W[i]) continue;
        for (let x = 0; x < 3; x++) {
          const j = 3 * i + x, v = (P[j] - Q[j]) * 0.985;
          Q[j] = P[j];
          P[j] += v - (x === 2 ? g * h * h : 0);
        }
      }
      for (let it = 0; it < 10; it++) {
        if (hk > 0) {
          for (let q = 0; q < Hf.length; q += 4) {
            const a = 3 * Hf[q], b = 3 * Hf[q + 1], c = 3 * Hf[q + 2], d = 3 * Hf[q + 3];
            const ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2];
            const cx = P[c] - P[a], cy = P[c + 1] - P[a + 1], cz = P[c + 2] - P[a + 2];
            const dx = P[d] - P[a], dy = P[d + 1] - P[a + 1], dz = P[d + 2] - P[a + 2];
            // n1 = e x c, n2 = d x e
            const n1x = ey * cz - ez * cy, n1y = ez * cx - ex * cz, n1z = ex * cy - ey * cx;
            const n2x = dy * ez - dz * ey, n2y = dz * ex - dx * ez, n2z = dx * ey - dy * ex;
            const q1 = n1x * n1x + n1y * n1y + n1z * n1z, q2 = n2x * n2x + n2y * n2y + n2z * n2z;
            const le = Math.hypot(ex, ey, ez);
            if (q1 < 1e-14 || q2 < 1e-14 || le < 1e-9) continue;
            const mx = n1y * n2z - n1z * n2y, my = n1z * n2x - n1x * n2z, mz = n1x * n2y - n1y * n2x;
            const C = Math.atan2((mx * ex + my * ey + mz * ez) / le, n1x * n2x + n1y * n2y + n1z * n2z);
            if (Math.abs(C) < 1e-6) continue;
            // gradient (as in the Lab simulator)
            const s1a = (cx * ex + cy * ey + cz * ez) / le, s1b = (dx * ex + dy * ey + dz * ez) / le;
            const s0a = le - s1a, s0b = le - s1b;
            const n1 = [n1x / q1, n1y / q1, n1z / q1], n2 = [n2x / q2, n2y / q2, n2z / q2];
            for (let k = 0; k < 3; k++) {
              G[k] = s0a * n1[k] + s0b * n2[k];
              G[3 + k] = s1a * n1[k] + s1b * n2[k];
              G[6 + k] = -le * n1[k];
              G[9 + k] = -le * n2[k];
            }
            const ids = [a, b, c, d], ws = [W[a / 3], W[b / 3], W[c / 3], W[d / 3]];
            let den = 0;
            for (let k = 0; k < 4; k++) den += ws[k] * (G[3 * k] ** 2 + G[3 * k + 1] ** 2 + G[3 * k + 2] ** 2);
            if (den < 1e-12) continue;
            let sc = (-hk * 0.3 * C) / den;
            // never move a point further than a share of the hinge length
            let big = 0;
            for (let k = 0; k < 4; k++) big = Math.max(big, ws[k] * Math.abs(sc) * Math.hypot(G[3 * k], G[3 * k + 1], G[3 * k + 2]));
            if (big > 0.05 * le) sc *= (0.05 * le) / big;
            for (let k = 0; k < 4; k++) {
              if (!ws[k]) continue;
              const f = sc * ws[k], o = ids[k];
              P[o] += f * G[3 * k]; P[o + 1] += f * G[3 * k + 1]; P[o + 2] += f * G[3 * k + 2];
            }
          }
        }
        for (let k = 0, e = 0; e < Ef.length; e += 2, k++) {
          const ia = Ef[e], ib = Ef[e + 1], wa = W[ia], wb = W[ib], ws = wa + wb;
          if (!ws) continue;
          const a = 3 * ia, b = 3 * ib;
          const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
          const L = Math.hypot(dx, dy, dz) || 1e-12, c = (((L - rest[k]) / L) * ek) / ws;
          P[a] += wa * c * dx; P[a + 1] += wa * c * dy; P[a + 2] += wa * c * dz;
          P[b] -= wb * c * dx; P[b + 1] -= wb * c * dy; P[b + 2] -= wb * c * dz;
        }
      }
      const Tt = this.tethers;
      for (let t = 0; t < Tt.length; t += 3) {
        const a = 3 * Tt[t], b = 3 * Tt[t + 1], max = Tt[t + 2];
        const dx = P[a] - P[b], dy = P[a + 1] - P[b + 1], dz = P[a + 2] - P[b + 2];
        const L = Math.hypot(dx, dy, dz);
        if (L > max) { const f = (L - max) / L; P[a] -= f * dx; P[a + 1] -= f * dy; P[a + 2] -= f * dz; }
      }
      this.symmetrise(P);
      this.symmetrise(Q);
      this.stopSpin();
    }
  }

  /**
   * Take out any turning of the whole sheet about the hanging axis: small
   * errors in the solver otherwise set the settled piece slowly spinning.
   * Velocity is P - Q, so Q is moved by the spin part of it.
   */
  stopSpin() {
    const n = this.M.count, W = this.W, P = this.P, Q = this.Q;
    let L = 0, I = 0;
    for (let i = 0; i < n; i++) {
      if (!W[i]) continue;
      const x = P[3 * i], y = P[3 * i + 1], vx = x - Q[3 * i], vy = y - Q[3 * i + 1];
      L += x * vy - y * vx;
      I += x * x + y * y;
    }
    if (I < 1e-9) return;
    const w = L / I;
    for (let i = 0; i < n; i++) {
      if (!W[i]) continue;
      Q[3 * i] -= w * P[3 * i + 1];
      Q[3 * i + 1] += w * P[3 * i];
    }
  }

  /** Point i as [x, y, z]. */
  point(i) { return [this.P[3 * i], this.P[3 * i + 1], this.P[3 * i + 2]]; }

  /** Dihedral angle across hinge number k (positive: ridge up). */
  foldAngle(k) { const h = this.M.H[k]; return dihedral([this.point(h.a), this.point(h.b), this.point(h.c), this.point(h.d)], { a: 0, b: 1, c: 2, d: 3 }); }

  /** Drop, spread across and largest edge stretch (as a share). */
  stats() {
    const { E, rest } = this.M, P = this.P;
    let z0 = Infinity, z1 = -Infinity, w = 0, s = 0;
    for (let i = 0; i < this.M.count; i++) {
      z0 = Math.min(z0, P[3 * i + 2]); z1 = Math.max(z1, P[3 * i + 2]);
      w = Math.max(w, Math.hypot(P[3 * i], P[3 * i + 1]));
    }
    E.forEach(([a, b], k) => {
      const L = Math.hypot(P[3 * b] - P[3 * a], P[3 * b + 1] - P[3 * a + 1], P[3 * b + 2] - P[3 * a + 2]);
      s = Math.max(s, Math.abs(L - rest[k]) / rest[k]);
    });
    return { drop: z1 - z0, spread: 2 * w, stretch: s };
  }
}

/** Dihedral angle across hinge h of points P (positive: ridge up). */
export function dihedral(P, h) {
  const x0 = P[h.a], e = sub(P[h.b], x0);
  const n1 = cross(e, sub(P[h.c], x0)), n2 = cross(sub(P[h.d], x0), e);
  const l1 = len(n1), l2 = len(n2), le = len(e);
  if (l1 < 1e-12 || l2 < 1e-12) return 0;
  return Math.atan2(dot(cross(n1, n2), e) / (l1 * l2 * le), dot(n1, n2) / (l1 * l2));
}
