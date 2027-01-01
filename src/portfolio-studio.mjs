import { createHash } from "node:crypto";
import work from "./portfolio-directory.mjs";
import scope from "./portfolio-scope.json" with { type: "json" };
import { caseStudies, caseByUrl, caseHref } from "./case-studies.mjs";
import { mapsProjects, projects } from "./content.mjs";
import { products } from "./products.mjs";
import { webProjects, projectAudit } from "./portfolio-registry.mjs";
import { portfolioEvidenceRevision, renderDirectoryEvidence, renderMarketSamples } from "./portfolio-results.mjs";

// Link wording was reviewed separately from the dated public-evidence snapshot.
export const portfolioRevision = [portfolioEvidenceRevision, projectAudit.registryUpdatedAt].sort().at(-1);
export const portfolioStylesRevision = "20270101.1";
export const portfolioStyles = [`/assets/css/portfolio-studio.css?v=${portfolioStylesRevision}`];
export const portfolioScripts = ["/assets/js/portfolio-studio.js?v=20261204.1"];
const media = "/assets/projects/studio/";
const archivePath = english => english ? "/en/projects/archive/" : "/projects/archive/";
const language = english => english ? "en" : "ar";
const number = (value, english) => new Intl.NumberFormat(english ? "en" : "ar-EG").format(value);

const editions = [
  {
    id: "sama", slug: "sama-scan", mapCid: "249734721661275541", name: ["سما سكان", "Sama Scan"], photo: "sama-exterior.webp",
    front: ["أمام المريض", "Patient website"], team: ["داخل الاستقبال", "Reception desk"],
    note: ["يختار المريض نوع الفحص ويطلب موعدًا من الموقع.", "Patients choose an examination and request an appointment on the website."]
  },
  {
    id: "kermez", slug: "kermez-cafe", mapCid: "11638879468923755595", name: ["كرمز كافيه", "Kermez Café"], photo: "kermez-coffee.webp",
    front: ["أمام الزائر", "Café website"], team: ["داخل المقهى", "Café operations"],
    note: ["يتصفّح الزائر المنيو ويصل إلى مسار الاستفسار عن الحجز.", "Guests browse the menu and can send a booking enquiry."]
  },
  {
    id: "tawod", slug: "tawod-contracting", mapCid: "10137711914490617617", name: ["تعاود", "Tawod"], photo: "tawod-site.webp",
    front: ["أمام العميل", "Client website"], team: ["داخل المبيعات", "Sales workspace"],
    note: ["يستعرض العميل خدمات المقاولات ويطلب عرض سعر للمشروع.", "Clients review contracting services and can request a project quote."]
  }
];

const dimensions = {
  "/assets/case-results/sama-current-20261010.webp": [1348, 926],
  "/assets/case-results/tawod-current-20261010.webp": [1348, 926],
  "/assets/projects/kermez-home-20261007.webp": [1348, 926],
  "/assets/products/sama-overview.webp": [1200, 750],
  "/assets/products/kermez-overview-20261007.webp": [1348, 926],
  "/assets/products/tawod-overview-20261010.webp": [1363, 936],
  [media + "sama-exterior.webp"]: [960, 719],
  [media + "tawod-site.webp"]: [960, 540],
  [media + "kermez-coffee.webp"]: [570, 636],
  [media + "maqliya-menu.webp"]: [720, 900]
};

function picture(src, alt, esc, className, priority = "lazy") {
  const [width, height] = dimensions[src];
  const eager = priority !== "lazy";
  return `<img class="${className}" src="${src}" width="${width}" height="${height}" alt="${esc(alt)}" loading="${eager ? "eager" : "lazy"}" decoding="${eager ? "sync" : "async"}"${priority === "high" ? ' fetchpriority="high"' : ""}>`;
}

function evidenceUrl(url, english) {
  const target = new URL(url);
  if (!["eslam-elshikh.com", "www.eslam-elshikh.com"].includes(target.hostname)) return url;
  const path = target.pathname.replace(/^\/en(?=\/)/, "");
  return (english ? "/en" : "") + path + target.search + target.hash;
}

