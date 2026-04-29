import { authHeaders } from './adminAuth';
import type { Assessment, Subject } from './schema';

/**
 * Remote sync against a Cloudflare Pages Function backed by D1.
 *
 * The frontend talks to same-origin `/api/*` endpoints. When the site is
 * served from `*.pages.dev` or a custom domain, the Pages Functions live in
 * the same deploy so no CORS config is needed. For the local `vite dev`
 * server the Functions are not available — setting `VITE_API_BASE_URL`
 * allows pointing at a deployed preview instead.
 */
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

const PATHS = {
  subjects: '/api/subjects',
  assessments: '/api/assessments',
  publicAssessments: '/api/assessments/public',
  adminAssessments: '/api/assessments/admin',
} as const;

async function postJson<T = unknown>(path: string, payload: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${path} → ${res.status} ${text}`);
  }
  return (await res.json().catch(() => ({}))) as T;
}

async function reachable(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/subjects`, { method: 'OPTIONS' });
    return res.ok || res.status === 204;
  } catch {
    return false;
  }
}

/**
 * The remote is considered "enabled" when an API base URL is configured OR
 * when we're running on a pages.dev / custom domain deployment. We detect the
 * deploy case by probing the `/api/subjects` OPTIONS endpoint lazily on the
 * first write so local `vite dev` doesn't spam failed requests.
 */
let remoteEnabled: boolean | null = API_BASE ? true : null;

async function isRemoteEnabled(): Promise<boolean> {
  if (remoteEnabled !== null) return remoteEnabled;
  remoteEnabled = await reachable();
  return remoteEnabled;
}

export const supabaseEnabled = false; // kept for backwards compatibility with older callers

export async function hasRemote(): Promise<boolean> {
  return isRemoteEnabled();
}

export class RemoteRepository {
  /**
   * Sends the local subject row to the server. The server's dedup step may
   * reply with `{ ok: true, mergedInto: <existingId> }` when a duplicate
   * name already lives under a different id — the caller should then rewrite
   * local assessments to point at that winning id instead of the loser.
   */
  async upsertSubject(s: Subject): Promise<{ mergedInto?: string }> {
    if (!(await isRemoteEnabled())) throw new Error('Remote API not reachable');
    const res = await postJson<{ ok?: boolean; mergedInto?: string }>(PATHS.subjects, {
      id: s.id,
      canonicalName: s.canonicalName,
      aliases: s.aliases,
      tags: s.tags,
      createdAt: s.createdAt,
    });
    return { mergedInto: res.mergedInto };
  }

  async upsertAssessment(a: Assessment): Promise<void> {
    if (!(await isRemoteEnabled())) throw new Error('Remote API not reachable');
    await postJson(PATHS.assessments, a);
  }
}

/**
 * Admin-side cloud queries. These require ADMIN_TOKEN via Authorization
 * header — the worker rejects with 401 if it's missing or wrong.
 */
export async function fetchAdminSubjects(): Promise<Subject[]> {
  const res = await fetch(`${API_BASE}/api/subjects/admin`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`subjects fetch failed: ${res.status}`);
  return (await res.json()) as Subject[];
}

export async function fetchAdminAssessments(): Promise<Assessment[]> {
  const res = await fetch(`${API_BASE}/api/assessments/admin`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`assessments fetch failed: ${res.status}`);
  return (await res.json()) as Assessment[];
}

export async function adminDeleteAssessment(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/assessments/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`delete assessment failed: ${res.status}`);
}

export async function adminDeleteSubject(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/subjects/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`delete subject failed: ${res.status}`);
}

export async function adminMergeSubjects(keepId: string, dropIds: string[]): Promise<void> {
  const res = await fetch(`${API_BASE}/api/subjects/merge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ keepId, dropIds }),
  });
  if (!res.ok) throw new Error(`merge failed: ${res.status}`);
}

/**
 * Read the public projection of all assessments (coords, source, subjectId,
 * confidence, createdAt — no observerNote, no answers). Used by the peer
 * comparison widget on the result page so a user sees other people's
 * submissions, not just the ones made from this browser.
 */
export async function fetchPublicAssessments(): Promise<Assessment[]> {
  if (!(await isRemoteEnabled())) return [];
  const res = await fetch(`${API_BASE}${PATHS.publicAssessments}`);
  if (!res.ok) throw new Error(`public assessments fetch failed: ${res.status}`);
  const rows = (await res.json()) as Array<{
    id: string;
    createdAt: number;
    source: 'self' | 'observer';
    subjectId?: string;
    locale: 'en' | 'zh';
    questionnaireVersion: string;
    coords: { x: number; y: number; z: number };
    confidence: number;
  }>;
  return rows.map((r) => ({
    id: r.id,
    createdAt: r.createdAt,
    source: r.source,
    subjectId: r.subjectId,
    locale: r.locale,
    questionnaireVersion: r.questionnaireVersion,
    answers: {},
    coords: r.coords,
    confidence: r.confidence,
  }));
}

/**
 * Read every subject row the server knows about. Used by the assessment
 * combobox so a user on a fresh device can still see (and link to) subjects
 * that other browsers already created, instead of blindly making duplicates.
 * Returns [] if the remote is unreachable.
 */
export async function fetchAllSubjects(): Promise<Subject[]> {
  if (!(await isRemoteEnabled())) return [];
  const res = await fetch(`${API_BASE}${PATHS.subjects}`);
  if (!res.ok) throw new Error(`subjects fetch failed: ${res.status}`);
  const rows = (await res.json()) as Array<{
    id: string;
    canonicalName: string;
    aliases: string[];
    tags: string[];
    createdAt: number;
  }>;
  return rows.map((r) => ({
    id: r.id,
    canonicalName: r.canonicalName,
    aliases: r.aliases,
    tags: r.tags,
    createdAt: r.createdAt,
    updatedAt: r.createdAt,
  }));
}

export const remoteRepo = new RemoteRepository();
