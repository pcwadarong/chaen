/* @vitest-environment node */
import { expect, it } from 'vitest';

import { roomContact } from '@/widgets/gallery-room/model/playcanvas/room-contact';

it('원형 화분과 돌아간 의자 밑에서 그늘이 가장 짙고 가구 바깥에서 부드럽게 사라져야 한다', () => {
  const shade = roomContact([
    { radius: 0.3, x: -1, z: -1 },
    { halfX: 1, halfZ: 0.2, rotationY: Math.PI / 2, x: 1, z: 1 },
  ]);

  expect(shade(-1, -1)).toBeGreaterThan(shade(-1.3, -1));
  expect(shade(-1.3, -1)).toBeGreaterThan(shade(-1.45, -1));
  expect(shade(1, 1.85)).toBeGreaterThan(0);
  expect(shade(1.85, 1)).toBe(0);
  expect(shade(0, 0)).toBe(0);
});
