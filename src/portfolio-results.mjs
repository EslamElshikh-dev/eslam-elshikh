import snapshot from "./portfolio-public-evidence.json" with { type: "json" };
import { caseHref, caseStudies } from "./case-studies.mjs";
import { mapsProjects } from "./google-maps-work.mjs";
import { verifiedCaseResults } from "./verified-case-results.mjs";
import { currentResult } from "./current-portfolio-results.mjs";

export const portfolioEvidenceRevision = snapshot.reviewedOn;
export const portfolioResultsRevision = "2027-01-01";

const select = (value, english) => value[english ? 1 : 0];
const format = (value, english) => new Intl.NumberFormat(english ? "en-GB" : "ar-SA", {
  maximumFractionDigits: 2
}).format(value);
const day = (value, english) => new Intl.DateTimeFormat(english ? "en-GB" : "ar-SA", {
  day: "numeric", month: "long", year: "numeric", calendar: "gregory", timeZone: "UTC"
}).format(new Date(value + "T12:00:00Z"));
const name = (study, english) => english ? study.englishName : study.title;
const projectsBySlug = new Map(caseStudies.map(study => [study.slug, study]));
const marketFor = slug => snapshot.marketSamples.find(sample => sample.caseSlugs.includes(slug));

function metricPair(metric, english, esc) {
  const largest = Math.max(metric.before, metric.after, 1);
  const unit = metric.type === "rate" ? "%" : "";
  const value = number => format(number, english) + unit;
  const percentage = number => Math.max(0, Math.min(100, Math.round(100 * number / largest)));
  const measure = (which, number) => `<span class="pf-result-measure" aria-label="${which}: ${esc(value(number))}"><span class="pf-result-track" aria-hidden="true"><i data-pf-value="${percentage(number)}"></i></span><strong><bdi>${esc(value(number))}</bdi></strong></span>`;
  return `<div class="pf-result-metric"><dt>${esc(select(metric.label, english))}</dt><dd>${measure(english ? "First period" : "الفترة الأولى", metric.before)}${measure(english ? "Second period" : "الفترة الثانية", metric.after)}</dd></div>`;
}

function resultCard(slug, english, esc) {
  const study = projectsBySlug.get(slug);
  const report = verifiedCaseResults[slug];
  const metric = report.metrics[0];
  const isSama = slug === "sama-scan";
  const list = isSama ? report.metrics.slice(1) : [report.metrics[1], report.metrics[3]];
  const explanation = isSama
    ? select(["تُحصي Google ضغطات زر الاتصال داخل الملف، وتُسجَّل المواعيد في نظام الاستقبال.", "Google counts taps on the profile's call button. Reception records the appointments."], english)
    : select(["تجمع GA4 الجلسات والأحداث الرئيسية داخل الموقع، ويتابع فريق المبيعات الاستفسارات في النظام.", "GA4 counts sessions and key website events. The sales team tracks enquiries in its workspace."], english);
  return `<article class="pf-result-card pf-result-${isSama ? "maps" : "web"}">
    <a class="pf-result-visual" href="${caseHref(study, english)}">
      <img src="${esc(study.image)}" alt="${esc(name(study, english))}" width="${report.currentWidth}" height="${report.currentHeight}" loading="lazy" decoding="async">
    </a>
    <div class="pf-result-content">
      <p class="pf-sector">${esc(select(report.sourceSystem, english))}</p>
      <h3>${esc(name(study, english))}</h3>
      ${currentResult(slug, english)}
      <details class="pf-history">
      <summary>${english ? "Earlier comparison" : "المقارنة السابقة"} · ${english ? (isSama ? "July–September 2026" : "September–October 2026") : (isSama ? "يوليو إلى سبتمبر ٢٠٢٦" : "سبتمبر إلى أكتوبر ٢٠٢٦")}</summary>
      <p class="pf-result-value" dir="ltr"><span>${format(metric.before, english)}</span><span aria-hidden="true">→</span><strong>${format(metric.after, english)}</strong></p>
      <p class="pf-result-label">${esc(select(metric.label, english))}</p>
      <dl class="pf-result-chart" aria-label="${english ? "Comparison of equal periods" : "مقارنة فترتين متساويتين"}">${list.map(item => metricPair(item, english, esc)).join("")}</dl>
      <p class="pf-result-period"><strong>${english ? `${report.days} days in each period` : `${format(report.days, english)} يومًا لكل فترة`}</strong><br>${esc(select(report.before.label, english))} · ${esc(select(report.after.label, english))}</p>
      <p class="pf-result-note">${esc(explanation)}</p>
      <a class="pf-text-link" href="${caseHref(study, english)}#results">${english ? "Open the full comparison" : "افتح المقارنة الكاملة"}</a>
      </details>
    </div>
  </article>`;
}

