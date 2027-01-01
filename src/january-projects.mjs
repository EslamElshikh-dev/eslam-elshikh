// Review dates apply only to the live interfaces below. Preserve the earlier audit dates.
export const januaryReview = "2027-01-01";
const url = site => `https://${site}.vercel.app/`;

const additions = [
  {
    site: "daleel-riyadh", sector: "المنصات والحلول الرقمية",
    title: "دليل الرياض | نسخة تجريبية", englishName: "Riyadh Directory (Beta)", technology: "Next.js",
    focus: "البحث عن خدمة في الحي ومقارنة تكلفة عرضين بعد التركيب.",
    englishFocus: "Find services by neighbourhood and compare the full cost of two quotes.",
    challenge: "قد يكون مقر الفني في حي آخر، وقد يستثني العرض الأقل سعرًا النقل أو التركيب. كيف يعرف الساكن مَن يخدم حيّه وكم سيدفع؟",
    englishChallenge: "A technician may work outside the neighbourhood where the business is based. A lower quote may also exclude delivery or installation. How can a resident check both coverage and cost?",
    solution: "صممت «في حيّك» ليعرض الأنشطة حسب الأحياء التي تخدمها. وأضفت أداة تقارن تكلفة التنفيذ والنقل والتركيب والإضافات في كل عرض.",
    englishNarrative: "I built the neighbourhood search around the areas each provider serves. A comparison tool breaks down the work, delivery, installation and extras in each quote.",
    outcome: "يختار الزائر حيّه ويقارن عرضين بندًا بندًا. تحمل بطاقات الأنشطة التجريبية علامة واضحة.",
    englishOutcome: "Residents can compare two quotes item by item for a chosen neighbourhood. Sample listings are labelled in the beta.",
    audience: ["سكان الرياض الباحثون عن خدمة منزلية", "Riyadh residents looking for home services"],
    coreTask: ["مقارنة عرضين للخدمة نفسها في الحي", "Compare two local quotes for the same job"],
    topics: ["في حيّك", "مقارنة العروض", "سجل الصيانة"],
    englishTopics: ["Neighbourhood coverage", "Quote comparison", "Maintenance history"],
    journey: [
      ["اختر الحي", "Choose a neighbourhood"], ["ابحث عن الخدمة", "Search for a service"],
      ["راجع نطاق التغطية", "Check service coverage"], ["قارن التكلفة مع النقل والتركيب", "Compare totals including delivery and installation"]
    ],
    designDecisions: [
      ["فصلت موقع النشاط عن الأحياء التي يخدمها حتى يظهر الفني المتنقل ضمن الخيارات المناسبة.", "I separated a provider’s base from its coverage area so mobile trades can appear in relevant searches."],
      ["وضعت بنود التكلفة بجوار الإجمالي ليلاحظ المستخدم ما ينقص كل عرض.", "Line items sit beside the total so a resident can spot missing costs."],
      ["ميّزت أمثلة الأنشطة في النسخة التجريبية حتى يعرف الزائر أنها بيانات للعرض.", "I labelled sample businesses so visitors can recognise demonstration data."]
    ],
    meta: ["دراسة تصميم دليل الرياض التجريبي. اختر الخدمة في حيّك وقارن عرضين بتكلفة النقل والتركيب والإضافات.", "Explore the Riyadh Directory beta and see how neighbourhood coverage and itemised quote comparisons help residents choose a local service."],
    tags: ["Local directory", "Next.js", "Quote comparison"]
  },
  {
    site: "arwa-wood-riyadh", sector: "النجارة والديكور",
    title: "للموبيليا لتفصيل الأثاث بالرياض", englishName: "Lelmobilya Custom Furniture", technology: "Web",
    focus: "دليل مقاسات يتغيّر حسب قطعة الأثاث التي يختارها العميل.",
    englishFocus: "A measuring guide tailored to the piece of furniture a customer selects.",
    challenge: "قبل طلب دولاب يحتاج العميل إلى معرفة عرض الجدار وارتفاعه والعمق المتاح. تختلف هذه المقاسات إذا كان الطلب غرفة نوم أو مكتبًا.",
    englishChallenge: "A fitted wardrobe requires a wall width, height and usable depth. A bedroom or desk calls for a different set of measurements.",
    solution: "ربطت خمس خدمات بدليل مصوّر يشرح مواضع القياس. عند اختيار الخدمة ينتقل العميل إلى نموذج يضم الحي والمقاسات والتفضيلات مع معاينة نص الطلب.",
    englishNarrative: "I paired five furniture services with illustrated measuring instructions. Customers can then enter their district, dimensions and preferences and preview their enquiry.",
    outcome: "يختار العميل القطعة، ويراجع مواضع القياس بالرسم، ثم يجهّز طلب تسعير بالمقاسات المتاحة.",
    englishOutcome: "Customers can check an illustrated guide for their chosen piece and prepare a quote request with the measurements they have.",
    audience: ["من يخطط لتفصيل أثاث في الرياض", "People commissioning furniture in Riyadh"],
    coreTask: ["تجهيز مقاسات القطعة قبل طلب عرض السعر", "Prepare dimensions for a furniture quote"],
    topics: ["تفصيل الأثاث", "دليل المقاسات", "معاينة الطلب"],
    englishTopics: ["Bespoke furniture", "Measuring guide", "Enquiry preview"],
    journey: [
      ["اختر قطعة الأثاث", "Select a piece"], ["افتح رسم المقاسات", "Open its measuring diagram"],
      ["أدخل الأبعاد والحي", "Add dimensions and district"], ["راجع طلب التسعير", "Review the quote request"]
    ],
    designDecisions: [
      ["خصصت رسمًا لكل خدمة يوضح للعميل من أين يبدأ القياس وأين ينتهي.", "Each service has its own diagram showing where measurements start and end."],
      ["وضعت وصف «تصوّر توضيحي» بجوار صور الأفكار ليفهم الزائر الغرض منها.", "Design concepts carry an illustration label beside the image."],
      ["أتحت معاينة الطلب ونسخه حتى يراجع العميل التفاصيل قبل مشاركتها.", "Customers can preview and copy their enquiry before sharing it."]
    ],
    links: [["#guide", "جرّب دليل المقاسات", "Try the measuring guide"], ["#quote", "عاين نموذج التسعير", "View the quote form"]],
    meta: ["دراسة موقع للموبيليا بالرياض. شاهد كيف يوضّح دليل مصوّر مقاسات الدواليب وغرف النوم وكيف يجهّز العميل طلب التسعير.", "See how an illustrated measuring guide helps Riyadh furniture customers plan a fitted wardrobe or bedroom and prepare a quote request."],
    tags: ["Furniture", "Bilingual UX", "Measurement guide"]
  },
  {
    site: "abu-yahya-riyadh", sector: "السباكة والكهرباء",
    title: "أبو يحيى للكهرباء والسباكة", englishName: "Abu Yahya Electrical and Plumbing", technology: "Web",
    focus: "طلب زيارة منزلية للكهرباء والسباكة في أربعة أحياء بشمال الرياض.",
    englishFocus: "A home visit request for electrical and plumbing work in four north Riyadh neighbourhoods.",
    challenge: "قد يحتاج العميل إلى إصلاحين في زيارة واحدة، أو يلاحظ عطلًا لا يعرف اسم الخدمة المناسبة له. كيف يشرح احتياجه للفني؟",
    englishChallenge: "How can a resident describe two repairs in one visit, or explain a problem when they do not know the name of the service?",
    solution: "نظّمت الخدمات في ست صفحات، وربطت الطلب بأحياء النرجس والياسمين والعارض والملقا. يستطيع الزائر اختيار الخدمتين معًا أو طلب المساعدة في تحديد العطل.",
    englishNarrative: "I organised six service pages and limited visit requests to Al Narjis, Al Yasmin, Al Arid and Al Malqa. Residents can select both trades or ask for help identifying the fault.",
    outcome: "يحدّد صاحب المنزل الحي والخدمة، ويصف العطل في رسالة يراجعها قبل تنسيق الزيارة عبر واتساب.",
    englishOutcome: "Residents can select their district and service, then review a description of the fault before arranging a visit on WhatsApp.",
    audience: ["سكان المنازل والفلل في شمال الرياض", "Households in north Riyadh"],
    coreTask: ["طلب زيارة واحدة لأعمال الكهرباء والسباكة", "Request both trades in one visit"],
    topics: ["خدمات الكهرباء", "أعمال السباكة", "طلب الزيارة"],
    englishTopics: ["Electrical work", "Plumbing repairs", "Home visit request"],
    journey: [
      ["راجع الخدمات", "Review services"], ["حدّد حيّك", "Select your district"],
      ["صف العطل أو اختر الخدمتين", "Describe the fault or choose both trades"], ["راجع رسالة الزيارة", "Review the visit request"]
    ],
    designDecisions: [
      ["فصلت الخدمات بحسب نوع العمل مع إبقاء خيار الزيارة المشتركة في نموذج واحد.", "Separate service pages lead to a single form that supports both trades."],
      ["عرضت الأحياء الأربعة بالاسم ليعرف العميل نطاق الزيارة قبل كتابة التفاصيل.", "The form names all four neighbourhoods before asking for details."],
      ["أضفت خيارًا لمن يحتاج مساعدة في تحديد العطل وأتحت نسخ الطلب.", "Residents can ask for help identifying a fault and copy the request."]
    ],
    links: [["electrician/", "تصفّح خدمات الكهرباء", "Explore electrical work"], ["plumber/", "تصفّح خدمات السباكة", "Explore plumbing services"]],
    meta: ["دراسة موقع أبو يحيى لصيانة الكهرباء والسباكة شمال الرياض. تصفّح الخدمات وتجربة تحديد الحي وتجهيز طلب زيارة منزلية.", "Explore Abu Yahya’s north Riyadh website, with electrical and plumbing service pages and a single home visit request for both trades."],
    tags: ["Home services", "Local search", "WhatsApp enquiries"]
  }
];

