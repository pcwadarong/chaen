type ScrollTriggerSwitch = {
  disable: () => void;
  enable: () => void;
  getAll: () => readonly unknown[];
};

type RequestFrame = (callback: () => void) => void;

/**
 * ScrollTrigger 전역 스위치를 켜고 끄는 시점을 관리합니다.
 *
 * 인스턴스를 kill 해도 플러그인은 켜진 채로 남아 매 프레임 rAF 루프를 돌리므로,
 * 마지막 인스턴스가 사라질 때 끄고 다시 쓸 때만 켭니다.
 * `activate`를 부른 쪽은 인스턴스를 만들었든 못 만들었든 `release`를 정확히 한 번 불러야 합니다.
 *
 * @param requestFrame 다음 프레임에 콜백을 부르는 함수입니다. 기본값은 `requestAnimationFrame`입니다.
 * @returns 인스턴스를 만들기 전에 기다리는 `activate`와 정리할 때 부르는 `release`입니다.
 */
export const createScrollTriggerLifecycle = (
  requestFrame: RequestFrame = callback => window.requestAnimationFrame(callback),
) => {
  let state: 'disabled' | 'enabled' | 'enabling' = 'enabled';
  let enabling: Promise<void> | null = null;
  let holders = 0;

  return {
    /**
     * 직접 끈 ScrollTrigger를 다시 켭니다. 꺼진 채로 만든 인스턴스는 아무 일도 하지 않습니다.
     *
     * disable은 이미 예약된 루프 콜백을 취소하지 않아서, 같은 프레임 안에 켜면 그 콜백이
     * 켜진 상태를 보고 이어 돌아 루프가 두 겹이 됩니다. 한 프레임 뒤, 예약된 콜백이
     * 꺼진 상태를 보고 끝난 다음에 켭니다.
     *
     * @param scrollTrigger gsap/ScrollTrigger 에서 불러온 플러그인입니다.
     * @returns ScrollTrigger가 켜지면 이행하는 promise입니다.
     */
    activate: (scrollTrigger: ScrollTriggerSwitch): Promise<void> => {
      holders += 1;

      if (state === 'enabled') return Promise.resolve();
      if (state === 'enabling' && enabling) return enabling;

      state = 'enabling';
      enabling = new Promise(resolve => {
        requestFrame(() => {
          scrollTrigger.enable();
          state = 'enabled';
          enabling = null;
          resolve();
        });
      });

      return enabling;
    },
    /**
     * 남은 인스턴스가 없으면 ScrollTrigger를 꺼 전역 리스너와 rAF 루프를 멈춥니다.
     * 다시 켜는 중이거나, 켜지기를 기다렸다가 아직 인스턴스를 만들지 않은 쪽이 있으면 끄지 않습니다.
     * 그 사이에 끄면 꺼진 플러그인으로 만든 인스턴스가 스크롤에 반응하지 않습니다.
     *
     * @param scrollTrigger gsap/ScrollTrigger 에서 불러온 플러그인입니다.
     */
    release: (scrollTrigger: ScrollTriggerSwitch) => {
      holders = Math.max(0, holders - 1);

      if (holders > 0 || state !== 'enabled' || scrollTrigger.getAll().length > 0) return;

      scrollTrigger.disable();
      state = 'disabled';
    },
  };
};
