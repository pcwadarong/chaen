import {
  type AppBase,
  BLEND_ADDITIVE,
  CULLFACE_NONE,
  Entity,
  Mesh,
  MeshInstance,
  PRIMITIVE_TRIANGLES,
  SEMANTIC_POSITION,
  SEMANTIC_TEXCOORD0,
  SEMANTIC_TEXCOORD1,
  ShaderMaterial,
} from 'playcanvas';

// 열 개 중 하나는 오래 남겨, 같은 감속과 소멸 곡선을 더 천천히 따라갑니다.
const EMBERS = 70;
const LIFE = [1.8, 3] as const;
const LONG_LIFE = [3.1, 3.6] as const;
const RISE = [0.8, 2] as const;
const SPREAD = 0.5;
// 감속으로 이동 거리는 초기 속도 × 수명의 70%입니다. 카메라를 향한 불티 모서리까지 포함합니다.
const PEAK = RISE[1] * LONG_LIFE[1] * 0.7;
const MARGIN = Math.SQRT2 * 0.05;
const WIDTH = SPREAD * 1.9 + MARGIN;

const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

// 수명에 따라 나선이 넓어지고 상승 속도가 줄어듭니다. CPU에서는 시간만 넘깁니다.
const VERTEX = `
attribute vec3 aPosition;
attribute vec2 aUv0;
attribute vec2 aUv1;
uniform mat4 matrix_model;
uniform mat4 matrix_view;
uniform mat4 matrix_projection;
uniform float uTime;
uniform float uScale;
varying vec2 vCorner;
varying float vLife;
varying float vFlicker;
void main(void) {
  float seed = aUv1.x;
  float life = fract(uTime / aUv1.y + seed);
  float speed = mix(${RISE[0].toFixed(2)}, ${RISE[1].toFixed(2)}, fract(seed * 7.31));
  float rise = speed * aUv1.y;
  float angle = seed * 37.7 + life * 4.4 + sin(uTime * 1.8 + seed * 12.0) * 0.45;
  float wide = ${SPREAD.toFixed(2)} * fract(seed * 3.17) * (0.35 + life * 1.55);
  vec3 at = vec3(cos(angle) * wide, rise * (life - 0.3 * life * life), sin(angle) * wide);
  vec4 middle = matrix_view * matrix_model * vec4(at, 1.0);
  middle.xy += aUv0 * uScale * mix(0.05, 0.018, life);
  vCorner = aUv0;
  vLife = life;
  vFlicker = 0.62 + 0.38 * sin(uTime * 14.0 + seed * 91.3);
  gl_Position = matrix_projection * middle;
}
`;

// 위로 갈수록 주황에서 붉은색으로 식습니다.
const FRAGMENT = `
#include "gammaPS"
varying vec2 vCorner;
varying float vLife;
varying float vFlicker;
void main(void) {
  float d = length(vCorner) * 0.5;
  float glow = exp(-d * d * 16.0);
  float shown = smoothstep(0.0, 0.08, vLife) * (1.0 - smoothstep(0.7, 1.0, vLife));
  vec3 colour = vec3(1.0, mix(0.45, 0.1, vLife), mix(0.04, 0.0, vLife)) * 3.0;
  gl_FragColor = vec4(gammaCorrectOutput(colour) * glow * shown * vFlicker, 1.0);
}
`;

/** 불티를 한 메시로 묶고 셰이더가 옮길 범위까지 시야 판정에 넣습니다. */
export const addEmbers = (app: AppBase, parent: Entity, scale: number, height: number) => {
  const corners = new Float32Array(EMBERS * 8);
  const seeds = new Float32Array(EMBERS * 8);
  const indices = new Uint16Array(EMBERS * 6);
  for (let ember = 0; ember < EMBERS; ember += 1) {
    // 불티가 한꺼번에 생기지 않게 황금비로 출발 시각을 분산합니다.
    const seed = (ember * 0.618_034) % 1;
    const [min, max] = ember % 10 === 0 ? LONG_LIFE : LIFE;
    const life = min + ((ember * 0.381_966 + 0.5) % 1) * (max - min);
    CORNERS.forEach((corner, at) => {
      corners.set(corner, (ember * 4 + at) * 2);
      seeds.set([seed, life], (ember * 4 + at) * 2);
    });
    const first = ember * 4;
    indices.set([first, first + 1, first + 2, first, first + 2, first + 3], ember * 6);
  }
  const mesh = new Mesh(app.graphicsDevice);
  mesh.setPositions(new Float32Array(EMBERS * 12));
  mesh.setUvs(0, corners);
  mesh.setUvs(1, seeds);
  mesh.setIndices(indices);
  mesh.update(PRIMITIVE_TRIANGLES);
  const material = new ShaderMaterial({
    uniqueName: 'village-embers',
    vertexGLSL: VERTEX,
    fragmentGLSL: FRAGMENT,
    attributes: {
      aPosition: SEMANTIC_POSITION,
      aUv0: SEMANTIC_TEXCOORD0,
      aUv1: SEMANTIC_TEXCOORD1,
    },
  });
  material.blendType = BLEND_ADDITIVE;
  material.depthWrite = false;
  material.cull = CULLFACE_NONE;
  material.setParameter('uScale', scale);
  material.setParameter('uTime', 0);
  material.update();
  const embers = new Entity('embers', app);
  embers.setLocalPosition(0, height, 0);
  embers.setLocalScale(scale, scale, scale);
  embers.addComponent('render', {
    meshInstances: [new MeshInstance(mesh, material)],
    castShadows: false,
    receiveShadows: false,
    aabbCenter: [0, PEAK / 2, 0],
    aabbHalfExtents: [WIDTH, PEAK / 2 + MARGIN, WIDTH],
  });
  parent.addChild(embers);
  embers.once('destroy', () => material.destroy());
  return { material, top: height + (PEAK + MARGIN) * scale };
};
