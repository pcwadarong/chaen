/** 돔과 경통은 도 단위로 읽고 배율은 맨눈을 1로 둡니다. */
export type SkyAim = { yaw: number; pitch: number; zoom: number };

export const SKY_HOME: SkyAim = { yaw: 0, pitch: 0, zoom: 1 };
export const SKY_ZOOM = { min: 0.7, max: 2.6 } as const;
export const LENS_SIZE = 344;

/** 별지도에서 돔과 경통을 한 도씩 돌릴 때 지나가는 거리입니다. */
const X_PER_DEGREE = 340 / 12;
const Y_PER_DEGREE = 160 / 5;

/** 경계에서 손을 돌리면 바로 반응하도록 실제 관측 범위 안으로 입력을 제한합니다. */
export const aimSky = (yaw: number, pitch: number, zoom: number): SkyAim => ({
  yaw: Math.max(-12, Math.min(12, yaw)),
  pitch: Math.max(-5, Math.min(5, pitch)),
  zoom: Math.max(SKY_ZOOM.min, Math.min(SKY_ZOOM.max, zoom)),
});

/** 현재 망원경 각도를 기준으로 별지도의 원점이 놓일 자리를 구합니다. */
export const locateSky = ({ yaw, pitch, zoom }: SkyAim) => ({
  x: -yaw * X_PER_DEGREE * zoom,
  y: pitch * Y_PER_DEGREE * zoom,
});

/** 보이는 렌즈의 지름과 확대율을 반영해 손가락이 끈 거리를 회전각으로 환산합니다. */
export const dragSky = (view: SkyAim, dx: number, dy: number, diameter: number) => {
  const { yaw, pitch, zoom } = view;
  const unit = LENS_SIZE / (Math.max(1, diameter) * zoom);
  const next = aimSky(yaw - (dx * unit) / X_PER_DEGREE, pitch + (dy * unit) / Y_PER_DEGREE, zoom);
  return next.yaw === yaw && next.pitch === pitch ? view : next;
};

/** 확대 한계에서 같은 휠 입력이 이어지면 같은 상태를 돌려주어 다시 그리지 않습니다. */
export const zoomSky = (view: SkyAim, factor: number) => {
  const next = aimSky(view.yaw, view.pitch, view.zoom * factor);
  return next.zoom === view.zoom ? view : next;
};

/** 0 이상 1 미만의 일정한 수열을 만듭니다. 관측대를 다시 열어도 별이 같은 자리에 있습니다. */
const createRandom = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/** 별지도를 그릴 때마다 별이 움직이지 않게 한 번만 같은 위치와 밝기로 만듭니다. */
const scatterStars = () => {
  const random = createRandom(34);
  return Array.from({ length: 4 }, (_, band) => ({
    color: ['#92b1ea', '#dfecff', '#fff1c9', '#b3dbff'][band],
    size: [0.7, 1.15, 1.6, 2.1][band],
    path: Array.from(
      { length: [820, 480, 240, 100][band] },
      () => `M${Math.round((random() - 0.5) * 1210)} ${Math.round((random() - 0.5) * 840)}h.01`,
    ).join(''),
  }));
};

let bands: ReturnType<typeof scatterStars> | undefined;

/** 첫 관측 때만 배경 별의 경로를 만듭니다. 관측대를 다시 열어도 같은 경로를 씁니다. */
export const getStarBands = () => (bands ??= scatterStars());

const GLINT_COUNT = 44;
const GLINT_HUES = ['white', 'blue', 'white', 'amber', 'rose'] as const;

/** 배경 별 사이에서 반짝이는 밝은 별을 흩어 놓습니다. 하나씩 따로 움직이므로 수를 적게 둡니다. */
const scatterGlints = () => {
  const random = createRandom(7);
  return Array.from({ length: GLINT_COUNT }, (_, index) => ({
    delay: -Math.round(random() * 60) / 10,
    hue: GLINT_HUES[index % GLINT_HUES.length],
    period: 2.6 + Math.round(random() * 40) / 10,
    size: 0.45 + Math.round(random() * 55) / 100,
    x: Math.round((random() - 0.5) * 1100),
    y: Math.round((random() - 0.5) * 660),
  }));
};

let glints: ReturnType<typeof scatterGlints> | undefined;

/** 첫 관측 때만 반짝이는 별의 자리를 만듭니다. */
export const getGlints = () => (glints ??= scatterGlints());

/** 관측대에서 찾아볼 별자리입니다. `hues`는 별마다의 색이고, 오리온의 붉은 베텔게우스와 푸른 리겔은 실제 색을 따릅니다. 꼭짓점 번호 순서로 이어 같은 별을 두 번 그리지 않습니다. */
export const CONSTELLATIONS = [
  {
    name: 'orion',
    stars: [
      [-53, -81],
      [42, -63],
      [21, -10],
      [3, 0],
      [-15, 9],
      [-52, 77],
      [53, 72],
    ],
    hues: ['amber', 'blue', 'white', 'blue', 'white', 'blue', 'blue'],
    route: [0, 1, 2, 3, 4, 0, 4, 5, 6, 2],
    caption: [0, 107],
  },
  {
    name: 'cassiopeia',
    stars: [
      [191, -50],
      [242, -3],
      [283, -65],
      [338, -37],
      [382, -107],
    ],
    hues: ['blue', 'white', 'amber', 'white', 'blue'],
    route: [0, 1, 2, 3, 4],
    caption: [281, 27],
  },
  {
    name: 'dipper',
    stars: [
      [-380, 43],
      [-352, 6],
      [-315, -6],
      [-280, -43],
      [-196, -66],
      [-179, -14],
      [-251, 1],
    ],
    hues: ['blue', 'white', 'white', 'blue', 'amber', 'white', 'blue'],
    route: [0, 1, 2, 3, 4, 5, 6, 3],
    caption: [-277, 73],
  },
] as const;
