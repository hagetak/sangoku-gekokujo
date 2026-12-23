import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHOICES } from '../src/data/choices';
import { ENDINGS, judgeEnding } from '../src/data/endings';
import { RANKS } from '../src/data/world';
import type { GameState, OriginId } from '../src/types';
import { autoChoose } from '../src/utils/ai';
import { MAX_INTERRUPTS, choose, endYear, layout, newGame, roleWeights, spin } from '../src/utils/engine';
import { coupRate } from '../src/utils/final';
import { mulberry32 } from '../src/utils/rng';
import { ambitionMult, breakdown } from '../src/utils/score';
import { addAmbition, addVirtue, recruit, updateMode } from '../src/utils/state';

function play(origin: OriginId, seed: number) {
  const rng = mulberry32(seed);
  let s: GameState = newGame(origin, seed);
  let choices = 0;
  let spins = 0;
  while (!s.done) {
    s = spin(s, rng).state;
    spins++;
    if (s.pending) {
      choices++;
      s = choose(s, autoChoose(s.pending, s), rng).state;
    }
    if (!s.done) s = endYear(s).state;
  }
  return { s, choices, spins };
}

test('10年（スロット10回）で必ず終わり、最終決戦を通る', () => {
  for (let i = 0; i < 300; i++) {
    const { s, spins } = play((['yellow', 'governor', 'warrior'] as const)[i % 3], i + 1);
    assert.equal(spins, 10);
    assert.ok(s.final, '最終決戦の結果がある');
    assert.ok(s.troops >= 100);
    assert.ok(s.retainers.length <= 4);
  }
});

test('2択は最終決戦を含めて3〜4回（割り込みは2〜3回）', () => {
  for (let i = 0; i < 500; i++) {
    const { s, choices } = play('governor', 5000 + i);
    assert.ok(choices >= 3 && choices <= MAX_INTERRUPTS + 1, `choices=${choices}`);
    assert.ok(s.interrupts >= 2 && s.interrupts <= MAX_INTERRUPTS);
  }
});

test('同じ種なら同じ結果（挑戦状・今日の乱世の前提）', () => {
  const a = play('yellow', 4242);
  const b = play('yellow', 4242);
  assert.equal(breakdown(a.s).total, breakdown(b.s).total);
  assert.deepEqual(a.s.log, b.s.log);
});

test('覇業値 = floor(兵力 × 官職 × 配下シナジー × 野望リスク)', () => {
  const s = newGame('governor', 1);
  s.troops = 10000;
  s.rank = 3;
  s.ambition = 50;
  s.retainers = [];
  const bd = breakdown(s);
  assert.equal(bd.total, Math.floor(10000 * RANKS[3].mult * 1 * 1 * 1.6));
  assert.equal(ambitionMult(100), 2.2);
  // 桃園の誓い
  recruit(s, 'liubei', 80);
  recruit(s, 'guanyu', 80);
  recruit(s, 'zhangfei', 80);
  const bd2 = breakdown(s);
  assert.ok(bd2.synergies.some((x) => x.id === 'taoyuan'));
  assert.ok(!bd2.synergies.some((x) => x.id === 'tigers'), '五虎は3人必要（劉備は含まない）');
  assert.ok(bd2.total > bd.total * 2);
});

test('野望と人望は天秤（片方を上げると片方が下がる）、80で覚醒', () => {
  const s = newGame('governor', 1);
  s.virtue = 50;
  addAmbition(s, 40);
  assert.ok(s.virtue < 50);
  s.ambition = 85;
  assert.equal(updateMode(s), 'demon');
  s.ambition = 70;
  assert.equal(updateMode(s), undefined, '65 までは魔王のまま');
  s.ambition = 60;
  addVirtue(s, 0);
  s.virtue = 82;
  updateMode(s);
  assert.equal(s.mode, 'holy');
});

test('役に合わせたリールの出目', () => {
  const rng = mulberry32(9);
  for (let i = 0; i < 200; i++) {
    const [a, b, c] = layout('troop3', rng);
    assert.ok(a === 'troop' && b === 'troop' && c === 'troop');
    const two = layout('peach2', rng);
    assert.equal(two.filter((x) => x === 'peach').length, 2);
    const bara = layout('bara', rng);
    assert.equal(new Set(bara).size, 3);
  }
});

test('丞相になったら印綬3は出ない（皇帝は最終決戦だけ）', () => {
  const s = newGame('governor', 1);
  s.rank = 4;
  assert.equal(roleWeights(s).ribbon3, 0);
});

test('2択は表示した成功率どおりに判定する', () => {
  const s = newGame('governor', 3);
  recruit(s, 'lvbu', 20);
  s.virtue = 100;
  s.mode = 'holy';
  const inst = CHOICES.rebel.build(s, 'lvbu');
  const rate = inst.options[0].rate!;
  assert.equal(rate, 83, '28 + 人望100×0.45 + 聖王20 - 危険10');
  let ok = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const r = choose({ ...s, pending: inst }, 'gamble', mulberry32(i)).result;
    assert.equal(r.rate, rate);
    if (r.ok) ok++;
  }
  assert.ok(Math.abs((ok / N) * 100 - rate) < 4, `実測 ${(ok / N) * 100}%`);
});

test('禅譲の成功率は官職と人望で上がる', () => {
  const s = newGame('governor', 1);
  const low = coupRate(s);
  s.rank = 4;
  s.virtue = 80;
  assert.ok(coupRate(s) > low + 30);
});

test('エンディングはすべて判定先が存在し、皇帝・敗北の両方がある', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 3000; i++) {
    const { s } = play((['yellow', 'governor', 'warrior'] as const)[i % 3], 90000 + i);
    seen.add(judgeEnding(s, breakdown(s)).id);
  }
  for (const id of ['zenjo', 'mikka', 'rakujitsu', 'maou', 'seiou']) assert.ok(seen.has(id), `${id} が出ない`);
  assert.ok(seen.size >= 8, `出たエンディング ${seen.size} 種`);
  assert.equal(new Set(ENDINGS.map((e) => e.id)).size, ENDINGS.length);
});
