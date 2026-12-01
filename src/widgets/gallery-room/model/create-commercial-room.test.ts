/* @vitest-environment node */

import {
  BoxGeometry,
  CubeCamera,
  Group,
  Mesh,
  MeshBasicMaterial,
  Scene,
  ShaderLib,
  Texture,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';

import { COMMERCIAL_SLOTS } from '@/widgets/gallery-room/model/commercial-room-layout';
import {
  COMMERCIAL_TEXTURE_PATHS,
  createCommercialRoom,
} from '@/widgets/gallery-room/model/create-commercial-room';

/** 모델 파일에 들어 있는 메시의 이름과 재질 이름입니다. */
const MESHES = [
  ['room__floor', 'floor'],
  ['room__wall', 'wall'],
  ['part__wall', 'wall'],
  ['frm__cream', 'cream'],
  ['C01__slate', 'slate'],
  ['C05_screen_L', 'screen'],
  ['C07_back', 'glow'],
  ['C12_cap', 'glow'],
  ...COMMERCIAL_SLOTS.map(({ id }) => [`art_${id}`, 'art']),
] as const;

/**
 * 모델 파일 대신 쓸 같은 이름의 메시 묶음을 만듭니다.
 */
const createSource = (meshes: readonly (readonly string[])[] = MESHES) => {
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
 * 방을 조립합니다.
 */
const createRoom = (source = createSource()) =>
  createCommercialRoom(
    source,
    COMMERCIAL_TEXTURE_PATHS.map(() => new Texture()),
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

describe('createCommercialRoom', () => {
  it('설치된 three의 기본 셰이더로 컴파일하면, 모든 재질의 효과가 빠짐없이 들어가야 한다', () => {
    const room = createRoom();
    room.setArtwork(COMMERCIAL_SLOTS[0].id, new Texture());

    MESHES.forEach(([name]) => {
      expect(() => compile(findMaterial(room, name))).not.toThrow();
    });
    expect(compile(findMaterial(room, 'room__floor')).fragmentShader).toContain('textureLod(uCube');
    expect(compile(findMaterial(room, 'room__wall')).fragmentShader).toContain('uLamps');
  });

  it('액자 빛은 켜고 끄는 조명과 무관하므로, 액자 재질은 조명 텍스처를 읽지 않아야 한다', () => {
    expect(compile(findMaterial(createRoom(), 'frm__cream')).fragmentShader).not.toContain(
      'uLamps',
    );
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

  it('카메라가 옆벽을 넘어가면, 액자와 걸린 그림과 빈 그림이 모두 함께 걷혀야 한다', () => {
    const room = createRoom();
    const [first, second] = COMMERCIAL_SLOTS.map(({ id }) => id);
    room.setArtwork(first, new Texture());

    [`art_${first}`, `art_${second}`, 'frm__cream'].forEach(name => {
      expect(compile(findMaterial(room, name)).fragmentShader).toContain('isOnPassedWall');
    });
  });

  it('스탠드와 선반이 있으면, 각각 눌러서 켜고 끌 자리를 하나씩 두어야 한다', () => {
    expect(
      createRoom()
        .switches.map(({ area }) => area.userData.lamp)
        .sort(),
    ).toEqual(['shelf', 'stand']);
  });

  it('모델에 액자가 하나라도 없으면, 조용히 비우지 않고 오류를 내야 한다', () => {
    const source = createSource(MESHES.filter(([name]) => name !== 'art_grid10'));

    expect(() => createRoom(source)).toThrow('grid10');
  });

  it('방을 다시 만들어도, 캐시된 원본 모델의 재질은 바뀌지 않아야 한다', () => {
    const source = createSource();
    createRoom(source);

    expect((source.getObjectByName('room__wall') as Mesh).material).toHaveProperty('name', 'wall');
  });
});
