import { Trash2, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import type { Assessment, Subject } from '@/db/schema';
import { cn } from '@/lib/utils';

interface Row {
  subject: Subject;
  self: number;
  observer: number;
  latestAt: number;
}

interface Props {
  rows: Row[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  onSelectSingle: (id: string) => void;
  activeId?: string;
  onMerge: () => void;
}

export function SubjectList({
  rows,
  selectedIds,
  onToggle,
  onSelectSingle,
  activeId,
  onMerge,
}: Props) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <Users size={14} />
          {isZh ? '对象' : 'Subjects'} · {rows.length}
        </h3>
        {selectedIds.size >= 2 && (
          <Button size="sm" variant="secondary" onClick={onMerge}>
            {isZh ? `合并 ${selectedIds.size} 个` : `Merge ${selectedIds.size}`}
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-2xl border p-6 text-center text-sm text-muted-foreground">
          {isZh ? '暂无对象' : 'No subjects yet'}
        </p>
      ) : (
        <ul className="divide-y rounded-2xl border">
          {rows.map(({ subject, self, observer, latestAt }) => {
            const selected = selectedIds.has(subject.id);
            const active = subject.id === activeId;
            const isAnon = isAnonymousRowId(subject.id);
            const displayName = isAnon ? (isZh ? '匿名提交' : 'Anonymous') : subject.canonicalName;
            return (
              <li
                key={subject.id}
                className={cn('flex items-center gap-3 px-4 py-3 text-sm', active && 'bg-muted')}
              >
                {isAnon ? (
                  // Anonymous row can't be merged or selected — it's a bucket,
                  // not a real subject. Placeholder keeps the row aligned.
                  <span className="size-4" aria-hidden />
                ) : (
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => onToggle(subject.id)}
                    aria-label={`Select ${subject.canonicalName}`}
                    className="size-4 accent-foreground"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSelectSingle(subject.id)}
                  className="flex flex-1 items-center justify-between gap-3 text-left"
                >
                  <div className="min-w-0">
                    <div className={cn('font-medium', isAnon && 'text-muted-foreground italic')}>
                      {displayName}
                    </div>
                    {!isAnon && subject.aliases.length > 0 && (
                      <div className="truncate text-xs text-muted-foreground">
                        {subject.aliases.join(', ')}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {self}·{observer}
                    </span>
                    <span>{relativeTime(latestAt, isZh)}</span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Prefix used on synthetic "subject" rows that stand in for individual
 * anonymous assessments. We can't know whether two anonymous submissions
 * are the same person, so each assessment gets its own row instead of
 * being bucketed together.
 *
 * The full id format is `__anon__:<assessmentId>`. Admin.tsx looks for
 * this prefix and resolves back to the underlying assessment.
 */
export const ANONYMOUS_ROW_PREFIX = '__anon__:';

export function isAnonymousRowId(id: string): boolean {
  return id.startsWith(ANONYMOUS_ROW_PREFIX);
}

export function anonymousRowIdFor(assessmentId: string): string {
  return `${ANONYMOUS_ROW_PREFIX}${assessmentId}`;
}

export function assessmentIdFromAnonymousRow(rowId: string): string {
  return rowId.slice(ANONYMOUS_ROW_PREFIX.length);
}

export function computeRows(subjects: Subject[], assessments: Assessment[]): Row[] {
  const bySubject = new Map<string, { self: number; observer: number; latestAt: number }>();
  const anonRows: Row[] = [];
  for (const a of assessments) {
    if (!a.subjectId) {
      // Each anonymous assessment shows up as its own row. We deliberately
      // DO NOT aggregate — two anonymous submissions aren't necessarily the
      // same person, and treating them as one would fabricate a summary.
      anonRows.push({
        subject: {
          id: anonymousRowIdFor(a.id),
          canonicalName: '__anonymous__',
          aliases: [],
          tags: [],
          createdAt: a.createdAt,
          updatedAt: a.createdAt,
        },
        self: a.source === 'self' ? 1 : 0,
        observer: a.source === 'observer' ? 1 : 0,
        latestAt: a.createdAt,
      });
      continue;
    }
    const entry = bySubject.get(a.subjectId) ?? { self: 0, observer: 0, latestAt: 0 };
    if (a.source === 'self') entry.self++;
    else entry.observer++;
    entry.latestAt = Math.max(entry.latestAt, a.createdAt);
    bySubject.set(a.subjectId, entry);
  }
  const named: Row[] = subjects.map((s) => ({
    subject: s,
    ...(bySubject.get(s.id) ?? { self: 0, observer: 0, latestAt: s.createdAt }),
  }));
  return [...named, ...anonRows].sort((a, b) => b.latestAt - a.latestAt);
}

function relativeTime(ts: number, isZh: boolean): string {
  if (!ts) return '-';
  const diff = (Date.now() - ts) / 1000;
  if (diff < 60) return isZh ? '刚刚' : 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}${isZh ? '分钟前' : 'm ago'}`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}${isZh ? '小时前' : 'h ago'}`;
  return `${Math.floor(diff / 86400)}${isZh ? '天前' : 'd ago'}`;
}

export type { Row };

export { Trash2 };
