import type { GalleryHallId } from '@/entities/gallery/model/halls';

/** 자리입니다. `x`, `y`는 벽의 왼쪽 위에서 잰 가운데이고, 단위는 모두 m입니다. */
export type HallSlot = {
  /**
   * 큰 액자는 위쪽 선을 맞춰 걸고, 작은 것은 가운데를 맞춥니다. 필름은 칸을 꽉 채웁니다.
   * `cover`는 방의 소품에 입히는 사진이라 필름처럼 칸을 채우되 물들이지 않습니다.
   */
  align: 'center' | 'cover' | 'film' | 'top';
  height: number;
  id: string;
  width: number;
  x: number;
  y: number;
};

/** 펼쳐 놓은 벽 하나입니다. */
export type HallWall = {
  boards: readonly { color: string; height: number; width: number; x: number; y: number }[];
  color: string;
  id: string;
  label: string;
  slots: readonly HallSlot[];
  width: number;
};

/** 자리가 정해진 관입니다. 나머지 관은 작품을 순서대로 겁니다. */
export type PlacedHallId = Extract<GalleryHallId, 'commission' | 'illustration' | 'photo'>;

/** 바닥에서 이 높이까지만 펼칩니다. 그 위에는 작품이 없습니다. */
export const HALL_WALL_HEIGHT = 2.6;

/** 작품을 넘겨 보는 순서입니다. */
// prettier-ignore
export const HALL_SLOT_IDS: Record<PlacedHallId, readonly string[]> = {
  commission: [
    'back1', 'back2', 'back3', 'back4', 'right1', 'right2', 'right3', 'left1', 'left2', 'partL1',
    'partL2', 'partR1', 'partR2', 'grid1', 'grid2', 'grid3', 'grid4', 'grid5', 'grid6', 'grid7',
    'grid8',
  ],
  illustration: [
    'back1', 'back2', 'back3', 'back4', 'right1', 'right2', 'right3', 'right4', 'sub1', 'sub2',
  ],
  photo: [
    'left1', 'left2', 'left3', 'right1', 'film1', 'film2', 'film3', 'wall1', 'wall2', 'wall3',
    'wall4', 'wall5', 'wall6', 'wall7', 'wall8', 'wall9', 'wall10', 'wall11', 'wall12', 'wall13',
    'wall14', 'wall15', 'wall16', 'wall17', 'wall18', 'wall19', 'wall20', 'wall21', 'wall22', 'wall23',
    'wall24', 'wall25', 'wall26', 'wall27', 'wall28', 'wall29', 'wall30', 'wall31', 'wall32', 'wall33',
    'wall34', 'wall35', 'wall36', 'wall37', 'wall38', 'wall39', 'wall40', 'wall41', 'wall42', 'wall43',
    'wall44',
    // 소품에 입히는 사진입니다. 저장된 배치가 그대로 걸리도록 맨 뒤에 덧붙였습니다.
    'desk1', 'ledge1', 'ledge2', 'ledge3', 'ledge4', 'ledge5', 'ledge6',
  ],
};

