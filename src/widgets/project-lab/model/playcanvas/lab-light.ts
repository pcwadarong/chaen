import type { AppBase, Entity } from 'playcanvas';

import { addFloorLight as lighting } from '@/entities/walker/model/playcanvas/floor-light';
import { DESK, STOOL } from '@/widgets/project-lab/model/lab-walk';
/** 고정 가구 아래와 관측대 앞은 어둡게, 창가 쪽은 밝게 칠합니다. */
export const addFloorLight = (app: AppBase, room: Entity, night: boolean) =>
  lighting(app, room, night, patch => {
    for (const s of [-1, 1]) {
      patch(DESK.x + s * 3.565 * DESK.scale, DESK.z + 0.23, 0.96, 1.74, 0.55);
      for (const r of [-1, 1])
        patch(-3.01 + s * 0.39 - r * 0.15, 1.81 + r * 0.4, 0.41, 0.43, night ? 0.13 : 0.34, true);
    }
    patch(DESK.x + STOOL.x * DESK.scale, DESK.z + STOOL.z * DESK.scale, 0.56, 0.48, 0.36);
    patch(-5.05, 0.65, 0.76, 0.65, 0.54);
    patch(-3.12, -2.55, 2.08, 2.06, 0.57);
    patch(-3.12, -0.13, 1.42, 0.72, 0.52);
  });