export const januaryProjects = additions.map(({ site, sector, title }) => ({ title, sector, liveUrl: url(site) }));
export const januaryStudies = Object.fromEntries(additions.map(({ site, sector, title, links, ...study }) =>
  [url(site), {
    ...study, reviewedAt: januaryReview,
    ...(links && { sourceLinks: links.map(([path, ar, en]) => ({ url: url(site) + path, label: [ar, en] })) })
  }]));
export const januaryPreviews = Object.fromEntries([...additions.map(item => item.site), "alsafaa-glass", "fiber-tech-riyadh"].map(site =>
  [url(site), { src: `/assets/projects/january-2027/${site}.webp`, origin: "live", width: 1351, height: 571, captureUrl: url(site), capturedAt: januaryReview }]));

// These addresses keep their original study numbers and URLs.
export const revisedStudies = {
  [url("alsafaa-glass")]: {
    reviewedAt: januaryReview,
    focus: "اختيار تصميم للألمنيوم أو الزجاج وإرفاق مقاساته بطلب تسعير.",
    englishFocus: "Select a glazing or aluminium design and prepare a quote request with dimensions.",
    challenge: "قد يختار العميل شكل الباب أو النافذة من صورة، لكنه يحتاج إلى معرفة التفاصيل التي تؤثر في السعر.",
    englishChallenge: "Once customers find a door or window they like, which details should they include in a quote request?",
    solution: "ربطت معرض التصاميم بثماني خدمات. يوضّح كل تصميم ما يحتاجه الفريق للتسعير، ويتيح النموذج إضافة العرض والارتفاع وعدد القطع المتساوية والحي.",
    englishNarrative: "I connected the design gallery to eight services. Customers can check what the team needs to quote and add the width, height, quantity of matching pieces and district.",
    outcome: "ينتقل العميل من تصميم يختاره إلى رسالة واتساب يمكنه مراجعتها وإضافة صور الموقع إليها قبل الإرسال.",
    englishOutcome: "A selected design leads to an editable WhatsApp enquiry where customers can add site photos before sending.",
    topics: ["معرض التصاميم", "اختيارات الخامة", "طلب التسعير"],
    englishTopics: ["Design gallery", "Material options", "Quote request"],
    journey: [
      ["اختر الخدمة", "Select a service"], ["راجع تفاصيل التصميم", "Review a design"],
      ["أضف العدد والمقاس إن توفر", "Add quantities and any known measurements"], ["راجع الرسالة", "Review the message"]
    ],
    designDecisions: [
      ["ربطت التصميم بتفاصيل خدمته حتى يراجع العميل فتحات الشبابيك وخيارات الزجاج.", "Each example links to its service details so customers can check opening and glazing options."],
      ["جعلت المقاسات اختيارية ليستطيع العميل طلب معاينة عند تعذّر القياس.", "Optional dimensions let customers ask for an inspection when measuring is difficult."]
    ],
    meta: ["شاهد كيف ينتقل عميل الصفاء من تصاميم الألمنيوم والزجاج إلى طلب تسعير يشمل المقاسات والعدد والحي في الرياض.", "See how Al Safaa’s design gallery leads to a glazing or aluminium enquiry with quantities, optional measurements and a Riyadh district."]
  },
  [url("fiber-tech-riyadh")]: {
    reviewedAt: januaryReview,
    focus: "تحديد مكان ضعف الشبكة وتجهيز وصف للمشكلة قبل زيارة الفني.",
    englishFocus: "Locate a connection problem and prepare a useful description for a technician.",
    challenge: "هل ينقطع الإنترنت في المنزل كله أم تضعف الإشارة في غرفة واحدة؟ تختلف المعلومة التي يحتاجها الفني في كل حالة.",
    englishChallenge: "Does the whole home lose its internet connection, or does the signal drop in a single room? Each case calls for different details.",
    solution: "بنيت الدليل حول ما يلاحظه المستخدم. تقوده مشكلة التقطّع إلى مقارنة الاتصال السلكي بالواي فاي، ويقوده ضعف التغطية إلى مقارنة الإشارة قرب الراوتر وداخل الغرفة.",
    englishNarrative: "I grouped the guide by symptoms. It suggests comparing wired and wireless connections for dropouts, and testing the same device near the router and in the room for weak coverage.",
    outcome: "يختار الزائر المشكلة أو الخدمة ويضيف الحي وتفاصيل الشبكة ليراجعها مع الفني عبر واتساب.",
    englishOutcome: "Visitors can choose a symptom or service and share their district and network details with a technician on WhatsApp.",
    topics: ["تقطّع الاتصال", "تغطية الواي فاي", "طلب زيارة فنية"],
    englishTopics: ["Connection drops", "Wi-Fi coverage", "Technician visit"],
    journey: [
      ["حدّد العَرَض", "Choose the symptom"], ["جرّب المقارنة المقترحة", "Try the suggested comparison"],
      ["اختر الخدمة", "Select a service"], ["أضف الحي والتفاصيل", "Add the district and details"]
    ],
    designDecisions: [
      ["وضعت المقارنة البسيطة بجانب وصف العطل حتى يتمكن المستخدم من وصف ما جرّبه.", "I placed a practical comparison beside each symptom so users can describe what they tested."],
      ["ربطت الدليل بتفاصيل الخدمة وطلب الزيارة حتى تبقى المشكلة محدّدة عند التواصل.", "Each guide links to service details and a visit request so the enquiry stays specific."]
    ],
    meta: ["دراسة موقع فني الإنترنت والفايبر بالرياض. تعرّف على دليل تقطّع الاتصال وضعف الواي فاي وخطوات تجهيز طلب الزيارة.", "Explore a Riyadh network technician’s website, from checking connection drops and weak Wi-Fi to preparing a home visit request."]
  }
};
