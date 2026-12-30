import {
  type AppBase,
  BoundingBox,
  Color,
  Entity,
  Mesh,
  MeshInstance,
  SEMANTIC_POSITION,
  SEMANTIC_TEXCOORD0,
  ShaderMaterial,
} from 'playcanvas';

import { deckAt, VILLAGE_BRIDGES } from '@/widgets/village/model/village-bridges';
import type { VillageMood } from '@/widgets/village/model/village-mood';
import {
  findRiver,
  RIVER_LINE,
  type Spot,
  VILLAGE_RIVER,
  WATER_MESH_HALF_WIDTH,
} from '@/widgets/village/model/village-river';

/** 물결의 기준 폭은 그대로 두고 양 끝의 면만 강둑 속으로 연장합니다. */
const BANK_U = WATER_MESH_HALF_WIDTH / VILLAGE_RIVER.halfWidth;
const ACROSS = [-BANK_U, -0.5, 0, 0.5, BANK_U] as const;
/** 한꺼번에 보이는 물결 고리의 수입니다. 넘치면 가장 오래된 것부터 자리를 내줍니다. */
const RING_COUNT = 8;
/** 고리가 퍼져 사라지는 시간(초)입니다. */
const RING_SECONDS = 1.3;
const FLOW_SPEED = 0.55;
/** 무늬가 제자리로 돌아오는 시간입니다. 숫자가 계속 커지면 폰에서 무늬가 뭉개집니다. */
const LOOP_SECONDS = 640;
/** 잡음이 되풀이되는 칸 수입니다. */
const NOISE_PERIOD = 32;

/** 무늬가 흐르는 빠르기입니다. 한 바퀴 돌았을 때 잡음의 칸이 딱 맞게 고쳐, 물결이 튀지 않습니다. */
const drift = (speed: number) =>
  ((Math.round((speed * LOOP_SECONDS) / NOISE_PERIOD) * NOISE_PERIOD) / LOOP_SECONDS).toFixed(6);
/** 흔들리는 빠르기입니다. 한 바퀴 돌았을 때 위상이 처음과 같게 고칩니다. */
const sway = (speed: number) => {
  const turn = Math.PI * 2;

  return ((Math.round((speed * LOOP_SECONDS) / turn) * turn) / LOOP_SECONDS).toFixed(6);
};

