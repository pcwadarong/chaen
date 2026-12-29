import {
  type AppBase,
  BLEND_NORMAL,
  BoundingBox,
  calculateNormals,
  type CameraComponent,
  Color,
  CULLFACE_NONE,
  Entity,
  EVENT_PRERENDER,
  Layer,
  Mat4,
  type Material,
  Mesh,
  MeshInstance,
  Quat,
  type RenderComponent,
  SEMANTIC_ATTR8,
  ShaderMaterial,
  StandardMaterial,
  Texture,
  Vec2,
  Vec3,
  VertexBuffer,
  VertexFormat,
} from 'playcanvas';

import { createFigure } from '@/entities/walker/model/playcanvas/create-figure';
import { toDoorwayUniform } from '@/entities/walker/model/playcanvas/doorway-fade';
import { bindLeafSway, type LeafTarget } from '@/entities/walker/model/playcanvas/leaf-sway';
import type { RoomProp } from '@/entities/walker/model/playcanvas/room-motion';
import { RESPONSE, surfaceParams } from '@/entities/walker/model/playcanvas/surface-response';
import type { Walker } from '@/entities/walker/model/walk';
import { addRoomLights } from '@/widgets/gallery-room/model/playcanvas/add-room-lights';
import { FLAT_SHADER, type FlatPart } from '@/widgets/gallery-room/model/playcanvas/flat-shader';
import {
  createLitSurface,
  type LitPart,
} from '@/widgets/gallery-room/model/playcanvas/lit-surface';
import { createRoomContact } from '@/widgets/gallery-room/model/playcanvas/room-contact';
import { createRoomReflection } from '@/widgets/gallery-room/model/playcanvas/room-reflection';
import { createRoomTrim } from '@/widgets/gallery-room/model/playcanvas/room-trim';
import type { RoomEffects } from '@/widgets/gallery-room/model/room-controls';
import {
  buildArtData,
  buildFramesData,
  buildFrameShadowData,
  FRAME_SHADOW_SPREAD,
  resolveLightBars,
} from '@/widgets/gallery-room/model/room-frame-data';
import { resolveFrame } from '@/widgets/gallery-room/model/room-layout';
import type { PickTarget } from '@/widgets/gallery-room/model/room-picking';
import type {
  LinearColor,
  RoomFinish,
  RoomLamp,
  RoomMood,
  RoomSlot,
  RoomSpec,
  RoomTime,
} from '@/widgets/gallery-room/model/room-spec';
import type { Point } from '@/widgets/gallery-room/model/room-view';
import { ROOM_FIGURE_SCALE, ROOM_PACE } from '@/widgets/gallery-room/model/room-walk';

export type PlaycanvasRoom = ReturnType<typeof createPlaycanvasRoom>;

type Uniform = number | readonly number[] | Texture;
type MaterialOptions = { color?: LinearColor; uniforms?: Readonly<Record<string, Uniform>> };
type LitOptions = MaterialOptions & {
  /** 바탕색에 곱하는 그림입니다. 명암만 담은 무늬면 `isValue`를 켭니다. */
  map?: { isValue?: boolean; repeat?: number; texture: Texture };
  /** 모델의 점에 칠한 색을 곱합니다. */
  usesVertexColor?: boolean;
};

const BLANK_COLOR = '#f1eee9';
/** 타일은 로비 수준으로 반사를 낮추고 나무 바닥에는 흐린 빛만 남깁니다. */
const TILE_SHINE = 0.24;
const WHITE: LinearColor = [1, 1, 1];
/** 고르게 받는 빛입니다. 위는 하늘, 아래는 바닥에서 튄 따뜻한 빛입니다. */
const AMBIENT_SKY: LinearColor = [0.34, 0.315, 0.3];
const AMBIENT_GROUND: LinearColor = [0.28, 0.215, 0.16];

/** 화면에 적는 색을 셰이더가 계산하는 선형 색으로 바꿉니다. */
const toLinear = (hex: string): LinearColor => {
  const { b, g, r } = new Color().fromString(hex).linear();

  return [r, g, b];
};

/** 두 색을 섞습니다. */
const mixColors = (from: LinearColor, to: LinearColor, ratio: number): LinearColor => [
  from[0] + (to[0] - from[0]) * ratio,
  from[1] + (to[1] - from[1]) * ratio,
  from[2] + (to[2] - from[2]) * ratio,
];

/** 이름이 열쇠로 시작하는 값을 찾습니다. */
const findByPrefix = <T>(record: Readonly<Record<string, T>> | undefined, name: string) =>
  Object.entries(record ?? {}).find(([prefix]) => name.startsWith(prefix))?.[1];

