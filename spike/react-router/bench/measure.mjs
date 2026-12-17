// 실행마다 새 브라우저 상태로 열고, 두 앱의 순서를 번갈아 바꿉니다.
import { chromium } from '@playwright/test';

const RUNS = Number(process.env.RUNS ?? 15);
const apps = [
  ['next', 4411],
  ['rr', 4410],
];
// 세 번째 값은 목록에서 눌러 볼 항목과, 눌렀을 때 바뀌는 주소입니다.
const pages = [
  ['글 목록', '/ko/articles', ['[data-article-list-item]', 'sample-article-2']],
  ['글 상세', '/ko/articles/sample-article-1'],
  ['프로젝트 목록', '/ko/project', ['main a[href*="sample-project"]', 'sample-project-2']],
  ['프로젝트 상세', '/ko/project/sample-project-1'],
  ['이력서', '/ko/resume'],
  ['방명록', '/ko/guest'],
].filter(([label]) => label.includes(process.env.ONLY ?? ''));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

const visit = async (port, path, target) => {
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
  if (target) {
    click = await page.evaluate(
      ([selector, slug]) =>
        new Promise(resolve => {
          const started = performance.now();
          const tick = () =>
            location.pathname.endsWith(slug) && document.querySelector('article h1')
              ? resolve(performance.now() - started)
              : requestAnimationFrame(tick);
          const item = [...document.querySelectorAll(selector)].find(
            node => node.matches(`[href$="${slug}"]`) || node.querySelector(`[href$="${slug}"]`),
          );
          (item.matches('a') ? item : (item.querySelector(`[href$="${slug}"]`) ?? item)).click();
          tick();
        }),
      target,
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
for (const [, port] of apps) for (const [, path, target] of pages) await visit(port, path, target); // 서버와 프록시 캐시를 데웁니다.
for (let run = 0; run < RUNS; run += 1) {
  for (const [label, path, target] of pages) {
    for (const [name, port] of run % 2 ? apps : [...apps].reverse()) {
      const key = `${label} ${name}`;
      samples.set(key, [...(samples.get(key) ?? []), await visit(port, path, target)]);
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
