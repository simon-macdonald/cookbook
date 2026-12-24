# The Kitchen Book

A recipe book with occasion planners: menus, shopping lists, timetables and leftovers.
It is a static site built with [Eleventy](https://www.11ty.dev). There is no server or database.
Every page is in English and in Japanese, which is under `/ja/`.

    npm install
    npm run dev      # live preview at http://localhost:8080
    npm test
    npm run build    # writes dist/

## Where things live

| Folder | What it holds |
|---|---|
| `content/` | **The data.** YAML and pictures only, no code |
| `lib/` | Reads, checks and prepares the content |
| `site/` | Page templates, styles, browser scripts, and the words on buttons and headings |
| `test/` | Tests for the checks and the quantity maths |

Content never refers to code, and code never names a recipe or an occasion. Adding either
one means adding files to `content/` and nothing else.

    content/
      recipes/miso-clapshot.yaml       one file per recipe
      recipes/miso-clapshot.svg        its picture
      occasions/christmas-2026.yaml    one file per occasion
      ingredients.yaml                 what each ingredient is, and which labels to check
      tags.yaml                        the recipe filters
      food-safety.yaml                 rules shown on every occasion
      site.yaml                        name and search engine setting

## Add a recipe

Create `content/recipes/<name>.yaml`. The file name becomes the address.

```yaml
title: Miso soup
summary: One sentence for the recipe card.
diet: [gf, df, vegetarian, vegan] # leave out if nobody has checked
yield: {n: 4, unit: servings}
background: "#7cc7a4"             # contrast it with the food

ingredients:
  - {id: kombu-dashi, qty: 800, unit: ml}         # ids are in ingredients.yaml
  - {id: shiro-miso, qty: 3, unit: tbsp, note: added off the heat}

method:
  - id: cook
    name: Cook
    steps:
      - "Heat {800 ml} dashi."                    # {amounts} scale with servings
      - {text: "Simmer for 5 minutes.", timer: [5]}
      - "Take off the heat and whisk in the miso."
```

Only `title`, `summary`, `ingredients` and `method` are required. Add a 200 × 200
`<name>.svg` beside it, or it gets a general picture. Put quotes around any text that
contains a comma, colon or `#`. Every field is listed in `lib/schema.js`.

For an ingredient nobody has checked for gluten and so on, use `text: wakame` in place of
`id`. A recipe can't have those `diet` tags until every ingredient has an `id`.

## Translate a recipe or occasion

The Japanese is in the same file as the English, under `ja` at the end. It holds words only.
Quantities, timers and ids come from the English, so they are never written twice.

```yaml
ja:
  title: 味噌汁
  summary: レシピカード用の一文。
  yield: {unit: 人分}
  ingredients:                      # only lines with words of their own
    shiro-miso: {note: 火を止めてから加える}
  method:                           # the same parts and steps, in the same order
    - name: 作る
      steps:
        - "だし{800 ml}を温めます。"
        - "弱火で5分煮ます。"
        - "火を止め、味噌を溶き入れます。"
```

Names of ingredients are translated once, in `ingredients.yaml`. A line that uses `text` takes
its Japanese name from `ja` on the line. In an occasion, checks, shopping items and tasks are
translated by id.

Without a `ja` part, the recipe appears in English on the Japanese site, with a note. Change the
English and the Japanese together. The build catches a changed number or a missing step, but
not a changed meaning.

Buttons and headings are in `site/words/`, one file per language.

## Add an occasion

Copy the latest file in `content/occasions/`. Ids in `checks`, `shopping` and `plan` are
how browsers remember ticks, so don't rename them while an occasion is in use.

Recipe and cooking pages show a bar of the day's dishes, built from `plan`. It follows
the day you came from, or today. Dishes
whose jobs are all ticked drop out. A recipe's `short_title` is its name in the bar.

Finish in cooking mode ticks that day's job for the dish and opens the timetable.

Scripts in `first-paint/` are printed into the page rather than linked. They set up what
would otherwise jump into place after the page has appeared, so keep them small.

## What stops a build

- A missing, misspelt or badly formed field.
- A `gf`, `df`, `vegetarian` or `vegan` tag on a recipe with an ingredient that never
  qualifies, or that has not been checked.
- A plant-based recipe that isn't tagged as one.
- A Japanese translation that is incomplete, or lacks a number that is in the English.
- A menu that needs something its shopping list lacks.
- A task that points at a recipe step that doesn't exist.

## Deploy on AWS Amplify

1. Push this folder to a Git repository and connect it to a new Amplify app. Build
   settings are in the repository: `amplify.yml` for Amplify Hosting, `amplify.jsonc` for
   Amplify Gen 3. Delete the one you don't use.
2. On Amplify Hosting, add this under Rewrites and redirects, so missing pages show the
   site's own page: source `/<*>`, target `/404.html`, type `404 (Not Found)`.
3. Add the subdomain under Custom domains.

The site expects to be at the root of its domain, not in a folder.

It asks search engines not to list it. To change that, set `search_engines: true` in
`content/site.yaml`.

## Good to know

- Ticks, servings and timers are saved in each browser and never leave it. Both languages share them.
- A service worker saves the whole site for offline use. Open copies check for a new
  version when reopened and every 5 minutes, but not during a timer or in cooking mode.
- The font is Atkinson Hyperlegible Next. Its licence is beside it in `site/assets/fonts/`.
