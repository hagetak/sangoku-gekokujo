# 三国志・乱世下剋上スロット 〜無名から皇帝への十年〜

スマホ縦画面向けのブラウザゲーム。1タップで1年、10年で無名から成り上がる三国志スロット。
第一幕はスロットで兵・官職・名将を集め、謀反・超大物・時代の分岐・伏線回収の「2択」をくぐり抜ける。
第二幕・天下統一戦では、鍛えた軍が13州を自動で攻め上がる。何州まで行けるか。13州すべてを制すれば皇帝。

Vite + React + TypeScript + Tailwind CSS + Framer Motion。完全静的（サーバー・DB なし）で、Cloudflare Pages に公開する（GitHub Actions から直接アップロード）。

```bash
pnpm install
pnpm dev                 # 開発サーバー
cp .env.example .env     # VITE_SITE_URL などを設定（OGP・計測用。すべて任意）
pnpm run lint            # oxlint
pnpm run typecheck       # 型チェック（アプリ + scripts/tests/e2e）
pnpm test                # ユニット・データ整合性テスト
pnpm run build           # dist/ に本番ビルド
pnpm run test:e2e        # Playwright による E2E テスト（要 build 済み）
pnpm run test:all        # ユニットテスト → ビルド → E2E テストを一括実行
pnpm sim                 # バランスのシミュレーション（-- --n 40000 --origin yellow など）
pnpm ogp                 # OGP 画像（public/ogp.png）を作り直す
pnpm art -- --dry-run    # イラスト生成の一覧と概算費用（実行は GOOGLE_CLOUD_PROJECT=<ID> pnpm art）
bash scripts/setup/bootstrap.sh   # 公開・CI・AI ワークフローの初期設定を一括で（docs/05）
```

## 構成

- `src/data/`：武将30名と因縁ペア（`generals.ts`）、図柄・役・予告・時代の出来事（`slotEvents.ts`）、2択と伏線回収（`choices.ts`）、エンディング（`endings.ts`）、官職・出身・時代（`world.ts`）
- `src/utils/`：進行（`engine.ts`）、状態の部品（`state.ts`）、覇業値（`score.ts`）、天下統一戦（`march.ts`）、AUTO（`ai.ts`）、効果音（`sound.ts`）、保存（`storage.ts`）、計測（`track.ts`）
- `src/screens/`：タイトル・出身選択・ゲーム・結果・図鑑・遊び方
- `src/components/`：スロット筐体、HUD（年・官職・覇業値・天秤・配下・進軍予想）、2択カットインと判定ルーレット、天下統一戦（`MarchView`）、肖像、カットイン
- `scripts/`：シミュレーション、OGP、イラスト生成（`art/`）、初期設定（`setup/`）、Issue に AI が答えるスクリプト
- `public/art/`：イラスト（WebP・メタデータなし）

## ドキュメント（`docs/`）

- `00_original_spec.md`：企画書の原文
- `01_current_design.md`：現在の仕様、計算式、バランス（4万回）、企画書からの変更点（理由つき）、追加した仕掛け
- `02_gap_and_roadmap.md`：残課題とオーナー判断が必要な点
- `03_art_direction.md`：絵の方針と画像生成の手順
- `04_review_prompt.md`：他の LLM にバランスのレビューを頼むプロンプト
- `05_deploy_and_ci.md`：公開（Cloudflare Pages）・CI・AI ワークフロー・Dependabot
- `marketing.md`：宣伝の方針・禁止事項・コピー・タグ
