import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHOICES } from '../src/data/choices';
import { ENDINGS, judgeEnding } from '../src/data/endings';
import { RANKS } from '../src/data/world';
import type { GameState, OriginId } from '../src/types';
import { autoChoose, autoPick } from '../src/utils/ai';
import { MAX_INTERRUPTS, YEARS, choose, endYear, layout, newGame, pickOffer, roleWeights, spin } from '../src/utils/engine';
import { forecast, gateNeed, runMarch } from '../src/utils/march';
import { GATES } from '../src/data/world';
import { mulberry32 } from '../src/utils/rng';
import { ambitionMult, breakdown, retainerMult } from '../src/utils/score';
import { DECAY, RIVAL_AMBITION, addAmbition, addVirtue, decayOf, recruit, updateMode } from '../src/utils/state';

function play(origin: OriginId, seed: number) {
  const rng = mulberry32(seed);
  let s: GameState = newGame(origin, seed);
  let choices = 0;
  let spins = 0;
  for (;;) {
    s = spin(s, rng).state;
    if (s.offer) s = pickOffer(s, autoPick(s.offer, s)).state;
    spins++;
    if (s.pending) {
      choices++;
      s = choose(s, autoChoose(s.pending, s), rng).state;
    }
    if (s.year >= YEARS) break;
    s = endYear(s).state;
  }
  s = runMarch(s, rng).state;
  return { s, choices, spins };
}

test('10年（スロット10回）→ 天下統一戦で必ず終わる', () => {
  for (let i = 0; i < 300; i++) {
    const { s, spins } = play((['yellow', 'governor', 'warrior'] as const)[i % 3], i + 1);
    assert.equal(spins, 10);
    assert.ok(s.done && s.march, '天下統一戦の結果がある');
    assert.ok(s.march!.conquered >= 0 && s.march!.conquered <= GATES.length);
    assert.equal(s.march!.unified, s.rank === 5, '皇帝は天下統一のときだけ');
    assert.ok(s.troops >= 100);
    assert.ok(s.retainers.length <= 4);
  }
});

