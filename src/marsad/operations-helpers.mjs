// Pure, local-only presentation helpers. Review text is never sent to a model.
export const MAX_REPLY_BYTES = 4096;
export const replyBytes = value => new TextEncoder().encode(String(value ?? '')).byteLength;
export const ratingNumber = value => ({ ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 })[value] ?? null;
export const draftKey = (profile, review) => `${profile.account.name}|${profile.name}|${review.reviewId}`;
export const reviewFingerprint = review => JSON.stringify([
  review.reviewId, review.updateTime, review.starRating, review.comment,
  review.replyStatus, review.reviewReply,
]);

export function mergeReviews(previous, incoming) {
  const records = new Map(previous.map(review => [review.reviewId, review]));
  for (const review of incoming) {
    const existing = records.get(review.reviewId);
    // Pagination can repeat a review. Prefer its newer observed version.
    if (!existing || Date.parse(review.updateTime || '') >= Date.parse(existing.updateTime || '') ||
      !Number.isFinite(Date.parse(existing.updateTime || ''))) records.set(review.reviewId, review);
  }
  const time = review => [review.createTime, review.updateTime].map(value => Date.parse(value || '')).find(Number.isFinite) ?? 0;
  return [...records.values()].sort((left, right) => time(right) - time(left));
}

export function reviewCounts(reviews) {
  const counts = { unanswered: 0, pending: 0, rejected: 0, replied: 0, unknown: 0, loaded: reviews.length };
  for (const review of reviews) counts[Object.hasOwn(counts, review.replyStatus) && review.replyStatus !== 'loaded' ? review.replyStatus : 'unknown']++;
  return counts;
}

