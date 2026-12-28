import type { RoomFrame } from '@/widgets/gallery-room/model/room-layout';
import type {
  RoomLightBar,
  RoomLightGroup,
  RoomSlot,
} from '@/widgets/gallery-room/model/room-spec';

type Corner = readonly [x: number, y: number, z: number];
type Quad = readonly [Corner, Corner, Corner, Corner];

/** 몰딩과 같은 비율로 깎고, 인화지처럼 얇은 틀에도 평평한 앞면을 남깁니다. */
const BEVEL = 0.012;
const PAPER_DEPTH = 0.018;
const SHADOW_DEPTH = 0.004;
const SHADOW_DROP = 0.02;
export const FRAME_SHADOW_SPREAD = 0.075;

const CORNERS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

/**
 * 자리 안의 한 점을 방의 좌표로 옮깁니다. 자리의 z는 벽에서 튀어나오는 쪽입니다.
 *
 * @param slot 자리의 위치와 방향입니다.
 * @param point 자리의 가운데에서 잰 점입니다.
 * @returns 방의 좌표입니다.
 */
export const placeInSlot = (
  { position, rotationY }: Pick<RoomSlot, 'position' | 'rotationY'>,
  [x, y, z]: Corner,
): Corner => {
  const cos = Math.cos(rotationY);
  const sin = Math.sin(rotationY);

  return [position[0] + cos * x + sin * z, position[1] + y, position[2] - sin * x + cos * z];
};

/**
 * 네 꼭짓점의 값을 삼각형 둘로 풉니다. 앞에서 볼 때 반시계 방향으로 넘겨야 합니다.
 */
const toTriangles = <T>([a, b, c, d]: readonly T[]) => [a, b, c, a, c, d];

/**
 * 사각형 모양의 테두리 네 조각을 만듭니다. 바깥과 안쪽의 크기와 높이가 달라 경사면도 됩니다.
 */
const createRing = (
  [outerWidth, outerHeight, outerZ]: Corner,
  [innerWidth, innerHeight, innerZ]: Corner,
) => {
  const at = (width: number, height: number, z: number, x: -1 | 1, y: -1 | 1): Corner => [
    (x * width) / 2,
    (y * height) / 2,
    z,
  ];
  const outer = (x: -1 | 1, y: -1 | 1) => at(outerWidth, outerHeight, outerZ, x, y);
  const inner = (x: -1 | 1, y: -1 | 1) => at(innerWidth, innerHeight, innerZ, x, y);

  return [
    [outer(1, 1), outer(-1, 1), inner(-1, 1), inner(1, 1)],
    [outer(-1, -1), outer(1, -1), inner(1, -1), inner(-1, -1)],
    [outer(-1, 1), outer(-1, -1), inner(-1, -1), inner(-1, 1)],
    [outer(1, -1), outer(1, 1), inner(1, 1), inner(1, -1)],
  ] satisfies Quad[];
};

/**
 * 걸린 액자의 틀을 모두 한 덩어리로 만듭니다.
 *
 * @param slots 방의 자리입니다.
 * @param frames `slots`와 같은 순서의 액자입니다.
 * @returns 모서리에서 옆면과 앞면 사이를 부드럽게 잇는 점과 법선입니다.
 */
export const buildFramesData = (slots: readonly RoomSlot[], frames: readonly RoomFrame[]) => {
  const normals: number[] = [];
  const positions: number[] = [];

  frames.forEach(({ height, offsetY, opening, width }, index) => {
    const slot = slots[index];
    // 뒤에서 빛을 받는 필름은 틀 없이 상자에 끼우고, 장식에 입히는 자리는 모델에 이미 틀이 있습니다.
    if (slot.style.backlit || slot.surface) return;

    const { depth } = slot.style;
    const bevel = Math.min(BEVEL, slot.style.width * 0.3, depth * 0.3);
    const edge = depth - bevel;
    const { rotationY } = slot;
    const cos = Math.cos(rotationY);
    const sin = Math.sin(rotationY);
    const front: Corner = [sin, 0, cos];
    // createRing이 돌려주는 위, 아래, 왼쪽, 오른쪽 순서입니다.
    const sides: Corner[] = [
      [0, 1, 0],
      [0, -1, 0],
      [-cos, 0, sin],
      [cos, 0, -sin],
    ];
    const insideNormals = sides.map(([x, y, z]): Corner => [-x, -y, -z]);
    const faceNormals = sides.map(() => front);
    /** 양쪽 끝에서 이웃한 면의 법선을 공유해 모따기 위에서 빛이 이어집니다. */
    const addRing = (outer: Corner, inner: Corner, from: Corner[], to: Corner[]) =>
      createRing(outer, inner).forEach((quad, side) => {
        toTriangles(quad).forEach(([x, y, z]) =>
          positions.push(...placeInSlot(slot, [x, y + offsetY, z])),
        );
        const a = from[side];
        const b = to[side];
        normals.push(...a, ...a, ...b, ...a, ...b, ...b);
      });
    const face: Corner = [width - 2 * bevel, height - 2 * bevel, depth];
    const lip: Corner = [opening.width + 2 * bevel, opening.height + 2 * bevel, depth];
    const inside: Corner = [opening.width, opening.height, edge];
    addRing([width, height, 0], [width, height, edge], sides, sides);
    addRing([width, height, edge], face, sides, faceNormals);
    addRing(face, lip, faceNormals, faceNormals);
    addRing(lip, inside, faceNormals, insideNormals);
    addRing(inside, [opening.width, opening.height, PAPER_DEPTH], insideNormals, insideNormals);
  });

  return { normals, positions };
};

