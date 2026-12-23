/**
 * ゲーム進行の中心（純粋関数）。UI・シミュレーション・テストが同じものを使う。
 *
 *   newGame → [spin → (choose) → endYear] × 9 → 10年目は spin → (choose) → runMarch（天下統一戦・march.ts）→ done
 *
 * 乱数は引数の rng だけを使う（同じ種なら同じ乱世になる）。
 */
import { CHOICES, ERA_FORK, KARMA_CHOICE } from '../data/choices';
import { GENERAL_BY_ID, GENERALS, LEGENDS, RARITY_WEIGHT, SYNERGIES } from '../data/generals';
import { HYPE_TABLE, HYPE_TEXTS, REEL_STRIP, ROLE_INFO, ROLE_WEIGHTS, SLOT_EVENTS, type SlotEvent } from '../data/slotEvents';
import { MERIT_THRESHOLD, ORIGIN_BY_ID, SLOT_RANK_CAP, eraOf } from '../data/world';
import type { ChoiceInstance, ChoiceResult, GameState, Hype, OriginId, Role, SpinOutcome, SymbolId, YearEnd } from '../types';
import { pickWeighted, type Rng } from './rng';
import {
  LOYALTY_RED,
  MAX_RETAINERS,
  addAmbition,
  addTroops,
  addVirtue,
  changeLoyaltyAll,
  cloneState,
  decayOf,
  gname,
  has,
  log,
  mulTroops,
  plant,
  promote,
  rankName,
  recruit,
  removeRetainer,
  updateMode,
} from './state';

export const YEARS = 10;
/** 割り込み2択の上限と、最低限出す回数 */
export const MAX_INTERRUPTS = 3;
export const MIN_INTERRUPTS = 2;

/** 役札：揃えられる3つ揃い（凶は除く）と、集めた種類の数で入る天運ボーナス（兵力×） */
export const YAKU_ROLES: Role[] = ['troop3', 'ribbon3', 'horse3', 'sword3', 'peach3', 'fan3', 'jade3'];
export const YAKU_BONUS: Record<number, number> = { 3: 1.1, 4: 1.2, 5: 1.5 };

export function newGame(origin: OriginId, seed: number): GameState {
  const o = ORIGIN_BY_ID[origin];
  const s: GameState = {
    seed,
    origin,
    year: 1,
    troops: o.troops,
    rank: 0,
    ambition: o.ambition,
    virtue: o.virtue,
    mode: 'none',
    retainers: [],
    karma: [],
    log: [],
    interrupts: 0,
    betrayals: 0,
    met: [],
    flags: [],
    forks: [],
    hypeFloor: 0,
    yaku: [],
    pending: null,
    done: false,
  };
  // 旗揚げの仲間（N・R の忠義/普通の将から1人）
  const mates = GENERALS.filter((g) => (g.rarity === 'N' || g.rarity === 'R') && (g.temper === '忠義' || g.temper === '普通'));
  const mate = mates[seed % mates.length];
  recruit(s, mate.id, 80);
  log(s, `${o.name}として旗揚げ。${mate.name}が最初の仲間に`, 3);
  return s;
}

/** 内部抽選の重み（出身・配下・モード・時代・官職で補正） */
export function roleWeights(s: GameState): Record<Role, number> {
  const w = { ...ROLE_WEIGHTS };
  const mul = (r: Role, m: number) => (w[r] *= m);
  for (const [r, m] of Object.entries(ORIGIN_BY_ID[s.origin].bias)) mul(r as Role, m ?? 1);
  for (const x of s.retainers) for (const [r, m] of Object.entries(GENERAL_BY_ID[x.id].skill.roleBias ?? {})) mul(r as Role, m ?? 1);
  if (s.mode === 'demon') {
    mul('sword2', 1.3);
    mul('sword3', 1.3);
    mul('fire3', 1.5);
  } else if (s.mode === 'holy') {
    mul('horse3', 1.4);
    mul('ribbon3', 1.5);
    mul('peach2', 1.2);
    mul('fire3', 0.6);
  }
  const era = eraOf(s.year).id;
  if (era === 'yellow') mul('troop2', 1.2);
  if (era === 'chibi') mul('fire3', 1.2);
  // 丞相まで上がったら印綬3は恩賞（ribbon2）に回す
  if (s.rank >= SLOT_RANK_CAP) {
    w.ribbon2 += w.ribbon3;
    w.ribbon3 = 0;
  }
  // 予告の底上げ：その段階以上の予告が出る役だけに絞る（重みは出やすさで按分）
  if (s.hypeFloor > 0) {
    for (const r of Object.keys(w) as Role[]) w[r] *= HYPE_TABLE[r].slice(s.hypeFloor).reduce((a, b) => a + b, 0) / 100;
  }
  return w;
}

