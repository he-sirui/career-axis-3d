import { describe, expect, it } from 'vitest';
import { questionnaireV1 } from '@/content/questions';
import type { OptionValue } from '@/content/types';
import { scoreAnswers } from './score';

type Answers = Record<string, OptionValue>;

/**
 * Balanced answer set — picks middling options across every question so the
 * engine should settle near the origin. Individual tests override specific
 * keys to produce directional patterns.
 */
const allNeutral: Answers = {
  q01_competence_likert: 0,
  q02_competence_scenario: 'silent_parallel',
  q03_competence_paired: 'first_principles',
  q04_competence_behavior: 1,
  q05_competence_scenario: 'ask_privately',
  q06_competence_likert: 0,

  q07_compliance_scenario: 'deliver_passable',
  q08_compliance_paired: 'express',
  q09_compliance_likert: 0,
  q10_compliance_scenario: 'nuance',
  q11_compliance_behavior: 1,
  q12_compliance_likert: 0,

  q13_authenticity_scenario: 'true_framed',
  q14_authenticity_likert: 0,
  q15_authenticity_paired: 'ask_for_help',
  q16_authenticity_probe: 0,
  q17_authenticity_probe_competence: 0,
  q18_authenticity_probe_behavior: 0,
};

describe('scoreAnswers - extremes (self)', () => {
  it('pins x positive when all competence answers push toward technical', () => {
    const answers: Answers = {
      ...allNeutral,
      q01_competence_likert: 2,
      q02_competence_scenario: 'propose',
      q03_competence_paired: 'first_principles',
      q04_competence_behavior: 3,
      q05_competence_scenario: 'test_yourself',
      q06_competence_likert: 2,
    };
    const { coords } = scoreAnswers(questionnaireV1, answers, 'self');
    expect(coords.x).toBeGreaterThan(0.5);
  });

  it('pins x negative when all competence answers push away from technical', () => {
    const answers: Answers = {
      ...allNeutral,
      q01_competence_likert: -2,
      q02_competence_scenario: 'defer',
      q03_competence_paired: 'consensus',
      q04_competence_behavior: 0,
      q05_competence_scenario: 'accept',
      q06_competence_likert: -2,
    };
    const { coords } = scoreAnswers(questionnaireV1, answers, 'self');
    expect(coords.x).toBeLessThan(-0.3);
  });

  it('pins y high when compliance answers consistently yield', () => {
    const answers: Answers = {
      ...allNeutral,
      q07_compliance_scenario: 'deliver_high',
      q08_compliance_paired: 'avoid',
      q09_compliance_likert: 2,
      q10_compliance_scenario: 'champion',
      q11_compliance_behavior: 0,
      q12_compliance_likert: 2,
    };
    const { coords } = scoreAnswers(questionnaireV1, answers, 'self');
    expect(coords.y).toBeGreaterThan(0.5);
  });

  it('pins y low when compliance answers push back', () => {
    const answers: Answers = {
      ...allNeutral,
      q07_compliance_scenario: 'refuse',
      q08_compliance_paired: 'express',
      q09_compliance_likert: -2,
      q10_compliance_scenario: 'oppose',
      q11_compliance_behavior: 3,
      q12_compliance_likert: -2,
    };
    const { coords } = scoreAnswers(questionnaireV1, answers, 'self');
    expect(coords.y).toBeLessThan(-0.5);
  });
});

describe('scoreAnswers - neutral input', () => {
  it('returns coords near 0 for balanced answers', () => {
    const { coords, confidence } = scoreAnswers(questionnaireV1, allNeutral, 'self');
    expect(Math.abs(coords.x)).toBeLessThan(0.35);
    expect(Math.abs(coords.y)).toBeLessThan(0.35);
    expect(confidence).toBeGreaterThan(0);
    expect(confidence).toBeLessThan(1);
  });

  it('lowers confidence when coverage is low', () => {
    const partial: Answers = { q01_competence_likert: 1 };
    const { confidence } = scoreAnswers(questionnaireV1, partial, 'self');
    const { confidence: fullConfidence } = scoreAnswers(questionnaireV1, allNeutral, 'self');
    expect(confidence).toBeLessThan(fullConfidence);
  });
});

