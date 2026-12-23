import type { EraId, Hype, KarmaId, OriginId, Role, SymbolId } from '../types';

/** リール図柄。art は public/art/symbol/<art>.webp（無ければ漢字の札で表示） */
export const SYMBOLS: Record<SymbolId, { name: string; kanji: string; color: string; art: string; meaning: string }> = {
  troop: { name: '兵', kanji: '兵', color: '#f97316', art: 'troop', meaning: '兵力アップ' },
  ribbon: { name: '印綬', kanji: '印', color: '#a78bfa', art: 'ribbon', meaning: '3つで昇進' },
  horse: { name: '名馬', kanji: '将', color: '#ef4444', art: 'horse', meaning: '武将を登用' },
  sword: { name: '剣', kanji: '覇', color: '#dc2626', art: 'sword', meaning: '野望アップ' },
  peach: { name: '桃', kanji: '仁', color: '#f9a8d4', art: 'peach', meaning: '人望アップ' },
  fan: { name: '羽扇', kanji: '策', color: '#67e8f9', art: 'fan', meaning: '忠誠回復・次の予告UP' },
  jade: { name: '玉璽', kanji: '璽', color: '#facc15', art: 'seal', meaning: '天命。超大当たり' },
  fire: { name: '凶', kanji: '凶', color: '#7c3aed', art: 'fire', meaning: '災厄。兵が減る' },
};

/** 図柄の並び（リールの帯。外れ目を作るときに使う） */
export const REEL_STRIP: SymbolId[] = ['troop', 'sword', 'horse', 'peach', 'ribbon', 'fan', 'troop', 'jade', 'sword', 'peach', 'fire', 'horse'];

export const ROLE_INFO: Record<Role, { symbol: SymbolId | null; count: 0 | 2 | 3; label: string }> = {
  bara: { symbol: null, count: 0, label: 'ハズレ' },
  troop2: { symbol: 'troop', count: 2, label: '兵' },
  troop3: { symbol: 'troop', count: 3, label: '大軍集結' },
  ribbon2: { symbol: 'ribbon', count: 2, label: '恩賞' },
  ribbon3: { symbol: 'ribbon', count: 3, label: '昇進' },
  horse2: { symbol: 'horse', count: 2, label: '仕官' },
  horse3: { symbol: 'horse', count: 3, label: '名将登用' },
  sword2: { symbol: 'sword', count: 2, label: '野心' },
  sword3: { symbol: 'sword', count: 3, label: '覇道' },
  peach2: { symbol: 'peach', count: 2, label: '仁政' },
  peach3: { symbol: 'peach', count: 3, label: '王道' },
  fan2: { symbol: 'fan', count: 2, label: '献策' },
  fan3: { symbol: 'fan', count: 3, label: '神算' },
  jade3: { symbol: 'jade', count: 3, label: '玉璽' },
  fire3: { symbol: 'fire', count: 3, label: '災厄' },
};

/** 役の効果（役表・結果の帯に出す短い説明） */
export const ROLE_EFFECT: Record<Role, string> = {
  bara: '何もなし（税収だけ）',
  troop2: '兵力 ×1.35',
  troop3: '兵力 ×1.9',
  ribbon2: '兵力＋・人望+3',
  ribbon3: '昇進（官職倍率UP）',
  horse2: '武将が1人仕官',
  horse3: '2人から選んで登用／超大物',
  sword2: '野望 +8',
  sword3: '野望 +20・兵力 ×1.15',
  peach2: '人望 +8',
  peach3: '人望 +20・忠誠 +10',
  fan2: '忠誠 +12',
  fan3: '忠誠 +25・次の年は激アツ以上',
  jade3: '天命の2択（超大当たり）',
  fire3: '兵力 ×0.7・忠誠 -8',
};

