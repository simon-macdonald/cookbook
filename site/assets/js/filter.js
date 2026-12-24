// The recipes page filter. A recipe has to have every ticked tag.
export function setUpFilter() {
  const filter = document.querySelector(".filter");
  if (!filter) return;
  const cards = [...document.querySelectorAll(".swatch")];
  const count = document.getElementById("count");

  const render = () => {
    const wanted = [...filter.querySelectorAll(":checked")].map((box) => box.value);
    for (const card of cards) {
      const has = card.dataset.diet.split(" ");
      card.hidden = !wanted.every((tag) => has.includes(tag));
    }
    const shown = cards.filter((card) => !card.hidden).length;
    count.textContent = shown
      ? `${shown} ${shown === 1 ? "recipe" : "recipes"}`
      : "No recipes have all of those. Untick one.";
  };
  filter.addEventListener("change", render);
  addEventListener("pageshow", render);
}
