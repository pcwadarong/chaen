import {
  type AppBase,
  CULLFACE_NONE,
  Entity,
  type GraphicsDevice,
  GraphNode,
  Mat4,
  Mesh,
  MeshInstance,
  Morph,
  MorphInstance,
  MorphTarget,
  SEMANTIC_BLENDINDICES,
  SEMANTIC_BLENDWEIGHT,
  Skin,
  StandardMaterial,
  Texture,
  TYPE_UINT8,
} from 'playcanvas';
import {
  type BufferAttribute,
  DoubleSide,
  type Group,
  type InterleavedBufferAttribute,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  type Skeleton,
  SkinnedMesh,
} from 'three';

export type ClosetMeshOptions = {
  layer?: number;
  castShadows?: boolean;
  /** 장면의 조명 설정을 담은 새 재질을 만듭니다. 사용이 끝나면 캐릭터가 해제합니다. */
  material?: () => StandardMaterial;
};

/** 메시오프트에서 풀린 정규화 정수와 교차 배치된 속성을 같은 실수 단위로 읽습니다. */
const unpack = (attribute: BufferAttribute | InterleavedBufferAttribute) => {
  const { count, itemSize } = attribute;
  const data = new Float32Array(count * itemSize);
  for (let i = 0; i < count; i++)
    for (let j = 0; j < itemSize; j++) data[i * itemSize + j] = attribute.getComponent(i, j);
  return data;
};

/** 스킨과 모프를 장면의 본 화면과 그림자 패스에서 동일하게 평가하도록 GPU 버퍼를 만듭니다. */
const createMesh = (device: GraphicsDevice, source: SkinnedMesh, skin: Skin) => {
  const mesh = new Mesh(device);
  const { attributes, morphAttributes, index, drawRange } = source.geometry;
  mesh.setPositions(unpack(attributes.position));
  mesh.setNormals(unpack(attributes.normal));
  if (attributes.uv) mesh.setUvs(0, unpack(attributes.uv));
  if (attributes.color) mesh.setColors(unpack(attributes.color), attributes.color.itemSize);
  mesh.setVertexStream(
    SEMANTIC_BLENDINDICES,
    unpack(attributes.skinIndex),
    4,
    attributes.position.count,
    TYPE_UINT8,
  );
  mesh.setVertexStream(SEMANTIC_BLENDWEIGHT, unpack(attributes.skinWeight), 4);
  if (index) {
    const { array } = index;
    if (
      !(array instanceof Uint16Array || array instanceof Uint32Array || array instanceof Uint8Array)
    )
      throw new Error('GLB 정점 인덱스는 부호 없는 정수여야 합니다.');
    mesh.setIndices(array.subarray(drawRange.start, drawRange.start + drawRange.count));
  }
  mesh.update();
  mesh.skin = skin;
  if (morphAttributes.position?.length) {
    const targets = morphAttributes.position.map((position, i) => {
      const normal = morphAttributes.normal?.[i];
      return new MorphTarget({
        deltaPositions: unpack(position),
        deltaNormals: normal && unpack(normal),
      });
    });
    mesh.morph = new Morph(targets, device);
  }
  return mesh;
};

/** GLB의 선형 색과 거칠기, 금속도, 양면 설정을 장면의 조명 재질로 옮깁니다. */
const createMaterial = (
  device: GraphicsDevice,
  source: MeshStandardMaterial,
  factory?: () => StandardMaterial,
) => {
  const material = factory?.() ?? new StandardMaterial();
  material.name = source.name;
  const { r, g, b } = source.color;
  material.diffuse.set(r, g, b).gamma();
  material.diffuseVertexColor = source.vertexColors;
  material.useMetalness = true;
  material.metalness = source.metalness;
  material.gloss = source.roughness;
  material.glossInvert = true;
  if (source instanceof MeshPhysicalMaterial) material.specularityFactor = source.specularIntensity;
  if (source.side === DoubleSide) {
    material.cull = CULLFACE_NONE;
    material.twoSidedLighting = true;
  }
  if (source.map) {
    const texture = new Texture(device, { name: source.name, srgb: true });
    texture.setSource(source.map.image as ImageBitmap | HTMLCanvasElement);
    material.diffuseMap = texture;
  }
  material.update();
  return material;
};

