import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCandle, wallProfile, patternLoops, patternOutline } from "../js/candle-geometry.js";
import { candlePrice } from "../js/candle-pricing.js";
import {
  CANDLE_LIMITS as L, CANDLE_WALL, CANDLE_GEOMETRY, CANDLE_PRESETS, CANDLE_PRICING, CLAYS, GLAZES,
} from "../js/candle-config.js";

const build = (o = {}) => buildCandle({ frequency: 7, diameter: 180, height: 100, bulge: 0.85, lean: 0.15, ...o }, CANDLE_WALL, CANDLE_GEOMETRY);
const price = (o = {}) => candlePrice(build(o).stats, CLAYS[0], GLAZES[1], CANDLE_PRICING).total;

test("limits are the owner's: pattern 4 to 8, diameter 11 to 20 cm", () => {
  assert.deepEqual([L.frequency.min, L.frequency.max], [4, 8]);
  assert.deepEqual([L.diameterMm.min, L.diameterMm.max], [110, 200]);
  assert.equal(L.heightMm.min, 100); // too low for a candle under 10 cm
});

test("every frequency has its own Rhino pattern: n loops through the centre", () => {
  for (let n = 4; n <= 8; n++) {
    const loops = patternLoops(n);
    assert.equal(loops.length, n);
    for (const loop of loops) assert.ok(Math.min(...loop.map(([x, y]) => Math.hypot(x, y))) < 0.02);
    assert.ok(Math.abs(patternOutline(n).max - 1) < 0.01);
  }
});

test("a straight wall is straight", () => {
  const p = wallProfile({ height: 100, radius: 90, bulge: 0, lean: 0 }, CANDLE_WALL);
  for (const u of [0, 0.25, 0.5, 0.75, 1]) assert.ok(Math.abs(p.scale(u) - 1) < 1e-9);
});

test("the wall meets the face at the pattern's outline, whatever the shape", () => {
  for (const pr of CANDLE_PRESETS) {
    const p = wallProfile({ height: 100, radius: 90, ...pr }, CANDLE_WALL);
    assert.ok(Math.abs(p.scale(1) - 1) < 1e-9, pr.id);
  }
});

test("every combination prints, and the curve slider always bellies the wall", () => {
  for (const frequency of [4, 6, 8]) for (const diameter of [110, 200]) for (const height of [100, 160])
    for (const lean of [-1, 0, 1]) {
      const flat = build({ frequency, diameter, height, bulge: 0, lean }).stats;
      const full = build({ frequency, diameter, height, bulge: 1, lean }).stats;
      const tag = `${frequency}/${diameter}/${height}/${lean}`;
      assert.ok(full.overhangDeg <= CANDLE_WALL.maxOverhangDeg + 0.5, `${tag}: ${full.overhangDeg}`);
      assert.ok(full.maxBellAmp > 0.05, `${tag}: belly ${full.maxBellAmp}`);
      assert.ok(full.volumeCm3 > flat.volumeCm3, tag);
    }
});

test("one mesh, well formed, with glaze on the top only", () => {
  const m = build();
  const n = m.positions.length / 3;
  assert.equal(m.glaze.length, n);
  assert.ok(m.glaze.every((g) => g >= 0 && g <= 1));
  // the foot and base are bare clay, the top rim glazed
  let low = 0, top = 1;
  for (let i = 0; i < n; i++) {
    const y = m.positions[3 * i + 1];
    if (y < 30) low = Math.max(low, m.glaze[i]);
    if (y > 99.5) top = Math.min(top, m.glaze[i]);
  }
  assert.equal(low, 0);
  assert.equal(top, 1);
  assert.ok(m.positions.every(Number.isFinite));
  assert.ok(m.indices.every((i) => i >= 0 && i < n));
  assert.equal(m.indices.length % 3, 0);
});

test("candle holder 7 is close to the toolpath: about 18 cm across, about 1.3 kg with its base", () => {
  const { stats } = build();
  assert.ok(stats.maxDiameterMm > 185 && stats.maxDiameterMm < 260, `${stats.maxDiameterMm}`);
  const kg = (stats.volumeCm3 * 1.9) / 1000;
  assert.ok(kg > 0.8 && kg < 1.7, `${kg}`);
});

test("price grows with size and pattern", () => {
  assert.ok(price({ diameter: 110, height: 100 }) < price({ diameter: 200, height: 160 }));
  assert.ok(price({ frequency: 4 }) < price({ frequency: 8 }));
  assert.ok(price({ diameter: 110, height: 100 }) > 100);
});

test("air holes: two rings of 2 × frequency", () => {
  for (const frequency of [4, 7, 8]) assert.equal(build({ frequency }).stats.holes, 4 * frequency);
});

test("the base adds clay: slab and two little walls", () => {
  const { stats } = build();
  assert.ok(stats.maxDiameterMm > 180 + 2 * (CANDLE_GEOMETRY.base.outerGapMm + CANDLE_GEOMETRY.base.wallMm));
});
