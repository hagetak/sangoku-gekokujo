import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * index.html の __SITE_URL__ を公開URL（VITE_SITE_URL）に置換する。計測タグは環境変数があるときだけ差し込む:
 * - VITE_CF_BEACON_TOKEN: Cloudflare Web Analytics（集計のみ・Cookie なし）
 * - VITE_GA_ID: GA4（プレイ開始・完走・共有のイベント計測）
 */
function htmlEnv(url: string, beacon: string, ga: string): Plugin {
  return {
    name: 'html-env',
    transformIndexHtml: (html) => {
      let out = html.replaceAll('__SITE_URL__', url.replace(/\/$/, ''));
      if (beacon) {
        const tag = `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: beacon })}'></script>`;
        out = out.replace('</body>', `${tag}\n  </body>`);
      }
      if (/^G-[A-Z0-9]+$/.test(ga)) {
        // インラインスクリプトは CSP で禁止しているので、初期化は外部ファイル（/ga-init.js）で行う
        const tag = `<script async src="https://www.googletagmanager.com/gtag/js?id=${ga}"></script>\n    <script src="/ga-init.js" data-ga="${ga}"></script>`;
        out = out.replace('</head>', `    ${tag}\n  </head>`);
      }
      return out;
    },
  };
}

/** AdSense を使うときだけ ads.txt を出力する（VITE_ADSENSE_CLIENT=ca-pub-…） */
function adsTxt(client: string): Plugin {
  return {
    name: 'ads-txt',
    generateBundle() {
      const m = /^ca-(pub-\d+)$/.exec(client);
      if (m) this.emitFile({ type: 'asset', fileName: 'ads.txt', source: `google.com, ${m[1]}, DIRECT, f08c47fec0942fa0\n` });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    base: '/',
    plugins: [react(), tailwindcss(), htmlEnv(env.VITE_SITE_URL ?? '', env.VITE_CF_BEACON_TOKEN ?? '', env.VITE_GA_ID ?? ''), adsTxt(env.VITE_ADSENSE_CLIENT ?? '')],
    build: {
      chunkSizeWarningLimit: 700,
      // ソースマップは出さない（ローカルパスや元コードを成果物に含めない）
      sourcemap: false,
      minify: 'oxc',
      rolldownOptions: {
        output: {
          // Vite 8 は Oxc でミニファイするため、esbuild.drop ではなくこちらで console / debugger を除去する
          minify: { compress: { dropConsole: true, dropDebugger: true } },
          // チャンク名に元のファイル名を出さない
          chunkFileNames: 'assets/[hash].js',
          entryFileNames: 'assets/[hash].js',
          assetFileNames: 'assets/[hash][extname]',
        },
      },
    },
  };
});
