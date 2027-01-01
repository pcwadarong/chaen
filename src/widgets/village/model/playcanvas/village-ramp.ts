import {
  ADDRESS_CLAMP_TO_EDGE,
  FILTER_LINEAR,
  type GraphicsDevice,
  PIXELFORMAT_RGBA8,
  ShaderChunks,
  SHADERLANGUAGE_GLSL,
  type StandardMaterial,
  Texture,
} from 'playcanvas';

import type { DayTime } from '@/entities/scene/model/day-time';
import { SURFACE_KINDS } from '@/entities/walker/model/playcanvas/surface';
import type { VillageSeason } from '@/widgets/village/model/village-season';

/** 그늘부터 직사광까지 25% 간격으로 읽는 선형 RGB 배율입니다. 100은 원래 빛을 유지합니다. */
type RGB = readonly [number, number, number];
type Ramp = readonly [RGB, RGB, RGB, RGB, RGB];
const RAMPS = {
  stone: [
    [89, 105, 141],
    [96, 102, 129],
    [106, 103, 107],
    [106, 109, 105],
    [102, 110, 111],
  ],
  sunsetStone: [
    [91, 97, 165],
    [101, 93, 155],
    [109, 102, 116],
    [105, 111, 112],
    [91, 115, 150],
  ],
  dirt: [
    [84, 105, 148],
    [95, 102, 124],
    [102, 102, 105],
    [104, 104, 103],
    [103, 105, 108],
  ],
  wood: [
    [94, 96, 128],
    [103, 95, 111],
    [108, 100, 94],
    [109, 107, 103],
    [107, 117, 128],
  ],
  paint: [
    [95, 102, 113],
    [99, 101, 108],
    [103, 102, 101],
    [104, 103, 101],
    [103, 106, 106],
  ],
  avatar: [
    [99, 102, 106],
    [100, 101, 104],
    [101, 101, 101],
    [102, 101, 100],
    [103, 102, 101],
  ],
} as const satisfies Record<string, Ramp>;

/** 봄꽃과 눈 위에는 풀의 초록빛을 더하지 않습니다. 가을 잎은 차가운 볕 속에서도 붉은 기를 남깁니다. */
const FOLIAGE = {
  spring: [
    [96, 102, 118],
    [100, 102, 110],
    [105, 104, 101],
    [108, 104, 99],
    [111, 106, 101],
  ],
  summer: [
    [63, 104, 193],
    [76, 107, 154],
    [94, 111, 111],
    [116, 116, 95],
    [148, 120, 104],
  ],
  autumn: [
    [107, 96, 127],
    [110, 98, 110],
    [115, 100, 96],
    [119, 104, 91],
    [122, 110, 92],
  ],
  winter: [
    [110, 108, 112],
    [107, 106, 108],
    [102, 102, 104],
    [95, 96, 98],
    [90, 92, 96],
  ],
} as const satisfies Record<VillageSeason, Ramp>;

const ROWS = [...SURFACE_KINDS, 'avatar'] as const;
const WIDTH = RAMPS.stone.length;
const NEUTRAL = 127;

/** 재질 번호 순서로 한 장에 넣습니다. 잔디와 흙길의 경계에서는 이웃한 두 줄을 한 번에 보간합니다. */
export const createRampTexture = (device: GraphicsDevice, season: VillageSeason, time: DayTime) => {
  const foliage = FOLIAGE[season];
  const stone = time === 'sunset' ? RAMPS.sunsetStone : RAMPS.stone;
  const ramps: Partial<Record<(typeof ROWS)[number], Ramp>> = {
    stone,
    grass: foliage,
    leaf: foliage,
    dirt: RAMPS.dirt,
    wood: RAMPS.wood,
    rawWood: RAMPS.wood,
    avatar: RAMPS.avatar,
  };
  const strength = { morning: 1, sunset: 1, dawn: 0.65, evening: 0.32 }[time];
  const data = new Uint8Array(WIDTH * ROWS.length * 4);
  ROWS.forEach((kind, row) => {
    const ramp = ramps[kind] ?? RAMPS.paint;
    ramp.forEach((rgb, column) => {
      const offset = (row * WIDTH + column) * 4;
      rgb.forEach((amount, channel) => {
        data[offset + channel] = Math.round(NEUTRAL * (1 + (amount / 100 - 1) * strength));
      });
      data[offset + 3] = 255;
    });
  });
  return new Texture(device, {
    name: 'village-ramp',
    width: WIDTH,
    height: ROWS.length,
    format: PIXELFORMAT_RGBA8,
    levels: [data],
    mipmaps: false,
    addressU: ADDRESS_CLAMP_TO_EDGE,
    addressV: ADDRESS_CLAMP_TO_EDGE,
    minFilter: FILTER_LINEAR,
    magFilter: FILTER_LINEAR,
  });
};

/** 한 마을의 방향광이 실제 그림자를 반영한 직후 확산광만 물들입니다. 광택, 반사와 발광은 따로 계산됩니다. */
export const createVillageRamp = (device: GraphicsDevice, season: VillageSeason, time: DayTime) => {
  const engine = ShaderChunks.get(device, SHADERLANGUAGE_GLSL);
  const light = engine.get('lightEvaluationPS');
  const declaration = engine.get('litForwardDeclarationPS');
  if (!declaration || !light?.includes('evaluateLight{i}('))
    throw new Error('엔진의 광원 계산 조각이 바뀌었습니다.');
  const ramp = createRampTexture(device, season, time);

  /** 마을 재질은 결을 읽을 때 얻은 번호를 쓰고, 별도 모델은 각자 지정한 줄을 씁니다. */
  return (material: StandardMaterial, source: 'surface' | 'paint' | 'avatar') => {
    const row = source === 'surface' ? 'dSurfaceIndex' : ROWS.indexOf(source) + '.';
    material.shaderChunksVersion = '2.25';
    const chunks = material.getShaderChunks(SHADERLANGUAGE_GLSL);
    chunks.set('litForwardDeclarationPS', declaration + '\nuniform sampler2D uVillageRamp;\n');
    chunks.set(
      'lightEvaluationPS',
      /* glsl */ `
${light}
#if defined(LIGHT{i}) && LIGHT{i}TYPE == DIRECTIONAL
  vec2 rampUv = vec2((.5 + clamp(dAtten, 0., 1.) * ${WIDTH - 1}.) / ${WIDTH}., (.5 + ${row}) / ${ROWS.length}.);
  dDiffuseLight *= textureLod(uVillageRamp, rampUv, 0.).rgb * (255. / ${NEUTRAL}.);
#endif
`,
    );
    material.setParameter('uVillageRamp', ramp);
    material.update();
  };
};
