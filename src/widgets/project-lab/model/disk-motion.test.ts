/* @vitest-environment node */
import { describe, expect, it } from 'vitest';

import {
  createDiskMotion,
  DISK_SCALE,
  diskLayout,
  diskPose,
} from '@/widgets/project-lab/model/disk-motion';

it.each([
  { count: 0, rows: 0, slots: [] },
  { count: 1, rows: 1, slots: [6] },
  { count: 2, rows: 1, slots: [6, 7] },
  { count: 3, rows: 2, slots: [4, 6, 7] },
  { count: 4, rows: 2, slots: [4, 5, 6, 7] },
  { count: 5, rows: 3, slots: [2, 4, 5, 6, 7] },
  { count: 6, rows: 3, slots: [2, 3, 4, 5, 6, 7] },
  { count: 7, rows: 4, slots: [0, 2, 3, 4, 5, 6, 7] },
  { count: 8, rows: 4, slots: [0, 1, 2, 3, 4, 5, 6, 7] },
])(
  '프로젝트가 $count개면 꽂이는 앞쪽 $rows단만 쓰고 맨 뒷줄 오른쪽만 빌 수 있다',
  ({ count, rows, slots }) => {
    expect(diskLayout(count)).toEqual({ rows, slots });
  },
);

const tray = Array.from({ length: 8 }, (_, i) => ({ id: String(i) }));

describe('연구실 디스켓', () => {
  it.each(tray.map((_, i) => i))(
    '꽂이 %i번에서 올라온 디스켓은 입구 앞에서 수평이 된 다음 같은 높이로 들어가야 한다',
    index => {
      const home = diskPose(index, 0);
      expect(home.x + 0.67 * DISK_SCALE).toBeLessThan(-1.88);
      expect(home.x - 0.67 * DISK_SCALE).toBeGreaterThan(-5);
      expect(home.y + 0.68 * DISK_SCALE).toBeLessThan(2.11);
      const lift = diskPose(index, 0.085);
      expect(lift.y - home.y).toBeGreaterThan(0.15);
      expect(lift.z - home.z).toBeLessThan(0.1);
      expect(diskPose(index, 0.23).y).toBeGreaterThan(home.y + 0.5);
      expect(diskPose(index, 0.23).z).toBeGreaterThan(home.z + 0.4 * DISK_SCALE);
      expect(diskPose(index, 0.39).y).toBeLessThan(4.5);
      const drive = createDiskMotion();
      expect(drive.step(1.6, tray, index, false).loaded).toBe(index);
      expect(drive.step(1.1, tray, -1, false).loaded).toBe(-1);
      for (const progress of [0.71, 0.8, 0.95, 1]) {
        const pose = diskPose(index, progress);
        expect(pose.x).toBeCloseTo(0);
        expect(pose.pitch).toBeCloseTo(-Math.PI / 2);
        expect(pose.y).toBeCloseTo(1.225);
        expect(pose.yaw).toBeCloseTo(0);
        expect(pose.roll).toBeCloseTo(0);
      }
      expect(diskPose(index, 0.71).z - 0.68 * DISK_SCALE).toBeGreaterThan(0.18);
      const edge = diskPose(index, 1).z + 0.68 * DISK_SCALE;
      expect(edge).toBeGreaterThan(0.18);
      expect(edge).toBeLessThan(0.26);
    },
  );
  it('첫 선택은 삽입이 끝난 뒤에만 읽고, 교체하면 먼저 원래 칸까지 꺼내야 한다', () => {
    const drive = createDiskMotion();
    expect(drive.step(1, tray, 0, false).loaded).toBe(-1);
    expect(drive.step(0.58, tray, 0, false).loaded).toBe(0);
    expect(drive.step(0.52, tray, 1, false)).toMatchObject({ index: 0, progress: 0.5, loaded: -1 });
    expect(drive.step(0.54, tray, 1, false)).toMatchObject({ index: 1, loaded: -1 });
    expect(drive.step(1.56, tray, 1, false).loaded).toBe(1);
    expect(drive.step(1.05, tray, -1, false)).toMatchObject({ index: -1, progress: 0, loaded: -1 });
  });
  it('삽입 중 선택을 바꾸면 그 자리에서 되돌아가며 마지막 선택만 읽어야 한다', () => {
    const drive = createDiskMotion();
    drive.step(0.785, tray, 2, false);
    expect(drive.step(0.26, tray, 1, false).progress).toBeCloseTo(0.25);
    expect(drive.step(2, tray, 0, false).loaded).toBe(0);
  });
  it('목록이 같으면 읽은 상태를 유지하고 꽂이 내용이 바뀌면 같은 번호도 새로 삽입해야 한다', () => {
    const drive = createDiskMotion();
    drive.step(2, tray, 2, false);
    expect(
      drive.step(
        0,
        tray.map(item => ({ ...item })),
        2,
        false,
      ).loaded,
    ).toBe(2);
    expect(drive.step(0, [...tray].reverse(), 2, false)).toMatchObject({ loaded: -1, progress: 0 });
    expect(drive.step(2, [], 2, false).loaded).toBe(-1);
  });
  it('동작 줄이기 설정이면 대기 없이 삽입, 교체, 꺼내기를 끝내야 한다', () => {
    const drive = createDiskMotion();
    for (const index of [2, 0, -1]) expect(drive.step(0, tray, index, true).loaded).toBe(index);
  });
});

it('빈 칸에 다음 페이지가 들어와도 이미 읽은 디스켓을 다시 넣지 않아야 한다', () => {
  const drive = createDiskMotion();
  expect(drive.step(2, tray.slice(0, 1), 0, false).loaded).toBe(0);
  expect(drive.step(0, tray, 0, false).loaded).toBe(0);
});

it('카메라에서 본 겹쳐 꽂은 이름표가 앞 디스켓에 가려지지 않아야 한다', () => {
  for (const pitch of [0.28, 0.35, 0.42]) {
    const project = (y: number, z: number) => y * Math.cos(pitch) - z * Math.sin(pitch);
    for (let i = 0; i < 6; i += 1) {
      const back = diskPose(i, 0);
      const front = diskPose(i + 2, 0);
      // 종이가 위에 오도록 반 바퀴 돌렸으므로 카메라 쪽에서 본 기울기는 반대입니다.
      const up = Math.cos(back.pitch) * DISK_SCALE;
      const depth = -Math.sin(back.pitch) * DISK_SCALE;
      expect(
        project(back.y + 0.253 * up - 0.04 * depth, back.z + 0.253 * depth + 0.04 * up),
      ).toBeGreaterThan(project(front.y + 0.68 * up, front.z + 0.68 * depth));
    }
  }
});
it('아홉 번째 프로젝트는 다음 꽂이로 넘기기 전에는 선택되지 않아야 한다', () => {
  const drive = createDiskMotion();
  expect(drive.step(2, [...tray, { id: 'outside' }], 8, false).loaded).toBe(-1);
});
