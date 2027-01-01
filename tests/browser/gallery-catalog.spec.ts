import { expect, type Page, test } from '@playwright/test';

const PATH = '/ko/test/gallery-catalog';

/** 지금 진하게 보이는 종류 이름입니다. */
const currentKind = (page: Page) => page.locator('nav button[aria-current="true"]');

/** 화면을 스크롤하는 곳을 끝이나 처음으로 옮깁니다. */
const scrollTo = async (page: Page, isEnd: boolean) => {
  await page.mouse.move(400, 400);
  await page.mouse.wheel(0, isEnd ? 100_000 : -100_000);
};

for (const [name, viewport, columns] of [
  ['넓은 화면', { height: 800, width: 1280 }, 4],
  ['좁은 화면', { height: 844, width: 390 }, 2],
] as const) {
  test.describe(name, () => {
    test.use({ viewport });

    test('스크롤하면, 차례가 온 종류의 이름이 진해져야 한다', async ({ page }) => {
      await page.goto(PATH);
      await expect(currentKind(page)).toHaveText('Photo');

      await scrollTo(page, true);
      await expect(currentKind(page)).toHaveText('Commercial');

      await scrollTo(page, false);
      await expect(currentKind(page)).toHaveText('Photo');
    });

    test('종류 이름을 누르면, 그 종류의 첫 작품이 화면에 보여야 한다', async ({ page }) => {
      await page.goto(PATH);
      await expect(currentKind(page)).toHaveText('Photo');
      await page.getByRole('button', { exact: true, name: 'Illust' }).click();

      await expect(page.getByRole('button', { exact: true, name: 'Illust 1' })).toBeInViewport({
        ratio: 1,
      });
      await expect(currentKind(page)).toHaveText('Illust');
    });

    test('작품을 자르거나 겹치지 않고, 화면 폭에 맞는 줄로 쌓아야 한다', async ({ page }) => {
      await page.goto(PATH);
      const boxes = await page
        .getByRole('region', { name: 'Photo' })
        .locator('li')
        .evaluateAll(tiles =>
          tiles.map(tile => {
            const { offsetHeight, offsetLeft, offsetTop, offsetWidth } = tile as HTMLElement;

            return {
              aspect: Number((tile as HTMLElement).style.getPropertyValue('--aspect')),
              bottom: offsetTop + offsetHeight,
              height: offsetHeight,
              left: offsetLeft,
              top: offsetTop,
              width: offsetWidth,
            };
          }),
        );

      expect(new Set(boxes.map(({ left }) => left)).size).toBe(columns);
      for (const { aspect, height, width } of boxes)
        expect(Math.abs(width / height - aspect)).toBeLessThan(0.03);
      for (const [index, box] of boxes.entries()) {
        const above = boxes.slice(0, index).filter(({ left }) => left === box.left);
        for (const { bottom } of above) expect(box.top).toBeGreaterThanOrEqual(bottom);
      }
      const listHeight = await page
        .getByRole('region', { name: 'Photo' })
        .locator('ul')
        .evaluate(list => list.getBoundingClientRect().height);
      expect(Math.abs(listHeight - Math.max(...boxes.map(({ bottom }) => bottom)))).toBeLessThan(2);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
    });
  });
}

test('작품을 누르면 크게 열리고, 닫으면 누른 작품으로 초점이 돌아와야 한다', async ({ page }) => {
  await page.goto(PATH);
  await expect(currentKind(page)).toHaveText('Photo');
  const tile = page.getByRole('button', { exact: true, name: 'Photo 2' });
  await tile.click();

  await expect(page.getByRole('dialog', { name: 'Photo 2' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(tile).toBeFocused();
});

test('키보드로 종류 이름을 누르면, 옮겨 간 묶음에 초점 테두리가 보여야 한다', async ({ page }) => {
  await page.goto(PATH);
  await expect(currentKind(page)).toHaveText('Photo');
  const section = page.getByRole('region', { name: 'Illust' });

  await page.getByRole('button', { exact: true, name: 'Illust' }).click();
  await expect(section).toBeFocused();
  await expect(section).toHaveCSS('outline-style', 'none');

  await page.getByRole('button', { exact: true, name: 'Photo' }).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(section).toBeFocused();
  await expect(section).toHaveCSS('outline-style', 'solid');
});

test('한 종류만 볼 수 있으면, 다른 종류의 이름이 없어야 한다', async ({ page }) => {
  await page.goto(`${PATH}?kinds=1`);

  await expect(page.getByRole('region', { name: 'Photo' })).toBeVisible();
  await expect(page.getByText('Illust')).toHaveCount(0);
  await expect(page.getByText('Commercial')).toHaveCount(0);
});

test('볼 수 있는 작품이 없으면, 코드 버튼을 눌러 코드를 넣을 수 있어야 한다', async ({ page }) => {
  await page.goto(`${PATH}?kinds=0`);

  await expect(page.getByPlaceholder('XXXXX-XXXXX')).toHaveCount(0);
  await page.getByRole('button', { name: '비공개 작품' }).click();
  await expect(page.getByLabel('받으신 코드를 넣어주세요')).toBeFocused();
});

test('전시실에서 넘어오면, 그 종류의 작품부터 보여야 한다', async ({ page }) => {
  await page.goto(`${PATH}?from=illustration`);

  await expect(currentKind(page)).toHaveText('Illust');
  await expect(page.getByRole('button', { exact: true, name: 'Illust 1' })).toBeInViewport();
  await expect(page.getByRole('region', { name: 'Illust' })).not.toBeFocused();
});

test('비공개 작품을 누르면, 코드를 넣는 창이 열려야 한다', async ({ page }) => {
  await page.goto(PATH);
  await expect(currentKind(page)).toHaveText('Photo');
  await page.getByRole('button', { name: '비공개 작품' }).click();

  await expect(
    page.getByRole('dialog', { name: '비공개 작품' }).getByLabel('받으신 코드를 넣어주세요'),
  ).toBeFocused();
});

test('좁은 폰에서도, 종류 이름과 코드 버튼이 화면 안에 다 들어와야 한다', async ({ page }) => {
  await page.setViewportSize({ height: 640, width: 320 });
  await page.goto(PATH.replace('/ko/', '/fr/'));

  await expect(page.getByRole('button', { exact: true, name: 'Commercial' })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByRole('button', { name: 'Accès privé' })).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});
