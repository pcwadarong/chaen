import { expect, type Page, test } from '@playwright/test';

/** 접힘은 display가 아니라 높이 0이라, 보이는지가 아니라 실제 높이를 읽습니다. */
const readRevealHeight = (page: Page) =>
  page
    .locator('[data-note-reveal]')
    .evaluate(element => Math.round(element.getBoundingClientRect().height));

test.describe('방명록 쪽지', () => {
  test.beforeEach(async ({ page }) => {
    // 전환을 끄고 마지막 모습만 봅니다.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/ko/test/guestbook');
    await expect(page.getByLabel('방명록 내용')).toBeVisible();
  });

  test('쓰기 전이라면 한 줄로 접혀 있고, 누르면 닉네임과 비밀번호가 열려야 한다', async ({
    page,
  }) => {
    await expect.poll(() => readRevealHeight(page)).toBe(0);
    await page.getByLabel('방명록 내용').click();
    await expect.poll(() => readRevealHeight(page)).toBeGreaterThan(0);

    await page.getByRole('heading', { name: '안부게시판' }).click();
    await expect.poll(() => readRevealHeight(page)).toBe(0);
  });

  test('Tab으로 들어오면, 본문과 닉네임, 비밀번호, 도구를 차례로 지나 전송에 닿아야 한다', async ({
    page,
  }) => {
    const content = page.getByLabel('방명록 내용');
    await content.focus();
    for (const next of [
      page.getByLabel('닉네임'),
      page.getByLabel('비밀번호'),
      page.getByRole('button', { name: '홈페이지 남기기' }),
      page.getByRole('checkbox', { name: '비밀글로 남기기' }),
      page.getByRole('button', { name: '전송' }),
    ]) {
      await page.keyboard.press('Tab');
      await expect(next).toBeFocused();
    }
    await expect.poll(() => readRevealHeight(page)).toBeGreaterThan(0);
  });

  test('서명 칸 사이를 Tab으로 이동하면 현재 입력란의 초점선만 보여야 한다', async ({ page }) => {
    await page.getByLabel('방명록 내용').focus();
    const nickname = page.getByLabel('닉네임');
    const password = page.getByLabel('비밀번호');
    await page.keyboard.press('Tab');
    await expect(nickname).toBeFocused();
    await expect(nickname).not.toHaveCSS('outline-style', 'none', { timeout: 1500 });
    await page.keyboard.press('Tab');
    await expect(password).toBeFocused();
    await expect(password).not.toHaveCSS('outline-style', 'none', { timeout: 1500 });
    await expect(nickname).toHaveCSS('outline-style', 'none');
  });

  test('본문을 쓴 뒤라면, 다른 곳을 눌러도 접히지 않아야 한다', async ({ page }) => {
    await page.getByLabel('방명록 내용').fill('안녕하세요');
    await page.getByRole('heading', { name: '안부게시판' }).click();

    await expect(page.getByLabel('방명록 내용')).not.toBeFocused();
    await expect.poll(() => readRevealHeight(page)).toBeGreaterThan(0);
  });

  test('접힌 빈 쪽지를 보내면, 보내지 않고 본문에 커서를 두며 펼쳐야 한다', async ({ page }) => {
    // iOS Safari처럼 버튼을 눌러도 초점이 옮겨지지 않는 경우를 흉내 냅니다.
    await page
      .getByRole('button', { name: '전송' })
      .evaluate(button => (button as HTMLButtonElement).click());

    await expect(page.getByLabel('방명록 내용')).toBeFocused();
    await expect.poll(() => readRevealHeight(page)).toBeGreaterThan(0);
  });
});
