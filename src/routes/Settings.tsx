import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';

export function Settings() {
  const { t } = useTranslation();
  return (
    <AppShell>
      <section className="mx-auto max-w-xl px-4 py-24">
        <h2 className="text-2xl font-medium tracking-tight">{t('nav.settings')}</h2>
        <p className="mt-4 text-sm text-muted-foreground">
          Language and theme controls are available in the top bar.
        </p>
      </section>
    </AppShell>
  );
}
