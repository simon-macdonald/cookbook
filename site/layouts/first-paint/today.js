// Printed into the home page straight after the days, so today's jobs are there from the first paint.
(() => {
  const today = new Date().toLocaleDateString("sv-SE"); // the local date as 2026-12-25
  document.querySelectorAll("[data-today]").forEach((day) => (day.hidden = day.dataset.today !== today));
})();
