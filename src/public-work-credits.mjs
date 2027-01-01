// Review dates describe the public credit check, not the project delivery date.
export const publicWorkCreditsReviewedAt = "2026-10-11";
const pair = (ar, en) => ({ ar, en });

export const publicWorkCredits = {
  "arwa-wood-riyadh": {
    reviewedAt: "2027-01-01",
    sourceUrl: "https://arwa-wood-riyadh.vercel.app/",
    sourceTitle: pair("تذييل موقع للموبيليا", "Furniture website footer"),
    role: pair("تصميم وتطوير موقع الأثاث ودليل المقاسات", "Furniture website and measuring guide design and development"),
    credit: pair("يذكر تذييل «للموبيليا» إسلام الشيخ في توقيع التصميم والتطوير ويربط بموقعه.", "The site footer credits Eslam Elshikh for design and development and links to his portfolio.")
  },
  "abu-yahya-riyadh": {
    reviewedAt: "2027-01-01",
    sourceUrl: "https://abu-yahya-riyadh.vercel.app/",
    sourceTitle: pair("تذييل موقع أبو يحيى", "Abu Yahya website footer"),
    role: pair("تصميم وتطوير موقع الخدمات المنزلية", "Home services website design and development"),
    credit: pair("يربط توقيع التصميم والتطوير في تذييل موقع أبو يحيى بصفحة المهندس إسلام الشيخ.", "Abu Yahya’s design and development credit links to Eslam Elshikh’s portfolio.")
  },
  "abu-ghaith-haddad-riyadh": {
    reviewedAt: "2026-12-04",
    sourceUrl: "https://abu-ghaith-haddad-riyadh.vercel.app/",
    sourceTitle: pair("تذييل موقع أبو غيث", "Abu Ghaith website footer"),
    role: pair("تصميم وتطوير موقع خدمات الحدادة", "Design and development of the metalwork website"),
    credit: pair("يذكر الموقع إسلام الشيخ بصفته مصمم الموقع ومطوّره، ويربط بمعرض أعماله.", "The website footer credits Eslam Elshikh for design and development and links to his portfolio.")
  },
  "aqeq-alsharq-store": {
    reviewedAt: "2026-12-04",
    sourceUrl: "https://eslamelshikh-dev.github.io/aqeq-alsharq-store/",
    sourceTitle: pair("تذييل موقع عقيق الشرق", "Aqeeq Al Sharq website footer"),
    role: pair("تصميم وتطوير موقع عرض المنتجات والاستفسارات", "Design and development of the product and enquiry website"),
    credit: pair("ينسب تذييل متجر عقيق الشرق تصميم الموقع وتطويره إلى إسلام الشيخ، مع رابط لموقعه المهني.", "The Aqeeq Al Sharq footer credits Eslam Elshikh for website design and development and links to his professional site.")
  },
  "maqliya": {
    reviewedAt: "2026-12-03",
    sourceUrl: "https://maqliya.vercel.app/menu/",
    sourceTitle: pair("تذييل منيو مقلية", "Maqliya menu footer"),
    role: pair("تصميم وتطوير الموقع والمنيو الإلكتروني", "Website and digital menu design and development"),
    credit: pair("ينسب تذييل الموقع التصميم والتطوير إلى إسلام الشيخ ويربط بموقعه الرسمي.", "The website footer credits Eslam Elshikh for design and development and links to his portfolio.")
  },
  "yasser-abdelhakeem": {
    reviewedAt: "2026-12-03",
    sourceUrl: "https://yasser-abdelhakeem.vercel.app/",
    sourceTitle: pair("تذييل موقع ياسر عبدالحكيم", "Yasser Abdelhakeem’s website footer"),
    role: pair("تصميم وتطوير موقع المصور", "Portfolio website design and development"),
    credit: pair("يُنسب تصميم الموقع وتطويره إلى إسلام الشيخ في التذييل. الصور وأعمال التصوير لياسر عبدالحكيم.", "The footer credits Eslam Elshikh for website design and development. Yasser Abdelhakeem is the photographer.")
  },
  "kermez-cafe": {
    sourceUrl: "https://kermez-cafe.vercel.app/menu/",
    sourceTitle: pair("منيو كرمز كافيه", "Kermez Cafe menu"),
    role: pair("تصميم وتطوير الموقع والمنيو", "Website and menu design and development"),
    credit: pair("يذكر تذييل المنيو اسمي تحت «تصميم وتطوير»، مع رابط إلى موقعي الرسمي.", "The menu footer names Eslam Elshikh for design and development and links to my official website.")
  },
  "dahanat-alya-riyadh": {
    sourceUrl: "https://dahanat-alya-riyadh.vercel.app/products",
    sourceTitle: pair("كتالوج منتجات دهانات عليا", "Alya Paints product catalog"),
    role: pair("تصميم وتطوير الموقع وكتالوج المنتجات", "Website and product catalog design and development"),
    credit: pair("يذكر تذييل كتالوج المنتجات اسمي تحت «تصميم وتطوير»، مع رابط إلى موقعي الرسمي.", "The product catalog footer names Eslam Elshikh for design and development and links to my official website.")
  },
  "sama-scan": {
    sourceUrl: "https://samascan.vercel.app/",
    sourceTitle: pair("موقع مركز سما سكان", "Sama Scan website"),
    role: pair("تطوير موقع المركز", "Center website development"),
    credit: pair("يذكر تذييل الموقع المهندس إسلام الشيخ وEng. Eslam Elshikh في نسبة التطوير، مع رابط إلى موقعي الرسمي.", "The website footer credits Eng. Eslam Elshikh for development and links to my official website.")
  }
};

export function renderPublicWorkCredit(slug, { english = false, esc, icon }, headingLevel = 4) {
  const record = publicWorkCredits[slug];
  if (!record) return "";
  const t = value => value[english ? "en" : "ar"];
  const level = headingLevel === 3 ? 3 : 4;
  const reviewedAt = record.reviewedAt || publicWorkCreditsReviewedAt;
  const reviewedLabel = new Intl.DateTimeFormat(english ? "en-GB" : "ar-SA", {
    day: "numeric", month: "long", year: "numeric", calendar: "gregory", timeZone: "UTC"
  }).format(new Date(`${reviewedAt}T12:00:00Z`));
  return `<aside class="public-work-credit" data-public-work-credit="${esc(slug)}" aria-label="${english ? "Published development credit" : "نسبة التنفيذ المنشورة"}"><h${level}>${english ? "Published development credit" : "نسبة التنفيذ المنشورة"}</h${level}><dl><div><dt>${english ? "My role" : "دوري"}</dt><dd>${esc(t(record.role))}</dd></div><div><dt>${english ? "Public evidence" : "الدليل المنشور"}</dt><dd><p>${esc(t(record.credit))}</p><a class="evidence-link" href="${esc(record.sourceUrl)}" target="_blank" rel="noopener">${esc(t(record.sourceTitle))}${icon("external")}</a></dd></div><div><dt>${english ? "Source reviewed" : "مراجعة المصدر"}</dt><dd><time datetime="${reviewedAt}">${esc(reviewedLabel)}</time></dd></div></dl></aside>`;
}
