// @vitest-environment node
import { Ray, Vec3 } from 'playcanvas';
import { describe, expect, it } from 'vitest';

import { DISK_RACK } from '@/widgets/project-lab/model/disk-motion';
import {
  LAB_ENTRY,
  resolveLabView,
  stepMonitorFocus,
} from '@/widgets/project-lab/model/lab-camera';
import { DESK, DESKTOP, LAB_DOORWAY } from '@/widgets/project-lab/model/lab-walk';
import { isOnDesk } from '@/widgets/project-lab/model/playcanvas/lab-pick';

const entrance = { x: 0, y: 0, z: LAB_ENTRY.z };
const look = { pitch: LAB_ENTRY.pitch, yaw: 0, zoom: 1 };
/** 첫 시점에서 물체가 화면 중심으로부터 얼마나 떨어져 보이는지 반폭·반높이 단위로 계산합니다. */
const project = (
  v: ReturnType<typeof resolveLabView>,
  aspect: number,
  x: number,
  y: number,
  z: number,
) => {
  const dz = (z - v.z) * Math.cos(v.yaw) + (x - v.x) * Math.sin(v.yaw);
  const dy = y - v.y;
  const h =
    (v.distance - dz * Math.cos(v.pitch) - dy * Math.sin(v.pitch)) *
    Math.tan((v.fov * Math.PI) / 360);
  return {
    x: ((x - v.x) * Math.cos(v.yaw) - (z - v.z) * Math.sin(v.yaw)) / (aspect * h),
    y: (dy * Math.cos(v.pitch) - dz * Math.sin(v.pitch)) / h,
  };
};

describe.each([16 / 9, 390 / 844])('연구실 화면 비율 %s', aspect => {
  it('입구에서 시야를 넓히면 망원경의 대물렌즈 전체와 그 위로 하늘이 보여야 한다', () => {
    const v = resolveLabView(entrance, aspect, { ...look, zoom: 0.5 }, 0);
    const lens = project(v, aspect, -5.22, 6.8, -4.04);
    expect(Math.abs(lens.x)).toBeLessThan(0.97);
    expect(lens.y).toBeLessThan(0.88);
  });
  it('책상까지 걸어가면 캐릭터가 입구보다 작아지지 않고 발과 컴퓨터가 함께 보여야 한다', () => {
    const atDesk = { x: DESK.x, y: 0, z: -0.7 };
    const first = resolveLabView(entrance, aspect, look, 0);
    const near = resolveLabView(atDesk, aspect, look, 0);
    const foot = project(near, aspect, atDesk.x, 0, atDesk.z);
    const head = project(near, aspect, atDesk.x, 1.4, atDesk.z);
    const startHeight =
      project(first, aspect, 0, 1.4, entrance.z).y - project(first, aspect, 0, 0, entrance.z).y;
    expect((head.y - foot.y) / 2).toBeCloseTo(aspect < 1 ? 0.22 : 0.28, 1);
    expect(head.y - foot.y).toBeCloseTo(startHeight, 2);
    expect(near.pitch).toBeCloseTo((11 * Math.PI) / 180, 2);
    expect(foot.y).toBeGreaterThan(-0.8);
    expect(Math.abs(project(near, aspect, DESKTOP.x, DESKTOP.y, DESKTOP.z).x)).toBeLessThan(0.8);
  });
  it('책상에서 꽂이에 담긴 여덟 장의 디스켓이 모두 화면 안에 보여야 한다', () => {
    const v = resolveLabView(entrance, aspect, look, 1);
    expect(DISK_RACK).toHaveLength(8);
    for (const d of DISK_RACK) {
      const p = project(
        v,
        aspect,
        DESKTOP.x + (d.x - 0.68) * DESKTOP.scale,
        DESKTOP.y + d.y * DESKTOP.scale,
        DESKTOP.z + d.z * DESKTOP.scale,
      );
      expect(Math.abs(p.x)).toBeLessThan(0.99);
      expect(Math.abs(p.y)).toBeLessThan(0.77);
    }
  });
  it('디스켓을 읽으면 브라운관이 중앙에서 커지고 테두리와 꺼내기 버튼도 보여야 한다', () => {
    const v = resolveLabView(entrance, aspect, look, 1, 1);
    /** 책상 좌표의 한 점을 실제 장면에 옮겨 화면에서의 위치를 구합니다. */
    const point = (x: number, y: number, z: number) =>
      project(
        v,
        aspect,
        DESKTOP.x + x * DESKTOP.scale,
        DESKTOP.y + y * DESKTOP.scale,
        DESKTOP.z + z * DESKTOP.scale,
      );
    const center = point(0, 3.19, 0.219);
    expect(Math.abs(center.x)).toBeLessThan(0.02);
    expect(Math.abs(center.y)).toBeLessThan(0.22);
    const left = point(-1.56, 3.19, 0.219);
    const right = point(1.56, 3.19, 0.219);
    // 짧은 변의 60~70% 안에 화면을 담아 양쪽에 물러날 여백을 남깁니다.
    const fraction = ((right.x - left.x) * Math.max(1, aspect)) / 2;
    expect(fraction).toBeGreaterThan(0.6);
    expect(fraction).toBeLessThan(0.7);
    for (const x of [-1.88, 1.88]) {
      const corner = point(x, 4.48, 0.13);
      expect(Math.abs(corner.x)).toBeLessThan(0.95);
      expect(corner.y).toBeLessThan(0.95);
    }
    expect(point(1.285, 0.725, 0.31).y).toBeGreaterThan(-1);
  });
  it('확대 중에는 모니터 테두리와 본체를 보호하고 본체 옆 빈 공간은 배경이어야 한다', () => {
    const v = resolveLabView(entrance, aspect, look, 1, 1);
    const r = v.distance * Math.cos(v.pitch);
    const eye = new Vec3(
      v.x + r * Math.sin(v.yaw),
      v.y + v.distance * Math.sin(v.pitch),
      v.z + r * Math.cos(v.yaw),
    );
    /** 모니터의 앞면을 기준으로 시점에서 책상을 향해 광선을 쏩니다. */
    const ray = (x: number, y: number) => {
      const point = new Vec3(
        DESKTOP.x + x * DESKTOP.scale,
        DESKTOP.y + y * DESKTOP.scale,
        DESKTOP.z + 0.13 * DESKTOP.scale,
      );
      return new Ray(eye, point.sub(eye).normalize());
    };
    expect(isOnDesk(ray(1.8, 3.2), true)).toBe(true);
    expect(isOnDesk(ray(0, 1), true)).toBe(true);
    expect(isOnDesk(ray(2.03, 3), true)).toBe(false);
    expect(isOnDesk(ray(2.03, 3), false)).toBe(true);
  });
  it('앞쪽 벽에 서도 발이 화면 아래로 나가지 않아야 한다', () => {
    const walker = { x: 0, y: 0, z: 3.6 };
    const v = resolveLabView(walker, aspect, { ...look, pitch: 0.18 }, 0);
    expect(project(v, aspect, 0, 0, walker.z).y).toBeGreaterThan(-0.76);
  });
  it('문턱에 서면, 방을 정면으로 보고 문간의 끝까지 화면에 보여야 한다', () => {
    const v = resolveLabView({ x: 0, y: 0, z: LAB_DOORWAY.from }, aspect, look, 0);
    expect(v.yaw).toBeCloseTo(0);
    expect(project(v, aspect, 0, 0, LAB_DOORWAY.to).y).toBeGreaterThan(-1);
  });
});

