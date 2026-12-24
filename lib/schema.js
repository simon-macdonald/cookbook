// The shape of every file in content/. Unknown fields are errors, so a typo is
// reported by name instead of being ignored.
import { z } from "zod";

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lower-case words joined by hyphens");
const text = z.string().trim().min(1);
const colour = z.string().regex(/^#[0-9a-f]{6}$/i, "use a colour like #4f8a66");
const suits = z.enum(["check", "never"]).optional();

export const site = z.strictObject({
  name: text,
  short_name: text,
  description: text,
  search_engines: z.boolean(),
  ja: z.strictObject({ name: text, short_name: text, description: text }),
});

const tagWords = { name: text, short: text.optional() };
export const tags = z.array(z.strictObject({ id: slug, ...tagWords, ja: z.strictObject(tagWords) }));

export const foodSafety = z.array(z.strictObject({ text, ja: text }));

export const ingredients = z.record(
  slug,
  z.strictObject({
    name: text,
    gf: suits,
    df: suits,
    vegetarian: suits,
    vegan: suits,
    check: text.optional(),
    whole: z.literal(true).optional(),
    not_bought: z.literal(true).optional(),
    ja: z.strictObject({ name: text, check: text.optional() }).optional(),
  }),
);

const units = ["g", "kg", "ml", "tsp", "tbsp", "small", "pockets", "cans", "packs", "bag", "bunch"];

const ingredientLine = z
  .strictObject({
    id: slug.optional(),
    text: text.optional(),
    as: text.optional(),
    ja: text.optional(),
    group: text.optional(),
    qty: z.number().positive().optional(),
    max: z.number().positive().optional(),
    unit: z.enum(units).optional(),
    note: text.optional(),
    check: text.optional(),
  })
  .refine((line) => Boolean(line.id) !== Boolean(line.text), "give an id from ingredients.yaml, or text, but not both");

const step = z.union([
  text.transform((words) => ({ text: words })),
  z.strictObject({ text, timer: z.array(z.number().positive()).min(1) }),
]);

// The words of a recipe in Japanese. lib/translate.js checks them against the English.
const recipeJa = z.strictObject({
  title: text.optional(), // not needed if there is a title_ja
  short_title: text.optional(),
  summary: text,
  yield: z.strictObject({ unit: text, note: text.optional() }).optional(),
  // Only lines with words of their own. Named by id, or by the text in lower case with hyphens.
  ingredients: z
    .record(
      slug,
      z.strictObject({
        text: text.optional(),
        as: text.optional(),
        group: text.optional(),
        note: text.optional(),
        check: text.optional(),
      }),
    )
    .default({}),
  method: z.array(z.strictObject({ name: text, steps: z.array(text) })),
  warnings: z.array(text).default([]),
  notes: z.array(text).default([]),
});

export const recipe = z.strictObject({
  title: text,
  short_title: text.optional(),
  title_ja: text.optional(),
  summary: text,
  diet: z.array(slug).optional(),
  yield: z.strictObject({ n: z.number().int().positive(), unit: text, note: text.optional() }).optional(),
  background: colour.optional(),
  ingredients: z.array(ingredientLine).min(1),
  method: z.array(z.strictObject({ id: slug, name: text, steps: z.array(step).min(1) })).min(1),
  warnings: z.array(text).default([]),
  notes: z.array(text).default([]),
  ja: recipeJa.optional(),
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use a quoted date like "2026-12-25"');

const leftovers = z.strictObject({
  note: text.optional(),
  use_by: z.array(z.strictObject({ what: text, when: text })),
  ideas: z.array(z.strictObject({ name: text, text })),
});

// The words of an occasion in Japanese. Checks, items and tasks are named by id.
const occasionJa = z.strictObject({
  title: text,
  summary: text,
  menu: z.array(z.strictObject({ name: text, note: text.optional() })),
  checks: z.record(slug, text).default({}),
  shopping: z.array(
    z.strictObject({
      section: text,
      note: text.optional(),
      items: z.record(slug, z.strictObject({ text, note: text.optional() })),
    }),
  ),
  plan: z.array(z.strictObject({ name: text, tasks: z.record(slug, text) })),
  leftovers: leftovers.optional(),
});

export const occasion = z.strictObject({
  title: text,
  summary: text,
  date: isoDate,
  serve_at: z.string().regex(/^\d{2}:\d{2}$/, 'use a quoted time like "15:00"'),
  menu: z.array(z.strictObject({ name: text, note: text.optional(), recipes: z.array(slug).min(1) })).min(1),
  checks: z.array(z.strictObject({ id: slug, text })).default([]),
  shopping: z.array(
    z.strictObject({
      section: text,
      note: text.optional(),
      items: z.array(
        z.strictObject({ id: slug, text, note: text.optional(), uses: z.array(slug).default([]) }),
      ),
    }),
  ),
  plan: z.array(
    z.strictObject({
      date: isoDate,
      name: text,
      timed: z.boolean().default(false),
      tasks: z.array(
        z.strictObject({
          id: slug,
          text,
          before: z.number().int().nonnegative().optional(),
          recipe: slug.optional(),
          phase: slug.optional(),
          step: z.number().int().positive().default(1),
          link: z.enum(["shopping", "leftovers"]).optional(),
        }),
      ),
    }),
  ),
  leftovers: leftovers.optional(),
  ja: occasionJa.optional(),
});
