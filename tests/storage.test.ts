import assert from 'node:assert/strict';
import { test } from 'node:test';

// localStorage の簡易モック
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
};

const { saveRecord, loadHall, addToSet, loadSet, KEYS, HALL_LIMIT, saveDailyBest, loadDailyBest, seedFromString } = await import('../src/utils/storage');

test('戦績は上位20件・順位を返す', () => {
  mem.clear();
  for (let i = 0; i < 25; i++) saveRecord({ id: `r${i}`, date: 'd', score: i * 10, ending: 'zenjo', origin: 'yellow', rank: 5, retainers: [] });
  assert.equal(loadHall().length, HALL_LIMIT);
  assert.equal(saveRecord({ id: 'top', date: 'd', score: 9999, ending: 'zenjo', origin: 'yellow', rank: 5, retainers: [] }), 1);
  assert.equal(saveRecord({ id: 'low', date: 'd', score: 1, ending: 'zenjo', origin: 'yellow', rank: 5, retainers: [] }), null);
});

test('壊れたデータでも落ちない', () => {
  mem.set(KEYS.hall, '{broken');
  assert.deepEqual(loadHall(), []);
  mem.set(KEYS.generals, '"x"');
  assert.deepEqual(loadSet(KEYS.generals), []);
});

test('図鑑は新規だけ返す', () => {
  mem.clear();
  assert.deepEqual(addToSet(KEYS.endings, ['a', 'b']), ['a', 'b']);
  assert.deepEqual(addToSet(KEYS.endings, ['b', 'c']), ['c']);
});

test('今日の乱世：日付ごとの自己ベストと種', () => {
  mem.clear();
  assert.equal(saveDailyBest('2026-12-23', 100), true);
  assert.equal(saveDailyBest('2026-12-23', 50), false);
  assert.equal(loadDailyBest('2026-12-23'), 100);
  assert.equal(loadDailyBest('2026-12-24'), 0);
  assert.equal(seedFromString('daily-2026-12-23'), seedFromString('daily-2026-12-23'));
  assert.notEqual(seedFromString('daily-2026-12-23'), seedFromString('daily-2026-12-24'));
});
