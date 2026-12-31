/* @vitest-environment node */

import { VILLAGE_BRIDGES } from '@/widgets/village/model/village-bridges';
import { floorAt } from '@/widgets/village/model/village-floor';
import { footingAt } from '@/widgets/village/model/village-footing';
import { heightAt } from '@/widgets/village/model/village-ground';
import {
  LEDGE_STAIRS,
  VILLAGE_LEDGES,
  VILLAGE_PLAZA,
  VILLAGE_SPAWN,
} from '@/widgets/village/model/village-map';

/** 그 자리의 가장 높은 바닥에 선 사람입니다. */
const standAt = (x: number, z: number) => ({ x, y: floorAt(x, z), z });

describe('footingAt', () => {
  it('어귀의 흙길은 잔디 발소리가 나고 광장에 들어서면 돌 발소리로 바뀌어야 한다', () => {
    expect(footingAt(standAt(VILLAGE_SPAWN.x, VILLAGE_SPAWN.z))).toBe('grass');
    expect(footingAt(standAt(VILLAGE_PLAZA.x, VILLAGE_PLAZA.z))).toBe('stone');
  });

  it('광장을 벗어난 풀밭이라면, 잔디로 알려야 한다', () => {
    const z = VILLAGE_PLAZA.z + VILLAGE_PLAZA.radius + 2;

    expect(footingAt(standAt(-4, z))).toBe('grass');
  });

  it.each(VILLAGE_BRIDGES)(
    '다리($x, $z) 위라면 나무로, 그 밑이라면 물로 알려야 한다',
    ({ x, z }) => {
      expect(footingAt(standAt(x, z))).toBe('wood');
      expect(footingAt({ x, y: heightAt(x, z), z })).toBe('water');
    },
  );

  it('갤러리 문 앞 계단참은 돌이고, 양옆의 풀밭은 잔디여야 한다', () => {
    const { front, x } = VILLAGE_LEDGES[1];

    expect(footingAt(standAt(x, front - 1.3))).toBe('stone');
    expect(footingAt(standAt(x + 5, front - 1.3))).toBe('grass');
  });

  it.each(VILLAGE_LEDGES)('돌계단을 오르는 중이라면, 돌로 알려야 한다', ({ front }) => {
    expect(footingAt(standAt(LEDGE_STAIRS.x, front + LEDGE_STAIRS.run / 2))).toBe('stone');
  });
});
