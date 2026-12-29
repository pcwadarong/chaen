import { expect, type Locator, type Page, test } from '@playwright/test';

/** 캔버스가 첫 화면을 그려 키보드 경로까지 활성화될 때를 기다립니다. */
const visitOffice = async (page: Page) => {
  await page.goto('/ko/test/office?time=morning');
  await expect(page.getByRole('group', { name: '사무실' })).toBeAttached({ timeout: 30000 });
};

/** 숨은 바로가기도 실제 Tab 순서에 들어 있고 초점을 받는지 확인합니다. */
const tabTo = async (page: Page, trigger: Locator) => {
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    if (await trigger.evaluate(button => button === document.activeElement)) break;
  }
  await expect(trigger).toBeFocused();
  await expect(trigger).toBeInViewport();
};

const actions = { 이력서: '이력서 읽기', 프린터: '프린터 사용하기', 게임기: '게임기 보기' };

/** 걷지 않고도 Tab으로 물건을 골라 창을 열 수 있습니다. */
const openStation = async (page: Page, name: keyof typeof actions) => {
  await visitOffice(page);
  const trigger = page.getByRole('button', { name: actions[name], exact: true });
  await tabTo(page, trigger);
  await page.keyboard.press('Enter');
  const panel = page.getByRole('dialog', { name });
  await expect(panel).toBeVisible();
  return { trigger, panel };
};

test('사무실에서 Tab으로 마을 출구를 찾을 수 있고 Lo-fi는 일반 이력서로 이어져야 한다', async ({
  page,
}) => {
  await visitOffice(page);
  const exit = page.getByRole('link', { name: '마을로 나가기' });
  await tabTo(page, exit);
  await expect(exit).toHaveAttribute('href', /^\/ko\/?$/);
  const reading = page.getByRole('link', { name: '글로 보기 (Lo-fi)' });
  await expect(reading).toHaveAttribute('href', '/ko/resume');
  await reading.click();
  await expect(page).toHaveURL(/\/ko\/resume$/);
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
});

test('입장 직후에는 사무실에 머물고 출구 쪽으로 걸어 나가면 마을로 돌아가야 한다', async ({
  page,
}) => {
  await visitOffice(page);
  await expect(page).toHaveURL(/\/ko\/test\/office\?/);
  await page.keyboard.down('s');
  try {
    await expect(page).toHaveURL(/\/ko\/?$/, { timeout: 15000 });
  } finally {
    await page.keyboard.up('s');
  }
});

test('책상 앞에서 설정을 열면 E가 차단되고, 닫은 뒤 E로 연 이력서는 같은 버튼으로 돌아와야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await visitOffice(page);
  // 숨은 바로가기에는 E가 없고, 실제로 가까이 갔을 때만 같은 기능에 키가 표시됩니다.
  const action = page.getByRole('button', { name: '이력서 읽기' }).filter({ hasText: 'E' });
  await expect(action).toHaveCount(0);
  await page.keyboard.down('w');
  try {
    await expect(action).toBeVisible({ timeout: 15000 });
  } finally {
    await page.keyboard.up('w');
  }
  // 좁은 화면에서는 설정 창에 메뉴도 들어 있어 이름이 메뉴입니다.
  const settings = page.getByRole('button', { name: '메뉴', exact: true });
  await settings.click();
  const panel = page.getByRole('dialog', { name: '메뉴' });
  const sound = panel.getByRole('switch', { name: '소리' });
  await expect(sound).toBeChecked();
  await sound.click();
  await expect(sound).not.toBeChecked();
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog', { name: '이력서' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(action).toBeFocused();
});

test('이력서 끝까지 키보드로 읽고 Escape로 닫으면 이력서 버튼에 포커스가 돌아와야 한다', async ({
  page,
}) => {
  const { trigger, panel } = await openStation(page, '이력서');
  const title = panel.getByRole('heading', { name: '이력서', level: 1 });
  const project = panel.getByRole('link', { name: '프로젝트 보기' });
  // 이력서를 다 읽고 누르면 3D를 떠나지 않고 연구실 앞에 섭니다.
  await expect(project).toHaveAttribute('href', '/ko?at=lab');
  await expect(title).toBeInViewport();
  await expect(project).not.toBeInViewport();
  await expect(panel.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('End');
  await expect(project).toBeInViewport();
  await expect(title).not.toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(project).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(panel.getByRole('button', { name: '닫기' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('이력서를 읽다가 뒤로 가면 사무실에 남아야 하고, 새로 고치면 읽던 이력서가 다시 열려야 한다', async ({
  page,
}) => {
  const { trigger, panel } = await openStation(page, '이력서');
  await expect(page).toHaveURL(/read=resume/);
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\/ko\/test\/office\?time=morning$/);
  await expect(trigger).toBeFocused();
  await page.goForward();
  await expect(panel).toBeVisible();
  await page.reload();
  await expect(panel).toBeVisible({ timeout: 30_000 });
  await panel.getByRole('button', { name: '닫기' }).click();
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\/ko\/test\/office\?time=morning$/);
});

test('PDF를 출력한 뒤 앞으로 가기로 이력서를 다시 열었다 닫으면, 프린터가 처음 상태로 돌아가야 한다', async ({
  page,
}) => {
  await page.route('**/api/pdf/options/**', route =>
    route.fulfill({ json: [{ assetKey: 'resume-ko', locale: 'ko', href: '/resume-ko.pdf' }] }),
  );
  const { panel } = await openStation(page, '이력서');
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: '프린터 사용하기' }).press('Enter');
  const printer = page.getByRole('dialog', { name: '프린터' });
  await printer.getByRole('button', { name: '공개 이력서' }).click();
  await printer.getByRole('button', { name: '한국어' }).click();
  await expect(printer.getByRole('link', { name: 'PDF 다운로드' })).toBeVisible();
  await page.goForward();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(printer).toHaveCount(0);
});

test('프린터에서 공개 문서를 고르면 해당 문서의 언어만 조회하고 출력된 PDF 링크에 포커스가 가야 한다', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route('**/api/pdf/options/**', route => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push(request.method() + ' ' + url.pathname + url.search);
    const kind = url.pathname.split('/').at(-1);
    return route.fulfill({
      json: [
        { assetKey: kind + '-ko', locale: 'ko', href: '/' + kind + '-ko.pdf' },
        { assetKey: kind + '-en', locale: 'en', href: null },
      ],
    });
  });
  const { panel } = await openStation(page, '프린터');
  expect(requests).toEqual([]);
  const expected: string[] = [];
  for (const [label, kind, source] of [
    ['공개 이력서', 'resume', 'resume-page'],
    ['포트폴리오', 'portfolio', 'project-page'],
  ]) {
    await panel.getByRole('button', { name: label }).click();
    const korean = panel.getByRole('button', { name: '한국어' });
    await expect(korean).toBeVisible();
    expected.push('GET /api/pdf/options/' + kind + '?source=' + source);
    expect(requests).toEqual(expected);
    await expect(panel.getByRole('button', { name: 'English' })).toHaveCount(0);
    await korean.click();
    const link = panel.getByRole('link', { name: 'PDF 다운로드' });
    await expect(link).toBeFocused();
    await expect(link).toHaveAttribute('href', '/' + kind + '-ko.pdf');
    await panel.getByRole('button', { name: '돌아가기' }).click();
    await expect(link).toHaveCount(0);
  }
});

