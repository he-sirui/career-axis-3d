/**
 * Admin authentication. Single source of truth lives server-side as the
 * Cloudflare secret ADMIN_TOKEN. The frontend never stores a hash or a
 * password; it just holds whatever token the user typed in sessionStorage
 * and attaches it as a Bearer header when calling admin-only API routes.
 *
 * "Logged in" means: sessionStorage holds a token value that the server has
 * accepted at least once via /api/auth/verify.
 */

const SESSION_KEY = 'career-axis.admin.token';

export function getStoredToken(): string | null {
  return sessionStorage.getItem(SESSION_KEY);
}

export function storeToken(token: string): void {
  sessionStorage.setItem(SESSION_KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

export async function verifyToken(token: string): Promise<boolean> {
  const res = await fetch('/api/auth/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.ok;
}

export function authHeaders(): Record<string, string> {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
