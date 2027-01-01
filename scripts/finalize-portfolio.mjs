import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { site } from "../src/content.mjs";
import { portfolioArchive, portfolioRevision, portfolioScripts, portfolioStyles } from "../src/portfolio-studio.mjs";
import { webProjects } from "../src/portfolio-registry.mjs";

const out = process.argv[2] || "dist";
const absolute = path => new URL(path, site.url).href;
const entities = { "&": "&amp;", '"': "&quot;", "'": "&#39;", "<": "&lt;", ">": "&gt;" };
const esc = value => String(value).replace(/[&"'<>]/g, match => entities[match]);
const schemaPattern = /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/;
const breadcrumbSchema = items => ({
  "@type": "BreadcrumbList", "@id": absolute(items.at(-1).path) + "#breadcrumb",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem", position: index + 1, name: item.name, item: absolute(item.path)
  }))
});

// Both pages share the existing header, footer, map and language controls from the site generator.
function render(template, english, page, archive) {
  const galleryPath = english ? "/en/projects/" : "/projects/";
  const url = absolute(page.path);
  const source = template.match(schemaPattern);
  const headEnd = template.indexOf("</head>");
  if (!source || headEnd < 0) throw new Error("Portfolio template has no head or schema");
  const graph = JSON.parse(source[2]);
  const current = graph["@graph"].find(node => node["@id"] === absolute(galleryPath) + "#webpage");
  const collection = graph["@graph"].find(node => node["@id"] === absolute(galleryPath) + "#collection");
  if (!current || !collection) throw new Error("Missing gallery identity in " + galleryPath);
  const original = current.url;
  if (archive) {
    graph["@graph"] = graph["@graph"].filter(node => node === current || !node["@id"]?.startsWith(original + "#"));
    graph["@graph"].push(...page.schema);
  } else {
    collection.inLanguage = current.inLanguage;
    collection.hasPart = { "@id": original + "archive/#collection" };
    collection.dateModified = [collection.dateModified, portfolioRevision].sort().at(-1);
  }
  Object.assign(current, {
    "@id": url + "#webpage", url, name: page.title, description: page.description,
    breadcrumb: { "@id": url + "#breadcrumb" },
    dateModified: archive ? portfolioRevision : collection.dateModified
  });

  const title = esc(page.title), description = esc(page.description);
  let head = template.slice(0, headEnd).replace(schemaPattern, "")
    .replace(/<title>[^<]*<\/title>/, "<title>" + title + "</title>")
    .replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*/g, "$1" + description)
    .replace(/(<meta (?:name|property)="(?:og:title|twitter:title|og:image:alt|twitter:image:alt)" content=")[^"]*/g, "$1" + title);
  let rest = template.slice(headEnd);
  if (archive) {
    for (const path of ["/projects/", "/en/projects/"]) {
      head = head.replaceAll('"' + absolute(path) + '"', '"' + absolute(path + "archive/") + '"');
    }
    const alternate = english ? "/projects/" : "/en/projects/";
    for (const name of ["language-switch", "mobile-language"]) {
      const anchor = 'class="' + name + '" href="' + alternate;
      if (!rest.includes(anchor + '"')) throw new Error("Missing alternate link in " + galleryPath);
      rest = rest.replace(anchor + '"', anchor + 'archive/"');
    }
    const bodyStart = rest.indexOf('<main id="main">');
    const mapStart = rest.indexOf('<section class="business-map-section"', bodyStart);
    if (bodyStart < 0 || mapStart < bodyStart) throw new Error("Missing main or map in " + galleryPath);
    rest = rest.slice(0, bodyStart) + '<main id="main">' + page.body + rest.slice(mapStart);
    head = head.replace(/^\s*<link rel="stylesheet" href="\/assets\/css\/(?:maps-exhibition|crm-studio)\.css[^"]*">/gm, "");
  }
  const styles = portfolioStyles.map(href => '<link rel="stylesheet" href="' + esc(href) + '">').join("\n");
  const scripts = portfolioScripts.map(src => '<script src="' + esc(src) + '" defer></script>').join("");
  const schema = '<script type="application/ld+json">' + JSON.stringify(graph).replaceAll("<", "\\u003c") + "</script>";
  return head.trimEnd() + "\n" + styles + "\n" + schema + "\n" + rest.replace("</body>", scripts + "</body>");
}

for (const english of [false, true]) {
  const galleryPath = english ? "/en/projects/" : "/projects/";
  const file = join(out, galleryPath, "index.html");
  const template = await readFile(file, "utf8");
  const gallery = {
    path: galleryPath,
    title: english ? "Eslam Elshikh’s Portfolio | Websites, Systems, Ads and Local SEO" : "أعمال إسلام الشيخ | مواقع وأنظمة وإعلانات وسيو محلي",
    description: english
      ? "Explore websites, systems, local SEO and advertising work by Eslam Elshikh, including " + webProjects.length + " case studies, systems built from scratch, Google Maps work and dated performance evidence."
      : "استعرض أعمال إسلام الشيخ في تطوير المواقع والأنظمة والإعلانات والسيو المحلي، مع " + webProjects.length + " دراسة حالة وأمثلة لأنظمة بناها من الصفر، مع أدلة الخرائط والأداء بتاريخها ومصدرها."
  };
  const archive = portfolioArchive(english, {esc, absolute, breadcrumbSchema});
  const archiveFile = join(out, archive.path, "index.html");
  await mkdir(dirname(archiveFile), {recursive: true});
  await writeFile(archiveFile, render(template, english, archive, true));
  await writeFile(file, render(template, english, gallery, false));
}
