import {
  type AppBase,
  Color,
  CULLFACE_NONE,
  Entity,
  FOG_LINEAR,
  type GraphicsDevice,
  type Material,
  type Mesh,
  MeshInstance,
  type RenderComponent,
  SHADOW_VSM_16F,
  StandardMaterial,
} from 'playcanvas';

import { createDetail, type Detail } from '@/entities/walker/model/playcanvas/create-detail';
import {
  ball,
  buildShapeMesh,
  createShapeBatch,
} from '@/entities/walker/model/playcanvas/shape-batch';
import type { Walker } from '@/entities/walker/model/walk';
import { createBoardBird } from '@/widgets/village/model/playcanvas/board-bird';
import {
  createGroundKinds,
  createGroundMesh,
  createGroundTexture,
} from '@/widgets/village/model/playcanvas/create-ground';
import { createRiver } from '@/widgets/village/model/playcanvas/create-river';
import { createGuideRabbit } from '@/widgets/village/model/playcanvas/guide-rabbit';
import type { VillageExterior } from '@/widgets/village/model/playcanvas/load-village-exterior';
import {
  loadVillageShapes,
  type prepareVillageShapes,
} from '@/widgets/village/model/playcanvas/load-village-shapes';
import type { createVillageRamp } from '@/widgets/village/model/playcanvas/village-ramp';
import { heightAt } from '@/widgets/village/model/village-ground';
import {
  LAMP_HEIGHT,
  VILLAGE_LAMPS,
  type VillagePlaceId,
} from '@/widgets/village/model/village-map';
import type { VillageMood, villageMood } from '@/widgets/village/model/village-mood';
import type { VillageSeason } from '@/widgets/village/model/village-season';

const FAR = 220;
const SKY_RADIUS = 180;
/** 그림자가 닿는 거리(m)입니다. 넓히면 같은 그림이 넓게 퍼져 흐려집니다. */
const SHADOW = { distance: 38, size: 1024 } as const;

/** 점에 칠한 색을 그대로 쓰는 재질입니다. */
const createPaintedMaterial = () => {
  const material = new StandardMaterial();
  material.diffuseVertexColor = true;
  material.vertexColorGamma = true;
  material.update();

  return material;
};

/** 정점마다 담은 하늘과 등불의 색을 햇빛과 무관하게 보여 줍니다. */
const createPlainMaterial = (usesFog: boolean) => {
  const material = new StandardMaterial();
  material.diffuse = new Color(0, 0, 0);
  material.emissive = new Color(1, 1, 1);
  material.emissiveVertexColor = true;
  material.vertexColorGamma = true;
  material.useLighting = false;
  material.useFog = usesFog;
  material.update();

  return material;
};

/**
 * 아틀리에와 사무실 외벽의 정점 알파에 담은 세기로 전구와 주변을 함께 밝힙니다.
 * 같은 원본 재질을 쓰는 연구실과 시계 바늘에는 빛이 번지지 않도록 외벽만 복사본을 공유합니다.
 *
 * @param root 마을 외관을 붙인 루트입니다.
 * @param mood 시간대별 벽등의 색과 밝기입니다.
 */
const lightWorkshopLamps = (root: Entity, mood: VillageMood) => {
  if (!mood.lamp) return;
  const shells = ['studio', 'office-shell', 'office-door'].flatMap(name => {
    const node = root.findByName(name);
    return node instanceof Entity ? (node.render?.meshInstances ?? []) : [];
  });
  const original = shells[0]?.material;
  if (!(original instanceof StandardMaterial)) return;

  const paint = original.clone();
  paint.emissive = new Color().fromString(mood.glow);
  paint.emissiveIntensity = mood.lamp;
  paint.emissiveVertexColor = true;
  paint.emissiveVertexColorChannel = 'aaa';
  paint.update();
  for (const shell of shells) shell.material = paint;
  root.once('destroy', () => paint.destroy());
};

