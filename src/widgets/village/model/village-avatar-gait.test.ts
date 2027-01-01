/* @vitest-environment node */
import { readFile } from 'node:fs/promises';

import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { type Quaternion, type SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { AVATAR_SCALE } from '@/entities/character/lib/avatar-motion';
import { createStairPose, fitGait } from '@/entities/character/lib/closet-gait';
import { createClosetMixer } from '@/entities/character/lib/closet-mixer';
import { closetModel } from '@/entities/character/model/closet';
import { VILLAGE_PACE } from '@/widgets/village/model/village-walk';

/** 실제 배포본의 스킨과 키를 로드하되 Node에서 디코딩할 필요가 없는 재질은 빼 둡니다. */
const loadFigure = async () => {
  const glb = await readFile('public' + closetModel('00').url);
  const end = 20 + glb.readUInt32LE(12);
  const json = JSON.parse(glb.toString('utf8', 20, end));
  for (const mesh of json.meshes)
    for (const primitive of mesh.primitives) delete primitive.material;
  glb.fill(32, 20, end).write(JSON.stringify(json), 20, end - 20);
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '');
};

it.each(['walk', 'jog', 'run', 'transition'] as const)(
  '%s 한 주기 내내 밑창이 지면을 뚫지 않고 관절이 연속으로 움직여야 한다',
  async name => {
    const { scene, animations } = await loadFigure();
    const scale = AVATAR_SCALE;
    fitGait(scene, animations, VILLAGE_PACE, scale);
    const mixer = createClosetMixer(scene, animations);
    const shoe = scene.getObjectByName('shoes_chestnut') as SkinnedMesh;
    const vertex = new Vector3();
    const joints = ['ThighL', 'ShinL', 'FootL', 'HandL', 'ThighR', 'ShinR', 'FootR', 'HandR'].map(
      bone => scene.getObjectByName(bone)!,
    );
    // 발을 모으면 신발 안쪽이 중심선을 넘을 수 있어, 대기 자세에서 정점의 좌우를 고정합니다.
    scene.updateMatrixWorld(true);
    const sides = Array.from({ length: shoe.geometry.attributes.position.count }, (_, j) =>
      shoe.getVertexPosition(j, vertex).applyMatrix4(shoe.matrixWorld).x > 0 ? 0 : 1,
    );
    const ankles = ['FootL', 'FootR'].map(bone => scene.getObjectByName(bone)!);
    let last: Quaternion[] = [];
    // 좌우 각각 처음 지면을 밟은 정점을 고정해, 밑창에서 가장 낮은 위치가 바뀌어도 같은 점을 비교합니다.
    const contact = [-1, -1];
    // 발이 구를 때 접점도 바뀌므로 매 구간의 가장 낮은 정점이 직전 프레임보다 얼마나 움직였는지 더합니다.
    const previousZ = new Float64Array(sides.length);
    const slip = [0, 0];
    const samples = Array.from({ length: 97 }, (_, i) => {
      const phase = i / 96;
      if (name !== 'run') mixer.pose('walk', phase, 0);
      if (name !== 'walk')
        mixer.pose(
          name === 'jog' ? 'jog' : 'run',
          (phase * 2) / 3,
          name === 'transition' ? 0.045 : 0,
        );
      scene.updateMatrixWorld(true);
      for (const [index, prev] of last.entries())
        expect(prev.angleTo(joints[index].quaternion)).toBeLessThan(Math.PI / 9);
      last = joints.map(j => j.quaternion.clone());
      const low = [Infinity, Infinity];
      const drift = [0, 0];
      const x = [0, 0];
      const z = [0, 0];
      for (let j = 0; j < shoe.geometry.attributes.position.count; j++) {
        shoe.getVertexPosition(j, vertex).applyMatrix4(shoe.matrixWorld).multiplyScalar(scale);
        const side = sides[j];
        if (vertex.y < low[side]) {
          low[side] = vertex.y;
          drift[side] = vertex.z - previousZ[j] + VILLAGE_PACE.walk.stride / 96;
          if (i === side * 48) contact[side] = j;
        }
        previousZ[j] = vertex.z;
      }
      if (i > 0) {
        const stance = i <= 48 ? 0 : 1;
        slip[stance] += Math.abs(drift[stance]);
      }
      for (const [side, index] of contact.entries()) {
        if (index < 0) continue;
        shoe.getVertexPosition(index, vertex).applyMatrix4(shoe.matrixWorld).multiplyScalar(scale);
        x[side] = vertex.x;
        z[side] = vertex.z;
      }
      const feet = ankles.map(ankle => ankle.getWorldPosition(new Vector3()).multiplyScalar(scale));
      // 두 신발이 지나칠 때는 가장 넓은 털부츠(약 15.4cm)가 들어갈 폭을 남깁니다.
      if (Math.abs(feet[0].z - feet[1].z) < 0.1)
        expect(feet[0].x - feet[1].x).toBeGreaterThan(0.155);
      return { low, x, z, feet };
    });
    mixer.dispose();
    const floor = samples.map(s => Math.min(...s.low));
    expect(Math.min(...floor)).toBeGreaterThan(-0.0015);
    if (name === 'transition') return;
    if (name === 'run') expect(Math.max(...floor)).toBeGreaterThan(0.025);
    if (name === 'walk') {
      // 한 발로 체중을 받는 반 주기 내내 바닥에 닿고, 가운데 구간에서는 밑창이 바닥에 고정됩니다.
      expect(Math.max(...floor)).toBeLessThan(0.003);
      expect(Math.max(...slip)).toBeLessThan(0.001);
      for (const side of [0, 1]) {
        const at = (i: number) => samples[(side * 48 + i) % 96];
        for (let i = 0; i <= 48; i++) expect(at(i).low[side]).toBeLessThan(0.003);
        for (let i = 13; i <= 30; i++) {
          const travel = (VILLAGE_PACE.walk.stride * (i - 13)) / 96;
          expect(Math.abs(at(i).z[side] - at(13).z[side] + travel)).toBeLessThan(0.001);
        }
        expect(at(72).low[side]).toBeGreaterThan(0.025);
      }
    }
    expect(samples[96].z[0]).toBeCloseTo(samples[0].z[0], 5);
    const { stride } = VILLAGE_PACE[name];
    for (const side of [0, 1]) {
      const start = side * 48;
      const step = Math.abs(samples[start].feet[side].x);
      expect(step).toBeGreaterThan(0.058);
      expect(step).toBeLessThan(name === 'walk' ? 0.076 : 0.068);
      for (let i = 0; i <= 6; i++) {
        const sample = samples[start + i];
        expect(Math.abs(sample.x[side] - samples[start].x[side])).toBeLessThan(0.001);
        expect(Math.abs(sample.low[side])).toBeLessThan(0.002);
        expect(Math.abs(sample.z[side] - samples[start].z[side] + (stride * i) / 96)).toBeLessThan(
          0.003,
        );
      }
    }
  },
);

