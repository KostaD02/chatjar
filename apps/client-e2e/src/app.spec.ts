import { expect, test } from '@playwright/test';

test.use({ locale: 'en-US' });

test('remembers the chosen language', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Language').selectOption('ka');

  await expect(page.locator('html')).toHaveAttribute('lang', 'ka');

  await page.reload();

  await expect(page.getByLabel('ენა')).toHaveValue('ka');
});

test('remembers the chosen theme', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.reload();

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(
    page.getByRole('button', { name: 'Switch to dark theme' }),
  ).toBeVisible();
});

test('joins incognito, keeps the nickname and leaves', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Join incognito' }).click();

  const nickname = page.getByText(/^[a-z]+-[a-z]+-\d{4}$/);
  await expect(nickname).toBeVisible();
  const name = await nickname.innerText();

  await page.reload();

  await expect(page.getByText(name)).toBeVisible();

  await page.getByRole('button', { name: 'Leave' }).click();

  await expect(
    page.getByRole('button', { name: 'Join incognito' }),
  ).toBeVisible();
});
