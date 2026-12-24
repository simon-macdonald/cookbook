// The languages of the site and where each one lives. The first is the one content/ is
// written in, at the root. Each of the others has a folder: /ja/recipes/ matches /recipes/.
import { readFileSync } from "node:fs";
import { load } from "js-yaml";

export const LANGUAGES = ["en", "ja"];
const [MAIN] = LANGUAGES;

export const home = (lang) => (lang === MAIN ? "/" : `/${lang}/`);

/** The address of the same page in another language. */
export function inLanguage(url, lang) {
  if (url.endsWith(".html")) return home(lang); // the one error page serves every language
  const [, first] = url.split("/");
  const path = first !== MAIN && LANGUAGES.includes(first) ? url.slice(first.length + 2) : url.slice(1);
  return home(lang) + path;
}

/** The words of the site itself, by language. */
export function loadWords(dir = "site/words") {
  const words = Object.fromEntries(LANGUAGES.map((lang) => [lang, load(readFileSync(`${dir}/${lang}.yaml`, "utf8"))]));
  const expected = entries(words[MAIN]);
  for (const lang of LANGUAGES) {
    const found = entries(words[lang]);
    const odd = expected.find((key) => !found.includes(key)) ?? found.find((key) => !expected.includes(key));
    if (odd) throw new Error(`${dir}/${lang}.yaml: "${odd}" is not in every language`);
  }
  return words;
}

function entries(words, prefix = "") {
  return Object.entries(words).flatMap(([key, value]) =>
    // A language has separate words for one and many only if it needs them.
    typeof value === "string" || value.many ? [prefix + key] : entries(value, `${prefix}${key}.`),
  );
}
