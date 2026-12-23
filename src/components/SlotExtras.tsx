import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { GENERAL_BY_ID, SYNERGIES } from '../data/generals';
import { ROLE_EFFECT, ROLE_INFO, SYMBOLS } from '../data/slotEvents';
import type { GameState, Role, SymbolId } from '../types';
import { autoPick } from '../utils/ai';
import { YAKU_BONUS, YAKU_ROLES, offerEffect } from '../utils/engine';
import { fmtMult } from '../utils/format';
import { se } from '../utils/sound';
import { gname, pathOf } from '../utils/state';
import { Modal } from './ui';
import { Portrait } from './Portrait';
import { SymbolTile } from './SymbolTile';

const ORDER: SymbolId[] = ['jade', 'ribbon', 'horse', 'troop', 'sword', 'peach', 'fan', 'fire'];

/** 役表：図柄ごとに「2つ」「3つ」で何が起きるか。役札の集まり具合も */
export function Paytable({ open, onClose, yaku }: { open: boolean; onClose: () => void; yaku: Role[] }) {
  const roleOf = (sym: SymbolId, n: 2 | 3) => (Object.keys(ROLE_INFO) as Role[]).find((r) => ROLE_INFO[r].symbol === sym && ROLE_INFO[r].count === n);
  return (
    <Modal open={open} onClose={onClose} title="役表">
      <p className="mb-2 text-[12px] text-paper/80">どの役が出るかは運しだい。3つ揃いを初めて出すと「役札」が1枚増え、集めた種類で兵力にボーナス。</p>
      <div className="mb-3 flex justify-center gap-2 text-[12px] font-bold">
        {Object.entries(YAKU_BONUS).map(([n, m]) => (
          <span key={n} className={`rounded-full px-2 py-0.5 ${yaku.length >= +n ? 'bg-yellow-400 text-ink' : 'bg-white/10 text-paper/70'}`}>
            {n}種 兵力{fmtMult(m)}
          </span>
        ))}
      </div>
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-paper/60">
            <th className="w-12" />
            <th className="text-left">2つ</th>
            <th className="text-left">3つ（役札）</th>
          </tr>
        </thead>
        <tbody>
          {ORDER.map((sym) => {
            const r2 = roleOf(sym, 2);
            const r3 = roleOf(sym, 3);
            const got = r3 && yaku.includes(r3);
            return (
              <tr key={sym} className="border-t border-white/10 align-top">
                <td className="py-1">
                  <div className="flex flex-col items-center">
                    <SymbolTile id={sym} size={34} label={false} />
                    <span className="text-[10px] font-bold">{SYMBOLS[sym].name}</span>
                  </div>
                </td>
                <td className="py-1 pr-1">{r2 ? <><b className="text-orange-200">{ROLE_INFO[r2].label}</b><br />{ROLE_EFFECT[r2]}</> : <span className="text-paper/40">—</span>}</td>
                <td className="py-1">
                  {r3 && (
                    <>
                      <b className={sym === 'fire' ? 'text-violet-300' : 'text-yellow-300'}>
                        {ROLE_INFO[r3].label}
                        {got && ' ✓'}
                      </b>
                      <br />
                      {ROLE_EFFECT[r3]}
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-paper/60">
        バラバラは「ハズレ」（税収だけ）。役札は {YAKU_ROLES.length} 種（凶は入らない）。
      </p>
    </Modal>
  );
}

/** 名将登用：2人のうちどちらを迎えるか */
export function OfferPick({ s, auto, speed, onPick }: { s: GameState; auto: boolean; speed: number; onPick: (gid: string) => void }) {
  const offer = s.offer!;
  const [picked, setPicked] = useState<string | null>(null);
  const autoKey = autoPick(offer, s);
  const ids = new Set(s.retainers.map((r) => r.id));
  const path = pathOf(s).aim;
  const fitOf = (aim: string) => (path === '中' ? 'none' : aim === path ? 'match' : 'clash');
  const hawks = s.retainers.filter((r) => GENERAL_BY_ID[r.id].aim === '覇').length;

  useEffect(() => {
    se.whoosh();
  }, []);
  useEffect(() => {
    if (!auto || picked) return;
    const t = window.setTimeout(() => choose(autoKey), 1000 * speed);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, picked, autoKey, speed]);

  function choose(gid: string) {
    if (picked) return;
    setPicked(gid);
    se.click();
    window.setTimeout(() => onPick(gid), 280 * speed);
  }

  return (
    <motion.div className="fixed inset-0 z-40 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} data-testid="offer">
      <div className="absolute inset-0 bg-black/80" />
      <div className="relative mx-auto flex w-full max-w-md flex-col items-center px-3">
        <motion.div
          className="mb-3 w-[130%] -rotate-3 bg-gradient-to-r from-red-900 via-red-600 to-red-900 py-1.5 text-center font-title text-lg tracking-[0.2em] text-white text-stroke"
          initial={{ x: '-100%' }}
          animate={{ x: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        >
          名将登用 ── どちらを迎える？
        </motion.div>
        <div className="grid w-full grid-cols-2 gap-2.5">
          {offer.map((gid, i) => {
            const g = GENERAL_BY_ID[gid];
            const bond = SYNERGIES.find((x) => x.members.includes(gid) && x.members.some((m) => m !== gid && ids.has(m)));
            const eff = offerEffect(s, gid);
            const hl = picked === gid || (auto && !picked && autoKey === gid);
            return (
              <motion.button
                type="button"
                key={gid}
                onClick={() => choose(gid)}
                disabled={!!picked}
                whileTap={{ scale: 0.96 }}
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: picked && picked !== gid ? 0.35 : 1, scale: picked === gid ? 1.04 : 1 }}
                transition={{ delay: i * 0.08 }}
                className={`flex flex-col items-center rounded-xl border-2 bg-black/80 p-2 text-center ${g.rarity === 'SSR' ? 'border-yellow-300' : g.rarity === 'SR' ? 'border-orange-300' : 'border-slate-400'} ${hl ? 'ring-4 ring-white' : ''}`}
                data-testid={`offer-${gid}`}
              >
                <Portrait gid={gid} className="h-36 w-[108px]" />
                <div className="mt-1 font-title text-[22px] leading-tight text-yellow-100">{g.name}</div>
                <div className="text-[11px] font-bold text-paper/70">
                  {g.faction}・{g.rarity}・<span className={g.temper === '危険' ? 'text-red-400' : g.temper === '野心' ? 'text-orange-300' : ''}>{g.temper}</span>
                </div>
                <div className="text-[13px] font-bold text-emerald-300">配下 {fmtMult(g.bonus)}</div>
                <div className="mt-0.5 text-[10.5px] leading-snug text-paper/85">{g.skillText}</div>
                {g.aim !== '中' && (
                  <div className={`mt-1 text-[10.5px] font-bold ${fitOf(g.aim) === 'clash' ? 'text-red-300' : fitOf(g.aim) === 'match' ? 'text-emerald-300' : 'text-paper/70'}`}>
                    {g.aim === '覇' ? '野望派' : '人望派'}
                    {fitOf(g.aim) === 'clash' ? '：いまの道と合わない' : fitOf(g.aim) === 'match' ? '：いまの道と合う' : ''}
                    {g.aim === '覇' && hawks > 0 ? `・野望派${hawks}人と張り合う` : ''}
                  </div>
                )}
                {bond && <div className="mt-1 rounded-full bg-emerald-700 px-2 text-[11px] font-bold text-white">因縁「{bond.name}」</div>}
                {eff.replaces && <div className="mt-1 text-[10.5px] font-bold text-orange-300">{gname(eff.replaces)}と交代</div>}
                {eff.toTroops && <div className="mt-1 text-[10.5px] font-bold text-paper/60">配下が一杯：兵に変わる</div>}
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
