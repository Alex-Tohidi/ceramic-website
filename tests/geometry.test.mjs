import { test } from "node:test";
import assert from "node:assert/strict";
import { PROFILES } from "../data/profiles.js";
import { buildPendant, maxDiameter, makeProfile } from "../js/geometry.js";
import { GEOMETRY, LIMITS } from "../js/config.js";

const build = (profile, frequency, diameter) =>
  buildPendant({
    curve: profile.curve,
    frequency,
    diameter,
    raiseFactor: GEOMETRY.raiseFactor,
    openingDiameter: Math.max(GEOMETRY.openingRatio * diameter, GEOMETRY.openingMinMm),
    minCellWidth: GEOMETRY.minCellWidthMm,
    glazeMinNormalZ: GEOMETRY.glazeMinNormalZ,
  });

function openEdges(model) {
  const all = [...model.body, ...model.glaze];
  const key = (i) => all.slice(i, i + 3).map((v) => v.toFixed(3)).join(",");
  const edges = new Map();
  for (let i = 0; i < all.length; i += 9) {
    const v = [key(i), key(i + 3), key(i + 6)];
    for (let e = 0; e < 3; e++) {
      const [a, b] = [v[e], v[(e + 1) % 3]].sort();
      edges.set(a + "|" + b, (edges.get(a + "|" + b) || 0) + 1);
    }
  }
  return [...edges.values()].filter((c) => c === 1).length;
}

test("profiles are well formed", () => {
  assert.ok(PROFILES.length >= 2);
  for (const p of PROFILES) {
    assert.ok(p.id && p.name && Array.isArray(p.curve) && p.curve.length >= 2);
    const prof = makeProfile(p.curve, 150);
    assert.ok(Math.abs(prof.at(prof.length)[0] - 150) < 1e-6, "rim radius scales to the diameter");
    assert.ok(prof.at(0)[0] < 1e-6, "apex sits on the axis");
  }
});

test("every frequency and size builds a closed surface with open rim and top only", () => {
  for (const p of PROFILES) {
    const dMax = maxDiameter(p.curve, LIMITS.printerZMm, LIMITS.diameterMm.max);
    for (let f = LIMITS.frequency.min; f <= LIMITS.frequency.max; f++) {
      for (const d of [LIMITS.diameterMm.min, 300, Math.floor(dMax)]) {
        const m = build(p, f, d);
        assert.ok(m.body.length > 0 && m.glaze.length > 0, `${p.id} f${f} d${d} has body and glaze`);
        const C = f * Math.max(4, Math.ceil(64 / f));
        assert.equal(openEdges(m), f + C, `${p.id} f${f} d${d}: only rim (${f}) and opening (${C}) edges are open`);
        assert.ok(m.stats.heightMm <= LIMITS.printerZMm + 0.5, `${p.id} f${f} d${d} fits the printer`);
        assert.ok(m.stats.glazeAreaCm2 < m.stats.areaCm2);
      }
    }
  }
});

test("height limit caps diameter per profile", () => {
  const byId = (id) => PROFILES.find((p) => p.id === id);
  assert.ok(Math.abs(maxDiameter(byId("profile-1").curve, 370, 400) - 359) < 1);
  assert.equal(maxDiameter(byId("profile-2").curve, 370, 400), 400);
  assert.ok(Math.abs(maxDiameter(byId("profile-3").curve, 370, 400) - 333) < 1);
});

test("rings follow the flat-pattern formula, mapped along the surface", () => {
  // On the straight cone, arc length is proportional to height, so ring k
  // of frequency n must sit at z = H * (1 - sin^2(pi k / 2n)).
  const cone = PROFILES.find((p) => p.id === "profile-3");
  const n = 16, D = 300;
  const m = build(cone, n, D);
  const H = 300 * (40 / 36);
  const zs = new Set();
  for (let i = 2; i < m.body.length; i += 3) zs.add(m.body[i].toFixed(2));
  for (let k = n; k > n - 5; k--) {
    const z = H * (1 - Math.sin((Math.PI * k) / (2 * n)) ** 2);
    assert.ok(zs.has(z.toFixed(2)), `ring ${k} at z=${z.toFixed(2)}`);
  }
});

test("pattern stops where cells get too small and leaves a plain collar", () => {
  const dome = PROFILES[0];
  const m = build(dome, 32, 200);
  assert.ok(m.stats.collarStartRadiusMm * 2 * Math.PI / 32 >= GEOMETRY.minCellWidthMm * 0.5);
  assert.ok(m.stats.rings < 31);
});
