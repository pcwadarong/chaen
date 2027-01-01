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

const actions = { 이력서: '이력서 읽기' };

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
  // 주소 전환 후 본문이 실제로 키보드 입력을 받는 시점에 닫습니다.
  await expect(page.getByRole('region', { name: '이력서' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(action).toBeFocused();
});

test('이력서 끝까지 키보드로 읽고 Escape로 닫으면 이력서 버튼에 포커스가 돌아와야 한다', async ({
  page,
}) => {
  const { trigger, panel } = await openStation(page, '이력서');
  const title = panel.getByRole('heading', { name: '이력서', level: 1 });
  const last = panel.getByRole('heading', { name: '작업 기록 20' });
  await expect(panel.getByRole('link', { name: '프로젝트 보기' })).toHaveCount(0);
  await expect(title).toBeInViewport();
  await expect(last).not.toBeInViewport();
  await expect(panel.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('End');
  await expect(last).toBeInViewport();
  await expect(title).not.toBeInViewport();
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

test('안내 쪽지를 뽑은 뒤 앞으로 가기로 이력서를 다시 열었다 닫으면, 다시 출력할 수 있어야 한다', async ({
  page,
}) => {
  const { panel } = await openStation(page, '이력서');
  await page.goBack();
  await expect(panel).toHaveCount(0);
  const print = page.getByRole('button', { name: '프린터 출력하기' });
  await print.press('Enter');
  const note = page.getByRole('status').filter({ hasText: '박채원' });
  await expect(note).toHaveCount(1);
  await page.goForward();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(note).toHaveCount(0);
  await print.press('Enter');
  await expect(note).toHaveCount(1);
});

test('프린터는 버튼 하나로 창 없이 쪽지를 뽑고, 받을 문서를 묻지 않으며, Escape로 그 버튼에 돌아와야 한다', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/api/pdf/')) requests.push(request.url());
  });
  await visitOffice(page);
  const print = page.getByRole('button', { name: '프린터 출력하기' });
  await tabTo(page, print);
  await page.keyboard.press('Enter');
  const note = page.getByRole('status').filter({ hasText: '박채원' });
  await expect(note).toContainText('책상 위 노트');
  await expect(note).toContainText('연구실');
  await expect(note).toContainText('서랍 두 번째 줄 세 번째 칸');
  await expect(note).toBeFocused();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: '닫기', exact: true })).toBeFocused();
  expect(requests).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(note).toHaveCount(0);
  await expect(print).toBeFocused();
});

/** 서랍을 열고, 코드를 넣을 때마다 서버가 차례로 줄 답을 정합니다. */
const openDrawer = async (page: Page, answers: { documents: object[]; error?: string }[]) => {
  let documents: object[] = [];
  await page.route('**/api/pdf/options**', route => route.fulfill({ json: documents }));
  await page.route('**/_action', async route => {
    if (route.request().postDataJSON().name !== 'enterGallery') return route.fallback();
    const { documents: next, error } = answers.shift()!;
    documents = next;
    await route.fulfill({
      json: { data: error ? null : '/ko/resume', errorMessage: error ?? null, ok: !error },
    });
  });
  await visitOffice(page);
  const trigger = page.getByRole('button', { name: '서랍 열기', exact: true });
  await tabTo(page, trigger);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: '이력서와 포트폴리오 PDF' });
  const code = dialog.getByLabel('받으신 코드를 넣어주세요');
  await expect(code).toBeFocused();

  return { code, dialog, trigger };
};

test('서랍에서 맞는 코드를 넣으면, 페이지를 옮기지 않고 그 창에서 파일을 받고 Escape로 돌아와야 한다', async ({
  page,
}) => {
  const { code, dialog, trigger } = await openDrawer(page, [
    { documents: [], error: '코드를 다시 확인해주세요.' },
    { documents: [] },
    {
      documents: [
        {
          files: [{ fileName: 'resume.pdf', href: '/api/pdf/resume', locale: null }],
          kind: 'resume',
        },
        {
          files: [
            { fileName: 'kr.pdf', href: '/api/pdf/file/portfolio-ko', locale: 'ko' },
            { fileName: 'en.pdf', href: '/api/pdf/file/portfolio-en', locale: 'en' },
          ],
          kind: 'portfolio',
        },
      ],
    },
  ]);

  await code.fill('WRONG-WRONG');
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('alert')).toHaveText('코드를 다시 확인해주세요.');
  await expect(code).toBeFocused();
  // 작품만 여는 코드는 맞는 코드여도 받을 파일이 없습니다.
  await code.fill('ABCDE-12345');
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('alert')).toHaveText('이 코드로 받을 수 있는 파일이 없어요.');
  await code.fill('FGHJK-67890');
  await page.keyboard.press('Enter');

  const resume = dialog.getByRole('link', { name: '이력서 받기' });
  await expect(resume).toBeFocused();
  await expect(resume).toHaveAttribute('href', '/api/pdf/resume');
  await expect(dialog.getByRole('link', { name: '포트폴리오 국문 받기' })).toBeVisible();
  await expect(page).toHaveURL(/\/ko\/test\/office\?/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test.describe('세로로 든 사무실', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    contextOptions: { reducedMotion: 'reduce' },
  });
  test('이력서와 게임기를 터치했을 때 이력서만 열리고, 출력한 쪽지는 종이 바깥을 눌렀을 때만 닫혀야 한다', async ({
    page,
  }) => {
    await visitOffice(page);
    /** 창이 닫힌 뒤 다음 프레임에서 PlayCanvas가 원래 카메라와 클릭 광선을 복원합니다. */
    const settle = () =>
      page.evaluate(
        () =>
          new Promise<void>(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
    await page.touchscreen.tap(177, 405);
    const resume = page.getByRole('dialog', { name: '이력서' });
    await expect(resume).toBeVisible();
    // 휴대폰에서 이력서는 창이 아니라 한 페이지로 보여, X 대신 돌아가는 화살표가 있습니다.
    await resume.getByRole('button', { name: '돌아가기' }).tap();
    await expect(resume).toHaveCount(0);
    await settle();
    // 기본 카메라는 인물을 따라갑니다. 시야를 넓혀 양쪽 탁자를 함께 보고 누릅니다.
    await page.mouse.move(195, 340);
    await page.mouse.wheel(0, 390);
    await settle();
    await page.touchscreen.tap(35, 425);
    await settle();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.touchscreen.tap(331, 395);
    const note = page.getByRole('status').filter({ hasText: '박채원' });
    await expect(note).toHaveCount(1);
    await settle();
    await page.touchscreen.tap(195, 422);
    await expect(note).toHaveCount(1);
    await page.touchscreen.tap(195, 700);
    await expect(note).toHaveCount(0);
  });
});