function pickHype(role: Role, floor: Hype, rng: Rng): Hype {
  const t = HYPE_TABLE[role];
  const idx = [0, 1, 2, 3].filter((i) => i >= floor && t[i] > 0) as Hype[];
  if (!idx.length) return floor;
  return pickWeighted(idx, (i) => t[i], rng);
}

/** 役に合わせてリールの出目を作る */
export function layout(role: Role, rng: Rng): [SymbolId, SymbolId, SymbolId] {
  const info = ROLE_INFO[role];
  const others = (ex: SymbolId[]) => REEL_STRIP.filter((x) => !ex.includes(x));
  const pick = (arr: SymbolId[]) => arr[Math.floor(rng() * arr.length)];
  if (info.count === 3 && info.symbol) return [info.symbol, info.symbol, info.symbol];
  if (info.count === 2 && info.symbol) {
    const odd = pick(others([info.symbol]));
    // 1・2リール目がそろう（リーチ）配置を多めにして、3リール目でじらす
    const pos = rng() < 0.55 ? 2 : rng() < 0.5 ? 1 : 0;
    const out: SymbolId[] = [info.symbol, info.symbol, info.symbol];
    out[pos] = odd;
    return out as [SymbolId, SymbolId, SymbolId];
  }
  const a = pick(REEL_STRIP);
  const b = pick(others([a]));
  const c = pick(others([a, b]));
  return [a, b, c];
}

function pickEvent(role: Role, s: GameState, rng: Rng): SlotEvent {
  const era = eraOf(s.year).id;
  const fit = SLOT_EVENTS.filter((e) => e.roles.includes(role) && (!e.eras || e.eras.includes(era)) && (!e.origin || e.origin === s.origin));
  const specific = fit.filter((e) => e.eras);
  // 時代の出来事を優先（伏線を仕込めるものはまだ仕込んでいないときだけ）
  const usable = specific.filter((e) => !e.plant || !s.karma.some((k) => k.id === e.plant));
  const pool = usable.length && rng() < 0.85 ? usable : fit.filter((e) => !e.eras);
  return pool.length ? pool[Math.floor(rng() * pool.length)] : SLOT_EVENTS[0];
}

/** スロットで登用する武将（超大物は2択でしか出ない）。聖王モードはSR以上が出やすい */
function pickRecruit(s: GameState, rng: Rng, minor: boolean, except?: string): string | undefined {
  const pool = GENERALS.filter((g) => !g.legend && !has(s, g.id) && g.id !== except && (!minor || g.rarity === 'N' || g.rarity === 'R'));
  if (!pool.length) return undefined;
  return pickWeighted(pool, (g) => RARITY_WEIGHT[g.rarity] * (s.mode === 'holy' && (g.rarity === 'SR' || g.rarity === 'SSR') ? 2 : 1) * (bondsWith(s, g.id) ? BOND_PULL : 1), rng).id;
}

/** 縁引き：いまの配下と因縁ペアになれる武将は出やすい */
export const BOND_PULL = 4;
export function bondsWith(s: GameState, gid: string): boolean {
  const ids = new Set(s.retainers.map((r) => r.id));
  return SYNERGIES.some((x) => x.members.includes(gid) && x.members.some((m) => m !== gid && ids.has(m)));
}

