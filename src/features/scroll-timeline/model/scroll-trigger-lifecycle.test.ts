/* @vitest-environment node */

import { createScrollTriggerLifecycle } from '@/features/scroll-timeline/model/scroll-trigger-lifecycle';

/**
 * 남은 인스턴스 수를 정할 수 있는 ScrollTrigger 대역을 만듭니다.
 *
 * @param remainingTriggers getAll()이 돌려줄 인스턴스 수입니다.
 * @returns enable/disable 호출을 기록하는 대역입니다.
 */
const createScrollTriggerDouble = (remainingTriggers: number) => ({
  disable: vi.fn(),
  enable: vi.fn(),
  getAll: vi.fn(() => Array.from({ length: remainingTriggers }, () => ({}))),
});

describe('scroll-trigger-lifecycle', () => {
  let lifecycle: ReturnType<typeof createScrollTriggerLifecycle>;

  beforeEach(() => {
    lifecycle = createScrollTriggerLifecycle();
  });

  it('마지막 인스턴스가 사라지면, 페이지를 떠난 뒤에도 도는 전역 루프를 멈추도록 ScrollTrigger를 꺼야 한다', () => {
    const scrollTrigger = createScrollTriggerDouble(0);

    lifecycle.release(scrollTrigger);

    expect(scrollTrigger.disable).toHaveBeenCalledTimes(1);
  });

  it('다른 인스턴스가 남아 있으면, 그 인스턴스가 멈추지 않게 ScrollTrigger를 끄지 않아야 한다', () => {
    const scrollTrigger = createScrollTriggerDouble(1);

    lifecycle.release(scrollTrigger);

    expect(scrollTrigger.disable).not.toHaveBeenCalled();
  });

  it('직접 끈 적이 있으면, 새 인스턴스가 빈 객체가 되지 않게 만들기 전에 다시 켜야 한다', () => {
    const scrollTrigger = createScrollTriggerDouble(0);

    lifecycle.release(scrollTrigger);
    lifecycle.activate(scrollTrigger);

    expect(scrollTrigger.enable).toHaveBeenCalledTimes(1);
  });

  it('끈 적이 없으면, 루프가 두 겹으로 돌지 않게 다시 켜지 않아야 한다', () => {
    const scrollTrigger = createScrollTriggerDouble(0);

    lifecycle.activate(scrollTrigger);
    lifecycle.activate(scrollTrigger);

    expect(scrollTrigger.enable).not.toHaveBeenCalled();
  });

  it('한 번 다시 켠 뒤에는, 다시 끄기 전까지 또 켜지 않아야 한다', () => {
    const scrollTrigger = createScrollTriggerDouble(0);

    lifecycle.release(scrollTrigger);
    lifecycle.activate(scrollTrigger);
    lifecycle.activate(scrollTrigger);

    expect(scrollTrigger.enable).toHaveBeenCalledTimes(1);
  });
});
