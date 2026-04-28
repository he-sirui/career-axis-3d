import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PeerComparison } from '@/components/result/PeerComparison';
import { repository } from '@/db/repository';
import type { Assessment } from '@/db/schema';
import { summarizeAll } from '@/scoring/aggregate';
import type { ScenePoint } from './DataPoints';
import { Scene } from './Scene';

interface Props {
  current: Assessment;
}

/**
 * Result-page right pane: interactive 3D scene on the left, peer comparison
 * bars on the right. The scene shows every other (subjectId, source) summary
 * as a small point and the current user's result as the focal glowing point
 * with dashed projections onto each coordinate plane.
 */
export function ResultScene({ current }: Props) {
  useTranslation();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    repository.listAll().then((list) => {
      if (!cancelled) setAssessments(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const points = useMemo<ScenePoint[]>(() => {
    const others = assessments.filter((a) => a.id !== current.id);
    const summaries = summarizeAll(others);
    const result: ScenePoint[] = summaries.map((s) => ({
      id: `${s.subjectId}:${s.source}`,
      source: s.source,
      coords: s.coords,
      label: `${s.count}× · ${s.source}`,
    }));
    for (const a of others) {
      if (!a.subjectId) {
        result.push({ id: a.id, source: a.source, coords: a.coords, label: a.source });
      }
    }
    return result;
  }, [assessments, current.id]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border bg-background lg:aspect-auto lg:h-[520px]">
        <Scene
          points={points}
          highlightedId={hoveredId ?? undefined}
          resultCoords={current.coords}
          resultSource={current.source}
          onHover={setHoveredId}
        />
        <Legend />
      </div>
      <PeerComparison current={current} />
    </div>
  );
}

function Legend() {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  return (
    <div className="absolute bottom-3 right-3 flex items-center gap-3 rounded-full border bg-background/80 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur">
      <span className="flex items-center gap-1">
        <span className="inline-block size-2 rounded-full bg-foreground" />
        {isZh ? '自测' : 'self'}
      </span>
      <span className="flex items-center gap-1">
        <span className="inline-block size-2 rounded-full border border-foreground" />
        {isZh ? '代评' : 'observer'}
      </span>
    </div>
  );
}
