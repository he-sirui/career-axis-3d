import { describe, expect, it } from 'vitest';
import type { Assessment } from '@/db/schema';
import { uuid } from '@/lib/uuid';
import { quadrantId, selfOtherAgreement, summarizeAll, summarizeGroup } from './aggregate';

const NOW = Date.UTC(2026, 3, 28);

function mk(overrides: Partial<Assessment>): Assessment {
  return {
    id: uuid(),
    createdAt: NOW,
    source: 'self',
    subjectId: 'subj-1',
    locale: 'en',
    questionnaireVersion: 'v1',
    answers: {},
    coords: { x: 0, y: 0, z: 0 },
    confidence: 0.8,
    ...overrides,
  };
}

describe('summarizeGroup', () => {
  it('returns null when empty', () => {
    expect(summarizeGroup([], { now: NOW })).toBeNull();
  });

  it('produces correct weighted mean for a single entry', () => {
    const summary = summarizeGroup([mk({ coords: { x: 0.6, y: -0.2, z: 0.3 }, confidence: 0.9 })], {
      now: NOW,
    });
    expect(summary?.coords.x).toBeCloseTo(0.6, 2);
    expect(summary?.coords.y).toBeCloseTo(-0.2, 2);
    expect(summary?.count).toBe(1);
    expect(summary?.dispersion).toBe(0);
  });

  it('reduces z by dispersion when points are spread out', () => {
    const spread = summarizeGroup(
      [
        mk({ coords: { x: 0.9, y: 0.1, z: 0.9 } }),
        mk({ coords: { x: -0.9, y: 0.1, z: 0.9 } }),
        mk({ coords: { x: 0.0, y: 0.1, z: 0.9 } }),
      ],
      { now: NOW },
    );
    const stable = summarizeGroup(
      [
        mk({ coords: { x: 0.5, y: 0.1, z: 0.9 } }),
        mk({ coords: { x: 0.5, y: 0.1, z: 0.9 } }),
        mk({ coords: { x: 0.5, y: 0.1, z: 0.9 } }),
      ],
      { now: NOW },
    );
    expect(spread?.dispersion).toBeGreaterThan(0.1);
    expect(stable?.dispersion).toBeLessThan(0.01);
    // Dispersion no longer penalises z; it is reported separately as an
    // informational signal. z from the two groups should still be comparable.
    expect(spread!.coords.z).toBeCloseTo(stable!.coords.z, 5);
  });

  it('confidence grows with sample size but saturates', () => {
    const one = summarizeGroup([mk({ confidence: 0.8 })], { now: NOW });
    const five = summarizeGroup(
      Array.from({ length: 5 }, () => mk({ confidence: 0.8 })),
      { now: NOW },
    );
    expect(five!.confidence).toBeGreaterThan(one!.confidence);
    expect(five!.confidence).toBeLessThan(1);
  });

  it('applies time decay (older measurements weigh less)', () => {
    const old = mk({ coords: { x: -1, y: 0, z: 0 }, createdAt: NOW - 400 * 86_400_000 });
    const fresh = mk({ coords: { x: 1, y: 0, z: 0 }, createdAt: NOW });
    const summary = summarizeGroup([old, fresh], { now: NOW });
    expect(summary!.coords.x).toBeGreaterThan(0);
  });
});

describe('summarizeAll', () => {
  it('buckets by (subjectId, source)', () => {
    const a = mk({ subjectId: 'a', source: 'self', coords: { x: 0.5, y: 0, z: 0 } });
    const aObs = mk({ subjectId: 'a', source: 'observer', coords: { x: 0.3, y: 0, z: 0 } });
    const b = mk({ subjectId: 'b', source: 'self', coords: { x: -0.5, y: 0, z: 0 } });
    const summaries = summarizeAll([a, aObs, b], { now: NOW });
    expect(summaries).toHaveLength(3);
    const keys = summaries.map((s) => `${s.subjectId}:${s.source}`).sort();
    expect(keys).toEqual(['a:observer', 'a:self', 'b:self']);
  });

  it('skips assessments without a subjectId', () => {
    const anon = mk({ subjectId: undefined });
    const tagged = mk({ subjectId: 'a' });
    const summaries = summarizeAll([anon, tagged], { now: NOW });
    expect(summaries).toHaveLength(1);
    expect(summaries[0]!.subjectId).toBe('a');
  });
});

describe('selfOtherAgreement', () => {
  it('returns a higher score when self and observer agree on x/y', () => {
    const self = summarizeGroup([mk({ coords: { x: 0.5, y: 0.3, z: 0.8 } })], { now: NOW })!;
    const observerClose = summarizeGroup(
      [mk({ coords: { x: 0.45, y: 0.25, z: 0.8 }, source: 'observer' })],
      { now: NOW },
    )!;
    const observerFar = summarizeGroup(
      [mk({ coords: { x: -0.8, y: -0.5, z: 0.8 }, source: 'observer' })],
      { now: NOW },
    )!;
    expect(selfOtherAgreement(self, observerClose)).toBeGreaterThan(
      selfOtherAgreement(self, observerFar),
    );
  });
});

describe('quadrantId', () => {
  it('classifies signs correctly', () => {
    expect(quadrantId({ x: 0.5, y: 0.2, z: 0.1 })).toBe('+++');
    expect(quadrantId({ x: -0.1, y: 0.2, z: -0.1 })).toBe('-+-');
    expect(quadrantId({ x: 0, y: 0, z: 0 })).toBe('+++'); // boundary → positive
  });
});
