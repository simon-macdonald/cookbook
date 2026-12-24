// Putting numbers into words. The build uses these too, so nothing here touches the page.
const FRACTIONS = { 0: "", 0.25: "¼", 0.5: "½", 0.75: "¾" };
const TSP_PER = { tsp: 1, tbsp: 3 };

/** Fills in the {braces} in a phrase. */
export function fill(phrase, values) {
  return phrase.replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

/** A phrase that may differ for one and many, such as "1 recipe" and "2 recipes". */
export function count(phrase, n, many = Number(n) !== 1) {
  return fill(typeof phrase === "string" ? phrase : many ? phrase.many : phrase.one, { n });
}

/** Writes an amount exactly as given. `units` is the list in site/words/. */
export function withUnit(n, unit, units, many = !(Number(n) <= 1)) {
  return count(units[unit?.replace(/s$/, "") ?? "none"], n, many);
}

const round = (n, step) => Math.max(step, Math.round(n / step) * step);
const tidy = (n) => String(Number(n.toFixed(2)));

function fraction(n, step) {
  const r = round(n, step);
  const whole = Math.floor(r);
  return `${whole || ""}${FRACTIONS[r - whole]}`;
}

/** Steps you can read off a kitchen scale or measuring jug. */
function weigh(n) {
  if (n < 10) return round(n, 1);
  if (n < 100) return round(n, 5);
  if (n < 200) return round(n, 10);
  if (n < 500) return round(n, 25);
  if (n < 1000) return round(n, 50);
  return round(n, 100);
}

/** Turns a scaled amount into one worth measuring: 337.5 ml becomes 350 ml. */
export function amount(n, unit, units, whole = false) {
  if (unit === "kg") return amount(n * 1000, "g", units);
  if (unit === "g" || unit === "ml") {
    const r = weigh(n);
    if (r < 1000) return withUnit(r, unit, units);
    return withUnit(tidy(r / 1000), unit === "g" ? "kg" : "litre", units);
  }
  if (unit in TSP_PER) {
    const tsp = n * TSP_PER[unit];
    if (tsp < 2.75) return withUnit(fraction(tsp, tsp < 1 ? 0.25 : 0.5), "tsp", units);
    return withUnit(fraction(tsp / 3, tsp < 12 ? 0.5 : 1), "tbsp", units);
  }
  const step = whole || unit === "pockets" ? 1 : 0.5;
  return withUnit(fraction(n, step), unit, units, round(n, step) > 1);
}
