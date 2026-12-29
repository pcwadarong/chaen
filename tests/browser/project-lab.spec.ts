import { expect, test } from '@playwright/test';

// 걷고 디스켓을 옮기는 동안 계속 그립니다. GPU가 없는 환경에서도 제때 끝나게 화면을 줄입니다.
test.use({ viewport: { height: 360, width: 640 } });

test('연구실에서 디스켓을 바꾸면 선택한 프로젝트만 열리고, 노트를 닫으면 같은 책상으로 돌아와야 한다', async ({
  page,
}) => {
  await page.goto('/ko/test/project-lab');
  await page.getByRole('button', { name: '컴퓨터 보기' }).press('Enter', { timeout: 30000 });
  await page.keyboard.press('1');
  const link = page.getByRole('link', { name: /Snowfight/ });
  // 디스켓이 들어가는 동작이 끝나야 링크가 생깁니다. GPU가 없으면 이 동작이 길어집니다.
  await expect(link).toHaveAttribute('href', '/ko/project/snowfight', { timeout: 20_000 });
  await page.keyboard.press('2');
  await expect(link).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Photo Diary/ })).toHaveAttribute(
    'href',
    '/ko/project/photo',
    { timeout: 20_000 },
  );
  // 책상 위의 노트를 직접 누릅니다.
  await page.mouse.click(541, 258);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('link', { name: /자세히 보러가기/ })).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Photo Diary/ })).toBeVisible();
  await page.getByRole('button', { name: '꺼내기' }).click();
  await expect(page.getByRole('link', { name: /Photo Diary/ })).toHaveCount(0);
  // 책상 옆의 벽을 누르면 물러나고, 책상을 누르면 그대로 있습니다.
  const back = page.getByRole('button', { name: '연구실', exact: true });
  await page.mouse.click(320, 335);
  await expect(back).toBeVisible();
  await page.mouse.click(20, 120);
  await expect(back).toHaveCount(0);
  await page.getByRole('button', { name: '망원경 보기' }).press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test.describe('세로로 든 터치 기기', () => {
  test.use({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    contextOptions: { reducedMotion: 'reduce' },
  });

  test('디스켓을 직접 터치하면 한 장만 읽고 마지막 묶음에서 돌아오면 이전 선택이 사라져야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/project-lab');
    await page.getByRole('button', { name: '컴퓨터 보기' }).press('Enter', { timeout: 30000 });
    const next = page.getByRole('button', { name: '다음 디스켓 묶음' });
    await expect(next).toBeVisible();
    const menu = page.getByRole('combobox', { name: '디스켓을 골라 주세요' });
    const names = [
      'Snowfight',
      'Photo Diary',
      'Village',
      'Studio',
      'Moonlight',
      'Orchard',
      'Stargazer',
      'Letters',
    ];
    await expect(menu.getByRole('option')).toHaveCount(9);
    // 셔터가 겹쳐도 여덟 장의 종이 라벨은 각각 직접 선택할 수 있어야 합니다.
    for (const [index, title] of names.entries()) {
      const x = index % 2 ? 128 : 73;
      const y = [409, 431, 455, 478][Math.floor(index / 2)];
      await page.touchscreen.tap(x, y);
      await expect(page.getByRole('link', { name: new RegExp(title) })).toBeVisible();
    }
    // 다음 묶음에서도 같은 번호를 바로 고르면 새 프로젝트를 읽어야 합니다.
    await page.keyboard.press('1');
    await expect(page.getByRole('link', { name: /Snowfight/ })).toBeVisible();
    await next.evaluate(button => {
      (button as HTMLButtonElement).click();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
    });
    await expect(page.getByRole('link', { name: /Overlook/ })).toBeVisible();
    await page.getByRole('button', { name: '꺼내기' }).tap();
    await expect(menu.getByRole('option', { name: 'Photo Diary' })).toHaveCount(0);
    // 마지막 한 장은 줄어든 꽂이의 맨 앞 왼쪽에서 고를 수 있어야 합니다.
    await page.touchscreen.tap(73, 478);
    await expect(page.getByRole('link', { name: /Overlook/ })).toHaveAttribute(
      'href',
      '/ko/project/overlook',
    );
    await page.getByRole('button', { name: '이전 디스켓 묶음' }).tap();
    await expect(page.getByRole('link', { name: /Overlook/ })).toHaveCount(0);
    await expect(menu.getByRole('option', { name: 'Photo Diary' })).toHaveCount(1);
    await expect(page.getByRole('button', { name: '꺼내기' })).toHaveCount(0);
  });
  test('펼친 연구 노트를 쓸어 넘기면 한 글씩 넘어가고 닫은 뒤 노트 버튼으로 돌아와야 한다', async ({
    page,
  }) => {
    await page.goto('/ko/test/project-lab');
    const open = page.getByRole('button', { name: '노트 보기' });
    await open.press('Enter', { timeout: 30000 });
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: '아침의 관측소' })).toBeAttached();
    await expect(page.getByRole('combobox')).toHaveCount(0);
    await expect(
      dialog.getByRole('link', { name: '아침의 관측소 · 자세히 보러가기' }),
    ).toHaveAttribute('href', '/ko/articles/morning');
    await expect(dialog.getByRole('link', { name: /자세히 보러가기/ })).toHaveCount(1);
    await page.mouse.move(310, 410);
    await page.mouse.down();
    await page.mouse.move(74, 410, { steps: 8 });
    await page.mouse.up();
    await expect(
      dialog.getByRole('link', { name: '해 질 무렵 · 자세히 보러가기' }),
    ).toHaveAttribute('href', '/ko/articles/sunset');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(dialog.getByRole('link', { name: /자세히 보러가기/ })).toHaveCount(2);
    const sunset = dialog.getByRole('link', { name: '해 질 무렵 · 자세히 보러가기' });
    await sunset.focus();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(sunset).toBeFocused();
    await expect(dialog.getByRole('heading', { name: '아침의 관측소' })).toHaveCount(0);
    await page.keyboard.press('ArrowRight');
    await expect(dialog.getByRole('heading', { name: '달이 뜨는 밤' })).toBeAttached();
    await page.keyboard.press('ArrowLeft');
    await expect(dialog.getByRole('link', { name: /자세히 보러가기/ })).toHaveCount(1);
    await page.keyboard.press('ArrowLeft');
    await expect(dialog.getByRole('heading', { name: '아침의 관측소' })).toBeAttached();
    await page.getByRole('button', { name: '닫기' }).tap();
    await expect(open).toBeFocused();
  });
});

