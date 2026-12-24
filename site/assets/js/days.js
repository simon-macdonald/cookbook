// Moving between the days of an occasion and their dishes. The bar itself is set up by
// first-paint/daybar.js.
const CHOSEN = "day";
const STEPS = "steps";

/** The local date, as 2026-12-25. */
export function todayIso() {
  return new Date().toLocaleDateString("sv-SE");
}

/** The step each dish was left on. Forgotten the next day. */
function savedSteps() {
  const saved = JSON.parse(localStorage.getItem(STEPS) ?? "{}");
  return saved.date === todayIso() ? saved.at : {};
}

export function saveStep(recipe, stepId) {
  const at = { ...savedSteps(), [recipe]: stepId };
  if (!stepId) delete at[recipe];
  localStorage.setItem(STEPS, JSON.stringify({ date: todayIso(), at }));
}

/** Points links into cooking mode at the step that dish was left on. */
function resumeLinks() {
  const at = savedSteps();
  document.querySelectorAll("a[data-cook]").forEach((link) => {
    const written = (link.dataset.start ??= link.hash.slice(1));
    const [phase, first] = split(written);
    const [savedPhase, step] = split(at[link.dataset.cook] ?? "");
    link.hash = phase === savedPhase && step > first ? `${savedPhase}-${step}` : written;
  });
}

function split(stepId) {
  const dash = stepId.lastIndexOf("-");
  return [stepId.slice(0, dash), Number(stepId.slice(dash + 1))];
}

const shownBar = () => document.querySelector(".daybar:not([hidden])");
const jobEndingAt = (bar, stepId) => JSON.parse(bar.dataset.jobs).find((job) => job.last === stepId);

/** Whether the day's job for this dish stops here, leaving the rest for another day. */
export function endsJob(stepId) {
  const bar = shownBar();
  return Boolean(bar && jobEndingAt(bar, stepId));
}

/**
 * Ticks off the job that ends at this step and returns the timetable to open, or
 * undefined when the recipe is not on one. The day in the bar comes first, then the
 * occasion's other days, for when you opened the other half of a recipe yourself.
 */
export function finishJob(stepId) {
  const bar = shownBar();
  if (!bar) return undefined;
  const { ticksFrom } = bar.dataset;
  const days = [bar, ...[...document.querySelectorAll(".daybar")].filter((b) => b.dataset.ticksFrom === ticksFrom)];
  const day = days.find((b) => jobEndingAt(b, stepId));
  if (!day) return bar.querySelector(`[data-menu-date="${todayIso()}"]`)?.href ?? bar.dataset.plan;

  const key = `ticks:${ticksFrom}`;
  const ticks = JSON.parse(localStorage.getItem(key) ?? "{}");
  localStorage.setItem(key, JSON.stringify({ ...ticks, [jobEndingAt(day, stepId).id]: true }));
  return day.dataset.plan;
}

/** Marks today in the menus of days, and closes a menu once you choose or tap away. */
function setUpDayMenus() {
  document.querySelectorAll(`[data-menu-date="${todayIso()}"]`).forEach((link) => link.classList.add("is-today"));
  const menus = document.querySelectorAll(".day-menu");
  const close = (keep) => menus.forEach((menu) => menu !== keep && (menu.open = false));
  document.addEventListener("click", ({ target }) => close(target.closest("a") ? null : target.closest(".day-menu")));
  document.addEventListener("keydown", ({ key }) => {
    if (key !== "Escape") return;
    document.querySelector(".day-menu[open] summary")?.focus();
    close();
  });
  addEventListener("pageshow", () => close());
}

export function setUpDays() {
  // Following a link from a day's list, or its bar, chooses that day.
  document.addEventListener("click", ({ target }) => {
    const day = target.closest("a")?.closest("[data-day]");
    if (day) sessionStorage.setItem(CHOSEN, day.dataset.day);
  });

  setUpDayMenus();

  addEventListener("pageshow", resumeLinks);
  addEventListener("storage", resumeLinks);
  resumeLinks();
}
