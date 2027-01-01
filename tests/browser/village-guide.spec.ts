import { expect, test } from '@playwright/test';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('홈에서 첫 인사를 기록하면 다른 안내는 유지하고, 기록을 지우면 다시 토끼를 불러와야 한다', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 640, height: 360 });
  const key = 'chaen.onboarding.v1';
  /** 실제 첫 자세를 그린 뒤 저장되는 안내 목록을 확인합니다. */
  const seen = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '[]'), key);
  let rabbits = 0;
  page.on('request', request => {
    if (request.url().includes('/models/guide-rabbit.')) rabbits++;
  });
  await page.goto('/ko?reading=1');
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify(['other'])), key);
  await page.goto('/ko');
  await expect
    .poll(seen, { timeout: 15_000 })
    .toEqual(expect.arrayContaining(['other', 'village.rabbit']));
  expect(rabbits).toBe(1);

  await page.evaluate(key => localStorage.removeItem(key), key);
  await page.reload();
  await expect.poll(seen, { timeout: 15_000 }).toEqual(['village.rabbit']);
  expect(rabbits).toBe(2);

  await page.evaluate(key => {
    localStorage.removeItem(key);
    localStorage.setItem('chaen.village.guide.v1', '1');
  }, key);
  await page.reload();
  await expect(page.getByRole('button', { name: '안내판 읽기' })).toBeVisible({ timeout: 30_000 });
  await expect.poll(seen).toEqual(['village.rabbit']);
  expect(rabbits).toBe(2);
});

test('저장한 신발이 잠시 늦어지면 신발까지 받은 뒤에 첫 화면이 열려야 한다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('chaen.character.v1', JSON.stringify({ shoe: 'A1' }));
  });
  const shoe = /\/A1\.glb(?:\.gz)?$/;
  let received = false;
  page.on('requestfinished', request => {
    if (shoe.test(request.url())) received = true;
  });
  await page.route(shoe, async route => {
    await new Promise(resolve => setTimeout(resolve, 2000));
    await route.continue();
  });
  await page.goto('/ko/test/village?time=evening&season=winter', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: '안내판 읽기' })).toBeVisible({ timeout: 30_000 });
  expect(received).toBe(true);
});

test('안경 요청이 멈춰도 옷을 갖춘 캐릭터의 첫 인사가 시작되어야 한다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('chaen.character.v1', JSON.stringify({ glasses: 'G02' }));
  });
  let release!: () => void;
  const waiting = new Promise<void>(resolve => {
    release = resolve;
  });
  let requests = 0;
  await page.route(/\/G02\.glb(?:\.gz)?$/, async route => {
    requests++;
    await waiting;
    await route.continue();
  });
  const greeting = page.waitForRequest(/\/guide-rabbit\./, { timeout: 15_000 });
  try {
    await page.goto('/ko/test/village?time=evening&season=winter', {
      waitUntil: 'domcontentloaded',
    });
    await greeting;
    expect(requests).toBe(1);
  } finally {
    release();
  }
});

test('착장 요청이 오래 멈추면 마을을 먼저 조작할 수 있고 캐릭터가 준비된 뒤에만 첫 인사를 시작해야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  const waiting = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(/\/base\.glb(?:\.gz)?$/, async route => {
    await waiting;
    await route.continue();
  });
  const models: string[] = [];
  page.on('request', request => {
    const url = request.url().replace(/\.gz$/, '');
    if (url.endsWith('.glb')) models.push(url);
  });
  const greeting = () => models.some(url => url.includes('/guide-rabbit.'));
  await page.goto('/ko/test/village?time=morning', { waitUntil: 'domcontentloaded' });
  try {
    await expect(page.getByRole('button', { name: '안내판 읽기' })).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole('button', { name: '메뉴', exact: true }).click();
    await expect(page.getByRole('dialog', { name: '메뉴' })).toBeVisible();
    await page.keyboard.press('Escape');
    expect(greeting()).toBe(false);
  } finally {
    release();
  }
  await expect.poll(greeting, { timeout: 15_000 }).toBe(true);
  expect(models.filter(url => url.endsWith('/base.glb'))).toHaveLength(1);
});

test('넓은 화면에서 키보드로 안내판을 읽으면, 메뉴의 사무실 링크로 갔다가 닫고 안내판으로 돌아와야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 540 });
  await page.goto('/ko/test/village?time=morning');
  const read = page.getByRole('button', { name: '안내판 읽기' });
  await expect(read).toBeVisible({ timeout: 30_000 });
  await read.press('Enter');
  const menu = page.getByRole('dialog', { name: '메뉴' });
  await expect(menu.getByText('마을 안내판')).toHaveCount(0);
  await expect(menu.getByRole('button', { name: '닫기' })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: '캐릭터 꾸미기' })).toBeVisible();
  await expect(menu.getByRole('link', { name: '이력', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(menu.getByRole('link', { name: '프로젝트', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(read).toBeFocused();
  await read.press('Enter');
  await page.getByRole('button', { name: '메뉴', exact: true }).click();
  await expect(read).toBeFocused();
});

test.describe('휴대폰 안내판', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('안내판을 터치하면, 메뉴만 바로 열리고 바깥을 누르면 닫혀야 한다', async ({ page }) => {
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
    const menu = page.getByRole('dialog', { name: '메뉴' });
    await expect(menu.getByText('마을 안내판')).toHaveCount(0);
    await expect(menu.getByRole('button', { name: '닫기' })).toHaveCount(0);
    await expect(menu.getByText('조이스틱', { exact: true })).toBeVisible();
    await expect(menu.getByRole('link', { name: '이력', exact: true })).toBeVisible();
    await expect(menu.getByRole('button', { name: '캐릭터 꾸미기' })).toBeVisible();
    await page.touchscreen.tap(24, 475);
    await expect(menu).toHaveCount(0);
    await expect(page.getByRole('button', { name: '안내판 읽기' })).toBeFocused();
  });
});
