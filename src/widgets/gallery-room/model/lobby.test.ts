/* @vitest-environment node */

import {
  clampLobbyYaw,
  listLobbyTargets,
  type LobbyDoorAccess,
  mixLobbyCameras,
  resolveLobbyCamera,
  resolveLobbyView,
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
  it.each([1.6, 390 / 844])(
    '화면비 %f에서 첫걸음 전에 확대하는 동안에도 캐릭터의 몸통이 화면 안에 있어야 한다',
    aspect => {
      const { x, z } = LOBBY_SPEC.walk.spawn;
      for (const zoom of [1, 1.1, 1.25, 1.5, 1.8, 2]) {
        const { position, target, fov } = resolveLobbyView(
          camera,
          aspect,
          0,
          [x, 0, z],
          { zoom, tilt: 0 },
          0,
        );
        const bodyAngle = Math.atan2(position[1] - 0.75, position[2] - z);
        const angle = Math.atan2(position[1] - target[1], position[2] - target[2]);
        expect(Math.abs(bodyAngle - angle)).toBeLessThan((fov * Math.PI) / 360);
        if (zoom === 2) expect(target[2]).toBeCloseTo(z);
      }
    },
  );

  it.each([1, 1.15, 1.78, 390 / 844])(
    '화면비 %f에서 전경을 축소하고 위아래로 끝까지 돌려도 앞쪽 바닥과 천장 밖이 보이지 않아야 한다',
    aspect => {
      for (const tilt of [-1, 1]) {
        const { position, target, fov } = resolveLobbyCamera(camera, aspect, 0, {
          tilt,
          zoom: 0.1,
        });
        const angle = Math.atan2(position[1] - target[1], position[2] - target[2]);
        const half = (fov * Math.PI) / 360;
        const front = position[2] - 12;
        expect(position[1] - front * Math.tan(angle + half)).toBeGreaterThanOrEqual(-1e-6);
        expect(position[1] - front * Math.tan(angle - half)).toBeLessThanOrEqual(
          LOBBY_SPEC.bounds.height + 1e-6,
        );
      }
    },
  );

  it('전경을 확대하거나 위아래로 둘러봐도 카메라의 자리는 고정되고 첫 구도로 돌아올 수 있어야 한다', () => {
    const home = resolveLobbyCamera(camera, 1.6, 0);
    const above = resolveLobbyCamera(camera, 1.6, 0, { tilt: -1, zoom: 2 });
    const below = resolveLobbyCamera(camera, 1.6, 0, { tilt: 1, zoom: 0.9 });
    expect(above.position).toEqual(home.position);
    expect(above.target[1]).toBeGreaterThan(home.target[1]);
    expect(below.target[1]).toBeLessThan(home.target[1]);
    expect(above.fov).toBeLessThan(home.fov);
    expect(below.fov).toBeGreaterThan(home.fov);
    expect(resolveLobbyCamera(camera, 1.6, 0, { tilt: 0, zoom: 1 })).toEqual(home);
  });

  it('첫걸음 전 위를 볼 때는 확대해도 문을 향하고 걷기 시작하면 캐릭터를 따라야 한다', () => {
    const look = { tilt: -1, zoom: 2 };
    const feet = [0, 0, 4.3] as const;
    const overview = resolveLobbyView(camera, 1.6, 0, feet, look, 0);
    const walking = resolveLobbyView(camera, 1.6, 0, feet, look, 1);
    expect(overview).toEqual(resolveLobbyCamera(camera, 1.6, 0, look));
    expect(walking.target[2]).toBeCloseTo(feet[2]);
  });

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
  it.each([1.6, 390 / 844])(
    '화면비 %f에서 끝까지 확대하면 캐릭터에 시선을 맞추고 카메라는 벽과 바닥, 천장 사이에 있어야 한다',
    aspect => {
      for (const y of [0, 2.55]) {
        for (const tilt of [-2, 2]) {
          const feet = [5.06, y, y ? -2 : 6.2] as const;
          const close = resolveWalkCamera(camera, aspect, 1, feet, { tilt, zoom: 2 });
          const far = resolveWalkCamera(camera, aspect, 1, feet, { tilt, zoom: 0.9 });
          expect(close.target[0]).toBeCloseTo(feet[0]);
          expect(close.target[2]).toBeCloseTo(feet[2]);
          expect(close.position[2]).toBeLessThan(far.position[2]);
          for (const { position } of [close, far]) {
            expect(position[1]).toBeGreaterThan(y);
            expect(position[1]).toBeLessThan(LOBBY_SPEC.bounds.height);
            expect(position[0]).toBeLessThan(LOBBY_SPEC.bounds.right);
          }
        }
      }
    },
  );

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
