import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Assessment, Subject } from '@/db/schema';
import { useTheme } from '@/hooks/useTheme';
import { summarizeAll } from '@/scoring/aggregate';
import { Axes } from './Axes';
import { DataPoints, type ScenePoint } from './DataPoints';
import { OctantGrid } from './OctantGrid';
import { type Pair, PairLines } from './PairLines';

interface Props {
  subjects: Subject[];
  assessments: Assessment[];
  activeSubjectId?: string;
  onHoverSubject?: (id: string | null) => void;
}

type Mode = 'summary' | 'raw';

export function AdminScene({ subjects, assessments, activeSubjectId, onHoverSubject }: Props) {
  const { i18n } = useTranslation();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const isZh = i18n.resolvedLanguage === 'zh';
  const [mode, setMode] = useState<Mode>('summary');
  const [showLines, setShowLines] = useState(true);

  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const { points, pairs } = useMemo(() => {
    if (mode === 'summary') {
      const summaries = summarizeAll(assessments);
      const points: ScenePoint[] = summaries.map((s) => ({
        id: `${s.subjectId}:${s.source}`,
        source: s.source,
        coords: s.coords,
        label: `${subjectById.get(s.subjectId)?.canonicalName ?? '?'} · ${s.source}`,
      }));
      const bySubject = new Map<string, { self?: ScenePoint; observer?: ScenePoint }>();
      for (const p of points) {
        const sid = p.id.split(':')[0]!;
        const entry = bySubject.get(sid) ?? {};
        if (p.source === 'self') entry.self = p;
        else entry.observer = p;
        bySubject.set(sid, entry);
      }
      const pairs: Pair[] = [];
      for (const [sid, entry] of bySubject.entries()) {
        if (entry.self && entry.observer) {
          pairs.push({ id: sid, self: entry.self, observer: entry.observer });
        }
      }
      return { points, pairs };
    }
    // raw mode
    const points: ScenePoint[] = assessments
      .filter((a) => a.subjectId)
      .map((a) => ({
        id: a.id,
        source: a.source,
        coords: a.coords,
        label: `${subjectById.get(a.subjectId!)?.canonicalName ?? '?'} · ${new Date(a.createdAt).toLocaleDateString()}`,
      }));
    return { points, pairs: [] };
  }, [mode, assessments, subjectById]);

  const highlightedId = activeSubjectId ? `${activeSubjectId}:self` : undefined;

  const handleHover = (pointId: string | null) => {
    if (!pointId) {
      onHoverSubject?.(null);
      return;
    }
    if (mode === 'summary') {
      onHoverSubject?.(pointId.split(':')[0] ?? null);
    } else {
      const a = assessments.find((x) => x.id === pointId);
      onHoverSubject?.(a?.subjectId ?? null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex rounded-full border text-xs">
          <button
            type="button"
            onClick={() => setMode('summary')}
            className={`rounded-full px-3 py-1.5 transition-colors ${mode === 'summary' ? 'bg-foreground text-background' : 'text-muted-foreground'}`}
          >
            {isZh ? '汇总' : 'Summary'}
          </button>
          <button
            type="button"
            onClick={() => setMode('raw')}
            className={`rounded-full px-3 py-1.5 transition-colors ${mode === 'raw' ? 'bg-foreground text-background' : 'text-muted-foreground'}`}
          >
            {isZh ? '原始' : 'Raw'}
          </button>
        </div>
        {mode === 'summary' && pairs.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={showLines}
              onChange={(e) => setShowLines(e.target.checked)}
              className="size-3.5 accent-foreground"
            />
            {isZh ? '自-他连线' : 'Self-Other lines'}
          </label>
        )}
      </div>
      <div className="relative aspect-square overflow-hidden rounded-2xl border bg-background">
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [5, 4, 6], fov: 45 }}
          gl={{ antialias: true }}
          className="touch-none"
        >
          <ambientLight intensity={0.7} />
          <hemisphereLight
            intensity={0.4}
            color={isDark ? '#ffffff' : '#f4f4f4'}
            groundColor={isDark ? '#050505' : '#cccccc'}
          />
          <OctantGrid isDark={isDark} />
          <Axes isDark={isDark} />
          <DataPoints
            points={points}
            highlightedId={highlightedId}
            isDark={isDark}
            onHover={handleHover}
          />
          {mode === 'summary' && showLines && <PairLines pairs={pairs} isDark={isDark} />}
          <OrbitControls
            enableDamping
            dampingFactor={0.08}
            enablePan={false}
            minDistance={3}
            maxDistance={14}
          />
        </Canvas>
      </div>
      <p className="text-[11px] text-muted-foreground">
        {mode === 'summary'
          ? isZh
            ? `${pairs.length} 对自-他汇总。连线越长 → 自评与他评分歧越大，真伪度越可疑。`
            : `${pairs.length} self-other pair${pairs.length === 1 ? '' : 's'}. Longer line → larger disagreement → lower authenticity.`
          : isZh
            ? `${points.length} 条原始测评`
            : `${points.length} raw measurements`}
      </p>
    </div>
  );
}
