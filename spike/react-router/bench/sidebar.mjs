// 글 상세의 왼쪽 목록과 관련 글이 언제 채워지는지 봅니다. 직접 열 때와 목록에서 눌러 들어갈 때를 나눠 확인합니다.
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const inspect = async (name, port, mode) => {
  const page = await browser.newPage({ locale: 'ko-KR', viewport: { height: 900, width: 1440 } });
  const logs = [];
  page.on('console', message => logs.push(`${message.type()}: ${message.text().slice(0, 200)}`));
  page.on('pageerror', error => logs.push(`pageerror: ${error.message.slice(0, 200)}`));
  page.on(
    'response',
    response =>
      /\.data|_action/.test(response.url()) &&
      logs.push(`${response.status()} ${response.url().split('/').slice(3).join('/')}`),
  );
  if (mode === 'direct') await page.goto(`http://127.0.0.1:${port}/ko/articles/sample-article-3`);
  else {
    await page.goto(`http://127.0.0.1:${port}/ko/articles`, { waitUntil: 'networkidle' });
    await page.locator('[data-article-list-item]').nth(2).click();
    await page.waitForURL(/sample-article-3$/);
  }
  const started = Date.now();
  const filled = async locator =>
    locator
      .first()
      .waitFor({ timeout: 8000 })
      .then(
        () => `${Date.now() - started}ms`,
        () => '8초 안에 안 뜸',
      );
  const [sidebar, related] = await Promise.all([
    filled(page.locator('aside a[href*="sample-article"]')),
    filled(page.locator('#related-articles-title')),
  ]);
  await page.screenshot({ path: `/tmp/chaen-shots/${name}-${mode}-sidebar.png` });
  const bones = await page
    .locator('aside')
    .first()
    .evaluate(node => node.innerText.slice(0, 80));
  await page.close();

  return { bones, logs, mode, name, related, sidebar };
};
const results = await Promise.all(
  [
    ['rr', 4310],
    ['next', 4311],
  ].flatMap(([name, port]) => ['direct', 'click'].map(mode => inspect(name, port, mode))),
);
console.log(JSON.stringify(results, null, 1));
await browser.close();
