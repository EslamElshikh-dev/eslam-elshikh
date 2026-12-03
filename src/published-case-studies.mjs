// Public journeys reviewed on the client sites. The date records the review.
export const publishedCaseStudies = {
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
