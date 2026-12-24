// Checks that go beyond the shape of a file. A failed check stops the build.

/** Tags that promise something about every ingredient. */
const PROMISES = ["gf", "df", "vegetarian", "vegan"];

export function checkDiet(slug, recipe, ingredients, tags) {
  const fail = failFor(`content/recipes/${slug}.yaml`);
  const diet = recipe.diet ?? [];

  const known = tags.map((tag) => tag.id);
  for (const id of diet) if (!known.includes(id)) fail(`"${id}" is not in tags.yaml`);

  const promised = PROMISES.filter((tag) => diet.includes(tag));
  for (const line of recipe.ingredients) {
    if (line.text) {
      if (promised.length) {
        fail(`"${line.text}" has not been checked. Add it to ingredients.yaml before tagging this ${promised.join(", ")}`);
      }
      continue;
    }
    const facts = ingredients[line.id];
    if (!facts) fail(`"${line.id}" is not in ingredients.yaml`);
    const broken = promised.find((tag) => facts[tag] === "never");
    if (broken) fail(`tagged ${broken}, but ${facts.name} never is`);
  }

  // Plant-based recipes are easy to forget to tag, so ask for it.
  if (recipe.diet && recipe.ingredients.every((line) => line.id)) {
    for (const tag of ["vegetarian", "vegan"]) {
      const fits = recipe.ingredients.every((line) => ingredients[line.id][tag] !== "never");
      if (fits && !diet.includes(tag)) fail(`every ingredient is ${tag}, so add ${tag} to diet`);
    }
  }
}

export function checkOccasion(slug, occasion, recipes, ingredients) {
  const fail = failFor(`content/occasions/${slug}.yaml`);
  const find = (id) => recipes.find((r) => r.slug === id) ?? fail(`there is no recipe called "${id}"`);
  const items = occasion.shopping.flatMap((section) => section.items);
  const tasks = occasion.plan.flatMap((day) => day.tasks);

  const listed = new Set(items.flatMap((item) => item.uses));
  for (const id of listed) if (!ingredients[id]) fail(`"${id}" is not in ingredients.yaml`);

  for (const recipe of occasion.menu.flatMap((course) => course.recipes).map(find)) {
    for (const line of recipe.ingredients) {
      if (line.id && !ingredients[line.id].not_bought && !listed.has(line.id)) {
        fail(`${recipe.title} needs "${line.id}", which is not on the shopping list`);
      }
    }
  }

  for (const task of tasks) {
    if (!task.recipe) {
      if (task.phase) fail(`task "${task.id}" has a phase but no recipe`);
      continue;
    }
    const recipe = find(task.recipe);
    if (!task.phase) continue;
    const phase = recipe.method.find((m) => m.id === task.phase);
    if (!phase?.steps[task.step - 1]) fail(`task "${task.id}" points at a step ${recipe.title} does not have`);
  }

  // Ids are how a browser remembers ticks, so each must be unique in its list.
  for (const list of [items, tasks, occasion.checks]) {
    const ids = list.map((entry) => entry.id);
    const repeated = ids.find((id, n) => ids.indexOf(id) !== n);
    if (repeated) fail(`the id "${repeated}" is used twice`);
  }
}

function failFor(file) {
  return (message) => {
    throw new Error(`${file}: ${message}`);
  };
}
