import { januaryReview } from "./january-projects.mjs";
import { registryReview } from "./december-projects.mjs";
import { projectPreviews } from "./project-previews.mjs";
import { webProjects } from "./portfolio-registry.mjs";

// CIDs identify public Maps destinations. Keep them as decimal strings.
const records = [
  { cid: "10951974762186752976", title: "تعاود للصيانة والتشغيل", category: "صيانة وتشغيل", website: "https://tawodco.com/maintenance/" },
  { cid: "9860924389248522525", title: "فني إنترنت وفني فايبر", category: "شبكات واتصالات", publicTitle: "فني انترنت فني فايبر", website: "https://fiber-tech-riyadh.vercel.app/" },
  { cid: "4361670866817526226", title: "ناضاء للألمنيوم والزجاج", category: "ألمنيوم وزجاج", publicTitle: "مؤسسة ناضاء قينان هادي الدوسري للألمنيوم والزجاج", location: "اليرموك، الرياض", website: "https://nadaa-glass.vercel.app/" },
  { cid: "8475645330446823855", title: "الصفاء للألمنيوم والزجاج", category: "ألمنيوم وزجاج", publicTitle: "الصفاء", website: "https://alsafaa-glass.vercel.app/" },
  { cid: "7009873015544725740", title: "ورشة عبد الله صالح بن عمير للنجارة وتفصيل الخزائن", category: "نجارة وديكور خشبي", location: "المصيف، الرياض", website: "https://binomair-riyadh.vercel.app/" },
  { cid: "15617481809758128997", title: "للألمنيوم والزجاج والمرايا بالنرجس", category: "ألمنيوم وزجاج", publicTitle: "للالمنيوم وزجاج ومرايا", location: "النرجس، الرياض", website: "https://nargis-aluminium-glass.vercel.app/" },
  { cid: "15038282523588419988", title: "أبو خالد للجبس بورد", category: "ديكورات جبسية", publicTitle: "جبس بورد معلم جبس بورد بالرياض ابو خالد", website: "https://abu-khaled-gypsum.vercel.app/" },
  { cid: "10973056017732221117", title: "عمران للجبس بورد", category: "ديكورات جبسية", publicTitle: "جبس بورد معلم جبس بورد بالرياض عمران", website: "https://imran-gypsum.vercel.app/" },
  { cid: "6745562018305227801", title: "كهربائي وسباك أنس", category: "سباكة وكهرباء", website: "https://anas-electrician-plumber-riyadh.vercel.app/" },
  { cid: "1205270157644581202", title: "أبو حبيب للكهرباء والسباكة بالمصيف", category: "سباكة وكهرباء", publicTitle: "كهربائي وسباك Abu Habib", location: "المصيف، الرياض", website: "https://abu-habib-8185-riyadh.vercel.app/" },
  { cid: "8383820702246472552", title: "ممدوح مشتل أبراج المدينة", category: "مشاتل وحدائق", publicTitle: "ممدوح مشتل ابراج المدينة", website: "https://abraj-almadinah-nursery.vercel.app/" },
  { cid: "14619170093012014091", title: "تيك مي نايت | Take Me Night", category: "مطاعم وضيافة", publicTitle: "تيك مي نايت | 🍕 take me night", region: "buraydah", location: "بريدة" },
  { cid: "13815001247872101993", title: "وهبة للنجارة", category: "نجارة وديكور خشبي", publicTitle: "نجار وهبة", website: "https://wahba-carpenter-riyadh.vercel.app/" },
  { cid: "470899267033312888", title: "مؤسسة العذق للنجارة والديكور الخشبي", category: "نجارة وديكور خشبي", publicTitle: "نجار مؤسسة العذق للنجارة والديكور الخشبي", website: "https://al-ethq-riyadh.vercel.app/" },
  { cid: "17542082070928580782", title: "نجار ديكور خشبي", category: "نجارة وديكور خشبي", publicTitle: "نجار ديكور خشبى", website: "https://najar-wooden-decor-riyadh.vercel.app/" },
  { cid: "2352808141496857288", title: "نجار تفصيل وتصليح ودهان", category: "نجارة وديكور خشبي", website: "https://najar-tafseel-tasleeh-riyadh.vercel.app/" },
  { cid: "11000100602821808008", title: "نجار تفصيل خزائن وصيانة", category: "نجارة وديكور خشبي", publicTitle: "نجار تفصيل خزائن وصيانه" },
  { cid: "11450256409776309279", title: "نجار أبو بيشوي", category: "نجارة وديكور خشبي", publicTitle: "نجار ابو بيشوي" },
  { cid: "11034322791727195323", title: "مؤسسة صروح الاختصاص للمقاولات", category: "مقاولات وتشطيبات", website: "https://sroh-alekhtesas.vercel.app/" },
  { cid: "8086594888705320125", title: "مؤسسة ركن الشامل للديكورات وورق الجدران", category: "دهانات وتشطيبات", website: "https://rukn-alshamel.vercel.app/" },
  { cid: "884408209273632352", title: "مؤسسة حزمة شقافي للديكور وتفصيل الخزاين", category: "نجارة وديكور خشبي", website: "https://www.hezmashoqafi-decoration.com/" },
  { cid: "10778500031621444056", title: "أبو رضا للزجاج والألمنيوم والمرايا", category: "ألمنيوم وزجاج", publicTitle: "للزجاج والألمنيوم والمرايات بأنواعها ابو رضا" },
  { cid: "10944368806876465104", title: "للألمنيوم والزجاج", category: "ألمنيوم وزجاج", publicTitle: "للالمنيوم والزجاج" },
  { cid: "11376491106515427690", title: "كيان الازدهار للألمنيوم والزجاج", category: "ألمنيوم وزجاج", website: "https://kiyan-aluminum-glass.vercel.app/" },
  { cid: "15829663282597122448", title: "الفقية للكهرباء والسباكة", category: "سباكة وكهرباء", publicTitle: "كهربائي وسباك الفقية", website: "https://alfaqih-electrician-plumber.vercel.app/" },
  { cid: "9501373912899541310", title: "أبو يوسف للكهرباء والسباكة", category: "سباكة وكهرباء", publicTitle: "كهربائي وسباك ابو يوسف", location: "النفل، الرياض", website: "https://qasim-plumbing-riyadh.vercel.app/" },
  { cid: "7230169314417156832", title: "أبو شامخ للكهرباء والسباكة", category: "سباكة وكهرباء", publicTitle: "كهربائي وسباك ابو شامخ", location: "النرجس، الرياض", website: "https://abu-shamikh-riyadh.vercel.app/" },
  { cid: "6120591595168445948", title: "كهربائي وسباك أبو هاجر", category: "سباكة وكهرباء", website: "https://abu-hajar-riyadh.vercel.app/" },
  { cid: "8895800907704933789", title: "كهربائي وسباك أبو أيمن", category: "سباكة وكهرباء", location: "النفل، الرياض", website: "https://abu-ayman-riyadh.vercel.app/" },
  { cid: "8761361979912422259", title: "كهربائي عبدالحكيم لتأسيس وصيانة الكهرباء والإنارة الحديثة", category: "سباكة وكهرباء", website: "https://abdulhakim-lighting-riyadh.vercel.app/" },
  { cid: "7781643214653879214", title: "كهربائي أبو حبيب بالعارض", category: "سباكة وكهرباء", publicTitle: "كهربائي ابو حبيب", location: "العارض، الرياض", website: "https://abu-habib-alarid.vercel.app/" },
  { cid: "9159762841151103468", title: "عمر شهزاد فني سباكة وكهرباء", category: "سباكة وكهرباء", website: "https://omar-shahzad-plumbing-electric.vercel.app/" },
  { cid: "4532117416077446266", title: "عزمي لصيانة النجارة وتصليح الديكور", category: "نجارة وديكور خشبي", website: "https://azmi-carpentry-riyadh.vercel.app/" },
  { cid: "9430058594512080494", title: "عبدالله لأعمال الحداد وتركيب الساندوتش بانل", category: "حدادة وأبواب", website: "https://abdullah-haddad.vercel.app/" },
  { cid: "858352752469940078", title: "عبد الرحمن", category: "تجارة وخدمات" },
  { cid: "15555274888714325352", title: "صالح عواضي", category: "تجارة وخدمات" },
  { cid: "11068819516223760535", title: "شركة حصة بنت سعود المطيري للألمنيوم والزجاج", category: "ألمنيوم وزجاج", website: "https://hessa-aluminium-glass.vercel.app/" },
  { cid: "1027395309553310066", title: "سباك وكهربائي صيانة وتأسيس", category: "سباكة وكهرباء", website: "https://qusay-riyadh.vercel.app/" },
  { cid: "6641959647406726761", title: "سباك وكهربائي الماهر", category: "سباكة وكهرباء", website: "https://al-maher-services-riyadh.vercel.app/" },
  { cid: "17693792217964304335", title: "سباك وكهربائي أبو محمد", category: "سباكة وكهرباء", publicTitle: "سباك وكهربائي ابو محمد", website: "https://abu-mohamed-plumbing.vercel.app/" },
  { cid: "17203850648814142225", title: "رضوان الروني", category: "تجارة وخدمات" },
  { cid: "1499054710276773359", title: "أبو إبراهيم للجبس والديكور", category: "ديكورات جبسية", publicTitle: "جبس بورد معلم جبس أبو ابراهيم", website: "https://gypsum-abu-ibrahim.vercel.app/" },
  { cid: "2856823825467042883", title: "الهادي للألمنيوم", category: "ألمنيوم وزجاج", publicTitle: "الهادي للالمونيوم", website: "https://alhadi-aluminium-riyadh.vercel.app/" },
  { cid: "9065519043932841268", title: "ألمنيوم وزجاج حي النزهة", category: "ألمنيوم وزجاج", publicTitle: "المنيوم وزجاج حي النزهه", location: "النزهة، الرياض", website: "https://nuzhah-mirrors.vercel.app/" },
  { cid: "14964908567037473819", title: "ألمنيوم وزجاج بالمروج", category: "ألمنيوم وزجاج", publicTitle: "المنيوم وزجاج", location: "المروج، الرياض", website: "https://medhat-aluminium-riyadh.vercel.app/" },
  { cid: "9792711327451114946", title: "أبو محمد", category: "تجارة وخدمات", publicTitle: "ابو محمد" },
  { cid: "17109690001697502595", title: "ألمونيوم وزجاج بالنزهة", category: "ألمنيوم وزجاج", publicTitle: "ألمونيوم وزجاج", location: "النزهة، الرياض", website: "https://nuzhah-aluminium.vercel.app/" },
  { cid: "9901899205070463286", title: "أبو علي سباك وكهربائي", category: "سباكة وكهرباء" },
  { cid: "7952225996924736611", title: "أبو يحيى للكهرباء والسباكة", publicTitle: "Abu Yahya", category: "سباكة وكهرباء", location: "شمال الرياض", website: "https://abu-yahya-riyadh.vercel.app/", directoryKey: "www.google.com/maps?cid=7952225996924736611", identityReviewedAt: januaryReview }
];