/** 名将登用の結果を反映（配下がいっぱいで新顔の方が弱ければ兵に変える） */
function applyRecruit(d: GameState, gid: string, out: { recruited?: string; converted?: string; replaced?: string }) {
  const g = GENERAL_BY_ID[gid];
  const { joined, replaced } = recruit(d, gid, INITIAL_LOYALTY[g.temper], false);
  if (joined) {
    out.recruited = gid;
    out.replaced = replaced;
    log(d, `${g.name}を登用${replaced ? `（${gname(replaced)}と交代）` : ''}`, g.rarity === 'SSR' ? 7 : g.rarity === 'SR' ? 5 : 3, 'recruit');
  } else {
    out.converted = gid;
    mulTroops(d, 1.15);
  }
}

/** 名将登用の2人のうち、配下がいっぱいのとき誰と交代するか（加われないなら 'troops'） */
export function offerEffect(s: GameState, gid: string): { replaces?: string; toTroops: boolean } {
  if (s.retainers.length < MAX_RETAINERS) return { toTroops: false };
  const w = [...s.retainers].sort((a, b) => GENERAL_BY_ID[a.id].bonus - GENERAL_BY_ID[b.id].bonus || a.loyalty - b.loyalty)[0];
  if (GENERAL_BY_ID[w.id].bonus >= GENERAL_BY_ID[gid].bonus) return { toTroops: true };
  return { replaces: w.id, toTroops: false };
}

/** 名将登用：2人から1人を選ぶ */
export function pickOffer(state: GameState, gid: string): { state: GameState; recruited?: string; converted?: string; replaced?: string } {
  if (!state.offer?.includes(gid)) throw new Error('登用の候補ではない');
  const d = cloneState(state);
  d.offer = undefined;
  const out: { recruited?: string; converted?: string; replaced?: string } = {};
  applyRecruit(d, gid, out);
  return { state: d, ...out };
}

const INITIAL_LOYALTY: Record<string, number> = { 忠義: 85, 普通: 72, 野心: 62, 危険: 55 };

