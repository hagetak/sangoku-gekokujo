/**
 * バランスのシミュレーション（AUTO の判断で N 回遊ぶ）
 *   pnpm sim                    # 4万回・出身はランダム
 *   pnpm sim -- --n 10000 --origin yellow
 */
import { judgeEnding } from '../src/data/endings';
import { autoChoose } from '../src/utils/ai';
import { choose, endYear, newGame, spin } from '../src/utils/engine';
import { mulberry32 } from '../src/utils/rng';
import { breakdown } from '../src/utils/score';
import type { GameState, OriginId } from '../src/types';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const N = Number(arg('n', '40000'));
const ORIGIN = arg('origin', 'random');
const origins: OriginId[] = ['yellow', 'governor', 'warrior'];

export function playAuto(origin: OriginId, seed: number) {
  const rng = mulberry32(seed);
  let s: GameState = newGame(origin, seed);
  let choices = 0;
  const kinds: string[] = [];
  while (!s.done) {
    s = spin(s, rng).state;
    if (s.pending) {
      choices++;
      kinds.push(s.pending.id);
      s = choose(s, autoChoose(s.pending, s), rng).state;
    }
    if (!s.done) s = endYear(s).state;
  }
  const bd = breakdown(s);
  return { s, bd, ending: judgeEnding(s, bd), choices, kinds };
}

const pct = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const fmt = (n: number) => (n >= 1e8 ? `${(n / 1e8).toFixed(2)}億` : n >= 1e4 ? `${(n / 1e4).toFixed(1)}万` : String(Math.round(n)));

const scores: number[] = [];
const troops: number[] = [];
const endings: Record<string, number> = {};
const choiceN: Record<number, number> = {};
const kindN: Record<string, number> = {};
const rankBefore: Record<number, number> = {};
const finals = { coup: 0, coupOk: 0, battle: 0, battleOk: 0 };
let demon = 0, holy = 0, betray = 0, retain = 0, syn = 0;
for (let i = 0; i < N; i++) {
  const origin = ORIGIN === 'random' ? origins[i % 3] : (ORIGIN as OriginId);
  const r = playAuto(origin, 1000 + i);
  scores.push(r.bd.total);
  troops.push(r.s.troops);
  endings[r.ending.name] = (endings[r.ending.name] ?? 0) + 1;
  choiceN[r.choices] = (choiceN[r.choices] ?? 0) + 1;
  for (const k of r.kinds) kindN[k] = (kindN[k] ?? 0) + 1;
  const pre = r.s.log.some((l) => l.tag === 'final') ? r.s.rank : r.s.rank;
  rankBefore[pre] = (rankBefore[pre] ?? 0) + 1;
  if (r.s.final) {
    finals[r.s.final.kind]++;
    if (r.s.final.ok) finals[r.s.final.kind === 'coup' ? 'coupOk' : 'battleOk']++;
  }
  if (r.s.mode === 'demon') demon++;
  if (r.s.mode === 'holy') holy++;
  betray += r.s.betrayals;
  retain += r.s.retainers.length;
  syn += r.bd.synergies.length;
}
scores.sort((a, b) => a - b);
troops.sort((a, b) => a - b);
const P = (n: number) => `${((n / N) * 100).toFixed(1)}%`;
console.log(`N=${N} origin=${ORIGIN}`);
console.log(`覇業値 p10 ${fmt(pct(scores, 0.1))} / p50 ${fmt(pct(scores, 0.5))} / p90 ${fmt(pct(scores, 0.9))} / p99 ${fmt(pct(scores, 0.99))} / max ${fmt(scores[N - 1])}`);
console.log(`兵力   p10 ${fmt(pct(troops, 0.1))} / p50 ${fmt(pct(troops, 0.5))} / p90 ${fmt(pct(troops, 0.9))}`);
console.log(`最終官職: ${Object.entries(rankBefore).map(([k, v]) => `${k}:${P(v)}`).join(' ')}`);
console.log(`決戦: 禅譲 ${P(finals.coup)}（成功 ${((finals.coupOk / Math.max(1, finals.coup)) * 100).toFixed(0)}%） / 天下決戦 ${P(finals.battle)}（成功 ${((finals.battleOk / Math.max(1, finals.battle)) * 100).toFixed(0)}%）`);
console.log(`覚醒(終了時): 魔王 ${P(demon)} / 聖王 ${P(holy)}   平均: 謀反 ${(betray / N).toFixed(2)} / 配下 ${(retain / N).toFixed(2)} / シナジー ${(syn / N).toFixed(2)}`);
console.log(`2択の回数(最終含む): ${Object.entries(choiceN).sort().map(([k, v]) => `${k}回:${P(v)}`).join(' ')}`);
console.log(`2択の種類: ${Object.entries(kindN).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(' / ')}`);
console.log('エンディング:');
for (const [k, v] of Object.entries(endings).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(8, '　')} ${P(v)}`);
