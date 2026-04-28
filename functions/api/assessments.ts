import { type Env, error, json, preflight } from './_lib';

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

function isUuid(s: unknown): s is string {
  return (
    typeof s === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
  );
}

function inRange(n: unknown, lo: number, hi: number): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi;
}

export const onRequestOptions: PagesFunction = () => preflight();

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: AssessmentPayload;
  try {
    body = (await request.json()) as AssessmentPayload;
  } catch {
    return error(400, 'Invalid JSON');
  }

  if (!isUuid(body.id)) return error(400, 'Invalid id');
  if (body.source !== 'self' && body.source !== 'observer') return error(400, 'Invalid source');
  if (body.locale !== 'en' && body.locale !== 'zh') return error(400, 'Invalid locale');
  if (typeof body.questionnaireVersion !== 'string' || body.questionnaireVersion.length > 40)
    return error(400, 'Invalid questionnaireVersion');
  if (
    !body.coords ||
    !inRange(body.coords.x, -1, 1) ||
    !inRange(body.coords.y, -1, 1) ||
    !inRange(body.coords.z, -1, 1)
  )
    return error(400, 'Invalid coords');
  if (!inRange(body.confidence, 0, 1)) return error(400, 'Invalid confidence');
  if (body.subjectId !== undefined && !isUuid(body.subjectId))
    return error(400, 'Invalid subjectId');
  if (
    body.observerNote !== undefined &&
    (typeof body.observerNote !== 'string' || body.observerNote.length > 4000)
  )
    return error(400, 'Invalid observerNote');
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
};
