import { motion } from 'framer-motion';
import { BookOpen, CalendarDays, HelpCircle, Info, Swords, Volume2, VolumeX } from 'lucide-react';
import { artUrl } from '../data/art';
import { fmtJP } from '../utils/format';
import { se } from '../utils/sound';
import { CATCH } from './Result';

interface Props {
  muted: boolean;
  best: number;
  plays: number;
  dailyBest: number;
  challenge?: { origin: string } | null;
  onStart: () => void;
  onDaily: () => void;
  onZukan: () => void;
  onHelp: () => void;
  onAbout: () => void;
}

export function Title({ muted, best, plays, dailyBest, challenge, onStart, onDaily, onZukan, onHelp, onAbout }: Props) {
  const bg = artUrl('bg', 'title-main');
  return (
    <div className="relative isolate mx-auto flex min-h-[100dvh] max-w-md flex-col items-center overflow-hidden px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]">
      {bg && <img src={bg} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/40 via-black/30 to-black/90" />
      <div className="flex w-full justify-end gap-2">
        <button type="button" onClick={onAbout} aria-label="このゲームについて" className="rounded-full border border-yellow-800/70 bg-black/50 p-2">
          <Info size={18} />
        </button>
        <button type="button" onClick={() => se.setMuted(!muted)} aria-label={muted ? '音を出す' : 'ミュート'} className="rounded-full border border-yellow-800/70 bg-black/50 p-2">
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>

      <motion.div className="mt-[10vh] text-center" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.8 }}>
        <div className="font-title text-[17px] tracking-[0.35em] text-yellow-200 text-stroke">三国志</div>
        <h1 className="mt-1 font-title text-[46px] leading-[1.05] text-white text-stroke drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]">
          乱世
          <span className="text-red-500">下剋上</span>
          <br />
          スロット
        </h1>
        <div className="mt-2 inline-block rounded bg-black/60 px-3 py-0.5 font-title text-[15px] text-yellow-300">〜無名から皇帝への十年〜</div>
        <p className="mt-3 text-[13px] font-bold text-paper drop-shadow">{CATCH}</p>
      </motion.div>

      <div className="mt-auto w-full space-y-2.5">
        {challenge && <div className="rounded-lg border border-fuchsia-400/60 bg-fuchsia-950/70 px-3 py-1.5 text-center text-[12px] font-bold text-fuchsia-100">挑戦状が届いています。同じ乱世で勝負！</div>}
        <motion.button
          type="button"
          onClick={onStart}
          whileTap={{ scale: 0.95 }}
          animate={{ scale: [1, 1.04, 1] }}
          transition={{ repeat: Infinity, duration: 1.4 }}
          data-testid="start"
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-red-300 bg-gradient-to-b from-red-500 to-red-900 py-4 font-title text-[26px] text-white shadow-[0_5px_0_rgba(0,0,0,0.55)]"
        >
          <Swords size={24} />
          {challenge ? '挑戦を受ける' : '旗揚げする'}
        </motion.button>
        <button
          type="button"
          onClick={onDaily}
          data-testid="daily"
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-fuchsia-300/80 bg-gradient-to-b from-fuchsia-700 to-fuchsia-950 py-2.5 font-title text-lg text-white"
        >
          <CalendarDays size={18} />
          今日の乱世
          <span className="text-[11px] font-bold text-fuchsia-200">（全員同じ運命）{dailyBest ? ` 本日最高 ${fmtJP(dailyBest)}` : ''}</span>
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onZukan} data-testid="zukan" className="flex items-center justify-center gap-1.5 rounded-xl border border-yellow-700 bg-black/60 py-2.5 font-bold">
            <BookOpen size={16} />
            図鑑・戦績
          </button>
          <button type="button" onClick={onHelp} data-testid="help" className="flex items-center justify-center gap-1.5 rounded-xl border border-yellow-700 bg-black/60 py-2.5 font-bold">
            <HelpCircle size={16} />
            遊び方
          </button>
        </div>
        {plays > 0 && (
          <p className="text-center text-[11px] text-paper/70">
            出陣 {plays}回・最高覇業値 {fmtJP(best)}
          </p>
        )}
        <button type="button" onClick={onAbout} className="mx-auto block text-[12px] text-paper/75 underline underline-offset-4" data-testid="open-about">
          三国志をもっと楽しむ（年表・名場面・おすすめ）
        </button>
      </div>
    </div>
  );
}
