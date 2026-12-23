/** 型の定義。ゲームの計算は src/utils/engine.ts、データは src/data/ にある */

export type Faction = '魏' | '蜀' | '呉' | '群';
export type Rarity = 'N' | 'R' | 'SR' | 'SSR';
/** 忠誠の下がりやすさ（忠義 < 普通 < 野心 < 危険） */
export type Temper = '忠義' | '普通' | '野心' | '危険';

export type OriginId = 'yellow' | 'governor' | 'warrior';
export type EraId = 'yellow' | 'warlords' | 'guandu' | 'chibi' | 'unify';
/** 覚醒モード：魔王・覇道（野望80以上）／聖王・王道（人望80以上） */
export type Mode = 'none' | 'demon' | 'holy';
/** 予告：0 通常 / 1 チャンス / 2 激アツ / 3 超激アツ */
export type Hype = 0 | 1 | 2 | 3;

/** リールの図柄 */
export type SymbolId = 'troop' | 'ribbon' | 'horse' | 'sword' | 'peach' | 'fan' | 'jade' | 'fire';

/** 内部抽選の役（2揃い＝小役、3揃い＝大役） */
export type Role =
  | 'bara'
  | 'troop2'
  | 'troop3'
  | 'ribbon2'
  | 'ribbon3'
  | 'horse2'
  | 'horse3'
  | 'sword2'
  | 'sword3'
  | 'peach2'
  | 'peach3'
  | 'fan2'
  | 'fan3'
  | 'jade3'
  | 'fire3';

/** 武将のパッシブ効果（データ駆動。engine が汎用的に適用する） */
export interface SkillEffects {
  /** 毎年の兵力 +% */
  yearlyTroopPct?: number;
  /** 兵の役（troop2/3）の倍率に掛ける */
  troopRoleMult?: number;
  /** 毎年の人望 / 野望 */
  virtueYearly?: number;
  ambitionYearly?: number;
  /** 抽選の重み補正（役 → 倍率） */
  roleBias?: Partial<Record<Role, number>>;
  /** ほかの配下の忠誠低下を和らげる（1年あたり） */
  loyaltyAura?: number;
  /** 凶（火）の被害を無効化 */
  fireGuard?: boolean;
  /** 最終決戦の戦力倍率 */
  duel?: number;
  /** 禅譲の成功率 +% */
  coup?: number;
}

export interface GeneralDef {
  id: string;
  name: string;
  reading: string;
  faction: Faction;
  rarity: Rarity;
  temper: Temper;
  /** 配下倍率（覇業値に掛かる） */
  bonus: number;
  /** 武力（最終決戦） */
  power: number;
  /** 超大物（強引/説得の2択で出会う） */
  legend?: boolean;
  skillName: string;
  skillText: string;
  skill: SkillEffects;
  /** 図鑑・カットインの一言 */
  quote: string;
}

export interface Synergy {
  id: string;
  name: string;
  /** この中から need 人そろうと成立 */
  members: string[];
  need: number;
  mult: number;
  text: string;
}

/** 配下（ゲーム中の状態） */
export interface Retainer {
  id: string;
  loyalty: number;
  joined: number;
}

export interface RankDef {
  name: string;
  mult: number;
}

/** 伏線（序盤に仕込まれ、数年後に回収される） */
export type KarmaId =
  | 'young_hero'
  | 'spared_rival'
  | 'traitor_rival'
  | 'purge_orphan'
  | 'yellow_kin'
  | 'coalition_friend'
  | 'dongzhuo_plot'
  | 'legend_return'
  | 'jade_held'
  | 'jade_gift'
  | 'fire_boatman'
  | 'taoyuan_oath';

export interface Karma {
  id: KarmaId;
  /** この年以降に回収できる */
  readyAt: number;
  /** 関係する武将（宿敵・裏切り者・再訪する超大物など） */
  gid?: string;
  /** 年表用：仕込んだ年と出来事 */
  planted: number;
  note: string;
  paid?: boolean;
}

