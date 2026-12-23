import { AnimatePresence, motion } from 'framer-motion';
import { FastForward, Play, ScrollText, Square, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChoiceModal } from '../components/ChoiceModal';
import { GateStrip, MarchView } from '../components/MarchView';
import { Cutin, type CutinData } from '../components/FX';
import { BalanceGauge, RankBadge, RetainerBar, ScoreBoard, YearBar } from '../components/Hud';
import { SlotMachine, roleName, type SpinView } from '../components/SlotMachine';
import { OfferPick, Paytable } from '../components/SlotExtras';
import { Modal } from '../components/ui';
import { artUrl, preload } from '../data/art';
import { GENERAL_BY_ID } from '../data/generals';
import { ROLE_INFO, SYMBOLS } from '../data/slotEvents';
import { ERAS, GATES, MERIT_THRESHOLD, RANKS, eraOf } from '../data/world';
import type { ChoiceResult, GameState, MarchResult, SpinOutcome } from '../types';
import { autoChoose } from '../utils/ai';
import { YEARS, choose, endYear, pickOffer, spin } from '../utils/engine';
import { forecast, runMarch } from '../utils/march';
import { fmt, fmtJP, fmtMult } from '../utils/format';
import type { Rng } from '../utils/rng';
import { activeSynergies } from '../utils/score';
import { se } from '../utils/sound';
import { DECAY, LOYALTY_RED, decayOf, gname, loyaltyFactors } from '../utils/state';

const AIM_NAME = { 覇: '野望派', 仁: '人望派', 中: '中立' } as const;
import { KEYS, saveValue } from '../utils/storage';
import { track } from '../utils/track';

interface Props {
  initial: GameState;
  rng: Rng;
  auto: boolean;
  setAuto: (v: boolean) => void;
  fast: boolean;
  setFast: (v: boolean) => void;
  muted: boolean;
  onFinish: (s: GameState) => void;
}

/** 予告の長さ（ms）。段階が上がるほどじらす */
const HYPE_MS = [0, 400, 650, 950];

/** 次の目標：天下統一戦の進軍予想と、論功行賞までの兵力 */
function GoalRow({ s }: { s: GameState }) {
  const fc = forecast(s);
  const nextMerit = [2, 4, 6, 8].find((y) => y >= s.year);
  const showMerit = nextMerit !== undefined && s.rank < 4 && s.year < 9;
  const need = showMerit ? MERIT_THRESHOLD[s.rank] : 0;
  const pct = showMerit ? Math.min(100, (s.troops / need) * 100) : 0;
  const k = s.karma.filter((x) => !x.paid && x.readyAt < 99).length;
  return (
    <div className="space-y-1 rounded-lg bg-black/50 px-2.5 py-1.5 text-[11px] font-bold text-paper/85" data-testid="goal">
      <div className="flex items-center justify-between">
        <span>
          進軍予想 <span className="font-num text-[14px] text-yellow-300">{fc}</span>/13州
          <span className="ml-1 text-paper/60">{fc >= 13 ? '天下統一圏！' : `（${GATES[fc].name}で苦戦）`}</span>
        </span>
        <span className="text-paper/60">{s.year >= 10 ? '今年で天下統一戦へ' : `あと${11 - s.year}年`}</span>
      </div>
      <GateStrip conquered={fc} small />
      {showMerit && (
        <div>
          <div className="flex justify-between">
            <span>
              {nextMerit}年目末の論功行賞：兵力 {fmtJP(need)} で<span className="text-yellow-300">{RANKS[s.rank + 1].name}</span>へ
            </span>
            {k > 0 && <span className="text-fuchsia-300">伏線 {k}</span>}
          </div>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <motion.div className={`h-full ${pct >= 100 ? 'bg-yellow-300' : 'bg-orange-500'}`} animate={{ width: `${pct}%` }} />
          </div>
        </div>
      )}
      {!showMerit && k > 0 && <div className="text-right text-fuchsia-300">伏線 {k}</div>}
    </div>
  );
}

/** 振動（対応端末だけ。iOS Safari は非対応で何も起きない） */
function buzz(pattern: number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* 何もしない */
  }
}

interface Toast {
  key: number;
  title: string;
  text: string;
  lines: { t: string; c: string }[];
}

