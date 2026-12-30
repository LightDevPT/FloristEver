export const SESSION_COOKIE_NAME = '__Host-fe_dev_session';
export const SESSION_TTL_SECONDS = 12 * 60 * 60;
export const MIN_SECRET_LENGTH = 32;
export const DEFAULT_GATE_HEADER = 'X-FloristEver-Gate';
export const DEFAULT_GATE_VALUE = 'blocked';
export const NOINDEX_HEADER = 'noindex, nofollow, noarchive';

const USERNAME_PATTERN = /^[a-z0-9._-]{2,64}$/;
const HEX_SALT_PATTERN = /^[a-f0-9]{32,128}$/i;
const HEX_HASH_PATTERN = /^[a-f0-9]{128}$/i;
const ISO_UTC_OFFSET_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function readEnv(name) {
  try {
    if (typeof globalThis.Netlify?.env?.get === 'function') {
      const value = globalThis.Netlify.env.get(name);
      return typeof value === 'string' ? value : '';
    }
    if (typeof globalThis.process?.env === 'object' && globalThis.process.env !== null) {
      const value = globalThis.process.env[name];
      return typeof value === 'string' ? value : '';
    }
  } catch {
    return '';
  }
  return '';
}

export function getSiteMode(envGetter = readEnv) {
  const raw = envGetter('SITE_MODE').trim().toLowerCase();
  if (raw === 'publico' || raw === 'dev') return raw;
  return null;
}

export function parseOpenAtMs(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (!ISO_UTC_OFFSET_PATTERN.test(trimmed)) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

export function parseSessionSecret(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (trimmed.length < MIN_SECRET_LENGTH) return null;
  return trimmed;
}

export function normalizeUsername(rawValue) {
  const trimmed = String(rawValue || '').trim().toLowerCase();
  return USERNAME_PATTERN.test(trimmed) ? trimmed : null;
}

export function parseDevUsers(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return null;

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }

  if (!Array.isArray(parsed) || parsed.length === 0) return null;

  const users = new Map();
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const user = normalizeUsername(entry.user);
    const salt = typeof entry.salt === 'string' ? entry.salt.trim().toLowerCase() : '';
    const hash = typeof entry.hash === 'string' ? entry.hash.trim().toLowerCase() : '';
    if (!user || !HEX_SALT_PATTERN.test(salt) || !HEX_HASH_PATTERN.test(hash)) {
      return null;
    }
    if (users.has(user)) return null;
    users.set(user, { user, salt, hash });
  }
  return users;
}

export function base64UrlEncodeBytes(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlDecodeBytes(value) {
  if (typeof value !== 'string' || !value || !/^[A-Za-z0-9_-]+$/.test(value)) {
    return null;
  }
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = padded.replace(/-/g, '+').replace(/_/g, '/');
  try {
    const binary = atob(base64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function constantTimeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function constantTimeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  return constantTimeEqualBytes(encoder.encode(a), encoder.encode(b));
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(String(value)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function computeSaltFingerprint(salt) {
  const hex = await sha256Hex(salt);
  return hex.slice(0, 16);
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signSessionToken({ user, salt, secret, nowMs = Date.now(), ttlSeconds = SESSION_TTL_SECONDS }) {
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + ttlSeconds;
  const sf = await computeSaltFingerprint(salt);
  const payload = { v: 1, u: user, sf, iat, exp };
  const payloadB64 = base64UrlEncodeBytes(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64)));
  return `${payloadB64}.${base64UrlEncodeBytes(signature)}`;
}

export async function verifySessionToken({ token, secret, users, nowMs = Date.now() }) {
  if (typeof token !== 'string' || !token || token.length > 1024) return null;
  if (!secret || !users || !(users instanceof Map) || users.size === 0) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const sigBytes = base64UrlDecodeBytes(sigB64);
  if (!sigBytes || sigBytes.length !== 32) return null;

  let isValidSignature = false;
  try {
    const key = await importHmacKey(secret);
    isValidSignature = await crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(payloadB64));
  } catch {
    return null;
  }
  if (!isValidSignature) return null;

  const payloadBytes = base64UrlDecodeBytes(payloadB64);
  if (!payloadBytes) return null;

  let payload;
  try {
    payload = JSON.parse(decoder.decode(payloadBytes));
  } catch {
    return null;
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  if (payload.v !== 1 || typeof payload.u !== 'string' || typeof payload.sf !== 'string') return null;
  if (!Number.isSafeInteger(payload.iat) || !Number.isSafeInteger(payload.exp)) return null;

  const nowSec = Math.floor(nowMs / 1000);
  if (payload.iat > nowSec + 60) return null;
  if (payload.exp <= nowSec) return null;
  if (payload.exp <= payload.iat || payload.exp - payload.iat > SESSION_TTL_SECONDS) return null;

  const record = users.get(payload.u);
  if (!record) return null;

  const expectedSf = await computeSaltFingerprint(record.salt);
  if (!constantTimeEqualStrings(payload.sf, expectedSf)) return null;

  return { user: record.user, iat: payload.iat, exp: payload.exp };
}

export function getCookieValue(cookieHeader, name) {
  if (typeof cookieHeader !== 'string' || !cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    if (trimmed.slice(0, eqIndex).trim() === name) {
      return trimmed.slice(eqIndex + 1).trim();
    }
  }
  return null;
}

export function buildSessionCookie(token, maxAgeSeconds = SESSION_TTL_SECONDS) {
  return `${SESSION_COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}`;
}

export function buildClearSessionCookie() {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

export function isSameOriginRequest(request) {
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite !== 'same-origin') return false;

  let expectedOrigin;
  try {
    expectedOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }

  const origin = request.headers.get('origin');
  if (origin) {
    return origin === expectedOrigin;
  }

  const referer = request.headers.get('referer');
  if (!referer) return false;
  try {
    return new URL(referer).origin === expectedOrigin;
  } catch {
    return false;
  }
}

export function applyNoStoreHeaders(headers, { isDev = false, isBlocked = false, varyCookie = false } = {}) {
  headers.set('Cache-Control', isBlocked ? 'no-store, max-age=0' : 'private, no-store, max-age=0');
  headers.set('CDN-Cache-Control', isBlocked ? 'no-store' : 'private, no-store');
  headers.set('Netlify-CDN-Cache-Control', isBlocked ? 'no-store' : 'private, no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  if (varyCookie) {
    const existingVary = headers.get('Vary');
    if (!existingVary) {
      headers.set('Vary', 'Cookie');
    } else if (!existingVary.toLowerCase().split(',').map((v) => v.trim()).includes('cookie')) {
      headers.set('Vary', `${existingVary}, Cookie`);
    }
  }
  if (isDev) {
    headers.set('X-Robots-Tag', NOINDEX_HEADER);
  }
  if (isBlocked) {
    headers.set(DEFAULT_GATE_HEADER, DEFAULT_GATE_VALUE);
    headers.set('X-Frame-Options', 'DENY');
  }
}
