import { responsiveImageAttributes, workImageSizes } from './responsive-images.mjs';
import { verifiedCaseResults } from './verified-case-results.mjs';

export const homeSectionsRevision = '2026-12-31';

// The home curates existing deliveries. Figures remain sourced from the case records.
const websites = [
 { title: ['تعاود للمقاولات', 'Tawod Contracting'], category: ['مقاولات', 'Construction'], image: '/assets/case-results/tawod-current-20261010.webp', width: 1348, height: 926, path: '/projects/tawod-contracting/', text: ['ربطتُ صفحات البناء والتشطيب بصور المشاريع المنفّذة، ليختار الزائر الخدمة ويرسل تفاصيل مشروعه من الموقع.', 'I connected construction and finishing services to completed projects so visitors can review the work and send a project enquiry.'] },
 { title: ['BOWDY LABS', 'BOWDY LABS'], category: ['ذكاء اصطناعي', 'Artificial intelligence'], image: '/assets/projects/bowdy-labs.webp', width: 1200, height: 750, path: '/projects/bowdy-labs/', text: ['صمّمت هوية رقمية وواجهة داكنة تشرح حلول الذكاء الاصطناعي وتساعد الشركات على اختيار الخدمة المناسبة.', 'I designed a visual identity and a dark interface that helps businesses compare AI services and choose the right one.'] },
 { title: ['سما سكان للأشعة', 'Sama Scan Radiology'], category: ['رعاية صحية', 'Healthcare'], image: '/assets/case-results/sama-current-20261010.webp', width: 1348, height: 926, path: '/projects/sama-scan/', text: ['جمعتُ تفاصيل الفحوصات وموقع المركز وطرق طلب الموعد في تجربة يسهل استخدامها من الجوال.', 'I brought exam details, directions and appointment requests together in a mobile-friendly site.'] }
];

const systems = [
 { title: ['نظام كرمز كافيه', 'Kermez operations'], category: ['إدارة المقاهي', 'Café operations'], image: '/assets/products/kermez-overview-20261007.webp', width: 1348, height: 926, path: '/products/kermez-control-center/', text: ['طوّرت لوحة تتيح للفريق تعديل المنيو ومتابعة الطلبات والمخزون في مكان واحد. تعرض الجولة بيانات تجريبية.', 'I built a dashboard for updating the menu and tracking orders and stock. The tour uses sample data.'], secondary: '/projects/kermez-cafe/' },
 { title: ['كتالوج دهانات عليا', 'Alya product catalog'], category: ['إدارة المنتجات', 'Product management'], image: '/assets/projects/alya-catalog-20261007.webp', width: 1348, height: 926, path: '/products/alya-catalog-control/', text: ['برمجت كتالوجًا يسهّل البحث عن الدهانات، ولوحة يتحكّم منها الفريق في الأسعار وتفاصيل المنتجات ونشرها.', 'I built a searchable paint catalogue and a dashboard where the team can update prices, edit product details and publish changes.'], secondary: '/projects/dahanat-alya-riyadh/' },
 { title: ['مركز قيادة سما سكان', 'Sama Scan control centre'], category: ['إدارة المواعيد', 'Appointment management'], image: '/assets/products/sama-overview.webp', width: 1200, height: 750, path: '/products/sama-scan-control-center/', text: ['ربطتُ طلبات المراجعين بالمواعيد والمتابعة في شاشة واحدة لفريق المركز. تعرض الجولة بيانات تجريبية.', 'I linked patient enquiries to appointments and follow-ups in one workspace. The tour uses sample data.'], secondary: '/projects/sama-scan/' }
];

