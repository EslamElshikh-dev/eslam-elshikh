import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { preparePreviewLinks } from "./prepare-preview-links.mjs";
import { portfolioEvidenceRevision, renderPortfolioResults } from "../src/portfolio-results.mjs";
import { verifiedCaseResults } from "../src/verified-case-results.mjs";
import { caseStudies, caseHref } from "../src/case-studies.mjs";
import { mapsProjects } from "../src/content.mjs";
import scope from "../src/portfolio-scope.json" with { type: "json" };
import work from "../src/portfolio-directory.mjs";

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

test("portfolio result charts retain their period proportions using external CSS", async () => {
  const css = await readFile("assets/css/portfolio-studio.css", "utf8");
  const widths = new Map(Array.from(css.matchAll(/\.pf-result-track i\[data-pf-value="(\d+)"\]\s*\{\s*inline-size:\s*(\d+)%;\s*\}/g), match => [Number(match[1]), Number(match[2])]));
  assert.equal(widths.size, 101, "the stylesheet must support every whole percentage from 0 to 100");
  for (let value = 0; value <= 100; value++) assert.equal(widths.get(value), value);

  const esc = value => String(value).replace(/[&<>"']/g, character => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[character]);
  const sama = verifiedCaseResults["sama-scan"];
  const tawod = verifiedCaseResults["tawod-contracting"];
  for (const english of [false, true]) {
    for (const mapsOnly of [false, true]) {
      const html = renderPortfolioResults({english, mapsOnly, esc});
      assert.doesNotMatch(html, /\sstyle\s*=|<style\b/i, "a strict CSP must not remove chart proportions");
      const values = Array.from(html.matchAll(/<i data-pf-value="(\d+)"><\/i>/g), match => Number(match[1]));
      const metrics = mapsOnly ? sama.metrics.slice(1) : [...sama.metrics.slice(1), tawod.metrics[1], tawod.metrics[3]];
      assert.equal(values.length, metrics.length * 2);
      metrics.forEach((metric, index) => {
        const largest = Math.max(metric.before, metric.after, 1);
        [metric.before, metric.after].forEach((amount, period) => {
          const value = values[index * 2 + period];
          assert.ok(value >= 0 && value <= 100, "bar values stay within the supported range");
          const renderedWidth = widths.get(value);
          assert.ok(Math.abs(renderedWidth - 100 * amount / largest) <= 0.5,
            `${metric.label[english ? 1 : 0]}: CSS must represent ${amount} relative to ${largest}`);
          const visibleValue = new Intl.NumberFormat(english ? "en-GB" : "ar-SA", {maximumFractionDigits: 2}).format(amount) + (metric.type === "rate" ? "%" : "");
          assert.ok(html.includes(`<bdi>${esc(visibleValue)}</bdi>`), "source metric values remain visible");
        });
      });
      for (const report of mapsOnly ? [sama] : [sama, tawod]) {
        assert.ok(html.includes(esc(report.before.label[english ? 1 : 0])));
        assert.ok(html.includes(esc(report.after.label[english ? 1 : 0])));
      }
    }
  }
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
    for (const id of ["work-hero-title", "featured-work", "work-gallery", "work-results"]) {
      assert.ok(gallery.includes('id="' + id + '"'), id);
    }
    assert.ok(archive.includes('id="search-context"'));
    for (const edition of ["sama", "kermez", "tawod"]) {
      assert.ok(gallery.includes('data-pf-journey="' + edition + '"'), edition);
    }
    const mapsPath = lang === "en" ? "dist/en/google-maps-projects/" : "dist/google-maps-projects/";
    const maps = await readFile(mapsPath + "index.html", "utf8");
    assert.ok(maps.includes('id="work-results"'));
    assert.ok(maps.includes('id="map-1261352523102444104"'));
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

test("every English case renders its individually documented outcome", async () => {
  const outcomes = new Set();
  for (const study of caseStudies) {
    const html = await readFile("dist" + caseHref(study, true) + "index.html", "utf8");
    const output = html.match(/<section class="case-output" id="output">[\s\S]*?<\/h2><p>([\s\S]*?)<\/p>/)?.[1];
    assert.ok(output, study.slug);
    assert.ok(study.englishOutcome?.length > 40, study.slug);
    assert.equal(output.replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"'), study.englishOutcome);
    assert.ok(!outcomes.has(output), study.slug);
    outcomes.add(output);
  }
});

for (const english of [false, true]) {
  const prefix = english ? "/en" : "";
  test((english ? "English" : "Arabic") + " discovery and source links are present before scripts run", async () => {
    const load = route => readFile("dist" + prefix + route + "index.html", "utf8");
    const archive = await load("/projects/archive/");
    const home = await load("/");
    const routes = [
      ["/local-seo/riyadh/", "/projects/kermez-cafe/"],
      ["/local-seo/riyadh/", "/projects/abu-ghaith-haddad-riyadh/"],
      ["/services/web-development/", "/projects/aqeq-alsharq-store/"],
      ["/services/seo/", "/projects/naqada-directory/"],
      ["/services/web-development/", "/projects/bowdy-labs/"],
      ["/services/crm-systems/", "/products/sama-scan-control-center/"],
      ["/services/web-development/", "/projects/maqliya/"],
      ["/services/web-development/", "/projects/yasser-abdelhakeem/"]
    ];
    assert.ok(home.includes('href="' + prefix + '/projects/archive/"'));
    for (const [service, study] of routes) {
      const link = 'href="' + prefix + study + '"';
      assert.ok(archive.includes(link), study);
      assert.ok((await load(service)).includes(link), service + " to " + study);
    }
    for (const study of caseStudies.filter(item => item.sourceLinks)) {
      const html = await load("/projects/" + study.slug + "/");
      const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])["@graph"];
      const work = graph.find(node => node["@type"] === "CreativeWork");
      assert.equal(work.dateModified, html.includes('id="search-evidence"') ? portfolioEvidenceRevision : study.reviewedAt);
      assert.ok(work.author["@id"].endsWith("/#person"));
      assert.equal(work.about.url, study.liveUrl);
      assert.equal(work.about["@type"], "WebSite");
      assert.notEqual(work.about.url, work.author["@id"]);
      for (const source of study.sourceLinks) {
        assert.ok(work.citation.includes(source.url) && html.includes('href="' + source.url + '"'), source.url);
      }
    }
  });
}

test("portfolio counters, gallery cards and public listings have one source", async () => {
  const { site } = await import("../src/content.mjs");
  const { professionalCredentials, selectedWorkSlugs } = await import("../src/professional-identity.mjs");
  const { galleryProjects } = await import("../src/web-projects.mjs");
  const { mapsArchive } = await import("../src/google-maps-work.mjs");
  const totals = [professionalCredentials.length, selectedWorkSlugs.length, mapsProjects.length, caseStudies.length];
  const { portfolioStats } = await import("../src/portfolio-stats.mjs");
  assert.deepEqual(portfolioStats(site).map(stat => Number(stat.value)), totals);
  const allCids = [...mapsProjects, ...mapsArchive].map(item => item.cid);
  assert.equal(new Set(allCids).size, allCids.length);
  assert.deepEqual(new Set(galleryProjects.map(item => item.liveUrl)), new Set(caseStudies.map(item => item.liveUrl)));
  const urls = new Set(work.entries.flatMap(row => row.links.map(link => link.url)));
  for (const study of caseStudies.filter(item => item.status === "published")) {
    assert.ok(urls.has(study.liveUrl), study.slug);
  }
  for (const item of mapsProjects) {
    assert.ok(urls.has(item.url), item.title);
    assert.equal(new URL(item.url).searchParams.get("cid"), item.cid);
    assert.ok(item.image || item.imageKind === "profile-card");
  }
  for (const prefix of ["dist/", "dist/en/"]) {
    const load = path => readFile(prefix + path + "index.html", "utf8");
    const [home, sites, maps] = await Promise.all([load(""), load("projects/"), load("google-maps-projects/")]);
    const stats = home.match(/class="container stats-bar[^>]*>(.*?)<\/div>/s)?.[1] || "";
    assert.deepEqual([...stats.matchAll(/<strong[^>]*>(\d+)<\/strong>/g)].map(match => Number(match[1])), totals);
    assert.equal((sites.match(/ data-work-card /g) || []).length, caseStudies.length);
    assert.equal((maps.match(/ data-proof-card /g) || []).length, mapsProjects.length);
    const graph = JSON.parse(maps.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])["@graph"];
    const list = graph.find(item => item["@id"]?.endsWith("#proof-list"));
    assert.equal(list.numberOfItems, mapsProjects.length);
    for (const { item } of list.itemListElement) {
      assert.ok(maps.includes('id="' + new URL(item["@id"]).hash.slice(1) + '"'));
      assert.ok(!item.image?.includes("undefined"));
    }
  }
});
