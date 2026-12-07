import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  isValidEmailFormat,
  parseCookieHeader,
  buildSessionCookie,
  buildClearSessionCookie,
  isTrustedCookieOrigin,
  verifyFirebaseIdToken
} from './authSecurity.js';

test('hashPassword and verifyPassword validate matching passwords and reject wrong ones', () => {
  const hash = hashPassword('Str0ngPass!2026');
  assert.ok(hash.includes(':'));
  assert.notEqual(hash, 'Str0ngPass!2026');
  assert.equal(verifyPassword('Str0ngPass!2026', hash), true);
  assert.equal(verifyPassword('WrongPass!2026', hash), false);
  assert.equal(verifyPassword('', hash), false);
});

test('hashPassword rejects short passwords under 6 characters', () => {
  assert.throws(() => hashPassword('12345'), /at least 6 characters/i);
});

test('signSessionToken and verifySessionToken accept valid tokens and reject tampered or expired tokens', () => {
  const secret = 'test-signing-secret-xyz';
  const token = signSessionToken({ sub: 'alice@example.com', email: 'alice@example.com' }, secret);
  const decoded = verifySessionToken(token, secret);
  assert.ok(decoded);
  assert.equal(decoded.sub, 'alice@example.com');
  assert.equal(decoded.email, 'alice@example.com');

  // Tampered signature must fail
  assert.equal(verifySessionToken(`${token}x`, secret), null);
  // Wrong secret must fail
  assert.equal(verifySessionToken(token, 'other-secret'), null);
  // Legacy unsigned hlx_db_ token must fail
  assert.equal(verifySessionToken('hlx_db_usr_default_workspace', secret), null);

  // Expired token must fail
  const expiredToken = signSessionToken(
    { sub: 'alice@example.com', email: 'alice@example.com', exp: Math.floor(Date.now() / 1000) - 10 },
    secret
  );
  assert.equal(verifySessionToken(expiredToken, secret), null);
});

test('isValidEmailFormat validates standard email addresses', () => {
  assert.equal(isValidEmailFormat('candidate@hirelogix.io'), true);
  assert.equal(isValidEmailFormat('invalid-email'), false);
  assert.equal(isValidEmailFormat(''), false);
});

test('parseCookieHeader and buildSessionCookie round-trip HttpOnly partitioned cookies safely', () => {
  const cookieStr = buildSessionCookie('hlx.abc.def', { rememberMe: true, secure: true });
  assert.ok(cookieStr.includes('HttpOnly'));
  assert.ok(cookieStr.includes('SameSite=None'));
  assert.ok(cookieStr.includes('Secure'));
  assert.ok(cookieStr.includes('Partitioned'));
  assert.ok(cookieStr.includes('Max-Age=2592000'));

  const parsed = parseCookieHeader(`other=1; ${cookieStr.split(';')[0]}`);
  assert.equal(parsed.hlx_session, 'hlx.abc.def');

  const cleared = buildClearSessionCookie({ secure: true });
  assert.ok(cleared.includes('Max-Age=0'));
});

test('isTrustedCookieOrigin allows matching host or XMLHttpRequest and blocks cross-origin', () => {
  assert.equal(
    isTrustedCookieOrigin({ origin: 'https://app.example.com', host: 'app.example.com' }),
    true
  );
  assert.equal(
    isTrustedCookieOrigin({ origin: 'https://evil.example.com', host: 'app.example.com' }),
    false
  );
  assert.equal(
    isTrustedCookieOrigin({ 'x-requested-with': 'XMLHttpRequest' }),
    true
  );
});

test('verifyFirebaseIdToken returns verified identity on valid lookup and null on failure', async () => {
  const mockOkFetch = async () => ({
    ok: true,
    json: async () => ({
      users: [
        {
          localId: 'uid_12345',
          email: 'TestUser@Example.com',
          displayName: 'Test User',
          emailVerified: true
        }
      ]
    })
  });

  const verified = await verifyFirebaseIdToken('fake-jwt-token', 'fake-api-key', mockOkFetch);
  assert.deepEqual(verified, {
    uid: 'uid_12345',
    email: 'testuser@example.com',
    name: 'Test User',
    emailVerified: true
  });

  const mockFailFetch = async () => ({ ok: false, json: async () => ({}) });
  assert.equal(await verifyFirebaseIdToken('bad-token', 'fake-api-key', mockFailFetch), null);
  assert.equal(await verifyFirebaseIdToken('', 'fake-api-key', mockOkFetch), null);
});
