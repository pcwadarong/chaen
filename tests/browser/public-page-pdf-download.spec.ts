import { expect, type Page, test } from '@playwright/test';

test.describe.configure({ mode: 'serial' });
test.setTimeout(60_000);

/** 권한이 있는 사람에게 서버가 줄 답입니다. 이력서는 언어별 기본 파일, 포트폴리오는 코드에 붙인 파일입니다. */
const DOCUMENTS = [
  {
    files: [
      {
        fileName: 'ParkChaewon-Resume-kr.pdf',
        href: '/api/pdf/file/resume-ko?source=resume-page',
        locale: 'ko',
      },
      {
        fileName: 'ParkChaewon-Resume-en.pdf',
        href: '/api/pdf/file/resume-en?source=resume-page',
        locale: 'en',
      },
    ],
    kind: 'resume',
  },
  {
    files: [{ fileName: 'ParkChaewon-Portfolio.pdf', href: '/api/pdf/portfolio', locale: null }],
    kind: 'portfolio',
  },
];

/** 이력서를 열고, 받을 수 있는 문서를 물은 답이 올 때까지 기다립니다. */
const visitResume = async (page: Page) => {
  const answered = page.waitForResponse('**/api/pdf/options**');
  await page.goto('/ko/resume', { waitUntil: 'domcontentloaded' });

  return answered;
};

test('권한이 있으면, 파일마다 바로 받는 버튼이 좁은 화면에서도 다 보여야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/pdf/options**', route => route.fulfill({ json: DOCUMENTS }));
  await visitResume(page);

  for (const [name, href] of [
    ['이력서 받기 KO', '/api/pdf/file/resume-ko?source=resume-page'],
    ['이력서 받기 EN', '/api/pdf/file/resume-en?source=resume-page'],
    ['포트폴리오 받기', '/api/pdf/portfolio'],
  ]) {
    const link = page.getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toBeInViewport({ ratio: 1 });
  }
});

test('권한이 없으면, 받기 버튼 대신 코드 버튼이 보이고 파일 주소를 직접 열어도 없는 주소와 똑같이 답해야 한다', async ({
  page,
  request,
}) => {
  const answer = await visitResume(page);
  expect(await answer.json()).toEqual([]);
  expect(answer.headers()['cache-control']).toBe('private, no-store');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'PDF 받기' })).toBeVisible();
  await expect(page.getByText(/(이력서|포트폴리오) 받기/)).toHaveCount(0);

  const unknown = await request.get('/api/pdf/file/unknown');
  for (const path of ['file/resume-ko', 'file/portfolio-ko', 'resume', 'portfolio']) {
    const response = await request.get(`/api/pdf/${path}`);
    expect(response.status(), path).toBe(404);
    expect(await response.text(), path).toBe(await unknown.text());
  }
});

test('코드를 넣으면, 그 창에서 파일을 받고 닫은 뒤에도 같은 자리에 받기 버튼이 있어야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let documents: object[] = [];
  await page.route('**/api/pdf/options**', route => route.fulfill({ json: documents }));
  await page.route('**/_action', async route => {
    if (route.request().postDataJSON().name !== 'enterGallery') return route.fallback();
    documents = DOCUMENTS;
    await route.fulfill({ json: { data: '/ko/gallery', errorMessage: null, ok: true } });
  });
  await visitResume(page);
  const trigger = page.getByRole('button', { name: 'PDF 받기' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '이력서와 포트폴리오 PDF' });
  const code = dialog.getByLabel('받으신 코드를 넣어주세요');
  await expect(code).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(code).toBeFocused();
  await code.fill('ABCDE-12345');
  await page.keyboard.press('Enter');

  await expect(dialog.getByRole('link')).toHaveCount(3);
  await expect(dialog.getByRole('link').first()).toBeFocused();
  await expect(page).toHaveURL(/\/ko\/resume$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('link', { name: '이력서 받기 KO' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'PDF 받기' })).toHaveCount(0);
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