/** 内部抽選の基本の重み（合計100）。出身・モード・配下・時代で補正する（engine.ts roleWeights） */
export const ROLE_WEIGHTS: Record<Role, number> = {
  bara: 10,
  troop2: 13,
  troop3: 8,
  ribbon2: 5,
  ribbon3: 6,
  horse2: 12,
  horse3: 16,
  sword2: 5,
  sword3: 4,
  peach2: 7,
  peach3: 5,
  fan2: 5,
  fan3: 2.5,
  jade3: 1.2,
  fire3: 4,
};

/**
 * 役ごとの予告の出方 [通常, チャンス, 激アツ, 超激アツ]。
 * 超激アツは玉璽か大役しか出ない（信頼度の高い順に 超激アツ > 激アツ > チャンス）。
 */
export const HYPE_TABLE: Record<Role, [number, number, number, number]> = {
  bara: [80, 17, 3, 0],
  troop2: [70, 25, 5, 0],
  ribbon2: [70, 25, 5, 0],
  horse2: [65, 28, 7, 0],
  sword2: [72, 24, 4, 0],
  peach2: [72, 24, 4, 0],
  fan2: [70, 25, 5, 0],
  troop3: [25, 45, 27, 3],
  sword3: [30, 45, 22, 3],
  peach3: [30, 45, 22, 3],
  fan3: [20, 45, 30, 5],
  horse3: [12, 38, 38, 12],
  ribbon3: [8, 34, 45, 13],
  jade3: [0, 5, 25, 70],
  fire3: [45, 45, 10, 0],
};

export const HYPE_LABEL = ['通常', 'チャンス', '激アツ', '超激アツ'] as const;

/** 予告の文言（段階ごとにランダム） */
export const HYPE_TEXTS: Record<Hype, string[]> = {
  0: [''],
  1: ['伝令が駆けてくる…', '軍旗がはためいた', '遠くで鬨の声が…', '風向きが変わった'],
  2: ['銅鑼が鳴り響く!!', '軍師が羽扇を掲げた!!', '赤い狼煙が上がった!!', '大地が揺れる!!'],
  3: ['天が震える――', '五爪の龍が舞い降りた――', '天命、ここに降る――'],
};

export interface SlotEvent {
  id: string;
  roles: Role[];
  eras?: EraId[];
  origin?: OriginId;
  title: string;
  text: string;
  /** 伏線を仕込む（数年後に回収イベント） */
  plant?: KarmaId;
}

/**
 * スロットの出目に添える時代別の出来事（40種）。効果は役で決まり、ここは物語と伏線。
 * 該当が複数あればランダム、無ければ汎用（eras なし）を使う。
 */
