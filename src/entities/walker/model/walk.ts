/** 바닥의 한 자리(m)입니다. */
export type Spot = { x: number; z: number };

/** 걷는 사람입니다. 각도는 라디안이고, 0이면 남쪽을 봅니다. */
export type Walker = Spot & {
  /** 걸은 거리로 돌린 걸음의 위상입니다. 시간으로 돌리면 발이 미끄러집니다. */
  gait: number;
  /** 진행 방향으로 1m당 오르는 높이입니다. 내리막은 음수입니다. */
  incline: number;
  heading: number;
  isGrounded: boolean;
  /** 눌린 점프를 기억하는 남은 시간입니다. 땅에 닿기 직전에 눌러도 뜁니다. */
  jumpWait: number;
  /** 착지한 뒤 지난 시간입니다. */
  landed: number;
  velocity: { x: number; y: number; z: number };
  /** 물에 잠긴 정도입니다. 0이면 물 밖이고, 1이면 무릎까지 잠겼습니다. */
  wade: number;
  y: number;
};

export type WalkInput = {
  isRunning: boolean;
  /** 이번 프레임에 점프를 눌렀는지입니다. */
  jump: boolean;
  /** 가려는 방향과 세기입니다. 길이는 1을 넘지 않습니다. */
  move: Spot;
};

/** 걷고 뛰는 빠르기(m/s)와, 그때 두 걸음에 나아가는 거리(m)입니다. 보폭이 짧으면 같은 빠르기에도 발을 종종거립니다. */
export type WalkPace = {
  jog: { speed: number; stride: number };
  run: { speed: number; stride: number };
  walk: { speed: number; stride: number };
};

/** 걷는 곳입니다. 막힌 것과 바닥의 높이를 알려 줍니다. */
export type WalkGround = {
  /** 발이 `reach`까지 닿을 때 디디는 바닥의 높이입니다. */
  floorAt: (x: number, z: number, reach?: number) => number;
  /** 막힌 것에서 밀려난 자리입니다. `y`는 발의 높이입니다. */
  pushOut: (spot: Spot, radius: number, y: number) => Spot;
  radius: number;
  /** 물에 잠긴 깊이(m)입니다. 물이 없는 곳이면 뺍니다. */
  waterDepthAt?: (x: number, z: number, y: number) => number;
};

/** 한 걸음 43.75cm, 분당 약 181보입니다. 작은 방에서는 캐릭터와 같은 배율로 줄입니다. */
export const DEFAULT_WALK = { speed: 1.32, stride: 0.875 } as const;

/** 걸어서 오르내리는 턱의 높이(m)입니다. 이보다 높으면 뛰어올라야 합니다. */
export const STEP_UP = 0.3;
const JUMP_SPEED = 5.4;
const GRAVITY = 16;
const JUMP_BUFFER = 0.12;
/** 걷고 멈출 때의 빠르기입니다. 공중에서는 방향을 천천히 바꿉니다. */
const GROUND_RESPONSE = 12;
const AIR_RESPONSE = 3;
const TURN_RESPONSE = 14;
/** 이보다 느리면 몸을 돌리지 않아, 멈출 때 떨리지 않습니다. */
const TURN_FROM = 0.2;
/** 무릎까지 잠기는 깊이(m)와, 그때 남는 빠르기, 보폭, 점프의 몫입니다. */
const WADE = { depth: 0.22, jump: 0.85, speed: 0.55, stride: 0.75 } as const;
/** 공중에서 단의 모서리에 이만큼 못 미쳐도 올라섭니다. */
const AIR_STEP = 0.12;
/** 오래 쉰 프레임에서 벽을 뚫지 않게 자릅니다. */
const MAX_DELTA = 0.05;
/** 한 번에 옮기는 가장 긴 거리(m)입니다. 몸의 반지름보다 짧아야 난간처럼 얇은 것을 건너뛰지 않습니다. */
const MAX_STRIDE = 0.2;
/** 착지의 흔들림이 다 가라앉은 시간입니다. 무한대로 두면 자세를 계산할 때 NaN이 됩니다. */
const LONG_LANDED = 60;

/**
 * 멈춰 선 사람을 만듭니다.
 *
 * @param from 서는 자리와 보는 쪽입니다.
 * @param y 그 자리의 바닥 높이입니다.
 */
export const createWalker = (
  { heading, x, z }: Pick<Walker, 'heading' | 'x' | 'z'>,
  y: number,
): Walker => ({
  gait: 0,
  incline: 0,
  heading,
  isGrounded: true,
  jumpWait: 0,
  landed: LONG_LANDED,
  velocity: { x: 0, y: 0, z: 0 },
  wade: 0,
  x,
  y,
  z,
});

/** 두 각도의 가장 짧은 차이입니다. */
export const shortestTurn = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** 서 있는 자리에서 물에 잠긴 정도(0~1)입니다. */
const wadeOf = ({ x, y, z }: Walker, { waterDepthAt }: WalkGround) =>
  Math.min(1, (waterDepthAt?.(x, z, y) ?? 0) / WADE.depth);

/** 땅 위의 속도입니다. */
export const speedOf = ({ velocity }: Walker) => Math.hypot(velocity.x, velocity.z);

