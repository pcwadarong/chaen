import { expect, test } from '@playwright/test';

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
