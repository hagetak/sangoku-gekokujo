/**
 * ゲーム状態を書き換える小さな部品（engine.ts と data/choices.ts が使う）。
 * どれも「下書き（clone 済みの GameState）」を直接書き換える。
 */
import { GENERAL_BY_ID, HATE_PAIRS } from '../data/generals';
import { RANKS, SLOT_RANK_CAP } from '../data/world';
import type { GameState, KarmaId, LogEntry, Mode, Retainer, Temper } from '../types';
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

/** 1年分の忠誠低下量（表示用にも使う） */
export function decayOf(d: GameState, r: Retainer): number {
  const g = GENERAL_BY_ID[r.id];
  let v = DECAY[g.temper];
  if (d.virtue < 30) v += 4;
  else if (d.virtue >= 60) v -= 2;
  if (d.mode === 'demon') v += 3;
  for (const o of d.retainers) if (o.id !== r.id) v -= GENERAL_BY_ID[o.id].skill.loyaltyAura ?? 0;
  for (const h of HATE_PAIRS) if (h.a === r.id && has(d, h.b)) v += h.decay;
  if (d.mode === 'holy') v = v / 2;
  return Math.max(0, Math.round(v));
}

export const rankName = (i: number) => RANKS[i]?.name ?? '';
export const gname = (gid: string) => GENERAL_BY_ID[gid]?.name ?? gid;
