import { create } from 'zustand';
import type { OptionValue, QuestionType } from '@/content/types';
import type { Source, Subject } from '@/db/schema';

export interface IntroState {
  nameInput: string;
  selectedSubject: Subject | null;
  aliases: string[];
  observerNote: string;
}

interface AssessmentStore {
  source: Source;
  answers: Record<string, OptionValue>;
  stepIndex: number;
  intro: IntroState;

  init: (source: Source) => void;
  setAnswer: (questionId: string, value: OptionValue) => void;
  clearAnswer: (questionId: string) => void;
  goto: (index: number) => void;
  next: () => void;
  prev: () => void;
  setIntroField: <K extends keyof IntroState>(key: K, value: IntroState[K]) => void;
  reset: () => void;
}

const introDefaults: IntroState = {
  nameInput: '',
  selectedSubject: null,
  aliases: [],
  observerNote: '',
};

export const useAssessmentStore = create<AssessmentStore>((set) => ({
  source: 'self',
  answers: {},
  stepIndex: 0,
  intro: { ...introDefaults },

  init: (source) => set({ source, answers: {}, stepIndex: 0, intro: { ...introDefaults } }),

  setAnswer: (questionId, value) =>
    set((state) => ({ answers: { ...state.answers, [questionId]: value } })),

  clearAnswer: (questionId) =>
    set((state) => {
      const next = { ...state.answers };
      delete next[questionId];
      return { answers: next };
    }),

  goto: (index) => set({ stepIndex: Math.max(0, index) }),
  next: () => set((state) => ({ stepIndex: state.stepIndex + 1 })),
  prev: () => set((state) => ({ stepIndex: Math.max(0, state.stepIndex - 1) })),

  setIntroField: (key, value) => set((state) => ({ intro: { ...state.intro, [key]: value } })),

  reset: () => set({ source: 'self', answers: {}, stepIndex: 0, intro: { ...introDefaults } }),
}));

export function expectedOptionKind(type: QuestionType): 'number' | 'string' {
  if (type === 'likert' || type === 'probe' || type === 'behavior') return 'number';
  return 'string';
}
