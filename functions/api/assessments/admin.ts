import { type Env, json, preflight, requireAdmin } from '../_lib';

export const onRequestOptions: PagesFunction = () => preflight();

export const onRequestGet: PagesFunction<Env> = async ({ env, request }) => {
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
};

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