const VERTEX = /* glsl */ `
#include "transformCoreVS"
attribute vec2 aUv;
varying vec2 vRiver;
varying vec3 vWorld;

void main(void) {
  vec4 world = getModelMatrix() * vec4(getLocalPosition(vertex_position.xyz), 1.);
  vRiver = aUv;
  vWorld = world.xyz;
  gl_Position = matrix_viewProjection * world;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 view_position;
uniform float uTime;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uSky;
uniform vec3 uLight;
/* 다리 그림자의 중심과 반폭으로 나눈 가로 방향입니다. */
uniform vec4 uBridges[${VILLAGE_BRIDGES.length}];
uniform vec3 uFog;
uniform vec2 uFogRange;
/* 자리(x, z), 사라진 정도(0~1), 퍼지는 거리입니다. */
uniform vec4 uRings[${RING_COUNT}];
/* 물에 선 사람의 자리와 잠긴 정도입니다. */
uniform vec3 uWader;
varying vec2 vRiver;
varying vec3 vWorld;

float hash(vec2 cell) {
  cell.y = mod(cell.y, ${NOISE_PERIOD.toFixed(1)});
  vec3 p = fract(vec3(cell.xyx) * .1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1., 0.)), f.x),
    mix(hash(cell + vec2(0., 1.)), hash(cell + vec2(1., 1.)), f.x),
    f.y
  );
}

vec3 toGamma(vec3 color) {
  color = clamp(color, 0., 1.);
  return mix(color * 12.92, pow(color, vec3(.41666)) * 1.055 - .055, step(.0031308, color));
}

void main(void) {
  float across = vRiver.x;
  float edge = 1. - abs(across);
  /* 가운데가 빠르고 가장자리가 느립니다. 속도를 자리마다 다르게 하면 무늬가 끝없이 늘어나, 두 겹의 속도만 다르게 합니다. */
  vec2 slow = vec2(across * 2.2, vRiver.y * .55 - uTime * ${drift(0.55)});
  vec2 fast = vec2(across * 3.4 + 7., vRiver.y * .32 - uTime * ${drift(0.8)});
  float bend = noise(vec2(across * 1.76, vRiver.y * .44 - uTime * ${drift(0.44)}) + 3.) - .5;
  float wave = noise(slow + bend) * .6 + noise(fast - bend) * .4;

  float depth = smoothstep(.02, .85, edge + (wave - .5) * .22);
  vec3 color = mix(uShallow, uDeep, depth);

  /* 물결의 높이가 같은 곳을 이은, 흐름을 따라 늘어진 밝은 줄입니다. */
  float line = abs(fract(wave * 4.) - .5);
  float streak = (1. - smoothstep(.02, .02 + fwidth(wave * 4.) * 1.5 + .05, line));
  color = mix(color, uFoam, streak * .3 * smoothstep(.05, .4, edge));

  /* 잔물결 두 겹이 만나 밝아지는 얕은 물의 무늬입니다. */
  float pool = noise(slow * 2. + vec2(bend, wave));
  float glint = 1. - smoothstep(.01, .085 + fwidth(pool), abs(pool - .5));
  color += uFoam * glint * .13 * (1. - depth * .62);
  color *= .87 + wave * .26;

  /* 비스듬히 볼수록 하늘이 비칩니다. */
  vec3 toEye = view_position - vWorld;
  float away = length(toEye);
  float slant = pow(1. - clamp(toEye.y / away, 0., 1.), 3.);
  color = mix(color, uSky, slant * .32);

  /* 둑에 닿는 흰 띠는 끊기지 않게 두고, 그 안쪽에 가는 물결 하나가 따라 흐릅니다. */
  float lap = noise(vec2(across * 1.3, vRiver.y * 1.25 - uTime * ${drift(0.44)})) * .105;
  float foam = 1. - smoothstep(.015 + lap, .067 + lap, edge);
  float crest = .17 + lap + sin(uTime * ${sway(1.1)} + vRiver.y * .5) * .025;
  float inner = 1. - smoothstep(0., .025, abs(edge - crest));
  inner *= 1. - smoothstep(.016, .055, fwidth(edge));
  color = mix(color, uFoam, max(foam, inner * .55));

  /* 물을 헤친 자리에서 퍼지는 고리와, 다리를 두른 거품입니다. */
  float ripple = 0.;
  for (int index = 0; index < ${RING_COUNT}; index++) {
    vec4 ring_ = uRings[index];
    float spread_ = .16 + ring_.w * sqrt(ring_.z);
    float off = abs(distance(vWorld.xz, ring_.xy) - spread_ - (wave - .5) * .1);
    ripple = max(ripple, (1. - smoothstep(.02, .075, off)) * (1. - ring_.z) * step(.001, ring_.w));
  }
  float collar = abs(distance(vWorld.xz, uWader.xy) - .24 - (wave - .5) * .12);
  ripple = max(ripple, (1. - smoothstep(.02, .07, collar)) * uWader.z);
  color = mix(color, uFoam, ripple * .85);

  color *= uLight;

  /* 햇빛이 부서지는 자리입니다. 잠깐 반짝이고 사라집니다. */
  vec2 grid = vec2(across * 9., vRiver.y * 4.5 - uTime * ${drift(0.7)});
  vec2 cell = floor(grid);
  float twinkle = pow(max(0., sin(uTime * ${sway(2.3)} + hash(cell) * 40.)), 12.) * step(.86, hash(cell + 9.));
  float dot_ = 1. - smoothstep(.1, .28, length(fract(grid) - .5));
  color += uFoam * uLight * twinkle * dot_ * .8;

  /* 물은 자체 셰이더를 써서 지형의 그림자를 받지 않습니다. 다리 아래에만 햇빛을 덜어냅니다. */
  float shade = 0.;
  for (int i = 0; i < ${VILLAGE_BRIDGES.length}; i++) {
    vec2 local = vWorld.xz - uBridges[i].xy;
    float side = abs(dot(local, uBridges[i].zw));
    float nearDeck = 1. - smoothstep(10., 20., dot(local, local));
    shade = max(shade, nearDeck * (1. - smoothstep(.82, 1.24, side)));
  }
  color *= mix(vec3(1.), vec3(.41, .48, .57), shade);
  color = mix(color, uFog, smoothstep(uFogRange.x, uFogRange.y, away));
  gl_FragColor = vec4(toGamma(color), 1.);
}
`;

/** 화면에 보이는 색을 셰이더가 계산하는 빛의 양으로 바꿉니다. */
const toLinear = (color: string) => {
  const { b, g, r } = new Color().fromString(color).linear();

  return [r, g, b];
};

/** 강을 따라 흐르는 띠입니다. 가로 좌표는 폭, 세로 좌표는 흘러온 거리(m)입니다. */
const createWaterMesh = (app: AppBase) => {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  RIVER_LINE.forEach(({ flow, level, travelled, x, z }, row) => {
    ACROSS.forEach((across, column) => {
      const side = across * VILLAGE_RIVER.halfWidth;
      positions.push(x + flow.z * side, level, z - flow.x * side);
      uvs.push(across, travelled);
      if (row === 0 || column === 0) return;
      const corner = row * ACROSS.length + column;
      const before = corner - ACROSS.length;
      indices.push(before - 1, corner, before, before - 1, corner - 1, corner);
    });
  });

  const mesh = new Mesh(app.graphicsDevice);
  mesh.setPositions(positions);
  mesh.setUvs(0, uvs);
  mesh.setIndices(indices);
  mesh.update();

  // 강 전체를 한 상자로 감싸면 광장에서도 늘 보입니다. 연속한 네 구간씩 묶고
  // 이웃 상자에 경계 행을 함께 넣어 굽이와 양쪽 둑의 삼각형을 빠짐없이 감쌉니다.
  const bounds: BoundingBox[] = [];
  const stride = ACROSS.length * 3;
  const span = 4;
  for (let row = 0; row < RIVER_LINE.length - 1; row += span) {
    const box = new BoundingBox();
    box.compute(positions.slice(row * stride, (row + span + 1) * stride));
    bounds.push(box);
  }
  return { bounds, mesh };
};

