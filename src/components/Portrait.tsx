import { artUrl } from '../data/art';
import { GENERAL_BY_ID } from '../data/generals';

export const FACTION_COLOR: Record<string, string> = { 魏: '#3b82f6', 蜀: '#10b981', 呉: '#ef4444', 群: '#a855f7' };
export const RARITY_RING: Record<string, string> = { N: 'frame-N', R: 'frame-R', SR: 'frame-SR', SSR: 'frame-SSR' };

/** 武将の肖像（画像が無ければ勢力色の札に名前） */
export function Portrait({ gid, className = '', rounded = 'rounded-lg', frame = true }: { gid: string; className?: string; rounded?: string; frame?: boolean }) {
  const g = GENERAL_BY_ID[gid];
  const url = artUrl('card', gid);
  const inner = url ? (
    <img src={url} alt={g?.name ?? gid} className={`h-full w-full object-cover object-top ${rounded}`} draggable={false} />
  ) : (
    <div className={`flex h-full w-full items-center justify-center font-title text-2xl text-white ${rounded}`} style={{ background: `linear-gradient(160deg, ${FACTION_COLOR[g?.faction ?? '群']}, #120c08)` }}>
      {g?.name.slice(0, 1)}
    </div>
  );
  if (!frame || !g) return <div className={`relative overflow-hidden ${rounded} ${className}`}>{inner}</div>;
  return (
    <div className={`relative p-[2px] ${rounded} ${RARITY_RING[g.rarity]} ${className}`}>
      <div className={`relative h-full w-full overflow-hidden ${rounded} ${g.rarity === 'SSR' ? 'holo' : ''}`}>{inner}</div>
    </div>
  );
}
