import { expect, type Page, test } from '@playwright/test';

/**
 * 문서가 미리 받으라고 알린 글꼴 주소를 응답 헤더와 HTML에서 모읍니다.
 *
 * @param page 확인할 Playwright 페이지입니다.
 * @param path 열 경로입니다.
 * @returns 중복을 없앤 글꼴 주소 목록입니다.
 */
const collectFontPreloads = async (page: Page, path: string) => {
  const response = await page.goto(path);
  const linkHeader = (await response?.headerValue('link')) ?? '';
  const fromHeader = [...linkHeader.matchAll(/<([^>]+\.woff2)>/g)].map(([, href]) => href);
  const fromHtml = await page
    .locator('link[rel="preload"][as="font"]')
    .evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''));

  return [...new Set([...fromHeader, ...fromHtml])].sort();
};

test.describe('글꼴 미리 받기 범위', () => {
  for (const [path, expected] of [
    ['/en/articles', ['/fonts/sans-latin.v1.woff2']],
    ['/ko/articles', ['/fonts/sans-ko-core.v1.woff2', '/fonts/sans-latin.v1.woff2']],
    ['/ja/articles', ['/fonts/sans-jp-core.v1.woff2', '/fonts/sans-latin.v1.woff2']],
  ] as const) {
    test(`${path} 진입 시 그 언어의 첫 화면 조각만 미리 받아야 한다`, async ({ page }) => {
      expect(await collectFontPreloads(page, path)).toEqual(expected);
    });
  }

  test('한국어 화면에서는 일본어 글꼴 목록과 조각을 받지 않아야 한다', async ({ page }) => {
    const japaneseRequests: string[] = [];

    page.on('request', request => {
      if (request.url().includes('/fonts/sans-jp')) japaneseRequests.push(request.url());
    });

    await page.goto('/ko/articles');
    await page.waitForLoadState('networkidle');

    expect(japaneseRequests).toEqual([]);
  });
});