const servicePaths = [
 { key: 'presence', glyph: 'search', label: ['حضور يُقنع', 'A persuasive presence'], headline: ['يرى العميل قيمتك، ويعرف كيف يبدأ معك.', 'Help customers see your value and take the next step.'], text: ['نربط هوية الموقع ومحتواه بظهورك في البحث والخرائط؛ لتصبح رحلة الوصول والتواصل أوضح.', 'Connect website identity and content with Search and Maps, making discovery and enquiries clearer.'], services: [
  { glyph: 'code', path: '/services/web-development/', title: ['المواقع والمتاجر', 'Websites & stores'], text: ['أصمّم وأبرمج تجربة تحمل هوية نشاطك، من صفحات الخدمات إلى رحلة اختيار المنتج.', 'I design and develop an experience shaped around your identity, from service pages to product discovery.'], tags: [['تصميم وتجربة', 'Design & UX'], ['برمجة وربط', 'Development & integration'], ['إطلاق ومراجعة', 'Launch & review']] },
  { glyph: 'pin', path: '/google-expert/', title: ['Google والظهور المحلي', 'Google & local visibility'], text: ['إعداد الملفات التجارية ومعالجة مشكلاتها، ومواءمة الموقع والمحتوى مع واقع النشاط.', 'Business Profile setup and troubleshooting, with website content aligned to the actual business.'], tags: [['ملف تجاري', 'Business Profile'], ['خرائط Google', 'Google Maps'], ['سيو محلي', 'Local SEO']] }
 ] },
 { key: 'operations', glyph: 'layers', label: ['تشغيل يُنجز', 'Work that flows'], headline: ['تفاصيل أعمالك، في مسارات يمكن متابعتها.', 'Bring your business details into workflows you can follow.'], text: ['نبدأ بالمهمة والفريق والقرار المطلوب، ثم نبني النظام أو الوكيل الذي يخدم طريقة عملك.', 'Start with the task, team and decision, then build the system or agent that supports the way you work.'], services: [
  { glyph: 'layers', path: '/services/crm-systems/', title: ['أنظمة CRM ولوحات التحكم', 'CRM & dashboards'], text: ['طلبات وعملاء ومتابعات وأدوار واضحة. استكشف معاينة، أو اطلب تجربة بهوية منشأتك.', 'Requests, customers, follow-up and clear roles. Explore a preview or request a trial with your business identity.'], tags: [['نظام مخصص', 'Custom system'], ['أدوار وصلاحيات', 'Roles & permissions'], ['تجربة فعلية', 'Working trial']] },
  { glyph: 'spark', path: '/services/ai-agents/', title: ['وكلاء AI وأتمتة الأعمال', 'AI agents & automation'], text: ['مساعد يؤدي مهمة محددة، بمعرفة منظمة وتكاملات وحدود واضحة وتدخل بشري عند الحاجة.', 'An assistant for a defined task, with structured knowledge, integrations, clear boundaries and human review.'], tags: [['معرفة ومصادر', 'Knowledge & sources'], ['أتمتة مهام', 'Task automation'], ['تقييم ومراجعة', 'Evaluation & review']] }
 ] },
 { key: 'security', glyph: 'shield', label: ['بنية تطمئن', 'A sound foundation'], headline: ['قرارات أمنية وهندسية تدعم استمرارية العمل.', 'Security and engineering decisions that support operations.'], text: ['نراجع المخاطر والصلاحيات والبنية ضمن نطاق واضح، ونرتّب المعالجة حسب أثرها على أعمالك.', 'Review risks, permissions and infrastructure within an agreed scope, prioritizing fixes by business impact.'], services: [
  { glyph: 'shield', path: '/services/cybersecurity/', title: ['الأمن السيبراني', 'Cybersecurity'], text: ['تقييم للموقع والأنظمة ضمن نطاق مصرح، مع أولويات معالجة والتحقق من الإصلاح.', 'Authorized website and system assessments, prioritized remediation and verification of fixes.'], tags: [['تقييم مخاطر', 'Risk assessment'], ['صلاحيات وحسابات', 'Access & accounts'], ['معالجة وتحقق', 'Remediation & verification']] },
  { glyph: 'cloud', path: '/services/cloud-solutions/', title: ['الحلول السحابية', 'Cloud solutions'], text: ['استضافة وبيئات ونسخ احتياطي وصلاحيات، تُختار حسب الاستخدام والميزانية.', 'Hosting, environments, backups and permissions selected around your usage and budget.'], tags: [['بنية واستضافة', 'Architecture & hosting'], ['بيئات وصلاحيات', 'Environments & access'], ['مراقبة وتكلفة', 'Monitoring & cost']] }
 ] }
];

