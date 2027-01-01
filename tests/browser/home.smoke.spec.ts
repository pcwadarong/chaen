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
test('마을이라면, 숨은 페이지 링크에 초점이 가고 눌러서 갈 수 있어야 한다', async ({ page }) => {
  test.slow();
  await page.goto('/ko');

  await expect(page.getByLabel('마을', { exact: true }).first()).toBeVisible();
  const link = page.getByRole('link', { name: '이력 보기' }).first();
  await link.focus();
  await page.keyboard.press('Enter');
  // GPU가 없는 CI에서는 3D를 시작하는 동안 페이지 이동이 밀립니다.
  await expect(page).toHaveURL(/\/ko\/resume$/, { timeout: 30_000 });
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

test('글로 보던 페이지에서 로고를 누르면, 새로 고쳐도 글로 보는 홈이어야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/ko/resume');
  await page.locator('header').getByRole('link', { exact: true, name: 'chaen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'CHAEN' })).toBeVisible();
  await page.reload();

  await expect(page).toHaveURL(/reading=1$/);
  await expect(page.getByRole('heading', { level: 1, name: 'CHAEN' })).toBeVisible();
});

/** 넓은 화면의 메뉴와 좁은 화면의 햄버거가 모두 마을의 건물 앞으로 데려가는지 확인합니다. */
for (const { isNarrow, label, viewport } of [
  { isNarrow: false, label: '넓은', viewport: { height: 800, width: 1280 } },
  { isNarrow: true, label: '좁은', viewport: { height: 844, width: 390 } },
]) {
  test(`${label} 화면의 연구실에서 이력 메뉴를 누르면, 마을의 사무실 문 앞에 서야 한다`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/ko/test/project-lab');
    await expect(page.getByRole('button', { name: '컴퓨터 보기' })).toBeVisible({
      timeout: 30_000,
    });
    if (isNarrow) await page.getByRole('button', { exact: true, name: '메뉴' }).click();
    await page.getByRole('link', { exact: true, name: '이력' }).click();

    await expect(page).toHaveURL(/\/ko\?from=resume$/);
    await expect(page.getByRole('link', { name: '사무실 들어가기' })).toBeVisible({
      timeout: 30_000,
    });
  });
}

test('마을에서 걸어 나온 뒤에도, 같은 메뉴를 다시 누르면 그 건물 앞에 서야 한다', async ({
  page,
}) => {
  // CI의 소프트웨어 렌더링은 한 프레임에 2초도 걸리지만 걷기는 프레임당 최대 50ms만 진행합니다.
  // 글자 메뉴가 보이는 폭은 남기고 화면을 줄입니다.
  test.slow();
  await page.setViewportSize({ height: 360, width: 1000 });
  await page.goto('/ko');
  const menu = page.getByRole('link', { exact: true, name: '갤러리' });
  const enter = page.getByRole('link', { name: '갤러리 들어가기' }).filter({ hasText: 'E' });
  await menu.click();
  await expect(enter).toBeVisible({ timeout: 30_000 });
  await page.keyboard.down('s');
  await expect(enter).toHaveCount(0, { timeout: 30_000 });
  await page.keyboard.up('s');
  await menu.click();

  await expect(enter).toBeVisible({ timeout: 30_000 });
});
