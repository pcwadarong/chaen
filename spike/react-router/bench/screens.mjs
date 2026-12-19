// 이력서, 프로젝트, 방명록을 두 앱에서 똑같이 눌러 보고 결과를 비교합니다.
// 방명록은 글을 쓰고 고치고 지우므로, 같은 가짜 DB를 처음 상태로 돌려 가며 한 앱씩 실행합니다.
// 지금 앱은 방명록을 메모리에 5분 캐시합니다. 다시 실행하려면 `next start`를 먼저 껐다 켭니다.
import { chromium } from '@playwright/test';

const DB = 'http://127.0.0.1:54998';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

const run = async (name, port) => {
  const base = `http://127.0.0.1:${port}`;
  const r = {};
  const errors = new Set();
  const page = await browser.newPage({ locale: 'ko-KR', viewport: { height: 900, width: 1280 } });
  page.setDefaultTimeout(6000);
  page.setDefaultNavigationTimeout(30_000);
  page.on('console', m => m.type() === 'error' && errors.add(m.text().slice(0, 250)));
  page.on('pageerror', error => errors.add(`pageerror ${error.message.slice(0, 250)}`));
  const step = async (label, action) => {
    const started = Date.now();
    try {
      r[label] = await action();
    } catch (error) {
      r[label] = `실패: ${error.message.split('\n').slice(0, 3).join(' ')}`;
    }
    if (Date.now() - started > 5000) console.log(`느림 ${name} ${label} ${Date.now() - started}ms`);
  };
  const pending = new Set();
  page.on('request', request => pending.add(request));
  for (const event of ['requestfinished', 'requestfailed'])
    page.on(event, request => pending.delete(request));
  // 끝나지 않는 요청이 있어도 멈추지 않고, 무엇이 남았는지 오류로 적습니다.
  const open = async path => {
    await page.goto(`${base}${path}`);
    await page
      .waitForLoadState('networkidle', { timeout: 8000 })
      .catch(() =>
        errors.add(
          `${path}에서 끝나지 않은 요청: ${[...pending].map(item => item.url()).join(', ')}`,
        ),
      );
  };
  const shot = label =>
    page.screenshot({ fullPage: true, path: `/tmp/chaen-shots/${name}-${label}.png` });
  const squash = text => text.replace(/\s+/g, ' ').trim();
  const h1 = page.locator('h1');
  // 프로젝트
  const card = 'main a[href*="/project/sample-project"]';
  await open('/ko/project');
  await shot('project');
  await step('프로젝트 첫 목록', async () =>
    squash(await page.locator('main').innerText()).slice(0, 160),
  );
  await step('프로젝트 이어 불러오기', async () => {
    const before = await page.locator(card).count();
    await page.mouse.move(600, 500);
    await page.mouse.wheel(0, 9000);
    await page.locator('main a[href$="sample-project-14"]').first().waitFor();

    return `${before} -> ${await page.locator(card).count()}`;
  });
  const popover = async label => {
    await page.getByRole('button', { name: label }).click();
    const panel = page.getByRole('dialog').or(page.locator('[role="region"], [popover]')).last();
    await panel.waitFor();

    return panel
      .locator('a, button')
      .evaluateAll(list => list.map(n => n.getAttribute('href') ?? `${n.innerText}|${n.disabled}`));
  };
  await step('포트폴리오 PDF 목록', async () => {
    await open('/ko/project');

    return popover('포트폴리오 다운로드');
  });
  await step('PDF 내려받기 주소와 기록', async () => {
    const path = '/api/pdf/file/resume-ko?source=resume-page';
    const response = await page.request.get(`${base}${path}`, {
      headers: { referer: `${base}/ko/resume?utm_source=test` },
      maxRedirects: 0,
    });
    let log;
    for (let i = 0; !log && i < 40; i += 1) {
      [log] = await (await fetch(`${DB}/rest/v1/pdf_download_logs`)).json();
    }

    return [
      response.status(),
      response.headers().location,
      log?.asset_key,
      log?.source,
      log?.device_type,
      log?.utm_source,
    ];
  });
  await step('없는 PDF', async () =>
    (await page.request.get(`${base}/api/pdf/file/none`, { maxRedirects: 0 })).status(),
  );

  // 프로젝트 상세
  await open('/ko/project');
  await step('카드를 눌러 상세로', async () => {
    await page.locator('main a[href$="sample-project-4"]').first().click();
    await page.waitForURL(/sample-project-4$/);
    await page.getByRole('heading', { level: 1, name: '예시 프로젝트 4' }).waitFor();
    await page.locator('aside a[href*="sample-project"]').first().waitFor();

    return squash(await page.locator('article header').innerText());
  });
  await shot('project-detail');
  await step('왼쪽 목록', () =>
    page
      .locator('aside a')
      .evaluateAll(list => list.map(n => `${n.getAttribute('href')}${n.ariaCurrent ?? ''}`)),
  );
  await step('외부 링크', () =>
    page
      .locator('article header a[target=_blank]')
      .evaluateAll(list => list.map(n => `${n.innerText} ${n.href}`)),
  );
  await step('본문', () => page.locator('article h2, article pre, article table').count());
  await step('다음 프로젝트로 이동', async () => {
    const region = page.locator('article[data-primary-scroll-region]');
    await region.evaluate(node => node.scrollTo(0, node.scrollHeight));
    const nav = page.getByRole('navigation', { name: '이전 프로젝트 / 다음 프로젝트' });
    const text = squash(await nav.innerText());
    await nav.locator('a').last().click();
    await page.getByRole('heading', { level: 1, name: '예시 프로젝트 5' }).waitFor();

    return `${text} / 스크롤 ${await region.evaluate(node => node.scrollTop)}`;
  });
  await step('뒤로 가기', async () => {
    await page.goBack();
    await page.getByRole('heading', { level: 1, name: '예시 프로젝트 4' }).waitFor();

    return page.url().replace(base, '');
  });
  await step('본문 이미지 확대', async () => {
    await open('/ko/project/sample-project-2');
    await page.locator('article img[src$="/img/1.svg"]').first().click();
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });

    return '열리고 닫힘';
  });
  await step('본문 mermaid', async () => {
    await page.locator('[data-markdown-mermaid] svg').nth(1).waitFor();

    return page.locator('[data-markdown-mermaid] svg').count();
  });
  await step('본문이 빈 프로젝트', async () => {
    await open('/ko/project/sample-project-3');

    return page.getByText('아직 등록된 본문이 없습니다.').count();
  });
  await step('번역이 없는 프로젝트', async () => {
    await open('/en/project/sample-project-14');

    return h1.innerText();
  });
  await step('없는 프로젝트', async () => {
    await open('/ko/project/none');

    return squash(await page.locator('main').innerText());
  });

  // 글: 1단계에서 빠졌던 태그 목록과, 글에서 다른 글로 넘어갈 때를 봅니다.
  await step('태그 목록', async () => {
    await open('/ko/articles/sample-article-1');
    await page.getByRole('list', { name: /태그/ }).getByRole('link').first().click();
    await page.waitForURL(/articles\/tag\//);
    await page.locator('[data-article-list-item]').first().waitFor();

    return `${page.url().replace(base, '')} ${squash(await h1.innerText())} ${await page.locator('[data-article-list-item]').count()}`;
  });
  await step('왼쪽 목록에서 다른 글로', async () => {
    await open('/ko/articles/sample-article-1');
    const region = page.locator('article[data-primary-scroll-region]');
    await region.evaluate(node => node.scrollTo(0, 2000));
    await page.locator('aside a[href$="sample-article-2"]').click();
    await page.getByRole('heading', { level: 1, name: '예시 글 2:' }).waitFor();

    return `스크롤 ${await region.evaluate(node => node.scrollTop)}`;
  });
  await step('없는 글', async () => {
    await open('/ko/articles/none');

    return squash(await page.locator('main').innerText());
  });

  // 이력서
  await open('/ko/resume');
  await shot('resume');
  await step('이력서', async () => squash(await page.locator('main').innerText()).slice(0, 200));
  await step('이력서 이미지 확대', async () => {
    await page.locator('main img[src$="/img/21.svg"]').click();
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });

    return '열리고 닫힘';
  });
  await step('이력서 PDF 목록', () => popover('다운로드'));
  await step('이력서 언어 전환', async () => {
    await open('/en/resume');

    return h1.innerText();
  });

  // 방명록
  const thread = 'main article:not(article article)';
  const find = text => page.locator(thread, { hasText: text });
  const toast = text => page.getByText(text).first().waitFor();
  await open('/ko/guest');
  await shot('guest');
  await step('방명록 첫 화면', async () =>
    (await page.locator(thread).allInnerTexts()).slice(0, 5).map(squash),
  );
  await step('이어 불러오기', async () => {
    const before = await page.locator(thread).count();
    await page.mouse.move(600, 400);
    await page.mouse.wheel(0, 9000);
    await find('예시 방명록 15번째').waitFor();

    return `${before} -> ${await page.locator(thread).count()}`;
  });
  await step('비밀글 틀린 비밀번호', async () => {
    const secret = page.locator(thread).nth(1);
    await secret.getByRole('button', { name: '보기' }).click();
    await secret.getByLabel('비밀번호 입력').fill('9999');
    await secret.getByRole('button', { name: '확인' }).click();
    await secret.getByText('올바르지 않습니다').waitFor();

    return squash(await secret.innerText());
  });
  await step('비밀글 맞는 비밀번호', async () => {
    const secret = page.locator(thread).nth(1);
    await secret.getByLabel('비밀번호 입력').fill('1234');
    await secret.getByRole('button', { name: '확인' }).click();
    await find('비밀글 본문입니다').waitFor();

    return squash(await secret.innerText());
  });
  const write = async (content, { secret = false } = {}) => {
    const form = page.locator('form', { has: page.getByRole('button', { name: '전송' }) });
    await form.getByLabel('닉네임').fill('시험');
    await form.getByLabel('비밀번호').first().fill('abcd');
    if (secret) await form.locator('label[aria-label="비밀글"]').click();
    await form.getByLabel('방명록 내용').fill(content);
    await form.getByRole('button', { name: '전송' }).click();
    await toast('방명록이 등록되었습니다.');
  };
  await step('글 쓰기', async () => {
    await open('/ko/guest');
    await write('새로 쓴 글');

    return (await page.locator(thread).first().innerText()).includes('새로 쓴 글');
  });
  await step('새로고침한 뒤에도 보임', async () => {
    await open('/ko/guest');

    return (await page.locator(thread).first().innerText()).includes('새로 쓴 글');
  });
  const menu = async (entry, label) => {
    await entry.hover();
    await entry.getByRole('button', { name: '방명록 메뉴 열기' }).click();
    await page.getByRole('button', { exact: true, name: label }).last().click();
    await page.getByRole('dialog').last().waitFor();

    return page.getByRole('dialog').last();
  };
  const edit = async (from, to, password) => {
    const dialog = await menu(find(from), '수정');
    await dialog.locator('textarea').fill(to);
    await dialog.getByLabel('비밀번호').fill(password);
    await dialog.getByRole('button', { name: '수정 적용' }).click();

    return dialog;
  };
  await step('틀린 비밀번호로 수정', async () => {
    const dialog = await edit('새로 쓴 글', '고친 글', 'zzzz');
    const alert = await dialog.getByRole('alert').innerText();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });

    return `${alert} / 원래 글 ${await find('새로 쓴 글').count()}`;
  });
  await step('수정', async () => {
    await edit('새로 쓴 글', '고친 글', 'abcd');
    await toast('방명록이 수정되었습니다.');
    await open('/ko/guest');

    return find('고친 글').count();
  });
  await step('삭제', async () => {
    const dialog = await menu(find('고친 글'), '삭제');
    await dialog.getByLabel('비밀번호').fill('abcd');
    await dialog.getByRole('button', { name: '삭제하기' }).click();
    await toast('방명록이 삭제되었습니다.');
    await open('/ko/guest');

    return `남은 글 ${await find('고친 글').count()}`;
  });
  await step('비밀글 쓰기', async () => {
    await write('숨길 내용', { secret: true });
    await open('/ko/guest');

    return `${squash(await page.locator(thread).first().innerText())} / HTML에 본문 ${(await (await page.request.get(`${base}/ko/guest`)).text()).includes('숨길 내용')}`;
  });
  await step(
    '비밀번호 해시가 HTML에 없음',
    async () =>
      !(await (await page.request.get(`${base}/ko/guest`)).text()).includes('password_hash'),
  );
  await page.close();

  return { errors: [...errors], r };
};

const results = [];
for (const [name, port] of [
  ['새 앱', 4310],
  ['지금', 4311],
].filter(([name]) => !process.env.ONLY || process.env.ONLY === name)) {
  await fetch(`${DB}/reset`);
  results.push({ name, ...(await run(name === '지금' ? 'next' : 'rr', port)) });
}
await fetch(`${DB}/reset`);
for (const key of Object.keys(results[0].r)) {
  const values = results.map(result => JSON.stringify(result.r[key]));
  const same = values.every(value => value === values[0]);
  console.log(
    `${same && !values[0].includes('실패') ? '같음' : '다름'} ${key}: ${[...new Set(values)].join('\n      | ')}`,
  );
}
for (const { errors, name } of results) console.log(`오류 ${name}:`, errors);
await browser.close();
