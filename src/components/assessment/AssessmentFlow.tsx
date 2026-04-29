import { AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { getQuestionnaire } from '@/content/questions';
import type { OptionValue } from '@/content/types';
import { repository } from '@/db/repository';
import type { Assessment, Source, Subject } from '@/db/schema';
import { uuid } from '@/lib/uuid';
import { scoreAnswers } from '@/scoring/score';
import { useAssessmentStore } from '@/store/assessmentStore';
import { IntroStep } from './IntroStep';
import { QuestionCard } from './QuestionCard';

interface Props {
  source: Source;
  resultBasePath: string;
}

export function AssessmentFlow({ source, resultBasePath }: Props) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { answers, stepIndex, intro, setAnswer, next, prev, setIntroField } = useAssessmentStore();

  const questionnaire = useMemo(() => getQuestionnaire('v1'), []);
  const totalSteps = questionnaire.questions.length + 1; // intro + questions
  const isIntro = stepIndex === 0;
  const questionIndex = stepIndex - 1;
  const question = isIntro ? null : questionnaire.questions[questionIndex];
  const currentAnswer = question ? answers[question.id] : undefined;
  const isLast = !isIntro && questionIndex === questionnaire.questions.length - 1;
  const canAdvance = isIntro ? true : currentAnswer !== undefined;
  const progressPercent = (stepIndex / (totalSteps - 1)) * 100;

  const isZh = i18n.resolvedLanguage === 'zh';

  const handleSubmit = async () => {
    const subject = await resolveSubject(intro, source);
    const { coords, confidence } = scoreAnswers(questionnaire, answers, source);

    const assessment: Assessment = {
      id: uuid(),
      createdAt: Date.now(),
      source,
      subjectId: subject?.id,
      observerNote: source === 'observer' ? intro.observerNote.trim() || undefined : undefined,
      locale: (i18n.resolvedLanguage === 'zh' ? 'zh' : 'en') as 'zh' | 'en',
      questionnaireVersion: questionnaire.version,
      answers,
      coords,
      confidence,
    };

    await repository.saveAssessment(assessment);
    navigate(`${resultBasePath}/${assessment.id}`);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-56px)] max-w-2xl flex-col px-4 py-6 md:py-12">
      <div className="mb-6 space-y-2 md:mb-10">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {isIntro
              ? isZh
                ? '介绍'
                : 'Intro'
              : isZh
                ? `第 ${questionIndex + 1} / ${questionnaire.questions.length} 题`
                : `Question ${questionIndex + 1} of ${questionnaire.questions.length}`}
          </span>
          <span>{Math.round(progressPercent)}%</span>
        </div>
        <Progress value={progressPercent} />
      </div>

      <div className="flex-1">
        <AnimatePresence mode="wait">
          {isIntro ? (
            <IntroStep
              key="intro"
              source={source}
              intro={intro}
              onField={setIntroField}
              onStart={next}
            />
          ) : question ? (
            <QuestionCard
              key={question.id}
              question={question}
              source={source}
              value={currentAnswer}
              onChange={(v: OptionValue) => setAnswer(question.id, v)}
            />
          ) : null}
        </AnimatePresence>
      </div>

      <div className="mt-8 flex items-center justify-between md:mt-10">
        <Button variant="ghost" onClick={prev} disabled={stepIndex === 0} className="pl-2 pr-4">
          <ArrowLeft size={16} />
          {t('common.back')}
        </Button>
        {isLast ? (
          <Button onClick={handleSubmit} disabled={!canAdvance}>
            <CheckCircle2 size={16} />
            {t('common.submit')}
          </Button>
        ) : (
          <Button onClick={next} disabled={!canAdvance}>
            {t('common.next')}
            <ArrowRight size={16} />
          </Button>
        )}
      </div>
    </div>
  );
}

async function resolveSubject(
  intro: ReturnType<typeof useAssessmentStore.getState>['intro'],
  _source: Source,
): Promise<Subject | null> {
  const trimmed = intro.nameInput.trim();
  if (!trimmed) return null;

  if (intro.selectedSubject) {
    // Capture the typed variant as an alias if it differs from the selected
    // canonical name.
    if (
      intro.selectedSubject.canonicalName !== trimmed &&
      !intro.selectedSubject.aliases.includes(trimmed)
    ) {
      await repository.addAlias(intro.selectedSubject.id, trimmed);
    }
    return intro.selectedSubject;
  }
  return await repository.createSubject(trimmed, intro.aliases);
}