/**
 * 액자 하나에 들어갈 종이입니다. 여백과 그림을 한 장에 그립니다.
 *
 * @param slot 액자를 거는 자리입니다.
 * @param frame 작품에 맞춘 액자입니다.
 * @returns 점의 자리와 그림의 자리입니다.
 */
export const buildArtData = (slot: RoomSlot, { offsetY, opening }: RoomFrame) => {
  const positions: number[] = [];
  const uvs: number[] = [];
  toTriangles(CORNERS).forEach(([sideX, sideY]) => {
    const x = (sideX * opening.width) / 2;
    const y = (sideY * opening.height) / 2 + offsetY;
    positions.push(...placeInSlot(slot, [x, y, PAPER_DEPTH]));
    uvs.push((sideX + 1) / 2, (1 - sideY) / 2);
  });

  return { positions, uvs };
};

/**
 * 액자 뒤 벽에 지는 부드러운 그림자입니다. 액자의 크기가 작품마다 달라 따로 그립니다.
 * `shadow`는 그림자 가운데에서 잰 거리와 액자의 반 폭입니다.
 */
export const buildFrameShadowData = (slots: readonly RoomSlot[], frames: readonly RoomFrame[]) => {
  const positions: number[] = [];
  const shadows: number[] = [];
  frames.forEach(({ height, offsetY, width }, index) => {
    // 뒤에서 빛을 받는 자리와 장식에 입히는 자리는 그림자를 새로 드리우지 않습니다.
    if (slots[index].style.backlit || slots[index].surface) return;

    toTriangles(CORNERS).forEach(([sideX, sideY]) => {
      const x = sideX * (width / 2 + FRAME_SHADOW_SPREAD);
      const y = sideY * (height / 2 + FRAME_SHADOW_SPREAD);
      positions.push(...placeInSlot(slots[index], [x, y + offsetY - SHADOW_DROP, SHADOW_DEPTH]));
      shadows.push(x, y, width / 2, height / 2);
    });
  });

  return { positions, shadows };
};

/**
 * 묶어서 하나만 다는 조명의 자리입니다. 맨 윗줄 액자의 위쪽 선 위, 묶음의 가운데입니다.
 * 액자의 모양 대신 자리의 정사각형으로 재서, 작품의 비율이 바뀌어도 조명은 그 자리입니다.
 */
const resolveGroupLight = (
  { gap }: RoomLightBar,
  slots: readonly RoomSlot[],
  { maxWidth, ratio, slots: ids }: RoomLightGroup,
) => {
  const members = ids.map(id => {
    const slot = slots.find(candidate => candidate.id === id);
    if (!slot) throw new Error(`조명을 다는 묶음의 자리 ${id}이(가) 없습니다.`);
    return slot;
  });
  const [first] = members;
  /** 벽을 따라 오른쪽으로 잰 거리입니다. */
  const along = ({ position: [x, , z] }: RoomSlot) =>
    x * Math.cos(first.rotationY) - z * Math.sin(first.rotationY);
  const left = Math.min(...members.map(slot => along(slot) - slot.size / 2));
  const right = Math.max(...members.map(slot => along(slot) + slot.size / 2));
  const top = Math.max(...members.map(({ position, size }) => position[1] + size / 2));
  const [x, , z] = first.position;

  return {
    position: placeInSlot({ position: [x, top + gap, z], rotationY: first.rotationY }, [
      (left + right) / 2 - along(first),
      0,
      0,
    ]),
    rotationY: first.rotationY,
    width: Math.min(maxWidth, (right - left) * ratio),
  };
};

/**
 * 액자 위 조명의 자리와 폭입니다. 조명을 다는 액자마다, 그리고 묶음마다 하나씩입니다.
 *
 * @param bar 조명의 모양입니다.
 * @param slots 방의 자리입니다.
 * @param frames `slots`와 같은 순서의 액자입니다.
 * @returns 조명마다 방 안의 자리, 바라보는 방향, 폭입니다.
 */
export const resolveLightBars = (
  bar: RoomLightBar,
  slots: readonly RoomSlot[],
  frames: readonly RoomFrame[],
) => [
  ...slots.flatMap(({ position: [x, y, z], rotationY, style }, index) => {
    if (!style.hasLight) return [];
    const { height, offsetY, width } = frames[index];
    const position: Corner = [x, y + offsetY + height / 2 + bar.gap, z];

    return [{ position, rotationY, width: Math.min(bar.maxWidth, width * bar.ratio) }];
  }),
  ...(bar.groups ?? []).map(group => resolveGroupLight(bar, slots, group)),
];
