import { AnimatePresence, motion } from 'framer-motion';
import { FastForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { artUrl } from '../data/art';
import { GENERAL_BY_ID } from '../data/generals';
import { GATES } from '../data/world';
import type { MarchResult, MarchStep } from '../types';
import { fmtJP } from '../utils/format';
import { se } from '../utils/sound';
import { gname } from '../utils/state';
import { Roulette } from './ChoiceModal';
import { Portrait } from './Portrait';

/** 州の略名（地図の帯） */
export const GATE_SHORT = GATES.map((g, i) => (i === GATES.length - 1 ? '決' : g.name.slice(0, 1)));

/** 13州の帯（制覇=金、敗れた州=赤） */
export function GateStrip({ conquered, current, stoppedAt, small = false }: { conquered: number; current?: number; stoppedAt?: number; small?: boolean }) {
  return (
    <div className="flex items-center justify-center gap-[3px]" data-testid="gate-strip">
      {GATES.map((g, i) => {
        const done = i < conquered;
        const lost = i === stoppedAt;
        const cur = i === current;
        return (
          <div
            key={g.name}
            title={g.name}
            className={`flex items-center justify-center rounded font-title leading-none ${small ? 'h-5 w-5 text-[10px]' : 'h-7 w-[22px] text-[12px]'} ${
              done ? 'bg-yellow-400 text-ink' : lost ? 'bg-red-600 text-white' : cur ? 'bg-white/80 text-ink' : 'bg-white/10 text-paper/40'
            } ${i === GATES.length - 1 ? 'ring-1 ring-red-400' : ''} ${i === 7 ? 'ring-1 ring-yellow-200' : ''}`}
          >
            {GATE_SHORT[i]}
          </div>
        );
      })}
    </div>
  );
}

const OUTCOME_LABEL: Record<MarchStep['outcome'], { t: string; c: string }> = {
  break: { t: '制圧！', c: '#facc15' },
  bloodless: { t: '無血開城', c: '#6ee7b7' },
  'duel-win': { t: '一騎打ち勝利！', c: '#facc15' },
  ally: { t: '盟友の援軍！', c: '#93c5fd' },
  sacrifice: { t: '決死の突撃', c: '#fca5a5' },
  lose: { t: '敗退…', c: '#f87171' },
};

/**
 * 天下統一戦の再生（全自動）。runMarch の結果を1州ずつ見せる。
 * 劣勢の州は判定ルーレット、援軍・決死の突撃・寝返りはその場で見せる。
 */
export function MarchView({ result, speed, onDone }: { result: MarchResult; speed: number; onDone: () => void }) {
  const [idx, setIdx] = useState(-1);
  const [phase, setPhase] = useState<'enter' | 'roll' | 'outcome'>('enter');
  const step = idx >= 0 ? result.steps[idx] : null;
  const finished = idx >= result.steps.length;
  const sp = speed;
  const ended = useRef(false);
  const end = () => {
    if (ended.current) return;
    ended.current = true;
    onDone();
  };
  /** タップで1拍すすめる（入場 → 判定 → 結果 → 次の州） */
  const advance = () => {
    if (idx === -1) setIdx(0);
    else if (finished) end();
    else if (step) {
      if (phase === 'enter') setPhase(step.rate !== undefined ? 'roll' : 'outcome');
      else if (phase === 'roll') setPhase('outcome');
      else {
        setPhase('enter');
        setIdx(step.outcome === 'lose' ? result.steps.length : idx + 1);
      }
    }
  };

  // 進行：開幕 → 各州（入場 → [判定] → 結果）→ 終幕
  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms * sp));
    if (idx === -1) {
      se.gong();
      at(900, () => setIdx(0));
    } else if (finished) {
      if (result.unified) se.jackpot();
      else se.defeat();
      at(result.unified ? 2600 : 2000, end);
    } else if (step) {
      if (phase === 'enter') {
        if (step.betrayer || step.fled) se.siren();
        else se.drum();
        const wait = step.betrayer || step.fled ? 1400 : step.boss ? 650 : 320;
        at(wait, () => setPhase(step.rate !== undefined ? 'roll' : 'outcome'));
      } else if (phase === 'outcome') {
        const o = step.outcome;
        if (o === 'lose') se.defeat();
        else if (o === 'sacrifice') se.slash();
        else if (o === 'ally') se.fanfare(false);
        else se.breakGate(idx);
        const wait = o === 'lose' ? 1600 : o === 'sacrifice' || o === 'ally' ? 1400 : step.boss ? 700 : 420;
        at(wait, () => {
          setPhase('enter');
          setIdx(o === 'lose' ? result.steps.length : idx + 1);
        });
      }
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, phase, sp]);

  const gate = step ? GATES[step.gate] : null;
  const bg = artUrl('bg', gate?.bg ?? 'gate-luoyang');
  const conquered = finished ? result.conquered : step ? step.gate + (phase === 'outcome' && step.outcome !== 'lose' ? 1 : 0) : 0;
  const ratio = step ? Math.min(1, step.power / step.need) : 0;
  const label = step ? OUTCOME_LABEL[step.outcome] : null;

  return (
    <motion.div
      className="fixed inset-0 z-40 isolate mx-auto flex max-w-md flex-col overflow-hidden bg-[#0c0606]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={advance}
      data-testid="march"
    >
      <AnimatePresence>
        <motion.img key={bg ?? 'none'} src={bg ?? ''} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }} />
      </AnimatePresence>
      <div className="veil absolute inset-0 -z-10" />

      <div className="px-3 pt-[max(10px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <div className="font-title text-[22px] text-yellow-200 text-stroke">天下統一戦</div>
          <div className="flex items-baseline gap-1" data-testid="march-count">
            <span className="font-num text-[34px] leading-none text-yellow-300">{conquered}</span>
            <span className="text-[13px] font-bold text-paper/80">/ 13州</span>
          </div>
        </div>
        <div className="mt-1.5">
          <GateStrip conquered={conquered} current={finished ? undefined : step?.gate} stoppedAt={finished ? result.stoppedAt : phase === 'outcome' && step?.outcome === 'lose' ? step.gate : undefined} />
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4">
        {idx === -1 && (
          <motion.div className="text-center" initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <div className="font-title text-[44px] leading-tight text-white text-stroke">いざ、天下へ</div>
            <p className="mt-2 text-[13px] font-bold text-paper">十年で鍛えた軍で、十三州を駆け上がる。</p>
            <p className="mt-1 text-[12px] text-yellow-200">進軍予想：{result.forecast}州</p>
          </motion.div>
        )}

        {step && gate && !finished && (
          <motion.div key={step.gate} className="w-full" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 26 }}>
            {step.betrayer && phase === 'enter' && (
              <motion.div className="mb-2 flex items-center gap-2 rounded-xl border-2 border-red-500 bg-red-950/90 p-2" initial={{ scale: 1.3 }} animate={{ scale: 1 }}>
                <Portrait gid={step.betrayer} className="h-14 w-11 shrink-0" />
                <div className="text-[13px] font-bold text-red-100">
                  <div className="font-title text-lg text-red-300">寝返り！</div>
                  {gname(step.betrayer)}が敵陣へ走った
                </div>
              </motion.div>
            )}
            {step.fled && (
              <motion.div className="mb-2 flex items-center gap-2 rounded-xl border-2 border-orange-400 bg-orange-950/90 p-2" initial={{ scale: 1.3 }} animate={{ scale: 1 }} data-testid="march-fled">
                <Portrait gid={step.fled} className="h-14 w-11 shrink-0 grayscale" />
                <div className="text-[13px] font-bold text-orange-100">
                  <div className="font-title text-lg text-orange-300">逃亡！</div>
                  劣勢を見て、忠誠の低い{gname(step.fled)}が戦場から逃げた
                </div>
              </motion.div>
            )}
            <div className="rounded-2xl border-2 border-yellow-600/80 bg-black/70 p-3">
              <div className="flex items-start gap-3">
                {step.boss && GENERAL_BY_ID[step.boss] ? <Portrait gid={step.boss} className="h-24 w-[72px] shrink-0" /> : null}
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-paper/60">第{step.gate + 1}の州</div>
                  <div className="font-title text-[30px] leading-tight text-yellow-100">{gate.name}</div>
                  <div className="text-[12px] font-bold text-red-200">{step.gate === GATES.length - 1 && step.boss ? `vs ${gname(step.boss)}` : gate.lord}</div>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-paper/80">{gate.text}</p>
                </div>
              </div>
              <div className="mt-2 space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span className="text-orange-200">自軍 {fmtJP(step.power)}</span>
                  <span className="text-paper/70">必要 {fmtJP(step.need)}</span>
                </div>
                <div className="relative h-3 overflow-hidden rounded-full bg-white/10">
                  <motion.div className={`h-full ${ratio >= 1 ? 'bg-yellow-400' : 'bg-orange-500'}`} initial={{ width: 0 }} animate={{ width: `${ratio * 100}%` }} transition={{ duration: 0.35 * sp }} />
                </div>
                {step.key && (
                  <div className="text-[11.5px] font-bold text-emerald-300">
                    🔑【{step.key}】の鍵：{step.keyBy && GENERAL_BY_ID[step.keyBy] ? gname(step.keyBy) : step.keyBy} → 必要戦力が半分
                  </div>
                )}
              </div>
              {phase === 'roll' && step.rate !== undefined && step.roll !== undefined && (
                <div className="mt-2">
                  <div className="mb-1 text-center font-title text-lg text-red-300">劣勢！一騎打ちで突破を狙う</div>
                  <Roulette rate={step.rate} roll={step.roll} speed={sp} onEnd={() => window.setTimeout(() => setPhase('outcome'), 500 * sp)} />
                </div>
              )}
              {phase === 'outcome' && label && (
                <motion.div className="mt-2 text-center" initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}>
                  {step.sacrificed && (
                    <div className="mb-1 flex justify-center">
                      <Portrait gid={step.sacrificed} className="h-20 w-[60px] grayscale" />
                    </div>
                  )}
                  <div className="font-title text-[34px] text-stroke" style={{ color: label.c }}>
                    {label.t}
                  </div>
                  <div className="text-[12.5px] font-bold text-paper">{step.text}</div>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}

        {finished && (
          <motion.div className="text-center" initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} data-testid="march-end">
            {result.unified ? (
              <>
                <div className="font-title text-[52px] leading-tight text-yellow-300 text-stroke rainbow">天下統一</div>
                <p className="mt-2 font-title text-2xl text-white">皇帝即位（官職 ×15）</p>
              </>
            ) : (
              <>
                <div className="font-num text-[64px] leading-none text-yellow-300">{result.conquered}州</div>
                <div className="font-title text-2xl text-paper">を制して進軍停止</div>
                {result.stoppedAt !== undefined && result.gap && (
                  <p className="mt-2 text-[14px] font-bold text-red-200">
                    {GATES[result.stoppedAt].name}まで あと戦力 ×{result.gap.toFixed(1)}
                  </p>
                )}
              </>
            )}
          </motion.div>
        )}
      </div>

      <div className="flex items-center justify-between px-3 pb-[max(14px,env(safe-area-inset-bottom))]">
        <span className="text-[11px] font-bold text-paper/50">{finished ? 'タップで結果へ' : 'タップで次へ'}</span>
        {!finished && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPhase('enter');
              setIdx(result.steps.length);
            }}
            className="flex items-center gap-1 rounded-lg border border-yellow-800 bg-black/60 px-3 py-1.5 text-[12px] font-bold"
            data-testid="march-skip"
          >
            <FastForward size={14} />
            結果まで飛ばす
          </button>
        )}
      </div>
    </motion.div>
  );
}
