import type { Breakdown, EndingDef, GameState } from '../types';
import { EMPEROR } from './world';

/** マルチエンディング（12種。上から順に判定し、最初に当てはまったもの） */
export const ENDINGS: EndingDef[] = [
  { id: 'taoyuan', name: '桃園の天子', tier: 'legend', secret: true, hint: '三人の義兄弟とともに玉座へ', text: '生まれし日は違えども――桃園の誓いは、ついに天下を結んだ。', bg: 'result-high' },
  { id: 'kouten', name: '黄天当立', tier: 'legend', secret: true, hint: '黄巾の残党が、教祖とともに魔王となって玉座へ', text: '蒼天すでに死す。黄色い旗が、宮城の屋根を埋め尽くした。', bg: 'result-high' },
  { id: 'shiba', name: '司馬の影', tier: 'good', secret: true, hint: '冢虎を懐に抱いたまま即位する', text: '皇帝は笑った。その背で、司馬懿は静かに目を細めていた――三代ののち、天下は晋となる。', bg: 'result-high' },
  { id: 'maou', name: '魔王の天下', tier: 'legend', hint: '野望の果てに玉座へ', text: '逆らう者はもういない。恐怖が、乱世を終わらせた。', bg: 'result-high' },
  { id: 'seiou', name: '仁徳の天子', tier: 'legend', hint: '人望の果てに玉座へ', text: '民は涙を流して新しい天子を迎えた。百年ぶりの太平の世が始まる。', bg: 'result-high' },
  { id: 'gekokujo', name: '大下剋上', tier: 'legend', hint: '太守以下の身から、最後の一手で皇帝へ', text: '昨日までの小役人が、今日は天子。乱世が生んだ、最大の下剋上。', bg: 'result-high' },
  { id: 'zenjo', name: '禅譲の天子', tier: 'good', hint: '禅譲で皇帝に', text: '帝は震える手で玉璽を差し出した。血を流さずに、天下は移った。', bg: 'result-high' },
  { id: 'haou', name: '覇王の天下', tier: 'good', hint: '天下最終決戦に勝って皇帝に', text: '最後の宿敵を討ち、覇王は焼け野原に旗を立てた。', bg: 'result-high' },
  { id: 'uragiri', name: '裏切りの果て', tier: 'bad', hint: '何度も裏切られ、決戦に敗れる', text: '最後に残ったのは、空っぽの陣幕だけだった。', bg: 'result-low' },
  { id: 'inton', name: '臥龍、野に還る', tier: 'mid', hint: '人望が高いまま決戦に敗れる', text: '天下は取れなかった。だが民は、その名を百年語り継いだ。', bg: 'result-mid' },
  { id: 'mikka', name: '三日天下', tier: 'bad', hint: '禅譲クーデターに失敗する', text: '逆賊の汚名とともに、夢は三日で潰えた。', bg: 'result-low' },
  { id: 'rakujitsu', name: '落日の英雄', tier: 'mid', hint: '天下最終決戦に敗れる', text: '夕日の中、英雄は剣を収めた。乱世はまだ続く。', bg: 'result-mid' },
];

export const ENDING_BY_ID = Object.fromEntries(ENDINGS.map((e) => [e.id, e])) as Record<string, EndingDef>;

export function judgeEnding(s: GameState, bd: Breakdown): EndingDef {
  const emperor = s.rank === EMPEROR;
  const ids = s.retainers.map((r) => r.id);
  const pick = (id: string) => ENDING_BY_ID[id];
  if (emperor) {
    if (bd.synergies.some((x) => x.id === 'taoyuan')) return pick('taoyuan');
    if (s.origin === 'yellow' && s.mode === 'demon' && ids.includes('zhangjiao')) return pick('kouten');
    if (ids.includes('simayi')) return pick('shiba');
    if (s.mode === 'demon') return pick('maou');
    if (s.mode === 'holy') return pick('seiou');
    if ((s.final?.fromRank ?? 5) <= 2) return pick('gekokujo');
    return pick(s.final?.kind === 'coup' ? 'zenjo' : 'haou');
  }
  if (s.betrayals >= 2) return pick('uragiri');
  if (s.virtue >= 70) return pick('inton');
  return pick(s.final?.kind === 'coup' ? 'mikka' : 'rakujitsu');
}

/** 覇業値の称号（結果カードの大見出し） */
export const TITLES: { min: number; name: string }[] = [
  { min: 1e9, name: '神話' },
  { min: 1e8, name: '天下人' },
  { min: 2e7, name: '覇者' },
  { min: 4e6, name: '大英雄' },
  { min: 1e6, name: '一国の主' },
  { min: 2e5, name: '群雄' },
  { min: 0, name: '地方豪族' },
];
export const titleFor = (score: number) => TITLES.find((t) => score >= t.min)!.name;
