import { type AppBase, Color, type Entity, Mesh, StandardMaterial, type Texture } from 'playcanvas';

import { SLIT, SPRING } from '@/widgets/project-lab/model/playcanvas/lab-dome';
import { WINDOWS } from '@/widgets/project-lab/model/playcanvas/lab-interior';
import { mountPart } from '@/widgets/project-lab/model/playcanvas/lab-parts';
import { polar, RAD } from '@/widgets/project-lab/model/playcanvas/lab-shapes';

/**
 * 같은 그림에서 둥근 창은 지평선, 관측구는 그 위 하늘을 봅니다.
 * 창턱과 돔 레일에 끝을 묻어 옆에서 보아도 바깥에 네모난 그림판이 나오지 않습니다.
 */
export const addLabOutlook = (app: AppBase, root: Entity, map: Texture) => {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (const [index, a] of WINDOWS.entries()) {
    const base = positions.length / 3;
    const [cx, cy, cz] = polar(5.88, a, 3.15);
    const u = [0.67, 0.36, 0.51][index];
    positions.push(cx, cy, cz);
    uv.push(u, 0.52);
    for (let i = 0; i < 56; i++) {
      const x = Math.cos((i * Math.PI) / 28),
        y = Math.sin((i * Math.PI) / 28);
      const [dx, , dz] = polar(0.742 * x, a - 90, 0);
      positions.push(cx + dx, cy + 0.742 * y, cz + dz);
      uv.push(u + 0.33 * x, 0.52 - 0.29 * y);
      indices.push(base, base + 1 + i, base + 1 + ((i + 1) % 56));
    }
  }
  // 망원경 앞 렌즈까지 내다볼 수 있도록 하늘을 경통보다 멀리 둡니다.
  const width = 16;
  for (let j = 0; j <= 24; j++) {
    const theta = (90 - j * 3.75) * RAD;
    for (let i = 0; i <= width; i++) {
      const v = positions.length / 3;
      const a = SLIT.center + ((i / width) * 2 - 1) * (SLIT.half + 4);
      positions.push(...polar(7.05 * Math.cos(theta), a, SPRING + 7.05 * Math.sin(theta)));
      uv.push(0.78 - (0.66 * i) / width, 0.55 * Math.max(0, 1 - 1.93 * Math.sin(theta)));
      if (i < width && j < 24)
        indices.push(v, v + 1, v + width + 1, v + width + 1, v + 1, v + width + 2);
    }
  }
  const mesh = new Mesh(app.graphicsDevice);
  mesh.setPositions(positions);
  mesh.setUvs(0, uv);
  mesh.setIndices(indices);
  mesh.update();
  const windowLight = new StandardMaterial();
  windowLight.useLighting = false;
  windowLight.diffuse = new Color(0, 0, 0);
  windowLight.emissive = new Color(1, 1, 1);
  windowLight.emissiveMap = map;
  windowLight.update();
  mountPart(app, root, 'outlook', mesh, windowLight, false).once('destroy', () =>
    windowLight.destroy(),
  );
};