function publicMapsReview(english, esc) {
  const t = (ar, en) => english ? en : ar;
  const review = snapshot.publicReview;
  const counts = [
    [t("بطاقات ظهرت بالمعرّف نفسه", "Listings returned with the same ID"), review.sameMapListing],
    [t("رابط أحال إلى بطاقة موجودة في المعرض", "Link redirected to another gallery listing"), review.redirectedMapListing],
    [t("روابط تعذّرت معاينة بطاقاتها", "Links whose listings could not be previewed"), review.unavailableMapListings]
  ];
  return `<section class="pf-week" aria-labelledby="pf-week-title"><div>
    <h3 id="pf-week-title">${t("مراجعة روابط الخرائط", "Google Maps link review")}</h3>
    <p>${format(review.mapsLinksChecked, english)} ${t("رابطًا عامًا راجعناها في", "public links reviewed on")} <time datetime="${snapshot.reviewedOn}">${esc(day(snapshot.reviewedOn, english))}</time></p></div>
    <dl>${counts.map(([label, number]) => `<div><dt>${esc(label)}</dt><dd><strong>${format(number, english)}</strong></dd></div>`).join("")}</dl>
    <a class="pf-text-link" href="#maps-collection">${t("استعرض الملفات التجارية", "Explore the Business Profiles")}</a>
  </section>`;
}

function publicWebReview(english, esc) {
  const t = (ar, en) => english ? en : ar;
  const prefix = english ? "/en" : "";
  const featured = ["sama-scan", "kermez-cafe", "bowdy-labs"].map(slug => projectsBySlug.get(slug));
  const found = format(Object.keys(snapshot.observedResults).length, english);
  const checked = format(snapshot.publicReview.reachableWebLinksChecked, english);
  return `<section class="pf-week" aria-labelledby="pf-week-title"><div>
    <h3 id="pf-week-title">${t("مشاريع وجدناها في نتائج الويب", "Projects we found in web search")}</h3>
    <p>${t(`وجدنا نتائج مطابقة لـ${found} من ${checked} رابطًا لمواقع أمكن فتحها في عينة البحث يوم`, `We found matching web results for ${found} of ${checked} reachable web addresses in our search sample on`)}
      <time datetime="${snapshot.reviewedOn}">${esc(day(snapshot.reviewedOn, english))}</time>.</p></div>
    <dl>${featured.map(study => `<div><dt><a href="${caseHref(study, english)}#search-evidence">${esc(name(study, english))}</a></dt>
      <dd><a href="${esc(snapshot.observedResults[study.slug])}">${t("افتح النتيجة المرصودة", "Open the observed result")}</a></dd></div>`).join("")}</dl>
    <a class="pf-text-link" href="${prefix}/projects/archive/#all-work">${t("اعرض أدلة الظهور في فهرس الأعمال", "Find search evidence in the work index")}</a>
  </section>`;
}

export function renderPortfolioResults({english = false, esc, mapsOnly = false}) {
  const t = (ar, en) => english ? en : ar;
  const slugs = mapsOnly ? ["sama-scan"] : ["sama-scan", "tawod-contracting"];
  return `<section class="pf-results${mapsOnly ? " pf-results-single" : ""}" id="work-results" aria-labelledby="pf-results-title"><div class="container">
    <div class="pf-results-heading"><h2 id="pf-results-title">${t("أداء المشاريع بالأرقام", "Project performance")}</h2><p>${t("راجعت الأرقام في", "Figures reviewed on")} <time datetime="${portfolioResultsRevision}">${esc(day(portfolioResultsRevision, english))}</time>. ${t("قد تتغير أرقام الأيام الأخيرة من ديسمبر بعد اكتمال المعالجة.", "Figures for the last few days of December may change as processing finishes.")}</p></div>
    <div class="pf-results-grid">${slugs.map(slug => resultCard(slug, english, esc)).join("")}</div>
    ${mapsOnly ? publicMapsReview(english, esc) : publicWebReview(english, esc)}
  </div></section>`;
}

