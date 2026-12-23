import type { EraId, OriginId, RankDef } from '../types';

/** 官職と倍率（企画書 §3 どおり）。皇帝は天下統一（13州制覇）でしか届かない */
export const RANKS: RankDef[] = [
  { name: '無名', mult: 1.0 },
  { name: '校尉', mult: 1.5 },
  { name: '太守', mult: 2.5 },
  { name: '大将軍', mult: 4.0 },
  { name: '丞相', mult: 7.0 },
  { name: '皇帝', mult: 15.0 },
];
export const EMPEROR = 5;
/** スロット・イベントで上がれる上限（丞相） */
export const SLOT_RANK_CAP = 4;

/** 論功行賞（時代の節目＝2・4・6・8年目の終わり）：この兵力以上なら1つ昇進 */
export const MERIT_THRESHOLD = [3000, 9000, 25000, 70000, Infinity, Infinity];

export interface OriginDef {
  id: OriginId;
  name: string;
  catch: string;
  text: string;
  perks: string[];
  troops: number;
  ambition: number;
  virtue: number;
  /** 抽選の重み補正 */
  bias: Partial<Record<string, number>>;
  /** 図柄の絵 */
  art: string;
  color: string;
}

export const ORIGINS: OriginDef[] = [
  {
    id: 'yellow',
    name: '黄巾の残党',
    catch: '数で押す。野望の道',
    text: '蒼天すでに死す。敗れた黄巾の残党を率い、再び天を衝く。',
    perks: ['兵力 2,000 で開始', '野望 +20', '兵の役が出やすい', '天下統一戦：大義の州で「賊軍の汚名」'],
    troops: 1800,
    ambition: 20,
    virtue: 0,
    bias: { troop2: 1.05, troop3: 1.05 },
    art: 'origin-yellow',
    color: '#facc15',
  },
  {
    id: 'governor',
    name: '地方の太守',
    catch: '均衡と人望。王道の道',
    text: '辺境の小さな郡を預かる地方官。民の声を背に、中原を目指す。',
    perks: ['兵力 1,800 で開始', '人望 +15', '印綬（昇進）が出やすい', '天下統一戦：いつでも【仁】の鍵（官軍の大義）'],
    troops: 1800,
    ambition: 0,
    virtue: 15,
    bias: { ribbon2: 1.3, ribbon3: 1.4 },
    art: 'origin-governor',
    color: '#34d399',
  },
  {
    id: 'warrior',
    name: '流浪の猛将',
    catch: '名将を集める。一騎当千',
    text: '戟一本で戦場を渡り歩く無頼の豪傑。腕と縁で天下を取る。',
    perks: ['兵力 2,200 で開始', '将（登用）が出やすく、超大物に強い', '天下統一戦：いつでも【武】の鍵・一騎打ちに強い'],
    troops: 2200,
    ambition: 5,
    virtue: 5,
    bias: { horse2: 1.4, horse3: 1.6 },
    art: 'origin-warrior',
    color: '#f87171',
  },
];
export const ORIGIN_BY_ID = Object.fromEntries(ORIGINS.map((o) => [o.id, o])) as Record<OriginId, OriginDef>;

export interface EraDef {
  id: EraId;
  name: string;
  years: [number, number];
  /** 西暦の目安（演出用） */
  ad: string;
  bg: string;
  tagline: string;
}

export const ERAS: EraDef[] = [
  { id: 'yellow', name: '黄巾の乱', years: [1, 2], ad: '184', bg: 'gate-yellow', tagline: '蒼天すでに死す――乱世の幕が上がる' },
  { id: 'warlords', name: '群雄割拠', years: [3, 4], ad: '190', bg: 'gate-hulao', tagline: '董卓の暴政。群雄が各地に立つ' },
  { id: 'guandu', name: '官渡の戦い', years: [5, 6], ad: '200', bg: 'gate-guandu', tagline: '河北の覇権を懸けた大決戦' },
  { id: 'chibi', name: '赤壁の戦い', years: [7, 8], ad: '208', bg: 'gate-chibi', tagline: '長江を焦がす炎。天下は三つに' },
  { id: 'unify', name: '天下統一', years: [9, 10], ad: '220', bg: 'gate-luoyang', tagline: '玉座はひとつ。最後に立つ者は' },
];

export function eraOf(year: number): EraDef {
  return ERAS.find((e) => year >= e.years[0] && year <= e.years[1]) ?? ERAS[ERAS.length - 1];
}

