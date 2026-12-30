import { expect, test } from '@playwright/test';

const GALLERY = '/ko/test/admin-console';

test('갤러리에서 관을 고르면 새로고침 없이 그 관과 볼 수 있는 사람이 보여야 한다', async ({
  page,
}) => {
  await page.goto(GALLERY);
  const bar = page.getByRole('group', { name: '보는 관' });

  await bar.getByRole('button', { name: 'Photography' }).click();
  await expect(bar.getByRole('button', { name: 'Photography' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: /^Photography 볼 수 있는 사람/ })).toHaveText(
    '누구나',
  );

  await bar.getByRole('button', { name: 'Illustration' }).click();
  await expect(page.getByRole('button', { name: /^Illustration 볼 수 있는 사람/ })).toHaveText(
    '아무도',
  );

  await page.goBack();
  await expect(bar.getByRole('button', { name: 'Photography' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('관을 볼 수 있는 사람을 펼치면 지금 값이 골라져 있고 화면 안에 보여야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto(`${GALLERY}?hall=photo`);
  await page.getByRole('button', { name: /^Photography 볼 수 있는 사람/ }).click();

  await expect(page.getByRole('button', { exact: true, name: '누구나' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: '코드를 받은 사람' })).toBeInViewport({ ratio: 1 });
  const panel = await page.getByRole('button', { exact: true, name: '누구나' }).boundingBox();
  expect(panel?.x).toBeGreaterThanOrEqual(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});

test('작품을 열었다가 닫으면 보던 관으로 돌아가야 한다', async ({ page }) => {
  await page.goto(`${GALLERY}?hall=photo`);
  await page.getByRole('button', { exact: true, name: '왼쪽 벽 1, Photography 1 열기' }).click();
  await expect(page.getByRole('article', { name: 'Photography 1' })).toBeVisible();

  await page.getByRole('button', { name: '닫기' }).click();
  await expect(page.getByRole('group', { name: '보는 관' })).toBeVisible();
  await expect(page).toHaveURL(/hall=photo$/);
});
