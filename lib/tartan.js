// Draws the cloth behind each recipe's picture from a single colour.

// Warm colours, to stand out behind the blue bowl in any-dish.svg.
const DEFAULTS = ["#ef9f86", "#f2cd55", "#f2a5b8", "#a9c77a"];

/** The same recipe always gets the same colour. */
export function defaultBackground(slug) {
  const seed = [...slug].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return DEFAULTS[seed % DEFAULTS.length];
}

/** A seamless SVG tile. Stripes stay close to the ground so the food stands out. */
export function tartan(ground) {
  const [light, dark, pale] = [mix(ground, 255, 0.16), mix(ground, 0, 0.14), mix(ground, 255, 0.32)];
  // Mirrored about its last stripe, like a woven tartan.
  const stripes = [[ground, 24], [light, 8], [dark, 4], [pale, 4], [dark, 4], [light, 8]];
  const size = stripes.reduce((sum, [, width]) => sum + width, 0);

  let at = 0;
  let warp = "";
  let weft = "";
  for (const [colour, width] of stripes) {
    warp += `<path fill="${colour}" d="M${at} 0h${width}v${size}h-${width}z"/>`;
    weft += `<path fill="${colour}" d="M0 ${at}h${size}v${width}h-${size}z"/>`;
    at += width;
  }

  // The weft shows through a diagonal twill that repeats every 4 units, so the
  // tile's size has to be a multiple of 4.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
<defs>
<pattern id="twill" width="4" height="4" patternUnits="userSpaceOnUse"><path fill="#fff" d="M0 0h2v1H0zM1 1h2v1H1zM2 2h2v1H2zM3 3h1v1H3zM0 3h1v1H0z"/></pattern>
<mask id="weave"><path fill="url(#twill)" d="M0 0h${size}v${size}H0z"/></mask>
</defs>
${warp}<g mask="url(#weave)">${weft}</g>
</svg>
`;
}

function mix(hex, towards, amount) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${channels.map((c) => Math.round(c + (towards - c) * amount).toString(16).padStart(2, "0")).join("")}`;
}
