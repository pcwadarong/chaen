import type { GLTF } from '@gltf-transform/core';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { GraphNode, Mat4 } from 'playcanvas';

import type {
  ClosetMaterial,
  ClosetModel,
  ClosetPart,
} from '@/entities/character/lib/playcanvas/closet-model';

type Kind = 'base' | 'outfit' | 'accessory';
type PackedView = {
  byteOffset?: number;
  byteLength: number;
  count: number;
  byteStride: number;
  mode: string;
  filter?: string;
};

const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const quantized = {
  5120: [Int8Array, 127],
  5121: [Uint8Array, 255],
  5122: [Int16Array, 32767],
  5123: [Uint16Array, 65535],
} as const;

/** 옷장 GLB 안에서 여러 파츠가 공유하는 meshopt 버퍼는 한 번만 풀고, 정점 사이의 정렬 패딩은 건너뜁니다. */
const createReader = (doc: GLTF.IGLTF, bytes: ArrayBuffer, start: number) => {
  const buffers = new Map<number, ArrayBuffer>();
  /** 한 버퍼 뷰에 모은 키 또는 정점을 복원합니다. */
  const view = (id: number) => {
    const cached = buffers.get(id);
    if (cached) return cached;
    const def = doc.bufferViews![id];
    const packed = def.extensions?.EXT_meshopt_compression as PackedView | undefined;
    const offset = start + ((packed ?? def).byteOffset ?? 0);
    const buffer = packed
      ? new ArrayBuffer(def.byteLength)
      : bytes.slice(offset, offset + def.byteLength);
    if (packed) {
      MeshoptDecoder.decodeGltfBuffer(
        new Uint8Array(buffer),
        packed.count,
        packed.byteStride,
        new Uint8Array(bytes, offset, packed.byteLength),
        packed.mode,
        packed.filter,
      );
    }
    buffers.set(id, buffer);
    return buffer;
  };

  /** glTF의 부호 있는 정수는 최솟값과 그 다음 값이 모두 -1에 대응합니다. */
  const floats = (id: number) => {
    const a = doc.accessors![id];
    const buffer = view(a.bufferView!);
    const size = width[a.type];
    const offset = a.byteOffset ?? 0;
    if (a.componentType === 5126) return new Float32Array(buffer, offset, a.count * size);
    const format = quantized[a.componentType as keyof typeof quantized];
    if (!format || !a.normalized) throw new Error('지원하지 않는 옷장 정점 형식입니다.');
    const [Type, max] = format;
    const stride =
      (doc.bufferViews![a.bufferView!].byteStride ?? size * Type.BYTES_PER_ELEMENT) /
      Type.BYTES_PER_ELEMENT;
    const data = new Type(buffer, offset, a.count * stride);
    const result = new Float32Array(a.count * size);
    for (let i = 0; i < a.count; i++)
      for (let j = 0; j < size; j++)
        result[i * size + j] = Math.max(-1, data[i * stride + j] / max);
    return result;
  };
  /** 관절 번호와 삼각형 인덱스는 양자화를 풀지 않고 원래 정수 배열을 유지합니다. */
  const indices = (id: number) => {
    const a = doc.accessors![id];
    if (a.componentType !== 5123 && a.componentType !== 5125)
      throw new Error('옷장 인덱스는 16비트 또는 32비트 정수여야 합니다.');
    const Type = a.componentType === 5125 ? Uint32Array : Uint16Array;
    return new Type(view(a.bufferView!), a.byteOffset ?? 0, a.count);
  };
  /** 옷장의 공통 뼈대는 정점당 네 관절을 한 바이트씩 저장합니다. */
  const joints = (id: number) => {
    const a = doc.accessors![id];
    if (a.componentType !== 5121) throw new Error('옷장 관절은 8비트 정수여야 합니다.');
    return new Uint8Array(view(a.bufferView!), a.byteOffset ?? 0, a.count * 4);
  };
  return { view, floats, indices, joints };
};

/** 몸체에서 공유할 피부는 의상마다 다시 디코딩하지 않습니다. 실패한 파일은 이미 열린 이미지까지 해제합니다. */
const loadImages = async (
  doc: GLTF.IGLTF,
  materials: ClosetMaterial[],
  view: (id: number) => ArrayBuffer,
  kind: Kind,
) => {
  const results = await Promise.allSettled(
    materials.map(async (material, i) => {
      if (kind === 'outfit' && material.name === 'Peach and honey') return;
      const info = doc.materials![i].pbrMetallicRoughness?.baseColorTexture;
      if (!info) return;
      const texture = doc.textures![info.index];
      const webp = texture.extensions?.EXT_texture_webp as { source: number } | undefined;
      const image = doc.images![webp?.source ?? texture.source!];
      material.image = await createImageBitmap(
        new Blob([view(image.bufferView!)], { type: image.mimeType }),
        { colorSpaceConversion: 'none' },
      );
    }),
  );
  const failed = results.find(result => result.status === 'rejected');
  if (failed) {
    for (const material of materials) material.image?.close();
    throw failed.reason;
  }
};

