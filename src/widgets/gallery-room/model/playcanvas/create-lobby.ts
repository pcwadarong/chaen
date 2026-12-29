import {
  type AppBase,
  BoundingBox,
  type CameraComponent,
  Color,
  CULLFACE_NONE,
  Entity,
  EVENT_PRERENDER,
  Layer,
  type Material,
  Mesh,
  MeshInstance,
  type RenderComponent,
  ShaderMaterial,
  type Texture,
  Vec2,
  Vec3,
} from 'playcanvas';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { createFigure } from '@/entities/walker/model/playcanvas/create-figure';
import { toDoorwayUniform } from '@/entities/walker/model/playcanvas/doorway-fade';
import { bindLeafSway } from '@/entities/walker/model/playcanvas/leaf-sway';
import { createSwing, type RoomProp } from '@/entities/walker/model/playcanvas/room-motion';
import { surfaceParams } from '@/entities/walker/model/playcanvas/surface-response';
import type { Walker } from '@/entities/walker/model/walk';
import type { LobbyDoorAccess, LobbySpec } from '@/widgets/gallery-room/model/lobby';
import { addRoomLights } from '@/widgets/gallery-room/model/playcanvas/add-room-lights';
import { FLAT_SHADER, type FlatPart } from '@/widgets/gallery-room/model/playcanvas/flat-shader';
import {
  createLitSurface,
  type LitPart,
} from '@/widgets/gallery-room/model/playcanvas/lit-surface';
import { createRoomContact } from '@/widgets/gallery-room/model/playcanvas/room-contact';
import { createRoomReflection } from '@/widgets/gallery-room/model/playcanvas/room-reflection';
import type { LinearColor, RoomMood, RoomTime } from '@/widgets/gallery-room/model/room-spec';
import type { Point } from '@/widgets/gallery-room/model/room-view';
import { ROOM_FIGURE_SCALE, ROOM_PACE } from '@/widgets/gallery-room/model/room-walk';

/** 로비는 위아래를 어둠으로 덮지 않고 문간 옆만 자릅니다. 덮는 구간은 보이지 않는 먼 곳에 둡니다. */
const NO_FADE = [100, 101, 100, 101];
const FOCUS_COLOR = '#fff1c9';
/** 캐릭터가 밟는 칠입니다. 발밑에 그늘이 집니다. */
const TRODDEN = ['stone', 'woven'];
/** 2층을 볼 때 카메라에서 샹들리에의 먼 쪽 끝까지보다 조금 먼 거리(m)입니다. */
const CHANDELIER_REACH = 6;

/** 화면에 적는 색을 셰이더가 계산하는 선형 색으로 바꿉니다. */
const toLinear = (hex: string): LinearColor => {
  const { b, g, r } = new Color().fromString(hex).linear();

  return [r, g, b];
};

type CreateLobbyParams = {
  accessOf: (hallId: GalleryHallId) => LobbyDoorAccess;
  app: AppBase;
  backdrop: Texture;
  /** 문마다 이름판에 붙일 글자 그림입니다. */
  labels: readonly Texture[];
  maps: Readonly<Record<keyof LobbySpec['assets']['maps'], Texture>>;
  mood: RoomMood;
  /** 모델 파일에서 꺼낸 로비입니다. */
  source: Entity;
  spec: LobbySpec;
  time: RoomTime;
};

/**
 * 로비를 PlayCanvas 장면에 조립하고 실시간 조명을 답니다. 앱을 지우면 로비도 함께 사라집니다.
 *
 * @returns 카메라, 그림자와 반사를 다시 그리는 함수, Tab으로 고른 것에 테두리를 두르는 함수입니다.
 */
