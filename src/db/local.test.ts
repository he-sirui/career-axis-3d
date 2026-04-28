import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { uuid } from '@/lib/uuid';
import { db, LocalRepository } from './local';
import type { Assessment } from './schema';

const repo = new LocalRepository();

function sampleAssessment(overrides: Partial<Assessment> = {}): Assessment {
  return {
    id: uuid(),
    createdAt: Date.now(),
    source: 'self',
    locale: 'en',
    questionnaireVersion: 'v1',
    answers: {},
    coords: { x: 0, y: 0, z: 0 },
    confidence: 0.5,
    ...overrides,
  };
}

beforeEach(async () => {
  await repo.clearAll();
});
afterEach(async () => {
  await repo.clearAll();
});

describe('LocalRepository - subjects', () => {
  it('creates a subject with canonical name and de-duped aliases', async () => {
    const s = await repo.createSubject('Sirui He', ['Sirui', 'Sirui', '何思睿']);
    expect(s.canonicalName).toBe('Sirui He');
    expect(s.aliases.sort()).toEqual(['Sirui', '何思睿'].sort());
  });

  it('drops alias that equals canonical name', async () => {
    const s = await repo.createSubject('Sirui He', ['Sirui He', 'ssr']);
    expect(s.aliases).toEqual(['ssr']);
  });

  it('addAlias appends unique aliases', async () => {
    const s = await repo.createSubject('Sirui He');
    await repo.addAlias(s.id, 'Sirui');
    await repo.addAlias(s.id, 'Sirui');
    await repo.addAlias(s.id, '');
    const fetched = await repo.getSubject(s.id);
    expect(fetched?.aliases).toEqual(['Sirui']);
  });
});

describe('LocalRepository - fuzzy search', () => {
  it('finds by canonical name substring', async () => {
    const created = await repo.createSubject('Sirui He', ['ssr']);
    const results = await repo.searchSubjects('Sirui');
    expect(results).toHaveLength(1);
    expect(results[0]!.subject.id).toBe(created.id);
    expect(results[0]!.reason).toBe('substring');
  });

  it('finds by alias', async () => {
    const created = await repo.createSubject('Sirui He', ['ssr', '何思睿']);
    const results = await repo.searchSubjects('何思睿');
    expect(results[0]?.subject.id).toBe(created.id);
  });

  it('returns nothing when query does not match', async () => {
    await repo.createSubject('Sirui He');
    const results = await repo.searchSubjects('Zhang Wei');
    expect(results).toEqual([]);
  });

  it('returns candidates sorted by score descending', async () => {
    const a = await repo.createSubject('Alice');
    const b = await repo.createSubject('Alicia');
    const results = await repo.searchSubjects('Alice');
    expect(results[0]!.subject.id).toBe(a.id);
    expect(results[1]!.subject.id).toBe(b.id);
  });

  it('counts self vs observer assessments per candidate', async () => {
    const s = await repo.createSubject('Sirui He');
    await repo.saveAssessment(sampleAssessment({ subjectId: s.id, source: 'self' }));
    await repo.saveAssessment(sampleAssessment({ subjectId: s.id, source: 'observer' }));
    await repo.saveAssessment(sampleAssessment({ subjectId: s.id, source: 'observer' }));
    const [result] = await repo.searchSubjects('Sirui');
    expect(result?.counts).toEqual({ self: 1, observer: 2 });
  });
});

describe('LocalRepository - assessments', () => {
  it('saves and retrieves assessment', async () => {
    const a = sampleAssessment({ coords: { x: 0.3, y: -0.2, z: 0.1 } });
    await repo.saveAssessment(a);
    const fetched = await repo.getAssessment(a.id);
    expect(fetched?.coords.x).toBeCloseTo(0.3);
  });

  it('listBySubject filters by source', async () => {
    const subject = await repo.createSubject('Sirui He');
    await repo.saveAssessment(sampleAssessment({ subjectId: subject.id, source: 'self' }));
    await repo.saveAssessment(sampleAssessment({ subjectId: subject.id, source: 'observer' }));
    const selfOnly = await repo.listBySubject(subject.id, 'self');
    expect(selfOnly).toHaveLength(1);
    expect(selfOnly[0]!.source).toBe('self');
  });

  it('updates subject.updatedAt when a new assessment is saved', async () => {
    const s = await repo.createSubject('Sirui He');
    const original = (await repo.getSubject(s.id))!.updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    await repo.saveAssessment(sampleAssessment({ subjectId: s.id }));
    const after = (await repo.getSubject(s.id))!.updatedAt;
    expect(after).toBeGreaterThan(original);
  });
});

describe('LocalRepository - merge', () => {
  it('merges multiple subjects, preserving aliases and reassigning assessments', async () => {
    const keep = await repo.createSubject('Sirui He', ['ssr']);
    const drop = await repo.createSubject('Sirui', ['何思睿']);
    await repo.saveAssessment(sampleAssessment({ subjectId: drop.id, source: 'self' }));
    await repo.mergeSubjects(keep.id, [drop.id]);

    const merged = await repo.getSubject(keep.id);
    expect(merged?.aliases).toContain('Sirui');
    expect(merged?.aliases).toContain('ssr');
    expect(merged?.aliases).toContain('何思睿');

    const dropped = await repo.getSubject(drop.id);
    expect(dropped).toBeUndefined();

    const assessments = await repo.listBySubject(keep.id);
    expect(assessments).toHaveLength(1);
  });
});

describe('LocalRepository - export/import', () => {
  it('round-trips through JSON', async () => {
    const subject = await repo.createSubject('Sirui He', ['Sirui']);
    const assessment = sampleAssessment({ subjectId: subject.id });
    await repo.saveAssessment(assessment);

    const json = await repo.exportJson();
    await repo.clearAll();
    expect(await db.subjects.count()).toBe(0);

    const result = await repo.importJson(json);
    expect(result).toEqual({ subjects: 1, assessments: 1 });

    const restored = await repo.getSubject(subject.id);
    expect(restored?.canonicalName).toBe('Sirui He');
    const assessments = await repo.listBySubject(subject.id);
    expect(assessments).toHaveLength(1);
  });

  it('rejects malformed JSON', async () => {
    await expect(repo.importJson('not json')).rejects.toThrow();
  });
});

describe('LocalRepository - settings', () => {
  it('stores and retrieves typed settings', async () => {
    await repo.setSetting('locale', 'zh');
    const value = await repo.getSetting<string>('locale');
    expect(value).toBe('zh');
  });
});
