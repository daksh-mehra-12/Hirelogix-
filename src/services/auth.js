/**
 * HireLogix — Authenticated Session & Cloud Sync Service
 *
 * Authentication priority:
 * 1. Firebase Cloud Auth (Google Sign-In & Email/Password when enabled in Firebase Console)
 *    with verified Firebase ID token sync to backend session cookie.
 * 2. Hardened Express server fallback (salted scrypt hash + HttpOnly session cookie)
 *    when Firebase Email/Password sign-in provider has not been enabled yet.
 *
 * Security: Session tokens are kept strictly in JS memory + server HttpOnly cookies,
 * never stored in localStorage.
 */

import {
  registerWithEmailPasswordFirebase,
  signInWithEmailPasswordFirebase,
  sendFirebasePasswordReset,
  FIREBASE_AUTH_PROVIDERS_URL
} from '../lib/firebase';
import {
  getInMemoryAuthToken,
  setInMemoryAuthToken,
  clearInMemoryAuthToken
} from './authTokenStore.js';

const LEGACY_TOKEN_KEYS = ['hirelogix_access_token', 'jobpilot_access_token'];
const USER_KEY = 'hirelogix_user_data';
const LEGACY_USER_KEY = 'jobpilot_user_data';
const RESUMES_STORAGE_KEY = 'hirelogix_uploaded_resumes';
const SEARCH_HISTORY_KEY = 'hirelogix_job_search_history';