const clean = value => String(value ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
function firstName(reviewer) {
  if (reviewer?.isAnonymous) return '';
  const full = clean(reviewer?.displayName);
  // Do not repeat handles, phone numbers, URLs, or suspicious public display names.
  if (full.length > 70 || !/^[\p{L}\p{M}][\p{L}\p{M} .'-]{0,69}$/u.test(full)) return '';
  const parts = full.split(/\s+/), first = parts[0];
  if (/^(?:مستخدم|مراجع|user|google|local)$/iu.test(first)) return '';
  const name = /^(?:عبد|أبو|ابو|أم|ام)$/u.test(first) ? parts.slice(0, 2).join(' ') : first;
  return [...name].length >= 2 && [...name].length <= 28 ? name : '';
}
const sensitivePattern = /أشعة|اشعة|رنين|مستشفى|مستشفي|عياد|طبيب|دكتور|أسنان|اسنان|تحاليل|مختبر|علاج|تشخيص|مريض|مرضى|وفاة|حامل|حمل|سرطان|إعاقة|اعاقة|medical|radiolog|clinic|hospital|\bscan\b|diagnos|patient|cancer|pregnan|dental|lawyer|محام|قانوني|تعويض/iu;
const complaintPattern = /سيئ|سيء|ضعيف|رديء|ردئ|مزعج|زحمة|انتظار|(?:مو|مش|ليس|غير)\s+(?:نظيف|جيد|كويس|ممتاز|مناسب|محترف|محترم)|(?:ما|لم)\s+(?:التزم|يلتزم|احترم|يحترم)|تأخير|تاخير|تأخر|تاخر|غالي|غالية|غش|نصب|مشكلة|مشاكل|ما أنصح|ما انصح|لا أنصح|لا انصح|مو راضي|غير راض|bad|poor|terrible|delay|expensive|disappoint|rude|never again|not recommend|not\s+(?:clean|good|professional|helpful)|unprofessional/iu;

export function suggestSaudiReply(profile, review, tone = 'friendly') {
  const text = clean(review.comment);
  const business = clean(profile.title).slice(0, 180) || 'النشاط';
  const category = clean(profile.category?.label);
  const rating = ratingNumber(review.starRating);
  const sensitive = sensitivePattern.test(`${business} ${category} ${text}`);
  const complaint = (rating !== null && rating <= 3) || complaintPattern.test(text);
  const name = sensitive ? '' : firstName(review.reviewer);
  const greeting = name ? `يا هلا ${name}،` : 'يا هلا وسهلا،';
  if (rating === null && !complaint) return {
    text: `شكرًا لمشاركتك تقييمك. نقدّر اهتمامك بـ${business}، ونسعد بملاحظاتك عبر قنوات النشاط الرسمية.`,
    sensitive, note: 'صياغة محايدة لأن عدد النجوم غير مؤكد.'
  };
  if (sensitive && complaint) return {
    text: `شكرًا لمشاركتك ملاحظاتك. نأسف لعدم رضاك، ونقدّر تواصلك مع إدارة ${business} عبر قنوات النشاط الرسمية لمناقشة ملاحظتك. حفاظًا على خصوصيتك، نرجو عدم نشر أي تفاصيل شخصية أو صحية هنا.`,
    sensitive: true, note: 'صياغة هادئة تراعي الخصوصية؛ لا تؤكد تلقي خدمة أو تفاصيل صحية.'
  };
  if (sensitive) return {
    text: `شكرًا لك على تقييمك${text ? ' وكلماتك الطيبة' : ''}. نعتز بثقتك في ${business}، ونسعد دائمًا بملاحظاتك. مع أطيب تمنياتنا لك.`,
    sensitive: true, note: 'صياغة تراعي الخصوصية دون تأكيد زيارة أو تشخيص أو نتيجة علاج.'
  };
  if (complaint) return {
    text: `${greeting} شكرًا إنك شاركتنا رأيك. نأسف إن تجربتك ما كانت على مستوى توقعاتك. يهمّنا نفهم ملاحظتك أكثر؛ تواصل معنا عبر قنوات ${business} الرسمية عشان نراجع التفاصيل معك.`,
    sensitive: false, note: 'راجع الوقائع قبل الإرسال؛ لا يتضمن الرد وعدًا أو إقرارًا بواقعة غير متحققة.'
  };
  const topics = [
    [/نظاف|نظيف|clean/iu, 'كلامك عن النظافة نعتز فيه'],
    [/موعد|مواعيد|التزام|punctual|on time/iu, 'ملاحظتك عن الالتزام بالموعد أسعدتنا'],
    [/تعامل|استقبال|أخلاق|اخلاق|لطيف|friendly|staff|service/iu, 'كلامك عن حسن التعامل محل تقديرنا'],
    [/شغل|شغله|شغلهم|اتقان|إتقان|تشطيب|تركيب|تفصيل|جودة|quality|craft/iu, 'إشادتك بالشغل والجودة تعني لنا كثير'],
    [/سريع|سرعة|سرعه|fast|quick/iu, 'إشادتك بسرعة الخدمة أسعدتنا'],
  ];
  const hasPraise = /ممتاز|جميل|رائع|رايع|راقي|مبدع|متقن|أفضل|افضل|أنصح|انصح|احترافي|محترف|great|excellent|amazing|perfect|recommend|professional/iu.test(text);
  const topic = hasPraise ? topics.find(([pattern]) => pattern.test(text))?.[1] : null;
  const thanks = rating === 5 ? 'تقييمك الجميل أسعدنا' : 'شكرًا لتقييمك وثقتك';
  const warm = tone === 'friendly' && rating === 5 ? '، وكلامك رفع المعنويات عندنا!' : '.';
  return {
    text: `${greeting} ${thanks} في ${business}. ${topic ? `${topic}${warm} ` : ''}شهادتك نعتز فيها، وحياك الله في أي وقت.`,
    sensitive: false, note: topic ? 'تخصيص مبني على موضوع ذكره صاحب التقييم؛ راجع الصياغة قبل اعتمادها.' : 'لم يُضف الرد تفاصيل خدمة لم يذكرها صاحب التقييم.'
  };
}

const valueLabels = {
  addressLines: 'العنوان', regionCode: 'الدولة', administrativeArea: 'المنطقة', locality: 'المدينة',
  sublocality: 'الحي', postalCode: 'الرمز البريدي', languageCode: 'اللغة', primaryPhone: 'الهاتف الأساسي',
  additionalPhones: 'هواتف إضافية', primaryCategory: 'الفئة الأساسية', additionalCategories: 'فئات إضافية',
  displayName: 'الاسم', name: 'المعرّف', status: 'الحالة', openingDate: 'تاريخ الافتتاح',
  description: 'الوصف', businessType: 'طبيعة النشاط', places: 'الأماكن', placeInfos: 'مناطق الخدمة',
  placeName: 'اسم المكان', placeId: 'معرّف المكان', periods: 'الفترات', openDay: 'يوم الفتح', closeDay: 'يوم الإغلاق',
  openTime: 'وقت الفتح', closeTime: 'وقت الإغلاق', hours: 'ساعة', minutes: 'دقيقة', seconds: 'ثانية', nanos: 'أجزاء الثانية',
  specialHourPeriods: 'الساعات الخاصة', startDate: 'بداية', endDate: 'نهاية', closed: 'مغلق',
  year: 'السنة', month: 'الشهر', day: 'اليوم', hoursTypeId: 'نوع الساعات', latitude: 'خط العرض', longitude: 'خط الطول',
};
const enumLabels = {
  OPEN: 'مفتوح', CLOSED_TEMPORARILY: 'مغلق مؤقتًا', CLOSED_PERMANENTLY: 'مغلق نهائيًا',
  CUSTOMER_LOCATION_ONLY: 'خدمة في موقع العميل', CUSTOMER_AND_BUSINESS_LOCATION: 'استقبال وخدمة في موقع العميل',
  MONDAY: 'الاثنين', TUESDAY: 'الثلاثاء', WEDNESDAY: 'الأربعاء', THURSDAY: 'الخميس', FRIDAY: 'الجمعة', SATURDAY: 'السبت', SUNDAY: 'الأحد',
};
export function displayValue(value, present = true, depth = 0) {
  if (!present) return 'غير محدد في استجابة Google';
  if (value === null || value === undefined) return 'غير محدد';
  if (typeof value === 'string') return enumLabels[value] || value || 'قيمة فارغة';
  if (typeof value === 'boolean') return value ? 'نعم' : 'لا';
  if (typeof value === 'number') return String(value);
  if (depth > 8) return JSON.stringify(value);
  if (Array.isArray(value)) return value.length ? value.map(item => displayValue(item, true, depth + 1)).join('\n• ') : 'قائمة فارغة';
  if (typeof value === 'object') return Object.entries(value).map(([key, item]) => `${valueLabels[key] || key}: ${displayValue(item, true, depth + 1)}`).join('\n') || 'بيانات فارغة';
  return 'غير محدد';
}
