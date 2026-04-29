import { LogOut } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminGate } from '@/components/admin/AdminGate';
import { DataActions } from '@/components/admin/DataActions';
import { SubjectDetail } from '@/components/admin/SubjectDetail';
import {
  assessmentIdFromAnonymousRow,
  computeRows,
  isAnonymousRowId,
  SubjectList,
} from '@/components/admin/SubjectList';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { clearToken } from '@/db/adminAuth';
import {
  adminDeleteAssessment,
  adminDeleteSubject,
  adminMergeSubjects,
  fetchAdminAssessments,
  fetchAdminSubjects,
} from '@/db/remote';
import type { Assessment, Subject } from '@/db/schema';

const AdminScene = lazy(() =>
  import('@/components/scene/AdminScene').then((m) => ({ default: m.AdminScene })),
);

export function Admin() {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const [unlocked, setUnlocked] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hoveredSubjectId, setHoveredSubjectId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [subjectList, assessList] = await Promise.all([
        fetchAdminSubjects(),
        fetchAdminAssessments(),
      ]);
      setSubjects(subjectList);
      setAssessments(assessList);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (unlocked) refresh();
  }, [unlocked, refresh]);

  if (!unlocked) {
    return (
      <AppShell badge="Admin">
        <AdminGate onUnlock={() => setUnlocked(true)} />
      </AppShell>
    );
  }

  const rows = computeRows(subjects, assessments);
  // Each anonymous assessment is a row of its own — resolve the active id
  // back to that single assessment, and build a synthetic Subject so the
  // detail pane renders the same shape as a real subject.
  const isAnonActive = activeId != null && isAnonymousRowId(activeId);
  const activeAnonAssessment = isAnonActive
    ? assessments.find((a) => a.id === assessmentIdFromAnonymousRow(activeId))
    : undefined;
  const activeSubject = isAnonActive
    ? activeAnonAssessment
      ? ({
          id: activeId,
          canonicalName: isZh ? '匿名提交' : 'Anonymous',
          aliases: [],
          tags: [],
          createdAt: activeAnonAssessment.createdAt,
          updatedAt: activeAnonAssessment.createdAt,
        } as Subject)
      : null
    : (subjects.find((s) => s.id === activeId) ?? null);
  const activeAssessments = isAnonActive
    ? activeAnonAssessment
      ? [activeAnonAssessment]
      : []
    : activeSubject
      ? assessments.filter((a) => a.subjectId === activeSubject.id)
      : [];

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleMerge = async () => {
    if (selectedIds.size < 2) return;
    const ids = [...selectedIds];
    const keepId = ids[0]!;
    const dropIds = ids.slice(1);
    const keep = subjects.find((s) => s.id === keepId);
    if (!confirm(`Merge into "${keep?.canonicalName}"? This is not reversible.`)) return;
    await adminMergeSubjects(keepId, dropIds);
    setSelectedIds(new Set());
    setActiveId(keepId);
    refresh();
  };

  const handleDeleteAssessment = async (id: string) => {
    await adminDeleteAssessment(id);
    refresh();
  };

  const handleDeleteSubject = async () => {
    if (!activeSubject) return;
    if (isAnonActive) {
      // An anonymous row stands in for a single assessment — just delete
      // that one, there's no subjects row to cascade on.
      if (!activeAnonAssessment) return;
      if (!confirm('Delete this anonymous assessment? This cannot be undone.')) return;
      await adminDeleteAssessment(activeAnonAssessment.id);
      setActiveId(null);
      refresh();
      return;
    }
    if (
      !confirm(
        `Delete "${activeSubject.canonicalName}" and all ${activeAssessments.length} assessments?`,
      )
    )
      return;
    await adminDeleteSubject(activeSubject.id);
    setActiveId(null);
    refresh();
  };

  return (
    <AppShell badge="Admin">
      <section className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
              {isZh ? '全量数据库' : 'Admin view'}
            </p>
            <h2 className="mt-2 text-3xl font-medium tracking-tight">
              {isZh ? '管理面板' : 'Dashboard'}
            </h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              clearToken();
              setUnlocked(false);
            }}
          >
            <LogOut size={14} />
            {isZh ? '退出' : 'Sign out'}
          </Button>
        </header>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
            <span>
              {subjects.length} {isZh ? '对象' : 'subjects'}
            </span>
            <span>
              {assessments.length} {isZh ? '测评' : 'assessments'}
            </span>
            {loading && <span>{isZh ? '加载中…' : 'Loading…'}</span>}
            {loadError && <span className="text-red-500">{loadError}</span>}
          </div>
          <DataActions onRefresh={refresh} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,360px)]">
          <SubjectList
            rows={rows}
            selectedIds={selectedIds}
            onToggle={toggleId}
            onSelectSingle={setActiveId}
            activeId={(hoveredSubjectId || activeId) ?? undefined}
            onMerge={handleMerge}
          />
          <div className="rounded-2xl border bg-background p-5">
            {activeSubject ? (
              <SubjectDetail
                subject={activeSubject}
                assessments={activeAssessments}
                onClose={() => setActiveId(null)}
                onDeleteAssessment={handleDeleteAssessment}
                onDeleteSubject={handleDeleteSubject}
                isAnonymous={isAnonActive}
              />
            ) : (
              <p className="py-16 text-center text-sm text-muted-foreground">
                {isZh ? '左侧选择一个对象查看详情' : 'Select a subject on the left to see details'}
              </p>
            )}
          </div>
          <Suspense
            fallback={
              <div className="flex aspect-square items-center justify-center rounded-2xl border text-xs text-muted-foreground">
                {isZh ? '加载 3D…' : 'Loading 3D…'}
              </div>
            }
          >
            <AdminScene
              subjects={subjects}
              assessments={assessments}
              activeSubjectId={(hoveredSubjectId || activeId) ?? undefined}
              onHoverSubject={setHoveredSubjectId}
            />
          </Suspense>
        </div>
      </section>
    </AppShell>
  );
}
