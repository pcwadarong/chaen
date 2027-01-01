import { expect, type Page, test } from '@playwright/test';

const canvasModule = '**/assets/village-canvas-*.js';
const sharedFiles = [
  '/assets/village-shapes.worker-',
  '/textures/village_detail.',
  '/textures/gallery_wood.',
];
const places = ['office', 'gallery', 'lab', 'board', 'studio'];

/** 장면이 준비될 때까지 같은 그림을 다시 요청하거나 다른 장면의 그림까지 받는지 확인합니다. */
const observeEntryImages = (page: Page) => {
  const requests: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    const image = path.match(/^\/textures\/entry-([\w-]+)\.v\d+\.webp$/);
    if (image) requests.push(image[1]);
  });
  return requests;
};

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

for (const scene of [
  {
    name: '마을',
    url: '/ko',
    module: canvasModule,
    images: [expect.stringMatching(/^village-/)],
    message: '마을로 가는 중',
    action: '안내판 읽기',
  },
  {
    name: '연구실',
    url: '/ko/test/project-lab',
    module: '**/assets/lab-canvas-*.js',
    images: ['lab'],
    message: '들어가는 중',
    action: '컴퓨터 보기',
  },
]) {
  test(`${scene.name}에 직접 들어가면 선명한 사진 한 장과 안내가 먼저 보이고 조작할 수 있을 때 사라져야 한다`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 640, height: 360 });
    const images = observeEntryImages(page);
    const status = page.getByRole('status');
    const releaseCanvas = await holdRequests(page, scene.module);
    try {
      await Promise.all([
        page.waitForRequest(scene.module),
        page.goto(scene.url, { waitUntil: 'domcontentloaded' }),
      ]);
      await expect(status).toBeVisible();
      await expect(status.getByText(scene.message)).toBeVisible();
      const photo = page.locator('[data-entry] img');
      await expect(photo).toBeVisible();
      await expect
        .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
        .toBeGreaterThanOrEqual(1280);
      await expect.poll(() => [...images].sort()).toEqual(scene.images);
    } finally {
      releaseCanvas();
    }
    await expect(page.getByRole('button', { name: scene.action })).toBeVisible({ timeout: 30_000 });
    await expect(status).toBeHidden();
    await expect(page.locator('[data-entry]')).toHaveCount(0);
    expect([...images].sort()).toEqual(scene.images);
  });
}

test('마을 사진을 받지 못해도 깨진 이미지를 숨기고 안내에서 3D로 이어져야 한다', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 640, height: 360 });
  const releaseCanvas = await holdRequests(page, canvasModule);
  const photo = '**/textures/entry-village-*.webp';
  await page.route(photo, route => route.abort());
  try {
    await Promise.all([
      page.waitForEvent('requestfailed', request =>
        request.url().includes('/textures/entry-village-'),
      ),
      page.goto('/ko', { waitUntil: 'domcontentloaded' }),
    ]);
    await expect(page.getByRole('status')).toHaveText('마을로 가는 중');
    await expect(page.locator('[data-entry] img')).toBeHidden();
  } finally {
    releaseCanvas();
  }
  await expect(page.getByRole('button', { name: '안내판 읽기' })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-entry]')).toHaveCount(0);
});

test('홈 사진으로 들어가면 새 그림을 받지 않고 같은 사진이 먼저 확대되어야 한다', async ({
  page,
}) => {
  const images = observeEntryImages(page);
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
    expect(images).toHaveLength(0);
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
