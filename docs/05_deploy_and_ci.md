# 公開・CI・自動化のセットアップ

本番は **Cloudflare Pages**。公開は **GitHub Actions から wrangler で直接アップロード** する。
Cloudflare の GitHub 連携（Cloudflare 側でビルドする方式）は使わない。

## 1. なぜこの構成か

| | Firebase Hosting（無料） | Cloudflare Pages（無料） |
| --- | --- | --- |
| 転送量 | 1日約360MB・月10GB。超えると止まるか課金 | 上限なし |
| ファイル数・サイズ | — | 1サイト2万ファイル・1ファイル25MiB（いまは約70ファイル・約4MB） |
| プレビュー | チャネルを手動で | ブランチごとに自動 |

バズ狙いで短期間に大量のアクセスが来ても止まらないことを優先して、Cloudflare Pages にした。

### GitHub 連携と、GitHub Actions からの直接アップロード

どちらでも PR ごとのプレビューは作れる。訪問者にリポジトリ名やコミットした人が見えることは、どちらの方式でもない。

| | Cloudflare の GitHub 連携 | GitHub Actions ＋ wrangler（採用） |
| --- | --- | --- |
| ビルドする場所 | Cloudflare | GitHub Actions |
| 公開前のチェック | なし（ビルドが通れば公開） | lint・型・テスト・ビルドが通ったときだけ公開 |
| 設定・秘密情報 | Cloudflare のダッシュボード | GitHub の Secrets / Variables |
| GitHub 側の権限 | Cloudflare の GitHub App にリポジトリの権限を渡す | API トークン1つだけ |
| Dependabot の PR | プレビューが作られる | チェックだけ（Secrets が使えないので公開しない） |

チェックを通ったものだけを公開できること、権限を最小にできることから、GitHub Actions 方式にした。

> 注意：Pages のプロジェクトは「直接アップロード」と「Git 連携」を後から切り替えられない。方式を変えるときは、プロジェクトを作り直す。

## 2. 初回セットアップ

### 一括で行う（推奨）

```bash
bash scripts/setup/bootstrap.sh            # ラベル・Cloudflare Pages・GitHub Variables・GCP（WIF・予算アラート）
bash scripts/setup/bootstrap.sh secret     # CLOUDFLARE_API_TOKEN を貼り付けて登録（画面には出ない）
```

- 何度実行しても安全（あるものは作らない）。GCP のプロジェクト ID は `.setup.env`（git 管理外）に保存する
- 前提：`gh`（repo 権限）・`gcloud`（課金アカウントを使えるユーザー）・`pnpm exec wrangler login` でログイン済み
- **Gemini の API キー（Secret）は不要**。AI ワークフローは Workload Identity Federation で GCP に入り、鍵を発行しない（ベストプラクティス §1）。必要なのは Variables の `GCP_PROJECT_ID`・`GCP_SERVICE_ACCOUNT`・`GCP_WORKLOAD_IDENTITY_PROVIDER` だけで、スクリプトが登録する
- サービスアカウントの権限は `roles/aiplatform.user` のみ。WIF はこのリポジトリからのトークンだけを受け付ける（`attribute-condition`）
- 予算アラート：月3,000円の 50/90/100% で通知（`BUDGET_JPY` で変更）。既存の GCP プロジェクトを共有する場合（`GCP_PROJECT_ID=<既存> bash scripts/setup/bootstrap.sh gcp`）、そのプロジェクトに予算アラートが既にあれば新しくは作らない
- このリポジトリの v1.0 では、既存の GCP プロジェクトを共有し、プロバイダ（`github-sangoku-gekokujo`）とサービスアカウント（`sangoku-gekokujo-agent`）だけ分けた（公開面には出ない）

以下は、スクリプトがしていることを手で行う場合の手順。

### 2-1. Cloudflare

1. Cloudflare に無料登録する（登録したメールアドレスはサイトには出ない）。
2. Pages のプロジェクトを作る。**プロジェクト名がそのまま公開URLになる**（`<名前>.pages.dev`）。名前などが入らない中立な名前にする。
   ```bash
   pnpm exec wrangler login
   pnpm exec wrangler pages project create <名前> --production-branch main
   ```
3. API トークンを作る：ダッシュボード → My Profile → API Tokens → Create Token → Custom token
   - 権限：**Account → Cloudflare Pages → Edit** だけ
   - Account Resources：自分のアカウントだけ
4. アカウント ID を控える（ダッシュボードの Workers & Pages の右側、またはアカウントのホーム）。

### 2-2. GitHub（リポジトリの Settings → Secrets and variables → Actions）

