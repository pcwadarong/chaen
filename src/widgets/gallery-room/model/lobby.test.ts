/* @vitest-environment node */

import {
  createRopePoints,
  formatDoorLabel,
  fromBlender,
  listLobbyTargets,
  resolveLobbyCamera,
  resolveLobbyMaxYaw,
  resolveNextLobbyIndex,
} from '@/widgets/gallery-room/model/lobby';
import { LOBBY_SPEC } from '@/widgets/gallery-room/model/rooms/lobby-spec';

const [illustration, commission] = LOBBY_SPEC.doors;

describe('fromBlender', () => {
  it('블렌더 좌표를 넣으면, 위가 y이고 방문자 쪽이 +z인 앱 좌표로 바꿔야 한다', () => {
    expect(fromBlender([1, 3, 2.55])).toEqual([1, 2.55, -3]);
  });
});

describe('listLobbyTargets', () => {
  it('키보드로 넘기는 순서는, 왼쪽 문부터이고 매표소가 맨 뒤여야 한다', () => {
    const targets = listLobbyTargets(LOBBY_SPEC, hallId =>
      hallId === 'commission' ? 'open' : 'locked',
    );

    expect(targets.map(target => (target.kind === 'door' ? target.door.hallId : 'booth'))).toEqual([
      'illustration',
      'commission',
      'photo',
      'booth',
    ]);
  });

  it('코드로 열린 관의 문만, 들어갈 수 있는 문이어야 한다', () => {
    const targets = listLobbyTargets(LOBBY_SPEC, hallId =>
      hallId === 'commission' ? 'open' : 'locked',
    );

    expect(
      targets.flatMap(target =>
        target.kind === 'door' && target.isOpen ? [target.door.hallId] : [],
      ),
    ).toEqual(['commission']);
  });
});

describe('listLobbyTargets: 닫힌 관', () => {
  it('관리자가 닫은 관의 문은, 고를 수 없게 빼야 한다', () => {
    const targets = listLobbyTargets(LOBBY_SPEC, hallId =>
      hallId === 'photo' ? 'closed' : 'open',
    );

    expect(targets.map(target => (target.kind === 'door' ? target.door.hallId : 'booth'))).toEqual([
      'illustration',
      'commission',
      'booth',
    ]);
  });
});

describe('resolveNextLobbyIndex', () => {
  it('아무것도 고르지 않았을 때 오른쪽을 누르면 처음, 왼쪽을 누르면 끝을 골라야 한다', () => {
    expect(resolveNextLobbyIndex(-1, 1, 4)).toBe(0);
    expect(resolveNextLobbyIndex(-1, -1, 4)).toBe(3);
  });

  it('끝에서 더 넘기면, 반대쪽 끝으로 넘어가야 한다', () => {
    expect(resolveNextLobbyIndex(3, 1, 4)).toBe(0);
    expect(resolveNextLobbyIndex(0, -1, 4)).toBe(3);
  });
});

describe('resolveLobbyCamera', () => {
  it('정면에서는, 바라보는 점의 앞에서 조금 위에 있어야 한다', () => {
    const { position, target } = resolveLobbyCamera(LOBBY_SPEC.camera, 1.6, 0);

    expect(position[0]).toBeCloseTo(target[0]);
    expect(position[1]).toBeGreaterThan(target[1]);
    expect(position[2]).toBeGreaterThan(target[2]);
  });

  it.each([1, 1.8])('가로 화면(%s)이면, 홀의 폭과 높이가 모두 화면에 들어와야 한다', aspect => {
    const { camera } = LOBBY_SPEC;
    const { position, target } = resolveLobbyCamera(camera, aspect, 0);
    const distance = Math.hypot(...position.map((value, index) => value - target[index]));
    const tanHalfFov = Math.tan((camera.fov * Math.PI) / 360);

    expect(distance * tanHalfFov).toBeGreaterThanOrEqual(camera.halfExtents.height - 1e-9);
    expect(distance * tanHalfFov * aspect).toBeGreaterThanOrEqual(camera.halfExtents.width - 1e-9);
  });

  it('세로 화면이면, 홀의 높이만 맞춰 가로 화면보다 가까이 서야 한다', () => {
    const { camera } = LOBBY_SPEC;
    const distanceOf = (aspect: number) => {
      const { position, target } = resolveLobbyCamera(camera, aspect, 0);

      return Math.hypot(...position.map((value, index) => value - target[index]));
    };
    const tanHalfFov = Math.tan((camera.fov * Math.PI) / 360);

    expect(distanceOf(0.46) * tanHalfFov).toBeCloseTo(camera.halfExtents.height);
    expect(distanceOf(0.46)).toBeLessThanOrEqual(distanceOf(1.6));
  });

  it('고개를 돌려도 카메라는 제자리이고, 한계보다 더 돌리면 한계까지만 돌아야 한다', () => {
    const { camera } = LOBBY_SPEC;
    const turned = resolveLobbyCamera(camera, 1.6, 5);
    const limited = resolveLobbyCamera(camera, 1.6, camera.maxYaw);

    expect(turned.position).toEqual(resolveLobbyCamera(camera, 1.6, 0).position);
    expect(turned.target).toEqual(limited.target);
    expect(turned.target[0]).toBeLessThan(camera.target[0]);
  });

  it('세로 화면이면, 가로 화면보다 더 돌아볼 수 있어야 한다', () => {
    const { camera } = LOBBY_SPEC;

    expect(resolveLobbyMaxYaw(camera, 0.46)).toBeGreaterThan(resolveLobbyMaxYaw(camera, 1.6));
  });
});

describe('createRopePoints', () => {
  it('줄은 문 폭의 양끝 기둥 꼭대기를 잇고, 가운데가 가장 처져야 한다', () => {
    const { posts, rope } = createRopePoints(commission, LOBBY_SPEC.rope, 16);
    const top = commission.bottom[1] + LOBBY_SPEC.rope.postHeight;

    expect(posts[1][0] - posts[0][0]).toBeCloseTo(commission.width);
    expect(posts[0][2]).toBeCloseTo(commission.bottom[2] + LOBBY_SPEC.rope.offset);
    expect(rope[0][1]).toBeCloseTo(top);
    expect(rope[16][1]).toBeCloseTo(top);
    expect(rope[8][1]).toBeCloseTo(top - LOBBY_SPEC.rope.sag);
  });
});

describe('formatDoorLabel', () => {
  it('이름이 있으면 번호와 이름을, 이름을 모르면 번호만 써야 한다', () => {
    expect(formatDoorLabel(illustration, 'Illustration')).toBe('01 Illustration');
    expect(formatDoorLabel(illustration, null)).toBe('01');
  });
});