/**
 * 흐르는 강입니다. 그림 파일 없이 셰이더로 물결, 거품, 반짝임을 그립니다.
 *
 * @param app 강을 놓을 앱입니다.
 * @param mood 그릴 때의 하늘과 빛입니다.
 * @param fogRange 멀리서 흐려지기 시작하고 끝나는 거리입니다.
 * @returns 장면에 넣을 물과, 시간을 흘리는 `flow`, 물결을 일으키는 `ring`과 `surround`입니다.
 */
export const createRiver = (
  app: AppBase,
  mood: VillageMood,
  fogRange: readonly [start: number, end: number],
) => {
  const material = new ShaderMaterial({
    attributes: { aUv: SEMANTIC_TEXCOORD0, vertex_position: SEMANTIC_POSITION },
    fragmentGLSL: FRAGMENT,
    uniqueName: 'village-river',
    vertexGLSL: VERTEX,
  });
  const ambient = toLinear(mood.ambient);
  const sun = toLinear(mood.sun.color);
  const horizon = toLinear(mood.sky[2]);
  Object.entries({
    uDeep: toLinear('#238da8'),
    uFoam: toLinear('#f4fbf6'),
    uFog: horizon,
    uFogRange: [...fogRange],
    uLight: ambient.map((value, index) => value + sun[index] * mood.sun.intensity ** 2.2 * 0.68),
    uShallow: toLinear('#76d5bc'),
    uSky: toLinear(mood.sky[1]),
  }).forEach(([name, value]) => material.setParameter(name, value));
  // 태양 반대쪽으로 상판의 그림자를 옮깁니다. 시간대를 바꿀 때만 계산합니다.
  const heading = (mood.sun.heading * Math.PI) / 180;
  const elevation = (mood.sun.elevation * Math.PI) / 180;
  const bridges = VILLAGE_BRIDGES.flatMap(bridge => {
    const angle = (bridge.turn * Math.PI) / 180;
    const away = (deckAt(bridge, 0) - findRiver(bridge).level) / Math.tan(elevation);
    const width = bridge.halfWidth + 0.15;
    return [
      bridge.x - Math.sin(heading) * away,
      bridge.z - Math.cos(heading) * away,
      Math.cos(angle) / width,
      -Math.sin(angle) / width,
    ];
  });
  material.setParameter('uBridges[0]', bridges);
  material.setParameter('uTime', 0);
  material.update();

  const water = new Entity('river', app);
  const { bounds, mesh } = createWaterMesh(app);
  water.addComponent('render', {
    castShadows: false,
    meshInstances: [new MeshInstance(mesh, material)],
    receiveShadows: false,
  });
  // 첫 update 뒤에 PlayCanvas가 레이어에서 셰이더를 수집합니다. 물결은 바로 멈추되
  // 수면은 사전 컴파일이 끝난 뒤 첫 화면을 그리기 직전에 시야에 맞춥니다.
  let inView = true;
  let renderStarted = false;
  app.once('prerender', () => {
    renderStarted = true;
    water.enabled = inView;
  });

  let time = 0;
  /** 고리마다 네 값(x, z, 사라진 정도, 퍼지는 거리)입니다. */
  const rings = new Float32Array(RING_COUNT * 4);
  let nextRing = 0;
  material.setParameter('uRings[0]', rings);
  material.setParameter('uWader', [0, 0, 0]);

  return {
    bounds,
    /** 물길 전체가 사라질 때만 그리기를 멈추고, 지난 발걸음의 물결이 다시 나타나지 않게 비웁니다. */
    setVisible: (visible: boolean) => {
      if (inView === visible) return;
      inView = visible;
      if (renderStarted) water.enabled = visible;
      if (!visible) rings.fill(0);
    },
    /** 지난 시간만큼 물을 흘립니다. */
    flow: (delta: number) => {
      if (!inView) return;
      time = (time + delta * FLOW_SPEED * 2) % LOOP_SECONDS;
      material.setParameter('uTime', time);
      for (let index = 2; index < rings.length; index += 4)
        rings[index] = Math.min(1, rings[index] + delta / RING_SECONDS);
      material.setParameter('uRings[0]', rings);
    },
    /** 발을 디딘 자리에서 고리를 퍼뜨립니다. `size`는 퍼지는 거리(m)입니다. */
    ring: ({ x, z }: Spot, size: number) => {
      if (!inView) return;
      rings.set([x, z, 0, size], nextRing * 4);
      nextRing = (nextRing + 1) % RING_COUNT;
    },
    /** 물에 선 사람의 다리에 거품을 두릅니다. */
    surround: ({ x, z }: Spot, wade: number) => {
      if (inView) material.setParameter('uWader', [x, z, wade]);
    },
    water,
  };
};
