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
  const dir = mkdtempSync(path.join(tmpdir(), "cookbook-"));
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
  for (const { dishes, meals } of Object.values(loadContent())) {
    assert.ok(dishes.length > 0);
    assert.ok(meals.length > 0);
  }
});

test("a dish needs only a title, summary, ingredients and method", () => {
  const { dishes } = loadWith("dishes/gochujang-rayu-yakiniku-udon.yaml", () => stew).en;
  const dish = dishes.find((d) => d.title === "Bean stew");
  assert.deepEqual(dish.traits, []);
});

test("a dish can be starred without knowing its ingredients' traits", () => {
  const books = loadWith("dishes/gochujang-rayu-yakiniku-udon.yaml", () => `starred: true\n${stew}`);
  for (const { dishes } of Object.values(books)) {
    const dish = dishes.find((d) => d.title === "Bean stew");
    assert.equal(dish.starred, true);
    assert.deepEqual(dish.traits, []);
  }
});

test("a dish can't be gluten free with an ingredient that isn't", () => {
  assert.throws(
    () => loadWith("dishes/haggis-inari.yaml", (t) => t.replace("traits: [", "traits: [gf, ")),
    /haggis-inari\.yaml: has the trait gf, but canned seasoned inari pockets does not/,
  );
});

test("a dish can't claim a trait for an ingredient nobody has looked up", () => {
  assert.throws(
    () => loadWith("dishes/gochujang-rayu-yakiniku-udon.yaml", () => `traits: [gf]\n${stew}`),
    /"some beans" has no known traits/,
  );
});

test("a plant-based dish has to say so", () => {
  assert.throws(
    () => loadWith("dishes/miso-clapshot.yaml", (t) => t.replace(", vegan]", "]")),
    /every ingredient is vegan/,
  );
});

test("a dish knows its cooking days and the other dishes on them", () => {
  const { dishes } = loadContent().en;
  const clapshot = dishes.find((d) => d.slug === "miso-clapshot");
  assert.deepEqual(clapshot.days.map((day) => day.date), ["2026-12-24", "2026-12-25"]);
  const puree = clapshot.days[0].dishes.find((entry) => entry.dish.slug === "carrot-parsnip-puree");
  assert.equal(puree.cookUrl, "/dishes/carrot-parsnip-puree/cook/#ahead-1");
  assert.deepEqual(puree.tasks, ["puree"]);
});

test("a job ends where another day picks the dish up", () => {
  const sprouts = loadContent().en.dishes.find((d) => d.slug === "umeboshi-shiso-sprouts");
  assert.deepEqual(sprouts.days.map((day) => day.jobs), [
    [{ id: "trim-sprouts", last: "ahead-1" }],
    [{ id: "blanch", last: "ahead-2" }],
    [{ id: "sear", last: "serve-3" }],
  ]);
});

test("a misspelt field is named in the error", () => {
  assert.throws(
    () => loadWith("dishes/miso-clapshot.yaml", (t) => t.replace("summary:", "sumary:")),
    /miso-clapshot\.yaml has a problem:[^]*sumary/,
  );
});

test("a meal labels its dishes without changing them", () => {
  const { dishes, meals } = loadContent().en;
  const [gentle, bold] = meals.find((m) => m.slug === "christmas-2026").menu;
  assert.deepEqual([gentle.label, bold.label], ["Gentle", "Bold"]);
  for (const dish of [...gentle.dishes, ...bold.dishes]) assert.equal(dishes.find((d) => d.slug === dish.slug), dish);
});

test("a dish can be under only one label in a meal", () => {
  assert.throws(
    () => loadWith("meals/christmas-2026.yaml", (t) => t.replace("dishes: [haggis-inari,", "dishes: [miso-clapshot, haggis-inari,")),
    /"miso-clapshot" is on the menu twice/,
  );
});

test("a shopping list has to cover the menu", () => {
  assert.throws(
    () => loadWith("meals/christmas-2026.yaml", (t) => t.replace(", uses: [swede]", "")),
    /Miso clapshot needs "swede"/,
  );
});

test("a task can't point at a step that doesn't exist", () => {
  assert.throws(
    () => loadWith("meals/christmas-2026.yaml", (t) => t.replace("phase: ahead, step: 2", "phase: ahead, step: 20")),
    /points at a step/,
  );
});

test("a misspelt trait on an ingredient is named in the error", () => {
  assert.throws(
    () => loadWith("ingredients.yaml", (t) => t.replace("vegan]", "vegn]")),
    /ingredients\.yaml: [a-z-]+: "vegn" is not in traits\.yaml/,
  );
});
