#!/usr/bin/env bash
# 公開・CI・AI ワークフローの初期設定を一括で行う（何度実行しても安全）。
#
#   bash scripts/setup/bootstrap.sh            # 全部
#   bash scripts/setup/bootstrap.sh cf         # Cloudflare Pages ＋ GitHub Variables だけ
#   bash scripts/setup/bootstrap.sh gcp        # GCP（Vertex AI・WIF・予算アラート）＋ GitHub Variables だけ
#   bash scripts/setup/bootstrap.sh labels     # GitHub ラベルだけ
#   bash scripts/setup/bootstrap.sh secret     # CLOUDFLARE_API_TOKEN を対話入力で登録（値は画面に出ない）
#
# 前提: gh（repo 権限でログイン済み）・gcloud（課金アカウントを使えるユーザーでログイン済み）・
#       pnpm exec wrangler login 済み
#
# 値は環境変数で上書きできる（未指定なら下の既定値）。秘密の値はこのファイルに書かない。
set -euo pipefail

REPO="${REPO:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}"
CF_PAGES_PROJECT="${CF_PAGES_PROJECT:-sangoku-gekokujo}"
# GCP プロジェクト ID は世界で一意。既に .setup.env があればそれを使う
STATE_FILE="${STATE_FILE:-.setup.env}"
[ -f "$STATE_FILE" ] && source "$STATE_FILE"
GCP_PROJECT_ID="${GCP_PROJECT_ID:-sangoku-gekokujo-$(openssl rand -hex 3)}"
GCP_REGION="${GCP_REGION:-global}"
BUDGET_JPY="${BUDGET_JPY:-3000}"
ASK_GEMINI_MODEL="${ASK_GEMINI_MODEL:-gemini-3.8-flash}"
# 既存のプロジェクトを共有するときも、リポジトリごとにプロバイダとサービスアカウントを分ける
POOL="${POOL:-github}"
PROVIDER="${PROVIDER:-github-sangoku-gekokujo}"
SA_NAME="${SA_NAME:-sangoku-gekokujo-agent}"

save_state() {
  printf 'GCP_PROJECT_ID=%s\n' "$GCP_PROJECT_ID" >"$STATE_FILE"
}

say() { printf '\n\033[1;33m== %s\033[0m\n' "$*"; }

setup_labels() {
  say "GitHub ラベル"
  gh label create ai-ask --repo "$REPO" --color 5319e7 --description "AI が質問に答える（読み取り専用）" --force
  gh label create ai-dev --repo "$REPO" --color 0e8a16 --description "AI が実装して PR を作る" --force
}

setup_cf() {
  say "Cloudflare Pages: $CF_PAGES_PROJECT"
  if pnpm exec wrangler pages project list 2>/dev/null | grep -q "│ $CF_PAGES_PROJECT "; then
    echo "既にある"
  else
    pnpm exec wrangler pages project create "$CF_PAGES_PROJECT" --production-branch main --force
  fi
  local account
  account="${CLOUDFLARE_ACCOUNT_ID:-$(pnpm exec wrangler whoami 2>/dev/null | grep -Eo '[0-9a-f]{32}' | head -1)}"
  [ -n "$account" ] || { echo "Cloudflare のアカウント ID が取れない。CLOUDFLARE_ACCOUNT_ID=... を付けて再実行"; exit 1; }
  say "GitHub Variables（Cloudflare）"
  gh variable set CLOUDFLARE_ACCOUNT_ID --repo "$REPO" --body "$account"
  gh variable set CF_PAGES_PROJECT --repo "$REPO" --body "$CF_PAGES_PROJECT"
  gh variable set VITE_SITE_URL --repo "$REPO" --body "https://$CF_PAGES_PROJECT.pages.dev"
}

setup_secret() {
  say "Secret CLOUDFLARE_API_TOKEN"
  cat <<'EOF'
Cloudflare ダッシュボード → My Profile → API Tokens → Create Token → Custom token
  権限: Account → Cloudflare Pages → Edit だけ ／ Account Resources: 自分のアカウントだけ
作ったトークンを貼り付けて Enter（画面には表示されない）
EOF
  gh secret set CLOUDFLARE_API_TOKEN --repo "$REPO"
}

setup_gcp() {
  say "GCP プロジェクト: $GCP_PROJECT_ID"
  if ! gcloud projects describe "$GCP_PROJECT_ID" >/dev/null 2>&1; then
    gcloud projects create "$GCP_PROJECT_ID" --name="sangoku-gekokujo"
  fi
  save_state
  local billing
  billing="${GCP_BILLING_ACCOUNT:-$(gcloud billing accounts list --filter=open=true --format='value(name)' | head -1)}"
  billing="${billing#billingAccounts/}"
  if [ "$(gcloud billing projects describe "$GCP_PROJECT_ID" --format='value(billingEnabled)')" != "True" ]; then
    if ! gcloud billing projects link "$GCP_PROJECT_ID" --billing-account="$billing" >/dev/null; then
      cat <<EOF

課金アカウントに紐付けられるプロジェクト数の上限に達しています。どちらかを行ってから再実行してください:
  A) 上限緩和を申請する: https://support.google.com/code/contact/billing_quota_increase
  B) 使っていないプロジェクトの課金を外す:
       gcloud billing projects list --billing-account=$billing
       gcloud billing projects unlink <使っていないプロジェクトID>
