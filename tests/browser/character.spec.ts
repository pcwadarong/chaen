import { expect, type Page, test } from '@playwright/test';

// Three.js는 번들 이름이 달라져도 모듈이 실행되면 브라우저에 리비전을 등록합니다.
/** 마을과 실내에서 같은 렌더러로 캐릭터를 꾸미고 다른 엔진은 실행하지 않아야 합니다. */
const expectPlayCanvasOnly = async (page: Page) => {
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(await page.evaluate(() => '__THREE__' in window)).toBe(false);
};

test.use({ viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: 'reduce' } });

/** 처음 온 사람의 모습은 무작위라, 고를 파츠와 겹치거나 하의가 잠기지 않게 기본 모습에서 시작합니다. */
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    if (localStorage.getItem('chaen.character.v1') === null)
      localStorage.setItem('chaen.character.v1', '{}');
  }),
);

test('캐릭터를 저장하면 바로 마을로 돌아가고 다시 꾸미기를 열면 저장한 조합이 복원된다', async ({
  page,
}) => {
  const models: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname.replace(/\.gz$/, '');
    if (path.startsWith('/models/closet/') && path.endsWith('.glb')) models.push(path);
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.goto('/ko/character');
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  expect(models.sort()).toEqual([
    '/models/closet/v3/P00.glb',
    '/models/closet/v6/H01.glb',
    '/models/closet/v7/00.glb',
    '/models/closet/v7/base.glb',
  ]);
  await button('허니 블론드').press('Space');
  await button('올백 포니테일').click();
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  expect(models.slice(4)).toEqual(['/models/closet/v4/H18.glb']);
  await button('얼굴').click();
  await button('파랑').click();
  await button('감은 눈').click();
  await expect(page.getByRole('group', { name: '눈 색상' })).toBeHidden();
  await button('동그란 눈').click();
  await expect(button('저장하기')).toBeEnabled();
  expect(models.slice(5)).toEqual(['/models/closet/v7/expressions.glb']);
  await expect(button('파랑')).toHaveAttribute('aria-pressed', 'true');
  await button('의상').click();
  await button('눈꽃 니트').click();
  await button('액세서리').click();
  await button('베레모').click();
  await button('안경').click();
  await button('금테').click();
  await button('저장하기').click();
  await expect(page).toHaveURL(/\/ko$/);
  await expect(button('저장하기')).toBeHidden();
  await button('메뉴').click();
  await button('캐릭터 꾸미기').click();
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  await expect(button('올백 포니테일')).toHaveAttribute('aria-pressed', 'true');
  await expect(button('허니 블론드')).toHaveAttribute('aria-pressed', 'true');
  await button('얼굴').click();
  await expect(button('파랑')).toHaveAttribute('aria-pressed', 'true');
  await button('원래 색상').click();
  await expect(button('원래 색상')).toHaveAttribute('aria-pressed', 'true');
  await button('의상').click();
  await expect(button('눈꽃 니트')).toHaveAttribute('aria-pressed', 'true');
  await button('액세서리').click();
  await expect(button('베레모')).toHaveAttribute('aria-pressed', 'true');
  await button('안경').click();
  await expect(button('금테')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('피부색을 바꾸고 저장하면 모델을 추가로 받지 않고 눈 색과 피부색이 함께 복원된다', async ({
  page,
}) => {
  const models: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/models/closet/') && /\.glb(?:\.gz)?$/.test(request.url()))
      models.push(request.url());
  });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.goto('/ko/character');
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  const initial = [...models];
  await button('얼굴').click();
  await button('파랑').click();
  await button('피부').click();
  await expect(button('피치')).toHaveAttribute('aria-pressed', 'true');
  await button('딥 브라운').press('Space');
  await button('실행 취소').click();
  await expect(button('피치')).toHaveAttribute('aria-pressed', 'true');
  await button('다시 실행').click();
  await expect(button('딥 브라운')).toHaveAttribute('aria-pressed', 'true');
  await expect(button('저장하기')).toBeEnabled();
  expect(models).toEqual(initial);
  await button('저장하기').click();
  await expect(page).toHaveURL(/\/ko$/);
  await page.goto('/ko/character');
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  await button('얼굴').click();
  await expect(button('파랑')).toHaveAttribute('aria-pressed', 'true');
  await button('피부').click();
  await expect(button('딥 브라운')).toHaveAttribute('aria-pressed', 'true');
});

test('저장에 실패해도 편집을 이어갈 수 있고 변경을 버리기로 확인해야만 나간다', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const confirm = page.getByRole('alertdialog');
  await page.goto('/ko/character');
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  await button('올림머리').click();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'chaen.character.v1') {
        Storage.prototype.setItem = original;
        throw new DOMException('', 'QuotaExceededError');
      }
      original.call(this, key, value);
    };
  });
  await button('저장하기').click();
  await expect(page.getByText('이 브라우저에서는 저장할 수 없어요')).toBeVisible();
  await button('돌아가기').click();
  await expect(confirm).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirm).toBeHidden();
  await button('돌아가기').click();
  await button('계속 꾸미기').click();
  await expect(button('올림머리')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(confirm).toBeVisible();
  await button('저장 안 하고 나가기').click();
  await expect(page).toHaveURL(/\/ko$/);
  await expect(button('메뉴')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('chaen.character.v1'))).toBe('{}');
});

