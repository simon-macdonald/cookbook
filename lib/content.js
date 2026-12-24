// Reads content/ and returns one plain object for each language, which the templates print.
// Everything the pages need is worked out here, so templates hold no logic.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { load } from "js-yaml";
import { LANGUAGES, home } from "./languages.js";
import { checkDiet, checkOccasion } from "./rules.js";
import * as schema from "./schema.js";
import { amountNeeded } from "./shopping.js";
import { defaultBackground } from "./tartan.js";
import * as translate from "./translate.js";

/** The whole book in every language: { en: { site, recipes, occasions... }, ja: ... } */
export function loadContent(dir = "content") {
  const files = readFiles(dir);
  return Object.fromEntries(LANGUAGES.map((lang) => [lang, prepareBook(files, lang)]));
}

/** Everything in content/ as written, once it has passed its checks. */
function readFiles(dir) {
  const read = (file, shape) => parse(path.join(dir, file), shape);
  const tags = read("tags.yaml", schema.tags);
  const ingredients = read("ingredients.yaml", schema.ingredients);

  const recipes = slugsIn(path.join(dir, "recipes"))
    .map((slug) => {
      const data = read(`recipes/${slug}.yaml`, schema.recipe);
      checkDiet(slug, data, ingredients, tags);
      const picture = existsSync(path.join(dir, `recipes/${slug}.svg`));
      return { ...data, slug, picture, ingredients: withKeys(data.ingredients) };
    })
    .sort((a, b) => a.title.localeCompare(b.title));

  const occasions = slugsIn(path.join(dir, "occasions"))
    .map((slug) => {
      const data = read(`occasions/${slug}.yaml`, schema.occasion);
      checkOccasion(slug, data, recipes, ingredients);
      return { ...data, slug };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    site: read("site.yaml", schema.site),
    foodSafety: read("food-safety.yaml", schema.foodSafety),
    tags,
    ingredients,
    recipes,
    occasions,
  };
}

function prepareBook(files, lang) {
  const tags = translate.translateTags(files.tags, lang);
  const translated = translate.translateIngredients(files.ingredients, lang);
  // Something nobody has translated is shown in English throughout.
  const wordsFor = (data) => {
    const textLang = data.ja ? lang : LANGUAGES[0];
    return { lang, textLang, ingredients: textLang === lang ? translated : files.ingredients };
  };

  const recipes = files.recipes.map((data) =>
    prepareRecipe(translate.translateRecipe(data.slug, data, lang), tags, wordsFor(data)),
  );
  const occasions = files.occasions.map((data) =>
    prepareOccasion(translate.translateOccasion(data.slug, data, lang), recipes, wordsFor(data)),
  );

  for (const recipe of recipes) {
    recipe.occasions = occasions
      .filter((o) => o.recipes.includes(recipe))
      .map(({ title, url }) => ({ title, url }));
    recipe.days = occasions.flatMap((o) => o.days).flatMap((day) => {
      const dish = day.dishes.find((d) => d.recipe === recipe);
      return dish ? { ...day, jobs: dish.jobs } : [];
    });
  }

  return {
    site: translate.translateSite(files.site, lang),
    foodSafety: translate.translateFoodSafety(files.foodSafety, lang),
    tags,
    recipes,
    occasions,
  };
}

/**
 * Names each line for its tick and its translation. The same ingredient can appear
 * twice, and each needs its own.
 */
function withKeys(lines) {
  const seen = new Map();
  return lines.map((line) => {
    const name = line.id ?? line.text.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return { ...line, key: count > 1 ? `${name}-${count}` : name };
  });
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

function prepareRecipe(data, tags, { lang, textLang, ingredients }) {
  const { slug } = data;
  const lines = data.ingredients.map((line) => {
    const facts = line.id ? factsAbout(line.id, ingredients) : {};
    return {
      ...line,
      name: line.as ?? line.text ?? facts.name,
      check: line.check ?? facts.check,
      whole: facts.whole,
      notBought: facts.not_bought,
    };
  });

  return {
    ...data,
    lang,
    textLang,
    url: `${home(lang)}recipes/${slug}/`,
    picture: data.picture ? `/pictures/${slug}.svg` : "/assets/images/any-dish.svg",
    background: data.background ?? defaultBackground(slug),
    ingredients: lines,
    dietTags: tags.filter((tag) => data.diet?.includes(tag.id)),
    notGlutenFree: Boolean(data.diet) && !data.diet.includes("gf"),
  };
}

function factsAbout(id, ingredients) {
  if (!ingredients[id]) throw new Error(`content/ingredients.yaml: "${id}" needs a Japanese name`);
  return ingredients[id];
}

function prepareOccasion(data, allRecipes, { lang, textLang, ingredients }) {
  const { slug } = data;
  const url = `${home(lang)}occasions/${slug}/`;
  const bySlug = new Map(allRecipes.map((r) => [r.slug, r]));
  const menu = data.menu.map((course) => ({ ...course, recipes: course.recipes.map((s) => bySlug.get(s)) }));
  const recipes = menu.flatMap((course) => course.recipes);

  const shopping = data.shopping.map((section) => ({
    ...section,
    items: section.items.map((item) => ({
      ...item,
      needed: amountNeeded(item.uses, recipes),
      checks: item.uses.map((id) => factsAbout(id, ingredients).check).filter(Boolean),
    })),
  }));

  const plan = data.plan.map((day) => ({
    ...day,
    tasks: day.tasks.map((task) => ({ ...task, action: taskAction(task, url, bySlug) })),
  }));

  const dates = plan.map((day) => day.date);
  const days = cookingDays(plan, { slug, title: data.title, url, dates }, bySlug);
  return { ...data, lang, textLang, url, menu, recipes, shopping, plan, dates, days };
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

/** Where a task's link goes. Its label is the word of that kind in site/words/. */
function taskAction(task, occasionUrl, bySlug) {
  if (task.link) return { kind: "open", url: `${occasionUrl}${task.link}/` };
  if (!task.recipe) return undefined;
  const recipe = bySlug.get(task.recipe);
  if (!task.phase) return { kind: "recipe", url: recipe.url };
  return { kind: "cook", url: cookUrl(recipe, task), cook: recipe.slug };
}
