/** 한 번 켜거나 끌 때 걸리는 시간(초)입니다. */
const FADE_SECONDS = 0.4;

/** 진행률을 0과 1 사이에서 왕복시킵니다. 도중에 다시 누르면 같은 곡선을 거꾸로 따라갑니다. */
export const stepLampPhase = (phase: number, on: boolean, dt: number, reduced: boolean) => {
  const goal = Number(on);
  if (reduced || phase === goal) return goal;
  const step = dt / FADE_SECONDS;
  // 프레임 간격을 누적한 오차가 마지막 한 프레임을 더 요청하지 않게 합니다.
  if (Math.abs(goal - phase) <= step + 1e-8) return goal;
  return on ? phase + step : phase - step;
};

/** 켜고 끄는 양 끝에서 밝기의 변화가 완만해지도록 합니다. */
export const lampBrightness = (phase: number) => phase * phase * (3 - 2 * phase);
