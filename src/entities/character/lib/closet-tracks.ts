import { Quat } from 'playcanvas';

import type {
  ClosetClip,
  ClosetModel,
  ClosetTrack,
} from '@/entities/character/lib/playcanvas/closet-model';

/** 원본 GLB의 선형 키 사이에서 현재 시각 직전의 키를 찾습니다. */
const keyBefore = (times: Float32Array, time: number) => {
  let lo = 0;
  let hi = times.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (times[mid] <= time) lo = mid;
    else hi = mid;
  }
  return lo;
};

const from = new Quat();
const to = new Quat();

/** 위치·배율·표정은 선형으로, 뼈 회전은 가장 짧은 호를 따라 구면 보간합니다. */
const mix = (
  out: number[],
  rotation: boolean,
  a: Float32Array | number[],
  i: number,
  b: Float32Array | number[],
  j: number,
  t: number,
) => {
  if (rotation) {
    from.fromArray(a, i).normalize();
    to.fromArray(b, j).normalize();
    // 아주 작은 회전에서는 구면 보간의 분모가 0에 가까워집니다.
    if (Math.abs(from.dot(to)) > 0.99999) from.lerp(from, to, t);
    else from.slerp(from, to, t);
    from.toArray(out);
  } else {
    for (let k = 0; k < out.length; k++) out[k] = a[i + k] + (b[j + k] - a[i + k]) * t;
  }
};

/** 한 속성을 움직이는 여러 클립의 키를 모아 실제 뼈나 표정에는 프레임당 한 번만 적용합니다. */
const bind = (model: ClosetModel, { node, path }: ClosetTrack) => {
  const weights =
    path === 'weights' ? model.parts.find(part => part.node === node)!.weights : undefined;
  const rest =
    weights?.slice() ??
    (path === 'rotation'
      ? node.getLocalRotation()
      : path === 'scale'
        ? node.getLocalScale()
        : node.getLocalPosition()
    ).toArray();
  const value = rest.slice();
  const sample = rest.slice();
  const size = rest.length;
  const rotation = path === 'rotation';
  let total = 0;
  let applied = false;
  return {
    /** 새 동작의 비율만큼 이전까지의 합에 더합니다. */
    add: ({ times, values }: ClosetTrack, time: number, weight: number) => {
      const i = keyBefore(times, time);
      const j = Math.min(i + 1, times.length - 1);
      const t = i === j ? 0 : Math.max(0, (time - times[i]) / (times[j] - times[i]));
      mix(total ? sample : value, rotation, values, i * size, values, j * size, t);
      if (total) mix(value, rotation, value, 0, sample, 0, weight / (total + weight));
      total += weight;
    },
    /** 한쪽에만 있는 채널은 없는 쪽의 비율만큼 원래 자세로 돌아갑니다. */
    apply: () => {
      if (!total && !applied) return;
      if (total > 0 && total < 1) mix(value, rotation, value, 0, rest, 0, 1 - total);
      const pose = total ? value : rest;
      if (weights) {
        for (let i = 0; i < size; i++) weights[i] = pose[i];
      } else if (rotation) node.setLocalRotationFromArray(pose);
      else if (path === 'scale') node.setLocalScaleFromArray(pose);
      else node.setLocalPositionFromArray(pose);
      applied = total > 0;
      total = 0;
    },
  };
};

/** 옷장 GLB의 클립을 같은 리그의 노드별로 연결하고 걸음 보정과 실시간 재생에서 함께 사용합니다. */
export const createClosetTracks = (model: ClosetModel) => {
  const channels = new Map<string, ReturnType<typeof bind>>();
  const clips = new Map<ClosetClip, ((time: number, weight: number) => void)[]>();
  for (const clip of model.animations) {
    clips.set(
      clip,
      clip.tracks.map(track => {
        const id = track.node.name + ':' + track.path;
        const channel = channels.get(id) ?? bind(model, track);
        channels.set(id, channel);
        return (time, weight) => channel.add(track, time, weight);
      }),
    );
  }
  return {
    /** 재생할 클립의 지정 시점에 있는 자세를 누적합니다. */
    add: (clip: ClosetClip, at: number, ratio = 1) => {
      for (const sample of clips.get(clip)!) sample(at, ratio);
    },
    /** 누적한 클립을 반영합니다. 아무 클립도 더하지 않으면 기본 자세를 복구합니다. */
    apply: () => {
      for (const channel of channels.values()) channel.apply();
    },
  };
};
