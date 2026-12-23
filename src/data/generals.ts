import type { GeneralDef, Synergy } from '../types';

/**
 * 登用できる武将（30名）。
 * - bonus: 配下倍率（覇業値に掛かる）。危険人物ほど高いが、忠誠が下がりやすい
 * - aim: 志（覇＝野望派／仁＝人望派／中＝中立）。主君の道と合えば忠誠が下がりにくく、逆なら下がりやすい。野望派どうしは張り合う
 * - temper: 忠誠の下がりやすさ（忠義 1 / 普通 3 / 野心 6 / 危険 10 ポイント/年。engine.ts の DECAY）
 * - legend: 超大物。スロットの「将」3揃い（激アツ以上）で「強引に奪う／礼を尽くす」の2択になる
 */
export const GENERALS: GeneralDef[] = [
  // ── 魏 ──
  { id: 'caocao', name: '曹操', reading: 'そうそう', faction: '魏', rarity: 'SSR', temper: '野心', aim: '覇', bonus: 1.6, power: 78, skillName: '乱世の奸雄', skillText: '毎年 兵力+10%・野望+3', skill: { yearlyTroopPct: 10, ambitionYearly: 3 }, quote: '我、天下の人に背くとも、天下の人をして我に背かしめじ。' },
  { id: 'simayi', name: '司馬懿', reading: 'しばい', faction: '魏', rarity: 'SSR', temper: '危険', aim: '覇', bonus: 1.75, power: 60, skillName: '鷹視狼顧', skillText: '天下統一戦の調略：全州の必要戦力-20%。ただし忠誠が下がりやすい', skill: { coup: 20, roleBias: { ribbon3: 1.3 } }, quote: '機が熟すまで、ただ待つのみ。' },
  { id: 'zhangliao', name: '張遼', reading: 'ちょうりょう', faction: '魏', rarity: 'SR', temper: '普通', aim: '中', bonus: 1.35, power: 92, skillName: '遼来来', skillText: '一騎打ち+8%', skill: { duel: 1.4 }, quote: '八百騎あれば十分だ。' },
  { id: 'xiahoudun', name: '夏侯惇', reading: 'かこうとん', faction: '魏', rarity: 'SR', temper: '忠義', aim: '中', bonus: 1.3, power: 88, skillName: '剛烈', skillText: 'ほかの配下の忠誠低下-3/年', skill: { loyaltyAura: 3 }, quote: '父の精、母の血、捨てるわけにはいかぬ！' },
  { id: 'dianwei', name: '典韋', reading: 'てんい', faction: '魏', rarity: 'R', temper: '忠義', aim: '中', bonus: 1.2, power: 94, skillName: '古の悪来', skillText: '一騎打ち+6%', skill: { duel: 1.3 }, quote: '殿には指一本触れさせん！' },
  { id: 'guojia', name: '郭嘉', reading: 'かくか', faction: '魏', rarity: 'SR', temper: '普通', aim: '中', bonus: 1.35, power: 18, skillName: '鬼才', skillText: '3揃い（大役）が出やすい', skill: { roleBias: { troop3: 1.3, ribbon3: 1.3, horse3: 1.2 } }, quote: '十の勝因あり、十の敗因あり。' },
  // ── 蜀 ──
  { id: 'liubei', name: '劉備', reading: 'りゅうび', faction: '蜀', rarity: 'SSR', temper: '忠義', aim: '仁', bonus: 1.5, power: 72, skillName: '仁徳', skillText: '毎年 人望+5。配下の忠誠低下-2/年', skill: { virtueYearly: 5, loyaltyAura: 2 }, quote: '我ら三人、生まれし日は違えども…' },
  { id: 'guanyu', name: '関羽', reading: 'かんう', faction: '蜀', rarity: 'SSR', temper: '忠義', aim: '仁', bonus: 1.6, power: 97, legend: true, skillName: '武聖', skillText: '一騎打ち+14%・人望+3/年', skill: { duel: 1.7, virtueYearly: 3 }, quote: '関雲長、義によって参る。' },
  { id: 'zhangfei', name: '張飛', reading: 'ちょうひ', faction: '蜀', rarity: 'SR', temper: '普通', aim: '中', bonus: 1.35, power: 98, skillName: '長坂の咆哮', skillText: '兵の役の効果×1.3', skill: { troopRoleMult: 1.3, duel: 1.2 }, quote: '燕人張飛ここにあり！' },
  { id: 'zhaoyun', name: '趙雲', reading: 'ちょううん', faction: '蜀', rarity: 'SR', temper: '忠義', aim: '仁', bonus: 1.4, power: 96, skillName: '一身是胆', skillText: '一騎打ち+8%・忠誠低下-2/年', skill: { duel: 1.4, loyaltyAura: 2 }, quote: '常山の趙子龍、推参！' },
  { id: 'zhugeliang', name: '諸葛亮', reading: 'しょかつりょう', faction: '蜀', rarity: 'SSR', temper: '忠義', aim: '仁', bonus: 1.7, power: 38, legend: true, skillName: '臥龍', skillText: '大役が出やすく、凶を無効化。人望+3/年', skill: { roleBias: { troop3: 1.4, ribbon3: 1.4, horse3: 1.3, jade3: 1.5, fire3: 0.5 }, fireGuard: true, virtueYearly: 3 }, quote: '天下三分の計、ここに。' },
  { id: 'machao', name: '馬超', reading: 'ばちょう', faction: '蜀', rarity: 'SR', temper: '野心', aim: '覇', bonus: 1.4, power: 95, skillName: '錦馬超', skillText: '一騎打ち+10%', skill: { duel: 1.5 }, quote: '西涼の錦、ここに見参。' },
  { id: 'huangzhong', name: '黄忠', reading: 'こうちゅう', faction: '蜀', rarity: 'R', temper: '忠義', aim: '中', bonus: 1.2, power: 90, skillName: '老当益壮', skillText: '毎年 兵力+5%', skill: { yearlyTroopPct: 5 }, quote: '老いてますます盛んなり！' },
  { id: 'pangtong', name: '龐統', reading: 'ほうとう', faction: '蜀', rarity: 'SR', temper: '普通', aim: '中', bonus: 1.4, power: 30, skillName: '鳳雛', skillText: '兵と印綬の大役が出やすい', skill: { roleBias: { troop3: 1.4, ribbon3: 1.3 } }, quote: '連環の計、仕掛けてご覧に入れよう。' },
  { id: 'weiyan', name: '魏延', reading: 'ぎえん', faction: '蜀', rarity: 'R', temper: '危険', aim: '覇', bonus: 1.45, power: 90, skillName: '反骨の相', skillText: '一騎打ち+6%。諸葛亮と同陣だと忠誠が急落', skill: { duel: 1.3 }, quote: '我を殺せる者はおるか！' },
  // ── 呉 ──
  { id: 'sunquan', name: '孫権', reading: 'そんけん', faction: '呉', rarity: 'SR', temper: '普通', aim: '仁', bonus: 1.35, power: 66, skillName: '碧眼児', skillText: '毎年 兵力+7%', skill: { yearlyTroopPct: 7 }, quote: '江東の地、我が手で守る。' },
  { id: 'zhouyu', name: '周瑜', reading: 'しゅうゆ', faction: '呉', rarity: 'SSR', temper: '普通', aim: '中', bonus: 1.65, power: 74, legend: true, skillName: '美周郎', skillText: '兵の大役×1.5・大役が出やすい', skill: { troopRoleMult: 1.5, roleBias: { troop3: 1.3 } }, quote: '東南の風、いまぞ吹け。' },
  { id: 'sunce', name: '孫策', reading: 'そんさく', faction: '呉', rarity: 'SR', temper: '野心', aim: '覇', bonus: 1.45, power: 92, skillName: '小覇王', skillText: '毎年 兵力+8%・野望+3', skill: { yearlyTroopPct: 8, ambitionYearly: 3 }, quote: '江東の小覇王とは俺のことよ！' },
  { id: 'ganning', name: '甘寧', reading: 'かんねい', faction: '呉', rarity: 'R', temper: '野心', aim: '中', bonus: 1.3, power: 90, skillName: '錦帆賊', skillText: '兵の役の効果×1.2', skill: { troopRoleMult: 1.2 }, quote: '鈴の音が聞こえたら、もう遅い。' },
  { id: 'taishici', name: '太史慈', reading: 'たいしじ', faction: '呉', rarity: 'R', temper: '忠義', aim: '仁', bonus: 1.2, power: 91, skillName: '信義の弓', skillText: '一騎打ち+4%', skill: { duel: 1.2 }, quote: '大丈夫たる者、七尺の剣を帯び…' },
  { id: 'luxun', name: '陸遜', reading: 'りくそん', faction: '呉', rarity: 'SR', temper: '忠義', aim: '仁', bonus: 1.4, power: 62, skillName: '火計', skillText: '兵の大役と印綬が出やすい・凶を無効化', skill: { roleBias: { troop3: 1.3, ribbon2: 1.3 }, fireGuard: true }, quote: '書生と侮るなかれ。' },
  { id: 'daqiao', name: '大喬', reading: 'だいきょう', faction: '呉', rarity: 'R', temper: '忠義', aim: '仁', bonus: 1.15, power: 20, skillName: '国色', skillText: '毎年 人望+4', skill: { virtueYearly: 4 }, quote: '花は散っても、また咲きます。' },
  { id: 'xiaoqiao', name: '小喬', reading: 'しょうきょう', faction: '呉', rarity: 'R', temper: '忠義', aim: '仁', bonus: 1.15, power: 22, skillName: '天香', skillText: '桃（人望）の役が出やすい', skill: { roleBias: { peach2: 1.4, peach3: 1.5 } }, quote: '琴の音に、風も止まりますわ。' },
  // ── 群雄 ──
  { id: 'lvbu', name: '呂布', reading: 'りょふ', faction: '群', rarity: 'SSR', temper: '危険', aim: '覇', bonus: 2.0, power: 100, legend: true, skillName: '飛将', skillText: '一騎打ち+24%。董卓と同陣だと忠誠が急落', skill: { duel: 2.2, troopRoleMult: 1.2 }, quote: '人中に呂布あり、馬中に赤兎あり。' },
  { id: 'diaochan', name: '貂蝉', reading: 'ちょうせん', faction: '群', rarity: 'SR', temper: '野心', aim: '中', bonus: 1.3, power: 26, skillName: '閉月', skillText: '将（登用）の役が出やすい', skill: { roleBias: { horse2: 1.4, horse3: 1.5 } }, quote: '月も恥じらい、雲に隠れるでしょう。' },
  { id: 'dongzhuo', name: '董卓', reading: 'とうたく', faction: '群', rarity: 'SR', temper: '危険', aim: '覇', bonus: 1.6, power: 80, skillName: '暴虐', skillText: '毎年 兵力+12%・野望+6', skill: { yearlyTroopPct: 12, ambitionYearly: 6 }, quote: '酒だ、宴だ！逆らう者は斬れ！' },
  { id: 'zhangjiao', name: '張角', reading: 'ちょうかく', faction: '群', rarity: 'R', temper: '野心', aim: '覇', bonus: 1.3, power: 40, skillName: '太平要術', skillText: '兵の役が出やすい・野望+4/年', skill: { roleBias: { troop2: 1.3, troop3: 1.3 }, ambitionYearly: 4 }, quote: '蒼天すでに死す、黄天まさに立つべし。' },
  { id: 'yuanshao', name: '袁紹', reading: 'えんしょう', faction: '群', rarity: 'R', temper: '野心', aim: '覇', bonus: 1.25, power: 70, skillName: '名門', skillText: '印綬の役が出やすい', skill: { roleBias: { ribbon2: 1.4, ribbon3: 1.3 } }, quote: '四世三公の家柄をなめるな。' },
  { id: 'jiaxu', name: '賈詡', reading: 'かく', faction: '群', rarity: 'SR', temper: '危険', aim: '覇', bonus: 1.5, power: 32, skillName: '完殺', skillText: '天下統一戦の調略：全州の必要戦力-12%・凶を無効化', skill: { coup: 12, fireGuard: true }, quote: '策に善悪なし。勝つか負けるかよ。' },
  { id: 'huaxiong', name: '華雄', reading: 'かゆう', faction: '群', rarity: 'N', temper: '普通', aim: '中', bonus: 1.1, power: 84, skillName: '猛将', skillText: '一騎打ち+2%', skill: { duel: 1.1 }, quote: '連合の雑兵ども、まとめてかかってこい！' },
];

