# Simon’s Cookbook

Dishes, and the meals they make: menus, shopping lists, timetables and leftovers.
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

Content never refers to code, and code never names a dish or a meal. Adding either
one means adding files to `content/` and nothing else.

    content/
      dishes/miso-clapshot.yaml        one file per dish
      dishes/miso-clapshot.svg         its picture
      meals/christmas-2026.yaml        one file per meal
      ingredients.yaml                 what each ingredient is
      traits.yaml                      what a dish can be, such as vegan. Also the filters
      food-safety.yaml                 rules shown on every meal
      site.yaml                        name and search engine setting

## Dishes and meals

A **dish** is how to cook one thing. Its `traits` are always true of it, whoever is eating:
gluten free, dairy free, vegetarian, vegan. Traits are positive. A dish without one says nothing.

`starred: true` marks a favourite. It puts a badge on the dish and has its own filter. It is a
matter of taste, so it is separate from `traits`, which are checked against the ingredients.

A **meal** picks dishes for a date. It sorts them under labels of its own, such as Gentle and
Bold. A label belongs to that meal, so the same dish can sit under another one elsewhere, and
nothing about it is written in the dish.

## Add a dish

Create `content/dishes/<name>.yaml`. The file name becomes the address.

```yaml
title: Miso soup
summary: One sentence for the dish card.
starred: true                     # only for a favourite. Leave it out otherwise
traits: [gf, df, vegetarian, vegan] # leave out if you are not sure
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

For an ingredient that is not in `ingredients.yaml`, use `text: wakame` in place of `id`. A dish
can't have traits until every ingredient has an `id`.

## Translate a dish or meal

The Japanese is in the same file as the English, under `ja` at the end. It holds words only.
Quantities, timers and ids come from the English, so they are never written twice.

```yaml
ja:
  title: 味噌汁
  summary: 料理カード用の一文。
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
its Japanese name from `ja` on the line. In a meal, checks, shopping items and tasks are
translated by id.

Without a `ja` part, the dish appears in English on the Japanese site, with a note. Change the
English and the Japanese together. The build catches a changed number or a missing step, but
not a changed meaning.

Buttons and headings are in `site/words/`, one file per language.

## Add a meal

Copy the latest file in `content/meals/`. `menu` sorts the dishes under labels, in any words you
like, and each dish goes under one:

```yaml
menu:
  - label: Gentle
    dishes: [miso-clapshot, dashi-gravy]
  - label: Bold
    note: Stronger flavours to pile on.
    dishes: [haggis-inari]
```

Ids in `checks`, `shopping` and `plan` are how browsers remember ticks, so don't rename them
while a meal is in use.

Dish and cooking pages show a bar of the day's dishes, built from `plan`. It follows
the day you came from, or today. Dishes
whose jobs are all ticked drop out. A dish's `short_title` is its name in the bar.

Finish in cooking mode ticks that day's job for the dish and opens the timetable.

Scripts in `first-paint/` are printed into the page rather than linked. They set up what
would otherwise jump into place after the page has appeared, so keep them small.

## What stops a build

- A missing, misspelt or badly formed field.
- A trait on a dish that one of its ingredients lacks.
- A plant-based dish that doesn't say so.
- A dish on the same menu twice.
- A Japanese translation that is incomplete, or lacks a number that is in the English.
- A menu that needs something its shopping list lacks.
- A task that points at a step that doesn't exist.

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
- Timer beeps play over other apps' music and never stop it. Nothing touches sound until
  a timer starts. On an iPhone, silent mode silences the beep.
- The font is Atkinson Hyperlegible Next. Its licence is beside it in `site/assets/fonts/`.
