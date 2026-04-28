import { PROBE_PAIR } from '@/content/questions';
import type { OptionValue, Question, Questionnaire } from '@/content/types';
import type { Axis, Coords, Source } from '@/db/schema';

export interface ScoreResult {
  coords: Coords;
  confidence: number;
}

const AXES: Axis[] = ['x', 'y', 'z'];

function optionByValue(q: Question, source: Source, value: OptionValue) {
  const v = q.variants[source];
  return v.options.find((o) => o.value === value);
}

function accumulateRaw(
  questionnaire: Questionnaire,
  answers: Record<string, OptionValue>,
  source: Source,
): { raw: Record<Axis, number>; maxPerAxis: Record<Axis, number>; answered: number } {
  const raw: Record<Axis, number> = { x: 0, y: 0, z: 0 };
  const maxPerAxis: Record<Axis, number> = { x: 0, y: 0, z: 0 };
  let answered = 0;

  for (const q of questionnaire.questions) {
    const variant = q.variants[source];
    const weight = q.weight ?? 1;
    // Theoretical max per axis: the largest |delta| over any option times weight.
    for (const axis of AXES) {
      let axisMax = 0;
      for (const opt of variant.options) {
        const v = Math.abs(opt.axis_delta?.[axis] ?? 0);
        if (v > axisMax) axisMax = v;
      }
      maxPerAxis[axis] += axisMax * weight;
    }

    const answerValue = answers[q.id];
    if (answerValue === undefined) continue;
    answered++;
    const opt = optionByValue(q, source, answerValue);
    if (!opt?.axis_delta) continue;
    for (const axis of AXES) {
      const d = opt.axis_delta[axis] ?? 0;
      raw[axis] += d * weight;
    }
  }

  return { raw, maxPerAxis, answered };
}

function clamp01(x: number): number {
  if (x < 0) return 0;
  if (x > 1) return 1;
  return x;
}

function clamp11(x: number): number {
  if (x < -1) return -1;
  if (x > 1) return 1;
  return x;
}

/**
 * Confidence ∈ [0, 1] — how much we trust this single submission.
 *
 * Z (authenticity) is now a first-class axis with its own direct-measurement
 * questions, so confidence no longer bleeds into the coordinate. Confidence
 * is a pure data-quality signal:
 *
 *   coverage       : share of questions answered
 *   neutralPenalty : share of Likert answers sitting at 0 (fence-sitting)
 *   extremePenalty : share of Likert answers at ±2 (acquiescence/extremism)
 *   probeInconsistency : does PROBE_PAIR contradict itself?
 *
 * Each penalty reduces confidence from a 0.9 ceiling.
 */
function computeConfidence(
  questionnaire: Questionnaire,
  answers: Record<string, OptionValue>,
  source: Source,
  answered: number,
): number {
  const coverage = answered / questionnaire.questions.length;

  let likerts = 0;
  let neutrals = 0;
  let extremes = 0;
  for (const q of questionnaire.questions) {
    const variant = q.variants[source];
    if (variant.type !== 'likert') continue;
    const ans = answers[q.id];
    if (typeof ans !== 'number') continue;
    likerts++;
    if (ans === 0) neutrals++;
    if (Math.abs(ans) === 2) extremes++;
  }
  const neutralRate = likerts > 0 ? neutrals / likerts : 0;
  const extremeRate = likerts > 0 ? extremes / likerts : 0;

  const probeInconsistency = probePairInconsistency(answers);

  // Start from a 0.9 ceiling scaled by coverage.
  let c = 0.9 * coverage;
  c -= 0.4 * neutralRate; // most-neutral submissions are weak data
  c -= 0.25 * Math.max(0, extremeRate - 0.5); // mild extreme use OK, everything extreme is noise
  c -= 0.3 * probeInconsistency; // ∈ [0, 1]
  return clamp01(c);
}

/**
 * Returns a number in [0, 1]. 0 = probes agree; 1 = probes strongly
 * contradict each other. The two probe questions are worded as semantic
 * opposites — so agreeing with both (or disagreeing with both) is a
 * contradiction. If a question is unanswered we return 0 (no evidence
 * against the respondent).
 */
function probePairInconsistency(answers: Record<string, OptionValue>): number {
  const [aId, bId] = PROBE_PAIR;
  const a = answers[aId];
  const b = answers[bId];
  if (typeof a !== 'number' || typeof b !== 'number') return 0;
  // Both on same side ⇒ contradiction; opposite sides ⇒ consistent.
  // Raw contradiction score is (a*b) normalised into [0, 1] when positive.
  const product = (a * b) / 4; // ∈ [-1, 1]
  return product > 0 ? product : 0;
}

export function scoreAnswers(
  questionnaire: Questionnaire,
  answers: Record<string, OptionValue>,
  source: Source,
): ScoreResult {
  const { raw, maxPerAxis, answered } = accumulateRaw(questionnaire, answers, source);

  const coords: Coords = {
    x: maxPerAxis.x > 0 ? clamp11(raw.x / maxPerAxis.x) : 0,
    y: maxPerAxis.y > 0 ? clamp11(raw.y / maxPerAxis.y) : 0,
    z: maxPerAxis.z > 0 ? clamp11(raw.z / maxPerAxis.z) : 0,
  };

  const confidence = computeConfidence(questionnaire, answers, source, answered);

  return { coords, confidence };
}
