import { type GraphNode, math, Quat, Vec3 } from 'playcanvas';

import { createClosetTracks } from '@/entities/character/lib/closet-tracks';
import type { ClosetModel, ClosetTrack } from '@/entities/character/lib/playcanvas/closet-model';

/** 보폭은 같은 발이 두 번 닿는 동안 전진한 거리입니다. */
export type GaitPace = Record<'walk' | 'jog' | 'run', { stride: number }>;

const X = new Vec3(1, 0, 0);
const Y = new Vec3(0, 1, 0);
const Z = new Vec3(0, 0, 1);
// 걷기 24키와 달리기 16키의 공배수로 발뒤꿈치가 돌아가는 구간까지 보간합니다.
const SAMPLES = 96;

// 로컬 회전 계산 중에만 쓰며 계단을 걸을 때 매 프레임 새로 만들지 않습니다.
const inverse = new Quat();

/** 세계 좌표의 보정 회전을 좌우 기준축이 다른 각 뼈의 로컬 회전으로 바꿉니다. */
const bend = (bone: GraphNode, rotation: Quat, result = new Quat()) => {
  const world = bone.getRotation();
  return result
    .copy(bone.getLocalRotation())
    .mul(inverse.copy(world).invert())
    .mul(rotation)
    .mul(world);
};

/** 옆에서 본 다리와 손목의 앞뒤 회전입니다. */
const pitch = (angle: number, result = new Quat()) =>
  result.setFromAxisAngle(X, angle * math.RAD_TO_DEG);

/** 한 주기 동안 계산한 회전만 원본 트랙과 바꿉니다. */
const rotationTrack = (node: GraphNode, times: Float32Array): ClosetTrack => ({
  node,
  path: 'rotation',
  times,
  values: new Float32Array(times.length * 4),
});

/** 지지발은 안쪽에 고정하고, 반대발을 회수할 때만 넓은 부츠가 스치지 않을 만큼 벌립니다. */
const inset = (phase: number, run: boolean) => {
  const pass =
    math.smoothstep(run ? 0.36 : 0.53, run ? 0.57 : 0.68, phase) *
    (1 - math.smoothstep(run ? 0.66 : 0.82, 0.97, phase));
  // 걷기에서는 양발이 스치는 순간에도 발목이 원래 궤적 바깥까지 나가지 않게 합니다.
  return run ? math.lerp(0.014, -0.009, pass) : math.lerp(0.0065, 0.0013, pass);
};

/** 달리기의 디딤과 도약을 유지하며 원본보다 길어진 보폭만큼 발을 뒤로 밉니다. */
const runPush = (phase: number, extra: number) => {
  if (phase < 0.09) return extra * (0.03 - phase);
  if (phase < 0.15) return extra * (-0.09 + (0.15 - phase) ** 2 / 0.12);
  if (phase < 0.85) return -extra * 0.09 * (1 - math.smoothstep(0.15, 0.53, phase));
  const advance = 0.03 + 0.02 * (1 - Math.max(0, 1 - (1 - phase) / 0.04) ** 2);
  return extra * advance * math.smoothstep(0.85, 0.969, phase);
};

/** 디딘 발은 반 주기 동안 바닥의 한 자리에 두고, 반대발을 옮길 때만 앞으로 보냅니다. */
const walkFoot = (phase: number, stride: number, ankle: Vec3, toe: Vec3) => {
  const swing = math.smoothstep(0.5, 1, phase);
  const heel = 1 - math.smoothstep(0, 0.13, phase) + math.smoothstep(0.77, 0.97, phase);
  const tip = math.smoothstep(0.32, 0.52, phase) * (1 - math.smoothstep(0.6, 0.81, phase));
  const angle = (19 * tip - 8 * heel) * math.DEG_TO_RAD;
  // 평평한 밑창에서 발목까지의 높이와 뒤축·앞코까지의 수평 거리입니다.
  const radius = 0.07;
  const pivot = angle < 0 ? -0.047 : 0.108;
  const dz = radius * Math.sin(angle) + pivot * (1 - Math.cos(angle));
  const y = radius * Math.cos(angle) + pivot * Math.sin(angle);
  const lift = phase <= 0.5 ? 0 : 0.027 * Math.sin((phase - 0.5) * 2 * Math.PI) ** 2;
  return {
    dz: stride * (0.224 - phase + swing) + dz - ankle.z,
    lift: y + lift - ankle.y,
    roll: 38 * math.DEG_TO_RAD + angle - Math.atan2(ankle.y - toe.y, toe.z - ankle.z),
  };
};

