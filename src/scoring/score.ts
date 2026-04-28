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
 * Authenticity z-axis fusion. Combines three signals:
 *   1. probe-pair inconsistency
 *   2. scenario ↔ likert divergence on the same axis
 *   3. social-desirability pressure (extreme-agreement runs on Likert)
 *
 * Returns raw z in [-1, 1] (higher = more authentic).
 */
function computeAuthenticityZ(
  questionnaire: Questionnaire,
  answers: Record<string, OptionValue>,
  source: Source,
  implicitZ: number,
): number {
  const { qById, likertByQuestion, scenarioByQuestion } = indexAnswers(
    questionnaire,
    answers,
    source,
  );

  // 1. Probe-pair inconsistency
  const probeSignal = probePairSignal(questionnaire, answers, source, qById);

  // 2. Scenario/Likert divergence.  For each (scenario, likert) pair on the
  //    same primary axis, compute normalized divergence.
  const divergenceSignal = scenarioLikertDivergence(
    likertByQuestion,
    scenarioByQuestion,
    qById,
    source,
  );

  // 3. Social-desirability: if all Likert answers lean strongly positive
  //    (always agreeable) or all negative, that is suspicious.
  const desirabilitySignal = socialDesirabilitySignal(likertByQuestion);

  // implicitZ is the scenario/probe encoded z_delta sum (already in [-1, 1]).
  // Weighted fusion; result in [-1, 1].
  const z = 0.4 * implicitZ + 0.3 * probeSignal + 0.2 * divergenceSignal + 0.1 * desirabilitySignal;
  return clamp11(z);
}

function indexAnswers(q: Questionnaire, answers: Record<string, OptionValue>, source: Source) {
  const qById = new Map<string, Question>();
  const likertByQuestion = new Map<string, number>();
  const scenarioByQuestion = new Map<string, { qid: string; delta: Record<Axis, number> }>();

  for (const question of q.questions) {
    qById.set(question.id, question);
    const variant = question.variants[source];
    const ans = answers[question.id];
    if (ans === undefined) continue;
    if (variant.type === 'likert' && typeof ans === 'number') {
      likertByQuestion.set(question.id, ans);
    }
    if (variant.type === 'scenario') {
      const opt = variant.options.find((o) => o.value === ans);
      if (opt?.axis_delta) {
        scenarioByQuestion.set(question.id, {
          qid: question.id,
          delta: {
            x: opt.axis_delta.x ?? 0,
            y: opt.axis_delta.y ?? 0,
            z: opt.axis_delta.z ?? 0,
          },
        });
      }
    }
  }
  return { qById, likertByQuestion, scenarioByQuestion };
}

/**
 * When two answers both lean strongly in the same direction while the
 * question pair was designed to invert, we detect inconsistency. The signal
 * is in [-1, 1]: +1 = perfectly consistent, -1 = strongly contradictory.
 */
function probePairSignal(
  questionnaire: Questionnaire,
  answers: Record<string, OptionValue>,
  source: Source,
  qById: Map<string, Question>,
): number {
  const signals: number[] = [];
  for (const q of questionnaire.questions) {
    const variant = q.variants[source];
    if (variant.type !== 'probe' || !variant.probePair) continue;
    const partner = qById.get(variant.probePair);
    if (!partner) continue;
    const probeAns = answers[q.id];
    const partnerAns = answers[partner.id];
    if (typeof probeAns !== 'number') continue;
    if (partnerAns === undefined) continue;

    const partnerDelta = dominantNonZDelta(partner, source, partnerAns);
    if (partnerDelta === null) continue;

    const probeNormalized = probeAns / 2; // map [-2, 2] to [-1, 1]
    const magnitude = Math.min(1, Math.abs(partnerDelta));
    const direction = Math.sign(partnerDelta);
    const sign = variant.probePairDirection === 'opposite' ? -1 : 1;
    signals.push(sign * probeNormalized * direction * magnitude);
  }
  if (signals.length === 0) return 0;
  const avg = signals.reduce((a, b) => a + b, 0) / signals.length;
  return clamp11(avg);
}

/**
 * Return the partner answer's delta on whichever of x/y the option weighs most
 * heavily. z is excluded — it is the authenticity axis we're trying to infer,
 * so it cannot be its own reference.
 */
function dominantNonZDelta(q: Question, source: Source, answer: OptionValue): number | null {
  const variant = q.variants[source];
  const opt = variant.options.find((o) => o.value === answer);
  if (!opt?.axis_delta) return null;
  const dx = opt.axis_delta.x ?? 0;
  const dy = opt.axis_delta.y ?? 0;
  if (Math.abs(dx) > Math.abs(dy)) return dx;
  return dy;
}

function scenarioLikertDivergence(
  likerts: Map<string, number>,
  scenarios: Map<string, { qid: string; delta: Record<Axis, number> }>,
  _qById: Map<string, Question>,
  _source: Source,
): number {
  if (likerts.size === 0 || scenarios.size === 0) return 0;
  const avgLikertX = averageLikertNormalized(likerts);
  const avgScenarioX =
    [...scenarios.values()].reduce((a, b) => a + (b.delta.x ?? 0), 0) / scenarios.size;
  const divergence = Math.abs(avgLikertX - avgScenarioX);
  return clamp11(1 - divergence);
}

function averageLikertNormalized(likerts: Map<string, number>): number {
  if (likerts.size === 0) return 0;
  const sum = [...likerts.values()].reduce((a, b) => a + b / 2, 0);
  return sum / likerts.size;
}

function socialDesirabilitySignal(likerts: Map<string, number>): number {
  if (likerts.size < 3) return 0;
  const values = [...likerts.values()];
  const extremes = values.filter((v) => Math.abs(v) === 2).length;
  const ratio = extremes / values.length;
  // High extreme-rate (>0.7) is suspicious → signal -1;
  // a balanced response (<0.3 extremes) is +1.
  return clamp11(1 - 2 * ratio);
}

/**
 * Confidence in [0, 1]: penalizes low coverage and all-neutral answers.
 */
function computeConfidence(
  questionnaire: Questionnaire,
  answers: Record<string, OptionValue>,
  answered: number,
): number {
  const coverage = answered / questionnaire.questions.length;
  let neutrals = 0;
  let likerts = 0;
  for (const q of questionnaire.questions) {
    const ans = answers[q.id];
    if (ans === undefined) continue;
    if (typeof ans === 'number' && q.variants.self.type === 'likert') {
      likerts++;
      if (ans === 0) neutrals++;
    }
  }
  const neutralPenalty = likerts > 0 ? neutrals / likerts : 0;
  return clamp01(0.4 + 0.6 * coverage - 0.3 * neutralPenalty);
}

export function scoreAnswers(
  questionnaire: Questionnaire,
  answers: Record<string, OptionValue>,
  source: Source,
): ScoreResult {
  const { raw, maxPerAxis, answered } = accumulateRaw(questionnaire, answers, source);

  const x = maxPerAxis.x > 0 ? clamp11(raw.x / maxPerAxis.x) : 0;
  const y = maxPerAxis.y > 0 ? clamp11(raw.y / maxPerAxis.y) : 0;
  const implicitZ = maxPerAxis.z > 0 ? clamp11(raw.z / maxPerAxis.z) : 0;

  const z = computeAuthenticityZ(questionnaire, answers, source, implicitZ);
  const confidence = computeConfidence(questionnaire, answers, answered);

  return {
    coords: { x, y, z },
    confidence,
  };
}
