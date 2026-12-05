type ScrollTriggerSwitch = {
  disable: () => void;
  enable: () => void;
  getAll: () => readonly unknown[];
};

/**
 * ScrollTrigger 전역 스위치를 켜고 끄는 시점을 관리합니다.
 *
 * 인스턴스를 kill 해도 플러그인은 켜진 채로 남아 매 프레임 rAF 루프를 돌리므로,
 * 마지막 인스턴스가 사라질 때 끄고 다시 쓸 때만 켭니다.
 *
 * @returns 인스턴스를 만들기 전에 부르는 `activate`와 정리할 때 부르는 `release`입니다.
 */
export const createScrollTriggerLifecycle = () => {
  let isDisabledByRelease = false;

  return {
    /**
     * 직접 끈 ScrollTrigger를 다시 켭니다. 꺼진 채로 만든 인스턴스는 아무 일도 하지 않습니다.
     * 켜진 상태에서 enable을 또 부르면 루프가 두 겹이 되어 끈 적이 있을 때만 켭니다.
     *
     * @param scrollTrigger gsap/ScrollTrigger 에서 불러온 플러그인입니다.
     */
    activate: (scrollTrigger: ScrollTriggerSwitch) => {
      if (!isDisabledByRelease) return;

      scrollTrigger.enable();
      isDisabledByRelease = false;
    },
    /**
     * 남은 인스턴스가 없으면 ScrollTrigger를 꺼 전역 리스너와 rAF 루프를 멈춥니다.
     *
     * @param scrollTrigger gsap/ScrollTrigger 에서 불러온 플러그인입니다.
     */
    release: (scrollTrigger: ScrollTriggerSwitch) => {
      if (scrollTrigger.getAll().length > 0) return;

      scrollTrigger.disable();
      isDisabledByRelease = true;
    },
  };
};
