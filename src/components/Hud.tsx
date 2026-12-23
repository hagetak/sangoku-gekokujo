import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Flame, Sparkles } from 'lucide-react';
import { GENERAL_BY_ID } from '../data/generals';
import { RANKS, eraOf } from '../data/world';
import type { GameState } from '../types';
import { fmtJP, fmtMult } from '../utils/format';
import { breakdown } from '../utils/score';
import { LOYALTY_RED, LOYALTY_YELLOW, MAX_RETAINERS, decayOf, pathOf } from '../utils/state';
import { AnimatedNumber } from './AnimatedNumber';
import { Portrait } from './Portrait';

/** 年・時代・官職 */
export function YearBar({ s }: { s: GameState }) {
  const era = eraOf(s.year);
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-baseline gap-0.5 rounded-lg border border-yellow-700/60 bg-black/50 px-2 py-0.5" data-testid="year">
        <span className="font-num text-xl text-yellow-300">{Math.min(s.year, 10)}</span>
        <span className="text-[11px] text-paper/70">/10年</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-title text-[15px] leading-tight text-paper">{era.name}</div>
        <div className="flex gap-0.5">
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full ${i < s.year - 1 ? 'bg-yellow-400' : i === s.year - 1 ? 'bg-red-500' : 'bg-white/15'}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

const RANK_COLOR = ['#a8a29e', '#60a5fa', '#34d399', '#f97316', '#c084fc', '#facc15'];

export function RankBadge({ rank, big = false }: { rank: number; big?: boolean }) {
  return (
    <motion.div
      key={rank}
      initial={{ scale: 1.6 }}
      animate={{ scale: 1 }}
      className={`flex items-center gap-1 rounded-lg border-2 bg-black/60 px-2 ${big ? 'py-1' : 'py-0.5'}`}
      style={{ borderColor: RANK_COLOR[rank] }}
      data-testid="rank"
    >
      {rank === 5 && <Crown size={14} className="text-yellow-300" />}
      <span className={`font-title ${big ? 'text-xl' : 'text-[15px]'}`} style={{ color: RANK_COLOR[rank] }}>
        {RANKS[rank].name}
      </span>
      <span className="font-num text-[12px] text-paper/80">{fmtMult(RANKS[rank].mult)}</span>
    </motion.div>
  );
}

/** 兵力と、いまの覇業値（計算式つき） */
export function ScoreBoard({ s }: { s: GameState }) {
  const bd = breakdown(s);
  return (
    <div className="rounded-xl border border-yellow-800/60 bg-black/55 px-3 py-1.5">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[10px] font-bold text-paper/60">兵力</div>
          <AnimatedNumber value={s.troops} className="font-num text-[26px] leading-none text-orange-300" />
        </div>
        <div className="text-right">
          <div className="text-[10px] font-bold text-paper/60">いまの覇業値</div>
          <div className="font-num text-[20px] leading-none text-yellow-300" data-testid="live-score">
            {fmtJP(bd.total)}
          </div>
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-1 text-[10.5px] font-bold text-paper/75">
        <span>兵力</span>
        <span className="text-paper/50">× 官職</span>
        <span className="text-yellow-300">{fmtMult(bd.rankMult).slice(1)}</span>
        <span className="text-paper/50">× 配下</span>
        <span className="text-emerald-300">{fmtMult(bd.retainerMult * bd.synergyMult).slice(1)}</span>
        <span className="text-paper/50">× 野望</span>
        <span className="text-red-300">{fmtMult(bd.ambitionMult).slice(1)}</span>
      </div>
    </div>
  );
}

/** 天秤ゲージ：左に野望（赤）、右に人望（金）。80で覚醒 */
export function BalanceGauge({ s }: { s: GameState }) {
  return (
    <div className="px-1" data-testid="balance">
      <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold">
        <span className={`flex items-center gap-0.5 ${s.mode === 'demon' ? 'text-red-400' : 'text-red-300/80'}`}>
          <Flame size={12} />
          野望 {Math.round(s.ambition)}
        </span>
        <AnimatePresence mode="wait">
          {s.mode !== 'none' && (
            <motion.span
              key={s.mode}
              initial={{ scale: 1.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`rounded px-1.5 font-title text-[12px] ${s.mode === 'demon' ? 'bg-red-700 text-white' : 'bg-yellow-300 text-ink'}`}
            >
              {s.mode === 'demon' ? '魔王・覇道モード' : '聖王・王道モード'}
            </motion.span>
          )}
          {s.mode === 'none' && (
            <motion.span key={`path-${pathOf(s).aim}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[10.5px] text-paper/60" data-testid="path">
              {pathOf(s).aim === '覇' ? '覇道寄り：野望派が従う' : pathOf(s).aim === '仁' ? '王道寄り：人望派が慕う' : '中庸：志の不満なし'}
            </motion.span>
          )}
        </AnimatePresence>
        <span className={`flex items-center gap-0.5 ${s.mode === 'holy' ? 'text-yellow-300' : 'text-yellow-200/80'}`}>
          人望 {Math.round(s.virtue)}
          <Sparkles size={12} />
        </span>
      </div>
      <div className="relative flex h-3 overflow-hidden rounded-full border border-white/20 bg-black/60">
        <div className="relative flex h-full w-1/2 justify-end">
          <motion.div className="h-full bg-gradient-to-l from-red-500 to-red-900" animate={{ width: `${s.ambition}%` }} />
          <span className="absolute left-[20%] top-0 h-full w-px bg-white/60" />
        </div>
        <div className="h-full w-px bg-yellow-200" />
        <div className="relative h-full w-1/2">
          <motion.div className="h-full bg-gradient-to-r from-yellow-300 to-amber-600" animate={{ width: `${s.virtue}%` }} />
          <span className="absolute right-[20%] top-0 h-full w-px bg-white/60" />
        </div>
      </div>
    </div>
  );
}

function loyaltyColor(l: number) {
  return l >= LOYALTY_YELLOW ? '#22c55e' : l >= LOYALTY_RED ? '#eab308' : '#ef4444';
}

/** 配下4枠。忠誠アイコン（緑/黄/赤）と倍率 */
export function RetainerBar({ s, onPick }: { s: GameState; onPick?: (gid: string) => void }) {
  return (
    <div className="grid grid-cols-4 gap-1.5" data-testid="retainers">
      {Array.from({ length: MAX_RETAINERS }, (_, i) => {
        const r = s.retainers[i];
        if (!r)
          return (
            <div key={`e${i}`} className="flex aspect-[3/4] short:aspect-[5/4] items-center justify-center rounded-lg border border-dashed border-yellow-800/60 bg-black/30 text-[10px] text-paper/40">
              空き
            </div>
          );
        const g = GENERAL_BY_ID[r.id];
        const red = r.loyalty < LOYALTY_RED;
        const decay = decayOf(s, r);
        const path = pathOf(s).aim;
        const clash = g.aim !== '中' && path !== '中' && g.aim !== path;
        return (
          <motion.button
            type="button"
            key={r.id}
            layout
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            onClick={() => onPick?.(r.id)}
            className={`relative aspect-[3/4] short:aspect-[5/4] rounded-lg ${red ? 'loyal-red' : ''}`}
            aria-label={`${g.name} 忠誠${r.loyalty}`}
          >
            <Portrait gid={r.id} className="h-full w-full" />
            <div className="absolute inset-x-0 bottom-0 rounded-b-lg bg-gradient-to-t from-black/95 to-transparent px-1 pb-0.5 pt-3 text-left">
              <div className="font-title text-[12px] leading-none text-white">{g.name}</div>
              <div className="flex items-center justify-between">
                <span className={`font-num text-[9.5px] ${red ? 'text-red-300 line-through' : 'text-emerald-300'}`}>{fmtMult(g.bonus)}</span>
                <span className="flex items-center gap-0.5 text-[9.5px] font-bold" style={{ color: loyaltyColor(r.loyalty) }}>
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: loyaltyColor(r.loyalty) }} />
                  {r.loyalty}
                </span>
              </div>
            </div>
            {(g.temper === '危険' || g.temper === '野心') && (
              <span className={`absolute right-0.5 top-0.5 rounded px-1 text-[9px] font-bold ${g.temper === '危険' ? 'bg-red-700 text-white' : 'bg-orange-500 text-white'}`}>{g.temper}</span>
            )}
            <span className="absolute left-0.5 top-0.5 flex flex-col items-start gap-0.5">
              {g.aim !== '中' && (
                <span
                  className={`rounded px-1 font-title text-[10px] leading-tight ${g.aim === '覇' ? 'bg-red-800 text-white' : 'bg-yellow-300 text-ink'} ${clash ? 'ring-2 ring-red-400' : ''}`}
                  title={g.aim === '覇' ? '野望派' : '人望派'}
                >
                  {g.aim}
                </span>
              )}
              {decay >= 6 && <span className="rounded bg-black/75 px-1 text-[9px] font-bold text-red-300">▼{decay}</span>}
            </span>
            {red && <span className="absolute inset-x-0 top-[38%] text-center font-title text-[11px] text-red-300 text-stroke">士気↓</span>}
          </motion.button>
        );
      })}
    </div>
  );
}