const stages = [
 {
  key: 'discover',
  label: ['الهدف', 'Define'],
  title: ['ما الذي تريد تحسينه؟', 'What needs to improve?'],
  text: ['نتتبّع خطوات عميلك ونحدّد ما يعيقه. ثم نتفق على أول تغيير وكيف نقيس أثره.', 'We find where customers get stuck, decide what to change and agree on how to measure progress.'],
  output: ['ملخّص يحدّد الهدف ونطاق العمل وأولويات التنفيذ.', 'A brief covering the goal, scope and priorities.'],
  example: ['يتأخّر التسعير حين تصل الطلبات من دون تحديد نوع المشروع أو موقعه.', 'Quotes take longer when requests arrive without a project type or location.']
 },
 {
  key: 'design',
  label: ['التصميم', 'Design'],
  title: ['كيف نختصر الطريق على عميلك؟', 'How can we make it easier?'],
  text: ['أصمّم الواجهات بهوية نشاطك. نجرّب خطوات الطلب معًا ونحذف ما لا يحتاجه العميل.', 'I design screens that fit your brand. We walk through them together and cut unnecessary steps.'],
  output: ['تصوّر للواجهات يوضّح ترتيب المحتوى وتسلسل الخطوات.', 'A preview of the screens and how they connect.'],
  example: ['يختار العميل نوع المشروع ويحدّد موقعه في نموذج قصير من صفحة الخدمة.', 'A short form on the service page asks for the project type and location.']
 },
 {
  key: 'build',
  label: ['التنفيذ', 'Build'],
  title: ['جرّب المشروع قبل إطلاقه', 'Test the project before launch'],
  text: ['أبرمج الواجهات وأربطها بأنظمتك. تجرّب النسخة على أجهزتك، ثم أعدّلها وأعيد اختبارها.', 'I build the screens and connect them to your systems. You test the result, then I refine it and retest.'],
  output: ['نسخة تجريبية تختبر فيها كل خطوة كما يراها عميلك.', 'A working preview you can test as a customer.'],
  example: ['نرسل طلبًا من الجوال ونتأكد من ظهور رسالة التأكيد ووصول التفاصيل إلى الفريق.', 'We test the mobile form and check both the confirmation and the request your team receives.']
 },
 {
  key: 'launch',
  label: ['الإطلاق', 'Launch'],
  title: ['كيف يدير فريقك المشروع؟', 'How will your team run it?'],
  text: ['بعد موافقتك، أنشر المشروع وأدرّب فريقك على استخدامه. نحدّد معًا مؤشرات المتابعة.', 'With your approval, I launch the project, train your team and agree with you on what to track.'],
  output: ['المشروع المنشور ودليل الاستخدام وصلاحيات الإدارة المتفق عليها.', 'The live project, a guide and agreed admin access.'],
  example: ['نقيس نسبة إكمال الطلب ونحدّد أين يتوقّف الزوّار قبل الإرسال.', 'We measure form completion and check where people drop off.']
 }
];

// The same quote request, illustrated at each stage without customer data.
const stageArt = {
 discover: `
  <g transform="rotate(-7 122 75)">
   <rect x="65" y="21" width="120" height="110" rx="13" fill="#99bfff" opacity=".32"/>
   <rect x="73" y="15" width="120" height="110" rx="13" fill="#f2f7ff"/>
   <circle cx="96" cy="39" r="8" fill="#3775d6"/><path d="M93 39l2 2 4-5" stroke="white"/>
   <path d="M114 39h47M91 63h72M91 77h57M91 91h40" stroke="#5779aa" stroke-width="5"/>
   <path d="M91 107h24" stroke="#2d6edf" stroke-width="6"/>
  </g>
  <circle cx="211" cy="85" r="55" fill="#0a2042" opacity=".25"/>
  <circle cx="211" cy="80" r="51" fill="#3274d8" stroke="#bedbff"/>
  <circle cx="211" cy="80" r="38" stroke="#f1f7ff" stroke-width="11"/>
  <circle cx="211" cy="80" r="17" stroke="#f1f7ff" stroke-width="10"/>
  <path d="M211 80l52-52" stroke="#0d3266" stroke-width="8"/>
  <path d="M211 80l52-52" stroke="#98f3de" stroke-width="4"/>
  <path d="M252 39l2-16 21-16-3 16 15-1-21 17Z" fill="#98f3de"/>`,
 design: `
  <rect x="51" y="22" width="202" height="113" rx="11" fill="#99c7ff" opacity=".3"/>
  <rect x="58" y="15" width="202" height="113" rx="11" fill="#f2f7ff"/>
  <path d="M59 35h200" stroke="#c9dafa"/>
  <path d="M71 25h.2m8 0h.2m8 0h.2" stroke="#7b99ca" stroke-width="4"/>
  <rect x="73" y="49" width="63" height="65" rx="6" fill="#d7e5fd"/>
  <path d="M80 104l16-21 11 11 9-14 14 24Z" fill="#6f9dec"/>
  <circle cx="95" cy="66" r="7" fill="#4680df"/>
  <path d="M152 53h48" stroke="#284c84" stroke-width="6"/>
  <rect x="149" y="67" width="95" height="18" rx="5" stroke="#a9c3ec"/>
  <rect x="149" y="94" width="75" height="20" rx="5" fill="#3472d6"/>
  <path d="M192 102l16 36 6-12 14-4Z" fill="#73e4d1" stroke="#183862" stroke-width="3"/>
  <path d="M143 44h107v76H143Z" stroke="#4878c0" stroke-width="1" stroke-dasharray="4 4"/>
  <path d="M251 53h38v33h-28" stroke="#9bffea" stroke-dasharray="4 5"/>
  <circle cx="289" cy="53" r="6" fill="#9bffea"/>`,
 build: `
  <rect x="102" y="19" width="179" height="102" rx="10" fill="#dceaff" stroke="#92baf7"/>
  <rect x="111" y="28" width="161" height="84" rx="5" fill="#132f58"/>
  <path d="M89 122h203l-10 9H99Z" fill="#afcffc"/>
  <path d="M183 42l-12 14 12 14m28-28 12 14-12 14m-9-30-10 32" stroke="#9af0df" stroke-width="4"/>
  <path d="M158 86h58m-58 11h38" stroke="#8eb7ff" stroke-width="4"/>
  <rect x="48" y="12" width="70" height="126" rx="13" fill="#142e56" stroke="#b7d5ff" stroke-width="3"/>
  <rect x="54" y="19" width="58" height="111" rx="8" fill="#f2f7ff"/>
  <path d="M75 24h16M64 44h36m-36 11h27" stroke="#80a0cf" stroke-width="4"/>
  <rect x="63" y="67" width="40" height="16" rx="4" fill="#d1e3fe"/>
  <rect x="63" y="91" width="40" height="17" rx="4" fill="#3e7ce1"/>
  <circle cx="261" cy="95" r="28" fill="#87efd6" stroke="#12335b" stroke-width="4"/>
  <path d="M248 95l9 9 17-18" stroke="#103b54" stroke-width="5"/>`,
 launch: `
  <rect x="61" y="17" width="212" height="116" rx="13" fill="#f2f7ff"/>
  <path d="M77 32h.1m8 0h.1m8 0h.1" stroke="#7b99ca" stroke-width="4"/>
  <path d="M61 44h212M167 54v67" stroke="#ccddf6"/>
  <circle cx="115" cy="87" r="25" stroke="#cedffb" stroke-width="12"/>
  <path d="M115 62a25 25 0 1 1-25 25" stroke="#3677da" stroke-width="12"/>
  <path d="M106 87l6 6 12-13" stroke="#29528f" stroke-width="4"/>
  <path d="M183 66h63m-63 20h46m-46 20h26" stroke="#588fe9" stroke-width="9"/>
  <path d="M269 41l21-14m-6 28 19-1m-41-27 4-17" stroke="#98efdc" stroke-width="3"/>
  <circle cx="248" cy="99" r="23" fill="#bcfff0" fill-opacity=".86" stroke="#1a3765" stroke-width="6"/>
  <path d="M265 116l23 22" stroke="#8ee9d7" stroke-width="10"/>`
};

