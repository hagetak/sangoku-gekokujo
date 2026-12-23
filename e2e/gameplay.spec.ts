import { expect, setup, startGame, tap, test } from './helpers';

test.describe('ゲームの流れ', () => {
  test.setTimeout(180_000);
  test('AUTO で10年を走り切り、結果画面で止まる', async ({ page }) => {
    await setup(page, { 'rgks.auto': 'true' });
    await startGame(page, 'yellow', '/?seed=12345&o=yellow');
    // AUTO はスロットも2択も自動。10年後に天下統一戦 → 結果画面まで進む
    await expect(page.getByTestId('march')).toBeVisible({ timeout: 90_000 });
    await expect(page.getByTestId('march-count')).toBeVisible();
    await expect(page.getByTestId('result')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('ending-reveal')).toBeVisible();
    await page.getByTestId('ending-reveal').click();
    await expect(page.getByTestId('result-card')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('result-card')).toContainText('覇業値');
    await expect(page.getByTestId('result-card')).toContainText('十年の年表');
    await expect(page.getByTestId('card-march')).toContainText(/州制覇|天下統一/);
    // 結果画面では自動で次へ進まない
    await page.waitForTimeout(2500);
    await expect(page.getByTestId('retry')).toBeVisible();
    await expect(page.getByTestId('lever')).toHaveCount(0);
  });

  test('手動：レバーで1年進み、2択が出たら選べる', async ({ page }) => {
    await setup(page, { 'rgks.speed': 'true' });
    await startGame(page, 'governor', '/?seed=777&o=governor');
    await expect(page.getByTestId('year')).toContainText('1');
    for (let i = 0; i < 10; i++) {
      if (await page.getByTestId('result').isVisible().catch(() => false)) break;
      const choice = page.getByTestId('choice');
      if (await choice.isVisible().catch(() => false)) {
        await tap(choice.locator('[data-testid^="opt-"]').first());
        await tap(page.getByTestId('choice-next'), 20_000);
        await expect(choice).toHaveCount(0);
        continue;
      }
      const offer = page.getByTestId('offer');
      if (await offer.isVisible().catch(() => false)) {
        // 名将登用：2人から選ぶ
        await tap(offer.locator('[data-testid^="offer-"]').first());
        await expect(offer).toHaveCount(0);
        continue;
      }
      const lever = page.getByTestId('lever');
      if (await lever.isEnabled().catch(() => false)) await lever.click({ force: true });
      // 演出中はレバーをもう一度タップすると早送り
      await page.waitForTimeout(150);
      await lever.click({ force: true }).catch(() => {});
      await page.waitForTimeout(250);
      // カットインはタップで閉じられる
      const alert = page.getByRole('alert');
      if (await alert.isVisible().catch(() => false)) await alert.click({ force: true }).catch(() => {});
      await expect(page.getByTestId('toast').or(page.getByTestId('choice')).or(offer).first()).toBeVisible({ timeout: 15_000 });
      if (await page.getByTestId('toast').isVisible().catch(() => false)) await expect(page.getByTestId('role-label')).toBeVisible();
    }
    await expect(page.getByTestId('toast').or(page.getByTestId('choice')).or(page.getByTestId('result')).first()).toBeVisible();
  });
});
