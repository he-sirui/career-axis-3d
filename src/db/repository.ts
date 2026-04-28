import { uuid } from '@/lib/uuid';
import { type CandidateSubject, db, localRepo } from './local';
import { hasRemote, remoteRepo } from './remote';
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
  searchSubjects(query: string, limit?: number) {
    return localRepo.searchSubjects(query, limit);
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
