/**
 * HireLogix — In-Memory Auth Token Store
 * Holds the active server-signed Bearer token strictly in JS memory
 * (never persisted in localStorage/sessionStorage).
 */

let inMemoryAuthToken = null;

export function getInMemoryAuthToken() {
  return inMemoryAuthToken;
}

export function setInMemoryAuthToken(token) {
  inMemoryAuthToken = typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function clearInMemoryAuthToken() {
  inMemoryAuthToken = null;
}
