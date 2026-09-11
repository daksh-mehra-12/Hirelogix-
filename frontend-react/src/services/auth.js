/**
 * HireLogix — Production Authentication Service
 * Communicates with backend FastAPI endpoints (/api/auth/*)
 * Manages secure JWT session tokens with zero plaintext password storage.
 */

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || '';
const TOKEN_KEY = 'hirelogix_access_token';
const USER_KEY = 'hirelogix_user_data';
const LEGACY_TOKEN_KEY = 'jobpilot_access_token';
const LEGACY_USER_KEY = 'jobpilot_user_data';

export function getAuthToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);
}

export function setAuthSession(token, user, profile) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify({ user, profile }));
}

export function clearAuthSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(LEGACY_USER_KEY);
  localStorage.removeItem('hirelogix_profile');
}

export function getStoredUser() {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(USER_KEY) || localStorage.getItem(LEGACY_USER_KEY);
  return raw ? JSON.parse(raw) : null;
}


export async function loginCandidate(email, password) {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || 'Invalid email or password. Please check your credentials.');
  }

  setAuthSession(data.access_token, data.user, data.profile);
  return data.profile || { name: data.user.name, email: data.user.email };
}

export async function registerCandidate(email, password, profileData) {
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: (profileData.name || '').trim() || 'Candidate',
      email: email.trim(),
      password: password,
      phone: (profileData.phone || '').trim(),
      target_role: profileData.target_role || profileData.target_roles?.[0] || 'Software Engineer',
      location: profileData.location || 'India',
      skills: profileData.skills || [],
      total_experience_years: Number(profileData.total_experience_years) || 0
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || 'Registration failed. An account with this email may already exist.');
  }

  setAuthSession(data.access_token, data.user, data.profile);
  return data.profile || { name: data.user.name, email: data.user.email };
}

export async function verifyCurrentSession() {
  const token = getAuthToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!res.ok) {
      clearAuthSession();
      return null;
    }

    const data = await res.json();
    return data;
  } catch (err) {
    console.warn("Session verification network issue:", err);
    return null;
  }
}

export async function logoutCandidate() {
  const token = getAuthToken();
  if (token) {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
    } catch {
      // Ignore network errors on logout
    }
  }
  clearAuthSession();
}

export async function initAuthDatabase() {
  // Backwards compatible no-op for frontend initialization
  return true;
}
