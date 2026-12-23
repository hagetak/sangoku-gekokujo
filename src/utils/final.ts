/** 10年目の最終決戦：禅譲クーデターと天下最終決戦の成功率、宿敵の決め方 */
import { GENERAL_BY_ID } from '../data/generals';
import { RIVALS } from '../data/world';
import type { GameState } from '../types';
import { clampRate, has, hasFlag } from './state';

/** 天下決戦の基準戦力（宿敵の power 1.0 あたり） */
export const RIVAL_BASE = 150000;

/** 土壇場で裏切りそうな配下（危険・野心で忠誠40未満のうち最も低い者） */
export function betrayerOf(s: GameState): string | undefined {
  const c = s.retainers
    .filter((r) => r.loyalty < 40 && ['危険', '野心'].includes(GENERAL_BY_ID[r.id].temper))
    .sort((a, b) => a.loyalty - b.loyalty)[0];
  return c?.id;
}

/** 宿敵：裏切り者 > 見逃した宿敵 > 配下にいない最強の群雄 */
export function rivalOf(s: GameState): { id: string; title: string; power: number; grudge: boolean } {
  const grudge = s.karma.find((k) => (k.id === 'traitor_rival' || k.id === 'spared_rival') && k.gid && !k.paid && !has(s, k.gid));
  if (grudge?.gid) {
    const g = GENERAL_BY_ID[grudge.gid];
    const base = RIVALS.find((r) => r.id === g.id)?.power ?? 1.0;
    return { id: g.id, title: `${grudge.id === 'traitor_rival' ? '裏切り者' : '宿敵'}・${g.name}`, power: base + 0.2, grudge: true };
  }
  const free = RIVALS.filter((r) => !has(s, r.id) && !s.met.includes(r.id));
  const pool = free.length ? free : RIVALS.filter((r) => !has(s, r.id));
  const r = [...pool].sort((a, b) => b.power - a.power)[0] ?? RIVALS[0];
  return { ...r, grudge: false };
}

export function armyPower(s: GameState): number {
  let p = s.troops;
  for (const r of s.retainers) p *= GENERAL_BY_ID[r.id].skill.duel ?? 1;
  if (s.origin === 'warrior') p *= 1.5;
  return p;
}

export function coupRate(s: GameState): number {
  const avgLoy = s.retainers.length ? s.retainers.reduce((a, r) => a + r.loyalty, 0) / s.retainers.length : 40;
  let r = -2 + s.rank * 10 + s.virtue * 0.3 + avgLoy * 0.1;
  for (const x of s.retainers) r += GENERAL_BY_ID[x.id].skill.coup ?? 0;
  if (hasFlag(s, 'jade_held')) r += 20;
  if (hasFlag(s, 'jade_gift')) r += 10;
  if (hasFlag(s, 'ally')) r += 10;
  if (s.mode === 'holy') r += 15;
  if (betrayerOf(s)) r -= 15;
  return clampRate(r);
}

export function battleRate(s: GameState): number {
  const rival = rivalOf(s);
  const ratio = armyPower(s) / (RIVAL_BASE * rival.power);
  let r = 50 + 26 * Math.log2(Math.max(ratio, 0.01));
  if (s.mode === 'demon') r += 10;
  if (hasFlag(s, 'ally')) r += 10;
  if (betrayerOf(s)) r -= 15;
  return clampRate(r);
}
