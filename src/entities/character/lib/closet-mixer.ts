import * as THREE from 'three';

const BLEND_SECONDS = 0.09;

/** 발을 번갈아 디디는 두 클립만 같은 보행 위상으로 묶습니다. */
const isGait = (name: string) => name === 'walk' || name === 'jog' || name === 'run';

/** 리그마다 장면이 지정한 시각의 자세를 재생하고, 전환 도중에는 직전 동작의 비율을 이어받습니다. */
export const createClosetMixer = (scene: THREE.Group, animations: THREE.AnimationClip[]) => {
  const mixer = new THREE.AnimationMixer(scene);
  const hasJog = animations.some(clip => clip.name === 'jog');
  // 걸음에서 뛰기로 바뀔 때 두 회전 사이의 호가 바닥을 뚫을 수 있어, 섞이는 동안만 밑창을 확인합니다.
  const shoe = scene.getObjectByName('shoes_chestnut') as THREE.SkinnedMesh | undefined;
  const vertex = new THREE.Vector3();
  let correction = 0;
  /** 현재 리그에 연결된 동작을 이름으로 찾아 다시 사용합니다. */
  const action = (name: string) =>
    mixer.clipAction(THREE.AnimationClip.findByName(animations, name)!);

  let current = action('idle').play();
  current.paused = true;
  const active = new Set([current]);
  mixer.update(0);

  return {
    waveLength: action('wave').getClip().duration,
    /** 이동 거리가 정한 클립 시각을 따릅니다. delta가 0인 편집기에서는 한 자세만 즉시 보여 줍니다. */
    pose: (requested: string, time: number, delta: number) => {
      // 보폭을 조정한 조깅 클립은 본체에만 있습니다. 옷의 변형은 같은 길이의 원본 달리기 키를 씁니다.
      const name = requested === 'jog' && !hasJog ? 'run' : requested;
      if (current.getClip().name !== name) {
        current = action(name);
        if (!active.has(current)) {
          current.weight = 0;
          current.paused = true;
          current.play();
          active.add(current);
        }
      }

      const duration = current.getClip().duration;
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
            previous.stop();
            active.delete(previous);
            continue;
          }
          previous.weight *= (1 - current.weight) / remaining;
          // 이전 클립의 시각도 갱신해야 섞이는 동안 접지한 발이 중간에 멈추지 않습니다.
          const clip = previous.getClip();
          if (isGait(name) && isGait(clip.name))
            previous.time = (current.time / duration) * clip.duration;
        }
      }
      scene.position.y -= correction;
      correction = 0;
      mixer.update(0);
      if (shoe && isGait(name) && active.size > 1) {
        scene.updateMatrixWorld(true);
        for (let i = 0; i < shoe.geometry.attributes.position.count; i++) {
          shoe.getVertexPosition(i, vertex).applyMatrix4(shoe.matrixWorld);
          correction = Math.max(correction, -vertex.y);
        }
        scene.position.y += correction;
      }
    },
    /** 리그를 옷장에서 꺼낼 때 캐시된 동작과 뼈의 연결을 모두 해제합니다. */
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
    },
  };
};
