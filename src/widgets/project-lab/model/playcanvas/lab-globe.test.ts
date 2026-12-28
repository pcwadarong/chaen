// @vitest-environment node
import { Vec3 } from 'playcanvas';
import { expect, it } from 'vitest';

import { globeFrame } from '@/widgets/project-lab/model/playcanvas/lab-globe';

it('지구본을 기울여도 두 극의 축은 구와 황동 테 사이를 잇고 테의 평면 안에 있어야 한다', () => {
  const { axle, center, globe, hoop, radius, innerRadius } = globeFrame();
  const axis = globe.transformVector(Vec3.UP);
  const normal = hoop.transformVector(Vec3.UP);
  expect(axis.dot(normal)).toBeCloseTo(0);
  expect(axis.y).toBeCloseTo(Math.cos((23.5 * Math.PI) / 180));
  const offset = axle.clone().sub(center);
  expect(offset.clone().normalize().dot(axis)).toBeCloseTo(1);
  expect(offset.length()).toBeGreaterThan(radius);
  expect(offset.length()).toBeLessThan(innerRadius);
});