/**
 * 한 프레임을 걷습니다. `walker`를 그 자리에서 고칩니다. 화면 연출은 여기에 섞지 않습니다.
 *
 * @param walker 걷는 사람입니다.
 * @param input 이번 프레임의 조작입니다.
 * @param elapsed 지난 시간(초)입니다.
 * @param ground 걷는 곳입니다.
 * @param pace 그곳에서 걷고 뛰는 빠르기입니다.
 */
export const stepWalker = (
  walker: Walker,
  input: WalkInput,
  elapsed: number,
  ground: WalkGround,
  { run, walk, jog }: WalkPace,
) => {
  const delta = Math.min(elapsed, MAX_DELTA);
  if (delta <= 0) return;

  const { velocity } = walker;
  /** 물에 잠긴 만큼 줄어드는 몫입니다. */
  const drag = (left: number) => 1 - (1 - left) * walker.wade;
  // 방향을 오래 눌러도 계속 걷습니다. Shift나 스틱 끝 입력으로만 달리며 중간 보폭은 가감속에 씁니다.
  // 낮은 단 앞에서 제자리로 뛰어도 착지 전에 몸 반경만큼 전진할 수 있게 공중 조작에 여유를 둡니다.
  const walkingSpeed = walker.isGrounded ? walk.speed : (walk.speed + jog.speed) / 2;
  const speed = (input.isRunning ? run.speed : walkingSpeed) * drag(WADE.speed);
  const response = 1 - Math.exp(-(walker.isGrounded ? GROUND_RESPONSE : AIR_RESPONSE) * delta);
  velocity.x += (input.move.x * speed - velocity.x) * response;
  velocity.z += (input.move.z * speed - velocity.z) * response;

  const steps = Math.max(1, Math.ceil((speedOf(walker) * delta) / MAX_STRIDE));
  let next: Spot = walker;
  for (let step = 0; step < steps; step += 1)
    next = ground.pushOut(
      { x: next.x + (velocity.x * delta) / steps, z: next.z + (velocity.z * delta) / steps },
      ground.radius,
      walker.isGrounded ? walker.y : walker.y - STEP_UP + AIR_STEP,
    );
  const movedX = next.x - walker.x;
  const movedZ = next.z - walker.z;
  // 벽에 막힌 만큼 속도를 잃어, 제자리에서 달리는 모습이 나오지 않습니다.
  velocity.x = movedX / delta;
  velocity.z = movedZ / delta;
  walker.x = next.x;
  walker.z = next.z;

  const moved = Math.hypot(movedX, movedZ);
  const pace = moved / delta;
  if (pace > TURN_FROM) {
    const turn = shortestTurn(walker.heading, Math.atan2(movedX, movedZ));
    walker.heading += turn * (1 - Math.exp(-TURN_RESPONSE * delta));
  }

  walker.jumpWait = input.jump ? JUMP_BUFFER : Math.max(0, walker.jumpWait - delta);
  walker.landed += delta;
  const floor = ground.floorAt(
    walker.x,
    walker.z,
    walker.y + (walker.isGrounded ? STEP_UP : AIR_STEP),
  );
  if (walker.isGrounded && walker.jumpWait > 0) {
    walker.isGrounded = false;
    walker.jumpWait = 0;
    velocity.y = JUMP_SPEED * drag(WADE.jump);
  }

  // 단 끝에서 발을 내디디면 내려앉지 않고 떨어집니다.
  if (walker.isGrounded && floor < walker.y - STEP_UP) walker.isGrounded = false;

  // 바닥의 연속된 오르내림만 걸음에 반영합니다. 수직 턱과 점프는 계단으로 보지 않습니다.
  const slope = pace > TURN_FROM ? (floor - walker.y) / moved : 0;
  const grade = Math.abs(slope) >= 0.15 && Math.abs(slope) <= 0.8 ? slope : 0;
  walker.incline = walker.isGrounded ? walker.incline + (grade - walker.incline) * response : 0;

  if (walker.isGrounded) {
    const from = pace <= jog.speed ? walk : jog;
    const to = pace <= jog.speed ? jog : run;
    const rush = Math.min(1, Math.max(0, (pace - from.speed) / (to.speed - from.speed)));
    const stride = (from.stride + (to.stride - from.stride) * rush) * drag(WADE.stride);
    walker.gait += (moved / stride) * Math.PI * 2;
    walker.y = floor;
    walker.wade = wadeOf(walker, ground);
    return;
  }

  walker.wade = 0;
  velocity.y -= GRAVITY * delta;
  walker.y += velocity.y * delta;
  // 오르막에서는 떠오르는 중에도 땅이 먼저 발에 닿습니다.
  if (walker.y > floor) return;
  walker.y = floor;
  walker.isGrounded = true;
  walker.landed = 0;
  // 내려앉은 프레임부터 물에 잠겨야 첨벙하는 물결이 생깁니다.
  walker.wade = wadeOf(walker, ground);
  velocity.y = 0;
};

/**
 * 화면에서 민 방향을 땅의 방향으로 바꿉니다.
 *
 * @param yaw 카메라의 좌우 각도입니다.
 * @param stick 오른쪽과 위쪽이 양수인 방향입니다.
 */
export const toGround = (yaw: number, { x, y }: { x: number; y: number }) => ({
  x: x * Math.cos(yaw) - y * Math.sin(yaw),
  z: -x * Math.sin(yaw) - y * Math.cos(yaw),
});
