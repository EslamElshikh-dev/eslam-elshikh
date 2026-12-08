import { useCallback, useMemo, useState } from 'react';
import { ArrowDownToLine, RefreshCw } from 'lucide-react';
import { explainGoogle, readGoogle, type GoogleSession, type ProviderError } from './google-live';
import { useGoogleReading, useNextGooglePage } from './google-readings';
import { formatDate, formatMoment, number, today } from './model';

const integer = new Intl.NumberFormat('ar-SA');
const monthLabel = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const day = 86_400_000;
const metrics = [
  ['CALL_CLICKS', 'ضغطات الاتصال'],
  ['MESSAGING_CLICKS', 'ضغطات المراسلة'],
  ['BUSINESS_DIRECTION_REQUESTS', 'طلبات الاتجاهات'],
  ['WEBSITE_CLICKS', 'ضغطات الموقع'],
  ['impressions', 'مرات الظهور'],
  ['BUSINESS_BOOKINGS', 'الحجوزات عبر Google'],
] as const;
const impressionDimensions = [
  'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH', 'BUSINESS_IMPRESSIONS_MOBILE_SEARCH',
  'BUSINESS_IMPRESSIONS_DESKTOP_MAPS', 'BUSINESS_IMPRESSIONS_MOBILE_MAPS',
];
type Daily = { date: string; metrics: Record<string, number> };
type Range = { rangeStart: string; rangeEnd: string };
type PerformanceData = Range & {
  syncedAt: string;
  observations: Daily[];
  coverage: { expectedDays: number; reportedDays: number; metrics: Record<string, { availableDays: number; total: string | null }> };
  comparison?: Range & ProviderError & { changes?: Record<string, { delta: string | null; percentage: string | null }> };
};
type Keyword = { term: string; impressions?: number; below?: number };
type KeywordData = { rows: Keyword[]; nextPageToken: string | null; syncedAt: string; reportMonth: string };

function readMetric(values: Daily['metrics'], key: string) {
  if (key !== 'impressions') return values[key] ?? null;
  const parts = impressionDimensions.map(metric => values[metric]);
  return parts.every(Number.isSafeInteger) ? parts.reduce((sum, value) => sum + BigInt(value), 0n) : null;
}

function dailyRows(data: PerformanceData) {
  const known = new Map(data.observations.map(row => [row.date, row.metrics]));
  const rows = [];
  const first = Date.parse(data.rangeStart);
  for (let date = Date.parse(data.rangeEnd); date >= first && rows.length < 90; date -= day) {
    const iso = new Date(date).toISOString().slice(0, 10);
    rows.push({ date: iso, values: metrics.map(([key]) => readMetric(known.get(iso) ?? {}, key)) });
  }
  return rows;
}

