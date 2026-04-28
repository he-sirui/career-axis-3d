import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { LangSwitcher } from './LangSwitcher';
import { ThemeToggle } from './ThemeToggle';

export function TopBar({ badge }: { badge?: string }) {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2 font-medium tracking-tight">
          <span className="inline-block size-2 rounded-full bg-accent" aria-hidden />
          {t('app.title')}
          {badge && (
            <span className="ml-2 rounded-full border px-2 py-0.5 text-[10px] font-normal uppercase text-muted-foreground">
              {badge}
            </span>
          )}
        </Link>
        <div className="flex items-center gap-2">
          <LangSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
