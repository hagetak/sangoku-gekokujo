import { animate } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { fmt } from '../utils/format';

/** 数字がカウントアップする表示 */
export function AnimatedNumber({ value, duration = 0.35, className }: { value: number; duration?: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const ctrl = animate(from.current, value, {
      duration,
      ease: 'easeOut',
      onUpdate: (v) => setShown(v),
    });
    from.current = value;
    return () => ctrl.stop();
  }, [value, duration]);
  return <span className={className}>{fmt(shown)}</span>;
}
