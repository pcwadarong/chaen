// @vitest-environment node
import { Quat, Vec3 } from 'playcanvas';
import { expect, it } from 'vitest';

import { bookPose } from '@/widgets/project-lab/model/playcanvas/lab-shelf-books';

it('곡면 책장에서 책을 기울여도 표지와 금박이 책등의 같은 축을 따라야 한다', () => {
  const { at, turn } = bookPose([1, 2, 3], -67, 10);
  const rotation = new Quat().setFromEulerAngles(...turn);
  const rise = new Vec3(...at(0, 0.55, 0)).sub(new Vec3(...at(0, 0, 0)));
  expect(rise.normalize().dot(rotation.transformVector(Vec3.UP))).toBeCloseTo(1);
  const outward = rotation.transformVector(new Vec3(0, 0, 1));
  expect(outward.y).toBeCloseTo(0);
  expect(outward.dot(rise)).toBeCloseTo(0);
});
