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

async function postJson(path: string, payload: unknown): Promise<void> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${path} → ${res.status} ${text}`);
  }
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
  async upsertSubject(s: Subject): Promise<void> {
    if (!(await isRemoteEnabled())) throw new Error('Remote API not reachable');
    await postJson(PATHS.subjects, {
      id: s.id,
      canonicalName: s.canonicalName,
      aliases: s.aliases,
      tags: s.tags,
      createdAt: s.createdAt,
    });
  }

  async upsertAssessment(a: Assessment): Promise<void> {
    if (!(await isRemoteEnabled())) throw new Error('Remote API not reachable');
    await postJson(PATHS.assessments, a);
  }
}

export const remoteRepo = new RemoteRepository();
