import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMug, graphValue, profile, bulges, printableDepth, steepestDeg } from "../js/mug-geometry.js";
import { mugPrice, piecesPerLoad, roundPrice, handleExtraFor } from "../js/mug-pricing.js";
import { MUG_LIMITS as L, MUG_GRAPHS, MUG_GEOMETRY, MUG_PRICING, CLAYS, GLAZES } from "../js/mug-config.js";

// the script's own shape, which most tests use: the owner's default is a plain cylinder
const DEF = { width: L.widthMm.default, height: L.heightMm.default, sine: MUG_GRAPHS.sine, multiplier: MUG_GRAPHS.linear.A };
const build = (o = {}) => buildMug({ ...DEF, ...o }, MUG_GRAPHS, MUG_GEOMETRY);

test("limits and defaults are the owner's: a near-straight mug 11 × 10 cm", () => {
  assert.deepEqual([L.widthMm.min, L.widthMm.max], [70, 250]);
  assert.deepEqual([L.heightMm.min, L.heightMm.max], [100, 300]);
  assert.equal(L.multiplier.default, 0.05);
  assert.equal(L.heightMm.default, 100);
  assert.ok(Math.abs(bulges(MUG_GRAPHS.sine) - 1) < 0.01); // one bulge, crest at mid-height
  // the script's radii: 155 × Linear(Sine(t)), widest about 55 mm
  const mid = 155 * graphValue(0.5, { sine: MUG_GRAPHS.sine, multiplier: MUG_GRAPHS.linear.A }, MUG_GRAPHS);
  assert.ok(Math.abs(mid - 55.1) < 0.3, `mid radius ${mid}`);
  assert.equal(L.widthMm.default, 110);
});

test("the widest point is the chosen width", () => {
  for (const o of [{}, { width: 70, sine: { crestX: 0.3, crestY: 0.6, crossX: 0.45, crossY: 0.3 }, multiplier: 2 }, { width: 130, sine: { crestX: 0, crestY: 0.5, crossX: 1, crossY: 0.2 }, multiplier: 0.2 }]) {
    const s = build(o).stats;
    assert.ok(Math.abs(s.maxWidthMm - (o.width ?? DEF.width)) < 0.6, `${s.maxWidthMm}`);
  }
});

test("multiplier 0 is a straight cylinder", () => {
  const prof = profile({ ...DEF, multiplier: 0 }, MUG_GRAPHS, MUG_GEOMETRY);
  for (const z of [0, 30, 60, 90]) assert.ok(Math.abs(prof.radius(z) - prof.radius(0)) < 1e-9);
  assert.ok(build({ multiplier: 0 }).stats.overhangDeg < 0.01);
});

test("the mesh is whole and the glaze leaves the foot bare", () => {
  const m = build();
  assert.ok(m.positions.every(Number.isFinite));
  assert.ok(m.indices.every((i) => i < m.positions.length / 3));
  assert.ok(m.glaze.includes(0) && m.glaze.includes(1));
});

const price = (o = {}) => {
  const mug = { ...DEF, handle: true, ...o };
  return mugPrice(build(o).stats, mug, CLAYS[0], GLAZES[1], MUG_PRICING).total;
};

test("a bigger mug holds more and costs more", () => {
  assert.ok(build({ width: 200, height: 200 }).stats.capacityMl > build({ width: 80, height: 100 }).stats.capacityMl);
  assert.ok(price({ width: 200, height: 200 }) > price({ width: 80, height: 100 }));
});

test("a handle adds $25 on the smallest mug, rising with size to $40 on the largest", () => {
  const extra = (o) => price(o) - price({ ...o, handle: false });
  assert.ok(Math.abs(extra({ width: 70, height: 100 }) - 25) < 1e-9);
  assert.ok(Math.abs(extra({ width: 250, height: 300 }) - 40) < 1e-9);
  assert.equal(handleExtraFor({ width: 160, height: 200 }, MUG_PRICING), 33); // halfway: 32.50, to the dollar
  let last = 0;
  for (const s of [[70, 100], [110, 100], [150, 150], [200, 250], [250, 300]]) {
    const e = handleExtraFor({ width: s[0], height: s[1] }, MUG_PRICING);
    assert.ok(e >= last && e >= 25 && e <= 40 && Number.isInteger(e));
    last = e;
  }
});

test("the kiln share follows the size: a pendant-sized piece is 10 to a load", () => {
  assert.equal(piecesPerLoad({ width: 300, height: 300 }, MUG_PRICING), 10);
  assert.equal(piecesPerLoad({ width: 80, height: 100 }, MUG_PRICING), MUG_PRICING.kilnShare.maxPieces);
  assert.ok(piecesPerLoad({ width: 250, height: 300 }, MUG_PRICING) < 20);
});

test("the owner's price: the standard mug is $70 without a handle, $95 with", () => {
  const std = { width: 110, height: 100, multiplier: L.multiplier.default };
  assert.equal(roundPrice(price({ ...std, handle: false })), 70);
  assert.equal(roundPrice(price({ ...std, handle: true })), 95);
  assert.ok(roundPrice(price({ width: 150, height: 150 })) <= 150);
});

test("the depth is held back so the wall never leans past the limit", () => {
  const lim = MUG_GEOMETRY.maxOverhangDeg;
  assert.equal(lim, 45);
  const many = { crestX: 0.5, crestY: 0.6, crossX: 0.54, crossY: 0.3 }; // 12 waves
  for (const o of [{}, { multiplier: 3 }, { sine: many, multiplier: 3 }, { width: 250, height: 100, multiplier: 3 }]) {
    const p = { ...DEF, ...o };
    const d = printableDepth(p, MUG_GRAPHS, MUG_GEOMETRY);
    assert.ok(d <= p.multiplier);
    assert.ok(steepestDeg({ ...p, multiplier: d }, MUG_GRAPHS, MUG_GEOMETRY) <= lim + 0.01);
    assert.ok(build({ ...o, multiplier: d }).stats.overhangDeg <= lim + 0.5);
  }
  // a negative depth turns the wave over and is held back the same way
  for (const o of [{ multiplier: -3 }, { sine: many, multiplier: -3 }]) {
    const p = { ...DEF, ...o };
    const d = printableDepth(p, MUG_GRAPHS, MUG_GEOMETRY);
    assert.ok(d < 0 && d >= p.multiplier);
    assert.ok(steepestDeg({ ...p, multiplier: d }, MUG_GRAPHS, MUG_GEOMETRY) <= lim + 0.01);
  }
  // a gentle design is left alone
  const gentle = { ...DEF, multiplier: 0.3 };
  assert.equal(printableDepth(gentle, MUG_GRAPHS, MUG_GEOMETRY), 0.3);
});

test("more than four waves fit between the grips", () => {
  assert.ok(1 / (2 * L.sineMinGap) >= 12);
});
