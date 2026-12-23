import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="flex max-h-[88vh] w-full max-w-md flex-col rounded-t-2xl border border-yellow-700/60 bg-[#1c1310] shadow-2xl sm:rounded-2xl"
            initial={{ y: 60 }}
            animate={{ y: 0 }}
            exit={{ y: 60 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-yellow-800/50 px-4 py-3">
              <h2 className="font-title text-lg text-yellow-300">{title}</h2>
              <button type="button" onClick={onClose} aria-label="閉じる" className="rounded-full p-1 text-paper/80 hover:bg-white/10">
                <X size={20} />
              </button>
            </div>
            <div className="overflow-y-auto px-4 py-3">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function MainButton({
  children,
  onClick,
  disabled,
  tone = 'red',
  pulse,
  testId,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  tone?: 'red' | 'gold' | 'blue' | 'gray';
  pulse?: boolean;
  testId?: string;
}) {
  const bg = {
    red: 'from-red-500 to-red-800 border-red-300',
    gold: 'from-yellow-300 to-amber-600 border-yellow-100 text-ink',
    blue: 'from-sky-500 to-blue-800 border-sky-300',
    gray: 'from-stone-500 to-stone-700 border-stone-400',
  }[tone];
  return (
    <motion.button
      type="button"
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.95 }}
      animate={pulse && !disabled ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={pulse ? { repeat: Infinity, duration: 1.1 } : undefined}
      className={`w-full rounded-xl border-2 bg-gradient-to-b px-4 py-3 font-title text-xl text-white shadow-[0_4px_0_rgba(0,0,0,0.5)] disabled:opacity-45 ${bg}`}
    >
      {children}
    </motion.button>
  );
}

export function SubButton({ children, onClick, disabled, active, label }: { children: ReactNode; onClick?: () => void; disabled?: boolean; active?: boolean; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      className={`flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-[13px] font-bold transition disabled:opacity-40 ${
        active ? 'border-yellow-300 bg-yellow-400 text-ink' : 'border-yellow-800/70 bg-black/40 text-paper hover:bg-white/10'
      }`}
    >
      {children}
    </button>
  );
}
