import { test } from "node:test";
import assert from "node:assert/strict";
import { babelPrice, babelQuote, roundPrice } from "../js/babel-pricing.js";
import { BABEL_PRICING, BABEL_GLAZES, BABEL_LIGHTS, BABEL_LIMITS } from "../js/babel-config.js";

const glaze = (id) => BABEL_GLAZES.find((g) => g.id === id);
const none = BABEL_LIGHTS.find((l) => l.id === "none");
const price = (frequency, diameterMm = 370, g = "green", light = none, heightMm = 1100) =>
  babelPrice({ frequency, diameterMm, heightMm, glaze: glaze(g), light }, BABEL_PRICING).exGst;

const quote = (frequency) =>
  babelQuote({ frequency, diameterMm: 370, heightMm: 1100, glaze: glaze("green"), light: none }, BABEL_PRICING).exGst;
const led = BABEL_LIGHTS.find((l) => l.id === "round-led");
const shown = (frequency, heightMm, g = "green") =>
  roundPrice(babelPrice({ frequency, diameterMm: 370, heightMm, glaze: glaze(g), light: led }, BABEL_PRICING).total);

test("the build-up matches the commission quote at 37 cm across, 110 cm tall", () => {
  assert.equal(quote(8), 4000);
  assert.equal(quote(10), 4515);
  assert.equal(quote(13), 5265);
});

test("studio prices (20% off the tower, Dec 22): $1,225 smallest standard tower, $3,065 largest, with the light", () => {
  assert.equal(shown(5, 600), 1225);
  assert.equal(shown(11, 1200), 3065);
  assert.ok(shown(8, 900) > 1225 && shown(8, 900) < 3065);
});

test("frequency runs from 5 to 11", () => {
  assert.equal(BABEL_LIMITS.frequency.min, 5);
  assert.equal(BABEL_LIMITS.frequency.max, 11);
});

test("breakdown lines add up to the total", () => {
  const p = babelPrice({ frequency: 9, diameterMm: 300, heightMm: 800, glaze: glaze("blue"), light: led }, BABEL_PRICING);
  assert.ok(Math.abs(p.lines.reduce((t, l) => t + l.amount, 0) - p.exGst) < 1e-6);
});

test("blue cobalt adds $200 at full size", () => {
  assert.ok(Math.abs(price(8, 370, "blue") - price(8) - 200) < 1e-6);
});

test("price rises with frequency over the whole range", () => {
  for (let f = BABEL_LIMITS.frequency.min; f < BABEL_LIMITS.frequency.max; f++) {
    assert.ok(price(f + 1) >= price(f), `f${f + 1} >= f${f}`);
  }
});

test("smaller towers cost less, but not nothing", () => {
  assert.ok(price(8, 200) < price(8, 300));
  assert.ok(price(8, 300) < price(8, 370));
  assert.ok(price(5, 200) > 500);
});

test("taller costs more", () => {
  assert.ok(price(8, 370, "green", none, 600) < price(8, 370, "green", none, 1100));
  assert.ok(price(8, 370, "green", none, 1200) > price(8));
  assert.ok(price(11, 370, "green", none, 1200) > price(11, 370, "green", none, 1100));
});

test("the light is added at its price", () => {
  const led = BABEL_LIGHTS.find((l) => l.id === "round-led");
  assert.equal(price(8, 370, "green", led) - price(8), led.amount);
});