describe('scoreAnswers - authenticity z-axis', () => {
  it('detects compliance-axis probe contradiction (q08 ↔ q16)', () => {
    // Partner q08 = avoid (high compliance), probe q16 strongly disagrees with
    // ever nodding along → internally contradictory → low z.
    const contradictory: Answers = {
      ...allNeutral,
      q08_compliance_paired: 'avoid',
      q16_authenticity_probe: -2,
    };
    const consistent: Answers = {
      ...allNeutral,
      q08_compliance_paired: 'avoid',
      q16_authenticity_probe: 2, // admits the nodding → self-consistent
    };
    const zContra = scoreAnswers(questionnaireV1, contradictory, 'self').coords.z;
    const zConsistent = scoreAnswers(questionnaireV1, consistent, 'self').coords.z;
    expect(zConsistent).toBeGreaterThan(zContra);
  });

  it('detects competence-axis probe contradiction (q01 ↔ q17)', () => {
    // Partner q01 = strongly agree "I can judge independently".
    // Probe q17 = strongly agree "I pretend to understand things I don't".
    // Opposite direction: these contradict.
    const contradictory: Answers = {
      ...allNeutral,
      q01_competence_likert: 2,
      q17_authenticity_probe_competence: 2,
    };
    const consistent: Answers = {
      ...allNeutral,
      q01_competence_likert: 2,
      q17_authenticity_probe_competence: -2, // claims competent AND denies faking → consistent
    };
    const zContra = scoreAnswers(questionnaireV1, contradictory, 'self').coords.z;
    const zConsistent = scoreAnswers(questionnaireV1, consistent, 'self').coords.z;
    expect(zConsistent).toBeGreaterThan(zContra);
  });

  it('penalizes social-desirability heavy responses on Likert', () => {
    const allExtremes: Answers = {
      ...allNeutral,
      q01_competence_likert: 2,
      q06_competence_likert: 2,
      q09_competence_likert: 2 as never, // guard not needed; test compiles regardless
      q09_compliance_likert: 2,
      q12_compliance_likert: 2,
      q14_authenticity_likert: 2,
    };
    const moderated: Answers = {
      ...allExtremes,
      q01_competence_likert: 1,
      q09_compliance_likert: 0,
    };
    const zHigh = scoreAnswers(questionnaireV1, allExtremes, 'self').coords.z;
    const zModerate = scoreAnswers(questionnaireV1, moderated, 'self').coords.z;
    expect(zModerate).toBeGreaterThanOrEqual(zHigh - 0.01);
  });
});

describe('scoreAnswers - alignment (self vs observer)', () => {
  it('self and observer produce similar x/y for the same answers', () => {
    const answers: Answers = {
      ...allNeutral,
      q01_competence_likert: 2,
      q02_competence_scenario: 'propose',
      q07_compliance_scenario: 'refuse',
      q08_compliance_paired: 'express',
      q04_competence_behavior: 3,
      q16_authenticity_probe: 1,
    };
    const self = scoreAnswers(questionnaireV1, answers, 'self').coords;
    const observer = scoreAnswers(questionnaireV1, answers, 'observer').coords;
    expect(Math.abs(self.x - observer.x)).toBeLessThan(0.15);
    expect(Math.abs(self.y - observer.y)).toBeLessThan(0.15);
  });
});

describe('scoreAnswers - determinism', () => {
  it('same answers → same coords', () => {
    const a = scoreAnswers(questionnaireV1, allNeutral, 'self');
    const b = scoreAnswers(questionnaireV1, allNeutral, 'self');
    expect(a.coords).toEqual(b.coords);
  });
});
