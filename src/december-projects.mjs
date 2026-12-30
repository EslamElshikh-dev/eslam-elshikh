// One reviewed entry supplies the gallery, preview and bilingual study.
// Keep these after the original entries so their published numbers stay stable.
export const registryReview = "2026-12-30";
const records = [
  {
    site: "tawod-properties", sector: "الصيانة والتشغيل", technology: "Next.js",
    name: ["تعاود لإدارة وتشغيل الممتلكات", "Tawod Property Management"],
    question: ["كيف يحدد مالك العقار أي مسؤوليات يريد إسنادها لفريق الإدارة؟", "Which responsibilities should an owner delegate to a property manager?"],
    design: ["فصلت التأجير والعقود والتحصيل والصيانة وتقارير المالك وربطتها بنموذج طلب إدارة العقار.", "I separated leasing, renewals, collections, maintenance and owner reporting within the management enquiry."],
    result: ["يراجع المالك نطاق التشغيل من تسليم الوحدة حتى المتابعة ويطلب خطة لعقاره في الرياض.", "Owners can review responsibilities from handover to ongoing operations and request a plan for a Riyadh property."],
    topics: [["التأجير والعقود", "Leasing and contracts"], ["التشغيل والصيانة", "Operations and maintenance"], ["تقارير المالك", "Owner reports"]]
  },
  {
    site: "fiber-tech-riyadh", sector: "المنصات والحلول الرقمية",
    name: ["فني الإنترنت والفايبر بالرياض", "Riyadh Fibre and Network Services"],
    question: ["كيف يفرّق العميل بين مشكلة التغطية والحاجة إلى تمديد جديد؟", "Does a weak signal call for better coverage or new cabling?"],
    design: ["ربطت دليل الأعطال بصور التمديدات وخيارات توزيع الشبكة داخل المنزل.", "The troubleshooting guide pairs installation photos with home network layouts."],
    result: ["يستطيع الزائر تحديد مكان ضعف الإشارة ووصفه للفني قبل الزيارة.", "Residents can describe where coverage drops before arranging a technician visit."],
    topics: [["تشخيص المشكلة", "Fault guide"], ["تمديد الفايبر", "Fibre cabling"], ["توزيع الشبكة", "Home coverage"]]
  },
  {
    site: "otaibi-riyadh", sector: "المقاولات والتشطيبات",
    name: ["عبدالله العتيبي للحفر والردم والهدم", "Abdullah Al Otaibi Earthworks"],
    question: ["ما المعلومات المطلوبة لتقدير كمية التربة في موقع البناء؟", "What site details help a contractor estimate soil volumes?"],
    design: ["فصلت مراحل الحفر والإحلال والردم والهدم، وأضفت حاسبة للكميات وصورًا من الميدان.", "I separated excavation, soil replacement, backfill and demolition, with a volume calculator and site photography."],
    result: ["يمكن للمقاول مراجعة أبعاد الأرض وإعداد تقدير مبدئي قبل طلب المعاينة.", "A builder can check site dimensions and estimate volumes ahead of an inspection."],
    topics: [["حفر الأساسات", "Excavation"], ["حاسبة التربة", "Soil calculator"], ["صور التنفيذ", "Field photographs"]]
  },
  {
    site: "nadaa-glass", sector: "المقاولات والتشطيبات",
    name: ["ناضاء للألمنيوم والزجاج باليرموك", "Nadaa Aluminium and Glass"],
    question: ["كيف يختار صاحب المنزل الخامة المناسبة لغرفته؟", "Which finish suits the room and its intended use?"],
    design: ["جمعت أفكار المرايا والزجاج مع مقارنة الخامات ومعلومات محل اليرموك.", "Mirror and glazing ideas sit alongside material comparisons and directions to the Yarmouk shop."],
    result: ["ينتقل الزائر من فكرة مصوّرة إلى طلب تسعير يحدد فيه احتياجه.", "A visitor can take a reference design into a tailored glazing enquiry."],
    topics: [["أفكار للمساحة", "Room ideas"], ["الخامات", "Materials"], ["طلب تسعير", "Quote request"]]
  },
  {
    site: "alsafaa-glass", sector: "المقاولات والتشطيبات",
    name: ["الصفاء للألمنيوم والزجاج", "Al Safaa Aluminium and Glass"],
    question: ["كيف يجهّز العميل المقاسات الأولية لباب أو نافذة؟", "Which measurements help a fabricator quote for a door or window?"],
    design: ["رتبت نماذج الواجهات والأبواب والشبابيك بجوار أداة لتحديد المقاس المبدئي.", "I paired door, window and facade examples with a preliminary sizing tool."],
    result: ["يستطيع الزائر اختيار القطعة وتوضيح أبعادها قبل التواصل مع الصفاء.", "The initial enquiry can specify both the item and its approximate dimensions."],
    topics: [["الأبواب والشبابيك", "Doors and windows"], ["الواجهات", "Facades"], ["المقاسات الأولية", "Initial dimensions"]]
  },
  {
    site: "vrf-first-solutions", sector: "التبريد والتكييف",
    name: ["الحلول الأولى لأعمال التكييف المركزي", "VRF First Solutions"],
    question: ["كيف يفهم المالك مسارات التكييف قبل إغلاق السقف؟", "How can a property owner understand refrigerant routes before the ceiling closes?"],
    design: ["عرضت مكونات نظام VRF على نموذج فيلا، وربطت الوحدات الخارجية ومسارات التبريد بالتحكم في الغرف.", "I used a villa model to connect outdoor VRF equipment, refrigerant runs and room controls."],
    result: ["يستكشف المالك النظام بصريًا ويراجع أعمال الرياض والدمام قبل طلب عرض السعر.", "Owners can explore the system and compare work in Riyadh and Dammam before requesting a quote."],
    topics: [["نموذج الفيلا", "Villa model"], ["مسارات التبريد", "Refrigerant runs"], ["مشاريع التكييف", "VRF projects"]]
  },
  {
    site: "tam-ramadanak", sector: "المنصات والحلول الرقمية",
    name: ["تطبيق تم رمضانك", "Tam Ramadanak Reading Planner"],
    question: ["كيف يوزع القارئ ورده على الأوقات المناسبة ليومه؟", "How can readers fit a personal reading plan around their day?"],
    design: ["فصلت ورد اليوم عن إعداد الخطة، وجمعت القصص المقروءة والمسموعة في قسم مستقل.", "I separated the daily reading view from the plan editor and grouped written and audio stories together."],
    result: ["يمكن تقسيم الورد على الصلوات أو أوقات مختارة ومتابعة القراءة من شاشة اليوم.", "Readers can divide a daily portion across prayer times or chosen slots and track progress on the Today screen."],
    topics: [["ورد اليوم", "Daily portion"], ["خطة القراءة", "Reading plan"], ["قصص رمضان", "Ramadan stories"]]
  },
  {
    site: "khaled-attay", sector: "المنصات والحلول الرقمية",
    name: ["الموقع الشخصي للمهندس خالد عطاي", "Khaled Attay Portfolio"],
    question: ["كيف يعرّف المهندس بعمله في البرمجة والتصميم والشبكات بلغتين؟", "How can an engineer present development, design and networking experience in two languages?"],
    design: ["نظمت السيرة والمشروعات والتخصصات حول قصة تأسيس CodeX مع التنقل بين العربية والإنجليزية.", "I connected the biography, projects and disciplines to the story of CodeX in Arabic and English."],
    result: ["يمكن للزائر استكشاف تخصصات خالد ومشروعاته ثم الوصول إلى وسيلة التواصل المناسبة.", "Visitors can explore Khaled’s disciplines and project examples before getting in touch."],
    topics: [["المسيرة المهنية", "Biography"], ["المشروعات", "Projects"], ["رؤية CodeX", "CodeX vision"]]
  },
  {
    site: "abu-khaled-gypsum", sector: "المقاولات والتشطيبات",
    name: ["أبو خالد للجبس بورد", "Abu Khaled Gypsum Interiors"],
    question: ["كيف يتخيّل العميل أثر الإنارة المخفية في المجلس قبل التنفيذ؟", "How can a homeowner preview concealed lighting in a majlis?"],
    design: ["صممت تجربة للإضاءة بجوار شرح خطوات تركيب الأسقف والقواطع.", "I placed a lighting preview beside the ceiling and partition installation steps."],
    result: ["يستطيع العميل تجربة الإضاءة وتحديد ما يود مناقشته أثناء المعاينة.", "Visitors can try lighting options before discussing the ceiling design on site."],
    topics: [["قواطع جبسية", "Partitions"], ["إنارة المجلس", "Majlis lighting"], ["معاينة المكان", "Site visit"]]
  },
  {
    site: "nargis-aluminium-glass", sector: "المقاولات والتشطيبات",
    name: ["النرجس للزجاج والمرايا والألمنيوم", "Al Narjis Glass and Mirrors"],
    question: ["ما الفرق بين مواصفات المرآة والزجاج والألمنيوم داخل المساحة نفسها؟", "How do mirror, glass and aluminium choices differ in the same room?"],
    design: ["خصصت لكل خامة صفحة وربطت المعرض بتفاصيل الاستخدام ووسائل الوصول إلى المحل.", "Dedicated material pages connect the gallery to use cases and directions to the shop."],
    result: ["يجد العميل أمثلة من المحل وتفاصيل تفصيل القطعة التي اختارها.", "The gallery gives each visitor a route to the specifications for a chosen piece."],
    topics: [["زجاج حسب الطلب", "Bespoke glass"], ["مرايا", "Mirrors"], ["ألمنيوم", "Aluminium"]]
  },
  {
    site: "imran-gypsum", sector: "المقاولات والتشطيبات",
    name: ["عمران للجبس بورد", "Imran Gypsum Board"],
    question: ["أين يظهر أثر بيت النور في تصميم السقف؟", "Where does a recessed light change the look of a ceiling?"],
    design: ["وضعت تجربة إنارة السقف بعد الصور الميدانية للأسقف والقواطع.", "A ceiling light demo follows the gallery of installed partitions and ceilings."],
    result: ["يستطيع الزائر مقارنة أثر الضوء مع أمثلة من أعمال عمران قبل الاتفاق على زيارة.", "Visitors can compare the light effect with Imran’s installations before arranging a visit."],
    topics: [["أسقف", "Ceilings"], ["صور ميدانية", "Installation photos"], ["بيت نور", "Light coves"]]
  },
  {
    site: "anas-electrician-plumber-riyadh", sector: "السباكة والكهرباء",
    name: ["أنس للكهرباء والسباكة", "Anas Electrical and Plumbing"],
    question: ["كيف يشرح الزائر مشكلة منزلية تجمع أكثر من تخصص؟", "How should a resident describe a job involving more than one trade?"],
    design: ["فصلت خدمات أنس في مسارات لها شروحها وربطتها بنموذج لتجهيز الطلب.", "Separate service pages lead into a request form that collects the details of a home repair."],
    result: ["يقدر العميل على تحديد المطلوب وتجهيز وصف مختصر قبل الاتصال بأنس.", "A resident can prepare a concise description of the work before contacting Anas."],
    topics: [["خدمات الكهرباء", "Electrical work"], ["السباكة", "Plumbing"], ["تجهيز الطلب", "Request builder"]]
  },
  {
    site: "abu-shamikh-riyadh", sector: "السباكة والكهرباء", technology: "Next.js",
    name: ["أبو شامخ للكهرباء والسباكة", "Abu Shamikh Home Services"],
    question: ["كيف يرى العميل تفاصيل التأسيس التي تختفي خلف التشطيب؟", "How can a homeowner see the work that finishes normally conceal?"],
    design: ["نظمت صور مراحل العمل من التمديدات الداخلية إلى المفاتيح ووصلات المياه الظاهرة.", "I arranged the examples from internal runs to visible switches and water fittings."],
    result: ["توضح الصور ما يمكن طلبه في مرحلة التأسيس أو عند صيانة المنزل في شمال الرياض.", "The gallery distinguishes first-fix work from maintenance in finished homes in north Riyadh."],
    topics: [["التمديدات", "First fix"], ["معرض الأعمال", "Work gallery"], ["ترتيب زيارة", "Visit planning"]]
  },
  {
    site: "abu-habib-8185-riyadh", sector: "السباكة والكهرباء",
    name: ["أبو حبيب للكهرباء والسباكة بالمصيف", "Abu Habib Services in Al Masif"],
    question: ["هل يستطيع العميل اختيار الخدمة من المكان الذي ظهر فيه العطل؟", "Can a resident find the right service by room?"],
    design: ["بنيت واجهة منزل تفاعلية لعرض الخدمات في مواضعها، وربطتها بصور العمل والخريطة.", "I built an interactive home that maps services to rooms, alongside photos and the shop location."],
    result: ["يمكن بدء الطلب من الغرفة ثم إرسال تفاصيل المشكلة لأبي حبيب في المصيف.", "Visitors can start with a room and send the relevant repair details to the Al Masif team."],
    topics: [["منزل تفاعلي", "Interactive home"], ["صور الأعمال", "Job photos"], ["موقع النشاط", "Business location"]]
  },
  {
    site: "watad-al-rabie", sector: "السباكة والكهرباء",
    name: ["وتد الربيع للسباكة والكهرباء", "Watad Al Rabie Supplies"],
    question: ["كيف يطلب الزائر قطعة لا يعرف اسمها الفني؟", "How can a customer ask for a fitting without knowing its trade name?"],
    design: ["استخدمت دليلًا مصورًا للقطع ومدخلًا آخر يبدأ من وصف المشكلة المنزلية.", "A visual parts guide works alongside a second route organised by household problem."],
    result: ["يمكن التعرف على القطعة بالصورة ومراجعة خدمات المحل ومكانه في حي الربيع.", "Shoppers can identify a fitting visually and check the store’s services and location."],
    topics: [["دليل القطع", "Parts guide"], ["مشكلات المنزل", "Home issues"], ["زيارة المحل", "Store visit"]]
  },
  {
    site: "nuzhah-mirrors", sector: "المقاولات والتشطيبات",
    name: ["مرايا وكبائن شاور النزهة", "Al Nuzhah Mirrors and Shower Screens"],
    question: ["ما شكل المرآة المناسب قبل طلب تفصيلها؟", "Which mirror shape will suit a made-to-measure order?"],
    design: ["أضفت استوديو لتجربة أشكال المرايا وربطته بأمثلة من شغل المحل.", "I connected an interactive mirror studio to the shop’s installation gallery."],
    result: ["يمكن للزائر اختيار شكل من المعاينة والانتقال إلى طلب تسعير القطعة.", "A mirror preview gives customers a specific shape to discuss in their quote request."],
    topics: [["استوديو المرايا", "Mirror studio"], ["كبائن الشاور", "Shower screens"], ["طلبات التفصيل", "Custom orders"]]
  },
  {
    site: "nuzhah-aluminium", sector: "المقاولات والتشطيبات",
    name: ["أبواب وشبابيك ألمنيوم النزهة", "Al Nuzhah Aluminium Doors and Windows"],
    question: ["متى يحتاج الباب أو الشباك إلى صيانة وأي مقاسات تفيد المحل؟", "When does a sticking door or window need servicing, and which sizes matter?"],
    design: ["قدمت شرحًا لمشكلات الفتح والإغلاق بجانب نماذج التفصيل حسب المقاس.", "I paired opening and closing faults with examples of bespoke doors and windows."],
    result: ["يمكن وصف عطل في قطعة قائمة أو تجهيز قياسات فتحة جديدة للمحل.", "The customer can describe a faulty fitting or prepare measurements for a new opening."],
    topics: [["صيانة الأبواب", "Door repairs"], ["تفصيل النوافذ", "Custom windows"], ["المقاسات", "Measurements"]]
  },
  {
    site: "qusay-riyadh", sector: "السباكة والكهرباء",
    name: ["فني قصي للخدمات المنزلية", "Qusay Home Services"],
    question: ["كيف يجد سكان شمال الرياض فنيًا لمشكلات المياه والكهرباء والتكييف؟", "Which home repairs does Qusay cover in north Riyadh?"],
    design: ["جمعت صور الأعمال مع دليل الخدمات والأحياء وخريطة موقع النفل.", "A service gallery sits beside neighbourhood coverage and an Al Nafl location map."],
    result: ["يمكن مراجعة نوع العمل ونطاق الزيارة قبل إرسال طلب إلى قصي.", "Residents can check a particular trade and the visit area before contacting Qusay."],
    topics: [["الصيانة المنزلية", "Home repairs"], ["نطاق الخدمة", "Coverage"], ["حي النفل", "Al Nafl"]]
  },
  {
    site: "tarmim-rimal-riyadh", sector: "المقاولات والتشطيبات",
    name: ["ترميم وتجديد المباني بالرياض", "Riyadh Building Renovation"],
    question: ["كيف يجمع العميل أعمال الدهان والبلاط في طلب تجديد واحد؟", "How can a homeowner describe several renovation tasks together?"],
    design: ["بدأت باختيار العنصر المراد تجديده، ثم عرضت أسئلة عن تفاصيل المكان.", "The page starts with the surface to renew, then asks about the space."],
    result: ["يجد الزائر مسارًا قصيرًا لوصف أعمال التجديد المطلوبة قبل المكالمة.", "The brief brings the room and the requested finishes together for an initial call."],
    topics: [["الترميم", "Renovation"], ["الدهانات والبلاط", "Paint and tiles"], ["تفاصيل المكان", "Room details"]]
  },
  {
    site: "binomair-riyadh", sector: "النجارة والديكور",
    name: ["ورشة بن عمير للنجارة وتفصيل الخزائن", "Bin Omair Carpentry Workshop"],
    question: ["كيف تتحول فكرة الخزانة إلى قطعة مصنوعة للمكان؟", "What takes a cabinet from an idea to an installed piece?"],
    design: ["ربطت صور الورشة بخمس مراحل للعمل من اختيار الفكرة حتى التركيب.", "Workshop photographs accompany five stages from concept through installation."],
    result: ["يستطيع العميل تتبّع خطوات التفصيل ومراجعة نماذج الخزائن قبل زيارة الورشة.", "Clients can follow the fabrication steps and compare cabinet styles ahead of a workshop visit."],
    topics: [["نماذج الخزائن", "Cabinet styles"], ["داخل الورشة", "Workshop tour"], ["خطوات التركيب", "Installation steps"]]
  },
  {
    site: "samir-aluminum-glass", sector: "المقاولات والتشطيبات",
    name: ["سمير للألمنيوم والزجاج", "Samir Aluminium and Glass"],
    question: ["ماذا يحتاج الفني من العميل عند طلب تركيب أو صيانة؟", "What information helps a workshop assess a repair or new installation?"],
    design: ["عرضت صورًا للحلول ثم رتبت خطوات مشاركة صورة المكان وتفاصيل الطلب.", "I connected visual examples to a short sequence for sharing a site photo and job details."],
    result: ["يبدأ الزائر بمثال قريب من احتياجه ويجهز صورة واضحة لعرضها على سمير.", "Visitors can select a similar installation and prepare a reference photo for Samir."],
    topics: [["خيارات التركيب", "Installation options"], ["صور الأفكار", "Design ideas"], ["وصف الطلب", "Job details"]]
  },
  {
    site: "hessa-aluminium-glass", sector: "المقاولات والتشطيبات",
    name: ["شركة حصة للألمنيوم والزجاج", "Hessa Aluminium and Glass"],
    question: ["كيف يختار الزائر إطارًا يناسب واجهة المكان؟", "How can a client judge the effect of a frame on a facade?"],
    design: ["قرّبت تفاصيل الإطارات من صور أعمال الشركة وشرحت الخطوات التالية لاختيار القطعة.", "The company gallery highlights frame details and leads into the steps for choosing a fitting."],
    result: ["يمكن مقارنة أشكال الإطارات والتفاصيل المصوّرة قبل تحديد متطلبات التركيب.", "Clients can compare frame finishes in context before specifying installation requirements."],
    topics: [["تفاصيل الإطار", "Frame details"], ["صور الشركة", "Company gallery"], ["مراحل التفصيل", "Fabrication steps"]]
  },
  {
    site: "abu-shahab-paint-decor", sector: "المقاولات والتشطيبات",
    name: ["أبو شهاب للدهانات والديكورات", "Abu Shahab Paint and Decor"],
    question: ["كيف يبدو اللون عند تطبيقه على مساحة أكبر؟", "How will a paint colour feel across an entire room?"],
    design: ["ربطت تجربة ألوان الغرفة بمعرض الدهانات ووضحت خطوات تجهيز السطح.", "I paired a room colour preview with finished interiors and the preparation process."],
    result: ["يستطيع الزائر تجربة أكثر من لون وتحديد مرجع بصري للفني.", "Visitors can test several tones and choose a visual reference for the painter."],
    topics: [["تجربة الألوان", "Colour preview"], ["صور الغرف", "Room gallery"], ["تجهيز الدهان", "Paint preparation"]]
  },
  {
    site: "abu-baraq-services", sector: "السباكة والكهرباء",
    name: ["أبو براق للكهرباء والسباكة", "Abu Baraq Home Repairs"],
    question: ["كيف يحدّد الساكن نوع المشكلة قبل تجهيز طلب الصيانة؟", "How should a resident classify a household fault before requesting help?"],
    design: ["فصلت مسار أعطال الإنارة عن مسار تسريبات المياه، مع إعداد الطلب في ثلاث خطوات.", "Lighting faults and water leaks have separate pages and a shared three-step request flow."],
    result: ["يستطيع الزائر الوصول لشرح العطل وتجهيز بيانات الصيانة من الصفحة الرئيسية.", "Residents can move from a fault description to a prepared service brief on the home page."],
    topics: [["أعطال الإنارة", "Lighting faults"], ["تسريب المياه", "Water leaks"], ["إعداد الطلب", "Service brief"]]
  },
  {
    site: "abu-ayman-riyadh", sector: "السباكة والكهرباء",
    name: ["أبو أيمن للكهرباء والسباكة بالنفل", "Abu Ayman Services in Al Nafl"],
    question: ["كيف يصل العميل في حي النفل بسرعة إلى الفني المناسب؟", "How can someone in Al Nafl choose a trade quickly?"],
    design: ["صممت مدخلين للكهرباء والسباكة مع قائمة مشكلات وصور من العمل المنفذ.", "I created separate plumbing and electrical routes backed by common faults and job photos."],
    result: ["يختار العميل نوع الإصلاح ويطّلع على أمثلة قبل تنسيق زيارة أبي أيمن.", "A customer can choose the repair and review examples before arranging a visit with Abu Ayman."],
    topics: [["اختيار الفني", "Trade selection"], ["أمثلة الإصلاح", "Repair examples"], ["خدمة النفل", "Al Nafl coverage"]]
  },
  {
    site: "al-maher-services-riyadh", sector: "السباكة والكهرباء",
    name: ["الماهر للتأسيس والصيانة", "Al Maher Installation and Maintenance"],
    question: ["كيف يميّز العميل بين طلب تأسيس جديد وإصلاح تركيب سابق؟", "Is the job a new installation or maintenance of an existing one?"],
    design: ["وضعت أمثلة التأسيس والصيانة قبل نموذج الزيارة وأسئلة الاستعداد لها.", "Installation and maintenance examples precede the visit form and preparation questions."],
    result: ["يراجع العميل صور العمل ويجهز تفاصيل زيارة الماهر بحسب نوع الخدمة.", "The visit request follows job photos so customers can describe the relevant work to Al Maher."],
    topics: [["تأسيس", "Installation"], ["صور الصيانة", "Repair gallery"], ["طلب زيارة", "Visit request"]]
  },
  {
    site: "abu-hajar-riyadh", sector: "السباكة والكهرباء",
    name: ["أبو هاجر للكهرباء والسباكة", "Abu Hajar Electrical and Plumbing"],
    question: ["من أين يبدأ العميل إذا وصف العطل دون معرفة اسم القطعة؟", "Where can a resident start when they know the symptom but not the part?"],
    design: ["ربطت قائمة الأعطال الشائعة بصفحات الفنيين وأمثلة من تفاصيل الإصلاح.", "A list of common symptoms leads to individual trade pages and examples of repair work."],
    result: ["يجد الزائر خدمة مرتبطة بمشكلته ويعرف التفاصيل المفيدة عند التواصل مع أبي هاجر.", "A reported symptom leads to the service and details worth discussing with Abu Hajar."],
    topics: [["وصف العطل", "Fault symptoms"], ["خدمات الفني", "Trade pages"], ["تفاصيل الإصلاح", "Repair details"]]
  },
  {
    site: "hani-aluminium-riyadh", sector: "المقاولات والتشطيبات",
    name: ["هاني للألمنيوم والزجاج", "Hani Aluminium and Glass"],
    question: ["ما الذي يكفي لإرسال استفسار مبدئي إلى محل المصيف؟", "What does the Al Masif shop need for an initial estimate?"],
    design: ["اختصرت رحلة الطلب في اختيار الخدمة وتسجيل مقاس تقريبي والوصول للمحل.", "The enquiry connects a service choice and rough dimensions to the shop location."],
    result: ["يمكن للزائر إعداد مقاسات أولية أو فتح خريطة المحل مباشرة من الصفحة.", "A visitor can prepare initial sizes or open directions to Hani’s shop from one page."],
    topics: [["الخدمات", "Services"], ["المقاس التقريبي", "Rough dimensions"], ["موقع المصيف", "Al Masif location"]]
  },
  {
    site: "najar-tafseel-tasleeh-riyadh", sector: "النجارة والديكور",
    name: ["نجارة التفصيل والتصليح بالعليا", "Al Olaya Carpentry and Repairs"],
    question: ["هل تتطلب القطعة تصليحًا أم تفصيل بديل حسب المساحة؟", "Does the piece need repair or a custom replacement?"],
    design: ["خصصت للتصليح مدخلًا يبدأ بصورة القطعة، وبجواره معرض لأفكار الأثاث والخزائن.", "Repairs begin with a photo of the piece, alongside a gallery of furniture and cabinet designs."],
    result: ["يمكن طلب تصليح قطعة محددة أو الاستعانة بصورة من المعرض لشرح فكرة جديدة.", "Visitors can show an existing piece for repair or refer to a gallery design for a new commission."],
    topics: [["إصلاح الأثاث", "Furniture repair"], ["تصميم الخزائن", "Cabinet design"], ["معرض النجارة", "Carpentry gallery"]]
  },
  {
    site: "qasim-plumbing-riyadh", sector: "السباكة والكهرباء",
    name: ["أبو يوسف للكهرباء والسباكة بالنفل", "Abu Yusuf Electrical and Plumbing"],
    question: ["كيف يوضح العميل نطاق أعمال التأسيس من المياه إلى الإنارة؟", "How can a client describe a job spanning water fittings and lighting?"],
    design: ["نظمت خيارات التأسيس وخطوات الطلب في أربع مراحل مع صفحة لنطاق الزيارة.", "I structured the installation enquiry in four stages with a dedicated coverage page."],
    result: ["يستطيع الزائر تحديد التخصص ومراجعة منطقة الخدمة قبل موعد الفني.", "The enquiry lets customers check both the trade and the service area ahead of a visit."],
    topics: [["توصيلات المياه", "Water fittings"], ["تأسيس الإنارة", "Lighting installation"], ["نطاق الزيارة", "Visit area"]]
  },
  {
    site: "alhadi-aluminium-riyadh", sector: "المقاولات والتشطيبات",
    name: ["الهادي للألمنيوم والزجاج والمرايا", "Al Hadi Aluminium, Glass and Mirrors"],
    question: ["كيف ينتقل صاحب المشروع من صورة أعجبته إلى تفاصيل تنفيذها؟", "How does a client turn an inspiration photo into a fabrication brief?"],
    design: ["ربطت صفحات خدمات الهادي بمعرض المشروعات وخطوات تجهيز تفاصيل المساحة.", "I linked Al Hadi’s service pages to project examples and room preparation steps."],
    result: ["يمكن مقارنة تطبيقات المرايا والزجاج ثم الاستفسار عن تفصيل يناسب المكان.", "Clients can compare mirror and glass applications before asking about a custom fit."],
    topics: [["المرايا", "Mirrors"], ["مشروعات الزجاج", "Glass projects"], ["تجهيز الطلب", "Enquiry preparation"]]
  },
  {
    site: "najjar-abu-jojo", sector: "النجارة والديكور",
    name: ["أبو جوجو للدواليب وغرف الملابس", "Abu Jojo Fitted Wardrobes"],
    question: ["كيف يختار العميل تقسيمة الدولاب حسب استخدامه اليومي؟", "Which wardrobe layout fits a customer’s daily routine?"],
    design: ["عرضت حلول التخزين وصور غرف الملابس مع شرح تجهيز طلب التفصيل.", "Wardrobe layouts and dressing-room projects sit beside the steps for commissioning a piece."],
    result: ["يقدر الزائر على مقارنة التخزين داخل الخزانة بحل غرفة ملابس كاملة.", "A visitor can compare a fitted wardrobe with a full walk-in dressing room."],
    topics: [["تخزين", "Storage"], ["دواليب مفصّلة", "Fitted wardrobes"], ["غرف ملابس", "Dressing rooms"]]
  },
  {
    site: "najjar-yessi-riyadh", sector: "النجارة والديكور", technology: "Next.js",
    name: ["يسي للنجارة والديكور الخشبي", "Yessi Carpentry"],
    question: ["كيف يجمع العميل بين تصميم غرفة النوم واحتياجات التخزين؟", "How can a client balance bedroom design and storage needs?"],
    design: ["رتبت الخدمات والصور حول استخدام كل مساحة وخصصت قسمًا لبداية طلب التصميم.", "I grouped photographs by room use and added a starting point for a design brief."],
    result: ["تساعد أمثلة النجارة المستخدم على تحديد احتياجه من الخزائن وقطع غرفة النوم.", "Bedroom and cabinet examples help visitors specify which pieces they need for a room."],
    topics: [["غرف النوم", "Bedrooms"], ["الخزائن", "Cabinetry"], ["بدء التصميم", "Design brief"]]
  },
  {
    site: "al-ethq-riyadh", sector: "النجارة والديكور",
    name: ["مؤسسة العذق للنجارة", "Al Ethq Carpentry"],
    question: ["كيف يشرح العميل شكل دولابه قبل زيارة الورشة؟", "How can a client illustrate a wardrobe idea before a workshop visit?"],
    design: ["بنيت أداة لاختيار شكل الدولاب وتفاصيله مع صفحات مستقلة للخزائن وغرف الملابس.", "I built a wardrobe configurator with separate routes for cabinets and dressing rooms."],
    result: ["يستكشف الزائر تفاصيل التكوين ويستخدم المعاينة نقطة بداية لمناقشة التصميم.", "A wardrobe preview gives the visitor and the carpenter a common starting point for the design."],
    topics: [["شكل الدولاب", "Wardrobe shape"], ["التقسيم الداخلي", "Interior layout"], ["غرف الملابس", "Dressing rooms"]]
  },
  {
    site: "abu-habib-alarid", sector: "السباكة والكهرباء",
    name: ["أبو حبيب للكهرباء بالعارض", "Abu Habib Electrical in Al Arid"],
    question: ["ماذا يحتاج الفني لترتيب زيارة لتركيب إنارة أو أفياش؟", "What information helps schedule a lighting or socket installation?"],
    design: ["جمعت خيارات التركيب وصور الإضاءة ونطاق الخدمة حول نموذج تنسيق الزيارة.", "Installation options, lighting examples and service coverage lead to a visit planner."],
    result: ["يحدد العميل نوع التركيب ويراجع نطاق عمل الفني في العارض قبل الاتصال.", "Residents in Al Arid can review installation options and local availability before calling."],
    topics: [["الإنارة", "Lighting"], ["الأفياش", "Sockets"], ["تنسيق الزيارة", "Visit planner"]]
  },
  {
    site: "almoqawel-abu-mohammed", sector: "المقاولات والتشطيبات",
    name: ["المقاول أبو محمد لتجهيز المواقع", "Abu Mohammed Site Preparation"],
    question: ["كيف يطلب المقاول أكثر من مرحلة من مراحل تجهيز الأرض؟", "How can a builder request several stages of site preparation?"],
    design: ["فصلت الهدم والحفر وترحيل الأنقاض في صفحات تصب في طلب معاينة واحد.", "Demolition, excavation and debris removal pages converge on one inspection request."],
    result: ["يمكن تحديد خدمة واحدة أو جمع أعمال التجهيز ضمن طلب واحد للموقع.", "Builders can request a single task or combine several stages for the same site."],
    topics: [["الهدم", "Demolition"], ["حفر الأساسات", "Excavation"], ["ترحيل الأنقاض", "Debris removal"]]
  },
  {
    site: "medhat-aluminium-riyadh", sector: "المقاولات والتشطيبات",
    name: ["مدحت للألمنيوم والزجاج بالمروج", "Medhat Aluminium and Glass"],
    question: ["كيف يصف الزائر قطعة زجاج أو مرآة حسب موقعها؟", "How can a visitor specify a pane or mirror for a particular setting?"],
    design: ["ربطت معرض أعمال المروج بخطوات توضيح المكان والفكرة قبل التواصل.", "I connected the Al Muruj gallery to prompts about the intended space and design."],
    result: ["يمكن للعميل مراجعة صور مدحت وتجهيز مرجع للقطعة المطلوبة.", "Customers can pick an example from Medhat’s portfolio to illustrate a custom order."],
    topics: [["أعمال المروج", "Al Muruj gallery"], ["مرايا", "Mirrors"], ["تفاصيل المكان", "Site details"]]
  },
  {
    site: "rukn-alshamel", sector: "المقاولات والتشطيبات",
    name: ["ركن الشامل للديكورات وورق الجدران", "Rukn Al Shamel Interiors"],
    question: ["كيف ينسق الزائر بين الطلاء وورق الجدران؟", "How can a visitor coordinate paint and wallpaper?"],
    design: ["فصلت معرض الإلهام عن دليل تجهيز الجدار وربطت الاثنين بأنواع التشطيب.", "The inspiration gallery and wall preparation guide connect to the relevant finishes."],
    result: ["ينتقل صاحب المنزل من اختيار خامة إلى تحديد ما يلزم لتجهيز الجدار.", "Homeowners can move from a finish they like to the preparation required for that wall."],
    topics: [["أفكار الجدران", "Wall ideas"], ["اختيار الخامة", "Material selection"], ["التحضير", "Preparation"]]
  },
  {
    site: "dekorat-almamlakah", sector: "المنصات والحلول الرقمية", technology: "Next.js",
    name: ["متجر ديكورات المملكة", "Dekorat Al Mamlakah Store"],
    question: ["كيف يحتفظ المتسوق بالخامات التي يرغب في مقارنتها؟", "How can a shopper keep track of finishes to compare?"],
    design: ["نظمت المتجر في مجموعات للخامات وأتحت حفظ الاختيارات في المفضلة.", "I grouped finishes into collections and gave shoppers a favourites list."],
    result: ["يمكن تصفح ألواح الجدران والرجوع إلى الاختيارات المحفوظة عند مراجعة الطلب.", "Shoppers can browse wall panels and return to saved options while reviewing an order."],
    topics: [["مجموعات الخامات", "Collections"], ["ألواح جدارية", "Wall panels"], ["المفضلة", "Favourites"]]
  },
  {
    site: "elif-salon", sector: "الصحة والخدمات المهنية",
    name: ["صالون إليف للتزيين بالملقا", "Elif Salon in Al Malqa"],
    question: ["كيف تخطط الزائرة للخدمة والموعد والوصول إلى الصالون؟", "How can a guest choose a treatment and plan a salon visit?"],
    design: ["جمعت صور الإطلالات مع دليل الخدمات وأوقات العمل وخريطة الصالون.", "I placed treatment categories alongside the style gallery, opening hours and directions."],
    result: ["يمكن للزائرة اختيار إطلالة ومراجعة تفاصيل الزيارة قبل التواصل مع إليف.", "Guests can select a style and check practical visit details before contacting Elif."],
    topics: [["خدمات التزيين", "Salon services"], ["معرض الإطلالات", "Style gallery"], ["معلومات الزيارة", "Visit information"]]
  },
  {
    site: "abu-habib-electric-plumbing", sector: "السباكة والكهرباء",
    name: ["أبو حبيب لصيانة الكهرباء والسباكة", "Abu Habib Home Maintenance"],
    question: ["ما المعلومات المفيدة لطلب إصلاح مفتاح أو وصلة مياه؟", "What should a customer include in a switch or water fitting repair request?"],
    design: ["رتبت احتياجات المنزل في دليل خدمات وأضفت خطوات للطلب وإجابات عن الزيارة.", "A home maintenance directory leads into request instructions and visit questions."],
    result: ["يصل الساكن من وصف القطعة إلى طريقة طلب صيانتها من أبي حبيب.", "A resident can move from the affected fitting to the relevant maintenance enquiry."],
    topics: [["دليل الصيانة", "Maintenance guide"], ["آلية الطلب", "Request process"], ["أسئلة الزيارة", "Visit questions"]]
  },
  {
    site: "suna-alathar-sohag", sector: "المنصات والحلول الرقمية",
    name: ["صنّاع الأثر بسوهاج", "Impact Makers Sohag"],
    question: ["كيف يختار المتطوع مجالًا يناسب اهتمامه؟", "How can a volunteer find a role suited to their interests?"],
    design: ["صممت جولة تبدأ بحكاية المبادرة وتعرض مساراتها بالصور مع بوصلة للمشاركة.", "I designed a tour that uses the initiative’s story, photography and a participation guide to introduce each path."],
    result: ["يستطيع الزائر استكشاف مجالات التطوع في سوهاج قبل تحديد طريقة المشاركة.", "Visitors can explore volunteer activities in Sohag before deciding where to contribute."],
    topics: [["قصة المبادرة", "Initiative story"], ["مجالات التطوع", "Volunteer paths"], ["بوصلة الأثر", "Participation guide"]]
  },
  {
    site: "wahba-carpenter-riyadh", sector: "النجارة والديكور",
    name: ["وهبة للنجارة وتفصيل الخزائن", "Wahba Bespoke Carpentry"],
    question: ["أي تصميم خزانة يناسب أبعاد الغرفة واستخدامها؟", "Which cabinet design suits a room’s dimensions and use?"],
    design: ["ربطت دليل أفكار وهبة بصور مساحات التخزين المختلفة وخطوات طلب التفصيل.", "Wahba’s design guide connects storage examples with the steps for ordering bespoke work."],
    result: ["يمكن اختيار صورة مرجعية تصف توزيع الخزائن قبل رفع المقاسات.", "A reference photograph helps describe the intended cabinet arrangement ahead of measuring."],
    topics: [["أفكار الخزائن", "Cabinet ideas"], ["صور التخزين", "Storage examples"], ["طلب التفصيل", "Custom order"]]
  },
  {
    site: "najar-wooden-decor-riyadh", sector: "النجارة والديكور",
    name: ["نجار الديكور الخشبي بالرياض", "Riyadh Wood Interiors"],
    question: ["كيف يختار العميل بين تغطية الجدار ووحدة تخزين مدمجة؟", "Would a wall finish or built-in storage better serve the room?"],
    design: ["قدمت تطبيقات الخشب حسب استخدام المساحة مع معرض يغطي الجدران والخزائن.", "I organised wood applications by use, with a gallery spanning wall treatments and cabinet work."],
    result: ["يتصفح الزائر حلول الجدران ووحدات التخزين ويختار الفكرة القريبة من غرفته.", "The gallery lets visitors relate a wall treatment or storage unit to their own room."],
    topics: [["تكسية الجدار", "Wall cladding"], ["تخزين مدمج", "Built-in storage"], ["صور الديكور", "Interior gallery"]]
  },
  {
    site: "abraj-almadinah-nursery", sector: "الحدائق والمناسبات",
    name: ["مشتل أبراج المدينة وتنسيق الحدائق", "Abraj Al Madinah Nursery"],
    question: ["كيف يختار الزائر نباتات تناسب المساحة المتاحة لديه؟", "How can a customer choose plants for the space available?"],
    design: ["وضعت دليل النباتات بجانب خدمات التوريد والتنسيق وأمثلة للمساحات الخضراء.", "A plant guide complements delivery and landscaping services with examples of planted spaces."],
    result: ["يستطيع الزائر تصفح النباتات ثم الاستفسار عن توريدها أو تنسيقها في موقعه.", "Visitors can browse plant options and ask about supplying or arranging them on site."],
    topics: [["دليل النبات", "Plant guide"], ["توريد", "Plant supply"], ["تنسيق الحدائق", "Landscaping"]]
  },
  {
    site: "gypsum-abu-ibrahim", sector: "المقاولات والتشطيبات",
    name: ["أبو إبراهيم للجبس والديكور", "Abu Ibrahim Gypsum and Decor"],
    question: ["أي عناصر الجبس تناسب السقف وأيها يناسب الجدران؟", "Which gypsum features suit a ceiling or a feature wall?"],
    design: ["ربطت فئات الديكور الجبسي بمشاريع توضّح موضع كل تفصيلة.", "I connected gypsum design categories to projects that show where each detail fits."],
    result: ["يساعد المعرض الزائر على شرح موضع التنفيذ عند طلب المعاينة.", "The project examples help customers specify the part of a room to inspect."],
    topics: [["ديكور الجدران", "Wall treatments"], ["الأسقف", "Ceilings"], ["أمثلة التنفيذ", "Project examples"]]
  },
  {
    site: "abu-ayham-riyadh", sector: "السباكة والكهرباء", technology: "Next.js",
    name: ["أبو أيهم للسباكة والكهرباء", "Abu Ayham Plumbing and Electrical"],
    question: ["كيف يطلب سكان الرياض الخدمة بالعربية أو الإنجليزية؟", "How can Riyadh residents request a repair in Arabic or English?"],
    design: ["وفرت مسارين لغويين للخدمات والتواصل مع عرض أوقات العمل ونطاق الزيارات.", "I offered bilingual service and contact routes alongside hours and visit coverage."],
    result: ["يستطيع العميل مراجعة الخدمة ووسيلة الاتصال بلغته قبل طلب الزيارة.", "Customers can check a repair and contact option in their preferred language."],
    topics: [["اختيار اللغة", "Language choice"], ["أوقات الخدمة", "Working hours"], ["التواصل", "Contact options"]]
  },
  {
    site: "alfaqih-electrician-plumber", sector: "السباكة والكهرباء",
    name: ["الفقية للكهرباء والسباكة", "Al Faqih Home Services"],
    question: ["كيف يجهز العميل وصفًا لنطاق عمل فني الصيانة؟", "How can a customer define the scope of a maintenance visit?"],
    design: ["ربطت أدلة الإصلاح بخطوات تحديد المطلوب ومناطق خدمة الفقيه في الرياض.", "Repair guides lead into job scoping and coverage across Riyadh."],
    result: ["يمكن مراجعة دليل المشكلة وتحديد نطاق الطلب قبل الاتفاق على التنفيذ.", "The customer can use a repair guide to narrow the brief before arranging the work."],
    topics: [["أدلة الإصلاح", "Repair guides"], ["نطاق العمل", "Job scope"], ["التغطية", "Coverage"]]
  },
  {
    site: "electrician-almutamayiz", sector: "السباكة والكهرباء",
    name: ["كهربائي المتميز بالرياض", "Al Mutamayiz Electrician"],
    question: ["كيف يجد العميل خدمة مناسبة لنقطة كهربائية واحدة أو تأسيس كامل؟", "Does the customer need one electrical point serviced or a full installation?"],
    design: ["رتبت صيانة الكهرباء والتأسيس والإنارة في دليل يشرح خطوات الطلب والتغطية.", "I grouped fault repair, wiring and lighting in a guide with request steps and coverage."],
    result: ["يستطيع الزائر وصف حجم المهمة الكهربائية ومراجعة نطاق الخدمة داخل الرياض.", "Visitors can describe the scale of electrical work and check the Riyadh service area."],
    topics: [["صيانة النقاط", "Point repairs"], ["التمديدات", "Wiring"], ["الإنارة", "Lighting"]]
  },
  {
    site: "abu-naeem-riyadh", sector: "المقاولات والتشطيبات",
    name: ["أبو نعيم للسيراميك والبورسلان والرخام", "Abu Naeem Tiling and Marble"],
    question: ["كيف يقارن المالك بين خامات الأرضيات وجودة فواصل التركيب؟", "How can a homeowner compare materials and joint alignment?"],
    design: ["جمعت صور السيراميك والبورسلان والرخام مع لقطات توضح الصفوف والفواصل.", "I paired ceramic, porcelain and marble examples with views of tile runs and joints."],
    result: ["يمكن للزائر مراجعة تفاصيل التشطيب واختيار مثال يناسب مساحة الأرضية.", "The gallery lets a visitor review installation details and choose a flooring reference."],
    topics: [["الخامات", "Tile materials"], ["فواصل البلاط", "Joint details"], ["صور التنفيذ", "Installation gallery"]]
  },
  {
    site: "abu-musa-carpenter-riyadh", sector: "النجارة والديكور",
    name: ["أبو موسى لتفصيل وصيانة الديكور", "Abu Musa Woodwork and Repairs"],
    question: ["كيف يصف العميل الفرق بين تعديل الأثاث وتنفيذ قطعة جديدة؟", "Which details distinguish furniture alterations from a new commission?"],
    design: ["نظمت أمثلة التفصيل والصيانة حسب نوع القطعة وربطتها بخطوات الاتفاق على التفاصيل.", "Examples of bespoke and repaired furniture lead to a process for agreeing the details."],
    result: ["يمكن للزائر اختيار مثال من الأثاث أو الديكور لتوضيح التعديل المطلوب.", "Furniture and decor examples give the visitor a reference for describing an alteration."],
    topics: [["تفصيل الأثاث", "Bespoke furniture"], ["صيانة الديكور", "Decor repairs"], ["صور التفاصيل", "Detail photos"]]
  },
  {
    site: "kiyan-aluminum-glass", sector: "المقاولات والتشطيبات",
    name: ["كيان الازدهار لتفصيل الألمنيوم والزجاج", "Kiyan Custom Glazing"],
    question: ["كيف يختار العميل حلًا زجاجيًا يناسب فتحة محددة؟", "What glazing option fits a particular opening?"],
    design: ["جمعت أمثلة التفصيل الميدانية مع أسئلة عن الاستخدام وخطوات تجهيز المقاسات.", "I linked field examples of custom glazing with use cases and sizing guidance."],
    result: ["يستطيع العميل اختيار مثال ومشاركة تفاصيل الفتحة مع فريق كيان.", "Customers can select an installation and share details of their own opening with Kiyan."],
    topics: [["حلول الألمنيوم", "Aluminium options"], ["تفاصيل الزجاج", "Glazing details"], ["مقاسات الموقع", "Site dimensions"]]
  },
  {
    site: "dar-albadie-muhayil", sector: "الصحة والخدمات المهنية", technology: "Next.js",
    name: ["دار البديع للحجامة في محايل عسير", "Dar Al Badie in Muhayil Asir"],
    question: ["كيف يتأكد الزائر من موقع فرع محايل قبل الانطلاق؟", "How can a first-time visitor identify the Muhayil branch?"],
    design: ["خصصت للفرع صفحة تجمع صور المكان ومعلومات الزيارة والخريطة وخيارات الاستفسار.", "A branch-specific page combines location photographs, directions, visit details and contact options."],
    result: ["يمكن مراجعة واجهة مركز محايل وفتح الاتجاهات الصحيحة قبل الزيارة.", "Visitors can recognise the Muhayil storefront and open directions for that branch."],
    topics: [["صور المركز", "Centre photos"], ["الاستفسارات", "Enquiries"], ["خريطة محايل", "Muhayil directions"]]
  },
  {
    site: "dar-albadie-abha", sector: "الصحة والخدمات المهنية", technology: "Next.js",
    name: ["دار البديع للحجامة في أبها", "Dar Al Badie in Abha"],
    question: ["كيف يصل الزائر إلى معلومات التواصل الخاصة بأبها بين فروع المركز؟", "How can a visitor reach the Abha team within a multi-branch centre?"],
    design: ["أبرزت اسم أبها في مدخل الصفحة وربطت دليل الخدمات بالأسئلة الشائعة وبيانات الفرع.", "I put Abha in the opening view and linked service information to the local FAQ and branch details."],
    result: ["يجد الزائر وسيلة الاتصال بفرع أبها وخريطته وتفاصيل الاستعداد للزيارة معًا.", "The Abha site keeps local contact details, directions and practical visit guidance together."],
    topics: [["خدمات الفرع", "Branch services"], ["أسئلة الزيارة", "Visit questions"], ["موقع أبها", "Abha location"]]
  },
  {
    site: "azmi-carpentry-riyadh", sector: "النجارة والديكور",
    name: ["عزمي لصيانة النجارة والديكور", "Azmi Carpentry Maintenance"],
    question: ["ما التفاصيل التي توضح حالة قطعة الأثاث قبل إصلاحها؟", "Which details show the condition of a piece before repair?"],
    design: ["ربطت أمثلة صيانة النجارة بصور التفاصيل وخطوات طلب الخدمة في موقع العميل.", "Woodwork maintenance examples lead from detail photographs to an on-site service request."],
    result: ["يقدر العميل على تحديد القطعة وموضع التلف قبل طلب زيارة عزمي.", "Customers can identify the piece and the damaged area ahead of Azmi’s visit."],
    topics: [["صيانة الخشب", "Wood care"], ["تحديد التلف", "Damage details"], ["خدمة منزلية", "Home visit"]]
  }
];