/** 벽을 펼친 모습입니다. 방 배치 도구에서 정한 값이라, 배치를 바꾸면 함께 바꿉니다. */
// prettier-ignore
export const HALL_WALLS: Record<PlacedHallId, readonly HallWall[]> = {
  commission: [
    {
      id: 'left', label: '왼쪽 벽', color: '#879aba', width: 4.35,
      boards: [{ color: '#56709c', x: 2.175, y: 2.56, width: 4.35, height: 0.08 }],
      slots: [
        { id: 'left1', align: 'top', x: 1.85, y: 1.1, width: 0.96, height: 0.96 },
        { id: 'left2', align: 'top', x: 3.2, y: 1.1, width: 0.96, height: 0.96 },
      ],
    },
    {
      id: 'back', label: '뒷벽', color: '#e9e4ea', width: 7.53,
      boards: [
        { color: '#d9d4dd', x: 3.765, y: 2.56, width: 7.53, height: 0.08 },
        { color: '#647694', x: 6.55, y: 1.09, width: 1.58, height: 2.62 },
      ],
      slots: [
        { id: 'back1', align: 'top', x: 0.875, y: 1.1, width: 0.96, height: 0.96 },
        { id: 'back2', align: 'top', x: 2.145, y: 1.1, width: 0.96, height: 0.96 },
        { id: 'back3', align: 'top', x: 3.415, y: 1.1, width: 0.96, height: 0.96 },
        { id: 'back4', align: 'top', x: 4.685, y: 1.1, width: 0.96, height: 0.96 },
        { id: 'grid1', align: 'center', x: 6.01, y: 0.88, width: 0.28, height: 0.28 },
        { id: 'grid2', align: 'center', x: 6.37, y: 0.88, width: 0.28, height: 0.28 },
        { id: 'grid3', align: 'center', x: 6.73, y: 0.88, width: 0.28, height: 0.28 },
        { id: 'grid4', align: 'center', x: 7.09, y: 0.88, width: 0.28, height: 0.28 },
        { id: 'grid5', align: 'center', x: 6.01, y: 1.3, width: 0.28, height: 0.28 },
        { id: 'grid6', align: 'center', x: 6.37, y: 1.3, width: 0.28, height: 0.28 },
        { id: 'grid7', align: 'center', x: 6.73, y: 1.3, width: 0.28, height: 0.28 },
        { id: 'grid8', align: 'center', x: 7.09, y: 1.3, width: 0.28, height: 0.28 },
      ],
    },
    {
      id: 'right', label: '오른쪽 벽', color: '#e9e4ea', width: 4.35,
      boards: [{ color: '#d9d4dd', x: 2.175, y: 2.56, width: 4.35, height: 0.08 }],
      slots: [
        { id: 'right3', align: 'top', x: 3.35, y: 1.1, width: 0.96, height: 0.96 },
        { id: 'right2', align: 'top', x: 2.1, y: 1.1, width: 0.96, height: 0.96 },
        { id: 'right1', align: 'top', x: 0.85, y: 1.1, width: 0.96, height: 0.96 },
      ],
    },
    {
      id: 'part:A', label: '파티션 왼쪽 면', color: '#ece9e5', width: 2.3,
      boards: [],
      slots: [
        { id: 'partL2', align: 'top', x: 1.72, y: 1.1, width: 0.94, height: 0.94 },
        { id: 'partL1', align: 'top', x: 0.58, y: 1.1, width: 0.94, height: 0.94 },
      ],
    },
    {
      id: 'part:B', label: '파티션 오른쪽 면', color: '#ece9e5', width: 2.3,
      boards: [],
      slots: [
        { id: 'partR1', align: 'top', x: 0.58, y: 1.1, width: 0.94, height: 0.94 },
        { id: 'partR2', align: 'top', x: 1.72, y: 1.1, width: 0.94, height: 0.94 },
      ],
    },
  ],
  illustration: [
    {
      id: 'back', label: '뒷벽', color: '#f6e3d0', width: 7.8,
      boards: [
        { color: '#728c69', x: 3.9, y: 2.19, width: 7.8, height: 0.82 },
        { color: '#3b3a36', x: 6.05, y: 1.525, width: 1.5, height: 2.15 },
      ],
      slots: [
        { id: 'back1', align: 'center', x: 1.4, y: 0.65, width: 0.72, height: 0.72 },
        { id: 'back2', align: 'center', x: 1.4, y: 1.38, width: 0.6, height: 0.6 },
        { id: 'back3', align: 'center', x: 2.7, y: 1.05, width: 1.35, height: 1.35 },
        { id: 'back4', align: 'center', x: 4.1, y: 1.05, width: 0.98, height: 0.98 },
      ],
    },
    {
      id: 'right', label: '오른쪽 벽', color: '#f6e3d0', width: 4.6,
      boards: [
        { color: '#728c69', x: 2.3, y: 2.19, width: 4.6, height: 0.82 },
      ],
      slots: [
        { id: 'right1', align: 'center', x: 0.85, y: 1.05, width: 1, height: 1 },
        { id: 'right2', align: 'center', x: 2.15, y: 1, width: 1.25, height: 1.25 },
        { id: 'right3', align: 'center', x: 3.35, y: 0.62, width: 0.6, height: 0.6 },
        { id: 'right4', align: 'center', x: 3.35, y: 1.34, width: 0.6, height: 0.6 },
      ],
    },
    {
      id: 'sub', label: '안쪽 방 뒷벽', color: '#f6e3d0', width: 3.3,
      boards: [
        { color: '#728c69', x: 1.65, y: 2.19, width: 3.3, height: 0.82 },
      ],
      slots: [
        { id: 'sub1', align: 'center', x: 1.72, y: 1.32, width: 0.62, height: 0.62 },
        { id: 'sub2', align: 'center', x: 2.41, y: 1.32, width: 0.62, height: 0.62 },
      ],
    },
  ],
  photo: [
    {
      id: 'left', label: '왼쪽 벽', color: '#7c8650', width: 4.45,
      boards: [],
      slots: [
        { id: 'left1', align: 'center', x: 1.95, y: 1, width: 1.3, height: 1.3 },
        { id: 'left2', align: 'center', x: 3.2, y: 0.56, width: 0.82, height: 0.82 },
        { id: 'left3', align: 'center', x: 3.2, y: 1.44, width: 0.82, height: 0.82 },
        // 수납장 위 액자입니다. 벽에서 0.36m 떨어져 있어 벽에 비친 자리(x 2.71)에 두되,
        // 그대로면 left3의 왼쪽 아래 모서리와 겹쳐 6cm 왼쪽으로 옮겼습니다.
        { id: 'desk1', align: 'cover', x: 2.65, y: 1.868, width: 0.24, height: 0.17 },
      ],
    },
    {
      id: 'back', label: '뒷벽', color: '#f6e6d4', width: 7.6,
      boards: [
        { color: '#8d965f', x: 3.8, y: 2.555, width: 7.6, height: 0.09 },
        { color: '#7c8650', x: 3.8, y: 2.35, width: 7.6, height: 0.5 },
        { color: '#2a2624', x: 6.52, y: 0.98, width: 0.62, height: 1.16 },
      ],
      slots: [
        { id: 'wall1', align: 'center', x: 0.85, y: 0.383, width: 0.37, height: 0.37 },
        { id: 'wall2', align: 'center', x: 1.307, y: 0.351, width: 0.28, height: 0.28 },
        { id: 'wall3', align: 'center', x: 1.65, y: 0.427, width: 0.3, height: 0.3 },
        { id: 'wall4', align: 'center', x: 2.119, y: 0.357, width: 0.35, height: 0.35 },
        { id: 'wall5', align: 'center', x: 2.536, y: 0.369, width: 0.33, height: 0.33 },
        { id: 'wall6', align: 'center', x: 2.919, y: 0.394, width: 0.31, height: 0.31 },
        { id: 'wall7', align: 'center', x: 3.375, y: 0.388, width: 0.37, height: 0.37 },
        { id: 'wall8', align: 'center', x: 3.788, y: 0.358, width: 0.37, height: 0.37 },
        { id: 'wall9', align: 'center', x: 4.188, y: 0.411, width: 0.28, height: 0.28 },
        { id: 'wall10', align: 'center', x: 4.668, y: 0.39, width: 0.3, height: 0.3 },
        { id: 'wall11', align: 'center', x: 5.037, y: 0.373, width: 0.35, height: 0.35 },
        { id: 'wall12', align: 'center', x: 0.875, y: 0.834, width: 0.33, height: 0.33 },
        { id: 'wall13', align: 'center', x: 1.244, y: 0.809, width: 0.31, height: 0.31 },
        { id: 'wall14', align: 'center', x: 1.69, y: 0.812, width: 0.37, height: 0.37 },
        { id: 'wall15', align: 'center', x: 2.114, y: 0.794, width: 0.37, height: 0.37 },
        { id: 'wall16', align: 'center', x: 2.48, y: 0.861, width: 0.28, height: 0.28 },
        { id: 'wall17', align: 'center', x: 2.974, y: 0.763, width: 0.3, height: 0.3 },
        { id: 'wall18', align: 'center', x: 3.373, y: 0.811, width: 0.35, height: 0.35 },
        { id: 'wall19', align: 'center', x: 3.768, y: 0.818, width: 0.33, height: 0.33 },
        { id: 'wall20', align: 'center', x: 4.243, y: 0.808, width: 0.31, height: 0.31 },
        { id: 'wall21', align: 'center', x: 4.628, y: 0.789, width: 0.37, height: 0.37 },
        { id: 'wall22', align: 'center', x: 5.048, y: 0.821, width: 0.37, height: 0.37 },
        { id: 'wall23', align: 'center', x: 0.837, y: 1.222, width: 0.28, height: 0.28 },
        { id: 'wall24', align: 'center', x: 1.248, y: 1.196, width: 0.3, height: 0.3 },
        { id: 'wall25', align: 'center', x: 1.705, y: 1.261, width: 0.35, height: 0.35 },
        { id: 'wall26', align: 'center', x: 2.091, y: 1.225, width: 0.33, height: 0.33 },
        { id: 'wall27', align: 'center', x: 2.531, y: 1.213, width: 0.31, height: 0.31 },
        { id: 'wall28', align: 'center', x: 2.954, y: 1.226, width: 0.37, height: 0.37 },
        { id: 'wall29', align: 'center', x: 3.365, y: 1.25, width: 0.37, height: 0.37 },
        { id: 'wall30', align: 'center', x: 3.82, y: 1.175, width: 0.28, height: 0.28 },
        { id: 'wall31', align: 'center', x: 4.218, y: 1.247, width: 0.3, height: 0.3 },
        { id: 'wall32', align: 'center', x: 4.617, y: 1.237, width: 0.35, height: 0.35 },
        { id: 'wall33', align: 'center', x: 5.074, y: 1.232, width: 0.33, height: 0.33 },
        { id: 'wall34', align: 'center', x: 0.818, y: 1.687, width: 0.31, height: 0.31 },
        { id: 'wall35', align: 'center', x: 1.274, y: 1.657, width: 0.37, height: 0.37 },
        { id: 'wall36', align: 'center', x: 1.689, y: 1.673, width: 0.37, height: 0.37 },
        { id: 'wall37', align: 'center', x: 2.083, y: 1.638, width: 0.28, height: 0.28 },
        { id: 'wall38', align: 'center', x: 2.569, y: 1.717, width: 0.3, height: 0.3 },
        { id: 'wall39', align: 'center', x: 2.938, y: 1.648, width: 0.35, height: 0.35 },
        { id: 'wall40', align: 'center', x: 3.371, y: 1.658, width: 0.33, height: 0.33 },
        { id: 'wall41', align: 'center', x: 3.815, y: 1.683, width: 0.31, height: 0.31 },
        { id: 'wall42', align: 'center', x: 4.205, y: 1.678, width: 0.37, height: 0.37 },
        { id: 'wall43', align: 'center', x: 4.633, y: 1.648, width: 0.37, height: 0.37 },
        { id: 'wall44', align: 'center', x: 5.059, y: 1.698, width: 0.28, height: 0.28 },
        { id: 'film1', align: 'film', x: 6.52, y: 0.633, width: 0.41, height: 0.335 },
        { id: 'film2', align: 'film', x: 6.52, y: 0.988, width: 0.41, height: 0.335 },
        { id: 'film3', align: 'film', x: 6.52, y: 1.343, width: 0.41, height: 0.335 },
      ],
    },
    {
      id: 'right', label: '오른쪽 벽', color: '#f6e6d4', width: 4.45,
      boards: [
        { color: '#8d965f', x: 2.225, y: 2.555, width: 4.45, height: 0.09 },
        { color: '#7c8650', x: 2.225, y: 2.35, width: 4.45, height: 0.5 },
      ],
      slots: [
        { id: 'right1', align: 'center', x: 1.75, y: 0.98, width: 1.25, height: 1.25 },
        // 선반의 포토북입니다. walls.mjs는 방 파일의 액자 묶음만 펼쳐, 소품의 사진은 여기 직접 둡니다.
        { id: 'ledge1', align: 'cover', x: 3.107, y: 0.948, width: 0.158, height: 0.153 },
        { id: 'ledge2', align: 'cover', x: 3.407, y: 0.948, width: 0.158, height: 0.153 },
        { id: 'ledge3', align: 'cover', x: 3.707, y: 0.948, width: 0.158, height: 0.153 },
        { id: 'ledge4', align: 'cover', x: 3.107, y: 1.408, width: 0.158, height: 0.153 },
        { id: 'ledge5', align: 'cover', x: 3.407, y: 1.408, width: 0.158, height: 0.153 },
        { id: 'ledge6', align: 'cover', x: 3.707, y: 1.408, width: 0.158, height: 0.153 },
      ],
    },
  ],
};
