import { expect, test } from '@playwright/test';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('넓은 화면에서 키보드로 안내판을 읽으면, 메뉴의 사무실 링크로 갔다가 닫고 안내판으로 돌아와야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 540 });
  await page.goto('/ko/test/village?time=morning');
  const read = page.getByRole('button', { name: '안내판 읽기' });
  await expect(read).toBeVisible({ timeout: 30_000 });
  await read.press('Enter');
  const guide = page.getByRole('dialog', { name: '마을 안내판' });
  await expect(guide.getByText(/WASD/)).toBeVisible();
  await expect(guide).toHaveAccessibleDescription(/WASD/);
  const openMenu = guide.getByRole('button', { name: '메뉴 보기' });
  await expect(openMenu).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(guide.getByRole('button', { name: '안내판에서 물러나기' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(openMenu).toBeFocused();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('dialog');
  await expect(menu.getByRole('link', { name: '이력', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(read).toBeFocused();
});

test.describe('휴대폰 안내판', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('터치로 안내판을 열면, 조이스틱으로 걷는 법을 읽고 메뉴로 갈 수 있어야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/village?time=morning');
    await expect(page.getByRole('button', { name: '안내판 읽기' })).toBeVisible({
      timeout: 30_000,
    });
    // 세로 화면에서 길 왼쪽 발자국을 직접 누릅니다. 카메라를 끌고 돌아온 손은 탭이 아닙니다.
    await page.mouse.move(65, 475);
    await page.mouse.down();
    await page.mouse.move(95, 475);
    await page.mouse.move(65, 475);
    await page.mouse.up();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.touchscreen.tap(65, 475);
    const guide = page.getByRole('dialog', { name: '마을 안내판' });
    await expect(guide.getByText(/조이스틱/)).toBeVisible();
    await expect(guide.getByText(/WASD/)).toBeHidden();
    await expect(guide).toHaveAccessibleDescription(/조이스틱/);
    await guide.getByRole('button', { name: '메뉴 보기' }).tap();
    await expect(
      page.getByRole('dialog').getByRole('link', { name: '이력', exact: true }),
    ).toBeVisible();
  });
});
