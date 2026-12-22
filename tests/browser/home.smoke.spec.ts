import { expect, test } from '@playwright/test';

/**
 * 루트 진입 시 기본 locale 홈으로 리다이렉트되고 홈 화면이 표시되는지 확인합니다.
 *
 * 홈의 3D 장면은 Cloudflare로 옮긴 앱에 아직 없습니다(`spike/react-router/app/routes/home.tsx`).
 * 홈을 다시 만들면 장면 셸(`#scene-scroll-container`) 확인을 여기에 되돌립니다.
 */
test('루트 진입 시 기본 locale 홈이 보여야 한다', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/ko$/);
  await expect(page.getByRole('main')).toBeVisible();
});
