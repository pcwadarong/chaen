/* @vitest-environment node */

import { GraphNode, Quat } from 'playcanvas';

import { createClosetMixer } from '@/entities/character/lib/closet-mixer';
import type { ClosetClip } from '@/entities/character/lib/playcanvas/closet-model';

/** X는 정규화한 발의 위상, Y는 동작마다 다른 상체 높이인 간단한 리그로 실제 믹서를 검사합니다. */
const rig = () => {
  const scene = new GraphNode();
  /** 길이가 다른 동작의 같은 지점에서 X 좌표가 일치하게 만듭니다. */
  const clip = (name: string, duration: number, y: number): ClosetClip => ({
    name,
    duration,
    tracks: [
      {
        path: 'translation',
        node: scene,
        times: new Float32Array([0, duration]),
        values: new Float32Array([0, y, 0, 1, y, 0]),
      },
    ],
  });
  const mixer = createClosetMixer({
    root: scene,
    parts: [],
    animations: [
      clip('idle', 3, 0),
      clip('walk', 1, 1),
      clip('run', 2 / 3, 2),
      clip('jump', 0.75, 3),
      clip('wave', 2, 4),
      clip('bench_down', 23 / 24, 5),
      clip('bench_up', 21 / 24, 6),
    ],
  });
  return { position: scene.getLocalPosition(), pose: mixer.pose };
};

describe('createClosetMixer', () => {
  it('착석이나 기립이 마지막 키에 도달해도 첫 자세로 되감기지 않아야 한다', () => {
    const { position, pose } = rig();
    pose('bench_down', 23 / 24, 0);
    expect(position.x).toBeCloseTo(1);
    pose('bench_up', 21 / 24 + 0.01, 0);
    expect(position.x).toBeCloseTo(1);
  });

  it('가벼운 달리기가 없는 의상은 전력 질주와 같은 위상의 옷 변형을 사용해야 한다', () => {
    const { position, pose } = rig();
    pose('jog', 1 / 3, 0);
    expect(position.x).toBeCloseTo(0.5);
    expect(position.y).toBeCloseTo(2);
    pose('run', 0.5, 0.02);
    expect(position.x).toBeCloseTo(0.75);
  });

  it('걷기에서 달리기로 전환해 주기 경계를 지나도 두 동작이 새 발의 위상을 함께 따라가야 한다', () => {
    const { position, pose } = rig();
    pose('walk', 0.9, 0);
    pose('run', 0.05 * (2 / 3), 0.045);
    expect(position.x).toBeCloseTo(0.05);
    expect(position.y).toBeCloseTo(1.5);
    pose('run', 0.15 * (2 / 3), 0.045);
    expect(position.x).toBeCloseTo(0.15);
    expect(position.y).toBeCloseTo(2);
  });

  it('걷다 달리기 시작한 직후 다시 걸으면 섞이던 비율에서부터 달리기 동작이 줄어야 한다', () => {
    const { position, pose } = rig();
    pose('walk', 0, 0);
    pose('run', 0.2 * (2 / 3), 0.036);
    expect(position.y).toBeCloseTo(1.4);
    pose('walk', 0.25, 0.009);
    expect(position.x).toBeCloseTo(0.25);
    expect(position.y).toBeCloseTo(1.3);
    pose('walk', 0.3, 0.03);
    expect(position.y).toBeCloseTo(1);
  });

  it('마을에서 대기로 전환 중 편집기를 열면 첫 미리보기부터 대기 자세만 보여야 한다', () => {
    const { position, pose } = rig();
    pose('walk', 0, 0);
    pose('idle', 0.1, 0.01);
    pose('idle', 1.5, 0);
    expect(position.x).toBeCloseTo(0.5);
    expect(position.y).toBeCloseTo(0);
    pose('wave', 0.5, 0);
    expect(position.x).toBeCloseTo(0.25);
    expect(position.y).toBeCloseTo(4);
  });

  it('걸음 전환 도중 점프하면 두 걸음의 마지막 자세에서 점프 클립의 시각으로 이어져야 한다', () => {
    const { position, pose } = rig();
    pose('run', 0, 0);
    pose('walk', 0.2, 0.045);
    expect(position.x).toBeCloseTo(0.2);
    expect(position.y).toBeCloseTo(1.5);
    pose('jump', 0.45, 0.045);
    expect(position.x).toBeCloseTo(0.4);
    expect(position.y).toBeCloseTo(2.25);
    pose('jump', 0.6, 0.06);
    expect(position.x).toBeCloseTo(0.8);
    expect(position.y).toBeCloseTo(3);
  });

  it('한 동작에만 있는 관절 키는 다른 동작으로 넘어가는 동안 기본 자세로 돌아와야 한다', () => {
    const root = new GraphNode();
    const joint = new GraphNode();
    root.addChild(joint);
    const target = new Quat().setFromEulerAngles(0, 90, 0);
    const mixer = createClosetMixer({
      root,
      parts: [],
      animations: [
        { name: 'idle', duration: 1, tracks: [] },
        {
          name: 'wave',
          duration: 1,
          tracks: [
            {
              node: joint,
              path: 'rotation',
              times: new Float32Array([0, 1]),
              values: new Float32Array([0, 0, 0, 1, ...target.toArray()]),
            },
          ],
        },
      ],
    });
    mixer.pose('wave', 0.5, 0);
    expect(joint.getLocalRotation().getEulerAngles().y).toBeCloseTo(45);
    mixer.pose('idle', 0, 0.045);
    expect(joint.getLocalRotation().getEulerAngles().y).toBeCloseTo(22.5);
    mixer.pose('idle', 0, 0.045);
    expect(joint.getLocalRotation().equals(Quat.IDENTITY)).toBe(true);
  });
});