const januaryRecords = [
  { cid: "2392050662745681498", title: "للموبيليا", category: "نجارة وديكور خشبي", location: "الروضة، الرياض", website: "https://arwa-wood-riyadh.vercel.app/", identityReviewedAt: januaryReview },
];

const sites = new Map(webProjects.map(site => [site.liveUrl, site]));
function profileFor(record, addedOn) {
  const { website, title, cid } = record;
  const site = sites.get(website);
  const preview = projectPreviews[website];
  if (website && (!site || !preview)) throw new Error(`Missing website for Maps record ${cid}`);
  return {
    publicTitle: title, region: "riyadh", location: "الرياض", ...record,
    url: `https://www.google.com/maps?cid=${cid}`,
    featured: false, recentAddition: addedOn === januaryReview, identityReviewedAt: record.identityReviewedAt || addedOn,
    ...(site ? {
      imageKind: "website-preview", image: preview.src,
      scope: "الملف التجاري وموقع النشاط", scopeEn: "Business Profile and website",
      summary: `يجمع هذا النموذج بين ملف «${record.publicTitle || title}» على خرائط Google ومشروع «${site.title}». تشرح دراسة الموقع طريقة عرض الخدمات ومسار الزائر.`,
      summaryEn: "The business listing and the related website are grouped here. The linked case study shows how visitors navigate the service offering.",
      evidence: "افتح بطاقة النشاط على الخريطة أو استعرض واجهة الموقع وتفاصيل تنفيذها.",
      evidenceEn: "Open the business listing or explore the website and its design choices."
    } : {
      imageKind: "profile-card",
      scope: "متابعة الملف التجاري", scopeEn: "Business Profile support",
      summary: `ملف «${record.publicTitle || title}» ضمن أعمال متابعة الحضور المحلي في ${record.location || "الرياض"}. يفتح رابط Google بطاقة النشاط مباشرة.`,
      summaryEn: "This entry documents local Business Profile work. The Google link points to the specific business listing.",
      evidence: "يمكنك مراجعة اسم النشاط ومعلوماته العامة المتاحة على خرائط Google.",
      evidenceEn: "Review the business name and the public details available on Google Maps."
    })
  };
}

export const decemberProfiles = records.map(record => profileFor(record, registryReview));
export const januaryProfiles = januaryRecords.map(record => profileFor(record, januaryReview));
