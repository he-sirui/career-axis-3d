import { localRepo } from './local';

const PIN_KEY = 'admin.pinHash';
const SESSION_KEY = 'career-axis.admin.session';

async function hash(value: string): Promise<string> {
  const enc = new TextEncoder().encode(value);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hasPin(): Promise<boolean> {
  const stored = await localRepo.getSetting<string>(PIN_KEY);
  return typeof stored === 'string' && stored.length > 0;
}

export async function setPin(pin: string): Promise<void> {
  const hashed = await hash(pin);
  await localRepo.setSetting(PIN_KEY, hashed);
  sessionStorage.setItem(SESSION_KEY, '1');
}

export async function verifyPin(pin: string): Promise<boolean> {
  const stored = await localRepo.getSetting<string>(PIN_KEY);
  if (!stored) return false;
  const hashed = await hash(pin);
  if (hashed === stored) {
    sessionStorage.setItem(SESSION_KEY, '1');
    return true;
  }
  return false;
}

export function isAuthenticated(): boolean {
  return sessionStorage.getItem(SESSION_KEY) === '1';
}

export function signOut(): void {
  sessionStorage.removeItem(SESSION_KEY);
}
