/**
 * バランスのシミュレーション（AUTO の判断で N 回遊ぶ）
 *   pnpm sim                    # 4万回・出身はランダム
 *   pnpm sim -- --n 10000 --origin yellow
 */
import { judgeEnding } from '../src/data/endings';
import { autoChoose, autoPick } from '../src/utils/ai';
import { YEARS, choose, endYear, newGame, pickOffer, spin } from '../src/utils/engine';
import { forecast, runMarch } from '../src/utils/march';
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
  for (;;) {
    s = spin(s, rng).state;
    if (s.offer) s = pickOffer(s, autoPick(s.offer, s)).state;
    if (s.pending) {
      choices++;
      kinds.push(s.pending.id);
      s = choose(s, autoChoose(s.pending, s), rng).state;
    }
    if (s.year >= YEARS) break;
    s = endYear(s).state;
  }
  const pre = breakdown(s).total;
  const fc = forecast(s);
  s = runMarch(s, rng).state;
  const bd = breakdown(s);
  return { s, bd, ending: judgeEnding(s, bd), choices, kinds, pre, fc };
}

const pct = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const fmt = (n: number) => (n >= 1e8 ? `${(n / 1e8).toFixed(2)}億` : n >= 1e4 ? `${(n / 1e4).toFixed(1)}万` : String(Math.round(n)));

const scores: number[] = [];
const troops: number[] = [];
const endings: Record<string, number> = {};
const choiceN: Record<number, number> = {};
const kindN: Record<string, number> = {};
const rankBefore: Record<number, number> = {};
const conq: number[] = [];
const outcomes: Record<string, number> = {};
const keys: Record<string, number> = {};
const pres: number[] = [];
let fcDiff = 0;
const uniFc: Record<number, number> = {};
const modeConq: Record<string, number[]> = { none: [], demon: [], holy: [] };
const yakuN: Record<number, number> = {};
let demon = 0, holy = 0, betray = 0, retain = 0, syn = 0;
for (let i = 0; i < N; i++) {
  const origin = ORIGIN === 'random' ? origins[i % 3] : (ORIGIN as OriginId);
  const r = playAuto(origin, 1000 + i);
  scores.push(r.bd.total);
  troops.push(r.s.troops);
  endings[r.ending.name] = (endings[r.ending.name] ?? 0) + 1;
  choiceN[r.choices] = (choiceN[r.choices] ?? 0) + 1;
  for (const k of r.kinds) kindN[k] = (kindN[k] ?? 0) + 1;
  const m = r.s.march!;
  rankBefore[m.rankBefore] = (rankBefore[m.rankBefore] ?? 0) + 1;
  conq.push(m.conquered);
  yakuN[r.s.yaku.length] = (yakuN[r.s.yaku.length] ?? 0) + 1;
  pres.push(r.pre);
  fcDiff += m.conquered - r.fc;
  if (m.unified) uniFc[r.fc] = (uniFc[r.fc] ?? 0) + 1;
  modeConq[r.s.mode].push(m.conquered);
  for (const st of m.steps) {
    outcomes[st.outcome] = (outcomes[st.outcome] ?? 0) + 1;
    if (st.key) keys[st.key] = (keys[st.key] ?? 0) + 1;
    if (st.betrayer) outcomes.betray = (outcomes.betray ?? 0) + 1;
    if (st.fled) outcomes.fled = (outcomes.fled ?? 0) + 1;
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
pres.sort((a, b) => a - b);
console.log(`進軍前の戦力 p10 ${fmt(pct(pres, 0.1))} / p50 ${fmt(pct(pres, 0.5))} / p90 ${fmt(pct(pres, 0.9))} / p99 ${fmt(pct(pres, 0.99))}`);
console.log(`進軍前の官職: ${Object.entries(rankBefore).map(([k, v]) => `${k}:${P(v)}`).join(' ')}`);
console.log(`役札の種類: ${Object.entries(yakuN).sort(([a], [b]) => +a - +b).map(([k, v]) => `${k}:${P(v)}`).join(" ")}`);
const cd: Record<number, number> = {};
for (const c of conq) cd[c] = (cd[c] ?? 0) + 1;
console.log(`制覇数: ${Object.entries(cd).map(([k, v]) => `${k}:${P(v)}`).join(' ')}`);
console.log(`洛陽到達(8州以上) ${P(conq.filter((c) => c >= 8).length)} / 天下統一 ${P(conq.filter((c) => c === 13).length)} / 平均 ${(conq.reduce((a, b) => a + b, 0) / N).toFixed(2)}州 / 予想との差 +${(fcDiff / N).toFixed(2)}州`);
console.log(`進軍の内訳(1プレイあたり): ${Object.entries(outcomes).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(' / ')}`);
console.log(`天下統一した回の予想: ${Object.entries(uniFc).map(([k, v]) => `${k}州:${v}`).join(' ')}`);
console.log(`モード別の平均制覇: ${Object.entries(modeConq).map(([k, v]) => `${k} ${(v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)).toFixed(2)}（統一 ${((v.filter((c) => c === 13).length / Math.max(1, v.length)) * 100).toFixed(1)}%）`).join(' / ')}`);
console.log(`使われた鍵: ${Object.entries(keys).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(' / ')}`);
console.log(`覚醒(終了時): 魔王 ${P(demon)} / 聖王 ${P(holy)}   平均: 謀反 ${(betray / N).toFixed(2)} / 配下 ${(retain / N).toFixed(2)} / シナジー ${(syn / N).toFixed(2)}`);
console.log(`2択の回数(最終含む): ${Object.entries(choiceN).sort().map(([k, v]) => `${k}回:${P(v)}`).join(' ')}`);
console.log(`2択の種類: ${Object.entries(kindN).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(' / ')}`);
console.log('エンディング:');
for (const [k, v] of Object.entries(endings).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(8, '　')} ${P(v)}`);