/** 메시 이름이 `<그림>__tex`처럼 끝나면 그 그림의 이름을 꺼냅니다. */
const resolveMapKey = (meshName: string, suffix: string) =>
  meshName.endsWith(suffix) ? meshName.slice(0, -suffix.length) : null;

/** 상자의 두 끝을 숫자로 꺼냅니다. */
const toBox = (box: BoundingBox): { max: Point; min: Point; shape: 'box' } => {
  const max = box.getMax();
  const min = box.getMin();

  return { max: [max.x, max.y, max.z], min: [min.x, min.y, min.z], shape: 'box' };
};

type CreateRoomParams = {
  app: AppBase;
  /** 자리마다 걸 작품의 비율입니다. 없는 자리에는 빈 액자를 겁니다. */
  aspects: Readonly<Record<string, number>>;
  /** 창밖에 세우는 그림입니다. */
  backdrop?: Texture;
  /** 방의 무늬와 색 그림입니다. */
  maps: Readonly<Record<string, Texture>>;
  mood: RoomMood;
  /** 모델 파일에서 꺼낸 방입니다. */
  source: Entity;
  spec: RoomSpec;
  time: RoomTime;
};

/**
 * 방을 PlayCanvas 장면에 조립하고 실시간 조명을 답니다.
 * 앱 하나에 방 하나만 둡니다. 앱을 지우면 방도 함께 사라져, 따로 치우는 함수는 없습니다.
 *
 * @returns 장식과 작품을 놓고 바닥에 비칠 방을 찍는 함수, 움직이는 값, 눌러서 고를 자리입니다.
 */
