// Loaded on every page. Each part does nothing where its markup is missing.
import { setUpDays } from "./days.js";
import { setUpFilter } from "./filter.js";
import { scalePage } from "./scale.js";
import { setUpTicks } from "./ticks.js";
import { setUpTimetable } from "./timetable.js";
import "./timers.js";
import "./updates.js";

const dish = document.querySelector("article[data-dish]");
if (dish) scalePage(dish);

document.querySelectorAll("[data-ticks]").forEach(setUpTicks);
setUpTimetable();
setUpDays();
setUpFilter();

// The other language opens at the same place, such as the current step in cooking mode.
document.querySelectorAll(".language").forEach((link) =>
  link.addEventListener("click", () => (link.hash = location.hash)),
);
