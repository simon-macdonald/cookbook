import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const TEMPLATE = new URL("./service-worker.template.js", import.meta.url);

/** Writes a service worker that saves every built file, so the site works offline. */
export async function writeServiceWorker(output) {
  const files = (await readdir(output, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name !== "sw.js" && !/^\.|\.txt$/.test(entry.name))
    .map((entry) => path.relative(output, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .sort();

  const template = await readFile(TEMPLATE, "utf8");
  const hash = createHash("sha256").update(template);
  for (const file of files) hash.update(file).update(await readFile(path.join(output, file)));

  const urls = files.map((file) => `/${file.replace(/(^|\/)index\.html$/, "$1")}`);
  const worker = template
    .replace("__VERSION__", hash.digest("hex").slice(0, 12))
    .replace("__URLS__", JSON.stringify(urls, null, 2));
  await writeFile(path.join(output, "sw.js"), worker);
}
