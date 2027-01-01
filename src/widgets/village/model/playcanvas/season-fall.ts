import {
  type AppBase,
  BLEND_NORMAL,
  Entity,
  Mesh,
  MeshInstance,
  SEMANTIC_POSITION,
  SEMANTIC_TEXCOORD0,
  ShaderMaterial,
} from 'playcanvas';

import type { DayTime } from '@/entities/scene/model/day-time';
import { scatter } from '@/widgets/village/model/village-rocks';
import type { VillageSeason } from '@/widgets/village/model/village-season';

// 카메라 주위 20m 안에서만 반복합니다. 걸을 때 시야 안의 입자는 월드 좌표를 유지하고 가장자리에서만 교체됩니다.
const VERTEX = `
attribute vec3 aPosition;
attribute vec2 aCorner;
uniform mat4 matrix_view;
uniform mat4 matrix_projection;
uniform vec3 view_position;
uniform float uTime;
uniform float uPetal;
varying vec2 vCorner;
varying float vAlpha;
varying float vTone;

void main(void) {
  float seed = aPosition.x;
  float phase = seed * 43.0 + uTime * (1.1 + aPosition.z);
  float sway = sin(phase);
  vec3 pos = aPosition * vec3(20.0, 12.0, 20.0);
  pos.y -= uTime * (0.36 + 0.34 * seed + 0.17 * uPetal);
  pos.x += (0.12 + 0.28 * uPetal) * (uTime + sway);
  pos.z += cos(phase * 0.69) * (0.08 + 0.2 * uPetal);
  vec2 offset = mod(pos.xz - view_position.xz + 10.0, 20.0) - 10.0;
  pos.xz = view_position.xz + offset;
  pos.y = mod(pos.y, 12.0) - 1.5;
  vec4 view = matrix_view * vec4(pos, 1.0);
  vAlpha = smoothstep(0.9, 2.1, -view.z) * (1.0 - smoothstep(7.5, 10.0, length(offset)));
  vTone = aPosition.y;
  vCorner = aCorner;
  float radius = (0.014 + 0.016 * aPosition.z) * (1.0 + uPetal);
  vec2 plane = aCorner * vec2(1.0, mix(1.0, 0.5 + 0.25 * sway, uPetal));
  float angle = phase * 0.78;
  float c = cos(angle), s = sin(angle);
  view.xy += mat2(c, s, -s, c) * plane * radius;
  gl_Position = matrix_projection * view;
}
`;

const FRAGMENT = `
#include "gammaPS"
uniform float uPetal;
uniform float uLight;
varying vec2 vCorner;
varying float vAlpha;
varying float vTone;
void main(void) {
  vec2 p = vCorner;
  p.y *= 1.0 + 0.32 * uPetal * (0.5 - p.x);
  float edge = 1.0 - smoothstep(0.68, 1.0, length(p));
  vec3 pink = mix(vec3(1.0, 0.23, 0.4), vec3(1.0, 0.72, 0.79), vTone);
  vec3 color = mix(vec3(0.94, 0.98, 1.0), pink, uPetal);
  gl_FragColor = vec4(gammaCorrectOutput(color * uLight), edge * vAlpha);
}
`;

/** 모닥불 불티와 같은 방식으로 모든 조각을 한 번에 그립니다. 깊이 검사를 유지해 나무와 지붕 뒤로 가립니다. */
const addFall = (app: AppBase, petal: boolean, time: DayTime) => {
  const count = petal ? 520 : 1060;
  const positions: number[] = [],
    corners: number[] = [],
    indices: number[] = [];
  for (let i = 0; i < count; i++) {
    const seed = [scatter(i, 1), scatter(i, 2), scatter(i, 3)];
    for (let j = 0; j < 4; j++) positions.push(...seed);
    corners.push(-1, -1, 1, -1, 1, 1, -1, 1);
    const a = i * 4;
    indices.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  const mesh = new Mesh(app.graphicsDevice);
  mesh.setPositions(positions);
  mesh.setUvs(0, corners);
  mesh.setIndices(indices);
  mesh.update();
  const material = new ShaderMaterial({
    uniqueName: 'village-season-fall',
    vertexGLSL: VERTEX,
    fragmentGLSL: FRAGMENT,
    attributes: { aPosition: SEMANTIC_POSITION, aCorner: SEMANTIC_TEXCOORD0 },
  });
  material.blendType = BLEND_NORMAL;
  material.depthWrite = false;
  material.setParameter('uPetal', Number(petal));
  material.setParameter('uLight', { morning: 1, dawn: 0.72, sunset: 0.67, evening: 0.46 }[time]);
  material.update();
  const instance = new MeshInstance(mesh, material);
  // 셰이더가 항상 카메라를 따라가므로 원점에 있는 초기 정점으로 시야를 판정하지 않습니다.
  instance.cull = false;
  const node = new Entity('season-fall', app);
  node.addComponent('render', {
    meshInstances: [instance],
    castShadows: false,
    receiveShadows: false,
  });
  app.root.addChild(node);
  node.once('destroy', () => material.destroy());
  return { node, material };
};

/** 동작을 줄이면 공중에 멈춘 입자까지 감춥니다. 처음부터 줄인 경우에는 GPU 자원도 만들지 않습니다. */
export const createSeasonFall = (app: AppBase, season: VillageSeason, time: DayTime) => {
  if (season !== 'spring' && season !== 'winter') return;
  let fall: ReturnType<typeof addFall> | undefined;
  let elapsed = 0;
  /** 가려진 동안에는 시간이 흐르지 않으며, 표시 여부가 바뀌면 멈춘 장면도 한 번 갱신할 수 있게 알립니다. */
  return (delta: number, hidden: boolean) => {
    const wasVisible = fall?.node.enabled ?? false;
    if (hidden) {
      if (wasVisible && fall) fall.node.enabled = false;
      return wasVisible;
    }
    fall ??= addFall(app, season === 'spring', time);
    fall.node.enabled = true;
    elapsed += Math.min(delta, 0.1);
    fall.material.setParameter('uTime', elapsed);
    return !wasVisible;
  };
};
