/**
 * Issue の質問に、リポジトリのコード・ドキュメントを読んで答える（.github/workflows/ask-ai.yml から実行）。
 *
 * - Gemini（Vertex AI）に「ファイル一覧・検索・ファイルを読む・変更履歴」の道具を渡し、必要な所だけ読ませてから答えさせる
 *   （リポジトリ全体を毎回渡すより、ずっと安い）
 * - 読み取り専用。コードの変更・PR の作成はしない。読めるのは git で管理しているファイルだけ（.env などは除く）
 * - Issue 本文とコメントを会話として渡すので、何往復でも続けられる
 *
 * 出力: .tmp-ask/comment.md（ワークフローが Issue にコメントする）
 *
 *   ASK_TITLE='質問' ASK_BODY='玉璽の出やすさはどこで決まる？' GCP_PROJECT_ID=... pnpm exec tsx scripts/ask/answer.ts
 */
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Content, FunctionCallingConfigMode, FunctionDeclaration, GoogleGenAI, Part, ThinkingLevel, Type } from '@google/genai';
import { AskComment, formatAnswer, isReadablePath, linkifyPaths, normalizeRepoPath, toConversation } from '../lib/ask';
import { callTimeoutMs, remainingMs, setRunBudget, withRetry } from '../lib/retry';

const execFileAsync = promisify(execFile);
const env = (k: string, d = '') => process.env[k] || d;

const PROJECT_ID = env('GCP_PROJECT_ID');
const LOCATION = env('GEMINI_LOCATION', 'global');
const MODEL = env('ASK_MODEL', 'gemini-3.8-flash');
const TITLE = env('ASK_TITLE');
const BODY = env('ASK_BODY');
const COMMENTS_FILE = env('ASK_COMMENTS_FILE');
const REPO_URL = env('REPO_URL');
const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, '.tmp-ask');
/** 道具を使う回数の上限（費用と時間の上限）。超えたら、それまでに読んだ内容で答えさせる */
const MAX_STEPS = Number.parseInt(env('ASK_MAX_STEPS', '16'), 10) || 16;
/** この実行の時間の予算（分）。残りが少なくなったら、それまでに読んだ内容で答える */
const BUDGET_MIN = Number.parseInt(env('RUN_BUDGET_MIN', '6'), 10) || 6;
const MAX_READ_LINES = 400;
const MAX_TOOL_OUTPUT = 40_000;

async function git(args: string[]): Promise<string> {
  try {
    const { stdout } = await execFileAsync('git', args, { cwd: ROOT, maxBuffer: 32 * 1024 * 1024 });
    return stdout;
  } catch (e) {
    // git grep は見つからないと終了コード 1
    const err = e as { code?: number; stdout?: string };
    if (err.code === 1) return err.stdout ?? '';
    throw e;
  }
}

const clip = (s: string) => (s.length > MAX_TOOL_OUTPUT ? `${s.slice(0, MAX_TOOL_OUTPUT)}\n…（長いため省略。範囲を絞ってください）` : s);

// ---------------------------------------------------------------------------
// 道具（すべて読み取り専用）

const tools: FunctionDeclaration[] = [
  {
    name: 'list_files',
    description: 'リポジトリのファイル一覧（git で管理しているもの）。prefix でディレクトリを絞れる',
    parameters: { type: Type.OBJECT, properties: { prefix: { type: Type.STRING, description: '例: "scripts/" "lib/"。空なら全体' } } },
  },
  {
    name: 'search',
    description: 'ファイルの中身を検索する（git grep。正規表現）。一致した行を「パス:行番号:内容」で返す',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pattern: { type: Type.STRING, description: '検索する文字列（正規表現）' },
        path: { type: Type.STRING, description: '絞り込むディレクトリ・ファイル（任意）' },
        ignoreCase: { type: Type.BOOLEAN },
      },
      required: ['pattern'],
    },
  },
  {
    name: 'read_file',
    description: `ファイルを行番号付きで読む（1回 ${MAX_READ_LINES} 行まで）`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING },
        startLine: { type: Type.INTEGER, description: '1 から' },
        endLine: { type: Type.INTEGER },
      },
      required: ['path'],
    },
  },
  {
    name: 'git_log',
    description: '変更履歴（新しい順）。path を指定すると、そのファイル・ディレクトリの履歴',
    parameters: {
      type: Type.OBJECT,
      properties: { path: { type: Type.STRING }, limit: { type: Type.INTEGER, description: '件数（既定 15、最大 50）' } },
    },
  },
];

