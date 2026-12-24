import { useEffect, useMemo, useState } from 'react';
import { Modal } from './components/ui';
import { judgeEnding, titleFor } from './data/endings';
import type { GameState, OriginId } from './types';
import { newGame } from './utils/engine';
import { mulberry32, type Rng } from './utils/rng';
import { breakdown } from './utils/score';
import { se } from './utils/sound';
import {
  KEYS,
  addToSet,
  incrementPlays,
  loadDailyBest,
  loadHall,
  loadNumber,
  loadValue,
  saveDailyBest,
  saveRecord,
  saveValue,
  seedFromString,
  todayJST,
} from './utils/storage';
import { track } from './utils/track';
import { Game } from './screens/Game';
import { About } from './screens/About';
import { HelpBody } from './screens/Help';
import { OriginSelect } from './screens/OriginSelect';
import { Result, type ResultInfo } from './screens/Result';
import { Title } from './screens/Title';
import { Zukan } from './screens/Zukan';

type Screen = 'title' | 'origin' | 'game' | 'result' | 'zukan' | 'about';

/** about ページは /about で直接開ける（Cloudflare Pages は未知のパスに index.html を返す） */
const isAboutPath = () => {
  try {
    return location.pathname.replace(/\/+$/, '') === '/about';
  } catch {
    return false;
  }
};
const ORIGIN_IDS: OriginId[] = ['yellow', 'governor', 'warrior'];

/** URL の挑戦状（?seed=123&o=yellow） */
function readChallenge(): { seed: number; origin: OriginId } | null {
  try {
    const p = new URLSearchParams(location.search);
    const seed = Number(p.get('seed'));
    const o = p.get('o') as OriginId | null;
    if (Number.isInteger(seed) && seed > 0 && o && ORIGIN_IDS.includes(o)) return { seed: seed >>> 0, origin: o };
  } catch {
    /* 何もしない */
  }
  return null;
}