function marketResult(sample, english, esc) {
  const lang = english ? "en" : "ar";
  const t = (ar, en) => english ? en : ar;
  return `<p><bdi lang="ar" dir="rtl">${esc(sample.query)}</bdi> · ${format(sample.providers, english)} ${sample.caseSlugs.includes("yasser-abdelhakeem") ? t("حسابات عرضت الخدمة", "accounts offering the service") : t("جهات منافسة أمكن تمييزها", "distinct competing providers")} ${t("ضمن", "in")} ${format(sample.results, english)} ${t("نتائج ويب راجعناها", "reviewed web results")}.</p><p>${esc(sample.observation[lang])}</p>`;
}

export function renderMarketSamples(english, esc) {
  const t = (ar, en) => english ? en : ar;
  const lang = english ? "en" : "ar";
  return `<section class="pf-section pf-market" id="search-context"><h2>${t("المشروع وسط نتائج السوق", "Projects in their search market")}</h2>
    <p>${t("عينة من نتائج الويب لعبارات الخدمات في الرياض، راجعناها في", "A sample of web results for Riyadh service searches, reviewed on")} <time datetime="${snapshot.reviewedOn}">${esc(day(snapshot.reviewedOn, english))}</time>. ${t("الأعداد تخص العينة المفتوحة.", "Counts describe the reviewed results.")}</p>
    <div class="pf-market-grid">${snapshot.marketSamples.map(sample => `<article>
      <h3>${esc(sample.sector[lang])}</h3>
      ${marketResult(sample, english, esc)}
      <a href="${caseHref(projectsBySlug.get(sample.caseSlugs[0]), english)}#search-evidence">${t("اقرأ دراسة التنفيذ", "Read the project study")}</a>
    </article>`).join("")}</div>
  </section>`;
}

function observedSearchLink(keys, english, esc) {
  const match = keys.map(key => snapshot.observedResults[key]).find(Boolean);
  if (!match) return "";
  const label = english ? "Open the observed web result" : "افتح نتيجة الويب التي رصدناها";
  return `<p><a href="${esc(match)}">${label}</a> · <time datetime="${snapshot.reviewedOn}">${esc(day(snapshot.reviewedOn, english))}</time></p>`;
}

export function renderDirectoryEvidence(entry, study, english, esc) {
  const observed = observedSearchLink([study?.slug, entry.key], english, esc);
  const label = english ? "Search evidence" : "دليل الظهور في البحث";
  return observed ? `<details class="pf-record-evidence"><summary>${label}</summary>${observed}</details>` : "";
}

export function renderCaseSearchEvidence(study, english, esc) {
  const t = (ar, en) => english ? en : ar;
  const observed = observedSearchLink([study.slug], english, esc);
  const sample = marketFor(study.slug);
  const market = sample ? `<div class="pf-search-market">${marketResult(sample, english, esc)}</div>` : "";
  const profiles = mapsProjects.filter(profile => profile.website === study.liveUrl);
  const mapsHref = `${english ? "/en" : ""}/google-maps-projects/`;
  const mapLinks = profiles.map(profile => `<a href="${mapsHref}#map-${profile.cid}">${esc(profile.title)}</a>`).join(" · ");
  if (!observed && !market && !mapLinks) return "";
  return `<section class="case-solution" id="search-evidence"><div class="case-section-title">
    <h2>${t("الظهور في البحث والسوق", "Search evidence and market context")}</h2>
    ${observed}${market}
    ${mapLinks ? `<p><strong>${t("العمل المرتبط على خرائط Google", "Related Google Maps work")}</strong> · ${mapLinks}</p>` : ""}
  </div></section>`;
}
