import { isPlaceholderName, normalizeName, scoreCandidate } from '@/lib/fuzzy';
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
    // Don't offer existing "test" / "asdf" rows as candidates — those are
    // probably *other people* who also typed junk. Let the user create a
    // fresh row. This keeps the combobox from auto-suggesting a merge that
    // createSubject would refuse anyway.
    if (isPlaceholderName(trimmed)) return [];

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

  /**
   * Dedup happens here, not only in the combobox. Some users type a name but
   * never pick a dropdown candidate (or just hit Next before the suggestions
   * render) — without this, we'd happily blow a second "Yingxu" row into D1.
   * Path:
   *   1. Check local IndexedDB for any subject whose canonicalName or aliases
   *      normalize to the same key. If found, reuse it (promoting the typed
   *      variant to an alias).
   *   2. If still nothing, fetch all remote subjects and try the same match.
   *      On hit, mirror remote → local and reuse the remote id.
   *   3. Only if both misses do we actually create a fresh subject.
   */
  async createSubject(canonicalName: string, aliases?: string[], tags?: string[]) {
    const trimmed = canonicalName.trim();
    const key = normalizeName(trimmed);

    // Placeholder names ("test", "asdf", "123", "xxxx"…) likely belong to
    // different people who both typed junk. Merging them would conflate
    // strangers, which is far worse than having two tidy-up rows to merge
    // in /admin. So: for placeholders, always create a fresh subject.
    if (key && !isPlaceholderName(trimmed)) {
      const localAll = await localRepo.listSubjects();
      const localHit = localAll.find(
        (s) =>
          normalizeName(s.canonicalName) === key ||
          s.aliases.some((a) => normalizeName(a) === key),
      );
      if (localHit) {
        if (
          trimmed !== localHit.canonicalName &&
          !localHit.aliases.some((a) => a === trimmed)
        ) {
          await this.addAlias(localHit.id, trimmed);
          return (await localRepo.getSubject(localHit.id)) ?? localHit;
        }
        return localHit;
      }

      if (await hasRemote()) {
        try {
          const remoteAll = await fetchAllSubjects();
          const remoteHit = remoteAll.find(
            (s) =>
              normalizeName(s.canonicalName) === key ||
              s.aliases.some((a) => normalizeName(a) === key),
          );
          if (remoteHit) {
            await localRepo.upsertSubjectMirror(remoteHit);
            if (
              trimmed !== remoteHit.canonicalName &&
              !remoteHit.aliases.some((a) => a === trimmed)
            ) {
              await this.addAlias(remoteHit.id, trimmed);
              return (await localRepo.getSubject(remoteHit.id)) ?? remoteHit;
            }
            return remoteHit;
          }
        } catch {
          /* remote hiccup — fall through to fresh create */
        }
      }
    }

    const s = await localRepo.createSubject(trimmed, aliases, tags);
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

  /**
   * Push a local subject row to the server. Handles the concurrent-race case
   * where the server dedup catches a duplicate that slipped past client-side
   * checks: the server responds with `mergedInto: <winnerId>`, and we rewrite
   * any local assessments whose subjectId points at the (losing) local row,
   * then delete the loser and mirror the winner locally.
   */
  private async pushSubject(s: Subject) {
    if (!(await hasRemote())) return;
    try {
      const { mergedInto } = await remoteRepo.upsertSubject(s);
      if (mergedInto && mergedInto !== s.id) {
        const winner = (await fetchAllSubjects().catch(() => [])).find(
          (x) => x.id === mergedInto,
        );
        if (winner) await localRepo.upsertSubjectMirror(winner);
        const reassigned = await localRepo.reassignAssessmentsSubject(s.id, mergedInto);
        // Push the rewritten assessments back to the server so the remote
        // rows pick up the winning subjectId too (the initial POSTs may
        // already have landed pointing at the loser).
        for (const id of reassigned) {
          const a = await localRepo.getAssessment(id);
          if (a) await this.pushAssessment(a);
        }
        await localRepo.deleteSubject(s.id);
      }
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
