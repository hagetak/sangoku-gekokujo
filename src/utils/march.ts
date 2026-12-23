/**
 * 天下統一戦（第二幕）：10年で育てた軍が13州を順に攻める。全自動。
 *
 *   戦力 = その時点の覇業値（兵力 × 官職 × 配下シナジー × 野望）
 *   州の必要戦力を超えれば突破。攻略の鍵を持っていれば必要戦力は半分、州の主が配下なら無血開城。
 *   足りなければ一騎打ち（成功率 = (戦力/必要)² ×100 ＋武力の高い将のボーナス）。
 *   負けても、戦力が必要の6割以上なら、盟友の援軍（1回）→ 忠臣の決死の突撃（1回・その将は散る）で突破できる。
 *   突破するたびに降兵で兵力×1.12（勢い）。
 *   聖王：主のいない州は戦わずに降り、どの州でも【仁】の鍵、勢い×1.28。魔王：州の主の必要戦力×1.4（討伐連合）。
 *   13州すべてを制すれば皇帝（×15）。
 */
import { GENERAL_BY_ID } from '../data/generals';
import { EMPEROR, GATES, KEYS, RIDERS, RIVALS, STRATEGISTS, type GateDef, type KeyId } from '../data/world';
import type { GameState, MarchResult, MarchStep } from '../types';
import type { Rng } from './rng';
import { breakdown } from './score';
import { clamp, cloneState, gname, has, hasFlag, log, mulTroops, removeRetainer, roll } from './state';

export const MOMENTUM = 1.12;
/** 聖王・王道モードは民が加わり勢いが強い。魔王・覇道モードは州の主（ボス）が連合して必要戦力 ×1.4 */
export const HOLY_MOMENTUM = 1.31;
export const DEMON_BOSS = 1.5;
export const YELLOW_STIGMA = 1.5;
export const KEY_FACTOR = 0.5;
/** 宿敵（取り逃がした超大物・裏切り者）は必要戦力 ×1.4 */
export const GRUDGE_FACTOR = 1.3;
/** 決死の突撃ができる忠誠 */
export const SACRIFICE_LOYALTY = 70;
/** 援軍・決死の突撃が届くのは、戦力が必要の6割以上あるときだけ */
export const RESCUE_MIN = 0.6;
/** 逃亡：劣勢の州で、忠誠が黄（60未満）の配下は 15+(60-忠誠)×1.5 % で戦場から逃げる（最初の劣勢の州で1人まで） */
export const FLEE_LINE = 60;
export function fleeRate(loyalty: number) {
  return Math.round(Math.min(90, 15 + (FLEE_LINE - loyalty) * 1.5));
}

/** 土壇場で裏切りそうな配下（危険・野心で忠誠40未満のうち最も低い者） */
export function betrayerOf(s: GameState): string | undefined {
  return s.retainers
    .filter((r) => r.loyalty < 40 && ['危険', '野心'].includes(GENERAL_BY_ID[r.id].temper))
    .sort((a, b) => a.loyalty - b.loyalty)[0]?.id;
}

/** 最後の州の宿敵：裏切り者 > 取り逃がした超大物 > 配下にいない最強の群雄 */
export function rivalOf(s: GameState): { id: string; title: string; power: number; grudge: boolean } {
  const grudge = s.karma.find((k) => (k.id === 'traitor_rival' || k.id === 'spared_rival') && k.gid && !k.paid && !has(s, k.gid));
  if (grudge?.gid) {
    const base = RIVALS.find((r) => r.id === grudge.gid)?.power ?? 1.0;
    return { id: grudge.gid, title: `${grudge.id === 'traitor_rival' ? '裏切り者' : '宿敵'}・${gname(grudge.gid)}`, power: base * GRUDGE_FACTOR, grudge: true };
  }
  const free = RIVALS.filter((r) => !has(s, r.id));
  const r = [...free].sort((a, b) => b.power - a.power)[0] ?? RIVALS[0];
  return { ...r, grudge: false };
}

/** その鍵を満たしている配下（または条件の名前） */
export function keyHolder(s: GameState, k: KeyId): string | null {
  const ids = s.retainers.map((r) => r.id);
  switch (k) {
    case 'bu':
      return ids.find((id) => GENERAL_BY_ID[id].power >= 95) ?? (s.origin === 'warrior' ? '流浪の猛将' : null);
    case 'chi': {
      return ids.find((id) => STRATEGISTS.includes(id)) ?? null;
    }
    case 'jin':
      return s.virtue >= 60 ? '人望' : s.origin === 'governor' ? '官軍の大義' : null;
    case 'ha':
      return s.ambition >= 60 ? '野望' : null;
    case 'sui':
      return ids.find((id) => GENERAL_BY_ID[id].faction === '呉' || ['zhouyu', 'zhugeliang', 'luxun'].includes(id)) ?? null;
    case 'ki':
      return ids.find((id) => RIDERS.includes(id)) ?? null;
    case 'kou':
      return s.origin === 'yellow' ? '黄巾の出身' : has(s, 'zhangjiao') ? 'zhangjiao' : null;
  }
}

