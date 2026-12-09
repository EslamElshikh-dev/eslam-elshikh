import { BUSINESS_INFORMATION_API, REVIEWS_API } from './operations.mjs';
import { ConflictError } from '../marsad/private-store.mjs';

const accountsUrl = 'https://mybusinessaccountmanagement.googleapis.com/v1/accounts';
const freshFor = 4 * 60_000;
const retainFor = 24 * 60 * 60_000;
const reviewFields = 'locationReviews(name,review(reviewId,starRating,createTime,updateTime,reviewReply(reviewReplyState))),nextPageToken';
const accountName = /^accounts\/[A-Za-z0-9_-]{1,150}$/;
const locationName = /^locations\/[A-Za-z0-9_-]{1,150}$/;

function chunks(items, size) {
  const groups = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
}

async function readPages(url, field, read, maxPages = 3) {
  const rows = [];
  const tokens = new Set();
  for (let i = 0; i < maxPages; i++) {
    const response = await read(url.href);
    if (!response || (response[field] !== undefined && !Array.isArray(response[field])))
      throw new Error('Unexpected Google directory response');
    rows.push(...(response[field] || []));
    const token = response.nextPageToken;
    if (!token) return { rows, complete: true };
    if (typeof token !== 'string' || tokens.has(token)) break;
    tokens.add(token);
    url.searchParams.set('pageToken', token);
  }
  return { rows, complete: false };
}

async function scanInbox(read, batchRead, clock) {
  const accountRequest = new URL(accountsUrl);
  accountRequest.searchParams.set('pageSize', '20');
  accountRequest.searchParams.set('fields', 'accounts(name),nextPageToken');
  const accounts = await readPages(accountRequest, 'accounts', read);
  let partial = !accounts.complete;
  const allLocations = new Set();
  const tasks = [];
  for (const group of chunks(accounts.rows.filter(account => accountName.test(account?.name)), 4)) {
    const directories = await Promise.allSettled(group.map(account => {
      const endpoint = new URL(BUSINESS_INFORMATION_API + '/' + account.name + '/locations');
      endpoint.searchParams.set('pageSize', '100');
      endpoint.searchParams.set('readMask', 'name,metadata');
      endpoint.searchParams.set('fields', 'locations(name,metadata(hasVoiceOfMerchant)),nextPageToken');
      return readPages(endpoint, 'locations', read);
    }));
    for (const [index, result] of directories.entries()) {
      if (result.status !== 'fulfilled') { partial = true; continue; }
      if (!result.value.complete) partial = true;
      const account = group[index].name;
      const locations = [];
      for (const location of result.value.rows) {
        if (!locationName.test(location?.name) || location.metadata?.hasVoiceOfMerchant !== true || allLocations.has(location.name)) continue;
        allLocations.add(location.name);
        locations.push(location.name);
      }
      tasks.push(...chunks(locations, 50).map(names => ({ account, names })));
    }
  }

  const pages = [];
  for (const group of chunks(tasks, 4)) {
    const results = await Promise.allSettled(group.map(({ account, names }) => {
      const endpoint = new URL(REVIEWS_API + '/' + account + '/locations:batchGetReviews');
      endpoint.searchParams.set('fields', reviewFields);
      return batchRead(endpoint.href, { locationNames: names.map(name => account + '/' + name), pageSize: 50, orderBy: 'updateTime desc' });
    }));
    for (const [index, result] of results.entries()) {
      if (result.status !== 'fulfilled' || !result.value ||
          (result.value.locationReviews !== undefined && !Array.isArray(result.value.locationReviews))) {
        partial = true;
        continue;
      }
      if (result.value.nextPageToken) partial = true;
      pages.push({ ...group[index], providerPage: result.value });
    }
  }
  return { checkedAt: clock(), eligibleProfiles: allLocations.size, partial, pages };
}

export function summarizeInbox(snapshot) {
  const reviews = new Map();
  for (const { account, names, providerPage } of snapshot.pages) {
    const allowed = new Set(names);
    for (const item of providerPage.locationReviews || []) {
      const { name, review } = item ?? {};
      const location = typeof name === 'string' && name.startsWith(account + '/') ? name.slice(account.length + 1) : name;
      if (!allowed.has(location) || typeof review?.reviewId !== 'string' || review.reviewReply !== undefined) continue;
      const createdAt = [review.createTime, review.updateTime].find(value => typeof value === 'string' && Number.isFinite(Date.parse(value)));
      if (!createdAt) continue;
      reviews.set(location + '/' + review.reviewId, { location, reviewId: review.reviewId, createdAt, starRating: review.starRating });
    }
  }
  const rows = [...reviews.values()].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
  return {
    checkedAt: new Date(snapshot.checkedAt).toISOString(),
    counts: { eligible: snapshot.eligibleProfiles, covered: snapshot.pages.reduce((total, page) => total + page.names.length, 0), unanswered: rows.length },
    partial: snapshot.partial,
    reviews: rows.slice(0, 12),
  };
}

export function createMarsadInbox(connection, clock) {
  let pending;
  async function load(linkId, read, batchRead, manual = false) {
    const record = linkId ? await connection.inbox.read() : null;
    const cached = record?.data;
    const current = cached?.linkId === linkId && cached.snapshot;
    if (current && clock() - current.checkedAt < (manual ? 45_000 : freshFor)) return summarizeInbox(current);
    if (linkId && pending?.linkId === linkId) return pending.result;
    const result = (async () => {
      const snapshot = await scanInbox(read, batchRead, clock);
      if (linkId) {
        const latest = (await connection.read()).data;
        if (!latest?.refresh || latest.id !== linkId) return null;
        // Preserve a successful recent read when this attempt could not read any profiles.
        if (snapshot.partial && !snapshot.pages.length && current && clock() - current.checkedAt < retainFor)
          return { ...summarizeInbox(current), stale: true };
        try {
          // Save only field-masked Google responses. Counts and ordering are calculated on read.
          const data = { linkId, snapshot };
          if (Buffer.byteLength(JSON.stringify(data)) >= 175_000) return { ...summarizeInbox(snapshot), cacheUnavailable: true };
          await connection.inbox.write(data, record.etag);
        } catch (error) {
          if (!(error instanceof ConflictError)) return { ...summarizeInbox(snapshot), cacheUnavailable: true };
        }
      }
      return summarizeInbox(snapshot);
    })();
    const active = { linkId, result };
    if (linkId) pending = active;
    try {
      return await result;
    } finally {
      if (pending === active) pending = null;
    }
  }
  async function prune(linkId) {
    const record = await connection.inbox.read();
    if (record.data && (record.data.linkId !== linkId || clock() - record.data.snapshot.checkedAt >= retainFor))
      await connection.inbox.write(null, record.etag).catch(error => { if (!(error instanceof ConflictError)) throw error; });
  }
  return { load, prune };
}
