import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import manifest from '../src/data/artManifest.json';
import { CHOICES, ERA_FORK, KARMA_CHOICE } from '../src/data/choices';
import { ENDINGS } from '../src/data/endings';
import { GENERALS, GENERAL_BY_ID, HATE_PAIRS, LEGENDS, SYNERGIES } from '../src/data/generals';
import { HYPE_TABLE, ROLE_INFO, ROLE_WEIGHTS, SLOT_EVENTS, SYMBOLS } from '../src/data/slotEvents';
import { ERAS, GATES, ORIGINS, RANKS } from '../src/data/world';

test('武将は25〜30名・id が重複しない・危険人物がいる', () => {
  assert.ok(GENERALS.length >= 25 && GENERALS.length <= 30);
  assert.equal(new Set(GENERALS.map((g) => g.id)).size, GENERALS.length);
  for (const id of ['lvbu', 'dongzhuo', 'weiyan', 'simayi']) assert.equal(GENERAL_BY_ID[id].temper, '危険');
  assert.deepEqual([...LEGENDS].sort(), ['guanyu', 'lvbu', 'zhouyu', 'zhugeliang']);
});

test('因縁ペアのメンバーはすべて実在する武将', () => {
  for (const s of SYNERGIES) for (const m of s.members) assert.ok(GENERAL_BY_ID[m], `${s.id}: ${m}`);
  for (const h of HATE_PAIRS) assert.ok(GENERAL_BY_ID[h.a] && GENERAL_BY_ID[h.b]);
});

test('スロットの出来事は30種以上・全時代に兵/凶/昇進がある', () => {
  assert.ok(SLOT_EVENTS.length >= 30);
  for (const role of Object.keys(ROLE_WEIGHTS)) assert.ok(SLOT_EVENTS.some((e) => e.roles.includes(role as never)), `${role} の汎用イベントがない`);
  for (const era of ['yellow', 'warlords', 'guandu', 'chibi', 'unify'])
    for (const role of ['troop3', 'fire3', 'ribbon3']) assert.ok(SLOT_EVENTS.some((e) => e.eras?.includes(era as never) && e.roles.includes(role as never)), `${era}/${role}`);
});

test('予告表：超激アツは大役か玉璽だけ', () => {
  for (const [role, t] of Object.entries(HYPE_TABLE)) {
    assert.equal(t.reduce((a, b) => a + b, 0), 100, role);
    if (t[3] > 0) assert.equal(ROLE_INFO[role as keyof typeof ROLE_INFO].count, 3, role);
  }
});

test('2択の参照先が存在する', () => {
  for (const id of [...Object.values(ERA_FORK), ...Object.values(KARMA_CHOICE)]) assert.ok(CHOICES[id!], id);
});

test('天下統一戦は13州・州の主は実在の武将・必要戦力は増えていく', () => {
  assert.equal(GATES.length, 13);
  for (const g of GATES) if (g.boss) assert.ok(GENERAL_BY_ID[g.boss], g.boss);
  for (let i = 1; i < GATES.length; i++) assert.ok(GATES[i].need > GATES[i - 1].need);
});

test('エンディングは10種前後・出身3種・官職6段', () => {
  assert.ok(ENDINGS.length >= 10 && ENDINGS.length <= 14);
  assert.equal(ORIGINS.length, 3);
  assert.deepEqual(
    RANKS.map((r) => r.mult),
    [1, 1.5, 2.5, 4, 7, 15],
  );
});

test('画像マニフェストのファイルが実在し、武将は全員分の絵がある', () => {
  const m = manifest as Record<string, string[]>;
  for (const [kind, keys] of Object.entries(m)) for (const k of keys) assert.ok(existsSync(`public/art/${kind}/${k}.webp`), `${kind}/${k}`);
  for (const g of GENERALS) assert.ok(m.card.includes(g.id), `絵がない: ${g.id}`);
  for (const s of Object.values(SYMBOLS)) assert.ok(m.symbol.includes(s.art), `図柄: ${s.art}`);
  for (const x of [...GATES, ...ERAS]) assert.ok(m.bg.includes(x.bg), `背景: ${x.bg}`);
  for (const e of ENDINGS) assert.ok(m.bg.includes(e.bg), `背景: ${e.bg}`);
});

test('匿名性：vite.config でソースマップを出さず console を消す', () => {
  const v = readFileSync('vite.config.ts', 'utf8');
  assert.match(v, /sourcemap: false/);
  assert.match(v, /dropConsole: true/);
});

test('about のおすすめ：4分類すべてに項目があり、タグの有無でリンクが変わる', async () => {
  const { PROMO_GROUPS, PROMOS, amazonSearch, AMAZON_TAG } = await import('../src/data/promo');
  for (const g of PROMO_GROUPS) assert.ok(PROMOS.some((p) => p.kind === g.kind), g.kind);
  assert.equal(new Set(PROMOS.map((p) => p.q)).size, PROMOS.length);
  assert.equal(AMAZON_TAG, '');
  assert.equal(amazonSearch('三国志', ''), 'https://www.amazon.co.jp/s?k=%E4%B8%89%E5%9B%BD%E5%BF%97');
  assert.ok(amazonSearch('三国志', 'abc-22').endsWith('&tag=abc-22'));
});
