import { Vec3 } from 'playcanvas';

import { createClosetTracks } from '@/entities/character/lib/closet-tracks';
import {
  type ClosetModel,
  createSkinReader,
} from '@/entities/character/lib/playcanvas/closet-model';

const BLEND_SECONDS = 0.09;

/** 발을 번갈아 디디는 두 클립만 같은 보행 위상으로 묶습니다. */
const isGait = (name: string) => name === 'walk' || name === 'jog' || name === 'run';

/** 리그마다 장면이 지정한 시각의 자세를 재생하고, 전환 도중에는 직전 동작의 비율을 이어받습니다. */
export const createClosetMixer = (model: ClosetModel) => {
  const tracks = createClosetTracks(model);
  const actions = new Map(model.animations.map(clip => [clip.name, { clip, time: 0, weight: 0 }]));
  const { root } = model;
  // 걸음에서 뛰기로 바뀔 때 두 회전 사이의 호가 바닥을 뚫을 수 있어, 섞이는 동안만 밑창을 확인합니다.
  const shoe = actions.has('jog')
    ? model.parts.find(part => part.node.name === 'shoes_chestnut')
    : undefined;
  const vertex = new Vec3();
  const origin = root.getLocalPosition().clone();
  let lifted = false;
  let current = actions.get('idle')!;
  current.weight = 1;
  const active = new Set([current]);
  tracks.add(current.clip, 0);
  tracks.apply();

  return {
    waveLength: actions.get('wave')!.clip.duration,
    /** 이동 거리가 정한 클립 시각을 따릅니다. delta가 0인 편집기에서는 한 자세만 즉시 보여 줍니다. */
    pose: (requested: string, time: number, delta: number) => {
      // 보폭을 조정한 조깅 클립은 본체에만 있습니다. 옷의 변형은 같은 길이의 원본 달리기 키를 씁니다.
      const name = requested === 'jog' && !actions.has('jog') ? 'run' : requested;
      if (current.clip.name !== name) {
        current = actions.get(name)!;
        if (!active.has(current)) {
          current.weight = 0;
          active.add(current);
        }
      }

      const duration = current.clip.duration;
      // 앉기와 일어서기는 다음 자세가 준비될 때까지 마지막 키를 유지합니다.
      current.time =
        name === 'bench_down' || name === 'bench_up' ? Math.min(time, duration) : time % duration;
      if (active.size > 1) {
        // 전환을 되돌려도 새 동작의 비중만 일정한 속도로 높이고 나머지 비율은 보존합니다.
        const remaining = 1 - current.weight;
        current.weight = delta > 0 ? Math.min(1, current.weight + delta / BLEND_SECONDS) : 1;
        for (const previous of active) {
          if (previous === current) continue;
          if (current.weight === 1) {
            active.delete(previous);
            continue;
          }
          previous.weight *= (1 - current.weight) / remaining;
          // 이전 클립의 시각도 갱신해야 섞이는 동안 접지한 발이 중간에 멈추지 않습니다.
          const clip = previous.clip;
          if (isGait(name) && isGait(clip.name))
            previous.time = (current.time / duration) * clip.duration;
        }
      }
      for (const action of active) tracks.add(action.clip, action.time, action.weight);
      tracks.apply();
      if (!shoe) return;
      if (lifted) {
        root.setLocalPosition(origin);
        lifted = false;
      }
      if (isGait(name) && active.size > 1) {
        const readVertex = createSkinReader(shoe);
        let correction = 0;
        for (let i = 0; i < shoe.positions.length / 3; i++)
          correction = Math.max(correction, -readVertex(i, vertex).y);
        if (correction) {
          root.setLocalPosition(origin.x, origin.y + correction, origin.z);
          lifted = true;
        }
      }
    },
    /** 재사용할 리그에 이전 클립의 자세가 남지 않게 합니다. */
    dispose: () => {
      tracks.apply();
      if (lifted) root.setLocalPosition(origin);
      active.clear();
    },
  };
};
