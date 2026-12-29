import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';

test.use({ viewport: { width: 640, height: 360 }, contextOptions: { reducedMotion: 'reduce' } });

/** 실제로 표시된 전구 중앙의 밝기를 읽습니다. 기기별 색 차이를 피하려고 같은 화면의 조작 전후만 비교합니다. */
const bulb = (page: Page, x: number, y: number) => async () => {
  const clip = { x: x - 2, y: y - 2, width: 5, height: 5 };
  const pixels = await sharp(await page.screenshot({ clip }))
    .removeAlpha()
    .greyscale()
    .raw()
    .toBuffer();
  return pixels.reduce((sum, value) => sum + value, 0) / pixels.length;
};

test('사무실 벽등은 클릭과 키보드로 각각 조작할 수 있고 L을 눌러도 상태가 바뀌지 않아야 한다', async ({
  page,
}) => {
  await page.goto('/ko/test/office?time=evening');
  await expect(page.getByRole('group', { name: '사무실' })).toBeAttached({ timeout: 30000 });
  const left = bulb(page, 258, 84);
  const right = bulb(page, 381, 84);
  const switchLeft = page.getByRole('button', { name: '왼쪽 벽등' });
  const switchRight = page.getByRole('button', { name: '오른쪽 벽등' });
  await expect(switchLeft).toHaveAttribute('aria-pressed', 'true');
  await expect(switchRight).toHaveAttribute('aria-pressed', 'true');
  const leftOn = await left();
  const rightOn = await right();
  await page.mouse.move(258, 84);
  await expect(page.locator('main canvas')).toHaveCSS('cursor', 'pointer');
  await page.mouse.click(258, 84);
  await expect(switchLeft).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(left).toBeLessThan(leftOn - 10);

  await page.keyboard.press('l');
  await expect(switchLeft).toHaveAttribute('aria-pressed', 'false');
  await expect(switchRight).toHaveAttribute('aria-pressed', 'true');
  expect(await right()).toBeGreaterThan(rightOn - 10);

  await switchRight.press('Enter');
  await expect(switchRight).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(right).toBeLessThan(rightOn - 10);
  await switchRight.press('Space');
  await expect(switchRight).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(right).toBeGreaterThan(rightOn - 10);
  expect(await left()).toBeLessThan(leftOn - 10);
  await page.mouse.click(258, 84);
  await expect(switchLeft).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(left).toBeGreaterThan(leftOn - 10);
});

test.describe('연구실 조명 터치', () => {
  test.use({ hasTouch: true });

  test('관측대 등을 터치하면 망원경을 열지 않고, 책상에서는 스탠드를 눌러도 컴퓨터를 계속 쓸 수 있어야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/project-lab?time=evening');
    const desk = page.getByRole('button', { name: '컴퓨터 보기' });
    await expect(desk).toBeVisible({ timeout: 30000 });
    const rail = bulb(page, 144, 200);
    const railOn = await rail();
    await page.touchscreen.tap(144, 200);
    await expect.poll(rail).toBeLessThan(railOn - 10);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await desk.press('Enter');
    await expect(page.getByRole('combobox')).toBeAttached();
    // 유리 갓 아래 드러난 전구를 확인하고 갓 자체를 누릅니다.
    const stand = bulb(page, 513, 138);
    await expect.poll(stand).toBeGreaterThan(railOn - 20);
    const standOn = await stand();
    await page.touchscreen.tap(513, 123);
    await expect.poll(stand).toBeLessThan(standOn - 10);
    await page.keyboard.press('1');
    const project = page.getByRole('link', { name: /Snowfight/ });
    await expect(project).toBeVisible();

    // 키보드로 나타난 스위치가 프로젝트 링크에 가려지지 않아야 합니다.
    const toggle = page.getByRole('button', { name: '책상 스탠드' });
    await toggle.press('Enter');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click({ trial: true, timeout: 2000 });
    await expect(project).toBeVisible();
  });
});

type SamplePoint = [x: number, y: number];

/** 경계의 작은 명암 오차는 움직임으로 세지 않습니다. */
const changedPixels = (before: Buffer, after: Buffer) => {
  let changed = 0;
  for (let i = 0; i < before.length; i += 3) {
    if (
      Math.max(
        Math.abs(after[i] - before[i]),
        Math.abs(after[i + 1] - before[i + 1]),
        Math.abs(after[i + 2] - before[i + 2]),
      ) > 7
    )
      changed++;
  }
  return changed;
};

/** 같은 시점의 두 화면에서 소품별로 움직여야 할 부분과 고정된 부분을 함께 비교합니다. */
const expectMotion = async (
  page: Page,
  moving: SamplePoint[],
  activate: () => Promise<void>,
  still: SamplePoint[] = [],
  settleMs = 0,
) => {
  await expect(page.getByText('Loading 3D scene')).toHaveCount(0, { timeout: 30000 });
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1500));
  // pauseAt은 중간 프레임을 건너뛰므로 카메라 회전은 실제 프레임 간격으로 끝냅니다.
  if (settleMs) await page.clock.runFor(settleMs);
  const before = await page.screenshot({ scale: 'css' });
  await activate();
  await page.clock.runFor(112);
  const after = await page.screenshot({ scale: 'css' });
  await page.clock.resume();

  for (const point of [...moving, ...still]) {
    const [x, y] = point;
    const clip = { left: x - 24, top: y - 24, width: 48, height: 48 };
    const sample = (frame: Buffer) => sharp(frame).extract(clip).removeAlpha().raw().toBuffer();
    const changed = changedPixels(await sample(before), await sample(after));
    const pixels = expect(changed, `(${x}, ${y}) 주변에서 변한 픽셀 수`);
    if (moving.includes(point)) pixels.toBeGreaterThan(12);
    else pixels.toBeLessThanOrEqual(12);
  }
};

