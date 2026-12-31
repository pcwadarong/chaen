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
  closetAssets,
  defaultLook,
  isOnePiece,
  type Look,
  parts,
  wornBottom,
} from '@/entities/character/model/closet';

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

/** 이름이 붙은 상위 노드에서 파츠를 골라 여러 재질로 나뉜 장식도 함께 켜고 끕니다. */
const dress = (root: THREE.Group, look: Look) => {
  const selected = new Set([
    'Eyes_' + eyes[parts.eyes.indexOf(look.eyes)],
    'Brows_' + brows[parts.brows.indexOf(look.brows)],
    'Mouth_' + mouths[parts.mouth.indexOf(look.mouth)],
    ...(look.hair === 'H01'
      ? ['Hair_Back_Bob', 'Hair_Front_Bob', 'Hair_Sides_Bob']
      : ['Hair_' + look.hair]),
    look.head === 'P00' ? 'Hairpin_Poppy' : look.head,
    look.glasses,
  ]);
  root.traverse(node => {
    const name: string = node.userData.name ?? node.name;
    if (/^(Eyes_|Brows_|Mouth_|Hair_|Hairpin_Poppy|[GPT]0\d)/.test(name)) {
      node.visible = selected.has(name.match(/^[GPT]0\d/)?.[0] ?? name);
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
const createRig = ({ scene, animations }: GLTF) => {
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
  const mixer = createClosetMixer(scene, animations);
  return {
    scene,
    morphClips,
    wear: createClothing(scene),
    colors,
    fitWaist: createWaistFit(scene),
    waveLength: mixer.waveLength,
    pose: mixer.pose,
    dispose: () => {
      colors?.(defaultLook);
      scene.removeFromParent();
      mixer.dispose();
      const textures = new Set<THREE.Texture>();
      scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
        node.geometry.dispose();
        for (const material of [node.material].flat()) {
          for (const value of Object.values(material))
            if (value instanceof THREE.Texture) textures.add(value);
          material.dispose();
        }
      });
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

/** 배경에 상관없이 같은 옷, 노출 피부와 리그를 사용하며 최근 네 파일만 유지합니다. */
export const createWardrobe = (sharedBones?: { pace: GaitPace; scale: number }) => {
  const scene = new THREE.Group();
  let disposed = false,
    revision = 0;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const cache = new Map<string, Promise<ReturnType<typeof createRig>>>();
  let base: ReturnType<typeof createRig> | undefined;
  let active: ReturnType<typeof createRig>[] = [];
  /** 같은 파일을 연달아 선택하면 진행 중인 요청을 공유합니다. */
  const load = (id: string) => {
    const pending = cache.get(id);
    if (pending) return pending;
    const request = loader
      .loadAsync(id === 'base' ? '/models/closet/v2/base.glb' : closetAssets + '/' + id + '.glb')
      .then(gltf => {
        if (sharedBones && id === 'base')
          fitGait(gltf.scene, gltf.animations, sharedBones.pace, sharedBones.scale);
        return createRig(gltf);
      })
      .catch(error => {
        if (cache.get(id) === request) cache.delete(id);
        throw error;
      });
    cache.set(id, request);
    return request;
  };

  return {
    scene,
    get waveLength() {
      return base?.waveLength ?? 0;
    },
    pose: (clip: AvatarClip, time: number, delta = 0) => {
      // PlayCanvas의 의상은 베이스 뼈를 공유합니다. 별도의 옷 변형이 있는 리그만 함께 평가합니다.
      for (const rig of active)
        if (!sharedBones || rig === base || rig.morphClips.size) rig.pose(clip, time, delta);
    },
    apply: async (look: Look) => {
      const ticket = ++revision;
      const bottom = wornBottom(look);
      const ids = [...new Set(['00', look.top, bottom, look.shoe])];
      const next = await Promise.all(ids.map(id => load(id === '00' ? 'base' : id)));
      if (disposed || ticket !== revision) return;
      for (const rig of active) if (!next.includes(rig)) rig.scene.removeFromParent();
      active = next;
      base = next[0];
      next.forEach((rig, i) => {
        if (!rig.scene.parent) scene.add(rig.scene);
        rig.wear(ids[i], look, bottom);
        if (ids[i] === bottom && !isOnePiece(look.top)) rig.fitWaist(look.top, look.bottom);
      });
      dress(base.scene, look);
      base.colors?.(look);

      for (const [id, request] of cache) {
        if (cache.size <= 4) break;
        if (id === 'base' || ids.includes(id)) continue;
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
