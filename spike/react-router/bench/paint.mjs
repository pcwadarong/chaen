// 글 상세에서 첫 화면에 실제로 무엇이 보이는지 시간 순서로 남깁니다. 측정 조건은 measure.mjs와 같습니다.
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
for (const [name, port] of [
  ['next', 4411],
  ['rr', 4410],
]) {
  for (const warm of [true, false]) {
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      locale: 'ko-KR',
      viewport: { height: 844, width: 390 },
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      downloadThroughput: (10 * 1024 * 1024) / 8,
      latency: 40,
      offline: false,
      uploadThroughput: (5 * 1024 * 1024) / 8,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(() => {
      window.__seen = {};
      const mark = key => (window.__seen[key] ??= Math.round(performance.now()));
      const look = () => {
        if (document.querySelector('article h1')) mark('제목이 문서에 있음');
        if (document.querySelector('article pre')) mark('본문이 문서에 있음');
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      new PerformanceObserver(list =>
        list
          .getEntries()
          .forEach(
            entry =>
              (window.__seen[`LCP ${Math.round(entry.startTime)}ms`] =
                `${entry.element?.tagName} ${entry.element?.textContent.slice(0, 30)}`),
          ),
      ).observe({ buffered: true, type: 'largest-contentful-paint' });
    });
    await page.goto(`https://127.0.0.1:${port}/ko/articles/sample-article-1`, {
      waitUntil: 'networkidle',
    });
    if (!warm) {
      const result = await page.evaluate(() => ({
        ...window.__seen,
        FCP: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),
        requests: performance
          .getEntriesByType('resource')
          .filter(entry => entry.startTime < 600 && /font|css|\.js|woff/.test(entry.name))
          .map(
            entry =>
              `${Math.round(entry.startTime)}~${Math.round(entry.responseEnd)} ${Math.round(entry.encodedBodySize / 1024)}KB ${entry.name.split('/').pop().slice(0, 40)}`,
          ),
      }));
      console.log(name, JSON.stringify(result, null, 1));
    }
    await context.close();
  }
}
await browser.close();
