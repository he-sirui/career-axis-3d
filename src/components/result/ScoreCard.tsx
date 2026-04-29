import { useTranslation } from 'react-i18next';
import type { Coords } from '@/db/schema';
import { cn } from '@/lib/utils';

type AxisKey = 'competence' | 'compliance' | 'authenticity';

const AXIS_KEYS: { axis: 'x' | 'y' | 'z'; key: AxisKey }[] = [
  { axis: 'x', key: 'competence' },
  { axis: 'y', key: 'compliance' },
  { axis: 'z', key: 'authenticity' },
];

interface Props {
  coords: Coords;
  confidence: number;
}

export function ScoreCard({ coords, confidence }: Props) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3 md:space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground md:text-sm">
          {t('app.title')}
        </h2>
        <span className="text-[11px] text-muted-foreground md:text-xs">
          confidence · {(confidence * 100).toFixed(0)}%
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-3 sm:gap-3">
        {AXIS_KEYS.map(({ axis, key }) => (
          <AxisRow key={axis} keyId={key} value={coords[axis]} />
        ))}
      </div>
    </div>
  );
}

function AxisRow({ keyId, value }: { keyId: AxisKey; value: number }) {
  const { t } = useTranslation();
  const label = t(`home.axis.${keyId}.label`);
  const positive = t(`home.axis.${keyId}.positive`);
  const negative = t(`home.axis.${keyId}.negative`);
  const normalized = Math.max(-1, Math.min(1, value));
  const percent = ((normalized + 1) / 2) * 100;

  return (
    <div className="space-y-1.5 rounded-2xl border p-3.5 md:space-y-2 md:p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span
          className={cn(
            'font-mono text-sm tabular-nums',
            normalized >= 0 ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {normalized >= 0 ? '+' : ''}
          {normalized.toFixed(2)}
        </span>
      </div>
      <div className="relative h-1.5 rounded-full bg-muted">
        <div className="absolute left-1/2 top-0 h-full w-px bg-border" aria-hidden />
        <div
          className="absolute top-0 h-full rounded-full bg-foreground"
          style={{
            left: `${Math.min(50, percent)}%`,
            width: `${Math.abs(percent - 50)}%`,
          }}
        />
      </div>
      <div className="flex justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>{negative}</span>
        <span>{positive}</span>
      </div>
    </div>
  );
}
