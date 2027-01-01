import { type GraphNode, Mat4, Vec3 } from 'playcanvas';

export type ClosetTrack = {
  node: GraphNode;
  path: 'translation' | 'rotation' | 'scale' | 'weights';
  times: Float32Array;
  values: Float32Array;
};

export type ClosetClip = { name: string; duration: number; tracks: ClosetTrack[] };

export type ClosetMaterial = {
  name: string;
  color: [number, number, number];
  metalness: number;
  roughness: number;
  specular?: number;
  doubleSided: boolean;
  image?: ImageBitmap;
  dye?: HTMLCanvasElement;
  dyeVersion?: number;
};

export type ClosetSkin = { bones: GraphNode[]; inverseBind: Mat4[] };

export type ClosetPart = {
  node: GraphNode;
  hidden?: boolean;
  skin: ClosetSkin;
  material: ClosetMaterial;
  positions: Float32Array;
  normals: Float32Array;
  uvs?: Float32Array;
  colors?: Float32Array;
  joints: Uint8Array;
  blendWeights: Float32Array;
  indices: Uint16Array | Uint32Array;
  targets: { name: string; positions: Float32Array; normals?: Float32Array }[];
  weights: number[];
};

export type ClosetModel = {
  root: GraphNode;
  parts: ClosetPart[];
  animations: ClosetClip[];
};

/** 한 자세에서 노출할 피부와 신발 밑창의 높이를 계산하도록 뼈별 행렬을 한 번만 만듭니다. */
export const createSkinReader = (
  { skin, positions, joints, blendWeights }: ClosetPart,
  bones = skin.bones,
) => {
  const matrices = bones.map((bone, i) =>
    new Mat4().mul2(bone.getWorldTransform(), skin.inverseBind[i]),
  );
  const local = new Vec3();
  const point = new Vec3();
  return (index: number, out: Vec3) => {
    const offset = index * 3;
    local.set(positions[offset], positions[offset + 1], positions[offset + 2]);
    out.set(0, 0, 0);
    for (let j = index * 4; j < index * 4 + 4; j++) {
      if (blendWeights[j])
        out.addScaled(matrices[joints[j]].transformPoint(local, point), blendWeights[j]);
    }
    return out;
  };
};
