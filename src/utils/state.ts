/**
 * ゲーム状態を書き換える小さな部品（engine.ts と data/choices.ts が使う）。
 * どれも「下書き（clone 済みの GameState）」を直接書き換える。
 */
import { GENERAL_BY_ID, HATE_PAIRS } from '../data/generals';
import { RANKS, SLOT_RANK_CAP } from '../data/world';
import type { Aim, GameState, KarmaId, LogEntry, Mode, Retainer, Temper } from '../types';
import type { Rng } from './rng';

export const MAX_RETAINERS = 4;
/** 忠誠の色の境目：緑 60以上 / 黄 30〜59 / 赤 30未満（謀反寸前） */
export const LOYALTY_RED = 30;
export const LOYALTY_YELLOW = 60;
/** 1年あたりの忠誠低下（性格別） */
export const DECAY: Record<Temper, number> = { 忠義: 1, 普通: 3, 野心: 6, 危険: 10 };

export const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
export const clampRate = (n: number) => Math.round(clamp(n, 5, 95));

export function cloneState(s: GameState): GameState {
  return {
    ...s,
    retainers: s.retainers.map((r) => ({ ...r })),
    karma: s.karma.map((k) => ({ ...k })),
    log: [...s.log],
    met: [...s.met],
    flags: [...s.flags],
    forks: [...s.forks],
    yaku: [...s.yaku],
    offer: s.offer,
    pending: s.pending,
    march: s.march,
  };
}

/** 野望と人望は天秤：片方を上げると、もう片方が少し下がる */
export function addAmbition(d: GameState, n: number) {
  d.ambition = clamp(d.ambition + n);
  if (n > 0) d.virtue = clamp(d.virtue - n * 0.35);
}
export function addVirtue(d: GameState, n: number) {
  d.virtue = clamp(d.virtue + n);
  if (n > 0) d.ambition = clamp(d.ambition - n * 0.35);
}
export function mulTroops(d: GameState, m: number) {
  d.troops = Math.max(100, Math.round(d.troops * m));
}
export function addTroops(d: GameState, n: number) {
  d.troops = Math.max(100, Math.round(d.troops + n));
}

/** 昇進。上限（既定は丞相）で止まる。上がった先を返す */
export function promote(d: GameState, steps = 1, cap = SLOT_RANK_CAP): number | undefined {
  const next = Math.min(cap, d.rank + steps);
  if (next <= d.rank) return undefined;
  d.rank = next;
  return next;
}

export function log(d: GameState, text: string, weight: number, tag?: LogEntry['tag']) {
  d.log.push({ year: d.year, text, weight, tag });
}

export const has = (d: GameState, gid: string) => d.retainers.some((r) => r.id === gid);
export const hasFlag = (d: GameState, f: string) => d.flags.includes(f);
export function setFlag(d: GameState, f: string) {
  if (!d.flags.includes(f)) d.flags.push(f);
}
export function clearFlag(d: GameState, f: string) {
  d.flags = d.flags.filter((x) => x !== f);
}

/** 配下の中でいちばん弱い（倍率が低い）者 */
export function weakest(d: GameState): Retainer | undefined {
  return [...d.retainers].sort((a, b) => GENERAL_BY_ID[a.id].bonus - GENERAL_BY_ID[b.id].bonus || a.loyalty - b.loyalty)[0];
}

/**
 * 登用。いっぱいなら、いちばん弱い配下と入れ替える（force=false のときは新顔の方が強いときだけ）。
 * 戻り値: joined=加入できたか / replaced=去った配下
 */
export function recruit(d: GameState, gid: string, loyalty: number, force = true): { joined: boolean; replaced?: string } {
  if (has(d, gid)) return { joined: false };
  let replaced: string | undefined;
  if (d.retainers.length >= MAX_RETAINERS) {
    const w = weakest(d)!;
    if (!force && GENERAL_BY_ID[w.id].bonus >= GENERAL_BY_ID[gid].bonus) return { joined: false };
    replaced = w.id;
    d.retainers = d.retainers.filter((r) => r.id !== w.id);
  }
  d.retainers.push({ id: gid, loyalty: clamp(loyalty), joined: d.year });
  if (!d.met.includes(gid)) d.met.push(gid);
  // 劉備が来たら、翌年以降に「桃園の誓い」の伏線
  if (gid === 'liubei' && !has(d, 'guanyu') && !has(d, 'zhangfei')) plant(d, 'taoyuan_oath', 1, '劉備が仕えた', 'liubei');
  return { joined: true, replaced };
}

export function removeRetainer(d: GameState, gid: string) {
  d.retainers = d.retainers.filter((r) => r.id !== gid);
}

export function changeLoyaltyAll(d: GameState, n: number) {
  d.retainers.forEach((r) => (r.loyalty = clamp(r.loyalty + n)));
}

