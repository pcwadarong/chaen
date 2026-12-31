import {
  type AnimationClip,
  AnimationMixer,
  Euler,
  type Group,
  MathUtils,
  type Object3D,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
} from 'three';

/** 보폭은 같은 발이 두 번 닿는 동안 전진한 거리입니다. */
export type GaitPace = Record<'walk' | 'jog' | 'run', { stride: number }>;

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
// 걷기 24키와 달리기 16키의 공배수로 발뒤꿈치가 돌아가는 구간까지 보간합니다.
const SAMPLES = 96;

// 로컬 회전 계산 중에만 쓰며 계단을 걸을 때 매 프레임 새로 만들지 않습니다.
const world = new Quaternion();
const inverse = new Quaternion();

/** 세계 좌표의 보정 회전을 좌우 기준축이 다른 각 뼈의 로컬 회전으로 바꿉니다. */
const bend = (bone: Object3D, rotation: Quaternion, result = new Quaternion()) => {
  bone.getWorldQuaternion(world);
  return result
    .copy(bone.quaternion)
    .multiply(inverse.copy(world).invert())
    .multiply(rotation)
    .multiply(world);
};

/** 옆에서 본 다리와 손목의 앞뒤 회전입니다. */
const pitch = (angle: number) => new Quaternion().setFromAxisAngle(X, angle);

/** 지지발은 안쪽에 고정하고, 반대발을 회수할 때만 넓은 부츠가 스치지 않을 만큼 벌립니다. */
const inset = (phase: number, run: boolean) => {
  const pass =
    MathUtils.smoothstep(phase, run ? 0.36 : 0.53, run ? 0.57 : 0.68) *
    (1 - MathUtils.smoothstep(phase, run ? 0.66 : 0.82, 0.97));
  // 걷기에서는 양발이 스치는 순간에도 발목이 원래 궤적 바깥까지 나가지 않게 합니다.
  return run ? MathUtils.lerp(0.014, -0.009, pass) : MathUtils.lerp(0.0065, 0.0013, pass);
};

/** 달리기의 디딤과 도약을 유지하며 원본보다 길어진 보폭만큼 발을 뒤로 밉니다. */
const runPush = (phase: number, extra: number) => {
  if (phase < 0.09) return extra * (0.03 - phase);
  if (phase < 0.15) return extra * (-0.09 + (0.15 - phase) ** 2 / 0.12);
  if (phase < 0.85) return -extra * 0.09 * (1 - MathUtils.smoothstep(phase, 0.15, 0.53));
  const advance = 0.03 + 0.02 * (1 - Math.max(0, 1 - (1 - phase) / 0.04) ** 2);
  return extra * advance * MathUtils.smoothstep(phase, 0.85, 0.969);
};

/** 디딘 발은 반 주기 동안 바닥의 한 자리에 두고, 반대발을 옮길 때만 앞으로 보냅니다. */
const walkFoot = (phase: number, stride: number, ankle: Vector3, toe: Vector3) => {
  const swing = MathUtils.smoothstep(phase, 0.5, 1);
  const heel = 1 - MathUtils.smoothstep(phase, 0, 0.13) + MathUtils.smoothstep(phase, 0.77, 0.97);
  const tip =
    MathUtils.smoothstep(phase, 0.32, 0.52) * (1 - MathUtils.smoothstep(phase, 0.6, 0.81));
  const angle = MathUtils.degToRad(19 * tip - 8 * heel);
  // 평평한 밑창에서 발목까지의 높이와 뒤축·앞코까지의 수평 거리입니다.
  const radius = 0.07;
  const pivot = angle < 0 ? -0.047 : 0.108;
  const dz = radius * Math.sin(angle) + pivot * (1 - Math.cos(angle));
  const y = radius * Math.cos(angle) + pivot * Math.sin(angle);
  const lift = phase <= 0.5 ? 0 : 0.027 * Math.sin((phase - 0.5) * 2 * Math.PI) ** 2;
  return {
    dz: stride * (0.224 - phase + swing) + dz - ankle.z,
    lift: y + lift - ankle.y,
    roll: MathUtils.degToRad(38) + angle - Math.atan2(ankle.y - toe.y, toe.z - ankle.z),
  };
};

