// 본문 속 기능과 검색을 두 앱에서 똑같이 눌러 보고, 결과가 같은지 비교합니다.
import { chromium } from '@playwright/test';

const FEATURE = 'sample-article-5';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

const attempt = async (results, name, run) => {
  try {
    results[name] = await run();
  } catch (error) {
    results[name] = `실패: ${error.message.split('\n')[0]}`;
  }
};

const run = async (name, port, mode) => {
  const page = await browser.newPage({ locale: 'ko-KR', viewport: { height: 900, width: 1280 } });
  page.setDefaultTimeout(8000);
  const errors = new Set();
  page.on(
    'console',
    message => message.type() === 'error' && errors.add(message.text().slice(0, 250)),
  );
  page.on('pageerror', error => errors.add(`pageerror ${error.message.slice(0, 250)}`));
  page.on(
    'response',
    response => response.status() >= 400 && errors.add(`${response.status()} ${response.url()}`),
  );
  const base = `http://127.0.0.1:${port}/ko/articles`;
  const r = {};
  if (mode === 'direct') await page.goto(`${base}/${FEATURE}`, { waitUntil: 'networkidle' });
  else {
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.locator('[data-article-list-item]').nth(4).click();
    await page.waitForURL(new RegExp(`${FEATURE}$`));
    await page.waitForLoadState('networkidle');
  }
  const body = page.locator('article');
  const dialog = page.getByRole('dialog');
  // 넘기는 애니메이션이 멈춘 뒤 화면 가운데에 보이는 이미지를 봅니다.
  const centered = () =>
    page
      .evaluate(() => delete window.__seen)
      .then(() =>
        page.waitForFunction(() => {
          const src = document.elementFromPoint(innerWidth / 2, innerHeight / 2 - 50)?.src;
          const now = performance.now();
          if (!src || window.__seen?.src !== src) window.__seen = { at: now, src };

          return src && now - window.__seen.at > 500 ? src.split('/').pop() : null;
        }),
      )
      .then(handle => handle.jsonValue());
  const open = async (image, how) => {
    await image.scrollIntoViewIfNeeded();
    if (how === 'key') {
      await image.focus();
      await page.keyboard.press('Enter');
    } else await image.click();
    await dialog.waitFor();
    const images = await centered();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });

    return images;
  };
  const image = n => body.locator(`img[src$="/img/${n}.svg"]`).first();

  await body.locator('[data-markdown-viewer-id="markdown-image-0"]').waitFor();
  await attempt(r, '이미지 순서', () =>
    body
      .locator('[data-markdown-viewer-id^="markdown-image-"]')
      .evaluateAll(list =>
        list.map(node => `${node.dataset.markdownViewerId}:${node.src.split('/').pop()}`),
      ),
  );
  await attempt(r, '첫 이미지 클릭', () => open(image(1)));
  await attempt(r, '두 번째 이미지 Enter', () => open(image(2), 'key'));
  await attempt(r, '스포일러', async () => {
    const button = body.locator('button[aria-expanded]', { hasText: '숨긴 정답' });
    const before = await button.getAttribute('aria-expanded');
    await button.click();

    return `${before} -> ${await button.getAttribute('aria-expanded')} / ${await button.innerText()}`;
  });
  await attempt(r, 'mermaid', async () => {
    await body.locator('[data-markdown-mermaid] svg').nth(1).waitFor();

    return body
      .locator('[data-markdown-mermaid] svg')
      .evaluateAll(list => list.map(node => node.textContent.replace(/[^가-힣]/g, '')));
  });
  await attempt(r, 'mermaid 원본 보기', async () => {
    await body.getByRole('button', { name: 'View source' }).first().click();

    return body.locator('[data-markdown-mermaid] pre').first().innerText();
  });
  await attempt(r, '갤러리 다음', async () => {
    const next = body.getByRole('button', { name: '다음 이미지' });
    await next.click();
    await body.locator('[role="progressbar"][aria-valuenow="2"]').waitFor();

    return body.locator('[role="progressbar"]').getAttribute('aria-label');
  });
  await attempt(r, '갤러리 이미지 클릭', () => open(image(12)));
  await attempt(r, '링크 카드', async () => {
    await body.getByText('예시 페이지 제목').nth(1).waitFor();

    return body
      .locator('a[data-link-embed-card]')
      .evaluateAll(list => list.map(node => node.innerText.replace(/\s+/g, ' ')));
  });
  await attempt(r, '토글 속 이미지', async () => {
    await body.locator('summary').click();
    return open(image(3));
  });
  await attempt(r, '첨부 주소', () =>
    body
      .locator('[data-markdown-attachment] a, [data-markdown-attachment] button')
      .first()
      .evaluate(node => node.getAttribute('href') ?? node.tagName),
  );
  await attempt(r, '수식', () => body.locator('.katex').count());
  await attempt(r, '본문 블록 위치', () =>
    body
      .locator(
        '[data-markdown-gallery], [data-markdown-mermaid], [data-markdown-attachment], img[src$="/img/2.svg"]',
      )
      .evaluateAll(list => {
        const top = list[0].getBoundingClientRect().top;

        return list.map(node => Math.round(node.getBoundingClientRect().top - top));
      }),
  );
  if (mode === 'direct')
    await page.screenshot({ fullPage: true, path: `/tmp/chaen-shots/${name}-features.png` });

  if (mode === 'direct') {
    const list = page.locator('[data-article-list-item]');
    const total = expected =>
      page
        .waitForFunction(
          count => document.querySelectorAll('[data-article-list-item]').length === count,
          expected,
        )
        .then(() => expected);
    await attempt(r, '검색 결과', async () => {
      await page.goto(`${base}?q=${encodeURIComponent('예시 글 1')}`);
      await total(10);

      return (await list.first().innerText()).split('\n')[0];
    });
    await attempt(r, '검색 이어 불러오기', async () => {
      // 사용자가 스크롤한 뒤에만 이어서 불러옵니다.
      await list.last().hover();
      await page.mouse.wheel(0, 5000);
      await total(11);

      return (await list.last().innerText()).split('\n')[0];
    });
    await attempt(r, '검색창에 입력', async () => {
      await page.goto(base);
      await total(10);
      const input = page
        .getByRole('searchbox')
        .or(page.locator('input[type="search"], input[name="q"]'))
        .first();
      await input.fill('예시 글 30');
      await input.press('Enter');
      await page.waitForURL(/q=/);

      return total(1);
    });
    await attempt(r, '없는 검색어', async () => {
      await page.goto(`${base}?q=zzzz`);
      await page.getByRole('heading', { level: 1 }).first().waitFor();

      return {
        items: await list.count(),
        text: (await page.locator('main').last().innerText()).includes('없'),
      };
    });
    await attempt(
      r,
      'EUC-KR 링크 제목',
      async () =>
        (
          await (
            await page.request.get(
              `http://127.0.0.1:${port}/api/og?url=${encodeURIComponent('http://127.0.0.1:54998/page-euc-kr')}`,
            )
          ).json()
        ).title,
    );
    await attempt(r, '잘못된 링크 주소', async () =>
      (await page.request.get(`http://127.0.0.1:${port}/api/og?url=ftp://x`)).status(),
    );
  }
  await page.close();

  return { errors: [...errors], mode, name, r };
};

const apps = (process.env.APPS ?? 'rr,next').split(',');
const results = await Promise.all(
  apps.flatMap(name =>
    ['direct', 'click'].map(mode => run(name, name === 'rr' ? 4310 : 4311, mode)),
  ),
);
for (const mode of ['direct', 'click']) {
  const pair = results.filter(result => result.mode === mode);
  console.log(`\n== ${mode}`);
  for (const key of Object.keys(pair[0].r)) {
    const values = pair.map(result => JSON.stringify(result.r[key]));
    console.log(
      `${new Set(values).size === 1 ? '같음' : '다름'} ${key}: ${[...new Set(values)].join('  |  ')}`,
    );
  }
  for (const result of pair) console.log(`오류 ${result.name}:`, result.errors);
}
await browser.close();
