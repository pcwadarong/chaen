import {
  BoundingBox,
  Color,
  type Entity,
  type Ray,
  SHADERLANGUAGE_GLSL,
  StandardMaterial,
  Vec3,
} from 'playcanvas';

import { lampBrightness, stepLampPhase } from '@/entities/scene/model/lamp-fade';
import type { Point } from '@/entities/walker/model/playcanvas/room-shapes';

export type RoomLamp = {
  /** 광원의 위치입니다. 갓이 감싸는 책상 스탠드는 첫 칸에 놓습니다. */
  at: Point;
  /** 터치할 수 있는 영역의 반폭, 반높이, 반깊이입니다. */
  half: Point;
  center?: Point;
};

/** 전구와 주변 빛이 같은 배열을 읽습니다. 스위치를 눌러도 조명 수와 셰이더는 바뀌지 않습니다. */
export const createRoomLamps = (
  lamps: readonly RoomLamp[],
  invalidate: (levels: Float32Array) => void,
) => {
  const levels = new Float32Array(lamps.length).fill(1);
  const phases = lamps.map(() => 1);
  const switches = lamps.map(() => true);
  let fading = false;
  const boxes = lamps.map(
    ({ at, center, half }) => new BoundingBox(new Vec3(...(center ?? at)), new Vec3(...half)),
  );
  const point = new Vec3();

  /** 다른 등이 뒤에 겹쳐도 눈에 가장 가까운 전구 하나만 고릅니다. */
  const pick = (ray: Ray) => {
    let nearest: number | undefined;
    let distance = Infinity;
    for (const [index, box] of boxes.entries()) {
      if (!box.intersectsRay(ray, point)) continue;
      const depth = point.distance(ray.origin);
      if (depth < distance) {
        distance = depth;
        nearest = index;
      }
    }
    return nearest;
  };
  const subscribers = new Set<() => void>();
  /** 장면 전체를 다시 렌더링하지 않고 키보드 스위치만 새 상태를 읽습니다. */
  const subscribe = (notify: () => void) => {
    subscribers.add(notify);
    return () => {
      subscribers.delete(notify);
    };
  };
  /** 빛이 바뀌는 중에도 스위치의 켜짐 상태는 즉시 알립니다. */
  const isOn = (index: number) => switches[index];
  /** 직접 누른 등 하나만 바꿉니다. 화면의 버튼에는 매 프레임 밝기를 보내지 않습니다. */
  const toggle = (index: number) => {
    switches[index] = !switches[index];
    fading = true;
    subscribers.forEach(notify => notify());
  };
  /** 전구와 주변의 빛이 함께 바뀌도록 진행 중인 조명만 계산하고 한 번 그립니다. */
  const update = (dt: number, reduced: boolean) => {
    if (!fading) return;
    fading = false;
    let changed = false;
    for (let i = 0; i < phases.length; i++) {
      const next = stepLampPhase(phases[i], switches[i], dt, reduced);
      if (next !== Number(switches[i])) fading = true;
      if (next === phases[i]) continue;
      phases[i] = next;
      const level = Math.fround(lampBrightness(next));
      if (levels[i] !== level) {
        levels[i] = level;
        changed = true;
      }
    }
    if (changed) invalidate(levels);
  };
  return {
    levels,
    positions: lamps.flatMap(({ at }) => at),
    pick,
    toggle,
    subscribe,
    isOn,
    update,
  };
};
export type RoomLamps = ReturnType<typeof createRoomLamps>;

/** 같은 묶음에 그리는 별과 게임기는 계속 빛납니다. 전구만 번호를 읽어 꺼진 유리색으로 바꿉니다. */
export const createBulbMaterial = (parent: Entity, lamps: RoomLamps) => {
  const light = new StandardMaterial();
  light.useLighting = false;
  light.diffuse = new Color(0, 0, 0);
  light.emissive = new Color(1, 1, 1);
  light.emissiveVertexColor = true;
  light.vertexColorGamma = true;
  light.shaderChunksVersion = '2.25';
  light.getShaderChunks(SHADERLANGUAGE_GLSL).set(
    'emissivePS',
    /* glsl */ `
    uniform vec3 uLamps[${lamps.levels.length}];
    uniform float uLevels[${lamps.levels.length}];
    void getEmission() {
      int bulb = int(vVertexColor.a * 255. + .5) - 1;
      dEmission = vVertexColor.rgb;
      if (bulb < 0 || uLevels[max(0, bulb)] == 1.) return;
      vec3 delta = vPositionW - uLamps[bulb];
      float shade = smoothstep(-.17, .18, delta.y - .35 * delta.x);
      dEmission = mix(vec3(.095,.070,.052), vec3(.38,.32,.24), shade);
      if (bulb > 0) {
        float glint = 1. - smoothstep(.012, .052, length(delta.xy - vec2(-.052,.072)));
        dEmission += vec3(.19,.17,.12) * glint;
      }
      dEmission = mix(dEmission, vVertexColor.rgb, uLevels[bulb]);
    }
  `,
  );
  light.setParameter('uLamps[0]', lamps.positions);
  light.setParameter('uLevels[0]', lamps.levels);
  light.update();
  parent.once('destroy', () => light.destroy());
  return light;
};
