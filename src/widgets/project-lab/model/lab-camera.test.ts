// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { DISK_RACK } from '@/widgets/project-lab/model/disk-motion';
import { LAB_ENTRY, resolveLabView } from '@/widgets/project-lab/model/lab-camera';
import { DESK, LAB_DOORWAY } from '@/widgets/project-lab/model/lab-walk';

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
  it('처음 들어오면 망원경의 대물렌즈 전체와 그 위로 하늘이 보여야 한다', () => {
    const v = resolveLabView(entrance, aspect, look, 0);
    const lens = project(v, aspect, -5.22, 6.8, -4.04);
    expect(Math.abs(lens.x)).toBeLessThan(0.97);
    expect(lens.y).toBeLessThan(0.88);
  });
  it('책상에서 꽂이에 담긴 여덟 장의 디스켓이 모두 화면 안에 보여야 한다', () => {
    const v = resolveLabView(entrance, aspect, look, 1);
    expect(DISK_RACK).toHaveLength(8);
    for (const d of DISK_RACK) {
      const p = project(
        v,
        aspect,
        DESK.x + (d.x - 0.68) * DESK.scale,
        DESK.y + d.y * DESK.scale,
        DESK.z + d.z * DESK.scale,
      );
      expect(Math.abs(p.x)).toBeLessThan(0.99);
      expect(Math.abs(p.y)).toBeLessThan(0.77);
    }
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
