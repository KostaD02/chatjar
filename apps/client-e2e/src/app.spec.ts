import { expect, Page, test } from '@playwright/test';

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

const join = async (page: Page): Promise<string> => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Join incognito' }).click();
  await expect(page.getByText('Live', { exact: true })).toBeVisible();

  return page.locator('.chat__name').innerText();
};

const leave = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await page.getByRole('button', { name: 'Delete nickname and leave' }).click();
  await expect(
    page.getByRole('button', { name: 'Join incognito' }),
  ).toBeVisible();
};

const send = async (page: Page, text: string): Promise<void> => {
  await page.getByLabel('Write a message').fill(text);
  await page.getByLabel('Write a message').press('Enter');
};

test('joins incognito, keeps the nickname and leaves', async ({ page }) => {
  const name = await join(page);

  expect(name).toMatch(/^[a-z]+-[a-z]+-\d{4}$/);

  await page.goto('/');

  await expect(page).toHaveURL('/chat');
  await expect(page.locator('.chat__name')).toHaveText(name);

  await leave(page);
  await page.goto('/chat');

  await expect(page).toHaveURL('/');
});

test('delivers messages live and keeps them after a reload', async ({
  browser,
  page,
}) => {
  const context = await browser.newContext();
  const friend = await context.newPage();
  const id = Date.now();

  await join(page);
  await join(friend);

  await send(page, `first ${id}`);
  await send(page, `second ${id}`);

  const messages = friend.getByRole('log').getByText(String(id));
  await expect(messages).toHaveText([`first ${id}`, `second ${id}`]);

  await friend.reload();

  await expect(messages).toHaveText([`first ${id}`, `second ${id}`]);

  await leave(page);
  await leave(friend);
  await context.close();
});
