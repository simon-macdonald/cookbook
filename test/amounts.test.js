import assert from "node:assert/strict";
import { test } from "node:test";
import { loadWords } from "../lib/languages.js";
import { amountNeeded } from "../lib/shopping.js";
import { amount as scaled, withUnit } from "../site/assets/js/phrases.js";

const { en, ja } = loadWords();
const amount = (n, unit, whole) => scaled(n, unit, en.units, whole);
const needed = (ids, recipes) => amountNeeded(ids, recipes).map(({ n, unit }) => withUnit(n, unit, en.units)).join(" + ");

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

test("Japanese puts spoons before the number and counters after it", () => {
  assert.equal(scaled(1.4, "tbsp", ja.units), "大さじ1½");
  assert.equal(scaled(2, "cans", ja.units), "2缶");
  assert.equal(scaled(3, undefined, ja.units), "3個");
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
  assert.equal(needed(["potatoes"], recipes), "2 kg + 1 small");
  assert.equal(needed(["miso"], recipes), "1 tbsp + 2 tsp");
  assert.equal(needed(["salt"], recipes), "");
});
