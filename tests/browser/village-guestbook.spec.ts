import { expect, type Page, test } from '@playwright/test';

/** 프레임 속도와 무관하게 게시판 앞 안내가 뜨는 순간 멈춥니다. */
const walkToBoard = async (page: Page) => {
  // 카메라가 캐릭터를 따라 돌지 않게 하고 광장에서 왼쪽 위로 걷습니다.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ko/test/village?time=morning');
  await expect(page.getByRole('button', { name: '소리', exact: true })).toBeVisible({
    timeout: 30_000,
  });
  const entrance = page.getByRole('button', { name: '방명록 보기' });
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('ArrowUp');
  await expect(entrance).toBeVisible({ timeout: 30_000 });
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ArrowLeft');
  return entrance;
};

test('게시판에서 E로 방명록을 열면 입력 중에는 움직이지 않고 닫은 뒤 같은 자리에서 걸어야 한다', async ({
  page,
}) => {
  test.slow();
  const entrance = await walkToBoard(page);
  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog', { name: '마을 방명록' });
  await dialog.getByRole('button', { name: '안부 남기기' }).click();
  const content = dialog.getByRole('textbox', { name: '방명록 내용' });
  await content.pressSequentially('wasd e');
  await expect(content).toHaveValue('wasd e');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(entrance).toBeFocused();
  await page.keyboard.down('ArrowDown');
  await expect(entrance).toHaveCount(0, { timeout: 30_000 });
  await page.keyboard.up('ArrowDown');
});

test.describe('모바일 게시판', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('방명록을 연 채 가로로 돌리면 마을과 이름표가 새 화면에 맞춰지고 게시판 앞에 머물러야 한다', async ({
    page,
  }) => {
    test.slow();
    const entrance = await walkToBoard(page);
    await entrance.tap();
    const dialog = page.getByRole('dialog', { name: '마을 방명록' });
    await expect(dialog).toBeVisible();
    const label = page.getByText('아틀리에 (준비 중)', { exact: true });
    const before = await label.evaluate(node => node.getBoundingClientRect().x);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect
      .poll(() => label.evaluate(node => node.getBoundingClientRect().x))
      .not.toBe(before);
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

  test('방명록을 터치해 열면 같은 창에서 비밀글을 선택하고 작성을 취소할 수 있어야 한다', async ({
    page,
  }) => {
    test.slow();
    const entrance = await walkToBoard(page);
    await entrance.tap();
    const dialog = page.getByRole('dialog', { name: '마을 방명록' });
    await dialog.getByRole('button', { name: '안부 남기기' }).tap();
    await dialog.getByText('비밀글', { exact: true }).tap();
    await expect(dialog.getByRole('checkbox', { name: '비밀글' })).toBeChecked();
    await dialog.getByRole('button', { name: '취소' }).tap();
    await expect(dialog.getByRole('button', { name: '안부 남기기' })).toBeFocused();
    await dialog.getByRole('button', { name: '닫기', exact: true }).tap();
    await expect(dialog).toHaveCount(0);
    await expect(entrance).toBeVisible();
  });
});
