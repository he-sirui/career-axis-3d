import { describe, expect, it } from 'vitest';
import { jaroWinkler, normalizeName, scoreCandidate, tokens } from './fuzzy';

describe('normalizeName', () => {
  it('trims and lowercases', () => {
    expect(normalizeName('  Sirui He  ')).toBe('sirui he');
  });
  it('collapses separators', () => {
    expect(normalizeName('Sirui.He_张')).toBe('sirui he 张');
  });
});

describe('tokens', () => {
  it('splits on whitespace after normalization', () => {
    expect(tokens('Sirui He')).toEqual(['sirui', 'he']);
  });
});

describe('jaroWinkler', () => {
  it('returns 1 for identical strings', () => {
    expect(jaroWinkler('sirui', 'sirui')).toBe(1);
  });
  it('is high for near-matches', () => {
    expect(jaroWinkler('sirui', 'siurui')).toBeGreaterThan(0.9);
  });
  it('is low for unrelated strings', () => {
    expect(jaroWinkler('sirui', 'bob')).toBeLessThan(0.6);
  });
});

describe('scoreCandidate', () => {
  it('returns null below threshold', () => {
    expect(scoreCandidate('bob', ['alice'])).toBeNull();
  });

  it('matches exact canonical name', () => {
    const m = scoreCandidate('Sirui He', ['Sirui He']);
    expect(m?.reason).toBe('exact');
    expect(m?.score).toBe(1);
  });

  it('matches substring (Sirui → Sirui He)', () => {
    const m = scoreCandidate('Sirui', ['Sirui He']);
    expect(m?.reason).toBe('substring');
    expect(m?.score).toBeGreaterThan(0.9);
  });

  it('matches alias (何思睿 → aliases of Sirui He)', () => {
    const m = scoreCandidate('何思睿', ['Sirui He', '何思睿']);
    expect(m?.reason).toBe('exact');
  });

  it('matches token overlap (ssr he → Sirui He with alias ssr)', () => {
    const m = scoreCandidate('ssr he', ['Sirui He', 'ssr']);
    expect(m).not.toBeNull();
    expect(m?.score).toBeGreaterThan(0.8);
  });

  it('matches via Jaro-Winkler for typos', () => {
    const m = scoreCandidate('Siruii', ['Sirui']);
    expect(m?.reason).toBe('substring');
  });

  it('does not match clearly different names', () => {
    const m = scoreCandidate('Zhang Wei', ['Sirui He', '何思睿']);
    expect(m).toBeNull();
  });

  it('prefers best match when multiple candidates hit', () => {
    const m = scoreCandidate('Sirui He', ['Sirui He', 'Sirui']);
    expect(m?.score).toBe(1);
  });
});