function primaryStudies(english, esc) {
  const lang = language(english);
  const index = Number(english);
  return editions.map((edition, position) => {
    const study = caseStudies.find(item => item.slug === edition.slug);
    const product = products.find(item => item.slug === study.productSlug);
    const demoNote = english ? "Published product tour with demonstration data." : "لقطة من جولة المنتج المنشورة ببيانات توضيحية.";
    const sides = [
      { side: "front", label: edition.front[index], src: study.image, url: study.liveUrl, note: edition.note[index] },
      { side: "team", label: edition.team[index], src: product.image, url: `${english ? "/en" : ""}/products/${product.slug}/`, note: product.workflow.slice(1, 3).map(step => step[lang]).join(" · ") + ". " + demoNote }
    ];
    const slides = sides.map(({side, label, src, url, note}) => `<figure class="pf-sheet pf-sheet-${side}" data-pf-side="${side}" data-label="${esc(label)}" data-note="${esc(note)}" data-url="${esc(url)}" aria-hidden="${side !== "front"}">
        <span class="pf-chrome" aria-hidden="true"><i></i><i></i><i></i></span>
        ${picture(src, edition.name[index] + " · " + label + (side === "team" ? (english ? " · demonstration data" : " · بيانات توضيحية") : ""), esc, "pf-screen", position === 0 ? (side === "front" ? "high" : "eager") : "lazy")}
      </figure>`).join("");
    const listing = mapsProjects.find(item => item.cid === edition.mapCid);
    const links = [
      { role: ["كيف يجده العميل", "Discovery"], label: ["الملف على خرائط Google", "Google Maps profile"], url: listing.url },
      { role: ["ما يراه الزائر", "Website"], label: edition.front, url: study.liveUrl },
      { role: ["كيف يعمل الفريق", "Operations"], label: edition.team, url: sides[1].url }
    ];
    const journey = `<ol class="pf-journey" data-pf-journey="${edition.id}" aria-label="${esc(edition.name[index])}"${position ? " hidden" : ""}>${links.map(item => `<li><a href="${esc(item.url)}"><small>${item.role[index]}</small><strong>${esc(item.label[index])}</strong></a></li>`).join("")}<li class="pf-journey-case"><a href="${caseHref(study, english)}">${english ? "Case study" : "دراسة الحالة"}</a></li></ol>`;
    return {edition, study, sides, journey, title: edition.name[index], html: `<div class="pf-scene pf-scene-${edition.id}" data-pf-scene="${edition.id}" data-name="${esc(edition.name[index])}" data-face="front"${position ? " hidden" : ""}>
      ${picture(media + edition.photo, "", esc, "pf-atmosphere")}<span class="pf-optic" aria-hidden="true"></span>${slides}</div>`};
  });
}

