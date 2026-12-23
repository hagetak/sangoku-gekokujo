import type { PlayRecord } from '../types';

const P = 'rgks.';
export const KEYS = {
  generals: `${P}v1.generals`,
  endings: `${P}v1.endings`,
  synergies: `${P}v1.synergies`,
  hall: `${P}v1.hall`,
  plays: `${P}v1.plays`,
  daily: `${P}v1.daily`,
  mute: `${P}mute`,
  auto: `${P}auto`,
  speed: `${P}speed`,
  tutorial: `${P}tutorialDone`,
} as const;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ストレージ不可（プライベートモード等）でも遊べるようにする */
  }
}

/** 図鑑：見たことのある id の集合 */
export function loadSet(key: string): string[] {
  const v = read<unknown>(key, []);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}
/** 追加して、新しく登録された id を返す */
export function addToSet(key: string, ids: string[]): string[] {
  const cur = new Set(loadSet(key));
  const fresh = ids.filter((id) => !cur.has(id));
  if (fresh.length) {
    fresh.forEach((id) => cur.add(id));
    write(key, [...cur]);
  }
  return fresh;
}

export const HALL_LIMIT = 20;
export function loadHall(): PlayRecord[] {
  // 古い版や壊れたデータで画面が落ちないよう、形を確かめてから使う
  const v = read<unknown>(KEYS.hall, []);
  if (!Array.isArray(v)) return [];
  return v.filter((r): r is PlayRecord => !!r && typeof r === 'object' && Number.isFinite((r as PlayRecord).score) && Array.isArray((r as PlayRecord).retainers));
}
/** 記録を追加し、順位（1始まり。圏外なら null）を返す */
export function saveRecord(rec: PlayRecord): number | null {
  const list = [...loadHall(), rec].sort((a, b) => b.score - a.score).slice(0, HALL_LIMIT);
  write(KEYS.hall, list);
  const idx = list.findIndex((r) => r.id === rec.id);
  return idx >= 0 ? idx + 1 : null;
}

export function loadNumber(key: string, fallback: number): number {
  const v = read<unknown>(key, fallback);
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}
export function saveValue(key: string, v: unknown) {
  write(key, v);
}
export function loadValue<T>(key: string, fallback: T): T {
  return read<T>(key, fallback);
}
export function incrementPlays(): number {
  const n = loadNumber(KEYS.plays, 0) + 1;
  write(KEYS.plays, n);
  return n;
}

/** 今日の乱世（日本時間の日付）。同じ日は全員同じ種 */
export function todayJST(): string {
  const d = new Date(Date.now() + 9 * 3600_000);
  return d.toISOString().slice(0, 10);
}
export function seedFromString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** 今日の乱世の自己ベスト */
export function loadDailyBest(day: string): number {
  const v = read<{ day?: string; best?: number }>(KEYS.daily, {});
  return v.day === day && typeof v.best === 'number' ? v.best : 0;
}
export function saveDailyBest(day: string, score: number): boolean {
  const best = loadDailyBest(day);
  if (score <= best) return false;
  write(KEYS.daily, { day, best: score });
  return true;
}
