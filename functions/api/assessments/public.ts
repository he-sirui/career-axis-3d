import { type Env, json, preflight } from '../_lib';

export const onRequestOptions: PagesFunction = () => preflight();

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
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
      coords: safeJsonObject(row.coords, { x: 0, y: 0, z: 0 }),
      confidence: row.confidence,
    })),
  );
};

function safeJsonObject<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
