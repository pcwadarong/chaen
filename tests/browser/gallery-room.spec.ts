import { expect, test } from '@playwright/test';

// 걷는 동안 계속 그립니다. GPU가 없는 환경에서도 제때 끝나게 화면을 줄입니다.
test.use({ viewport: { height: 360, width: 640 } });

test('사진을 크게 봤을 때 배경을 한 번 누르면 액자 앞으로, 다시 누르면 전시실로 돌아와야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 710 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ko/test/gallery-room?hall=photo&time=morning');
  await expect(page.locator('section canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Loading 3D scene')).toHaveCount(0, { timeout: 30_000 });
  const enlarge = page.getByRole('button', { name: /크게 보기/ });
  await page.keyboard.press('Enter');
  await expect(enlarge).toBeVisible();
  await page.keyboard.press('Enter');
  const artwork = page.getByRole('dialog');
  await expect(artwork).toBeVisible();

  await page.mouse.click(5, 335);
  await expect(artwork).toHaveCount(0);
  await expect(enlarge).toBeVisible();
  await page.mouse.click(25, 168);
  await expect(enlarge).toHaveCount(0);
  await expect(page).toHaveURL(/\/ko\/test\/gallery-room\?hall=photo/);
});

test.describe('전시실 걷기 브라우저 테스트', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ko/test/gallery-room?hall=illustration&time=morning');
    await expect(page.locator('section canvas')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Loading 3D scene')).toHaveCount(0, { timeout: 30_000 });
  });

  test('그림 앞까지 걸어가 E를 누르면, 그 그림 앞으로 다가가고 Escape로 돌아와야 한다', async ({
    page,
  }) => {
    const prompt = page.getByRole('button', { name: /작품 보기/ });
    await expect(prompt).toHaveCount(0);

    // 들어온 자리에서 오른쪽 뒤로, 벽을 따라 그림 앞까지 걷습니다. 느린 기기에서도 버튼이 뜰 때까지 누르고 있습니다.
    await page.keyboard.down('KeyD');
    await page.keyboard.down('KeyW');
    await expect(prompt).toBeVisible({ timeout: 20_000 });
    await page.keyboard.up('KeyW');
    await page.keyboard.up('KeyD');
    const title = ((await prompt.getAttribute('aria-label')) ?? '').replace(' 작품 보기', '');

    await page.keyboard.press('KeyE');
    await expect(prompt).toHaveCount(0);
    await expect(page.locator('section p[aria-live]')).toContainText(title);

    await page.keyboard.press('Escape');
    await expect(prompt).toBeVisible();
  });

  test('문간으로 걸어 들어가면, 버튼 없이 나온 문 앞으로 가야 한다', async ({ page }) => {
    await page.keyboard.down('KeyS');
    await expect(page).toHaveURL(/\/ko\/gallery\?from=illustration$/, { timeout: 30_000 });
    await page.keyboard.up('KeyS');
  });
});
