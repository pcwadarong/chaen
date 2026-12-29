import type {
  LinearColor,
  RoomLight,
  RoomLightGroup,
  RoomLighting,
  RoomLightKind,
  RoomMood,
  RoomSlot,
  RoomTime,
} from '@/widgets/gallery-room/model/room-spec';

type Point = RoomSlot['position'];

/** 그림 앞 이만큼 떨어진 높은 곳에서 비춥니다. */
const PICTURE_LIGHT = { color: [1, 0.92, 0.81], distance: 1.25, height: 3.3, range: 3.2 } as const;
/** 천장에서 내려오는 빛에 튄 빛을 싣는 정도입니다. */
const CEILING_BOUNCE = 8;
const MORNING_WHITE: LinearColor = [1, 1, 1];

/** 방마다 따로 정하지 않은 때의 분위기입니다. 색은 선형입니다. */
const MOODS: Readonly<Record<RoomTime, RoomMood>> = {
  dawn: {
    ambient: { color: [0.584, 0.539, 0.856], level: 0.55 },
    lamp: 0.9,
    sun: null,
    wall: 0.5,
    window: { color: [0.578, 0.479, 0.871], level: 0.6 },
  },
  evening: {
    ambient: { color: [0.242, 0.305, 0.686], level: 0.32 },
    lamp: 1,
    sun: null,
    wall: 1.15,
    window: { color: [0.159, 0.216, 0.686], level: 0.35 },
  },
  morning: {
    ambient: { color: MORNING_WHITE, level: 1 },
    lamp: 0.8,
    sun: { color: [1, 0.87, 0.6], level: 1 },
    wall: 0.55,
    window: { color: [0.687, 0.839, 1], level: 1 },
  },
  sunset: {
    ambient: { color: [1, 0.645, 0.434], level: 0.72 },
    lamp: 0.9,
    sun: { color: [1, 0.392, 0.117], level: 0.9 },
    wall: 0.85,
    window: { color: [1, 0.578, 0.323], level: 0.8 },
  },
};

/**
 * 그릴 때의 분위기를 정합니다.
 *
 * @param time 그릴 때입니다.
 * @param overrides 방이 때마다 다르게 정한 값입니다.
 * @returns 그 때의 분위기입니다.
 */
export const resolveRoomMood = (time: RoomTime, overrides?: RoomLighting['moods']): RoomMood => ({
  ...MOODS[time],
  ...overrides?.[time],
});

/**
 * 조명을 그릴 때의 색과 세기로 바꿉니다. 켜고 끄는 등은 켠 채의 세기이고, 끄는 것은 그리는 쪽이 곱합니다.
 *
 * @param light 방에 놓은 조명입니다.
 * @param mood 그릴 때의 분위기입니다.
 * @param bounce 등의 빛이 벽과 바닥에 튄 빛입니다.
 * @returns 색과 세기입니다. 그때 켜지지 않는 조명이면 `null`입니다.
 */
export const resolveLightOutput = (
  { color = MORNING_WHITE, intensity, kind }: RoomLight,
  mood: RoomMood,
  bounce: LinearColor,
): { color: LinearColor; intensity: number } | null => {
  const { ambient, wall } = mood;
  /** 고르게 받는 빛에만 넣으면 물건 밑에 그림자가 지지 않아, 천장에서 내려오는 빛에도 싣습니다. */
  const ceiling = ambient.color.map(
    (channel, index) => channel * ambient.level + bounce[index] * wall * CEILING_BOUNCE,
  ) as [number, number, number];
  const outputs: Record<RoomLightKind, { color: LinearColor; level: number } | null> = {
    ceiling: { color: ceiling, level: 1 },
    film: { color: MORNING_WHITE, level: mood.lamp },
    key: ambient,
    shelf: { color: MORNING_WHITE, level: 1 },
    sky: ambient,
    stand: { color: MORNING_WHITE, level: 1 },
    sun: mood.sun,
    wall: { color: MORNING_WHITE, level: wall },
    window: mood.window,
  };
  const output = outputs[kind];
  if (!output) return null;

  return {
    color: [color[0] * output.color[0], color[1] * output.color[1], color[2] * output.color[2]],
    intensity: intensity * output.level,
  };
};

/**
 * 그림마다, 그리고 묶음마다 하나씩 앞쪽 위에서 비추는 등을 만듭니다. 액자의 자리를 옮기면 등도 따라갑니다.
 *
 * @param slots 방의 액자 자리입니다. 등을 다는 자리만 비춥니다.
 * @param groups 등 하나로 함께 비추는 묶음입니다.
 * @param intensity 등 하나의 세기입니다.
 * @returns 등의 목록입니다.
 */
export const createPictureLights = (
  slots: readonly RoomSlot[],
  groups: readonly RoomLightGroup[],
  intensity: number,
): RoomLight[] => {
  /** 한 자리를 앞쪽 위에서 비춥니다. */
  const aim = ([x, y, z]: Point, rotationY: number, radius: number, level: number): RoomLight => {
    const position: Point = [
      x + Math.sin(rotationY) * PICTURE_LIGHT.distance,
      PICTURE_LIGHT.height,
      z + Math.cos(rotationY) * PICTURE_LIGHT.distance,
    ];
    const distance = Math.hypot(PICTURE_LIGHT.distance, PICTURE_LIGHT.height - y);

    return {
      angle: (360 / Math.PI) * Math.atan(radius / distance),
      color: PICTURE_LIGHT.color,
      intensity: level,
      kind: 'wall',
      position,
      range: PICTURE_LIGHT.range,
      target: [x, y - 0.05, z],
    };
  };

  return [
    ...slots.flatMap(({ position, rotationY, size, style }) =>
      style.hasLight ? [aim(position, rotationY, size * 0.5 + 0.62, intensity)] : [],
    ),
    ...groups.map(({ slots: ids }) => {
      const members = slots.filter(({ id }) => ids.includes(id));
      const center = [0, 1, 2].map(
        axis => members.reduce((sum, { position }) => sum + position[axis], 0) / members.length,
      ) as [number, number, number];
      const reach = Math.max(
        ...members.map(({ position }) =>
          Math.hypot(...center.map((at, axis) => position[axis] - at)),
        ),
      );

      return aim(center, members[0].rotationY, reach + 0.6, intensity * 1.8);
    }),
  ];
};

/** 벽등은 벽에서 떨어진 곳에서 아래쪽 벽을 비춥니다. 갓 바로 밑의 빛만으로는 벽이 어둡습니다. */
const WALL_LIGHT = { angle: 110, distance: 0.8, drop: 0.7, range: 3.2, rise: 0.16 } as const;

/**
 * 벽등 하나가 벽을 비추는 빛을 만듭니다.
 *
 * @param position 벽등이 달린 자리입니다.
 * @param rotationY 벽이 보는 방향입니다.
 * @param intensity 등의 세기입니다.
 * @param color 등의 색입니다.
 * @returns 벽을 비추는 빛입니다.
 */
export const createWallLight = (
  [x, y, z]: Point,
  rotationY: number,
  intensity: number,
  color: LinearColor = [1, 0.9, 0.76],
): RoomLight => ({
  angle: WALL_LIGHT.angle,
  color,
  intensity,
  kind: 'wall',
  position: [
    x + Math.sin(rotationY) * WALL_LIGHT.distance,
    y + WALL_LIGHT.rise,
    z + Math.cos(rotationY) * WALL_LIGHT.distance,
  ],
  range: WALL_LIGHT.range,
  target: [x, y - WALL_LIGHT.drop, z],
});
