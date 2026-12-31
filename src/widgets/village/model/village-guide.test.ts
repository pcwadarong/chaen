/* @vitest-environment node */

import {
  createRabbitJourney,
  nearGuide,
  rabbitStride,
  shouldDepart,
} from '@/widgets/village/model/village-guide';
import {
  GUIDE_SIGN,
  toPlace,
  VILLAGE_PLACES,
  VILLAGE_SPAWN,
} from '@/widgets/village/model/village-map';
import { pushOut } from '@/widgets/village/model/village-solids';
import { BODY_RADIUS } from '@/widgets/village/model/village-walk';

describe('입구 안내', () => {
  it('시작점에서 안내판에 닿고 지나치면 안내판 버튼이 사라져야 한다', () => {
    expect(nearGuide(VILLAGE_SPAWN)).toBe(true);
    expect(nearGuide({ ...VILLAGE_SPAWN, z: GUIDE_SIGN.z - 1 })).toBe(false);
  });

  it('캐릭터가 보이기 전이나 안내판 옆에서 조금 움직일 때는 토끼가 출발하지 않아야 한다', () => {
    const beyond = { x: VILLAGE_SPAWN.x, z: GUIDE_SIGN.z - 3 };
    const aside = { x: VILLAGE_SPAWN.x + 1, z: VILLAGE_SPAWN.z };
    expect(nearGuide(aside)).toBe(false);
    expect(shouldDepart(aside, true, false)).toBe(false);
    expect(shouldDepart({ ...GUIDE_SIGN, z: GUIDE_SIGN.z - 0.6 }, true, false)).toBe(false);
    expect(shouldDepart(beyond, false, false)).toBe(false);
    expect(shouldDepart(VILLAGE_SPAWN, false, true)).toBe(false);
    expect(shouldDepart(VILLAGE_SPAWN, true, true)).toBe(true);
    expect(shouldDepart(beyond, true, false)).toBe(true);
  });

  it('메뉴를 닫기 전까지 안내판 옆에 머물고 닫으면 사무실 문 안으로 들어가야 한다', () => {
    const step = createRabbitJourney();
    const first = step(0, false, false)!;
    let pose = first;
    for (let i = 0; i < 180; i++) pose = step(1 / 60, false, false)!;
    expect(pose.z).toBeGreaterThan(first.z);
    expect(pose.x).toBeGreaterThan(GUIDE_SIGN.x);
    expect(step(0.05, false, false)?.z).toBe(pose.z);
    for (let i = 0; i < 360; i++) pose = step(1 / 60, i === 0, false) ?? pose;
    const office = VILLAGE_PLACES.find(place => place.id === 'office')!;
    const local = toPlace(office, pose);
    expect(Math.abs(local.x - office.door.x)).toBeLessThan(office.door.halfWidth);
    expect(local.z).toBeLessThan(office.size.halfZ);
    expect(step(0.05, false, false)).toBeNull();
  });

  it('토끼가 마지막으로 뛰기 전에 사무실 문이 열리고, 토끼만 통과한 뒤 서서히 닫혀야 한다', () => {
    const step = createRabbitJourney();
    const office = VILLAGE_PLACES.find(place => place.id === 'office')!;
    const waiting = step(0, false, true)!;
    expect(waiting.doorOpen).toBe(0);
    const frames: (typeof waiting & { distance: number })[] = [];
    for (let i = 0; i < 360; i++) {
      const pose = step(1 / 60, i === 0, false);
      if (!pose) break;
      frames.push({ ...pose, distance: toPlace(office, pose).z - office.size.halfZ });
    }
    expect(step(0, false, false)).toBeNull();
    expect(frames.every(({ doorOpen }) => doorOpen >= 0 && doorOpen <= 1)).toBe(true);
    const opening = frames.findIndex(frame => frame.doorOpen > 0);
    const crossing = frames.findIndex(frame => frame.distance <= 0);
    const hidden = frames.findIndex(frame => !frame.visible);
    expect(opening).toBeGreaterThan(0);
    expect(frames[opening].doorOpen).toBeLessThan(1);
    expect(crossing).toBeGreaterThan(opening);
    const takeoffs = frames
      .slice(opening, crossing)
      .filter((frame, i) => frame.lift === 0 && frames[opening + i + 1].lift > 0);
    expect(takeoffs).toHaveLength(1);
    expect(hidden).toBeGreaterThan(crossing);
    expect(frames.slice(crossing - 1, hidden).every(frame => frame.doorOpen === 1)).toBe(true);
    const walker = pushOut(frames[crossing], BODY_RADIUS);
    expect(toPlace(office, walker).z).toBeCloseTo(office.size.halfZ + BODY_RADIUS);

    const closing = frames.slice(hidden);
    expect(closing.some(frame => frame.doorOpen > 0 && frame.doorOpen < 1)).toBe(true);
    expect(
      closing.every(
        (frame, i) => !frame.visible && (!i || frame.doorOpen <= closing[i - 1].doorOpen),
      ),
    ).toBe(true);
    expect(closing.at(-1)!.doorOpen).toBeLessThan(closing[0].doorOpen);
  });

  it('동작을 줄이면 안내판 옆에 정지하고 지나친 뒤에는 다시 나타나지 않아야 한다', () => {
    const step = createRabbitJourney();
    const still = step(0, false, true);
    expect(still?.waiting).toBe(true);
    expect(step(0.1, false, true)).toEqual(still);
    expect(step(0, true, true)).toBeNull();
    expect(step(0, false, false)).toBeNull();
  });

  it('안내판을 일찍 지나쳐도 토끼가 입구를 가로질러 되돌아오지 않아야 한다', () => {
    const step = createRabbitJourney();
    const start = step(0, false, false)!;
    let pose = start;
    for (let i = 0; i < 90; i++) pose = step(1 / 60, true, false) ?? pose;
    expect(pose.z).toBeLessThan(start.z);
  });

  it('도약하면 앞발이 먼저 들리고 뒷발이 밀어낸 뒤 공중에서 몸을 펴고 앞발부터 착지해야 한다', () => {
    const push = rabbitStride(0.2),
      air = rabbitStride(0.49),
      land = rabbitStride(0.8);
    expect(push.fore).toBeGreaterThan(0);
    expect(push.rear).toBe(0);
    expect(air.lift).toBeGreaterThan(0.9);
    expect(land.fore).toBe(0);
    expect(land.rear).toBeGreaterThan(0);
    expect(rabbitStride(1)).toEqual({ fore: 0, rear: 0, lift: 0, crouch: 0 });
  });

  it('같은 시간이 지나면 화면 주사율에 관계없이 같은 자리에 도착해야 한다', () => {
    /** 주사율이 다른 화면에서 첫 두 번을 뛰고 세 번째 뜀에 든 시점을 비교합니다. */
    const position = (fps: number) => {
      const step = createRabbitJourney();
      let pose;
      for (let i = 0; i < fps * 1.2; i++) pose = step(1 / fps, false, false);
      return pose!;
    };
    expect(position(20).z).toBeCloseTo(position(120).z, 5);
  });
});
