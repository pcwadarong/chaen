import {
  SEMANTIC_ATTR8,
  SEMANTIC_ATTR11,
  SEMANTIC_ATTR12,
  SEMANTIC_ATTR14,
  SEMANTIC_ATTR15,
  SEMANTIC_NORMAL,
  SEMANTIC_POSITION,
  SEMANTIC_TEXCOORD0,
} from 'playcanvas';

import {
  ROOM_DECLARATION,
  ROOM_DISCARD,
  ROOM_FADE,
} from '@/widgets/gallery-room/model/playcanvas/room-chunks';

/**
 * 빛을 받지 않는 재질에 켜는 조각입니다. 전구, 화면, 빛 상자, 창밖 그림, 액자의 옅은 그림자가 씁니다.
 * `SHADE`는 둥근 등갓처럼, 옆으로 돌아간 면을 어둡고 짙게 물들입니다.
 */
export type FlatPart =
  | 'APPEAR'
  | 'BACKLIT'
  | 'CUTAWAY'
  | 'FADE'
  | 'MAP'
  | 'SHADE'
  | 'SHADOW'
  | 'SHEEN'
  | 'WALLSIDE'
  | 'WINDOW_VIEW';

const VERTEX = /* glsl */ `
#include "transformCoreVS"

#ifdef INSTANCING
  // 엔진은 직접 적은 셰이더에서 이 함수를 비워 둡니다. 적지 않으면 여러 개를 한 번에 그리는 조명만 컴파일되지 않습니다.
  attribute vec4 instance_line1;
  attribute vec4 instance_line2;
  attribute vec4 instance_line3;
  attribute vec4 instance_line4;

  mat4 getModelMatrix() {
    return matrix_model * mat4(instance_line1, instance_line2, instance_line3, instance_line4);
  }
#endif

uniform vec3 view_position;
varying vec3 vRoom;

#ifdef MAP
  attribute vec2 aUv;
    varying vec2 vUv;
#endif
#ifdef SHADOW
  attribute vec4 aShadow;
  varying vec4 vShadow;
#endif
#if defined(SHADE) || defined(SHEEN)
  attribute vec3 aNormal;
#endif
#ifdef SHADE
  varying vec3 vNormal;
#endif
#ifdef SHEEN
  varying vec3 vReflect;
#endif

void main(void) {
  mat4 model = getModelMatrix();
  vec4 room = model * vec4(getLocalPosition(vertex_position.xyz), 1.);
  vRoom = room.xyz;
  gl_Position = matrix_viewProjection * room;

  #ifdef MAP
    vUv = aUv;
  #endif
  #ifdef SHADOW
    vShadow = aShadow;
  #endif
  #ifdef SHADE
    vNormal = mat3(model) * aNormal;
  #endif
  #ifdef SHEEN
    // 조명은 폭만 늘려 달아, 면의 방향은 늘어난 만큼 거꾸로 줄여야 맞습니다.
    vReflect = reflect(room.xyz - view_position, normalize(transpose(inverse(mat3(model))) * aNormal));
  #endif
}
`;

const FRAGMENT = /* glsl */ `
#define ROOM_POSITION vRoom
uniform vec3 view_position;
uniform vec3 uColor;
uniform float roomLinear;
varying vec3 vRoom;
${ROOM_DECLARATION}

#ifdef MAP
  varying vec2 vUv;
  uniform sampler2D uMap;
#endif
#ifdef BACKLIT
  uniform vec2 roomLamps;
  uniform vec2 uBacklitLamp;
#endif
#ifdef SHADOW
  varying vec4 vShadow;
  uniform float uShadowSpread;
#endif
#ifdef SHADE
  varying vec3 vNormal;
#endif
#ifdef SHEEN
  varying vec3 vReflect;
  uniform float uSheen;
#endif

vec3 toGamma(vec3 color) {
  color = clamp(color, 0., 1.);
  return mix(color * 12.92, pow(color, vec3(.41666)) * 1.055 - .055, step(.0031308, color));
}

void main(void) {
  ${ROOM_DISCARD}
  #ifdef WINDOW_VIEW
    /* 낮은 시점이나 위에서 내려다볼 때도 창밖 그림은 시선이 옆벽을 통과한 곳에만 남깁니다. */
    float wall = vRoom.x < 0. ? roomBounds.x : roomBounds.y;
    float dx = vRoom.x - view_position.x;
    if (abs(dx) < .0001) discard;
    float t = (wall - view_position.x) / dx;
    vec2 hit = mix(view_position.yz, vRoom.yz, t);
    if (t <= 0. || t >= 1. || hit.x < 0. || hit.x > roomBounds.w ||
        hit.y < roomBounds.z || hit.y > roomFade.z) discard;
  #endif
  vec3 color = uColor;
  float alpha = 1.;

  #ifdef MAP
    color *= texture2D(uMap, vUv).rgb;
  #endif
  #ifdef SHADE
    float facing = abs(dot(normalize(vNormal), normalize(view_position - vRoom)));
    color *= mix(vec3(.74, .56, .34), vec3(1.), smoothstep(0., .85, facing));
  #endif
  #ifdef SHEEN
    color += textureCube(roomCube, vReflect).rgb * uSheen;
  #endif
  #ifdef BACKLIT
    color *= mix(.3, 1., clamp(dot(roomLamps, uBacklitLamp), 0., 1.));
  #endif
  #ifdef SHADOW
    float spread = min(uShadowSpread, min(vShadow.z, vShadow.w) * .4);
    float away = length(max(abs(vShadow.xy) - vShadow.zw + spread * .5, 0.));
    float shade = 1. - smoothstep(0., spread * 1.4, away);
    alpha = shade * shade * .42;
  #endif

  /* 바닥에 비칠 방을 찍을 때는 빛의 양 그대로 남깁니다. */
  gl_FragColor = vec4(mix(toGamma(color), color, roomLinear), alpha);
  ${ROOM_FADE}
}
`;

/** 빛을 받지 않는 재질이 나눠 쓰는 셰이더입니다. */
export const FLAT_SHADER = {
  attributes: {
    aNormal: SEMANTIC_NORMAL,
    aShadow: SEMANTIC_ATTR8,
    aUv: SEMANTIC_TEXCOORD0,
    instance_line1: SEMANTIC_ATTR11,
    instance_line2: SEMANTIC_ATTR12,
    instance_line3: SEMANTIC_ATTR14,
    instance_line4: SEMANTIC_ATTR15,
    vertex_position: SEMANTIC_POSITION,
  },
  fragmentGLSL: FRAGMENT,
  uniqueName: 'gallery-flat',
  vertexGLSL: VERTEX,
};
