import {
  type AppBase,
  Color,
  CULLFACE_NONE,
  Entity,
  Layer,
  type LightComponent,
  LIGHTFALLOFF_INVERSESQUARED,
  Mesh,
  MeshInstance,
  SHADOW_PCF3_32F,
  SHADOWUPDATE_THISFRAME,
  StandardMaterial,
  Vec3,
} from 'playcanvas';

import type { RoomEffects } from '@/widgets/gallery-room/model/room-controls';
import { createPictureLights, resolveLightOutput } from '@/widgets/gallery-room/model/room-lights';
import type {
  RoomLamp,
  RoomLight,
  RoomMood,
  RoomSpec,
  RoomTime,
} from '@/widgets/gallery-room/model/room-spec';

/** 한 장을 조명 넷까지 나눠 씁니다. 더 크게 잡으면 그림자의 가장자리가 또렷해져 그늘처럼 보이지 않습니다. */
const SHADOW_ATLAS_SIZE = 1024;
/** 전시실은 창살 그림자가 가구와 바닥에서 부드럽게 퍼지도록 같은 필터의 표본 간격을 넓힙니다. */
const EXHIBIT_SHADOW_ATLAS_SIZE = 768;
/** 볕을 가리는 창틀을 조명 앞 이만큼에 세웁니다. */
const PANES_DISTANCE = 1.2;
/** 원뿔의 폭에 견준 창살의 굵기입니다. */
const PANE_BAR = 0.012;
/** 엔진의 기본값(255)이면 셰이더가 픽셀마다 도는 횟수의 상한이 커집니다. */
const MAX_LIGHTS_PER_CELL = 24;

/** 엔진은 1보다 작은 세기를 화면 색처럼 어둡게 바꿉니다. 바뀐 뒤에 원하던 세기가 되게 되돌려 넣습니다. */
const toEngineIntensity = (intensity: number) =>
  intensity >= 1 ? intensity : intensity ** (1 / 2.2);

/**
 * 세로 둘, 가로 셋으로 나뉜 창틀입니다. 조명이 보는 네모 안에서 유리만 비우고 나머지를 막습니다.
 * 조명에 창살 그림을 입히는 것보다 픽셀마다 드는 비용이 훨씬 적습니다.
 */
const buildPanes = ([width, height]: NonNullable<RoomLight['panes']>, reach: number) => {
  const positions: number[] = [];
  /** 가운데가 (x, y)인 네모로 막습니다. */
  const block = (x: number, y: number, halfWidth: number, halfHeight: number) => {
    const [left, right] = [(x - halfWidth) * reach, (x + halfWidth) * reach];
    const [bottom, top] = [(y - halfHeight) * reach, (y + halfHeight) * reach];
    [
      [left, bottom],
      [right, bottom],
      [right, top],
      [left, bottom],
      [right, top],
      [left, top],
    ].forEach(([u, v]) => positions.push(u, -PANES_DISTANCE, v));
  };
  const [sideWidth, sideHeight] = [(1 - width) / 2, (1 - height) / 2];
  [-1, 1].forEach(side => {
    block(side * (width + sideWidth), 0, sideWidth, 1);
    block(0, side * (height + sideHeight), 1, sideHeight);
    block(0, (side * height) / 3, width, PANE_BAR);
  });
  block(0, 0, PANE_BAR, height);

  return positions;
};

type AddRoomLightsParams = {
  app: AppBase;
  /** 조명이 비추는 층입니다. 방의 물건이 있는 층을 모두 넣지 않으면 그 층만 어둡습니다. */
  layers: number[];
  mood: RoomMood;
  /** 액자가 없는 곳은 조명만 있으면 됩니다. */
  spec: Partial<Pick<RoomSpec, 'lightBar' | 'slots'>> & Pick<RoomSpec, 'lighting'>;
  time: RoomTime;
};

/**
 * 방의 조명을 모두 답니다. 방이 움직이지 않아 그림자는 처음과 장식이 놓일 때만 그립니다.
 *
 * @returns 그림자를 다시 드리우는 함수와 켜고 끄는 등의 밝기를 바꾸는 함수입니다.
 */
