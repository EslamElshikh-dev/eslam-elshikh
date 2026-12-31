import { portfolioStats } from './portfolio-stats.mjs';
import { renderHomeSignature } from './home-signature.mjs';
import { renderGooglePartnerSection } from './google-partner.mjs';

export const homeOpeningRevision = '2026-12-31';

function renderExpertiseRibbon({ english, esc, icon }) {
 const prefix = english ? '/en' : '';
 const items = [
  ['shield', '/services/cybersecurity/', 'أمن سيبراني', 'Cybersecurity'],
  ['code', '/services/web-development/', 'برمجة مواقع ومتاجر', 'Websites & e-commerce'],
  ['pin', '/google-expert/', 'خبير خرائط جوجل', 'Google Maps expert'],
  ['spark', '/services/ai-agents/', 'مطور وكلاء AI', 'AI agent developer'],
  ['megaphone', '/google-ads/', 'خبير إعلانات جوجل', 'Google Ads expert']
 ];
 const group = duplicate => `<div class="home-ticker-group" dir="${english ? 'ltr' : 'rtl'}"${duplicate ? ' aria-hidden="true"' : ''}>${items.map(([glyph, path, ar, en]) => `<a href="${prefix}${path}"${duplicate ? ' tabindex="-1"' : ''}>${icon(glyph)}<span>${esc(english ? en : ar).replace('AI', '<bdi dir="ltr">AI</bdi>')}</span><span class="home-ticker-divider" aria-hidden="true"></span></a>`).join('')}</div>`;
 return `<div class="home-ticker" data-home-ticker role="region" aria-label="${english ? 'My areas of expertise' : 'مجالات خبرتي'}"><button class="home-ticker-toggle" type="button" data-ticker-toggle aria-pressed="false" aria-label="${english ? 'Pause the moving expertise ribbon' : 'إيقاف الشريط المتحرك'}" hidden><span class="ticker-pause" aria-hidden="true"><svg viewBox="0 0 16 16" fill="currentColor"><rect x="4" y="3" width="2.5" height="10" rx="1"></rect><rect x="9.5" y="3" width="2.5" height="10" rx="1"></rect></svg></span><span class="ticker-play" aria-hidden="true"><svg viewBox="0 0 16 16" fill="currentColor"><path d="M5 3.5 12 8l-7 4.5z"></path></svg></span></button><div class="home-ticker-window" dir="ltr"><div class="home-ticker-track">${group(false)}${group(true)}${group(true)}</div></div></div>`;
}

const statLinks = [
  ['/credentials/', 'شهادات مهنية', 'Professional credentials', 'award'],
  ['/credentials/#selected-evidence', 'دراسات حالة مختارة', 'Selected case studies', 'report'],
  ['/google-maps-projects/', 'ملفًا على خرائط Google', 'Google Maps profiles', 'map'],
  ['/projects/#work-gallery', 'مشروع ويب', 'Web projects', 'browser']
];