/** 발목을 안으로 기울인 뒤에도 목표 높이가 유지되도록 옆에서 풀 다리의 높이를 먼저 구합니다. */
const solveLeg = (upper: Vec3, lower: Vec3, dz: number, dy: number, dx: number) => {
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
const createWalkTorso = (scene: GraphNode, times: Float32Array) => {
  const bones = ['Spine', 'Chest', 'Neck', 'Head'].map(name => scene.findByName(name)!);
  const tracks = bones.map(bone => rotationTrack(bone, times));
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
    const parent = new Quat();
    for (const [j, [x, y, z]] of targets.entries()) {
      // 이 보정은 X, Y, Z 순서로 합성합니다. PlayCanvas의 기본 오일러 각 순서와 반대입니다.
      const target = new Quat()
        .setFromAxisAngle(X, x)
        .mul(new Quat().setFromAxisAngle(Y, y))
        .mul(new Quat().setFromAxisAngle(Z, z));
      bend(bones[j], parent.invert().mul(target)).toArray(tracks[j].values, i * 4);
      parent.copy(target);
    }
  };
  return { tracks, sample };
};

/** 원본 이동 클립을 읽을 때 한 번만 발 디딤을 다시 굽습니다. 매 프레임은 옷을 공유하는 기존 믹서만 평가합니다. */
export const fitGait = (model: ClosetModel, pace: GaitPace, scale: number) => {
  const { root: scene, animations } = model;
  const runClip = animations.find(c => c.name === 'run')!;
  animations.push({
    name: 'jog',
    duration: runClip.duration,
    tracks: runClip.tracks.map(track => ({ ...track, values: track.values.slice() })),
  });
  const mixer = createClosetTracks(model);
  for (const name of ['walk', 'jog', 'run'] as const) {
    const clip = animations.find(c => c.name === name)!;
    const run = name !== 'walk';
    // 원본은 초당 0.393, 0.90만큼 전진하도록 만들었습니다.
    const extra = pace[name].stride / scale - (run ? 0.9 : 0.393) * clip.duration;
    // 걷는 동안 신발 끝이 원본의 늦은 시점에 따로 접히지 않게 합니다.
    if (!run) {
      for (const track of clip.tracks.filter(
        t => t.path === 'rotation' && /^Toe[LR]$/.test(t.node.name),
      )) {
        const key = track.node.name === 'ToeL' ? 0 : Math.floor(track.times.length / 2);
        const flat = track.values.slice(key * 4, key * 4 + 4);
        for (let i = 0; i < track.values.length; i += 4) track.values.set(flat, i);
      }
    }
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
      ].map(n => scene.findByName(n + side)!);
      const tracks = [thigh, knee, shin, foot, hand, arm, forearm].map(bone =>
        rotationTrack(bone, times),
      );
      // 기본 신발의 앞코는 뒤축에 비해 약 1도 바깥으로 향합니다.
      const forward = new Quat().setFromAxisAngle(Y, run ? 0 : side === 'L' ? -1 : 1);
      return { thigh, knee, shin, foot, hand, arm, forearm, toe, tracks, forward };
    });
    /** 뒤축이 닿을 때 골반을 낮추고 한쪽 다리 위를 지날 때 원래 높이로 돌려보냅니다. */
    const dropAt = (phase: number) =>
      run ? 0.008 : 0.0135 + 0.002 * Math.cos(phase * 4 * Math.PI);
    for (let i = 0; i <= SAMPLES; i++) {
      mixer.add(clip, times[i % SAMPLES]);
      mixer.apply();
      torso?.sample(i);
      for (const [
        index,
        { thigh, knee, shin, foot, hand, arm, forearm, toe, tracks, forward },
      ] of sides.entries()) {
        const phase = (i / SAMPLES + index * 0.5) % 1;
        const hip = thigh.getPosition().clone();
        const joint = shin.getPosition().clone();
        const ankle = foot.getPosition().clone();
        const runRoll =
          0.17 * math.smoothstep(0.105, 0.24, phase) * (1 - math.smoothstep(0.24, 0.46, phase));
        const { dz, roll, lift } = run
          ? {
              dz: runPush(phase, extra) - runRoll * 0.05,
              roll: runRoll,
              lift:
                0.011 *
                  math.smoothstep(0.056, 0.177, phase) *
                  (1 - math.smoothstep(0.61, 1, phase)) +
                0.118 * runRoll,
            }
          : walkFoot(phase, pace.walk.stride / scale, ankle, toe.getPosition().clone());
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
        const lean = new Quat().setFromAxisAngle(Z, angle.lean * math.RAD_TO_DEG);
        [
          bend(thigh, lean.clone().mul(pitch(angle.thigh))),
          bend(knee, pitch(flex * 0.45)),
          bend(shin, pitch(flex)),
          bend(foot, pitch(-angle.shin).mul(lean.invert()).mul(forward).mul(pitch(roll))),
          bend(hand, pitch(wrist)),
          bend(arm, pitch(run ? 0 : 0.025 * Math.cos(swing))),
          bend(forearm, pitch(run ? 0 : 0.025 * Math.sin(swing + 0.7))),
        ].forEach((q, j) => q.toArray(tracks[j].values, i * 4));
      }
    }
    mixer.apply();
    const replacements = sides.flatMap(leg => leg.tracks);
    if (torso) replacements.push(...torso.tracks);
    clip.tracks = clip.tracks.map(
      t => replacements.find(r => r.node === t.node && r.path === t.path) ?? t,
    );
    const root = clip.tracks.find(t => t.node.name === 'root' && t.path === 'translation')!;
    for (let i = 0; i < root.times.length; i++) {
      root.values[3 * i + 1] -= dropAt(root.times[i] / clip.duration);
    }
  }
};

