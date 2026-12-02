export const LOBBY_CAMERA = { eyeHeight: 2.5, fov: 38, minDistance: 13, targetY: 1.75 } as const;

const SHOP_WIDTH = 4.6;
/** 매표소에서 가장 넓은 곳은 차양입니다. */
const BOOTH_WIDTH = 3.1;
const BOOTH_FRONT = 0.8;
const SIDE_MARGIN = 0.5;

type LobbyPlacement = { booth: { x: number; z: number }; shopXs: number[] };

/** 건물의 가장 바깥 폭과 그 깊이입니다. 앞으로 나온 건물일수록 같은 폭도 화면에서 넓습니다. */
type LobbyEdge = { halfWidth: number; z: number };

type LobbyLayout = LobbyPlacement & {
  edges: LobbyEdge[];
  /** 건물들이 차지하는 전체 폭입니다. 가로등과 나무를 그 바깥에 둡니다. */
  span: number;
};

/** 넓은 화면입니다. 매표소가 가게 사이에 섭니다. */
const WIDE_PLACEMENTS: readonly LobbyPlacement[] = [
  { booth: { x: 0, z: 0.4 }, shopXs: [] },
  { booth: { x: -2.5, z: 1 }, shopXs: [1.6] },
  { booth: { x: 0, z: 1.4 }, shopXs: [-3.8, 3.8] },
  { booth: { x: -2.8, z: 2.6 }, shopXs: [-5.6, 0, 5.6] },
  { booth: { x: 0, z: 3 }, shopXs: [-8.1, -2.7, 2.7, 8.1] },
];

/** 세로 화면입니다. 가게를 붙여 크게 보이게 하고, 매표소는 앞으로 나옵니다. */
const TALL_PLACEMENTS: readonly LobbyPlacement[] = [
  { booth: { x: 0, z: 0.4 }, shopXs: [] },
  { booth: { x: -1.75, z: 3 }, shopXs: [0.95] },
  { booth: { x: 0.1, z: 4.6 }, shopXs: [-2.5, 2.5] },
  { booth: { x: 0, z: 5 }, shopXs: [-4.9, 0, 4.9] },
  { booth: { x: 0, z: 6 }, shopXs: [-7.5, -2.5, 2.5, 7.5] },
];

/**
 * 코드로 열린 가게 수에 맞춰 거리에 건물을 놓습니다. 열리지 않은 가게의 자리는 비워두지 않습니다.
 */
export const createLobbyLayout = (shopCount: number, isTall: boolean): LobbyLayout => {
  const placements = isTall ? TALL_PLACEMENTS : WIDE_PLACEMENTS;
  const { booth, shopXs } = placements[Math.min(shopCount, placements.length - 1)];
  const edges = [
    ...shopXs.map(x => ({ halfWidth: Math.abs(x) + SHOP_WIDTH / 2 + SIDE_MARGIN, z: 0 })),
    { halfWidth: Math.abs(booth.x) + BOOTH_WIDTH / 2 + SIDE_MARGIN / 2, z: booth.z + BOOTH_FRONT },
  ];

  return { booth, edges, shopXs, span: 2 * Math.max(...edges.map(({ halfWidth }) => halfWidth)) };
};

/**
 * 건물들이 각자의 깊이에서 화면 폭에 다 들어오는 카메라 거리를 계산합니다.
 */
export const resolveLobbyDistance = (edges: readonly LobbyEdge[], viewportAspect: number) => {
  const visibleHalfWidthPerDistance = Math.tan((LOBBY_CAMERA.fov * Math.PI) / 360) * viewportAspect;

  return Math.max(
    LOBBY_CAMERA.minDistance,
    ...edges.map(({ halfWidth, z }) => z + halfWidth / visibleHalfWidthPerDistance),
  );
};
