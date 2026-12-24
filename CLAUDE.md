# Working on this repository

Start with `README.md`.

- Keep the split: facts about food go in `content/`, never in `lib/` or `site/`.
- One file per recipe and one per occasion.
- This repository is public-facing. Never add guests' names, health details or anything
  else about the people a meal is for.
- Never add a diet tag to get past the build. If an ingredient's status is unknown, leave
  `diet` out of the recipe.
- Don't invent quantities, timings, prices or facts about products.
- Write plain British English, metric, fan-oven temperatures, short steps and no emoji.
- When you add or change a recipe or occasion, do the same to its Japanese, under `ja` in the same
  file. Use polite, short sentences (です・ます) and the names already used in `ingredients.yaml`.
- Run `npm test` and `npm run build` before finishing.
