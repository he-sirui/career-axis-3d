import { describe, expect, it } from 'vitest';
import { questionnaireV1 } from '@/content/questions';
import type { OptionValue } from '@/content/types';
import { scoreAnswers } from './score';

type Answers = Record<string, OptionValue>;

/**
 * A balanced, coverage-complete answer set — picks a mid-or-mixed option for
 * every question. Individual tests override specific keys to push coords
 * along one axis. Probe pair (q19/q20) is left consistent so confidence is
 * not penalised by default.
 */
const allNeutral: Answers = {
  // Expertise (X)
  q01_expertise_likert: 0,
  q02_expertise_scenario: 'silent_parallel',
  q03_expertise_paired: 'first_principles',
  q04_expertise_behavior: 1,
  q05_expertise_scenario: 'ask_privately',
  q06_expertise_likert: 0,
  // Compliance (Y)
  q07_compliance_scenario: 'deliver_passable',
  q08_compliance_paired: 'express',
  q09_compliance_likert: 0,
  q10_compliance_scenario: 'nuance',
  q11_compliance_behavior: 1,
  q12_compliance_likert: 0,
  // Authenticity (Z)
  q13_authenticity_scenario_tech: 'hedge',
  q14_authenticity_scenario_compliance: 'passable',
  q15_authenticity_likert: 0,
  q16_authenticity_paired: 'self_know',
  q17_authenticity_behavior: 1,
  q18_authenticity_scenario_self: 'flattering',
  // Consistency probes — opposite sides = consistent
  q19_probe_early: -1,
  q20_probe_late: 1,
};

describe('scoreAnswers - X (expertise) axis', () => {
  it('pins x positive when expertise answers all push towards expert', () => {
    const answers: Answers = {
      ...allNeutral,
      q01_expertise_likert: 2,
      q02_expertise_scenario: 'propose',
      q03_expertise_paired: 'first_principles',
      q04_expertise_behavior: 3,
      q05_expertise_scenario: 'test_yourself',
      q06_expertise_likert: 2,
    };
    const { coords } = scoreAnswers(questionnaireV1, answers, 'self');
    expect(coords.x).toBeGreaterThan(0.5);
  });

  it('pins x negative when expertise answers push towards outsider', () => {
    const answers: Answers = {
      ...allNeutral,
      q01_expertise_likert: -2,
      q02_expertise_scenario: 'defer',
      q03_expertise_paired: 'consensus',
      q04_expertise_behavior: 0,
      q05_expertise_scenario: 'accept',
      q06_expertise_likert: -2,
    };
    const { coords } = scoreAnswers(questionnaireV1, answers, 'self');
    expect(coords.x).toBeLessThan(-0.3);
  });
});

describe('scoreAnswers - Y (compliance) axis', () => {
  it('pins y high when answers consistently conform', () => {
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

  it('pins y low when answers push back against authority', () => {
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

describe('scoreAnswers - Z (authenticity) axis', () => {
  it('pins z high (authentic) when every Z question picks the authentic option', () => {
    const authentic: Answers = {
      ...allNeutral,
      q13_authenticity_scenario_tech: 'admit',
      q14_authenticity_scenario_compliance: 'genuine_follow',
      q15_authenticity_likert: 2,
      q16_authenticity_paired: 'self_know',
      q17_authenticity_behavior: 0,
      q18_authenticity_scenario_self: 'plain',
    };
    const { coords } = scoreAnswers(questionnaireV1, authentic, 'self');
    expect(coords.z).toBeGreaterThan(0.5);
  });

  it('pins z low (performative) when every Z question picks the performative option', () => {
    const performative: Answers = {
      ...allNeutral,
      q13_authenticity_scenario_tech: 'fake',
      q14_authenticity_scenario_compliance: 'agree_not_do',
      q15_authenticity_likert: -2,
      q16_authenticity_paired: 'reputation',
      q17_authenticity_behavior: 3,
      q18_authenticity_scenario_self: 'inflate',
    };
    const { coords } = scoreAnswers(questionnaireV1, performative, 'self');
    expect(coords.z).toBeLessThan(-0.5);
  });

  it('mixed Z answers (some authentic, some performative) land between ±0.5', () => {
    const mixed: Answers = {
      ...allNeutral,
      q13_authenticity_scenario_tech: 'admit',
      q14_authenticity_scenario_compliance: 'agree_not_do',
      q15_authenticity_likert: 1,
      q16_authenticity_paired: 'reputation',
      q17_authenticity_behavior: 1,
      q18_authenticity_scenario_self: 'trim',
    };
    const { coords } = scoreAnswers(questionnaireV1, mixed, 'self');
    expect(Math.abs(coords.z)).toBeLessThan(0.5);
  });
});

describe('scoreAnswers - confidence', () => {
  it('probe contradiction lowers confidence but leaves Z unchanged', () => {
    const consistent: Answers = { ...allNeutral };
    const contradicting: Answers = {
      ...allNeutral,
      q19_probe_early: 2,
      q20_probe_late: 2, // both strongly agree with opposite-phrased statements
    };
    const base = scoreAnswers(questionnaireV1, consistent, 'self');
    const contra = scoreAnswers(questionnaireV1, contradicting, 'self');
    expect(contra.confidence).toBeLessThan(base.confidence);
    // Z coord must be identical: probes carry no axis_delta.
    expect(contra.coords.z).toBeCloseTo(base.coords.z, 6);
  });

  it('low coverage lowers confidence', () => {
    const partial: Answers = { q01_expertise_likert: 1 };
    const { confidence: full } = scoreAnswers(questionnaireV1, allNeutral, 'self');
    const { confidence: partialConf } = scoreAnswers(questionnaireV1, partial, 'self');
    expect(partialConf).toBeLessThan(full);
  });

  it('all-neutral Likert responses still report non-zero but reduced confidence', () => {
    const allZero: Answers = { ...allNeutral };
    for (const k of Object.keys(allZero)) {
      if (k.endsWith('_likert')) allZero[k] = 0;
    }
    const { confidence } = scoreAnswers(questionnaireV1, allZero, 'self');
    expect(confidence).toBeGreaterThan(0);
    expect(confidence).toBeLessThan(0.8);
  });
});

describe('scoreAnswers - alignment (self vs observer)', () => {
  it('self and observer produce similar coords for the same answers', () => {
    const answers: Answers = {
      ...allNeutral,
      q01_expertise_likert: 2,
      q02_expertise_scenario: 'propose',
      q07_compliance_scenario: 'refuse',
      q08_compliance_paired: 'express',
      q04_expertise_behavior: 3,
      q13_authenticity_scenario_tech: 'admit',
    };
    const self = scoreAnswers(questionnaireV1, answers, 'self').coords;
    const observer = scoreAnswers(questionnaireV1, answers, 'observer').coords;
    expect(Math.abs(self.x - observer.x)).toBeLessThan(0.15);
    expect(Math.abs(self.y - observer.y)).toBeLessThan(0.15);
    expect(Math.abs(self.z - observer.z)).toBeLessThan(0.15);
  });
});

describe('scoreAnswers - determinism', () => {
  it('same answers → same coords', () => {
    const a = scoreAnswers(questionnaireV1, allNeutral, 'self');
    const b = scoreAnswers(questionnaireV1, allNeutral, 'self');
    expect(a.coords).toEqual(b.coords);
  });
});
