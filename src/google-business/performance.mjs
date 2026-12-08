export const DAILY_METRICS = [
  'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH',
  'BUSINESS_IMPRESSIONS_MOBILE_SEARCH',
  'BUSINESS_IMPRESSIONS_DESKTOP_MAPS',
  'BUSINESS_IMPRESSIONS_MOBILE_MAPS',
  'CALL_CLICKS',
  'MESSAGING_CLICKS',
  'BUSINESS_DIRECTION_REQUESTS',
  'WEBSITE_CLICKS',
  'BUSINESS_BOOKINGS',
];

const DAY = 86_400_000;
const invalid = () => new Error('Invalid Google Business Profile performance data');

export function performanceRange(now, days = 90) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(now));
  const part = (type) => parts.find((item) => item.type === type).value;
  const today = Date.UTC(Number(part('year')), Number(part('month')) - 1, Number(part('day')));
  return {
    rangeStart: new Date(today - days * DAY).toISOString().slice(0, 10),
    rangeEnd: new Date(today - DAY).toISOString().slice(0, 10),
  };
}

export function keywordMonth(value, range) {
  if (
    !/^\d{4}-(0[1-9]|1[0-2])-01$/.test(value ?? '') ||
    value.slice(0, 7) < range.rangeStart.slice(0, 7) ||
    value.slice(0, 7) > range.rangeEnd.slice(0, 7)
  ) {
    throw new Error('Invalid performance month');
  }
  return value;
}

function dateKey(value) {
  if (!value || ![value.year, value.month, value.day].every(Number.isInteger)) throw invalid();
  const iso = [
    String(value.year).padStart(4, '0'),
    String(value.month).padStart(2, '0'),
    String(value.day).padStart(2, '0'),
  ].join('-');
  const stamp = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== iso) throw invalid();
  return iso;
}

function count(value) {
  if (
    (typeof value !== 'number' && !(typeof value === 'string' && /^\d+$/.test(value))) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < 0
  ) {
    throw invalid();
  }
  return Number(value);
}

export function readDaily(data, range) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw invalid();
  const groups = Object.keys(data).length ? data.multiDailyMetricTimeSeries : [];
  if (!Array.isArray(groups)) throw invalid();

  const metricsSeen = new Set();
  const dates = new Map();
  for (const group of groups) {
    if (!Array.isArray(group?.dailyMetricTimeSeries)) throw invalid();
    for (const series of group.dailyMetricTimeSeries) {
      const metric = series?.dailyMetric;
      if (
        !DAILY_METRICS.includes(metric) ||
        metricsSeen.has(metric) ||
        (series.dailySubEntityType && Object.keys(series.dailySubEntityType).length)
      )
        throw invalid();
      metricsSeen.add(metric);
      const timeSeries = series.timeSeries;
      if (
        timeSeries !== undefined &&
        (!timeSeries || typeof timeSeries !== 'object' || Array.isArray(timeSeries))
      ) {
        throw invalid();
      }
      const points = timeSeries?.datedValues === undefined ? [] : timeSeries.datedValues;
      if (!Array.isArray(points)) throw invalid();
      for (const point of points) {
        const date = dateKey(point?.date);
        if (date < range.rangeStart || date > range.rangeEnd) throw invalid();
        const metrics = dates.get(date) ?? {};
        if (Object.hasOwn(metrics, metric)) throw invalid();
        // Google's JSON omits a value of zero within a reported date.
        metrics[metric] = Object.hasOwn(point, 'value') ? count(point.value) : 0;
        dates.set(date, metrics);
      }
    }
  }
  return [...dates]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, metrics]) => ({ date, metrics }));
}

export function readKeywords(data) {
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    Object.keys(data).some((key) => !['searchKeywordsCounts', 'nextPageToken'].includes(key)) ||
    (data.nextPageToken !== undefined &&
      (typeof data.nextPageToken !== 'string' || data.nextPageToken.length > 2048))
  ) {
    throw invalid();
  }
  const rows = data.searchKeywordsCounts === undefined ? [] : data.searchKeywordsCounts;
  if (!Array.isArray(rows) || rows.length > 100) throw invalid();
  const seen = new Set();
  return rows.map((row) => {
    const term = row?.searchKeyword;
    const value = row?.insightsValue;
    if (
      typeof term !== 'string' ||
      !term.trim() ||
      seen.has(term) ||
      !value ||
      Object.hasOwn(value, 'value') === Object.hasOwn(value, 'threshold')
    )
      throw invalid();
    seen.add(term);
    if (Object.hasOwn(value, 'value')) return { term, impressions: count(value.value) };
    const threshold = count(value.threshold);
    if (threshold === 0) throw invalid();
    return { term, below: threshold };
  });
}