test.describe('실내 소품', () => {
  test.use({
    viewport: { width: 1240, height: 800 },
    contextOptions: { reducedMotion: 'no-preference' },
  });

  test.beforeEach(async ({ page }) => {
    await page.clock.install();
  });
  test('연구실에서 키보드로 지구본을 돌리면 지도가 움직이고 선반의 덩굴을 누르면 잎이 흔들려야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/project-lab?time=evening');
    const globe = page.getByRole('button', { name: '지구본 돌리기' });
    await expect(globe).toBeAttached({ timeout: 30000 });
    await expectMotion(page, [[996, 373]], () => globe.press('Enter'));
    await expectMotion(page, [[1061, 376]], () => page.mouse.click(1050, 344));
  });

  test('로비 왼쪽 화초를 누르면 여러 잎이 흔들리고 화분과 오른쪽 화초는 움직이지 않아야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/gallery-lobby?doors=open&time=morning');
    await expect(page.getByRole('button', { name: '왼쪽 화초 잎 흔들기' })).toBeAttached({
      timeout: 30000,
    });
    await expectMotion(
      page,
      [
        [420, 500],
        [369, 547],
      ], // 맨 위 잎과 왼쪽으로 뻗은 잎
      () => page.mouse.click(399, 533),
      [
        [397, 618],
        [945, 500],
      ], // 왼쪽 화분 몸통과 오른쪽 화초의 윗잎
    );
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('일러스트관 장식이 도착하면 세 화분을 키보드로 고를 수 있고 선택한 잎이 움직여야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/gallery-room?hall=illustration&time=morning');
    const hanging = page.getByRole('button', { name: '걸이 화분 잎 흔들기' });
    await expect(hanging).toBeAttached({ timeout: 30000 });
    await expect(page.getByRole('button', { name: '꽃화분 잎 흔들기' })).toBeAttached();
    await expectMotion(page, [[119, 410]], () =>
      page.getByRole('button', { name: '바닥 화초 흔들기' }).press('Enter'),
    );
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('사무실에서 바닥 화초를 누르면 잎이 흔들리고 책상이나 게임기가 열리지 않아야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/office?time=evening');
    await expect(page.getByRole('button', { name: '바닥 화초 흔들기' })).toBeAttached({
      timeout: 30000,
    });
    await page.mouse.move(91, 417);
    await expect(page.locator('main canvas')).toHaveCSS('cursor', 'pointer');
    await expectMotion(page, [[91, 417]], () => page.mouse.click(91, 417));
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('사무실 게임기는 키보드와 클릭으로 반짝이고 창을 열지 않아야 한다', async ({ page }) => {
    await page.goto('/ko/test/office?time=morning');
    const at: SamplePoint = [272, 378];
    const toy = page.getByRole('button', { name: '게임기 반짝이기' });
    await expect(toy).toBeAttached({ timeout: 30000 });
    await expectMotion(page, [at], () => toy.press('Enter'), [[91, 417]]);
    await page.waitForTimeout(1200);
    await expectMotion(page, [at], () => page.mouse.click(at[0], at[1]), [[91, 417]]);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('기댄 책을 누르면 한 권이 움직이고 옆의 책 묶음은 제자리에 있어야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/project-lab?time=morning');
    await expect(page.getByRole('button', { name: '책장에서 책 한 권 꺼내 보기' })).toBeAttached({
      timeout: 30000,
    });
    await expectMotion(page, [[931, 435]], () => page.mouse.click(930, 432), [[1044, 450]]);
  });

  test('색지 서랍을 누르면 가운데 한 칸만 움직이고 프린터는 열리지 않아야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/office?time=morning');
    await expect(page.getByRole('button', { name: '색지 서랍 여닫기' })).toBeAttached({
      timeout: 30000,
    });
    await expectMotion(page, [[844, 415]], () => page.mouse.click(826, 433), [[912, 417]]);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('로비에서 위를 보고 샹들리에를 누르면 양쪽 전구가 함께 흔들리고 보는 방향은 유지돼야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/gallery-lobby?doors=open&time=morning');
    await expect(page.getByRole('button', { name: '샹들리에 흔들기' })).toBeAttached({
      timeout: 30000,
    });
    await page.mouse.move(500, 300);
    await page.mouse.down();
    await page.mouse.move(500, 95, { steps: 10 });
    await page.mouse.up();
    await expectMotion(
      page,
      [
        [561, 327],
        [679, 327],
      ],
      () => page.mouse.click(620, 314),
      [[620, 410]],
      1400,
    );
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