test('새 머리 모델을 기다리면 선택한 항목만 로딩을 알리고 적용된 뒤에 저장할 수 있다', async ({
  page,
}) => {
  let finish!: () => void;
  const paused = new Promise<void>(resolve => {
    finish = resolve;
  });
  await page.route(/\/H18\.glb(?:\.gz)?$/, async route => {
    await paused;
    await route.continue();
  });
  await page.goto('/ko/character');
  const save = page.getByRole('button', { name: '저장하기' });
  const hair = page.getByRole('button', { name: '올백 포니테일' });
  await expect(save).toBeEnabled({ timeout: 30000 });
  try {
    await hair.click();
    await expect(hair).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('button[aria-busy=true]')).toHaveCount(1);
    await expect(page.getByRole('status').filter({ hasText: '불러오는 중' })).toBeAttached();
    await expect(save).toBeDisabled();
  } finally {
    finish();
  }
  await expect(save).toBeEnabled({ timeout: 30000 });
  await expect(hair).not.toHaveAttribute('aria-busy', 'true');
  await expect(hair).toHaveAttribute('aria-pressed', 'true');
});

test('의상을 불러오지 못하면 저장을 막고 다시 시도해서 미리보기가 준비되면 저장을 허용한다', async ({
  page,
}) => {
  await page.route(/\/A1\.glb(?:\.gz)?$/, route => route.abort(), { times: 1 });
  await page.goto('/ko/character');
  const save = page.getByRole('button', { name: '저장하기' });
  await expect(save).toBeEnabled({ timeout: 30000 });
  await page.getByRole('button', { name: '의상', exact: true }).click();
  await page.getByRole('button', { name: '와인색 조끼' }).click();
  await expect(page.getByText('캐릭터를 불러오지 못했어요')).toBeVisible();
  await expect(save).toBeDisabled();
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(save).toBeEnabled({ timeout: 30000 });
});

test('일체형 착용 중 하의 선택이 잠기고 저장 후 일반 상의로 바꾸면 이전 치마가 복원된다', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.goto('/ko/character');
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  await button('의상').click();
  await button('하의').click();
  await button('올리브 치마').click();
  await button('상의').click();
  await button('깅엄 원피스').click();
  await expect(button('하의')).toBeDisabled();
  await button('신발').click();
  await button('꿀색 샌들').click();
  await button('저장하기').click();
  await expect(page).toHaveURL(/\/ko$/);
  await page.goto('/ko/character');
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  await button('의상').click();
  await expect(button('하의')).toBeDisabled();
  await button('리본 블라우스').click();
  await button('하의').click();
  await expect(button('올리브 치마')).toHaveAttribute('aria-pressed', 'true');
  await button('신발').click();
  await expect(button('꿀색 샌들')).toHaveAttribute('aria-pressed', 'true');
  await expect(button('저장하기')).toBeEnabled();
});

test('마을에서 편집할 때는 장면을 떠나지 않고 얼굴만 확대하며 닫은 뒤 원래 장면을 유지한다', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.goto('/ko');
  const village = await page.locator('canvas').first().elementHandle();
  await button('메뉴').click();
  await button('캐릭터 꾸미기').click();
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  await expect(page).toHaveURL(/\/ko$/);
  await button('얼굴').click();
  await expect(button('전신 보기')).toBeVisible();
  await button('의상').click();
  await expect(button('얼굴 보기')).toBeVisible();
  await expect(page.getByRole('button', { name: /^(왼쪽|오른쪽)으로 돌리기$/ })).toHaveCount(0);
  await button('돌아가기').click();
  await expect(button('메뉴')).toBeVisible();
  expect(await village!.evaluate(canvas => canvas.isConnected)).toBe(true);
});

