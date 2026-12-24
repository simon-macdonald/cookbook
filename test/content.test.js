import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { loadContent } from "../lib/content.js";

const copies = [];
after(() => copies.forEach((dir) => rmSync(dir, { recursive: true })));

/** Loads a copy of the real content with one file changed. */
function loadWith(file, change) {
  const dir = mkdtempSync(path.join(tmpdir(), "kitchen-book-"));
  copies.push(dir);
  cpSync("content", dir, { recursive: true });
  const target = path.join(dir, file);
  const before = readFileSync(target, "utf8");
  const changed = change(before);
  assert.notEqual(changed, before, "the test should change something");
  writeFileSync(target, changed);
  return loadContent(dir);
}

const stew = `title: Bean stew
summary: Beans, stewed.
ingredients:
  - {text: some beans}
method:
  - {id: cook, name: Cook, steps: [Stew them.]}
`;

test("the real content loads", () => {
  for (const { recipes, occasions } of Object.values(loadContent())) {
    assert.ok(recipes.length > 0);
    assert.ok(occasions.length > 0);
  }
});

test("a recipe needs only a title, summary, ingredients and method", () => {
  const { recipes } = loadWith("recipes/gochujang-rayu-yakiniku-udon.yaml", () => stew).en;
  const recipe = recipes.find((r) => r.title === "Bean stew");
  assert.equal(recipe.diet, undefined);
  assert.equal(recipe.notGlutenFree, false);
});

test("a recipe can't be tagged gluten free with an ingredient that never is", () => {
  assert.throws(
    () => loadWith("recipes/haggis-inari.yaml", (t) => t.replace("diet: [", "diet: [gf, ")),
    /haggis-inari\.yaml: tagged gf, but canned seasoned inari pockets never is/,
  );
});

test("a recipe can't be tagged with an unchecked ingredient", () => {
  assert.throws(
    () => loadWith("recipes/gochujang-rayu-yakiniku-udon.yaml", () => `diet: [gf]\n${stew}`),
    /"some beans" has not been checked/,
  );
});

test("a plant-based recipe has to say so", () => {
  assert.throws(
    () => loadWith("recipes/miso-clapshot.yaml", (t) => t.replace(", vegan]", "]")),
    /every ingredient is vegan/,
  );
});

test("a recipe knows its cooking days and the other dishes on them", () => {
  const { recipes } = loadContent().en;
  const clapshot = recipes.find((r) => r.slug === "miso-clapshot");
  assert.deepEqual(clapshot.days.map((day) => day.date), ["2026-12-24", "2026-12-25"]);
  const puree = clapshot.days[0].dishes.find((dish) => dish.recipe.slug === "carrot-parsnip-puree");
  assert.equal(puree.cookUrl, "/recipes/carrot-parsnip-puree/cook/#ahead-1");
  assert.deepEqual(puree.tasks, ["puree"]);
});

test("a job ends where another day picks the recipe up", () => {
  const sprouts = loadContent().en.recipes.find((r) => r.slug === "umeboshi-shiso-sprouts");
  assert.deepEqual(sprouts.days.map((day) => day.jobs), [
    [{ id: "trim-sprouts", last: "ahead-1" }],
    [{ id: "blanch", last: "ahead-2" }],
    [{ id: "sear", last: "serve-3" }],
  ]);
});

test("a misspelt field is named in the error", () => {
  assert.throws(
    () => loadWith("recipes/miso-clapshot.yaml", (t) => t.replace("summary:", "sumary:")),
    /miso-clapshot\.yaml has a problem:[^]*sumary/,
  );
});

test("a shopping list has to cover the menu", () => {
  assert.throws(
    () => loadWith("occasions/christmas-2026.yaml", (t) => t.replace(", uses: [swede]", "")),
    /Miso clapshot needs "swede"/,
  );
});

test("a task can't point at a step that doesn't exist", () => {
  assert.throws(
    () => loadWith("occasions/christmas-2026.yaml", (t) => t.replace("phase: ahead, step: 2", "phase: ahead, step: 20")),
    /points at a step/,
  );
});
