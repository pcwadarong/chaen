import { expect, type Page, test } from '@playwright/test';

/** 배포 직후처럼 화면의 JS가 없는 상황을 만들고, 화면을 몇 번 열었는지 셉니다. */
const loseScripts = async (page: Page, failures: number) => {
  const visits = { count: 0 };
  let left = failures;
  await page.route('**/ko/resume', route => {
    visits.count += 1;
    return route.continue();
  });
  await page.route('**/assets/root-*.js', route => {
    if (left <= 0) return route.continue();
    left -= 1;
    return route.fulfill({ body: 'Not Found', status: 404 });
  });

  return visits;
};

test('화면의 JS를 한 번 못 받았다면, 새로고침해 버튼이 동작하는 화면을 보여야 한다', async ({
  page,
}) => {
  const visits = await loseScripts(page, 1);
  await page.goto('/ko/resume');

  await expect.poll(() => visits.count).toBe(2);
  // 서버가 그린 화면은 JS가 없어도 보이므로, 눌러서 바뀌는지 봅니다.
  await expect(async () => {
    await page.getByRole('button', { name: '설정' }).first().click({ timeout: 1000 });
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test('화면의 JS가 계속 없다면, 새로고침을 한 번만 해야 한다', async ({ page }) => {
  const visits = await loseScripts(page, Number.POSITIVE_INFINITY);
  await page.goto('/ko/resume');

  await expect.poll(() => visits.count).toBe(2);
  await page.waitForTimeout(2000);
  expect(visits.count).toBe(2);
});

test('나중에 받는 파일이 없다면, 새로고침해야 한다', async ({ page }) => {
  const visits = await loseScripts(page, 0);
  await page.goto('/ko/resume');
  await page.evaluate(() => window.dispatchEvent(new Event('vite:preloadError')));

  await expect.poll(() => visits.count).toBe(2);
});

test('쓰던 글이 있다면, 파일을 못 받아도 새로고침하지 않아야 한다', async ({ page }) => {
  await page.goto('/ko/resume');
  await page.evaluate(() => {
    const field = document.createElement('textarea');
    field.value = '쓰던 글';
    document.body.append(field);
    window.dispatchEvent(new Event('vite:preloadError'));
  });
  await page.waitForTimeout(500);

  await expect(page.locator('textarea')).toHaveValue('쓰던 글');
});
