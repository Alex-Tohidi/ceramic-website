import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWall, wallLoops, maxFrequency, WALL_FREQUENCIES } from "../js/wall-geometry.js";
import { patternLoops } from "../js/candle-geometry.js";
import { wallPrice } from "../js/wall-pricing.js";
import {
  WALL_LIMITS as L, WALL_GEOMETRY as G, WALL_PRICING, WALL_MAX_FREQUENCY, CLAYS, GLAZES,
  wallMaxFrequency, wallPiecesPerLoad,
} from "../js/wall-config.js";

const build = (o = {}, opt) => buildWall({ frequency: 8, diameter: 250, thickness: 25, ...o }, G, opt);
const stats = (o) => build(o, { meshless: true }).stats;
const price = (o = {}) => wallPrice(stats(o), CLAYS[0], GLAZES[1], WALL_PRICING).total;

test("limits are the owner's: pattern 4 to 17, diameter 15 to 35 cm, height up to 5 cm", () => {
  assert.deepEqual([L.diameterMm.min, L.diameterMm.max], [150, 350]);
  assert.equal(L.thicknessMm.max, 50);
  assert.ok(L.thicknessMm.min >= 10 && L.thicknessMm.min < L.thicknessMm.max);
  assert.deepEqual([L.frequency.min, L.frequency.max], [4, 17]);
});

test("every frequency 4 to 17 has its Rhino pattern: n loops through the centre, reaching radius 1", () => {
  assert.deepEqual(WALL_FREQUENCIES, Array.from({ length: 14 }, (_, i) => i + 4));
  for (const n of WALL_FREQUENCIES) {
    const loops = wallLoops(n);
    assert.equal(loops.length, n);
    let max = 0;
    for (const loop of loops) {
      assert.ok(Math.min(...loop.map(([x, y]) => Math.hypot(x, y))) < 0.01, `freq ${n} misses the centre`);
      max = Math.max(max, ...loop.map(([x, y]) => Math.hypot(x, y)));
    }
    assert.ok(Math.abs(max - 1) < 0.005, `freq ${n} reaches ${max}`);
  }
});

test("the patterns match the candle holder's curves from the same Rhino file", () => {
  for (let n = 4; n <= 8; n++) {
    const wall = wallLoops(n, 200).flat();
    let worst = 0;
    for (const [x, y] of patternLoops(n).flat()) {
      let best = Infinity;
      for (const [u, v] of wall) best = Math.min(best, Math.hypot(x - u, y - v));
      worst = Math.max(worst, best);
    }
    assert.ok(worst < 0.005, `freq ${n} is off by ${worst}`);
  }
});

test("the mesh is sound: whole triangles, every attribute per vertex, the front glazed", () => {
  const m = build({ frequency: 5, diameter: 180, thickness: 20 });
  const nv = m.positions.length / 3;
  assert.equal(m.glaze.length, nv);
  assert.equal(m.pool.length, nv);
  assert.equal(m.indices.length % 3, 0);
  assert.ok(m.indices.every((i) => i >= 0 && i < nv));
  assert.ok(m.positions.every(Number.isFinite));
  // only vertices at the front carry glaze; the back is bare
  for (let i = 0; i < nv; i++) {
    const y = m.positions[3 * i + 1];
    if (m.glaze[i] > 0) assert.ok(y > 20 - G.edgeRoundMm - G.glazeRunMm - 0.01);
    if (y === 0) assert.equal(m.glaze[i], 0);
  }
});

test("the outside of the rim is the diameter chosen, and the piece is as thick as chosen", () => {
  for (const [f, d, t] of [[4, 150, 15], [8, 250, 25], [17, 350, 50]]) {
    const m = build({ frequency: f, diameter: d, thickness: t });
    let r = 0, top = 0;
    for (let i = 0; i < m.positions.length; i += 3) {
      r = Math.max(r, Math.hypot(m.positions[i], m.positions[i + 2]));
      top = Math.max(top, m.positions[i + 1]);
    }
    assert.ok(Math.abs(2 * r - d) < 1.5, `${f}/${d}: ${2 * r}`);
    assert.ok(Math.abs(top - t) < 1e-9);
  }
});

test("more loops, more clay, smaller openings; thicker, more clay", () => {
  assert.ok(stats({ frequency: 12 }).volumeCm3 > stats({ frequency: 8 }).volumeCm3);
  assert.ok(stats({ frequency: 12 }).openShare < stats({ frequency: 8 }).openShare);
  assert.ok(Math.abs(stats({ thickness: 50 }).volumeCm3 / stats({ thickness: 25 }).volumeCm3 - 2) < 1e-9);
});

test("the frequency list per diameter still matches the geometry", () => {
  const now = [];
  for (let d = L.diameterMm.min; d <= L.diameterMm.max; d += L.diameterMm.step) now.push(maxFrequency(d, G, L.frequency));
  assert.deepEqual(WALL_MAX_FREQUENCY, now, `copy this into WALL_MAX_FREQUENCY: ${JSON.stringify(now)}`);
  assert.equal(wallMaxFrequency(L.diameterMm.min), now[0]);
  assert.equal(wallMaxFrequency(L.diameterMm.max), now[now.length - 1]);
  // the owner's frequency 17 piece of about 30 cm is offered
  assert.ok(wallMaxFrequency(300) >= 17);
});

test("price: follows size, loops and thickness; kiln share by size", () => {
  assert.ok(price({ diameter: 350 }) > price({ diameter: 200 }));
  assert.ok(price({ thickness: 50 }) > price({ thickness: 20 }));
  assert.ok(price({ frequency: 12 }) > price({ frequency: 6 }));
  assert.equal(wallPiecesPerLoad(180), 24);
  assert.equal(wallPiecesPerLoad(180, 15), 24);
  assert.ok(wallPiecesPerLoad(350) < wallPiecesPerLoad(150));
  assert.ok(wallPiecesPerLoad(250, 50) < wallPiecesPerLoad(250, 20));
  const p = price();
  assert.ok(p > 100 && p < 1000, `price ${p}`);
});

test("price: height weighs in, clay and print time double with it", () => {
  const pb = (o) => wallPrice(stats(o), CLAYS[0], GLAZES[1], WALL_PRICING);
  const lo = pb({ thickness: 20 }), hi = pb({ thickness: 40 });
  assert.ok(Math.abs(hi.massKg / lo.massKg - 2) < 0.01);
  assert.ok(Math.abs(hi.printHours / lo.printHours - 2) < 0.01);
  // ordering, packing and print setup do not grow, so the whole price
  // grows by less than double, but by well over a third
  const r = hi.total / lo.total;
  assert.ok(r > 1.4 && r < 2, `doubling the height: x${r.toFixed(2)}`);
});
