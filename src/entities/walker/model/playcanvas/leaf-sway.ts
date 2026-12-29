import { type BoundingBox, type Material, SHADERLANGUAGE_GLSL } from 'playcanvas';

import { createSway, type PlantName } from '@/entities/walker/model/playcanvas/room-motion';
import type { Point } from '@/entities/walker/model/playcanvas/room-shapes';
import { FINISH_TAG, SURFACE_STRIDE } from '@/entities/walker/model/playcanvas/surface';

export type LeafTarget = {
  name: PlantName;
  bounds: BoundingBox;
  /** 흙에 닿는 밑동의 월드 좌표와 가장 긴 잎까지의 거리입니다. */
  root: Point;
  reach: number;
  /** 잎과 같은 메시에 꽃이 붙어 있으면 화분 테두리 위의 꽃도 줄기와 함께 움직입니다. */
  rimY?: number;
};

/**
 * 밑동에서 멀어질수록 많이 휘고 잎이 뻗은 방향에 따라 두 박자를 섞습니다.
 * 정점색으로 도기와 걸이 끈을 제외해 합쳐진 메시도 그대로 그립니다.
 */
export const bindLeafSway = (material: Material, leaves: readonly LeafTarget[], tagged = false) => {
  const count = leaves.length;
  const bend = new Float32Array(count * 2);
  const chunks = material.getShaderChunks(SHADERLANGUAGE_GLSL);
  chunks.set(
    'litUserDeclarationVS',
    /* glsl */ `
    uniform vec4 uLeafRoot[${count}];
    uniform float uLeafRim[${count}];
    uniform vec2 uLeafBend[${count}];
  `,
  );
  chunks.set(
    'litUserMainEndVS',
    /* glsl */ `
    #ifdef FORWARD_PASS
    ${tagged ? `if (mod(floor(vertex_color.a * 255. + .5), ${SURFACE_STRIDE}.) == ${FINISH_TAG.leaf}.)` : ''}
    for (int i=0;i<${count};i++) {
      vec2 bend = uLeafBend[i];
      if (all(equal(bend, vec2(0.)))) continue;
      ${tagged ? '' : 'if (vertex_color.g <= vertex_color.r && vPositionW.y <= uLeafRim[i]) continue;'}
      vec3 branch = (vPositionW - uLeafRoot[i].xyz) / uLeafRoot[i].w;
      float reach = length(branch);
      if (reach < .22 || reach > 1.2) continue;
      vec3 right = normalize(vec3(matrix_viewProjection[0].x, matrix_viewProjection[1].x, matrix_viewProjection[2].x));
      float side = dot(branch, right);
      float beat = smoothstep(-.42, .42, dot(branch / reach, vec3(-.84, -.32, .63)));
      float amount = mix(bend.x, bend.y, beat) * smoothstep(.22, 1., reach);
      vec3 shift = (right - vec3(0., .48 * side, 0.)) * amount;
      vPositionW += shift;
      gl_Position += matrix_viewProjection * vec4(shift,0.);
    }
    #endif
  `,
  );
  material.setParameter(
    'uLeafRoot[0]',
    leaves.flatMap(({ root, reach }) => [...root, reach]),
  );
  if (!tagged)
    material.setParameter(
      'uLeafRim[0]',
      leaves.map(({ root, reach, rimY }) => rimY ?? root[1] + 1.2 * reach),
    );
  material.setParameter('uLeafBend[0]', bend);
  material.update();
  return leaves.map(({ name, bounds, reach }, index) => ({
    name,
    bounds,
    ...createSway(bend, index, reach * 0.065),
  }));
};
