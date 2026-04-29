import Dexie, { type EntityTable } from 'dexie';
import { scoreCandidate } from '@/lib/fuzzy';
import { uuid } from '@/lib/uuid';
import type { Assessment, SettingEntry, Source, Subject, SyncJob } from './schema';

export class CareerAxisDB extends Dexie {
  subjects!: EntityTable<Subject, 'id'>;
  assessments!: EntityTable<Assessment, 'id'>;
  settings!: EntityTable<SettingEntry, 'key'>;
  syncQueue!: EntityTable<SyncJob, 'id'>;

  constructor() {
    super('career-axis');
    this.version(1).stores({
      subjects: 'id, canonicalName, createdAt, updatedAt',
      assessments: 'id, subjectId, source, createdAt, [subjectId+source]',
      settings: 'key',
      syncQueue: 'id, kind, createdAt',
    });
  }
}

export const db = new CareerAxisDB();

export interface CandidateSubject {
  subject: Subject;
  score: number;
  reason: string;
  counts: { self: number; observer: number };
}

export class LocalRepository {
  async searchSubjects(query: string, limit = 5): Promise<CandidateSubject[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const all = await db.subjects.toArray();
    const scored: CandidateSubject[] = [];
    for (const s of all) {
      const match = scoreCandidate(trimmed, [s.canonicalName, ...s.aliases]);
      if (!match) continue;
      const counts = await this.countsBySubject(s.id);
      scored.push({ subject: s, score: match.score, reason: match.reason, counts });
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  async countsBySubject(subjectId: string): Promise<{ self: number; observer: number }> {
    const [self, observer] = await Promise.all([
      db.assessments.where('[subjectId+source]').equals([subjectId, 'self']).count(),
      db.assessments.where('[subjectId+source]').equals([subjectId, 'observer']).count(),
    ]);
    return { self, observer };
  }

  async getSubject(id: string): Promise<Subject | undefined> {
    return db.subjects.get(id);
  }

  async listSubjects(): Promise<Subject[]> {
    return db.subjects.orderBy('updatedAt').reverse().toArray();
  }

  async createSubject(
    canonicalName: string,
    initialAliases: string[] = [],
    tags: string[] = [],
  ): Promise<Subject> {
    const now = Date.now();
    const subject: Subject = {
      id: uuid(),
      canonicalName: canonicalName.trim(),
      aliases: dedupeAliases(initialAliases, canonicalName),
      tags: [...new Set(tags)],
      createdAt: now,
      updatedAt: now,
    };
    await db.subjects.add(subject);
    return subject;
  }

  async addAlias(subjectId: string, alias: string): Promise<void> {
    const subject = await db.subjects.get(subjectId);
    if (!subject) return;
    const trimmed = alias.trim();
    if (!trimmed) return;
    if (subject.canonicalName === trimmed) return;
    if (subject.aliases.includes(trimmed)) return;
    await db.subjects.update(subjectId, {
      aliases: [...subject.aliases, trimmed],
      updatedAt: Date.now(),
    });
  }

  async mergeSubjects(keepId: string, dropIds: string[]): Promise<void> {
    const keep = await db.subjects.get(keepId);
    if (!keep) throw new Error(`Subject ${keepId} not found`);
    const targets = (await db.subjects.bulkGet(dropIds)).filter(
      (s): s is Subject => s !== undefined,
    );
    const mergedAliases = new Set(keep.aliases);
    for (const t of targets) {
      if (t.canonicalName !== keep.canonicalName) mergedAliases.add(t.canonicalName);
      for (const a of t.aliases) mergedAliases.add(a);
    }
    await db.transaction('rw', db.subjects, db.assessments, async () => {
      await db.subjects.update(keepId, {
        aliases: [...mergedAliases],
        updatedAt: Date.now(),
      });
      for (const t of targets) {
        await db.assessments.where('subjectId').equals(t.id).modify({ subjectId: keepId });
      }
      await db.subjects.bulkDelete(dropIds);
    });
  }

  async deleteSubject(id: string): Promise<void> {
    await db.transaction('rw', db.subjects, db.assessments, async () => {
      await db.assessments.where('subjectId').equals(id).delete();
      await db.subjects.delete(id);
    });
  }

  async saveAssessment(a: Assessment): Promise<void> {
    await db.assessments.put(a);
    if (a.subjectId) {
      await db.subjects.update(a.subjectId, { updatedAt: Date.now() });
    }
  }

  /**
   * Rewrite every assessment that references `fromSubjectId` to reference
   * `toSubjectId`. Returns the ids of the reassigned rows so the caller can
   * re-push them if needed. Used when the server's name-dedup folds a loser
   * subject into a winner after the client already POSTed assessments.
   */
  async reassignAssessmentsSubject(
    fromSubjectId: string,
    toSubjectId: string,
  ): Promise<string[]> {
    const victims = await db.assessments.where('subjectId').equals(fromSubjectId).toArray();
    const ids: string[] = [];
    for (const v of victims) {
      await db.assessments.update(v.id, { subjectId: toSubjectId });
      ids.push(v.id);
    }
    return ids;
  }

  /**
   * Upsert a subject row locally, preserving its `id`. Used to mirror
   * remote-only subjects into IndexedDB when the user picks them in the
   * combobox, so subsequent local-only reads still see them.
   */
  async upsertSubjectMirror(s: Subject): Promise<void> {
    const existing = await db.subjects.get(s.id);
    if (existing) {
      await db.subjects.update(s.id, {
        canonicalName: s.canonicalName,
        aliases: s.aliases,
        tags: s.tags,
        updatedAt: Date.now(),
      });
      return;
    }
    await db.subjects.add({ ...s, updatedAt: Date.now() });
  }

  async getAssessment(id: string): Promise<Assessment | undefined> {
    return db.assessments.get(id);
  }

  async listBySubject(subjectId: string, source?: Source): Promise<Assessment[]> {
    const q = source
      ? db.assessments.where('[subjectId+source]').equals([subjectId, source])
      : db.assessments.where('subjectId').equals(subjectId);
    const list = await q.toArray();
    return list.sort((a, b) => a.createdAt - b.createdAt);
  }

  async listAll(): Promise<Assessment[]> {
    return db.assessments.orderBy('createdAt').reverse().toArray();
  }

  async listPublicCloud(): Promise<Assessment[]> {
    return db.assessments.orderBy('createdAt').reverse().toArray();
  }

  async deleteAssessment(id: string): Promise<void> {
    await db.assessments.delete(id);
  }

  async getSetting<T>(key: string): Promise<T | undefined> {
    const entry = await db.settings.get(key);
    return entry?.value as T | undefined;
  }

  async setSetting<T>(key: string, value: T): Promise<void> {
    await db.settings.put({ key, value });
  }

  async exportJson(): Promise<string> {
    const [subjects, assessments, settings] = await Promise.all([
      db.subjects.toArray(),
      db.assessments.toArray(),
      db.settings.toArray(),
    ]);
    return JSON.stringify(
      {
        version: 1,
        exportedAt: Date.now(),
        subjects,
        assessments,
        settings,
      },
      null,
      2,
    );
  }

  async importJson(raw: string): Promise<{ subjects: number; assessments: number }> {
    const parsed = JSON.parse(raw) as {
      version?: number;
      subjects?: Subject[];
      assessments?: Assessment[];
      settings?: SettingEntry[];
    };
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid JSON payload');
    }
    const subjects = parsed.subjects ?? [];
    const assessments = parsed.assessments ?? [];
    const settings = parsed.settings ?? [];

    await db.transaction('rw', db.subjects, db.assessments, db.settings, async () => {
      if (subjects.length > 0) await db.subjects.bulkPut(subjects);
      if (assessments.length > 0) await db.assessments.bulkPut(assessments);
      if (settings.length > 0) await db.settings.bulkPut(settings);
    });

    return { subjects: subjects.length, assessments: assessments.length };
  }

  async clearAll(): Promise<void> {
    await db.transaction('rw', db.subjects, db.assessments, db.settings, db.syncQueue, async () => {
      await db.subjects.clear();
      await db.assessments.clear();
      await db.settings.clear();
      await db.syncQueue.clear();
    });
  }
}

function dedupeAliases(aliases: string[], canonicalName: string): string[] {
  const result = new Set<string>();
  for (const a of aliases) {
    const trimmed = a.trim();
    if (trimmed && trimmed !== canonicalName.trim()) result.add(trimmed);
  }
  return [...result];
}

export const localRepo = new LocalRepository();