it('걷기는 원본의 좌우 리듬을 유지하면서 발을 내려놓을 때 상하로 튀거나 발이 급히 꺾이지 않아야 한다', async () => {
  const { scene, animations } = await loadFigure();
  fitGait(scene, animations, VILLAGE_PACE, AVATAR_SCALE);
  const mixer = createClosetMixer(scene, animations);
  const head = scene.getObjectByName('Head')!;
  const feet = ['L', 'R'].map(side => ({
    ankle: scene.getObjectByName('Foot' + side)!,
    toe: scene.getObjectByName('Toe' + side)!,
  }));
  const samples = Array.from({ length: 96 }, (_, i) => {
    mixer.pose('walk', i / 96, 0);
    return {
      head: head.getWorldPosition(new Vector3()).multiplyScalar(AVATAR_SCALE),
      feet: feet.map(({ ankle, toe }) => {
        const origin = ankle.getWorldPosition(new Vector3());
        const direction = toe.getWorldPosition(new Vector3()).sub(origin);
        return {
          x: origin.x * AVATAR_SCALE,
          z: origin.z * AVATAR_SCALE,
          yaw: Math.atan2(direction.x, direction.z),
        };
      }),
    };
  });
  mixer.dispose();
  const range = (values: number[]) => Math.max(...values) - Math.min(...values);
  const sway = range(samples.map(s => s.head.x));
  expect(sway).toBeCloseTo(0.032, 3);
  expect(range(samples.map(s => s.head.y))).toBeLessThan(0.016);
  for (const side of [0, 1]) {
    // 한 주기를 48등분해 접지 직전과 직후의 전후 이동량 차이를 비교합니다. 루프 경계도 포함합니다.
    const z = samples.filter((_, i) => i % 2 === 0).map(s => s.feet[side].z);
    const changes = z.map((v, i) => Math.abs(z.at(i - 1)! - 2 * v + z[(i + 1) % z.length]));
    expect(Math.max(...changes)).toBeLessThan(0.017);
    expect(range(samples.map(s => s.feet[side].x))).toBeLessThan(0.008);
    expect(Math.abs(samples[side * 48].feet[side].yaw)).toBeLessThan((1.6 * Math.PI) / 180);
  }
});

