import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePrice } from "../js/works-price.js";

test("a plain price is ready to buy", () => {
  assert.deepEqual(parsePrice("$480"), { status: "available", amount: 480, label: "$480" });
  assert.equal(parsePrice("1,250").label, "$1,250");
  assert.equal(parsePrice(" $95.00 AUD ").amount, 95);
});

test("'from' or 'commission' is made to commission", () => {
  assert.deepEqual(parsePrice("from $1,200"), { status: "commission", amount: 1200, label: "From $1,200" });
  assert.equal(parsePrice("Commission from 800").label, "From $800");
  assert.deepEqual(parsePrice("commission"), { status: "commission", amount: null, label: "Made to commission" });
});

test("sold shows its price only when it says \"sold for\"", () => {
  assert.equal(parsePrice("Sold").status, "sold");
  assert.equal(parsePrice("sold $300").amount, null);
  assert.deepEqual(parsePrice("Sold for $4000$"), { status: "sold", amount: 4000, label: "Sold for $4,000" });
  assert.equal(parsePrice("not for sale").label, "Not for sale");
  assert.equal(parsePrice("archive").status, "archive");
});

test("nothing written, nothing shown", () => {
  assert.equal(parsePrice(""), null);
  assert.equal(parsePrice(undefined), null);
  assert.equal(parsePrice("ask"), null);
});
