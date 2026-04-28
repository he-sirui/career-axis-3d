import type { Axis } from '@/db/schema';

export type QuestionType = 'likert' | 'scenario' | 'paired' | 'behavior' | 'probe';

export type OptionValue = number | string;

export interface OptionContent {
  value: OptionValue;
  label_en: string;
  label_zh: string;
  axis_delta?: Partial<Record<Axis, number>>;
}

export interface VariantContent {
  type: QuestionType;
  text_en: string;
  text_zh: string;
  options: OptionContent[];
}

export interface Question {
  id: string;
  /**
   * Normative direction of option.axis_delta values.
   * A question with axis_weight 1.0 contributes on par with other 1.0 questions.
   */
  weight?: number;
  variants: {
    self: VariantContent;
    observer: VariantContent;
  };
}

export interface Questionnaire {
  version: string;
  questions: Question[];
}
