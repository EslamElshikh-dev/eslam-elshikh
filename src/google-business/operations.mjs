// Read-only Google Business Profile operations. No reply or location mutation is implemented here.
export const REVIEWS_API = 'https://mybusiness.googleapis.com/v4';
export const BUSINESS_INFORMATION_API = 'https://mybusinessbusinessinformation.googleapis.com/v1';
export const REVIEW_PAGE_SIZE = 50;
export const OPERATIONS_READ_MASK = Object.freeze([
  'name', 'title', 'phoneNumbers', 'websiteUri', 'storefrontAddress', 'regularHours',
  'specialHours', 'serviceArea', 'categories', 'openInfo', 'profile', 'moreHours',
  'serviceItems', 'metadata',
]);
const labels = {
  title: 'اسم النشاط', phoneNumbers: 'أرقام التواصل', websiteUri: 'الموقع الإلكتروني',
  storefrontAddress: 'عنوان النشاط', regularHours: 'ساعات العمل', specialHours: 'الساعات الخاصة',
  serviceArea: 'منطقة الخدمة', categories: 'الفئات', openInfo: 'حالة الافتتاح',
  profile: 'وصف النشاط', moreHours: 'ساعات العمل الإضافية', serviceItems: 'الخدمات',
};
const has = (value, key) => Object.hasOwn(value, key);
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const identifier = /^[A-Za-z0-9_-]{1,512}$/;
const starRatings = new Set(['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'STAR_RATING_UNSPECIFIED']);

export class OperationsError extends Error {
  constructor(code, status = 502, retryAfter) {
    super(code);
    Object.assign(this, { code, status, retryAfter });
  }
}
const invalid = (kind) => { throw new OperationsError(`GOOGLE_INVALID_${kind}_RESPONSE`); };
function text(value, kind, max, fallback = '') {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || Buffer.byteLength(value, 'utf8') > max) invalid(kind);
  return value;
}
function timestamp(value, kind) {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || value.length > 80 || !Number.isFinite(Date.parse(value))) invalid(kind);
  return value;
}
function number(value, kind, minimum, maximum, integer = false) {
  if (value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum || (integer && !Number.isSafeInteger(value))) invalid(kind);
  return value;
}
export function readReviewsPage(data, account, location) {
  const kind = 'REVIEWS';
  if (!object(data) || data.error || (data.reviews !== undefined && !Array.isArray(data.reviews))) invalid(kind);
  const rows = data.reviews ?? [];
  if (rows.length > REVIEW_PAGE_SIZE) invalid(kind);
  const ids = new Set();
  const parent = `${account}/${location}/reviews/`;
  const reviews = rows.map((row) => {
    if (!object(row) || !identifier.test(row.reviewId ?? '') || ids.has(row.reviewId)) invalid(kind);
    ids.add(row.reviewId);
    const name = parent + row.reviewId;
    if (row.name !== undefined && row.name !== name) invalid(kind);
    if (!starRatings.has(row.starRating)) invalid(kind);
    if (row.reviewer !== undefined && !object(row.reviewer)) invalid(kind);
    const reviewer = row.reviewer ?? {};
    if (reviewer.isAnonymous !== undefined && typeof reviewer.isAnonymous !== 'boolean') invalid(kind);
    const reviewReply = row.reviewReply;
    if (reviewReply !== undefined && !object(reviewReply)) invalid(kind);
    let reply = null;
    let replyStatus = 'unanswered';
    if (reviewReply) {
      const state = text(reviewReply.reviewReplyState, kind, 80, null);
      const comment = text(reviewReply.comment, kind, 16384);
      const violation = text(reviewReply.policyViolation, kind, 120, null);
      if (violation !== null && !/^[A-Z][A-Z0-9_]{0,119}$/.test(violation)) invalid(kind);
      reply = { comment, updateTime: timestamp(reviewReply.updateTime, kind), reviewReplyState: state, policyViolation: violation };
      replyStatus = state === 'PENDING' ? 'pending'
        : state === 'REJECTED' ? 'rejected'
        : (state === 'APPROVED' || state === null || state === 'REVIEW_REPLY_STATE_UNSPECIFIED') && comment.trim() ? 'replied'
        : 'unknown';
    }
    return {
      name, reviewId: row.reviewId, starRating: row.starRating,
      comment: text(row.comment, kind, 32768),
      reviewer: { displayName: reviewer.isAnonymous ? 'مستخدم Google' : text(reviewer.displayName, kind, 2048, 'مستخدم Google'), isAnonymous: reviewer.isAnonymous === true },
      createTime: timestamp(row.createTime, kind), updateTime: timestamp(row.updateTime, kind),
      reviewReply: reply, replyStatus,
    };
  });
  const token = text(data.nextPageToken, kind, 2048, null);
  if (token && /[\u0000-\u001f\u007f]/.test(token)) invalid(kind);
  return {
    reviews, nextPageToken: token || null,
    totalReviewCount: number(data.totalReviewCount, kind, 0, Number.MAX_SAFE_INTEGER, true),
    averageRating: number(data.averageRating, kind, 0, 5),
    pageSize: REVIEW_PAGE_SIZE,
    // Google documents incomplete pages after page 1. Never imply a complete unanswered total.
    limitations: ['PAGINATION_MAY_OMIT_REVIEWS'],
  };
}

