import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { preparePreviewLinks } from "./prepare-preview-links.mjs";
import { caseStudies, caseHref } from "../src/case-studies.mjs";
import { mapsProjects } from "../src/content.mjs";
import scope from "../src/portfolio-scope.json" with { type: "json" };
import work from "../src/portfolio-work.json" with { type: "json" };

test("new canonical URLs are checked against the PR build without hiding invalid or existing live URLs", async () => {
  const origin = "https://www.eslam-elshikh.com";
  const candidate = origin + "/projects/archive/";
  const existing = origin + "/projects/";
  const absent = origin + "/missing/";
  const external = "https://example.org/portfolio/";
  const urls = [candidate, candidate + "#selected-work", existing, absent, candidate + "?page=1", external];
  const liveXml = "<urlset><url><loc>" + origin + "/</loc></url><url><loc>" + existing + "</loc></url></urlset>";
  const candidateXml = await readFile("dist/sitemap.xml", "utf8");
  const result = await preparePreviewLinks({urls: urls.join("\n"), liveXml, candidateXml, directory: "dist"});
  const file = pathToFileURL(resolve("dist/projects/archive/index.html")).href;
  assert.deepEqual(result.urls.split("\n"), [file, file + "#selected-work", ...urls.slice(2)]);
  await assert.rejects(preparePreviewLinks({urls: "", liveXml: "", candidateXml, directory:"dist"}));
  await assert.rejects(preparePreviewLinks({urls: candidate + "#missing", liveXml, candidateXml, directory:"dist"}));
});

for (const lang of ["ar", "en"]) {
  test(lang + " portfolio keeps old case routes and exposes every new record in plain HTML", async () => {
    const folder = lang === "en" ? "dist/en/projects/" : "dist/projects/";
    const [gallery, archive] = await Promise.all([
      readFile(folder + "index.html", "utf8"), readFile(folder + "archive/index.html", "utf8")
    ]);
    for (const study of caseStudies) {
      const href = caseHref(study, lang === "en");
      assert.ok(gallery.includes('href="' + href + '"'), href);
    }
    for (const id of ["work-hero-title", "featured-work", "work-gallery"]) {
      assert.ok(gallery.includes('id="' + id + '"'), id);
    }
    for (const profile of mapsProjects) assert.ok(archive.includes('cid=' + profile.cid + '"'), profile.cid);
    for (const link of scope.profileLinks) assert.ok(archive.includes('href="' + link.url.replaceAll("&", "&amp;") + '"'), link.url);
    const graph = JSON.parse(archive.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])["@graph"];
    assert.equal((archive.match(/<h1\b/g) || []).length, 1);
    for (const [id, content, items] of [
      ["#directory-list", work.entries, /<li id="(work-[0-9a-f]+)"/g],
      ["#delivery-studies", work.cases, /<article id="(case-[\w-]+)"/g]
    ]) {
      const list = graph.find(entity => entity["@id"]?.endsWith(id));
      assert.equal(list.numberOfItems, content.length);
      const ids = Array.from(archive.matchAll(items), match => match[1]);
      assert.equal(new Set(ids).size, content.length);
      assert.deepEqual(list.itemListElement.map(row => new URL(row.url).hash.slice(1)), ids);
      assert.deepEqual(list.itemListElement.map(row => row.name), content.map(row => row.title[lang]));
    }
    for (const [section, rows] of [["systems", scope.systems], ["ads", scope.advertising]]) {
      for (const row of rows) assert.ok(archive.includes('id="scope-' + section + '-' + row.id + '"'), row.id);
    }
  });
}