/** 발목을 안으로 기울인 뒤에도 목표 높이가 유지되도록 옆에서 풀 다리의 높이를 먼저 구합니다. */
const solveLeg = (upper: Vector3, lower: Vector3, dz: number, dy: number, dx: number) => {
  const a = Math.hypot(upper.y, upper.z),
    b = Math.hypot(lower.y, lower.z);
  const x = upper.x + lower.x;
  const height = -upper.y - lower.y - dy;
  const y = Math.sqrt(height ** 2 + (x + dx) ** 2 - x ** 2);
  const lean = Math.atan2(x + dx, height) - Math.atan2(x, y);
  const reach = Math.sqrt(Math.max(0, (a + b - 0.001) ** 2 - y * y));
  const target = upper.z + lower.z + dz;
  // 완전히 펴지기 전 마지막 18mm부터 목표를 부드럽게 제한해 무릎이 튀지 않게 합니다.
  const overshoot = Math.max(0, Math.abs(target) - reach + 0.018);
  const z = overshoot ? Math.sign(target) * (reach - 0.018 * Math.exp(-overshoot / 0.018)) : target;
  const d = Math.hypot(y, z);
  const tilt = Math.atan2(z, y);
  const hip = tilt + Math.acos(Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
  const shin = tilt - Math.acos(Math.min(1, (b * b + d * d - a * a) / (2 * b * d)));
  return {
    lean,
    thigh: Math.atan2(upper.z, -upper.y) - hip,
    shin: Math.atan2(lower.z, -lower.y) - shin,
  };
};

/**
 * 원본 골반과 발 궤적은 그대로 두고 허리부터 목까지 걷는 힘을 나눕니다.
 * 각 값은 원본 대비 세계 좌표에서의 목표 회전입니다. 부모가 이미 만든 회전을 빼고
 * 자식 본에 기록하므로 마지막 머리에는 원래 시선만 남습니다.
 */
const createWalkTorso = (scene: Group, times: Float32Array) => {
  const bones = ['Spine', 'Chest', 'Neck', 'Head'].map(name => scene.getObjectByName(name)!);
  const tracks = bones.map(
    bone =>
      new QuaternionKeyframeTrack(
        bone.name + '.quaternion',
        times,
        new Float32Array(times.length * 4),
      ),
  );
  /** 한 주기의 마지막 보간 키도 첫 디딤과 같은 시선으로 닫습니다. */
  const sample = (i: number) => {
    const cycle = ((i % SAMPLES) * 2 * Math.PI) / SAMPLES;
    // 발을 디딘 직후 어깨가 가장 앞으로 나오고, 한 발로 지지할 때 어깨선이 기웁니다.
    const twist = Math.cos(cycle - 0.1);
    const shift = Math.sin(cycle - 0.12);
    const lean = 2.8 + 0.45 * Math.sin(2 * cycle);
    const targets = [
      [lean * 0.75, 1.25 * twist, 2.5 * shift],
      [lean, 3 * twist, -1.7 * shift],
      [lean * 0.4, 1.1 * twist, 0],
      [0, 0, 0],
    ];
    const parent = new Quaternion();
    for (const [j, [x, y, z]] of targets.entries()) {
      const target = new Quaternion().setFromEuler(
        new Euler(MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z)),
      );
      bend(bones[j], parent.invert().multiply(target)).toArray(tracks[j].values, i * 4);
      parent.copy(target);
    }
  };
  return { tracks, sample };
};

