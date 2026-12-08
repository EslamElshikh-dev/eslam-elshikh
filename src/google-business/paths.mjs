export const dashboardPath = '/admin/google-business/';
export const apiPath = '/api/google-business/';

export const dashboardSections = {
  overview: { label: 'نظرة عامة', compact: 'الرئيسية' },
  profiles: { label: 'الملفات التجارية', compact: 'الملفات' },
  verification: { label: 'الحالة والتحقق', compact: 'التحقق' },
  performance: { label: 'الأداء اليومي', compact: 'الأداء' },
  keywords: { label: 'كلمات البحث', compact: 'الكلمات' },
};

export function dashboardSection(value) {
  const section = value || 'overview';
  return Object.hasOwn(dashboardSections, section) ? section : null;
}

export function dashboardUrl(section) {
  const name = dashboardSection(section);
  return !name || name === 'overview' ? dashboardPath : `${dashboardPath}${name}/`;
}
