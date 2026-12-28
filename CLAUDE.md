# Working on this repository

Start with `README.md`.

- Keep the split: facts about food go in `content/`, never in `lib/` or `site/`.
- One file per dish and one per meal.
- This repository is public-facing. Never add guests' names, health details or anything
  else about the people a meal is for.
- Traits say what a dish is, never what it is not. Labels that depend on the meal, such as Bold, go
  in the meal's `menu`, not in the dish.
- Never add a trait to get past the build. If you are not sure of an ingredient, leave `traits` out
  of the dish.
- Trust the reader. Don't tell them to check a label. Use `buying` only for a surprise.
- Don't invent quantities, timings, prices or facts about products.
- Write plain British English, metric, fan-oven temperatures, short steps and no emoji.
- When you add or change a dish or meal, do the same to its Japanese, under `ja` in the same
  file. Use polite, short sentences (です・ます) and the names already used in `ingredients.yaml`.
- Run `npm test` and `npm run build` before finishing.
