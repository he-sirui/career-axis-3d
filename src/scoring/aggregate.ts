import type { Assessment, Coords, SubjectSummary } from '@/db/schema';

const HALF_LIFE_DAYS = 180;

function clamp11(x: number): number {
  if (x < -1) return -1;
  if (x > 1) return 1;
  return x;
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/**
 * Dispersion = root-mean-square of per-axis std-dev. Values are in [-1, 1],
 * so the worst case is sqrt(3) ≈ 1.73. We normalize to [0, 1] by dividing by
 * sqrt(3) * 0.5 (since the typical spread we expect is much smaller than the
 * absolute extreme).
 */
function dispersion3D(coords: Coords[]): number {
  if (coords.length < 2) return 0;
  const sx = stdDev(coords.map((c) => c.x));
  const sy = stdDev(coords.map((c) => c.y));
  const sz = stdDev(coords.map((c) => c.z));
  const rms = Math.sqrt((sx * sx + sy * sy + sz * sz) / 3);
  return Math.min(1, rms / 0.5);
}

export interface SummarizeOptions {
  now?: number;
}

/**
 * Aggregate a set of assessments belonging to a single (subjectId, source)
 * group into a weighted summary. The caller is responsible for ensuring the
 * measurements share the same (subjectId, source).
 *
 *   weight_i   = confidence_i * exp(-days_i / HALF_LIFE_DAYS)
 *   coords     = Σ(w_i * coords_i) / Σ(w_i)       ← all three axes treated
 *                                                    equally; no Z penalty
 *   dispersion = RMS per-axis std-dev normalized to [0, 1]    (informational)
 *   confidence = tanh(n/5) * mean(confidence_i)   (saturating with n)
 *
 * Z is now a first-class axis (authentic ↔ performative) measured directly
 * by its own questions, so we no longer deduct from it based on cross-time
 * dispersion. Dispersion is still surfaced on the summary for the admin
 * panel as an informational signal.
 */
export function summarizeGroup(
  measurements: Assessment[],
  options: SummarizeOptions = {},
): SubjectSummary | null {
  if (measurements.length === 0) return null;
  const now = options.now ?? Date.now();

  const weights = measurements.map((m) => {
    const days = Math.max(0, (now - m.createdAt) / 86_400_000);
    return m.confidence * Math.exp(-days / HALF_LIFE_DAYS);
  });
  const W = weights.reduce((a, b) => a + b, 0);

  const safeW = W === 0 ? 1 : W;
  const coords: Coords = {
    x: measurements.reduce((a, m, i) => a + weights[i]! * m.coords.x, 0) / safeW,
    y: measurements.reduce((a, m, i) => a + weights[i]! * m.coords.y, 0) / safeW,
    z: measurements.reduce((a, m, i) => a + weights[i]! * m.coords.z, 0) / safeW,
  };

  const disp = dispersion3D(measurements.map((m) => m.coords));

  const avgConfidence = measurements.reduce((a, m) => a + m.confidence, 0) / measurements.length;
  const confidence = Math.tanh(measurements.length / 5) * avgConfidence;

  return {
    subjectId: measurements[0]!.subjectId!,
    source: measurements[0]!.source,
    coords,
    dispersion: disp,
    confidence,
    count: measurements.length,
    latestAt: Math.max(...measurements.map((m) => m.createdAt)),
  };
}

/**
 * Bucket an arbitrary list of assessments by (subjectId, source) and produce
 * one summary per bucket. Assessments without a subjectId are skipped — they
 * are anonymous and have nothing to aggregate over.
 */
export function summarizeAll(
  assessments: Assessment[],
  options: SummarizeOptions = {},
): SubjectSummary[] {
  const buckets = new Map<string, Assessment[]>();
  for (const a of assessments) {
    if (!a.subjectId) continue;
    const key = `${a.subjectId}::${a.source}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(a);
    else buckets.set(key, [a]);
  }
  const result: SubjectSummary[] = [];
  for (const list of buckets.values()) {
    const s = summarizeGroup(list, options);
    if (s) result.push(s);
  }
  return result;
}

/**
 * How closely self- and observer-summaries agree on the X/Y position of the
 * same subject. Returns a scalar in [0, 1]:
 *   1  = self and observer place the person at the same (x, y)
 *   0  = they disagree maximally
 *
 * This is surfaced in the admin panel as a secondary signal: if a person's
 * self-view differs wildly from how peers see them, that gap is itself a
 * meaningful observation separate from the three main axes.
 */
export function selfOtherAgreement(self: SubjectSummary, observer: SubjectSummary): number {
  const dx = self.coords.x - observer.coords.x;
  const dy = self.coords.y - observer.coords.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const normDist = Math.min(1, dist / 2); // x and y each ∈ [-1, 1] so max dist is 2√2
  return clamp11(1 - normDist);
}

/**
 * Map a coord to one of the 8 octant labels. Each component is bucketed
 * purely by sign. Returned ids match the octants content file.
 */
export function quadrantId(c: Coords): string {
  const x = c.x >= 0 ? '+' : '-';
  const y = c.y >= 0 ? '+' : '-';
  const z = c.z >= 0 ? '+' : '-';
  return `${x}${y}${z}`;
}