/**
 * 평지 클립의 발 위치를 계단의 진행 경사에 맞춥니다. 발을 내미는 거리와 밑창 각도는 유지합니다.
 * 믹서가 같은 키를 다시 쓰지 않을 수도 있어 렌더러가 뼈를 복사한 뒤 원래 자세로 돌려놓습니다.
 */
export const createStairPose = (scene: GraphNode) => {
  const root = scene.findByName('root')!;
  const legs = ['L', 'R'].map(side => {
    const bones = ['Thigh', 'Knee', 'Shin', 'Foot'].map(name => scene.findByName(name + side)!);
    return { bones, saved: bones.map(() => new Quat()) };
  });
  const upper = new Vec3(),
    lower = new Vec3(),
    ankle = new Vec3();
  const rotation = new Quat();
  const rotations = Array.from({ length: 4 }, () => new Quat());
  const position = new Vec3();
  return {
    /** 내리막에서는 뒤에 남은 발이 높은 단에 있습니다. 공중에서 옮기는 발만 앞코가 걸리지 않게 더 듭니다. */
    apply: (phase: number, grade: number) => {
      position.copy(root.getLocalPosition());
      const steepness = Math.abs(grade);
      const drop = steepness * 0.11;
      for (const [i, { bones, saved }] of legs.entries()) {
        const [thigh, knee, shin, foot] = bones;
        bones.forEach((bone, j) => saved[j].copy(bone.getLocalRotation()));
        upper.copy(thigh.getPosition());
        lower.copy(shin.getPosition());
        ankle.copy(foot.getPosition());
        const step = (phase + i * 0.5) % 1;
        const swing = step < 0.5 ? 0 : Math.sin(step * 2 * Math.PI) ** 2;
        const offset = math.clamp(ankle.z + 0.02, -0.14, 0.14);
        // 달릴 때 이미 펴진 다리를 더 뻗으면 무릎이 갑자기 잠기므로 최소한의 굽힘을 남깁니다.
        const lift = Math.max(0.008 * steepness, drop + grade * offset) + steepness * swing * 0.1;
        upper.sub2(lower, upper);
        lower.sub2(ankle, lower);
        const angle = solveLeg(upper, lower, 0, lift, 0);
        const flex = angle.shin - angle.thigh;
        // 변경 전의 좌표계로 네 관절의 회전을 모두 구한 뒤 한꺼번에 적용합니다.
        bend(thigh, pitch(angle.thigh, rotation), rotations[0]);
        bend(knee, pitch(flex * 0.45, rotation), rotations[1]);
        bend(shin, pitch(flex, rotation), rotations[2]);
        bend(foot, pitch(-angle.shin, rotation), rotations[3]);
        bones.forEach((bone, j) => bone.setLocalRotation(rotations[j]));
      }
      root.setLocalPosition(position.x, position.y - drop, position.z);
    },
    /** 다음 프레임에 보정이 누적되지 않도록 평지 클립을 복원합니다. */
    restore: () => {
      root.setLocalPosition(position);
      for (const { bones, saved } of legs)
        bones.forEach((bone, j) => bone.setLocalRotation(saved[j]));
    },
  };
};
