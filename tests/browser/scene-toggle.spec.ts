import { expect, test } from '@playwright/test';

test('3D 메뉴에서 기록을 골랐다면, 주소에서 자리가 지워진 뒤에도 글 화면은 기록으로 열려야 한다', async ({
  page,
}) => {
  await page.goto('/ko');
  await page
    .getByRole('navigation', { name: '화면 메뉴' })
    .getByRole('link', { name: '기록' })
    .click();
  await expect(page).toHaveURL(/\/ko\?from=articles$/);
  await page.locator('a[data-reading="false"]').click();
  await expect(page).toHaveURL(/\/ko\/articles$/);
});

for (const [name, page, scene] of [
  ['기록', '/ko/articles', /\/ko\/project\?lab=1&from=articles$/],
  // `at`은 그 자리에 서면 지워집니다.
  ['방명록', '/ko/guest', /\/ko\?from=guest$/],
] as const) {
  test(`${name}에서 3D로 갔다면, 토글을 다시 눌러 ${name}으로 돌아와야 한다`, async ({
    page: browser,
  }) => {
    await browser.goto(page);
    await browser.locator('a[data-reading="true"]').first().click();
    await expect(browser).toHaveURL(scene);

    await browser.locator('a[data-reading="false"]').click();
    await expect(browser).toHaveURL(new RegExp(`${page}$`));
  });
}
