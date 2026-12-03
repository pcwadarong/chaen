/* @vitest-environment node */

import {
  Box3,
  BoxGeometry,
  CubeCamera,
  Group,
  type InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Scene,
  ShaderLib,
  Texture,
  Vector3,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';

import { createBakedRoom } from '@/widgets/gallery-room/model/create-baked-room';
import {
  listTexturePaths,
  nameTextures,
  type TexturePathTree,
} from '@/widgets/gallery-room/model/named-textures';
import { resolveFrame } from '@/widgets/gallery-room/model/room-layout';
import {
  resolveDecorTexturePaths,
  resolveRoomLighting,
  resolveRoomTexturePaths,
} from '@/widgets/gallery-room/model/room-lighting';
import type { RoomSpec, RoomTime } from '@/widgets/gallery-room/model/room-spec';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';
import { ILLUSTRATION_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/illustration-room-spec';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';

const { slots: COMMERCIAL_SLOTS } = COMMERCIAL_ROOM_SPEC;

/** 모델 파일에 들어 있는 메시의 이름과 재질 이름입니다. */
const MESHES = [
  ['room__floor', 'floor'],
  ['room__wall', 'paint'],
  ['part__wall', 'paint'],
  ['C01__cloth', 'C01'],
  ['rug__cloth', 'rug'],
  ['C07_back', 'glow'],
  ['C12_cap', 'glow'],
  ['props__paint', 'paint'],
  ['props__satin', 'X_paint'],
  ['props__ceramic', 'X_paint'],
  ['props__metal', 'X_paint'],
  ['props__woven', 'X_paint'],
] as const;

/** 자리마다 놓을 조명의 틀입니다. 조립하면 방에서 빠집니다. */
const LIGHT_PARTS = [
  ['light__body', 'light'],
  ['light__glow', 'light'],
  ['light__mount', 'light'],
] as const;

const ADDED = ['frames', 'frame_shadows', 'light_bars_body', 'light_bars_glow'] as const;

const DECOR = [
  ['C05_screen_L', 'screen'],
  ['C13_figure', 'figure'],
  ['decor__paint', 'paint'],
] as const;

/**
 * 모델 파일 대신 쓸 같은 이름의 메시 묶음을 만듭니다.
 */
const createSource = (meshes: readonly (readonly string[])[] = [...MESHES, ...LIGHT_PARTS]) => {
  const group = new Group();
  meshes.forEach(([name, materialName]) => {
    const material = new MeshBasicMaterial();
    material.name = materialName;
    const mesh = new Mesh(new BoxGeometry(), material);
    mesh.name = name;
    group.add(mesh);
  });

  return group;
};

/**
 * 경로마다 빈 텍스처를 하나씩 둔, 같은 이름의 묶음을 만듭니다.
 */
const createTextures = <T extends TexturePathTree>(paths: T) =>
  nameTextures(
    paths,
    listTexturePaths(paths).map(() => new Texture()),
  );

/**
 * 방의 한 때를 조립합니다.
 */
const createSpecRoom = (
  spec: RoomSpec,
  source: Group,
  { aspects = {}, time = 'morning' }: { aspects?: Record<string, number>; time?: RoomTime } = {},
) => {
  const lighting = resolveRoomLighting(spec.lighting, time);

  return createBakedRoom(
    spec,
    source,
    createTextures(resolveRoomTexturePaths(spec.assets, lighting)),
    aspects,
    lighting,
  );
};

/**
 * 커머셜 관을 조립합니다.
 */
const createRoom = (source = createSource(), aspects: Record<string, number> = {}) =>
  createSpecRoom(COMMERCIAL_ROOM_SPEC, source, { aspects });

/**
 * 장식에 쓸 텍스처를 만듭니다.
 */
const createDecorTextures = (spec: RoomSpec) => {
  const paths =
    spec.assets.decor &&
    resolveDecorTexturePaths(spec.assets.decor, resolveRoomLighting(spec.lighting, 'morning'));
  if (!paths) throw new Error('장식이 없는 방입니다.');

  return createTextures(paths);
};

/**
 * 장식을 놓습니다.
 */
const addDecor = (room: ReturnType<typeof createRoom>, light = new Texture()) =>
  room.addDecor(
    createSource(DECOR),
    { ...createDecorTextures(COMMERCIAL_ROOM_SPEC), light },
    new Texture(),
  );

/**
 * 재질이 실제로 컴파일할 셰이더를 만듭니다.
 */
const compile = (material: MeshBasicMaterial) => {
  const shader = {
    fragmentShader: ShaderLib.basic.fragmentShader,
    uniforms: {},
    vertexShader: ShaderLib.basic.vertexShader,
  } as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as WebGLRenderer);

  return shader;
};

/**
 * 조립된 방에서 이름으로 메시의 재질을 찾습니다.
 */
const findMaterial = (room: ReturnType<typeof createRoom>, name: string) =>
  (room.group.getObjectByName(name) as Mesh).material as MeshBasicMaterial;

describe('createBakedRoom', () => {
  it('설치된 three의 기본 셰이더로 컴파일하면, 모든 재질의 효과가 빠짐없이 들어가야 한다', () => {
    const room = createRoom();
    room.setArtwork(COMMERCIAL_SLOTS[0].id, new Texture());

    [...MESHES.map(([name]) => name), ...ADDED, `art_${COMMERCIAL_SLOTS[0].id}`].forEach(name => {
      expect(() => compile(findMaterial(room, name))).not.toThrow();
    });
    expect(compile(findMaterial(room, 'room__floor')).fragmentShader).toContain('textureLod(uCube');
    expect(compile(findMaterial(room, 'room__wall')).fragmentShader).toContain('uLamps');
  });

  it('액자 빛은 켜고 끄는 조명과 무관하므로, 액자 재질은 조명 텍스처를 읽지 않아야 한다', () => {
    expect(compile(findMaterial(createRoom(), 'frames')).fragmentShader).not.toContain('uLamps');
  });

  it('작품을 걸었다 내리면, 그 자리만 흰 액자로 돌아가야 한다', () => {
    const room = createRoom();
    const [first, second] = COMMERCIAL_SLOTS.map(({ id }) => id);
    const blank = findMaterial(room, `art_${first}`);
    const texture = new Texture();

    room.setArtwork(first, texture);
    expect(findMaterial(room, `art_${first}`).map).toBe(texture);
    expect(findMaterial(room, `art_${second}`)).toBe(blank);

    room.setArtwork(first, null);
    expect(findMaterial(room, `art_${first}`)).toBe(blank);
  });

  it('작품을 가까이 보는 중에 바닥 반사를 찍으면, 찍는 동안만 걷어내기를 끄고 되돌려야 한다', () => {
    const room = createRoom();
    const cutValues: number[] = [];
    room.uniforms.cut.value = 2;
    const update = vi.spyOn(CubeCamera.prototype, 'update').mockImplementation(() => {
      cutValues.push(room.uniforms.cut.value);
    });

    room.captureReflection({} as WebGLRenderer, new Scene());

    expect(cutValues).toEqual([0]);
    expect(room.uniforms.cut.value).toBe(2);
    update.mockRestore();
  });

  it('카메라가 옆벽을 넘어가면, 액자와 그림자와 조명과 그림이 모두 함께 걷혀야 한다', () => {
    const room = createRoom();
    const [first, second] = COMMERCIAL_SLOTS.map(({ id }) => id);
    room.setArtwork(first, new Texture());

    [`art_${first}`, `art_${second}`, ...ADDED].forEach(name => {
      expect(compile(findMaterial(room, name)).fragmentShader).toContain('isOnPassedWall');
    });
  });

  it('장식을 놓으면, 점에 담긴 빛을 쓰는 피규어와 나머지 장식이 모두 점점이 나타나야 한다', () => {
    const room = createRoom();
    addDecor(room);
    const figure = compile(findMaterial(room, 'C13_figure'));

    expect(figure.vertexShader).toContain('vFigureLight = color');
    expect(figure.fragmentShader).toContain('uLamps');
    DECOR.forEach(([name]) => {
      expect(compile(findMaterial(room, name)).fragmentShader).toContain('uAppear');
    });
    expect(room.state.hasDecor).toBe(true);
  });

  it('장식이 아직 없어도, 방과 액자와 조명은 모두 갖춰져 있어야 한다', () => {
    const room = createRoom();

    expect(room.state.hasDecor).toBe(false);
    expect(room.switches).toHaveLength(2);
    expect(COMMERCIAL_SLOTS.every(({ id }) => room.getArt(id))).toBe(true);
  });

  it('장식을 놓으면, 가구의 빛도 장식의 그림자가 있는 것으로 바뀌고 치우면 되돌아와야 한다', () => {
    const room = createRoom();
    const bareLight = findMaterial(room, 'props__paint').lightMap;
    const roomLight = findMaterial(room, 'room__wall').lightMap;
    const decorLight = new Texture();

    const removeDecor = addDecor(room, decorLight);
    expect(findMaterial(room, 'props__paint').lightMap).toBe(decorLight);
    expect(findMaterial(room, 'decor__paint').lightMap).toBe(decorLight);
    expect(findMaterial(room, 'room__wall').lightMap).toBe(roomLight);

    removeDecor();
    expect(findMaterial(room, 'props__paint').lightMap).toBe(bareLight);
  });

  it('장식을 치우면, 방에서 빠지고 다음에 놓을 때 다시 처음부터 나타나야 한다', () => {
    const room = createRoom();
    const removeDecor = addDecor(room);
    room.uniforms.appear.value = 1;
    removeDecor();

    expect(room.group.getObjectByName('C13_figure')).toBeUndefined();
    expect(room.uniforms.appear.value).toBe(0);
  });

  it('스탠드와 선반이 있으면, 각각 눌러서 켜고 끌 자리를 하나씩 두어야 한다', () => {
    expect(
      createRoom()
        .switches.map(({ area }) => area.userData.lamp)
        .sort(),
    ).toEqual(['shelf', 'stand']);
  });

  it('모델에 그림 위 조명이 없으면, 조용히 비우지 않고 오류를 내야 한다', () => {
    const source = createSource([...MESHES, ...LIGHT_PARTS.slice(1)]);

    expect(() => createRoom(source)).toThrow('light__body');
  });

  it('작품의 비율을 주면, 그 자리의 종이만 작품의 모양을 따라야 한다', () => {
    const toSize = (room: ReturnType<typeof createRoom>, id: string) =>
      new Box3().setFromObject(room.getArt(id) as Mesh).getSize(new Vector3());
    const [first, second] = COMMERCIAL_SLOTS.map(({ id }) => id);
    const blank = createRoom();
    const room = createRoom(createSource(), { [first]: 2 });

    expect(toSize(room, first).x).toBeGreaterThan(toSize(room, first).y * 1.5);
    expect(toSize(room, second)).toEqual(toSize(blank, second));
  });

  it('조명을 달면, 큰 액자마다 하나씩이고 판대의 작은 액자 8장 위에는 하나만 있어야 한다', () => {
    const bars = createRoom().group.getObjectByName('light_bars_body') as InstancedMesh;

    expect(bars.count).toBe(COMMERCIAL_SLOTS.filter(({ style }) => style.hasLight).length + 1);
  });

  it('판대 위 조명은, 맨 윗줄의 위쪽 선 위 묶음 가운데에 묶음 폭의 0.7배로 달아야 한다', () => {
    const bars = createRoom().group.getObjectByName('light_bars_glow') as InstancedMesh;
    const matrix = new Matrix4();
    bars.getMatrixAt(bars.count - 1, matrix);
    const position = new Vector3();
    const scale = new Vector3();
    matrix.decompose(position, new Quaternion(), scale);
    const plain = new Matrix4();
    bars.getMatrixAt(0, plain);
    const plainScale = new Vector3();
    plain.decompose(new Vector3(), new Quaternion(), plainScale);
    const { gap, maxWidth } = COMMERCIAL_ROOM_SPEC.lightBar;

    // 판대는 x 2.17~3.25(폭 0.28)에 걸려 1.36m를 차지하고, 윗줄의 위쪽 선은 1.72 + 0.14입니다.
    expect(position.x).toBeCloseTo(2.71);
    expect(position.z).toBeCloseTo(-2.33);
    // 맨 앞 조명은 빈 액자(비율 0.8) 위의 것입니다.
    const plainWidth = Math.min(maxWidth, resolveFrame(COMMERCIAL_SLOTS[0]).width * 0.85);
    expect(scale.x / plainScale.x).toBeCloseTo((1.36 * 0.7) / plainWidth);
    expect(position.y).toBeGreaterThan(1.86 + gap - 0.2);
  });

  it('때마다, 아침의 빛을 담은 피규어에 그 때의 색을 곱해야 한다', () => {
    const evening = createSpecRoom(COMMERCIAL_ROOM_SPEC, createSource(), { time: 'evening' });
    evening.addDecor(createSource(DECOR), createDecorTextures(COMMERCIAL_ROOM_SPEC), new Texture());

    expect(evening.uniforms.figureTint.value.toArray()).toEqual([0.351, 0.356, 0.389]);
    expect(compile(findMaterial(evening, 'C13_figure')).fragmentShader).toContain(
      'vFigureLight * uFigureTint',
    );
    expect(createRoom().uniforms.figureTint.value.toArray()).toEqual([1, 1, 1]);
  });

  it('`props__<칠>` 메시면, 칠마다 정한 결과 윤기를 더해야 한다', () => {
    const room = createRoom();
    const { finishes } = COMMERCIAL_ROOM_SPEC;
    const satin = findMaterial(room, 'props__satin');
    const woven = findMaterial(room, 'props__woven');

    expect(satin.envMap).not.toBeNull();
    expect(satin.reflectivity).toBe(finishes.satin.sheen);
    expect(findMaterial(room, 'props__metal').reflectivity).toBe(finishes.metal.sheen);
    expect(compile(satin).fragmentShader).toContain('textureLod( envMap');
    expect(compile(findMaterial(room, 'props__ceramic')).fragmentShader).toContain('uDetail');
    expect(woven.envMap).toBeNull();
    expect(compile(woven).fragmentShader).toContain('* 6.00).r * 1.09');
    expect(findMaterial(room, 'props__paint').envMap).toBeNull();
  });

  it('피규어가 놓이면, 누를 자리가 생기고 치우면 사라져야 한다', () => {
    const room = createRoom();
    expect(room.state.figure).toBeNull();

    const removeDecor = addDecor(room);
    expect(room.state.figure).toBeInstanceOf(Mesh);

    removeDecor();
    expect(room.state.figure).toBeNull();
  });

  it('방을 다시 만들어도, 캐시된 원본 모델의 재질은 바뀌지 않아야 한다', () => {
    const source = createSource();
    createRoom(source);

    expect((source.getObjectByName('room__wall') as Mesh).material).toHaveProperty('name', 'paint');
  });
});

/** Illustration 관 모델의 메시 이름과 재질 이름입니다. */
const ILLUSTRATION_MESHES = [
  ['room__floor', 'floor'],
  ['room__wall', 'X_paint'],
  ['rug__tex', 'X_tex_rug'],
  ['wood__tex', 'X_tex_wood'],
  ['props__paint', 'X_paint'],
  ['lampM_cap', 'X_glow'],
  ['wl_bulb', 'X_glow'],
  ['wl_bulb.001', 'X_glow'],
  ...LIGHT_PARTS,
] as const;

const ILLUSTRATION_DECOR = [
  ['decor__paint', 'X_paint'],
  ['check__dtex', 'X_tex_check'],
  ['leafA__dtex', 'X_tex_leafA'],
] as const;

/**
 * Illustration 관을 조립합니다.
 */
const createIllustration = (time: RoomTime = 'morning') =>
  createSpecRoom(ILLUSTRATION_ROOM_SPEC, createSource(ILLUSTRATION_MESHES), { time });

describe('createBakedRoom: Illustration 관', () => {
  it('설치된 three의 기본 셰이더로 컴파일하면, 그림 재질과 나무 바닥과 창밖 그림이 모두 컴파일되어야 한다', () => {
    const room = createIllustration();
    room.addDecor(
      createSource(ILLUSTRATION_DECOR),
      createDecorTextures(ILLUSTRATION_ROOM_SPEC),
      new Texture(),
    );

    [...ILLUSTRATION_MESHES.slice(0, 7).map(([name]) => name), 'backdrop', 'check__dtex'].forEach(
      name => {
        expect(() => compile(findMaterial(room, name))).not.toThrow();
      },
    );
    expect(compile(findMaterial(room, 'room__floor')).fragmentShader).toContain(
      'texture2D(map, vRoom.xz / 3.40)',
    );
  });

  it('나무 바닥이면, 블렌더처럼 무늬를 회갈색과 반씩 섞고 반사 바닥보다 약하게 되비춰야 한다', () => {
    const room = createIllustration();
    const floor = compile(findMaterial(room, 'room__floor')).fragmentShader;

    expect(floor).toContain('vec3(0.62, 0.56, 0.50), 0.50)');
    expect(floor).toContain('textureLod(uCube');
    expect(room.uniforms.shine.value).toBeCloseTo(
      createRoom().uniforms.shine.value * ILLUSTRATION_ROOM_SPEC.floor.sheen,
    );
  });

  it('그림에 누그러뜨리기를 두면, 그 그림을 입힌 메시만 색을 회색 쪽으로 빼야 한다', () => {
    const room = createIllustration();

    expect(compile(findMaterial(room, 'rug__tex')).fragmentShader).toContain('mapLuma');
    expect(compile(findMaterial(room, 'wood__tex')).fragmentShader).not.toContain('mapLuma');
    expect(compile(findMaterial(createRoom(), 'rug__cloth')).fragmentShader).not.toContain(
      'mapLuma',
    );
  });

  it('`<그림>__tex` 메시면, 그 그림을 점의 색으로 물들이고 가구의 빛을 입혀야 한다', () => {
    const room = createIllustration();
    const rug = findMaterial(room, 'rug__tex');
    const wood = findMaterial(room, 'wood__tex');

    expect(rug.map).not.toBe(wood.map);
    expect(rug.vertexColors).toBe(true);
    expect(rug.lightMap).toBe(findMaterial(room, 'props__paint').lightMap);
  });

  it('장식의 `<그림>__dtex` 메시면, 장식 그림을 입히고 점점이 나타나야 한다', () => {
    const room = createIllustration();
    const textures = createDecorTextures(ILLUSTRATION_ROOM_SPEC);
    room.addDecor(createSource(ILLUSTRATION_DECOR), textures, new Texture());

    expect(findMaterial(room, 'check__dtex').map).toBe(textures.maps.check);
    expect(compile(findMaterial(room, 'leafA__dtex')).fragmentShader).toContain('uAppear');
  });

  it('바닥은 모델의 바닥색에 1.45를 곱하되, 채널마다 1을 넘지 않는 색이어야 한다', () => {
    const source = createSource(ILLUSTRATION_MESHES);
    const original = (source.getObjectByName('room__floor') as Mesh<BoxGeometry, MeshBasicMaterial>)
      .material.color;
    original.setRGB(0.8, 0.2, 0.1);
    const [red, green, blue] = findMaterial(
      createSpecRoom(ILLUSTRATION_ROOM_SPEC, source),
      'room__floor',
    ).color.toArray();

    expect(red).toBe(1);
    expect(green).toBeCloseTo(0.29);
    expect(blue).toBeCloseTo(0.145);
  });

  it('벽등 전구는 늘 켜진 색이고, 버섯 램프만 눌러서 켜고 끌 자리를 두어야 한다', () => {
    const room = createIllustration();

    expect(findMaterial(room, 'wl_bulb.001').color.getHexString()).toBe('ffe9c4');
    expect(room.switches.map(({ lamp }) => lamp)).toEqual(['stand']);
  });

  it('액자 위 조명이 없는 방이면, 모델에 조명 틀이 있어도 달지 않아야 한다', () => {
    const room = createIllustration();

    expect(room.group.getObjectByName('light_bars_body')).toBeUndefined();
    expect(room.group.getObjectByName('light__body')).toBeUndefined();
  });

  it('창밖 그림은 왼쪽 벽 너머에서 방 안을 보고, 방의 끝을 덮는 어둠을 입지 않아야 한다', () => {
    const backdrop = createIllustration().group.getObjectByName('backdrop') as Mesh;
    const facing = new Vector3(0, 0, 1).applyQuaternion(backdrop.quaternion);

    expect(backdrop.position.x).toBeLessThan(ILLUSTRATION_ROOM_SPEC.bounds.left);
    expect(facing.x).toBeCloseTo(1);
    expect(compile(backdrop.material as MeshBasicMaterial).fragmentShader).not.toContain('uFade');
  });

  it('아치 너머 그림에 다가갈 때 뒷벽이 가리므로, 방의 벽도 걷어낼 수 있어야 한다', () => {
    expect(compile(findMaterial(createIllustration(), 'room__wall')).fragmentShader).toContain(
      'uCut',
    );
    expect(compile(findMaterial(createRoom(), 'room__wall')).fragmentShader).not.toContain('uCut');
  });

  it('밤에 조립하면, 켜 둔 램프가 처음부터 밤의 세기여야 한다', () => {
    expect(createIllustration('evening').uniforms.lamps.value.x).toBe(1);
    expect(createIllustration('morning').uniforms.lamps.value.x).toBe(0.8);
    expect(
      createSpecRoom(COMMERCIAL_ROOM_SPEC, createSource(), { time: 'sunset' }).uniforms.lamps.value
        .x,
    ).toBe(0.9);
  });
});

/** 사진관 모델의 메시 이름과 재질 이름입니다. */
const PHOTO_MESHES = [
  ['room__floor', 'floor'],
  ['room__wall', 'X_paint'],
  ['props__paint', 'X_paint'],
  ['wood__tex', 'X_tex_wood'],
  ['C02__cloth', 'X_C02'],
  ['lampP_cap', 'X_glow'],
  ['fb_back', 'X_glow'],
  ['wl_bulb', 'X_glow'],
  ...LIGHT_PARTS,
] as const;

describe('createBakedRoom: 사진관', () => {
  const createPhoto = () => createSpecRoom(PHOTO_ROOM_SPEC, createSource(PHOTO_MESHES));

  it('사진 벽의 칸이면, 3x3으로 구운 빛의 다섯 번째(가운데) 칸 안에서 제 자리의 빛을 읽어야 한다', () => {
    const room = createPhoto();
    const lightUvs = ['wall1', 'wall44'].map(id => {
      const uv = (room.getArt(id) as Mesh).geometry.getAttribute('uv1');

      return Array.from({ length: uv.count }, (_, index) => [uv.getX(index), uv.getY(index)]);
    });

    lightUvs.flat().forEach(([u, v]) => {
      expect(u).toBeGreaterThan(1 / 3);
      expect(u).toBeLessThan(2 / 3);
      expect(v).toBeGreaterThan(1 / 3);
      expect(v).toBeLessThan(2 / 3);
    });
    // 맨 왼쪽 칸과 맨 오른쪽 칸은 판의 서로 다른 곳을 읽습니다.
    expect(Math.max(...lightUvs[0].map(([u]) => u))).toBeLessThan(
      Math.min(...lightUvs[1].map(([u]) => u)),
    );
  });

  it('필름이면, 구운 빛 대신 제 빛을 내고 빛 상자의 조명을 따라야 한다', () => {
    const room = createPhoto();
    const blank = findMaterial(room, 'art_film1');
    room.setArtwork('film1', new Texture());
    const film = findMaterial(room, 'art_film1');

    expect(blank.lightMap).toBeNull();
    expect(film.lightMap).toBeNull();
    expect(film.color.getHexString()).toBe('ffe2bd');
    expect(compile(film).fragmentShader).toContain('uLamps.y');
    expect(findMaterial(room, 'art_wall1').lightMap).not.toBeNull();
  });

  it('필름은 틀 없이 상자에 끼우므로, 틀과 그림자를 그리지 않아야 한다', () => {
    const room = createPhoto();
    const shadows = (room.group.getObjectByName('frame_shadows') as Mesh).geometry;

    // 그림자는 자리마다 삼각형 둘(점 여섯 개)입니다.
    const framed = PHOTO_ROOM_SPEC.slots.filter(
      slot => !('surface' in slot) && !('backlit' in slot.style),
    );
    expect(shadows.getAttribute('position').count).toBe(framed.length * 6);
  });

  it('소품에 입히는 자리면, 장식이 놓일 때 그 메시에 작품을 장식의 빛으로 입히고 내리면 원래 칠로 돌아가야 한다', () => {
    const room = createPhoto();
    const texture = new Texture();
    // 장식보다 작품이 먼저 옵니다.
    room.setArtwork('ledge1', texture);
    expect(room.getArt('ledge1')).toBeUndefined();

    const decorLight = new Texture();
    room.addDecor(
      createSource([
        ['snap__book00', 'X_paint'],
        ['decor__paint', 'X_paint'],
      ]),
      { ...createDecorTextures(PHOTO_ROOM_SPEC), light: decorLight },
      new Texture(),
    );
    const snap = findMaterial(room, 'snap__book00');

    expect(room.getArt('ledge1')).toBe(room.group.getObjectByName('snap__book00'));
    expect(snap.map).toBe(texture);
    expect(snap.lightMap).toBe(decorLight);
    // 모델 파일의 UV는 작품 텍스처와 같이 위가 0이라, 텍스처를 뒤집지 않습니다.
    expect(texture.repeat.y).toBe(1);

    room.setArtwork('ledge1', null);
    expect(findMaterial(room, 'snap__book00').map).toBeNull();
    expect(findMaterial(room, 'snap__book00').vertexColors).toBe(true);
  });

  it('소품에 입히는 자리는, 액자와 그림자를 새로 만들지 않아야 한다', () => {
    const room = createPhoto();

    expect(room.group.getObjectByName('art_ledge1')).toBeUndefined();
  });

  it('빛 상자와 스탠드를 각각 눌러서 켜고 끌 수 있어야 한다', () => {
    expect(
      createPhoto()
        .switches.map(({ lamp }) => lamp)
        .sort(),
    ).toEqual(['shelf', 'stand']);
  });
});
