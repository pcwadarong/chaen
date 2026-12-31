import { Color, SHADERLANGUAGE_GLSL, type StandardMaterial } from 'playcanvas';

import type { Doorway } from '@/entities/walker/model/doorway';

/** 연구실과 사무실의 바깥을 채우는 배경색입니다. 바닥과 벽의 끝도 이 색으로 사라집니다. */
export const ROOM_BACKGROUND = '#171618';

/**
 * 방의 앞쪽 끝과 문간의 바닥이 배경으로 서서히 사라지게 하는 셰이더 함수입니다. 갤러리, 연구실, 사무실이 함께 씁니다.
 * 1이면 그대로 보이고 0이면 배경입니다. `doorway`는 `toDoorwayUniform`의 값입니다.
 */
export const DOORWAY_FADE = /* glsl */ `
float doorwayClearance(vec3 position, vec4 doorway) {
  float room = 1. - smoothstep(doorway.z - .5, doorway.z, position.z);
  float across = 1. - smoothstep(doorway.y - .1, doorway.y, abs(position.x - doorway.x));
  /* 문턱에서는 바닥이 또렷해야 나가는 곳으로 보여, 조금 들어간 뒤부터 어두워집니다. */
  float along = 1. - smoothstep(doorway.z + .1, doorway.w, position.z);
  return max(room, across * along);
}
`;

/**
 * 문간을 셰이더에 넣을 값으로 바꿉니다.
 *
 * @param doorway 나가는 문간입니다.
 * @returns 가운데 x, 반폭, 방이 끝나는 z, 문간이 끝나는 z입니다.
 */
export const toDoorwayUniform = ({ from, halfX, to, x }: Doorway) => [x, halfX, from, to];

/**
 * 재질의 앞쪽 끝을 배경색으로 서서히 사라지게 합니다. 바닥과 옆벽이 같은 선에서 끝나도록 함께 씁니다.
 *
 * @param paint 바꿀 재질입니다. 다른 물체와 나눠 쓰는 재질이면 복제해서 넘깁니다.
 * @param doorway 나가는 문간입니다.
 */
export const fadeAtDoorway = (paint: StandardMaterial, doorway: Doorway) => {
  const { b, g, r } = new Color().fromString(ROOM_BACKGROUND);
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
};