function randomSeed(): number {
  try {
    return crypto.getRandomValues(new Uint32Array(1))[0] || 1;
  } catch {
    return Math.floor(Math.random() * 2 ** 31) + 1;
  }
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(() => (isAboutPath() ? 'about' : 'title'));
  const [muted, setMuted] = useState(se.muted);
  const [auto, setAuto] = useState(() => loadValue<boolean>(KEYS.auto, false));
  const [fast, setFast] = useState(() => loadValue<boolean>(KEYS.speed, false));
  const [run, setRun] = useState<{ state: GameState; rng: Rng; key: number; daily?: string } | null>(null);
  const [mode, setMode] = useState<{ daily?: string; challenge?: { seed: number; origin: OriginId } }>({});
  const [result, setResult] = useState<ResultInfo | null>(null);
  // 初回は遊び方を出す
  const [help, setHelp] = useState(() => !loadValue<boolean>(KEYS.tutorial, false));
  const [challenge, setChallenge] = useState(readChallenge);
  const today = todayJST();

  useEffect(() => se.subscribe(setMuted), []);
  // ブラウザの戻る／進むで about とタイトルを行き来する
  useEffect(() => {
    const onPop = () => setScreen((cur) => (isAboutPath() ? 'about' : cur === 'about' ? 'title' : cur));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    document.title = screen === 'about' ? '三国志をもっと楽しむ｜乱世下剋上スロット' : '三国志・乱世下剋上スロット 〜無名から皇帝への十年〜';
    if (screen === 'about') window.scrollTo(0, 0);
  }, [screen]);
  const openAbout = () => {
    track('about_open');
    if (!isAboutPath()) history.pushState(null, '', '/about');
    setScreen('about');
  };
  const leaveAbout = (next: Screen) => {
    if (isAboutPath()) history.pushState(null, '', '/' + location.search);
    setScreen(next);
  };
  useEffect(() => {
    if (challenge) track('challenge_start');
  }, [challenge]);
  useEffect(() => {
    saveValue(KEYS.tutorial, true);
  }, []);

  const stats = useMemo(() => {
    const hall = loadHall();
    return { best: hall[0]?.score ?? 0, plays: loadNumber(KEYS.plays, 0), dailyBest: loadDailyBest(today) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, today]);

  function begin(origin: OriginId) {
    const seed = mode.challenge?.seed ?? (mode.daily ? seedFromString(`daily-${mode.daily}`) : randomSeed());
    const state = newGame(origin, seed);
    setRun({ state, rng: mulberry32(seed), key: Date.now(), daily: mode.daily });
    incrementPlays();
    track('play_start', { origin, daily: mode.daily ? 1 : 0 });
    setScreen('game');
  }

  function finish(s: GameState) {
    const bd = breakdown(s);
    const ending = judgeEnding(s, bd);
    const newEnding = addToSet(KEYS.endings, [ending.id]).length > 0;
    const newGenerals = addToSet(KEYS.generals, s.met).length;
    addToSet(
      KEYS.synergies,
      bd.synergies.filter((x) => !x.id.startsWith('faction-')).map((x) => x.id),
    );
    const prevBest = loadHall()[0]?.score ?? 0;
    const hallRank = saveRecord({
      id: `${Date.now()}-${s.seed}`,
      date: new Date().toLocaleDateString('ja-JP'),
      score: bd.total,
      ending: ending.id,
      origin: s.origin,
      rank: s.rank,
      retainers: s.retainers.map((r) => r.id),
      daily: run?.daily,
    });
    const dailyBest = run?.daily ? saveDailyBest(run.daily, bd.total) : false;
    setResult({ s, bd, ending, title: titleFor(bd.total), hallRank, best: Math.max(prevBest, bd.total), newEnding, newGenerals, daily: run?.daily, dailyBest });
    // 結果画面では必ず止まる（AUTO はここで切れないが、次の出陣はボタンを押すまで始まらない）
    setScreen('result');
  }

  const challengeUrl = result ? `${location.origin}/?seed=${result.s.seed}&o=${result.s.origin}` : '';

  return (
    <div className="bg-board min-h-[100dvh]">
      {screen === 'title' && (
        <Title
          muted={muted}
          best={stats.best}
          plays={stats.plays}
          dailyBest={stats.dailyBest}
          challenge={challenge}
          onStart={() => {
            setMode(challenge ? { challenge } : {});
            setScreen('origin');
          }}
          onDaily={() => {
            track('daily_start');
            setMode({ daily: today });
            setScreen('origin');
          }}
          onZukan={() => setScreen('zukan')}
          onHelp={() => setHelp(true)}
          onAbout={openAbout}
        />
      )}
      {screen === 'origin' && <OriginSelect onPick={begin} onBack={() => setScreen('title')} fixed={mode.challenge?.origin} />}
      {screen === 'game' && run && (
        <Game key={run.key} initial={run.state} rng={run.rng} auto={auto} setAuto={setAuto} fast={fast} setFast={setFast} muted={muted} onFinish={finish} />
      )}
      {screen === 'result' && result && (
        <Result
          r={result}
          challengeUrl={challengeUrl}
          onRetry={() => {
            // 挑戦状は1回きり。もう一度は通常の出陣
            if (mode.challenge) {
              setChallenge(null);
              setMode({});
              history.replaceState(null, '', '/');
            }
            setScreen('origin');
          }}
          onHome={() => setScreen('title')}
          onZukan={() => setScreen('zukan')}
        />
      )}
      {screen === 'about' && (
        <About
          onBack={() => leaveAbout('title')}
          onStart={() => {
            setMode(challenge ? { challenge } : {});
            leaveAbout('origin');
          }}
        />
      )}
      {screen === 'zukan' && <Zukan onBack={() => setScreen(result ? 'result' : 'title')} />}

      <Modal open={help} onClose={() => setHelp(false)} title="遊び方">
        <HelpBody />
      </Modal>
    </div>
  );
}
