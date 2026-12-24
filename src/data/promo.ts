/**
 * 「三国志をもっと楽しむ」（about ページ）のおすすめ。三国志ポーカーの src/data/promo.ts と同型。
 * - Amazon アソシエイトのタグ：VITE_AMAZON_TAG（GitHub Variables）。このサイト専用のトラッキング ID を使い、他サイトと使い回さない
 * - タグが無いときは、ふつうの Amazon 検索リンク（広告ではない）として出し、PR 表記も出さない
 * - 置き場所は about ページだけ（ゲーム中・結果画面には出さない）
 * - 特定の商品ページ（ASIN）ではなく検索リンクにしている（版の切り替わりでリンク切れしないように）
 */
// テスト（node）でも読めるように、import.meta.env が無い環境では空にする
const env = ((import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {}) as Record<string, string | undefined>;

/** 例：xxxx-22。形が違うものは無視する */
export const AMAZON_TAG = /^[\w-]{3,40}-2[0-9]$/.test(env.VITE_AMAZON_TAG ?? '') ? (env.VITE_AMAZON_TAG as string) : '';
export const IS_AFFILIATE = AMAZON_TAG !== '';

export function amazonSearch(q: string, tag = AMAZON_TAG): string {
  const u = `https://www.amazon.co.jp/s?k=${encodeURIComponent(q)}`;
  return tag ? `${u}&tag=${encodeURIComponent(tag)}` : u;
}

export type PromoKind = 'manga' | 'novel' | 'history' | 'video';

export interface Promo {
  kind: PromoKind;
  title: string;
  note: string;
  /** Amazon の検索語 */
  q: string;
  /** このゲームのどこに関係するか（一言） */
  link?: string;
}

export const PROMO_GROUPS: { kind: PromoKind; title: string; lead: string }[] = [
  { kind: 'manga', title: 'まずは漫画で', lead: '人物の顔と名場面が一気に頭に入る' },
  { kind: 'novel', title: '小説で読む', lead: '同じ物語でも、作家ごとに英雄の顔が変わる' },
  { kind: 'history', title: '正史・解説で確かめる', lead: '演義と史実の違いを知ると、もう一段おもしろい' },
  { kind: 'video', title: '映像で観る', lead: '赤壁の火計を、大画面で' },
];

export const PROMOS: Promo[] = [
  { kind: 'manga', title: '横山光輝『三国志』', note: '桃園の誓いから五丈原まで。日本の三国志の定番', q: '横山光輝 三国志', link: '桃園の誓い・三顧の礼' },
  { kind: 'manga', title: '王欣太『蒼天航路』', note: '曹操が主人公。覇道ルートが好きな人に', q: '蒼天航路', link: '魔王・覇道モード' },
  { kind: 'novel', title: '吉川英治『三国志』', note: '日本の三国志ブームの原点になった名調子', q: '吉川英治 三国志 文庫' },
  { kind: 'novel', title: '北方謙三『三国志』', note: '武将たちの生き様を熱く描き直した長編', q: '北方謙三 三国志 文庫', link: '呂布・張飛' },
  { kind: 'novel', title: '宮城谷昌光『三国志』', note: '史実に寄り添った重厚な大河', q: '宮城谷昌光 三国志 文庫' },
  { kind: 'novel', title: '『三国志演義』（井波律子 訳）', note: '名場面の出どころ、演義そのものを読む', q: '三国志演義 井波律子', link: '連環の計・赤壁' },
  { kind: 'history', title: '『正史 三国志』（ちくま学芸文庫）', note: '陳寿の歴史書。演義との違いを確かめたい人に', q: '正史 三国志 ちくま学芸文庫' },
  { kind: 'history', title: '渡邉義浩『三国志 演義から正史、そして史実へ』', note: '新書1冊で「どこまで本当？」がわかる', q: '三国志 演義から正史、そして史実へ' },
  { kind: 'history', title: '三国志の人物事典', note: '登場人物が多すぎる…となったときの手引き', q: '三国志 人物事典' },
  { kind: 'video', title: '映画『レッドクリフ』', note: '赤壁の戦いを描いた大作', q: 'レッドクリフ', link: '赤壁の分岐' },
  { kind: 'video', title: 'ドラマ『三国志 Three Kingdoms』', note: '全95話。黄巾の乱から司馬懿まで', q: '三国志 Three Kingdoms DVD', link: '司馬の影' },
  { kind: 'video', title: '『人形劇 三国志』', note: '川本喜八郎の人形で描かれた名作', q: '人形劇 三国志' },
];

export const hrefOf = (p: Promo) => amazonSearch(p.q);
