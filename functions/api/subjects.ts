import { type Env, error, json, preflight } from './_lib';

interface SubjectPayload {
  id: string;
  canonicalName: string;
  aliases?: string[];
  tags?: string[];
  createdAt: number;
}

function isUuid(s: unknown): s is string {
  return (
    typeof s === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
  );
}

export const onRequestOptions: PagesFunction = () => preflight();

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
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
    ? body.aliases.filter((a) => typeof a === 'string').slice(0, 20)
    : [];
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((t) => typeof t === 'string').slice(0, 20)
    : [];
  const createdAt = Number.isFinite(body.createdAt) ? body.createdAt : Date.now();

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
};

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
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
};

function safeParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