/** 모든 착장이 같은 이름과 계층을 쓰므로 베이스의 뼈만 한 번 복사합니다. */
const createBones = (root: Entity, skeleton: Skeleton) => {
  const nodes = new Map<Object3D, GraphNode>();
  /** GLB의 축을 바꾸는 상위 노드까지 보존해 발과 바닥의 위치를 맞춥니다. */
  const copy = (source: Object3D): GraphNode => {
    const existing = nodes.get(source);
    if (existing) return existing;
    const parent = source.parent ? copy(source.parent) : root;
    const bone = new GraphNode(source.name);
    parent.addChild(bone);
    nodes.set(source, bone);
    return bone;
  };
  skeleton.bones.forEach(copy);
  return () => {
    for (const [source, bone] of nodes) {
      const { position, quaternion, scale } = source;
      bone.setLocalPosition(position.x, position.y, position.z);
      bone.setLocalRotation(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
      bone.setLocalScale(scale.x, scale.y, scale.z);
    }
  };
};

/**
 * 캐릭터 엔티티에 현재 착장만 붙입니다. 의상별 양자화 범위가 달라 역바인드 행렬은
 * 같은 GLB 안에서만 공유합니다. 옷을 갈아입을 때 바뀐 메시만 교체하고 걷는 동안은 뼈와 모프만 갱신합니다.
 */
export const createClosetMesh = (app: AppBase, root: Entity, options: ClosetMeshOptions = {}) => {
  const device = app.graphicsDevice;
  const rig = new Entity('FigureRig', app);
  root.addChild(rig);
  const skins = new WeakMap<Skeleton, Skin>();
  const versions = new WeakMap<MeshStandardMaterial, number>();
  const materials = new Map<MeshStandardMaterial, StandardMaterial>();
  const parts = new Map<
    SkinnedMesh,
    { entity: Entity; instance: MeshInstance; positions: number; indices: number }
  >();
  let pose: (() => void) | undefined;

  /** 뼈는 본체에서 읽고 눈 깜빡임과 모자에 맞는 헤어 변형은 각 파츠에서 읽습니다. */
  const sync = () => {
    pose?.();
    for (const [source, { instance }] of parts) {
      const weights = source.morphTargetInfluences;
      if (weights && instance.morphInstance)
        for (let i = 0; i < weights.length; i++) instance.morphInstance.setWeight(i, weights[i]);
    }
  };

  /** 사라진 파츠가 마지막으로 쓰던 재질과 텍스처만 해제합니다. */
  const release = (used: Set<MeshStandardMaterial>) => {
    for (const [source, material] of materials) {
      if (used.has(source)) continue;
      material.diffuseMap?.destroy();
      material.destroy();
      materials.delete(source);
    }
  };

  /** 다리 노출 범위나 허리 맞춤이 바뀌면 같은 옷이어도 버퍼를 새로 올립니다. */
  const wear = (scenes: Group[]) => {
    const visible = new Set<SkinnedMesh>();
    const used = new Set<MeshStandardMaterial>();
    for (const scene of scenes)
      scene.traverseVisible(source => {
        if (!(source instanceof SkinnedMesh) || !(source.material instanceof MeshStandardMaterial))
          return;
        visible.add(source);
        used.add(source.material);
        const { position } = source.geometry.attributes;
        const positions = 'data' in position ? position.data.version : position.version;
        const indices = source.geometry.index?.version ?? 0;
        const part = parts.get(source);
        if (part && part.positions === positions && part.indices === indices) return;
        part?.entity.destroy();
        const { skeleton } = source;
        pose ??= createBones(rig, skeleton);
        let skin = skins.get(skeleton);
        if (!skin) {
          skin = new Skin(
            device,
            skeleton.boneInverses.map(matrix => new Mat4().set(matrix.elements)),
            skeleton.bones.map(bone => bone.name),
          );
          skins.set(skeleton, skin);
        }
        const mesh = createMesh(device, source, skin);
        const material =
          materials.get(source.material) ??
          createMaterial(device, source.material, options.material);
        if (source.material.map && !materials.has(source.material))
          versions.set(source.material, source.material.map.version);
        materials.set(source.material, material);
        const instance = new MeshInstance(mesh, material);
        if (mesh.morph) instance.morphInstance = new MorphInstance(mesh.morph);
        const entity = new Entity(source.name, app);
        entity.addComponent('render', {
          meshInstances: [instance],
          rootBone: rig,
          ...(options.layer === undefined ? {} : { layers: [options.layer] }),
          castShadows: options.castShadows ?? true,
          receiveShadows: true,
        });
        rig.addChild(entity);
        parts.set(source, { entity, instance, positions, indices });
      });
    for (const [source, part] of parts) {
      if (visible.has(source)) continue;
      part.entity.destroy();
      parts.delete(source);
    }
    // 메시를 교체하지 않고 색만 바꿔도 이미 올라간 재질에 반영합니다.
    for (const source of used) {
      const material = materials.get(source)!;
      const { r, g, b } = source.color;
      const { r: oldR, g: oldG, b: oldB } = material.diffuse;
      material.diffuse.set(r, g, b).gamma();
      if (oldR !== material.diffuse.r || oldG !== material.diffuse.g || oldB !== material.diffuse.b)
        material.update();
      if (source.map && source.map.version !== versions.get(source)) {
        material.diffuseMap?.setSource(source.map.image as ImageBitmap | HTMLCanvasElement);
        versions.set(source, source.map.version);
      }
    }
    release(used);
    sync();
  };

  return {
    wear,
    sync,
    dispose: () => {
      if (rig.parent) rig.destroy();
      parts.clear();
      pose = undefined;
      release(new Set());
    },
  };
};
