/* @vitest-environment node */

import { createScrollTriggerLifecycle } from '@/features/scroll-timeline/model/scroll-trigger-lifecycle';

/**
 * GSAP의 `_rafBugFix`처럼 켜져 있는 동안 매 프레임 자신을 다시 예약하는 루프와
 * 남은 인스턴스 수를 흉내 내는 ScrollTrigger 대역을 만듭니다.
 *
 * @param remainingTriggers getAll()이 돌려줄 인스턴스 수입니다.
 * @returns ScrollTrigger 대역, 프레임을 한 장 넘기는 함수, 지금 살아 있는 루프 수를 읽는 함수입니다.
 */
const createHarness = (remainingTriggers: number) => {
  let frameQueue: (() => void)[] = [];
  let enabled = true;
  let liveLoops = 0;
  const requestFrame = (callback: () => void) => {
    frameQueue.push(callback);
  };
  const loop = () => {
    if (!enabled) {
      liveLoops -= 1;
      return;
    }
    requestFrame(loop);
  };
  const scrollTrigger = {
    disable: vi.fn(() => {
      enabled = false;
    }),
    enable: vi.fn(() => {
      enabled = true;
      liveLoops += 1;
      loop();
    }),
    getAll: vi.fn(() => Array.from({ length: remainingTriggers }, () => ({}))),
  };
  const flushFrame = () => {
    const callbacks = frameQueue;
    frameQueue = [];
    callbacks.forEach(callback => callback());
  };

  liveLoops = 1;
  loop();

  return {
    flushFrame,
    isEnabled: () => enabled,
    liveLoops: () => liveLoops,
    requestFrame,
    scrollTrigger,
  };
};

describe('scroll-trigger-lifecycle', () => {
  it('마지막 인스턴스가 사라지면, 페이지를 떠난 뒤에도 도는 전역 루프가 멈추도록 ScrollTrigger를 꺼야 한다', () => {
    const { flushFrame, liveLoops, requestFrame, scrollTrigger } = createHarness(0);
    const lifecycle = createScrollTriggerLifecycle(requestFrame);

    lifecycle.release(scrollTrigger);
    flushFrame();

    expect(scrollTrigger.disable).toHaveBeenCalledTimes(1);
    expect(liveLoops()).toBe(0);
  });

  it('다른 인스턴스가 남아 있으면, 그 인스턴스가 멈추지 않게 ScrollTrigger를 끄지 않아야 한다', () => {
    const { requestFrame, scrollTrigger } = createHarness(1);
    const lifecycle = createScrollTriggerLifecycle(requestFrame);

    lifecycle.release(scrollTrigger);

    expect(scrollTrigger.disable).not.toHaveBeenCalled();
  });

  it('끈 직후 같은 프레임 안에서 다시 켜도, 이전 루프가 끝난 다음에 켜서 루프가 하나만 남아야 한다', async () => {
    const { flushFrame, liveLoops, requestFrame, scrollTrigger } = createHarness(0);
    const lifecycle = createScrollTriggerLifecycle(requestFrame);

    lifecycle.release(scrollTrigger);
    const activation = lifecycle.activate(scrollTrigger);

    expect(scrollTrigger.enable).not.toHaveBeenCalled();
    flushFrame();
    await activation;
    flushFrame();
    flushFrame();

    expect(scrollTrigger.enable).toHaveBeenCalledTimes(1);
    expect(liveLoops()).toBe(1);
  });

  it('끄고 켜기를 여러 번 되풀이해도, 루프는 하나만 남아야 한다', async () => {
    const { flushFrame, liveLoops, requestFrame, scrollTrigger } = createHarness(0);
    const lifecycle = createScrollTriggerLifecycle(requestFrame);

    for (let round = 0; round < 3; round += 1) {
      lifecycle.release(scrollTrigger);
      const activation = lifecycle.activate(scrollTrigger);
      flushFrame();
      await activation;
    }
    flushFrame();

    expect(liveLoops()).toBe(1);
  });

  it('끈 적이 없으면, 루프가 두 겹으로 돌지 않게 다시 켜지 않아야 한다', async () => {
    const { requestFrame, scrollTrigger } = createHarness(0);
    const lifecycle = createScrollTriggerLifecycle(requestFrame);

    await lifecycle.activate(scrollTrigger);

    expect(scrollTrigger.enable).not.toHaveBeenCalled();
  });

  it('다시 켜는 중에 또 켜 달라고 하면, 같은 대기를 공유해 한 번만 켜야 한다', async () => {
    const { flushFrame, requestFrame, scrollTrigger } = createHarness(0);
    const lifecycle = createScrollTriggerLifecycle(requestFrame);

    lifecycle.release(scrollTrigger);
    const first = lifecycle.activate(scrollTrigger);
    const second = lifecycle.activate(scrollTrigger);
    flushFrame();
    await Promise.all([first, second]);

    expect(scrollTrigger.enable).toHaveBeenCalledTimes(1);
  });

  it('다시 켜는 중에 정리가 와도, 곧 만들어질 인스턴스를 위해 끄지 않아야 한다', async () => {
    const { flushFrame, requestFrame, scrollTrigger } = createHarness(0);
    const lifecycle = createScrollTriggerLifecycle(requestFrame);

    lifecycle.release(scrollTrigger);
    const activation = lifecycle.activate(scrollTrigger);
    lifecycle.release(scrollTrigger);
    flushFrame();
    await activation;

    expect(scrollTrigger.disable).toHaveBeenCalledTimes(1);
    expect(scrollTrigger.enable).toHaveBeenCalledTimes(1);
  });

  it('함께 기다리던 쪽 하나가 먼저 떠나도, 아직 인스턴스를 만들려는 쪽이 있으면 켜진 채로 두어야 한다', async () => {
    const { flushFrame, isEnabled, requestFrame, scrollTrigger } = createHarness(0);
    const lifecycle = createScrollTriggerLifecycle(requestFrame);

    lifecycle.release(scrollTrigger);
    const leaving = lifecycle.activate(scrollTrigger);
    const staying = lifecycle.activate(scrollTrigger);
    flushFrame();
    await Promise.all([leaving, staying]);
    lifecycle.release(scrollTrigger);

    expect(scrollTrigger.disable).toHaveBeenCalledTimes(1);
    expect(isEnabled()).toBe(true);
  });

  it('켜 달라고 한 쪽이 모두 떠나면, 남은 인스턴스가 없을 때 ScrollTrigger를 꺼야 한다', async () => {
    const { flushFrame, isEnabled, requestFrame, scrollTrigger } = createHarness(0);
    const lifecycle = createScrollTriggerLifecycle(requestFrame);

    lifecycle.release(scrollTrigger);
    const first = lifecycle.activate(scrollTrigger);
    const second = lifecycle.activate(scrollTrigger);
    flushFrame();
    await Promise.all([first, second]);
    lifecycle.release(scrollTrigger);
    lifecycle.release(scrollTrigger);

    expect(scrollTrigger.disable).toHaveBeenCalledTimes(2);
    expect(isEnabled()).toBe(false);
  });
});
