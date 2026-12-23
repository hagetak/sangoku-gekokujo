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
        <h3 className="font-title text-lg text-yellow-300">十年で鍛え、十三州へ</h3>
        <p>
          <b>第一幕</b>：1タップで1年。レバーを10回引くあいだに兵を集め、名将を登用し、官職を上げる。
          <br />
          <b>第二幕・天下統一戦</b>：鍛えた軍（＝覇業値）が13州を自動で攻め上がる。<b>何州まで行けるか</b>が勝負。13州すべてを制すれば皇帝（×15）。
        </p>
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
        <p className="mt-1 text-[12px] text-paper/75">
          <b className="text-yellow-200">役札</b>：3つ揃いを初めて出すと1枚。3種で兵力×1.1、4種で×1.2、5種で×1.5。くわしくはスロットの「役表」。
          <br />
          <b className="text-yellow-200">名将登用</b>（名馬×3）は2人の候補からどちらかを選べる。
          <br />
          演出中は画面のどこをタップしても早送りできる。
        </p>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">覇業値の計算</h3>
        <p className="rounded bg-black/40 p-2 text-[12px]">兵力 × 官職倍率 × 配下シナジー倍率 × 野望リスク倍率（1 + 野望/100×1.2）</p>
        <p className="mt-1 text-[12px]">官職：{RANKS.map((r) => `${r.name}${fmtMult(r.mult)}`).join(' → ')}。2・4・6・8年目の終わりに兵力が足りていれば「論功行賞」で昇進。</p>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">天下統一戦のしくみ</h3>
        <ul className="ml-4 list-disc text-[12px]">
          <li>州ごとに必要な戦力がある。足りなければ一騎打ち（成功率は戦力の差しだい）</li>
          <li>
            <b>攻略の鍵</b>：州ごとに【武】【知】【仁】【覇】【水】【騎】などの鍵があり、持っていれば必要戦力が半分（例：徐州の呂布には武力95以上の将）
          </li>
          <li>州の主（呂布・袁紹・曹操…）が配下にいれば、その州は戦わずに降る</li>
          <li>最後の州は宿敵。取り逃がした超大物や、裏切った配下が立ちはだかる</li>
          <li>盟友がいれば一度だけ援軍。忠誠70以上の将は一度だけ決死の突撃で道を開く（その将は散る）</li>
          <li>不穏な危険人物は、最初の強敵の前で寝返る</li>
          <li>画面の「進軍予想」は、いまの戦力で確実に届く州の数</li>
        </ul>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">野望と人望の天秤</h3>
        <p>片方を上げると、もう片方が少し下がる。</p>
        <ul className="ml-4 list-disc text-[12px]">
          <li>
            <b className="text-red-400">野望80以上：魔王・覇道モード</b> 毎年兵力×1.25。覇業値の倍率も上がるが、謀反と災厄が増え、天下統一戦では州の主が連合する（必要戦力×1.5）
          </li>
          <li>
            <b className="text-yellow-300">人望80以上：聖王・王道モード</b> 名将と昇進が出やすく、忠誠が下がりにくい。天下統一戦では主のいない州が戦わずに降り、どの州でも【仁】の鍵
          </li>
        </ul>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">配下と忠誠</h3>
        <p>配下は4人まで。呂布・董卓・司馬懿などの危険人物は倍率が高いぶん忠誠が下がりやすい。因縁の組（桃園の誓い・赤壁の盟…）がそろうと倍率が大きく上がる。</p>
        <ul className="ml-4 list-disc text-[12px]">
          <li>
            <b>志</b>：武将は<b className="text-red-300">野望派【覇】</b>・<b className="text-yellow-300">人望派【仁】</b>・中立のどれか。主君（あなた）の道と合えば忠誠が下がりにくく、逆なら下がりやすい（魔王・聖王モード中はもっと）
          </li>
          <li>
            <b>両雄並び立たず</b>：野望派どうしは張り合い、ほかの野望派1人につき忠誠が毎年さらに-4
          </li>
          <li>
            忠誠が<span className="text-yellow-300">黄（60未満）</span>：天下統一戦の劣勢で<b>逃亡</b>することがある
          </li>
          <li>
            忠誠が<span className="text-red-400">赤（30未満）</span>：<b>士気↓</b>で配下倍率の上乗せが半分。謀反の予兆（2択）が来る。0で兵を連れて離反し、宿敵に
          </li>
          <li>野心・危険の将は、忠誠40未満のまま天下統一戦に入ると最初の強敵の前で寝返る</li>
        </ul>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">2択と伏線</h3>
        <p>謀反・超大物・時代の分岐・伏線回収で、1プレイに2〜3回、画面が暗転して2択になる。成功率は表示どおり。序盤の出来事（🔖伏線）が、数年後に恩返しや宿敵の再来として返ってくる。</p>
      </section>
      <section>
        <h3 className="font-title text-lg text-yellow-300">AUTO と今日の乱世</h3>
        <p>AUTO はスロットも2択も天下統一戦も自動で進め、結果画面で止まる。「今日の乱世」は全員が同じ運命（乱数）で遊ぶ日替わりモード。</p>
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
