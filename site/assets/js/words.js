// The words the scripts need, printed into each page in its own language by base.njk.
export const { units, count: counts, ...words } = JSON.parse(document.getElementById("words").textContent);
