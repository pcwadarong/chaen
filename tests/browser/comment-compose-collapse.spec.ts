import { expect, type Page, test } from '@playwright/test';

/** 프로필 입력 줄이 차지하는 실제 높이를 읽습니다. 접힘은 display가 아니라 높이 0이라 가시성 단정으로는 구분되지 않습니다. */
const readRevealHeight = (page: Page) =>
  page
    .locator('[data-compose-slot="reveal"]')
    .evaluate(element => Math.round(element.getBoundingClientRect().height));

test.describe('하단 고정 작성 폼 접힘', () => {
  test.beforeEach(async ({ page }) => {
    // 전환 애니메이션을 끄고 최종 상태만 단정합니다.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/ko/test/comment-compose');
    await expect(page.locator('form[data-compose-collapsible="true"]')).toBeVisible();
  });

  test('폼 밖에 포커스가 있고 본문이 비어 있으면 프로필 입력 줄을 접어 둔다', async ({ page }) => {
    await expect.poll(() => readRevealHeight(page)).toBe(0);
  });

  test('바깥에서 Tab으로 들어오면 닉네임부터 포커스되며 펼쳐지고 필수 입력을 순서대로 지나 본문에 닿는다', async ({
    page,
  }) => {
    await page.getByRole('button', { name: '바깥 버튼' }).focus();

    await page.keyboard.press('Tab');
    await expect(page.getByLabel('닉네임')).toBeFocused();
    await expect.poll(() => readRevealHeight(page)).toBeGreaterThan(0);

    await page.keyboard.press('Tab');
    await expect(page.getByLabel('비밀번호')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByLabel('홈페이지')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByLabel('방명록 내용')).toBeFocused();
    await expect.poll(() => readRevealHeight(page)).toBeGreaterThan(0);
  });

  test('본문을 쓴 뒤 포커스가 폼 밖으로 나가도 펼친 상태를 유지한다', async ({ page }) => {
    await page.getByLabel('방명록 내용').fill('안녕하세요');
    await page.getByRole('button', { name: '바깥 버튼' }).focus();

    await expect.poll(() => readRevealHeight(page)).toBeGreaterThan(0);
  });

  test('본문을 비운 채 포커스가 폼 밖으로 나가면 다시 접는다', async ({ page }) => {
    await page.getByLabel('닉네임').focus();
    await expect.poll(() => readRevealHeight(page)).toBeGreaterThan(0);

    await page.getByRole('button', { name: '바깥 버튼' }).focus();

    await expect.poll(() => readRevealHeight(page)).toBe(0);
  });

  test('접힌 빈 폼을 포커스 없이 제출하면 제출을 막고 닉네임으로 포커스를 옮기며 펼친다', async ({
    page,
  }) => {
    // iOS Safari처럼 버튼 탭이 포커스를 옮기지 않는 경로를 흉내 냅니다.
    await page
      .getByRole('button', { name: '전송' })
      .evaluate(button => (button as HTMLButtonElement).click());

    await expect(page.getByLabel('닉네임')).toBeFocused();
    await expect.poll(() => readRevealHeight(page)).toBeGreaterThan(0);
    await expect(page.getByTestId('comment-compose-submit-count')).toHaveText('submitCount:0');
  });
});
