// Tick lists, saved in the browser under "ticks:<list name>" as { id: true }.
// Every language shares them.
import { fill } from "./phrases.js";
import { words } from "./words.js";

export function setUpTicks(list) {
  const key = `ticks:${list.dataset.ticks}`;
  const boxes = [...list.querySelectorAll("input[data-id]")];
  const left = list.querySelector("[data-left]");
  const hide = list.querySelector("[data-hide-done]");

  const read = () => JSON.parse(localStorage.getItem(key) ?? "{}");
  const render = () => {
    const todo = boxes.filter((box) => !box.checked).length;
    if (left) left.textContent = todo ? fill(words.left, { n: todo, total: boxes.length }) : words.all_ticked;
    if (hide) list.classList.toggle("hiding", hide.checked);
  };
  const show = () => {
    const saved = read();
    for (const box of boxes) box.checked = Boolean(saved[box.dataset.id]);
    render();
  };

  list.addEventListener("change", ({ target }) => {
    if (target.dataset.id) {
      localStorage.setItem(key, JSON.stringify({ ...read(), [target.dataset.id]: target.checked }));
    }
    render();
  });
  list.querySelector("[data-clear]")?.addEventListener("click", () => {
    localStorage.removeItem(key);
    show();
  });
  // Also catch up after the Back button, or a change in another tab.
  addEventListener("pageshow", show);
  addEventListener("storage", show);
  show();
}