function mask(value) {
  if (value === undefined || value === '') return [];
  if (typeof value !== 'string' || value.length > 8192) invalid('UPDATES');
  const paths = value.split(',');
  if (paths.length > 100 || paths.some((path) => !/^(?:\*|[a-zA-Z][a-zA-Z0-9]*(?:\.[a-zA-Z][a-zA-Z0-9]*)*)$/.test(path))) invalid('UPDATES');
  return [...new Set(paths)];
}
const intersects = (a, b) => a === '*' || b === '*' || a === b || a.startsWith(b + '.') || b.startsWith(a + '.');
function safeValue(value, depth = 0) {
  if (depth > 10) invalid('UPDATES');
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return text(value, 'UPDATES', 32768);
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value)) {
    if (value.length > 500) invalid('UPDATES');
    return value.map((entry) => safeValue(entry, depth + 1));
  }
  if (object(value)) {
    const entries = Object.entries(value);
    if (entries.length > 100 || entries.some(([key]) => !/^[a-zA-Z][a-zA-Z0-9]{0,100}$/.test(key))) invalid('UPDATES');
    return Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => [key, safeValue(entry, depth + 1)]));
  }
  invalid('UPDATES');
}
export function compareGoogleUpdates(merchant, updated, location) {
  if (!object(merchant) || merchant.name !== location || !object(updated) || !object(updated.location) || updated.location.name !== location || merchant.error || updated.error) invalid('UPDATES');
  for (const source of [merchant, updated.location]) {
    if (typeof source.title !== 'string' || !source.title.trim() || Buffer.byteLength(source.title) > 4096) invalid('UPDATES');
  }
  const diffMask = mask(updated.diffMask), pendingMask = mask(updated.pendingMask);
  const fields = Object.entries(labels).map(([path, label]) => {
    const merchantPresent = has(merchant, path), googlePresent = has(updated.location, path);
    for (const source of [merchant, updated.location]) {
      if (!has(source, path)) continue;
      const valid = ['title', 'websiteUri'].includes(path) ? typeof source[path] === 'string'
        : ['moreHours', 'serviceItems'].includes(path) ? Array.isArray(source[path]) : object(source[path]);
      if (!valid) invalid('UPDATES');
    }
    const merchantValue = merchantPresent ? safeValue(merchant[path]) : null;
    const googleValue = googlePresent ? safeValue(updated.location[path]) : null;
    const googleChanged = diffMask.some((field) => intersects(field, path));
    const merchantPending = pendingMask.some((field) => intersects(field, path));
    // Conservatively flag parent/nested overlap. Concurrent reads are not a historical snapshot.
    const conflict = diffMask.some((googleField) => intersects(googleField, path) && pendingMask.some((pendingField) => intersects(pendingField, path) && intersects(googleField, pendingField)));
    return { path, label, merchant: merchantValue, google: googleValue, merchantPresent, googlePresent,
      googleChanged, merchantPending, conflict,
      valuesDiffer: merchantPresent !== googlePresent || JSON.stringify(merchantValue) !== JSON.stringify(googleValue) };
  });
  const metadata = merchant.metadata;
  if (metadata !== undefined && !object(metadata)) invalid('UPDATES');
  for (const field of ['hasGoogleUpdated', 'hasPendingEdits']) {
    if (metadata?.[field] !== undefined && typeof metadata[field] !== 'boolean') invalid('UPDATES');
  }
  const diagnostics = [];
  if (metadata?.hasGoogleUpdated === true && diffMask.length === 0) diagnostics.push('GOOGLE_UPDATE_FLAG_WITHOUT_DIFF_MASK');
  if (metadata?.hasPendingEdits === true && pendingMask.length === 0) diagnostics.push('PENDING_EDIT_FLAG_WITHOUT_PENDING_MASK');
  if (fields.some((field) => field.valuesDiffer && !field.googleChanged && !field.merchantPending)) diagnostics.push('UNCLASSIFIED_VALUE_DIFFERENCE');
  return {
    readMask: [...OPERATIONS_READ_MASK], diffMask, pendingMask, fields, diagnostics,
    outsideReadMask: [...new Set([...diffMask, ...pendingMask])].filter((path) => !Object.keys(labels).some((selected) => intersects(path, selected))),
    metadata: { hasGoogleUpdated: metadata?.hasGoogleUpdated ?? null, hasPendingEdits: metadata?.hasPendingEdits ?? null },
    comparisonBasis: 'CURRENT_MERCHANT_VS_GOOGLE_READS',
  };
}

