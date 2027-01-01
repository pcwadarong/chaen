import type { Tree } from '@/widgets/village/model/village-map';

/** 잎 덩이입니다. 가지에서 벗어난 거리와 높이, 크기, 색의 차례입니다. */
const PUFFS = [
  { away: 0.62, height: 2.05, size: 0.72, tint: 0, turn: 0 },
  { away: 0.62, height: 1.98, size: 0.68, tint: 0, turn: 2.1 },
  { away: 0.6, height: 2.1, size: 0.7, tint: 0, turn: 4.2 },
  { away: 0.1, height: 2.55, size: 0.98, tint: 1, turn: 1 },
  { away: 0.5, height: 2.85, size: 0.62, tint: 1, turn: 5.2 },
  { away: 0.32, height: 3.2, size: 0.62, tint: 2, turn: 2.6 },
] as const;

/** 잎 덩이가 위아래로 눌린 정도입니다. */
const SQUASH = 0.9;

/** 크기가 1인 나무에서 잎이 줄기 밖으로 가장 멀리 나온 거리(m)입니다. */
export const LEAF_REACH = Math.max(...PUFFS.map(({ away, size }) => away + size));

/**
 * 나무 하나의 잎 덩이들입니다. 나무를 그릴 때와, 잎이 캐릭터를 가리는지 볼 때 함께 씁니다.
 *
 * @param scale 나무의 크기입니다.
 * @param index 나무의 번호입니다. 나무마다 잎이 다른 쪽을 보게 합니다.
 * @returns 줄기 밑에서 잰 가운데의 자리 `at`, 가로와 세로의 반지름, 색의 차례입니다.
 */
export const placeLeaves = ({ scale }: Pick<Tree, 'scale'>, index: number) =>
  PUFFS.map(({ away, height, size, tint, turn }) => {
    const angle = turn + index * 1.9;

    return {
      at: [Math.cos(angle) * away * scale, height * scale, Math.sin(angle) * away * scale] as const,
      halfHeight: size * SQUASH * scale,
      radius: size * scale,
      tint,
    };
  });

export type Leaf = ReturnType<typeof placeLeaves>[number];

/** 나뭇잎과 나무 아래 비치는 꽃빛이 같은 나무를 가리키도록 한 표에서 고릅니다. */
const SPRING_TREES = [
  { blossom: true, colors: ['#df849c', '#fbafc4', '#ffd7df'] },
  { blossom: false, colors: ['#72a74b', '#95c657', '#b7dc71'] },
  { blossom: true, colors: ['#eb99ab', '#ffbfd0', '#ffe6df'] },
  { blossom: false, colors: ['#598e49', '#73af50', '#a3ce65'] },
] as const;

/** 심은 순서대로 봄의 꽃 유무와 아래, 가운데, 위쪽 잎 색을 고릅니다. */
export const springTree = (index: number) => SPRING_TREES[index % SPRING_TREES.length];
