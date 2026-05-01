import { Check, Plus, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CandidateSubject } from '@/db/local';
import { repository } from '@/db/repository';
import type { Subject } from '@/db/schema';
import { cn } from '@/lib/utils';

interface Props {
  value: string;
  onChange: (value: string) => void;
  selected: Subject | null;
  onSelect: (subject: Subject | null) => void;
  placeholder?: string;
}

export function SubjectCombobox({ value, onChange, selected, onSelect, placeholder }: Props) {
  const { i18n } = useTranslation();
  const [candidates, setCandidates] = useState<CandidateSubject[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!value.trim()) {
        if (!cancelled) setCandidates([]);
        return;
      }
      const results = await repository.searchSubjects(value);
      if (!cancelled) setCandidates(results);
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [value]);

  useEffect(() => {
    const onDocMouse = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouse);
    return () => document.removeEventListener('mousedown', onDocMouse);
  }, []);

  const showCreate = value.trim().length > 0 && !selected;

  const isZh = i18n.resolvedLanguage === 'zh';

  return (
    <div className="relative" ref={wrapRef}>
      <div
        className={cn(
          'flex h-11 items-center gap-2 rounded-full border px-4',
          'focus-within:ring-2 focus-within:ring-accent',
        )}
      >
        <UserRound size={16} className="text-muted-foreground" aria-hidden />
        <input
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            if (selected) onSelect(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder ?? (isZh ? '输入姓名（可选）' : 'Your name (optional)')}
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          autoComplete="off"
          spellCheck={false}
        />
        {selected && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
            {isZh ? '已匹配' : 'linked'}
          </span>
        )}
      </div>

      {open && (candidates.length > 0 || showCreate) && (
        <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border bg-background shadow-lg">
          {candidates.map((c) => (
            <button
              key={c.subject.id}
              type="button"
              onClick={() => {
                onChange(c.subject.canonicalName);
                onSelect(c.subject);
                setOpen(false);
              }}
              className="flex w-full items-start justify-between gap-3 border-b px-4 py-3 text-left text-sm hover:bg-muted last:border-b-0"
            >
              <div className="min-w-0">
                <div className="font-medium">{c.subject.canonicalName}</div>
                {c.subject.aliases.length > 0 && (
                  <div className="text-xs text-muted-foreground truncate">
                    {isZh ? '又名：' : 'aka '}
                    {c.subject.aliases.join(', ')}
                  </div>
                )}
                {c.counts.self + c.counts.observer > 0 && (
                  <div className="mt-1 text-[10px] text-muted-foreground">
                    {isZh
                      ? `已有 ${c.counts.self + c.counts.observer} 条记录`
                      : `${c.counts.self + c.counts.observer} prior record${c.counts.self + c.counts.observer === 1 ? '' : 's'}`}
                  </div>
                )}
              </div>
              {selected?.id === c.subject.id && <Check size={16} />}
            </button>
          ))}
          {showCreate && (
            <button
              type="button"
              onClick={() => {
                onSelect(null);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm hover:bg-muted"
            >
              <Plus size={14} />
              <span>{isZh ? `新建：“${value.trim()}”` : `Create “${value.trim()}”`}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