const symbols = {
  award: '<circle cx="12" cy="9" r="6.5"/><path d="m9.5 9 1.7 1.7 3.5-3.5M7.5 14 6 22l6-3 6 3-1.5-8"/>',
  report: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h5m-5 9v-2m4 2v-4m4 4v-6"/>',
  map: '<path d="M17 8c0 4-5 8.5-5 8.5S7 12 7 8a5 5 0 1 1 10 0Z"/><circle cx="12" cy="8" r="1.6"/><path d="M6 14H4.5L2 21h20l-2.5-7H18"/>',
  browser: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2 9h20M6 6.5h.1m2.8 0H9M9 12l-2.5 2.5L9 17m6-5 2.5 2.5L15 17"/>',
  question: '<path d="M21 11.5a9 9 0 0 1-9 9H4l1.4-3.1a9 9 0 1 1 15.6-5.9Z"/><path d="M9.7 9a2.4 2.4 0 1 1 3.6 2.1c-1 .6-1.3 1-1.3 2m0 2.8v.1"/>'
};
const symbol = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${symbols[name]}</svg>`;

function renderHomeStats({ site, english, esc, icon }) {
  const stats = portfolioStats(site);
  return `<div class="container stats-bar reveal" id="portfolio-stats" role="group" aria-label="${english ? 'Portfolio in numbers' : 'أعمالي بالأرقام'}">
    ${statLinks.map(([path, ar, en, glyph], i) => `<a href="${english ? '/en' : ''}${path}">
      ${symbol(glyph)}${icon('arrow', 'stat-arrow')}
      <strong dir="ltr">${esc(stats[i].value)}</strong>
      <span>${english ? en : ar}</span>
    </a>`).join('')}
  </div>`;
}

function renderHomeJourney({ english, icon }) {
  const paths = [
    ['services', 'code', 'الخدمات', 'Services'],
    [english ? 'work' : 'home-work', 'briefcase', 'الأعمال', 'Work'],
    [english ? 'about' : 'home-method', 'nodes', 'منهج العمل', 'Approach', 'منهجي', 'Process'],
    [english ? 'faq' : 'home-faq', 'question', 'الأسئلة', 'FAQ'],
    [english ? 'contact' : 'home-contact', 'mail', 'نبدأ مشروعك', 'Start a project', 'تواصل', 'Contact']
  ];
  return `<nav class="home-journey-nav" data-home-journey aria-label="${english ? 'On this page' : 'أقسام الصفحة الرئيسية'}">
    <div class="container home-journey-inner">
      <a class="home-journey-home" href="#home-opening" aria-label="${english ? 'Back to the top' : 'العودة إلى بداية الصفحة'}"><span dir="ltr">ES<i>.</i></span></a>
      <div class="home-journey-links">${paths.map(([id, glyph, ar, en, shortAr, shortEn]) => {
        const label = english ? en : ar;
        const short = english ? shortEn : shortAr;
        return `<a href="#${id}" data-home-section="${id}">
          ${glyph === 'question' ? symbol(glyph) : icon(glyph)}
          ${short ? `<span class="journey-full">${label}</span><span class="journey-short">${short}</span>` : `<span>${label}</span>`}
        </a>`;
      }).join('')}</div>
      <a class="home-journey-stats" href="#portfolio-stats">${symbol('report')}<span>${english ? 'In numbers' : 'أعمالي بالأرقام'}</span></a>
      <a class="home-journey-book" href="${english ? '/en' : ''}/book/">${icon('clock')}<span>${english ? 'Book a consultation' : 'احجز استشارة'}</span></a>
    </div>
  </nav>`;
}

// Shared home opening: client value first, followed by evidence and clear routes.
export function renderHomeOpening({ english = false, site, button, profilePhoto, esc, icon }) {
 const prefix = english ? '/en' : '';
 const contactUrl = `${site.whatsapp}?text=${encodeURIComponent(english ? 'Hello Eng. Eslam, I would like to discuss a digital project.' : 'مرحبًا م. إسلام، أرغب في مناقشة مشروع تقني.')}`;
 return `<section class="hero section-pad home-opening home-magic${english ? ' hero-en' : ''}" id="home-opening" data-home-opening>
  <div class="home-atmosphere" aria-hidden="true"><span class="home-orbit home-orbit-one"></span><span class="home-orbit home-orbit-two"></span><span class="home-orbit-point"></span></div>
  <div class="container hero-grid">
   <div class="hero-copy reveal">
    <p class="home-hero-kicker"><span aria-hidden="true"></span>${english ? 'DIGITAL ENGINEERING, SHAPED AROUND YOUR BUSINESS' : 'هندسة رقميّة تبدأ من طموحك'}</p>
    <h1><span class="home-hero-name">${english ? 'Eng. Eslam Elshikh' : 'المهندس إسلام الشيخ'}</span> <span class="home-hero-promise">${english ? 'A presence that persuades.<br><em>Systems that get things done.</em>' : 'أصنعُ لعملك حضورًا يُقنع،<br><em>وأنظمةً تُنجز.</em>'}</span></h1>
    <p class="hero-lead">${english ? `I build <a class="home-service-link" href="${prefix}/services/web-development/">websites, stores</a> and systems around your business. <a class="home-service-link" href="${prefix}/services/google-business-profile/">Google Business Profile services</a> and <a class="home-service-link" href="${prefix}/services/seo/">SEO</a> help customers find you.` : `أصمّم وأبرمج <a class="home-service-link" href="${prefix}/services/web-development/">مواقع ومتاجر</a> وأنظمة تناسب طريقة عملك. وأساعد عملاءك على الوصول إليك عبر <a class="home-service-link" href="${prefix}/services/google-business-profile/">خدمات ملفات Google التجارية</a> و<a class="home-service-link" href="${prefix}/services/seo/">تحسين محركات البحث</a>.`}</p>
    <p class="hero-support">${english ? 'Based in Riyadh. A clear scope, delivery in stages and work you can review.' : 'من الرياض، أبدأ بفهم أعمالك؛ ثم نحوّل احتياجك إلى نطاقٍ واضح، وتنفيذٍ متدرّج، وتسليمٍ يمكنك مراجعته.'}</p>
    <div class="hero-actions">${button(contactUrl, english ? 'Discuss your project' : 'ناقش مشروعك معي', '', true)}${button(`${prefix}/projects/`, english ? 'Explore the work' : 'شاهد الأعمال المنفّذة', 'button-ghost')}</div>
    <div class="hero-trust"><a href="${site.googleMapsProfile}" target="_blank" rel="noopener"><span class="trust-dot trust-google"></span>${english ? 'Google Business Profile' : 'ملفي التجاري على Google'}</a><a href="${site.social.googleDeveloper}" target="_blank" rel="noopener"><span class="trust-dot"></span>${english ? 'Google Developer Profile' : 'ملفي على Google للمطورين'}</a><a href="${prefix}/about/#profile-evidence"><span class="trust-dot"></span>${english ? "About Eslam: background and work evidence" : "عن إسلام الشيخ: الدراسة وأدلة العمل"}</a></div>
   </div>
   ${renderExpertiseRibbon({ english, esc, icon })}
   ${renderHomeSignature({ english, site, portrait: profilePhoto, esc, icon })}
  </div>
  <div class="container">
   ${renderGooglePartnerSection({ english })}
  </div>
  ${renderHomeStats({ site, english, esc, icon })}
 </section>${renderHomeJourney({ english, icon })}`;
}