it('모니터에 다가가다 꺼내면 현재 위치에서 돌아서고 양 끝에서는 더 움직이지 않아야 한다', () => {
  const halfway = stepMonitorFocus(0, true, 0.2, false);
  expect(halfway).toBeGreaterThan(0);
  expect(halfway).toBeLessThan(1);
  expect(stepMonitorFocus(halfway, false, 0.1, false)).toBeLessThan(halfway);
  expect(stepMonitorFocus(halfway, false, 1, false)).toBe(0);
  expect(stepMonitorFocus(halfway, true, 1, false)).toBe(1);
  expect(stepMonitorFocus(0, false, 0.1, false)).toBe(0);
  expect(stepMonitorFocus(1, true, 0.1, false)).toBe(1);
});

it('동작 줄이기를 켜면 삽입과 꺼내기 모두 한 프레임에 목표 시점에 도착해야 한다', () => {
  expect(stepMonitorFocus(0, true, 0, true)).toBe(1);
  expect(stepMonitorFocus(1, false, 0, true)).toBe(0);
});

it('상판에 놓인 CRT는 상판 높이 정도이고 키보드 앞에는 손을 놓을 여유가 있어야 한다', () => {
  // 본체 상단은 모니터 중심 3.08에 반높이 1.4를 더한 지점입니다.
  expect(4.48 * DESKTOP.scale).toBeLessThanOrEqual(DESK.y * 1.1);
  const gap = DESK.z + 3.3 * DESK.scale - (DESKTOP.z + 2.225 * DESKTOP.scale);
  expect(gap).toBeGreaterThan(0.08);
  expect(gap).toBeLessThan(0.25);
});
