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
