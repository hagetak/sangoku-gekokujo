import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { artUrl } from '../data/art';
import { GENERAL_BY_ID } from '../data/generals';
import type { ChoiceInstance, ChoiceResult } from '../types';
import { se } from '../utils/sound';
import { Portrait } from './Portrait';
import { SymbolTile } from './SymbolTile';

const KIND_LABEL: Record<string, string> = { rebel: '謀反警報', legend: '超大物出現', jade: '天命', era: '歴史の分岐', karma: '因果応報', final: '最終決戦' };
const KIND_COLOR: Record<string, string> = {
  rebel: 'from-red-900 via-red-700 to-red-900',
  legend: 'from-yellow-700 via-amber-500 to-yellow-700',
  jade: 'from-yellow-600 via-yellow-300 to-yellow-600',
  era: 'from-sky-900 via-sky-600 to-sky-900',
  karma: 'from-fuchsia-900 via-fuchsia-600 to-fuchsia-900',
  final: 'from-red-900 via-yellow-600 to-red-900',
};
const EVENT_ART: Record<string, string> = { rebel: 'rebel', final: 'final', karma: 'karma' };

/** 判定ルーレット：緑の範囲（成功率）に針が止まれば成功 */
export function Roulette({ rate, roll, speed, onEnd }: { rate: number; roll: number; speed: number; onEnd: () => void }) {
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    let i = 0;
    const id = window.setInterval(() => se.needle(i++), 70);
    const t = window.setTimeout(
      () => {
        window.clearInterval(id);
        setLanded(true);
        onEnd();
      },
      1700 * speed,
    );
    return () => {
      window.clearInterval(id);
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ok = roll < rate;
  return (
    <div className="w-full" data-testid="roulette">
      <div className="mb-1 flex justify-between text-[11px] font-bold text-paper/70">
        <span>成功 {rate}%</span>
        <span>失敗 {100 - rate}%</span>
      </div>
      <div className="relative h-7 overflow-hidden rounded-full border-2 border-yellow-200/70 bg-red-950">
        <div className="roulette-track absolute inset-y-0 left-0" style={{ width: `${rate}%` }} />
        <motion.div
          className="absolute -top-0.5 bottom-[-2px] w-1.5 -translate-x-1/2 rounded bg-white shadow-[0_0_8px_2px_rgba(255,255,255,0.9)]"
          initial={{ left: '0%' }}
          animate={{ left: ['0%', '100%', '0%', '100%', `${Math.min(99, roll + 0.5)}%`] }}
          transition={{ duration: 1.7 * speed, times: [0, 0.25, 0.5, 0.72, 1], ease: 'easeOut' }}
        />
      </div>
      {landed && (
        <motion.div
          initial={{ scale: 2, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`mt-2 text-center font-title text-3xl text-stroke ${ok ? 'text-emerald-300' : 'text-red-400'}`}
        >
          {ok ? '成功！' : '失敗…'}
        </motion.div>
      )}
    </div>
  );
}

interface Props {
  inst: ChoiceInstance | null;
  result: ChoiceResult | null;
  auto: boolean;
  speed: number;
  /** AUTO が選んだ選択肢（ハイライトしてから決定する） */
  autoKey: string;
  onChoose: (key: string) => void;
  onNext: () => void;
}

/** 割り込み2択：暗転・カットイン・1行テキスト・2つのボタン → 判定ルーレット → 結果 */
export function ChoiceModal({ inst, result, auto, speed, autoKey, onChoose, onNext }: Props) {
  // 2択が変わったら選択・判定の状態はリセット（inst ごとに覚える）
  const [chosenFor, setChosenFor] = useState<{ inst: ChoiceInstance; key: string } | null>(null);
  const [rolledFor, setRolledFor] = useState<ChoiceResult | null>(null);
  const chosen = chosenFor && chosenFor.inst === inst ? chosenFor.key : null;
  const rolled = !!result && rolledFor === result;

  useEffect(() => {
    if (!inst) return;
    if (inst.kind === 'rebel') se.siren();
    else if (inst.kind === 'final') se.gong();
    else se.whoosh();
  }, [inst]);

  // AUTO：少し見せてから自動で選ぶ
  useEffect(() => {
    if (!inst || !auto || chosen) return;
    const t = window.setTimeout(() => pick(autoKey), 1500 * speed);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inst, auto, chosen, autoKey, speed]);

  // 結果が出たら（判定なしならすぐ、ありならルーレット後）AUTO は自動で次へ
  const showText = !!result && (!result.rolled || rolled);
  useEffect(() => {
    if (!showText || !auto) return;
    const t = window.setTimeout(onNext, 1900 * speed);
    return () => window.clearTimeout(t);
  }, [showText, auto, speed, onNext]);
  useEffect(() => {
    if (showText && result && !result.rolled) se.coin();
  }, [showText, result]);

  function pick(key: string) {
    if (chosen) return;
    if (!inst) return;
    se.click();
    setChosenFor({ inst, key });
    onChoose(key);
  }

  const art = inst ? (inst.gid ? null : inst.symbol ? null : artUrl('event', EVENT_ART[inst.kind] ?? '')) : null;
  const eventArt = inst ? artUrl('event', EVENT_ART[inst.kind] ?? '') : null;

  return (
    <AnimatePresence>
      {inst && (
        <motion.div className="fixed inset-0 z-40 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="choice">
          <div className="absolute inset-0 bg-black/85" />
          {inst.kind === 'rebel' && <div className="reach-flash absolute inset-0" />}
          {eventArt && <img src={eventArt} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
          <div className="relative mx-auto flex w-full max-w-md flex-col items-center px-4">
            <motion.div
              className={`w-[130%] -rotate-3 bg-gradient-to-r py-1.5 text-center font-title text-lg tracking-[0.3em] text-white text-stroke ${KIND_COLOR[inst.kind]}`}
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            >
              {KIND_LABEL[inst.kind]}
            </motion.div>
            <motion.div className="mt-3 h-40 w-[120px]" initial={{ x: 120, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.1, type: 'spring', stiffness: 260, damping: 22 }}>
              {inst.gid && GENERAL_BY_ID[inst.gid] ? (
                <Portrait gid={inst.gid} className="h-full w-full shadow-[0_0_30px_rgba(250,204,21,0.5)]" />
              ) : inst.symbol ? (
                <div className="flex h-full w-full items-center justify-center rounded-xl border-2 border-yellow-300 bg-black/60">
                  <SymbolTile id={inst.symbol} size={100} label={false} />
                </div>
              ) : art ? (
                <img src={art} alt="" className="h-full w-full rounded-xl border-2 border-yellow-300 object-cover" />
              ) : null}
            </motion.div>
            <h2 className="mt-3 text-center font-title text-[28px] leading-tight text-yellow-200 text-stroke">{inst.title}</h2>
            <p className="mt-1 text-center text-[14px] font-bold leading-snug text-paper">{inst.text}</p>
            {inst.warn && (
              <p className="mt-2 flex items-center gap-1 rounded-lg bg-red-900/80 px-2 py-1 text-[12px] font-bold text-red-100">
                <AlertTriangle size={14} />
                {inst.warn.replace(/^⚠\s*/, '')}
              </p>
            )}

            {!result && (
              <div className="mt-4 grid w-full gap-2.5">
                {inst.options.map((o) => {
                  const tone =
                    o.tone === 'ambition' ? 'from-red-600 to-red-900 border-red-300' : o.tone === 'virtue' ? 'from-amber-400 to-yellow-700 border-yellow-100' : 'from-slate-600 to-slate-800 border-slate-300';
                  const hl = chosen === o.key || (auto && !chosen && autoKey === o.key);
                  return (
                    <motion.button
                      type="button"
                      key={o.key}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => pick(o.key)}
                      disabled={!!chosen}
                      data-testid={`opt-${o.key}`}
                      className={`relative w-full rounded-xl border-2 bg-gradient-to-b px-3 py-2.5 text-left shadow-[0_4px_0_rgba(0,0,0,0.5)] ${tone} ${hl ? 'ring-4 ring-white' : ''} ${chosen && chosen !== o.key ? 'opacity-40' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-[20px] leading-tight text-white text-stroke">{o.label}</span>
                        {o.rate !== undefined && (
                          <span className={`shrink-0 rounded-lg px-2 py-0.5 font-num text-[15px] ${o.rate >= 60 ? 'bg-emerald-500 text-white' : o.rate >= 40 ? 'bg-yellow-300 text-ink' : 'bg-red-950 text-red-200'}`}>
                            {o.rate}%
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11.5px] font-bold leading-snug text-white/90">{o.sub}</div>
                    </motion.button>
                  );
                })}
              </div>
            )}

            {result && (
              <div className="mt-4 w-full">
                {result.rolled && result.rate !== undefined && result.roll !== undefined && (
                  <Roulette
                    rate={result.rate}
                    roll={result.roll}
                    speed={speed}
                    onEnd={() => {
                      setRolledFor(result);
                      se.verdict(result.ok);
                    }}
                  />
                )}
                {showText && (
                  <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mt-2 rounded-xl border border-yellow-600/60 bg-black/70 px-3 py-2.5 text-center">
                    <div className={`font-title text-2xl ${result.ok ? 'text-yellow-300' : 'text-red-400'}`}>{result.headline}</div>
                    <div className="mt-1 text-[13px] font-bold text-paper">{result.text}</div>
                    <button type="button" onClick={onNext} className="mt-2.5 w-full rounded-lg border border-yellow-300 bg-yellow-400 py-2 font-title text-lg text-ink" data-testid="choice-next">
                      {auto ? '次へ（自動）' : '次へ'}
                    </button>
                  </motion.div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
