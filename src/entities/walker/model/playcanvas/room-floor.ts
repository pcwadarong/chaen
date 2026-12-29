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
import { DOORWAY_FADE, toDoorwayUniform } from '@/entities/walker/model/playcanvas/doorway-fade';
import { mountPart } from '@/entities/walker/model/playcanvas/room-parts';
import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';

/** 연구실과 사무실의 바깥을 채우는 배경색입니다. 바닥의 끝도 이 색으로 사라집니다. */
export const ROOM_BACKGROUND = '#171618';

/** 일러스트관의 참나무 무늬를 같은 크기로 입히고, 러그 지름에 직조 무늬가 두 번 반복되게 합니다. 두 무늬의 수명은 방이 관리합니다. 앞쪽 끝과 문간은 배경색으로 서서히 사라집니다. */
export const addRoomFloor = (
  oakFloor: ShapeBatch,
  rug: ShapeBatch,
  app: AppBase,
  root: Entity,
  floor: Texture,
  weave: Texture,
  doorway: Doorway,
) => {
  const { b, g, r } = new Color().fromString(ROOM_BACKGROUND);
  for (const [batch, map, name, tile] of [
    [oakFloor, floor, 'oak', OAK_FLOOR.tileMeters],
    [rug, weave, 'rug', 1.7],
  ] as const) {
    const paint = new StandardMaterial();
    paint.diffuseVertexColor = true;
    paint.vertexColorGamma = true;
    paint.diffuseMap = map;
    paint.diffuseMapTiling.set(1 / tile, 1 / tile);
    paint.shaderChunksVersion = '2.25';
    const chunks = paint.getShaderChunks(SHADERLANGUAGE_GLSL);
    chunks.set(
      'litUserDeclarationPS',
      `#ifdef FORWARD_PASS\nuniform vec4 uDoorway;\nuniform vec3 uBackground;\n${DOORWAY_FADE}\n#endif`,
    );
    chunks.set(
      'litUserMainEndPS',
      /* glsl */ `
      #ifdef FORWARD_PASS
        gl_FragColor.rgb = mix(uBackground, gl_FragColor.rgb, doorwayClearance(vPositionW, uDoorway));
      #endif
    `,
    );
    paint.setParameter('uDoorway', toDoorwayUniform(doorway));
    paint.setParameter('uBackground', [r, g, b]);
    if (map === floor) {
      // 갤러리의 유백색 보정을 똑같이 적용해 가는 판재 이음매의 대비를 낮춥니다.
      chunks.set(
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
    }
    paint.update();
    mountPart(app, root, name, batch.build(app.graphicsDevice), paint, false).once('destroy', () =>
      paint.destroy(),
    );
  }
};
