import { expect, type Page, test } from '@playwright/test';

const canvasModule = '**/assets/village-canvas-*.js';
const villageFiles = [
  '/assets/village-shapes.worker-',
  '/models/village_gallery.',
  '/models/village_workshops.',
  '/textures/village_detail.',
  '/textures/gallery_wood.',
];

/** 해시와 버전이 바뀌어도 마을의 첫 화면에 쓰는 파일별 요청을 셉니다. */
const observeVillageFiles = (page: Page) => {
  const requests: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    const file = villageFiles.find(prefix => path.startsWith(prefix));
    if (file) requests.push(file);
  });
  return requests;
};

test('마을 코드를 받는 동안 소품 워커와 외관, 재질을 요청하고 첫 화면에 같은 파일을 다시 받지 않아야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 });
  const requests = observeVillageFiles(page);
  let release!: () => void;
  const waiting = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(canvasModule, async route => {
    await waiting;
    await route.continue();
  });

  try {
    await Promise.all([
      page.waitForRequest(canvasModule),
      page.goto('/ko', { waitUntil: 'domcontentloaded' }),
    ]);
    await expect.poll(() => requests).toEqual(expect.arrayContaining(villageFiles));
  } finally {
    release();
  }
  await expect(page.getByRole('button', { name: '안내판 읽기' })).toBeVisible({ timeout: 30_000 });
  expect(requests).toHaveLength(villageFiles.length);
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
