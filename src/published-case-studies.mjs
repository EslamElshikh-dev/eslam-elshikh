import { januaryStudies, revisedStudies } from "./january-projects.mjs";
import { decemberStudies } from "./december-projects.mjs";

// Public journeys reviewed on the client sites. The date records the review.
export const publishedCaseStudies = {
  ...decemberStudies,
  ...Object.fromEntries(Object.entries(revisedStudies).map(([url, update]) => [url, { ...decemberStudies[url], ...update }])),
  ...januaryStudies,
  "https://abu-ghaith-haddad-riyadh.vercel.app/": {
    reviewedAt: "2026-12-04",
    focus: "صفحات لخدمات الحدادة والساندوتش بانل في الرياض تساعد العميل على تحديد نطاق الطلب من موقعه ومقاسه.",
    englishFocus: "Dedicated metalwork and sandwich-panel pages that turn a rough idea into an enquiry about a specific site in Riyadh.",
    challenge: "عميل يفكر في تغطية سقف أو تنفيذ غرفة يحتاج إلى معرفة الأبعاد والفتحات التي سيحتاجها الفني لمناقشة التكلفة والتنفيذ.",
    englishChallenge: "A customer planning a roof cover or a panel room needs to know which dimensions, openings and photos the metalworker will need before discussing the work.",
    solution: "صممت الموقع بصفحات مستقلة للساندوتش بانل والمظلات والسواتر. تربط صفحة البانل أمثلة الأسقف والغرف بخطوات تحديد الاستخدام والأبعاد والفتحات وإرسال صورة الموقع عبر واتساب.",
    englishNarrative: "I designed the website with separate routes for sandwich panels, shade structures and privacy screens. The panel page pairs examples of roofs and rooms with guidance on sizes, use and openings, then offers a WhatsApp route for site photos.",
    outcome: "يقدر صاحب الطلب أن يراجع مثالًا لسقف أو غرفة، ويحدد مساحة الموقع ومواضع الأبواب والنوافذ قبل إرسال استفساره. وتوضح صفحة الخدمة ما يُراجع لتحديد نطاق عرض السعر.",
    englishOutcome: "A customer can inspect an example roof or room, note the site dimensions and where doors or windows should go, then make an enquiry. The service page explains what affects the scope of a quote.",
    audience: ["صاحب منزل أو موقع عمل يبحث عن تركيب ساندوتش بانل أو أعمال حدادة في الرياض", "Property owners and site managers requesting sandwich-panel or metalwork in Riyadh"],
    coreTask: ["تحويل فكرة السقف أو الغرفة إلى طلب يوضح الموقع والاستخدام والأبعاد", "Describe the intended use, site and dimensions for a roof or room"],
    topics: ["تغطيات الأسقف", "الغرف والفتحات", "تجهيز طلب المعاينة"],
    englishTopics: ["Roof covers", "Rooms and openings", "Preparing a site enquiry"],
    journey: [
      ["افتح صفحة الساندوتش بانل", "Open the sandwich-panel service page"],
      ["راجع أمثلة الأسقف والغرف", "Inspect roof and room examples"],
      ["جهّز المقاس المبدئي ومواقع الفتحات", "Note rough dimensions and openings"],
      ["أرسل صورة الموقع للاستفسار", "Send a site photo with the enquiry"]
    ],
    designDecisions: [
      ["خصصت لكل نوع عمل مسارًا مستقلًا حتى يجد صاحب السقف أو الساتر الأسئلة المرتبطة بطلبه.", "Separate service routes let roof and privacy-screen customers find guidance specific to their project."],
      ["وضعت الأمثلة بجانب تفاصيل القياس لتوضيح علاقة الأبعاد والفتحات بالاستخدام.", "Examples sit alongside measuring guidance to show how openings and dimensions follow the intended use."],
      ["ربطت صفحة الخدمة بأدلة اختيار الألواح وعوامل التسعير حتى يراجع العميل ما يؤثر في نطاق العمل قبل التواصل.", "The service page links to panel-selection and price-factor guides so customers can understand the work before contacting the team."]
    ],
    sourceLinks: [
      { url: "https://abu-ghaith-haddad-riyadh.vercel.app/services/sandwich-panel", label: ["راجع أمثلة الأسقف والغرف وتجهيز الطلب", "Inspect panel work and enquiry guidance"] },
      { url: "https://abu-ghaith-haddad-riyadh.vercel.app/#work-method", label: ["راجع خطوات العمل من الموقع إلى التركيب", "Review the site-to-installation workflow"] },
      { url: "https://abu-ghaith-haddad-riyadh.vercel.app/blog/sandwich-panel-price-factors", label: ["اقرأ عوامل تسعير تركيب الساندوتش بانل", "Read the sandwich-panel quote guide"] }
    ],
    meta: ["دراسة تطوير موقع أبو غيث للحدادة في الرياض. شاهد كيف نظّم إسلام الشيخ صفحات الساندوتش بانل والمظلات وخطوات تجهيز المقاسات والصور لطلب المعاينة.", "See how Eslam Elshikh designed Abu Ghaith’s Riyadh metalwork website, with sandwich-panel examples, service pages and guidance for a site enquiry."],
    tags: ["Metalwork website", "Local service design", "Riyadh"]
  },
  "https://eslamelshikh-dev.github.io/aqeq-alsharq-store/": {
    reviewedAt: "2026-12-04",
    focus: "موقع لمحل مستلزمات بناء في الرياض يوصّل العميل إلى قسم المنتج والاستفسار المناسب.",
    englishFocus: "A Riyadh building-supplies website that connects product departments to a focused sales enquiry.",
    challenge: "يحتاج صاحب البيت أو الفني أن يميّز منتجات السباكة من مستلزمات الإنارة والتأسيس، وأن يوضح نوع طلبه قبل التواصل مع المبيعات.",
    englishChallenge: "A homeowner or tradesperson needs to find the relevant plumbing, electrical or building-supply department and describe what they need to the shop.",
    solution: "صممت صفحة تعرض أقسام السباكة والكهرباء ومواد البناء بروابط تنقل مباشرة. يجمع نموذج الاستفسار نوع الطلب وتفاصيل المنتجات قبل فتح واتساب.",
    englishNarrative: "I designed a shop website with direct links to plumbing, electrical supplies and building materials. The enquiry form collects the category and product details before handing the request to WhatsApp.",
    outcome: "يستطيع العميل الانتقال مباشرة إلى قسم الخلاطات أو السخانات ضمن السباكة، ومراجعة الإنارة والقواطع ضمن الكهرباء. بعدها يرسل استفسارًا يوضح القسم والمنتج المطلوب إلى مبيعات المعرض.",
    englishOutcome: "Shoppers can find mixer taps and water heaters within plumbing, or lighting and circuit breakers within electrical supplies. The enquiry form lets them send the shop the relevant department and product details through WhatsApp.",
    audience: ["أفراد وفنيون يشترون مستلزمات السباكة والكهرباء والبناء في الرياض", "Homeowners and tradespeople shopping for building supplies in Riyadh"],
    coreTask: ["العثور على فئة المنتج وتحديدها في استفسار للمبيعات", "Find a product category and identify it in a sales enquiry"],
    topics: ["الأدوات الصحية والسباكة", "الإنارة ومستلزمات الكهرباء", "مواد البناء واستفسارات الأسعار"],
    englishTopics: ["Sanitary ware and plumbing", "Lighting and electrical supplies", "Building materials and quotes"],
    journey: [
      ["اختر القسم من قائمة الموقع", "Choose a department from the site navigation"],
      ["راجع مجموعات المنتجات", "Review the product groups"],
      ["حدّد نوع الاستفسار واكتب التفاصيل", "Choose an enquiry type and add details"],
      ["افتح واتساب لإرسال الطلب", "Open WhatsApp to send the enquiry"]
    ],
    designDecisions: [
      ["وضعت السباكة والكهرباء ومواد البناء في أقسام مع روابط تنقّل داخلية بحيث يصل العميل من القائمة مباشرة إلى قسمه.", "Dedicated anchors take visitors straight from navigation to plumbing, electrical supplies or building materials."],
      ["عرضت أمثلة المنتجات داخل القسم حتى يقدر الفني أن يصف ما يحتاجه باسم فئته.", "Named product groups let a tradesperson identify the category to mention when asking for a specific item."],
      ["يتضمن النموذج حقلًا لنوع الاستفسار قبل تفاصيل الطلب، حتى يعرف فريق المبيعات أي قسم يخصه الطلب.", "The form asks for an enquiry type as well as item details, giving sales staff the department when the message arrives."]
    ],
    sourceLinks: [
      { url: "https://eslamelshikh-dev.github.io/aqeq-alsharq-store/#plumbing", label: ["شاهد عرض منتجات السباكة", "Browse the plumbing section"] },
      { url: "https://eslamelshikh-dev.github.io/aqeq-alsharq-store/#electrical", label: ["شاهد عرض الكهرباء والإنارة", "Browse electrical supplies and lighting"] },
      { url: "https://eslamelshikh-dev.github.io/aqeq-alsharq-store/#contactForm", label: ["راجع نموذج استفسار المبيعات", "Inspect the sales enquiry form"] }
    ],
    meta: ["دراسة تصميم موقع عقيق الشرق بالرياض. شاهد تصنيف السباكة والكهرباء ومواد البناء وكيف ربط إسلام الشيخ فئات المنتجات باستفسارات المبيعات عبر واتساب.", "Explore Eslam Elshikh’s design for Aqeeq Al Sharq Trading in Riyadh, from plumbing and electrical product categories to WhatsApp sales enquiries."],
    tags: ["Building supplies website", "Product navigation", "Riyadh"]
  },
  "https://maqliya.vercel.app/": {
    englishName: "Maqliya Dessert Menu",
    reviewedAt: "2026-12-03",
    focus: "من اختيار الحلوى وحجمها إلى فتح تطبيق التوصيل.",
    englishFocus: "A dessert menu that takes guests from flavour and size to their choice of delivery app.",
    challenge: "قبل أن يفتح العميل تطبيق التوصيل، يحتاج أن يعرف الأصناف المتاحة والفرق بين الأحجام والأسعار. كيف يختار طلبه من شاشة الجوال؟",
    englishChallenge: "A guest choosing luqaimat on a phone needs to compare flavours, sizes and prices before opening a delivery app.",
    solution: "صممت وبرمجت منيو مصوّرًا يجمع البحث والتصفية حسب الفئة. لكل صنف صفحة تعرض الخيارات بالسعر، ومن صفحة الطلب يختار الزائر كيتا أو ذا شفز.",
    englishNarrative: "I designed and developed a searchable photo menu. Category filters narrow the list, individual item pages explain each option and price, and an ordering page links to Keeta and The Chefz.",
    outcome: "يستطيع الزائر فتح صفحة اللقيمات، ومقارنة الحجمين والسعر الظاهر لكل منهما، ثم اختيار تطبيق التوصيل. إتمام الطلب والدفع يتمان لدى منصة التوصيل.",
    englishOutcome: "Guests can open the luqaimat page, compare the two sizes and their listed prices, then choose Keeta or The Chefz. The selected delivery platform handles checkout.",
    audience: ["عميل يختار حلوى للتوصيل من جواله", "Guests choosing desserts for delivery on a phone"],
    coreTask: ["مقارنة الأصناف والأحجام ثم اختيار تطبيق الطلب", "Compare menu items and sizes, then choose a delivery app"],
    topics: ["المنيو المصوّر", "الحجم والسعر", "اختيار منصة التوصيل"],
    englishTopics: ["Photo menu", "Sizes and prices", "Delivery platform selection"],
    journey: [["تصفح صور الأصناف", "Browse the photo menu"], ["صفِّ النتائج حسب الفئة", "Filter by category"], ["راجع حجم اللقيمات وسعره", "Compare the luqaimat sizes and prices"], ["اختر تطبيق التوصيل", "Choose a delivery platform"]],
    designDecisions: [
      ["وضعت البحث والفئات فوق بطاقات الأصناف حتى يصل العميل إلى ما يعرف اسمه أو يتصفح بالصور.", "Search and category filters sit above the cards so guests can find a named dessert or browse visually."],
      ["عرضت السعر مع الحجم داخل صفحة الصنف حتى يقدر العميل أن يقارن بين الخيارين في مكان واحد.", "Each size has its price alongside it on the item page, so guests can compare the two options in one place."],
      ["سمّيت تطبيقَي التوصيل في صفحة الطلب حتى يعرف العميل أين سيكمل الشراء.", "The ordering page names both delivery platforms so the guest knows where checkout will take place."]
    ],
    sourceLinks: [
      { url: "https://maqliya.vercel.app/menu/#menu-items", label: ["تصفح المنيو حسب الصنف", "Browse and filter the menu"] },
      { url: "https://maqliya.vercel.app/menu/luqaimat/", label: ["قارن حجمي اللقيمات وسعريهما", "Compare luqaimat sizes and prices"] },
      { url: "https://maqliya.vercel.app/order/", label: ["راجع خيارات طلب التوصيل", "See the delivery options"] }
    ],
    meta: ["كيف صمم إسلام الشيخ منيو مقلية؟ تصفح المنيو المصوّر، وقارن أحجام اللقيمات وأسعارها، وتتبع مسار الطلب عبر كيتا أو ذا شفز.", "See how Eslam Elshikh designed Maqliya’s dessert menu. Explore photo filters, compare luqaimat sizes and prices, and follow the handoff to Keeta or The Chefz."],
    tags: ["Menu design", "Mobile UX", "Food delivery"]
  },
  "https://yasser-abdelhakeem.vercel.app/": {
    englishName: "Yasser Abdelhakeem Photography",
    reviewedAt: "2026-12-03",
    focus: "معرض تصوير في الرياض يربط كواليس ياسر بنوع المشروع واستفسار الحجز.",
    englishFocus: "A bilingual Riyadh photography portfolio linking Yasser’s work to project enquiries.",
    challenge: "صاحب المشروع يريد أن يرى أسلوب ياسر في التصوير، ويفهم الفرق بين جلسة تصوير وإنتاج فيديو، ثم يصف طلبه بالتفاصيل التي يحتاجها المصور.",
    englishChallenge: "Prospective clients need to see how Yasser works on location, choose between still photography and video production, and describe the shoot they have in mind.",
    solution: "صممت وطورت موقعًا عربيًا وإنجليزيًا يجمع معرض الكواليس وقصص التصوير والخدمات. جهزت مسارًا يجمع نوع المشروع ومكانه وتاريخه المقترح في رسالة واتساب.",
    englishNarrative: "I designed and developed a bilingual portfolio with a filterable gallery, behind-the-scenes stories and service descriptions. Its enquiry flow prepares a WhatsApp message with the project type, location and preferred date.",
    outcome: "يمكن للعميل فتح قصة التصوير الخارجي، ومشاهدة ثلاث صور أصلية مع شرحها، ثم وصف جلسة مشابهة في استفسار حجز. التصوير والكواليس لياسر عبدالحكيم، وتصميم الموقع وتطويره لإسلام الشيخ.",
    englishOutcome: "Clients can inspect three captioned photographs from an outdoor shoot, compare photography, video and editing services, and prepare a WhatsApp enquiry. Yasser Abdelhakeem created the photographs. Eslam Elshikh designed and developed the website.",
    audience: ["عميل أو فريق إنتاج يخطط لتصوير في الرياض", "Clients and production teams planning a shoot in Riyadh"],
    coreTask: ["تقييم أسلوب التصوير وإرسال تفاصيل المشروع للمصور", "Evaluate the photographer’s approach and send a project enquiry"],
    topics: ["معرض الكواليس", "قصص مصوّرة من الموقع", "استفسار تصوير عبر واتساب"],
    englishTopics: ["Behind-the-scenes gallery", "On-location photo stories", "WhatsApp project enquiries"],
    journey: [["اختر نوع التصوير في المعرض", "Filter the portfolio"], ["افتح قصة من الكواليس", "Read an on-location story"], ["راجع خدمات التصوير والإنتاج", "Compare production services"], ["أرسل تفاصيل المشروع", "Send the project details"]],
    designDecisions: [
      ["نظّمت الصور حسب نوع التصوير حتى يقارن العميل أمثلة مرتبطة بمشروعه.", "Gallery filters group the work by shoot type so clients can compare examples relevant to their brief."],
      ["خصصت للقصة المصوّرة صفحة تجمع الصور مع شرح كل مشهد ليظهر سياق التصوير.", "A dedicated story page keeps the shoot photographs with their captions and gives each scene context."],
      ["جمعت نوع المشروع وموقعه وموعده المقترح قبل الانتقال إلى واتساب ليصل للمصور استفسار محدد.", "The enquiry captures project type, place and preferred date before handing the message to WhatsApp."]
    ],
    sourceLinks: [
      { url: "https://yasser-abdelhakeem.vercel.app/#work", label: ["تصفح معرض كواليس ياسر", "Browse Yasser’s gallery"] },
      { url: "https://yasser-abdelhakeem.vercel.app/stories/outdoor-perspectives", label: ["شاهد قصة التصوير الخارجي", "Open the outdoor shoot story"] },
      { url: "https://yasser-abdelhakeem.vercel.app/services", label: ["قارن خدمات التصوير والفيديو والمونتاج", "Compare photography, video and editing services"] }
    ],
    meta: ["دراسة تصميم وتطوير موقع المصور ياسر عبدالحكيم في الرياض. استكشف معرض الكواليس وقصة تصوير خارجية وكيف يجهّز العميل استفسار الحجز عبر واتساب.", "Explore Eslam Elshikh’s website design for Riyadh photographer Yasser Abdelhakeem, with an on-location photo story, a bilingual gallery and a WhatsApp enquiry flow."],
    tags: ["Photography portfolio", "Bilingual UX", "Riyadh"]
  }
};
