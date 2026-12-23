/**
 * 計測（集計のみ）。VITE_GA_ID が設定されていれば GA4 にイベントを送る。未設定なら何もしない。
 * 個人を追う情報（手札の詳細など）は送らない。
 */
type Gtag = (cmd: 'event', name: string, params?: Record<string, string | number>) => void;

export type TrackEvent = 'play_start' | 'play_complete' | 'share_image' | 'share_x' | 'auto_on' | 'daily_start' | 'challenge_start' | 'about_open' | 'promo_click' | 'choice';

export function track(name: TrackEvent, params?: Record<string, string | number>) {
  try {
    const g = (window as unknown as { gtag?: Gtag }).gtag;
    g?.('event', name, params);
  } catch {
    /* 計測の失敗でゲームを止めない */
  }
}
