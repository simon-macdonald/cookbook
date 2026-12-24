// Printed into the page straight after the bars, so the right one is there from the
// first paint instead of pushing the page down when the other scripts arrive.
// A recipe can be on more than one day and has a bar for each. This picks the day
// you came from, or today, or the next day that needs the recipe.
(() => {
  const SCROLL = "daybar-scroll";
  const bars = [...document.querySelectorAll(".daybar")];
  const today = new Date().toLocaleDateString("sv-SE"); // the local date as 2026-12-25
  const chosen = sessionStorage.getItem("day");
  const bar =
    bars.find((b) => b.dataset.day === chosen) ??
    bars.find((b) => b.dataset.date === today) ??
    bars.find((b) => b.dataset.date > today) ??
    bars.findLast((b) => b.dataset.ends >= today);
  if (!bar) return;

  const row = bar.querySelector(".daybar-dishes");
  const dishes = [...row.querySelectorAll("[data-tasks]")];
  /** Drops the dishes whose jobs that day are all ticked. */
  const hideDone = () => {
    const ticks = JSON.parse(localStorage.getItem(`ticks:${bar.dataset.ticksFrom}`) ?? "{}");
    dishes.forEach((dish) => (dish.hidden = dish.dataset.tasks.split(" ").every((id) => ticks[id])));
    row.querySelector(".daybar-done").hidden = dishes.some((dish) => !dish.hidden);
  };
  bar.hidden = false;
  hideDone();
  addEventListener("pageshow", hideDone);
  addEventListener("storage", hideDone);

  // Keep the row where it was, moving it only if this dish would be out of sight.
  const [day, left] = (sessionStorage.getItem(SCROLL) ?? "").split(" ");
  if (day === bar.dataset.day) row.scrollLeft = Number(left);
  const current = row.querySelector("[aria-current]");
  const end = current.offsetLeft + current.offsetWidth;
  if (current.offsetLeft < row.scrollLeft) row.scrollLeft = current.offsetLeft;
  else if (end > row.scrollLeft + row.clientWidth) row.scrollLeft = end - row.clientWidth;
  addEventListener("pagehide", () => sessionStorage.setItem(SCROLL, `${bar.dataset.day} ${row.scrollLeft}`));
})();