/** 州の主（最後の州は宿敵） */
function bossOf(s: GameState, i: number, g: GateDef) {
  if (i === GATES.length - 1) {
    const r = rivalOf(s);
    return { id: r.id, title: r.title, mult: r.power, grudge: r.grudge };
  }
  return g.boss ? { id: g.boss, title: g.lord, mult: 1, grudge: false } : null;
}

/** 州の必要戦力と、使える鍵 */
export function gateNeed(s: GameState, i: number) {
  const g = GATES[i];
  const boss = bossOf(s, i, g);
  let need = g.need * (boss?.mult ?? 1) * (boss && s.mode === 'demon' ? DEMON_BOSS : 1);
  // 黄巾の残党は「賊軍の汚名」：大義を重んじる州（【仁】の州）は必要戦力 ×1.4（聖王なら帳消し）
  if (s.origin === 'yellow' && g.keys.includes('jin') && s.mode !== 'holy') need *= YELLOW_STIGMA;
  // 玉璽：掲げていれば洛陽の必要戦力が半分、献上していれば洛陽は無血開城
  let key: { id: KeyId | 'jade'; by: string } | null = null;
  for (const k of g.keys) {
    const by = keyHolder(s, k);
    if (by) {
      key = { id: k, by };
      break;
    }
  }
  if (!key && i === 7 && hasFlag(s, 'jade_held')) key = { id: 'jade', by: '玉璽' };
  // 聖王・王道モードは大義名分：どの州でも【仁】の鍵
  if (!key && s.mode === 'holy' && i < GATES.length - 1) key = { id: 'jin', by: '人望' };
  if (key) need *= KEY_FACTOR;
  // 調略（司馬懿・賈詡）
  const intrigue = s.retainers.reduce((a, r) => a + (GENERAL_BY_ID[r.id].skill.coup ?? 0), 0);
  if (intrigue) need *= 1 - Math.min(40, intrigue) / 100;
  // 州の主が配下にいる（＝その旧領）／玉璽を献上していた洛陽／聖王モードなら主のいない州は戦わずに降る
  const bloodless = (!!boss && i < GATES.length - 1 && has(s, boss.id)) || (i === 7 && hasFlag(s, 'jade_gift')) || (s.mode === 'holy' && !boss);
  return { need: Math.round(need), key, boss, bloodless };
}

/** 一騎打ちの成功率 */
export function duelRate(s: GameState, power: number, need: number): number {
  const best = Math.max(0, ...s.retainers.map((r) => GENERAL_BY_ID[r.id].power));
  const skill = s.retainers.reduce((a, r) => a + ((GENERAL_BY_ID[r.id].skill.duel ?? 1) - 1) * 20, 0);
  const bonus = (best >= 95 ? 10 : best >= 88 ? 5 : 0) + skill + (s.origin === 'warrior' ? 12 : 0) + (s.mode === 'demon' ? 5 : 0);
  return Math.round(clamp(100 * (power / need) ** 2 + bonus, 3, 90));
}

/** 進軍予想（判定なし・勢い込み）：いまの戦力で何州まで確実に届くか */
export function forecast(s: GameState): number {
  const d = cloneState(s);
  let n = 0;
  for (let i = 0; i < GATES.length; i++) {
    const { need, bloodless } = gateNeed(d, i);
    if (!bloodless && breakdown(d).total < need) break;
    mulTroops(d, d.mode === 'holy' ? HOLY_MOMENTUM : MOMENTUM);
    n++;
  }
  return n;
}