export const createPlaycanvasRoom = ({
  app,
  aspects,
  backdrop,
  maps,
  mood,
  source,
  spec,
  time,
}: CreateRoomParams) => {
  const { graphicsDevice: device, root, scene } = app;
  const { bounds, camera: cameraSpec, fade, slots } = spec;
  const frames = slots.map(slot => resolveFrame(slot, aspects[slot.id]));
  const slotById = new Map(slots.map(slot => [slot.id, slot]));
  const surfaceSlots = new Map(
    slots.flatMap(slot => (slot.surface ? [[slot.surface, slot] as const] : [])),
  );
  const effects: RoomEffects = {
    appear: 0,
    artLight: 0,
    cut: 0,
    lamps: { shelf: mood.lamp, stand: mood.lamp },
    walker: 0,
  };

  // 바닥에 비칠 것과 비치지 않을 것을 나눕니다. 찍는 카메라는 앞의 것만 그립니다.
  // 바닥과 윤기 나는 가구는 찍고 있는 텍스처를 읽는 재질이라 함께 그릴 수 없습니다.
  const reflected = new Layer({ name: 'room-reflected' });
  const unreflected = new Layer({ name: 'room-unreflected' });
  scene.layers.pushOpaque(reflected);
  scene.layers.pushOpaque(unreflected);
  scene.layers.pushTransparent(reflected);
  scene.layers.pushTransparent(unreflected);

  const background = new Color().fromString(spec.background);
  const reflection = createRoomReflection({
    app,
    background,
    layer: reflected.id,
    origin: spec.reflectionOrigin,
  });

  /** 방 전체가 나눠 쓰는 값을 셰이더에 넣습니다. */
  const setShared = (name: string, value: Uniform) => device.scope.resolve(name).setValue(value);
  const sheen = spec.floor.kind === 'tinted' ? (spec.floor.sheen ?? 0) : TILE_SHINE;
  setShared('roomBackground', [background.r, background.g, background.b]);
  setShared('roomBounds', [bounds.left, bounds.right, bounds.back, bounds.height]);
  setShared('roomCube', reflection.cube);
  setShared('roomContact', createRoomContact(device, spec.walk.solids));
  setShared('roomFade', [...fade.y, ...fade.z]);
  setShared('roomDoorway', toDoorwayUniform(spec.walk.doorway));
  setShared('roomReflectionOrigin', [...spec.reflectionOrigin]);
  setShared('roomShine', sheen);
  const { color: ambientColor, level: ambientLevel } = mood.ambient;
  /** 고르게 받는 빛에 지금 때의 색을 입히고, 등에서 튄 빛을 더합니다. */
  const toAmbient = (base: LinearColor) =>
    base.map(
      (channel, index) =>
        channel * ambientColor[index] * ambientLevel * spec.lighting.ambient +
        spec.lighting.bounce[index] * mood.wall,
    );
  setShared('roomSky', toAmbient(AMBIENT_SKY));
  setShared('roomGround', toAmbient(AMBIENT_GROUND));
  const lights = addRoomLights({
    app,
    layers: [reflected.id, unreflected.id],
    mood,
    spec,
    time,
  });

  /** 재질에 값을 넣습니다. */
  const setUniforms = (material: Material, uniforms: Readonly<Record<string, Uniform>>) =>
    Object.entries(uniforms).forEach(([name, value]) =>
      material.setParameter(name, value instanceof Texture ? value : [value].flat()),
    );

  /** 빛을 받지 않고 제 색으로 보이는 재질을 만듭니다. */
  const createFlatMaterial = (
    parts: readonly FlatPart[],
    { color = WHITE, uniforms = {} }: MaterialOptions = {},
  ) => {
    const material = new ShaderMaterial(FLAT_SHADER);
    parts.forEach(part => material.setDefine(part, true));
    setUniforms(material, { uColor: color, ...uniforms });
    material.update();

    return material;
  };

  /** 방의 조명을 받는 재질을 만듭니다. */
  const createLitMaterial = (
    parts: readonly LitPart[],
    { color = WHITE, map, uniforms = {}, usesVertexColor = false }: LitOptions = {},
  ) => {
    const material = createLitSurface(device, ['FADE', ...parts]);
    material.diffuse = new Color(...color).gamma();
    material.diffuseVertexColor = usesVertexColor;
    if (map) {
      material.diffuseMap = map.texture;
      material.diffuseMapChannel = map.isValue ? 'rrr' : 'rgb';
      if (map.repeat) material.diffuseMapTiling = new Vec2(map.repeat, map.repeat);
    }
    setUniforms(material, uniforms);
    material.update();

    return material;
  };

  /** 그림의 색에 점의 색을 곱한 재질을 만듭니다. */
  const createTexturedMaterial = (
    texture: Texture,
    soften: number | undefined,
    parts: readonly LitPart[],
    mapKey: string,
  ) => {
    const finish = mapKey === 'wood' ? 'wood' : mapKey === 'rug' ? 'cloth' : undefined;
    return createLitMaterial(
      [...(soften ? ['SOFTEN' as const] : []), ...(finish ? ['SHEEN' as const] : []), ...parts],
      {
        map: { texture },
        uniforms: {
          ...(soften ? { uSoften: soften } : {}),
          ...(finish ? { uSurface: surfaceParams(finish) } : {}),
        },
        usesVertexColor: true,
      },
    );
  };

  /** 점의 색에 칠의 결과 윤기를 더한 재질을 만듭니다. */
  const createFinishedMaterial = (
    name: string,
    { kind, detail }: RoomFinish,
    {
      color,
      isOnWall = false,
      appearsLater = false,
      usesVertexColor = true,
    }: {
      color?: LinearColor;
      isOnWall?: boolean;
      appearsLater?: boolean;
      usesVertexColor?: boolean;
    } = {},
  ) => {
    if (detail && !maps[detail.map])
      throw new Error(`칠 ${name}의 무늬 ${detail.map}이(가) 없습니다.`);

    return createLitMaterial(
      [
        'CUTAWAY',
        ...(isOnWall ? ['WALLSIDE' as const] : []),
        ...(appearsLater ? ['APPEAR' as const] : []),
        ...(detail ? ['DETAIL' as const] : []),
        'SHEEN',
      ],
      {
        color,
        uniforms: {
          ...(detail
            ? {
                uDetail: maps[detail.map],
                uDetailScale: [
                  detail.perMeter,
                  spec.assets.maps[detail.map].gain ?? 1,
                  detail.strength ?? 1,
                ],
              }
            : {}),
          uSurface: surfaceParams(kind),
        },
        usesVertexColor,
      },
    );
  };

  /** 모델의 바닥색을 바탕으로 바닥 재질을 만듭니다. */
  const createFloorMaterial = (color: LinearColor) => {
    const { floor } = spec;
    const uniforms = { uFloor: maps[floor.map], uTileMeters: floor.tileMeters };
    if (floor.kind === 'reflective')
      return createLitMaterial(['FEET', 'FLOOR_TILE', 'FLOOR_SHINE'], { color, uniforms });

    const { sheen: floorSheen, tint, wash } = floor;

    return createLitMaterial(
      ['FEET', 'FLOOR_TINT', ...(floorSheen ? ['FLOOR_SHINE' as const] : [])],
      {
        color: tint,
        uniforms: { ...uniforms, uWash: wash ? [...wash.color, wash.amount] : [0, 0, 0, 0] },
      },
    );
  };

  /** 뒤에서 빛을 받는 자리의 재질입니다. 작품이 없으면 빈 빛 상자처럼 그 색으로 빛납니다. */
  const createBacklitMaterial = (
    { color }: NonNullable<RoomSlot['style']['backlit']>,
    map: Texture | null,
  ) =>
    createFlatMaterial(['FADE', 'WALLSIDE', 'CUTAWAY', ...(map ? ['MAP' as const] : [])], {
      color: toLinear(color),
      uniforms: map ? { uMap: map } : {},
    });

  /**
   * 메시를 장면에 놓습니다.
   */
  const addMesh = (
    name: string,
    meshInstance: MeshInstance,
    layer: Layer,
    parent: Entity = root as Entity,
  ) => {
    const entity = new Entity(name, app);
    entity.addComponent('render', {
      castShadows: false,
      layers: [layer.id],
      meshInstances: [meshInstance],
      receiveShadows: true,
    });
    parent.addChild(entity);

    return meshInstance;
  };

  /** 숫자로 만든 모양을 메시로 바꿉니다. */
  const createMesh = (data: {
    /** 빛을 받는 모양이면 면의 방향도 만듭니다. */
    isLit?: boolean;
    normals?: number[];
    positions: number[];
    shadows?: number[];
    uvs?: number[];
  }) => {
    const mesh = new Mesh(device);
    mesh.setPositions(data.positions);
    if (data.uvs) mesh.setUvs(0, data.uvs);
    if (data.normals) mesh.setNormals(data.normals);
    else if (data.isLit)
      mesh.setNormals(
        calculateNormals(
          data.positions,
          data.positions.flatMap((_, index) => (index % 3 ? [] : [index / 3])),
        ),
      );
    if (data.shadows) mesh.setVertexStream(SEMANTIC_ATTR8, data.shadows, 4);
    mesh.update();

    return mesh;
  };

  /** 모델의 메시를 이름, 원래 색, 재질 이름과 함께 모읍니다. */
  const collectMeshes = (model: Entity) =>
    (model.findComponents('render') as RenderComponent[]).flatMap(render =>
      render.meshInstances.map(meshInstance => {
        const { diffuse, name } = meshInstance.material as StandardMaterial;
        // 엔진은 모델의 선형 색을 화면 색으로 바꿔 담아 둡니다.
        const { b, g, r } = new Color().copy(diffuse).linear();

        return {
          color: [r, g, b] as LinearColor,
          materialName: name,
          meshInstance,
          name: render.entity.name,
          render,
        };
      }),
    );

  const pickTargets: PickTarget[] = [];
  const plants: RoomProp[] = [];
  /** 소품을 실제로 불러온 뒤에만 누르는 자리와 밑동을 연결합니다. */
  const registerPlant = (material: Material, leaf: LeafTarget) => {
    const [plant] = bindLeafSway(material, [leaf]);
    plants.push(plant);
    pickTargets.push({ ...toBox(plant.bounds), kind: 'plant', touch: plant.touch });
  };
  const switches: {
    lamp: RoomLamp;
    material: ShaderMaterial;
    off: LinearColor;
    on: LinearColor;
  }[] = [];
  /** 자리마다 놓을 조명의 틀입니다. */
  const lightBarParts = new Map<string, MeshInstance>();

  root.addChild(source);
  collectMeshes(source).forEach(({ color, materialName, meshInstance, name, render }) => {
    const lampConfig = findByPrefix(spec.lamps, name);
    const glowColor = findByPrefix(spec.glows, name);
    const tintHex = findByPrefix(spec.tints, name);
    const tint = tintHex ? toLinear(tintHex) : undefined;
    const mapKey = resolveMapKey(name, '__tex');
    // 단색 소파와 스툴도 정점색 방석과 같은 직물을 씁니다. 러그는 자체 UV를 유지합니다.
    const isSeat = name.endsWith('__cloth') && !name.startsWith('rug');
    const finishName = isSeat ? 'woven' : name.split('__')[1];
    const finish = finishName ? spec.finishes?.[finishName] : undefined;
    const isRoom = name.startsWith('room');
    const isFloor = name.startsWith('room__floor');
    const rugParts = name.startsWith('rug') ? ['FEET' as const] : [];

    // 바닥 아래에는 그림자가 질 곳이 없습니다. 벽은 창으로 드는 볕을 가려야 하는 방에서만 드리웁니다.
    render.castShadows = isRoom ? !isFloor && spec.wallsCastShadow === true : !glowColor;
    render.receiveShadows = true;
    render.layers = [isRoom && !isFloor ? reflected.id : unreflected.id];

    if (name.startsWith('light__')) {
      lightBarParts.set(name.slice('light__'.length), meshInstance);
      render.enabled = false;
      return;
    }

    if (materialName.endsWith('glow') && lampConfig) {
      const off = toLinear(lampConfig.off);
      const on = toLinear(lampConfig.on);
      const material = createFlatMaterial(['FADE', 'SHADE'], { color: on });
      // 등의 빛이 제 갓에 막히지 않게 합니다.
      render.castShadows = false;
      const [width, height, depth] = lampConfig.area;
      meshInstance.material = material;
      switches.push({ lamp: lampConfig.lamp, material, off, on });
      // 손가락으로 누르기 쉽게 실제보다 큰 자리를 둡니다.
      pickTargets.push({
        ...toBox(
          new BoundingBox(
            meshInstance.aabb.center.clone(),
            new Vec3(width / 2, height / 2, depth / 2),
          ),
        ),
        kind: 'lamp',
        lamp: lampConfig.lamp,
      });
    } else if (glowColor)
      meshInstance.material = createFlatMaterial(['FADE', 'WALLSIDE'], {
        color: toLinear(glowColor),
      });
    else if (isFloor) meshInstance.material = createFloorMaterial(color);
    else if (name.startsWith('rug__cloth')) {
      const { gain = 1 } = spec.assets.maps.weave;
      const [r, g, b] = tint ?? color;
      meshInstance.material = createLitMaterial(['CUTAWAY', 'SHEEN', ...rugParts], {
        uniforms: { uSurface: surfaceParams('cloth') },
        color: [r * gain, g * gain, b * gain],
        map: { isValue: true, repeat: 2.5, texture: maps.weave },
      });
    } else if (finish && finishName)
      meshInstance.material = createFinishedMaterial(finishName, finish, {
        color: tint ?? (isSeat ? color : undefined),
        usesVertexColor: !isSeat,
        isOnWall: name.startsWith('sconce'),
      });
    else if (mapKey && maps[mapKey])
      meshInstance.material = createTexturedMaterial(
        maps[mapKey],
        spec.assets.maps[mapKey].soften,
        ['CUTAWAY', ...rugParts],
        mapKey,
      );
    else {
      const isPartition = name.startsWith('part');
      const castsAsWall = isRoom && spec.wallsCastShadow === true;
      const material = createLitMaterial(
        [
          // 방은 앞을 가리지 않아 걷어내지 않습니다. 옆벽 밖에서 볼 때 남는 띠만 지웁니다.
          ...(isRoom ? ['WALLTRIM' as const] : []),
          ...(isRoom && !spec.cutsRoom ? [] : ['CUTAWAY' as const]),
          ...(castsAsWall ? ['ONE_SIDED' as const] : []),
        ],
        { color: tint, usesVertexColor: true },
      );
      // 벽은 안쪽 면만 있어, 밖에서 드는 볕은 뒷면이 막아야 합니다.
      if (castsAsWall) material.cull = CULLFACE_NONE;
      meshInstance.material = material;
      if (isPartition) pickTargets.push({ ...toBox(meshInstance.aabb), kind: 'occluder' });
    }
    if (name === 'plant__paint') {
      // gallery_props.v3에서 밑동을 화분의 배치, 방향과 크기에 맞춰 옮깁니다.
      const transform = render.entity.parent!.getWorldTransform();
      const root = transform.transformPoint(new Vec3(0, 0.367, 0));
      registerPlant(meshInstance.material, {
        name: 'floorPlant',
        bounds: meshInstance.aabb.clone(),
        root: [root.x, root.y, root.z],
        reach: 0.92 * transform.getScale().y,
      });
    }
  });

  // 허리벽과 같은 방식으로 카메라 앞의 옆벽과 아치 통로를 걷어냅니다.
  const trim = createLitMaterial(['WALLTRIM', ...(spec.cutsRoom ? ['CUTAWAY' as const] : [])], {
    usesVertexColor: true,
  });
  trim.vertexColorGamma = true;
  trim.update();
  addMesh('wall_trim', new MeshInstance(createRoomTrim(device, spec), trim), reflected);

  const blankMaterial = createLitMaterial(['WALLSIDE', 'CUTAWAY', 'ART', 'BLANK'], {
    color: toLinear(BLANK_COLOR),
  });
  /** 자리마다 작품이 없을 때의 재질입니다. */
  const blanks = new Map(
    slots.map(({ id, style }) => [
      id,
      style.backlit ? createBacklitMaterial(style.backlit, null) : blankMaterial,
    ]),
  );
  const arts = new Map<string, MeshInstance>();
  const artMaterials = new Map<string, Material>();
  /** 자리마다 받은 작품입니다. 장식보다 먼저 오면 여기 두었다가 입힙니다. */
  const surfaceArt = new Map<string, Texture | null>();
  const surfaces = new Map<string, { mesh: MeshInstance; placeholder: Material }>();

  addMesh(
    'frames',
    new MeshInstance(
      createMesh(buildFramesData(slots, frames)),
      createLitMaterial(['WALLSIDE', 'CUTAWAY'], {
        color: toLinear(spec.frameColor),
      }),
    ),
    reflected,
  );
  const shadowMaterial = createFlatMaterial(['FADE', 'SHADOW', 'WALLSIDE', 'CUTAWAY'], {
    color: [0, 0, 0],
    uniforms: { uShadowSpread: FRAME_SHADOW_SPREAD },
  });
  shadowMaterial.blendType = BLEND_NORMAL;
  shadowMaterial.depthWrite = false;
  shadowMaterial.update();
  addMesh(
    'frame_shadows',
    new MeshInstance(createMesh(buildFrameShadowData(slots, frames)), shadowMaterial),
    reflected,
  );
  slots.forEach((slot, index) => {
    const { id, surface } = slot;
    // 장식에 입히는 자리는 장식이 놓일 때 그 메시를 씁니다.
    if (surface) return;

    const mesh = createMesh({ ...buildArtData(slot, frames[index]), isLit: true });
    arts.set(
      id,
      addMesh(`art_${id}`, new MeshInstance(mesh, blanks.get(id) ?? blankMaterial), reflected),
    );
  });

  /** 조명을 다는 액자마다, 그리고 묶음마다 하나씩 위에 조명을 답니다. 모양은 모델의 `light__*`를 씁니다. */
  const addLightBars = (bar: NonNullable<RoomSpec['lightBar']>) => {
    const lit = resolveLightBars(bar, slots, frames);

    (Object.keys(bar.colors) as (keyof typeof bar.colors)[]).forEach(part => {
      const template = lightBarParts.get(part);
      if (!template?.mesh) throw new Error(`모델에 조명 light__${part}이(가) 없습니다.`);

      const matrices = new Float32Array(lit.length * 16);
      const shape = template.node.getWorldTransform();
      lit.forEach(({ position, rotationY, width }, index) => {
        const place = new Mat4().setTRS(
          new Vec3(...position),
          new Quat().setFromEulerAngles(0, (rotationY * 180) / Math.PI, 0),
          new Vec3(part === 'mount' ? 1 : width / bar.maxWidth, 1, 1),
        );
        matrices.set(place.mul(shape).data, index * 16);
      });
      // 금속에 비치는 것은 바닥에 비치는 것과 같은, 한 번 찍어 둔 방입니다.
      const material = createFlatMaterial(
        ['FADE', 'WALLSIDE', 'CUTAWAY', ...(part === 'glow' ? [] : ['SHEEN' as const])],
        {
          color: toLinear(bar.colors[part]),
          uniforms: part === 'glow' ? {} : { uSheen: RESPONSE.iron.sheen },
        },
      );
      const bars = new MeshInstance(template.mesh, material);
      bars.setInstancing(
        new VertexBuffer(device, VertexFormat.getDefaultInstancingFormat(device), lit.length, {
          data: matrices.buffer,
        }),
      );
      addMesh(`light_bars_${part}`, bars, unreflected);
    });
  };
  if (spec.lightBar) addLightBars(spec.lightBar);

  /** 창밖 그림을 벽 너머에 세웁니다. 빛을 받지 않고, 방의 끝을 덮는 어둠에도 물들지 않습니다. */
  const addBackdrop = (
    map: Texture,
    { height, position, rotationY, width }: NonNullable<RoomSpec['backdrop']>,
  ) => {
    const cos = Math.cos(rotationY);
    const sin = Math.sin(rotationY);
    const corner = (x: number, y: number) => [
      position[0] + cos * x * (width / 2),
      position[1] + y * (height / 2),
      position[2] - sin * x * (width / 2),
    ];
    const [a, b, c, d] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const mesh = createMesh({
      positions: [a, b, c, a, c, d].flat(),
      uvs: [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0],
    });
    const material = createFlatMaterial(['MAP', 'WINDOW_VIEW'], { uniforms: { uMap: map } });
    addMesh('backdrop', new MeshInstance(mesh, material), unreflected);
  };
  if (spec.backdrop && backdrop) addBackdrop(backdrop, spec.backdrop);

  const camera = new Entity('camera', app);
  camera.addComponent('camera', {
    clearColor: background,
    farClip: cameraSpec.far,
    fov: cameraSpec.fov,
    layers: [reflected.id, unreflected.id],
    nearClip: cameraSpec.near,
  });
  root.addChild(camera);

  // 캐릭터의 점은 화면에 보이는 색으로 칠해 두었습니다. 방의 모델은 선형 색입니다.
  const walkerMaterial = createLitMaterial(['PRESENCE'], { usesVertexColor: true });
  walkerMaterial.vertexColorGamma = true;
  // 문간에서 바닥은 어두워져도 걷는 사람은 그대로 보입니다.
  walkerMaterial.setDefine('FADE', false);
  walkerMaterial.update();
  const figure = createFigure(app, walkerMaterial, ROOM_PACE.run.speed);
  (figure.root.findComponents('render') as RenderComponent[]).forEach(render => {
    // 방의 그림자는 한 번만 그려 둡니다. 드리우게 하면 처음 선 자리에 그림자가 남습니다.
    render.castShadows = false;
    render.layers = [unreflected.id];
  });
  figure.root.setLocalScale(ROOM_FIGURE_SCALE, ROOM_FIGURE_SCALE, ROOM_FIGURE_SCALE);
  root.addChild(figure.root);
  /** 그늘이 질 발밑입니다. */
  const feet = { x: 0, z: 0 };

  // 방의 바닥은 평평합니다.
  setShared('roomWalkerHeight', 0);
  /** 움직이는 값을 셰이더에 넣습니다. */
  const setEffects = (isCapturing: boolean) => {
    setShared('roomAppear', effects.appear);
    setShared('roomArtLight', effects.artLight);
    // 작품을 가까이 보는 중에 찍어도, 걷어낸 것까지 모두 비쳐야 합니다.
    setShared('roomCut', isCapturing ? 0 : effects.cut);
    setShared('roomFadeAmount', isCapturing ? 0 : 1);
    setShared('roomLinear', isCapturing ? 1 : 0);
    setShared('roomWalker', [feet.x, feet.z, isCapturing ? 0 : effects.walker]);
  };
  setEffects(true);
  scene.on(EVENT_PRERENDER, ({ entity }: CameraComponent) => setEffects(entity !== camera));

  /** 자리의 재질에 작품을 넣습니다. 처음이면 재질을 만들고, 다음부터는 그림만 바꿉니다. */
  const paintArt = (slotId: string, texture: Texture, create: () => Material) => {
    const existing = artMaterials.get(slotId);
    const material = existing ?? create();
    artMaterials.set(slotId, material);
    if (existing instanceof ShaderMaterial) existing.setParameter('uMap', texture);
    if (existing instanceof StandardMaterial) {
      // 셰이더 값만 바꾸면, 엔진이 재질을 갱신할 때 속성에 남은 이전 그림으로 되돌립니다.
      existing.diffuseMap = texture;
      existing.update();
    }

    return material;
  };

  /** 장식 메시에 받아 둔 작품을 입힙니다. */
  const paintSurface = (slotId: string) => {
    const surface = surfaces.get(slotId);
    if (!surface) return;

    const texture = surfaceArt.get(slotId);
    if (!texture) {
      surface.mesh.material = surface.placeholder;
      return;
    }

    surface.mesh.material = paintArt(slotId, texture, () =>
      createLitMaterial(['APPEAR', 'CUTAWAY'], { map: { texture } }),
    );
  };

  return {
    camera,
    effects,
    /** 켜 둔 조명의 밝기입니다. 켜고 끌 때 이 밝기와 꺼진 사이를 오갑니다. */
    lampLevel: mood.lamp,
    pickTargets,
    plants,

    /**
     * 장식을 방에 놓고 그림자를 다시 드리웁니다.
     *
     * @param decor 모델 파일에서 꺼낸 장식입니다.
     * @param decorMaps 장식의 그림입니다.
     * @param screen 태블릿에 띄울 화면입니다.
     */
    addDecor: (decor: Entity, decorMaps: Readonly<Record<string, Texture>>, screen?: Texture) => {
      const { figure } = spec;
      const decorSpec = spec.assets.decor;

      root.addChild(decor);
      collectMeshes(decor).forEach(({ meshInstance, name, render }) => {
        const mapKey = resolveMapKey(name, '__dtex');
        const surfaceSlot = surfaceSlots.get(name);
        const parts = ['APPEAR', 'CUTAWAY'] as const;

        render.castShadows = true;
        render.receiveShadows = true;
        render.layers = [unreflected.id];

        if (surfaceSlot) {
          const placeholder = createLitMaterial(parts, { usesVertexColor: true });
          surfaces.set(surfaceSlot.id, { mesh: meshInstance, placeholder });
          paintSurface(surfaceSlot.id);
        } else if (screen && decorSpec?.screen && name.startsWith(decorSpec.screen)) {
          // 화면은 태블릿에 붙어 있어 태블릿의 그림자로 충분합니다.
          render.castShadows = false;
          meshInstance.material = createFlatMaterial(['FADE', 'MAP', ...parts], {
            uniforms: { uMap: screen },
          });
        } else if (figure && name === figure.mesh) {
          const [x, y, z] = figure.position;
          meshInstance.material = createLitMaterial([...parts, 'FIGURE_FILL'], {
            map: { texture: decorMaps[figure.map] },
          });
          // 실제 모양은 가늘어 손가락으로 누르기 어려워, 둘레의 상자를 누르게 합니다.
          pickTargets.push({
            kind: 'figure',
            max: [x + figure.width / 2, y + figure.height, z + figure.width / 2],
            min: [x - figure.width / 2, y, z - figure.width / 2],
            shape: 'box',
          });
        } else if (mapKey && decorMaps[mapKey])
          meshInstance.material = createTexturedMaterial(
            decorMaps[mapKey],
            decorSpec?.maps[mapKey]?.soften,
            parts,
            mapKey,
          );
        else {
          const finishName = name.split('__')[1];
          const finish = spec.finishes?.[finishName];
          meshInstance.material = finish
            ? createFinishedMaterial(finishName, finish, { appearsLater: true })
            : createLitMaterial(parts, { usesVertexColor: true });
        }
        if (!meshInstance.material || spec.hall !== 'illustration') return;
        // illustration_decor.v5의 꽃은 줄기와 함께 흔들고 매다는 끈은 고정합니다.
        if (name === 'decor__paint')
          registerPlant(meshInstance.material, {
            name: 'flowerPot',
            bounds: new BoundingBox(new Vec3(-3.286, 0.72, -2.154), new Vec3(0.2, 0.21, 0.2)),
            root: [-3.3, 0.618, -2.15],
            reach: 0.3,
            rimY: 0.653,
          });
        if (name === 'round__paint')
          registerPlant(meshInstance.material, {
            name: 'hangingPlant',
            bounds: new BoundingBox(new Vec3(-3.346, 2.073, -2.432), new Vec3(0.3, 0.21, 0.31)),
            root: [-3.346, 2.09, -2.432],
            reach: 0.35,
          });
      });
      lights.castShadows();
    },

    /** 다음 프레임에 그림자를 다시 드리웁니다. */
    castShadows: lights.castShadows,

    /** 다음 프레임에 바닥에 비칠 방을 찍습니다. 찍고 나면 찍는 카메라는 다시 꺼집니다. */
    captureReflection: reflection.capture,

    /** 장식에 입히는 자리인지 확인합니다. 장식이 놓이기 전에는 고를 수 없습니다. */
    hasSurface: (slotId: string) => surfaces.has(slotId),

    /** 캐릭터를 걷는 사람의 자리와 자세에 맞춥니다. */
    poseWalker: (walker: Walker, delta: number, isCalm: boolean) => {
      figure.pose(walker, delta, isCalm);
      figure.root.enabled = effects.walker > 0.01;
      Object.assign(feet, { x: walker.x, z: walker.z });
    },

    /** 켜고 끄는 등의 빛과 전구의 색을 지금 밝기에 맞춥니다. */
    paintLamps: () => {
      lights.setLamps(effects.lamps);
      switches.forEach(({ lamp, material, off, on }) =>
        material.setParameter('uColor', [...mixColors(off, on, effects.lamps[lamp] / mood.lamp)]),
      );
    },

    /** 액자에 그림을 겁니다. 그림이 없으면 흰 액자로 돌아갑니다. */
    setArtwork: (slotId: string, texture: Texture | null) => {
      const slot = slotById.get(slotId);
      if (slot?.surface) {
        // 장식이 아직 없으면 받아 두었다가 장식이 놓일 때 입힙니다.
        surfaceArt.set(slotId, texture);
        paintSurface(slotId);
        return;
      }

      const mesh = arts.get(slotId);
      if (!mesh) return;

      if (!texture) {
        mesh.material = blanks.get(slotId) ?? blankMaterial;
        return;
      }

      mesh.material = paintArt(slotId, texture, () =>
        slot?.style.backlit
          ? createBacklitMaterial(slot.style.backlit, texture)
          : createLitMaterial(['WALLSIDE', 'CUTAWAY', 'ART'], { map: { texture } }),
      );
    },
  };
};