export function renderPortfolioOpening({english = false, esc, icon}) {
  const t = (ar, en) => english ? en : ar;
  const prefix = english ? "/en" : "";
  const editions = primaryStudies(english, esc);
  const initial = editions[0];
  const archive = archivePath(english);
  const legacyNames = english ? ["Tawod", "Bowdy Labs", "Sama Scan"] : ["تعاود", "باودي لابز", "سما سكان"];
  return `<section class="pf-cover" aria-labelledby="work-hero-title" data-pf-hero>
    <div class="container pf-cover-grid">
      <div class="pf-intro"><nav class="breadcrumbs" aria-label="${t("مسار التنقل","Breadcrumb")}"><a href="${prefix}/">${t("الرئيسية","Home")}</a>${icon("chevron")}<span>${t("الأعمال","Work")}</span></nav>
        <p class="pf-kicker">${t("معرض أعمال إسلام الشيخ","Eslam Elshikh’s portfolio")}</p>
        <h1 id="work-hero-title">${t("أبني الموقع والنظام","I build the website")}<br><em>${t("من أول سطر.","and the system behind it.")}</em></h1>
      </div>
      <section class="pf-lens" data-pf-lens data-project="sama" aria-labelledby="pf-lens-title">
        <div class="pf-lens-top"><h2 id="pf-lens-title">${t("داخل المشروع","Inside the project")}</h2>
          <div class="pf-picks pf-js" role="group" aria-label="${t("اختر مشروعًا","Choose a project")}">${editions.map(({edition,title},i)=>`<button type="button" data-pf-pick="${edition.id}" aria-pressed="${i===0}">${esc(title)}</button>`).join("")}</div></div>
        <div class="pf-stage">${editions.map(item=>item.html).join("")}</div>
        <div class="pf-lens-controls"><div class="pf-faces pf-js" role="group" aria-label="${t("جانب المشروع","Project view")}">${initial.sides.map(({side,label},i)=>`<button type="button" data-pf-face="${side}" aria-pressed="${i===0}">${esc(label)}</button>`).join("")}<button type="button" data-pf-face="both" aria-pressed="false">${t("قارن","Compare")}</button></div>
          <button type="button" class="pf-zoom pf-js" data-pf-zoom aria-haspopup="dialog">${icon("search")} ${t("تكبير اللقطة","Enlarge image")}</button></div>
        <div class="pf-lens-foot"><p data-pf-caption aria-live="polite">${esc(initial.sides[0].note)}</p><div><a data-pf-source href="${initial.study.liveUrl}">${t("فتح المصدر","View source")}</a><a data-pf-second-source hidden href="${initial.sides[1].url}">${t("جولة النظام","Product tour")}</a></div></div>
        ${editions.map(item => item.journey).join("")}
        <noscript><ul class="pf-static-tours">${editions.map(({title,sides})=>`<li>${esc(title)} · ${sides.map(s=>`<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(" · ")}</li>`).join("")}</ul></noscript>
        <dialog class="pf-dialog" data-pf-dialog aria-labelledby="pf-dialog-title"><div class="pf-light">
          <div class="pf-light-head"><div><h2 id="pf-dialog-title"></h2><p data-pf-dialog-note></p></div><button type="button" data-pf-close autofocus>${t("إغلاق","Close")}</button></div>
          <div class="pf-light-image" data-pf-viewport tabindex="0" role="region" aria-label="${t("الصورة المكبّرة","Enlarged image")}"><figure><img data-pf-image alt=""><figcaption></figcaption></figure><figure hidden><img data-pf-image alt=""><figcaption></figcaption></figure></div>
          <div class="pf-light-foot"><button type="button" data-pf-size aria-pressed="false" data-fit="${t("ملاءمة الشاشة","Fit to screen")}" data-original="${t("الحجم الأصلي","Actual size")}">${t("الحجم الأصلي","Actual size")}</button><a data-pf-proof href="${initial.study.liveUrl}">${t("عرض المصدر","View source")}</a><a data-pf-second-proof href="${initial.sides[1].url}" hidden>${t("جولة النظام","Product tour")}</a></div></div></dialog>
      </section>
      <div class="pf-intro-copy">
        <p class="pf-lead">${t("أصمّم وأبرمج المواقع والأنظمة من الصفر، وأهيّئ ملفات الأنشطة على خرائط Google. افتح مشروعًا لترى كيف يجدك العميل، وكيف يتابع فريقك طلبه.", "I design and code websites and systems from scratch, and set up and improve Google Business Profiles. Open a project to see how customers discover the business and how the team handles their requests.")}</p>
        <div class="pf-actions"><a class="button" href="#work-results">${t("شاهد النتائج بالأرقام","See the measured results")}</a><a class="pf-text-link" href="${archive}#all-work">${t("الأرشيف الكامل","Work directory")} <b>${number(work.entries.length, english)}</b></a></div>
        <nav class="pf-legacy" aria-label="${t("مجموعات الأعمال","Portfolio collections")}">
          <a href="#work-gallery">${number(webProjects.length,english)} ${t("دراسة موقع","website case studies")}</a>
          <a href="${prefix}/google-maps-projects/">${number(mapsProjects.length,english)} ${t("ملف خرائط","Maps profiles")}</a>
          <a href="${prefix}/products/">${number(products.length, english)} ${t("جولات للمنتجات","product tours")}</a></nav>
      </div>
    </div>
    <nav class="container pf-stories-link" aria-label="${t("قصص المشاريع","Project stories")}"><a href="#featured-work">${t("قصص المشاريع","Project stories")}</a><a href="${archive}#search-context">${t("المنافسة في نتائج البحث","Competition in web results")}</a>${projects.slice(0,3).map((project,i)=>`<a href="#featured-work" data-work-jump="${project.slug}">${legacyNames[i]}</a>`).join("")}</nav>
  </section>`;
}

const covers = {
  sama: ["sama-exterior.webp", "مدخل مركز سما سكان بالرياض", "Entrance to Sama Scan in Riyadh", "/assets/case-results/sama-current-20261010.webp"],
  tawod: ["tawod-site.webp", "صورة موقع البناء من واجهة تعاود", "Construction site photographed for the Tawod website", "/assets/case-results/tawod-current-20261010.webp"],
  maqliya: ["maqliya-menu.webp", "وجبة من منيو مقلية", "A dish from the Maqliya menu"],
  kermez: ["kermez-coffee.webp", "سبانش لاتيه من منيو كرمز", "Iced Spanish latte from the Kermez menu", "/assets/products/kermez-overview-20261007.webp"]
};

function caseCard(item, english, esc) {
  const lang = language(english), t = (ar,en) => english ? en : ar;
  const cover = covers[item.id];
  const proof = item.links.map(l=>`<a href="${esc(evidenceUrl(l.url,english))}">${esc(l.label[lang])}</a>`).join("");
  const art = cover ? `<figure class="pf-case-art art-${item.id}">${picture(media+cover[0],cover[english?2:1],esc,"pf-case-photo")}${cover[3] ? `<span class="pf-inset">${picture(cover[3],"",esc,"pf-case-inset")}</span>` : ""}</figure>` : "";
  return `<article id="case-${item.id}" class="pf-case" data-pf-case="${item.tags.join(" ")}" data-featured="${item.featured}">${art}
    <div class="pf-case-copy"><p class="pf-sector">${esc(item.sector[lang])}</p><h3>${esc(item.title[lang])}</h3><p>${esc(item.intro[lang])}</p>
    <ul class="pf-tags">${item.tags.map(key=>`<li>${esc(work.labels[key][lang])}</li>`).join("")}</ul>
    <details><summary>${t("تفاصيل التنفيذ","Delivery details")}</summary><dl><dt>${t("احتياج النشاط","Business need")}</dt><dd>${esc(item.need[lang])}</dd><dt>${t("دوري في المشروع","My role")}</dt><dd>${esc(item.work[lang])}</dd></dl></details>
    <div class="pf-links">${proof}</div></div></article>`;
}

function recordId(entry) {
  return "work-" + createHash("sha256").update(entry.key).digest("hex").slice(0,12);
}

const scopeGroups = [
  {tag:"systems", rows:scope.systems, title:{ar:"الأنظمة ولوحات التشغيل",en:"Systems and operations tools"}},
  {tag:"ads", rows:scope.advertising, title:{ar:"أعمال الإعلانات",en:"Advertising work"}}
];
const entriesByKey = new Map(work.entries.map(entry=>[entry.key,entry]));
const sourceLabels = {
  product: {ar:"جولة النظام", en:"Product tour"},
  "product-index": {ar:"جولات المنتجات", en:"Product tours"},
  "public-menu": {ar:"المنيو المنشور", en:"Public menu"},
  "source-code": {ar:"المصدر البرمجي", en:"Source code"},
  context: {ar:"موقع المشروع", en:"Project website"}
};
function renderScope(english, esc) {
  const lang = language(english), t = (ar,en) => english ? en : ar;
  return `<section class="pf-section pf-scopes" id="work-scope"><h2>${t("الأنظمة والإعلانات","Systems and advertising")}</h2>
    <p>${t("صممت وبرمجت الأنظمة من الصفر، من شكل الواجهة إلى ما يحتاجه الفريق في عمله اليومي. اختر نظامًا لمراجعة نطاقه وجولته.", "I designed and coded these systems from scratch, from their interfaces to the team's daily work. Choose a system for its scope and tour.")}</p>
    <div>${scopeGroups.map(group=>`<details id="scope-${group.tag}"${group.tag === "systems" ? " open" : ""}><summary>${group.title[lang]} <small>${number(group.rows.reduce((sum, row) => sum + (row.count ?? 1), 0), english)}</small></summary><ul>${group.rows.map(item=>{
      const entry = entriesByKey.get(item.entryKey);
      return `<li id="scope-${group.tag}-${item.id}"><span class="pf-sector">${item.owner ? esc(item.owner[lang]) + " · " : ""}${esc(scope.stages[item.stage][lang])}${item.count ? " · " + number(item.count,english) : ""}</span>
        ${item.title ? `<h3>${esc(item.title[lang])}</h3>` : ""}<p>${esc(item.scope[lang])}</p><div class="pf-links">
        ${item.url ? `<a href="${esc(evidenceUrl(item.url,english))}">${esc(sourceLabels[item.sourceType]?.[lang] ?? t("رابط المشروع","Project link"))}</a>` : ""}${entry ? `<a href="#${recordId(entry)}">${t("سجل النشاط","Directory entry")}</a>` : ""}</div></li>`;
    }).join("")}</ul></details>`).join("")}</div></section>`;
}

function directoryRow(entry, english, esc) {
  const lang = language(english), t = (ar,en) => english ? en : ar;
  const links = new Map(entry.links.map(link=>[evidenceUrl(link.url,english),link.label[lang]]));
  const oldStudy = entry.links.map(link=>caseByUrl.get(link.url)).find(Boolean);
  if (oldStudy) links.set(caseHref(oldStudy,english), t("دراسة المشروع","Project case study"));
  const oldDomains = entry.formerDomains?.length ? `<small class="pf-former">${t("عنوان سابق","Former address")} · <bdi>${esc(entry.formerDomains.join(", "))}</bdi></small>` : "";
  const services = new Set(entry.tags);
  for (const dest of scope.profileLinks.filter(link => link.entryKey === entry.key)) {
    links.set(dest.url, dest.label[lang]);
  }
  for (const group of scopeGroups) {
    const item = group.rows.find(row => row.entryKey === entry.key);
    if (item) {
      services.add(group.tag);
      links.set(`#scope-${group.tag}-${item.id}`, group.title[lang]);
    }
  }
  const tags = entry.recordType === "historical-reference" ? t("دعوة إدارة سابقة","Historical management invitation") : [...services].map(key=>work.labels[key][lang]).join(" · ");
  return `<li id="${recordId(entry)}" class="pf-record" data-pf-record="${[...services].join(" ")}" data-sector="${esc(entry.sector[lang])}">
    <div><h3>${esc(entry.title[lang])}</h3><p>${esc(entry.sector[lang])}</p>${renderDirectoryEvidence(entry, oldStudy, english, esc)}</div><p class="pf-record-services">${esc(tags)}</p>
    <div class="pf-record-links">${[...links].map(([url,label])=>`<a href="${esc(url)}">${esc(label)}</a>`).join("")}${oldDomains}</div></li>`;
}

