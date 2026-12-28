import type { ProjectListItem } from '@/entities/project/model/types';

const INSERT_SECONDS = 1.57;
const EJECT_SECONDS = 1.04;
const FLAT = -Math.PI / 2;

/** 책상 위의 꽂이, 디스크와 드라이브 통로가 공유하는 축척입니다. */
export const DISK_SCALE = 0.84;
export const RACK_CENTER = { x: -3.45, z: 0.94 };

/** 모니터 왼쪽에 두 줄로 겹쳐 꽂은 디스켓입니다. 위에서 아래, 왼쪽에서 오른쪽 순서입니다. */
export const DISK_RACK = Array.from({ length: 8 }, (_, index) => {
  const row = Math.floor(index / 2);
  return {
    x: RACK_CENTER.x + ((index % 2) - 0.5) * 1.42 * DISK_SCALE,
    y: (1.79 - row * 0.31) * DISK_SCALE,
    z: RACK_CENTER.z + (row - 1.5) * 0.86 * DISK_SCALE,
    pitch: 0.31,
  };
});

// 앞줄부터 두 칸씩 채웁니다. 홀수일 때 맨 뒷줄 오른쪽을 비워 목록의 첫 장은 항상 왼쪽에 둡니다.
const layouts = Array.from({ length: DISK_RACK.length + 1 }, (_, count) => {
  const rows = Math.ceil(count / 2);
  const start = DISK_RACK.length - rows * 2;
  const slots = Array.from({ length: count }, (_, i) => start + i + (i === 0 ? 0 : count % 2));
  return { rows, slots };
});

/** 화면에 보이는 묶음의 목록 순서를 실제 꽂이 위치로 바꿉니다. 터치와 삽입 경로가 공유합니다. */
export const diskLayout = (count: number) => layouts[Math.min(count, DISK_RACK.length)];

/** 앞턱을 넘은 뒤 이웃한 칸과 본체를 비켜 가며 슬롯 앞에서 수평으로 맞춥니다. */
const PATHS = DISK_RACK.map(home => [
  { at: 0, ...home },
  { at: 0.085, x: home.x, y: home.y + 0.19, z: home.z + 0.06, pitch: 0.19 },
  {
    at: 0.23,
    x: home.x,
    y: home.y + 1.53 * DISK_SCALE,
    z: home.z + 0.43 * DISK_SCALE,
    pitch: 0.07,
  },
  {
    at: 0.39,
    x: home.x + 1.22 * DISK_SCALE,
    y: home.y + 1.67 * DISK_SCALE,
    z: Math.max(home.z + 0.81, 1.29),
    pitch: -0.32,
  },
  { at: 0.55, x: 0, y: 2.12, z: 1.58, pitch: -0.68 },
  { at: 0.71, x: 0, y: 1.225, z: 1.04, pitch: FLAT },
  { at: 0.91, x: 0, y: 1.225, z: 0.03, pitch: FLAT },
  { at: 1, x: 0, y: 1.225, z: 0.24 - 0.68 * DISK_SCALE, pitch: FLAT },
]);

/** 0은 원래 칸, 1은 드라이브 안입니다. 꺼낼 때도 같은 경로를 거꾸로 따라갑니다. */
export const diskPose = (index: number, progress: number) => {
  const p = Math.max(0, Math.min(1, progress));
  const path = PATHS[index];
  const next = path.findIndex(({ at }, i) => i > 0 && p <= at);
  const a = path[next - 1];
  const b = path[next];
  const u = (p - a.at) / (b.at - a.at);
  const t = a.pitch === FLAT ? u : u * u * (3 - 2 * u);
  const mix = (start: number, end: number) => start + (end - start) * t;
  const turn = Math.min(1, Math.max(0, (p - 0.23) / 0.32));
  const swing = p <= 0.23 || p >= 0.71 ? 0 : Math.sin((Math.PI * (p - 0.23)) / 0.48);

  return {
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    z: mix(a.z, b.z),
    pitch: mix(a.pitch, b.pitch),
    yaw: 0.17 * swing,
    // 꽂이에서는 종이 쪽이 위입니다. 공중에서 반 바퀴 돌려 금속 셔터부터 넣습니다.
    roll: Math.PI * (1 - turn * turn * (3 - 2 * turn)) - 0.13 * swing,
  };
};

/**
 * 한 번에 한 장만 움직입니다. 이동 중 선택이 바뀌면 현 위치에서 먼저 꺼냅니다.
 * 목록을 넘기면 이전 칸의 위치와 읽기 상태를 버리고 새 꽂이에서 시작합니다.
 */
export const createDiskMotion = () => {
  let diskId: string | undefined;
  let index = -1;
  let progress = 0;

  /** dt는 초 단위입니다. 선택한 디스켓이 다 들어갔을 때만 loaded에 번호를 돌려줍니다. */
  const step = (
    dt: number,
    items: readonly Pick<ProjectListItem, 'id'>[],
    selected: number,
    reducedMotion: boolean,
  ) => {
    if (index >= 0 && items[index]?.id !== diskId) {
      progress = 0;
      index = -1;
    }
    const goal = selected >= 0 && selected < DISK_RACK.length && items[selected] ? selected : -1;
    if (reducedMotion) {
      index = goal;
      progress = goal < 0 ? 0 : 1;
    } else {
      let time = Math.max(0, dt);
      if (index !== goal) {
        const remaining = progress * EJECT_SECONDS;
        if (time < remaining) progress -= time / EJECT_SECONDS;
        else {
          time -= remaining;
          progress = 0;
          index = goal;
        }
      }
      if (index === goal && index >= 0) progress = Math.min(1, progress + time / INSERT_SECONDS);
    }
    diskId = items[index]?.id;
    return {
      index,
      progress,
      loading: index !== -1 && index === goal && progress < 1,
      ejecting: index !== goal,
      loaded: progress === 1 && index === goal ? index : -1,
    };
  };

  return { step };
};
