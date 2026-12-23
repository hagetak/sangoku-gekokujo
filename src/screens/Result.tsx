import { motion } from 'framer-motion';
import { BookOpen, Download, Home, Link2, RotateCcw, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { GateStrip } from '../components/MarchView';
import { Portrait } from '../components/Portrait';
import { artUrl } from '../data/art';
import { GENERAL_BY_ID } from '../data/generals';
import { GATES, ORIGIN_BY_ID, RANKS } from '../data/world';
import type { Breakdown, EndingDef, GameState } from '../types';
import { highlights } from '../utils/engine';
import { fmt, fmtJP, fmtMult } from '../utils/format';
import { se } from '../utils/sound';
import { track } from '../utils/track';

export const GAME_TITLE = '三国志・乱世下剋上スロット';
export const HASHTAG = '#乱世下剋上スロット';
export const CATCH = '1タップで10年、そして十三州へ。無名から皇帝を目指す三国志スロット';

export interface ResultInfo {
  s: GameState;
  bd: Breakdown;
  ending: EndingDef;
  title: string;
  hallRank: number | null;
  best: number;
  newEnding: boolean;
  newGenerals: number;
  daily?: string;
  dailyBest?: boolean;
}

const TIER_COLOR: Record<EndingDef['tier'], string> = { legend: '#facc15', good: '#fde68a', mid: '#cbd5e1', bad: '#f87171' };

/** 「9州制覇／益州で劉備に阻まれる（あと×1.4）」 */
export function marchLine(r: ResultInfo): { head: string; sub: string } {
  const m = r.s.march;
  if (!m) return { head: '', sub: '' };
  if (m.unified) return { head: '天下統一', sub: '十三州を平定し、皇帝に即位' };
  const at = m.stoppedAt !== undefined ? GATES[m.stoppedAt] : null;
  const who = at ? (m.stoppedAt === GATES.length - 1 ? m.steps[m.steps.length - 1]?.boss : at.boss) : undefined;
  return {
    head: `${m.conquered}州制覇`,
    sub: at ? `${at.name}${who ? `で${GENERAL_BY_ID[who]?.name ?? ''}` : ''}に阻まれる（あと×${(m.gap ?? 1).toFixed(1)}）` : '',
  };
}

export function shareText(r: ResultInfo) {
  const o = ORIGIN_BY_ID[r.s.origin];
  const ml = marchLine(r);
  return [
    `【${GAME_TITLE}】`,
    `${o.name}の天下統一戦：${ml.head}${r.s.march?.unified ? '！' : '/13'}`,
    ml.sub && !r.s.march?.unified ? ml.sub : '',
    `「${r.ending.name}」`,
    `覇業値 ${fmtJP(r.bd.total)}（${r.title}）`,
    r.daily ? `今日の乱世 ${r.daily.slice(5).replace('-', '/')}` : '',
    HASHTAG,
  ]
    .filter(Boolean)
    .join('\n');
}

/** 画像にする結果カード（この DOM を PNG にする） */
export function ResultCard({ r }: { r: ResultInfo }) {
  const o = ORIGIN_BY_ID[r.s.origin];
  const hl = highlights(r.s, 5);
  const bg = artUrl('bg', r.ending.bg);
  return (
    <div className="washi relative w-[360px] overflow-hidden rounded-2xl border-2 border-yellow-600 text-paper" data-testid="result-card">
      {bg && <img src={bg} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
      <div className="relative px-4 pb-3 pt-3">
        <div className="flex items-center justify-between text-[10px] font-bold text-yellow-200/80">
          <span className="font-title text-[12px] tracking-wider">{GAME_TITLE}</span>
          <span>{r.daily ? `今日の乱世 ${r.daily.slice(5).replace('-', '/')}` : '無名から皇帝への十年'}</span>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2 text-[13px] font-bold">
          <span style={{ color: o.color }}>{o.name}</span>
          <span className="text-paper/60">▶</span>
          <span className="font-title text-[18px] text-yellow-300">{RANKS[r.s.rank].name}</span>
        </div>
        <div className="mt-1 text-center" data-testid="card-march">
          <span className="font-num text-[30px] leading-none text-yellow-300">{marchLine(r).head}</span>
          {!r.s.march?.unified && <span className="ml-1 text-[13px] font-bold text-paper/80">/ 13州</span>}
        </div>
        <div className="mt-1">
          <GateStrip conquered={r.s.march?.conquered ?? 0} stoppedAt={r.s.march?.stoppedAt} small />
        </div>
        {marchLine(r).sub && <div className="mt-0.5 text-center text-[11px] font-bold text-red-200">{marchLine(r).sub}</div>}
        <div className="mt-1.5 text-center font-title text-[32px] leading-none text-stroke" style={{ color: TIER_COLOR[r.ending.tier] }}>
          {r.ending.name}
        </div>
        <div className="mt-1 text-center text-[11px] leading-snug text-paper/85">{r.ending.text}</div>
        <div className="mt-2 rounded-xl border border-yellow-700/70 bg-black/55 px-3 py-1.5 text-center">
          <div className="text-[11px] font-bold text-yellow-200">称号「{r.title}」 覇業値</div>
          <div className="font-num text-[34px] leading-none text-yellow-300">{fmt(r.bd.total)}</div>
          <div className="mt-1 text-[10.5px] font-bold text-paper/80">
            兵力 {fmtJP(r.bd.troops)} × 官職 {fmtMult(r.bd.rankMult)} × 配下 {fmtMult(r.bd.retainerMult * r.bd.synergyMult)} × 野望 {fmtMult(r.bd.ambitionMult)}
          </div>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {Array.from({ length: 4 }, (_, i) => {
            const x = r.s.retainers[i];
            return x ? (
              <div key={x.id} className="relative aspect-[3/4]">
                <Portrait gid={x.id} className="h-full w-full" />
                <div className="absolute inset-x-0 bottom-0 rounded-b-lg bg-black/80 text-center font-title text-[11px] text-white">{GENERAL_BY_ID[x.id].name}</div>
              </div>
            ) : (
              <div key={i} className="flex aspect-[3/4] items-center justify-center rounded-lg border border-dashed border-yellow-800/60 text-[10px] text-paper/40">
                —
              </div>
            );
          })}
        </div>
        {r.bd.synergies.length > 0 && (
          <div className="mt-1.5 flex flex-wrap justify-center gap-1">
            {r.bd.synergies.map((x) => (
              <span key={x.id} className="rounded-full border border-emerald-400/70 bg-emerald-950/80 px-2 text-[10px] font-bold text-emerald-200">
                {x.name} {fmtMult(x.mult)}
              </span>
            ))}
          </div>
        )}
        <div className="mt-2 rounded-xl border border-yellow-800/60 bg-black/50 px-2.5 py-1.5">
          <div className="mb-0.5 font-title text-[12px] text-yellow-200">十年の年表</div>
          <ul className="space-y-0.5">
            {hl.map((e, i) => (
              <li key={i} className="flex gap-1.5 text-[11px] leading-snug">
                <span className="w-8 shrink-0 font-num text-yellow-300">{e.year}年</span>
                <span className={e.tag === 'karma' ? 'text-fuchsia-200' : e.tag === 'march' ? 'font-bold text-yellow-100' : ''}>{e.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-paper/70">
          <span className="text-yellow-200">{HASHTAG}</span>
          <span>{typeof location !== 'undefined' ? location.host : ''}</span>
        </div>
      </div>
    </div>
  );
}

/** 覇業値の積み上げ（兵力 → ×官職 → ×配下 → ×野望） */
function BuildUp({ bd, onDone }: { bd: Breakdown; onDone: () => void }) {
  const steps = [
    { label: '兵力', v: bd.troops, m: '' },
    { label: '× 官職', v: bd.troops * bd.rankMult, m: fmtMult(bd.rankMult) },
    { label: '× 配下シナジー', v: bd.troops * bd.rankMult * bd.retainerMult * bd.synergyMult, m: fmtMult(bd.retainerMult * bd.synergyMult) },
    { label: '× 野望リスク', v: bd.total, m: fmtMult(bd.ambitionMult) },
  ];
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= steps.length) {
      onDone();
      return;
    }
    const t = window.setTimeout(() => {
      if (n === steps.length - 1) se.multHit(n * 3);
      else se.chain(n * 3, true);
      setN(n + 1);
    }, 420);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return (
    <div className="space-y-1 rounded-xl border border-yellow-700/60 bg-black/60 p-3" data-testid="buildup">
      {steps.slice(0, n).map((x, i) => (
        <motion.div key={i} initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex items-baseline justify-between">
          <span className="text-[13px] font-bold text-paper/80">
            {x.label} <span className="font-num text-yellow-300">{x.m}</span>
          </span>
          <span className={`font-num ${i === steps.length - 1 ? 'text-[28px] text-yellow-300' : 'text-[17px] text-paper'}`}>{fmt(x.v)}</span>
        </motion.div>
      ))}
    </div>
  );
}

export function Result({ r, onRetry, onHome, onZukan, challengeUrl }: { r: ResultInfo; onRetry: () => void; onHome: () => void; onZukan: () => void; challengeUrl: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<'ending' | 'build' | 'card'>('ending');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const text = shareText(r);
  const origin = typeof location !== 'undefined' ? location.origin : '';

  useEffect(() => {
    if (r.ending.tier === 'legend' || r.ending.tier === 'good') se.jackpot();
    else se.defeat();
  }, [r.ending.tier]);

  const saveImage = async () => {
    if (!ref.current || busy) return;
    setBusy(true);
    setMsg('');
    track('share_image');
    try {
      const { domToBlob } = await import('modern-screenshot');
      const blob = await domToBlob(ref.current, { scale: 2, backgroundColor: '#120a08' });
      const file = new File([blob], 'gekokujo-slot.png', { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({ files: [file], text: `${text}\n${origin}/` });
        } catch {
          /* キャンセル */
        }
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        setMsg('画像を保存しました。X に投稿するときに添付してください');
      }
    } catch {
      setMsg('画像を作れませんでした。スクリーンショットでどうぞ');
    } finally {
      setBusy(false);
    }
  };

  const postX = () => {
    track('share_x');
    const u = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(`${origin}/`)}`;
    window.open(u, '_blank', 'noopener,noreferrer');
  };

  const copyChallenge = async () => {
    try {
      await navigator.clipboard.writeText(challengeUrl);
      setMsg('挑戦状の URL をコピーしました（同じ乱世・同じ出身で勝負できます）');
    } catch {
      setMsg(challengeUrl);
    }
  };

  const bg = artUrl('bg', r.ending.bg);
  return (
    <div className="relative isolate mx-auto min-h-[100dvh] max-w-md overflow-hidden px-3 pb-8 pt-[max(12px,env(safe-area-inset-top))]" data-testid="result">
      {bg && <img src={bg} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-50" />}
      <div className="veil absolute inset-0 -z-10" />

      {stage === 'ending' && (
        <motion.button
          type="button"
          className="flex min-h-[90dvh] w-full flex-col items-center justify-center text-center"
          onClick={() => setStage('build')}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onAnimationComplete={() => window.setTimeout(() => setStage((x) => (x === 'ending' ? 'build' : x)), 2600)}
          data-testid="ending-reveal"
        >
          <div className="font-num text-[40px] leading-none text-yellow-300">
            {marchLine(r).head}
            {r.s.march?.unified ? '' : <span className="ml-1 text-[16px] text-paper/80">/ 13州</span>}
          </div>
          <div className="mt-2 w-full">
            <GateStrip conquered={r.s.march?.conquered ?? 0} stoppedAt={r.s.march?.stoppedAt} />
          </div>
          {marchLine(r).sub && <div className="mt-1 text-[13px] font-bold text-red-200">{marchLine(r).sub}</div>}
          <div className="mt-2 text-[13px] font-bold tracking-[0.4em] text-paper/70">ENDING</div>
          {r.newEnding && <div className="mt-1 rounded bg-red-600 px-2 text-[12px] font-bold text-white">エンディング初到達！</div>}
          <motion.div
            className="mt-3 font-title text-[56px] leading-tight text-stroke"
            style={{ color: TIER_COLOR[r.ending.tier] }}
            initial={{ scale: 2.4, opacity: 0, letterSpacing: '0.5em' }}
            animate={{ scale: 1, opacity: 1, letterSpacing: '0.05em' }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          >
            {r.ending.name}
          </motion.div>
          <motion.p className="mt-4 max-w-xs text-[15px] font-bold leading-relaxed text-paper" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
            {r.ending.text}
          </motion.p>
          <div className="mt-8 text-[12px] text-paper/50">タップで次へ</div>
        </motion.button>
      )}

      {stage !== 'ending' && (
        <div className="space-y-3">
          <BuildUp bd={r.bd} onDone={() => setStage('card')} />
          {stage === 'card' && (
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="space-y-3">
              <div className="flex justify-center">
                <div ref={ref}>
                  <ResultCard r={r} />
                </div>
              </div>
              <div className="text-center text-[12.5px] font-bold text-paper/90">
                {r.hallRank === 1 ? <span className="font-title text-[17px] text-yellow-300">★ 自己ベスト更新！ ★</span> : <span>自己ベスト {fmt(r.best)}{r.hallRank ? `（今回 ${r.hallRank}位）` : ''}</span>}
                {r.newGenerals > 0 && <span className="ml-2 text-emerald-300">図鑑に武将 +{r.newGenerals}</span>}
                {r.dailyBest && <div className="text-fuchsia-300">今日の乱世 自己ベスト！</div>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={saveImage} disabled={busy} className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-yellow-200 bg-gradient-to-b from-yellow-300 to-amber-600 py-3 font-title text-lg text-ink" data-testid="save-image">
                  <Download size={18} />
                  {busy ? '作成中…' : '画像を保存'}
                </button>
                <button type="button" onClick={postX} className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-300 bg-gradient-to-b from-slate-700 to-black py-3 font-title text-lg text-white" data-testid="share-x">
                  <Share2 size={18} />
                  Xでシェア
                </button>
              </div>
              {msg && <p className="text-center text-[12px] text-yellow-200">{msg}</p>}
              <button type="button" onClick={onRetry} className="w-full rounded-xl border-2 border-red-300 bg-gradient-to-b from-red-500 to-red-900 py-3 font-title text-2xl text-white shadow-[0_4px_0_rgba(0,0,0,0.5)]" data-testid="retry">
                <span className="inline-flex items-center gap-2">
                  <RotateCcw size={20} />
                  もう一度、十年を
                </span>
              </button>
              <div className="grid grid-cols-3 gap-2 text-[12px] font-bold">
                <button type="button" onClick={copyChallenge} className="flex items-center justify-center gap-1 rounded-lg border border-yellow-800 bg-black/50 py-2">
                  <Link2 size={14} />
                  挑戦状
                </button>
                <button type="button" onClick={onZukan} className="flex items-center justify-center gap-1 rounded-lg border border-yellow-800 bg-black/50 py-2">
                  <BookOpen size={14} />
                  図鑑
                </button>
                <button type="button" onClick={onHome} className="flex items-center justify-center gap-1 rounded-lg border border-yellow-800 bg-black/50 py-2">
                  <Home size={14} />
                  タイトル
                </button>
              </div>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}
