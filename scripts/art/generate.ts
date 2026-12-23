/**
 * イラスト自動生成（Vertex AI の Gemini 画像モデル）。武将札・出身・イベント絵・スロット図柄・背景をまとめて作る。
 * 三国志ポーカー（Liangshan と同型）の scripts/art/generate.ts をそのまま使う。
 *
 *   pnpm art --dry-run                       一覧と概算費用だけ（課金なし）
 *   pnpm art --kind card --limit 3           武将札を3枚だけ試し打ち
 *   pnpm art --kind card --only guanyu,lvbu  指定だけ
 *   pnpm art                                 全部（未生成のものだけ）
 *   pnpm art --force                         作り直し
 *   pnpm art --jobs 4                        同時実行数（既定 3）
 *
 * 認証（Vertex AI のみ。AI Studio の API キーは使わない）
 *   GOOGLE_CLOUD_PROJECT=<ID> [GOOGLE_CLOUD_REGION=global]
 *   トークンは `gcloud auth print-access-token`（または GOOGLE_ACCESS_TOKEN）
 *   モデル: ART_MODEL（既定 gemini-3.1-flash-image）
 *   画風を揃える: --ref <参照画像>（気に入った1枚を参照に残りを作る）
 *
 * 出力: public/art/<kind>/<key>.webp と src/data/artManifest.json
 *   アプリはマニフェストにあるものだけ画像に差し替える（無ければ SVG のまま）。
 *   生PNGは .art/raw/（gitignore済み）。WebP化でメタデータ（EXIF・生成情報）は除去される。
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { catalog, type Asset, type Kind } from './catalog';

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const ROOT = process.cwd();
const RAW = join(ROOT, '.art/raw');
const OUT = join(ROOT, 'public/art');
const MANIFEST = join(ROOT, 'src/data/artManifest.json');
const KINDS: Kind[] = ['card', 'symbol', 'bg', 'origin', 'event'];
for (const d of [RAW, ...KINDS.map((k) => join(OUT, k))]) mkdirSync(d, { recursive: true });

const model = process.env.ART_MODEL ?? 'gemini-3.1-flash-image';
const REF = opt('ref');
const PRICE_PER_IMAGE = Number(process.env.ART_PRICE ?? 0.04);
const JOBS = Number(opt('jobs') ?? 2);

const kinds = opt('kind')?.split(',') as Kind[] | undefined;
const only = opt('only')?.split(',');
const limit = opt('limit') ? Number(opt('limit')) : Infinity;
const outPath = (a: Asset) => join(OUT, a.kind, `${a.key}.webp`);

const counts: Record<string, number> = {};
const todo = catalog()
  .filter((a) => !kinds || kinds.includes(a.kind))
  .filter((a) => !only || only.includes(a.key))
  .filter((a) => {
    counts[a.kind] = (counts[a.kind] ?? 0) + 1;
    return counts[a.kind] <= limit;
  })
  .filter((a) => flag('force') || !existsSync(outPath(a)));
const byKind = todo.reduce<Record<string, number>>((m, a) => ((m[a.kind] = (m[a.kind] ?? 0) + 1), m), {});
console.log(`model=${model}  生成予定 ${todo.length}枚 ${JSON.stringify(byKind)}（概算 $${(todo.length * PRICE_PER_IMAGE).toFixed(2)}）`);

if (flag('dry-run')) {
  mkdirSync(join(ROOT, '.art'), { recursive: true });
  writeFileSync(join(ROOT, '.art/prompts.json'), JSON.stringify(todo, null, 2));
  const seen = new Set<string>();
  for (const a of todo) {
    if (seen.has(a.kind)) continue;
    seen.add(a.kind);
    console.log(`\n[${a.kind}:${a.key}] ${a.prompt}`);
  }
  console.log('\n全プロンプト: .art/prompts.json');
  process.exit(0);
}

let cachedToken: { v: string; at: number } | null = null;
function token(): string {
  if (process.env.GOOGLE_ACCESS_TOKEN) return process.env.GOOGLE_ACCESS_TOKEN;
  // トークンは1時間有効。45分で取り直す
  if (!cachedToken || Date.now() - cachedToken.at > 45 * 60_000)
    cachedToken = { v: execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim(), at: Date.now() };
  return cachedToken.v;
}

async function generate(job: Asset): Promise<Buffer> {
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  if (!project) throw new Error('GOOGLE_CLOUD_PROJECT が未設定');
  const loc = process.env.GOOGLE_CLOUD_REGION ?? 'global';
  const host = loc === 'global' ? 'aiplatform.googleapis.com' : `${loc}-aiplatform.googleapis.com`;
  const url = `https://${host}/v1/projects/${project}/locations/${loc}/publishers/google/models/${model}:generateContent`;
  const parts: Record<string, unknown>[] = [];
  if (REF && (job.kind === 'card' || job.kind === 'origin' || job.kind === 'event')) {
    const ref = await sharp(readFileSync(REF)).png().toBuffer();
    parts.push({ inlineData: { mimeType: 'image/png', data: ref.toString('base64') } });
    parts.push({
      text: 'Use the attached image ONLY as an art-style reference (line weight, shading, proportions, coloring). Draw a different character as described below.',
    });
  }
  parts.push({ text: job.prompt });
  const body = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: job.aspect } },
  });
  // 画像モデルは1分あたりの上限が低い。429 は待ち時間を伸ばしながら粘る（失敗分は再実行で拾える）
  for (let attempt = 1; attempt <= 8; attempt++) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` }, body });
    if (res.status === 429 || res.status >= 500) {
      const wait = Math.min(90_000, 10_000 * attempt) + Math.floor(Math.random() * 5000);
      console.log(`  [${job.key}] ${res.status} → ${wait / 1000}秒待って再試行`);
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { inlineData?: { data?: string } }[] }; finishReason?: string }[];
      error?: { message: string };
    };
    if (!res.ok) throw new Error(`${res.status} ${json.error?.message ?? ''}`);
    const img = json.candidates?.[0]?.content?.parts?.find((x) => x.inlineData?.data)?.inlineData?.data;
    if (!img) throw new Error(`画像が返ってこなかった（${json.candidates?.[0]?.finishReason ?? '不明'}）`);
    return Buffer.from(img, 'base64');
  }
  throw new Error('再試行上限');
}

/** 純緑の背景を抜いて透過にする（簡易クロマキー＋緑かぶり除去） */
async function chromaKey(png: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const dom = g - Math.max(r, b);
    if (dom > 90) data[i + 3] = 0;
    else if (dom > 40) data[i + 3] = Math.round(255 * (1 - (dom - 40) / 50));
    if (dom > 0) data[i + 1] = Math.max(r, b);
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

/**
 * 純緑にならなかった背景の保険：四隅の色に近い画素を、外周から塗りつぶすように透明にする
 * （被写体の内側にある同系色は残る）
 */
async function floodBg(png: Buffer, tol = 38): Promise<Buffer> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const at = (x: number, y: number) => (y * w + x) * 4;
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  const ref = [0, 1, 2].map((c) => corners.reduce((s, i) => s + data[i + c], 0) / 4);
  if (corners.every((i) => data[i + 3] === 0)) return png; // もう抜けている
  const dist = (i: number) => Math.hypot(data[i] - ref[0], data[i + 1] - ref[1], data[i + 2] - ref[2]);
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (seen[p]) continue;
    seen[p] = 1;
    const i = p * 4;
    const d = dist(i);
    if (d > tol) continue;
    data[i + 3] = d > tol * 0.6 ? Math.round(255 * ((d - tol * 0.6) / (tol * 0.4))) : 0;
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - w);
    if (y < h - 1) stack.push(p + w);
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