| 種類 | 名前 | 値 | 使うワークフロー |
| --- | --- | --- | --- |
| Secret | `CLOUDFLARE_API_TOKEN` | 2-1 の API トークン | deploy |
| Variable | `CLOUDFLARE_ACCOUNT_ID` | アカウント ID | deploy |
| Variable | `CF_PAGES_PROJECT` | Pages のプロジェクト名 | deploy |
| Variable | `VITE_SITE_URL` | `https://<名前>.pages.dev`（OGP の絶対URL） | deploy |
| Variable | `VITE_CF_BEACON_TOKEN` | Cloudflare Web Analytics のトークン（任意。このサイト専用） | deploy |
| Variable | `VITE_GA_ID` | GA4 の測定ID `G-XXXX`（任意。このサイト専用。イベント計測） | deploy |
| Variable | `VITE_AMAZON_TAG` | Amazon アソシエイトのトラッキングID `xxxx-22`（任意。このサイト専用。`/about` のおすすめに付く。未設定なら広告なしのリンク） | deploy |
| Variable | `GCP_WORKLOAD_IDENTITY_PROVIDER` | Workload Identity のプロバイダ | ask-ai・issue-to-pr |
| Variable | `GCP_SERVICE_ACCOUNT` | Vertex AI を呼べるサービスアカウント（`roles/aiplatform.user` のみ） | ask-ai・issue-to-pr |
| Variable | `GCP_PROJECT_ID` | Vertex AI を使う GCP プロジェクト | ask-ai・issue-to-pr |
| Variable | `ASK_GEMINI_MODEL` | 回答に使うモデル（未設定なら既定） | ask-ai |

ラベルを2つ作る（Issue テンプレートと AI のワークフローが使う）：
```bash
gh label create ai-ask --color 5319e7 --description "AI が質問に答える（読み取り専用）"
gh label create ai-dev --color 0e8a16 --description "AI が実装して PR を作る"
```

### 2-3. 秘密情報の扱い

- API キーやトークンはチャットに貼らない。GitHub の Secrets か、ローカルの `.env`（`.gitignore` 済み）にだけ置く
- `VITE_` で始まる値はビルドに埋め込まれて公開される。秘密は入れない

## 3. 毎日の流れ

| 操作 | 何が起きるか |
| --- | --- |
| PR を作る・push する | lint・型・テスト・ビルド → プレビューを公開 → PR に URL をコメント（push のたびに更新） |
| main にマージ | 同じチェック → 本番に公開 |
| Issue に `ai-ask` | AI がリポジトリを読んで答える（コメントで何往復でも） |
| Issue に `ai-dev` | AI が実装 → チェックが通れば PR（プレビュー付き） |
| 毎週月曜 | Dependabot が Actions と依存パッケージの更新 PR を作る（公開から7日経った版だけ） |

プレビューの URL：
- `https://<ブランチ名>.<プロジェクト名>.pages.dev`（ブランチの最新。`/` などは `-` に置き換わる）
- `https://<ハッシュ>.<プロジェクト名>.pages.dev`（そのコミット）

プレビューは検索エンジンに載らない（Cloudflare が noindex を付ける）が、URL を知っていれば誰でも開ける。

## 4. ワークフロー

| ファイル | きっかけ | 内容 |
| --- | --- | --- |
| `.github/workflows/ci.yml` | `deploy.yml` からの呼び出し・手動 | lint・型・ユニットテスト・ビルド → Playwright E2E テスト |
| `.github/workflows/deploy.yml` | push（main）・PR | `ci.yml` → 本番／プレビュー公開（フォーク・Dependabot PR は公開スキップ） |
| `.github/workflows/ask-ai.yml` | Issue の `ai-ask` | Vertex AI の Gemini がリポジトリを読んで答える（`scripts/ask/answer.ts`） |
| `.github/workflows/issue-to-pr.yml` | Issue の `ai-dev` | Gemini CLI（Vertex AI 経由）が実装 → ガード → PR |
| `.github/dependabot.yml` | 毎週 | Actions・npm の更新 |

`issue-to-pr` のガード：
1. 触らせないファイル（`.github/`・依存・設定・OGP画像・生成画像・指示書の原文）への変更は破棄
2. 武将・スロットの出来事・2択・エンディングのデータが減っていたら止める
3. lint・型・テスト・ビルドがすべて通らなければ PR を作らない

Action はすべてコミット SHA で固定している。wrangler は devDependencies に入れてあり、版は `pnpm-lock.yaml` で固定される（Dependabot が更新する）。
`wrangler-action` に版（`wranglerVersion`）を指定すると、Action がプロジェクトへ追加インストールしようとし、`pnpm-workspace.yaml` の `allowBuilds`（install スクリプトの許可制）で止まるので指定しない。

## 5. 手元で公開する（緊急時）

```bash
pnpm run build
pnpm exec wrangler pages deploy dist --project-name <名前> --branch main
```
`.env` の値がビルドに入る。普段は GitHub Actions に任せる。

## 6. ローカルのコマンド

```bash
pnpm install            # 依存（公開から3日以上経った版だけ入る。pnpm-workspace.yaml）
pnpm dev                # 開発サーバー
pnpm run lint           # oxlint（警告もエラー扱い）
pnpm run typecheck      # アプリと scripts/tests/e2e の型チェック
pnpm test               # ユニット・データ整合性テスト（tests/）と AI 回答まわりのテスト（scripts/lib/）
pnpm run build          # 本番ビルド（dist/）
pnpm run test:e2e       # Playwright E2E テスト（e2e/。初回は pnpm exec playwright install chromium）
pnpm run test:all       # ユニットテスト → ビルド → E2E テストを一括実行
pnpm sim                # バランスのシミュレーション（scripts/simulate.ts）
pnpm ogp                # OGP 画像（public/ogp.png）を作り直す
```
