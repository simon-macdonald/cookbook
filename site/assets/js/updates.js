// Keeps an open copy current. A Home Screen app is resumed, not reloaded, so it
// has to ask for a new version itself. The new service worker saves the whole
// site before it takes over, and only then is it safe to reload.
import { words } from "./words.js";

const RETRY_MS = [0, 3000, 10_000];
const EVERY_MS = 5 * 60_000;

const workers = navigator.serviceWorker;
let waiting = false;
let asked = false;

// Reloading would silence a timer and drop keep-awake, so those come first.
// Ticks, servings and serving time are saved, so they survive it.
const busy = () =>
  document.body.classList.contains("cooking") || JSON.parse(localStorage.getItem("timers") ?? "[]").length > 0;

function reloadWhenFree() {
  if (!waiting || (busy() && !asked) || document.visibilityState !== "visible") return;
  waiting = false;
  location.reload();
}

async function check() {
  for (const wait of RETRY_MS) {
    await new Promise((done) => setTimeout(done, wait));
    try {
      const registration = await workers.getRegistration();
      await registration?.update();
      return true;
    } catch {
      // The connection can take a few seconds to come back after a phone wakes.
    }
  }
  return false;
}

if (workers) {
  // The first visit gains a worker too, but its page is already current.
  let hadWorker = Boolean(workers.controller);
  workers.addEventListener("controllerchange", () => {
    waiting = hadWorker;
    hadWorker = true;
    reloadWhenFree();
  });
  workers.register("/sw.js").catch(() => {});
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    reloadWhenFree();
    check();
  });
  setInterval(check, EVERY_MS);
  setInterval(reloadWhenFree, 5000);
}

const built = document.getElementById("built");
built.textContent = new Date(built.dateTime).toLocaleString(document.documentElement.lang, {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});
const status = document.getElementById("update-status");
document.getElementById("refresh").addEventListener("click", async () => {
  status.textContent = words.checking;
  asked = true;
  try {
    // The address is not saved for offline use, so this always asks the server.
    await fetch(`/sw.js?${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    const registration = await workers?.getRegistration();
    await registration?.update();
    if (!registration?.installing) location.reload();
  } catch {
    asked = false;
    status.textContent = words.offline;
  }
});
