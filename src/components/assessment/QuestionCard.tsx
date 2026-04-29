import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { OptionContent, OptionValue, Question, VariantContent } from '@/content/types';
import type { Source } from '@/db/schema';
import { cn } from '@/lib/utils';

interface Props {
  question: Question;
  source: Source;
  value: OptionValue | undefined;
  onChange: (value: OptionValue) => void;
}

export function QuestionCard({ question, source, value, onChange }: Props) {
  const { i18n } = useTranslation();
  const variant = question.variants[source];
  const text = i18n.resolvedLanguage === 'zh' ? variant.text_zh : variant.text_en;

  return (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="space-y-6 md:space-y-8"
    >
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground md:text-xs">
          {typeLabel(variant, i18n.resolvedLanguage)}
        </p>
        <h2 className="mt-2 text-lg font-medium leading-snug md:mt-3 md:text-2xl">{text}</h2>
      </div>
      <OptionList variant={variant} value={value} onChange={onChange} />
    </motion.div>
  );
}

function typeLabel(variant: VariantContent, locale?: string): string {
  const isZh = locale === 'zh';
  switch (variant.type) {
    case 'likert':
      return isZh ? '自评' : 'Likert';
    case 'scenario':
      return isZh ? '情境' : 'Scenario';
    case 'paired':
      return isZh ? '二择一' : 'Paired';
    case 'behavior':
      return isZh ? '行为频率' : 'Behavior';
    case 'probe':
      return isZh ? '自评' : 'Reflection';
  }
}

function OptionList({
  variant,
  value,
  onChange,
}: {
  variant: VariantContent;
  value: OptionValue | undefined;
  onChange: (v: OptionValue) => void;
}) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const isLikert = variant.type === 'likert' || variant.type === 'probe';
  const isBehavior = variant.type === 'behavior';

  if (isLikert || isBehavior) {
    return (
      <div className="grid grid-cols-1 gap-2 sm:grid-flow-col sm:auto-cols-fr">
        {variant.options.map((opt) => {
          const label = isZh ? opt.label_zh : opt.label_en;
          return (
            <OptionButton
              key={String(opt.value)}
              opt={opt}
              selected={opt.value === value}
              onClick={() => onChange(opt.value)}
              compact
              label={label}
            />
          );
        })}
      </div>
    );
  }

  // scenario + paired → full-width stacked options
  return (
    <div className="flex flex-col gap-2">
      {variant.options.map((opt) => {
        const label = isZh ? opt.label_zh : opt.label_en;
        return (
          <OptionButton
            key={String(opt.value)}
            opt={opt}
            selected={opt.value === value}
            onClick={() => onChange(opt.value)}
            label={label}
          />
        );
      })}
    </div>
  );
}

function OptionButton({
  selected,
  onClick,
  label,
  compact,
}: {
  opt: OptionContent;
  selected: boolean;
  onClick: () => void;
  label: string;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'rounded-2xl border px-4 py-3 text-sm transition-all',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        compact ? 'w-full text-left sm:text-center' : 'w-full text-left',
        selected
          ? 'border-foreground bg-foreground text-background'
          : 'border-border text-foreground hover:bg-muted',
      )}
    >
      {label}
    </button>
  );
}
