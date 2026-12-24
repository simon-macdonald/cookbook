import { todayIso } from "./days.js";

const two = (n) => String(n).padStart(2, "0");

export function setUpTimetable() {
  markToday();
  const input = document.querySelector("[data-serve-at]");
  if (input) showClockTimes(input);
}

function markToday() {
  document.querySelector(`.day[data-date="${todayIso()}"]`)?.classList.add("is-today");
}

/** Works each task's clock time back from the serving time, which is remembered. */
function showClockTimes(input) {
  const key = `serve-at:${input.dataset.serveAt}`;
  input.value = localStorage.getItem(key) ?? input.value;

  const render = () => {
    if (!input.value) return;
    const [hours, minutes] = input.value.split(":").map(Number);
    document.querySelectorAll("[data-before]").forEach((el) => {
      const at = (hours * 60 + minutes - Number(el.dataset.before) + 1440) % 1440;
      el.textContent = `${two(Math.floor(at / 60))}:${two(at % 60)}`;
    });
  };
  input.addEventListener("input", () => {
    if (input.value) localStorage.setItem(key, input.value);
    render();
  });
  render();
}
