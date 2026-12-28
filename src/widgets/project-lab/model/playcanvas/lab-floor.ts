import {
  type AppBase,
  Color,
  type Entity,
  SHADERLANGUAGE_GLSL,
  StandardMaterial,
  type Texture,
} from 'playcanvas';

import { createShapeBatch, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { mountPart } from '@/widgets/project-lab/model/playcanvas/lab-parts';
import { lathe, type Point, polar } from '@/widgets/project-lab/model/playcanvas/lab-shapes';

const RUG: Point = [0.25, 0, 1.65];

/** 원형 마루의 끝을 두 번 굴려 마감합니다. 걸레받이에서 방 안쪽으로 갈수록 바닥을 밝힙니다. */
const oakFloor = () => {
  const batch = createShapeBatch();
  batch.add(
    lathe(
      [
        [6.02, -0.012, 0.54],
        [5.94, 0, 0.64],
        [5.64, 0, 0.88],
        [5.16, 0, 0.96],
        [4.48, 0],
        [0, 0],
      ],
      120,
    ),
    { color: '#f7a16a' },
  );
  batch.add(
    lathe(
      [
        [0, -0.25, 0.42],
        [5.97, -0.25, 0.54],
        [6.03, -0.21, 0.84],
        [6.03, -0.106, 0.97],
        [6.06, -0.084],
        [6.06, -0.036],
        [6.038, 0],
        [6.007, 0.012],
        [5.95, 0.012],
        [5.935, 0],
        [5.935, -0.042, 0.61],
      ],
      120,
    ),
    { color: '#b96539' },
  );
  return batch;
};

/** 금실 별의 네 갈래를 한 면씩 수놓습니다. 천에 닿는 뒷면과 옆면은 생략합니다. */
const embroider = (batch: ShapeBatch, at: Point, radius: number, color: string) => {
  const petal = {
    positions: [0, 0, 0, 0.26, 0.26, 0, 0, 1, 0, -0.26, 0.26, 0],
    normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    indices: [0, 1, 2, 0, 2, 3],
  };
  for (let i = 0; i < 4; i++)
    batch.add(petal, { at, turn: [-90, i * 90, 0], scale: [radius, radius, 1], color });
};

/** 벨벳처럼 둥근 끝단을 두르고 가장자리의 금실과 짧은 바늘땀도 같은 직조 맵으로 그립니다. */
const starRug = () => {
  const batch = createShapeBatch();
  batch.add(
    lathe(
      [
        [1.69, 0.001, 0.54],
        [1.703, 0.01, 0.67],
        [1.7, 0.025, 0.85],
        [1.68, 0.043],
        [1.645, 0.044, 1.06],
        [1.625, 0.039, 0.84],
        [1.594, 0.041],
        [1.38, 0.041],
        [1.22, 0.041, 1.06],
        [0, 0.041, 1.03],
      ],
      96,
    ),
    { at: RUG, color: '#446976' },
  );
  for (const [r, width, color] of [
    [1.535, 0.017, '#eaaa58'],
    [1.48, 0.056, '#ffbd5f'],
    [1.4, 0.012, '#f6bd72'],
  ] as const) {
    const band = lathe(
      [
        [r, 0.044, 1.07],
        [r - width, 0.044],
      ],
      96,
    );
    // 원형 띠도 러그 본체처럼 평면으로 펼쳐 실의 방향을 유지합니다.
    batch.add({ ...band, wrap: undefined }, { at: RUG, color });
  }
  const stitch = lathe(
    [
      [1.601, 0.045],
      [1.583, 0.045],
    ],
    1,
    -1.02,
    1.02,
  );
  for (let i = 0; i < 108; i++)
    batch.add(stitch, { at: RUG, color: '#99ab9e', turn: [0, (i * 360) / 108, 0] });
  for (let i = 0; i < 8; i++) {
    const [x, y, z] = polar(1.235, 22.5 + i * 45, 0.046);
    embroider(batch, [x + RUG[0], y, z + RUG[2]], i % 2 === 0 ? 0.066 : 0.045, '#f6ca83');
  }
  embroider(batch, [1.09, 0.046, 1.65], 0.264, '#ffc76d');
  return batch;
};

/** 일러스트관의 참나무 무늬를 같은 크기로 입히고, 러그 지름에 직조 무늬가 두 번 반복되게 합니다. 두 무늬의 수명은 방이 관리합니다. */
export const addLabFloor = (app: AppBase, root: Entity, floor: Texture, weave: Texture) => {
  for (const [batch, map, name, tile] of [
    [oakFloor(), floor, 'oak', 3.4],
    [starRug(), weave, 'rug', 1.7],
  ] as const) {
    const paint = new StandardMaterial();
    paint.diffuseVertexColor = true;
    paint.vertexColorGamma = true;
    paint.diffuseMap = map;
    paint.diffuseMapTiling.set(1 / tile, 1 / tile);
    if (map === floor) {
      // 갤러리의 유백색 보정을 똑같이 적용해 가는 판재 이음매의 대비를 낮춥니다.
      paint.shaderChunksVersion = '2.25';
      paint.getShaderChunks(SHADERLANGUAGE_GLSL).set(
        'diffusePS',
        /* glsl */ `
        void getAlbedo() {
          vec3 oak = texture2D({STD_DIFFUSE_TEXTURE_NAME}, {STD_DIFFUSE_TEXTURE_UV}).rgb;
          dAlbedo = vVertexColor.rgb * mix(oak, vec3(.62, .56, .5), .32);
        }
      `,
      );
      paint.specular = new Color(0.11, 0.08, 0.05);
      paint.gloss = 0.27;
    }
    paint.update();
    mountPart(app, root, name, batch.build(app.graphicsDevice), paint, false).once('destroy', () =>
      paint.destroy(),
    );
  }
};
