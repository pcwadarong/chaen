import { expect, test } from '@playwright/test';

/**
 * 루트 진입 시 기본 locale 홈으로 리다이렉트되고 홈 화면이 표시되는지 확인합니다.
 */
test('루트 진입 시 기본 locale 홈이 보여야 한다', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/ko$/);
  await expect(page.getByRole('main')).toBeVisible();
  // 3D가 되면 장면이, 안 되면 목록이 같은 이름으로 보입니다.
  await expect(page.getByLabel('마을', { exact: true })).toBeVisible();
});
