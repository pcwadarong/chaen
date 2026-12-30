import { findCurrentSection } from '@/widgets/gallery-room/model/find-current-section';

const at = (...tops: number[]) => tops.map(top => ({ top }));

describe('findCurrentSection', () => {
  it('맨 위에 있으면, 다음 묶음이 함께 보여도 첫 묶음이어야 한다', () => {
    expect(findCurrentSection(at(0, 200, 400), 1000, 0, 0)).toBe(0);
  });

  it('묶음의 시작이 기준선을 지나면, 그 묶음이어야 한다', () => {
    expect(findCurrentSection(at(-900, 360, 2000), 1000, 3000, 900)).toBe(0);
    expect(findCurrentSection(at(-920, 340, 1980), 1000, 3000, 920)).toBe(1);
  });

  it('끝까지 내리면, 짧은 마지막 묶음이어야 한다', () => {
    expect(findCurrentSection(at(-2000, -200, 800), 1000, 0, 2000)).toBe(2);
  });
});
