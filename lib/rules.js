// Checks that go beyond the shape of a file. A failed check stops the build.

export function checkIngredients(ingredients, traits) {
  const fail = failFor("content/ingredients.yaml");
  for (const [id, facts] of Object.entries(ingredients)) {
    const unknown = facts.traits.find((trait) => !traits.some((known) => known.id === trait));
    if (unknown) fail(`${id}: "${unknown}" is not in traits.yaml`);
  }
}

/** What a dish says of itself has to be true of every ingredient. */
export function checkTraits(slug, dish, ingredients, traits) {
  const fail = failFor(`content/dishes/${slug}.yaml`);
  const known = traits.map((trait) => trait.id);
  for (const id of dish.traits) if (!known.includes(id)) fail(`"${id}" is not in traits.yaml`);

  for (const line of dish.ingredients) {
    if (line.text) {
      if (dish.traits.length) {
        fail(`"${line.text}" has no known traits. Add it to ingredients.yaml before calling this ${dish.traits.join(", ")}`);
      }
      continue;
    }
    const facts = ingredients[line.id];
    if (!facts) fail(`"${line.id}" is not in ingredients.yaml`);
    const missing = dish.traits.find((trait) => !facts.traits.includes(trait));
    if (missing) fail(`has the trait ${missing}, but ${facts.name} does not`);
  }

  // Plant-based dishes are easy to forget to mark, so ask for it.
  if (dish.ingredients.every((line) => line.id)) {
    for (const trait of ["vegetarian", "vegan"]) {
      const fits = dish.ingredients.every((line) => ingredients[line.id].traits.includes(trait));
      if (fits && !dish.traits.includes(trait)) fail(`every ingredient is ${trait}, so add ${trait} to traits`);
    }
  }
}

export function checkMeal(slug, meal, dishes, ingredients) {
  const fail = failFor(`content/meals/${slug}.yaml`);
  const find = (id) => dishes.find((d) => d.slug === id) ?? fail(`there is no dish called "${id}"`);
  const items = meal.shopping.flatMap((section) => section.items);
  const tasks = meal.plan.flatMap((day) => day.tasks);

  const listed = new Set(items.flatMap((item) => item.uses));
  for (const id of listed) if (!ingredients[id]) fail(`"${id}" is not in ingredients.yaml`);

  const served = meal.menu.flatMap((group) => group.dishes);
  const twice = served.find((id, n) => served.indexOf(id) !== n);
  if (twice) fail(`"${twice}" is on the menu twice`);

  for (const dish of served.map(find)) {
    for (const line of dish.ingredients) {
      if (line.id && !ingredients[line.id].not_bought && !listed.has(line.id)) {
        fail(`${dish.title} needs "${line.id}", which is not on the shopping list`);
      }
    }
  }

  for (const task of tasks) {
    if (!task.dish) {
      if (task.phase) fail(`task "${task.id}" has a phase but no dish`);
      continue;
    }
    const dish = find(task.dish);
    if (!task.phase) continue;
    const phase = dish.method.find((m) => m.id === task.phase);
    if (!phase?.steps[task.step - 1]) fail(`task "${task.id}" points at a step ${dish.title} does not have`);
  }

  // Ids are how a browser remembers ticks, so each must be unique in its list.
  for (const list of [items, tasks, meal.checks]) {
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
