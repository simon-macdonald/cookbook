// Servings are remembered per recipe, so cooking mode matches the recipe page.
const FRACTIONS = { 0: "", 0.25: "¼", 0.5: "½", 0.75: "¾" };
const PLURALS = { bag: "bags", bunch: "bunches", can: "cans", pack: "packs" };
const TSP_PER = { tsp: 1, tbsp: 3 };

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
export function amount(n, unit, whole = false) {
  if (unit === "kg") return amount(n * 1000, "g");
  if (unit === "g" || unit === "ml") {
    const r = weigh(n);
    if (r < 1000) return `${r} ${unit}`;
    return unit === "g" ? `${tidy(r / 1000)} kg` : `${tidy(r / 1000)} ${r === 1000 ? "litre" : "litres"}`;
  }
  if (unit in TSP_PER) {
    const tsp = n * TSP_PER[unit];
    if (tsp < 2.75) return `${fraction(tsp, tsp < 1 ? 0.25 : 0.5)} tsp`;
    return `${fraction(tsp / 3, tsp < 12 ? 0.5 : 1)} tbsp`;
  }
  const step = whole || unit === "pockets" ? 1 : 0.5;
  const one = unit?.replace(/s$/, "");
  const word = round(n, step) > 1 ? (PLURALS[one] ?? unit) : one;
  return `${fraction(n, step)}${word ? ` ${word}` : ""}`;
}

export function scalePage(root) {
  const base = Number(root.dataset.base);
  const key = `servings:${root.dataset.recipe}`;
  let servings = Number(localStorage.getItem(key)) || base;
  // Big batches of small things change by the handful.
  const jump = base >= 12 ? 4 : 1;
  const amounts = [...root.querySelectorAll("[data-qty]")].map((el) => ({ el, written: el.textContent }));

  const render = () => {
    const by = servings / base;
    root.querySelectorAll("[data-servings]").forEach((el) => (el.textContent = servings));
    for (const { el, written } of amounts) {
      const { qty, max, unit, whole } = el.dataset;
      const show = (n) => amount(n * by, unit, whole !== undefined);
      if (by === 1) el.textContent = written;
      else if (max && show(qty) !== show(max)) el.textContent = `${show(qty)} to ${show(max)}`;
      else el.textContent = show(max ?? qty);
    }
    const note = root.querySelector("[data-scaled]");
    if (note) note.hidden = by === 1;
  };

  root.querySelectorAll("[data-step]").forEach((button) =>
    button.addEventListener("click", () => {
      servings = Math.min(base * 10, Math.max(jump, servings + jump * Number(button.dataset.step)));
      localStorage.setItem(key, servings);
      render();
    }),
  );
  render();
}
