import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchPublicAssessments } from '@/db/remote';
import { repository } from '@/db/repository';
import type { Assessment, Axis, Coords, SubjectSummary } from '@/db/schema';
import { summarizeAll } from '@/scoring/aggregate';

const MIN_SAMPLE = 5;

interface Props {
  current: Assessment;
}

type AxisKey = 'competence' | 'compliance' | 'authenticity';

const AXIS_DEFS: { axis: Axis; key: AxisKey }[] = [
  { axis: 'x', key: 'competence' },
  { axis: 'y', key: 'compliance' },
  { axis: 'z', key: 'authenticity' },
];

/**
 * Right-hand panel on the result page. Replaces the old XY/XZ/YZ projection
 * grids with three axis bars showing, per axis, where the current user sits
 * relative to the peer distribution.
 *
 * The peer pool is built from `summarizeAll(assessments)` — one point per
 * (subjectId, source) — with the current subject/source excluded so users
 * always compare against others. Anonymous (subject-less) assessments count
 * 1-per-row since we cannot aggregate them.
 *
 * When the peer pool has fewer than MIN_SAMPLE entries for the current
 * source, we refuse to show mean/percentile and explicitly call the sample
 * insufficient.
 */
export function PeerComparison({ current }: Props) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const [assessments, setAssessments] = useState<Assessment[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = await repository.listAll();
      if (cancelled) return;
      setAssessments(local);
      try {
        const remote = await fetchPublicAssessments();
        if (cancelled) return;
        // Merge on id so we don't double-count rows that were submitted from
        // this browser and therefore exist both locally and remotely.
        const byId = new Map(local.map((a) => [a.id, a]));
        for (const r of remote) if (!byId.has(r.id)) byId.set(r.id, r);
        setAssessments([...byId.values()]);
      } catch {
        /* remote unavailable — local-only is fine */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const peerPool = useMemo<Coords[]>(() => {
    const summaries = summarizeAll(assessments);
    const filtered = summaries.filter(
      (s) => s.source === current.source && s.subjectId !== current.subjectId,
    );
    const anon: Coords[] = assessments
      .filter((a) => !a.subjectId && a.id !== current.id && a.source === current.source)
      .map((a) => a.coords);
    return [...filtered.map((s: SubjectSummary) => s.coords), ...anon];
  }, [assessments, current.source, current.subjectId, current.id]);

  const hasEnough = peerPool.length >= MIN_SAMPLE;

  return (
    <section className="space-y-3 rounded-2xl border p-4 md:space-y-4 md:p-5">
      <header className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium">{isZh ? '与参与者对比' : 'Compared to others'}</h3>
        <span className="text-[11px] text-muted-foreground">
          {current.source === 'self' ? (isZh ? '自测' : 'self') : isZh ? '代评' : 'observer'}
        </span>
      </header>
      {!hasEnough && (
        <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          {isZh
            ? '样本不足，暂不显示对比'
            : 'Not enough peers yet — comparison will appear once more people take the assessment'}
        </p>
      )}
      <div className="space-y-4 md:space-y-5">
        {AXIS_DEFS.map(({ axis, key }) => (
          <AxisBar
            key={axis}
            axisKey={key}
            axis={axis}
            value={current.coords[axis]}
            peers={peerPool.map((c) => c[axis])}
            hasEnough={hasEnough}
          />
        ))}
      </div>
    </section>
  );
}

function AxisBar({
  axisKey,
  axis,
  value,
  peers,
  hasEnough,
}: {
  axisKey: AxisKey;
  axis: Axis;
  value: number;
  peers: number[];
  hasEnough: boolean;
}) {
  const { t, i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const label = t(`home.axis.${axisKey}.label`);
  const negative = t(`home.axis.${axisKey}.negative`);
  const positive = t(`home.axis.${axisKey}.positive`);

  const normalized = Math.max(-1, Math.min(1, value));
  const userPercent = ((normalized + 1) / 2) * 100;

  const mean = hasEnough ? peers.reduce((a, b) => a + b, 0) / peers.length : 0;
  const meanPercent = ((Math.max(-1, Math.min(1, mean)) + 1) / 2) * 100;
  const percentile = hasEnough ? computePercentile(value, peers) : null;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {axis === 'x' ? 'X' : axis === 'y' ? 'Y' : 'Z'}
        </span>
      </div>
      <div className="relative h-6">
        {/* baseline */}
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
        {/* centre tick */}
        <div className="absolute left-1/2 top-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-border" />
        {/* mean marker */}
        {hasEnough && (
          <div
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${meanPercent}%` }}
            title={isZh ? '平均' : 'mean'}
          >
            <span className="block size-2.5 rotate-45 border border-foreground/60 bg-background" />
          </div>
        )}
        {/* user marker */}
        <div
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${userPercent}%` }}
        >
          <span className="block size-3 rounded-full bg-accent shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-accent)_25%,transparent)]" />
        </div>
      </div>
      <div className="flex justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>{negative}</span>
        <span>{positive}</span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block size-2 rounded-full bg-accent" />
          {isZh ? '你' : 'you'}
          <span className="font-mono tabular-nums">
            {normalized >= 0 ? '+' : ''}
            {normalized.toFixed(2)}
          </span>
        </span>
        {hasEnough && (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-2 rotate-45 border border-foreground/60 bg-background" />
              {isZh ? '平均' : 'mean'}
              <span className="font-mono tabular-nums">
                {mean >= 0 ? '+' : ''}
                {mean.toFixed(2)}
              </span>
            </span>
            <span>
              {isZh ? '百分位' : 'pct'}{' '}
              <span className="font-mono tabular-nums">{percentile}%</span>
            </span>
          </>
        )}
      </div>
    </div>
  );
}

function computePercentile(value: number, peers: number[]): number {
  if (peers.length === 0) return 50;
  let below = 0;
  for (const p of peers) if (p < value) below++;
  return Math.round((below / peers.length) * 100);
}
