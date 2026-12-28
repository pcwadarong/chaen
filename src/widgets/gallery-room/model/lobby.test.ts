/* @vitest-environment node */

import {
  clampLobbyYaw,
  listLobbyTargets,
  type LobbyDoorAccess,
  mixLobbyCameras,
  resolveLobbyCamera,
  resolveWalkCamera,
} from '@/widgets/gallery-room/model/lobby';
import { LOBBY_SPEC } from '@/widgets/gallery-room/model/rooms/lobby-spec';

const { camera, doors } = LOBBY_SPEC;

/** 벽이나 문의 한 점이 화면 가로의 어디에 보이는지입니다. 왼쪽 끝이 -1, 오른쪽 끝이 1입니다. */
const screenX = (aspect: number, x: number, z: number) => {
  const { fov, position } = resolveLobbyCamera(camera, aspect, 0);

  return x / ((position[2] - z) * Math.tan((fov * Math.PI) / 360) * aspect);
};

describe('listLobbyTargets', () => {
  it('매표소가 먼저 오고, 관리자가 닫았거나 모르는 관의 문은 빠져야 한다', () => {
    const access: Partial<Record<string, LobbyDoorAccess>> = {
      commission: 'closed',
      illustration: 'locked',
    };
    const targets = listLobbyTargets(doors, hallId => access[hallId]);

    expect(targets).toEqual([
      { kind: 'booth' },
      { access: 'locked', door: doors[0], kind: 'door' },
    ]);
  });
});

describe('로비의 카메라', () => {
  it.each([
    ['가로로 넓은 화면', 1.9],
    ['정사각형에 가까운 화면', 1.05],
    ['세로 휴대폰', 390 / 844],
  ])('%s에서도, 문 셋이 모두 화면 안에 있어야 한다', (_, aspect) => {
    doors.forEach(({ label, pick }) => {
      const edge = Math.max(Math.abs(pick.min[0]), Math.abs(pick.max[0])) - 0.15;
      expect(Math.abs(screenX(aspect, edge, label[2]))).toBeLessThan(1);
    });
  });

  it('가로 화면이면, 처음부터 매표소의 가운데가 보여야 한다', () => {
    const { max, min } = LOBBY_SPEC.booth.pick;

    expect(screenX(1.6, (min[0] + max[0]) / 2, (min[2] + max[2]) / 2)).toBeGreaterThan(-1);
  });

  it('세로 휴대폰에서 끝까지 왼쪽으로 돌리면, 매표소의 가운데가 보여야 한다', () => {
    const aspect = 390 / 844;
    const { fov, position, target } = resolveLobbyCamera(camera, aspect, 10);
    const { max, min } = LOBBY_SPEC.booth.pick;
    const toBooth = Math.atan2(
      (min[0] + max[0]) / 2 - position[0],
      position[2] - (min[2] + max[2]) / 2,
    );
    const toCenter = Math.atan2(target[0] - position[0], position[2] - target[2]);

    expect(Math.abs(toBooth - toCenter)).toBeLessThan(
      Math.atan(Math.tan((fov * Math.PI) / 360) * aspect),
    );
  });

  it('한계보다 더 돌리면, 화면 방향에 맞는 한계에서 멈춰야 한다', () => {
    expect(clampLobbyYaw(camera, 1.6, 9)).toBe(camera.maxYaw.landscape);
    expect(clampLobbyYaw(camera, 0.5, -9)).toBe(-camera.maxYaw.portrait);
  });
});

describe('따라가는 카메라', () => {
  it.each([
    ['가로 화면', 1.78],
    ['세로 휴대폰', 390 / 844],
  ])('%s에서 양쪽 벽에 붙어 서도, 캐릭터가 화면 안에 있어야 한다', (_, aspect) => {
    [-5.06, 0, 5.06].forEach(x =>
      [-0.6, 0, 0.6].forEach(yaw => {
        const { fov, position, target } = resolveWalkCamera(camera, aspect, yaw, [x, 2.55, -2]);
        const [toX, toZ] = [target[0] - position[0], target[2] - position[2]];
        const length = Math.hypot(toX, toZ);
        const [awayX, awayZ] = [x - position[0], -2 - position[2]];
        const depth = (awayX * toX + awayZ * toZ) / length;
        const side = (awayX * -toZ + awayZ * toX) / length;

        expect(Math.abs(side) / (depth * Math.tan((fov * Math.PI) / 360) * aspect)).toBeLessThan(1);
      }),
    );
  });

  it('아무리 돌려도, 옆벽 밖으로 나가지 않아야 한다', () => {
    [-9, 9].forEach(yaw => {
      const { position } = resolveWalkCamera(camera, 1.78, yaw, [-Math.sign(yaw) * 5, 0, 4]);
      expect(Math.abs(position[0])).toBeLessThan(LOBBY_SPEC.bounds.right);
      const { position: near } = resolveWalkCamera(camera, 1.78, yaw, [Math.sign(yaw) * 5, 0, 4]);
      expect(Math.abs(near[0])).toBeLessThan(LOBBY_SPEC.bounds.right);
    });
  });

  it('홀 전체에서 다가가는 동안, 두 카메라의 사이를 지나야 한다', () => {
    const whole = resolveLobbyCamera(camera, 1.78, 0);
    const near = resolveWalkCamera(camera, 1.78, 0, [0, 0, 4]);
    const half = mixLobbyCameras(whole, near, 0.5);

    expect(mixLobbyCameras(whole, near, 0)).toEqual(whole);
    expect(half.position[2]).toBeCloseTo((whole.position[2] + near.position[2]) / 2);
  });
});
