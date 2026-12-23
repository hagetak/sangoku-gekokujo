/**
 * 最終覇業値（企画書 §3）
 *   覇業値 = floor(兵力 × 官職倍率 × 配下シナジー倍率 × 野望リスク倍率)
 *   配下シナジー倍率 = 配下倍率（1 + Σ(各武将の倍率 - 1)）× 成立した因縁ペア・勢力ボーナスの積
 *   野望リスク倍率 = 1.0 + (野望 / 100) × 1.2
 */
import { FACTION_BONUS, GENERAL_BY_ID, SYNERGIES } from '../data/generals';
import { RANKS } from '../data/world';
import type { Breakdown, GameState, Synergy } from '../types';
import { moraleOf } from './state';

export function activeSynergies(s: Pick<GameState, 'retainers' | 'origin'>): Synergy[] {
  const ids = new Set(s.retainers.map((r) => r.id));
  const out = SYNERGIES.filter((x) => {
    if (x.id === 'yellowsky' && s.origin !== 'yellow') return false;
    return x.members.filter((m) => ids.has(m)).length >= x.need;
  });
  const count: Record<string, number> = {};
  for (const r of s.retainers) {
    const f = GENERAL_BY_ID[r.id].faction;
    count[f] = (count[f] ?? 0) + 1;
  }
  for (const [f, n] of Object.entries(count)) {
    const m = FACTION_BONUS[n];
    if (m) out.push({ id: `faction-${f}`, name: `${f}の結束`, members: [], need: n, mult: m, text: `${f}の将が${n}人` });
  }
  return out;
}

export function ambitionMult(ambition: number) {
  return 1 + (ambition / 100) * 1.2;
}

/** 配下倍率 = 1 + Σ(倍率−1)×士気（忠誠が赤なら半分） */
export function retainerMult(s: Pick<GameState, 'retainers'>) {
  return 1 + s.retainers.reduce((a, r) => a + (GENERAL_BY_ID[r.id].bonus - 1) * moraleOf(r), 0);
}

export function breakdown(s: GameState): Breakdown {
  const synergies = activeSynergies(s);
  const synergyMult = synergies.reduce((a, x) => a * x.mult, 1);
  const rm = retainerMult(s);
  const rankMult = RANKS[s.rank].mult;
  const am = ambitionMult(s.ambition);
  const total = Math.floor(s.troops * rankMult * rm * synergyMult * am);
  return { troops: s.troops, rankMult, synergyMult, retainerMult: rm, ambitionMult: am, synergies, total };
}
