import {
  type AppBase,
  Color,
  type Entity,
  SHADERLANGUAGE_GLSL,
  StandardMaterial,
  type Texture,
} from 'playcanvas';

import type { Doorway } from '@/entities/walker/model/doorway';
import { mountPart } from '@/entities/walker/model/playcanvas/room-parts';
import { cutFront } from '@/entities/walker/model/playcanvas/room-shapes';
import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';

/**
 * 바닥의 앞쪽을 반듯하게 자르고 네모난 문간만 남깁니다. 따로 더하면 나뭇결이 문턱에서 어긋나, 한 도형으로 잇습니다.
 *
 * @param floor 높이가 0인 바닥입니다.
 * @param doorway 나가는 문간입니다.
 */
export const cutFloor = (
  floor: Parameters<typeof cutFront>[0],
  { from, halfX, to, x }: Doorway,
): ReturnType<typeof cutFront> => {
  const { indices, normals, positions, shades = [] } = cutFront(floor, from);
  const start = positions.length / 3;
  const [left, right] = [x - halfX, x + halfX];

  return {
    indices: [...indices, start, start + 1, start + 2, start, start + 2, start + 3],
    normals: [...normals, ...[0, 1, 2, 3].flatMap(() => [0, 1, 0])],
    positions: [...positions, left, 0, from, left, 0, to, right, 0, to, right, 0, from],
    shades: [...shades, 1, 1, 1, 1],
  };
};

/** 일러스트관의 참나무 무늬를 같은 크기로 입히고, 러그 지름에 직조 무늬가 두 번 반복되게 합니다. 두 무늬의 수명은 방이 관리합니다. */
export const addRoomFloor = (
  oakFloor: ShapeBatch,
  rug: ShapeBatch,
  app: AppBase,
  root: Entity,
  floor: Texture,
  weave: Texture,
) => {
  for (const [batch, map, name, tile] of [
    [oakFloor, floor, 'oak', 3.4],
    [rug, weave, 'rug', 1.7],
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
