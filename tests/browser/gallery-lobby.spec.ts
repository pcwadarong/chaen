import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, viewport: { height: 844, width: 390 } });

test.describe('갤러리 로비 브라우저 테스트', () => {
  test('휴대폰에서 잠긴 문을 누르면, 입장 코드 창이 열린 채로 남아야 한다', async ({ page }) => {
    await page.goto('/ko/test/gallery-lobby?time=morning');
    const canvas = page.locator('section canvas');
    await expect(canvas).toBeVisible({ timeout: 30_000 });
    // 불러오는 화면은 첫 장면이 그려지면 사라집니다.
    await expect(page.getByText('Loading 3D scene')).toHaveCount(0, { timeout: 30_000 });

    // 가운데 문의 위쪽입니다. 창이 열리면 창의 바탕이 이 자리를 덮습니다.
    await page.touchscreen.tap(195, 330);

    const dialog = page.getByRole('dialog', { name: '입장 코드' });
    await expect(dialog).toBeVisible();
    // 뒤따라오는 click이 창을 닫는지 볼 시간입니다.
    await page.waitForTimeout(500);
    await expect(dialog).toBeVisible();
  });

  test('화면을 끌었다가 누른 자리로 돌아와 놓으면, 문을 누른 것으로 보지 않아야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/gallery-lobby?time=morning');
    await expect(page.locator('section canvas')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Loading 3D scene')).toHaveCount(0, { timeout: 30_000 });

    await page.mouse.move(195, 330);
    await page.mouse.down();
    await page.mouse.move(295, 330, { steps: 5 });
    await page.mouse.move(195, 330, { steps: 5 });
    // 카메라가 제자리로 돌아와 문이 다시 손가락 밑에 올 시간입니다.
    await page.waitForTimeout(1500);
    await page.mouse.up();
    await page.waitForTimeout(500);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.mouse.click(195, 330);
    await expect(page.getByRole('dialog', { name: '입장 코드' })).toBeVisible();
  });
});
