export type SpringValue = { value: number; velocity: number };

/**
 * 튕기지 않고 목표에 다가가는 스프링을 한 걸음 진행합니다.
 * 속도를 이어받아 천천히 출발하고 천천히 멈추며, 가는 도중 목표가 바뀌어도 끊기지 않습니다.
 *
 * @param rate 클수록 빨리 도착합니다.
 */
export const stepSpring = (spring: SpringValue, goal: number, rate: number, delta: number) => {
  const offset = spring.value - goal;
  const drift = (spring.velocity + rate * offset) * delta;
  const decay = Math.exp(-rate * delta);

  spring.value = goal + (offset + drift) * decay;
  spring.velocity = (spring.velocity - rate * drift) * decay;
};
