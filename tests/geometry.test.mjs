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

function openEdgeZs(model) {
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
  const zs = [];
  for (const [k, c] of edges) if (c === 1) for (const p of k.split("|")) zs.push(+p.split(",")[2]);
  return zs;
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
        const open = openEdgeZs(m);
        const top = m.stats.heightMm;
        assert.ok(open.length > 0);
        for (const z of open) {
          assert.ok(Math.abs(z) < 1e-3 || Math.abs(z - top) < 1e-3, `${p.id} f${f} d${d}: open edge at z=${z} is not the flat bottom or the opening`);
        }
        assert.ok(m.stats.heightMm <= LIMITS.printerZMm + 0.5, `${p.id} f${f} d${d} fits the printer`);
        assert.ok(Math.min(...m.body.filter((_, i) => i % 3 === 2)) >= 0, "nothing below the flat bottom");
        assert.ok(m.stats.glazeAreaCm2 < m.stats.areaCm2);
      }
    }
  }
});

test("profile curves alone cap diameter (before the bottom cut)", () => {
  const byId = (id) => PROFILES.find((p) => p.id === id);
  assert.ok(Math.abs(maxDiameter(byId("profile-1").curve, 370, 400) - 359) < 1);
  assert.equal(maxDiameter(byId("profile-2").curve, 370, 400), 400);
  assert.ok(Math.abs(maxDiameter(byId("profile-3").curve, 370, 400) - 333) < 1);
});

test("rings follow the flat-pattern formula, mapped along the surface", () => {
  // On the straight cone, arc length is proportional to height, so ring k
  // of frequency n must sit at z = H * (1 - sin^2(pi k / 2n)), less the flat
  // bottom cut.
  const cone = PROFILES.find((p) => p.id === "profile-3");
  const n = 16, D = 300;
  const m = build(cone, n, D);
  const H = 300 * (40 / 36);
  const zs = new Set();
  for (let i = 2; i < m.body.length; i += 3) zs.add(m.body[i].toFixed(2));
  for (let k = n - 1; k > n - 6; k--) {
    const z = H * (1 - Math.sin((Math.PI * k) / (2 * n)) ** 2) - m.stats.cutMm;
    assert.ok(zs.has(z.toFixed(2)), `ring ${k} at z=${z.toFixed(2)}`);
  }
});

test("pattern stops where cells get too small and leaves a plain collar", () => {
  const dome = PROFILES[0];
  const m = build(dome, 32, 200);
  assert.ok(m.stats.collarStartRadiusMm * 2 * Math.PI / 32 >= GEOMETRY.minCellWidthMm * 0.5);
  assert.ok(m.stats.rings < 31);
});

test("reversed glaze swaps roofs and walls but keeps the same shell", () => {
  const p = PROFILES[0];
  const opts = (reverseGlaze) => ({
    curve: p.curve, frequency: 16, diameter: 300, raiseFactor: GEOMETRY.raiseFactor,
    openingDiameter: 300 * GEOMETRY.openingRatio, minCellWidth: GEOMETRY.minCellWidthMm,
    glazeMinNormalZ: GEOMETRY.glazeMinNormalZ, reverseGlaze,
  });
  const a = buildPendant(opts(false));
  const b = buildPendant(opts(true));
  assert.ok(Math.abs(a.stats.areaCm2 - b.stats.areaCm2) < 1e-6 * a.stats.areaCm2);
  assert.ok(b.stats.glazeAreaCm2 > 0 && b.stats.glazeAreaCm2 !== a.stats.glazeAreaCm2);
  assert.equal(b.stats.glazeOn, "walls");
  // roofs + walls + collar: the two glaze areas together never exceed the shell
  assert.ok(a.stats.glazeAreaCm2 + b.stats.glazeAreaCm2 < a.stats.areaCm2);
  assert.equal(openEdges(b), openEdges(a));
});

test("stretchZ scales height only and measures the areas again", async () => {
  const { buildPendant, stretchZ } = await import("../js/geometry.js");
  const { PROFILES } = await import("../data/profiles.js");
  const m = buildPendant({ curve: PROFILES[0].curve, frequency: 16, diameter: 300, raiseFactor: GEOMETRY.raiseFactor,
    openingDiameter: 20, minCellWidth: GEOMETRY.minCellWidthMm, glazeMinNormalZ: GEOMETRY.glazeMinNormalZ });
  assert.equal(stretchZ(m, 1), m);
  const t = stretchZ(m, 1.5);
  assert.ok(Math.abs(t.stats.heightMm - m.stats.heightMm * 1.5) < 1e-9);
  assert.ok(t.stats.areaCm2 > m.stats.areaCm2 && t.stats.areaCm2 < m.stats.areaCm2 * 1.5);
  assert.equal(t.stats.diameterMm, 300);
  const maxR = (a) => { let r = 0; for (let i = 0; i < a.length; i += 3) r = Math.max(r, Math.hypot(a[i], a[i + 1])); return r; };
  assert.ok(Math.abs(maxR(t.body) - maxR(m.body)) < 1e-9);
  assert.equal(LIMITS.heightScale.min, 0.8);
  const lo = stretchZ(m, 0.8);
  assert.ok(Math.abs(lo.stats.heightMm - m.stats.heightMm * 0.8) < 1e-9);
  assert.ok(lo.stats.areaCm2 < m.stats.areaCm2);
  assert.equal(LIMITS.heightScale.max, 1.5);
});

test("kilnDistort moves the rim, leaves the top, and repeats for a seed", async () => {
  const { buildPendant, kilnDistort } = await import("../js/geometry.js");
  const { PROFILES } = await import("../data/profiles.js");
  const m = buildPendant({ curve: PROFILES[0].curve, frequency: 16, diameter: 300, raiseFactor: GEOMETRY.raiseFactor,
    openingDiameter: 20, minCellWidth: GEOMETRY.minCellWidthMm, glazeMinNormalZ: GEOMETRY.glazeMinNormalZ });
  const a = kilnDistort(m, 42), b = kilnDistort(m, 42), c = kilnDistort(m, 43);
  assert.deepEqual(a.body, b.body);
  assert.notDeepEqual(a.body, c.body);
  let rimMove = 0, topMove = 0;
  for (let i = 0; i < m.body.length; i += 3) {
    const d = Math.hypot(a.body[i] - m.body[i], a.body[i + 1] - m.body[i + 1]);
    if (m.body[i + 2] < 1) rimMove = Math.max(rimMove, d);
    if (m.body[i + 2] > m.stats.heightMm - 1) topMove = Math.max(topMove, d);
  }
  assert.ok(rimMove > 3 && rimMove <= 150 * 0.12 + 1e-6, `rim moves ${rimMove}`);
  assert.ok(topMove < 0.01);
  assert.equal(a.stats.areaCm2, m.stats.areaCm2); // price does not change
});