async function runTool(name: string, args: Record<string, unknown>, tracked: Set<string>, read: Set<string>): Promise<string> {
  if (name === 'list_files') {
    const prefix = String(args.prefix ?? '').replace(/^\.?\//, '');
    const list = [...tracked].filter((p) => p.startsWith(prefix) && isReadablePath(p, tracked));
    return clip(list.slice(0, 600).join('\n') + (list.length > 600 ? `\n…ほか ${list.length - 600} 件（prefix で絞ってください）` : '') || '（なし）');
  }
  if (name === 'search') {
    const scope = args.path ? normalizeRepoPath(String(args.path)) : undefined;
    if (args.path && !scope) return 'その場所は検索できません';
    const out = await git(['grep', '-n', '-I', '-E', ...(args.ignoreCase ? ['-i'] : []), '-e', String(args.pattern ?? ''), '--', ...(scope ? [scope] : []), ':!pnpm-lock.yaml', ':!*.env*']);
    const lines = out.split('\n').filter(Boolean).map((l) => (l.length > 300 ? `${l.slice(0, 300)}…` : l));
    return clip(lines.slice(0, 200).join('\n') + (lines.length > 200 ? `\n…ほか ${lines.length - 200} 行（パターンか path で絞ってください）` : '') || '（見つかりません）');
  }
  if (name === 'read_file') {
    const p = normalizeRepoPath(String(args.path ?? ''));
    if (!p || !isReadablePath(p, tracked)) return 'そのファイルは読めません（存在しない、または読み取り対象外）';
    const all = (await fs.readFile(path.join(ROOT, p), 'utf8')).split('\n');
    const start = Math.max(1, Number(args.startLine ?? 1));
    const end = Math.min(all.length, Number(args.endLine ?? start + MAX_READ_LINES - 1), start + MAX_READ_LINES - 1);
    read.add(p);
    const body = all.slice(start - 1, end).map((l, i) => `${start + i}: ${l}`).join('\n');
    return clip(`${p}（${all.length} 行中 ${start}〜${end} 行目）\n${body}`);
  }
  if (name === 'git_log') {
    const p = args.path ? normalizeRepoPath(String(args.path)) : undefined;
    const limit = Math.min(50, Math.max(1, Number(args.limit ?? 15)));
    return clip((await git(['log', '--date=short', '--pretty=format:%h %ad %s', '-n', String(limit), '--', ...(p ? [p] : [])])) || '（履歴なし）');
  }
  return `不明な道具: ${name}`;
}

// ---------------------------------------------------------------------------

const SYSTEM = `
あなたは、このリポジトリ（スマホ向けブラウザゲーム『三国志・乱世下剋上スロット 〜無名から皇帝への十年〜』のソース）の案内役です。
GitHub の Issue で、仕様・コード・運用についての質問に答えます。質問者はこのリポジトリの管理者です。

# ルール
- 質問に答えるだけ。コードの変更・PR の作成はしない（できない）。変更したいと言われたら、どこをどう変えればよいかを説明するにとどめる
  （小さな変更なら「ai-dev ラベルの Issue にできる」、ワークフローや大きな変更なら「IDE で行う」と案内してよい）
- 答える前に、必ず道具で実際のコード・ドキュメントを確かめる。推測で答えない。確かめられなかったことは「確認できませんでした」と書く
- 全体像は README.md と docs/ にある。まずそこを読む（仕様・バランスの質問なら docs/01_current_design.md を先に読み、コードは確かめたい所だけ読む）
- ゲームの計算は src/utils/（engine・state・score・final・ai）、武将・スロットの出来事・2択・エンディングのデータは src/data/、画面は src/screens/ にある
- 確率や倍率の質問には、定数の値と、それが使われている計算の両方を示す
- 会話の流れを汲む。「教えて」「続けて」「それは？」のような短いコメントは、それまでの質問・回答の続きとして答える。同じ質問が繰り返されたら、前の回答で足りなかった所を補う
- 根拠になるファイルは、バッククォートで \`パス:行\` または \`パス:開始-終了\` の形で書く（自動で GitHub のリンクになる）
- 日本語で、簡潔に。結論 → 根拠 → 補足 の順。コードは必要な部分だけ短く引用する
- API キーなどの秘密情報や個人情報は書かない
`;

/**
 * 道具を使わずに、これまでに読んだ内容で答えさせる（空なら1回だけやり直す）。
 * 指示は最後の user の発言（道具の結果）に足す（user が2回続かないように）。道具の宣言は履歴の関数呼び出しと合わせるため残し、呼び出しは禁止する
 */
async function finalAnswer(ai: GoogleGenAI, history: Content[], count: (input: number, output: number) => void): Promise<string> {
  const nudge: Part = {
    text: '（システム）調べる時間・回数の上限に達しました。これ以上ファイルは読めません。ここまでに読んだ内容で、会話の最初からの質問に答えてください。確かめきれなかった点は「未確認」と書いてください。',
  };
  const last = history[history.length - 1];
  const contents: Content[] =
    last?.role === 'user' ? [...history.slice(0, -1), { role: 'user', parts: [...(last.parts ?? []), nudge] }] : [...history, { role: 'user', parts: [nudge] }];
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await withRetry('Gemini（まとめの回答）', () => ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        abortSignal: AbortSignal.timeout(callTimeoutMs(90_000)),
        systemInstruction: SYSTEM,
        temperature: 0.2,
        tools: [{ functionDeclarations: tools }],
        toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } },
      },
    }));
    count(res.usageMetadata?.promptTokenCount ?? 0, (res.usageMetadata?.candidatesTokenCount ?? 0) + (res.usageMetadata?.thoughtsTokenCount ?? 0));
    const text = res.text?.trim();
    if (text) return text;
    console.warn(`  まとめの回答が空でした（${res.candidates?.[0]?.finishReason ?? '理由不明'}）`);
  }
  return '';
}

