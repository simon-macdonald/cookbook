import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadContent } from "./lib/content.js";
import { writeServiceWorker } from "./lib/offline.js";
import { tartan } from "./lib/tartan.js";

export default function (config) {
  let book;
  config.addGlobalData("book", () => (book = loadContent("content")));
  config.addGlobalData("builtAt", () => new Date().toISOString());
  config.addWatchTarget("content");

  config.addPassthroughCopy({ "site/assets": "assets", "content/recipes/*.svg": "pictures" });

  config.addFilter("longDate", (iso) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }),
  );
  config.addFilter("shortDate", (iso) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" }),
  );
  config.addFilter("sentence", (text) => text[0].toUpperCase() + text.slice(1));
  // {360 ml} in a step becomes an amount that scales with servings.
  config.addFilter("withAmounts", (text) =>
    text.replace(/\{([\d.]+) (\w+)\}/g, '<span data-qty="$1" data-unit="$2">$1 $2</span>'),
  );

  config.on("eleventy.after", async ({ directories }) => {
    const cloths = path.join(directories.output, "cloths");
    await mkdir(cloths, { recursive: true });
    for (const { slug, background } of book.recipes) {
      await writeFile(path.join(cloths, `${slug}.svg`), tartan(background));
    }
    await writeServiceWorker(directories.output);
  });

  return {
    dir: { input: "site/pages", includes: "../layouts", output: "dist" },
    htmlTemplateEngine: "njk",
  };
}
