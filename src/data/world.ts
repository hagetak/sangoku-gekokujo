import type { EraId, OriginId, RankDef } from '../types';

/** 官職と倍率（企画書 §3 どおり）。皇帝は最終決戦（禅譲／天下決戦）でしか届かない */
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
    perks: ['兵力 2,000 で開始', '野望 +20', '兵の役が出やすい'],
    troops: 2000,
    ambition: 20,
    virtue: 0,
    bias: { troop2: 1.15, troop3: 1.15 },
    art: 'origin-yellow',
    color: '#facc15',
  },
  {
    id: 'governor',
    name: '地方の太守',
    catch: '均衡と人望。王道の道',
    text: '辺境の小さな郡を預かる地方官。民の声を背に、中原を目指す。',
    perks: ['兵力 1,500 で開始', '人望 +15', '印綬（昇進）が出やすい'],
    troops: 1500,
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
    perks: ['兵力 1,800 で開始', '将（登用）が出やすく、超大物に強い', '最終決戦の戦力 ×1.5'],
    troops: 1800,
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

/** 最終決戦の宿敵候補（配下にいない者から選ぶ。強さは天下決戦の基準値） */
export const RIVALS: { id: string; title: string; power: number }[] = [
  { id: 'caocao', title: '魏王・曹操', power: 1.15 },
  { id: 'sunquan', title: '呉王・孫権', power: 0.95 },
  { id: 'liubei', title: '漢中王・劉備', power: 1.0 },
  { id: 'simayi', title: '冢虎・司馬懿', power: 1.1 },
  { id: 'lvbu', title: '飛将・呂布', power: 1.25 },
  { id: 'yuanshao', title: '河北の雄・袁紹', power: 0.9 },
  { id: 'dongzhuo', title: '相国・董卓', power: 0.9 },
];