再実行: bash scripts/setup/bootstrap.sh gcp   （プロジェクト ID は $STATE_FILE に保存済み）
EOF
      exit 1
    fi
  fi

  say "API を有効化"
  gcloud services enable aiplatform.googleapis.com iam.googleapis.com iamcredentials.googleapis.com \
    sts.googleapis.com cloudresourcemanager.googleapis.com billingbudgets.googleapis.com --project "$GCP_PROJECT_ID"

  say "サービスアカウント（Vertex AI 呼び出しだけ）"
  local sa="$SA_NAME@$GCP_PROJECT_ID.iam.gserviceaccount.com"
  gcloud iam service-accounts describe "$sa" --project "$GCP_PROJECT_ID" >/dev/null 2>&1 ||
    gcloud iam service-accounts create "$SA_NAME" --project "$GCP_PROJECT_ID" --display-name="GitHub Actions (Vertex AI)"
  gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" --member="serviceAccount:$sa" \
    --role=roles/aiplatform.user --condition=None >/dev/null

  say "Workload Identity Federation（鍵を発行しない。このリポジトリからだけ使える）"
  local num
  num="$(gcloud projects describe "$GCP_PROJECT_ID" --format='value(projectNumber)')"
  gcloud iam workload-identity-pools describe "$POOL" --project "$GCP_PROJECT_ID" --location=global >/dev/null 2>&1 ||
    gcloud iam workload-identity-pools create "$POOL" --project "$GCP_PROJECT_ID" --location=global --display-name="GitHub"
  gcloud iam workload-identity-pools providers describe "$PROVIDER" --project "$GCP_PROJECT_ID" --location=global \
    --workload-identity-pool="$POOL" >/dev/null 2>&1 ||
    gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" --project "$GCP_PROJECT_ID" --location=global \
      --workload-identity-pool="$POOL" --display-name="GitHub OIDC" \
      --issuer-uri="https://token.actions.githubusercontent.com" \
      --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
      --attribute-condition="assertion.repository=='$REPO'"
  gcloud iam service-accounts add-iam-policy-binding "$sa" --project "$GCP_PROJECT_ID" \
    --role=roles/iam.workloadIdentityUser \
    --member="principalSet://iam.googleapis.com/projects/$num/locations/global/workloadIdentityPools/$POOL/attribute.repository/$REPO" >/dev/null

  say "予算アラート（月 ${BUDGET_JPY} 円。50/90/100% で課金アカウントの管理者にメール）"
  if gcloud billing budgets list --billing-account="$billing" --format='value(budgetFilter.projects)' 2>/dev/null | grep -q "projects/$num"; then
    echo "このプロジェクトにはすでに予算アラートがある（共有プロジェクト）。新しくは作らない"
  elif ! gcloud billing budgets list --billing-account="$billing" --format='value(displayName)' 2>/dev/null | grep -qx "sangoku-gekokujo"; then
    gcloud billing budgets create --billing-account="$billing" --display-name="sangoku-gekokujo" \
      --budget-amount="${BUDGET_JPY}JPY" --filter-projects="projects/$GCP_PROJECT_ID" \
      --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0
  else
    echo "既にある"
  fi

  say "GitHub Variables（GCP）"
  gh variable set GCP_PROJECT_ID --repo "$REPO" --body "$GCP_PROJECT_ID"
  gh variable set GCP_SERVICE_ACCOUNT --repo "$REPO" --body "$sa"
  gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --repo "$REPO" \
    --body "projects/$num/locations/global/workloadIdentityPools/$POOL/providers/$PROVIDER"
  gh variable set ASK_GEMINI_MODEL --repo "$REPO" --body "$ASK_GEMINI_MODEL"
  echo "ローカルの画像生成: GOOGLE_CLOUD_PROJECT=$GCP_PROJECT_ID pnpm art"
}

case "${1:-all}" in
  cf) setup_cf ;;
  gcp) setup_gcp ;;
  labels) setup_labels ;;
  secret) setup_secret ;;
  all) setup_labels; setup_cf; setup_gcp
       gh secret list --repo "$REPO" | grep -q CLOUDFLARE_API_TOKEN || echo -e "\n残り: bash scripts/setup/bootstrap.sh secret" ;;
  *) echo "usage: $0 [all|cf|gcp|labels|secret]"; exit 1 ;;
esac
say "完了"
