import { normalizeName, scoreCandidate } from '@/lib/fuzzy';
import { uuid } from '@/lib/uuid';
import { type CandidateSubject, db, localRepo } from './local';
import { fetchAllSubjects, hasRemote, remoteRepo } from './remote';
import type { Assessment, Source, Subject, SyncJob } from './schema';

export interface AssessmentRepository {
  // Subjects
  searchSubjects(query: string, limit?: number): Promise<CandidateSubject[]>;
  getSubject(id: string): Promise<Subject | undefined>;
  listSubjects(): Promise<Subject[]>;
  createSubject(canonicalName: string, aliases?: string[], tags?: string[]): Promise<Subject>;
  addAlias(subjectId: string, alias: string): Promise<void>;
  mergeSubjects(keepId: string, dropIds: string[]): Promise<void>;
  deleteSubject(id: string): Promise<void>;

  // Assessments
  saveAssessment(a: Assessment): Promise<void>;
  getAssessment(id: string): Promise<Assessment | undefined>;
  listBySubject(subjectId: string, source?: Source): Promise<Assessment[]>;
  listAll(): Promise<Assessment[]>;
  listPublicCloud(): Promise<Assessment[]>;
  deleteAssessment(id: string): Promise<void>;

  // Remote sync
  syncPending(): Promise<{ sent: number; pending: number }>;
  pendingSyncCount(): Promise<number>;
  isRemoteAvailable(): Promise<boolean>;

  // Portability
  exportJson(): Promise<string>;
  importJson(raw: string): Promise<{ subjects: number; assessments: number }>;
  clearAll(): Promise<void>;
}

/**
 * Hybrid repo: local-first, with a remote sync hook pointing at the
 * Cloudflare Pages Functions in `functions/api/*`. When the remote is not
 * reachable (e.g. `vite dev` without VITE_API_BASE_URL) writes stay local and
 * are queued for later.
 */
class HybridRepository implements AssessmentRepository {
  /**
   * Merge local + remote candidates so a fresh browser still sees subjects
   * created on other devices. Without this, users on a clean IndexedDB would
   * fail to find existing Subjects and create remote duplicates.
   *
   * Merge rules:
   *   - dedup by `id` (local wins — it may have the freshest aliases)
   *   - after id-dedup, dedup by normalized canonicalName too, so that
   *     historical remote duplicates collapse into one row in the dropdown
   *   - assessment counts come from local only (the remote has a public
   *     projection that hides subject_id, so we can't count reliably)
   */
  async searchSubjects(query: string, limit = 5): Promise<CandidateSubject[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const local = await localRepo.searchSubjects(query, 50);
    const localById = new Map(local.map((c) => [c.subject.id, c]));

    let remoteCandidates: CandidateSubject[] = [];
    if (await hasRemote()) {
      try {
        const remoteAll = await fetchAllSubjects();
        for (const s of remoteAll) {
          if (localById.has(s.id)) continue;
          const match = scoreCandidate(trimmed, [s.canonicalName, ...s.aliases]);
          if (!match) continue;
          remoteCandidates.push({
            subject: s,
            score: match.score,
            reason: match.reason,
            counts: { self: 0, observer: 0 },
          });
        }
      } catch {
        /* remote hiccup — local-only is fine */
      }
    }

    const merged = [...local, ...remoteCandidates];
    // Collapse name-duplicates (keep highest score — local wins on ties
    // because it's iterated first).
    const byName = new Map<string, CandidateSubject>();
    for (const c of merged) {
      const key = normalizeName(c.subject.canonicalName);
      const prev = byName.get(key);
      if (!prev || c.score > prev.score) byName.set(key, c);
    }
    return [...byName.values()].sort((a, b) => b.score - a.score).slice(0, limit);
  }
  getSubject(id: string) {
    return localRepo.getSubject(id);
  }
  listSubjects() {
    return localRepo.listSubjects();
  }

