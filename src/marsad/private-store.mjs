export class ConflictError extends Error {}

export function createRemoteStore(env, fetcher = fetch) {
  const recordAuthorization = env.MARSAD_PRIVATE_RECORDS_TOKEN
    ? { 'X-Marsad-Store-Authorization': `Bearer ${env.MARSAD_PRIVATE_RECORDS_TOKEN}` }
    : {};
  async function call(path, options = {}) {
    if (!env.MARSAD_DATA_ORIGIN || !env.MARSAD_DATA_TOKEN) throw new Error('Storage configuration missing');
    const origin = new URL(env.MARSAD_DATA_ORIGIN);
    if (origin.protocol !== 'https:' || origin.username || origin.password) throw new Error('Invalid storage origin');
    const response = await fetcher(new URL(path, origin), {
      ...options, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: {'OAI-Sites-Authorization': `Bearer ${env.MARSAD_DATA_TOKEN}`, ...options.headers},
    });
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Storage unavailable');
    return response;
  }
  return {
    async read(key) {
      const response = await call('/api/private-records?key=' + encodeURIComponent(key), { headers: recordAuthorization });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error('Storage read failed');
      return response.json();
    },
    async write(key, data, etag) {
      const response = await call('/api/private-records', {method: 'POST', headers: {...recordAuthorization, 'Content-Type': 'application/json', 'X-Casebook-Request': '1'}, body: JSON.stringify({key, data, ...(etag === undefined ? {} : {etag})})});
      if (response.status === 409) throw new ConflictError('Record changed');
      if (!response.ok) throw new Error('Storage write failed');
      return response.json();
    },
    cases(method, body) {
      return call('/api/cases', {method, ...(method === 'POST' ? {headers: {'Content-Type': 'application/json', 'X-Casebook-Request': '1'}, body: JSON.stringify(body)} : {})});
    },
  };
}
