const BASE_UNIT = { g: ["g", 1], kg: ["g", 1000], ml: ["ml", 1], tsp: ["tsp", 1], tbsp: ["tsp", 3] };
const MEASURED = new Set(["g", "ml", "tsp"]);

/** Adds up what some recipes need of the given ingredients: "2.5 kg + 1 small". */
export function amountNeeded(ids, recipes) {
  const totals = new Map();
  for (const line of recipes.flatMap((r) => r.ingredients)) {
    if (!ids.includes(line.id) || !line.qty) continue;
    const [unit, size] = BASE_UNIT[line.unit] ?? [line.unit ?? "", 1];
    totals.set(unit, (totals.get(unit) ?? 0) + (line.max ?? line.qty) * size);
  }
  // Measured amounts read best first: "2.5 kg + 1 small".
  const order = [...totals].sort(([a], [b]) => Number(!MEASURED.has(a)) - Number(!MEASURED.has(b)));
  return order.flatMap(([unit, total]) => describe(total, unit)).join(" + ");
}

function describe(total, unit) {
  if (unit === "g" && total >= 1000) return [`${total / 1000} kg`];
  if (unit === "ml" && total >= 1000) return [`${total / 1000} litres`];
  if (unit === "tsp") {
    const tbsp = Math.floor(total / 3);
    const tsp = total % 3;
    return [tbsp && `${tbsp} tbsp`, tsp && `${tsp} tsp`].filter(Boolean);
  }
  return [`${total} ${unit}`.trim()];
}
