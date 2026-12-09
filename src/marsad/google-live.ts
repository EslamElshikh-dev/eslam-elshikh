import { useCallback, useEffect, useRef, useState } from 'react';
import type { SavedCase } from './model';

const apiPath = '/marsad/api/google/';
const refreshInterval = 5 * 60_000;
export const googleLogin = `${apiPath}?action=login&workspace=marsad`;

export type ProviderError = { error?: string; providerStatus?: number; reason?: string };
export type GoogleSession = {
  configured: boolean;
  connected: boolean;
  email: string | null;
  csrf: string | null;
  expiresAt: string | null;
  persistent?: boolean;
  persistenceAvailable?: boolean;
  linkedEmail?: string | null;
  reconnectRequired?: boolean;
  keywordCalendar?: { months: string[]; reportingMonth: string; selected: string };
};
type Account = { name: string; accountName?: string };
type Location = {
  name: string;
  title: string;
  phone?: string;
  locality?: string;
  category: { id: string; label: string } | null;
  openStatus: string | null;
  businessType: string | null;
  businessRegion: string | null;
};
type DirectoryDetails = {
  name: string;
  status: string;
  logoUrl: string | null;
  logoSource: string;
  fallbackLogoUrl?: string;
  mark?: { label: string; kind: string; tone: string };
};
export type GoogleProfile = Location & {
  account: Account;
  details?: DirectoryDetails;
  statusReadAt?: string;
};
type Snapshot = {
  profiles: GoogleProfile[];
  accounts: Account[];
  listComplete: boolean;
  readAt: string;
  issues: string[];
};
type Connection = {
  session: GoogleSession | null;
  snapshot: Snapshot | null;
  reading: boolean;
  error: string;
};

export class GoogleReadError extends Error {
  constructor(public readonly details: ProviderError, public readonly status: number) {
    super(explainGoogle(details));
  }
  get expired() { return this.status === 401 || this.details.providerStatus === 401; }
}

export function explainGoogle(result: ProviderError) {
  if (result.error === 'MARSAD_SIGN_IN_REQUIRED') return 'انتهت جلسة مرصد. سجّل الدخول لاستعادة حساب Google المرتبط.';
  if (result.error === 'MARSAD_GOOGLE_REFRESH_FAILED') return 'تعذّر تجديد اتصال Google مؤقتًا. أعد التحديث.';
  if (result.error === 'MARSAD_GOOGLE_ACCOUNT_MISMATCH') return 'اختر حساب Google المرتبط بمرصد.';
  if (result.error === 'GOOGLE_INVALID_VERIFICATION_RESPONSE') return 'أعادت Google بيانات تحقق تعذّر تفسيرها.';
  if (result.error === 'INVALID_VERIFICATION_ADDRESS') return 'راجع بيانات العنوان والرمز البريدي.';
  if (result.error === 'ADDRESS_CONFIRMATION_REQUIRED') return 'أكّد عنوان النشاط قبل قراءة الطرق.';
  if (result.error === 'CONTEXT_NOT_APPLICABLE') return 'قراءة العنوان متاحة لنشاط منطقة الخدمة المؤهل.';
  if (['SERVICE_DISABLED', 'ACCESS_NOT_CONFIGURED'].includes(result.reason ?? ''))
    return 'واجهة Google المطلوبة غير مفعّلة للمشروع.';
  if (result.reason === 'FAILED_PRECONDITION') return 'تطلب Google إجراءً يخص حالة الملف قبل إتاحة هذه القراءة.';
  if (result.providerStatus === 400) return 'رفضت Google طلب القراءة لهذا الملف (٤٠٠).';
  if (result.providerStatus === 401 || result.error === 'SIGN_IN_REQUIRED') return 'انتهت جلسة Google. اربط الحساب مجددًا.';
  if (result.providerStatus === 403) return 'قراءة هذه البيانات غير متاحة لهذا الحساب.';
  if (result.providerStatus === 404) return 'لم تجد Google بيانات لهذه القراءة.';
  if (result.providerStatus === 429) return 'بلغت طلبات Google الحد المؤقت. حاول التحديث بعد قليل.';
  return 'تعذّرت قراءة البيانات من Google. أعد المحاولة.';
}

