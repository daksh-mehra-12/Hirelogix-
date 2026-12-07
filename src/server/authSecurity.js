import crypto from 'crypto';

const DEFAULT_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSigningSecret(explicitSecret) {
  if (explicitSecret && String(explicitSecret).trim()) {
    return String(explicitSecret).trim();
  }
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  return DEFAULT_FALLBACK_SECRET;
}

/**
 * Hashes a plaintext password using scrypt with a unique 16-byte random salt.
 */
export function hashPassword(password) {
  const clean = String(password || '');
  if (clean.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Verifies a plaintext password against a stored salt:hash string using timing-safe comparison.
 */
export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Signs a compact base64url HMAC-SHA256 session token for an authenticated user.
 */
export function signSessionToken(payload, explicitSecret) {
  const nowSec = Math.floor(Date.now() / 1000);
  const body = {
    sub: String(payload?.sub || payload?.userId || ''),
    email: String(payload?.email || '').toLowerCase(),
    provider: String(payload?.provider || 'password'),
    iat: nowSec,
    exp: Number.isFinite(payload?.exp) ? payload.exp : nowSec + SESSION_TTL_SECONDS
  };
  const encodedBody = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const secret = getSigningSecret(explicitSecret);
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedBody)
    .digest('base64url');
  return `hlx.${encodedBody}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 session token and returns the decoded payload or null.
 */
export function verifySessionToken(token, explicitSecret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'hlx') return null;

  const [, encodedBody, providedSig] = parts;
  if (!encodedBody || !providedSig) return null;

  const secret = getSigningSecret(explicitSecret);
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedBody)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encodedBody, 'base64url').toString('utf8'));
    if (!parsed || !parsed.sub) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp === 'number' && parsed.exp < nowSec) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Basic email syntax check for auth forms.
 */
export function isValidEmailFormat(email) {
  const cleaned = String(email || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
}

export const SESSION_COOKIE_NAME = 'hlx_session';

/**
 * Parses a raw Cookie header into a key -> decodedValue map.
 */
export function parseCookieHeader(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

/**
 * Builds an HttpOnly session Set-Cookie header compatible with iframe previews.
 */
export function buildSessionCookie(token, { rememberMe = true, secure = true } = {}) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(String(token || ''))}`,
    'Path=/',
    'HttpOnly'
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${60 * 60 * 24 * 30}`);
  }
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

/**
 * Builds a Set-Cookie header that clears the HttpOnly session cookie.
 */
export function buildClearSessionCookie({ secure = true } = {}) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0'
  ];
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

/**
 * Checks whether a cookie-authenticated state-changing request comes from a trusted same-origin caller.
 */
export function isTrustedCookieOrigin(headers = {}) {
  const xRequestedWith = String(headers['x-requested-with'] || '').trim();
  if (xRequestedWith.toLowerCase() === 'xmlhttprequest') {
    return true;
  }
  const origin = String(headers.origin || '').trim();
  if (!origin) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const hostHeader = String(headers['x-forwarded-host'] || headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(hostHeader && originHost === hostHeader);
  } catch {
    return false;
  }
}

/**
 * Verifies a Firebase Auth ID token via Google Identity Toolkit accounts:lookup
 * (requires no IAM / Admin SDK and works on Starter Tier Firebase projects).
 */
export async function verifyFirebaseIdToken(idToken, apiKey, fetchImpl = fetch) {
  const cleanToken = String(idToken || '').trim();
  const cleanKey = String(apiKey || '').trim();
  if (!cleanToken || !cleanKey || typeof fetchImpl !== 'function') {
    return null;
  }

  try {
    const res = await fetchImpl(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cleanKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: cleanToken })
      }
    );
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const user = Array.isArray(data?.users) ? data.users[0] : null;
    if (!user || !user.localId || !user.email) return null;
    return {
      uid: String(user.localId),
      email: String(user.email).trim().toLowerCase(),
      name: String(user.displayName || '').trim(),
      emailVerified: Boolean(user.emailVerified)
    };
  } catch {
    return null;
  }
}
