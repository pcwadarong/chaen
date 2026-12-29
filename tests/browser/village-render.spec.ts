import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 640, height: 360 } });

test('동작 줄이기에서 마을이 정지하면 그리기를 멈추고 카메라 입력과 일반 모드 복귀 때 다시 그려야 한다', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const draw = gl.drawElements;
    gl.drawElements = function (...args) {
      (window as Window & { drew?: boolean }).drew = true;
      return draw.apply(this, args);
    };
  });
  await page.goto('/ko/test/village?time=morning');
  const drew = () =>
    page.evaluate(() => {
      const target = window as Window & { drew?: boolean };
      const result = target.drew;
      target.drew = false;
      return result;
    });
  await expect.poll(drew, { timeout: 30000 }).toBe(true);
  // 1분 경계에서 시계가 한 번 바뀌어도 다음 구간에는 다시 쉬어야 합니다.
  const resting = async () => {
    await page.evaluate(
      () =>
        new Promise<void>(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    return !(await drew());
  };
  await expect.poll(resting).toBe(true);
  await page.mouse.move(330, 150);
  await page.mouse.wheel(0, -240);
  await expect.poll(drew).toBe(true);
  await expect.poll(resting).toBe(true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(drew).toBe(true);
  await expect.poll(drew).toBe(true);
});
