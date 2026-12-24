// Printed into the page straight after the steps, so only the current one is ever painted.
// cook.js takes over from here.
(() => {
  const steps = [...document.querySelectorAll(".step")];
  const current = steps.find((step) => step.id === location.hash.slice(1)) ?? steps[0];
  steps.forEach((step) => (step.hidden = step !== current));
  document.getElementById("cook").classList.add("one-at-a-time");
})();
