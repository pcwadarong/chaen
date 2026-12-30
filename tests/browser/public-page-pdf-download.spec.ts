import { expect, type Page, test } from '@playwright/test';

test.describe.configure({ mode: 'serial' });
test.setTimeout(60_000);

const mockPdfOptions = async (page: Page) => {
  await page.route('**/api/pdf/options/**', async route => {
    const requestUrl = new URL(route.request().url());

    if (requestUrl.pathname.includes('/resume')) {
      await route.fulfill({
        body: JSON.stringify([
          {
            assetKey: 'resume-ko',
            fileName: 'ParkChaewon-Resume-ko.pdf',
            href: '/api/pdf/file/resume-ko?source=resume-page',
            locale: 'ko',
          },
        ]),
        contentType: 'application/json',
        status: 200,
      });
      return;
    }

    await route.fulfill({
      body: JSON.stringify([]),
      contentType: 'application/json',
      status: 200,
    });
  });
};

/**
 * 공개 resume route에서는 header action의 PDF 다운로드가 준비되면 실제 다운로드 옵션 팝오버를 열 수 있어야 한다.
 */
test('이력서 공개 페이지가 로드되면, header는 PDF 다운로드 액션을 열 수 있어야 한다', async ({
  page,
}) => {
  await mockPdfOptions(page);
  await page.goto('/ko/resume', { waitUntil: 'domcontentloaded' });
  await page.waitForResponse(
    response => response.url().includes('/api/pdf/options/resume') && response.ok(),
  );

  const triggerButton = page.getByRole('button', { name: '다운로드' });

  await expect(triggerButton).toBeEnabled();
  await triggerButton.click();

  await expect(page.getByRole('dialog', { name: '다운로드' })).toBeVisible();
  await expect(page.getByRole('link', { name: /KO ParkChaewon-Resume-ko\.pdf/ })).toHaveAttribute(
    'href',
    '/api/pdf/file/resume-ko?source=resume-page',
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('dialog', { name: '다운로드' })).toBeInViewport({ ratio: 1 });
});

/** 사이트가 곧 포트폴리오라 프로젝트 화면은 PDF를 따로 주지 않습니다. */
test('프로젝트 공개 페이지는 포트폴리오 PDF를 조회하거나 받는 버튼을 보여 주지 않아야 한다', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/api/pdf/')) requests.push(request.url());
  });
  await page.goto('/ko/project', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: '프로젝트 아카이브', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /포트폴리오/ })).toHaveCount(0);
  expect(requests).toEqual([]);
});
