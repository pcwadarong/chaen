import { expect, test } from '@playwright/test';

/**
 * 루트 진입 시 기본 locale 홈으로 리다이렉트되고 홈 화면이 표시되는지 확인합니다.
 */
test('루트 진입 시 기본 locale 홈이 보여야 한다', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/ko$/);
  await expect(page.getByRole('main')).toBeVisible();
  // 3D가 되면 장면이, 안 되면 목록이 같은 이름으로 보입니다.
  await expect(page.getByLabel('마을', { exact: true }).first()).toBeVisible();
});

/** 걷지 않는 사람이 Tab으로 다른 페이지에 갈 수 있는지 확인합니다. */
test('마을이라면, 로고는 누를 수 없고 숨은 페이지 링크에 초점이 가야 한다', async ({ page }) => {
  await page.goto('/ko');

  await expect(page.getByLabel('마을', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'chaen', exact: true })).toHaveCount(0);

  const link = page.getByRole('link', { name: '이력 보기' }).first();
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/ko\/resume$/);
});

/** 글 화면의 홈과 3D 마을을 토글과 그림으로 오갈 수 있는지 확인합니다. */
test('글 화면의 홈에서 그림을 누르면, 3D 마을이 열리고 토글로 돌아올 수 있어야 한다', async ({
  page,
}) => {
  await page.goto('/ko?reading=1');
  await expect(page.getByRole('heading', { level: 1, name: 'CHAEN' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);

  await page.getByRole('link', { name: '3D 마을로 들어가기' }).click();
  await expect(page).toHaveURL(/\/ko$/);
  const toggle = page.getByRole('link', { name: '글로 보기 (Lo-fi)' });
  // 3D를 그리지 못하는 환경에서는 토글 대신 목록이 보입니다.
  await expect(toggle.or(page.getByText('3D 마을을 열 수 없어요')).first()).toBeVisible();
  if (await toggle.isVisible()) {
    await toggle.click();
    await expect(page).toHaveURL(/reading=1$/);
  }
});

test('글로 보던 페이지에서 홈을 누르면, 새로 고쳐도 글로 보는 홈이어야 한다', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/ko/resume');
  await page.locator('header').getByRole('link', { exact: true, name: '홈' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'CHAEN' })).toBeVisible();
  await page.reload();

  await expect(page).toHaveURL(/reading=1$/);
  await expect(page.getByRole('heading', { level: 1, name: 'CHAEN' })).toBeVisible();
});
