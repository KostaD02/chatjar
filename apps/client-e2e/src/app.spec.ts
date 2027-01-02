import { expect, Page, test } from '@playwright/test';

const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.use({ locale: 'en-US' });

test('remembers the chosen language', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox').selectOption('de');

  await expect(page.locator('html')).toHaveAttribute('lang', 'de');

  await page.reload();

  await expect(page.getByRole('combobox')).toHaveValue('de');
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

  return page.locator('.header__name').innerText();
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

test('follows settings changed in another tab', async ({ context, page }) => {
  await join(page);
  await send(page, 'hi');
  const other = await context.newPage();
  await other.goto('/chat');
  await expect(other.locator('cj-editor')).toBeVisible();

  await page.getByRole('button', { name: 'Switch to Markdown' }).click();

  await expect(other.locator('cj-message-composer textarea')).toBeVisible();

  await page.getByRole('button', { name: 'Switch to light theme' }).click();

  await expect(other.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByRole('combobox').selectOption('ar');

  await expect(other.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(other.getByRole('combobox')).toHaveValue('ar');
});

test('joins incognito, keeps the nickname and leaves', async ({ page }) => {
  const name = await join(page);

  expect(name).toMatch(/^[a-z]+-[a-z]+-\d{4}$/);

  await page.goto('/');

  await expect(page).toHaveURL('/chat');
  await expect(page.locator('.header__name')).toHaveText(name);

  await leave(page);
  await page.goto('/chat');

  await expect(page).toHaveURL('/');
});

test('turns a guest into a user who can sign out and back in', async ({
  page,
}) => {
  const username = `e2e_${Date.now()}`;
  const submit = async (name: string) => {
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password', { exact: true }).fill('correct horse');
    await page.getByRole('button', { name }).click();
    await expect(page.locator('.header__name')).toHaveText(username);
  };

  const nickname = await join(page);
  await page.getByRole('link', { name: 'Sign in' }).click();

  await expect(
    page.getByText(`This deletes your nickname ${nickname}`),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Create account' }).click();
  await submit('Create account');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('link', { name: 'Sign in' }).click();
  await submit('Sign in');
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

test('edits and deletes a message for everyone', async ({ browser, page }) => {
  const context = await browser.newContext();
  const friend = await context.newPage();
  const id = Date.now();
  const choose = async (text: string, action: string) => {
    const message = page.getByRole('listitem').filter({ hasText: text });
    await message.hover();
    await message.getByRole('button', { name: 'More options' }).click();
    await message.getByRole('button', { name: action }).click();
  };

  await join(page);
  await join(friend);
  await send(page, `before ${id}`);

  const messages = friend.getByRole('log').getByRole('listitem');
  const shown = messages.filter({ hasText: String(id) });
  await expect(shown).toContainText(`before ${id}`);

  await choose(`before ${id}`, 'Edit');
  await expect(page.getByLabel('Write a message')).toHaveText(`before ${id}`);
  await send(page, `after ${id}`);

  await expect(shown).toContainText(`after ${id}`);
  await expect(shown).toContainText('edited');

  await choose(`after ${id}`, 'Delete');
  await page.getByRole('button', { name: 'Yes, delete it' }).click();

  await expect(shown).toHaveCount(0);

  await leave(page);
  await leave(friend);
  await context.close();
});

test('sends an image with a text', async ({ page }) => {
  const username = `e2e_${Date.now()}`;
  const text = `look ${username}`;

  await page.goto('/sign-up');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill('correct horse');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Live', { exact: true })).toBeVisible();

  await page.getByLabel('Add an image').setInputFiles({
    name: 'pixel.png',
    mimeType: 'image/png',
    buffer: Buffer.from(PIXEL, 'base64'),
  });
  await expect(
    page.getByRole('img', { name: 'Image', exact: true }),
  ).toBeVisible();
  await send(page, text);

  const message = page.getByRole('log').getByRole('listitem');
  const image = message
    .filter({ hasText: text })
    .getByRole('img', { name: `Image from ${username}` });
  await expect(image).toHaveJSProperty('naturalWidth', 1);

  await page.reload();

  await expect(image).toHaveJSProperty('naturalWidth', 1);

  await image.click();
  const lightbox = page.getByRole('dialog', { name: `Image from ${username}` });
  await expect(lightbox.getByText('100%')).toBeVisible();
  await expect(lightbox.getByRole('img')).toHaveCSS('width', '1px');
  await page.keyboard.press('+');
  await expect(lightbox.getByText('150%')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(lightbox).toBeHidden();
});

test('colors code and copies it', async ({ page }) => {
  const id = Date.now();

  await join(page);
  await page.getByRole('button', { name: 'Switch to Markdown' }).click();
  await page
    .getByLabel('Write a message')
    .fill(`\`\`\`ts\nconst id = ${id};\n\`\`\``);
  await page.getByLabel('Write a message').press('Enter');

  const block = page.getByRole('log').locator('pre', { hasText: `${id}` });
  await expect(block.locator('.hljs-keyword')).toHaveText('const');

  await block.getByRole('button', { name: 'Copy' }).click();

  await expect(block.getByRole('status')).toHaveText('Copied');

  await leave(page);
});

test('turns the page around for Arabic', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox').selectOption('ar');

  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('writes formatted messages with and without the rich text editor', async ({
  page,
}) => {
  await join(page);
  await page.getByRole('button', { name: 'Bold' }).click();
  await send(page, 'rich');

  const bold = page.getByRole('log').locator('strong');
  await expect(bold.filter({ hasText: 'rich' })).toBeVisible();

  await page.getByRole('button', { name: 'Switch to Markdown' }).click();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Switch to rich text' }),
  ).toBeVisible();
  await send(page, '**plain** <b>text</b>');

  await expect(bold.filter({ hasText: 'plain' })).toBeVisible();
  await expect(page.getByRole('log').getByText('<b>text</b>')).toBeVisible();

  await leave(page);
});
