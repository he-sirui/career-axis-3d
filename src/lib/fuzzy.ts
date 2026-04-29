export function normalizeName(s: string): string {
  return s
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[\s._\-,'"]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Detect names that clearly aren't human names and that two different users
 * might plausibly type by coincidence. We refuse to auto-merge these: each
 * "test" or "asdf" submission becomes its own subject row, and the manual
 * merge tool in /admin remains the only way to collapse them. The rule
 * favours safety — merging two real people is catastrophic, while leaving
 * two placeholder rows is a trivial admin cleanup.
 *
 * Rules (applied to the normalized form):
 *   - Empty
 *   - Pure digits or digit-heavy
 *   - Repeated single character ("aaaa", "xxx")
 *   - Known keyboard mashes and test words
 *
 * Chinese names are intentionally NOT flagged by length — "王二" is a valid
 * two-character name and should still dedupe normally.
 */
const PLACEHOLDER_WORDS = new Set([
  'test',
  'testing',
  'tester',
  'demo',
  'sample',
  'example',
  'foo',
  'bar',
  'baz',
  'foobar',
  'asdf',
  'asdfg',
  'asdfgh',
  'qwer',
  'qwerty',
  'zxcv',
  'zxcvb',
  'abc',
  'abcd',
  'abcde',
  'xyz',
  'xxx',
  'xxxx',
  'aaa',
  'aaaa',
  'bbb',
  '123',
  '1234',
  '12345',
  '111',
  '000',
  'hello',
  'hi',
  'user',
  'anonymous',
  'anon',
  'noname',
  'none',
  'null',
  'undefined',
  'n/a',
  'na',
  'nobody',
  'someone',
]);

export function isPlaceholderName(raw: string): boolean {
  const n = normalizeName(raw);
  if (!n) return true;
  if (PLACEHOLDER_WORDS.has(n)) return true;
  // Pure digits / mostly digits
  if (/^\d+$/.test(n)) return true;
  // One character repeated (aaaa, xxxx, ----)
  if (/^(.)\1+$/.test(n.replace(/\s+/g, ''))) return true;
  // All-tokens placeholder (e.g. "test test", "asdf asdf")
  const parts = n.split(' ').filter(Boolean);
  if (parts.length > 0 && parts.every((p) => PLACEHOLDER_WORDS.has(p))) return true;
  return false;
}

export function tokens(s: string): string[] {
  const normalized = normalizeName(s);
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

export function jaroSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;

  const matchDistance = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aMatches = new Array<boolean>(a.length).fill(false);
  const bMatches = new Array<boolean>(b.length).fill(false);

  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, b.length);
    for (let j = start; j < end; j++) {
      if (bMatches[j]) continue;
      if (a[i] !== b[j]) continue;
      aMatches[i] = true;
      bMatches[j] = true;
      matches++;
      break;
    }
  }
  if (matches === 0) return 0;

  let transpositions = 0;
  let k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aMatches[i]) continue;
    while (!bMatches[k]) k++;
    if (a[i] !== b[k]) transpositions++;
    k++;
  }
  transpositions = transpositions / 2;

  return (matches / a.length + matches / b.length + (matches - transpositions) / matches) / 3;
}

export function jaroWinkler(a: string, b: string, p = 0.1): number {
  const jaro = jaroSimilarity(a, b);
  let prefix = 0;
  const maxPrefix = Math.min(4, a.length, b.length);
  for (let i = 0; i < maxPrefix; i++) {
    if (a[i] === b[i]) prefix++;
    else break;
  }
  return jaro + prefix * p * (1 - jaro);
}

export interface FuzzyMatch {
  score: number;
  reason: 'exact' | 'substring' | 'token' | 'similar';
}

/**
 * Score the similarity between a user-typed query and a candidate's names
 * (canonicalName + aliases). Returns null when below the threshold.
 */
export function scoreCandidate(
  query: string,
  names: string[],
  threshold = 0.85,
): FuzzyMatch | null {
  const q = normalizeName(query);
  if (!q) return null;

  let best: FuzzyMatch | null = null;
  const qTokens = new Set(tokens(q));

  for (const raw of names) {
    const n = normalizeName(raw);
    if (!n) continue;
    if (n === q) return { score: 1, reason: 'exact' };
    if (n.includes(q) || q.includes(n)) {
      const s = Math.min(q.length, n.length) / Math.max(q.length, n.length);
      const score = 0.9 + 0.1 * s;
      if (!best || score > best.score) best = { score, reason: 'substring' };
      continue;
    }
    const nTokens = new Set(tokens(n));
    const overlap = [...qTokens].filter((x) => nTokens.has(x));
    if (overlap.length > 0) {
      const score = 0.8 + 0.1 * (overlap.length / Math.max(qTokens.size, nTokens.size));
      if (!best || score > best.score) best = { score, reason: 'token' };
      continue;
    }
    const jw = jaroWinkler(q, n);
    if (jw >= threshold && (!best || jw > best.score)) {
      best = { score: jw, reason: 'similar' };
    }
  }
  return best;
}
