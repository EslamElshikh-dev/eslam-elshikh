// Google dashboards read on 1 January 2027. The last days of December can still change.
const figures = {
  "sama-scan": {
    period: ["١ نوفمبر إلى ٣١ ديسمبر ٢٠٢٦", "1 November–31 December 2026"],
    baseline: ["مقارنةً بالفترة من ١ سبتمبر إلى ٣١ أكتوبر ٢٠٢٦، بواقع ٦١ يومًا لكل فترة.", "Compared with 1 September–31 October 2026. Each period covers 61 days."],
    measures: [
      { label: ["تفاعلات الملف التجاري", "Profile interactions"], months: [448,620,990,1134] }
    ],
    context: ["يجمع المؤشر عدة أنواع من التفاعل مع الملف. يحتاج تأكيد المكالمات والحجوزات إلى سجلات المركز.", "Profile interactions cover several actions. The centre’s records are needed to confirm calls and appointments."]
  },
  "tawod-contracting": {
    period: ["٢٥ إلى ٣١ ديسمبر ٢٠٢٦", "25–31 December 2026"],
    baseline: ["مقارنةً بالأيام السبعة السابقة من ١٨ إلى ٢٤ ديسمبر ٢٠٢٦.", "Compared with the previous seven days, 18–24 December 2026."],
    measures: [
      { label: ["جلسات الموقع", "Website sessions"], total: 534, change: -24.4 },
      { label: ["مستخدمون نشطون", "Active users"], total: 451, change: -24.7 },
      { label: ["الأحداث الرئيسية", "Key events"], total: 120, change: -24.1 }
    ],
    context: ["الأحداث الرئيسية تفاعلات محددة على الموقع. وقد يسجّل الزائر أكثر من حدث في الجلسة نفسها.", "Key events measure selected website actions. One visitor can trigger several events in a session."]
  }
};

function monthlyChart(values, english, fmt) {
  const labels = english ? ["September", "October", "November", "December"] : ["سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const max = Math.max(...values);
  return `<ol class="pf-months" aria-label="${english ? "Monthly profile interactions in 2026" : "تفاعلات الملف شهريًا في ٢٠٢٦"}">${values.map((value, i) =>
    `<li><span>${labels[i]}</span><meter min="0" max="${max}" value="${value}" aria-hidden="true"></meter><bdi>${fmt.format(value)}</bdi></li>`
  ).join("")}</ol>`;
}

export function currentResult(slug, english = false) {
  const item = figures[slug];
  if (!item) return "";
  const lang = Number(english);
  const fmt = new Intl.NumberFormat(english ? "en-GB" : "ar-EG", { maximumFractionDigits: 1 });
  const rows = item.measures.map(({ label, months, total, change }) => {
    const before = months ? months[0] + months[1] : null;
    const after = months ? months[2] + months[3] : total;
    const delta = months ? 100 * (after - before) / before : change;
    const sign = delta < 0 ? "−" : "+";
    const pair = before === null ? "" : `<span>${fmt.format(before)} → </span>`;
    return `<div><dt>${label[lang]}</dt><dd><bdi dir="ltr">${pair}<strong>${fmt.format(after)}</strong></bdi>
      <bdi dir="ltr" class="pf-delta${delta < 0 ? " pf-decline" : ""}">${sign}${fmt.format(Math.abs(delta))}%</bdi></dd></div>`;
  }).join("");
  const months = item.measures[0].months;
  return `<div class="pf-current" data-current="${slug}" id="current-${slug}">
    <p class="pf-current-date">${item.period[lang]}</p>
    <dl>${rows}</dl>
    <p class="pf-result-period">${item.baseline[lang]}</p>
    ${months ? monthlyChart(months, english, fmt) : ""}
    <p class="pf-result-note">${item.context[lang]}</p>
  </div>`;
}
