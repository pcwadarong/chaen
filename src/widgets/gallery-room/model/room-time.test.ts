/* @vitest-environment node */

import { resolveRoomTime } from '@/widgets/gallery-room/model/room-time';

describe('resolveRoomTime', () => {
  it.each([
    [3, 'evening'],
    [4, 'dawn'],
    [6, 'dawn'],
    [7, 'morning'],
    [15, 'morning'],
    [16, 'sunset'],
    [18, 'sunset'],
    [19, 'evening'],
    [23, 'evening'],
    [0, 'evening'],
  ])('방문자의 시계가 %s시이면, %s의 빛이어야 한다', (hour, time) => {
    expect(resolveRoomTime(hour)).toBe(time);
  });

  it('주소로 때를 고르면, 시계와 상관없이 그 때여야 한다', () => {
    expect(resolveRoomTime(12, 'evening')).toBe('evening');
  });

  it('주소의 때가 정해 둔 때가 아니면, 무시하고 시계를 따라야 한다', () => {
    expect(resolveRoomTime(12, 'noon')).toBe('morning');
    expect(resolveRoomTime(12, null)).toBe('morning');
  });
});
