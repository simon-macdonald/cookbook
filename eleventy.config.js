import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadContent } from "./lib/content.js";
import { LANGUAGES, home, inLanguage, loadWords } from "./lib/languages.js";
import { writeServiceWorker } from "./lib/offline.js";
import { tartan } from "./lib/tartan.js";
import { count, fill, withUnit } from "./site/assets/js/phrases.js";

export default function (config) {
  let recipes;
  config.addGlobalData("library", () => {
    const books = loadContent("content");
    const all = Object.values(books);
    recipes = books[LANGUAGES[0]].recipes;
    return {
      books,
      words: loadWords(),
      languages: LANGUAGES,
      // One page is made for each of these.
      recipes: all.flatMap((book) => book.recipes),
      occasions: all.flatMap((book) => book.occasions),
    };
  });
  config.addGlobalData("builtAt", () => new Date().toISOString());
  config.addWatchTarget("content");
  config.addWatchTarget("site/words");

  config.addPassthroughCopy({ "site/assets": "assets", "content/recipes/*.svg": "pictures" });

  config.addFilter("home", home);
  config.addFilter("inLanguage", inLanguage);
  config.addFilter("fill", fill);
  config.addFilter("count", count);
  // What site/assets/js/words.js reads.
  config.addFilter("browserWords", ({ browser, units, recipe }) => ({ ...browser, units, count: recipe.count }));
  config.addFilter("withUnit", withUnit);
  config.addFilter("amounts", (parts, units) => parts.map(({ n, unit }) => withUnit(n, unit, units)).join(" + "));

  config.addFilter("longDate", (iso, locale) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }),
  );
  config.addFilter("shortDate", (iso, locale) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: "short", day: "numeric", timeZone: "UTC" }),
  );
  config.addFilter("sentence", (text) => text[0].toUpperCase() + text.slice(1));
  // {360 ml} in a step becomes an amount that scales with servings.
  config.addFilter("withAmounts", (text, units) =>
    text.replace(
      /\{([\d.]+) (\w+)\}/g,
      (_, n, unit) => `<span data-qty="${n}" data-unit="${unit}">${withUnit(n, unit, units)}</span>`,
    ),
  );

  config.on("eleventy.after", async ({ directories }) => {
    const cloths = path.join(directories.output, "cloths");
    await mkdir(cloths, { recursive: true });
    for (const { slug, background } of recipes) {
      await writeFile(path.join(cloths, `${slug}.svg`), tartan(background));
    }
    await writeServiceWorker(directories.output);
  });

  return {
    dir: { input: "site/pages", includes: "../layouts", output: "dist" },
    htmlTemplateEngine: "njk",
  };
}
