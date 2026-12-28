import { endsJob, finishJob, saveStep } from "./days.js";
import { scalePage } from "./scale.js";
import { startTimer } from "./timers.js";

const root = document.getElementById("cook");
const steps = [...root.querySelectorAll(".step")];
const prev = document.getElementById("prev");
const next = document.getElementById("next");
scalePage(root);
root.classList.add("one-at-a-time");

let at = 0;
function show(index, focus) {
  at = index;
  saveStep(root.dataset.recipe, steps[at].id);
  steps.forEach((s, i) => (s.hidden = i !== at));
  root.querySelectorAll(".phases a").forEach((a) => {
    a.toggleAttribute("aria-current", a.hash.slice(1, a.hash.lastIndexOf("-")) === steps[at].dataset.phase);
  });
  prev.disabled = at === 0;
  const following = steps[at + 1];
  const lastOfPart = following?.dataset.phase !== steps[at].dataset.phase;
  next.textContent = lastOfPart || endsJob(steps[at].id) ? "Finish" : "Next";
  if (focus) {
    steps[at].querySelector(".step-text").focus({ preventScroll: true });
    // The step sits below the dish's heading and ingredients, so the foot of the page shows it.
    scrollTo(0, document.documentElement.scrollHeight);
  }
}
const fromHash = () => Math.max(0, steps.findIndex((s) => s.id === location.hash.slice(1)));
function go(index) {
  history.replaceState(null, "", `#${steps[index].id}`);
  show(index, true);
}

prev.addEventListener("click", () => go(at - 1));
next.addEventListener("click", () => {
  // Each part is cooked on its own day, so finishing one leaves cooking mode.
  if (next.textContent === "Finish") {
    saveStep(root.dataset.recipe, undefined);
    location.href = finishJob(steps[at].id) ?? root.querySelector("h1 a").href;
  }
  else go(at + 1);
});
addEventListener("hashchange", () => show(fromHash(), true));
addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" && next.textContent !== "Finish") go(at + 1);
  if (e.key === "ArrowLeft" && at > 0) go(at - 1);
});
root.addEventListener("click", (e) => {
  const { timer, label } = e.target.dataset;
  if (timer) startTimer(Number(timer), label);
});
show(fromHash(), false);

// Keep the screen on
const awake = document.getElementById("awake");
const note = document.getElementById("awake-note");
const say = (text) => {
  note.textContent = text;
  note.hidden = !text;
};
let lock;
async function setLock(event) {
  if (!awake.checked) {
    await lock?.release();
    lock = undefined;
    return say("");
  }
  try {
    lock = await navigator.wakeLock.request("screen");
    say("");
  } catch {
    awake.checked = false;
    // Quiet unless you ticked the box, or the note would push each page down as it opens.
    if (event) say("Your phone refused to keep the screen on. Low power mode can cause this.");
  }
}
if ("wakeLock" in navigator) {
  awake.addEventListener("change", setLock);
  // The browser drops the lock whenever the page is hidden.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && awake.checked) setLock();
  });
  awake.checked = true;
  setLock();
} else {
  awake.disabled = true;
  say("Keeping the screen on needs the https:// address and an up-to-date browser.");
}
