import manifest from './artManifest.json';

export type ArtKind = 'card' | 'symbol' | 'bg' | 'origin' | 'event';
const have: Record<string, Set<string>> = Object.fromEntries(
  Object.entries(manifest as Record<string, string[]>).map(([k, v]) => [k, new Set(v)]),
);

/** 生成済みの画像があれば URL、無ければ null（SVG・漢字札で代用） */
export function artUrl(kind: ArtKind, key: string): string | null {
  return have[kind]?.has(key) ? `/art/${kind}/${key}.webp` : null;
}

/** 先読み（演出の途中で画像が遅れて出ないように） */
export function preload(urls: (string | null)[]) {
  for (const u of urls) {
    if (!u) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = u;
  }
}
