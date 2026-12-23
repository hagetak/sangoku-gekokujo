import { motion } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';
import { artUrl } from '../data/art';
import { ORIGINS } from '../data/world';
import type { OriginId } from '../types';
import { se } from '../utils/sound';

/** 出身選択（開始時1タップ） */
export function OriginSelect({ onPick, onBack, fixed }: { onPick: (o: OriginId) => void; onBack: () => void; fixed?: OriginId }) {
  const list = fixed ? ORIGINS.filter((o) => o.id === fixed) : ORIGINS;
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-4 pb-6 pt-[max(12px,env(safe-area-inset-top))]">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="戻る" className="rounded-full border border-yellow-800/70 bg-black/50 p-1.5">
          <ChevronLeft size={18} />
        </button>
        <h2 className="font-title text-2xl text-yellow-200">出身を選べ</h2>
      </div>
      <p className="mt-1 text-[12px] text-paper/75">184年、黄巾の乱。あなたはまだ何者でもない――</p>
      <div className="mt-3 flex flex-1 flex-col gap-3">
        {list.map((o, i) => {
          const img = artUrl('origin', o.art);
          return (
            <motion.button
              type="button"
              key={o.id}
              data-testid={`origin-${o.id}`}
              onClick={() => {
                se.promote();
                onPick(o.id);
              }}
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: i * 0.08 }}
              whileTap={{ scale: 0.97 }}
              className="relative flex min-h-[150px] flex-1 overflow-hidden rounded-2xl border-2 bg-black/60 text-left"
              style={{ borderColor: o.color }}
            >
              {img ? (
                <img src={img} alt="" className="absolute inset-y-0 right-0 h-full w-[48%] object-cover object-top" />
              ) : (
                <div className="absolute inset-y-0 right-0 flex w-[40%] items-center justify-center font-title text-[80px] opacity-30" style={{ color: o.color }}>
                  {o.name.slice(0, 1)}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-black via-black/85 to-transparent" />
              <div className="relative flex w-[66%] flex-col justify-center p-3">
                <div className="font-title text-[26px] leading-tight text-stroke" style={{ color: o.color }}>
                  {o.name}
                </div>
                <div className="text-[12px] font-bold text-yellow-100">{o.catch}</div>
                <p className="mt-1 text-[11.5px] leading-snug text-paper/85">{o.text}</p>
                <ul className="mt-1.5 space-y-0.5">
                  {o.perks.map((p) => (
                    <li key={p} className="text-[11.5px] font-bold text-paper">
                      ・{p}
                    </li>
                  ))}
                </ul>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
