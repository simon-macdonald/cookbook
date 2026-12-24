import assert from "node:assert/strict";
import { test } from "node:test";
import { loadContent } from "../lib/content.js";
import { inLanguage } from "../lib/languages.js";
import { translateRecipe } from "../lib/translate.js";

const soup = {
  title: "Soup",
  summary: "Hot.",
  ingredients: [{ id: "salt", key: "salt" }],
  method: [{ id: "cook", name: "Cook", steps: [{ text: "Boil {2 tbsp} oil for 5 minutes.", timer: [5] }] }],
  warnings: [],
  notes: [],
};
const ja = {
  title: "スープ",
  summary: "熱々。",
  ingredients: {},
  method: [{ name: "作る", steps: ["油{2 tbsp}を5分熱します。"] }],
  warnings: [],
  notes: [],
};
const translated = (changes) => translateRecipe("soup", { ...soup, ja: { ...ja, ...changes } }, "ja");
const withStep = (step) => translated({ method: [{ name: "作る", steps: [step] }] });

test("a page has the same address in each language, apart from the folder", () => {
  assert.equal(inLanguage("/", "ja"), "/ja/");
  assert.equal(inLanguage("/recipes/miso-clapshot/", "ja"), "/ja/recipes/miso-clapshot/");
  assert.equal(inLanguage("/ja/recipes/miso-clapshot/", "en"), "/recipes/miso-clapshot/");
  assert.equal(inLanguage("/ja/", "en"), "/");
  assert.equal(inLanguage("/404.html", "ja"), "/ja/");
});

test("a translation changes the words and keeps everything else", () => {
  const [part] = translated().method;
  assert.equal(part.id, "cook");
  assert.deepEqual(part.steps, [{ text: "油{2 tbsp}を5分熱します。", timer: [5] }]);
});

test("a translation that has fallen behind stops the build", () => {
  assert.throws(() => withStep("油{2 tbsp}を8分熱します。"), /method 1 steps 1: "5" is missing from the Japanese/);
  assert.throws(() => withStep("油{3 tbsp}を5分熱します。"), /"\{2 tbsp\}" is missing/);
  assert.throws(() => translated({ method: [] }), /there are 1 in English but 0 in Japanese/);
  assert.throws(() => translated({ ingredients: { pepper: { note: "少々" } } }), /there is no "pepper"/);
  assert.throws(() => translated({ short_title: "汁" }), /"short_title" is only in the Japanese/);
});

test("a recipe with no translation is shown in English", () => {
  assert.equal(translateRecipe("soup", soup, "ja").title, "Soup");
});

test("ticks have the same names in both languages, so they carry over", () => {
  const books = loadContent();
  const names = (book) => [
    book.recipes.map((r) => r.ingredients.map((line) => line.key)),
    book.occasions.map((o) => [
      o.checks.map((c) => c.id),
      o.shopping.map((s) => s.items.map((i) => i.id)),
      o.plan.map((d) => d.tasks.map((t) => t.id)),
    ]),
  ];
  assert.deepEqual(names(books.ja), names(books.en));
});