function purgeLegacyLocalStorageTokens() {
  if (typeof window === 'undefined') return;
  try {
    for (const key of LEGACY_TOKEN_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {}
}

export function getAuthToken() {
  return getInMemoryAuthToken();
}

export function setAuthSession(token, user, profile) {
  setInMemoryAuthToken(token);
  if (typeof window === 'undefined') return;
  purgeLegacyLocalStorageTokens();
  try {
    localStorage.setItem(USER_KEY, JSON.stringify({ user, profile }));
  } catch {}
}

export function clearAuthSession() {
  clearInMemoryAuthToken();
  if (typeof window === 'undefined') return;
  purgeLegacyLocalStorageTokens();
  try {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(LEGACY_USER_KEY);
    localStorage.removeItem('hirelogix_profile');
    localStorage.removeItem('hirelogix_active_analyzed_resume');
    localStorage.removeItem(RESUMES_STORAGE_KEY);
    localStorage.removeItem(SEARCH_HISTORY_KEY);
  } catch {}
}

export function getStoredUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_KEY) || localStorage.getItem(LEGACY_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistHydratedWorkspace(data) {
  if (typeof window === 'undefined' || !data) return;
  try {
    if (Array.isArray(data.resumes)) {
      localStorage.setItem(RESUMES_STORAGE_KEY, JSON.stringify(data.resumes));
    }
    if (Array.isArray(data.searchHistory)) {
      localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(data.searchHistory));
    }
  } catch {}
}

async function loginViaBackendServer(cleanEmail, cleanPassword, rememberMe) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({
      email: cleanEmail,
      password: cleanPassword,
      rememberMe: Boolean(rememberMe)
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok || !data?.token || !data?.user || !data?.profile) {
    throw new Error(data?.error || 'Invalid email or password.');
  }

  setAuthSession(data.token, data.user, data.profile);
  persistHydratedWorkspace(data);
  return data;
}

async function registerViaBackendServer(cleanEmail, cleanPassword, cleanName, profileData, rememberMe) {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({
      email: cleanEmail,
      password: cleanPassword,
      name: cleanName,
      profileData,
      rememberMe: Boolean(rememberMe)
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok || !data?.token || !data?.user || !data?.profile) {
    throw new Error(data?.error || 'Registration failed. Please try again.');
  }

  setAuthSession(data.token, data.user, data.profile);
  persistHydratedWorkspace(data);
  return data;
}

export async function syncFirebaseSessionWithBackend(
  firebaseUser,
  profileData = null,
  { rememberMe = true, provider = 'firebase' } = {}
) {
  if (!firebaseUser || !firebaseUser.email || !firebaseUser.uid) {
    throw new Error('A valid authenticated Firebase account is required to sign in.');
  }

  const idToken = await firebaseUser.getIdToken();
  const res = await fetch('/api/auth/firebase', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({
      idToken,
      name: profileData?.name || firebaseUser.displayName || '',
      profileData,
      rememberMe: Boolean(rememberMe),
      provider
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok || !data?.token || !data?.user || !data?.profile) {
    throw new Error(data?.error || 'Could not establish an authenticated session.');
  }

  setAuthSession(data.token, data.user, data.profile);
  persistHydratedWorkspace(data);
  return {
    user: data.user,
    profile: data.profile,
    preferences: data.preferences || null,
    searchHistory: data.searchHistory || []
  };
}

export async function syncGoogleSessionWithBackend(firebaseUser) {
  return syncFirebaseSessionWithBackend(firebaseUser, null, {
    rememberMe: true,
    provider: 'google'
  });
}

export async function loginCandidate(email, password, { rememberMe = true } = {}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (cleanPassword.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  // 1. Try Firebase Cloud Auth first so credentials persist permanently across restarts & devices
  try {
    const fbUser = await signInWithEmailPasswordFirebase(cleanEmail, cleanPassword, rememberMe);
    const synced = await syncFirebaseSessionWithBackend(fbUser, null, {
      rememberMe,
      provider: 'password'
    });
    return {
      ...synced.profile,
      _authMeta: {
        storage: 'firebase-cloud',
        emailVerified: Boolean(fbUser.emailVerified),
        firebaseEmailDisabled: false
      }
    };
  } catch (fbErr) {
    const code = String(fbErr?.code || '');
    if (code === 'auth/too-many-requests') {
      throw new Error('Too many failed attempts. Please wait a moment and try again.');
    }

    const isProviderDisabled = code === 'auth/operation-not-allowed';
    const isCredentialMismatch =
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found';

    if (isProviderDisabled || isCredentialMismatch) {
      try {
        const data = await loginViaBackendServer(cleanEmail, cleanPassword, rememberMe);
        return {
          ...data.profile,
          _authMeta: {
            storage: 'server-local',
            emailVerified: false,
            firebaseEmailDisabled: isProviderDisabled,
            consoleUrl: FIREBASE_AUTH_PROVIDERS_URL
          }
        };
      } catch (serverErr) {
        if (isProviderDisabled) {
          throw serverErr;
        }
        throw new Error('Invalid email or password.');
      }
    }

    throw new Error(fbErr?.message || 'Invalid email or password.');
  }
}

export async function registerCandidate(
  email,
  password,
  profileData = {},
  { rememberMe = true } = {}
) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');
  const cleanName = String(profileData.name || '').trim();

  if (!cleanName) {
    throw new Error('Please enter your full name.');
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (cleanPassword.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  // 1. Try Firebase Cloud Auth first for permanent cloud persistence
  try {
    const fbUser = await registerWithEmailPasswordFirebase(
      cleanEmail,
      cleanPassword,
      cleanName,
      rememberMe
    );
    const synced = await syncFirebaseSessionWithBackend(
      fbUser,
      { ...profileData, name: cleanName, email: cleanEmail },
      { rememberMe, provider: 'password' }
    );
    return {
      ...synced.profile,
      _authMeta: {
        storage: 'firebase-cloud',
        emailVerified: Boolean(fbUser.emailVerified),
        firebaseEmailDisabled: false
      }
    };
  } catch (fbErr) {
    const code = String(fbErr?.code || '');
    if (code === 'auth/email-already-in-use') {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }
    if (code === 'auth/weak-password') {
      throw new Error('Please choose a stronger password (at least 6 characters).');
    }
    if (code === 'auth/invalid-email') {
      throw new Error('Please provide a valid email address.');
    }

    if (code === 'auth/operation-not-allowed') {
      const data = await registerViaBackendServer(
        cleanEmail,
        cleanPassword,
        cleanName,
        profileData,
        rememberMe
      );
      return {
        ...data.profile,
        _authMeta: {
          storage: 'server-local',
          emailVerified: false,
          firebaseEmailDisabled: true,
          consoleUrl: FIREBASE_AUTH_PROVIDERS_URL
        }
      };
    }

    throw new Error(fbErr?.message || 'Registration failed. Please try again.');
  }
}

export async function requestPasswordReset(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    throw new Error('Enter your account email address above first.');
  }
  try {
    await sendFirebasePasswordReset(cleanEmail);
    return {
      ok: true,
      message: `Password reset link sent to ${cleanEmail}. Check your inbox or spam folder.`
    };
  } catch (err) {
    const code = String(err?.code || '');
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Email/Password sign-in is not yet enabled in Firebase Console. Enable Email/Password under Authentication → Sign-in method, or sign in with Google.'
      );
    }
    if (code === 'auth/user-not-found') {
      throw new Error('No Firebase account found with this email. Try Create Account or Google Sign-In.');
    }
    throw new Error(err?.message || 'Could not send password reset email.');
  }
}

export async function verifyCurrentSession() {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return null;
  }

  purgeLegacyLocalStorageTokens();

  const headers = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  };
  const token = getInMemoryAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch('/api/auth/me', {
      method: 'GET',
      credentials: 'include',
      headers
    });

    if (!res.ok) {
      clearInMemoryAuthToken();
      return null;
    }

    const data = await res.json();
    if (data?.ok && data?.user && data?.profile) {
      setAuthSession(data.token || token, data.user, data.profile);
      persistHydratedWorkspace(data);
      return {
        user: data.user,
        profile: data.profile,
        preferences: data.preferences || {
          theme: 'dark',
          accent_color: 'coral',
          sound_enabled: true,
          particles_3d: true
        },
        searchHistory: data.searchHistory || []
      };
    }

    clearInMemoryAuthToken();
    return null;
  } catch {
    return null;
  }
}

export async function logoutCandidate() {
  clearAuthSession();
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
  } catch {}
}

export async function initAuthDatabase() {
  purgeLegacyLocalStorageTokens();
  return true;
}
