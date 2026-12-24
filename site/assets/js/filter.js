// The recipes page filter. A recipe has to have every ticked tag.
import { count } from "./phrases.js";
import { counts, words } from "./words.js";

export function setUpFilter() {
  const filter = document.querySelector(".filter");
  if (!filter) return;
  const cards = [...document.querySelectorAll(".swatch")];
  const status = document.getElementById("count");

  const render = () => {
    const wanted = [...filter.querySelectorAll(":checked")].map((box) => box.value);
    for (const card of cards) {
      const has = card.dataset.diet.split(" ");
      card.hidden = !wanted.every((tag) => has.includes(tag));
    }
    const shown = cards.filter((card) => !card.hidden).length;
    status.textContent = shown ? count(counts, shown) : words.no_matches;
  };
  filter.addEventListener("change", render);
  addEventListener("pageshow", render);
}
