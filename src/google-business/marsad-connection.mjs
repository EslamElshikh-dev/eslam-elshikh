import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { unsealData } from 'iron-session';
import { ConflictError, createRemoteStore } from '../marsad/private-store.mjs';

const tokenEndpoint = 'https://oauth2.googleapis.com/token';
const businessScope = 'https://www.googleapis.com/auth/business.manage';
const accessMarginMs = 60_000;
const opaque = value => typeof value === 'string' && /^[\x21-\x7e]{1,4096}$/.test(value);
const nonce = () => randomBytes(24).toString('base64url');

export class MarsadGoogleError extends Error {
  constructor(code, status = 503) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export async function isMarsadOwner(cookie, password) {
  if (!cookie || cookie.length > 4096 || typeof password !== 'string' || password.length < 32) return false;
  try {
    const session = await unsealData(decodeURIComponent(cookie), { password, ttl: 43200 });
    return session.owner === true;
  } catch {
    return false;
  }
}

// Separate purposes bind ciphertext to this owner, site, and OAuth client.
function vault(store, key, scope, path) {
  const name = path + '-' + scope + '.json';
  const aad = Buffer.from(name);
  return {
    async read() {
      const record = await store.read(name);
      if (!record?.data?.sealed) return { data: null, etag: record?.etag };
      const [iv, tag, data] = record.data.sealed.split('.').map(value => Buffer.from(value, 'base64url'));
      const decipher = createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAAD(aad);
      decipher.setAuthTag(tag);
      return { data: JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')), etag: record.etag };
    },
    async write(data, etag) {
      if (data === null) return store.write(name, { sealed: null }, etag);
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      cipher.setAAD(aad);
      const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
      return store.write(name, { sealed: [iv, cipher.getAuthTag(), encrypted].map(value => value.toString('base64url')).join('.') }, etag);
    },
  };
}

export function createMarsadGoogleConnection(env, cfg, fetcher, clock, store = createRemoteStore(env, fetcher)) {
  const ownerEmail = String(env.MARSAD_OWNER_EMAIL || '').trim().toLowerCase();
  const preferredEmail = cfg.emails.includes(ownerEmail) ? ownerEmail : cfg.emails.length === 1 ? cfg.emails[0] : null;
  const enabled = cfg.configured && !!env.MARSAD_DATA_ORIGIN && !!env.MARSAD_DATA_TOKEN &&
    (env.MARSAD_SESSION_SECRET?.length ?? 0) >= 32;
  const key = createHmac('sha256', cfg.key).update('marsad-google-v1').digest();
  const scope = createHmac('sha256', key)
    .update(JSON.stringify([cfg.origin, cfg.client, ownerEmail, env.MARSAD_SESSION_SECRET]))
    .digest('hex');
  const credentials = vault(store, key, scope, 'auth/google-link');
  const inbox = vault(store, key, scope, 'sync/google-inbox');
  let pendingRefresh = null;

  async function read() {
    const record = await credentials.read();
    if (record.data && !cfg.emails.includes(record.data.email)) return { ...record, data: null };
    return record;
  }

  async function connect(identity, session, refreshToken) {
    const { data: current, etag } = await read();
    if (current && (current.email !== identity.email || current.sub !== identity.sub))
      throw new MarsadGoogleError('MARSAD_GOOGLE_ACCOUNT_MISMATCH', 403);
    const refresh = opaque(refreshToken) ? refreshToken : current?.refresh;
    if (!refresh) return false;
    await credentials.write({ ...session, refresh, id: nonce() }, etag);
    return true;
  }

  async function disconnect(id) {
    const { data, etag } = await read();
    if (data?.id !== id || !data?.refresh) return;
    await credentials.write({ id: data.id, email: data.email, sub: data.sub }, etag);
  }

  async function refresh(record) {
    const link = record.data;
    let response;
    let token;
    try {
      response = await fetcher(tokenEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: cfg.client, client_secret: cfg.secret, refresh_token: link.refresh, grant_type: 'refresh_token' }),
        redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      token = await response.json();
    } catch {
      throw new MarsadGoogleError('MARSAD_GOOGLE_REFRESH_FAILED');
    }
    const grantEnded = !response.ok && token?.error === 'invalid_grant';
    const lostScope = response.ok && typeof token?.scope === 'string' && !token.scope.split(/\s+/).includes(businessScope);
    if (grantEnded || lostScope) {
      await credentials.write({ id: link.id, email: link.email, sub: link.sub }, record.etag);
      return { ...record, data: { id: link.id, email: link.email, sub: link.sub } };
    }
    if (!response.ok || !opaque(token?.access_token) || token.token_type?.toLowerCase() !== 'bearer' ||
      !Number.isFinite(token.expires_in) || token.expires_in < 60)
      throw new MarsadGoogleError('MARSAD_GOOGLE_REFRESH_FAILED');
    const data = {
      ...link, access: token.access_token, refresh: opaque(token.refresh_token) ? token.refresh_token : link.refresh,
      exp: clock() + Math.min(token.expires_in, 3600) * 1000,
    };
    const saved = await credentials.write(data, record.etag);
    return { data, etag: saved.etag };
  }

  async function resolve(rejectedAccess = null) {
    const record = await read();
    const link = record.data;
    if (!link?.refresh || (link.access !== rejectedAccess && link.exp > clock() + accessMarginMs)) return record;
    if (pendingRefresh?.id === link.id) return pendingRefresh.result;
    const pending = { id: link.id, result: refresh(record).catch(error => {
      if (error instanceof ConflictError) return read();
      if (error instanceof MarsadGoogleError && link.access !== rejectedAccess && link.exp > clock()) return record;
      throw error;
    }) };
    pendingRefresh = pending;
    try {
      return await pending.result;
    } finally {
      if (pendingRefresh === pending) pendingRefresh = null;
    }
  }

  return { enabled, preferredEmail, read, resolve, connect, disconnect, inbox };
}
