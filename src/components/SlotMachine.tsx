import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { HYPE_LABEL, REEL_STRIP, ROLE_INFO, SYMBOLS } from '../data/slotEvents';
import type { Hype, Role, SymbolId } from '../types';
import { YAKU_ROLES } from '../utils/engine';
import { se } from '../utils/sound';
import { SymbolTile } from './SymbolTile';

export interface SpinView {
  id: number;
  role: Role;
  symbols: [SymbolId, SymbolId, SymbolId];
  reach: boolean;
  revival: boolean;
  hype: Hype;
}

const SIZE = 84;

function Reel({ spinning, symbol, win, slow }: { spinning: boolean; symbol: SymbolId; win: boolean; slow: boolean }) {
  return (
    <div className={`reel-window relative h-[100px] w-[100px] short:h-[78px] overflow-hidden rounded-lg ${win ? 'reach-glow' : ''}`}>
      {spinning ? (
        <div className="reel-spin flex flex-col items-center" style={{ animationDuration: slow ? '0.42s' : undefined }}>
          {[...REEL_STRIP, ...REEL_STRIP].map((s, i) => (
            <div key={i} className="flex h-[100px] short:h-[78px] items-center justify-center">
              <div className="short:scale-[0.82]">
                <SymbolTile id={s} size={SIZE} label={false} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <motion.div
          key={symbol}
          className="flex h-full items-center justify-center"
          initial={{ y: -22, scale: 1.08 }}
          animate={{ y: 0, scale: win ? 1.06 : 1 }}
          transition={{ type: 'spring', stiffness: 600, damping: 18 }}
        >
          <div className="short:scale-[0.82]">
            <SymbolTile id={symbol} size={SIZE} />
          </div>
        </motion.div>
      )}
    </div>
  );
}

/** 揃った役の名前（例：名馬×3【名将登用】） */
export function roleName(role: Role): string {
  const info = ROLE_INFO[role];
  if (!info.symbol) return info.label;
  return `${SYMBOLS[info.symbol].name}×${info.count}【${info.label}】`;
}

/**
 * 3リールの筐体。view.id が変わるたびに回して、左→中→右の順に止める。
 * 1・2リールがそろうとリーチ（3リール目をじらす）。revival は一度外して「復活」させる。
 * skip が増えたら、回転中でもすぐ最終の出目で止める（タップで早送り）。
 */
export function SlotMachine({
  view,
  speed,
  skip,
  onDone,
  hypeText,
  yaku,
  onPaytable,
}: {
  view: SpinView | null;
  speed: number;
  skip: number;
  onDone: () => void;
  hypeText: string;
  yaku: Role[];
  onPaytable: () => void;
}) {
  const [spinning, setSpinning] = useState([false, false, false]);
  const [faces, setFaces] = useState<SymbolId[]>(['troop', 'jade', 'horse']);
  const [banner, setBanner] = useState<string | null>(null);
  const [settled, setSettled] = useState(true);
  const done = useRef(onDone);
  const finish = useRef<(() => void) | null>(null);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!view) return;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms * speed));
    at(0, () => {
      setSettled(false);
      setBanner(null);
      setSpinning([true, true, true]);
    });
    const stopSpin = se.startSpin(60);
    const target = view.symbols;
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      timers.forEach((x) => window.clearTimeout(x));
      stopSpin();
      se.stop();
      setFaces([target[0], target[1], target[2]]);
      setSpinning([false, false, false]);
      setBanner(null);
      setSettled(true);
      finish.current = null;
      window.setTimeout(() => done.current(), 80);
    };
    finish.current = end;
    let t = 380;
    at(t, () => {
      se.stop();
      setFaces((f) => [target[0], f[1], f[2]]);
      setSpinning((s) => [false, s[1], s[2]]);
    });
    t += 220;
    at(t, () => {
      se.stop();
      setFaces((f) => [f[0], target[1], f[2]]);
      setSpinning((s) => [s[0], false, s[2]]);
      if (view.reach) {
        se.reach();
        setBanner('リーチ！');
      }
    });
    t += view.reach ? 800 : 220;
    if (view.revival) {
      // いったん外れ目で止めてから復活
      const miss = REEL_STRIP.find((x) => x !== target[2] && x !== target[0]) ?? 'fire';
      at(t, () => {
        se.stop();
        stopSpin();
        setFaces((f) => [f[0], f[1], miss]);
        setSpinning([false, false, false]);
        setBanner('…');
      });
      t += 450;
      at(t, () => {
        se.kyuin();
        setBanner('復活!!');
        setSpinning([false, false, true]);
      });
      t += 450;
    }
    at(t, end);
    return () => {
      timers.forEach((x) => window.clearTimeout(x));
      stopSpin();
      finish.current = null;
    };
  }, [view, speed]);

  // タップで早送り
  useEffect(() => {
    if (skip) finish.current?.();
  }, [skip]);

  const win =
    settled && view
      ? (() => {
          const [a, b, c] = view.symbols;
          return [a === b || a === c, a === b || b === c, a === c || b === c];
        })()
      : [false, false, false];
  const info = view ? ROLE_INFO[view.role] : null;
  const label = settled && view && info ? (info.count ? roleName(view.role) : 'ハズレ') : null;

  return (
    <div className={`slot-cabinet relative rounded-2xl px-3 pb-2 pt-2 ${view && !settled && view.hype > 0 ? `hype-${view.hype}` : ''}`} data-testid="slot">
      <div className="mb-1.5 flex h-5 items-center justify-between text-[11px] font-bold">
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`h-2 w-2 rounded-full bg-yellow-300 ${spinning.some(Boolean) ? 'lamp-blink' : 'opacity-40'}`} style={{ animationDelay: `${i * 0.12}s` }} />
          ))}
        </span>
        <AnimatePresence mode="wait">
          {label ? (
            <motion.span
              key={`${view?.id}-label`}
              initial={{ scale: 1.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`font-title text-[15px] ${info?.count === 3 ? (view?.role === 'fire3' ? 'text-violet-300' : 'text-yellow-300') : info?.count === 2 ? 'text-orange-200' : 'text-paper/50'}`}
              data-testid="role-label"
            >
              {label}
            </motion.span>
          ) : (
            <motion.span key="title" className="font-title tracking-widest text-yellow-300">
              乱 世 ス ロ ッ ト
            </motion.span>
          )}
        </AnimatePresence>
        <span className={`rounded px-1.5 ${view && view.hype > 0 && !settled ? 'bg-red-600 text-white' : 'text-yellow-200/40'}`}>{view && !settled ? HYPE_LABEL[view.hype] : '—'}</span>
      </div>
      <div className={`flex justify-center gap-2 ${banner === 'リーチ！' ? 'reach-flash rounded-lg' : ''}`}>
        {[0, 1, 2].map((i) => (
          <Reel key={i} spinning={spinning[i]} symbol={faces[i]} win={win[i] && !!view && view.symbols.filter((x) => x === faces[i]).length >= 2} slow={i === 2 && !!view?.reach} />
        ))}
      </div>
      {/* 役札：揃えた3つ揃い（タップで役表） */}
      <button type="button" onClick={onPaytable} className="mt-1.5 flex w-full items-center gap-1.5 rounded-lg bg-black/40 px-1.5 py-1" data-testid="yaku-board" aria-label="役表を見る">
        <span className="shrink-0 text-[10px] font-bold text-paper/70">役札</span>
        <span className="flex flex-1 justify-center gap-1">
          {YAKU_ROLES.map((r) => {
            const sym = ROLE_INFO[r].symbol!;
            const got = yaku.includes(r);
            return (
              <span key={r} className={`rounded ${got ? 'bg-yellow-400/25 ring-1 ring-yellow-300' : 'opacity-30 grayscale'}`}>
                <SymbolTile id={sym} size={22} label={false} />
              </span>
            );
          })}
        </span>
        <span className="shrink-0 font-num text-[11px] text-yellow-300">{yaku.length}/7</span>
        <span className="shrink-0 rounded border border-yellow-700 px-1 text-[10px] font-bold text-yellow-200">役表</span>
      </button>
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner}
            className="pointer-events-none absolute inset-x-0 top-[44%] -translate-y-1/2 text-center font-title text-4xl text-yellow-300 text-stroke drop-shadow-[0_0_12px_rgba(239,68,68,0.9)]"
            initial={{ scale: 2.2, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {banner}
          </motion.div>
        )}
      </AnimatePresence>
      {hypeText && !settled && (
        <div className="pointer-events-none absolute inset-x-0 -top-3 text-center">
          <span className="rounded-full bg-black/80 px-3 py-0.5 text-[12px] font-bold text-yellow-200">{hypeText}</span>
        </div>
      )}
    </div>
  );
}
