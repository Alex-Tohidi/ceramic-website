import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCandle, wallShape } from "../js/candle-geometry.js";
import { candlePrice } from "../js/candle-pricing.js";
import {
  CANDLE_LIMITS as L, CANDLE_WALL, CANDLE_GEOMETRY, CANDLE_PRESETS, CANDLE_GLAZE_ON, CANDLE_PRICING, CLAYS, GLAZES,
} from "../js/candle-config.js";

const build = (o = {}) => buildCandle({ frequency: 7, diameter: 180, height: 100, bulge: 0.55, bulgeAt: 0.45, lean: 0.2, ...o }, CANDLE_WALL, CANDLE_GEOMETRY);
const price = (o = {}, glazeOn = CANDLE_GLAZE_ON[0]) => candlePrice(build(o).stats, CLAYS[0], GLAZES[1], glazeOn, CANDLE_PRICING).total;

test("limits are the owner's: pattern 4 to 8, diameter 11 to 20 cm", () => {
  assert.deepEqual([L.frequency.min, L.frequency.max], [4, 8]);
  assert.deepEqual([L.diameterMm.min, L.diameterMm.max], [110, 200]);
});

test("a straight wall is straight and the face is the chosen diameter", () => {
  const s = wallShape({ frequency: 7, radius: 90, height: 100, bulge: 0, bulgeAt: 0.45, lean: 0 }, { ...CANDLE_WALL, lobeRatio: 0, lobeCurveRatio: 0 });
  for (const y of [0, 25, 50, 75, 100]) assert.ok(Math.abs(s.r(0, y) - 90) < 1e-9);
});

test("the wall meets the face round, whatever the shape", () => {
  for (const p of CANDLE_PRESETS) {
    const s = wallShape({ frequency: 7, radius: 90, height: 100, ...p }, CANDLE_WALL);
    for (const t of [0, 0.2, Math.PI / 7]) assert.ok(Math.abs(s.r(t, 100) - 90) < 0.01, `${p.id} at the face`);
  }
});

test("every combination prints: no wall steeper than the overhang limit", () => {
  for (const frequency of [4, 6, 8]) for (const diameter of [110, 200]) for (const height of [60, 160])
    for (const bulge of [0, 0.5, 1]) for (const bulgeAt of [0.2, 0.7]) for (const lean of [-1, 0, 1]) {
      const { stats } = build({ frequency, diameter, height, bulge, bulgeAt, lean });
      assert.ok(stats.overhangDeg <= CANDLE_WALL.maxOverhangDeg + 0.5, `${frequency}/${diameter}/${height}/${bulge}/${bulgeAt}/${lean}: ${stats.overhangDeg}`);
      assert.ok(stats.bulgeApplied <= bulge + 1e-9);
    }
});

test("a steep curve on a low wall is eased back and says so", () => {
  const { stats } = build({ frequency: 8, diameter: 200, height: 60, bulge: 1, lean: 1 });
  assert.equal(stats.limited, true);
  assert.ok(stats.bulgeApplied < 1);
});

test("meshes are well formed", () => {
  const m = build();
  for (const part of [m.wall, m.face]) {
    const n = part.positions.length / 3;
    assert.ok(part.positions.every(Number.isFinite));
    assert.ok(part.indices.every((i) => i >= 0 && i < n));
    assert.equal(part.indices.length % 3, 0);
  }
});

test("candle holder 7 is close to the toolpath: about 18 cm across and 0.7 kg", () => {
  const { stats } = build();
  assert.ok(stats.maxDiameterMm > 185 && stats.maxDiameterMm < 215, `${stats.maxDiameterMm}`);
  const kg = (stats.volumeCm3 * 1.9) / 1000;
  assert.ok(kg > 0.4 && kg < 1.0, `${kg}`);
});

test("price grows with size and pattern, and glazing all over costs more", () => {
  assert.ok(price({ diameter: 110, height: 60 }) < price({ diameter: 200, height: 160 }));
  assert.ok(price({ frequency: 4 }) < price({ frequency: 8 }));
  assert.ok(price({}, CANDLE_GLAZE_ON[1]) > price({}, CANDLE_GLAZE_ON[0]));
  assert.ok(price({ diameter: 110, height: 60 }) > 100);
});
