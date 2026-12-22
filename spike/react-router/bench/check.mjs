// 화면, 콘솔 오류, 화면 이동을 두 앱에서 똑같이 확인합니다.
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const run = async (name, port) => {
  const results = [];
  for (const [device, viewport] of [
    ['desktop', { height: 900, width: 1440 }],
    ['mobile', { height: 844, width: 390 }],
  ]) {
    const page = await browser.newPage({ locale: 'ko-KR', viewport });
    const errors = [];
    page.on(
      'console',
      message => message.type() === 'error' && errors.push(message.text().slice(0, 300)),
    );
    page.on('pageerror', error => errors.push(`pageerror ${error.message.slice(0, 300)}`));
    await page.goto(`http://127.0.0.1:${port}/ko/articles`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `/tmp/chaen-shots/${name}-${device}-list.png` });
    const before = await page.locator('[data-article-list-item]').count();
    await page.locator('[data-article-list-item]').first().click();
    await page.waitForURL(/sample-article-1$/);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: `/tmp/chaen-shots/${name}-${device}-detail.png` });
    const title = await page.title();
    const codeBlocks = await page.locator('pre').count();
    await page.goBack();
    await page.waitForURL(/articles$/);
    results.push({ before, codeBlocks, device, errors: [...new Set(errors)], name, title });
    await page.close();
  }

  return results;
};
console.log(
  JSON.stringify((await Promise.all([run('rr', 4310), run('next', 4311)])).flat(), null, 1),
);
await browser.close();