export const SLOT_EVENTS: SlotEvent[] = [
  // ── 黄巾の乱 ──
  { id: 'y_troop_kin', roles: ['troop3'], eras: ['yellow'], origin: 'yellow', title: '黄天の同胞', text: '散った黄巾の同胞が旗のもとへ集った。いつか恩を返すと誓って', plant: 'yellow_kin' },
  { id: 'y_troop_surrender', roles: ['troop2', 'troop3'], eras: ['yellow'], title: '降兵を赦す', text: '降った黄巾兵を斬らずに迎え入れた。川育ちの者が多い', plant: 'fire_boatman' },
  { id: 'y_troop_volunteer', roles: ['troop2'], eras: ['yellow'], title: '義勇兵の募集', text: '高札を立てると、鍬を槍に持ち替えた若者が集まった' },
  { id: 'y_peach_youth', roles: ['peach2', 'peach3'], eras: ['yellow'], title: '行き倒れの若者', text: '白い馬を連れた行き倒れの若者に、粥を分け与えた', plant: 'young_hero' },
  { id: 'y_peach_granary', roles: ['peach3'], eras: ['yellow'], title: '義倉を開く', text: '飢えた民に蔵の米を配った。名が四方に広まる' },
  { id: 'y_sword_bandit', roles: ['sword2', 'sword3'], eras: ['yellow'], title: '山賊を呑む', text: '山賊の頭を一騎討ちで下し、手下ごと配下に加えた' },
  { id: 'y_ribbon', roles: ['ribbon3'], eras: ['yellow'], title: '討伐の功', text: '黄巾討伐の功が朝廷に届き、官位を賜った' },
  { id: 'y_fire', roles: ['fire3'], eras: ['yellow'], title: '疫病', text: '陣中に疫病が広がった。兵が次々と倒れる' },
  // ── 群雄割拠 ──
  { id: 'w_troop_coalition', roles: ['troop3'], eras: ['warlords'], title: '反董卓の檄', text: '洛陽を焼いた董卓への怒りが、各地の兵をこちらへ向かわせた' },
  { id: 'w_troop_refugee', roles: ['troop2'], eras: ['warlords'], title: '流民の帰順', text: '戦火を逃れた流民が、屯田の兵となった' },
  { id: 'w_sword_steal', roles: ['sword3'], eras: ['warlords'], title: '城を奪う', text: '同盟者の留守を突いて、城をひとつ奪い取った' },
  { id: 'w_peach_rescue', roles: ['peach3'], eras: ['warlords'], title: '帝を守る', text: '長安を逃れた帝の一行に、食糧と護衛を差し出した' },
  { id: 'w_ribbon', roles: ['ribbon3'], eras: ['warlords'], title: '州牧に推挙', text: '名士の推挙を受け、さらに上の官位を得た' },
  { id: 'w_fire', roles: ['fire3'], eras: ['warlords'], title: '洛陽炎上', text: '董卓が都を焼いた。巻き込まれた兵糧が灰になる' },
  { id: 'w_peach_orphan', roles: ['peach2'], eras: ['warlords'], title: '戦災孤児', text: '槍を抱えて震える少年を拾い、白馬とともに育てた', plant: 'young_hero' },
  { id: 'w_troop_kin', roles: ['troop2', 'troop3'], eras: ['warlords'], origin: 'yellow', title: '黄巾の残り火', text: '各地に潜む黄巾の同胞から、密かに使者が届いた', plant: 'yellow_kin' },
  { id: 'w_horse_redhare', roles: ['horse3'], eras: ['warlords'], title: '赤兎の噂', text: '人中に呂布あり、馬中に赤兎あり――名将の噂が届く' },
  // ── 官渡の戦い ──
  { id: 'g_troop_wuchao', roles: ['troop3'], eras: ['guandu'], title: '烏巣の焼き討ち', text: '敵の兵糧庫を焼き、寝返った兵がなだれ込んできた' },
  { id: 'g_troop_hebei', roles: ['troop2'], eras: ['guandu'], title: '河北の兵', text: '河北の兵が軍門に下った' },
  { id: 'g_sword_letters', roles: ['sword3'], eras: ['guandu'], title: '内通の書簡', text: '敵陣から内通の書簡が山のように届いた。焼き捨てるか、使うか' },
  { id: 'g_peach_letters', roles: ['peach3'], eras: ['guandu'], title: '書簡を焼く', text: '内通の書簡を読まずに焼いた。将兵の心がひとつになる' },
  { id: 'g_ribbon', roles: ['ribbon3'], eras: ['guandu'], title: '司空の印', text: '大勝の報に、朝廷が重職を用意した' },
  { id: 'g_fire', roles: ['fire3'], eras: ['guandu'], title: '兵糧の欠乏', text: '長い対陣で兵糧が尽きかけた。脱走兵が相次ぐ' },
  // ── 赤壁の戦い ──
  { id: 'c_troop_wind', roles: ['troop3'], eras: ['chibi'], title: '東南の風', text: '風が変わった。火船が敵の大船団を焼き払い、降兵が溢れる' },
  { id: 'c_troop_navy', roles: ['troop2'], eras: ['chibi'], title: '水軍の調練', text: '長江で水軍を鍛え上げた' },
  { id: 'c_sword_chain', roles: ['sword3'], eras: ['chibi'], title: '連環の計', text: '敵の船を鎖でつながせた。あとは火を放つだけだ' },
  { id: 'c_peach_arrows', roles: ['peach3'], eras: ['chibi'], title: '草船借箭', text: '霧の朝、藁の船で十万本の矢を借りた。兵は神算に酔う' },
  { id: 'c_ribbon', roles: ['ribbon3'], eras: ['chibi'], title: '荊州の主', text: '赤壁の勝利で荊州を得て、位がさらに上がった' },
  { id: 'c_fire', roles: ['fire3'], eras: ['chibi'], title: '逆風', text: '風が逆に吹いた。味方の船に火が回る' },
  // ── 天下統一 ──
  { id: 'u_troop_unite', roles: ['troop3'], eras: ['unify'], title: '天下の兵', text: '諸侯が次々と帰順し、旗の数が天を覆った' },
  { id: 'u_troop_levy', roles: ['troop2'], eras: ['unify'], title: '最後の徴兵', text: '最後の決戦に備え、各地から兵が集う' },
  { id: 'u_sword_purge', roles: ['sword3'], eras: ['unify'], title: '九錫を受ける', text: '帝から九錫を受けた。もはや臣下の礼は形だけ' },
  { id: 'u_peach_people', roles: ['peach3'], eras: ['unify'], title: '万民の歓呼', text: '入城すると、民が道を埋めて歓呼した' },
  { id: 'u_ribbon', roles: ['ribbon3'], eras: ['unify'], title: '位人臣を極む', text: '並ぶ者のない地位を得た' },
  { id: 'u_fire', roles: ['fire3'], eras: ['unify'], title: '彗星', text: '凶星が流れた。兵の間に不吉な噂が広がる' },
  // ── 汎用 ──
  { id: 'x_bara', roles: ['bara'], title: '静かな一年', text: '大きな動きはなかった。税と屯田で兵を養う' },
  { id: 'x_bara2', roles: ['bara'], title: '雌伏の時', text: '剣を磨き、時を待つ' },
  { id: 'x_horse2', roles: ['horse2'], title: '仕官の願い', text: '名もなき武人が仕官を願い出た' },
  { id: 'x_horse3', roles: ['horse3'], title: '名将来たる', text: '噂を聞きつけ、名のある将が門を叩いた' },
  { id: 'x_ribbon2', roles: ['ribbon2'], title: '恩賞', text: '朝廷から恩賞の金品が届いた' },
  { id: 'x_sword2', roles: ['sword2'], title: '野心の芽', text: '地図を広げ、隣国を見つめる夜が増えた' },
  { id: 'x_peach2', roles: ['peach2'], title: '善政', text: '税を軽くし、民の暮らしを守った' },
  { id: 'x_fan2', roles: ['fan2'], title: '献策', text: '軍師の献策で、将たちの不満が和らいだ' },
  { id: 'x_fan3', roles: ['fan3'], title: '神算鬼謀', text: '軍師が天の時を読んだ。次の一年は必ず動く', },
  { id: 'x_jade3', roles: ['jade3'], title: '玉璽、見つかる', text: '古井戸の底から、五爪の龍が刻まれた玉璽が現れた' },
  { id: 'x_sword3', roles: ['sword3'], title: '覇道', text: '逆らう者を力でねじ伏せた' },
  { id: 'x_peach3', roles: ['peach3'], title: '王道', text: '仁の名が天下に響いた' },
  { id: 'x_troop2', roles: ['troop2'], title: '兵が集う', text: '旗のもとに兵が集まった' },
  { id: 'x_troop3', roles: ['troop3'], title: '大軍集結', text: '各地から大軍が駆けつけた' },
  { id: 'x_ribbon3', roles: ['ribbon3'], title: '昇進', text: '功績が認められ、位が上がった' },
  { id: 'x_fire3', roles: ['fire3'], title: '災厄', text: '天災が続き、兵が逃げ出した' },
];