/** 옷장 전용 단일 스킨 GLB를 읽습니다. 원본의 뼈 계층과 모프 이름을 유지한 채 장면에서 쓸 파츠로 나눕니다. */
export const parseClosetGlb = async (bytes: ArrayBuffer, kind: Kind): Promise<ClosetModel> => {
  const header = new DataView(bytes);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2)
    throw new Error('옷장 GLB 형식이 올바르지 않습니다.');
  const length = header.getUint32(12, true);
  const doc: GLTF.IGLTF = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
  await MeshoptDecoder.ready;
  const { view, floats, indices, joints } = createReader(doc, bytes, 20 + length + 8);
  const scene = doc.scenes![doc.scene ?? 0];
  const root = new GraphNode(scene.name);
  const nodes = doc.nodes!.map(({ name, translation, rotation, scale }) => {
    const node = new GraphNode(name?.replace(/\s/g, '_').replace(/[.:[\]/]/g, ''));
    if (translation) node.setLocalPositionFromArray(translation);
    if (rotation) node.setLocalRotationFromArray(rotation);
    if (scale) node.setLocalScaleFromArray(scale);
    return node;
  });
  doc.nodes!.forEach(({ children }, i) =>
    children?.forEach(child => nodes[i].addChild(nodes[child])),
  );
  scene.nodes!.forEach(i => root.addChild(nodes[i]));
  const skeleton = doc.skins![0];
  const matrices = floats(skeleton.inverseBindMatrices!);
  const skin = {
    bones: skeleton.joints.map(id => nodes[id]),
    inverseBind: skeleton.joints.map((_, i) => {
      const matrix = new Mat4();
      matrix.data.set(matrices.subarray(i * 16, i * 16 + 16));
      return matrix;
    }),
  };
  const materials = doc.materials!.map<ClosetMaterial>(m => {
    const pbr = m.pbrMetallicRoughness;
    const [r, g, b] = pbr?.baseColorFactor ?? [1, 1, 1];
    const specular = m.extensions?.KHR_materials_specular as
      | { specularFactor?: number }
      | undefined;
    return {
      name: m.name ?? '',
      color: [r, g, b],
      specular: specular?.specularFactor,
      metalness: pbr?.metallicFactor ?? 1,
      roughness: pbr?.roughnessFactor ?? 1,
      doubleSided: m.doubleSided ?? false,
    };
  });
  const parts: ClosetPart[] = [];
  doc.nodes!.forEach((node, i) => {
    if (node.mesh === undefined) return;
    const mesh = doc.meshes![node.mesh];
    const names = mesh.extras?.targetNames as string[] | undefined;
    for (const primitive of mesh.primitives) {
      const attr = primitive.attributes;
      const weights = floats(attr.WEIGHTS_0);
      for (let n = 0; n < weights.length; n += 4) {
        const total = weights[n] + weights[n + 1] + weights[n + 2] + weights[n + 3];
        if (total === 0) weights[n] = 1;
        else for (let k = 0; k < 4; k++) weights[n + k] /= total;
      }
      const targets = (primitive.targets ?? []).map((target, j) => ({
        name: names?.[j] ?? String(j),
        positions: floats(target.POSITION),
        normals: target.NORMAL === undefined ? undefined : floats(target.NORMAL),
      }));
      parts.push({
        node: nodes[i],
        skin,
        material: materials[primitive.material!],
        positions: floats(attr.POSITION),
        normals: floats(attr.NORMAL),
        uvs: attr.TEXCOORD_0 === undefined ? undefined : floats(attr.TEXCOORD_0),
        colors: attr.COLOR_0 === undefined ? undefined : floats(attr.COLOR_0),
        joints: joints(attr.JOINTS_0),
        blendWeights: weights,
        indices: indices(primitive.indices!),
        targets,
        weights: targets.map((_, j) => node.weights?.[j] ?? mesh.weights?.[j] ?? 0),
      });
    }
  });
  const animations = (doc.animations ?? []).map(({ name, channels, samplers }) => {
    // 의상은 베이스 뼈를 따라가므로 자체 모프만 읽습니다. 키를 생략해도 동작 길이는 유지합니다.
    const duration = Math.max(...samplers.map(({ input }) => doc.accessors![input].max![0]));
    const tracks = channels.flatMap(({ target, sampler }) => {
      if (kind !== 'base' && target.path !== 'weights') return [];
      const node = nodes[target.node!];
      // 점프 높이는 마을에서 충돌과 함께 계산합니다.
      if (name === 'jump' && node.name === 'root' && target.path === 'translation') return [];
      const { input, output } = samplers[sampler];
      return [{ node, path: target.path, times: floats(input), values: floats(output) }];
    });
    return { name: name!, duration, tracks };
  });
  await loadImages(doc, materials, view, kind);
  return { root, parts, animations };
};
