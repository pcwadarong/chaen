import { type Doorway, keepOnFloor } from '@/entities/walker/model/doorway';
import { DESK_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { DEFAULT_WALK, type Spot, type WalkGround } from '@/entities/walker/model/walk';

export type OfficeStation = 'resume' | 'printer';
export type PrinterState = 'idle' | 'printing' | 'ready';
/** 받침에 닿는 점을 기준으로 모형과 선택 영역, 확대 카메라에 같은 배율을 적용합니다. */
const place = (x: number, y: number, z: number, scale: number) => ({
  scale,
  /** 받침에서의 상대 거리를 방 안의 위치로 바꿉니다. */
  at: (dx: number, dy: number, dz: number) =>
    [x + dx * scale, y + dy * scale, z + dz * scale] as const,
  /** 서로 다른 축의 폭과 높이를 한 번만 줄입니다. */
  size: (w: number, h: number, d: number) => [w * scale, h * scale, d * scale] as const,
});

const pad = DESK_HEIGHT + 0.016;
export const DRAWER_HEIGHT = 0.98;
export const OFFICE_PROPS = {
  resume: place(0, pad, 0, 0.63),
  lamp: place(-0.87, pad, -0.086, 0.7),
  pen: place(0.72, pad, 0.04, 0.57),
  game: place(-2.55, 0.72, 0.32, 0.6),
  printer: place(2.42, DRAWER_HEIGHT, -1.43, 0.8),
};

/** 입장할 때는 문간에서 한 걸음 떨어져 책상을 봅니다. */
export const OFFICE_ENTRY = { heading: Math.PI, x: 0, z: 2.18 };
/** 마을로 나가는 문간입니다. 기본 구도에서 문턱이 보이는 자리에서 시작합니다. */
export const OFFICE_DOORWAY: Doorway = { from: 2.7, halfX: 0.65, to: 3.7, x: 0 };
export const OFFICE_PACE = {
  walk: DEFAULT_WALK,
  jog: { speed: 2.35, stride: 1.44 },
  run: { speed: 4.1, stride: 2.3 },
};
/** 양쪽 탁자와 책상 사이의 틈은 몸보다 좁아 앞쪽 모서리를 따라 걷습니다. 오른쪽은 서랍장 바로 앞까지 들어갑니다. */
export const OFFICE_GROUND: WalkGround = {
  radius: 0.24,
  floorAt: (x, z) => (Math.abs(x) < 2 && z < 1.48 ? 0.022 : 0),
  pushOut: ({ x, z }, r) => {
    x = Math.max(-3.24, Math.min(3.43, x));
    ({ x, z } = keepOnFloor(OFFICE_DOORWAY, { x, z: Math.max(-0.97 + r, z) }, r));
    if (x < -1.48 - r) {
      const d = x + 2.55;
      z = Math.max(z, 0.38, 0.32 + Math.sqrt(Math.max(0, (0.48 + r) ** 2 - d * d)));
    } else if (x < 1.48 + r && z < 0.65 + r) {
      if (1.48 + r - Math.abs(x) < 0.65 + r - z) x = Math.sign(x) * (1.48 + r);
      else z = 0.65 + r;
    }
    return { x, z };
  },
};
/** 3D 물체를 직접 누르는 대신 가까운 물건을 키로 고를 수 있습니다. */
export const nearbyStation = ({ x, z }: Spot): OfficeStation | null => {
  if (x > 1.65 && z < 0.38) return 'printer';
  return Math.abs(x) < 1.47 && z < 1.51 ? 'resume' : null;
};
/** 화면 밖에서 출력이 끝나도 돌아올 때 실제 상태로 즉시 맞춥니다. */
export const printerFrame = (state: PrinterState, ms: number, reduced: boolean) => {
  const led = state === 'idle' ? 'off' : 'green';
  const progress =
    state === 'ready' ? 1 : state === 'printing' ? (reduced ? 1 : Math.min(1, ms / 1380)) : 0;
  const active = state === 'printing' && progress < 1;
  return { progress, led, active } as const;
};

/** 종이가 배출구를 다 빠져나오면 알리는 시간입니다. */
export const PRINT_MS = 1500;
/** 뽑은 종이를 들거나 내려놓는 시간(초)입니다. */
const LIFT_SECONDS = { up: 0.6, down: 0.28 };

/** 다 나온 종이는 눈앞으로 들어 올리고, 물러나면 배출구에 내려놓습니다. */
export const stepLift = (lift: number, isHeld: boolean, dt: number, reduced: boolean) => {
  if (reduced) return Number(isHeld);
  return isHeld
    ? Math.min(1, lift + dt / LIFT_SECONDS.up)
    : Math.max(0, lift - dt / LIFT_SECONDS.down);
};

/** 들어 올린 종이가 화면에 다 들어오는 거리입니다. 세로 화면은 너비에, 가로 화면은 높이에 맞춥니다. */
export const noteDistance = (aspect: number, fov: number) => {
  const visible = 2 * Math.tan((fov * Math.PI) / 360);
  return (
    OFFICE_PROPS.printer.scale * Math.max(0.46 / (0.86 * visible * aspect), 0.46 / (0.7 * visible))
  );
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * `focus`가 1이면 프린터 앞에 섭니다.
 * 책상으로 가까이 가면 머리 너머로 책이 보이게 시점을 높이고, 벽 근처에서는 회전 반경 안에서 볼 수 있는 각도까지만 돕니다.
 */
export const officeView = (
  walker: Spot,
  aspect: number,
  look: { yaw: number; pitch: number; zoom: number },
  focus: number,
) => {
  const portrait = clamp((1.18 - aspect) / 0.72, 0, 1);
  const follow = clamp(
    Math.max((look.zoom - 1) * 0.91, Math.abs(look.yaw) * 2.14, (look.pitch - 0.211) * 1.64),
    0,
    1,
  );
  const approach = clamp((OFFICE_ENTRY.z - walker.z) / 1.28, 0, 1);
  // 이력서 앞에서는 책과 캐릭터를 가까이 담고 옆 탁자와 프린터로 갈 때는 다시 넓게 봅니다.
  const center = clamp((1.78 - Math.abs(walker.x)) / 0.84, 0, 1);
  const progress = approach * center;
  const close = progress * progress * (3 - 2 * progress) * (1 - follow);
  const { printer } = OFFICE_PROPS;
  const [targetX, targetY, targetZ] = printer.at(0, 0.26, 0.066);
  const mix = (v: number, close: number) => v + (close - v) * focus;
  // 세로에서는 양쪽 물건이 보이도록 높은 곳에서 내려다보고, 확대하면 다시 사람을 따라갑니다.
  const wide = portrait * (1 - follow);
  const distance = mix(
    ((10.31 + wide * 3.31) * (1 - 0.13 * close)) / look.zoom,
    printer.scale * Math.max(2.76, 2.05 / aspect),
  );
  const pitch = mix(
    Math.min(0.99, look.pitch + 0.16 * wide + approach * (0.09 + 0.465 * center)),
    0.358,
  );
  const desired = mix(look.yaw, -0.146);
  const x = mix(walker.x * (0.31 + 0.69 * follow), targetX);
  const y = mix(
    1.34 -
      0.32 * (1 - portrait) * (1 - follow) -
      0.37 * follow -
      0.265 * approach +
      0.27 * follow * approach,
    targetY - distance * 0.088,
  );
  const z = mix(
    0.12 + (walker.z - OFFICE_ENTRY.z) * 0.46 + follow * (1.6 - 0.81 * approach),
    targetZ,
  );

  const r = distance * Math.cos(pitch);
  const yaw = Math.asin(clamp(Math.sin(desired), (-4.52 - x) / r, (4.52 - x) / r));
  return {
    x: x + r * Math.sin(yaw),
    y: y + distance * Math.sin(pitch),
    z: z + r * Math.cos(yaw),
    yaw,
    pitch,
    fov: mix(32.1 + wide * 18.8, 33),
  };
};
