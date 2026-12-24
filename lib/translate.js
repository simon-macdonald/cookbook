// Swaps the words of a recipe, occasion or shared list for a translation, which sits
// beside the original in the same file. Quantities, timers and ids are never repeated in
// a translation, so they can't disagree. A translation has to be complete and mention the
// same numbers, so one that has fallen behind stops the build.

export function translateSite({ ja, ...site }, lang) {
  return lang === "ja" ? swap("content/site.yaml", site, ja, ["name", "short_name", "description"]) : site;
}

export function translateTags(tags, lang) {
  // Not every language needs a short name.
  return lang === "ja" ? tags.map(({ ja, ...tag }) => ({ ...tag, short: undefined, ...ja })) : tags;
}

export function translateFoodSafety(rules, lang) {
  return rules.map((rule, n) =>
    lang === "ja" ? swap(`content/food-safety.yaml: rule ${n + 1}`, rule, { text: rule.ja }, ["text"]).text : rule.text,
  );
}

/** Ingredients can go without, until a translated recipe or occasion uses them. */
export function translateIngredients(ingredients, lang) {
  if (lang !== "ja") return ingredients;
  return Object.fromEntries(
    Object.entries(ingredients).map(([id, facts]) => [
      id,
      facts.ja ? swap(`content/ingredients.yaml: ${id}`, facts, facts.ja, ["name", "check"]) : undefined,
    ]),
  );
}

export function translateRecipe(slug, recipe, lang) {
  if (lang !== "ja" || !recipe.ja) return recipe;
  const file = `content/recipes/${slug}.yaml`;
  const { title_ja, ja, ...original } = recipe;

  const keys = recipe.ingredients.map((line) => line.key);
  sameIds(`${file}: ja.ingredients`, keys, Object.keys(ja.ingredients), "optional");

  return {
    ...swap(file, original, { ...ja, title: ja.title ?? title_ja }, ["title", "short_title", "summary"]),
    yield: recipe.yield && swap(`${file}: yield`, recipe.yield, ja.yield, ["unit", "note"]),
    ingredients: recipe.ingredients.map(({ ja: name, ...line }) => {
      const words = { ...ja.ingredients[line.key] };
      if (line.text) words.text ??= name;
      return swap(`${file}: ${line.key}`, line, words, ["text", "as", "group", "note", "check"]);
    }),
    method: pair(`${file}: method`, recipe.method, ja.method, (part, words, where) => ({
      ...swap(where, part, words, ["name"]),
      steps: pair(`${where} steps`, part.steps, words.steps, (step, text, at) => swap(at, step, { text }, ["text"])),
    })),
    warnings: pair(`${file}: warnings`, recipe.warnings, ja.warnings, sameNumbers),
    notes: pair(`${file}: notes`, recipe.notes, ja.notes, sameNumbers),
  };
}

export function translateOccasion(slug, occasion, lang) {
  if (lang !== "ja" || !occasion.ja) return occasion;
  const file = `content/occasions/${slug}.yaml`;
  const { ja, ...original } = occasion;

  return {
    ...swap(file, original, ja, ["title", "summary"]),
    menu: pair(`${file}: menu`, occasion.menu, ja.menu, (course, words, where) =>
      swap(where, course, words, ["name", "note"]),
    ),
    checks: byId(`${file}: checks`, occasion.checks, ja.checks, asText),
    shopping: pair(`${file}: shopping`, occasion.shopping, ja.shopping, (section, words, where) => ({
      ...swap(where, section, words, ["section", "note"]),
      items: byId(where, section.items, words.items, (item, own, at) => swap(at, item, own, ["text", "note"])),
    })),
    plan: pair(`${file}: plan`, occasion.plan, ja.plan, (day, words, where) => ({
      ...swap(where, day, words, ["name"]),
      tasks: byId(where, day.tasks, words.tasks, asText),
    })),
    leftovers: occasion.leftovers && {
      ...swap(`${file}: leftovers`, occasion.leftovers, ja.leftovers, ["note"]),
      use_by: pair(`${file}: use_by`, occasion.leftovers.use_by, ja.leftovers?.use_by, (entry, words, where) =>
        swap(where, entry, words, ["what", "when"]),
      ),
      ideas: pair(`${file}: ideas`, occasion.leftovers.ideas, ja.leftovers?.ideas, (idea, words, where) =>
        swap(where, idea, words, ["name", "text"]),
      ),
    },
  };
}

const asText = (entry, text, where) => swap(where, entry, { text }, ["text"]);

/** A copy of `original` with the named fields in the other language. */
function swap(where, original, words = {}, fields) {
  const result = { ...original };
  for (const field of fields) {
    if (Boolean(original[field]) !== Boolean(words[field])) {
      throw new Error(`${where}: "${field}" is ${words[field] ? "only in" : "missing from"} the Japanese`);
    }
    if (original[field]) result[field] = sameNumbers(original[field], words[field], where);
  }
  return result;
}

/** Translates two lists that are in the same order. */
function pair(where, originals, translations = [], each) {
  if (originals.length !== translations.length) {
    throw new Error(`${where}: there are ${originals.length} in English but ${translations.length} in Japanese`);
  }
  return originals.map((original, n) => each(original, translations[n], `${where} ${n + 1}`));
}

/** Translates a list whose translations are named by id. */
function byId(where, originals, translations = {}, each) {
  sameIds(where, originals.map((entry) => entry.id), Object.keys(translations));
  return originals.map((entry) => each(entry, translations[entry.id], `${where} ${entry.id}`));
}

function sameIds(where, ids, translated, optional) {
  const unknown = translated.find((id) => !ids.includes(id));
  if (unknown) throw new Error(`${where}: there is no "${unknown}" to translate`);
  const missing = !optional && ids.find((id) => !translated.includes(id));
  if (missing) throw new Error(`${where}: "${missing}" is missing from the Japanese`);
}

/** Every figure and every {amount} in the original has to be in the translation. */
function sameNumbers(original, translation, where) {
  const left = figures(translation);
  for (const figure of figures(original)) {
    const at = left.indexOf(figure);
    if (at < 0) throw new Error(`${where}: "${figure}" is missing from the Japanese "${translation}"`);
    left.splice(at, 1);
  }
  const extra = left.find((figure) => figure.startsWith("{"));
  if (extra) throw new Error(`${where}: "${extra}" is only in the Japanese`);
  return translation;
}

function figures(text) {
  return text.match(/\{[^}]*\}|\d+(?:\.\d+)?|[¼½¾]/g) ?? [];
}