test('마을에서 저장한 하의는 같은 장면에서 걸을 때와 마을에 다시 들어올 때도 사용한다', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const loads: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname.replace(/\.gz$/, '');
    if (path.endsWith('.glb') && path.includes('/models/closet/'))
      loads.push(path.split('/').pop()!);
  });
  await page.goto('/ko');
  await button('메뉴').click();
  await button('캐릭터 꾸미기').click();
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  await expectPlayCanvasOnly(page);
  await button('의상').click();
  await button('하의').click();
  await button('벌룬 팬츠').click();
  await button('저장하기').click();
  await expect(button('저장하기')).toBeHidden();
  await expect(button('메뉴')).toBeVisible();
  await page.keyboard.down('w');
  await page.keyboard.up('w');
  expect(loads.filter(id => id === 'base.glb')).toHaveLength(1);
  expect(loads.filter(id => id === 'S03.glb')).toHaveLength(1);
  loads.length = 0;
  await page.reload();
  await expect.poll(() => loads, { timeout: 30000 }).toContain('S03.glb');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('사무실에 들어가면 꾸미기를 열기 전에 저장한 하의를 불러오고 같은 장면에서 편집해야 한다', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.addInitScript(() => {
    localStorage.setItem('chaen.character.v1', JSON.stringify({ bottom: 'S03' }));
  });
  // 편집기만 저장한 외형을 읽고 걷는 캐릭터는 기본값으로 남는 경우를 잡습니다.
  const [pants] = await Promise.all([
    page.waitForResponse(/\/models\/closet\/[^/]+\/S03\.glb(?:\.gz)?(?:\?|$)/),
    // 연습용 라우트는 다른 장면의 Three.js도 가져오므로 실제 사무실 주소로 확인합니다.
    page.goto('/ko/resume?office=1'),
  ]);
  expect(pants.ok()).toBe(true);
  expect(await pants.finished()).toBeNull();
  await expect(page.getByRole('group', { name: '사무실' })).toBeAttached({ timeout: 30000 });
  await button('메뉴').click();
  await button('캐릭터 꾸미기').click();
  await expect(button('저장하기')).toBeEnabled({ timeout: 30000 });
  await expectPlayCanvasOnly(page);
  await button('의상').click();
  await button('하의').click();
  await expect(button('벌룬 팬츠')).toHaveAttribute('aria-pressed', 'true');
  await button('돌아가기').click();
  await expect(page.getByRole('group', { name: '사무실' })).toBeAttached();
});

test('꾸민 모델 요청이 지연되어도 마을이 열리며 요청이 끝나면 편집기에 같은 모델이 연결된다', async ({
  page,
}) => {
  let finish!: () => void;
  const paused = new Promise<void>(resolve => {
    finish = resolve;
  });
  await page.route(/\/base\.glb(?:\.gz)?$/, async route => {
    await paused;
    await route.continue();
  });
  await page.goto('/ko');
  try {
    await expect(page.getByText('점프', { exact: true })).toBeAttached({ timeout: 25000 });
    await page.getByRole('button', { name: '메뉴', exact: true }).click();
    await page.getByRole('button', { name: '캐릭터 꾸미기' }).click();
    await expect(page.getByRole('button', { name: '저장하기' })).toBeDisabled();
  } finally {
    finish();
  }
  await expect(page.getByRole('button', { name: '저장하기' })).toBeEnabled({ timeout: 25000 });
});

test('마을에서 걷던 중 E로 벤치에 앉으면 키를 놓고 다시 E를 누를 때까지 착석을 유지한다', async ({
  page,
}) => {
  test.slow();
  // 광장에서 오른쪽 아래 벤치까지 카메라를 고정한 채 대각선으로 걷습니다.
  await page.goto('/ko/test/village?time=morning&at=plaza');
  await expect(page.getByText('점프', { exact: true })).toBeAttached({ timeout: 30000 });
  const sit = page.getByRole('button', { name: /앉기/ });
  const stand = page.getByRole('button', { name: /일어나기/ });
  await page.keyboard.down('d');
  await page.keyboard.down('s');
  try {
    await expect(sit).toBeVisible({ timeout: 45000 });
    await page.keyboard.press('e');
    await expect(stand).toBeVisible({ timeout: 10000 });
  } finally {
    await page.keyboard.up('s');
    await page.keyboard.up('d');
  }
  await page.keyboard.press('e');
  await expect(sit).toBeVisible({ timeout: 10000 });
  await sit.click();
  await expect(stand).toBeVisible();
  await stand.click();
  await expect(sit).toBeVisible();
});
