import { test } from "node:test";
import assert from "node:assert/strict";
import { babelPrice } from "../js/babel-pricing.js";
import { BABEL_PRICING, BABEL_GLAZES, BABEL_LIGHTS, BABEL_LIMITS } from "../js/babel-config.js";

const glaze = (id) => BABEL_GLAZES.find((g) => g.id === id);
const none = BABEL_LIGHTS.find((l) => l.id === "none");
const price = (frequency, diameterMm = 370, g = "green", light = none, heightMm = 1100) =>
  babelPrice({ frequency, diameterMm, heightMm, glaze: glaze(g), light }, BABEL_PRICING).exGst;

test("matches the commission quote at 37 cm across, 110 cm tall", () => {
  assert.equal(price(8), 4000);
  assert.equal(price(10), 4515);
  assert.equal(price(13), 5265);
});

test("blue cobalt adds $200 at full size", () => {
  assert.equal(price(8, 370, "blue") - price(8), 200);
});

test("price rises with frequency over the whole range", () => {
  for (let f = BABEL_LIMITS.frequency.min; f < BABEL_LIMITS.frequency.max; f++) {
    assert.ok(price(f + 1) >= price(f), `f${f + 1} >= f${f}`);
  }
});

test("smaller towers cost less, but not nothing", () => {
  assert.ok(price(8, 200) < price(8, 300));
  assert.ok(price(8, 300) < price(8, 370));
  assert.ok(price(5, 200) > 1000);
});

test("taller costs more", () => {
  assert.ok(price(8, 370, "green", none, 600) < price(8, 370, "green", none, 1100));
  assert.ok(price(8, 370, "green", none, 1200) > price(8));
});

test("the light is added at its price", () => {
  const led = BABEL_LIGHTS.find((l) => l.id === "round-led");
  assert.equal(price(8, 370, "green", led) - price(8), led.amount);
});
