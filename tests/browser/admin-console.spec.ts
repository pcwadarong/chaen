import { expect, test } from '@playwright/test';

const GALLERY = '/ko/test/admin-console';

test('갤러리에서 관을 고르면 새로고침 없이 그 관과 볼 수 있는 사람이 보여야 한다', async ({
  page,
}) => {
  await page.goto(GALLERY);
  const bar = page.getByRole('group', { name: '보는 관' });

  await bar.getByRole('button', { name: 'Photography' }).click();
  await expect(bar.getByRole('button', { name: 'Photography' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: /^Photography 볼 수 있는 사람/ })).toHaveText(
    '누구나',
  );

  await bar.getByRole('button', { name: 'Illustration' }).click();
  await expect(page.getByRole('button', { name: /^Illustration 볼 수 있는 사람/ })).toHaveText(
    '아무도',
  );

  await page.goBack();
  await expect(bar.getByRole('button', { name: 'Photography' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('관을 볼 수 있는 사람을 펼치면 지금 값이 골라져 있고 화면 안에 보여야 한다', async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto(`${GALLERY}?hall=photo`);
  await page.getByRole('button', { name: /^Photography 볼 수 있는 사람/ }).click();

  await expect(page.getByRole('button', { exact: true, name: '누구나' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: '코드를 받은 사람' })).toBeInViewport({ ratio: 1 });
  const panel = await page.getByRole('button', { exact: true, name: '누구나' }).boundingBox();
  expect(panel?.x).toBeGreaterThanOrEqual(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});

test('작품을 열었다가 닫으면 보던 관으로 돌아가야 한다', async ({ page }) => {
  await page.goto(`${GALLERY}?hall=photo`);
  await page.getByRole('button', { exact: true, name: '왼쪽 벽 1, Photography 1 열기' }).click();
  await expect(page.getByRole('article', { name: 'Photography 1' })).toBeVisible();

  await page.getByRole('button', { name: '닫기' }).click();
  await expect(page.getByRole('group', { name: '보는 관' })).toBeVisible();
  await expect(page).toHaveURL(/hall=photo$/);
});

test('탭 두 개에서 동시에 저장하면, 차례로 저장하고 두 탭 모두 마지막 결과를 보여줘야 한다', async ({
  context,
  page,
}) => {
  const ticket = {
    code: 'ABCDE-12345',
    enabled: true,
    expiresOn: '2027-01-11',
    expiresTime: null,
    grants: [{ artworkIds: null, hallId: 'commission' }],
    id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    label: 'A 회사',
    passSecret: '',
  };
  let state = {
    artworks: [],
    halls: {
      commission: { enabled: true },
      illustration: { enabled: false },
      photo: { enabled: true, isPublic: true },
      portfolio: { enabled: true },
    },
    photos: [],
    placements: {},
    tickets: [ticket],
    version: 1,
  };
  let savingCount = 0;
  let maxSavingCount = 0;

  await context.route('**/_action', async route => {
    const { args, name } = route.request().postDataJSON();
    if (name === 'loadPhotos') {
      await route.fulfill({ json: { data: [], errorMessage: null, ok: true } });
      return;
    }

    savingCount += 1;
    maxSavingCount = Math.max(maxSavingCount, savingCount);
    await new Promise(resolve => setTimeout(resolve, 300));
    state =
      name === 'updateTicket'
        ? { ...state, tickets: [{ ...ticket, ...args[0].value.patch }] }
        : { ...state, halls: { ...state.halls, photo: args[0].value } };
    savingCount -= 1;
    await route.fulfill({ json: { data: state, errorMessage: null, ok: true } });
  });

  const access = await context.newPage();
  await page.goto(`${GALLERY}?hall=photo`);
  await access.goto(`${GALLERY}?screen=access`);

  await page.getByRole('button', { name: /^Photography 볼 수 있는 사람/ }).click();
  await access.getByRole('button', { exact: true, name: 'A 회사' }).click();
  await access.getByLabel('받는 사람').fill('B 회사');
  await Promise.all([
    page.getByRole('button', { exact: true, name: '아무도' }).click(),
    access.getByRole('dialog').getByRole('button', { name: /저장/ }).click(),
  ]);

  await expect(access.getByRole('button', { exact: true, name: 'B 회사' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Photography 볼 수 있는 사람/ })).toHaveText(
    '아무도',
  );
  expect(maxSavingCount).toBe(1);

  await access.getByRole('button', { exact: true, name: 'B 회사' }).click();
  await access.getByLabel('받는 사람').fill('C 회사');
  await access.getByRole('dialog').getByRole('button', { name: /저장/ }).click();
  await expect(access.getByRole('button', { exact: true, name: 'C 회사' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Photography 볼 수 있는 사람/ })).toHaveText(
    '아무도',
  );
});
