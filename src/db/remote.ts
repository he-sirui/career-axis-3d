import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Assessment, Subject } from './schema';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let _client: SupabaseClient | null = null;
function client(): SupabaseClient {
  if (!supabaseEnabled) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    );
  }
  if (!_client) {
    _client = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: { persistSession: false },
    });
  }
  return _client;
}

/**
 * The remote schema mirrors `db/schema.ts` but uses snake_case column names.
 * See README for the SQL schema + RLS policies.
 */
interface SubjectRow {
  id: string;
  canonical_name: string;
  aliases: string[] | null;
  tags: string[] | null;
  created_at: string;
}

interface AssessmentRow {
  id: string;
  created_at: string;
  source: 'self' | 'observer';
  subject_id: string | null;
  observer_note: string | null;
  locale: 'en' | 'zh';
  questionnaire_version: string;
  answers: Record<string, number | string>;
  coords: { x: number; y: number; z: number };
  confidence: number;
}

function subjectToRow(s: Subject): Omit<SubjectRow, 'created_at'> & { created_at: string } {
  return {
    id: s.id,
    canonical_name: s.canonicalName,
    aliases: s.aliases,
    tags: s.tags,
    created_at: new Date(s.createdAt).toISOString(),
  };
}

function assessmentToRow(a: Assessment): AssessmentRow {
  return {
    id: a.id,
    created_at: new Date(a.createdAt).toISOString(),
    source: a.source,
    subject_id: a.subjectId ?? null,
    observer_note: a.observerNote ?? null,
    locale: a.locale,
    questionnaire_version: a.questionnaireVersion,
    answers: a.answers,
    coords: a.coords,
    confidence: a.confidence,
  };
}

export class RemoteRepository {
  async upsertSubject(s: Subject): Promise<void> {
    const { error } = await client().from('subjects').upsert(subjectToRow(s));
    if (error) throw error;
  }

  async upsertAssessment(a: Assessment): Promise<void> {
    const { error } = await client().from('assessments').upsert(assessmentToRow(a));
    if (error) throw error;
  }
}

export const remoteRepo: RemoteRepository | null = supabaseEnabled ? new RemoteRepository() : null;