export async function readGoogle<T>(
  action: string,
  query: Record<string, string | string[] | undefined> = {},
  signal?: AbortSignal,
  post?: { csrf: string; body: object },
): Promise<T> {
  const url = new URL(apiPath, window.location.origin);
  url.searchParams.set('action', action);
  for (const [key, value] of Object.entries(query)) {
    for (const entry of Array.isArray(value) ? value : value ? [value] : []) url.searchParams.append(key, entry);
  }
  const response = await fetch(url, {
    signal,
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    ...(post ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-GBP-CSRF': post.csrf },
      body: JSON.stringify(post.body),
    } : {}),
  });
  const data = await response.json();
  if (!response.ok || data?.providerStatus === 401) throw new GoogleReadError(data ?? {}, response.status);
  return data;
}

async function readPages<T>(
  action: string,
  list: string,
  signal: AbortSignal,
  query: Record<string, string> = {},
): Promise<{ items: T[]; checkedAt?: string }> {
  const results: T[] = [];
  const usedTokens = new Set<string>();
  let pageToken: string | undefined;
  let checkedAt: string | undefined;
  do {
    const page = await readGoogle<Record<string, unknown>>(action, { ...query, pageToken }, signal);
    if (!Array.isArray(page[list])) throw new Error('استجابة Google للقائمة غير مكتملة.');
    results.push(...page[list] as T[]);
    if (typeof page.checkedAt === 'string' && Number.isFinite(Date.parse(page.checkedAt))) checkedAt = page.checkedAt;
    pageToken = typeof page.nextPageToken === 'string' && page.nextPageToken ? page.nextPageToken : undefined;
    if (pageToken && usedTokens.has(pageToken)) throw new Error('تعذّر إكمال صفحات قائمة Google.');
    if (pageToken) usedTokens.add(pageToken);
  } while (pageToken);
  return { items: results, checkedAt };
}

function stopped(error: unknown, signal: AbortSignal) {
  return signal.aborted || (error instanceof GoogleReadError && error.expired);
}

async function readDirectory(signal: AbortSignal, onList: (data: Snapshot) => void): Promise<Snapshot> {
  const { items: accounts } = await readPages<Account>('accounts', 'accounts', signal);
  const issues = new Set<string>();
  const profiles = new Map<string, GoogleProfile>();
  let completed = 0;
  let listCheckedAt: string | undefined;
  for (const account of accounts) {
    try {
      const locations = await readPages<Location>('locations', 'locations', signal, { account: account.name });
      for (const entry of locations.items) {
        if (!profiles.has(entry.name)) profiles.set(entry.name, { ...entry, account });
      }
      listCheckedAt = locations.checkedAt ?? listCheckedAt;
      completed++;
    } catch (error) {
      if (stopped(error, signal)) throw error;
      issues.add('تعذّر إكمال قائمة الملفات في بعض حسابات Google.');
    }
  }
  if (accounts.length && completed === 0) throw new Error('تعذّرت قراءة قائمة ملفات Google.');
  const rows = [...profiles.values()];
  const listComplete = completed === accounts.length;
  const readAt = listCheckedAt ?? new Date().toISOString();
  onList({ accounts, profiles: rows, listComplete, readAt, issues: [...issues] });
  let mediaBlocked = false;
  const byAccount = new Map<string, GoogleProfile[]>();
  for (const profile of rows) {
    const batch = byAccount.get(profile.account.name) ?? [];
    batch.push(profile);
    byAccount.set(profile.account.name, batch);
  }
  for (const [account, locations] of byAccount) {
    for (let offset = 0; offset < locations.length; offset += 6) {
      const batch = locations.slice(offset, offset + 6);
      let cards = new Map<string, DirectoryDetails>();
      let observedAt = new Date().toISOString();
      try {
        const data = await readGoogle<{ cards: DirectoryDetails[]; mediaBlocked: boolean; checkedAt?: string }>(
          'directory-details',
          { account, location: batch.map(({ name }) => name), logos: mediaBlocked ? '0' : '1' },
          signal,
        );
        mediaBlocked ||= data.mediaBlocked;
        cards = new Map(data.cards.map((card) => [card.name, card]));
        observedAt = data.checkedAt ?? new Date().toISOString();
      } catch (error) {
        if (stopped(error, signal)) throw error;
      }
      for (const profile of batch) {
        profile.details = cards.get(profile.name) ?? {
          name: profile.name, status: 'unavailable', logoUrl: null, logoSource: 'marsad',
        };
        if (profile.details.status === 'unavailable') issues.add('تعذّرت قراءة حالة بعض الملفات.');
        else profile.statusReadAt = observedAt;
      }
    }
  }
  if (mediaBlocked) issues.add('قراءة صور Google غير متاحة لهذا الحساب.');
  return { accounts, profiles: rows, listComplete, readAt, issues: [...issues] };
}

