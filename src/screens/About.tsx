import { ArrowLeft, BookOpen, Clapperboard, ExternalLink, Library, ScrollText } from 'lucide-react';
import type { ReactNode } from 'react';
import { Portrait } from '../components/Portrait';
import { artUrl } from '../data/art';
import { IS_AFFILIATE, PROMO_GROUPS, PROMOS, hrefOf, type Promo, type PromoKind } from '../data/promo';
import { ERAS } from '../data/world';
import { track } from '../utils/track';
import { AboutBody } from './Help';

function Section({ title, sub, children, testId }: { title: string; sub?: string; children: ReactNode; testId?: string }) {
  return (
    <section className="mt-6" data-testid={testId}>
      <h2 className="font-title text-[22px] text-yellow-300 text-stroke">{title}</h2>
      {sub && <div className="text-[11px] text-paper/55">{sub}</div>}
      <div className="mt-1.5 rounded-xl border border-yellow-900/50 bg-black/55 p-3">{children}</div>
    </section>
  );
}

const P = ({ children }: { children: ReactNode }) => <p className="mt-2 text-[13px] leading-relaxed text-paper/90 first:mt-0">{children}</p>;

/** 年表：ゲームの5つの時代と史実 */
const HISTORY: Record<string, string> = {
  yellow: '張角が率いる太平道の信徒が、黄色い頭巾を巻いて各地で蜂起。討伐に加わった劉備・曹操・孫堅らが名を上げる。',
  warlords: '都・洛陽で実権を握った董卓に、袁紹を盟主とする諸侯が挙兵。董卓はやがて養子の呂布に討たれ、群雄が各地で争う。',
  guandu: '曹操が袁紹の大軍を破り、華北の覇者になる。少ない兵で大軍を退けた、三国志屈指の逆転劇。',
  chibi: '南下した曹操の大軍を、孫権と劉備の連合軍が長江で火攻めにして退ける。天下三分の形がここで決まる。',
  unify: '220年に曹丕が魏を建て、劉備（蜀）・孫権（呉）も皇帝を名乗る。最後に天下をまとめたのは、魏の重臣・司馬懿の孫が建てた晋（280年）。',
};

/** 名場面とゲームでの姿 */
const SCENES: { gid: string; title: string; text: string; game: string }[] = [
  { gid: 'liubei', title: '桃園の誓い', text: '劉備・関羽・張飛が、桃の園で義兄弟の契りを結ぶ（演義）。', game: '劉備が仕えると伏線が張られ、関羽・張飛がそろうと因縁「桃園の誓い」×2.5' },
  { gid: 'zhugeliang', title: '三顧の礼', text: '劉備が三度も草庵を訪ね、若き諸葛亮を軍師に迎える。', game: '超大物の2択で「礼を尽くして説得」を選ぶと忠誠95で迎えられる。断られても、また会う日が来る' },
  { gid: 'diaochan', title: '連環の計', text: '王允と貂蝉が、董卓と呂布の仲を裂く（演義）。', game: '呂布と董卓を同じ陣に置くと、忠誠が急落する（犬猿の仲）' },
  { gid: 'zhouyu', title: '赤壁の火計', text: '周瑜と諸葛亮が東南の風を待ち、曹操の船団を焼く（演義の脚色を含む）。', game: '7〜8年目の「赤壁」の分岐。火計に賭ければ兵力×2.0、風が吹かなければ-30%' },
  { gid: 'simayi', title: '司馬の影', text: '魏に仕えた司馬懿。その一族がやがて魏を奪い、天下を統一する。', game: '配下にすると調略で全州の必要戦力-20%。ただし忠誠は危うい' },
];

const KIND_ICON: Record<PromoKind, ReactNode> = {
  manga: <BookOpen size={18} className="shrink-0 text-sky-300" />,
  novel: <Library size={18} className="shrink-0 text-emerald-300" />,
  history: <ScrollText size={18} className="shrink-0 text-yellow-300" />,
  video: <Clapperboard size={18} className="shrink-0 text-red-300" />,
};

function PromoRow({ p }: { p: Promo }) {
  return (
    <a
      href={hrefOf(p)}
      target="_blank"
      rel={IS_AFFILIATE ? 'sponsored noopener noreferrer' : 'noopener noreferrer'}
      onClick={() => track('promo_click', { kind: p.kind })}
      className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 ring-1 ring-yellow-300/20 hover:bg-white/10"
      data-testid="promo-link"
    >
      {KIND_ICON[p.kind]}
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold text-paper">{p.title}</span>
        <span className="block text-[11px] text-paper/65">{p.note}</span>
        {p.link && <span className="mt-0.5 inline-block rounded bg-yellow-900/60 px-1.5 text-[10px] font-bold text-yellow-200">ゲームでは：{p.link}</span>}
      </span>
      <ExternalLink size={14} className="shrink-0 text-paper/50" />
    </a>
  );
}

