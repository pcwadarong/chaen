import type { ExitMat } from '@/entities/walker/model/exit-mat';
import { box, createShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';

/** 갤러리 로비의 카펫과 같은 색입니다. 빨간 천이 있는 앞쪽으로 나간다는 것을 어디서나 똑같이 알립니다. */
const CLOTH = '#b5382c';
const GOLD = '#e9b659';
const THICKNESS = 0.03;
/** 금실은 천 위로 이만큼만 올라옵니다. */
const THREAD = 0.004;

/**
 * 나가는 천의 모양입니다. 테두리에 금실을 두르고, 가운데에 나가는 쪽을 가리키는 꺾쇠를 놓습니다.
 *
 * @param mat 천의 자리와 크기입니다.
 */
export const createExitMatBatch = ({ halfX, halfZ, x, z }: ExitMat) => {
  const batch = createShapeBatch();
  batch.add(box(halfX * 2, THICKNESS, halfZ * 2, 0.012), { at: [x, 0.002, z], color: CLOTH });
  /** 천 위에 금실 한 줄을 놓습니다. */
  const stitch = (dx: number, dz: number, width: number, depth: number, turn = 0) =>
    batch.add(box(width, THREAD, depth, 0.001), {
      at: [x + dx, THICKNESS + 0.001, z + dz],
      color: GOLD,
      turn: [0, turn, 0],
    });
  const [edgeX, edgeZ] = [halfX - 0.07, halfZ - 0.07];
  [-1, 1].forEach(side => {
    stitch(0, side * edgeZ, edgeX * 2 + 0.018, 0.018);
    stitch(side * edgeX, 0, 0.018, edgeZ * 2);
    stitch(side * 0.064, 0, 0.2, 0.032, side * 45);
  });

  return batch;
};