export const createLobby = ({
  accessOf,
  app,
  backdrop,
  labels,
  maps,
  mood,
  source,
  spec,
  time,
}: CreateLobbyParams) => {
  const { graphicsDevice: device, root, scene } = app;
  // 바닥과 윤기 나는 것은 찍고 있는 텍스처를 읽어, 찍는 카메라가 보는 층에 넣지 않습니다.
  const reflected = new Layer({ name: 'lobby-reflected' });
  const unreflected = new Layer({ name: 'lobby-unreflected' });
  scene.layers.pushOpaque(reflected);
  scene.layers.pushOpaque(unreflected);
  scene.layers.pushTransparent(unreflected);
  const background = new Color().fromString(spec.background);
  const reflection = createRoomReflection({
    app,
    background,
    layer: reflected.id,
    origin: spec.reflectionOrigin,
  });

  /** 로비 전체가 나눠 쓰는 값을 셰이더에 넣습니다. */
  const setShared = (name: string, value: number | number[] | Texture) =>
    device.scope.resolve(name).setValue(value);
  const { bounds } = spec;
  const { color: ambientColor, level: ambientLevel } = mood.ambient;
  /** 고르게 받는 빛에 지금 때의 색을 입히고, 등에서 튄 빛을 더합니다. */
  const toAmbient = (base: LinearColor) =>
    base.map(
      (channel, index) =>
        channel * ambientColor[index] * ambientLevel * spec.lighting.ambient +
        spec.lighting.bounce[index] * mood.wall,
    );
  setShared('roomAppear', 1);
  setShared('roomArtLight', 1);
  setShared('roomBackground', [background.r, background.g, background.b]);
  setShared('roomBounds', [bounds.left, bounds.right, bounds.back, bounds.height]);
  setShared('roomCube', reflection.cube);
  setShared('roomContact', createRoomContact(device, spec.walk.solids));
  setShared('roomFade', NO_FADE);
  setShared('roomDoorway', toDoorwayUniform(spec.walk.doorway));
  setShared('roomGround', toAmbient(spec.ground));
  setShared('roomReflectionOrigin', [...spec.reflectionOrigin]);
  setShared('roomShine', spec.shine);
  setShared('roomSky', toAmbient(spec.sky));
  const { castShadows } = addRoomLights({
    app,
    layers: [reflected.id, unreflected.id],
    mood,
    spec,
    time,
  });

  /** 빛을 받지 않고 제 색으로 보이는 재질입니다. */
  const createFlat = (color: LinearColor, map?: Texture, extra: readonly FlatPart[] = []) => {
    const material = new ShaderMaterial(FLAT_SHADER);
    const parts: FlatPart[] = ['FADE', ...(map ? ['MAP' as const] : []), ...extra];
    parts.forEach(part => material.setDefine(part, true));
    material.setParameter('uColor', [...color]);
    if (map) material.setParameter('uMap', map);
    material.update();

    return material;
  };

  /** 조명을 받는 재질입니다. 모델의 점에 칠한 색을 바탕으로 씁니다. */
  const createLit = (
    parts: readonly LitPart[],
    uniforms: Readonly<Record<string, number | number[] | Texture>> = {},
  ) => {
    const material = createLitSurface(device, ['FADE', ...parts]);
    material.diffuseVertexColor = true;
    Object.entries(uniforms).forEach(([name, value]) => material.setParameter(name, value));

    return material;
  };

  const props: RoomProp[] = [];
  /** 이름이 `props__<칠>`인 것의 재질입니다. */
  const createFinished = (name: string, extra: readonly LitPart[] = []) => {
    const finish = spec.finishes[name];
    if (!finish) throw new Error(`로비에 칠 ${name}이(가) 없습니다.`);

    const { kind, detail } = finish;
    const material = createLit(
      [
        ...(detail ? ['DETAIL' as const] : []),
        'SHEEN',
        ...(TRODDEN.includes(name) ? ['FEET' as const] : []),
        ...extra,
      ],
      {
        ...(detail
          ? {
              uDetail: maps.weave,
              uDetailScale: [
                detail.perMeter,
                spec.assets.maps.weave.gain ?? 1,
                detail.strength ?? 1,
              ],
            }
          : {}),
        uSurface: surfaceParams(kind),
      },
    );
    // 잎은 한 겹이라 뒷면도 보입니다.
    if (name === 'leaf') {
      material.cull = CULLFACE_NONE;
      material.twoSidedLighting = true;
      // lobby.v6의 두 화분은 같은 메시입니다. 화분별 밑동을 등록해 누른 쪽만 흔듭니다.
      props.push(
        ...bindLeafSway(material, [
          {
            name: 'leftPlant',
            bounds: new BoundingBox(new Vec3(-2.59, 1, -0.09), new Vec3(0.73, 0.99, 0.73)),
            root: [-2.68, 0.573, -0.12],
            reach: 1.43,
          },
          {
            name: 'rightPlant',
            bounds: new BoundingBox(new Vec3(4.36, 1, -0.16), new Vec3(0.72, 1, 0.81)),
            root: [4.36, 0.608, -0.1],
            reach: 1.52,
          },
        ]),
      );
    }

    return material;
  };

  const createFloor = () => {
    const material = createLit(['FLOOR_TILE', 'FLOOR_SHINE', 'FEET'], {
      uFloor: maps.tile,
      uTileMeters: spec.floor.tileMeters,
    });
    material.diffuseVertexColor = false;
    material.diffuse = new Color().fromString(spec.floor.color);

    return material;
  };

  const createWood = () => {
    const material = createLit(['SHEEN', 'FEET'], {
      uSurface: surfaceParams('wood'),
    });
    material.diffuseMap = maps.grain;
    material.diffuseMapChannel = 'rrr';
    material.diffuseMapTiling = new Vec2(1, 1);

    return material;
  };

  const focusRings = new Map<string, RenderComponent>();

  /** 메시의 이름을 보고 재질, 층, 그림자를 정합니다. */
  const dress = (render: RenderComponent) => {
    const { name } = render.entity;
    const [group, finish] = name.split('__');
    /** 재질을 입히고 그릴 층을 정합니다. */
    const apply = (material: Material, layer: Layer, castsShadow: boolean) => {
      material.update();
      render.meshInstances.forEach(meshInstance => {
        meshInstance.material = material;
      });
      render.castShadows = castsShadow;
      render.receiveShadows = true;
      render.layers = [layer.id];
    };
    /** `앞이름_관`에서 관을 꺼냅니다. */
    const hallOf = (prefix: string) => name.slice(prefix.length) as GalleryHallId;

    if (name.startsWith('focus_')) {
      focusRings.set(name.slice('focus_'.length), render);
      render.enabled = false;
      apply(createFlat(toLinear(FOCUS_COLOR)), unreflected, false);
    } else if (name.startsWith('rope_')) {
      render.enabled = accessOf(hallOf('rope_')) === 'closed';
      apply(createLit([]), reflected, true);
    } else if (name.startsWith('glow_door_')) {
      const access = accessOf(hallOf('glow_door_'));
      render.enabled = access !== 'open';
      apply(
        createFlat(toLinear(access === 'open' ? spec.glows.hall : spec.glows.door[access])),
        reflected,
        false,
      );
    } else if (name.startsWith('glow_hall_')) {
      render.enabled = accessOf(hallOf('glow_hall_')) === 'open';
      apply(createFlat(toLinear(spec.glows.hall)), reflected, false);
    } else if (name === 'chandelier__metal')
      apply(createFinished('metal', ['CUTAWAY']), unreflected, true);
    else if (name === 'glow_chandelier')
      apply(
        createFlat(toLinear(spec.glows.globe), undefined, ['CUTAWAY', 'SHADE']),
        reflected,
        false,
      );
    else if (group === 'door_open' || group === 'door_shut') {
      const [paint, hallId] = finish.split('_');
      render.enabled = (accessOf(hallId as GalleryHallId) === 'open') === (group === 'door_open');
      apply(createFinished(paint), unreflected, true);
    } else if (name.startsWith('glow_'))
      apply(
        createFlat(
          toLinear(name === 'glow_globe' ? spec.glows.globe : spec.glows.shade),
          undefined,
          ['SHADE'],
        ),
        reflected,
        false,
      );
    else if (name === 'room__floor') apply(createFloor(), unreflected, false);
    else if (name === 'room__wall') apply(createLit([]), reflected, true);
    else if (name === 'wood__tex') apply(createWood(), unreflected, true);
    else if (group === 'props') apply(createFinished(finish), unreflected, true);
    else throw new Error(`로비에서 쓰임을 모르는 메시입니다: ${name}`);
  };
  root.addChild(source);
  (source.findComponents('render') as RenderComponent[]).forEach(dress);
  // 압축 모델에서 금속과 전구의 원점이 다릅니다. 두 원점을 천장 고리에 상대적으로 옮깁니다.
  const frame = source.findByName('chandelier__metal');
  const bulbs = source.findByName('glow_chandelier');
  if (frame instanceof Entity && bulbs instanceof Entity && frame.render) {
    const bounds = frame.render.meshInstances[0].aabb.clone();
    const hook = bounds.center.clone();
    hook.y += bounds.halfExtents.y;
    const pivot = new Entity('chandelier-hook', app);
    root.addChild(pivot);
    pivot.setPosition(hook);
    for (const part of [frame, bulbs]) {
      const position = part.getPosition().clone();
      part.reparent(pivot);
      part.setPosition(position);
    }
    props.push({ name: 'chandelier', bounds, ...createSwing(pivot) });
  }

  /** 그림을 붙인 네모난 판을 세웁니다. */
  const addPanel = (
    name: string,
    [x, y, z]: Point,
    {
      height,
      map,
      rotationY = 0,
      width,
    }: { height: number; map: Texture; rotationY?: number; width: number },
  ) => {
    const mesh = new Mesh(device);
    const [right, top] = [width / 2, height / 2];
    mesh.setPositions([-right, -top, 0, right, -top, 0, right, top, 0, -right, top, 0]);
    mesh.setUvs(0, [0, 1, 1, 1, 1, 0, 0, 0]);
    mesh.setIndices([0, 1, 2, 0, 2, 3]);
    mesh.update();
    const entity = new Entity(name, app);
    entity.addComponent('render', {
      castShadows: false,
      layers: [unreflected.id],
      meshInstances: [new MeshInstance(mesh, createFlat([1, 1, 1], map))],
    });
    root.addChild(entity);
    entity.setPosition(x, y, z);
    entity.setEulerAngles(0, (rotationY * 180) / Math.PI, 0);
  };
  spec.backdrop.panels.forEach(({ height, position, rotationY, width }, index) =>
    addPanel(`backdrop_${index}`, position, { height, map: backdrop, rotationY, width }),
  );
  spec.doors.forEach(({ hallId, label }, index) =>
    addPanel(`label_${hallId}`, label, { ...spec.label, map: labels[index] }),
  );

  const camera = new Entity('camera', app);
  camera.addComponent('camera', {
    clearColor: background,
    farClip: spec.camera.far,
    layers: [reflected.id, unreflected.id],
    nearClip: spec.camera.near,
  });
  root.addChild(camera);

  const walkerMaterial = createLit([]);
  // 캐릭터의 점은 화면에 보이는 색으로 칠해 두었습니다. 로비의 모델은 선형 색입니다.
  walkerMaterial.vertexColorGamma = true;
  // 문간에서 바닥은 어두워져도 걷는 사람은 그대로 보입니다.
  walkerMaterial.setDefine('FADE', false);
  walkerMaterial.update();
  const figure = createFigure(app, walkerMaterial, ROOM_PACE.run.speed);
  (figure.root.findComponents('render') as RenderComponent[]).forEach(render => {
    // 그림자는 한 번만 그려 둡니다. 드리우게 하면 처음 선 자리에 그림자가 남습니다.
    render.castShadows = false;
    render.layers = [unreflected.id];
  });
  figure.root.setLocalScale(ROOM_FIGURE_SCALE, ROOM_FIGURE_SCALE, ROOM_FIGURE_SCALE);
  root.addChild(figure.root);
  /** 그늘이 질 발밑입니다. */
  const feet = { x: 0, y: 0, z: 0 };
  /** 이보다 카메라에 가까운 샹들리에를 걷어냅니다. */
  let cut = 0;

  /** 첫 반사 촬영 전에도 발밑과 샹들리에에 필요한 값을 준비합니다. */
  const setEffects = (isCapturing: boolean) => {
    // 바닥에 비칠 로비를 찍을 때는 빛의 양 그대로, 발밑의 그늘 없이 담습니다.
    setShared('roomCut', isCapturing ? 0 : cut);
    setShared('roomFadeAmount', isCapturing ? 0 : 1);
    setShared('roomLinear', isCapturing ? 1 : 0);
    setShared('roomWalker', [feet.x, feet.z, isCapturing ? 0 : 1]);
    setShared('roomWalkerHeight', feet.y);
  };
  setEffects(true);
  scene.on(EVENT_PRERENDER, ({ entity }: CameraComponent) => setEffects(entity !== camera));

  return {
    props,
    camera,
    /** 다음 프레임에 바닥에 비칠 로비를 찍습니다. */
    captureReflection: reflection.capture,
    /** 다음 프레임에 그림자를 다시 드리웁니다. */
    castShadows,
    /** 캐릭터를 선 자리에 놓고 걷는 자세를 맞춥니다. */
    poseWalker: (walker: Walker, delta: number, isCalm: boolean) => {
      figure.pose(walker, delta, isCalm);
      Object.assign(feet, { x: walker.x, y: walker.y, z: walker.z });
    },
    /** 2층에서 화면을 가리지 않게 걷어낸 샹들리에는 누르지 못하게 합니다. */
    isChandelierVisible: () => cut < CHANDELIER_REACH * 0.95,
    /** 카메라가 2층에 가까워질수록 걷어낼 거리를 늘립니다. */
    clearChandelier: (amount: number) => {
      cut = amount * CHANDELIER_REACH;
    },
    /** Tab으로 고른 것에만 테두리를 두릅니다. */
    setFocus: (key: 'booth' | GalleryHallId | null) =>
      focusRings.forEach((render, name) => {
        render.enabled = name === key;
      }),
  };
};