/** 1年分のスロットを回す */
export function spin(state: GameState, rng: Rng): { state: GameState; outcome: SpinOutcome } {
  const d = cloneState(state);
  const before = { troops: d.troops, ambition: d.ambition, virtue: d.virtue };
  const role = pickWeighted(Object.entries(roleWeights(d)) as [Role, number][], ([, w]) => w, rng)[0];
  const hype = pickHype(role, d.hypeFloor, rng);
  d.hypeFloor = 0;
  const symbols = layout(role, rng);
  const info = ROLE_INFO[role];
  const reach = symbols[0] === symbols[1];
  const revival = info.count === 3 && hype >= 2 && rng() < 0.25;
  const ev = pickEvent(role, d, rng);
  const out: SpinOutcome = {
    year: d.year,
    role,
    symbols,
    hype,
    hypeText: HYPE_TEXTS[hype][Math.floor(rng() * HYPE_TEXTS[hype].length)],
    reach,
    revival,
    title: ev.title,
    text: ev.text,
    before,
    after: before,
    defected: [],
  };

  // 税収（官職が上がるほど増える）
  mulTroops(d, 1.08 + 0.02 * d.rank);
  addTroops(d, 300 * (d.rank + 1));

  const trm = d.retainers.reduce((a, r) => a * (GENERAL_BY_ID[r.id].skill.troopRoleMult ?? 1), 1);
  let pendingChoice: { id: string; gid?: string } | null = null;
  switch (role) {
    case 'troop2':
      mulTroops(d, 1 + 0.35 * trm);
      break;
    case 'troop3':
      mulTroops(d, 1 + 0.9 * trm);
      break;
    case 'ribbon2':
      addTroops(d, 600 * (d.rank + 1));
      addVirtue(d, 3);
      break;
    case 'ribbon3': {
      const p = promote(d);
      if (p !== undefined) {
        out.promotedTo = p;
        log(d, `${ev.title}：${rankName(p)}に昇進`, 6 + p, 'promote');
      } else mulTroops(d, 1.3);
      break;
    }
    case 'horse2': {
      const gid = pickRecruit(d, rng, true);
      if (gid && d.retainers.length < MAX_RETAINERS) {
        recruit(d, gid, INITIAL_LOYALTY[GENERAL_BY_ID[gid].temper]);
        out.recruited = gid;
        log(d, `${gname(gid)}が仕官`, 3, 'recruit');
      } else mulTroops(d, 1.1);
      break;
    }
    case 'horse3': {
      const free = LEGENDS.filter((g) => !has(d, g) && !d.karma.some((k) => k.gid === g && !k.paid));
      if (free.length && hype >= 2 && d.interrupts < MAX_INTERRUPTS && rng() < 0.7) {
        const bonded = free.filter((g) => bondsWith(d, g));
        const pool = bonded.length && rng() < 0.8 ? bonded : free;
        pendingChoice = { id: 'legend', gid: pool[Math.floor(rng() * pool.length)] };
        break;
      }
      // 名将登用は2人から選ぶ（pickOffer）。1人しか残っていなければそのまま
      const a = pickRecruit(d, rng, false);
      if (!a) break;
      const b = pickRecruit(d, rng, false, a);
      if (b) {
        d.offer = [a, b];
        out.offer = [a, b];
        break;
      }
      applyRecruit(d, a, out);
      break;
    }
    case 'sword2':
      addAmbition(d, 8);
      break;
    case 'sword3':
      addAmbition(d, 20);
      mulTroops(d, 1.15);
      break;
    case 'peach2':
      addVirtue(d, 8);
      break;
    case 'peach3':
      addVirtue(d, 20);
      changeLoyaltyAll(d, 10);
      break;
    case 'fan2':
      changeLoyaltyAll(d, 12);
      break;
    case 'fan3':
      changeLoyaltyAll(d, 25);
      d.hypeFloor = 2;
      break;
    case 'jade3':
      if (d.interrupts < MAX_INTERRUPTS) pendingChoice = { id: 'jade' };
      else {
        const p = promote(d);
        addAmbition(d, 10);
        out.promotedTo = p;
        log(d, '玉璽を手に入れた', 8, 'jackpot');
      }
      break;
    case 'fire3': {
      const guard = d.retainers.find((r) => GENERAL_BY_ID[r.id].skill.fireGuard);
      if (guard) {
        out.text = `${gname(guard.id)}が災厄を見抜き、被害を防いだ`;
      } else {
        mulTroops(d, d.mode === 'holy' ? 0.85 : 0.7);
        changeLoyaltyAll(d, -8);
        log(d, `${ev.title}：兵が大きく減った`, 4, 'disaster');
      }
      break;
    }
    default:
      break;
  }
  if (ev.plant && plant(d, ev.plant, ev.plant === 'fire_boatman' ? 5 : 2, ev.title)) {
    out.planted = ev.title;
    log(d, `${ev.title}（伏線）`, 3, 'karma');
  }
  if (role === 'troop3' || role === 'sword3' || role === 'peach3') log(d, ev.title, 3);

  // 役札：初めての3つ揃いを集める。3種・5種で天運ボーナス
  if (YAKU_ROLES.includes(role) && !d.yaku.includes(role)) {
    d.yaku.push(role);
    out.newYaku = role;
    const m = YAKU_BONUS[d.yaku.length];
    if (m) {
      mulTroops(d, m);
      out.yakuBonus = { count: d.yaku.length, mult: m };
      log(d, `役札${d.yaku.length}種：天運ボーナス 兵力×${m}`, 5, 'jackpot');
    }
  }

  // 覚醒モード・配下の毎年の効果
  if (d.mode === 'demon') mulTroops(d, 1.25);
  let pct = 0;
  for (const r of d.retainers) {
    const sk = GENERAL_BY_ID[r.id].skill;
    pct += sk.yearlyTroopPct ?? 0;
    if (sk.virtueYearly) addVirtue(d, sk.virtueYearly);
    if (sk.ambitionYearly) addAmbition(d, sk.ambitionYearly);
  }
  if (pct) mulTroops(d, 1 + pct / 100);

  // 忠誠の低下（今年加わった者は下がらない）。0 になったら謀反で離反
  for (const r of [...d.retainers]) {
    if (r.joined === d.year) continue;
    r.loyalty = Math.max(0, r.loyalty - decayOf(d, r));
    if (r.loyalty <= 0) {
      removeRetainer(d, r.id);
      mulTroops(d, 0.75);
      d.betrayals++;
      out.defected.push(r.id);
      plant(d, 'traitor_rival', 99, `${gname(r.id)}が謀反`, r.id);
      log(d, `謀反！${gname(r.id)}が兵を連れて離反`, 8, 'rebel');
    }
  }

  const mc = updateMode(d);
  if (mc) {
    out.modeChange = mc;
    if (mc !== 'none') log(d, mc === 'demon' ? '魔王・覇道モードに覚醒' : '聖王・王道モードに覚醒', 6, 'mode');
  }
  out.after = { troops: d.troops, ambition: d.ambition, virtue: d.virtue };

  d.pending = pendingChoice ? buildChoice(d, pendingChoice.id, pendingChoice.gid) : direct(d, rng);
  if (d.pending) d.interrupts++;
  return { state: d, outcome: out };
}

