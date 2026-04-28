import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { type Locale, supportedLocales } from '@/i18n';
import { cn } from '@/lib/utils';

export function LangSwitcher() {
  const { i18n } = useTranslation();
  const current = (i18n.resolvedLanguage ?? 'en') as Locale;

  return (
    <fieldset className="inline-flex items-center gap-1 rounded-full border px-1 py-0.5 text-xs">
      <legend className="sr-only">Language</legend>
      <Languages size={14} className="ml-1 text-muted-foreground" aria-hidden />
      {supportedLocales.map((loc) => (
        <button
          key={loc}
          type="button"
          onClick={() => i18n.changeLanguage(loc)}
          className={cn(
            'rounded-full px-2 py-0.5 transition-colors',
            current === loc
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {loc === 'en' ? 'EN' : '中'}
        </button>
      ))}
    </fieldset>
  );
}