test('割り込み2択は1プレイ2〜3回', () => {
  for (let i = 0; i < 500; i++) {
    const { s, choices } = play('governor', 5000 + i);
    assert.ok(choices >= 2 && choices <= MAX_INTERRUPTS, `choices=${choices}`);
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

test('天下統一戦：攻略の鍵で必要戦力が半分、州の主が配下なら無血開城', () => {
  const s = newGame('governor', 1);
  s.retainers = [];
  s.virtue = 0;
  s.ambition = 0;
  const base = gateNeed(s, 3).need; // 徐州（呂布）：鍵は武・騎
  recruit(s, 'zhangfei', 80); // 武力98
  const keyed = gateNeed(s, 3);
  assert.equal(keyed.need, Math.round(base / 2));
  assert.equal(keyed.key?.by, 'zhangfei');
  recruit(s, 'lvbu', 80);
  assert.equal(gateNeed(s, 3).bloodless, true);
});

test('天下統一戦：戦力が十分なら13州すべて突破して皇帝、無ければ序盤で止まる', () => {
  const strong = newGame('governor', 1);
  strong.troops = 1e9;
  const r1 = runMarch(strong, mulberry32(1));
  assert.equal(r1.result.unified, true);
  assert.equal(r1.state.rank, 5);
  assert.equal(forecast(strong), 13);
  const weak = newGame('governor', 1);
  weak.troops = 100;
  weak.retainers = [];
  const r2 = runMarch(weak, mulberry32(1));
  assert.ok(r2.result.conquered <= 2);
  assert.ok(r2.result.gap && r2.result.gap > 1);
});

test('予想は判定なしの下限（実際の制覇数は予想を下回りにくい）', () => {
  let under = 0;
  for (let i = 0; i < 300; i++) {
    const rng = mulberry32(i);
    let s = newGame('yellow', i);
    for (;;) {
      s = spin(s, rng).state;
      if (s.offer) s = pickOffer(s, autoPick(s.offer, s)).state;
      if (s.pending) s = choose(s, autoChoose(s.pending, s), rng).state;
      if (s.year >= YEARS) break;
      s = endYear(s).state;
    }
    const fc = forecast(s);
    if (runMarch(s, rng).result.conquered < fc) under++;
  }
  // 寝返りで下回ることはあるが、まれ
  assert.ok(under < 300 * 0.15, `under=${under}`);
});

test('エンディングはすべて判定先が存在し、皇帝・敗北の両方がある', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 3000; i++) {
    const { s } = play((['yellow', 'governor', 'warrior'] as const)[i % 3], 90000 + i);
    seen.add(judgeEnding(s, breakdown(s)).id);
  }
  for (const id of ['rakujitsu', 'rakuyo', 'sanbun', 'maou', 'seiou']) assert.ok(seen.has(id), `${id} が出ない`);
  assert.ok(seen.size >= 8, `出たエンディング ${seen.size} 種`);
  assert.equal(new Set(ENDINGS.map((e) => e.id)).size, ENDINGS.length);
});

test('名将登用は2人から選べ、選んだ方だけが加わる', () => {
  let found = 0;
  for (let i = 0; i < 400 && found < 20; i++) {
    const rng = mulberry32(5000 + i);
    const s = spin(newGame('governor', 5000 + i), rng).state;
    if (!s.offer) continue;
    found++;
    const [a, b] = s.offer;
    assert.notEqual(a, b);
    const r = pickOffer(s, b);
    assert.equal(r.state.offer, undefined);
    assert.ok(r.state.retainers.some((x) => x.id === b));
    assert.ok(!r.state.retainers.some((x) => x.id === a));
    assert.throws(() => pickOffer(r.state, a));
  }
  assert.ok(found >= 10, `offer ${found}`);
});

test('役札：初めての3つ揃いだけが増え、3種で天運ボーナス', () => {
  for (let i = 0; i < 300; i++) {
    const s = play('warrior', 7000 + i).s;
    assert.equal(new Set(s.yaku).size, s.yaku.length);
    assert.ok(!s.yaku.includes('fire3'));
    if (s.yaku.length >= 3) assert.ok(s.log.some((l) => l.text.startsWith('役札3種')));
  }
});

test('志：主君の道と合う者は忠誠が下がりにくく、逆は下がりやすい。野望派どうしは張り合う', () => {
  const base = newGame('governor', 1);
  const mk = (ambition: number, virtue: number, ids: string[]) => ({ ...base, ambition, virtue, mode: 'none' as const, retainers: ids.map((id) => ({ id, loyalty: 70, joined: 0 })) });
  // 覇道寄り：野望派（孫策）は下がりにくく、人望派（孫権）は下がりやすい
  const hawk = mk(60, 20, ['sunce']);
  const dove = mk(60, 20, ['sunquan']);
  assert.ok(decayOf(hawk, hawk.retainers[0]) < DECAY['野心']);
  assert.ok(decayOf(dove, dove.retainers[0]) > DECAY['普通']);
  // 王道寄りなら逆
  const dove2 = mk(20, 60, ['sunquan']);
  assert.ok(decayOf(dove2, dove2.retainers[0]) < DECAY['普通']);
  // 両雄並び立たず
  const two = mk(60, 20, ['sunce', 'machao']);
  assert.equal(decayOf(two, two.retainers[0]) - decayOf(hawk, hawk.retainers[0]), RIVAL_AMBITION);
});

test('士気：忠誠が赤の配下は倍率の上乗せが半分', () => {
  const s = newGame('governor', 1);
  const full = { ...s, retainers: [{ id: 'lvbu', loyalty: 80, joined: 0 }] };
  const low = { ...s, retainers: [{ id: 'lvbu', loyalty: 10, joined: 0 }] };
  assert.equal(retainerMult(full), 2.0);
  assert.equal(retainerMult(low), 1.5);
});

test('逃亡：劣勢の州で忠誠の低い配下が逃げることがあり、逃げた者は配下から消える', () => {
  let fled = 0;
  for (let i = 0; i < 400; i++) {
    const s = play('yellow', 9000 + i).s;
    for (const st of s.march!.steps) {
      if (!st.fled) continue;
      fled++;
      assert.ok(!s.retainers.some((r) => r.id === st.fled));
    }
  }
  assert.ok(fled > 10, `fled ${fled}`);
});