type Manifest = Record<Kind, string[]>;
const manifest: Manifest = {
  card: [],
  symbol: [],
  bg: [],
  origin: [],
  event: [],
  ...(existsSync(MANIFEST) ? (JSON.parse(readFileSync(MANIFEST, 'utf8')) as Partial<Manifest>) : {}),
};
const record = (k: Kind, key: string) => {
  // 別プロセスで同時に生成していても消し合わないよう、書く直前に読み直して合流させる
  if (existsSync(MANIFEST)) {
    const disk = JSON.parse(readFileSync(MANIFEST, 'utf8')) as Partial<Manifest>;
    for (const kk of KINDS) for (const x of disk[kk] ?? []) if (!manifest[kk].includes(x)) manifest[kk].push(x);
  }
  if (!manifest[k].includes(key)) manifest[k].push(key);
  manifest[k].sort();
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
};

let ok = 0;
async function run(a: Asset) {
  try {
    let png = await generate(a);
    writeFileSync(join(RAW, `${a.kind}-${a.key}.png`), png);
    if (a.chroma) png = await sharp(await floodBg(await chromaKey(png))).trim({ threshold: 1 }).png().toBuffer();
    await sharp(png)
      .resize(a.w, a.h, { fit: a.chroma ? 'contain' : 'cover', position: 'top', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 82, alphaQuality: 90 })
      .toFile(outPath(a));
    record(a.kind, a.key);
    ok++;
    console.log(`[${a.kind}] ${a.key} ok (${ok}/${todo.length})`);
  } catch (e) {
    console.log(`[${a.kind}] ${a.key} 失敗: ${(e as Error).message}`);
  }
}

const queue = [...todo];
await Promise.all(
  Array.from({ length: Math.min(JOBS, queue.length) }, async () => {
    for (let a = queue.shift(); a; a = queue.shift()) await run(a);
  }),
);
console.log(`完了 ${ok}/${todo.length}。pnpm run build で反映。`);
