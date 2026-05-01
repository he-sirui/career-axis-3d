import { ArrowLeft, Download, Share2 } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { QuadrantCard } from '@/components/result/QuadrantCard';
import { ScoreCard } from '@/components/result/ScoreCard';
import { Button } from '@/components/ui/Button';
import { useAssessment } from '@/hooks/useAssessment';

const ResultScene = lazy(() =>
  import('@/components/scene/ResultScene').then((m) => ({ default: m.ResultScene })),
);

export function Result() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const { loading, assessment, subject } = useAssessment(id);
  const isZh = i18n.resolvedLanguage === 'zh';
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async () => {
    if (!assessment) return;
    setExporting(true);
    setExportError(null);
    try {
      // Lazy-load: qrcode + the renderer are 30+KB and only needed when
      // the user actually clicks Export.
      const { renderShareCard, shareOrDownload } = await import('@/lib/shareCard');
      const locale = isZh ? 'zh' : 'en';
      // Share the site root rather than the result URL — the QR is a CTA
      // for new visitors, not a deep-link to someone else's result.
      const origin = window.location.origin;
      const blob = await renderShareCard({
        coords: assessment.coords,
        confidence: assessment.confidence,
        source: assessment.source,
        subjectName: subject?.canonicalName ?? null,
        createdAt: assessment.createdAt,
        locale,
        qrUrl: origin,
        siteLabel: origin.replace(/^https?:\/\//, ''),
      });
      const filename = `career-axis-${assessment.id.slice(0, 8)}.png`;
      const title = isZh ? '我的职场坐标' : 'My career axis result';
      await shareOrDownload(blob, filename, title);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <AppShell>
      <section className="mx-auto max-w-5xl px-4 py-6 md:py-16">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : !assessment ? (
          <div className="space-y-4">
            <h2 className="text-2xl font-medium tracking-tight">
              {isZh ? '未找到该测评' : 'Assessment not found'}
            </h2>
            <Button asChild variant="secondary">
              <Link to="/">
                <ArrowLeft size={14} />
                {isZh ? '返回首页' : 'Back home'}
              </Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-6 md:space-y-10">
            <header className="space-y-2 md:space-y-3">
              <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground md:text-xs">
                {assessment.source === 'self'
                  ? isZh
                    ? '自测结果'
                    : 'Self assessment'
                  : isZh
                    ? '代评结果'
                    : 'Observer assessment'}
              </p>
              <h1 className="text-balance text-2xl font-medium tracking-tight md:text-4xl">
                {subject?.canonicalName ?? (isZh ? '匿名结果' : 'Anonymous result')}
              </h1>
              <p className="text-[11px] text-muted-foreground md:text-xs">
                {new Date(assessment.createdAt).toLocaleString()}
              </p>
            </header>

            <QuadrantCard coords={assessment.coords} />

            <ScoreCard coords={assessment.coords} confidence={assessment.confidence} />

            <Suspense
              fallback={
                <div className="flex h-[360px] items-center justify-center rounded-2xl border text-sm text-muted-foreground md:h-[520px]">
                  {isZh ? '加载 3D 场景…' : 'Loading 3D scene…'}
                </div>
              }
            >
              <ResultScene current={assessment} />
            </Suspense>

            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={handleExport} disabled={exporting}>
                {typeof navigator !== 'undefined' &&
                'canShare' in navigator &&
                /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? (
                  <Share2 size={14} />
                ) : (
                  <Download size={14} />
                )}
                {exporting
                  ? isZh
                    ? '生成中…'
                    : 'Generating…'
                  : isZh
                    ? '导出分享图'
                    : 'Export share image'}
              </Button>
              <Button asChild variant="secondary">
                <Link to="/">{t('common.back')}</Link>
              </Button>
              {exportError && <span className="text-xs text-red-500">{exportError}</span>}
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