test('회사 코드가 틀리면 재입력을 안내하고 올바른 코드로 다시 요청하면 임시 PDF 링크를 제공해야 한다', async ({
  page,
}) => {
  await page.route('**/api/office/document**', route => {
    const request = route.request();
    if (request.postDataJSON()?.code !== 'trial') return route.fulfill({ status: 403 });
    return route.fulfill({ contentType: 'application/pdf', body: '%PDF-1.4' });
  });
  const { panel } = await openStation(page, '프린터');
  await panel.getByRole('button', { name: '회사 코드' }).click();
  const code = panel.getByLabel('회사 코드');
  const link = panel.getByRole('link', { name: 'PDF 열기' });
  await expect(code).toBeFocused();
  await code.fill('wrong');
  await code.press('Enter');
  await expect(panel.getByRole('alert')).toContainText('코드가 맞지 않아요');
  await expect(link).toHaveCount(0);
  await code.fill('trial');
  const submitted = page.waitForRequest('**/api/office/document**');
  await code.press('Enter');
  const request = await submitted;
  expect(request.method()).toBe('POST');
  expect(new URL(request.url()).search).toBe('');
  expect(request.headers()['content-type']).toContain('application/json');
  expect(request.postDataJSON()).toEqual({ code: 'trial' });
  await expect(link).toBeFocused();
  await expect(link).toHaveAttribute('href', /^blob:/);
  await expect(link).toHaveAttribute('target', '_blank');
});

test('게임 기록 계정이 없으면 게임기는 외부 링크 없이 준비 중 안내를 보여 주고 Escape로 닫혀야 한다', async ({
  page,
}) => {
  const { trigger, panel } = await openStation(page, '게임기');
  await expect(panel.getByRole('status')).toContainText('게임 기록을 모으고 있어요');
  await expect(panel.getByRole('link')).toHaveCount(0);
  await expect(panel.getByRole('button', { name: '닫기' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test.describe('세로로 든 사무실', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    contextOptions: { reducedMotion: 'reduce' },
  });
  test('세 물건을 직접 터치할 수 있고 인쇄된 종이는 선택한 공개 PDF를 가리켜야 한다', async ({
    page,
  }) => {
    await page.route('**/api/pdf/options/resume*', route =>
      route.fulfill({ json: [{ assetKey: 'resume-ko', locale: 'ko', href: '/office-test.pdf' }] }),
    );
    await page
      .context()
      .route('**/office-test.pdf', route =>
        route.fulfill({ contentType: 'application/pdf', body: '테스트 출력물' }),
      );
    await visitOffice(page);
    // 첫 구도에서 바인더 중앙, 왼쪽 게임기와 오른쪽 프린터를 차례로 누릅니다.
    for (const [x, y, name] of [
      [191, 422, '이력서'],
      [27, 436, '게임기'],
      [335, 382, '프린터'],
    ] as const) {
      await page.touchscreen.tap(x, y);
      const dialog = page.getByRole('dialog', { name });
      await expect(dialog).toBeVisible();
      if (name !== '프린터') {
        // 휴대폰에서 이력서는 창이 아니라 한 페이지로 보여, X 대신 돌아가는 화살표가 있습니다.
        const leave = name === '이력서' ? '돌아가기' : '닫기';
        await dialog.getByRole('button', { name: leave }).tap();
        await expect(dialog).toHaveCount(0);
        // 닫힌 뒤 다음 프레임에서 PlayCanvas가 원래 카메라와 클릭 광선을 복원합니다.
        await page.evaluate(
          () =>
            new Promise<void>(resolve =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
      }
    }
    const printer = page.getByRole('dialog', { name: '프린터' });
    await printer.getByRole('button', { name: '공개 이력서' }).tap();
    await printer.getByRole('button', { name: '한국어' }).tap();
    await expect(printer.getByRole('link', { name: 'PDF 다운로드' })).toBeVisible();
    const next = page.waitForEvent('download', { timeout: 6000 });
    await page.touchscreen.tap(187, 407);
    expect((await next).url()).toMatch(/\/office-test\.pdf$/);
  });
});