const live = site => `https://${site}.vercel.app/`;
export const decemberProjects = records.map(({ name, sector, site }) => ({
  title: name[0], sector, liveUrl: live(site)
}));

export function reviewedPreview(site) {
  return {
    src: `/assets/projects/december-2026/${site}.webp`,
    origin: "live", captureUrl: live(site), capturedAt: registryReview
  };
}
export const decemberPreviews = Object.fromEntries(records.map(({site}) => [live(site), reviewedPreview(site)]));

export const decemberStudies = {
  [live("najjar-abu-yusuf")]: {
    reviewedAt: registryReview,
    englishChallenge: "How can customers describe their storage needs and available space before a visit?",
    topics: ["الخزائن", "الدواليب", "غرف الملابس"],
    englishTopics: ["Cabinetry", "Fitted wardrobes", "Dressing rooms"]
  },
  ...Object.fromEntries(records.map(record => {
    const {site, name, question, design, result, topics, technology = "Web"} = record;
    const ar = topics.map(pair => pair[0]);
    const en = topics.map(pair => pair[1]);
    return [live(site), {
      reviewedAt: registryReview,
      englishName: name[1],
      focus: ar.join(" · "), englishFocus: en.join(" · "),
      challenge: question[0], englishChallenge: question[1],
      solution: design[0], englishNarrative: design[1],
      outcome: result[0], englishOutcome: result[1],
      topics: ar, englishTopics: en, technology,
      meta: [`تصميم وتطوير ${name[0]}. ${design[0]}`, `${name[1]} by Eslam Elshikh. ${design[1]}`]
    }];
  }))
};