export const GENERAL_BY_ID: Record<string, GeneralDef> = Object.fromEntries(GENERALS.map((g) => [g.id, g]));
export const LEGENDS = GENERALS.filter((g) => g.legend).map((g) => g.id);

/** 因縁ペア・勢力シナジー（配下シナジー倍率。成立したものをすべて乗算） */
export const SYNERGIES: Synergy[] = [
  { id: 'taoyuan', name: '桃園の誓い', members: ['liubei', 'guanyu', 'zhangfei'], need: 3, mult: 2.5, text: '劉備・関羽・張飛。生まれし日は違えども' },
  { id: 'fish', name: '水魚の交わり', members: ['liubei', 'zhugeliang'], need: 2, mult: 1.6, text: '劉備と諸葛亮。三顧の礼の果てに' },
  { id: 'phoenix', name: '臥龍鳳雛', members: ['zhugeliang', 'pangtong'], need: 2, mult: 1.6, text: 'どちらか一人を得れば天下が取れる' },
  { id: 'tigers', name: '五虎大将', members: ['guanyu', 'zhangfei', 'zhaoyun', 'machao', 'huangzhong'], need: 3, mult: 1.8, text: '蜀の五虎から3人以上' },
  { id: 'chibi', name: '赤壁の盟', members: ['zhouyu', 'zhugeliang'], need: 2, mult: 1.7, text: '東南の風と火計' },
  { id: 'lianhuan', name: '連環の計', members: ['lvbu', 'diaochan'], need: 2, mult: 1.6, text: '呂布と貂蝉。ただし董卓がいれば呂布は…' },
  { id: 'jiangdong', name: '江東の小覇王', members: ['sunce', 'zhouyu'], need: 2, mult: 1.5, text: '断金の交わり' },
  { id: 'erqiao', name: '江東の二喬', members: ['daqiao', 'xiaoqiao'], need: 2, mult: 1.4, text: '国色の姉妹' },
  { id: 'sunfamily', name: '孫呉の礎', members: ['sunquan', 'sunce', 'zhouyu', 'luxun', 'ganning', 'taishici'], need: 3, mult: 1.4, text: '呉の将から3人以上' },
  { id: 'weiguard', name: '曹魏の盾', members: ['caocao', 'xiahoudun', 'dianwei', 'zhangliao'], need: 2, mult: 1.4, text: '曹操と魏の猛将たち' },
  { id: 'strategists', name: '王佐の才', members: ['guojia', 'jiaxu', 'simayi', 'zhugeliang', 'pangtong', 'zhouyu', 'luxun'], need: 3, mult: 1.5, text: '軍師3人以上' },
  { id: 'tyrant', name: '暴虐の宴', members: ['dongzhuo', 'lvbu', 'huaxiong', 'jiaxu'], need: 2, mult: 1.5, text: '董卓の軍勢' },
  { id: 'yellowsky', name: '黄天の旗', members: ['zhangjiao'], need: 1, mult: 1.3, text: '黄巾の残党出身で張角を得る（出身限定）' },
];

/** 同じ勢力が3人以上で成立する勢力ボーナス */
export const FACTION_BONUS: Record<number, number> = { 3: 1.25, 4: 1.5 };

/** 同陣すると忠誠が急落する組（因縁） */
export const HATE_PAIRS: { a: string; b: string; decay: number; text: string }[] = [
  { a: 'lvbu', b: 'dongzhuo', decay: 18, text: '呂布は董卓を睨んでいる…（連環の計）' },
  { a: 'weiyan', b: 'zhugeliang', decay: 10, text: '諸葛亮は魏延の反骨を見抜いている…' },
  { a: 'simayi', b: 'caocao', decay: 6, text: '曹操は司馬懿の狼顧を警戒している…' },
];

export const RARITY_WEIGHT: Record<string, number> = { N: 6, R: 5, SR: 3, SSR: 1.2 };
