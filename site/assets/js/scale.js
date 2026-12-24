// Servings are remembered per recipe, so cooking mode matches the recipe page.
import { amount, fill } from "./phrases.js";
import { units, words } from "./words.js";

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
      const show = (n) => amount(n * by, unit, units, whole !== undefined);
      if (by === 1) el.textContent = written;
      else if (max && show(qty) !== show(max)) {
        el.textContent = fill(words.range, { from: show(qty), to: show(max) });
      }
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