/** 三国志のあらすじ・年表・名場面・おすすめ（PR）・このゲームについて */
export function About({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  return (
    <div className="relative isolate mx-auto min-h-[100dvh] max-w-md px-4 pb-12 pt-[max(12px,env(safe-area-inset-top))]" data-testid="about">
      <button type="button" className="flex items-center gap-1 text-[13px] text-yellow-200/80" onClick={onBack} data-testid="about-top-back">
        <ArrowLeft size={16} /> 戻る
      </button>
      <h1 className="mt-2 font-title text-[28px] leading-tight text-white text-stroke">三国志をもっと楽しむ</h1>
      <p className="text-[12px] text-paper/70">はじめての方への三国志ガイドと、おすすめの漫画・小説・映像</p>

      <Section title="三国志とは" sub="はじめての方へ">
        <div className="mb-3 flex justify-center gap-1.5">
          {['caocao', 'liubei', 'sunquan', 'guanyu', 'zhugeliang'].map((id) => (
            <Portrait key={id} gid={id} className="h-16 w-12" />
          ))}
        </div>
        <P>
          『三国志』は、2世紀の終わりから3世紀にかけての中国で、魏・蜀・呉の三国が天下を争った時代の物語です。陳寿がまとめた歴史書『正史 三国志』と、それをもとに明の時代に書かれた小説『三国志演義』があり、日本で親しまれている名場面の多くは演義のものです。
        </P>
        <P>
          黄巾の乱で揺らいだ漢王朝。義兄弟の契りを結んだ劉備・関羽・張飛、才知と覇気で北方を制した曹操、江東に根を張った孫権――。英雄たちの選択が積み重なって、やがて天下は三つに分かれていきます。
        </P>
        <P>このゲームの主人公は、その誰でもない「無名の一人」。十年の乱世を、あなたの選択で駆け上がります。</P>
      </Section>

      <Section title="年表でたどる三国志" sub="ゲームの十年は、この五つの時代を駆け抜ける">
        <ol className="space-y-2.5">
          {ERAS.map((e) => {
            const bg = artUrl('bg', e.bg);
            return (
              <li key={e.id} className="flex gap-2.5">
                <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md bg-black/60">
                  {bg && <img src={bg} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  <span className="absolute inset-x-0 bottom-0 bg-black/70 text-center font-num text-[10px] text-yellow-200">{e.ad}</span>
                </div>
                <div className="min-w-0">
                  <div className="font-title text-[16px] text-yellow-100">
                    {e.name}
                    <span className="ml-1.5 text-[11px] font-bold text-paper/50">ゲームの{e.years[0]}〜{e.years[1]}年目</span>
                  </div>
                  <p className="text-[12px] leading-snug text-paper/85">{HISTORY[e.id]}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Section>

      <Section title="名場面と、ゲームでの姿">
        <ul className="space-y-2.5">
          {SCENES.map((x) => (
            <li key={x.title} className="flex gap-2.5">
              <Portrait gid={x.gid} className="h-16 w-12 shrink-0" />
              <div className="min-w-0">
                <div className="font-title text-[16px] text-yellow-100">{x.title}</div>
                <p className="text-[12px] leading-snug text-paper/85">{x.text}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-emerald-200">ゲームでは：{x.game}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title={IS_AFFILIATE ? 'おすすめの三国志【PR】' : 'おすすめの三国志'}
        sub={IS_AFFILIATE ? '※このセクションのリンクには広告（Amazon アソシエイト）が含まれます' : 'リンク先は Amazon の検索結果です'}
        testId="about-promo"
      >
        <div className="space-y-4">
          {PROMO_GROUPS.map((g) => (
            <div key={g.kind}>
              <div className="font-title text-[15px] text-yellow-200">{g.title}</div>
              <div className="mb-1 text-[11px] text-paper/55">{g.lead}</div>
              <div className="space-y-1.5">
                {PROMOS.filter((p) => p.kind === g.kind).map((p) => (
                  <PromoRow key={p.q} p={p} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-paper/50">
          商品の内容・価格・在庫は、リンク先の販売ページでご確認ください。
          {IS_AFFILIATE && 'リンク経由でご購入があった場合、運営に紹介料が支払われることがあります。Amazon のアソシエイトとして、当サイトは適格販売により収入を得ています。'}
        </p>
      </Section>

      <Section title="このゲームについて">
        <p className="mb-2 text-[13px] leading-relaxed text-paper/90">
          『三国志・乱世下剋上スロット 〜無名から皇帝への十年〜』は、三国志を題材にした非公式のファンメイドゲームです。1タップで1年、10年のスロットで軍を鍛え、最後は13州の天下統一戦で「何州まで行けるか」に挑みます。
        </p>
        <AboutBody />
      </Section>

      <div className="mx-auto mt-7 grid max-w-[320px] gap-2">
        <button type="button" onClick={onStart} className="rounded-xl border-2 border-red-300 bg-gradient-to-b from-red-500 to-red-900 py-3 font-title text-xl text-white shadow-[0_4px_0_rgba(0,0,0,0.5)]" data-testid="about-start">
          旗揚げする
        </button>
        <button type="button" onClick={onBack} className="rounded-xl border border-yellow-700 bg-black/60 py-2.5 font-bold" data-testid="about-back">
          トップへ戻る
        </button>
      </div>
    </div>
  );
}
