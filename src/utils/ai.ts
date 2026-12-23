/** AUTO の判断（2択の自動選択）。期待値をざっくり見て、勝ち目のある賭けだけ取る */
import type { ChoiceInstance, GameState } from '../types';

export function autoChoose(inst: ChoiceInstance, s: GameState): string {
  const [a, b] = inst.options;
  if (inst.kind === 'final') {
    // 決戦は兵力×1.5も付くので、差が小さければ決戦を選ぶ
    return (b.rate ?? 0) + 8 >= (a.rate ?? 0) ? b.key : a.key;
  }
  if (inst.kind === 'rebel') return (a.rate ?? 0) >= 50 ? a.key : b.key;
  if (a.rate !== undefined && b.rate !== undefined) return a.rate >= b.rate ? a.key : b.key;
  if (a.rate !== undefined) return a.rate >= 55 ? a.key : b.key;
  if (b.rate !== undefined) return b.rate >= 55 ? b.key : a.key;
  // どちらも確定：いまの道（野望か人望か）に沿う方
  const path = s.ambition > s.virtue ? 'ambition' : 'virtue';
  return a.tone === path ? a.key : b.tone === path ? b.key : a.key;
}
