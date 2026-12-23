import { SymbolTile } from '../components/SymbolTile';
import { SYMBOLS } from '../data/slotEvents';
import { RANKS } from '../data/world';
import type { SymbolId } from '../types';
import { fmtMult } from '../utils/format';

/** 遊び方（モーダルの中身） */
export function HelpBody() {
  return (
    <div className="space-y-3 text-[13px] leading-relaxed">
      <section>
        <h3 className="font-title text-lg text-yellow-300">10年で皇帝へ</h3>
        <p>1タップで1年。レバーを10回引くあいだに兵を集め、名将を登用し、官職を上げる。10年目の最終決戦に勝てば皇帝（×15）。</p>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">図柄（3つそろうと大役）</h3>
        <ul className="grid grid-cols-2 gap-1.5">
          {(Object.keys(SYMBOLS) as SymbolId[]).map((k) => (
            <li key={k} className="flex items-center gap-1.5 rounded-lg bg-black/40 p-1">
              <SymbolTile id={k} size={34} label={false} />
              <span>
                <b>{SYMBOLS[k].name}</b>
                <br />
                <span className="text-[11px] text-paper/75">{SYMBOLS[k].meaning}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-[12px] text-paper/75">予告は 通常 → チャンス → 激アツ → 超激アツ。超激アツは大当たり濃厚。</p>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">覇業値の計算</h3>
        <p className="rounded bg-black/40 p-2 text-[12px]">兵力 × 官職倍率 × 配下シナジー倍率 × 野望リスク倍率（1 + 野望/100×1.2）</p>
        <p className="mt-1 text-[12px]">官職：{RANKS.map((r) => `${r.name}${fmtMult(r.mult)}`).join(' → ')}。2・4・6・8年目の終わりに兵力が足りていれば「論功行賞」で昇進。</p>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">野望と人望の天秤</h3>
        <p>片方を上げると、もう片方が少し下がる。</p>
        <ul className="ml-4 list-disc text-[12px]">
          <li>
            <b className="text-red-400">野望80以上：魔王・覇道モード</b> 毎年兵力×1.25。覇業値の倍率も上がるが、謀反と災厄が増える
          </li>
          <li>
            <b className="text-yellow-300">人望80以上：聖王・王道モード</b> 名将と昇進が出やすく、忠誠が下がりにくい。禅譲が成功しやすい
          </li>
        </ul>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">配下と忠誠</h3>
        <p>配下は4人まで。忠誠が<span className="text-emerald-400">緑</span>→<span className="text-yellow-300">黄</span>→<span className="text-red-400">赤</span>と下がると謀反の予兆。呂布・董卓・司馬懿などの危険人物は倍率が高いぶん忠誠が下がりやすい。因縁の組（桃園の誓い・赤壁の盟…）がそろうと倍率が大きく上がる。</p>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">2択と伏線</h3>
        <p>謀反・超大物・時代の分岐で、1プレイに2〜3回、画面が暗転して2択になる。成功率は表示どおり。序盤の出来事（🔖伏線）が、数年後に恩返しや宿敵の再来として返ってくる。</p>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">AUTO と今日の乱世</h3>
        <p>AUTO はスロットも2択も自動で進め、結果画面で止まる。「今日の乱世」は全員が同じ運命（乱数）で遊ぶ日替わりモード。</p>
      </section>
    </div>
  );
}

export function AboutBody() {
  return (
    <div className="space-y-2 text-[13px] leading-relaxed">
      <p>『三国志・乱世下剋上スロット』は、登録不要・無料のブラウザゲームです。</p>
      <ul className="ml-4 list-disc text-[12px] text-paper/85">
        <li>記録（図鑑・戦績・設定）はこの端末のブラウザの中にだけ保存され、サーバーには送られません。</li>
        <li>アクセス数などの集計のために、個人を特定しない計測を使うことがあります。</li>
        <li>人物・出来事は『三国志演義』などをもとにした創作で、史実とは異なる部分があります。</li>
        <li>イラストは画像生成 AI で作成しています。</li>
      </ul>
    </div>
  );
}
