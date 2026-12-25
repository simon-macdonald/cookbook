// Reads content/ and returns one plain object for each language, which the templates print.
// Everything the pages need is worked out here, so templates hold no logic.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { load } from "js-yaml";
import { LANGUAGES, home } from "./languages.js";
import { checkIngredients, checkMeal, checkTraits } from "./rules.js";
import * as schema from "./schema.js";
import { amountNeeded } from "./shopping.js";
import { defaultBackground } from "./tartan.js";
import * as translate from "./translate.js";

/** The whole book in every language: { en: { site, dishes, meals... }, ja: ... } */
export function loadContent(dir = "content") {
  const files = readFiles(dir);
  return Object.fromEntries(LANGUAGES.map((lang) => [lang, prepareBook(files, lang)]));
}

/** Everything in content/ as written, once it has passed its checks. */
function readFiles(dir) {
  const read = (file, shape) => parse(path.join(dir, file), shape);
  const traits = read("traits.yaml", schema.traits);
  const ingredients = read("ingredients.yaml", schema.ingredients);
  checkIngredients(ingredients, traits);

  const dishes = slugsIn(path.join(dir, "dishes"))
    .map((slug) => {
      const data = read(`dishes/${slug}.yaml`, schema.dish);
      checkTraits(slug, data, ingredients, traits);
      const picture = existsSync(path.join(dir, `dishes/${slug}.svg`));
      return { ...data, slug, picture, ingredients: withKeys(data.ingredients) };
    })
    .sort((a, b) => a.title.localeCompare(b.title));

  const meals = slugsIn(path.join(dir, "meals"))
    .map((slug) => {
      const data = read(`meals/${slug}.yaml`, schema.meal);
      checkMeal(slug, data, dishes, ingredients);
      return { ...data, slug };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    site: read("site.yaml", schema.site),
    foodSafety: read("food-safety.yaml", schema.foodSafety),
    traits,
    ingredients,
    dishes,
    meals,
  };
}

function prepareBook(files, lang) {
  const traits = translate.translateTraits(files.traits, lang);
  const translated = translate.translateIngredients(files.ingredients, lang);
  // Something nobody has translated is shown in English throughout.
  const wordsFor = (data) => {
    const textLang = data.ja ? lang : LANGUAGES[0];
    return { lang, textLang, ingredients: textLang === lang ? translated : files.ingredients };
  };

  const dishes = files.dishes.map((data) =>
    prepareDish(translate.translateDish(data.slug, data, lang), traits, wordsFor(data)),
  );
  const meals = files.meals.map((data) =>
    prepareMeal(translate.translateMeal(data.slug, data, lang), dishes, wordsFor(data)),
  );

  for (const dish of dishes) {
    dish.meals = meals
      .filter((m) => m.dishes.includes(dish))
      .map(({ title, url }) => ({ title, url }));
    dish.days = meals.flatMap((m) => m.days).flatMap((day) => {
      const entry = day.dishes.find((e) => e.dish === dish);
      return entry ? { ...day, jobs: entry.jobs } : [];
    });
  }

  return {
    site: translate.translateSite(files.site, lang),
    foodSafety: translate.translateFoodSafety(files.foodSafety, lang),
    traits,
    dishes,
    meals,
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

function prepareDish(data, traits, { lang, textLang, ingredients }) {
  const { slug } = data;
  const lines = data.ingredients.map((line) => {
    const facts = line.id ? factsAbout(line.id, ingredients) : {};
    return {
      ...line,
      name: line.as ?? line.text ?? facts.name,
      buying: facts.buying,
      whole: facts.whole,
      notBought: facts.not_bought,
    };
  });

  return {
    ...data,
    lang,
    textLang,
    url: `${home(lang)}dishes/${slug}/`,
    picture: data.picture ? `/pictures/${slug}.svg` : "/assets/images/any-dish.svg",
    background: data.background ?? defaultBackground(slug),
    ingredients: lines,
    traits: traits.filter((trait) => data.traits.includes(trait.id)),
  };
}

function factsAbout(id, ingredients) {
  if (!ingredients[id]) throw new Error(`content/ingredients.yaml: "${id}" needs a Japanese name`);
  return ingredients[id];
}

function prepareMeal(data, allDishes, { lang, textLang, ingredients }) {
  const { slug } = data;
  const url = `${home(lang)}meals/${slug}/`;
  const bySlug = new Map(allDishes.map((d) => [d.slug, d]));
  const menu = data.menu.map((group) => ({ ...group, dishes: group.dishes.map((s) => bySlug.get(s)) }));
  const dishes = menu.flatMap((group) => group.dishes);

  const shopping = data.shopping.map((section) => ({
    ...section,
    items: section.items.map((item) => ({
      ...item,
      needed: amountNeeded(item.uses, dishes),
      buying: item.uses.map((id) => factsAbout(id, ingredients).buying).filter(Boolean),
    })),
  }));

  const plan = data.plan.map((day) => ({
    ...day,
    tasks: day.tasks.map((task) => ({ ...task, action: taskAction(task, url, bySlug) })),
  }));

  const dates = plan.map((day) => day.date);
  const days = cookingDays(plan, { slug, title: data.title, url, dates }, bySlug);
  return { ...data, lang, textLang, url, menu, dishes, shopping, plan, dates, days };
}

/** Each day of a plan with its dishes in order, for the bar on dish pages. */
function cookingDays(plan, meal, bySlug) {
  const ends = meal.dates.at(-1);
  return plan.map((day) => {
    const cooking = day.tasks.filter((task) => task.dish);
    const dishes = [...new Set(cooking.map((task) => task.dish))].map((id) => {
      const dish = bySlug.get(id);
      const tasks = cooking.filter((task) => task.dish === id);
      const start = tasks.find((task) => task.phase) ?? { phase: dish.method[0].id, step: 1 };
      return {
        dish,
        name: dish.short_title ?? dish.title,
        cookUrl: cookUrl(dish, start),
        tasks: tasks.map((task) => task.id),
        jobs: jobsFor(dish, day, plan),
      };
    });
    return { meal, date: day.date, ends, dishes };
  });
}

/**
 * The jobs one day has for a dish, each with the step it ends on. When another day
 * picks up later in the same part, the job ends just before that.
 */
function jobsFor(dish, day, plan) {
  const all = plan.flatMap((d) => d.tasks).filter((task) => task.dish === dish.slug && task.phase);
  return day.tasks
    .filter((task) => all.includes(task))
    .map(({ id, phase, step = 1 }) => {
      const later = all.filter((task) => task.phase === phase && (task.step ?? 1) > step).map((task) => task.step);
      const end = dish.method.find((part) => part.id === phase).steps.length;
      return { id, last: `${phase}-${Math.min(end, ...later.map((n) => n - 1))}` };
    });
}

function cookUrl(dish, { phase, step }) {
  return `${dish.url}cook/#${phase}-${step}`;
}

/** Where a task's link goes. Its label is the word of that kind in site/words/. */
function taskAction(task, mealUrl, bySlug) {
  if (task.link) return { kind: "open", url: `${mealUrl}${task.link}/` };
  if (!task.dish) return undefined;
  const dish = bySlug.get(task.dish);
  if (!task.phase) return { kind: "dish", url: dish.url };
  return { kind: "cook", url: cookUrl(dish, task), cook: dish.slug };
}