/** 天下統一戦を最後まで進める */
export function runMarch(state: GameState, rng: Rng): { state: GameState; result: MarchResult } {
  const d = cloneState(state);
  const steps: MarchStep[] = [];
  const rankBefore = d.rank;
  const fc = forecast(d);
  let allyUsed = !hasFlag(d, 'ally');
  let sacrificeUsed = false;
  let betrayalChecked = false;
  let fleeChecked = false;
  let stoppedAt: number | undefined;
  let gap: number | undefined;

  for (let i = 0; i < GATES.length; i++) {
    const g = GATES[i];
    const step: Partial<MarchStep> = { gate: i };
    // 最初の強敵（州の主がいる州）の前に、不穏な配下が寝返る
    const preBoss = bossOf(d, i, g);
    if (preBoss && !betrayalChecked) {
      betrayalChecked = true;
      const b = betrayerOf(d);
      if (b) {
        removeRetainer(d, b);
        d.betrayals++;
        step.betrayer = b;
        log(d, `${g.name}攻めの直前、${gname(b)}が敵に寝返った`, 7, 'rebel');
      }
    }
    const { need, key, boss, bloodless } = gateNeed(d, i);
    const power = breakdown(d).total;
    Object.assign(step, { need, power, boss: boss?.id, key: key ? (key.id === 'jade' ? '玉璽' : KEYS[key.id].name) : undefined, keyBy: key?.by });
    const label = boss ? `${g.name}（${boss.title}）` : g.name;

    if (bloodless) {
      step.outcome = 'bloodless';
      step.text = !boss ? `仁徳を慕い、${g.name}は戦わずして降った` : i === 7 && hasFlag(d, 'jade_gift') ? '玉璽を献上した忠義に、帝都は門を開いた' : `${gname(boss.id)}の旧領は、戦わずして降った`;
    } else if (power >= need) {
      step.outcome = 'break';
      step.text = key ? `${GENERAL_BY_ID[key.by] ? gname(key.by) : key.by}の力で【${step.key}】の鍵を開け、${label}を制圧` : `${label}を制圧`;
    } else {
      // 劣勢：忠誠の低い配下が逃げることがある（最初の劣勢の州で1回だけ判定）
      let p = power;
      if (!fleeChecked) {
        fleeChecked = true;
        const weak = [...d.retainers].filter((x) => x.loyalty < FLEE_LINE).sort((a, b) => a.loyalty - b.loyalty)[0];
        if (weak && rng() * 100 < fleeRate(weak.loyalty)) {
          removeRetainer(d, weak.id);
          step.fled = weak.id;
          p = breakdown(d).total;
          step.power = p;
          log(d, `${g.name}の劣勢に、${gname(weak.id)}が戦場から逃げた`, 7, 'rebel');
        }
      }
      // 逃亡は戦力を下げるだけなので、ここに来るのは必ず劣勢のまま
      const power2 = p;
      const rate = duelRate(d, power2, need);
      const r = roll(rng, rate);
      step.rate = rate;
      step.roll = r.roll;
      if (r.ok) {
        step.outcome = 'duel-win';
        step.text = `劣勢を一騎打ちで覆し、${label}を制圧`;
      } else if (!allyUsed && power2 / need >= RESCUE_MIN) {
        allyUsed = true;
        step.outcome = 'ally';
        step.text = `敗色濃厚のその時、盟友の援軍が駆けつけた！${g.name}を制圧`;
      } else {
        const loyal = [...d.retainers].filter((x) => x.loyalty >= SACRIFICE_LOYALTY).sort((a, b) => GENERAL_BY_ID[b.id].power - GENERAL_BY_ID[a.id].power)[0];
        if (loyal && !sacrificeUsed && power2 / need >= RESCUE_MIN) {
          sacrificeUsed = true;
          removeRetainer(d, loyal.id);
          step.outcome = 'sacrifice';
          step.sacrificed = loyal.id;
          step.text = `${gname(loyal.id)}が決死の突撃。命と引き換えに${g.name}の門を開いた`;
          log(d, `${g.name}で${gname(loyal.id)}が決死の突撃に散る`, 9, 'march');
        } else {
          step.outcome = 'lose';
          step.text = `${label}に阻まれた`;
          stoppedAt = i;
          gap = need / power2;
          steps.push(step as MarchStep);
          log(d, `天下統一戦：${label}に阻まれ、${i}州で進軍が止まる`, 11, 'march');
          break;
        }
      }
    }
    steps.push(step as MarchStep);
    mulTroops(d, d.mode === 'holy' ? HOLY_MOMENTUM : MOMENTUM);
    if (boss && (step.outcome === 'break' || step.outcome === 'duel-win') && i === GATES.length - 1) {
      const k = d.karma.find((x) => x.gid === boss.id && (x.id === 'traitor_rival' || x.id === 'spared_rival') && !x.paid);
      if (k) {
        k.paid = true;
        log(d, `${k.planted}年目の因縁に決着。${boss.title}を討つ`, 10, 'karma');
      }
    }
    if (i === 7) log(d, '帝都・洛陽に入城', 8, 'march');
  }

  const conquered = stoppedAt ?? GATES.length;
  const unified = conquered === GATES.length;
  if (unified) {
    d.rank = EMPEROR;
    log(d, '十三州を平定し、天下統一。皇帝として即位', 13, 'march');
  }
  const result: MarchResult = { steps, conquered, unified, rankBefore, forecast: fc, stoppedAt, gap };
  d.march = result;
  d.done = true;
  return { state: d, result };
}