export function Game({ initial, rng, auto, setAuto, fast, setFast, muted, onFinish }: Props) {
  const [s, setS] = useState<GameState>(initial);
  const sRef = useRef(s);
  useEffect(() => {
    sRef.current = s;
  }, [s]);
  const [view, setView] = useState<SpinView | null>(null);
  const [hypeText, setHypeText] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [cutin, setCutin] = useState<CutinData | null>(null);
  const [choiceResult, setChoiceResult] = useState<ChoiceResult | null>(null);
  /** 天下統一戦の結果（再生中） */
  const [march, setMarch] = useState<{ state: GameState; result: MarchResult } | null>(null);
  /** スロットの演出が終わってから2択を開く */
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [hypeFlash, setHypeFlash] = useState(0);
  const [showPay, setShowPay] = useState(false);
  /** タップで早送り：増えるたびにリール・待ち・カットインを1つ飛ばす */
  const [skipN, setSkipN] = useState(0);
  const skippers = useRef(new Set<() => void>());
  const offerDone = useRef<((gid: string) => void) | null>(null);
  const speed = fast || auto ? 0.5 : 1;
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  const alive = useRef(true);
  const busyRef = useRef(busy);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);
  const reelDone = useRef<(() => void) | null>(null);
  const cutinDone = useRef<(() => void) | null>(null);
  const choiceDone = useRef<(() => void) | null>(null);

  useEffect(() => {
    alive.current = true;
    preload([
      ...ERAS.map((e) => artUrl('bg', e.bg)),
      ...Object.values(SYMBOLS).map((x) => artUrl('symbol', x.art)),
      artUrl('event', 'rebel'),
      artUrl('event', 'final'),
      artUrl('event', 'demon'),
      artUrl('event', 'holy'),
    ]);
    return () => {
      alive.current = false;
    };
  }, []);

  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const end = () => {
        skippers.current.delete(end);
        window.clearTimeout(id);
        resolve();
      };
      const id = window.setTimeout(end, ms * speedRef.current);
      skippers.current.add(end);
    });
  const skip = () => {
    setSkipN((n) => n + 1);
    for (const f of [...skippers.current]) f();
  };
  const showCutin = (d: Omit<CutinData, 'key'>, ms = 1300) =>
    new Promise<void>((resolve) => {
      let finished = false;
      const end = () => {
        if (finished) return;
        finished = true;
        skippers.current.delete(end);
        setCutin(null);
        cutinDone.current = null;
        window.setTimeout(resolve, 120);
      };
      cutinDone.current = end;
      skippers.current.add(end);
      setCutin({ ...d, key: Date.now() + Math.random() });
      window.setTimeout(end, ms * speedRef.current);
    });

  /** スロットの結果を見せる（差分・登用・昇進・覚醒・謀反） */
  async function presentOutcome(o: SpinOutcome, cur: GameState) {
    const info = ROLE_INFO[o.role];
    const lines: Toast['lines'] = [];
    const dT = o.after.troops - o.before.troops;
    lines.push({ t: `兵力 ${dT >= 0 ? '+' : ''}${fmt(dT)}`, c: dT >= 0 ? '#fdba74' : '#f87171' });
    const dA = Math.round(o.after.ambition - o.before.ambition);
    const dV = Math.round(o.after.virtue - o.before.virtue);
    if (dA) lines.push({ t: `野望 ${dA > 0 ? '+' : ''}${dA}`, c: '#fca5a5' });
    if (dV) lines.push({ t: `人望 ${dV > 0 ? '+' : ''}${dV}`, c: '#fde68a' });
    if (o.recruited) lines.push({ t: `${gname(o.recruited)} 加入`, c: '#6ee7b7' });
    if (o.converted) lines.push({ t: `${gname(o.converted)}は兵を残して去った`, c: '#a8a29e' });
    if (o.planted) lines.push({ t: '伏線が張られた…', c: '#f0abfc' });
    if (o.newYaku) lines.push({ t: `役札+1（${cur.yaku.length}/7）`, c: '#facc15' });
    setToast({ key: Date.now(), title: info.count ? roleName(o.role) : 'ハズレ', text: `${o.title}：${o.text}`, lines });
    if (info.count === 3) {
      buzz(o.role === 'jade3' ? [60, 40, 60, 40, 160] : o.role === 'fire3' ? [200] : [50, 30, 80]);
      if (o.role === 'jade3') se.jackpot();
      else if (o.role === 'fire3') se.defeat();
      else se.fanfare(o.hype >= 2);
    } else if (info.count === 2) se.coin();

    if (o.recruited) {
      const g = GENERAL_BY_ID[o.recruited];
      // 2人から選んだときは選んだ画面で見せているので、カットインは天下の名将（SSR）だけ
      if (g.rarity === 'SSR' && !o.offer) {
        se.whoosh();
        await showCutin({ title: `${g.name} 登用！`, sub: g.skillText, tier: 'rainbow', image: artUrl('card', g.id) ?? undefined, kanji: '将' }, 1100);
      }
    }
    if (o.yakuBonus) {
      se.fanfare(true);
      await showCutin({ title: `役札${o.yakuBonus.count}種 天運！`, sub: `兵力 ${fmtMult(o.yakuBonus.mult)}`, tier: o.yakuBonus.count >= 5 ? 'rainbow' : 'gold', kanji: '運' }, 1000);
    }
    if (o.promotedTo !== undefined) {
      se.promote();
      await showCutin({ title: `昇進！${RANKS[o.promotedTo].name}`, sub: `官職倍率 ${fmtMult(RANKS[o.promotedTo].mult)}`, tier: 'gold', kanji: '昇' }, 1000);
    }
    for (const gid of o.defected) {
      se.siren();
      await showCutin({ title: `謀反！${gname(gid)}離反`, sub: '兵の一部を連れて去った', tier: 'red', image: artUrl('card', gid) ?? undefined, kanji: '叛' }, 1100);
    }
    if (o.modeChange && o.modeChange !== 'none') {
      se.awaken(o.modeChange);
      await showCutin(
        o.modeChange === 'demon'
          ? { title: '魔王・覇道モード', sub: '毎年 兵力×1.25！ただし謀反と災厄が増える', tier: 'red', kanji: '魔', image: artUrl('event', 'demon') ?? undefined }
          : { title: '聖王・王道モード', sub: '名将・昇進が出やすく、忠誠が下がりにくい', tier: 'gold', kanji: '聖', image: artUrl('event', 'holy') ?? undefined },
        1200,
      );
    }
    await wait(info.count >= 2 ? 450 : 250);
  }

  async function finishYear(cur: GameState) {
    if (cur.year >= YEARS) {
      // 第二幕：天下統一戦（全自動）
      se.whoosh();
      await showCutin({ title: '十年が過ぎた', sub: 'いざ、天下統一戦へ', tier: 'rainbow', kanji: '戦' }, 1000);
      const { state: n, result } = runMarch(cur, rng);
      setMarch({ state: n, result });
      return;
    }
    const { state: n, info } = endYear(cur);
    setS(n);
    if (info.promotedTo !== undefined) {
      se.promote();
      await showCutin({ title: `論功行賞 ${RANKS[info.promotedTo].name}`, sub: `兵力の功で昇進。官職倍率 ${fmtMult(RANKS[info.promotedTo].mult)}`, tier: 'gold', kanji: '功' }, 1000);
    }
    if (info.eraChanged) {
      const era = eraOf(n.year);
      se.gong();
      await showCutin({ title: era.name, sub: `${n.year}年目 ── ${era.tagline}`, tier: n.year >= 9 ? 'rainbow' : 'blue', kanji: era.name.slice(0, 1) }, 1000);
    }
    setBusy(false);
  }

  const lever = useCallback(async () => {
    if (busy || sRef.current.done || sRef.current.pending || sRef.current.offer) return;
    setBusy(true);
    setToast(null);
    se.click();
    const { state: next, outcome } = spin(sRef.current, rng);
    // 予告
    if (outcome.hype > 0) {
      setHypeText(outcome.hypeText);
      setHypeFlash(outcome.hype);
      se.step(outcome.hype + 1);
      if (outcome.hype >= 2) se.gong();
      if (outcome.hype === 3) se.kyuin();
      await wait(HYPE_MS[outcome.hype]);
    } else setHypeText('');
    if (!alive.current) return;
    // リール
    await new Promise<void>((resolve) => {
      reelDone.current = resolve;
      setView({ id: Date.now(), role: outcome.role, symbols: outcome.symbols, reach: outcome.reach, revival: outcome.revival, hype: outcome.hype });
    });
    setHypeFlash(0);
    setHypeText('');
    if (!alive.current) return;
    let cur = next;
    let o = outcome;
    setS(cur);
    if (cur.offer) {
      // 名将登用：2人から選ぶ（OfferPick が onPick）
      const gid = await new Promise<string>((resolve) => (offerDone.current = resolve));
      offerDone.current = null;
      const r = pickOffer(cur, gid);
      cur = r.state;
      o = { ...o, recruited: r.recruited, converted: r.converted, replaced: r.replaced, after: { troops: cur.troops, ambition: cur.ambition, virtue: cur.virtue } };
      setS(cur);
      sRef.current = cur;
    }
    await presentOutcome(o, cur);
    if (!alive.current) return;
    if (cur.pending) {
      // 2択へ（ChoiceModal が処理し、終わったら choiceDone）
      setChoiceOpen(true);
      await new Promise<void>((resolve) => (choiceDone.current = resolve));
      return;
    }
    await finishYear(cur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, rng]);

  function onChoose(key: string) {
    const cur = sRef.current;
    if (!cur.pending) return;
    track('choice', { id: cur.pending.id, key });
    const { state: n, result } = choose(cur, key, rng);
    setChoiceResult(result);
    lastResult.current = result;
    // 結果を出してから状態を反映（ルーレットの間は数字を動かさない）
    pendingAfterChoice.current = n;
  }
  const pendingAfterChoice = useRef<GameState | null>(null);
  const lastResult = useRef<ChoiceResult | null>(null);

  const onChoiceNext = useCallback(async () => {
    const n = pendingAfterChoice.current;
    if (!n) return;
    pendingAfterChoice.current = null;
    setChoiceResult(null);
    setChoiceOpen(false);
    setS(n);
    const res = choiceDone.current;
    choiceDone.current = null;
    const r = lastResult.current;
    if (r?.promotedTo !== undefined) {
      se.promote();
      await showCutin({ title: `昇進！${RANKS[r.promotedTo].name}`, sub: `官職倍率 ${fmtMult(RANKS[r.promotedTo].mult)}`, tier: 'gold', kanji: '昇' }, 1000);
    }
    if (r?.recruited) {
      const g = GENERAL_BY_ID[r.recruited];
      se.whoosh();
      await showCutin({ title: `${g.name} 加入！`, sub: g.skillText, tier: g.rarity === 'SSR' ? 'rainbow' : 'gold', image: artUrl('card', g.id) ?? undefined, kanji: '将' }, 1100);
    }
    res?.();
    await finishYear(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // AUTO：手が空いたら自動でレバー
  useEffect(() => {
    if (!auto || busy || s.done || s.pending || s.offer || cutin || march) return;
    const t = window.setTimeout(() => void lever(), 400);
    return () => window.clearTimeout(t);
  }, [auto, busy, s.done, s.pending, s.offer, cutin, march, lever]);

  // スペースキー・Enter でレバー（PC）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && !sRef.current.pending && !sRef.current.offer && !showLog && !showPay) {
        e.preventDefault();
        if (busyRef.current) skip();
        else void lever();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lever, showLog, showPay]);

  const era = eraOf(s.year);
  const bg = artUrl('bg', era.bg);
  const syn = activeSynergies(s);
  const autoKey = s.pending ? autoChoose(s.pending, s) : '';
  const isFinalYear = s.year >= 10;
  const d = detail ? GENERAL_BY_ID[detail] : null;
  const dr = detail ? s.retainers.find((r) => r.id === detail) : undefined;

  return (
    <div
      className="relative isolate mx-auto flex min-h-[100dvh] max-w-md flex-col overflow-hidden"
      onClick={() => {
        // 演出中はどこをタップしても早送り（2択・登用・天下統一戦の画面は除く）
        if (busy && !s.pending && !s.offer && !march && !choiceOpen) skip();
      }}
    >
      {/* 背景：時代の絵＋覚醒モード */}
      <AnimatePresence>
        <motion.div key={era.id} className="absolute inset-0 -z-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
          {bg && <img src={bg} alt="" className="h-full w-full object-cover" />}
          <div className="veil absolute inset-0" />
        </motion.div>
      </AnimatePresence>
      {s.mode !== 'none' && <div className={`pointer-events-none absolute inset-0 -z-0 mode-${s.mode}`} />}
      {hypeFlash >= 2 && <div className={`pointer-events-none absolute inset-0 z-10 ${hypeFlash === 3 ? 'hype-vignette-3 rainbow' : 'hype-vignette-2'}`} />}

      <div className="relative z-0 flex flex-1 flex-col gap-2 short:gap-1 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-[max(8px,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <YearBar s={s} />
          </div>
          <RankBadge rank={s.rank} />
          <button type="button" onClick={() => se.setMuted(!muted)} aria-label={muted ? '音を出す' : 'ミュート'} className="rounded-lg border border-yellow-800/70 bg-black/50 p-1.5">
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>

        <ScoreBoard s={s} />
        <BalanceGauge s={s} />
        <RetainerBar s={s} onPick={setDetail} />
        <div className={`flex min-h-[20px] flex-wrap gap-1 ${syn.length ? '' : 'short:hidden'}`}>
          {syn.length ? (
            syn.map((x) => (
              <span key={x.id} className="rounded-full border border-emerald-400/70 bg-emerald-950/80 px-2 py-0.5 text-[10.5px] font-bold text-emerald-200">
                {x.name} {fmtMult(x.mult)}
              </span>
            ))
          ) : (
            <span className="text-[10.5px] text-paper/45">因縁の組（桃園・五虎・赤壁…）がそろうと倍率UP</span>
          )}
        </div>

        <div className="relative mt-1 short:mt-0">
          <SlotMachine view={view} speed={speed} skip={skipN} hypeText={hypeText} yaku={s.yaku} onPaytable={() => !busy && setShowPay(true)} onDone={() => reelDone.current?.()} />
        </div>

        <GoalRow s={s} />

        {/* 結果の帯 */}
        <div className="min-h-[64px]">
          <AnimatePresence mode="wait">
            {toast && (
              <motion.div key={toast.key} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className="rounded-xl border border-yellow-700/60 bg-black/70 px-3 py-1.5" data-testid="toast">
                <div className="font-title text-[15px] text-yellow-200">{toast.title}</div>
                <div className="text-[11.5px] leading-snug text-paper/85">{toast.text}</div>
                <div className="mt-0.5 flex flex-wrap gap-x-2 text-[12px] font-bold">
                  {toast.lines.map((l, i) => (
                    <span key={i} style={{ color: l.c }}>
                      {l.t}
                    </span>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="mt-auto flex items-stretch gap-2">
          <button
            type="button"
            onClick={() => {
              const v = !auto;
              setAuto(v);
              saveValue(KEYS.auto, v);
              if (v) track('auto_on');
            }}
            aria-pressed={auto}
            data-testid="auto"
            className={`flex w-16 flex-col items-center justify-center rounded-xl border-2 text-[11px] font-bold ${auto ? 'border-yellow-200 bg-yellow-400 text-ink' : 'border-yellow-800 bg-black/50 text-paper'}`}
          >
            {auto ? <Square size={16} /> : <Play size={16} />}
            AUTO
          </button>
          <motion.button
            type="button"
            onClick={() => {
              if (!busy) void lever();
            }}
            disabled={!!s.pending || !!s.offer || s.done}
            whileTap={{ scale: 0.95 }}
            animate={!busy && !s.pending ? { scale: [1, 1.03, 1] } : { scale: 1 }}
            transition={{ repeat: Infinity, duration: 1.2 }}
            data-testid="lever"
            className="flex-1 rounded-xl border-2 border-red-300 bg-gradient-to-b from-red-500 to-red-900 py-3 font-title text-2xl text-white shadow-[0_5px_0_rgba(0,0,0,0.55)] disabled:opacity-50"
          >
            {busy ? <span className="text-[18px]">タップで早送り ▶▶</span> : isFinalYear ? '最後の年を回す' : `${s.year}年目を回す`}
          </motion.button>
          <div className="flex w-12 flex-col gap-1.5">
            <button
              type="button"
              onClick={() => {
                const v = !fast;
                setFast(v);
                saveValue(KEYS.speed, v);
              }}
              aria-pressed={fast}
              aria-label="早送り"
              className={`flex flex-1 items-center justify-center rounded-lg border ${fast ? 'border-yellow-200 bg-yellow-400 text-ink' : 'border-yellow-800 bg-black/50'}`}
            >
              <FastForward size={16} />
            </button>
            <button type="button" onClick={() => setShowLog(true)} aria-label="年表" className="flex flex-1 items-center justify-center rounded-lg border border-yellow-800 bg-black/50">
              <ScrollText size={16} />
            </button>
          </div>
        </div>
      </div>

      {s.offer && <OfferPick key={s.offer.join()} s={s} auto={auto} speed={speed} onPick={(gid) => offerDone.current?.(gid)} />}
      <Paytable open={showPay} onClose={() => setShowPay(false)} yaku={s.yaku} />
      <ChoiceModal inst={choiceOpen ? s.pending : null} result={choiceResult} auto={auto} speed={speed} autoKey={autoKey} onChoose={onChoose} onNext={onChoiceNext} />
      {march && (
        <MarchView
          result={march.result}
          speed={speed}
          onDone={() => {
            track('play_complete', { conquered: march.result.conquered });
            onFinish(march.state);
          }}
        />
      )}
      <Cutin data={cutin} onDone={() => cutinDone.current?.()} />

      <Modal open={showLog} onClose={() => setShowLog(false)} title="十年の年表">
        <ul className="space-y-1 text-[13px]">
          {s.log.map((l, i) => (
            <li key={i} className="flex gap-2">
              <span className="w-10 shrink-0 font-num text-yellow-300">{l.year}年</span>
              <span className={l.weight >= 7 ? 'font-bold text-yellow-100' : 'text-paper/85'}>{l.text}</span>
            </li>
          ))}
        </ul>
        {s.karma.filter((k) => !k.paid && k.readyAt < 99).length > 0 && (
          <div className="mt-3 rounded-lg border border-fuchsia-500/50 bg-fuchsia-950/50 p-2 text-[12px] text-fuchsia-100">
            未回収の伏線：{s.karma.filter((k) => !k.paid && k.readyAt < 99).map((k) => k.note).join('、')}
          </div>
        )}
      </Modal>

      <Modal open={!!d} onClose={() => setDetail(null)} title={d ? `${d.name}（${d.reading}）` : ''}>
        {d && dr && (
          <div className="space-y-2 text-[13px]">
            <div className="flex gap-3">
              <div className="h-36 w-28 shrink-0">
                <img src={artUrl('card', d.id) ?? ''} alt="" className="h-full w-full rounded-lg object-cover object-top" />
              </div>
              <div className="space-y-1">
                <div>
                  {d.faction}・{d.rarity}・<span className={d.temper === '危険' ? 'text-red-400' : d.temper === '野心' ? 'text-orange-300' : ''}>{d.temper}</span>
                </div>
                <div>
                  配下倍率 <b className="text-emerald-300">{fmtMult(d.bonus)}</b>・武力 {d.power}
                </div>
                <div>
                  志 <b className={d.aim === '覇' ? 'text-red-300' : d.aim === '仁' ? 'text-yellow-300' : ''}>{AIM_NAME[d.aim]}</b>
                </div>
                <div>
                  忠誠 <b>{dr.loyalty}</b>（毎年 -{decayOf(s, dr)}）{dr.loyalty < LOYALTY_RED && <span className="text-red-300">　士気↓ 倍率半減</span>}
                </div>
                <ul className="text-[11px] text-paper/75">
                  <li>性格「{d.temper}」 -{DECAY[d.temper]}</li>
                  {loyaltyFactors(s, dr).map((f) => (
                    <li key={f.text} className={f.delta > 0 ? 'text-red-300' : 'text-emerald-300'}>
                      {f.text} {f.delta > 0 ? `-${f.delta}` : `+${-f.delta}`}
                    </li>
                  ))}
                  {s.mode === 'holy' && d.aim !== '覇' && <li className="text-emerald-300">聖王の徳：低下が半分</li>}
                </ul>
                <div className="rounded bg-black/40 p-1.5">
                  <b className="text-yellow-300">{d.skillName}</b>：{d.skillText}
                </div>
              </div>
            </div>
            <p className="italic text-paper/70">「{d.quote}」</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