/** 最後の州の宿敵候補（配下にいない者から選ぶ。power は必要戦力の倍率） */
export const RIVALS: { id: string; title: string; power: number }[] = [
  { id: 'caocao', title: '魏王・曹操', power: 1.15 },
  { id: 'simayi', title: '冢虎・司馬懿', power: 1.1 },
  { id: 'lvbu', title: '飛将・呂布', power: 1.2 },
  { id: 'sunquan', title: '呉王・孫権', power: 1.0 },
  { id: 'liubei', title: '漢中王・劉備', power: 1.0 },
  { id: 'yuanshao', title: '河北の雄・袁紹', power: 0.95 },
  { id: 'dongzhuo', title: '相国・董卓', power: 0.95 },
];

/**
 * 攻略の鍵。持っていればその州の必要戦力が半分になる。
 * 判定は utils/march.ts keyHolder（配下・人望・野望・出身を見る）
 */
export type KeyId = 'bu' | 'chi' | 'jin' | 'ha' | 'sui' | 'ki' | 'kou';
export const KEYS: Record<KeyId, { name: string; text: string }> = {
  bu: { name: '武', text: '武力95以上の将（流浪の猛将はいつでも）' },
  chi: { name: '知', text: '軍師（諸葛亮・龐統・郭嘉・賈詡・司馬懿・周瑜・陸遜）' },
  jin: { name: '仁', text: '人望60以上（地方の太守はいつでも）' },
  ha: { name: '覇', text: '野望60以上' },
  sui: { name: '水', text: '呉の将か、周瑜・諸葛亮・陸遜' },
  ki: { name: '騎', text: '騎馬の名手（呂布・馬超・張遼・趙雲・孫策）' },
  kou: { name: '黄', text: '黄巾の残党の出身か、張角' },
};
export const STRATEGISTS = ['zhugeliang', 'pangtong', 'guojia', 'jiaxu', 'simayi', 'zhouyu', 'luxun'];
export const RIDERS = ['lvbu', 'machao', 'zhangliao', 'zhaoyun', 'sunce'];

export interface GateDef {
  name: string;
  /** 州の主（ボス）。配下にいれば無血開城 */
  boss?: string;
  lord: string;
  /** 突破に必要な戦力 */
  need: number;
  keys: KeyId[];
  bg: string;
  text: string;
}

/** 天下統一戦：13州（最後は宿敵との決戦）。need は pnpm sim で決めた */
export const GATES: GateDef[] = [
  { name: '幽州', lord: '烏桓の騎兵', need: 35000, keys: ['ki'], bg: 'gate-bandit', text: '北の果て、騎馬の民が行く手を阻む' },
  { name: '并州', lord: '黒山賊', need: 70000, keys: ['bu'], bg: 'gate-sishui', text: '山あいの砦に、百万を号する賊が籠もる' },
  { name: '青州', lord: '黄巾の残党', need: 145000, keys: ['kou', 'jin'], bg: 'gate-yellow', text: '飢えた黄巾の残党が、なお黄天の旗を掲げる' },
  { name: '徐州', boss: 'lvbu', lord: '呂布', need: 290000, keys: ['bu', 'ki'], bg: 'gate-hulao', text: '人中の呂布、馬中の赤兎。下邳の城が立ちはだかる' },
  { name: '豫州', lord: '袁術の残党', need: 5.5e5, keys: ['jin'], bg: 'gate-remnant', text: '偽帝の残党が、玉座の夢にすがる' },
  { name: '冀州', boss: 'yuanshao', lord: '袁紹', need: 9.8e5, keys: ['chi'], bg: 'gate-guandu', text: '河北四州を従えた名門の大軍' },
  { name: '兗州', boss: 'caocao', lord: '曹操', need: 1.7e6, keys: ['chi', 'ha'], bg: 'gate-sishui', text: '乱世の奸雄が、許昌で待ち構える' },
  { name: '洛陽', boss: 'dongzhuo', lord: '董卓', need: 3.05e6, keys: ['jin', 'ha'], bg: 'gate-luoyang', text: '帝都。ここを制す者が天下に号令する' },
  { name: '荊州', lord: '劉表', need: 6.4e6, keys: ['chi', 'sui'], bg: 'gate-chibi', text: '天下の要衝。名士が集う豊かな地' },
  { name: '涼州', boss: 'machao', lord: '馬超', need: 1.17e7, keys: ['ki'], bg: 'gate-bandit', text: '西涼の鉄騎が砂塵を巻き上げる' },
  { name: '揚州', boss: 'sunquan', lord: '孫権', need: 2.1e7, keys: ['sui'], bg: 'gate-chibi', text: '長江の天険。江東の水軍が待つ' },
  { name: '益州', boss: 'liubei', lord: '劉備', need: 3.35e7, keys: ['chi', 'jin'], bg: 'gate-shenzhou', text: '蜀の桟道。天険と人の和に守られた国' },
  { name: '天下最終決戦', lord: '宿敵', need: 5.3e7, keys: [], bg: 'result-high', text: '玉座はひとつ。最後に立つ者は――' },
];
export const LUOYANG = 7;
