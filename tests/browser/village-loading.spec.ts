import { expect, type Page, test } from '@playwright/test';

const canvasModule = '**/assets/village-canvas-*.js';
const sharedFiles = [
  '/assets/village-shapes.worker-',
  '/textures/village_detail.',
  '/textures/gallery_wood.',
];
const places = ['office', 'gallery', 'lab', 'board', 'studio'];

/** 해시와 버전이 달라도 요청 순서와 파일별 요청 횟수를 확인합니다. */
const observeVillageFiles = (page: Page) => {
  const requests: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    const place = path.match(/^\/models\/village_place_(\w+)\.v\d+\.glb\.gz$/)?.[1];
    const file = place ?? sharedFiles.find(prefix => path.startsWith(prefix));
    if (file) requests.push(file);
  });
  return requests;
};

/** 임의의 시간만큼 기다리지 않고, 확인이 끝날 때까지 지정한 파일만 붙잡습니다. */
const holdRequests = async (page: Page, pattern: string | RegExp) => {
  let release!: () => void;
  const waiting = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(pattern, async route => {
    await waiting;
    await route.continue();
  });
  return release;
};

test('홈 사진으로 들어가면 3D가 늦게 준비돼도 같은 사진이 먼저 확대되어야 한다', async ({
  page,
}) => {
  const releaseCanvas = await holdRequests(page, canvasModule);
  try {
    await page.goto('/ko?reading=1');
    const enter = page.getByRole('link', { name: '3D 마을로 들어가기' });
    const photo = page.locator('main picture img');
    const before = await photo.evaluate((img: HTMLImageElement) => ({
      src: img.currentSrc,
      width: img.getBoundingClientRect().width,
    }));
    await Promise.all([page.waitForRequest(canvasModule), enter.click()]);
    await expect(photo).toHaveJSProperty('currentSrc', before.src);
    await expect
      .poll(() => photo.evaluate(img => img.getBoundingClientRect().width))
      .toBeGreaterThan(before.width);
  } finally {
    releaseCanvas();
  }
});

for (const [url, first] of [
  ['/ko', 'office'],
  ['/ko?at=gallery', 'gallery'],
]) {
  test(`${url} 진입 시 ${first} 외관만 먼저 받고 나머지 건물이 늦어도 조작할 수 있어야 한다`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 640, height: 360 });
    const requests = observeVillageFiles(page);
    const later = places.filter(place => place !== first);
    const releasePlaces = await holdRequests(
      page,
      new RegExp(`/models/village_place_(${later.join('|')})\\.`),
    );
    const releaseCanvas = await holdRequests(page, canvasModule);
    try {
      await Promise.all([
        page.waitForRequest(canvasModule),
        page.goto(url, { waitUntil: 'domcontentloaded' }),
      ]);
      await expect.poll(() => [...requests].sort()).toEqual([...sharedFiles, first].sort());
      releaseCanvas();

      if (first === 'office') {
        const read = page.getByRole('button', { name: '안내판 읽기' });
        await read.press('Enter', { timeout: 30_000 });
        await expect(page.getByRole('dialog', { name: '메뉴' })).toBeVisible();
      } else {
        await expect(
          page.getByRole('link', { name: '갤러리 들어가기' }).filter({ hasText: 'E' }),
        ).toBeVisible({ timeout: 30_000 });
      }
    } finally {
      releaseCanvas();
      releasePlaces();
    }
    await expect.poll(() => [...requests].sort()).toEqual([...sharedFiles, ...places].sort());
  });
}

test('마을이 뜨기 전에 다른 페이지로 가면 마을 준비를 미루고, 마음을 바꿔 마을에 남으면 이어서 준비해야 한다', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1000, height: 360 });
  const releaseResume = await holdRequests(page, '**/ko/resume.data*');
  const releaseCanvas = await holdRequests(page, canvasModule);
  const canvas = page.locator('[data-app-immersive] canvas');
  const enter = page.getByRole('link', { name: '갤러리 들어가기' }).filter({ hasText: 'E' });
  try {
    await Promise.all([page.waitForRequest(canvasModule), page.goto('/ko')]);
    const leaving = page.waitForRequest('**/ko/resume.data*');
    await page.getByRole('link', { name: '이력 보기' }).first().press('Enter');
    await leaving;
    releaseCanvas();
    await expect(canvas).toHaveCount(1);
    // 첫 프레임을 그리면 나머지 건물을 받습니다. 떠나는 동안에는 거기까지 가지 않아야 합니다.
    const drawn = page.waitForRequest(/village_place_studio/, { timeout: 4000 }).catch(() => null);
    expect(await drawn).toBeNull();

    await page.getByRole('link', { exact: true, name: '갤러리' }).click();
    await expect(enter).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/ko\?from=gallery$/);
  } finally {
    releaseCanvas();
    releaseResume();
  }
});

test('압축을 풀 수 없는 브라우저에서도 마을에 들어올 때 같은 모델을 두 번 받지 않아야 한다', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 640, height: 360 });
  await page.addInitScript(() => Reflect.deleteProperty(window, 'DecompressionStream'));
  const models: string[] = [];
  page.on('request', request => {
    const { pathname } = new URL(request.url());
    if (/^\/models\/(closet|village_place)/.test(pathname)) models.push(pathname);
  });
  await page.goto('/ko');
  await expect(page.getByRole('button', { name: '안내판 읽기' })).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => models.filter(path => path.includes('village_place')).length).toBe(5);

  expect(models.filter(path => path.startsWith('/models/closet/')).length).toBeGreaterThan(1);
  expect(models.every(path => path.endsWith('.glb'))).toBe(true);
  expect(models).toHaveLength(new Set(models).size);
});

test('글로 보는 홈이나 WebGL을 지원하지 않는 기기에서는 마을 소품 워커와 외관, 재질을 받지 않아야 한다', async ({
  page,
}) => {
  const requests = observeVillageFiles(page);
  await page.goto('/ko?reading=1');
  // 서버 HTML이 보인 뒤에도 브라우저에서 설정을 열 수 있을 때까지 기다립니다.
  await expect(async () => {
    await page.getByRole('button', { name: '설정' }).first().click({ timeout: 1000 });
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
  }).toPass();
  expect(requests).toHaveLength(0);

  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/ko');
  await expect(page.getByText('3D 마을을 열 수 없어요')).toBeVisible();
  expect(requests).toHaveLength(0);
});
