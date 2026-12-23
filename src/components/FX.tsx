import { AnimatePresence, motion } from 'framer-motion';

export type CutinTier = 'blue' | 'green' | 'red' | 'gold' | 'rainbow';

export interface CutinData {
  key: number;
  title: string;
  sub?: string;
  tier: CutinTier;
  /** 背景に出す大きな一文字 */
  kanji?: string;
  /** 帯の上に出す1枚絵（武将・計略） */
  image?: string;
}

const TIER_BG: Record<CutinTier, string> = {
  blue: 'linear-gradient(90deg, #1e3a8a, #3b82f6, #1e3a8a)',
  green: 'linear-gradient(90deg, #065f46, #10b981, #065f46)',
  red: 'linear-gradient(90deg, #7f1d1d, #ef4444, #7f1d1d)',
  gold: 'linear-gradient(90deg, #854d0e, #facc15, #854d0e)',
  rainbow: 'linear-gradient(90deg, #ef4444, #f59e0b, #facc15, #10b981, #3b82f6, #a855f7, #ef4444)',
};

/** 全画面カットイン（斜めの帯＋大書き）。タップで閉じる */
export function Cutin({ data, onDone }: { data: CutinData | null; onDone: () => void }) {
  return (
    <AnimatePresence>
      {data && (
        <motion.div
          key={data.key}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDone}
          role="alert"
        >
          <div className="absolute inset-0 bg-black/55" />
          {/* 集中線 */}
          <div
            className="absolute inset-[-50%] opacity-40"
            style={{ background: 'repeating-conic-gradient(from 0deg, rgba(255,255,255,0.35) 0deg 2deg, transparent 2deg 9deg)' }}
          />
          {data.kanji && (
            <motion.div
              className="absolute font-title text-[52vw] leading-none text-white/10 sm:text-[240px]"
              initial={{ scale: 2.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35 }}
            >
              {data.kanji}
            </motion.div>
          )}
          {data.image && (
            <motion.img
              src={data.image}
              alt=""
              className="absolute top-[8%] h-[52%] max-h-[420px] rounded-xl border-4 border-yellow-300 object-cover object-top shadow-[0_0_40px_rgba(250,204,21,0.7)]"
              style={{ aspectRatio: '3 / 4' }}
              initial={{ x: '60%', opacity: 0, scale: 1.2 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            />
          )}
          <motion.div
            className={`relative ${data.image ? 'mt-[48%]' : ''} w-[140%] -rotate-6 py-5 text-center shadow-2xl ${data.tier === 'rainbow' ? 'rainbow' : ''}`}
            style={{ background: TIER_BG[data.tier] }}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          >
            <div className="mx-auto max-w-md px-6">
              <motion.div
                className={`font-title leading-tight text-white text-stroke drop-shadow-[0_3px_0_rgba(0,0,0,0.6)] ${data.title.length > 12 ? 'text-[24px]' : data.title.length > 9 ? 'text-[28px]' : 'text-[34px]'}`}
                initial={{ scale: 1.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.12, type: 'spring', stiffness: 400, damping: 18 }}
              >
                {data.title}
              </motion.div>
              {data.sub && <div className="mt-1 font-body text-[15px] font-bold text-white drop-shadow">{data.sub}</div>}
            </div>
          </motion.div>
          <div className="absolute bottom-[max(20px,env(safe-area-inset-bottom))] text-[11px] font-bold text-white/60">タップで次へ</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** 浮かび上がって消える数字・文字 */
export function Popup({ text, color = '#facc15', className = '' }: { text: string; color?: string; className?: string }) {
  return (
    <motion.div
      className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 whitespace-nowrap font-num text-[15px] text-stroke ${className}`}
      style={{ color }}
      initial={{ y: 0, opacity: 0, scale: 0.6 }}
      animate={{ y: -28, opacity: [0, 1, 1, 0], scale: 1.1 }}
      transition={{ duration: 0.9 }}
    >
      {text}
    </motion.div>
  );
}
