import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMug, graphValue, profile, bulges } from "../js/mug-geometry.js";
import { mugPrice } from "../js/mug-pricing.js";
import { MUG_LIMITS as L, MUG_GRAPHS, MUG_GEOMETRY, MUG_PRICING, CLAYS, GLAZES } from "../js/mug-config.js";

const DEF = { width: L.widthMm.default, height: L.heightMm.default, sine: MUG_GRAPHS.sine, multiplier: L.multiplier.default };
const build = (o = {}) => buildMug({ ...DEF, ...o }, MUG_GRAPHS, MUG_GEOMETRY);

test("defaults are the Grasshopper script's: 90 mm high, linear slope 1.153", () => {
  assert.equal(L.heightMm.default, 90);
  assert.equal(L.multiplier.default, 1.153);
  assert.ok(Math.abs(bulges(MUG_GRAPHS.sine) - 1) < 0.01); // one bulge, crest at mid-height
  // the script's radii: 155 × Linear(Sine(t)), widest about 55 mm
  const mid = 155 * graphValue(0.5, DEF, MUG_GRAPHS);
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
  assert.ok(Math.max(...m.indices) < m.positions.length / 3);
  assert.ok(m.glaze.includes(0) && m.glaze.includes(1));
});

test("a bigger mug holds more and costs more; a handle adds to the price", () => {
  const price = (o) => mugPrice(build(o).stats, CLAYS[0], GLAZES[1], MUG_PRICING).total;
  assert.ok(build({ width: 120, height: 120 }).stats.capacityMl > build({ width: 80, height: 80 }).stats.capacityMl);
  assert.ok(price({ width: 120, height: 120 }) > price({ width: 80, height: 80 }));
  assert.ok(price({}) > price({ handle: false }));
});