export function useGoogleWorkspace() {
  const [connection, setConnection] = useState<Connection>({ session: null, snapshot: null, reading: true, error: '' });
  const active = useRef<AbortController | null>(null);
  const lastAttempt = useRef(0);
  const refresh = useCallback(async () => {
    if (active.current) return;
    const request = new AbortController();
    const { signal } = request;
    active.current = request;
    lastAttempt.current = Date.now();
    setConnection((previous) => ({ ...previous, reading: true, error: '' }));
    try {
      const session = await readGoogle<GoogleSession>('session', {}, signal);
      if (signal.aborted) return;
      setConnection((previous) => ({
        session,
        snapshot: session.connected && session.email === previous.session?.email ? previous.snapshot : null,
        reading: session.connected,
        error: '',
      }));
      if (!session.connected) return;
      const snapshot = await readDirectory(signal, (list) => {
        if (signal.aborted) return;
        setConnection((previous) => ({
          ...previous,
          snapshot: previous.snapshot ?? { ...list, profiles: list.profiles.map((profile) => ({ ...profile })) },
        }));
      });
      if (!signal.aborted) setConnection({ session, snapshot, reading: false, error: '' });
    } catch (error) {
      if (signal.aborted) return;
      const expired = error instanceof GoogleReadError && error.expired;
      setConnection((previous) => ({
        session: expired && previous.session ? { ...previous.session, connected: false, csrf: null } : previous.session,
        snapshot: expired ? null : previous.snapshot,
        error: error instanceof Error ? error.message : 'تعذّر الاتصال بخدمة Google.',
        reading: false,
      }));
    } finally {
      if (active.current === request) active.current = null;
    }
  }, []);
  useEffect(() => {
    void refresh();
    const refreshVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastAttempt.current >= refreshInterval) void refresh();
    };
    const timer = window.setInterval(refreshVisible, 60_000);
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      active.current?.abort();
      active.current = null;
      clearInterval(timer);
      window.removeEventListener('focus', refreshVisible);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [refresh]);
  useEffect(() => {
    const expires = Date.parse(connection.session?.expiresAt ?? '');
    if (!connection.session?.connected || !Number.isFinite(expires)) return;
    const timer = window.setTimeout(() => void refresh(), Math.max(1000, expires - Date.now() + 1000));
    return () => clearTimeout(timer);
  }, [connection.session?.connected, connection.session?.expiresAt, refresh]);
  return { ...connection, refresh };
}

export type GoogleWorkspace = ReturnType<typeof useGoogleWorkspace>;

export const googleStates: Record<string, [label: string, tone: string]> = {
  suspended: ['معلّق', 'suspended'],
  disabled: ['معطّل', 'disabled'],
  ownership_conflict: ['تعارض ملكية', 'rejected'],
  guideline_review: ['مراجعة الإرشادات', 'verification'],
  verify: ['يحتاج التحقّق', 'verification'],
  verification_started: ['استكمال التحقّق', 'verification'],
  review: ['قيد مراجعة Google', 'review'],
  active: ['إدارة الملف متاحة', 'verified'],
  closed_temporary: ['مغلق مؤقتًا', 'review'],
  closed_permanent: ['مغلق نهائيًا', 'archived'],
  unknown: ['حالة غير محددة', 'unknown'],
  unavailable: ['تعذّرت قراءة الحالة', 'unknown'],
  reading: ['بانتظار قراءة الحالة', 'unknown'],
};

export const googleActionStates = ['suspended', 'disabled', 'ownership_conflict', 'guideline_review', 'verify', 'verification_started'];

export function googleStateLabel(state: string) {
  return Object.hasOwn(googleStates, state) ? googleStates[state] : googleStates.unknown;
}

export function directoryState(profile: GoogleProfile) {
  const state = profile.details?.status;
  if (state && ['suspended', 'disabled', 'ownership_conflict', 'guideline_review'].includes(state)) return state;
  if (profile.openStatus === 'CLOSED_TEMPORARILY') return 'closed_temporary';
  if (profile.openStatus === 'CLOSED_PERMANENTLY') return 'closed_permanent';
  return state && Object.hasOwn(googleStates, state) ? state : state ? 'unknown' : 'reading';
}

export function profileLocation(id: string) {
  return /^(?:locations\/)?\d{1,30}$/.test(id.trim())
    ? `locations/${id.trim().replace(/^locations\//, '')}`
    : null;
}

export function casesByLocation(cases: SavedCase[]) {
  const index = new Map<string, SavedCase[]>();
  for (const record of cases) {
    const location = profileLocation(record.profileId);
    if (!location) continue;
    const list = index.get(location) ?? [];
    list.push(record);
    index.set(location, list);
  }
  return index;
}
