import { test } from "node:test";
import assert from "node:assert/strict";
import { priceBreakdown } from "../js/pricing.js";
import { PRICING, CLAYS, GLAZES } from "../js/config.js";

const stats = { areaCm2: 2748, glazeAreaCm2: 930 };
const porcelain = CLAYS.find((c) => c.id === "porcelain");
const terracotta = CLAYS.find((c) => c.id === "terracotta");
const green = GLAZES.find((g) => g.id === "green");
const cobalt = GLAZES.find((g) => g.id === "cobalt");

test("price follows cost / (1 - margin) plus payment fees", () => {
  const pb = priceBreakdown(stats, porcelain, green, PRICING);
  const expected = (pb.cost / (1 - PRICING.margin)) * (1 + PRICING.paymentFeeRate);
  assert.ok(Math.abs(pb.priceExGst - expected) < 1e-6);
  assert.equal(pb.gst, 0);
});

test("clay mass matches the plan example (2,748 cm2 at 4 mm -> about 2.1 kg)", () => {
  const pb = priceBreakdown(stats, porcelain, green, PRICING);
  assert.ok(Math.abs(pb.massKg - 2.09) < 0.02);
});

test("terracotta only changes the clay line, at three quarters", () => {
  const a = priceBreakdown(stats, porcelain, green, PRICING);
  const b = priceBreakdown(stats, terracotta, green, PRICING);
  const clay = (pb) => pb.lines.find((l) => l.label === "Clay").amount;
  assert.ok(Math.abs(clay(b) / clay(a) - 0.75) < 1e-9);
  assert.ok(b.priceExGst < a.priceExGst);
});

test("firing is shared by 10 pendants and cobalt adds its share", () => {
  const a = priceBreakdown(stats, porcelain, green, PRICING);
  assert.equal(a.lines.find((l) => l.label === "Bisque and glaze firing").amount, 80);
  const b = priceBreakdown(stats, porcelain, cobalt, PRICING);
  assert.equal(b.lines.find((l) => /surcharge/.test(l.label)).amount, 20);
});

test("GST is added only when registered", () => {
  const pb = priceBreakdown(stats, porcelain, green, { ...PRICING, gstRegistered: true });
  assert.ok(Math.abs(pb.gst - pb.priceExGst * 0.1) < 1e-9);
});

test("reversed glazing adds the fixed extra to the price", async () => {
  const { priceBreakdown } = await import("../js/pricing.js");
  const { CLAYS, GLAZES, PRICING } = await import("../js/config.js");
  const stats = { areaCm2: 5000, glazeAreaCm2: 2000 };
  const std = priceBreakdown({ ...stats, glazeOn: "roofs" }, CLAYS[0], GLAZES[1], PRICING);
  const rev = priceBreakdown({ ...stats, glazeOn: "walls" }, CLAYS[0], GLAZES[1], PRICING);
  assert.equal(std.extras, 0);
  assert.ok(Math.abs(rev.total - std.total - PRICING.reverseGlazeExtra) < 1e-9);
});

test("electrics add a flat amount on top, only when ticked", () => {
  const a = priceBreakdown(stats, porcelain, green, PRICING);
  const b = priceBreakdown(stats, porcelain, green, PRICING, {}, { electrics: true });
  assert.equal(a.electrics, 0);
  assert.equal(b.electrics, PRICING.electrics.price);
  assert.ok(Math.abs(b.total - a.total - 150) < 1e-9);
  assert.ok(!a.lines.some((l) => /bulb|cord|wiring/i.test(l.label)), "shade price holds no electrics");
});

test("pendant margin is 1.2 times the 25% price", () => {
  const old = priceBreakdown(stats, porcelain, green, { ...PRICING, margin: 0.25 });
  const now = priceBreakdown(stats, porcelain, green, PRICING);
  assert.ok(Math.abs(now.priceExGst / old.priceExGst - 1.2) < 1e-9);
});

test("pendant uplift raises only clay, glaze, printing and glazing", async () => {
  const { PENDANT_COST_UPLIFT } = await import("../js/config.js");
  const a = priceBreakdown(stats, porcelain, green, PRICING);
  const b = priceBreakdown(stats, porcelain, green, PRICING, {}, { uplift: PENDANT_COST_UPLIFT });
  for (const l of b.lines) {
    const o = a.lines.find((x) => x.label === l.label);
    if (/^(Clay|Glaze materials|Printing|Glazing)/.test(l.label)) assert.ok(Math.abs(l.amount / o.amount - PENDANT_COST_UPLIFT.clay) < 1e-9, l.label);
    else if (!/allowance|Overhead/.test(l.label)) assert.equal(l.amount, o.amount, l.label);
  }
  const r = b.total / a.total;
  assert.ok(r > 1.07 && r < 1.12, `rise ${r}`);
});
