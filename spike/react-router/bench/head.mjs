// 두 앱이 보낸 HTML의 <head>와 응답 상태를 주소마다 비교합니다. 검색 엔진이 보는 값이 빠지면 화면으로는 알 수 없습니다.
import { chromium } from '@playwright/test';

const paths = [
  '/ko/articles',
  '/en/articles?page=2&cursor=10',
  '/ko/articles/sample-article-1',
  '/ko/articles/tag/react',
  '/ko/articles/tag/none',
  '/ko/articles/none',
  '/ko/project',
  '/en/project',
  '/ko/project/sample-project-1',
  '/en/project/sample-project-14',
  '/ko/project/none',
  '/ko/resume',
  '/fr/resume',
  '/ko/guest',
];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
// 자바스크립트를 끄고 봅니다. 검색 봇으로 요청해야 두 앱 모두 <head>를 다 채운 뒤에 보냅니다.
const context = await browser.newContext({ javaScriptEnabled: false, userAgent: 'Googlebot/2.1' });
const read = async (port, path) => {
  const page = await context.newPage();
  const response = await page.goto(`http://127.0.0.1:${port}${path}`);
  const tags = await page.evaluate(() =>
    [
      `title=${document.title}`,
      `lang=${document.querySelector('[lang]')?.lang}`,
      ...[...document.querySelectorAll('meta[name], meta[property]')].map(
        node => `${node.getAttribute('name') ?? node.getAttribute('property')}=${node.content}`,
      ),
      ...[
        ...document.querySelectorAll(
          'link[rel=canonical], link[rel=alternate], link[rel=prev], link[rel=next]',
        ),
      ].map(node => `${node.rel}${node.hreflang ? `:${node.hreflang}` : ''}=${node.href}`),
      ...[...document.querySelectorAll('script[type="application/ld+json"]')].map(
        node => `jsonld=${node.textContent}`,
      ),
    ].filter(tag => !/^(viewport|next-size-adjust)/.test(tag)),
  );
  await page.close();

  return [`status=${response.status()}`, ...new Set(tags)];
};
for (const path of paths) {
  const [rr, next] = await Promise.all([read(4310, path), read(4311, path)]);
  const missing = next.filter(tag => !rr.includes(tag));
  const extra = rr.filter(tag => !next.includes(tag));
  console.log(`${missing.length + extra.length ? '다름' : '같음'} ${path} (${next.length}개)`);
  missing.forEach(tag => console.log(`   지금만 ${tag.slice(0, 200)}`));
  extra.forEach(tag => console.log(`   새 앱만 ${tag.slice(0, 200)}`));
}
await browser.close();
