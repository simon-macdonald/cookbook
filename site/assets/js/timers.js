// Timers are stored by end time, so they survive changing page or dish.
import { fill } from "./phrases.js";
import { words } from "./words.js";

const KEY = "timers";
const dock = document.getElementById("timers");
let audio;
let lastBeep = 0;

const load = () => JSON.parse(localStorage.getItem(KEY) ?? "[]");
const save = (timers) => localStorage.setItem(KEY, JSON.stringify(timers));

// Browsers only allow sound after a tap, so get ready on one. An iPhone can stop other
// apps' music as soon as a page has sound ready, so wait for a timer, and ask to mix with it.
function getSoundReady() {
  if (load().length === 0) return;
  if (navigator.audioSession) navigator.audioSession.type = "ambient";
  audio ??= new AudioContext();
  audio.resume();
}
// The tap that starts a timer counts, as click comes after the timer is saved.
for (const tap of ["pointerup", "click"]) addEventListener(tap, getSoundReady);

export function startTimer(minutes, label) {
  const end = Date.now() + minutes * 60_000;
  save([...load(), { id: `${end}-${Math.random()}`, label, minutes, end }]);
  tick();
}

function beep() {
  navigator.vibrate?.([300, 150, 300]);
  if (audio?.state !== "running") return;
  for (const delay of [0, 0.35]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.3;
    osc.connect(gain).connect(audio.destination);
    osc.start(audio.currentTime + delay);
    osc.stop(audio.currentTime + delay + 0.2);
  }
}

function clock(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s % 60).padStart(2, "0")}`;
}

function row(timer) {
  const el = document.createElement("div");
  el.className = "timer";
  el.dataset.id = timer.id;
  const label = document.createElement("span");
  label.textContent = fill(words.timer, { label: timer.label, n: timer.minutes });
  const time = document.createElement("strong");
  const stop = document.createElement("button");
  stop.type = "button";
  stop.addEventListener("click", () => {
    save(load().filter((t) => t.id !== timer.id));
    tick();
  });
  el.append(label, time, stop);
  return el;
}

function tick() {
  const timers = load();
  const ids = new Set(timers.map((t) => t.id));
  for (const el of [...dock.children]) if (!ids.has(el.dataset.id)) el.remove();
  let ringing = false;
  for (const timer of timers) {
    let el = [...dock.children].find((c) => c.dataset.id === timer.id);
    if (!el) dock.append((el = row(timer)));
    const left = timer.end - Date.now();
    const done = left <= 0;
    ringing ||= done;
    el.classList.toggle("done", done);
    el.querySelector("strong").textContent = done ? words.time_up : clock(left);
    el.querySelector("button").textContent = done ? words.dismiss : words.cancel;
  }
  dock.hidden = timers.length === 0;
  if (ringing && Date.now() - lastBeep > 2500) {
    lastBeep = Date.now();
    beep();
  }
}

tick();
setInterval(tick, 500);