test('공개 프로젝트 목록에서 연구실로 들어가면 노트가 공개 글로 연결되고 다시 목록으로 나갈 수 있어야 한다', async ({
  page,
}) => {
  await page.route('**/api/articles?**', route =>
    route.fulfill({
      json: {
        items: [
          { id: '1', title: '연구실에서', description: '별을 관측한 기록', slug: 'observatory' },
        ],
        nextCursor: null,
        totalCount: 1,
      },
    }),
  );
  await page.goto('/ko/project');
  const visit = page.getByRole('link', { name: '3D로 보기' });
  await visit.click();
  await page.getByRole('button', { name: '노트 보기' }).press('Enter', { timeout: 30000 });
  await expect(page.getByRole('link', { name: '연구실에서 · 자세히 보러가기' })).toHaveAttribute(
    'href',
    '/ko/articles/observatory',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: '글로 보기 (Lo-fi)' }).click();
  await expect(visit).toBeVisible();
});

test('연구실에서 책상 앞까지 걸어가 E를 누르면 디스켓을 고를 수 있고 물러나면 안내가 사라져야 한다', async ({
  page,
}) => {
  await page.goto('/ko/test/project-lab');
  const computer = page.getByRole('button', { name: '컴퓨터 보기' });
  await expect(computer).toBeVisible({ timeout: 30000 });
  await page.keyboard.down('w');
  await expect(computer).toContainText('E');
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await expect(page.getByRole('combobox', { name: '디스켓을 골라 주세요' })).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(computer).toBeFocused();
  await page.keyboard.down('s');
  await expect(computer).not.toContainText('E');
  await page.keyboard.up('s');
});

test('연구실에서 문간으로 걸어 들어가면, 버튼 없이 마을로 나가야 한다', async ({ page }) => {
  await page.goto('/ko/test/project-lab');
  await expect(page.getByRole('button', { name: '컴퓨터 보기' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: '메뉴 열기' })).toHaveCount(0);
  await page.keyboard.down('s');
  await expect(page).toHaveURL(/\/ko$/, { timeout: 30_000 });
  await page.keyboard.up('s');
});
