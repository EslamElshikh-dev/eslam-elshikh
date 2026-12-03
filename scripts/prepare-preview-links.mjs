import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const origin = "https://www.eslam-elshikh.com";
const locations = xml => new Set(Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]));

// A PR can introduce canonical URLs that do not yet exist on the live domain.
// Keep all existing production URLs and third-party destinations in the live HTTP scan.
export async function preparePreviewLinks({urls, liveXml, candidateXml, directory}) {
  const live = locations(liveXml), candidate = locations(candidateXml);
  if (!live.has(origin + "/") || !candidate.has(origin + "/")) throw new Error("Invalid production or candidate sitemap");
  const newRoutes = new Map();
  for (const location of candidate) {
    if (live.has(location)) continue;
    const url = new URL(location);
    if (url.origin !== origin || !url.pathname.endsWith("/") || url.search || url.hash) continue;
    const file = resolve(directory, "." + url.pathname, "index.html");
    const page = await readFile(file, "utf8");
    if (!page.includes('<link rel="canonical" href="' + location + '">') || !/<h1\b/.test(page)) {
      throw new Error("Invalid preview page for " + location);
    }
    const fragments = new Set(Array.from(page.matchAll(/\b(?:id|name)="([^"]+)"/g), match => match[1]));
    newRoutes.set(location, {file: pathToFileURL(file).href, fragments});
  }
  const mapped = urls.split("\n").map(line => {
    if (!line.startsWith(origin + "/")) return line;
    const url = new URL(line);
    const local = !url.search && newRoutes.get(url.origin + url.pathname);
    if (!local) return line;
    if (url.hash && !local.fragments.has(decodeURIComponent(url.hash.slice(1)))) throw new Error("Missing preview fragment " + line);
    return local.file + url.hash;
  });
  return {urls: mapped.join("\n"), routes: Array.from(newRoutes.keys())};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [inventory, dist] = process.argv.slice(2);
  const response = await fetch(origin + "/sitemap.xml", {signal: AbortSignal.timeout(20000)});
  if (!response.ok) throw new Error("Live sitemap returned HTTP " + response.status);
  const [urls, liveXml, candidateXml] = await Promise.all([
    readFile(inventory, "utf8"), response.text(), readFile(resolve(dist, "sitemap.xml"), "utf8")
  ]);
  const result = await preparePreviewLinks({urls, liveXml, candidateXml, directory: dist});
  await writeFile(inventory, result.urls);
  console.log("Canonical routes checked in the pull request build:", result.routes);
}
