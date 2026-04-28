import { useTranslation } from 'react-i18next';
import type { ScenePoint } from './DataPoints';

type Plane = 'xy' | 'yz' | 'xz';

interface Props {
  points: ScenePoint[];
  highlightedId?: string;
  resultPoint?: ScenePoint;
  onHover?: (id: string | null) => void;
}

const PLANE_DEF: Record<Plane, { axes: [keyof Coord, keyof Coord]; titleKey: Plane }> = {
  xy: { axes: ['x', 'y'], titleKey: 'xy' },
  xz: { axes: ['x', 'z'], titleKey: 'xz' },
  yz: { axes: ['y', 'z'], titleKey: 'yz' },
};
type Coord = { x: number; y: number; z: number };

export function MiniProjections({ points, highlightedId, resultPoint, onHover }: Props) {
  const all = resultPoint ? [...points, resultPoint] : points;
  return (
    <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
      {(Object.keys(PLANE_DEF) as Plane[]).map((plane) => (
        <Projection
          key={plane}
          plane={plane}
          points={all}
          highlightedId={highlightedId}
          resultPoint={resultPoint}
          onHover={onHover}
        />
      ))}
    </div>
  );
}

function Projection({
  plane,
  points,
  highlightedId,
  resultPoint,
  onHover,
}: {
  plane: Plane;
  points: ScenePoint[];
  highlightedId?: string;
  resultPoint?: ScenePoint;
  onHover?: (id: string | null) => void;
}) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const [aAxis, bAxis] = PLANE_DEF[plane].axes;
  const size = 180;
  const margin = 12;
  const inner = size - margin * 2;
  const half = inner / 2;

  const projectX = (v: number) => margin + half + v * half;
  const projectY = (v: number) => margin + half - v * half;

  return (
    <figure className="rounded-2xl border bg-background p-2">
      <figcaption className="flex items-center justify-between px-1 pb-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        <span>{planeLabel(plane, isZh)}</span>
        <span>
          {aAxis.toUpperCase()}×{bAxis.toUpperCase()}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width="100%"
        className="block"
        role="img"
        aria-label={`${aAxis.toUpperCase()} × ${bAxis.toUpperCase()} projection`}
      >
        <title>{`${aAxis.toUpperCase()} × ${bAxis.toUpperCase()} projection`}</title>
        <line
          x1={margin}
          y1={margin + half}
          x2={size - margin}
          y2={margin + half}
          stroke="currentColor"
          opacity={0.25}
        />
        <line
          x1={margin + half}
          y1={margin}
          x2={margin + half}
          y2={size - margin}
          stroke="currentColor"
          opacity={0.25}
        />
        {points.map((p) => {
          const cx = projectX(p.coords[aAxis]);
          const cy = projectY(p.coords[bAxis]);
          const isHighlighted = p.id === highlightedId || (resultPoint && p.id === resultPoint.id);
          const isResult = resultPoint && p.id === resultPoint.id;
          const common = {
            cx,
            cy,
            role: 'button',
            tabIndex: 0,
            'aria-label': p.label ?? p.id,
            onMouseEnter: () => onHover?.(p.id),
            onMouseLeave: () => onHover?.(null),
          } as const;
          if (p.source === 'self') {
            return (
              <circle
                key={`${plane}-${p.id}`}
                {...common}
                r={isResult ? 5 : isHighlighted ? 4 : 2.5}
                fill="currentColor"
                fillOpacity={isResult ? 1 : isHighlighted ? 0.9 : 0.45}
              />
            );
          }
          return (
            <circle
              key={`${plane}-${p.id}`}
              {...common}
              r={isResult ? 5 : isHighlighted ? 4 : 3}
              fill="none"
              stroke="currentColor"
              strokeWidth={isResult ? 2 : 1.25}
              strokeOpacity={isResult ? 1 : isHighlighted ? 0.9 : 0.5}
            />
          );
        })}
      </svg>
    </figure>
  );
}

function planeLabel(plane: Plane, isZh: boolean): string {
  if (isZh) {
    return plane === 'xy' ? '俯视 (XY)' : plane === 'xz' ? '正视 (XZ)' : '侧视 (YZ)';
  }
  return plane === 'xy' ? 'Top (XY)' : plane === 'xz' ? 'Front (XZ)' : 'Side (YZ)';
}