export const addRoomLights = ({ app, layers, mood, spec, time }: AddRoomLightsParams) => {
  const { bounce, lights, pictures } = spec.lighting;
  // 어느 카메라에도 넣지 않아, 그림자만 드리우고 화면에는 보이지 않습니다.
  const blockers = new Layer({ name: 'room-light-blockers' });
  app.scene.layers.pushOpaque(blockers);
  const shadowed: LightComponent[] = [];
  const lamps: { component: LightComponent; intensity: number; kind: RoomLamp }[] = [];

  /** 조명 하나를 답니다. 지금 때에 켜지지 않으면 만들지 않습니다. */
  const addLight = (light: RoomLight) => {
    const output =
      light.time && light.time !== time ? null : resolveLightOutput(light, mood, bounce);
    if (!output) return;

    const { angle = 90, castsShadow = false, hardness = 0, kind, panes, position, target } = light;
    const [r, g, b] = output.color;
    const peak = Math.max(r, g, b);
    const intensity = output.intensity * peak;
    const entity = new Entity(`light_${kind}`, app);
    entity.addComponent('light', {
      castShadows: castsShadow,
      color: new Color(r / peak, g / peak, b / peak).gamma(),
      falloffMode: LIGHTFALLOFF_INVERSESQUARED,
      innerConeAngle: (angle / 2) * hardness,
      intensity: toEngineIntensity(intensity),
      layers: [...layers, blockers.id],
      normalOffsetBias: 0.05,
      outerConeAngle: angle / 2,
      range: light.range,
      shadowBias: 0.2,
      shadowUpdateMode: SHADOWUPDATE_THISFRAME,
      type: target ? 'spot' : 'omni',
    });
    app.root.addChild(entity);
    entity.setPosition(...position);
    if (target) {
      const isVertical = target[0] === position[0] && target[2] === position[2];
      entity.lookAt(new Vec3(...target), isVertical ? Vec3.FORWARD : Vec3.UP);
      // 엔진의 조명은 아래(-Y)를 비춥니다.
      entity.rotateLocal(90, 0, 0);
    }

    const component = entity.light as LightComponent;
    if (panes) {
      const mesh = new Mesh(app.graphicsDevice);
      const material = new StandardMaterial();
      mesh.setPositions(buildPanes(panes, PANES_DISTANCE * Math.tan((angle * Math.PI) / 360)));
      mesh.update();
      material.cull = CULLFACE_NONE;
      material.update();
      entity.addComponent('render', {
        castShadows: true,
        layers: [blockers.id],
        meshInstances: [new MeshInstance(mesh, material)],
      });
    }
    if (castsShadow) shadowed.push(component);
    if (kind === 'shelf' || kind === 'stand') lamps.push({ component, intensity, kind });
  };

  const { lighting } = app.scene;
  lighting.shadowsEnabled = true;
  lighting.cookiesEnabled = false;
  lighting.maxLightsPerCell = MAX_LIGHTS_PER_CELL;
  lighting.shadowAtlasResolution = spec.slots ? EXHIBIT_SHADOW_ATLAS_SIZE : SHADOW_ATLAS_SIZE;
  lighting.shadowType = SHADOW_PCF3_32F;

  lights.forEach(addLight);
  if (pictures)
    createPictureLights(spec.slots ?? [], spec.lightBar?.groups ?? [], pictures).forEach(addLight);

  return {
    /** 다음 프레임에 그림자를 다시 그립니다. */
    castShadows: () =>
      shadowed.forEach(component => {
        component.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
      }),
    /** 켜고 끄는 등의 밝기를 바꿉니다. */
    setLamps: (levels: RoomEffects['lamps']) =>
      lamps.forEach(({ component, intensity, kind }) => {
        component.enabled = levels[kind] > 0;
        component.intensity = toEngineIntensity(intensity * levels[kind]);
      }),
  };
};
