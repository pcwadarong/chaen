import { expect, type Page, test } from '@playwright/test';

// 걷는 동안 계속 그립니다. GPU가 없는 환경에서도 제때 끝나게 화면을 줄입니다.
test.use({ viewport: { height: 360, width: 640 } });

/** 프레임 속도와 무관하게 게시판 앞 안내가 뜨는 순간 멈춥니다. */
const walkToBoard = async (page: Page) => {
  // 카메라가 캐릭터를 따라 돌지 않게 하고 광장에서 오른쪽 위로 걷습니다.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ko/test/village?time=morning&at=plaza');
  // 불러오는 화면은 첫 장면이 그려지면 사라집니다. 그 전에 누른 키는 듣지 않습니다.
  await expect(page.locator('section canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Loading 3D scene')).toHaveCount(0, { timeout: 30_000 });
  const entrance = page.getByRole('button', { name: '방명록 보기' });
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowUp');
  await expect(entrance).toBeVisible({ timeout: 30_000 });
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ArrowRight');
  return entrance;
};

test('게시판에서 E로 방명록을 열고 E로 쪽지를 쓰면 입력 중에는 움직이지 않고 물러난 뒤 같은 자리에서 걸어야 한다', async ({
  page,
}) => {
  test.slow();
  const entrance = await walkToBoard(page);
  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog', { name: '방명록' });
  await expect(dialog.getByRole('button', { name: '쪽지 쓰기' })).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('e');
  const content = page
    .getByRole('dialog', { name: '쪽지 쓰기' })
    .getByRole('textbox', { name: '방명록 내용' });
  await expect(content).toBeFocused();
  await content.pressSequentially('wasd e');
  await expect(content).toHaveValue('wasd e');
  await page.keyboard.press('Escape');
  await expect(content).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(entrance).toBeFocused();
  await page.keyboard.down('ArrowDown');
  await expect(entrance).toHaveCount(0, { timeout: 30_000 });
  await page.keyboard.up('ArrowDown');
});

test('손글씨체는 게시판 앞에 서면 받기 시작하고, 늦으면 기본 글꼴로 연 쪽지를 보는 동안 바꾸지 않아야 한다', async ({
  page,
}) => {
  test.slow();
  const entry = {
    author_blog_url: null,
    author_name: '손님',
    content: '잘 보고 갑니다',
    created_at: '2026-07-28T00:00:00.000Z',
    deleted_at: null,
    id: 'note',
    is_admin_author: false,
    is_content_masked: false,
    is_secret: false,
    parent_id: null,
    replies: [],
    updated_at: '2026-07-28T00:00:00.000Z',
  };
  await page.route('**/_action', route =>
    route.request().postDataJSON().name === 'getGuestbookThreadsPage'
      ? route.fulfill({
          json: {
            data: { items: [entry], nextCursor: null },
            errorCode: null,
            errorMessage: null,
            ok: true,
          },
        })
      : route.continue(),
  );
  let release!: () => void;
  const waiting = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route('**/typography/ownglyph-ryurue.*', async route => {
    await waiting;
    await route.continue();
  });
  const requested = page.waitForRequest('**/typography/ownglyph-ryurue.*');
  await walkToBoard(page);
  // 아직 방명록을 열지 않았습니다.
  await requested;

  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog', { name: '방명록' });
  await expect(dialog.getByRole('status')).toBeVisible();
  const note = dialog.getByText(entry.content);
  await expect(note).toBeVisible({ timeout: 30_000 });
  const before = await note.evaluate(node => getComputedStyle(node).fontFamily);
  expect(before).not.toContain('Ryurue');
  const arrived = page.waitForResponse('**/typography/ownglyph-ryurue.*');
  release();
  await arrived;
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(await note.evaluate(node => getComputedStyle(node).fontFamily)).toBe(before);

  // 다시 열면 받아 둔 손글씨로 바로 보입니다.
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.keyboard.press('e');
  await expect(note).toHaveCSS('font-family', /Ryurue/, { timeout: 30_000 });
});

test.describe('모바일 게시판', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('방명록을 연 채 가로로 돌리면 마을이 새 화면에 맞춰지고 게시판 앞에 머물러야 한다', async ({
    page,
  }) => {
    test.slow();
    const entrance = await walkToBoard(page);
    await entrance.tap();
    const dialog = page.getByRole('dialog', { name: '방명록' });
    await expect(dialog).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 });
    await expect
      .poll(() =>
        page
          .locator('section canvas')
          .evaluate((canvas: HTMLCanvasElement) => canvas.width / canvas.height),
      )
      .toBeGreaterThan(1);
    await dialog.getByRole('button', { name: '닫기', exact: true }).tap();
    await expect(entrance).toBeVisible();
  });

  test('방명록을 터치해 쪽지를 쓰면 바로 비밀글을 고를 수 있어야 한다', async ({ page }) => {
    test.slow();
    const entrance = await walkToBoard(page);
    await entrance.tap();
    const dialog = page.getByRole('dialog', { name: '방명록' });
    await dialog.getByRole('button', { name: '쪽지 쓰기' }).tap();
    const paper = page.getByRole('dialog', { name: '쪽지 쓰기' });
    const secret = paper.getByRole('checkbox', { name: '비밀글로 남기기' });
    await secret.tap();
    await expect(secret).toBeChecked();
    await paper.getByRole('button', { name: '게시판으로 돌아가기' }).tap();
    await dialog.getByRole('button', { name: '닫기', exact: true }).tap();
    await expect(dialog).toHaveCount(0);
    await expect(entrance).toBeVisible();
  });
});
