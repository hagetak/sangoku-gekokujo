/** AUTO の判断（2択の自動選択）。期待値をざっくり見て、勝ち目のある賭けだけ取る */
import { GENERAL_BY_ID } from '../data/generals';
import type { ChoiceInstance, GameState } from '../types';
import { bondsWith } from './engine';

export function autoChoose(inst: ChoiceInstance, s: GameState): string {
  const [a, b] = inst.options;
  if (inst.kind === 'rebel') return (a.rate ?? 0) >= 50 ? a.key : b.key;
  if (a.rate !== undefined && b.rate !== undefined) return a.rate >= b.rate ? a.key : b.key;
  if (a.rate !== undefined) return a.rate >= 55 ? a.key : b.key;
  if (b.rate !== undefined) return b.rate >= 55 ? b.key : a.key;
  // どちらも確定：いまの道（野望か人望か）に沿う方
  const path = s.ambition > s.virtue ? 'ambition' : 'virtue';
  return a.tone === path ? a.key : b.tone === path ? b.key : a.key;
}

/** AUTO の名将登用：因縁ペアになれる方、次に配下倍率の高い方 */
export function autoPick(offer: [string, string], s: GameState): string {
  const score = (gid: string) => (bondsWith(s, gid) ? 1 : 0) + GENERAL_BY_ID[gid].bonus;
  return score(offer[0]) >= score(offer[1]) ? offer[0] : offer[1];
}
