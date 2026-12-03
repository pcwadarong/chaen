import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from 'three';

import type { RoomFrame } from '@/widgets/gallery-room/model/room-layout';
import type { RoomSlot } from '@/widgets/gallery-room/model/room-spec';

type Corner = readonly [x: number, y: number, z: number];
type Side = 'bottom' | 'left' | 'right' | 'top';
type Quad = readonly [Corner, Corner, Corner, Corner];

const LIGHT_PADDING = 0.04;
const BEVEL = 0.004;
const PAPER_DEPTH = 0.018;
/** 실제 조명이 없으므로, 위를 보는 면은 밝게 아래를 보는 면은 어둡게 칠합니다. */
const SHADE: Record<Side, number> = { bottom: 0.74, left: 0.88, right: 0.93, top: 1.1 };
const FLAT: typeof SHADE = { bottom: 1, left: 1, right: 1, top: 1 };
/** 틀의 안쪽 면은 마주 보는 방향이라 밝기도 반대입니다. */
const INWARD: typeof SHADE = {
  bottom: SHADE.top,
  left: SHADE.right,
  right: SHADE.left,
  top: SHADE.bottom,
};
const SHADOW_DEPTH = 0.004;
const SHADOW_DROP = 0.02;
export const FRAME_SHADOW_SPREAD = 0.06;

const CORNERS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

/**
 * 자리를 방 안에 놓는 변환입니다. 자리의 z는 벽에서 튀어나오는 쪽입니다.
 */
export const createSlotMatrix = ({
  position,
  rotationY,
}: Pick<RoomSlot, 'position' | 'rotationY'>) =>
  new Matrix4().makeRotationY(rotationY).setPosition(...position);

/**
 * 자리마다 받을 빛을 구워 바둑판처럼 모아 둔 한 줄의 칸 수입니다. 굽는 스크립트와 같은 값이어야 합니다.
 *
 * @param slots 방의 자리입니다.
 * @param cells 방에서 정한 칸 수입니다. 없으면 자리마다 한 칸씩 구운 것으로 봅니다.
 * @returns 한 줄의 칸 수입니다.
 */
export const resolveLightCells = (slots: readonly RoomSlot[], cells?: number) =>
  cells ?? Math.ceil(Math.sqrt(slots.length));

/**
 * 자리의 한 점이 구운 빛의 어디에 해당하는지 구합니다. `cells`는 바둑판 한 줄의 칸 수입니다.
 * 큰 판 하나에 구운 빛을 나눠 읽는 자리는, 판 안에서 그 점이 있는 곳을 읽습니다.
 */
const resolveLightUv = (
  cells: number,
  slotIndex: number,
  { light, size }: RoomSlot,
  x: number,
  y: number,
) => {
  const inner = 1 - 2 * LIGHT_PADDING;
  const toCell = (ratio: number) => LIGHT_PADDING + inner * Math.min(1, Math.max(0, ratio));
  const cell = light?.cell ?? slotIndex;
  const { height = size, offset: [offsetX, offsetY] = [0, 0], width = size } = light?.panel ?? {};

  return [
    ((cell % cells) + toCell((offsetX + x) / width + 0.5)) / cells,
    (Math.floor(cell / cells) + toCell(0.5 - (offsetY + y) / height)) / cells,
  ];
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

  return {
    bottom: [outer(-1, -1), outer(1, -1), inner(1, -1), inner(-1, -1)] as Quad,
    left: [outer(-1, 1), outer(-1, -1), inner(-1, -1), inner(-1, 1)] as Quad,
    right: [outer(1, -1), outer(1, 1), inner(1, 1), inner(1, -1)] as Quad,
    top: [outer(1, 1), outer(-1, 1), inner(-1, 1), inner(1, 1)] as Quad,
  };
};

/**
 * 걸린 액자의 틀을 모두 한 덩어리로 만듭니다. `frames`는 `slots`와 같은 순서이고, `cells`는 구운 빛의 한 줄 칸 수입니다.
 */
