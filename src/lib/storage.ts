import type { AppData, Profile } from '../types';
import { todayISO } from './date';

export const STORAGE_KEY = 'foodkard.data.v1';

export const DEFAULT_PROFILE: Profile = {
  name: '小食',
  sex: 'female',
  age: 28,
  heightCm: 165,
  startWeightKg: 62,
  targetWeightKg: 55,
  activity: 'light',
  goal: 'lose',
  weeklyPaceKg: 0.5,
  createdAt: todayISO(),
};

export function createDefaultData(): AppData {
  return {
    version: 1,
    onboarded: false,
    profile: { ...DEFAULT_PROFILE },
    profileUpdatedAt: 0,
    entries: [],
    weights: [],
    deletedEntries: {},
    deletedWeights: {},
  };
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const defaults = createDefaultData();
    return {
      version: 1,
      onboarded: Boolean(parsed.onboarded),
      profile: { ...defaults.profile, ...(parsed.profile || {}) },
      profileUpdatedAt: typeof parsed.profileUpdatedAt === 'number' ? parsed.profileUpdatedAt : 0,
      entries: Array.isArray(parsed.entries) ? parsed.entries.filter(isValidEntry) : [],
      weights: Array.isArray(parsed.weights) ? parsed.weights.filter(isValidWeight) : [],
      deletedEntries: readTombstones(parsed.deletedEntries),
      deletedWeights: readTombstones(parsed.deletedWeights),
    };
  } catch {
    return createDefaultData();
  }
}

export function saveData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('保存本地数据失败', error);
  }
}

export function exportData(data: AppData): void {
  const blob = new Blob(
    [JSON.stringify({ app: 'haohaochifan', exportedAt: new Date().toISOString(), ...data }, null, 2)],
    { type: 'application/json' },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `haohaochifan-${todayISO()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function parseImport(raw: string): AppData {
  const parsed = JSON.parse(raw) as Partial<AppData>;
  if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
    throw new Error('文件格式不正确');
  }
  const defaults = createDefaultData();
  return {
    version: 1,
    onboarded: true,
    profile: { ...defaults.profile, ...parsed.profile },
    profileUpdatedAt: typeof parsed.profileUpdatedAt === 'number' ? parsed.profileUpdatedAt : 0,
    entries: Array.isArray(parsed.entries) ? parsed.entries.filter(isValidEntry) : [],
    weights: Array.isArray(parsed.weights) ? parsed.weights.filter(isValidWeight) : [],
    deletedEntries: readTombstones(parsed.deletedEntries),
    deletedWeights: readTombstones(parsed.deletedWeights),
  };
}

function isValidEntry(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.date === 'string' &&
    typeof entry.name === 'string' &&
    typeof entry.kcal === 'number' &&
    typeof entry.grams === 'number'
  );
}

function readTombstones(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [id, timestamp] of Object.entries(value)) {
    if (typeof id === 'string' && id && Number.isFinite(Number(timestamp))) {
      result[id] = Number(timestamp);
    }
  }
  return result;
}

function isValidWeight(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.date === 'string' && typeof entry.kg === 'number';
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
