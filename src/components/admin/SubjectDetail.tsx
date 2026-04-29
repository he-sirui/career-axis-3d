import { Trash2, X } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { octantById } from '@/content/octants';
import type { Assessment, Subject } from '@/db/schema';
import { quadrantId, summarizeGroup } from '@/scoring/aggregate';

interface Props {
  subject: Subject;
  assessments: Assessment[];
  onClose: () => void;
  onDeleteAssessment: (id: string) => void;
  onDeleteSubject: () => void;
  /**
   * When true, the "delete subject" button deletes only this one measurement
   * and is relabelled accordingly (anonymous rows have no subjects row to
   * cascade on).
   */
  isAnonymous?: boolean;
}

export function SubjectDetail({
  subject,
  assessments,
  onClose,
  onDeleteAssessment,
  onDeleteSubject,
  isAnonymous,
}: Props) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';

  const { self, observer } = useMemo(() => {
    const self = assessments.filter((a) => a.source === 'self');
    const observer = assessments.filter((a) => a.source === 'observer');
    return { self, observer };
  }, [assessments]);

  const selfSummary = useMemo(() => summarizeGroup(self), [self]);
  const obsSummary = useMemo(() => summarizeGroup(observer), [observer]);

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between">
        <div>
          <h3 className="text-xl font-medium tracking-tight">{subject.canonicalName}</h3>
          {subject.aliases.length > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              {isZh ? '又名：' : 'aka '}
              {subject.aliases.join(', ')}
            </p>
          )}
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
          <X size={14} />
        </Button>
      </header>

      {!isAnonymous && (
        <div className="grid grid-cols-2 gap-3">
          <SummaryBlock label={isZh ? '自测汇总' : 'Self summary'} summary={selfSummary} />
          <SummaryBlock label={isZh ? '代评汇总' : 'Observer summary'} summary={obsSummary} />
        </div>
      )}

      <section className="space-y-2">
        <h4 className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
          {isZh ? '历史测评' : 'Measurements'}
        </h4>
        <ul className="divide-y rounded-2xl border">
          {assessments.length === 0 && (
            <li className="px-4 py-3 text-sm text-muted-foreground">
              {isZh ? '没有记录' : 'No measurements'}
            </li>
          )}
          {assessments
            .slice()
            .sort((a, b) => b.createdAt - a.createdAt)
            .map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`size-2 shrink-0 rounded-full ${a.source === 'self' ? 'bg-foreground' : 'border border-foreground'}`}
                    />
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      {a.source}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(a.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                    x {a.coords.x.toFixed(2)} · y {a.coords.y.toFixed(2)} · z{' '}
                    {a.coords.z.toFixed(2)}
                  </div>
                  {a.observerNote && (
                    <p className="mt-1 rounded bg-muted px-2 py-1 text-xs text-muted-foreground">
                      {a.observerNote}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteAssessment(a.id)}
                  className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="Delete assessment"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
        </ul>
      </section>

      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={onDeleteSubject}>
          <Trash2 size={14} />
          {isAnonymous
            ? isZh
              ? '删除该匿名测评'
              : 'Delete this anonymous measurement'
            : isZh
              ? '删除该对象（含所有测评）'
              : 'Delete subject (and all measurements)'}
        </Button>
      </div>
    </div>
  );
}

function SummaryBlock({
  label,
  summary,
}: {
  label: string;
  summary: ReturnType<typeof summarizeGroup>;
}) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  if (!summary) {
    return (
      <div className="rounded-2xl border p-4 text-xs text-muted-foreground">
        {label}
        <p className="mt-1">{isZh ? '暂无' : 'none'}</p>
      </div>
    );
  }
  const octant = octantById.get(quadrantId(summary.coords));
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-medium">
        {octant ? (isZh ? octant.label_zh : octant.label_en) : '—'}
      </p>
      <dl className="mt-2 space-y-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
        <div className="flex justify-between">
          <dt>x</dt>
          <dd>{summary.coords.x.toFixed(2)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>y</dt>
          <dd>{summary.coords.y.toFixed(2)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>z</dt>
          <dd>{summary.coords.z.toFixed(2)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[10px] text-muted-foreground">
        {summary.count}× · {isZh ? '波动' : 'disp'} {summary.dispersion.toFixed(2)}
      </p>
    </div>
  );
}
