import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { HYPE_LABEL, REEL_STRIP } from '../data/slotEvents';
import type { Hype, SymbolId } from '../types';
import { se } from '../utils/sound';
import { SymbolTile } from './SymbolTile';

export interface SpinView {
  id: number;
  symbols: [SymbolId, SymbolId, SymbolId];
  reach: boolean;
  revival: boolean;
  hype: Hype;
}

const SIZE = 88;

function Reel({ spinning, symbol, win, slow }: { spinning: boolean; symbol: SymbolId; win: boolean; slow: boolean }) {
  return (
    <div className={`reel-window relative h-[112px] w-[104px] overflow-hidden rounded-lg ${win ? 'reach-glow' : ''}`}>
      {spinning ? (
        <div className="reel-spin flex flex-col items-center" style={{ animationDuration: slow ? '0.42s' : undefined }}>
          {[...REEL_STRIP, ...REEL_STRIP].map((s, i) => (
            <div key={i} className="flex h-[112px] items-center justify-center">
              <SymbolTile id={s} size={SIZE} label={false} />
            </div>
          ))}
        </div>
      ) : (
        <motion.div
          key={symbol}
          className="flex h-full items-center justify-center"
          initial={{ y: -26, scale: 1.08 }}
          animate={{ y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 600, damping: 18 }}
        >
          <SymbolTile id={symbol} size={SIZE} />
        </motion.div>
      )}
    </div>
  );
}

/**
 * 3リールの筐体。view.id が変わるたびに回して、左→中→右の順に止める。
 * 1・2リールがそろうとリーチ（3リール目をじらす）。revival は一度外して「復活」させる。
 */
export function SlotMachine({ view, speed, onDone, hypeText }: { view: SpinView | null; speed: number; onDone: () => void; hypeText: string }) {
  const [spinning, setSpinning] = useState([false, false, false]);
  const [faces, setFaces] = useState<SymbolId[]>(['troop', 'jade', 'horse']);
  const [banner, setBanner] = useState<string | null>(null);
  const [settled, setSettled] = useState(true);
  const done = useRef(onDone);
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
    let t = 520;
    at(t, () => {
      se.stop();
      setFaces((f) => [target[0], f[1], f[2]]);
      setSpinning((s) => [false, s[1], s[2]]);
    });
    t += 330;
    at(t, () => {
      se.stop();
      setFaces((f) => [f[0], target[1], f[2]]);
      setSpinning((s) => [s[0], false, s[2]]);
      if (view.reach) {
        se.reach();
        setBanner('リーチ！');
      }
    });
    t += view.reach ? 1250 : 330;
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
      t += 750;
      at(t, () => {
        se.kyuin();
        setBanner('復活!!');
        setSpinning([false, false, true]);
      });
      t += 700;
    }
    at(t, () => {
      stopSpin();
      se.stop();
      setFaces([target[0], target[1], target[2]]);
      setSpinning([false, false, false]);
      setBanner(null);
      setSettled(true);
    });
    at(t + 120, () => done.current());
    return () => {
      timers.forEach((x) => window.clearTimeout(x));
      stopSpin();
    };
  }, [view, speed]);

  const win =
    settled && view
      ? (() => {
          const [a, b, c] = view.symbols;
          return [a === b || a === c, a === b || b === c, a === c || b === c];
        })()
      : [false, false, false];

  return (
    <div className={`slot-cabinet relative rounded-2xl px-3 pb-3 pt-2 ${view && !settled && view.hype > 0 ? `hype-${view.hype}` : ''}`} data-testid="slot">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`h-2 w-2 rounded-full bg-yellow-300 ${spinning.some(Boolean) ? 'lamp-blink' : 'opacity-40'}`} style={{ animationDelay: `${i * 0.12}s` }} />
          ))}
        </span>
        <span className="font-title tracking-widest text-yellow-300">乱 世 ス ロ ッ ト</span>
        <span className={`rounded px-1.5 ${view && view.hype > 0 && !settled ? 'bg-red-600 text-white' : 'text-yellow-200/40'}`}>{view && !settled ? HYPE_LABEL[view.hype] : '—'}</span>
      </div>
      <div className={`flex justify-center gap-2 ${banner === 'リーチ！' ? 'reach-flash rounded-lg' : ''}`}>
        {[0, 1, 2].map((i) => (
          <Reel key={i} spinning={spinning[i]} symbol={faces[i]} win={win[i] && !!view && view.symbols.filter((x) => x === faces[i]).length >= 2} slow={i === 2 && !!view?.reach} />
        ))}
      </div>
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner}
            className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-title text-4xl text-yellow-300 text-stroke drop-shadow-[0_0_12px_rgba(239,68,68,0.9)]"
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