export async function readOperationsJson(response) {
  const limit = 2 * 1024 * 1024;
  const announced = Number(response.headers.get('content-length'));
  if (Number.isFinite(announced) && announced > limit) {
    await response.body?.cancel();
    throw new OperationsError('GOOGLE_OPERATIONS_RESPONSE_TOO_LARGE');
  }
  if (!response.body) throw new OperationsError('GOOGLE_INVALID_OPERATIONS_RESPONSE');
  const reader = response.body.getReader(), chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new OperationsError('GOOGLE_OPERATIONS_RESPONSE_TOO_LARGE');
      }
      chunks.push(value);
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch (error) {
    if (error instanceof OperationsError) throw error;
    throw new OperationsError('GOOGLE_INVALID_OPERATIONS_RESPONSE');
  } finally { reader.releaseLock(); }
}

export function retryAfterSeconds(value, now) {
  if (typeof value !== 'string') return 60;
  const seconds = /^\d+$/.test(value) ? Number(value) : Math.ceil((Date.parse(value) - now) / 1000);
  return Number.isFinite(seconds) ? Math.max(1, Math.min(3600, Math.ceil(seconds))) : 60;
}

// A conservative in-process guard, not a shared/project quota guarantee. No review data is cached.
export function createOperationsLimiter(clock = () => Date.now()) {
  let window = { startedAt: clock(), count: 0 };
  const users = new Map(), cooldowns = new Map();
  let active = 0;
  return {
    reserve(subject, family, cost) {
      const now = clock();
      for (const [key, value] of users) if (value.startedAt + 60000 <= now) users.delete(key);
      for (const [key, until] of cooldowns) if (until <= now) cooldowns.delete(key);
      const cooldown = cooldowns.get(family);
      if (cooldown) throw new OperationsError('OPERATIONS_COOLDOWN', 429, Math.ceil((cooldown - now) / 1000));
      if (now >= window.startedAt + 60000) window = { startedAt: now, count: 0 };
      const user = users.get(subject) ?? { startedAt: now, count: 0 };
      if (active >= 3) throw new OperationsError('OPERATIONS_RATE_LIMITED', 429, 2);
      if (user.count + cost > 30 || window.count + cost > 120 || (!users.has(subject) && users.size >= 1000))
        throw new OperationsError('OPERATIONS_RATE_LIMITED', 429, Math.max(1, Math.ceil((Math.max(user.startedAt, window.startedAt) + 60000 - now) / 1000)));
      user.count += cost;
      users.set(subject, user);
      window.count += cost;
      active++;
      let released = false;
      return () => { if (!released) { active--; released = true; } };
    },
    pause(family, seconds) {
      cooldowns.set(family, Math.max(cooldowns.get(family) ?? 0, clock() + Math.max(1, Math.min(3600, seconds || 60)) * 1000));
    },
  };
}
