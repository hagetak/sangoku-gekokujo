import type { Breakdown, EndingDef, GameState } from '../types';

/** マルチエンディング（12種。上から順に判定し、最初に当てはまったもの）。皇帝＝天下統一（13州制覇） */
export const ENDINGS: EndingDef[] = [
  { id: 'taoyuan', name: '桃園の天子', tier: 'legend', secret: true, hint: '三人の義兄弟とともに天下統一', text: '生まれし日は違えども――桃園の誓いは、ついに天下を結んだ。', bg: 'result-high' },
  { id: 'kouten', name: '黄天当立', tier: 'legend', secret: true, hint: '黄巾の残党が、教祖とともに魔王となって天下統一', text: '蒼天すでに死す。黄色い旗が、宮城の屋根を埋め尽くした。', bg: 'result-high' },
  { id: 'shiba', name: '司馬の影', tier: 'legend', secret: true, hint: '冢虎を懐に抱いたまま天下統一', text: '皇帝は笑った。その背で、司馬懿は静かに目を細めていた――三代ののち、天下は晋となる。', bg: 'result-high' },
  { id: 'maou', name: '魔王の天下', tier: 'legend', hint: '魔王・覇道モードで天下統一', text: '逆らう者はもういない。恐怖が、乱世を終わらせた。', bg: 'result-high' },
  { id: 'seiou', name: '仁徳の天子', tier: 'legend', hint: '聖王・王道モードで天下統一', text: '民は涙を流して新しい天子を迎えた。百年ぶりの太平の世が始まる。', bg: 'result-high' },
  { id: 'gekokujo', name: '大下剋上', tier: 'legend', hint: '進軍予想を3州以上うわまわって天下統一', text: '誰もが無理だと笑った。その軍は、十三の州をすべて踏み越えた。乱世最大の下剋上。', bg: 'result-high' },
  { id: 'tenka', name: '天下統一', tier: 'good', hint: '十三州をすべて制する', text: '最後の宿敵を討ち、十三州に一つの旗が翻った。新たな王朝の始まりである。', bg: 'result-high' },
  { id: 'sanbun', name: '天下三分', tier: 'good', hint: '10州以上を制するが、統一には届かない', text: '天下の大半を手にした。だが最後の一角が、どうしても落ちなかった。', bg: 'result-mid' },
  { id: 'rakuyo', name: '帝都の覇者', tier: 'mid', hint: '洛陽を制する（8州以上）', text: '帝を擁し、天下に号令した。統一の夢は、次の世代に託される。', bg: 'result-mid' },
  { id: 'uragiri', name: '裏切りの果て', tier: 'bad', hint: '何度も裏切られ、洛陽に届かない', text: '最後に残ったのは、空っぽの陣幕だけだった。', bg: 'result-low' },
  { id: 'inton', name: '臥龍、野に還る', tier: 'mid', hint: '人望80以上のまま、洛陽に届かない', text: '天下は取れなかった。だが民は、その名を百年語り継いだ。', bg: 'result-mid' },
  { id: 'rakujitsu', name: '群雄の一人', tier: 'bad', hint: '洛陽に届かない', text: '夕日の中、英雄は剣を収めた。乱世はまだ続く。', bg: 'result-low' },
];

export const ENDING_BY_ID = Object.fromEntries(ENDINGS.map((e) => [e.id, e])) as Record<string, EndingDef>;

export function judgeEnding(s: GameState, bd: Breakdown): EndingDef {
  const m = s.march;
  const conquered = m?.conquered ?? 0;
  const ids = s.retainers.map((r) => r.id);
  const pick = (id: string) => ENDING_BY_ID[id];
  if (m?.unified) {
    if (bd.synergies.some((x) => x.id === 'taoyuan')) return pick('taoyuan');
    if (s.origin === 'yellow' && s.mode === 'demon' && ids.includes('zhangjiao')) return pick('kouten');
    if (ids.includes('simayi')) return pick('shiba');
    if (m.forecast <= 10) return pick('gekokujo');
    if (s.mode === 'demon') return pick('maou');
    if (s.mode === 'holy') return pick('seiou');
    return pick('tenka');
  }
  if (conquered >= 10) return pick('sanbun');
  if (conquered >= 8) return pick('rakuyo');
  if (s.betrayals >= 2) return pick('uragiri');
  if (s.virtue >= 80) return pick('inton');
  return pick('rakujitsu');
}

/** 覇業値の称号（結果カードの大見出し） */
export const TITLES: { min: number; name: string }[] = [
  { min: 1e9, name: '神話' },
  { min: 1e8, name: '天下人' },
  { min: 2e7, name: '覇者' },
  { min: 4e6, name: '大英雄' },
  { min: 1e6, name: '一国の主' },
  { min: 2e5, name: '一城の主' },
  { min: 0, name: '地方豪族' },
];
export const titleFor = (score: number) => TITLES.find((t) => score >= t.min)!.name;