function buildChoice(s: GameState, id: string, gid?: string): ChoiceInstance {
  return CHOICES[id].build(s, gid);
}

/** 割り込み2択の演出家：謀反 > 伏線回収 > 時代の分岐（最低2回は出す） */
function direct(s: GameState, rng: Rng): ChoiceInstance | null {
  if (s.interrupts >= MAX_INTERRUPTS) return null;
  const red = [...s.retainers].filter((r) => r.loyalty < LOYALTY_RED).sort((a, b) => a.loyalty - b.loyalty)[0];
  if (red) return buildChoice(s, 'rebel', red.id);
  const karma = s.karma.find((k) => !k.paid && k.readyAt <= s.year && KARMA_CHOICE[k.id] && !(k.gid && has(s, k.gid) && k.id !== 'purge_orphan' && k.id !== 'taoyuan_oath') && !(k.id === 'taoyuan_oath' && !has(s, 'liubei')));
  if (karma && rng() < 0.9) return buildChoice(s, KARMA_CHOICE[karma.id]!);
  const fork = ERA_FORK[eraOf(s.year).id];
  if (fork && !s.forks.includes(fork)) {
    const force = (s.year >= 4 && s.interrupts === 0) || (s.year >= 7 && s.interrupts < MIN_INTERRUPTS);
    if (force || rng() < 0.3) {
      s.forks.push(fork);
      return buildChoice(s, fork);
    }
  }
  if (s.year >= 8 && s.interrupts < MIN_INTERRUPTS && karma) return buildChoice(s, KARMA_CHOICE[karma.id]!);
  return null;
}

/** 2択を選ぶ */
export function choose(state: GameState, key: string, rng: Rng): { state: GameState; result: ChoiceResult } {
  const inst = state.pending;
  if (!inst) throw new Error('2択がない');
  const d = cloneState(state);
  d.pending = null;
  const result = CHOICES[inst.id].resolve(d, key, rng, inst);
  updateMode(d);
  return { state: d, result };
}

/** 年の終わり：論功行賞（2・4・6・8年目）と時代の移り変わり */
export function endYear(state: GameState): { state: GameState; info: YearEnd } {
  const d = cloneState(state);
  const info: YearEnd = {};
  if (d.year % 2 === 0 && d.year < YEARS && d.troops >= MERIT_THRESHOLD[d.rank]) {
    const p = promote(d);
    if (p !== undefined) {
      info.promotedTo = p;
      log(d, `論功行賞で${rankName(p)}に昇進`, 5 + p, 'promote');
    }
  }
  const prevEra = eraOf(d.year).id;
  d.year += 1;
  const era = eraOf(d.year).id;
  if (era !== prevEra) info.eraChanged = era;
  return { state: d, info };
}

/** 結果カード用：年表のハイライト（最大5行、年順） */
export function highlights(s: GameState, max = 5) {
  const sorted = s.log
    .map((e, i) => ({ ...e, i }))
    .filter((e) => e.weight >= 4)
    .sort((a, b) => b.weight - a.weight || a.i - b.i);
  const picked: typeof sorted = [];
  for (const e of sorted) {
    if (picked.length >= max) break;
    // 同じ年は2行まで
    if (picked.filter((p) => p.year === e.year).length >= 2) continue;
    picked.push(e);
  }
  return picked.sort((a, b) => a.year - b.year || a.i - b.i);
}
