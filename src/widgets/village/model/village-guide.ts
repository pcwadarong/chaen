import { shortestTurn, type Spot } from '@/entities/walker/model/walk';
import { heightAt } from '@/widgets/village/model/village-ground';
import { fromPlace, GUIDE_SIGN, VILLAGE_PLACES } from '@/widgets/village/model/village-map';

/** 시작점부터 판을 지나기 전까지, 손으로 누르거나 키보드로 읽을 수 있는 거리입니다. */
export const nearGuide = ({ x, z }: Spot) =>
  z >= GUIDE_SIGN.z - 0.5 && Math.hypot(x - GUIDE_SIGN.x, z - GUIDE_SIGN.z) < 3.25;

/**
 * 안내판을 읽을 수 있는 반경은 옆으로 한 걸음만 가도 벗어납니다.
 * 캐릭터가 보인 뒤 안내를 마치거나 판을 지나 길 안쪽으로 두 걸음 더 가면 출발합니다.
 */
export const shouldDepart = ({ z }: Spot, ready: boolean, finished: boolean) =>
  ready && (finished || z < GUIDE_SIGN.z - 2);

// 대기 자세와 충돌이 같은 자리를 쓰도록 발밑을 기준으로 잡습니다.
export const WAITING_RABBIT = { x: GUIDE_SIGN.x + 0.79, z: GUIDE_SIGN.z + 0.48, radius: 0.28 };

const HOP = 0.46;

/** 문이 경첩에서 출발하고 멈출 때 천천히 움직이도록 한 뜀을 기준으로 보간합니다. */
const easeDoor = (phase: number) => {
  const t = Math.max(0, Math.min(1, phase));
  return t * t * (3 - 2 * t);
};

/** 발을 떼고 내딛는 시각을 달리해 앞발이 먼저 뜨고 먼저 닿습니다. */
const arc = (phase: number, from: number, to: number) => {
  const t = (phase - from) / (to - from);
  return Math.max(0, 4 * t * (1 - t));
};

/** 한 번의 뜀에서 앞발을 들어 뒷다리로 밀고 착지할 때는 앞발로 무게를 받습니다. */
export const rabbitStride = (phase: number) => {
  const fore = arc(phase, 0.1, 0.75);
  const rear = arc(phase, 0.24, 0.91);
  const lift = arc(phase, 0.24, 0.75);
  const crouch = arc(phase, 0, 0.21) + arc(phase, 0.76, 1);
  return { fore, rear, lift, crouch };
};

/**
 * 길 왼편으로 뛰어와 캐릭터 뒤에 가리지 않게 합니다. 먼저 지나친 사람을 보면
 * 다음 착지점에서 방향을 바꾸고, 마지막에는 사무실의 섬돌 세 단을 넘습니다.
 */
export const createRabbitJourney = () => {
  const office = VILLAGE_PLACES.find(({ id }) => id === 'office')!;
  /** 사무실 문에서 바깥으로 떨어진 거리입니다. 마지막 점은 문 안쪽에 둡니다. */
  const door = (offset: number) =>
    fromPlace(office, { x: office.door.x + 0.28, z: office.size.halfZ + offset });
  const route = [
    WAITING_RABBIT,
    { x: -13.83, z: 17.14 },
    { x: -14.02, z: 16.19 },
    { x: -14.28, z: 15.27 },
    { x: -14.47, z: 14.36 },
    { x: -14.52, z: 13.48 },
    door(0.65),
    door(-0.62),
  ];
  let index = 3;
  let elapsed = 0;
  let direction = -1;
  let leaving = false;
  let yaw = 0;

  /** 이동 중인 한 뜀은 끝까지 이어 가며 정지 설정에서는 대기와 퇴장만 처리합니다. */
  return (delta: number, depart: boolean, reduced: boolean) => {
    leaving ||= depart;
    if (reduced) {
      index = leaving ? route.length : 0;
      elapsed = 0;
    }
    if (index >= route.length) return null;
    const dt = Math.min(delta, 0.1);
    if (leaving && elapsed === 0) direction = 1;
    elapsed += dt;
    if (elapsed >= HOP) {
      index += direction;
      elapsed -= HOP;
      if (leaving) direction = 1;
      if (index >= route.length) return null;
    }
    const waiting = index === 0 && !leaving;
    if (waiting) elapsed = 0;
    // 토끼가 문턱을 지난 뒤에는 한 뜀 동안 문만 닫습니다.
    const visible = index < route.length - 1;
    const from = route[index],
      to = route[waiting || !visible ? index : index + direction];
    const target = waiting ? 0.47 : Math.atan2(to.x - from.x, to.z - from.z);
    yaw = reduced ? target : yaw + shortestTurn(yaw, target) * Math.min(1, dt * 16);
    const phase = elapsed / HOP;
    // 뒷발이 땅을 떠난 뒤에 수평으로 움직여 앞발이 닿을 때 위치를 고정합니다.
    const progress = Math.max(0, Math.min(1, (phase - 0.24) / 0.51));
    const x = from.x + (to.x - from.x) * progress,
      z = from.z + (to.z - from.z) * progress;
    const stride = rabbitStride(phase);
    const last = index === route.length - 2;
    const y = heightAt(x, z) + (last ? 0.36 * progress + 0.29 * stride.lift : 0.15 * stride.lift);

    // 섬돌 앞에 내려설 때 문이 움직이고 마지막 도약 중에는 열린 채로 둡니다.
    const doorOpen = visible
      ? easeDoor(index + phase - (route.length - 3) - 0.4)
      : 1 - easeDoor(phase);
    const shade = last ? easeDoor((phase - 0.54) / 0.46) : 0;

    return { x, y, z, yaw, waiting, doorOpen, visible, shade, ...stride };
  };
};
