/**
 * Career Axis 3D backend Worker.
 *
 * Serves `/api/*` routes. All other paths are handled by the static assets
 * binding (configured in wrangler.jsonc) with SPA fallback to index.html.
 * When `run_worker_first: ["/api/*"]` is set in wrangler.jsonc, requests to
 * /api/* always hit this Worker first.
 */

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ADMIN_TOKEN?: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Access-Control-Max-Age': '86400',
} as const;

function json(data: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
      ...(init.headers ?? {}),
    },
  });
}

function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

function error(status: number, message: string): Response {
  return json({ error: message }, { status });
}

function requireAdmin(env: Env, request: Request): Response | null {
  if (!env.ADMIN_TOKEN) return error(503, 'Admin token not configured');
  const header = request.headers.get('Authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token || token !== env.ADMIN_TOKEN) return error(401, 'Unauthorized');
  return null;
}

function isUuid(s: unknown): s is string {
  return (
    typeof s === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
  );
}

function inRange(n: unknown, lo: number, hi: number): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi;
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

// ─────────────────────────────── Subjects ────────────────────────────────

interface SubjectPayload {
  id: string;
  canonicalName: string;
  aliases?: string[];
  tags?: string[];
  createdAt: number;
}

function normalizeNameServer(s: string): string {
  return s
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[\s._\-,'"]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Mirror of the client-side placeholder list. Must stay in sync with
 * `src/lib/fuzzy.ts`. When the typed name is clearly a placeholder ("test",
 * "asdf", "123"…) the server refuses to auto-merge so two different users
 * typing junk don't get conflated into one person.
 */
const PLACEHOLDER_WORDS_SERVER: ReadonlySet<string> = new Set([
  'test',
  'testing',
  'tester',
  'demo',
  'sample',
  'example',
  'foo',
  'bar',
  'baz',
  'foobar',
  'asdf',
  'asdfg',
  'asdfgh',
  'qwer',
  'qwerty',
  'zxcv',
  'zxcvb',
  'abc',
  'abcd',
  'abcde',
  'xyz',
  'xxx',
  'xxxx',
  'aaa',
  'aaaa',
  'bbb',
  '123',
  '1234',
  '12345',
  '111',
  '000',
  'hello',
  'hi',
  'user',
  'anonymous',
  'anon',
  'noname',
  'none',
  'null',
  'undefined',
  'n/a',
  'na',
  'nobody',
  'someone',
]);

function isPlaceholderNameServer(raw: string): boolean {
  const n = normalizeNameServer(raw);
  if (!n) return true;
  if (PLACEHOLDER_WORDS_SERVER.has(n)) return true;
  if (/^\d+$/.test(n)) return true;
  if (/^(.)\1+$/.test(n.replace(/\s+/g, ''))) return true;
  const parts = n.split(' ').filter(Boolean);
  if (parts.length > 0 && parts.every((p) => PLACEHOLDER_WORDS_SERVER.has(p))) return true;
  return false;
}

async function postSubject(request: Request, env: Env): Promise<Response> {
  let body: SubjectPayload;
  try {
    body = (await request.json()) as SubjectPayload;
  } catch {
    return error(400, 'Invalid JSON');
  }
  if (!isUuid(body.id)) return error(400, 'Invalid id');
  if (
    typeof body.canonicalName !== 'string' ||
    body.canonicalName.length === 0 ||
    body.canonicalName.length > 200
  ) {
    return error(400, 'Invalid canonicalName');
  }
  const aliases = Array.isArray(body.aliases)
    ? body.aliases.filter((a): a is string => typeof a === 'string').slice(0, 20)
    : [];
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((t): t is string => typeof t === 'string').slice(0, 20)
    : [];
  const createdAt = Number.isFinite(body.createdAt) ? body.createdAt : Date.now();

  // Server-side dedup: if a subject with the same normalized canonical_name
  // (or whose aliases include this normalized key) already exists under a
  // different id, reuse that id. This catches the last-mile race: two tabs
  // both saw a clean slate, both called createSubject concurrently, both
  // reached here. Whichever lost the race folds into the winner.
  //
  // EXCEPT placeholder names — two users typing "test" independently is
  // almost certainly two different people, so we keep their rows separate.
  const key = normalizeNameServer(body.canonicalName);
  if (key && !isPlaceholderNameServer(body.canonicalName)) {
    const { results } = await env.DB.prepare(
      'SELECT id, canonical_name, aliases FROM subjects',
    ).all<{ id: string; canonical_name: string; aliases: string }>();
    for (const row of results) {
      const names = [row.canonical_name, ...safeParseArray(row.aliases)];
      if (names.some((n) => normalizeNameServer(n) === key)) {
        if (row.id !== body.id) {
          // Point the caller at the existing row. The client will mirror it
          // locally and attach its assessment to this id instead.
          const existingAliases = safeParseArray(row.aliases);
          if (
            row.canonical_name.trim() !== body.canonicalName.trim() &&
            !existingAliases.includes(body.canonicalName.trim())
          ) {
            existingAliases.push(body.canonicalName.trim());
            await env.DB.prepare('UPDATE subjects SET aliases = ? WHERE id = ?')
              .bind(JSON.stringify(existingAliases), row.id)
              .run();
          }
          return json({ ok: true, mergedInto: row.id });
        }
        break;
      }
    }
  }

  await env.DB.prepare(
    `INSERT INTO subjects (id, canonical_name, aliases, tags, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       canonical_name = excluded.canonical_name,
       aliases = excluded.aliases,
       tags = excluded.tags`,
  )
    .bind(body.id, body.canonicalName, JSON.stringify(aliases), JSON.stringify(tags), createdAt)
    .run();

  return json({ ok: true });
}

async function getSubjects(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    'SELECT id, canonical_name, aliases, tags, created_at FROM subjects ORDER BY created_at DESC LIMIT 500',
  ).all<{
    id: string;
    canonical_name: string;
    aliases: string;
    tags: string;
    created_at: number;
  }>();
  return json(
    results.map((row) => ({
      id: row.id,
      canonicalName: row.canonical_name,
      aliases: safeParseArray(row.aliases),
      tags: safeParseArray(row.tags),
      createdAt: row.created_at,
    })),
  );
}

// ─────────────────────────────── Assessments ─────────────────────────────

interface AssessmentPayload {
  id: string;
  createdAt: number;
  source: 'self' | 'observer';
  subjectId?: string;
  observerNote?: string;
  locale: 'en' | 'zh';
  questionnaireVersion: string;
  answers: Record<string, number | string>;
  coords: { x: number; y: number; z: number };
  confidence: number;
}

async function postAssessment(request: Request, env: Env): Promise<Response> {
  let body: AssessmentPayload;
  try {
    body = (await request.json()) as AssessmentPayload;
  } catch {
    return error(400, 'Invalid JSON');
  }

  if (!isUuid(body.id)) return error(400, 'Invalid id');
  if (body.source !== 'self' && body.source !== 'observer') return error(400, 'Invalid source');
  if (body.locale !== 'en' && body.locale !== 'zh') return error(400, 'Invalid locale');
  if (typeof body.questionnaireVersion !== 'string' || body.questionnaireVersion.length > 40) {
    return error(400, 'Invalid questionnaireVersion');
  }
  if (
    !body.coords ||
    !inRange(body.coords.x, -1, 1) ||
    !inRange(body.coords.y, -1, 1) ||
    !inRange(body.coords.z, -1, 1)
  ) {
    return error(400, 'Invalid coords');
  }
  if (!inRange(body.confidence, 0, 1)) return error(400, 'Invalid confidence');
  if (body.subjectId !== undefined && !isUuid(body.subjectId))
    return error(400, 'Invalid subjectId');
  if (
    body.observerNote !== undefined &&
    (typeof body.observerNote !== 'string' || body.observerNote.length > 4000)
  ) {
    return error(400, 'Invalid observerNote');
  }
  if (!body.answers || typeof body.answers !== 'object') return error(400, 'Invalid answers');

  const createdAt = Number.isFinite(body.createdAt) ? body.createdAt : Date.now();

  await env.DB.prepare(
    `INSERT INTO assessments
       (id, created_at, source, subject_id, observer_note, locale, questionnaire_version, answers, coords, confidence)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       coords = excluded.coords,
       confidence = excluded.confidence,
       answers = excluded.answers,
       observer_note = excluded.observer_note`,
  )
    .bind(
      body.id,
      createdAt,
      body.source,
      body.subjectId ?? null,
      body.observerNote ?? null,
      body.locale,
      body.questionnaireVersion,
      JSON.stringify(body.answers),
      JSON.stringify(body.coords),
      body.confidence,
    )
    .run();

  return json({ ok: true });
}

async function getAssessmentsPublic(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT id, created_at, source, subject_id, locale, questionnaire_version, coords, confidence
     FROM assessments
     ORDER BY created_at DESC
     LIMIT 1000`,
  ).all<{
    id: string;
    created_at: number;
    source: 'self' | 'observer';
    subject_id: string | null;
    locale: 'en' | 'zh';
    questionnaire_version: string;
    coords: string;
    confidence: number;
  }>();
  return json(
    results.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      source: row.source,
      subjectId: row.subject_id ?? undefined,
      locale: row.locale,
      questionnaireVersion: row.questionnaire_version,
      coords: safeJson(row.coords, { x: 0, y: 0, z: 0 }),
      confidence: row.confidence,
    })),
  );
}

async function getSubjectsAdmin(request: Request, env: Env): Promise<Response> {
  const denial = requireAdmin(env, request);
  if (denial) return denial;
  return getSubjects(env);
}

async function deleteAssessment(request: Request, env: Env, id: string): Promise<Response> {
  const denial = requireAdmin(env, request);
  if (denial) return denial;
  if (!isUuid(id)) return error(400, 'Invalid id');
  await env.DB.prepare('DELETE FROM assessments WHERE id = ?').bind(id).run();
  return json({ ok: true });
}

async function deleteSubject(request: Request, env: Env, id: string): Promise<Response> {
  const denial = requireAdmin(env, request);
  if (denial) return denial;
  if (!isUuid(id)) return error(400, 'Invalid id');
  // Cascade: delete all assessments first, then the subject itself.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM assessments WHERE subject_id = ?').bind(id),
    env.DB.prepare('DELETE FROM subjects WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
}

async function mergeSubjectsAdmin(request: Request, env: Env): Promise<Response> {
  const denial = requireAdmin(env, request);
  if (denial) return denial;
  let body: { keepId: string; dropIds: string[] };
  try {
    body = (await request.json()) as { keepId: string; dropIds: string[] };
  } catch {
    return error(400, 'Invalid JSON');
  }
  if (!isUuid(body.keepId)) return error(400, 'Invalid keepId');
  if (!Array.isArray(body.dropIds) || body.dropIds.length === 0) {
    return error(400, 'Invalid dropIds');
  }
  for (const id of body.dropIds) if (!isUuid(id)) return error(400, 'Invalid dropId');

  const keep = await env.DB.prepare('SELECT id, canonical_name, aliases FROM subjects WHERE id = ?')
    .bind(body.keepId)
    .first<{ id: string; canonical_name: string; aliases: string }>();
  if (!keep) return error(404, 'keepId not found');

  const drops = await env.DB.prepare(
    `SELECT id, canonical_name, aliases FROM subjects WHERE id IN (${body.dropIds
      .map(() => '?')
      .join(',')})`,
  )
    .bind(...body.dropIds)
    .all<{ id: string; canonical_name: string; aliases: string }>();

  const mergedAliases = new Set(safeParseArray(keep.aliases));
  for (const d of drops.results) {
    if (d.canonical_name !== keep.canonical_name) mergedAliases.add(d.canonical_name);
    for (const a of safeParseArray(d.aliases)) mergedAliases.add(a);
  }

  const stmts = [
    env.DB.prepare('UPDATE subjects SET aliases = ? WHERE id = ?').bind(
      JSON.stringify([...mergedAliases]),
      body.keepId,
    ),
  ];
  for (const dropId of body.dropIds) {
    stmts.push(
      env.DB.prepare('UPDATE assessments SET subject_id = ? WHERE subject_id = ?').bind(
        body.keepId,
        dropId,
      ),
    );
  }
  stmts.push(
    env.DB.prepare(
      `DELETE FROM subjects WHERE id IN (${body.dropIds.map(() => '?').join(',')})`,
    ).bind(...body.dropIds),
  );
  await env.DB.batch(stmts);
  return json({ ok: true, mergedAliases: [...mergedAliases] });
}

async function verifyAdmin(request: Request, env: Env): Promise<Response> {
  const denial = requireAdmin(env, request);
  if (denial) return denial;
  return json({ ok: true });
}

async function getAssessmentsAdmin(request: Request, env: Env): Promise<Response> {
  const denial = requireAdmin(env, request);
  if (denial) return denial;

  const { results } = await env.DB.prepare(
    `SELECT id, created_at, source, subject_id, observer_note, locale, questionnaire_version,
            answers, coords, confidence
     FROM assessments
     ORDER BY created_at DESC`,
  ).all<{
    id: string;
    created_at: number;
    source: 'self' | 'observer';
    subject_id: string | null;
    observer_note: string | null;
    locale: 'en' | 'zh';
    questionnaire_version: string;
    answers: string;
    coords: string;
    confidence: number;
  }>();

  return json(
    results.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      source: row.source,
      subjectId: row.subject_id ?? undefined,
      observerNote: row.observer_note ?? undefined,
      locale: row.locale,
      questionnaireVersion: row.questionnaire_version,
      answers: safeJson(row.answers, {}),
      coords: safeJson(row.coords, { x: 0, y: 0, z: 0 }),
      confidence: row.confidence,
    })),
  );
}

// ─────────────────────────────── Router ──────────────────────────────────

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    if (pathname.startsWith('/api/')) {
      if (method === 'OPTIONS') return preflight();

      if (pathname === '/api/auth/verify') {
        if (method === 'POST' || method === 'GET') return verifyAdmin(request, env);
        return error(405, 'Method not allowed');
      }

      if (pathname === '/api/subjects') {
        if (method === 'POST') return postSubject(request, env);
        if (method === 'GET') return getSubjects(env);
        return error(405, 'Method not allowed');
      }
      if (pathname === '/api/subjects/admin') {
        if (method === 'GET') return getSubjectsAdmin(request, env);
        return error(405, 'Method not allowed');
      }
      if (pathname === '/api/subjects/merge') {
        if (method === 'POST') return mergeSubjectsAdmin(request, env);
        return error(405, 'Method not allowed');
      }
      const subjectMatch = pathname.match(/^\/api\/subjects\/([^/]+)$/);
      if (subjectMatch) {
        const id = subjectMatch[1]!;
        // Reserve literal "admin" and "merge" names handled above.
        if (id !== 'admin' && id !== 'merge' && method === 'DELETE') {
          return deleteSubject(request, env, id);
        }
      }

      if (pathname === '/api/assessments') {
        if (method === 'POST') return postAssessment(request, env);
        return error(405, 'Method not allowed');
      }
      if (pathname === '/api/assessments/public') {
        if (method === 'GET') return getAssessmentsPublic(env);
        return error(405, 'Method not allowed');
      }
      if (pathname === '/api/assessments/admin') {
        if (method === 'GET') return getAssessmentsAdmin(request, env);
        return error(405, 'Method not allowed');
      }
      const assessmentMatch = pathname.match(/^\/api\/assessments\/([^/]+)$/);
      if (assessmentMatch) {
        const id = assessmentMatch[1]!;
        if (id !== 'public' && id !== 'admin' && method === 'DELETE') {
          return deleteAssessment(request, env, id);
        }
      }

      return error(404, 'Not found');
    }

    // Static assets fallback (handled by the ASSETS binding). Reaching this
    // line means run_worker_first matched /api/* but didn't route — defensive
    // fallback only.
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
