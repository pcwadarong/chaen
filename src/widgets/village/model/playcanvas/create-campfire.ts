import {
  type AppBase,
  BLEND_PREMULTIPLIED,
  BoundingSphere,
  Color,
  CULLFACE_NONE,
  Entity,
  type GraphicsDevice,
  Mesh,
  MeshInstance,
  SEMANTIC_POSITION,
  SEMANTIC_TEXCOORD0,
  ShaderMaterial,
  Vec3,
} from 'playcanvas';

import { addEmbers } from '@/widgets/village/model/playcanvas/campfire-embers';
import { createFireNoise, fireLevel } from '@/widgets/village/model/playcanvas/campfire-noise';
import { heightAt } from '@/widgets/village/model/village-ground';
import { CAMPFIRE } from '@/widgets/village/model/village-map';
import type { VillageMood } from '@/widgets/village/model/village-mood';

// Snowfight 공원(src/client/park/fire.ts, #294)의 장작 높이 2.05에 맞춘 비율입니다.
// 불티와 점광원은 원본에서도 모델과 별개로 공원 좌표(장작 높이 1.6)를 씁니다.
const PILE = 0.49;
const SCALE = PILE / 2.05;
const WORLD_SCALE = PILE / 1.6;
const HALF_WIDTH = 2.7 * SCALE;
const HEIGHT = 6.4 * SCALE;

const VERTEX = `
attribute vec3 aPosition;
attribute vec2 aUv0;
uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection;
varying vec2 vUv;
varying float seed;
void main(void) {
  vUv = aUv0;
  seed = aPosition.z < 0.0 ? 3.7 : 0.0;
  gl_Position = matrix_viewProjection * matrix_model * vec4(aPosition, 1.0);
}
`;

// Snowfight 공원 모닥불의 두 불길은 밑동에서 함께 휘고 서로 다른 속도로 타오릅니다.
const FRAGMENT = `
#include "gammaPS"
uniform sampler2D uNoise;
uniform float uTime;
uniform float uLevel;
uniform vec3 uCoral;
uniform vec3 uTangerine;
uniform vec3 uCream;
varying vec2 vUv;
varying float seed;
void main(void) {
  float t = uTime + seed;
  float x = vUv.x - 0.5;
  float y = vUv.y;
  float sway = sin(y * 7.0 - t * 3.2) * 0.09 + sin(y * 3.0 - t * 1.7 + seed) * 0.05;
  float across = x + sway * y;
  float coarse = texture2D(uNoise, vec2(across * 0.85 + seed, y * 0.5 - t * 0.5)).r;
  float fine = texture2D(uNoise, vec2(across * 1.9 - seed, y - t)).r;
  float noise = mix(coarse, fine, 0.22) - 0.5;

  // 위로 갈수록 좁아지고 짧은 불길은 중심보다 온도가 낮습니다.
  float tall = 0.70 + 0.06 * sin(t * 4.3);
  float shortTip = 0.56 + 0.09 * sin(t * 5.2 + 1.8);
  float body = length(vec2((across - 0.075 * y) / (0.40 - y * 0.33), (y - 0.12) / tall));
  float side = length(vec2((across + 0.19) / (0.25 - y * 0.20), (y - 0.12) / shortTip));
  float heat = max(1.28 - body * 1.15, 0.85 - side * 0.88) + noise * 0.90;
  float fade = smoothstep(0.0, 0.22, y) * (1.0 - smoothstep(0.90, 1.0, y));
  float alpha = smoothstep(0.10, 0.36, heat) * fade;
  // 중심만 밝게 달아오르고 둘레에는 주황색이 남습니다.
  vec3 colour = mix(uCoral, uTangerine * 1.22, smoothstep(0.25, 0.70, heat));
  colour = mix(colour, uCream * 1.36, smoothstep(0.56, 1.15, heat));
  // 뒷불과 장작이 비치도록 알파를 미리 곱합니다.
  gl_FragColor = vec4(gammaCorrectOutput(colour * uLevel) * alpha * 0.92, alpha * 0.72);
}
`;