  async createSubject(canonicalName: string, aliases?: string[], tags?: string[]) {
    const s = await localRepo.createSubject(canonicalName, aliases, tags);
    await this.pushSubject(s);
    return s;
  }

  async addAlias(subjectId: string, alias: string) {
    await localRepo.addAlias(subjectId, alias);
    const updated = await localRepo.getSubject(subjectId);
    if (updated) await this.pushSubject(updated);
  }

  mergeSubjects(keepId: string, dropIds: string[]) {
    return localRepo.mergeSubjects(keepId, dropIds);
  }
  deleteSubject(id: string) {
    return localRepo.deleteSubject(id);
  }

  async saveAssessment(a: Assessment) {
    // If the assessment links a subject we haven't seen locally (e.g. picked
    // from the remote-aware combobox on a fresh browser), pull it into local
    // first so Admin views and peer-comparison counts stay consistent.
    if (a.subjectId && !(await localRepo.getSubject(a.subjectId))) {
      try {
        const all = await fetchAllSubjects();
        const remote = all.find((s) => s.id === a.subjectId);
        if (remote) await localRepo.upsertSubjectMirror(remote);
      } catch {
        /* remote hiccup — proceed; the subjects.update no-op is harmless */
      }
    }
    await localRepo.saveAssessment(a);
    await this.pushAssessment(a);
  }
  getAssessment(id: string) {
    return localRepo.getAssessment(id);
  }
  listBySubject(subjectId: string, source?: Source) {
    return localRepo.listBySubject(subjectId, source);
  }
  listAll() {
    return localRepo.listAll();
  }
  listPublicCloud() {
    return localRepo.listPublicCloud();
  }
  deleteAssessment(id: string) {
    return localRepo.deleteAssessment(id);
  }

  async syncPending(): Promise<{ sent: number; pending: number }> {
    if (!(await hasRemote())) return { sent: 0, pending: 0 };
    const jobs = await db.syncQueue.toArray();
    let sent = 0;
    for (const job of jobs) {
      try {
        if (job.kind === 'subject') {
          const s = await localRepo.getSubject(job.entityId);
          if (s) await remoteRepo.upsertSubject(s);
        } else {
          const a = await localRepo.getAssessment(job.entityId);
          if (a) await remoteRepo.upsertAssessment(a);
        }
        await db.syncQueue.delete(job.id);
        sent++;
      } catch (err) {
        await db.syncQueue.update(job.id, {
          lastAttemptAt: Date.now(),
          attempts: job.attempts + 1,
          lastError: err instanceof Error ? err.message : String(err),
        });
      }
    }
    const pending = await db.syncQueue.count();
    return { sent, pending };
  }

  pendingSyncCount() {
    return db.syncQueue.count();
  }

  isRemoteAvailable() {
    return hasRemote();
  }

  exportJson() {
    return localRepo.exportJson();
  }
  importJson(raw: string) {
    return localRepo.importJson(raw);
  }
  clearAll() {
    return localRepo.clearAll();
  }

  private async pushSubject(s: Subject) {
    if (!(await hasRemote())) return;
    try {
      await remoteRepo.upsertSubject(s);
    } catch {
      await enqueueJob('subject', s.id);
    }
  }

  private async pushAssessment(a: Assessment) {
    if (!(await hasRemote())) return;
    try {
      await remoteRepo.upsertAssessment(a);
    } catch {
      await enqueueJob('assessment', a.id);
    }
  }
}

async function enqueueJob(kind: SyncJob['kind'], entityId: string) {
  const job: SyncJob = {
    id: uuid(),
    kind,
    entityId,
    createdAt: Date.now(),
    attempts: 0,
  };
  await db.syncQueue.put(job);
}

export const repository: AssessmentRepository = new HybridRepository();

// Kick off a background retry once on boot. If the remote probe says "not
// reachable" we simply no-op; pending jobs stay in IndexedDB until next time.
if (typeof window !== 'undefined') {
  repository.syncPending().catch(() => {
    /* swallow */
  });
}
