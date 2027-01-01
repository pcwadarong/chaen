import { MeshoptDecoder } from 'meshoptimizer/decoder';
import * as THREE from 'three';
import { type GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import type { BenchPose } from '@/entities/character/lib/avatar-motion';
import { createClosetColors } from '@/entities/character/lib/closet-colors';
import { fitGait, type GaitPace } from '@/entities/character/lib/closet-gait';
import { createLegFit } from '@/entities/character/lib/closet-legs';
import { createClosetMixer } from '@/entities/character/lib/closet-mixer';
import { createWaistFit } from '@/entities/character/lib/closet-waist';
import {
  closetModel,
  closetModels,
  defaultLook,
  isOnePiece,
  type Look,
  parts,
  wornBottom,
} from '@/entities/character/model/closet';
import { readPackedModel } from '@/shared/lib/assets/model-transfer';

const eyes = [
  'A_Round',
  'B_Lift',
  'C_Soft',
  'D_Dreamy',
  'E_Doe',
  'F1_Fox',
  'F2_Sleek',
  'H_Crescent',
  'J_Rest',
  'J2_FoxRest',
  'J3_Straight',
  'K_Squeeze',
];
const brows = ['A_Round', 'B_Lift', 'C_Soft', 'Straight', 'Bold', 'Angled', 'Short', 'Fine'];
const mouths = ['smile', 'Quiet', 'Grin', 'Laugh', 'Cat', 'Oh', 'Pout', 'Frown'];

/** 얼굴 표정을 고르고 선택한 머리와 장식이 서로 맞물리도록 변형합니다. */
const dress = (root: THREE.Group, look: Look) => {
  const selected = new Set([
    'Eyes_' + eyes[parts.eyes.indexOf(look.eyes)],
    'Brows_' + brows[parts.brows.indexOf(look.brows)],
    'Mouth_' + mouths[parts.mouth.indexOf(look.mouth)],
  ]);
  root.traverse(node => {
    const name: string = node.userData.name ?? node.name;
    if (/^(Eyes_|Brows_|Mouth_)/.test(name)) {
      node.visible = selected.has(name);
    }
    if (!(node instanceof THREE.Mesh) || !node.morphTargetInfluences) return;
    const weights = node.morphTargetInfluences;
    for (const [key, i] of Object.entries(node.morphTargetDictionary ?? {})) {
      if (key.endsWith(' fit')) weights[i] = Number(key === look.hair + ' fit');
      if (key.endsWith(' tuck')) weights[i] = Number(key === look.head + ' tuck');
    }
  });
};

/** 옷과 신발은 각 착장의 메시만 남기고, 노출되는 피부는 해당 부위의 길이에 맞춥니다. */
const createClothing = (scene: THREE.Group) => {
  const legs = createLegFit(scene);
  const shirt = scene.getObjectByName('top_linen') ?? scene.getObjectByName('top_tulip');
  const pants = scene.getObjectByName('bottom_shorts') ?? scene.getObjectByName('bottom_cuffed')!;
  const shoes = scene.getObjectByName('shoes_chestnut');
  return (id: string, look: Look, bottom: ReturnType<typeof wornBottom>) => {
    if (shirt) shirt.visible = id === look.top;
    pants.visible = id === bottom;
    if (shoes) shoes.visible = id === look.shoe;
    legs(!!shirt?.visible, pants.visible, !!shoes?.visible, bottom, look.shoe);
  };
};

/** 같은 시간에 각 리그를 평가해 옷을 바꿀 때도 얼굴과 몸의 자세를 일치시킵니다. */
const createRig = ({ scene, animations }: GLTF, kind: 'base' | 'outfit' | 'accessory') => {
  const skin = scene.getObjectByName('FigureBase') as THREE.SkinnedMesh | undefined;
  scene.traverse(node => {
    if (node instanceof THREE.Mesh) node.frustumCulled = false;
  });
  // 마을의 점프 높이는 충돌 계산에서 이미 적용하므로 클립에 구운 수직 이동은 한 번 더 더하지 않습니다.
  const jump = THREE.AnimationClip.findByName(animations, 'jump');
  if (jump) jump.tracks = jump.tracks.filter(track => track.name !== 'root.position');
  const morphClips = new Set(
    animations
      .filter(clip => clip.tracks.some(track => track.name.includes('morphTargetInfluences')))
      .map(clip => clip.name),
  );
  const colors = createClosetColors(scene);
  const mixer = animations.length ? createClosetMixer(scene, animations) : undefined;
  return {
    scene,
    morphClips,
    skin,
    wear: skin ? createClothing(scene) : undefined,
    colors,
    fitWaist: skin ? createWaistFit(scene) : undefined,
    waveLength: mixer?.waveLength ?? 0,
    pose: mixer?.pose,
    dispose: () => {
      colors?.(defaultLook);
      scene.removeFromParent();
      mixer?.dispose();
      const textures = new Set<THREE.Texture>();
      const materials = new Set<THREE.Material>();
      scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
        node.geometry.dispose();
        if (kind === 'outfit' && node === skin) return;
        for (const material of [node.material].flat()) materials.add(material);
      });
      for (const material of materials) {
        for (const value of Object.values(material))
          if (value instanceof THREE.Texture) textures.add(value);
        material.dispose();
      }
      for (const texture of textures) {
        texture.dispose();
        if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap)
          texture.image.close();
      }
    },
  };
};

export type AvatarClip =
  | 'idle'
  | 'wave'
  | 'walk'
  | 'jog'
  | 'run'
  | 'jump'
  | 'land'
  | BenchPose['clip'];