/** 뒷불을 먼저 그리도록 두 장을 한 메시 안에 담습니다. 밑동 높이는 같습니다. */
const createFlames = (device: GraphicsDevice) => {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const [size, depth] of [
    [0.8, -0.4],
    [1, 0],
  ]) {
    const half = HALF_WIDTH * size,
      height = HEIGHT * size;
    const z = depth * SCALE;
    positions.push(-half, 0, z, half, 0, z, half, height, z, -half, height, z);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
  }
  const mesh = new Mesh(device);
  mesh.setPositions(positions);
  mesh.setUvs(0, uvs);
  mesh.setIndices([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  mesh.update();
  return mesh;
};

/** 장작 사이에서 타오르는 불꽃, 올라가는 불티, 주변을 비추는 점광원을 같은 시간으로 움직입니다. */
export const createCampfire = (app: AppBase, camera: Entity, mood: VillageMood) => {
  const { x, z } = CAMPFIRE;
  const foot = heightAt(x, z) + 0.35 * SCALE;
  const fire = new Entity('campfire', app);
  fire.setPosition(x, foot, z);
  app.root.addChild(fire);
  const noise = createFireNoise(app.graphicsDevice);
  const flames = new ShaderMaterial({
    uniqueName: 'village-campfire',
    vertexGLSL: VERTEX,
    fragmentGLSL: FRAGMENT,
    attributes: { aPosition: SEMANTIC_POSITION, aUv0: SEMANTIC_TEXCOORD0 },
  });
  flames.blendType = BLEND_PREMULTIPLIED;
  flames.depthWrite = false;
  flames.cull = CULLFACE_NONE;
  flames.setParameter('uNoise', noise);
  for (const [name, hex] of Object.entries({
    uCoral: '#FF5324',
    uTangerine: '#FF803A',
    uCream: '#FFD7A6',
  })) {
    const color = new Color().fromString(hex).linear();
    flames.setParameter(name, [color.r, color.g, color.b]);
  }
  flames.update();
  const cards = new Entity('flames', app);
  fire.addChild(cards);
  cards.addComponent('render', {
    meshInstances: [new MeshInstance(createFlames(app.graphicsDevice), flames)],
    castShadows: false,
    receiveShadows: false,
  });
  fire.once('destroy', () => {
    flames.destroy();
    noise.destroy();
  });

  const embers = addEmbers(app, fire, WORLD_SCALE, 0.6 * SCALE);
  const halfHeight = Math.max(HEIGHT, embers.top) / 2;
  const light = new Entity('firelight', app);
  light.addComponent('light', {
    type: 'omni',
    castShadows: false,
    color: new Color().fromString('#FF7A12'),
    range: 9 * WORLD_SCALE,
  });
  light.setLocalPosition(0, 3 * SCALE, 0);
  fire.addChild(light);
  // 저녁에 얼굴이 붉게 물들지 않도록 불빛의 최대 세기만 낮춥니다.
  const warmth = 3 * Math.min(0.72, 0.25 + 0.75 * mood.lamp);
  let time = 0;
  let inView = true;
  /** 불 자체보다 주변에 닿는 빛이 더 크게 일렁입니다. */
  const burn = () => {
    const level = fireLevel(time);
    flames.setParameter('uTime', time);
    flames.setParameter('uLevel', level);
    embers.material.setParameter('uTime', time);
    light.light!.intensity = warmth * level * level;
  };
  burn();

  return {
    bounds: new BoundingSphere(
      new Vec3(x, foot + halfHeight, z),
      Math.hypot(HALF_WIDTH, halfHeight),
    ),
    /** 카메라를 움직일 때만 불꽃을 돌립니다. 시야 밖에서도 빛은 가까운 물체에 남습니다. */
    setVisible: (visible: boolean) => {
      inView = visible;
      if (!visible) return;
      const eye = camera.getPosition();
      cards.setEulerAngles(0, (Math.atan2(eye.x - x, eye.z - z) * 180) / Math.PI, 0);
    },
    /** 정지 화면에서 카메라를 옮겨도 불꽃과 불티의 시간은 흐르지 않습니다. */
    update: (delta: number, reduced: boolean) => {
      if (!inView || reduced) return;
      time += delta;
      burn();
    },
  };
};
