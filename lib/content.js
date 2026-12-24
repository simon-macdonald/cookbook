// Reads content/ and returns one plain object that the templates print.
// Everything the pages need is worked out here, so templates hold no logic.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { load } from "js-yaml";
import { checkDiet, checkOccasion } from "./rules.js";
import * as schema from "./schema.js";
import { amountNeeded } from "./shopping.js";
import { defaultBackground } from "./tartan.js";

export function loadContent(dir = "content") {
  const read = (file, shape) => parse(path.join(dir, file), shape);

  const site = read("site.yaml", schema.site);
  const tags = read("tags.yaml", schema.tags);
  const foodSafety = read("food-safety.yaml", schema.foodSafety);
  const ingredients = read("ingredients.yaml", schema.ingredients);

  const recipes = slugsIn(path.join(dir, "recipes"))
    .map((slug) => {
      const data = read(`recipes/${slug}.yaml`, schema.recipe);
      checkDiet(slug, data, ingredients, tags);
      const picture = existsSync(path.join(dir, `recipes/${slug}.svg`));
      return prepareRecipe(slug, data, ingredients, tags, picture);
    })
    .sort((a, b) => a.title.localeCompare(b.title));

  const occasions = slugsIn(path.join(dir, "occasions"))
    .map((slug) => {
      const data = read(`occasions/${slug}.yaml`, schema.occasion);
      checkOccasion(slug, data, recipes, ingredients);
      return prepareOccasion(slug, data, recipes, ingredients);
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const recipe of recipes) {
    recipe.occasions = occasions
      .filter((o) => o.recipes.includes(recipe))
      .map(({ title, url }) => ({ title, url }));
    recipe.days = occasions.flatMap((o) => o.days).flatMap((day) => {
      const dish = day.dishes.find((d) => d.recipe === recipe);
      return dish ? { ...day, jobs: dish.jobs } : [];
    });
  }

  return { site, tags, foodSafety, recipes, occasions };
}

function parse(file, shape) {
  const result = shape.safeParse(load(readFileSync(file, "utf8"), { filename: file }));
  if (result.success) return result.data;
  const problems = result.error.issues.map((i) => `  ${i.path.join(".") || "(top level)"}: ${i.message}`);
  throw new Error(`${file} has a problem:\n${problems.join("\n")}`);
}

function slugsIn(dir) {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".yaml"))
    .map((file) => path.basename(file, ".yaml"));
}

function prepareRecipe(slug, data, ingredients, tags, picture) {
  const seen = new Map();
  const lines = data.ingredients.map((line) => {
    const facts = ingredients[line.id] ?? {};
    // The same ingredient can appear twice, and each tick needs its own id.
    const key = line.id ?? line.text.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return {
      ...line,
      name: line.as ?? line.text ?? facts.name,
      check: line.check ?? facts.check,
      whole: facts.whole,
      notBought: facts.not_bought,
      tickId: count > 1 ? `${key}-${count}` : key,
    };
  });

  return {
    ...data,
    slug,
    url: `/recipes/${slug}/`,
    picture: picture ? `/pictures/${slug}.svg` : "/assets/images/any-dish.svg",
    background: data.background ?? defaultBackground(slug),
    ingredients: lines,
    dietTags: tags.filter((tag) => data.diet?.includes(tag.id)),
    notGlutenFree: Boolean(data.diet) && !data.diet.includes("gf"),
  };
}

function prepareOccasion(slug, data, allRecipes, ingredients) {
  const url = `/occasions/${slug}/`;
  const bySlug = new Map(allRecipes.map((r) => [r.slug, r]));
  const menu = data.menu.map((course) => ({ ...course, recipes: course.recipes.map((s) => bySlug.get(s)) }));
  const recipes = menu.flatMap((course) => course.recipes);

  const shopping = data.shopping.map((section) => ({
    ...section,
    items: section.items.map((item) => ({
      ...item,
      needed: amountNeeded(item.uses, recipes),
      checks: item.uses.map((id) => ingredients[id].check).filter(Boolean),
    })),
  }));

  const plan = data.plan.map((day) => ({
    ...day,
    tasks: day.tasks.map((task) => ({ ...task, action: taskAction(task, url, bySlug) })),
  }));

  const dates = plan.map((day) => day.date);
  const days = cookingDays(plan, { slug, title: data.title, url, dates }, bySlug);
  return { ...data, slug, url, menu, recipes, shopping, plan, dates, days };
}

/** Each day of a plan with its dishes in order, for the bar on recipe pages. */
function cookingDays(plan, occasion, bySlug) {
  const ends = occasion.dates.at(-1);
  return plan.map((day) => {
    const cooking = day.tasks.filter((task) => task.recipe);
    const dishes = [...new Set(cooking.map((task) => task.recipe))].map((id) => {
      const recipe = bySlug.get(id);
      const tasks = cooking.filter((task) => task.recipe === id);
      const start = tasks.find((task) => task.phase) ?? { phase: recipe.method[0].id, step: 1 };
      return {
        recipe,
        name: recipe.short_title ?? recipe.title,
        cookUrl: cookUrl(recipe, start),
        tasks: tasks.map((task) => task.id),
        jobs: jobsFor(recipe, day, plan),
      };
    });
    return { occasion, date: day.date, ends, dishes };
  });
}

/**
 * The jobs one day has for a recipe, each with the step it ends on. When another day
 * picks up later in the same part, the job ends just before that.
 */
function jobsFor(recipe, day, plan) {
  const all = plan.flatMap((d) => d.tasks).filter((task) => task.recipe === recipe.slug && task.phase);
  return day.tasks
    .filter((task) => all.includes(task))
    .map(({ id, phase, step = 1 }) => {
      const later = all.filter((task) => task.phase === phase && (task.step ?? 1) > step).map((task) => task.step);
      const end = recipe.method.find((part) => part.id === phase).steps.length;
      return { id, last: `${phase}-${Math.min(end, ...later.map((n) => n - 1))}` };
    });
}

function cookUrl(recipe, { phase, step }) {
  return `${recipe.url}cook/#${phase}-${step}`;
}

function taskAction(task, occasionUrl, bySlug) {
  if (task.link) return { label: "Open", url: `${occasionUrl}${task.link}/` };
  if (!task.recipe) return undefined;
  const recipe = bySlug.get(task.recipe);
  if (!task.phase) return { label: "Recipe", url: recipe.url };
  return { label: "Cook", url: cookUrl(recipe, task), cook: recipe.slug };
}