/** 원본 이동 클립을 읽을 때 한 번만 발 디딤을 다시 굽습니다. 매 프레임은 옷을 공유하는 기존 믹서만 평가합니다. */
export const fitGait = (
  scene: Group,
  animations: AnimationClip[],
  pace: GaitPace,
  scale: number,
) => {
  const mixer = new AnimationMixer(scene);
  const jog = animations.find(c => c.name === 'run')!.clone();
  jog.name = 'jog';
  animations.push(jog);
  for (const name of ['walk', 'jog', 'run'] as const) {
    const clip = animations.find(c => c.name === name)!;
    const run = name !== 'walk';
    // 원본은 초당 0.393, 0.90만큼 전진하도록 만들었습니다.
    const extra = pace[name].stride / scale - (run ? 0.9 : 0.393) * clip.duration;
    // 걷는 동안 신발 끝이 원본의 늦은 시점에 따로 접히지 않게 합니다.
    if (!run) {
      for (const track of clip.tracks.filter(t => /^Toe[LR]\.quaternion$/.test(t.name))) {
        const key = track.name.startsWith('ToeL') ? 0 : Math.floor(track.times.length / 2);
        const flat = track.values.slice(key * 4, key * 4 + 4);
        for (let i = 0; i < track.values.length; i += 4) track.values.set(flat, i);
      }
    }
    const action = mixer.clipAction(clip).play();
    action.paused = true;
    const times = Float32Array.from(
      { length: SAMPLES + 1 },
      (_, i) => (clip.duration * i) / SAMPLES,
    );
    const torso = run ? undefined : createWalkTorso(scene, times);
    const sides = ['L', 'R'].map(side => {
      const [thigh, knee, shin, foot, hand, arm, forearm, toe] = [
        'Thigh',
        'Knee',
        'Shin',
        'Foot',
        'Hand',
        'UpperArm',
        'Forearm',
        'Toe',
      ].map(n => scene.getObjectByName(n + side)!);
      const tracks = [thigh, knee, shin, foot, hand, arm, forearm].map(
        bone =>
          new QuaternionKeyframeTrack(
            bone.name + '.quaternion',
            times,
            new Float32Array(times.length * 4),
          ),
      );
      // 기본 신발의 앞코는 뒤축에 비해 약 1도 바깥으로 향합니다.
      const forward = new Quaternion().setFromAxisAngle(
        Y,
        run ? 0 : MathUtils.degToRad(side === 'L' ? -1 : 1),
      );
      return { thigh, knee, shin, foot, hand, arm, forearm, toe, tracks, forward };
    });
    /** 뒤축이 닿을 때 골반을 낮추고 한쪽 다리 위를 지날 때 원래 높이로 돌려보냅니다. */
    const dropAt = (phase: number) =>
      run ? 0.008 : 0.0135 + 0.002 * Math.cos(phase * 4 * Math.PI);
    for (let i = 0; i <= SAMPLES; i++) {
      action.time = times[i % SAMPLES];
      mixer.update(0);
      torso?.sample(i);
      for (const [
        index,
        { thigh, knee, shin, foot, hand, arm, forearm, toe, tracks, forward },
      ] of sides.entries()) {
        const phase = (i / SAMPLES + index * 0.5) % 1;
        const hip = thigh.getWorldPosition(new Vector3());
        const joint = shin.getWorldPosition(new Vector3());
        const ankle = foot.getWorldPosition(new Vector3());
        const runRoll =
          0.17 *
          MathUtils.smoothstep(phase, 0.105, 0.24) *
          (1 - MathUtils.smoothstep(phase, 0.24, 0.46));
        const { dz, roll, lift } = run
          ? {
              dz: runPush(phase, extra) - runRoll * 0.05,
              roll: runRoll,
              lift:
                0.011 *
                  MathUtils.smoothstep(phase, 0.056, 0.177) *
                  (1 - MathUtils.smoothstep(phase, 0.61, 1)) +
                0.118 * runRoll,
            }
          : walkFoot(phase, pace.walk.stride / scale, ankle, toe.getWorldPosition(new Vector3()));
        // 손가락은 편안하게 둔 채 위팔, 팔꿈치, 손목 순으로 방향을 바꿉니다.
        const swing = phase * 2 * Math.PI;
        const wrist = run ? 0.065 * Math.sin(swing) : 0.09 * Math.sin(swing + 0.83);
        const lower = ankle.sub(joint);
        const upper = joint.sub(hip);
        const angle = solveLeg(
          upper,
          lower,
          dz,
          dropAt(phase) + lift,
          (index === 0 ? -1 : 1) * inset(phase, run),
        );
        // Knee는 Shin의 자식이 아닌 슬개골 보조 뼈입니다. 무릎 굽힘의 일부만 나눠 받습니다.
        const flex = angle.shin - angle.thigh;
        // 허벅지부터 다리를 기울이고 발목에서 역회전해 밑창의 좌우 수평을 유지합니다.
        const lean = new Quaternion().setFromAxisAngle(Z, angle.lean);
        [
          bend(thigh, lean.clone().multiply(pitch(angle.thigh))),
          bend(knee, pitch(flex * 0.45)),
          bend(shin, pitch(flex)),
          bend(
            foot,
            pitch(-angle.shin).multiply(lean.invert()).multiply(forward).multiply(pitch(roll)),
          ),
          bend(hand, pitch(wrist)),
          bend(arm, pitch(run ? 0 : 0.025 * Math.cos(swing))),
          bend(forearm, pitch(run ? 0 : 0.025 * Math.sin(swing + 0.7))),
        ].forEach((q, j) => q.toArray(tracks[j].values, i * 4));
      }
    }
    action.stop();
    mixer.uncacheAction(clip);
    const replacements = sides.flatMap(leg => leg.tracks);
    if (torso) replacements.push(...torso.tracks);
    clip.tracks = clip.tracks.map(t => replacements.find(r => r.name === t.name) ?? t);
    const root = clip.tracks.find(t => t.name === 'root.position')!;
    for (let i = 0; i < root.times.length; i++) {
      root.values[3 * i + 1] -= dropAt(root.times[i] / clip.duration);
    }
  }
};

