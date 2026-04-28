import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';

export function Home() {
  const { t } = useTranslation();
  return (
    <AppShell>
      <section className="mx-auto max-w-3xl px-4 py-24 md:py-32">
        <p className="mb-4 text-xs uppercase tracking-[0.2em] text-muted-foreground">
          {t('app.tagline')}
        </p>
        <h1 className="text-balance text-4xl font-medium leading-[1.1] tracking-tight md:text-6xl">
          {t('home.heroTitle')}
        </h1>
        <p className="mt-6 max-w-xl text-pretty text-muted-foreground md:text-lg">
          {t('home.heroSubtitle')}
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link
            to="/assessment"
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm text-background transition-opacity hover:opacity-90"
          >
            {t('home.startCta')}
            <ArrowRight size={16} />
          </Link>
        </div>

        <dl className="mt-16 grid gap-4 sm:grid-cols-3">
          {(['competence', 'compliance', 'authenticity'] as const).map((k) => (
            <div key={k} className="rounded-2xl border p-4">
              <dt className="text-sm font-medium">{t(`home.axis.${k}.label`)}</dt>
              <dd className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>− {t(`home.axis.${k}.negative`)}</span>
                <span className="mx-2 h-px flex-1 bg-border" />
                <span>{t(`home.axis.${k}.positive`)} +</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </AppShell>
  );
}
