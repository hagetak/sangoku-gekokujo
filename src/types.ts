/** 型の定義。ゲームの計算は src/utils/engine.ts、データは src/data/ にある */

export type Faction = '魏' | '蜀' | '呉' | '群';
export type Rarity = 'N' | 'R' | 'SR' | 'SSR';
/** 忠誠の下がりやすさ（忠義 < 普通 < 野心 < 危険） */
export type Temper = '忠義' | '普通' | '野心' | '危険';
/** 志：野望派（覇）／人望派（仁）／中立。主君の道との相性で忠誠の下がり方が変わる */
export type Aim = '覇' | '仁' | '中';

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
  /** 天下統一戦の一騎打ち：成功率 +(duel-1)×20% */
  duel?: number;
  /** 天下統一戦の調略：全州の必要戦力 -coup% */
  coup?: number;
}

export interface GeneralDef {
  id: string;
  name: string;
  reading: string;
  faction: Faction;
  rarity: Rarity;
  temper: Temper;
  aim: Aim;
  /** 配下倍率（覇業値に掛かる） */
  bonus: number;
  /** 武力（天下統一戦の一騎打ち・【武】の鍵） */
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
  tag?: 'promote' | 'recruit' | 'choice' | 'karma' | 'rebel' | 'mode' | 'march' | 'disaster' | 'jackpot';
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
  /** 割り込み2択の回数 */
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
  /** 揃えた3つ揃いの役（役札。重複なし） */
  yaku: Role[];
  /** 名将登用の2人（選ぶまでレバーは止まる） */
  offer?: [string, string];
  /** 天下統一戦の結果 */
  march?: MarchResult;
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
  /** 名将登用：2人から選ぶ */
  offer?: [string, string];
  replaced?: string;
  /** 新しく揃えた役札（初めての3つ揃い） */
  newYaku?: Role;
  /** 役札がそろって天運ボーナス */
  yakuBonus?: { count: number; mult: number };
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

export type ChoiceKind = 'rebel' | 'legend' | 'jade' | 'era' | 'karma';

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

/** 天下統一戦：1つの州の結果 */
export interface MarchStep {
  gate: number;
  /** 突破に必要な戦力（鍵・宿敵の補正込み） */
  need: number;
  /** 挑んだときの自軍戦力（覇業値） */
  power: number;
  outcome: 'break' | 'bloodless' | 'duel-win' | 'ally' | 'sacrifice' | 'lose';
  /** 攻略の鍵を持っていた（必要戦力半減） */
  key?: string;
  /** 鍵を果たした配下 */
  keyBy?: string;
  /** 一騎打ちの成功率と出目 */
  rate?: number;
  roll?: number;
  /** この州の主（ボス） */
  boss?: string;
  /** 州に入る前に寝返った配下 */
  betrayer?: string;
  /** 劣勢の州で戦場から逃げた配下（忠誠が低い） */
  fled?: string;
  /** 決死の突撃で散った配下 */
  sacrificed?: string;
  text: string;
}

export interface MarchResult {
  steps: MarchStep[];
  /** 制覇した州の数（0〜13） */
  conquered: number;
  unified: boolean;
  /** 進軍前の官職 */
  rankBefore: number;
  /** 進軍前の予想（何州まで届くか）。予想を大きく覆すと大下剋上 */
  forecast: number;
  /** 敗れた州と、あと何倍の戦力が必要だったか */
  stoppedAt?: number;
  gap?: number;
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
