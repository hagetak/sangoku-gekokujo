import { artUrl } from '../data/art';
import { SYMBOLS } from '../data/slotEvents';
import type { SymbolId } from '../types';

/** リールの図柄（画像＋小さな漢字。画像が無ければ漢字の札） */
export function SymbolTile({ id, size = 64, label = true }: { id: SymbolId; size?: number; label?: boolean }) {
  const s = SYMBOLS[id];
  const url = artUrl('symbol', s.art);
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }} aria-label={s.name}>
      {url ? (
        <img src={url} alt="" className="h-full w-full object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)]" draggable={false} />
      ) : (
        <div
          className="flex h-[88%] w-[88%] items-center justify-center rounded-xl border-2 font-title text-white text-stroke"
          style={{ background: `radial-gradient(circle at 35% 30%, ${s.color}, #1c0f0a)`, borderColor: s.color, fontSize: size * 0.5 }}
        >
          {s.kanji}
        </div>
      )}
      {label && url && (
        <span
          className="absolute -bottom-0.5 right-0 rounded px-1 font-title text-[11px] leading-tight text-white"
          style={{ background: s.color, textShadow: '0 1px 1px rgba(0,0,0,0.7)' }}
        >
          {s.kanji}
        </span>
      )}
    </div>
  );
}
