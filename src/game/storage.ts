import type { SaveData } from './types.ts';

const STORAGE_KEY = 'hustle_city_save_v1';

const DEFAULT_SAVE: SaveData = {
  money: 120,
  bestScore: 120,
  carTier: 0,
  apartmentTier: 0,
  jobsCompleted: 0,
  dayCount: 1,
  muted: false,
  outfitColor: '#3b82f6',
  capColor: '#ef4444',
  carColor: '#fb923c',
};

let memoryFallback: SaveData = { ...DEFAULT_SAVE };

function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)) {
    return val;
  }
  return fallback;
}

function sanitizeSave(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SAVE };
  }
  const obj = raw as Record<string, unknown>;
  const num = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };
  return {
    money: num(obj.money, DEFAULT_SAVE.money, 0, 10000000),
    bestScore: num(obj.bestScore, DEFAULT_SAVE.bestScore, 0, 100000000),
    carTier: num(obj.carTier, DEFAULT_SAVE.carTier, 0, 2),
    apartmentTier: num(obj.apartmentTier, DEFAULT_SAVE.apartmentTier, 0, 2),
    jobsCompleted: num(obj.jobsCompleted, DEFAULT_SAVE.jobsCompleted, 0, 1000000),
    dayCount: num(obj.dayCount, DEFAULT_SAVE.dayCount, 1, 1000000),
    muted: Boolean(obj.muted),
    outfitColor: sanitizeHexColor(obj.outfitColor, DEFAULT_SAVE.outfitColor),
    capColor: sanitizeHexColor(obj.capColor, DEFAULT_SAVE.capColor),
    carColor: sanitizeHexColor(obj.carColor, DEFAULT_SAVE.carColor),
  };
}

export function loadSaveData(): SaveData {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = sanitizeSave(JSON.parse(raw));
        memoryFallback = parsed;
        return { ...parsed };
      }
    }
  } catch {
    // Fallback to in-memory store when storage is unavailable or blocked
  }
  return { ...memoryFallback };
}

export function persistSaveData(data: SaveData): void {
  const clean = sanitizeSave(data);
  memoryFallback = clean;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Keep silent in-memory fallback so the game never crashes
  }
}

export function resetSaveData(preserveBest = true): SaveData {
  const current = loadSaveData();
  const next: SaveData = {
    ...DEFAULT_SAVE,
    bestScore: preserveBest ? current.bestScore : DEFAULT_SAVE.bestScore,
    muted: current.muted,
    outfitColor: current.outfitColor,
    capColor: current.capColor,
    carColor: current.carColor,
  };
  persistSaveData(next);
  return next;
}
