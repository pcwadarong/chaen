// @vitest-environment node
import { expect, it } from 'vitest';

import { createShapeBatch, createShapeData } from '@/entities/walker/model/playcanvas/shape-batch';
import {
  encodeSurface,
  FINISH_TAG,
  SURFACE_SIZE,
} from '@/entities/walker/model/playcanvas/surface';
import { addLabDome } from '@/widgets/project-lab/model/playcanvas/lab-dome';
import { addLabWalls } from '@/widgets/project-lab/model/playcanvas/lab-interior';
import { addLabLibrary } from '@/widgets/project-lab/model/playcanvas/lab-library';
import { addLabTube } from '@/widgets/project-lab/model/playcanvas/lab-telescope';

/** 렌더러가 읽는 정점 알파에서 구간별 표면과 마감 번호를 수집합니다. */
const sample = () => {
  const { add, data } = createShapeData();
  /** 지정한 높이에 놓인 정점에서 사용 중인 마감 번호를 중복 없이 반환합니다. */
  const finishes = (accept?: (height: number) => boolean) => {
    const tags = new Set<number>();
    for (let i = 0; i < data.colors.length / 4; i++) {
      if (!accept || accept(data.positions[3 * i + 1])) tags.add(data.colors[4 * i + 3]);
    }
    return tags;
  };
  return { ...createShapeBatch(), add, finishes };
};

it('연구실 벽체를 하나로 묶어도 판벽에는 목재 결, 창과 벽등에는 황동 마감이 남아야 한다', () => {
  const walls = sample(),
    fittings = sample();
  addLabWalls(walls, fittings);
  expect(walls.finishes(y => y > 0 && y < 1.48)).toEqual(new Set([encodeSurface('wood')]));
  expect(walls.finishes()).toContain(encodeSurface('plaster'));
  expect(fittings.finishes()).toEqual(new Set([encodeSurface('wood'), FINISH_TAG.brass]));
});

it('책장 아래의 문과 몰딩은 판벽과 같은 목재이고 손잡이만 황동이어야 한다', () => {
  const library = sample();
  addLabLibrary(library, sample());
  const cabinet = library.finishes(y => y < 1.38);
  expect(cabinet).toEqual(new Set([encodeSurface('wood'), FINISH_TAG.brass]));
  expect(library.finishes()).toContain(FINISH_TAG.cloth);
});

it('돔과 망원경을 그릴 때 레일은 황동으로, 양쪽 렌즈는 유리로 빛을 반사해야 한다', () => {
  const dome = sample(),
    tube = sample();
  addLabDome(dome, sample());
  addLabTube(tube);
  expect(dome.finishes()).toContain(FINISH_TAG.brass);
  expect(tube.finishes(y => y < -0.98)).toContain(FINISH_TAG.glass);
  expect(tube.finishes(y => y > 4.35)).toContain(FINISH_TAG.glass);
});

it('돔의 목재 리브는 방위가 달라도 꼭대기에서 처마까지 같은 간격으로 결이 이어져야 한다', () => {
  const ratios: number[] = [];
  const wall = createShapeBatch();
  wall.add = (shape, placement) => {
    if (placement.surface !== 'wood') return;
    const batch = createShapeData();
    batch.add(shape, placement);
    const along = batch.data.uvs.filter((_, index) => index % 2 === 0);
    const heights = batch.data.positions.filter((_, index) => index % 3 === 1);
    const radius = Math.max(...heights) - Math.min(...heights);
    const length = (Math.max(...along) - Math.min(...along)) * SURFACE_SIZE.wood;
    ratios.push(length / radius);
  };
  addLabDome(wall, createShapeBatch());
  expect(ratios.length).toBeGreaterThan(1);
  for (const ratio of ratios) expect(ratio).toBeCloseTo(Math.PI / 2, 2);
});