/**
 * 평지 클립의 발 위치를 계단의 진행 경사에 맞춥니다. 발을 내미는 거리와 밑창 각도는 유지합니다.
 * 믹서가 같은 키를 다시 쓰지 않을 수도 있어 렌더러가 뼈를 복사한 뒤 원래 자세로 돌려놓습니다.
 */
export const createStairPose = (scene: Group) => {
  const root = scene.getObjectByName('root')!;
  const legs = ['L', 'R'].map(side => {
    const bones = ['Thigh', 'Knee', 'Shin', 'Foot'].map(
      name => scene.getObjectByName(name + side)!,
    );
    return { bones, saved: bones.map(() => new Quaternion()) };
  });
  const upper = new Vector3(),
    lower = new Vector3(),
    ankle = new Vector3();
  const rotation = new Quaternion();
  const rotations = Array.from({ length: 4 }, () => new Quaternion());
  let height = 0;
  return {
    /** 내리막에서는 뒤에 남은 발이 높은 단에 있습니다. 공중에서 옮기는 발만 앞코가 걸리지 않게 더 듭니다. */
    apply: (phase: number, grade: number) => {
      height = root.position.y;
      const steepness = Math.abs(grade);
      const drop = steepness * 0.11;
      for (const [i, { bones, saved }] of legs.entries()) {
        const [thigh, knee, shin, foot] = bones;
        bones.forEach((bone, j) => saved[j].copy(bone.quaternion));
        thigh.getWorldPosition(upper);
        shin.getWorldPosition(lower);
        foot.getWorldPosition(ankle);
        const step = (phase + i * 0.5) % 1;
        const swing = step < 0.5 ? 0 : Math.sin(step * 2 * Math.PI) ** 2;
        const offset = MathUtils.clamp(ankle.z + 0.02, -0.14, 0.14);
        // 달릴 때 이미 펴진 다리를 더 뻗으면 무릎이 갑자기 잠기므로 최소한의 굽힘을 남깁니다.
        const lift = Math.max(0.008 * steepness, drop + grade * offset) + steepness * swing * 0.1;
        upper.subVectors(lower, upper);
        lower.subVectors(ankle, lower);
        const angle = solveLeg(upper, lower, 0, lift, 0);
        const flex = angle.shin - angle.thigh;
        // 변경 전의 좌표계로 네 관절의 회전을 모두 구한 뒤 한꺼번에 적용합니다.
        bend(thigh, rotation.setFromAxisAngle(X, angle.thigh), rotations[0]);
        bend(knee, rotation.setFromAxisAngle(X, flex * 0.45), rotations[1]);
        bend(shin, rotation.setFromAxisAngle(X, flex), rotations[2]);
        bend(foot, rotation.setFromAxisAngle(X, -angle.shin), rotations[3]);
        bones.forEach((bone, j) => bone.quaternion.copy(rotations[j]));
      }
      root.position.y = height - drop;
    },
    /** 다음 프레임에 보정이 누적되지 않도록 평지 클립을 복원합니다. */
    restore: () => {
      root.position.y = height;
      for (const { bones, saved } of legs)
        bones.forEach((bone, j) => bone.quaternion.copy(saved[j]));
    },
  };
};