it('오르막은 앞발, 내리막은 뒷발을 높이고 계단에서 벗어나면 평지 자세가 그대로 남아야 한다', async () => {
  const { scene, animations } = await loadFigure();
  fitGait(scene, animations, VILLAGE_PACE, AVATAR_SCALE);
  const mixer = createClosetMixer(scene, animations);
  const stairs = createStairPose(scene);
  const ankles = ['FootL', 'FootR'].map(name => scene.getObjectByName(name)!);
  const feet = () => ankles.map(ankle => ankle.getWorldPosition(new Vector3()));
  for (const grade of [0.56, -0.56]) {
    for (let i = 0; i < 96; i++) {
      const phase = i / 96;
      mixer.pose('walk', phase, 0);
      const original = feet();
      stairs.apply(phase, grade);
      const [left, right] = feet();
      if (i === 0) expect((left.y - right.y) * Math.sign(grade)).toBeGreaterThan(0.09);
      if (i === 72) expect(left.y - original[0].y).toBeGreaterThan(0.025);
      expect(Number.isFinite(left.y + right.y)).toBe(true);
      stairs.restore();
      expect(feet()).toEqual(original);
    }
  }
  mixer.dispose();
});

it.each(['walk', 'jog', 'run'] as const)(
  '계단에서 %s 자세의 발이 공중에서도 갑자기 반대쪽으로 꺾이지 않아야 한다',
  async name => {
    const { scene, animations } = await loadFigure();
    fitGait(scene, animations, VILLAGE_PACE, AVATAR_SCALE);
    const mixer = createClosetMixer(scene, animations);
    const stairs = createStairPose(scene);
    const leg = ['ThighL', 'ShinL', 'FootL'].map(name => scene.getObjectByName(name)!);
    for (const grade of [0.61, -0.61]) {
      const prev = leg.map(b => b.quaternion.clone());
      for (let i = 0; i <= 96; i++) {
        const phase = (i % 96) / 96;
        mixer.pose(name, name === 'walk' ? phase : (phase * 2) / 3, 0);
        stairs.apply(phase, grade);
        leg.forEach((joint, j) => {
          if (i) expect(prev[j].angleTo(joint.quaternion)).toBeLessThan(0.32);
          prev[j].copy(joint.quaternion);
        });
        stairs.restore();
      }
    }
    mixer.dispose();
  },
);

it('걸을 때 골반과 어깨가 반대로 돌고, 지지발 위로 체중이 옮겨지면 어깨선이 기울어도 시선은 안정돼야 한다', async () => {
  const { scene, animations } = await loadFigure();
  fitGait(scene, animations, VILLAGE_PACE, AVATAR_SCALE);
  const mixer = createClosetMixer(scene, animations);
  /** 부모 관절의 회전을 포함한 위치로 좌우 관절을 잇는 선의 방향을 잽니다. */
  const point = (name: string) => scene.getObjectByName(name)!.getWorldPosition(new Vector3());
  const head = scene.getObjectByName('Head')!;
  mixer.pose('walk', 0, 0);
  const facing = head.getWorldQuaternion(head.quaternion.clone());
  for (const side of [1, -1]) {
    const contact = side === 1 ? 0 : 0.5;
    mixer.pose('walk', contact, 0);
    const hips = point('ThighL').sub(point('ThighR'));
    const shoulders = point('UpperArmL').sub(point('UpperArmR'));
    expect(side * hips.z).toBeGreaterThan(0);
    expect(side * Math.atan2(shoulders.z, shoulders.x)).toBeLessThan((-6 * Math.PI) / 180);
    mixer.pose('walk', contact + 0.25, 0);
    const tilt = point('UpperArmL').sub(point('UpperArmR'));
    const torso = point('Neck').sub(point('Hips'));
    expect(side * Math.atan2(tilt.y, tilt.x)).toBeLessThan((-2 * Math.PI) / 180);
    expect(Math.atan2(torso.z, torso.y)).toBeGreaterThan((1.5 * Math.PI) / 180);
    expect(head.getWorldQuaternion(head.quaternion.clone()).angleTo(facing)).toBeLessThan(
      (2 * Math.PI) / 180,
    );
  }
  mixer.dispose();
});