/** 年表の1行 */
export interface LogEntry {
  year: number;
  text: string;
  /** ハイライト抽出の重み（大きいほど結果カードに載りやすい） */
  weight: number;
  tag?: 'promote' | 'recruit' | 'choice' | 'karma' | 'rebel' | 'mode' | 'final' | 'disaster' | 'jackpot';
}

export interface GameState {
  seed: number;
  origin: OriginId;
  year: number;
  troops: number;
  rank: number;
  ambition: number;
  virtue: number;
  mode: Mode;
  retainers: Retainer[];
  karma: Karma[];
  log: LogEntry[];
  /** 割り込み2択の回数（最終決戦を除く） */
  interrupts: number;
  /** 謀反で失った武将 */
  betrayals: number;
  /** 登用したことのある武将（図鑑用） */
  met: string[];
  /** 状態フラグ（jade_held / jade_gift / ally / traitor など） */
  flags: string[];
  /** 使った時代の分岐（同じ分岐は1回まで） */
  forks: string[];
  /** 次の年の予告を底上げ（軍師の献策） */
  hypeFloor: Hype;
  /** 最終決戦の結果 */
  final?: FinalResult;
  pending: ChoiceInstance | null;
  done: boolean;
}

export interface Deltas {
  troops: number;
  ambition: number;
  virtue: number;
}

export interface SpinOutcome {
  year: number;
  role: Role;
  symbols: [SymbolId, SymbolId, SymbolId];
  hype: Hype;
  /** 予告の文言 */
  hypeText: string;
  /** 1・2リール目がそろった（3リール目をじらす） */
  reach: boolean;
  /** 一度外れてから復活する演出 */
  revival: boolean;
  title: string;
  text: string;
  before: Deltas;
  after: Deltas;
  promotedTo?: number;
  recruited?: string;
  /** 配下がいっぱいで兵に変えた武将 */
  converted?: string;
  defected: string[];
  modeChange?: Mode;
  /** 伏線を仕込んだ */
  planted?: string;
}

export interface YearEnd {
  eraChanged?: EraId;
  /** 論功行賞での昇進 */
  promotedTo?: number;
}

export type ChoiceKind = 'rebel' | 'legend' | 'jade' | 'era' | 'karma' | 'final';

export interface ChoiceOption {
  key: string;
  label: string;
  /** 効果の一行説明 */
  sub: string;
  /** 成功率（%）。確実なら undefined */
  rate?: number;
  tone: 'ambition' | 'virtue' | 'neutral';
}

export interface ChoiceInstance {
  id: string;
  kind: ChoiceKind;
  title: string;
  text: string;
  /** カットインの絵（武将 id か図柄） */
  gid?: string;
  symbol?: SymbolId;
  options: [ChoiceOption, ChoiceOption];
  /** 警告表示（最終決戦の裏切りなど） */
  warn?: string;
  ctx?: Record<string, string | number>;
}

export interface ChoiceResult {
  ok: boolean;
  /** 判定のある選択肢だったか */
  rolled: boolean;
  rate?: number;
  /** 判定のルーレット値 0..100 */
  roll?: number;
  headline: string;
  text: string;
  promotedTo?: number;
  recruited?: string;
  lost?: string;
}

export interface FinalResult {
  kind: 'coup' | 'battle';
  ok: boolean;
  /** 決戦前の官職 */
  fromRank: number;
  rival?: string;
  /** 土壇場の裏切り */
  betrayer?: string;
}

export interface Breakdown {
  troops: number;
  rankMult: number;
  synergyMult: number;
  retainerMult: number;
  ambitionMult: number;
  synergies: Synergy[];
  total: number;
}

export interface EndingDef {
  id: string;
  name: string;
  /** 図鑑のヒント（未解放時） */
  hint: string;
  text: string;
  tier: 'legend' | 'good' | 'mid' | 'bad';
  secret?: boolean;
  bg: string;
}

export interface PlayRecord {
  id: string;
  date: string;
  score: number;
  ending: string;
  origin: OriginId;
  rank: number;
  retainers: string[];
  daily?: string;
}
