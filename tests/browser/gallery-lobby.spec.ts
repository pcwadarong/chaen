import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, viewport: { height: 844, width: 390 } });

test.describe('갤러리 로비 브라우저 테스트', () => {
  for (const timing of ['스크립트가 오기 전에', '첫 렌더가 예약된 직후', '로비가 뜬 뒤에']) {
    test(`갤러리 새로고침 후 ${timing} 뒤로 가면 갤러리 문 앞에 서야 한다`, async ({ page }) => {
      test.slow();
      await page.goto('/ko?at=gallery');
      const enter = page.getByRole('link', { name: '갤러리 들어가기' }).filter({ hasText: 'E' });
      await expect(page).toHaveURL(/\/ko$/, { timeout: 30_000 });
      await expect(enter).toBeVisible({ timeout: 30_000 });
      await enter.tap();
      await expect(page).toHaveURL(/\/ko\/gallery$/, { timeout: 30_000 });

      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() === 'error' && message.text().includes('No result found for routeId')) {
          errors.push(message.text());
        }
      });
      if (timing === '스크립트가 오기 전에') {
        // 서버가 그린 로비만 보이고 앱은 아직 방문 기록을 읽지 못하는 순간에 돌아갑니다.
        let release!: () => void;
        const waiting = new Promise<void>(resolve => {
          release = resolve;
        });
        await page.route('**/*', async route => {
          if (route.request().resourceType() === 'script') await waiting;
          await route.continue();
        });
        try {
          await page.reload({ waitUntil: 'commit' });
          await expect(page.getByRole('link', { name: '마을로 나가기' })).toBeAttached();
          await page.goBack({ waitUntil: 'commit' });
        } finally {
          release();
        }
      } else if (timing === '첫 렌더가 예약된 직후') {
        // React가 첫 작업을 예약한 뒤, 브라우저가 그 작업을 실행하기 직전에 뒤로 갑니다.
        await page.addInitScript(() => {
          if (location.pathname !== '/ko/gallery') return;
          // React 스케줄러는 MessageChannel에 null을 보내 다음 작업을 시작합니다.
          MessagePort.prototype.postMessage = new Proxy(MessagePort.prototype.postMessage, {
            apply(send, port, args) {
              if (args[0] !== null) return Reflect.apply(send, port, args);
              MessagePort.prototype.postMessage = send;
              performance.mark('render-queued');
              window.addEventListener('popstate', () => Reflect.apply(send, port, args), {
                once: true,
              });
            },
          });
        });
        // 마을 응답이 늦어도 이전 문서에서 라우터 오류가 잠깐 나타나면 안 됩니다.
        await page.route('**/ko?at=gallery', async route => {
          if (route.request().isNavigationRequest())
            await new Promise(resolve => setTimeout(resolve, 1000));
          await route.continue();
        });
        await page.reload();
        await page.waitForFunction(() => performance.getEntriesByName('render-queued').length > 0);
        await page.goBack();
      } else {
        await page.reload();
        await expect(page.locator('section canvas')).toBeVisible({ timeout: 30_000 });
        // 라우터가 준비된 뒤에는 문서를 다시 받지 않고 마을로 돌아가야 합니다.
        const documents: string[] = [];
        page.on('request', request => {
          if (request.isNavigationRequest()) documents.push(request.url());
        });
        await page.goBack();
        await expect(enter).toBeVisible({ timeout: 30_000 });
        expect(documents).toEqual([]);
      }

      await expect(page).toHaveURL(/\/ko$/, { timeout: 30_000 });
      await expect(enter).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole('button', { name: '안내판 읽기' })).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }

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

test.describe('갤러리 로비 걷기 브라우저 테스트', () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { height: 720, width: 1280 } });

  // 테스트 브라우저는 한 프레임이 느려 조금만 걷습니다. 계단을 끝까지 오르는 것은 `lobby-walk.test.ts`가 봅니다.
  test('문 앞에서 걸어 나가면 안내가 사라지고, 돌아와 E를 누르면 입장 코드 창이 열려야 한다', async ({
    page,
  }) => {
    test.slow();
    await page.goto('/ko/test/gallery-lobby?time=morning&from=commercial');
    const prompt = page.getByRole('button', { name: 'Commercial 입장 코드 넣기' });
    await expect(prompt).toBeVisible({ timeout: 60_000 });

    await page.keyboard.down('ArrowDown');
    await expect(prompt).toHaveCount(0, { timeout: 30_000 });
    await page.keyboard.up('ArrowDown');
    await page.keyboard.down('ArrowUp');
    await expect(prompt).toBeVisible({ timeout: 30_000 });
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('e');

    await expect(page.getByRole('dialog', { name: '입장 코드' })).toBeVisible();
  });

  test('관에서 돌아오면, 그 관의 문 앞에 서 있어야 한다', async ({ page }) => {
    await page.goto('/ko/test/gallery-lobby?time=morning&from=illustration');

    await expect(page.getByRole('button', { name: 'Illustration 전시 보러 가기' })).toBeVisible({
      timeout: 60_000,
    });
  });

  test('로비에서 카펫을 밟고 나가면 마을 입구 대신 갤러리 문 앞에 서야 한다', async ({ page }) => {
    test.slow();
    await page.goto('/ko/test/gallery-lobby?time=morning');
    await expect(page.locator('section canvas')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Loading 3D scene')).toHaveCount(0, { timeout: 30_000 });
    await page.keyboard.down('s');
    await expect(page).toHaveURL(/\/ko$/, { timeout: 60_000 });
    await page.keyboard.up('s');
    const enter = page.getByRole('link', { name: '갤러리 들어가기' }).filter({ hasText: 'E' });
    await expect(enter).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: '안내판 읽기' })).toHaveCount(0);
  });
});
