export const googlePartnerBadgeRevision = "2026-12-30";

const partnerProfile = "https://www.google.com/partners/agency?id=2904930188";

export function renderGooglePartnerNotice(english) {
  const message = english
    ? "The Google Partner badge recognizes digital advertising expertise. I offer independent SEO services with measurable results. Google does not verify or endorse partners’ SEO services."
    : "تُمنح شارة «شريك Google» للتخصص في الإعلانات الرقمية، فيما أقدّم خدمات تحسين محركات البحث (SEO) بخبرة مستقلة ونتائج قابلة للقياس، ولا يتضمن برنامج الشراكة التحقّق من خدمات السيو أو التوصية بها لأيٍّ من شركائه.";
  return `<div class="google-partner-note" dir="${english ? "ltr" : "rtl"}">
    <p id="partner-seo-notice" class="google-partner-seo-notice">${message}</p>
    <button class="google-partner-note__toggle" type="button" aria-controls="partner-seo-notice" aria-expanded="false" hidden>
      <span>${english ? "Read all" : "عرض الكل"}</span><span>${english ? "Collapse" : "طي النص"}</span>
    </button>
  </div>`;
}

// Verified in Google Partners for Eslam Elshikh and www.eslam-elshikh.com.
export function renderGooglePartnerBadge({ english = false, placement = "" } = {}) {
  const label = english
    ? "Verify Eslam Elshikh's Google Partner status (opens in a new tab)"
    : "التحقق من تصنيف إسلام الشيخ كشريك Google (يفتح في تبويب جديد)";
  return `<div class="google-partner-badge${placement ? ` google-partner-badge--${placement}` : ""}">
    <a class="google-partner-badge__link" href="${partnerProfile}" target="_blank" rel="noopener noreferrer" aria-label="${label}"><img src="https://www.gstatic.com/partners/badge/images/2026/PartnerBadgeClickable.svg" alt="Google Partner" width="96" height="92" loading="eager" decoding="async"></a>
  </div>`;
}

export function renderGooglePartnerSection({ english = false } = {}) {
  const title = english
    ? "Google Partner"
    : `<span>شريك جوجل معتمد</span><span class="google-partner-panel__divider" aria-hidden="true">|</span><bdi lang="en" dir="ltr">Google Partner</bdi>`;
  const description = english
    ? "I manage Google Ads campaigns for companies in Saudi Arabia. I refine targeting and measure calls and enquiries to direct budget towards campaigns that generate sales opportunities."
    : "أدير حملات إعلانات Google للشركات في السعودية. أضبط الاستهداف وأقيس المكالمات والطلبات لتوجيه الميزانية نحو الحملات التي تجلب فرص بيع.";
  return `<section class="google-partner-panel" id="google-partner" aria-labelledby="google-partner-title">
    <div class="google-partner-panel__heading">
      <p class="google-partner-panel__name">${english ? "Eslam Elshikh" : "إسلام الشيخ"}</p>
      <h2 class="google-partner-panel__title" id="google-partner-title">${title}</h2>
    </div>
    ${renderGooglePartnerBadge({ english, placement: "panel" })}
    <div class="google-partner-panel__details">
      <p class="google-partner-panel__description">${description}</p>
      <a class="google-partner-panel__verify" href="${partnerProfile}" target="_blank" rel="noopener noreferrer">${english ? "Verify on Google" : "تحقّق من الشراكة على Google"}</a>
    </div>
    ${renderGooglePartnerNotice(english)}
  </section>`;
}
