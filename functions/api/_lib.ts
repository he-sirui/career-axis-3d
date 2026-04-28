export interface Env {
  DB: D1Database;
  ADMIN_TOKEN?: string;
}

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Access-Control-Max-Age': '86400',
} as const;

export function json(data: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
      ...(init.headers ?? {}),
    },
  });
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function error(status: number, message: string): Response {
  return json({ error: message }, { status });
}

export function requireAdmin(env: Env, request: Request): Response | null {
  if (!env.ADMIN_TOKEN) return error(503, 'Admin token not configured');
  const header = request.headers.get('Authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token || token !== env.ADMIN_TOKEN) return error(401, 'Unauthorized');
  return null;
}
