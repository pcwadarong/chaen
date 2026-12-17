// 실행마다 새 브라우저 상태로 열고, 두 앱의 순서를 번갈아 바꿉니다.
import { chromium } from '@playwright/test';

const RUNS = Number(process.env.RUNS ?? 15);
const apps = [
  ['next', 4411],
  ['rr', 4410],
];
const pages = [
  ['목록', '/ko/articles'],
  ['상세', '/ko/articles/sample-article-1'],
];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

const visit = async (port, path) => {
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
  const types = new Map();
  const bytes = {};
  cdp.on('Network.responseReceived', event => types.set(event.requestId, event.type));
  cdp.on('Network.loadingFinished', event => {
    const type = types.get(event.requestId) ?? 'Other';
    bytes[type] = (bytes[type] ?? 0) + event.encodedDataLength;
  });
  await page.addInitScript(() => {
    window.__m = { blocking: 0, lcp: 0 };
    new PerformanceObserver(list =>
      list.getEntries().forEach(entry => (window.__m.lcp = entry.startTime)),
    ).observe({ buffered: true, type: 'largest-contentful-paint' });
    new PerformanceObserver(list =>
      list.getEntries().forEach(entry => (window.__m.blocking += Math.max(0, entry.duration - 50))),
    ).observe({ buffered: true, type: 'longtask' });
  });
  await page.goto(`https://127.0.0.1:${port}${path}`, { waitUntil: 'networkidle' });
  const timing = await page.evaluate(() => ({
    blocking: window.__m.blocking,
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
    lcp: window.__m.lcp,
    ttfb: performance.getEntriesByType('navigation')[0].responseStart,
  }));
  const loaded = { ...bytes }; // 글을 누르기 전까지 받은 양만 첫 화면 용량으로 셉니다.
  let click = null;
  if (path === '/ko/articles') {
    click = await page.evaluate(
      () =>
        new Promise(resolve => {
          const started = performance.now();
          const tick = () =>
            /sample-article-2$/.test(location.pathname) && document.querySelector('article h1')
              ? resolve(performance.now() - started)
              : requestAnimationFrame(tick);
          document.querySelectorAll('[data-article-list-item]')[1].click();
          tick();
        }),
    );
  }
  await context.close();

  return {
    ...timing,
    click,
    css: loaded.Stylesheet ?? 0,
    font: loaded.Font ?? 0,
    html: loaded.Document ?? 0,
    js: loaded.Script ?? 0,
  };
};

const samples = new Map();
for (const [, port] of apps) for (const [, path] of pages) await visit(port, path); // 서버와 프록시 캐시를 데웁니다.
for (let run = 0; run < RUNS; run += 1) {
  for (const [label, path] of pages) {
    for (const [name, port] of run % 2 ? apps : [...apps].reverse()) {
      const key = `${label} ${name}`;
      samples.set(key, [...(samples.get(key) ?? []), await visit(port, path)]);
    }
  }
}
const pick = (rows, key, q) => {
  const values = rows
    .map(row => row[key])
    .filter(value => value !== null && value !== undefined)
    .sort((a, b) => a - b);

  return values.length ? Math.round(values[Math.floor((values.length - 1) * q)]) : null;
};
for (const [key, rows] of [...samples].sort()) {
  console.log(key, `n=${rows.length}`);
  for (const metric of ['ttfb', 'fcp', 'lcp', 'blocking', 'click'])
    console.log(
      `  ${metric.padEnd(9)} 중앙값 ${pick(rows, metric, 0.5)}ms (25~75%: ${pick(rows, metric, 0.25)}~${pick(rows, metric, 0.75)})`,
    );
  for (const metric of ['html', 'js', 'css', 'font'])
    console.log(`  ${metric.padEnd(9)} ${(pick(rows, metric, 0.5) / 1024).toFixed(1)}KB`);
}
await browser.close();
