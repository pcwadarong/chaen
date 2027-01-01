import { expect, test } from '@playwright/test';

test('전체 스타일시트가 늦어도 마을의 첫 화면은 완성된 모양으로 먼저 보이고, 다 온 뒤에 화면을 이어받아야 한다', async ({
  page,
}) => {
  let release!: () => void;
  const waiting = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route('**/assets/root-*.css', async route => {
    await waiting;
    await route.continue();
  });
  const modules: string[] = [];
  const models: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/models/')) models.push(path);
    if (path.startsWith('/assets/village-canvas-')) modules.push(path);
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const canvas = page.locator('[data-app-immersive] canvas');
  try {
    await page.goto('/ko', { waitUntil: 'commit' });
    const menu = page.getByRole('link', { exact: true, name: '이력' });
    await expect(menu).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => performance.getEntriesByName('first-contentful-paint').length),
      )
      .toBe(1);
    // 맨 모양이면 밑줄과 기본 여백이 있는 세로 목록입니다.
    await expect(menu).toHaveCSS('text-decoration-line', 'none');
    await expect(menu).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(page.locator('link[data-late]')).toHaveCount(1);
    await expect(canvas).toHaveCount(0);
    // 화면을 이어받기 전에도 마을 코드는 미리 받되, 모델 요청은 기존 진입 순서를 따릅니다.
    await expect.poll(() => modules.length).toBe(1);
    expect(models).toEqual([]);
  } finally {
    release();
  }
  await expect(page.locator('link[data-late]')).toHaveCount(0);
  await expect(canvas).toHaveCount(1, { timeout: 30_000 });
  expect(modules).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('글로 보는 홈은, 스크롤하며 읽는 동안 모양이 바뀌지 않게 전체 스타일을 기다려야 한다', async ({
  request,
}) => {
  expect(await (await request.get('/ko')).text()).toContain('data-late');
  expect(await (await request.get('/ko?reading=1')).text()).not.toContain('data-late');
});
