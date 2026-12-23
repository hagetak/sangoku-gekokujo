/**
 * OGP 画像（public/ogp.png・1200×630）を作る。生成済みのイラストを data URI で埋めた HTML を Playwright で撮影する。
 *   pnpm ogp
 * 文字は画像生成に描かせず、ここで後載せする（ベストプラクティス §14）。
 */
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const uri = (p: string) => `data:image/webp;base64,${readFileSync(p).toString('base64')}`;
const bg = uri('public/art/bg/title-main.webp');
const cards = ['lvbu', 'zhugeliang', 'caocao', 'guanyu'].map((id) => uri(`public/art/card/${id}.webp`));
const syms = ['jade', 'horse', 'troop'].map((k) => uri(`public/art/symbol/${k === 'jade' ? 'seal' : k}.webp`));

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Antique&family=Zen+Maru+Gothic:wght@700;900&display=swap" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;font-family:'Zen Maru Gothic',sans-serif;color:#fff;background:#0c0606}
.bg{position:absolute;inset:0;background:url(${bg}) center 35%/cover}
.veil{position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,4,4,.92) 0%,rgba(8,4,4,.75) 48%,rgba(8,4,4,.15) 100%)}
.l{position:absolute;left:64px;top:36px;width:640px}
.k{font-family:'Zen Antique';font-size:34px;letter-spacing:.35em;color:#fde68a}
h1{font-family:'Zen Antique';font-size:118px;line-height:1.02;margin-top:6px;-webkit-text-stroke:3px #120c08;paint-order:stroke fill;text-shadow:0 6px 18px rgba(0,0,0,.8)}
h1 span{color:#ef4444}
.sub{display:inline-block;margin-top:14px;font-family:'Zen Antique';font-size:34px;color:#facc15;background:rgba(0,0,0,.6);padding:4px 16px;border-radius:8px}
.tags{margin-top:16px;display:flex;gap:10px}
.tags b{font-size:22px;padding:6px 14px;border-radius:999px;border:2px solid #facc15;background:rgba(0,0,0,.55)}
.cards{position:absolute;right:40px;top:70px;display:grid;grid-template-columns:repeat(2,190px);gap:14px;transform:rotate(-4deg)}
.cards img{width:190px;height:253px;object-fit:cover;border-radius:14px;border:4px solid #facc15;box-shadow:0 0 30px rgba(250,204,21,.45)}
.reel{position:absolute;left:64px;bottom:24px;display:flex;gap:10px;padding:10px 14px;border-radius:16px;background:linear-gradient(180deg,#3b0a0a,#1a0505);box-shadow:inset 0 0 0 3px #facc15}
.reel div{width:84px;height:84px;border-radius:10px;background:linear-gradient(180deg,#d6cbb4,#fffaf0 30%,#fffaf0 70%,#d6cbb4);display:flex;align-items:center;justify-content:center}
.reel img{width:74px;height:74px;object-fit:contain}
.cta{position:absolute;left:400px;bottom:50px;font-family:'Dela Gothic One';font-size:30px;color:#fde68a;text-shadow:0 3px 0 #000}
</style></head><body>
<div class="bg"></div><div class="veil"></div>
<div class="l"><div class="k">三国志</div><h1>乱世<span>下剋上</span><br>スロット</h1><div class="sub">〜無名から皇帝への十年〜</div>
<div class="tags"><b>1タップで10年</b><b>謀反と決断の2択</b><b>無料・登録不要</b></div></div>
<div class="cards">${cards.map((c) => `<img src="${c}">`).join('')}</div>
<div class="reel">${syms.map((s) => `<div><img src="${s}"></div>`).join('')}</div>
<div class="cta">目指せ 皇帝 ×15</div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const png = await page.screenshot({ type: 'png' });
await browser.close();
// メタデータなしで書き出す
await sharp(png).png({ compressionLevel: 9 }).toFile('public/ogp.png');
console.log('public/ogp.png を作りました');