/** 장면마다 현재 착장과 직전에 벗은 파일 하나만 남기고 나머지는 해제합니다. */
export const createWardrobe = (sharedBones?: { pace: GaitPace; scale: number }) => {
  const scene = new THREE.Group();
  let disposed = false,
    revision = 0;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // 의상은 피부가 보이는 범위만 다르고 1024² 피부 텍스처는 같습니다. 디코딩을 생략하고
  // 입힐 때 공용 재질을 연결하면 몸과 옷의 다운로드 순서, 실패, 재시도가 서로 독립적입니다.
  const outfitLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(parser => ({
    name: 'ClosetSkin',
    loadMaterial: index =>
      parser.json.materials[index].name === 'Peach and honey'
        ? Promise.resolve(new THREE.MeshStandardMaterial())
        : null,
  }));
  const cache = new Map<string, Promise<ReturnType<typeof createRig>>>();
  let base: ReturnType<typeof createRig> | undefined;
  let active: ReturnType<typeof createRig>[] = [];
  /** 같은 파일을 연달아 선택하면 진행 중인 요청을 공유합니다. */
  const load = (id: string) => {
    const pending = cache.get(id);
    if (pending) return pending;
    const { kind, url } = closetModel(id);
    const parser = kind === 'outfit' ? outfitLoader : loader;
    const request = readPackedModel(url)
      .then(bytes => (bytes ? parser.parseAsync(bytes, '') : parser.loadAsync(url)))
      .then(gltf => {
        if (sharedBones && id === '00')
          fitGait(gltf.scene, gltf.animations, sharedBones.pace, sharedBones.scale);
        return createRig(gltf, kind);
      })
      .catch(error => {
        if (cache.get(id) === request) cache.delete(id);
        throw error;
      });
    cache.set(id, request);
    return request;
  };

  /** 준비된 파츠만 입힙니다. 모자가 도착한 시점에 머리도 함께 접어 줍니다. */
  const wear = (saved: Look, rigs: Map<string, ReturnType<typeof createRig>>) => {
    const look: Look = {
      ...saved,
      head: rigs.has(saved.head) ? saved.head : 'none',
      glasses: rigs.has(saved.glasses) ? saved.glasses : 'none',
    };
    const bottom = wornBottom(look);
    const ids = closetModels(look);
    const next = ids.map(id => rigs.get(id)!);
    for (const rig of active) if (!next.includes(rig)) rig.scene.removeFromParent();
    active = next;
    base = next[0];
    const body = base.skin!;
    next.forEach((rig, i) => {
      if (!rig.scene.parent) scene.add(rig.scene);
      if (rig.skin && rig !== base) rig.skin.material = body.material;
      // 독립 미리보기에서는 모션이 없는 파츠도 공용 뼈를 따라갑니다. PlayCanvas는 렌더링할 때 연결합니다.
      if (!sharedBones && !rig.pose) {
        rig.scene.traverse(node => {
          if (node instanceof THREE.SkinnedMesh) node.skeleton.bones = body.skeleton.bones;
        });
      }
      if (rig === base || !rig.wear) dress(rig.scene, look);
      rig.colors?.(look);
      rig.wear?.(ids[i], look, bottom);
      if (ids[i] === bottom && !isOnePiece(look.top)) rig.fitWaist?.(look.top, look.bottom);
    });
  };

  return {
    scene,
    get waveLength() {
      return base?.waveLength ?? 0;
    },
    pose: (clip: AvatarClip, time: number, delta = 0) => {
      // PlayCanvas의 의상은 베이스 뼈를 공유합니다. 별도의 옷 변형이 있는 리그만 함께 평가합니다.
      for (const rig of active)
        if (!sharedBones || rig === base || rig.morphClips.size) rig.pose?.(clip, time, delta);
    },
    /** 마을 첫 진입에서만 머리 장식과 안경을 따로 받습니다. 편집기는 선택한 모습 전체를 기다립니다. */
    apply: async (look: Look, onAccessory?: () => void) => {
      const ticket = ++revision;
      const ids = closetModels(look);
      const rigs = new Map<string, ReturnType<typeof createRig>>();
      let dressed = false;
      /** 첫 요청이 실패한 장식만 한 번 더 받고, 그사이 바뀐 착장은 건드리지 않습니다. */
      const loadAccessory = async (id: string) => {
        const rig = await load(id).catch(async () => {
          await new Promise(resolve => setTimeout(resolve, 500));
          if (disposed || ticket !== revision) return;
          return load(id).catch(() => undefined);
        });
        if (!rig || disposed || ticket !== revision) return;
        rigs.set(id, rig);
        // 옷보다 일찍 받은 장식은 첫 착장에 함께 들어갑니다.
        if (dressed) {
          wear(look, rigs);
          onAccessory?.();
        }
      };
      const required = [];
      for (const id of ids) {
        if (onAccessory && (id === look.head || id === look.glasses)) {
          void loadAccessory(id);
        } else {
          required.push(load(id).then(rig => rigs.set(id, rig)));
        }
      }
      await Promise.all(required);
      if (disposed || ticket !== revision) return;
      wear(look, rigs);
      dressed = true;

      for (const [id, request] of cache) {
        if (cache.size <= ids.length + 1) break;
        if (ids.includes(id)) continue;
        cache.delete(id);
        void request.then(
          rig => rig.dispose(),
          () => {},
        );
      }
    },

    dispose: () => {
      disposed = true;
      for (const request of cache.values())
        void request.then(
          rig => rig.dispose(),
          () => {},
        );
      cache.clear();
    },
  };
};
