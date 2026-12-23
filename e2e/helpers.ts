import { test as base, expect, type Locator, type Page } from '@playwright/test';

/** 全 E2E テスト共通：未キャッチ例外と console.error を自動検出する */
export const test = base.extend<{ _errorGuard: void }>({
  _errorGuard: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
      });
      await use();
      expect(errors, `Unexpected browser errors:\n${errors.join('\n')}`).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** 初回の遊び方表示を済みにし、音を切る */
export async function setup(page: Page, extra: Record<string, string> = {}) {
  await page.addInitScript((kv) => {
    localStorage.setItem('rgks.tutorialDone', 'true');
    localStorage.setItem('rgks.mute', 'true');
    for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v);
  }, extra);
}

/** pulse アニメ中のボタンは stability 判定が終わらないので、可視・有効を確認して force クリック */
export async function tap(locator: Locator, timeout = 15_000) {
  await expect(locator).toBeVisible({ timeout });
  await expect(locator).toBeEnabled({ timeout });
  await locator.click({ force: true });
}

/** 出身を選んでゲーム開始 */
export async function startGame(page: Page, origin: 'yellow' | 'governor' | 'warrior' = 'governor', path = '/') {
  await page.goto(path);
  await tap(page.getByTestId('start'));
  await tap(page.getByTestId(`origin-${origin}`));
  await expect(page.getByTestId('lever')).toBeVisible();
}
