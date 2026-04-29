import { useTranslation } from 'react-i18next';
import { octantById } from '@/content/octants';
import type { Coords } from '@/db/schema';
import { quadrantId } from '@/scoring/aggregate';

interface Props {
  coords: Coords;
}

const AXIS_KEYS = ['competence', 'compliance', 'authenticity'] as const;

export function QuadrantCard({ coords }: Props) {
  const { t, i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const id = quadrantId(coords);
  const octant = octantById.get(id);
  if (!octant) return null;

  const axisValues: [number, number, number] = [coords.x, coords.y, coords.z];

  return (
    <div className="overflow-hidden rounded-2xl border">
      <div className="grid gap-0 md:grid-cols-[minmax(0,280px)_1fr]">
        <div
          className="flex items-center justify-center p-4 md:p-8"
          style={{ backgroundColor: '#f4f1ea' }}
        >
          <img
            src={octant.image}
            alt={isZh ? octant.label_zh : octant.label_en}
            className="h-auto max-h-[280px] w-auto object-contain md:max-h-none md:w-full"
            loading="eager"
          />
        </div>
        <div className="flex flex-col justify-center gap-3 p-5 md:p-8">
          <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            {isZh ? '你的象限' : 'Your octant'}
          </p>
          <div>
            <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl md:text-4xl">
              {isZh ? octant.label_zh : octant.label_en}
            </h3>
            {isZh && (
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
                {octant.label_en}
              </p>
            )}
          </div>
          <p className="text-[13px] leading-relaxed text-muted-foreground md:text-sm">
            {isZh ? octant.description_zh : octant.description_en}
          </p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {AXIS_KEYS.map((axisKey, i) => {
              const value = axisValues[i]!;
              const side = value >= 0 ? 'positive' : 'negative';
              return (
                <li
                  key={axisKey}
                  className="rounded-full border bg-background px-2.5 py-0.5 text-[11px] font-medium md:px-3 md:py-1 md:text-xs"
                >
                  {t(`home.axis.${axisKey}.${side}`)}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
