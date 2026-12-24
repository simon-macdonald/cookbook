import assert from "node:assert/strict";
import { test } from "node:test";
import { amountNeeded } from "../lib/shopping.js";
import { amount } from "../site/assets/js/scale.js";

test("scaled amounts are easy to measure", () => {
  assert.equal(amount(337.5, "ml"), "350 ml");
  assert.equal(amount(681, "g"), "700 g");
  assert.equal(amount(1.8, "kg"), "1.8 kg");
  assert.equal(amount(1000, "ml"), "1 litre");
  assert.equal(amount(1.4, "tbsp"), "1½ tbsp");
  assert.equal(amount(0.4, "tbsp"), "1 tsp");
  assert.equal(amount(1, "cans"), "1 can");
  assert.equal(amount(2, "bunch"), "2 bunches");
});

test("things that can't be split stay whole", () => {
  assert.equal(amount(2.4, undefined, true), "2");
  assert.equal(amount(0.2, undefined, true), "1");
});

test("a shopping line adds up every recipe that needs it", () => {
  const recipes = [
    { ingredients: [{ id: "potatoes", qty: 1.5, unit: "kg" }, { id: "miso", qty: 1, unit: "tbsp" }] },
    { ingredients: [{ id: "potatoes", qty: 500, unit: "g" }, { id: "miso", qty: 2, unit: "tsp" }] },
    { ingredients: [{ id: "potatoes", qty: 1, unit: "small" }, { id: "salt" }] },
  ];
  assert.equal(amountNeeded(["potatoes"], recipes), "2 kg + 1 small");
  assert.equal(amountNeeded(["miso"], recipes), "1 tbsp + 2 tsp");
  assert.equal(amountNeeded(["salt"], recipes), "");
});
