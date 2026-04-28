import { useTranslation } from 'react-i18next';
import { octantById } from '@/content/octants';
import type { Coords } from '@/db/schema';
import { quadrantId } from '@/scoring/aggregate';

interface Props {
  coords: Coords;
}

export function QuadrantCard({ coords }: Props) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const octant = octantById.get(quadrantId(coords));
  if (!octant) return null;
  return (
    <div className="rounded-2xl border p-5">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
        {isZh ? '象限' : 'Octant'}
      </p>
      <h3 className="mt-2 text-2xl font-medium tracking-tight">
        {isZh ? octant.label_zh : octant.label_en}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {isZh ? octant.description_zh : octant.description_en}
      </p>
    </div>
  );
}