async function main() {
  setRunBudget(BUDGET_MIN);
  if (!PROJECT_ID) throw new Error('GCP_PROJECT_ID が未設定です');
  await fs.mkdir(OUT_DIR, { recursive: true });
  const comments: AskComment[] = COMMENTS_FILE && existsSync(COMMENTS_FILE) ? JSON.parse(await fs.readFile(COMMENTS_FILE, 'utf8')) : [];
  const turns = toConversation(TITLE, BODY, comments);
  if (turns.length === 0) {
    console.log('答える質問がありません（最後のコメントがボットの回答）');
    return;
  }
  const tracked = new Set((await git(['ls-files'])).split('\n').filter(Boolean));
  const sha = (await git(['rev-parse', 'HEAD'])).trim();
  const read = new Set<string>();

  const ai = new GoogleGenAI({ vertexai: true, project: PROJECT_ID, location: LOCATION });
  const history: Content[] = turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] }));
  let inputTokens = 0;
  let outputTokens = 0;
  let answer = '';

  for (let step = 0; ; step++) {
    const lastStep = step >= MAX_STEPS || remainingMs() < 90_000;
    if (lastStep) {
      // 道具の上限・時間の予算に達した。道具を外し、読んだ内容で答えるよう明示する
      // （道具を付けたまま「使わないで」と指示すると、空の応答が返ることがあるため）
      answer = await finalAnswer(ai, history, (i, o) => ((inputTokens += i), (outputTokens += o)));
      break;
    }
    const res = await withRetry('Gemini（回答）', () => ai.models.generateContent({
      model: MODEL,
      contents: history,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        abortSignal: AbortSignal.timeout(callTimeoutMs(90_000)),
        systemInstruction: SYSTEM,
        temperature: 0.2,
        tools: [{ functionDeclarations: tools }],
        toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.AUTO } },
      },
    }));
    inputTokens += res.usageMetadata?.promptTokenCount ?? 0;
    outputTokens += (res.usageMetadata?.candidatesTokenCount ?? 0) + (res.usageMetadata?.thoughtsTokenCount ?? 0);
    const calls = res.functionCalls ?? [];
    if (calls.length === 0) {
      answer = res.text?.trim() ?? '';
      // 道具も答えもない応答なら、読んだ内容で答え直させる
      if (!answer) answer = await finalAnswer(ai, history, (i, o) => ((inputTokens += i), (outputTokens += o)));
      break;
    }
    // モデルの発言（思考の署名を含む）をそのまま履歴に戻し、道具の結果を返す
    const content = res.candidates?.[0]?.content;
    if (content) history.push(content);
    const responses: Part[] = [];
    for (const c of calls) {
      const output = await runTool(c.name ?? '', (c.args ?? {}) as Record<string, unknown>, tracked, read).catch((e: Error) => `エラー: ${e.message}`);
      console.log(`  ${c.name}(${JSON.stringify(c.args ?? {}).slice(0, 120)}) → ${output.length} 文字`);
      responses.push({ functionResponse: { id: c.id, name: c.name, response: { output } } });
    }
    history.push({ role: 'user', parts: responses });
  }

  if (!answer) answer = '回答を作れませんでした。質問を具体的にして、もう一度コメントしてください。';
  const linked = linkifyPaths(answer, tracked, REPO_URL, sha);
  const comment = formatAnswer(linked.text, { model: MODEL, inputTokens, outputTokens, read: [...new Set([...read, ...linked.refs])], sha });
  await fs.writeFile(path.join(OUT_DIR, 'comment.md'), comment);
  console.log(`完了: 入力 ${inputTokens} / 出力 ${outputTokens} トークン、読んだファイル ${read.size} 件`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