export function saveCsv(filename: string, rows: Array<Array<string | number | bigint | null>>) {
  const encode = (value: string | number | bigint | null) => {
    const text = String(value ?? '');
    const prefix = typeof value === 'string' && /^[=+@\-\t\r]/.test(text) ? "'" : '';
    return '"' + prefix + text.replaceAll('"', '""') + '"';
  };
  const url = URL.createObjectURL(new Blob(['\uFEFF', rows.map(row => row.map(encode).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function GooglePerformance({ location, onExpired, compact = false }: {
  location: string; onExpired: () => void; compact?: boolean;
}) {
  const [days, setDays] = useState(compact ? '7' : '30');
  const [compare, setCompare] = useState(false);
  const load = useCallback((signal: AbortSignal) => readGoogle<PerformanceData>(
    'performance', { location, days, compare: compare ? '1' : undefined }, signal,
  ), [location, days, compare]);
  const { data, loading, error, refresh } = useGoogleReading(load, onExpired);
  const rows = useMemo(() => data ? dailyRows(data) : [], [data]);
  const selectedMetrics = compact ? metrics.slice(0, 4) : metrics;
  return <section className="panel google-detail-panel">
    <div className="google-panel-heading"><div><h2>{compact ? 'الأداء خلال آخر ٧ أيام مكتملة' : 'الأداء اليومي'}</h2>
      {data && <p>{formatDate(data.rangeStart, true)} — {formatDate(data.rangeEnd, true)} · آخر سحب {formatMoment(data.syncedAt)}</p>}
    </div><div className="google-report-actions">
      {!compact && <label>الفترة<select value={days} onChange={event => setDays(event.target.value)}><option value="7">٧ أيام</option><option value="30">٣٠ يومًا</option><option value="90">٩٠ يومًا</option></select></label>}
      <button className="btn secondary" type="button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} />تحديث</button>
    </div></div>
    {!compact && <label className="google-check"><input type="checkbox" checked={compare} onChange={event => setCompare(event.target.checked)} />المقارنة بالفترة السابقة</label>}
    {loading && <p className="muted" role="status">جارٍ قراءة الأداء من Google…</p>}
    {error && <p className="google-notice" role="status">{error}</p>}
    {data && <>
      <p className="muted">قراءات Google في {number(data.coverage.reportedDays)} من {number(data.coverage.expectedDays)} يومًا</p>
      <div className="google-metrics">{selectedMetrics.map(([key, title]) => {
        const metric = data.coverage.metrics[key];
        const change = data.comparison?.changes?.[key];
        return <div key={key}><span>{title}</span><strong>{metric?.total != null ? integer.format(BigInt(metric.total)) : '—'}</strong>
          <small>{number(metric?.availableDays ?? 0)} يومًا ببيانات</small>
          {change && <small>{change.percentage != null ? `${number(Number(change.percentage))}٪ عن الفترة السابقة`
            : change.delta != null ? `فرق ${integer.format(BigInt(change.delta))}` : 'المقارنة تحتاج بيانات الفترتين'}</small>}
        </div>;
      })}</div>
      {data.comparison?.error && <p className="google-notice" role="status">{explainGoogle(data.comparison)}</p>}
      {!compact && <>
        <div className="google-panel-heading google-report-table-head"><h3>القراءات حسب اليوم</h3>
          <button type="button" className="btn secondary" onClick={() => saveCsv(`marsad-performance-${data.rangeEnd}.csv`, [
            ['اليوم', ...metrics.map(([, title]) => title)], ...rows.map(row => [row.date, ...row.values]),
          ])}><ArrowDownToLine size={16} />تصدير CSV</button>
        </div>
        <div className="table-scroll google-data-scroll" tabIndex={0} aria-label="جدول الأداء اليومي"><table className="google-data-table">
          <thead><tr><th scope="col">اليوم</th>{metrics.map(([key, title]) => <th scope="col" key={key}>{title}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.date}><th scope="row">{formatDate(row.date, true)}</th>
            {row.values.map((value, index) => <td key={metrics[index][0]}>{value === null ? '—' : integer.format(value)}</td>)}
          </tr>)}</tbody>
        </table></div>
      </>}
    </>}
  </section>;
}

export function GoogleKeywords({ location, session, onExpired }: {
  location: string; session: GoogleSession; onExpired: () => void;
}) {
  const calendar = session.keywordCalendar;
  const [month, setMonth] = useState(calendar?.selected ?? '');
  const load = useCallback((signal: AbortSignal) => month
    ? readGoogle<KeywordData>('keywords', { location, reportMonth: month }, signal)
    : Promise.resolve(null), [location, month]);
  const { data, loading, error, refresh } = useGoogleReading(load, onExpired);
  const page = useNextGooglePage(data, (pageToken, signal) => readGoogle<KeywordData>(
    'keywords', { location, reportMonth: month, pageToken }, signal,
  ), onExpired);
  const rows = [...new Map(page.rows.map(row => [row.term, row])).values()];
  return <section className="panel google-detail-panel">
    <div className="google-panel-heading"><div><h2>كلمات البحث</h2>{data && <p>آخر قراءة {formatMoment(data.syncedAt)}</p>}</div>
      <div className="google-report-actions">
        {calendar?.months.length ? <label>شهر التقرير<select value={month} onChange={event => setMonth(event.target.value)}>
          {calendar.months.map(value => <option key={value} value={value}>{monthLabel.format(new Date(value))}{value.startsWith(calendar.reportingMonth) ? ' · حتى الآن' : ''}</option>)}
        </select></label> : null}
        <button className="btn secondary" type="button" onClick={() => void refresh()} disabled={loading || !month}><RefreshCw size={16} className={loading ? 'spin' : ''} />تحديث</button>
      </div>
    </div>
    {loading && <p className="muted" role="status">جارٍ قراءة كلمات البحث…</p>}
    {!month && <p className="muted">لم تُرجع Google فترات متاحة للقراءة.</p>}
    {(error || page.error) && <p className="google-notice" role="status">{error || page.error}</p>}
    {data && <>
      {rows.length ? <div className="table-scroll google-data-scroll"><table className="google-data-table">
        <thead><tr><th scope="col">كلمة البحث</th><th scope="col">مرات الظهور</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.term}><th scope="row" dir="auto">{row.term}</th>
          <td>{row.below != null ? `أقل من ${number(row.below)}` : row.impressions != null ? number(row.impressions) : '—'}</td>
        </tr>)}</tbody>
      </table></div> : <p className="muted">لم تُرجع Google كلمات لهذه الصفحة من التقرير.</p>}
      <div className="google-report-actions">
        {page.next && <button className="btn secondary" type="button" disabled={page.loading} onClick={() => void page.more()}>قراءة الصفحة التالية</button>}
        {rows.length > 0 && <button className="btn secondary" type="button" onClick={() => saveCsv(`marsad-keywords-${data.reportMonth || today()}.csv`, [
          ['كلمة البحث', 'مرات الظهور', 'أقل من'], ...rows.map(row => [row.term, row.impressions ?? null, row.below ?? null]),
        ])}><ArrowDownToLine size={16} />تصدير الكلمات المعروضة</button>}
      </div>
    </>}
  </section>;
}
