import type { BenchPose } from '@/entities/character/lib/avatar-motion';
import { createClosetColors } from '@/entities/character/lib/closet-colors';
import { fitGait, type GaitPace } from '@/entities/character/lib/closet-gait';
import { createLegFit } from '@/entities/character/lib/closet-legs';
import { createClosetMixer } from '@/entities/character/lib/closet-mixer';
import { createWaistFit } from '@/entities/character/lib/closet-waist';
import { parseClosetGlb } from '@/entities/character/lib/playcanvas/closet-glb';
import type { ClosetModel, ClosetPart } from '@/entities/character/lib/playcanvas/closet-model';
import {
  closetModel,
  closetModels,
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
const dress = (model: ClosetModel, look: Look) => {
  const selected = new Set([
    'Eyes_' + eyes[parts.eyes.indexOf(look.eyes)],
    'Brows_' + brows[parts.brows.indexOf(look.brows)],
    'Mouth_' + mouths[parts.mouth.indexOf(look.mouth)],
  ]);
  for (const part of model.parts) {
    const { name } = part.node;
    if (/^(Eyes_|Brows_|Mouth_)/.test(name)) part.hidden = !selected.has(name);
    part.targets.forEach(({ name: key }, i) => {
      if (key.endsWith(' fit')) part.weights[i] = Number(key === look.hair + ' fit');
      if (key.endsWith(' tuck')) part.weights[i] = Number(key === look.head + ' tuck');
    });
  }
};

/** 옷과 신발은 선택한 모델의 메시만 남기고, 노출되는 피부는 해당 부위의 길이에 맞춥니다. */
const createClothing = (model: ClosetModel, skin: ClosetPart) => {
  const legs = createLegFit(skin);
  const shirt = model.parts.find(p => p.node.name === 'top_linen' || p.node.name === 'top_tulip');
  const pants = model.parts.find(
    p => p.node.name === 'bottom_shorts' || p.node.name === 'bottom_cuffed',
  );
  const shoes = model.parts.find(p => p.node.name === 'shoes_chestnut');
  if (!pants) throw new Error('하의 메시가 없습니다.');
  const fitWaist = createWaistFit(pants);
  return (id: string, look: Look, bottom: ReturnType<typeof wornBottom>) => {
    if (shirt) shirt.hidden = id !== look.top;
    pants.hidden = id !== bottom;
    if (shoes) shoes.hidden = id !== look.shoe;
    legs(!!shirt && !shirt.hidden, !pants.hidden, !!shoes && !shoes.hidden, bottom, look.shoe);
    if (!pants.hidden && !isOnePiece(look.top)) fitWaist(look.top, look.bottom);
  };
};

/** 베이스의 뼈와 의상별 모프를 같은 클립 시각에 평가합니다. 피부 텍스처는 베이스에서만 해제합니다. */
const createRig = (model: ClosetModel) => {
  const skin = model.parts.find(p => p.node.name === 'FigureBase');
  const images = new Set(model.parts.map(p => p.material.image));
  const colors = createClosetColors(model.parts);
  const mixer = model.animations.some(clip => clip.tracks.length)
    ? createClosetMixer(model)
    : undefined;
  return {
    model,
    skin,
    wear: skin ? createClothing(model, skin) : undefined,
    colors,
    waveLength: mixer?.waveLength ?? 0,
    pose: mixer?.pose,
    dispose: () => {
      mixer?.dispose();
      for (const image of images) image?.close();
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
export const createWardrobe = (sharedBones: { pace: GaitPace; scale: number }) => {
  let disposed = false,
    revision = 0;
  const cache = new Map<string, Promise<ReturnType<typeof createRig>>>();
  let base: ReturnType<typeof createRig> | undefined;
  let active: ReturnType<typeof createRig>[] = [];
  /** 같은 파일을 연달아 선택하면 진행 중인 요청을 공유합니다. */
  const load = (id: string) => {
    const pending = cache.get(id);
    if (pending) return pending;
    const { kind, url } = closetModel(id);
    const request = readPackedModel(url)
      .then(async bytes => {
        if (bytes) return bytes;
        const response = await fetch(url);
        if (!response.ok) throw new Error('캐릭터 모델을 받지 못했습니다: ' + url);
        return response.arrayBuffer();
      })
      .then(bytes => parseClosetGlb(bytes, kind))
      .then(model => {
        if (kind === 'base') fitGait(model, sharedBones.pace, sharedBones.scale);
        return createRig(model);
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
    active = ids.map(id => rigs.get(id)!);
    base = active[0];
    const body = base.skin!;
    active.forEach((rig, i) => {
      if (rig.skin && rig !== base) rig.skin.material = body.material;
      if (rig === base || !rig.wear) dress(rig.model, look);
      rig.colors?.(look);
      rig.wear?.(ids[i], look, bottom);
    });
  };

  return {
    get models() {
      return active.map(rig => rig.model);
    },
    get waveLength() {
      return base?.waveLength ?? 0;
    },
    pose: (clip: AvatarClip, time: number, delta = 0) => {
      for (const rig of active) rig.pose?.(clip, time, delta);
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