export function renderHomeSections({ english = false, site, esc, icon, button, faqHtml, serviceItems }) {
 const t = pair => pair[english ? 1 : 0];
 const prefix = english ? '/en' : '';
 const href = path => `${prefix}${path}`;
 const link = (path, pair, cls = 'home-text-link', label = '') => `<a class="${cls}" href="${href(path)}"${label ? ` aria-label="${esc(label)}"` : ''}>${esc(t(pair))}${icon('arrow')}</a>`;
 const heading = (number, label, title, text, action = '') => `<div class="home-section-heading"><div><p class="home-chapter"><span dir="ltr">${number}</span>${esc(t(label))}</p><h2>${t(title)}</h2>${text ? `<p class="home-section-lead">${esc(t(text))}</p>` : ''}</div>${action}</div>`;
 const tabs = (id, choices, label, cls = '') => `<div class="home-tabs ${cls}" role="tablist" aria-label="${esc(t(label))}" data-home-tab-controls hidden>${choices.map((choice, i) => `<button type="button" role="tab" id="${id}-tab-${choice.key}" aria-controls="${id}-panel-${choice.key}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-home-tab="${choice.key}">${choice.glyph ? icon(choice.glyph) : ''}<span>${esc(t(choice.label))}</span>${cls === 'home-stage-tabs' ? `<small dir="ltr" aria-hidden="true">0${i + 1}</small>` : ''}</button>`).join('')}</div>`;
 const panelAttrs = (id, key) => `id="${id}-panel-${key}" role="tabpanel" aria-labelledby="${id}-tab-${key}" data-home-panel="${key}"`;
 const workCard = (project, i) => {
  const name = esc(t(project.title));
  const artLabel = english ? `Enlarge the ${name} interface` : `تكبير واجهة ${name}`;
  return `<article class="home-work-card">
   <a class="home-work-art" href="${project.image}" data-home-preview aria-label="${artLabel}">
    <span class="work-frame">
     <span class="work-frame-bar" aria-hidden="true"><i></i><i></i><i></i></span>
     <img src="${project.image}"${responsiveImageAttributes(project.image, workImageSizes)} width="${project.width}" height="${project.height}" alt="${name} — ${english ? 'project interface' : 'واجهة المشروع'}" loading="lazy" decoding="async">
    </span>
    <span class="work-magnify">${icon('search')}</span>
   </a>
   <div class="home-work-copy">
    <p class="home-work-category"><span dir="ltr" aria-hidden="true">0${i + 1}</span>${esc(t(project.category))}</p>
    <h3><bdi>${name}</bdi></h3>
    <p class="work-description">${esc(t(project.text))}</p>
    <div class="home-work-actions">
     ${link(project.path, project.secondary ? ['جولة في النظام', 'Explore the system'] : ['استكشف المشروع', 'Explore project'], 'home-text-link', english ? `Explore ${t(project.title)}` : `استكشف ${t(project.title)}`)}
     ${project.secondary ? link(project.secondary, ['قصة المشروع', 'Case study'], 'home-secondary-link', english ? `Case study for ${t(project.title)}` : `قصة مشروع ${t(project.title)}`) : ''}
    </div>
   </div>
  </article>`;
 };
 const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
 const signed = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero', maximumFractionDigits: 2 });
 const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
 const metricRow = metric => {
  const rate = metric.type === 'rate';
  const value = number => `${count.format(number)}${rate ? '%' : ''}`;
  const difference = metric.after - metric.before;
  const change = rate
   ? `<bdi dir="ltr">${signed.format(difference)}</bdi> <small>${english ? 'percentage points' : 'نقطة مئوية'}</small>`
   : `<bdi dir="ltr">${metric.before ? percent.format(difference / metric.before) : '—'}</bdi>`;
  return `<tr><th scope="row">${esc(t(metric.label))}</th><td><bdi dir="ltr">${value(metric.before)}</bdi></td><td><bdi dir="ltr">${value(metric.after)}</bdi></td><td>${change}</td></tr>`;
 };
 const resultCard = slug => {
  const result = verifiedCaseResults[slug];
  const tawod = slug === 'tawod-contracting';
  const name = tawod ? ['تعاود للمقاولات', 'Tawod Contracting'] : ['سما سكان للأشعة', 'Sama Scan Radiology'];
  const main = result.metrics.find(m => m.key === (tawod ? 'sessions' : 'profile-call-clicks'));
  const unit = tawod ? ['جلسة إضافية على الموقع', 'additional website sessions'] : ['ضغطة إضافية على زر الاتصال', 'additional call-button clicks'];
  const rangeOf = key => {
   const metric = result.metrics.find(item => item.key === key);
   const from = count.format(metric.before);
   const to = count.format(metric.after);
   return english ? `from ${from} to ${to}` : `من ${from} إلى ${to}`;
  };
  const note = tawod
   ? [`زادت الأحداث الرئيسية ${rangeOf('key-events')}، وتراجعت نسبة الجلسات المتفاعلة ونسبة الجلسات التي سجّلت حدثًا رئيسيًا.`, `Key events rose ${rangeOf('key-events')}. Both the engagement rate and the share of sessions with a key event fell.`]
   : [`زادت طلبات الاتجاهات ${rangeOf('direction-requests')}. ترصد Google ضغطات زر الاتصال، ويحتاج تأكيد المكالمات والحجوزات إلى سجلات المركز.`, `Direction requests rose ${rangeOf('direction-requests')}. Google counts button clicks. Confirming calls and bookings requires the centre’s records.`];
  const context = tawod
   ? ['لا تفصل هذه المقارنة أثر التصميم أو تحسين محركات البحث عن بقية العوامل.', 'The comparison cannot isolate the effect of design or SEO from other factors.']
   : ['تشمل بيانات الملف التجاري البحث وخرائط Google، وقد تتضمن زيارات من الإعلانات.', 'Business Profile data covers Google Search and Maps and may include visits from ads.'];
  const periods = [['before', ['قبل', 'Before']], ['after', ['بعد', 'After']]];
  const max = Math.max(main.before, main.after, 1);
  const date = stamp => new Intl.DateTimeFormat(english ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'short', calendar: 'gregory', numberingSystem: 'latn', timeZone: 'UTC' }).format(new Date(stamp));
  const range = `${date(result.before.start)} – ${date(result.after.end)} ${result.after.end.slice(0, 4)}`;
  return `<article class="home-result-case" data-result="${slug}">
   <div class="result-snapshot">
    <div class="result-title">${icon(tawod ? 'chart' : 'pin')}<h3>${t(name)}</h3></div>
    <div class="result-duration"><span>${range}</span><span>${result.days} ${english ? 'days per period' : 'يومًا لكل فترة'}</span></div>
    <div class="result-highlight"><strong dir="ltr">${signed.format(main.after - main.before)}</strong><span>${t(unit)}</span></div>
    <div class="result-bars">${periods.map(([key, label]) => `<div><span>${t(label)}</span>
     <svg aria-hidden="true" width="100%" height="9"><rect x="0" y="0" rx="4.5" height="9" width="${(main[key] / max * 100).toFixed(2)}%"/></svg>
     <bdi dir="ltr">${count.format(main[key])}</bdi></div>`).join('')}</div>
   </div>
   <div class="result-content">
    <p class="result-source"><bdi>${esc(t(result.sourceSystem))}</bdi></p>
    <p class="home-evidence-note">${esc(t(note))}</p>
    <details class="result-comparison">
     <summary>${english ? 'Compare all metrics' : 'مقارنة كل المؤشرات'}${icon('chevron')}</summary>
     <dl>${periods.map(([key, label]) => `<div><dt>${t(label)}</dt><dd>${esc(t(result[key].label))}</dd></div>`).join('')}</dl>
     <table class="home-result-table">
      <caption>${english ? 'Performance comparison' : 'مقارنة الأداء'} · ${t(name)}</caption>
      <thead><tr><th scope="col">${english ? 'Metric' : 'المؤشر'}</th>${periods.map(([, label]) => `<th scope="col">${t(label)}</th>`).join('')}<th scope="col">${english ? 'Change' : 'التغيّر'}</th></tr></thead>
      <tbody>${result.metrics.map(metricRow).join('')}</tbody>
     </table>
     <p class="home-evidence-note">${t(context)}</p>
    </details>
    ${link(`/projects/${slug}/#results`, ['الدراسة والمصادر', 'Case study & sources'], 'home-text-link', english ? `${t(name)} case study and sources` : `دراسة ${t(name)} والمصادر`)}
   </div>
  </article>`;
 };
 const workModes = [
  { key: 'websites', label: ['مواقع وهوية', 'Websites'], glyph: 'code' },
  { key: 'systems', label: ['أنظمة وتشغيل', 'Systems'], glyph: 'layers' },
  { key: 'results', label: ['نتائج موثّقة', 'Results'], glyph: 'chart' }
 ];
 const chips = values => `<ul class="home-chips">${values.map(pair => `<li>${esc(t(pair))}</li>`).join('')}</ul>`;
 const serviceCard = service => `<article class="home-service-card"><div class="home-service-symbol" aria-hidden="true">${icon(service.glyph)}</div><h4><a href="${href(service.path)}">${esc(t(service.title))}</a></h4><p>${esc(t(service.text))}</p>${chips(service.tags)}${link(service.path, ['استكشف الخدمة', 'Explore the service'], 'home-text-link', `${english ? 'Explore' : 'استكشف خدمة'} ${t(service.title)}`)}</article>`;
 const workId = english ? 'work' : 'home-work';
 const methodId = english ? 'about' : 'home-method';
 const faqId = english ? 'faq' : 'home-faq';
 const contactId = english ? 'contact' : 'home-contact';

 return `<section class="section-pad home-services-section" id="services"><div class="container">
 ${heading('01', ['الخدمات / حلول مترابطة', 'SERVICES / CONNECTED CAPABILITIES'], ['طموحك يحدّد المسار.<br><em>والهندسة تجمع التفاصيل.</em>', 'Your ambition sets the direction.<br><em>Engineering connects the details.</em>'], ['ابدأ بما تريد تغييره في أعمالك؛ واستكشف الخدمات التي تخدم هذا الهدف.', 'Start with what you want to change in your business, then explore the services supporting that goal.'], link('/services/', ['جميع الخدمات', 'All services']))}
 <div class="home-service-paths" data-home-tabs>${tabs('home-services', servicePaths, ['ما هدف مشروعك؟', 'What is your project’s goal?'], 'home-goal-tabs')}<div class="home-service-panels">${servicePaths.map(path => `<div class="home-service-path" ${panelAttrs('home-services', path.key)}><div class="home-path-intro"><span class="home-path-line" aria-hidden="true"></span><div><h3>${esc(t(path.headline))}</h3><p>${esc(t(path.text))}</p></div></div><div class="home-service-grid">${path.services.map(serviceCard).join('')}</div></div>`).join('')}</div><div class="home-service-more"><span>${english ? 'Connect the next layer' : 'أكمل المسار الذي يحتاجه مشروعك'}</span>${link('/services/seo/', ['تحسين محركات البحث', 'SEO'])}${link('/google-ads/', ['إعلانات Google', 'Google Ads'])}${link('/services/knowledge-bases/', ['قواعد المعرفة', 'Knowledge bases'])}</div></div>
 <a class="home-trial-link" href="${prefix}/services/crm-systems/#crm-personal-trial"><span class="home-trial-icon">${icon('layers')}</span><span><strong>${english ? 'Picture a system with your business identity.' : 'تصوّر نظامًا يحمل هوية منشأتك.'}</strong><small>${english ? 'Add your name and logo. Explore how a sample request moves through your team.' : 'ضع اسمك وشعارك، واستكشف كيف ينتقل الطلب بين أعضاء فريقك.'}</small></span>${icon('arrow')}</a>
 <details class="home-service-directory"><summary>${english ? 'Looking for a specific service? Explore the full directory.' : 'تبحث عن خدمة محددة؟ استكشف دليل الخدمات كاملًا.'}</summary><nav class="home-service-catalog" aria-label="${english ? 'Complete service directory' : 'دليل الخدمات الكامل'}">${serviceItems.map(service => `<a href="${href(`/services/${service.slug}/`)}" aria-label="${esc(english ? `View ${service.title} service details` : `تفاصيل خدمة ${service.title}`)}" data-home-catalog-link>${esc(service.title)}${icon('arrow')}</a>`).join('')}</nav></details>
 </div></section>
<section class="section-pad home-work-section" id="${workId}"><div class="container">
 ${heading('02', ['مختارات من أعمالي', 'SELECTED WORK'], ['أعمالٌ تحمل هوية أصحابها.<br><em>وبصمتي في تفاصيلها.</em>', 'Each project reflects its owner.<br><em>My craft is in the details.</em>'], ['استكشف مواقع صمّمتها وأنظمة برمجتها لإدارة الطلبات والمواعيد، وقارن أداء مشروعين بالأرقام.', 'Explore websites I designed and tools I built to manage orders and appointments. See how two projects performed over time.'], link('/projects/', ['جميع الأعمال', 'All projects']))}
 <div class="home-work-explorer" data-home-tabs>
  ${tabs('home-work', workModes, ['استكشف أعمالي', 'Explore my work'])}
  <div class="home-work-panels">
   ${[websites, systems].map((items, i) => `<div ${panelAttrs('home-work', workModes[i].key)}>
    <h3 class="work-panel-title">${t(workModes[i].label)}</h3>
    <div class="home-work-grid">${items.map(workCard).join('')}</div>
    ${i === 1 ? `<div class="work-products">${link('/products/', ['جميع الأنظمة وجولات المنتجات', 'All systems and product tours'])}</div>` : ''}
   </div>`).join('')}
   <div ${panelAttrs('home-work', 'results')}>
    <h3 class="work-panel-title">${t(workModes[2].label)}</h3>
    <div class="home-results-grid">${['tawod-contracting', 'sama-scan'].map(resultCard).join('')}</div>
   </div>
  </div>
 </div>
 <nav class="home-work-directory" aria-label="${english ? 'More portfolio links' : 'المزيد من أعمالي'}">
  ${link('/work-evidence/', ['سجل الأعمال وأدلّتها', 'Work record and evidence'])}
  ${link('/projects/archive/', ['أرشيف المواقع والأنظمة والخرائط', 'Website, system and Maps archive'])}
 </nav>
 <dialog class="work-viewer" aria-labelledby="work-viewer-title">
  <div class="work-viewer-head">
   <strong id="work-viewer-title" dir="auto"></strong>
   <button type="button" data-zoom aria-pressed="false">${icon('search')}<span>${english ? 'Zoom' : 'تكبير'}</span></button>
   <button type="button" data-close aria-label="${english ? 'Close preview' : 'إغلاق المعاينة'}" autofocus>${icon('close')}</button>
  </div>
  <div class="work-viewer-body" tabindex="0" role="region" aria-label="${english ? 'Project screenshot' : 'صورة واجهة المشروع'}"></div>
 </dialog>
 </div></section>
 <section class="section-pad home-method-section" id="${methodId}" aria-labelledby="method-heading">
  <div class="container">
   <div class="home-section-heading">
    <div>
     <p class="home-chapter"><span dir="ltr">03</span>${english ? 'HOW I WORK' : 'منهج العمل'}</p>
     <h2 id="method-heading">${english ? 'From idea to launch.<br><em>What do you get at each step?</em>' : 'من الفكرة إلى الإطلاق،<br><em>ماذا تستلم في كل مرحلة؟</em>'}</h2>
    </div>
    ${link('/about/', ['تعرّف عليّ وعلى خبرتي', 'About me and my work'])}
   </div>
   <div class="home-method-frame" data-home-tabs data-method>
    ${tabs('delivery', stages, ['مراحل العمل', 'Project stages'], 'home-stage-tabs')}
    <div class="home-stage-panels">
     ${stages.map((stage, index) => `<div class="home-stage-panel" ${panelAttrs('delivery', stage.key)}>
      <div class="home-stage-copy">
       <p class="method-stage-label">${t(stage.label)}</p>
       <h3>${esc(t(stage.title))}</h3>
       <p class="method-description">${esc(t(stage.text))}</p>
       <div class="home-stage-output">
        <span>${icon('check')}</span>
        <div><h4>${english ? 'What you receive' : 'ما تستلمه'}</h4><p>${esc(t(stage.output))}</p></div>
       </div>
      </div>
      <figure class="method-example">
       <div class="method-example-label"><span>${english ? 'Example' : 'مثال تطبيقي'}</span>${english ? 'Quote request' : 'طلب عرض سعر'}</div>
       <svg class="method-sketch" viewBox="0 0 340 150" width="340" height="150" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <path d="M20 33v-9h9m282 0h9v9M20 117v9h9m282 0h9v-9" stroke="#9fcfff" opacity=".55"/>
        <g>${stageArt[stage.key]}</g>
       </svg>
       <figcaption>
        <span>${esc(t(stage.example))}</span>
        ${link('/projects/tawod-contracting/#experience', ['تجربة تعاود', 'Tawod case study'], 'method-case-link')}
       </figcaption>
      </figure>
      <div class="method-actions">
       ${index ? `<button type="button" class="method-previous" data-method-prev="${stages[index - 1].key}" hidden aria-label="${english ? 'Previous step' : 'السابق'} · ${t(stages[index - 1].label)}">${icon('arrow')}<span>${english ? 'Previous' : 'السابق'}</span></button>` : ''}
       ${index < stages.length - 1 ? `<button type="button" class="method-step-action" data-method-next="${stages[index + 1].key}" hidden>${english ? 'Next' : 'التالي'}<span>${t(stages[index + 1].label)}</span>${icon('arrow')}</button>` : `<a class="method-step-action" href="#${contactId}">${english ? 'Start a project' : 'ناقش مشروعك'}${icon('arrow')}</a>`}
      </div>
     </div>`).join('')}
    </div>
   </div>
   <nav class="home-useful-links" aria-label="${english ? 'Related work and resources' : 'أعمال وأدوات ذات صلة'}">
    ${[
     ['pin', '/google-maps-projects/', 'أعمال خرائط Google', 'Google Maps portfolio'],
     ['search', '/google-business-profile-audit/', 'فحص مجاني لملف Google', 'Free Business Profile check'],
     ['globe', '/blog/technical-seo-saudi-businesses/', 'دليل تشخيص الفهرسة', 'Indexing guide',
      english ? 'Read the complete guide: Indexing guide for Saudi businesses' : 'اقرأ الدليل كاملًا: دليل تشخيص الفهرسة للشركات السعودية'],
     ['book', '/blog/', 'أدلة ومقالات عملية', 'Guides and articles']
    ].map(([glyph, path, ar, en, label]) => `<a href="${href(path)}"${label ? ` aria-label="${esc(label)}"` : ''}>${icon(glyph)}<span>${english ? en : ar}</span>${icon('arrow')}</a>`).join('')}
   </nav>
  </div>
 </section>

 <section class="section-pad home-faq-section" id="${faqId}"><div class="container home-faq-grid"><div class="home-faq-intro"><p class="home-chapter"><span dir="ltr">04</span>${english ? 'BEFORE WE BEGIN' : 'قبل أن نبدأ'}</p><h2>${english ? 'Clear answers.<br><em>A confident first step.</em>' : 'إجابات صريحة.<br><em>وبداية على وضوح.</em>'}</h2><p>${english ? 'Scope, deliverables and dependencies are discussed from the start. Here are the questions that help frame the conversation.' : 'النطاق والمخرجات والاعتماديات تُناقش من البداية. هنا إجابات تساعدك على ترتيب الصورة قبل التنفيذ.'}</p>${link('/contact/', ['عندك سؤال عن مشروعك؟', 'A question about your project?'])}<div class="home-faq-mark" aria-hidden="true">?</div></div><div class="home-faq-list">${faqHtml}</div></div></section>

 <section class="section-pad home-contact-section" id="${contactId}"><div class="container"><div class="home-contact-panel"><div class="home-contact-orbit" aria-hidden="true"><span></span><span></span><strong dir="ltr">ES.</strong></div><div class="home-contact-copy"><p class="home-chapter"><span dir="ltr">05</span>${english ? 'YOUR NEXT CHAPTER' : 'الفصل القادم / مشروعك'}</p><h2>${english ? 'Your idea deserves<br><em>thoughtful execution.</em>' : 'فكرتك تستحقّ<br><em>تنفيذًا يليق بها.</em>'}</h2><p>${english ? 'Tell me about your business and what you want to build or improve. We will define a clear starting point, scope and delivery path.' : 'حدّثني عن أعمالك وما تريد بناءه أو تحسينه. نحدّد نقطة البداية ونطاق التنفيذ، ونرسم الطريق من الفكرة إلى تجربة يمكنك مراجعتها.'}</p><div class="home-contact-actions">${button(`${site.whatsapp}?text=${encodeURIComponent(english ? 'Hello Eng. Eslam, I would like to discuss a digital project.' : 'مرحبًا م. إسلام، أرغب في مناقشة مشروع تقني.')}`, english ? 'Discuss it on WhatsApp' : 'نتكلم عن مشروعك', '', true)}${button(href('/book/'), english ? 'Book a consultation' : 'احجز استشارة', 'button-ghost')}</div><div class="home-contact-bottom"><span>${icon('pin')}${english ? 'Riyadh · working remotely across Saudi Arabia' : 'الرياض · وخدمة عن بُعد داخل السعودية'}</span><a href="${href('/contact/')}">${english ? 'All contact options' : 'كل طرق التواصل'}${icon('arrow')}</a></div></div></div></div></section>`;
}
