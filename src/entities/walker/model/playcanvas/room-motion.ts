import type { BoundingBox, BoundingSphere, GraphNode } from 'playcanvas';

export type PlantName =
  | 'floorPlant'
  | 'shelfPlant'
  | 'leftPlant'
  | 'rightPlant'
  | 'flowerPot'
  | 'hangingPlant';
export type RoomProp = {
  name: PlantName | 'globe' | 'shelfBook' | 'drawer' | 'chandelier' | 'gameConsole';
  bounds: BoundingBox | BoundingSphere;
  touch: () => void;
  update: (dt: number, reduced: boolean) => boolean;
};

/** 기울어진 자전축을 보존한 채 남은 회전량을 적분합니다. 연타해도 최고 속도를 넘지 않습니다. */
export const createSpin = (sphere: GraphNode) => {
  const drag = 156;
  let speed = 0;
  /** 누를 때마다 회전 속도를 더합니다. */
  const touch = () => {
    speed = Math.min(535, speed + 378);
  };
  /** 마지막 프레임에서도 정지하기까지의 각도만 돌립니다. */
  const update = (dt: number, reduced: boolean) => {
    if (!speed) return false;
    const next = reduced ? 0 : Math.max(0, speed - drag * dt);
    const angle = reduced ? 45 : (speed * speed - next * next) / (2 * drag);
    sphere.rotateLocal(0, angle, 0);
    speed = next;
    return true;
  };
  return { touch, update };
};

/** 화초마다 느린 잎과 빠른 잎의 변위를 한 쌍으로 보냅니다. 중간 박자는 정점에서 섞습니다. */
export const createSway = (bend: Float32Array, index: number, travel: number) => {
  const duration = 1.5;
  const offset = index * 2;
  let elapsed = duration,
    slow = 0,
    fast = 0;
  /** 연타해도 위치가 튀거나 흔들림이 누적되지 않도록 두 박자의 변위를 이어받습니다. */
  const touch = () => {
    slow = bend[offset];
    fast = bend[offset + 1];
    elapsed = 0;
  };
  /** 처음 80ms 동안 부드럽게 힘을 싣고, 느린 잎은 먼저 움직인 잎이 휠 때부터 따라갑니다. */
  const wave = (start: number, frequency: number, gain: number, delay: number) => {
    const time = Math.max(0, elapsed - delay);
    const phase = time * frequency;
    const t = Math.min(1, time / 0.08);
    const ease = t * t * (3 - 2 * t);
    const impulse = Math.max(0, travel - Math.abs(start));
    return start * Math.cos(phase) - ease * gain * impulse * Math.sin(phase);
  };
  /** 마지막 프레임에 원위치로 돌려놓고 다음 입력까지 갱신을 멈춥니다. */
  const update = (dt: number, reduced: boolean) => {
    if (elapsed >= duration) return false;
    elapsed = reduced ? duration : Math.min(duration, elapsed + dt);
    if (elapsed === duration) {
      bend[offset] = bend[offset + 1] = 0;
    } else {
      const decay = Math.exp(-2.25 * elapsed) * (1 - elapsed / duration);
      bend[offset] = decay * wave(slow, 9.5, 1.45, 0.085);
      bend[offset + 1] = decay * wave(fast, 14, 1.35, 0);
    }
    return true;
  };
  return { touch, update };
};

/** 장면의 기존 루프에서 갱신합니다. 움직이는 소품이 여러 개여도 화면 요청은 한 프레임으로 합칩니다. */
export const stepRoomProps = (props: readonly RoomProp[], dt: number, reduced: boolean) => {
  let changed = false;
  for (const prop of props) if (prop.update(dt, reduced)) changed = true;
  return changed;
};

/** 이미 움직이는 소품은 제자리로 돌아온 뒤에만 다음 입력을 받습니다. */
const createExcursion = (duration: number, pose: (seconds: number) => void) => {
  let elapsed = duration;
  const touch = () => {
    if (elapsed === duration) elapsed = 0;
  };
  const update = (dt: number, reduced: boolean) => {
    if (elapsed === duration) return false;
    elapsed = reduced ? duration : Math.min(duration, elapsed + dt);
    pose(elapsed);
    return true;
  };
  return { touch, update };
};

/** 책과 서랍은 원점을 기준으로 미끄러져 잠시 머물고, 돌아올 때는 조금 더 느리게 움직입니다. */
export const createSlide = (node: GraphNode, travel: readonly [number, number, number]) => {
  const home = node.getLocalPosition().clone();
  return createExcursion(0.94, elapsed => {
    const t = Math.max(0, Math.min(1, elapsed / 0.24, (0.94 - elapsed) / 0.58));
    const amount = t * t * (3 - 2 * t);
    node.setLocalPosition(
      home.x + travel[0] * amount,
      home.y + travel[1] * amount,
      home.z + travel[2] * amount,
    );
  });
};

/** 천장의 고정점에서 금속 틀과 전구를 함께 흔듭니다. 두 번 왕복한 뒤 원래 각도에 멈춥니다. */
export const createSwing = (pivot: GraphNode) =>
  createExcursion(1.6, elapsed => {
    const t = elapsed / 1.6;
    pivot.setLocalEulerAngles(0, 0, 6 * Math.sin(4 * Math.PI * t) * (1 - t) ** 2);
  });

const TWINKLE = { delay: 0.11, life: 0.46 };

/** 별이 하나씩 커졌다 사라지고, 그동안 `shine`에 0에서 1까지 올랐다 내려오는 밝기를 넘깁니다. */
export const createTwinkle = (stars: readonly GraphNode[], shine: (amount: number) => void) => {
  const duration = TWINKLE.delay * (stars.length - 1) + TWINKLE.life;
  /** 끝나면 크기가 0이 되어 보이지 않습니다. */
  const pose = (elapsed: number) => {
    for (const [i, star] of stars.entries()) {
      const t = Math.max(0, Math.min(1, (elapsed - i * TWINKLE.delay) / TWINKLE.life));
      const size = t === 1 ? 0 : Math.sin(Math.PI * t);
      star.setLocalScale(size, size, size);
      star.setLocalEulerAngles(0, 0, 40 * t - 20);
    }
    shine(elapsed === duration ? 0 : Math.sin((Math.PI * elapsed) / duration));
  };
  pose(0);
  return createExcursion(duration, pose);
};
