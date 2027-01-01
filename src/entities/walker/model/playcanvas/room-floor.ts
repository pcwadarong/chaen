import {
  type AppBase,
  Color,
  type Entity,
  SHADERLANGUAGE_GLSL,
  StandardMaterial,
  type Texture,
} from 'playcanvas';

import { OAK_FLOOR } from '@/entities/scene/model/interior-maps';
import type { Doorway } from '@/entities/walker/model/doorway';
import { fadeAtDoorway } from '@/entities/walker/model/playcanvas/doorway-fade';
import { mountPart } from '@/entities/walker/model/playcanvas/room-parts';
import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { RESPONSE } from '@/entities/walker/model/playcanvas/surface-response';
import { WEAVE_SAMPLE, WEAVE_SCALE } from '@/entities/walker/model/playcanvas/weave';

/** 마루와 러그의 무늬 간격을 전시실과 맞춥니다. 문간은 배경색으로 서서히 사라집니다. */
export const addRoomFloor = (
  oakFloor: ShapeBatch,
  rug: ShapeBatch,
  app: AppBase,
  root: Entity,
  floor: Texture,
  weave: Texture,
  doorway: Doorway,
) => {
  for (const [batch, map, name] of [
    [oakFloor, floor, 'oak'],
    [rug, weave, 'rug'],
  ] as const) {
    const paint = new StandardMaterial();
    paint.diffuseVertexColor = true;
    paint.vertexColorGamma = true;
    paint.diffuseMap = map;

    paint.shaderChunksVersion = '2.25';
    fadeAtDoorway(paint, doorway);
    if (map === floor) {
      paint.diffuseMapTiling.set(1 / OAK_FLOOR.tileMeters, 1 / OAK_FLOOR.tileMeters);
      // 갤러리의 유백색 보정을 똑같이 적용해 가는 판재 이음매의 대비를 낮춥니다.
      paint.getShaderChunks(SHADERLANGUAGE_GLSL).set(
        'diffusePS',
        /* glsl */ `
        void getAlbedo() {
          vec3 oak = texture2D({STD_DIFFUSE_TEXTURE_NAME}, {STD_DIFFUSE_TEXTURE_UV}).rgb;
          dAlbedo = vVertexColor.rgb * mix(oak, vec3(${OAK_FLOOR.wash.color.join(', ')}), ${OAK_FLOOR.wash.amount});
        }
      `,
      );
      paint.specular = new Color(0.11, 0.08, 0.05);
      paint.gloss = 0.27;
    } else {
      // 자수와 띠도 러그의 좌표를 공유해 조각 경계에서 실이 어긋나지 않습니다.
      paint.getShaderChunks(SHADERLANGUAGE_GLSL).set(
        'diffusePS',
        /* glsl */ `
        ${WEAVE_SAMPLE}
        uniform vec3 uWeaveScale;
        void getAlbedo() {
          dAlbedo = vVertexColor.rgb * readWeave({STD_DIFFUSE_TEXTURE_NAME}, uWeaveScale, vPositionW);
        }
      `,
      );
      paint.setParameter('uWeaveScale', WEAVE_SCALE);
      const { specular, gloss } = RESPONSE.cloth;
      paint.specular = new Color(specular, specular, specular).gamma();
      paint.gloss = gloss;
    }
    paint.update();
    mountPart(app, root, name, batch.build(app.graphicsDevice), paint, false).once('destroy', () =>
      paint.destroy(),
    );
  }
};
