export type Source = 'self' | 'observer';
export type Locale = 'en' | 'zh';
export type Axis = 'x' | 'y' | 'z';

export interface Coords {
  x: number;
  y: number;
  z: number;
}

export interface Subject {
  id: string;
  canonicalName: string;
  aliases: string[];
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Assessment {
  id: string;
  createdAt: number;
  source: Source;
  subjectId?: string;
  observerNote?: string;
  locale: Locale;
  questionnaireVersion: string;
  answers: Record<string, number | string>;
  coords: Coords;
  confidence: number;
}

export interface SubjectSummary {
  subjectId: string;
  source: Source;
  coords: Coords;
  dispersion: number;
  confidence: number;
  count: number;
  latestAt: number;
}

export interface PublicPoint {
  id: string;
  source: Source;
  subjectId?: string;
  coords: Coords;
  confidence: number;
  createdAt: number;
}

export interface SyncJob {
  id: string;
  kind: 'subject' | 'assessment';
  entityId: string;
  createdAt: number;
  lastAttemptAt?: number;
  attempts: number;
  lastError?: string;
}

export interface SettingEntry {
  key: string;
  value: unknown;
}
