import { fromBlender, type LobbySpec } from '@/widgets/gallery-room/model/lobby';

/** 2층 바닥의 높이입니다(블렌더 z). */
const MEZZANINE = 2.55;
/** 2층 뒷벽입니다(블렌더 y). */
const BACK = 3;
/** 아치 문의 폭과, 2층 바닥에서 아치 꼭대기까지의 높이입니다. */
const DOOR_WIDTH = 1.7;
const DOOR_HEIGHT = 5.25 - MEZZANINE;
/** 문 위 이름판의 높이(블렌더 z)와 글자판의 높이입니다. */
const LABEL_Z = 5.6;
const LABEL_HEIGHT = 0.4;
/** 간판의 판과 글자 색입니다. */
const PLATE = { color: '#f3ebdd', plate: '#23242c' } as const;

/**
 * 아치 문 하나입니다. 블렌더의 가로 위치를 받습니다.
 */
const door = (hallId: LobbySpec['doors'][number]['hallId'], number: string, x: number) => ({
  bottom: fromBlender([x, BACK, MEZZANINE]),
  hallId,
  height: DOOR_HEIGHT,
  label: {
    color: '#3a2f25',
    height: LABEL_HEIGHT,
    position: fromBlender([x, BACK - 0.02, LABEL_Z]),
    rotationY: 0,
  },
  number,
  width: DOOR_WIDTH,
});

/**
 * 갤러리 로비입니다. 아직 굽지 않아 `scene`이 없고, 자리만 잡아 그립니다.
 *
 * 숫자는 모두 임시입니다. 방 파일이 정해지면 블렌더 좌표를 그대로 바꿔 넣습니다.
 * 구운 모델과 빛이 오면 `scene`에 커머셜이나 Whimsical과 같은 모양으로 채웁니다(`BakedSceneSpec`).
 * 작품을 걸지 않으므로 `scene.slots`는 비워 두고, 높은 창의 풍경은 `scene.backdrop`과 때마다의 `window`로 둡니다.
 */
export const LOBBY_SPEC = {
  background: '#14151a',
  booth: {
    center: fromBlender([-5, -1.5, 1.2]),
    sign: { ...PLATE, height: 0.34, position: fromBlender([-5, -2.12, 2.6]), rotationY: 0 },
    size: [1.8, 2.4, 1.2],
  },
  camera: {
    far: 80,
    fov: 40,
    halfExtents: { height: 3.6, width: 7.2 },
    /** 좌우로 조금만 둘러봅니다. 더 돌리면 홀 옆의 빈 곳이 보입니다. */
    maxYaw: (8 * Math.PI) / 180,
    near: 0.1,
    pitch: (3 * Math.PI) / 180,
    target: fromBlender([0, 0, 2.7]),
  },
  doors: [door('illustration', '01', -3.2), door('commission', '02', 0), door('photo', '03', 3.2)],
  id: 'lobby',
  rope: { offset: 0.4, postColor: '#b8975a', postHeight: 0.95, ropeColor: '#7a1f2b', sag: 0.12 },
  shell: {
    back: -BACK,
    height: 6.6,
    mezzanine: { front: -1, height: MEZZANINE },
    stairs: { front: 3.2, width: 3 },
    width: 12,
  },
  sign: { ...PLATE, height: 0.3, position: fromBlender([3.6, BACK - 0.02, 1.45]), rotationY: 0 },
} as const satisfies LobbySpec;
