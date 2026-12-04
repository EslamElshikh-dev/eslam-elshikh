import { verifiedCaseResults } from "./verified-case-results.mjs";

const samaReport = verifiedCaseResults["sama-scan"];
const callClicks = samaReport.metrics.find(metric => metric.key === "profile-call-clicks");
const websiteClicks = samaReport.metrics.find(metric => metric.key === "website-clicks");

export const caseLinkRevision = "2026-12-03";
export const searchRevision = "2026-10-03";
export const serviceEvidenceRevisions = {
  "web-development": "2026-12-04",
  seo: caseLinkRevision,
  "local-seo": "2026-12-04"
};

// Scope is taken from the published project studies; these are not ranking claims.
export const serviceEvidence = {
  "web-development": [
    { project: "aqeq-alsharq-store", ar: "في موقع عقيق الشرق بالرياض، تقود أقسام السباكة والكهرباء ومواد البناء إلى استفسار مبيعات يمكن للعميل تخصيصه حسب المنتج.", en: "Aqeeq Al Sharq’s Riyadh website connects its plumbing, electrical and building-supply departments to a product-specific sales enquiry." },
    { project: "maqliya", ar: "منيو مقلية المصوّر يجمع البحث والحجم والسعر ثم يوجّه العميل إلى تطبيق التوصيل الذي يختاره.", en: "Maqliya’s searchable photo menu shows sizes and prices before guests choose a delivery platform." },
    { project: "yasser-abdelhakeem", ar: "معرض ياسر عبدالحكيم يعرض صور الكواليس وقصصها بالعربية والإنجليزية ويربطها باستفسار تصوير محدد.", en: "Yasser Abdelhakeem’s bilingual portfolio links behind-the-scenes photo stories to a shoot enquiry." },
    { project: "tawod-contracting", ar: "موقع مقاولات عربي متعدد الصفحات: خدمات مستقلة، ومقالات مرتبطة بها، ومسارات اتصال وواتساب تناسب الجوال.", en: "An Arabic contracting website with dedicated service pages, supporting articles, and mobile call and WhatsApp journeys." },
    { project: "sama-scan", ar: "موقع مركز أشعة: صفحات تشرح الخدمات، وتسلسل يساعد المراجع على فهم الفحص والوصول إلى الحجز والتواصل.", en: "A diagnostic-center website with dedicated service information and a clear journey from understanding an examination to booking or contacting the center." },
    { project: "bowdy-labs", ar: "موقع شركة تقنية: هوية داكنة، وتعريف مباشر بالقدرات، ومكونات متجاوبة يمكن تطويرها مع توسع الخدمات.", en: "A technology-company website with a dark visual identity, clear capabilities, and responsive components that support new services." }
  ],
  seo: [
    { project: "naqada-directory", ar: "يربط دليل نقادة التصنيفات بصفحات الأنشطة المحلية حتى يصل القارئ من البحث عن خدمة إلى بيانات النشاط ووسائل التواصل المنشورة.", en: "Naqada Directory links categories to individual listings, giving readers a route from a service search to a business’s published location and contact details." },
    { project: "tawod-contracting", ar: "بنية محتوى تفصل خدمات المقاولات وتربطها بالمقالات، مع بيانات منظمة ومسارات تواصل. دراسة الحالة توضح النطاق والقرارات ويمكن فتح النسخة الحية.", en: "Service-led architecture supported by related articles, structured data, and contact journeys. The case study documents the scope and decisions and links to the public website." },
    { project: "sama-scan", ar: "صفحات مستقلة لخدمات مركز أشعة في الرياض، تربط شرح الخدمة بخطوة الحجز وتدعم بنية البحث المحلي. راجع التنفيذ المنشور بدل الاكتفاء بوصف الخدمة.", en: "Dedicated service pages for a Riyadh diagnostic center connect service information with booking and local-search architecture. Inspect the published implementation as well as the service description." }
  ],
  "local-seo": [
    { project: "abu-ghaith-haddad-riyadh", ar: "لموقع أبو غيث بالرياض صفحة مستقلة للساندوتش بانل تربط أمثلة التنفيذ ودليل عوامل السعر بخطوة إرسال أبعاد الموقع وصوره.", en: "Abu Ghaith’s Riyadh website connects the sandwich-panel service page and its pricing guide to an enquiry about the customer’s site." },
    { project: "kermez-cafe", ar: "في موقع كرمز كافيه يبدأ الزائر من المنيو ويصل إلى معلومات الزيارة وموقع المقهى في الرياض.", en: "The Kermez Cafe website connects its menu with visit information and the café’s location in Riyadh." },
    { project: "tawod-contracting", ar: "شركة مقاولات في الرياض: ربط نوع الخدمة بالمحتوى وبطلب التواصل، مع فصل صفحات الخدمات عن المقالات المساندة.", en: "A Riyadh contracting company connects each service with relevant content and a contact action, with service pages separated from supporting articles." },
    { project: "sama-scan", ar: `قارن تقرير سما سكان المؤرخ في ${samaReport.sourceDate} فترتين مدة كل منهما ${samaReport.days} يومًا. ارتفعت نقرات الموقع من الملف التجاري من ${websiteClicks.before} إلى ${websiteClicks.after}، وضغطات زر الاتصال من ${callClicks.before} إلى ${callClicks.after}. تُقاس زيارات الموقع في تحليلاته، وتُراجع الحجوزات المؤكدة في سجل الاستقبال.`, en: `Sama Scan’s report dated ${samaReport.sourceDate} compares two ${samaReport.days}-day periods. Website clicks from the Business Profile rose from ${websiteClicks.before} to ${websiteClicks.after}, and call-button clicks rose from ${callClicks.before} to ${callClicks.after}. Website analytics measure site visits, while the reception register records confirmed bookings.` }
  ],
  "google-business-profile": [
    { mapTitle: "مؤسسة ريم كوم لتفصيل الخزائن الحديثة", enTitle: "Reem Com Custom Closets", ar: "نموذج من سجل أعمال الخرائط في قطاع النجارة والديكور الخشبي بحي المصيف في الرياض. يمكن فتح الملف العام ومراجعة النشاط المعروض.", en: "A public Maps portfolio example for a carpentry and wood-interiors business in Al Masif, Riyadh. Open the listing to inspect the published business information." },
    { mapTitle: "مؤسسة العنود فراج البقمي للمقاولات والديكور الخشبي", enTitle: "Alanoud Faraj Albuqami Contracting and Wood Interiors", ar: "نموذج منشور آخر من قطاع الديكور الخشبي في الرياض. يعرض سجل الأعمال أمثلة فعلية من قطاعات ومدن مختلفة مع روابطها العامة.", en: "Another published wood-interiors business in Riyadh. The portfolio provides public links to examples across different sectors and cities." }
  ]
};

// A reporting cohort. The full sitemap remains the discovery source for all canonical pages.
export const coreRoutes = [
  "/", "/about/", "/credentials/", "/media-kit/", "/notes/",
  "/en/about/", "/en/credentials/", "/en/media-kit/", "/en/notes/", "/projects/naqada-directory/", "/services/", "/services/web-development/", "/services/seo/",
  "/services/google-business-profile/", "/google-expert/", "/local-seo/riyadh/",
  "/projects/", "/projects/tawod-contracting/", "/projects/sama-scan/",
  "/projects/bowdy-labs/", "/projects/alargan-crm-concept/", "/google-maps-projects/", "/contact/"
];
