import { KEYS, loadValue, saveValue } from './storage';

type Wave = OscillatorType;

/** Web Audio API だけで鳴らすシンセSE */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = loadValue<boolean>(KEYS.mute, false);
  private listeners = new Set<(m: boolean) => void>();

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.32;
        this.master.connect(this.ctx.destination);
      }
      // iOS は suspended のほか、着信・バックグラウンド復帰後に interrupted になる
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
      return this.ctx;
    } catch {
      return null;
    }
  }

  /**
   * タップのたびに呼ぶ（main.tsx で全体に登録）。iOS Safari は「ユーザー操作の中で」
   * resume＋再生しないと音が出ないので、無音を1サンプル鳴らして確実に解錠する。
   */
  unlock() {
    const ctx = this.ensure();
    if (!ctx || ctx.state === 'running') return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050);
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      /* 何もしない */
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    saveValue(KEYS.mute, m);
    this.listeners.forEach((fn) => fn(m));
    if (!m) this.ensure();
  }

  subscribe(fn: (m: boolean) => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private tone(freq: number, dur: number, type: Wave = 'square', vol = 0.3, when = 0, slideTo?: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private noise(dur: number, vol = 0.3, when = 0, filterFreq = 1200, type: BiquadFilterType = 'lowpass') {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  click() {
    this.tone(660, 0.05, 'triangle', 0.15);
  }

  tick() {
    this.tone(900 + Math.random() * 300, 0.03, 'square', 0.06);
  }

  /** 回転中のチキチキ音。戻り値で停止 */
  startSpin(interval = 70): () => void {
    if (this.muted) return () => {};
    const id = window.setInterval(() => this.tick(), interval);
    return () => window.clearInterval(id);
  }

  stop() {
    this.tone(140, 0.18, 'triangle', 0.5, 0, 70);
    this.noise(0.08, 0.25, 0, 2000);
  }

  reach() {
    this.tone(220, 0.6, 'sawtooth', 0.18, 0, 1320);
    this.tone(330, 0.6, 'square', 0.08, 0.05, 1760);
    this.noise(0.4, 0.12, 0, 3000, 'highpass');
  }

  coin() {
    this.tone(1320, 0.06, 'square', 0.15);
    this.tone(1760, 0.22, 'square', 0.15, 0.06);
  }

  drum() {
    this.tone(90, 0.18, 'sine', 0.6, 0, 45);
    this.noise(0.06, 0.2, 0, 800);
  }

  hit() {
    this.noise(0.35, 0.55, 0, 900);
    this.tone(70, 0.4, 'sine', 0.8, 0, 30);
    this.tone(180, 0.12, 'sawtooth', 0.25, 0, 60);
  }

  defeat() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.3, i * 0.22));
  }

  promote() {
    for (let i = 0; i < 8; i++) this.tone(i % 2 ? 1320 : 880, 0.08, 'square', 0.18, i * 0.09);
    this.tone(220, 0.8, 'sawtooth', 0.15, 0, 1760);
  }

  fanfare(big = false) {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      this.tone(f, 0.14, 'square', 0.2, i * 0.09);
      this.tone(f / 2, 0.14, 'sawtooth', 0.1, i * 0.09);
    });
    const t = notes.length * 0.09;
    [523, 659, 784, 1047].forEach((f) => this.tone(f, big ? 1.4 : 0.7, 'sawtooth', 0.09, t));
    this.tone(1568, big ? 1.4 : 0.7, 'square', 0.08, t);
    if (big) {
      [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.12, 'square', 0.12, t + 0.5 + i * 0.07));
      this.noise(1.2, 0.15, t, 6000, 'highpass');
    }
  }

  jackpot() {
    this.fanfare(true);
    for (let i = 0; i < 16; i++) this.tone(1760 + (i % 4) * 220, 0.06, 'square', 0.08, 1.2 + i * 0.06);
  }

  /** カットイン突入：風切り音＋衝撃 */
  whoosh() {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.35);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(400, t);
    f.frequency.exponentialRampToValueAtTime(6000, t + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    this.tone(60, 0.35, 'sine', 0.8, 0.28, 35);
    this.noise(0.15, 0.35, 0.28, 2500);
  }

  /** ステップアップ予告（段階が上がるほど高い音） */
  step(n: number) {
    const base = [0, 392, 523, 659, 784, 1047][Math.min(n, 5)];
    this.tone(base, 0.12, 'square', 0.18);
    this.tone(base * 1.5, 0.2, 'triangle', 0.12, 0.06);
    if (n >= 4) this.noise(0.2, 0.15, 0, 5000, 'highpass');
  }

  /** キュイン（期待度アップ） */
  kyuin() {
    this.tone(800, 0.5, 'sawtooth', 0.12, 0, 3200);
    this.tone(1200, 0.5, 'square', 0.06, 0.04, 4000);
  }

  /** カード配布：紙がこすれるシュッ */
  deal(i = 0) {
    this.noise(0.06, 0.22, i * 0.07, 4000, 'highpass');
    this.tone(1400 - i * 60, 0.04, 'triangle', 0.06, i * 0.07);
  }

  /** 札を選ぶ */
  select(on: boolean) {
    this.tone(on ? 880 : 520, 0.06, 'triangle', 0.14);
  }

  /** 手札交換 */
  swap() {
    this.noise(0.12, 0.25, 0, 2500, 'bandpass');
    this.tone(300, 0.12, 'triangle', 0.12, 0, 600);
  }

  /** 連鎖計算の「カキン！」。step が進むほど音程が上がる */
  chain(step: number, big = false) {
    const f = 523 * Math.pow(2, Math.min(step, 24) / 12);
    this.tone(f, 0.09, 'square', 0.14);
    this.tone(f * 2, 0.16, 'triangle', 0.1, 0.03);
    this.tone(f * 3, 0.05, 'sine', 0.05, 0.02);
    if (big) this.noise(0.12, 0.12, 0, 7000, 'highpass');
  }

  /** 倍率が乗る「ドンッ」 */
  multHit(step: number) {
    const f = 196 * Math.pow(2, Math.min(step, 24) / 12);
    this.tone(f, 0.22, 'sawtooth', 0.2, 0, f * 1.5);
    this.tone(60, 0.25, 'sine', 0.6, 0, 35);
    this.chain(step + 7, true);
  }

  /** 一騎打ちの斬撃 */
  slash() {
    this.noise(0.18, 0.5, 0, 5000, 'highpass');
    this.tone(2400, 0.12, 'sawtooth', 0.12, 0, 600);
    this.tone(90, 0.3, 'sine', 0.7, 0.05, 40);
  }

  /** 剣戟の打ち合い */
  clash(i = 0) {
    this.tone(2600 + i * 200, 0.08, 'square', 0.1, 0);
    this.tone(3800, 0.12, 'triangle', 0.08, 0.01);
    this.noise(0.05, 0.3, 0, 6000, 'highpass');
  }

  /** 関門突破 */
  breakGate(i: number) {
    this.hit();
    const base = 392 * Math.pow(2, Math.min(i, 10) / 6);
    [0, 4, 7].forEach((n, k) => this.tone(base * Math.pow(2, n / 12), 0.12, 'square', 0.14, 0.12 + k * 0.06));
  }

  /** 謀反警告のサイレン（上下する警報音） */
  siren() {
    for (let i = 0; i < 3; i++) {
      this.tone(620, 0.32, 'sawtooth', 0.14, i * 0.64, 980);
      this.tone(980, 0.32, 'sawtooth', 0.14, i * 0.64 + 0.32, 620);
    }
    this.tone(55, 1.8, 'sine', 0.4, 0, 45);
  }

  /** 銅鑼（激アツ予告・時代の幕開け） */
  gong() {
    this.tone(110, 1.6, 'sine', 0.55, 0, 98);
    this.tone(220, 1.2, 'triangle', 0.18, 0, 196);
    this.tone(331, 0.9, 'sine', 0.12, 0.01, 300);
    this.noise(0.9, 0.2, 0, 1800, 'bandpass');
  }

  /** 覚醒：魔王（低い不協和音のうねり）／聖王（明るい鐘の和音） */
  awaken(kind: 'demon' | 'holy') {
    if (kind === 'demon') {
      [55, 58, 82, 87].forEach((f, i) => this.tone(f, 1.8, 'sawtooth', 0.16, i * 0.05, f * 0.8));
      this.noise(1.4, 0.25, 0.1, 400);
      this.tone(40, 1.6, 'sine', 0.7, 0, 30);
      [440, 466, 415].forEach((f, i) => this.tone(f, 0.25, 'square', 0.08, 0.6 + i * 0.22));
    } else {
      [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 1.4, 'sine', 0.14, i * 0.08));
      [2093, 2637, 3136].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.06, 0.6 + i * 0.1));
      this.noise(1.0, 0.08, 0.2, 7000, 'highpass');
    }
  }

  /** 判定ルーレットの針 */
  needle(i: number) {
    this.tone(1200 + (i % 3) * 120, 0.03, 'square', 0.08);
  }

  /** 判定の結果 */
  verdict(ok: boolean) {
    if (ok) {
      this.hit();
      this.fanfare(false);
    } else {
      this.tone(110, 0.8, 'sawtooth', 0.25, 0, 55);
      this.defeat();
    }
  }
}

export const se = new SoundEngine();
