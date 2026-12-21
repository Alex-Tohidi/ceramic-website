import test from "node:test";
import assert from "node:assert/strict";
import { buildPattern, Drape, symmetryOptions, defaultSymmetry, FREQ } from "../js/flower-drape.js";

const area = (V, [a, b, c]) => Math.abs((V[b][0] - V[a][0]) * (V[c][1] - V[a][1]) - (V[c][0] - V[a][0]) * (V[b][1] - V[a][1])) / 2;

test("every frequency from 3 to 31 makes a closed sheet", () => {
  for (let n = FREQ.min; n <= FREQ.max; n++) {
    const M = buildPattern(n, 150);
    assert.equal(M.count, 1 + n * (n - 1));
    assert.equal(M.T.length, n + 2 * n * (n - 2)); // centre ring + bands
    // Euler: V - E + F = 1 for a disc
    assert.equal(M.count - M.E.length + M.T.length, 1, `frequency ${n}`);
    // the rim reaches the chosen radius
    assert.ok(Math.abs(Math.hypot(...M.V[M.rim[0]]) - 150) < 1e-9);
    for (const t of M.T) assert.ok(area(M.V, t) > 0, `degenerate triangle at frequency ${n}`);
  }
});

test("the centre ring has n equal triangles; other rings differ", () => {
  const n = 12, M = buildPattern(n, 150);
  const centre = M.T.slice(0, n).map((t) => area(M.V, t));
  for (const a of centre) assert.ok(Math.abs(a - centre[0]) < 1e-9);
  const band = (k) => area(M.V, M.T[n + 2 * n * (k - 1)]);
  assert.notEqual(band(2).toFixed(6), band(5).toFixed(6));
});

test("fold rhythms are the divisors of the frequency", () => {
  assert.deepEqual(symmetryOptions(12), [6, 4, 3, 2, 1]);
  assert.deepEqual(symmetryOptions(31), [1]);
  assert.equal(defaultSymmetry(12), 3);
  assert.equal(defaultSymmetry(31), 1);
});

test("gravity folds the sheet down without tearing it", () => {
  for (const [n, support] of [[12, "centre"], [17, "centre"], [24, "petals"]]) {
    const d = new Drape(n, 150, support);
    for (let i = 0; i < 200; i++) d.step();
    const s = d.stats();
    assert.ok(Number.isFinite(s.drop) && s.drop > 5, `frequency ${n} drops`);
    assert.ok(s.spread <= 300 + 1e-6, "never wider than the flat sheet");
  }
});