export const createFramesGeometry = (
  slots: readonly RoomSlot[],
  frames: readonly RoomFrame[],
  cells = resolveLightCells(slots),
) => {
  const positions: number[] = [];
  const lightUvs: number[] = [];
  const colors: number[] = [];
  const point = new Vector3();
  const color = new Color();

  frames.forEach(({ height, offsetY, opening, width }, index) => {
    const slot = slots[index];
    // 뒤에서 빛을 받는 필름은 틀 없이 상자에 끼우고, 장식에 입히는 자리는 모델에 이미 틀이 있습니다.
    if (slot.style.backlit || slot.surface) return;

    const matrix = createSlotMatrix(slot);
    const { depth } = slot.style;
    // 틀보다 넓게 깎으면 안쪽 경계가 바깥보다 커져 고리가 뒤집힙니다. 2mm 인화지 틀이 그렇습니다.
    const bevel = Math.min(BEVEL, slot.style.width / 2);
    const edge = depth - bevel;
    const addQuad = (quad: Quad, shade: number) =>
      toTriangles(quad).forEach(([x, y, z]) => {
        point.set(x, y + offsetY, z).applyMatrix4(matrix);
        positions.push(...point.toArray());
        lightUvs.push(...resolveLightUv(cells, index, slot, x, y + offsetY));
        colors.push(...color.setScalar(shade).toArray());
      });
    const addRing = (outer: Corner, inner: Corner, shade: typeof SHADE) => {
      const ring = createRing(outer, inner);
      addQuad(ring.top, shade.top);
      addQuad(ring.bottom, shade.bottom);
      addQuad(ring.left, shade.left);
      addQuad(ring.right, shade.right);
    };
    addRing([width, height, 0], [width, height, edge], SHADE);
    addRing([width, height, edge], [width - 2 * bevel, height - 2 * bevel, depth], SHADE);
    addRing(
      [width - 2 * bevel, height - 2 * bevel, depth],
      [opening.width + 2 * bevel, opening.height + 2 * bevel, depth],
      FLAT,
    );
    addRing(
      [opening.width + 2 * bevel, opening.height + 2 * bevel, depth],
      [opening.width, opening.height, edge],
      INWARD,
    );
    addRing(
      [opening.width, opening.height, edge],
      [opening.width, opening.height, PAPER_DEPTH],
      INWARD,
    );
  });

  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('uv1', new Float32BufferAttribute(lightUvs, 2))
    .setAttribute('color', new Float32BufferAttribute(colors, 3));
};

/**
 * 액자 하나에 들어갈 종이입니다. 여백과 그림을 한 장에 그립니다. `slotIndex`는 `slots`에서의 번호입니다.
 */
export const createArtGeometry = (
  slots: readonly RoomSlot[],
  { offsetY, opening }: RoomFrame,
  slotIndex: number,
  cells = resolveLightCells(slots),
): BufferGeometry => {
  const slot = slots[slotIndex];
  const matrix = createSlotMatrix(slot);
  const positions: number[] = [];
  const uvs: number[] = [];
  const lightUvs: number[] = [];
  toTriangles(CORNERS).forEach(([sideX, sideY]) => {
    const x = (sideX * opening.width) / 2;
    const y = (sideY * opening.height) / 2 + offsetY;
    positions.push(...new Vector3(x, y, PAPER_DEPTH).applyMatrix4(matrix).toArray());
    uvs.push((sideX + 1) / 2, (1 - sideY) / 2);
    lightUvs.push(...resolveLightUv(cells, slotIndex, slot, x, y));
  });

  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('uv', new Float32BufferAttribute(uvs, 2))
    .setAttribute('uv1', new Float32BufferAttribute(lightUvs, 2));
};

/**
 * 액자 뒤 벽에 지는 부드러운 그림자입니다. 액자의 크기가 작품마다 달라 굽지 않고 그립니다.
 * `shadow`는 그림자 가운데에서 잰 거리와 액자의 반 폭입니다.
 */
export const createFrameShadowGeometry = (
  slots: readonly RoomSlot[],
  frames: readonly RoomFrame[],
) => {
  const positions: number[] = [];
  const shadows: number[] = [];
  frames.forEach(({ height, offsetY, width }, index) => {
    // 뒤에서 빛을 받는 자리와 장식에 입히는 자리는 그림자를 새로 드리우지 않습니다.
    if (slots[index].style.backlit || slots[index].surface) return;

    const matrix = createSlotMatrix(slots[index]);

    toTriangles(CORNERS).forEach(([sideX, sideY]) => {
      const x = sideX * (width / 2 + FRAME_SHADOW_SPREAD);
      const y = sideY * (height / 2 + FRAME_SHADOW_SPREAD);
      const point = new Vector3(x, y + offsetY - SHADOW_DROP, SHADOW_DEPTH).applyMatrix4(matrix);
      positions.push(...point.toArray());
      shadows.push(x, y, width / 2, height / 2);
    });
  });

  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('shadow', new Float32BufferAttribute(shadows, 4));
};
