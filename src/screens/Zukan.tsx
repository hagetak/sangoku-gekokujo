import { ChevronLeft, Lock } from 'lucide-react';
import { useState } from 'react';
import { Portrait } from '../components/Portrait';
import { Modal } from '../components/ui';
import { ENDINGS, ENDING_BY_ID } from '../data/endings';
import { GENERALS, GENERAL_BY_ID, SYNERGIES } from '../data/generals';
import { ORIGIN_BY_ID, RANKS } from '../data/world';
import { fmt, fmtMult } from '../utils/format';
import { KEYS, loadHall, loadSet } from '../utils/storage';

type Tab = 'endings' | 'generals' | 'synergies' | 'hall';

/** 図鑑（エンディング・登用武将・因縁）と上位20戦績 */
export function Zukan({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('endings');
  const [detail, setDetail] = useState<string | null>(null);
  const endings = new Set(loadSet(KEYS.endings));
  const generals = new Set(loadSet(KEYS.generals));
  const synergies = new Set(loadSet(KEYS.synergies));
  const hall = loadHall();
  const g = detail ? GENERAL_BY_ID[detail] : null;
  const TABS: [Tab, string][] = [
    ['endings', `結末 ${endings.size}/${ENDINGS.length}`],
    ['generals', `武将 ${generals.size}/${GENERALS.length}`],
    ['synergies', `因縁 ${synergies.size}/${SYNERGIES.length}`],
    ['hall', '戦績'],
  ];
  return (
    <div className="mx-auto min-h-[100dvh] max-w-md px-3 pb-8 pt-[max(12px,env(safe-area-inset-top))]" data-testid="zukan-screen">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="戻る" className="rounded-full border border-yellow-800/70 bg-black/50 p-1.5">
          <ChevronLeft size={18} />
        </button>
        <h2 className="font-title text-2xl text-yellow-200">図鑑・戦績</h2>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1" role="tablist">
        {TABS.map(([k, label]) => (
          <button
            type="button"
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-lg border px-1 py-1.5 text-[11.5px] font-bold ${tab === k ? 'border-yellow-300 bg-yellow-400 text-ink' : 'border-yellow-800 bg-black/50'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'endings' && (
        <ul className="mt-3 space-y-2">
          {ENDINGS.map((e) => {
            const got = endings.has(e.id);
            return (
              <li key={e.id} className={`rounded-xl border px-3 py-2 ${got ? 'border-yellow-600 bg-black/60' : 'border-white/10 bg-black/30'}`}>
                <div className="flex items-center justify-between">
                  <span className={`font-title text-lg ${got ? 'text-yellow-200' : 'text-paper/40'}`}>{got ? e.name : e.secret ? '？？？' : e.name}</span>
                  <span className="text-[10px] font-bold text-paper/50">{e.tier === 'legend' ? '伝説' : e.tier === 'good' ? '天下' : e.tier === 'mid' ? '雌伏' : '悲運'}</span>
                </div>
                <p className="text-[12px] text-paper/75">{got ? e.text : `条件：${e.secret ? '秘密（ヒント：' + e.hint + '）' : e.hint}`}</p>
              </li>
            );
          })}
        </ul>
      )}

      {tab === 'generals' && (
        <div className="mt-3 grid grid-cols-4 gap-2">
          {GENERALS.map((x) => {
            const got = generals.has(x.id);
            return (
              <button type="button" key={x.id} onClick={() => got && setDetail(x.id)} className="relative aspect-[3/4]" aria-label={got ? x.name : '未登用'}>
                {got ? (
                  <>
                    <Portrait gid={x.id} className="h-full w-full" />
                    <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-black/80 text-center font-title text-[11px]">{x.name}</span>
                  </>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border border-white/10 bg-black/40 text-paper/30">
                    <Lock size={16} />
                    <span className="text-[10px]">{x.faction}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {tab === 'synergies' && (
        <ul className="mt-3 space-y-2">
          {SYNERGIES.map((x) => {
            const got = synergies.has(x.id);
            return (
              <li key={x.id} className={`rounded-xl border px-3 py-2 ${got ? 'border-emerald-500/70 bg-emerald-950/50' : 'border-white/10 bg-black/30'}`}>
                <div className="flex items-center justify-between">
                  <span className={`font-title text-lg ${got ? 'text-emerald-200' : 'text-paper/60'}`}>{x.name}</span>
                  <span className="font-num text-yellow-300">{fmtMult(x.mult)}</span>
                </div>
                <p className="text-[12px] text-paper/75">
                  {x.text}（{x.members.map((m) => GENERAL_BY_ID[m]?.name).join('・')}{x.need < x.members.length ? ` から${x.need}人` : ''}）
                </p>
              </li>
            );
          })}
          <li className="text-[11.5px] text-paper/60">ほかに、同じ勢力の将が3人で ×1.25、4人で ×1.5（勢力の結束）</li>
        </ul>
      )}

      {tab === 'hall' && (
        <ol className="mt-3 space-y-1.5">
          {hall.length === 0 && <li className="text-center text-paper/60">まだ記録がありません</li>}
          {hall.map((h, i) => (
            <li key={h.id} className="flex items-center gap-2 rounded-lg border border-yellow-800/60 bg-black/50 px-2 py-1.5">
              <span className={`w-6 text-center font-num ${i < 3 ? 'text-yellow-300' : 'text-paper/70'}`}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-title text-[15px] text-yellow-100">
                  {ENDING_BY_ID[h.ending]?.name ?? h.ending}
                  <span className="ml-1 text-[11px] text-paper/60">
                    {ORIGIN_BY_ID[h.origin]?.name}→{RANKS[h.rank]?.name}
                    {h.daily ? '・今日の乱世' : ''}
                  </span>
                </div>
                <div className="text-[10.5px] text-paper/60">
                  {h.date} {h.retainers.map((r) => GENERAL_BY_ID[r]?.name).join('・')}
                </div>
              </div>
              <span className="font-num text-[15px] text-yellow-300">{fmt(h.score)}</span>
            </li>
          ))}
        </ol>
      )}

      <Modal open={!!g} onClose={() => setDetail(null)} title={g ? `${g.name}（${g.reading}）` : ''}>
        {g && (
          <div className="flex gap-3 text-[13px]">
            <Portrait gid={g.id} className="h-40 w-30 shrink-0" />
            <div className="space-y-1">
              <div>
                {g.faction}・{g.rarity}・{g.temper}
                {g.legend ? '・超大物' : ''}
              </div>
              <div>
                配下倍率 <b className="text-emerald-300">{fmtMult(g.bonus)}</b>・武力 {g.power}
              </div>
              <div className="rounded bg-black/40 p-1.5">
                <b className="text-yellow-300">{g.skillName}</b>：{g.skillText}
              </div>
              <p className="italic text-paper/70">「{g.quote}」</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
