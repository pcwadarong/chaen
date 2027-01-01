import { type Doorway, keepOnFloor } from '@/entities/walker/model/doorway';
import { DESK_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { DEFAULT_WALK, type Spot, type WalkGround } from '@/entities/walker/model/walk';
import { roomWalkView } from '@/entities/walker/model/walk-camera';

export type OfficeStation = 'resume' | 'printer' | 'documents';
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
/** 서랍 한 줄의 높이입니다. */
export const DRAWER_ROW = (DRAWER_HEIGHT - 0.226) / 3;
/**
 * 이력서와 포트폴리오가 든 칸입니다. 위에서 두 번째 줄, 왼쪽에서 세 번째입니다.
 * 평소에는 `ajar`만큼 나와 있고, 누르면 `open`까지 나옵니다.
 */
export const DOCUMENT_DRAWER = { ajar: 0.24, open: 0.42, x: 3.015, y: 0.12 + DRAWER_ROW * 1.5 };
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
  if (x > 1.65 && z < 0.38) return x > 2.72 ? 'documents' : 'printer';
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

/** 들어온 뒤 프린터가 부르는 때(ms)입니다. 불이 켜질 때마다 소리도 한 번 납니다. 마지막에는 켜진 채로 둡니다. */
export const PRINTER_CALL = { beats: [800, 960, 1120], gap: 80, end: 1200 } as const;

/**
 * 처음 들어온 사람에게 프린터를 알리는 표시등입니다.
 *
 * @param ms 장면이 보인 뒤 지난 시간입니다.
 */
export const callLight = (ms: number) => {
  const { beats, gap } = PRINTER_CALL;
  const last = beats.filter(beat => ms >= beat).at(-1);
  if (last === undefined) return 'off';
  return last === beats.at(-1) || ms < last + gap ? 'green' : 'off';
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

/**
 * 서랍이 나온 거리를 한 프레임만큼 옮깁니다. 동작 줄이기에서는 바로 자리를 잡습니다.
 *
 * @param offset 지금 나온 거리입니다.
 * @param goal 나와야 할 거리입니다.
 * @param dt 지난 시간(초)입니다.
 * @param reduced 동작 줄이기를 켰는지입니다.
 * @returns 새 거리입니다. 거의 닿으면 `goal`이 되어 화면을 더 그리지 않습니다.
 */
export const stepDrawer = (offset: number, goal: number, dt: number, reduced: boolean) => {
  const next = goal + (offset - goal) * Math.exp(-7 * dt);
  return reduced || Math.abs(next - goal) < 0.001 ? goal : next;
};

/** 프린터가 뽑는 A4 종이의 폭과 높이입니다. 프린터의 배율을 곱하기 전입니다. */
export const NOTE_SHEET = [0.457, (0.457 * 297) / 210] as const;

/**
 * 들어 올린 종이를 둘 자리입니다. 세로 화면은 너비에, 가로 화면은 높이에 맞추고 위쪽 메뉴를 비킵니다.
 * 눕힌 휴대폰은 높이에 맞추면 글이 너무 작아져, 글이 없는 종이 아래쪽을 화면 밖에 둡니다.
 *
 * @param aspect 화면의 가로 나누기 세로입니다.
 * @param fov 세로 시야각입니다.
 * @returns 카메라에서의 거리와, 화면 가운데에서 내릴 거리입니다.
 */
export const notePlace = (aspect: number, fov: number) => {
  const visible = 2 * Math.tan((fov * Math.PI) / 360);
  const [width, height] = NOTE_SHEET.map(side => side * OFFICE_PROPS.printer.scale);
  const isShort = aspect > 1.9;
  const distance = Math.max(
    width / (0.92 * visible * aspect),
    height / ((isShort ? 1.1 : 0.84) * visible),
  );
  const tall = height / (visible * distance);
  const top = isShort ? 0.13 : Math.max(0.11, (1 - tall) / 2);

  return { distance, drop: (top + tall / 2 - 0.5) * visible * distance };
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * `focus`가 1이면 프린터 앞에 섭니다.
 * 걸을 때는 로비처럼 수평에 가까운 구도를 유지하고, 벽 근처에서만 회전 반경을 제한합니다.
 */
export const officeView = (
  walker: Spot,
  aspect: number,
  look: { yaw: number; pitch: number; zoom: number },
  focus: number,
) => {
  const walk = roomWalkView(walker, aspect, look);
  const { printer } = OFFICE_PROPS;
  const [targetX, targetY, targetZ] = printer.at(0, 0.26, 0.066);
  const mix = (v: number, close: number) => v + (close - v) * focus;
  const distance = mix(walk.distance, printer.scale * Math.max(2.76, 2.05 / aspect));
  const pitch = mix(walk.pitch, 0.358);
  const desired = mix(walk.yaw, -0.146);
  const x = mix(walk.x, targetX);
  const y = mix(walk.y, targetY - distance * 0.088);
  const z = mix(walk.z, targetZ);

  const r = distance * Math.cos(pitch);
  const yaw = Math.asin(clamp(Math.sin(desired), (-4.52 - x) / r, (4.52 - x) / r));
  return {
    x: x + r * Math.sin(yaw),
    y: y + distance * Math.sin(pitch),
    z: z + r * Math.cos(yaw),
    yaw,
    pitch,
    fov: mix(walk.fov, 33),
  };
};