/** 높이에 따라 색이 이어지는 하늘입니다. */
const createSkyMesh = (device: GraphicsDevice, [top, middle, horizon]: VillageMood['sky']) => {
  const shape = ball(SKY_RADIUS, 24);
  const stops = [horizon, middle, top].map(color => new Color().fromString(color));
  const mesh = createShapeBatch();
  mesh.add(shape, { color: horizon });
  const built = mesh.build(device);
  const colors: number[] = [];
  for (let index = 1; index < shape.positions.length; index += 3) {
    // 지평선 가까이에서 빨리, 위로 갈수록 천천히 바뀝니다.
    const height = Math.sqrt(Math.max(0, shape.positions[index] / SKY_RADIUS)) * 2;
    const from = Math.min(1, Math.floor(height));
    const color = new Color().lerp(stops[from], stops[from + 1], height - from);
    colors.push(color.r * 255, color.g * 255, color.b * 255, 255);
  }
  built.setColors32(colors);
  built.update();

  return built;
};

/**
 * 땅, 건물, 하늘, 해, 캐릭터를 장면에 놓습니다. 움직이지 않는 것은 메시 몇 개뿐입니다.
 *
 * @param app 마을을 놓을 앱입니다.
 * @param mood 그릴 때의 하늘과 빛입니다.
 * @param season 땅과 식생에 함께 적용할 계절입니다.
 * @param applyRamp 마을과 캐릭터가 공유하는 그늘과 양지의 색을 입힙니다.
 * @param loadingDetail 겉면의 결을 받는 요청입니다.
 * @param loadingExterior 첫 위치의 외관만 받는 요청입니다. 없는 곳은 기본 도형으로 대신합니다.
 * @param prepared 엔진을 불러오는 동안 시작한 소품 계산입니다.
 * @param signal 소품을 만드는 중 마을을 떠나면 계산을 취소합니다.
 * @returns 카메라, 카메라를 따라다닐 하늘, 캐릭터와 그 발밑의 그늘, 흐르는 강입니다.
 */