export function portfolioArchive(english, {esc, absolute, breadcrumbSchema}) {
  const lang = language(english), prefix = english ? "/en" : "", t = (ar,en) => english ? en : ar;
  const path = archivePath(english);
  const title = t("أرشيف أعمال إسلام الشيخ | مواقع وأنظمة وإعلانات وخرائط", "Eslam Elshikh’s Work Directory | Websites, Systems, Ads and Maps");
  const description = t("أرشيف أعمال إسلام الشيخ في المواقع والأنظمة ولوحات التشغيل والإعلانات وخرائط Google. ابحث باسم النشاط أو القطاع وراجع نطاق التنفيذ وروابط الأعمال العامة.", "Explore Eslam Elshikh’s websites, business systems, advertising work and Google Maps projects. Find a business by name or sector, see what was delivered, and open its public evidence.");
  const sectorNames = [...new Set(work.entries.map(entry=>entry.sector[lang]))].sort((a,b)=>a.localeCompare(b,lang));
  const filterButtons = [["all",t("المختارات","Featured")],...Object.entries(work.labels).map(([id,value])=>[id,value[lang]])];
  const directoryList = {
    "@type":"ItemList","@id":absolute(path)+"#directory-list",name:t("فهرس الأعمال العامة","Public work directory"),
    numberOfItems:work.entries.length,itemListElement:work.entries.map((entry,i)=>({
      "@type":"ListItem",position:i+1,name:entry.title[lang],url:absolute(path)+"#"+recordId(entry)
    }))
  };
  const caseList = {
    "@type":"ItemList","@id":absolute(path)+"#delivery-studies",name:t("حالات التنفيذ","Delivery case studies"),
    numberOfItems:work.cases.length,itemListElement:work.cases.map((item,i)=>({
      "@type":"ListItem",position:i+1,name:item.title[lang],url:absolute(path)+"#case-"+item.id
    }))
  };
  const body = `<div class="pf-archive" data-pf-archive data-lang="${lang}">
    <div class="pf-archive-head"><div class="container"><nav class="breadcrumbs" aria-label="${t("مسار التنقل","Breadcrumb")}"><a href="${prefix}/">${t("الرئيسية","Home")}</a><span>/</span><a href="${prefix}/projects/">${t("الأعمال","Work")}</a><span>/</span><span>${t("الأرشيف","Directory")}</span></nav>
      <p class="pf-kicker">${t("إسلام الشيخ · الرياض","Eslam Elshikh · Riyadh")}</p><h1>${t("أرشيف الأعمال","Work directory")}</h1>
      <p class="pf-lead">${t("ابحث عن نشاط لتجد موقعه، أو النظام الذي بنيته له، أو عمله على خرائط Google. افتح دراسة الحالة لمراجعة نطاق التنفيذ والأدلة والأرقام المتاحة.", "Look up a business to find its website, the system I built for it or its Google Maps work. Open a case for the scope, public evidence and available measurements.")}</p>
      <div class="pf-actions"><a class="button" href="#selected-work">${number(work.cases.length,english)} ${t("حالة تنفيذ","delivery studies")}</a><a class="pf-text-link" href="#all-work">${t("ابحث في","Search")} ${number(work.entries.length,english)} ${t("مدخلًا","entries")}</a><a class="pf-text-link" href="#work-scope">${t("الأنظمة والإعلانات", "Systems and advertising")}</a><a class="pf-text-link" href="#search-context">${t("عينة المنافسة","Search competition")}</a></div></div></div>
    <div class="container">
      <section class="pf-section" id="selected-work"><h2>${t("دراسات الحالة","Case studies")}</h2>
        <div class="pf-tools pf-js"><div class="pf-options" role="group" aria-label="${t("نوع العمل","Type of work")}">${filterButtons.map(([id,label])=>`<button type="button" data-pf-filter="${id}" aria-pressed="${id==="all"}">${esc(label)}</button>`).join("")}</div>
          <label>${t("بحث في الحالات","Search case studies")}<input type="search" data-pf-case-search></label></div>
        <p class="pf-result pf-js" data-pf-case-count aria-live="polite"></p>
        <div class="pf-cases">${work.cases.map(item=>caseCard(item,english,esc)).join("")}</div>
        <div class="pf-case-actions pf-js"><button type="button" data-pf-more aria-expanded="false">${t("عرض جميع الحالات","Show all case studies")}</button><a href="#all-work" data-pf-cross-search>${t("ابحث في الفهرس","Search the directory")}</a></div>
      </section>
      ${renderScope(english, esc)}
      ${renderMarketSamples(english, esc)}
      <section class="pf-section pf-index" id="all-work" aria-labelledby="pf-index-title"><h2 id="pf-index-title">${t("فهرس الأعمال","Browse the work")}</h2><p class="pf-index-intro">${t("يجمع كل مدخل روابط النشاط المتاحة. تُعرض فروع الخرائط وإصدارات الموقع تحت النشاط المرتبط بها متى أمكن. وتشمل الأعمال مشاريع سُلّمت لأصحابها. يوضّح عنوان كل رابط إن كان يقود إلى ملف تجاري أو إلى موقع جغرافي.", "Each entry brings together the available links for a business. Related Maps branches and website editions are grouped when possible. The directory includes projects handed over to their owners. Links distinguish a business profile from a location or directions.")}</p>
        <div class="pf-directory-tools pf-js"><label>${t("ابحث بالاسم أو الخدمة","Search by name or service")}<input type="search" data-pf-search autocomplete="off"></label>
          <label>${t("الخدمة","Service")}<select data-pf-type><option value="">${t("كل الخدمات","All services")}</option>${Object.entries(work.labels).map(([key,label])=>`<option value="${key}">${esc(label[lang])}</option>`).join("")}</select></label>
          <label>${t("القطاع","Sector")}<select data-pf-sector><option value="">${t("كل القطاعات","All sectors")}</option>${sectorNames.map(value=>`<option>${esc(value)}</option>`).join("")}</select></label></div>
        <p class="pf-directory-ads" data-pf-ads-directory hidden><a class="pf-text-link" href="#scope-ads">${t("تصفّح أعمال الإعلانات حسب نوع التنفيذ","Browse advertising work by delivery type")}</a></p>
        <p class="pf-result pf-js" data-pf-total aria-live="polite"></p><ul class="pf-records" data-pf-records tabindex="-1">${work.entries.map(entry=>directoryRow(entry,english,esc)).join("")}</ul>
        <div class="pf-pager pf-js"><button type="button" data-pf-prev>${t("السابق","Previous")}</button><output data-pf-page aria-live="polite"></output><button type="button" data-pf-next>${t("التالي","Next")}</button></div>
        <button type="button" class="pf-reset pf-js" data-pf-reset hidden>${t("مسح البحث والفلاتر","Clear search and filters")}</button>
      </section>
      <div class="pf-contact"><div><h2>${t("ماذا تريد أن تبني؟","What would you like to build?")}</h2><p>${t("شارك هدف مشروعك والخطوة التي تريد تحسينها.","Tell me which part of your customer or team workflow you want to improve.")}</p></div><a class="button" href="${prefix}/contact/">${t("ناقش مشروعك","Discuss your project")}</a></div>
    </div></div>`;
  return {title,description,path,body,active:"projects",lang,modified:portfolioRevision,stylesheets:portfolioStyles,pageScripts:portfolioScripts,
    schema:[{"@type":"CollectionPage","@id":absolute(path)+"#collection",url:absolute(path),name:title,description,inLanguage:lang === "ar" ? "ar-SA" : "en",
      dateModified:portfolioRevision,creator:{"@id":absolute("/#person")},isPartOf:{"@id":absolute(prefix+"/projects/")+"#collection"},
      mainEntity:{"@id":directoryList["@id"]},hasPart:{"@id":caseList["@id"]}},directoryList,caseList,
      breadcrumbSchema([{name:t("الرئيسية","Home"),path:prefix+"/"},{name:t("الأعمال","Work"),path:prefix+"/projects/"},{name:t("أرشيف الأعمال","Work directory"),path}])]};
}
