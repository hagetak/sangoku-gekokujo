/**
 * 生成するアセットの一覧と、種類ごとの画風・サイズ（三国志ポーカーの scripts/art/catalog.ts と同型）。
 * 武将札は三国志ポーカーで生成済みの絵を流用している（同じ画風で追加・作り直しができるよう一覧には載せる）。
 * symbol はクロマキー（純緑背景）で生成し、透過WebPにする。
 */
import { GENERALS } from '../../src/data/generals';
import { LOOK_EN, SUIT_THEME } from './descriptions';

export type Kind = 'card' | 'symbol' | 'bg' | 'origin' | 'event';

export interface Asset {
  kind: Kind;
  key: string;
  prompt: string;
  aspect: '1:1' | '3:4' | '9:16' | '16:9';
  w: number;
  h: number;
  chroma?: boolean;
}

/** 画風（全素材共通）。リアルすぎず、ちびでもない「少しだけデフォルメ」 */
export const STYLE =
  'Premium Japanese mobile gacha game card illustration, original character design. Slightly stylized semi-realistic anime style (about 6 heads tall, not chibi, not photorealistic), bold clean ink outlines, painterly cel shading, rich saturated colors, dramatic rim lighting, gold accents, ancient China Three Kingdoms era (2nd-3rd century). Do not imitate any existing game, anime or manga character design. No text, no letters, no Chinese characters, no numbers, no watermark. Full-bleed artwork extending to all four edges: no frame, no border, no decorative edge lines, no card UI.';
const CHROMA =
  'Isolated on a perfectly flat solid pure green (#00FF00) chroma key background, no ground shadow, no green on the subject, whole subject visible with margin, centered.';

const FACTION_THEME: Record<string, string> = { 魏: SUIT_THEME.wei, 蜀: SUIT_THEME.shu, 呉: SUIT_THEME.wu, 群: SUIT_THEME.qun };
const CARD = (d: string, theme: string) =>
  `${STYLE} Upper-body portrait of ${d}. Dynamic heroic three-quarter pose, face clearly visible in the upper third, ${theme}, light particles and atmosphere.`;

/** 新しく作るスロット図柄（玉璽・名馬・剣・羽扇・桃は流用） */
const SYMBOLS: Record<string, string> = {
  troop: 'three crossed long spears with a large plain red war banner and a small round bronze shield, bundled together',
  ribbon: 'an ancient Chinese bronze official seal with a tortoise-shaped knob and a long flowing purple silk ribbon cord with tassels',
  fire: 'an ominous swirling purple and black flame with a cracked bronze war drum inside, sinister glow, bad omen',
};

/** 出身（主人公。名前のない人物。3:4） */
const ORIGINS: Record<string, string> = {
  'origin-yellow':
    'a young fierce rebel leader in his 20s wearing a tattered yellow headband and patched brown armor, holding a long spear with a torn yellow banner, a crowd of rebel soldiers with torches behind him under a stormy golden sky',
  'origin-governor':
    'a young earnest local governor in his 20s with calm determined eyes, modest dark green official robe over light leather armor, holding a bamboo scroll and a sword at the hip, a small walled frontier town with farmland behind him at sunrise',
  'origin-warrior':
    'a rugged wandering warrior in his 20s with messy tied hair and a scar, worn black cloak over red lamellar armor, resting a heavy halberd on his shoulder, standing on a dusty road with a lone horse at sunset',
};

/** 2択・覚醒・最終決戦のカットイン絵（3:4） */
const EVENTS: Record<string, string> = {
  rebel: 'a dim military tent at night, a shadowy general half-turned away gripping a sword hilt with glinting eyes, a single candle, red and black tones, tension and betrayal, no blood',
  final: 'an empty majestic golden dragon throne at the top of long marble stairs in a vast imperial hall, sunbeams, red pillars, banners, awe-inspiring',
  demon: 'a towering warlord silhouette in black spiked armor on a dark throne, crimson flames and black smoke swirling, glowing red eyes, ominous red-black sky, demon king aura, no gore',
  holy: 'a benevolent young sage-king in white and gold robes raising a hand, a radiant golden phoenix spreading wings behind him, golden light rays, crowds bowing below',
  karma: 'two hands grasping each other across years, a glowing red thread of fate winding between a ruined village and a grand army, autumn leaves, nostalgic and dramatic',
  coup: 'an old frightened emperor in a palace hall holding out the glowing jade imperial seal toward a kneeling armored figure seen from behind, tense golden light',
};

const SCENE = (p: string) =>
  `${p}. Vertical composition, painterly anime-style mobile game background art, cinematic lighting, highly detailed, no people in the foreground, no text, no letters, no watermark.`;

const BGS: Record<string, string> = {
  'title-main':
    'A single small lone rider on a hill at dawn, seen from far behind and very small, looking toward a distant gigantic glowing imperial palace on the horizon above a sea of clouds, a long winding road, countless warring banners in the valley below, a golden dragon faintly in the sky, epic sense of scale',
};

export function catalog(): Asset[] {
  const list: Asset[] = [];
  for (const g of GENERALS) list.push({ kind: 'card', key: g.id, prompt: CARD(LOOK_EN[g.id] ?? g.name, FACTION_THEME[g.faction]), aspect: '3:4', w: 480, h: 640 });
  for (const [k, p] of Object.entries(SYMBOLS))
    list.push({
      kind: 'symbol',
      key: k,
      prompt: `Slot machine reel symbol icon: ${p}. Bold ink outlines, glossy, gold accents, centered, single object. ${CHROMA} No text.`,
      aspect: '1:1',
      w: 256,
      h: 256,
      chroma: true,
    });
  for (const [k, p] of Object.entries(ORIGINS)) list.push({ kind: 'origin', key: k, prompt: `${STYLE} Upper-body portrait of ${p}. Face clearly visible in the upper third.`, aspect: '3:4', w: 480, h: 640 });
  for (const [k, p] of Object.entries(EVENTS)) list.push({ kind: 'event', key: k, prompt: `${STYLE} Epic event illustration: ${p}.`, aspect: '3:4', w: 480, h: 640 });
  for (const [k, p] of Object.entries(BGS)) list.push({ kind: 'bg', key: k, prompt: SCENE(p), aspect: '9:16', w: 720, h: 1280 });
  return list;
}
