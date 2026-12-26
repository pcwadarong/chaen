import { expect, test } from '@playwright/test';

const GLB_REQUEST_PATTERN = /\.glb(\?|$)/;

test.describe('3D 자산 프리로드 범위', () => {
  for (const path of ['/ko/articles', '/ko/resume']) {
    test(`3D를 렌더하지 않는 ${path} 진입 시 GLB 요청이 하나도 나가지 않아야 한다`, async ({
      page,
    }) => {
      const glbRequests: string[] = [];
      page.on('request', request => {
        if (GLB_REQUEST_PATTERN.test(request.url())) glbRequests.push(request.url());
      });

      await page.goto(path);
      await page.waitForLoadState('networkidle');

      expect(glbRequests).toEqual([]);
    });
  }
});
