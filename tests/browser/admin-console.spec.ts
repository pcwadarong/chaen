import { expect, type Page, test } from '@playwright/test';

const GALLERY = '/ko/test/admin-console';

test('갤러리에서 관을 고르면 새로고침 없이 그 관과 볼 수 있는 사람이 보여야 한다', async ({
  page,
}) => {
  await page.goto(GALLERY);
  const bar = page.getByRole('group', { name: '보는 관' });

  await bar.getByRole('button', { name: 'Photography' }).click();
  await expect(bar.getByRole('button', { name: 'Photography' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: /^Photography 볼 수 있는 사람/ })).toHaveText(
    '누구나',
  );

  await bar.getByRole('button', { name: 'Illustration' }).click();
  await expect(page.getByRole('button', { name: /^Illustration 볼 수 있는 사람/ })).toHaveText(
    '아무도',
  );

  await page.goBack();
  await expect(bar.getByRole('button', { name: 'Photography' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('관을 볼 수 있는 사람을 펼치면 지금 값이 골라져 있고 화면 안에 보여야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto(`${GALLERY}?hall=photo`);
  await page.getByRole('button', { name: /^Photography 볼 수 있는 사람/ }).click();

  await expect(page.getByRole('button', { exact: true, name: '누구나' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: '코드를 받은 사람' })).toBeInViewport({ ratio: 1 });
  const panel = await page.getByRole('button', { exact: true, name: '누구나' }).boundingBox();
  expect(panel?.x).toBeGreaterThanOrEqual(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});

test('작품을 열었다가 닫으면 보던 관으로 돌아가야 한다', async ({ page }) => {
  await page.goto(`${GALLERY}?hall=photo`);
  await page.getByRole('button', { exact: true, name: '왼쪽 벽 1, Photography 1 열기' }).click();
  await expect(page.getByRole('article', { name: 'Photography 1' })).toBeVisible();

  await page.getByRole('button', { name: '닫기' }).click();
  await expect(page.getByRole('group', { name: '보는 관' })).toBeVisible();
  await expect(page).toHaveURL(/hall=photo$/);
});

const TICKET = {
  code: 'ABCDE-12345',
  documents: null,
  enabled: true,
  expiresOn: '2027-01-11',
  expiresTime: null,
  grants: [{ artworkIds: null, hallId: 'commission' }],
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  label: 'A 회사',
  passSecret: '',
};

const LOAD_DELAY_MS = 800;

/** 화면을 연 뒤 다른 화면이 코드의 볼 수 있는 작품을 바꾼 서버입니다. 옛 번호의 목록 저장은 막습니다. */
const serveChangedGallery = async (page: Page) => {
  let state = {
    artworks: [],
    halls: {
      commission: { enabled: true },
      illustration: { enabled: false },
      photo: { enabled: true, isPublic: true },
      portfolio: { enabled: true },
    },
    photos: [],
    placements: {},
    revision: 2,
    tickets: [
      { ...TICKET, grants: [...TICKET.grants, { artworkIds: null, hallId: 'illustration' }] },
    ],
    version: 1,
  };

  await page.route('**/_action', async route => {
    const { args, name } = route.request().postDataJSON();
    if (name === 'loadPhotos') {
      await route.fulfill({ json: { data: [], errorMessage: null, ok: true } });
      return;
    }

    // 불러오는 동안의 화면을 볼 수 있게 늦게 답합니다.
    if (name === 'loadGalleryState') await new Promise(done => setTimeout(done, LOAD_DELAY_MS));
    const input = args[0]?.value;
    const isList = name === 'savePlacement' || input?.patch?.grants;
    if (isList && input.revision !== state.revision) {
      await route.fulfill({
        json: { data: null, errorCode: 'GALLERY_STALE', errorMessage: '바뀌었어요', ok: false },
      });
      return;
    }
    if (name === 'updateTicket') {
      state = {
        ...state,
        revision: state.revision + 1,
        tickets: [{ ...state.tickets[0], ...input.patch }],
      };
    }
    await route.fulfill({ json: { data: state, errorMessage: null, ok: true } });
  });
};

test('다른 화면이 먼저 바꾼 코드를 고치면, 창 안에서 묻고 적던 이름은 남긴 채 최신 목록에서 다시 고르게 해야 한다', async ({
  page,
}) => {
  await serveChangedGallery(page);
  await page.goto(`${GALLERY}?screen=access`);
  await page.getByRole('button', { exact: true, name: 'A 회사' }).click();
  const dialog = page.getByRole('dialog');
  const photoSwitch = dialog.getByRole('switch', { name: 'Photography 열기' });
  const illustrationSwitch = dialog.getByRole('switch', { name: 'Illustration 열기' });

  await dialog.getByLabel('받는 사람').fill('B 회사');
  await photoSwitch.click();
  await dialog.getByRole('button', { exact: true, name: '저장' }).click();
  await expect(dialog.getByRole('alert')).toContainText('다른 화면에서 바뀐 내용이 있어요');
  await expect(illustrationSwitch).not.toBeChecked();

  await dialog.getByRole('button', { name: '최신 내용 불러오기' }).click();
  await expect(dialog.getByRole('button', { name: '불러오는 중' })).toBeDisabled();
  await expect(illustrationSwitch).toBeChecked();
  await expect(photoSwitch).not.toBeChecked();
  await expect(dialog.getByLabel('받는 사람')).toBeFocused();
  await expect(dialog.getByLabel('받는 사람')).toHaveValue('B 회사');

  await photoSwitch.click();
  await dialog.getByRole('button', { exact: true, name: '저장' }).click();
  await expect(dialog).toBeHidden();
});

test('다른 화면이 바꾼 뒤에도 코드 이름은 묻지 않고 저장해야 한다', async ({ page }) => {
  await serveChangedGallery(page);
  await page.goto(`${GALLERY}?screen=access`);
  await page.getByRole('button', { exact: true, name: 'A 회사' }).click();
  await page.getByLabel('받는 사람').fill('B 회사');
  await page.getByRole('dialog').getByRole('button', { exact: true, name: '저장' }).click();

  await expect(page.getByRole('button', { exact: true, name: 'B 회사' })).toBeVisible();
});

test('다른 화면이 바꾼 뒤 사진 자리를 옮기면, 최신 내용을 불러올 버튼이 보여야 한다', async ({
  page,
}) => {
  await serveChangedGallery(page);
  await page.goto(`${GALLERY}?hall=photo`);
  await page.getByRole('button', { name: '자리 바꾸기' }).click();
  await page.getByRole('button', { name: '왼쪽 벽 1, Photography 1 고르기' }).click();
  await page.getByRole('button', { name: '벽에서 내리기' }).click();

  const load = page.getByRole('button', { name: '최신 내용 불러오기' });
  await expect(load).toBeInViewport({ ratio: 1 });
  await load.click();
  await expect(page.getByText('최신 내용을 불러왔어요')).toBeVisible();
});

test('코드를 끄는 저장이 끝나기 전에 연 창은, 다른 화면의 변경이 도착해도 적던 이름을 남겨야 한다', async ({
  page,
}) => {
  await serveChangedGallery(page);
  let finish = () => {};
  const held = new Promise<void>(resolve => (finish = resolve));
  await page.route('**/_action', async route => {
    await held;
    await route.fallback();
  });
  await page.goto(`${GALLERY}?screen=access`);
  await page.getByRole('switch').first().click();
  await page.getByRole('button', { exact: true, name: 'A 회사' }).click();
  const label = page.getByLabel('받는 사람');
  await label.fill('B 회사');

  const saved = page.waitForResponse('**/_action');
  finish();
  await saved;
  await expect(page.getByRole('switch', { includeHidden: true }).first()).toBeEnabled();
  await expect(label).toHaveValue('B 회사');
});

test('되살리기에 실패하면, 알림이 창에 가려지지 않고 창을 둔 채 닫을 수 있어야 한다', async ({
  page,
}) => {
  await page.route('**/_action', route =>
    route.fulfill({ json: { data: null, errorMessage: '저장하지 못했어요', ok: false } }),
  );
  await page.goto(`${GALLERY}?screen=access`);
  await page.getByRole('button', { name: /^아카이브/ }).click();
  await page.getByRole('button', { name: 'B 회사 되살리기' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { exact: true, name: '되살리기' }).click();

  const toast = page.getByRole('alert').filter({ hasText: '저장하지 못했어요' });
  // 창에 가려져 있으면 누를 수 없어 실패합니다.
  await toast.getByRole('button', { name: '알림 닫기' }).click();
  await expect(toast).toBeHidden();
  await expect(dialog).toBeVisible();
});

test('코드에 PDF를 붙이면, 파일을 먼저 올리고 그 파일이 적힌 코드를 저장해야 한다', async ({
  page,
}) => {
  await serveChangedGallery(page);
  const uploads: string[] = [];
  await page.route('**/api/pdf/attachments', route => {
    uploads.push(route.request().method());
    return route.fulfill({ json: { id: '22222222-2222-4222-8222-222222222222' } });
  });
  await page.goto(`${GALLERY}?screen=access`);
  await page.getByRole('button', { exact: true, name: 'A 회사' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('switch', { name: '이력서와 포트폴리오 받기' }).click();
  await expect(dialog.getByText('기본 파일')).toHaveCount(2);
  await dialog
    .getByLabel('이력서 PDF 첨부')
    .setInputFiles({ buffer: Buffer.from('%PDF-1.7'), mimeType: 'application/pdf', name: 'a.pdf' });
  await expect(dialog.getByText('a.pdf')).toBeVisible();
  expect(uploads).toEqual([]);

  const saving = page.waitForRequest(
    request => request.url().endsWith('/_action') && request.postDataJSON().name === 'updateTicket',
  );
  await dialog.getByRole('button', { exact: true, name: '저장' }).click();
  expect(JSON.stringify((await saving).postDataJSON())).toContain(
    '"resume":{"id":"22222222-2222-4222-8222-222222222222","name":"a.pdf"}',
  );
  expect(uploads).toEqual(['POST']);
});

test('폰에서 이름이 긴 PDF를 붙여도, 스위치와 바꾸기 버튼이 화면 안에 남아야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto(`${GALLERY}?screen=access`);
  await page.getByRole('button', { exact: true, name: 'A 회사' }).click();
  const dialog = page.getByRole('dialog');
  const toggle = dialog.getByRole('switch', { name: '이력서와 포트폴리오 받기' });
  await toggle.click();
  await dialog.getByLabel('이력서 PDF 첨부').setInputFiles({
    buffer: Buffer.from('%PDF-1.7'),
    mimeType: 'application/pdf',
    name: `${'이름이 아주 긴 회사 '.repeat(6)}이력서.pdf`,
  });

  await expect(toggle).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole('button', { name: '이력서 파일 바꾸기' })).toBeInViewport({
    ratio: 1,
  });
});