export const createVillage = async (
  app: AppBase,
  mood: ReturnType<typeof villageMood>,
  season: VillageSeason,
  applyRamp: ReturnType<typeof createVillageRamp>,
  loadingDetail: Promise<Detail>,
  loadingExterior: Promise<VillageExterior>,
  prepared: ReturnType<typeof prepareVillageShapes> | undefined,
  signal: AbortSignal,
  giveWay: () => Promise<void>,
) => {
  const { graphicsDevice: device, root, scene } = app;
  // 외관과 재질을 받는 동안 워커에서는 소품을 합치고 메인 스레드에서는 바닥을 만듭니다.
  const shapes = loadVillageShapes({ glow: mood.glow, season }, signal, prepared);
  const kinds = createGroundKinds(device, season);
  await giveWay();
  const painting = createGroundTexture(device, season);
  await giveWay();
  const terrain = createGroundMesh(device);
  const [exterior, { solid, light, buildings }, detail] = await Promise.all([
    loadingExterior,
    shapes,
    loadingDetail,
  ]);
  await giveWay();
  const painted = createPaintedMaterial();
  const { applyDetail, applyExteriorPaint } = createDetail(
    device,
    detail,
    mood,
    VILLAGE_LAMPS.map(({ x, z }) => [x, heightAt(x, z) + LAMP_HEIGHT, z]),
  );
  applyDetail(painted);

  /** 메시 하나를 장면에 놓습니다. */
  const addMesh = (name: string, mesh: Mesh, material: Material, castShadows: boolean) => {
    const entity = new Entity(name, app);
    entity.addComponent('render', {
      castShadows,
      meshInstances: [new MeshInstance(mesh, material)],
    });
    root.addChild(entity);

    return entity;
  };

  const ground = createPaintedMaterial();
  applyDetail(ground, { kinds, painting });
  applyRamp(ground, 'surface');
  applyRamp(painted, 'surface');
  // 땅이 드리우는 그림자는 안 보이는데, 그리려면 삼각형 4만 개가 더 듭니다.
  addMesh('ground', terrain, ground, false);

  const glowing = createPlainMaterial(true);
  addMesh('buildings', buildShapeMesh(device, solid), painted, true);
  addMesh('windows', buildShapeMesh(device, light), glowing, false);

  // 실제 건물이 올 때까지 윤곽을 남깁니다. 먼저 받은 건물은 대체 메시를 GPU에 올리지 않습니다.
  const placeholders = new Map<VillagePlaceId, Entity[]>();
  for (const { id, solid: walls, light: windows } of buildings) {
    if (exterior.id === id && exterior.model) continue;
    const nodes = [addMesh(id + '-walls', buildShapeMesh(device, walls), painted, true)];
    if (windows.indices.length)
      nodes.push(addMesh(id + '-lights', buildShapeMesh(device, windows), glowing, false));
    placeholders.set(id, nodes);
  }

  /** 같은 프레임에서 외관을 붙이고 그 자리의 대체 메시만 해제합니다. */
  const attachExterior = (id: VillagePlaceId, model: Entity) => {
    root.addChild(model);
    lightWorkshopLamps(model, mood);
    const paints = new Set<StandardMaterial>();
    for (const render of model.findComponents('render') as RenderComponent[]) {
      for (const { material } of render.meshInstances) {
        if (
          material instanceof StandardMaterial &&
          (material.name === 'paint' || material.name === 'exterior')
        )
          paints.add(material);
      }
    }
    paints.forEach(material => {
      applyExteriorPaint(material);
      applyRamp(material, material.name === 'exterior' ? 'surface' : 'paint');
    });
    placeholders.get(id)?.forEach(node => node.destroy());
    placeholders.delete(id);
  };

  await giveWay();
  const river = createRiver(app, mood);
  root.addChild(river.water);

  const skyMaterial = createPlainMaterial(false);
  skyMaterial.cull = CULLFACE_NONE;
  skyMaterial.depthWrite = false;
  skyMaterial.update();
  const sky = addMesh('sky', createSkyMesh(device, mood.sky), skyMaterial, false);

  scene.ambientLight = new Color().fromString(mood.ambient);
  const sun = new Entity('sun', app);
  sun.addComponent('light', {
    castShadows: true,
    color: new Color().fromString(mood.sun.color),
    intensity: mood.sun.intensity,
    normalOffsetBias: 0.2,
    shadowBias: 0.2,
    shadowDistance: SHADOW.distance,
    shadowResolution: SHADOW.size,
    // 기본값인 PCF는 iOS 시뮬레이터(26.5)에서 가까운 땅이 통째로 그늘집니다. 갤러리의 스포트 조명은 괜찮습니다.
    shadowType: SHADOW_VSM_16F,
    type: 'directional',
    // 기본값이면 발밑과 기둥 밑에 점이 생깁니다.
    vsmBias: 0.06,
    vsmBlurSize: 9,
  });
  // 빛은 기본으로 아래(-y)를 비춥니다. 해가 있는 쪽으로 기울인 뒤 방향을 돌립니다.
  sun.setEulerAngles(0, mood.sun.heading, 0);
  sun.rotateLocal(90 - mood.sun.elevation, 0, 0);
  root.addChild(sun);

  const camera = new Entity('camera', app);
  const horizon = new Color().fromString(mood.sky[2]);
  camera.addComponent('camera', { clearColor: horizon, farClip: FAR, nearClip: 0.15 });
  if (camera.camera) {
    const { fog } = scene;
    fog.type = FOG_LINEAR;
    fog.color.fromString(mood.fog.color);
    fog.start = mood.fog.start;
    fog.end = mood.fog.end;
  }
  root.addChild(camera);

  return {
    attachExterior,
    camera,
    exterior,
    /** 대체 게시판은 지붕 모양이 달라 실제 지붕 위에만 새를 올립니다. */
    makeBird: () => createBoardBird(app, painted),
    /** 첫 입구를 그릴 때만 토끼의 메시를 올립니다. */
    makeRabbit: (model: Entity) => createGuideRabbit(app, model, painted, ground),
    river,
    /** 발밑의 그늘에 첫 착장이 도착하기 전까지만 위치를 알려 주는 테두리를 두릅니다. */
    shadeFeet: (walker?: Walker, pending = false) =>
      ground.setParameter(
        'uWalker',
        walker ? [walker.x, walker.y, walker.z, Number(pending)] : [0, -100, 0, 0],
      ),
    sky,
    sun,
  };
};
