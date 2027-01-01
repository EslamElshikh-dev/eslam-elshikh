import originals from "./portfolio-work.json" with { type: "json" };
import { caseStudies } from "./case-studies.mjs";
import { mapsProjects, categoryEn } from "./google-maps-work.mjs";

// Preserve the archive's permanent keys, former domains and non-website work.
// A profile with a related website belongs on the same directory row.
const entries = structuredClone(originals.entries);
const byUrl = new Map();
for (const entry of entries) {
  for (const link of entry.links) byUrl.set(link.url, entry);
}

function addEntry(url, title, sector, tag, label) {
  const entry = { key: url.replace(/^https:\/\//, "").replace(/\/$/, ""), url, title, sector,
    tags: [tag], links: [{ url, label }] };
  entries.push(entry);
  byUrl.set(url, entry);
  return entry;
}

for (const study of caseStudies) {
  if (study.status !== "published" || byUrl.has(study.liveUrl)) continue;
  addEntry(study.liveUrl, { ar: study.title, en: study.englishName },
    { ar: study.sector, en: study.englishSector }, "web", { ar: "الموقع", en: "Website" });
}
const mapsLabel = { ar: "ملف الخرائط", en: "Google Maps listing" };
for (const profile of mapsProjects) {
  if (byUrl.has(profile.url)) continue;
  const entry = byUrl.get(profile.website);
  if (entry) {
    // Keep the original archive fragment when a listing gains its first website.
    if (profile.directoryKey) entry.key = profile.directoryKey;
    if (!entry.tags.includes("maps")) entry.tags.push("maps");
    entry.links.push({ url: profile.url, label: mapsLabel });
  } else {
    addEntry(profile.url, { ar: profile.title, en: profile.title },
      { ar: profile.category, en: categoryEn[profile.category] || "Local services" }, "maps", mapsLabel);
  }
}

export default { ...originals, entries };
