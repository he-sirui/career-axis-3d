import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import type { Source } from '@/db/schema';
import type { IntroState } from '@/store/assessmentStore';
import { SubjectCombobox } from './SubjectCombobox';

interface Props {
  source: Source;
  intro: IntroState;
  onField: <K extends keyof IntroState>(key: K, value: IntroState[K]) => void;
  onStart: () => void;
}

export function IntroStep({ source, intro, onField, onStart }: Props) {
  const { t, i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const isObserver = source === 'observer';

  const canProceed = !isObserver || intro.nameInput.trim().length > 0;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-medium tracking-tight">
          {isObserver
            ? isZh
              ? '评估对象'
              : 'Who are you assessing?'
            : isZh
              ? '开始之前'
              : 'Before you start'}
        </h2>
        {isObserver && (
          <p className="mt-2 text-sm text-muted-foreground">
            {isZh ? '选择已有对象或输入新名字。' : 'Pick an existing subject or type a new name.'}
          </p>
        )}
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium">
          {isObserver ? (isZh ? '对象姓名' : 'Subject name') : isZh ? '你的名字' : 'Your name'}
        </p>
        <SubjectCombobox
          value={intro.nameInput}
          onChange={(v) => onField('nameInput', v)}
          selected={intro.selectedSubject}
          onSelect={(s) => onField('selectedSubject', s)}
          placeholder={
            isObserver
              ? isZh
                ? '输入对象姓名'
                : "Type the subject's name"
              : isZh
                ? '输入姓名（可选）'
                : 'Your name (optional)'
          }
        />

        {intro.selectedSubject && (
          <p className="text-xs text-muted-foreground">
            {isZh
              ? `将关联到「${intro.selectedSubject.canonicalName}」`
              : `Linked to "${intro.selectedSubject.canonicalName}"`}
          </p>
        )}
      </div>

      {isObserver && (
        <label className="block space-y-3">
          <span className="block text-sm font-medium">
            {isZh ? '私人备注（可选）' : 'Private note (optional)'}
          </span>
          <textarea
            value={intro.observerNote}
            onChange={(e) => onField('observerNote', e.target.value)}
            placeholder={
              isZh
                ? '仅你能看到的备注 — 比如观察情境、时间背景等。'
                : 'Only visible to you in /admin — context, date, caveats.'
            }
            rows={3}
            className="w-full resize-none rounded-2xl border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
        </label>
      )}

      <div className="flex items-center gap-3">
        <Button onClick={onStart} disabled={!canProceed}>
          {t('home.startCta')}
          <ArrowRight size={16} />
        </Button>
        {!canProceed && (
          <span className="text-xs text-muted-foreground">
            {isZh ? '请先输入对象姓名' : 'Please enter a subject name'}
          </span>
        )}
      </div>
    </div>
  );
}
