import { expect, setup, tap, test } from './helpers';

test.describe('画面遷移', () => {
  test('タイトル → 図鑑 → 戻る', async ({ page }) => {
    await setup(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('下剋上');
    await tap(page.getByTestId('zukan'));
    await expect(page.getByTestId('zukan-screen')).toBeVisible();
    await page.getByRole('tab', { name: /武将/ }).click();
    await page.getByRole('tab', { name: /戦績/ }).click();
    await expect(page.getByText('まだ記録がありません')).toBeVisible();
    await page.getByRole('button', { name: '戻る' }).click();
    await expect(page.getByTestId('start')).toBeVisible();
  });

  test('初回は遊び方が開く', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('dialog', { name: '遊び方' })).toBeVisible();
  });

  test('今日の乱世から出身選択へ', async ({ page }) => {
    await setup(page);
    await page.goto('/');
    await tap(page.getByTestId('daily'));
    await expect(page.getByTestId('origin-warrior')).toBeVisible();
  });

  test('挑戦状 URL は出身が固定される', async ({ page }) => {
    await setup(page);
    await page.goto('/?seed=42&o=warrior');
    await expect(page.getByText('挑戦状が届いています')).toBeVisible();
    await tap(page.getByTestId('start'));
    await expect(page.getByTestId('origin-warrior')).toBeVisible();
    await expect(page.getByTestId('origin-yellow')).toHaveCount(0);
  });
});

test.describe('about', () => {
  test('タイトルから about へ行き、/about で直接も開ける', async ({ page }) => {
    await setup(page);
    await page.goto('/');
    await tap(page.getByTestId('open-about'));
    await expect(page.getByTestId('about')).toBeVisible();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.getByTestId('promo-link').first()).toHaveAttribute('href', /^https:\/\/www\.amazon\.co\.jp\/s\?k=/);
    await page.goBack();
    await expect(page.getByTestId('start')).toBeVisible();
    await page.goto('/about');
    await expect(page.getByTestId('about')).toBeVisible();
    await tap(page.getByTestId('about-back'));
    await expect(page.getByTestId('start')).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });
});