/** 伏線を仕込む（同じ種類は1つまで） */
export function plant(d: GameState, id: KarmaId, delay: number, note: string, gid?: string) {
  if (d.karma.some((k) => k.id === id && !k.paid)) return false;
  d.karma.push({ id, readyAt: d.year + delay, planted: d.year, note, gid });
  return true;
}

/** 判定：0〜100 のルーレットを回し、rate 未満なら成功 */
export function roll(rng: Rng, rate: number): { ok: boolean; roll: number } {
  const r = Math.floor(rng() * 100);
  return { ok: r < rate, roll: r };
}

/** 覚醒モード（ヒステリシス付き：80で突入、65を割ると解除） */
export function updateMode(d: GameState): Mode | undefined {
  const prev = d.mode;
  let next: Mode = prev;
  if (prev === 'demon' && d.ambition < 65) next = 'none';
  if (prev === 'holy' && d.virtue < 65) next = 'none';
  if (next === 'none') {
    if (d.ambition >= 80 && d.ambition >= d.virtue) next = 'demon';
    else if (d.virtue >= 80) next = 'holy';
  }
  d.mode = next;
  return next !== prev ? next : undefined;
}

/** 主君の道：野望と人望の差が15以上ある側（覚醒中はその道が「強く」なる） */
export const PATH_GAP = 15;
export function pathOf(d: Pick<GameState, 'ambition' | 'virtue' | 'mode'>): { aim: Aim; strong: boolean } {
  if (d.mode === 'demon') return { aim: '覇', strong: true };
  if (d.mode === 'holy') return { aim: '仁', strong: true };
  if (d.ambition - d.virtue >= PATH_GAP) return { aim: '覇', strong: false };
  if (d.virtue - d.ambition >= PATH_GAP) return { aim: '仁', strong: false };
  return { aim: '中', strong: false };
}

/** 志の相性（年あたりの忠誠低下の増減）。+ は下がりやすい */
export const AIM_MATCH = -2;
export const AIM_CLASH = 4;
export const AIM_CLASH_STRONG = 6;
/** 両雄並び立たず：ほかの野望派1人につき */
export const RIVAL_AMBITION = 4;

export type FitReason = { delta: number; text: string };
/** 1人の配下について、忠誠低下の内訳（表示用） */
export function loyaltyFactors(d: GameState, r: Retainer): FitReason[] {
  const g = GENERAL_BY_ID[r.id];
  const out: FitReason[] = [];
  const p = pathOf(d);
  if (g.aim !== '中' && p.aim !== '中') {
    if (g.aim === p.aim) out.push({ delta: AIM_MATCH, text: p.aim === '覇' ? '覇道に心酔' : '仁政を慕う' });
    else out.push({ delta: p.strong ? AIM_CLASH_STRONG : AIM_CLASH, text: p.aim === '覇' ? '暴政に不満' : '甘い主君に不満' });
  }
  if (g.aim === '中' && p.aim === '覇' && p.strong) out.push({ delta: 3, text: '恐怖政治' });
  if (g.aim !== '覇' && d.virtue < 30) out.push({ delta: 3, text: '人望が低い' });
  if (g.aim === '覇') {
    const rivals = d.retainers.filter((o) => o.id !== r.id && GENERAL_BY_ID[o.id].aim === '覇').length;
    if (rivals) out.push({ delta: RIVAL_AMBITION * rivals, text: `両雄並び立たず（野望派${rivals}人）` });
  }
  for (const h of HATE_PAIRS) if (h.a === r.id && has(d, h.b)) out.push({ delta: h.decay, text: `${GENERAL_BY_ID[h.b].name}と犬猿` });
  const aura = d.retainers.reduce((a, o) => a + (o.id !== r.id ? (GENERAL_BY_ID[o.id].skill.loyaltyAura ?? 0) : 0), 0);
  if (aura) out.push({ delta: -aura, text: '仲間のとりなし' });
  return out;
}

/** 1年分の忠誠低下量（表示用にも使う）。聖王モードでは野望派以外が半分になる */
export function decayOf(d: GameState, r: Retainer): number {
  const g = GENERAL_BY_ID[r.id];
  let v = DECAY[g.temper] + loyaltyFactors(d, r).reduce((a, x) => a + x.delta, 0);
  const p = pathOf(d);
  if (p.aim === '仁' && p.strong && g.aim !== '覇') v = v / 2;
  return Math.max(0, Math.round(v));
}

/** 士気：忠誠が赤の配下は、配下倍率の上乗せが半分になる */
export const MORALE_LOW = 0.5;
export function moraleOf(r: Retainer): number {
  return r.loyalty < LOYALTY_RED ? MORALE_LOW : 1;
}

export const rankName = (i: number) => RANKS[i]?.name ?? '';
export const gname = (gid: string) => GENERAL_BY_ID[gid]?.name ?? gid;
