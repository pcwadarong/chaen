import {
  type AppBase,
  CULLFACE_NONE,
  Entity,
  type GraphicsDevice,
  GraphNode,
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

import type {
  ClosetMaterial,
  ClosetModel,
  ClosetPart,
  ClosetSkin,
} from '@/entities/character/lib/playcanvas/closet-model';

export type ClosetMeshOptions = {
  layer?: number;
  castShadows?: boolean;
  /** 장면의 조명 설정을 담은 새 재질을 만듭니다. 사용이 끝나면 캐릭터가 해제합니다. */
  material?: () => StandardMaterial;
};

/**
 * 디코딩한 스킨·모프 배열을 같은 메시의 본 화면과 그림자 패스에 사용합니다.
 * 허리 맞춤이나 드러나는 다리 길이가 바뀌면 해당 배열만 교체됩니다.
 */
const createMesh = (device: GraphicsDevice, source: ClosetPart, skin: Skin) => {
  const mesh = new Mesh(device);
  const count = source.positions.length / 3;
  mesh.setPositions(source.positions);
  mesh.setNormals(source.normals);
  if (source.uvs) mesh.setUvs(0, source.uvs);
  if (source.colors) mesh.setColors(source.colors, source.colors.length / count);
  mesh.setVertexStream(SEMANTIC_BLENDINDICES, source.joints, 4, count, TYPE_UINT8);
  mesh.setVertexStream(SEMANTIC_BLENDWEIGHT, source.blendWeights, 4);
  mesh.setIndices(source.indices);
  mesh.update();
  mesh.skin = skin;
  if (source.targets.length) {
    const targets = source.targets.map(
      target =>
        new MorphTarget({
          deltaPositions: target.positions,
          deltaNormals: target.normals,
        }),
    );
    mesh.morph = new Morph(targets, device);
  }
  return mesh;
};

/** GLB의 선형 색과 거칠기, 금속도, 양면 설정을 장면의 조명 재질로 옮깁니다. */
const createMaterial = (
  device: GraphicsDevice,
  source: ClosetMaterial,
  vertexColors: boolean,
  factory?: () => StandardMaterial,
) => {
  const material = factory?.() ?? new StandardMaterial();
  material.name = source.name;
  const [r, g, b] = source.color;
  material.diffuse.set(r, g, b).gamma();
  material.diffuseVertexColor = vertexColors;
  material.useMetalness = true;
  material.metalness = source.metalness;
  material.gloss = source.roughness;
  material.glossInvert = true;
  if (source.specular !== undefined) material.specularityFactor = source.specular;
  if (source.doubleSided) {
    material.cull = CULLFACE_NONE;
    material.twoSidedLighting = true;
  }
  if (source.image) {
    const texture = new Texture(device, { name: source.name, srgb: true });
    texture.setSource(source.dye ?? source.image);
    material.diffuseMap = texture;
  }
  material.update();
  return material;
};

/** 모든 착장이 같은 이름과 계층을 쓰므로 베이스의 뼈만 한 번 복사합니다. */
const createBones = (root: Entity, skeleton: ClosetSkin) => {
  const nodes = new Map<GraphNode, GraphNode>();
  /** GLB의 축을 바꾸는 상위 노드까지 보존해 발과 바닥의 위치를 맞춥니다. */
  const copy = (source: GraphNode): GraphNode => {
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
      bone.setLocalPosition(source.getLocalPosition());
      bone.setLocalRotation(source.getLocalRotation());
      bone.setLocalScale(source.getLocalScale());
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
  const skins = new WeakMap<ClosetSkin, Skin>();
  const versions = new WeakMap<ClosetMaterial, number>();
  const materials = new Map<ClosetMaterial, StandardMaterial>();
  const parts = new Map<
    ClosetPart,
    {
      entity: Entity;
      instance: MeshInstance;
      positions: Float32Array;
      indices: ClosetPart['indices'];
    }
  >();
  let pose: (() => void) | undefined;

  /** 뼈는 본체에서 읽고 눈 깜빡임과 모자에 맞는 헤어 변형은 각 파츠에서 읽습니다. */
  const sync = () => {
    pose?.();
    for (const [source, { instance }] of parts) {
      const weights = source.weights;
      if (instance.morphInstance)
        for (let i = 0; i < weights.length; i++) instance.morphInstance.setWeight(i, weights[i]);
    }
  };

  /** 사라진 파츠가 마지막으로 쓰던 재질과 텍스처만 해제합니다. */
  const release = (used: Set<ClosetMaterial>) => {
    for (const [source, material] of materials) {
      if (used.has(source)) continue;
      material.diffuseMap?.destroy();
      material.destroy();
      materials.delete(source);
    }
  };

  /** 다리 노출 범위나 허리 맞춤이 바뀌면 같은 옷이어도 버퍼를 새로 올립니다. */
  const wear = (models: ClosetModel[]) => {
    // 추가 표정만 고르면 공용 파일에서 보이는 메시가 없어도 뼈는 여기서 읽어야 합니다.
    if (models.length) pose ??= createBones(rig, models[0].parts[0].skin);
    const visible = new Set<ClosetPart>();
    const used = new Set<ClosetMaterial>();
    for (const model of models)
      for (const source of model.parts) {
        if (source.hidden) continue;
        visible.add(source);
        used.add(source.material);
        const { positions, indices, skin: skeleton } = source;
        const part = parts.get(source);
        if (part && part.positions === positions && part.indices === indices) continue;
        part?.entity.destroy();
        let skin = skins.get(skeleton);
        if (!skin) {
          skin = new Skin(
            device,
            skeleton.inverseBind,
            skeleton.bones.map(bone => bone.name),
          );
          skins.set(skeleton, skin);
        }
        const mesh = createMesh(device, source, skin);
        const material =
          materials.get(source.material) ??
          createMaterial(device, source.material, !!source.colors, options.material);
        if (!materials.has(source.material))
          versions.set(source.material, source.material.dyeVersion ?? 0);
        materials.set(source.material, material);
        const instance = new MeshInstance(mesh, material);
        if (mesh.morph) instance.morphInstance = new MorphInstance(mesh.morph);
        const entity = new Entity(source.node.name, app);
        entity.addComponent('render', {
          meshInstances: [instance],
          rootBone: rig,
          ...(options.layer === undefined ? {} : { layers: [options.layer] }),
          castShadows: options.castShadows ?? true,
          receiveShadows: true,
        });
        rig.addChild(entity);
        parts.set(source, { entity, instance, positions, indices });
      }
    for (const [source, part] of parts) {
      if (visible.has(source)) continue;
      part.entity.destroy();
      parts.delete(source);
    }
    // 메시를 교체하지 않고 색만 바꿔도 이미 올라간 재질에 반영합니다.
    for (const source of used) {
      const material = materials.get(source)!;
      const [r, g, b] = source.color;
      const { r: oldR, g: oldG, b: oldB } = material.diffuse;
      material.diffuse.set(r, g, b).gamma();
      if (oldR !== material.diffuse.r || oldG !== material.diffuse.g || oldB !== material.diffuse.b)
        material.update();
      if (
        source.image &&
        source.dyeVersion !== undefined &&
        source.dyeVersion !== versions.get(source)
      ) {
        material.diffuseMap?.setSource(source.dye ?? source.image);
        versions.set(source, source.dyeVersion);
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
