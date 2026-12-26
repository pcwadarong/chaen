import {
  ADDRESS_REPEAT,
  Color,
  FILTER_LINEAR,
  FILTER_LINEAR_MIPMAP_LINEAR,
  type GraphicsDevice,
  PIXELFORMAT_RGBA8,
  SHADERLANGUAGE_GLSL,
  type StandardMaterial,
  Texture,
} from 'playcanvas';

import { heightAt } from '@/widgets/village/model/village-ground';
import { LAMP_HEIGHT, VILLAGE_LAMPS } from '@/widgets/village/model/village-map';
import type { VillageMood } from '@/widgets/village/model/village-mood';

const DETAIL_URL = '/textures/village_detail.v2.webp';
/** 순서는 `scripts/build-village-detail.mjs`의 `SURFACES`와 같아야 합니다. */
const DETAIL_LAYERS = ['grass', 'dirt', 'stone', 'plaster', 'wood', 'roof'] as const;

/** 칸마다 둘레에 덧그려 둔 폭입니다. `scripts/build-village-detail.mjs`의 `GUTTER`와 같아야 합니다. */
const DETAIL_GUTTER = 16;

/** 결을 입힐 겉면의 종류입니다. */
export type Surface = (typeof DETAIL_LAYERS)[number];

/** 텍스처 한 장이 덮는 길이(m)입니다. */
export const SURFACE_SIZE: Record<Surface, number> = {
  dirt: 3.2,
  grass: 7,
  plaster: 3,
  roof: 2.6,
  stone: 2.2,
  wood: 1.5,
};

/** 점의 색에서 남는 네 번째 값에 겉면의 종류를 적습니다. 없으면 매끈합니다. */
export const encodeSurface = (surface?: Surface) =>
  surface ? (DETAIL_LAYERS.indexOf(surface) + 1) * 32 : 0;

/**
 * 겉면마다의 윤기(0~1)입니다. 첫 값은 결이 없는 매끈한 겉면이고, 나머지는 `DETAIL_LAYERS` 순서입니다.
 * 모두 같으면 나무도 돌도 한 가지 재료로 만든 것처럼 보입니다.
 */
const GLOSS = [0.5, 0.12, 0.1, 0.34, 0.2, 0.58, 0.62];

/** 엔진이 색을 먼저, 면의 방향을 나중에 구해서, 결은 색을 구할 때 한 번만 읽어 둡니다. */
const SAMPLE = /* glsl */ `
uniform mediump sampler2DArray uDetail;
uniform vec3 material_diffuse;
const float GLOSS[${GLOSS.length}] = float[${GLOSS.length}](${GLOSS.map(value => value.toFixed(2)).join(', ')});
/* 노멀의 두 축과 밝기입니다. 모두 0이 평평한 값입니다. */
vec3 dDetail;
float dSheen;

vec3 readDetail(vec2 at, float layer) {
  return texture(uDetail, vec3(at, layer)).rgb * 2. - 1.;
}
`;
const NORMAL = /* glsl */ `
void getNormal() {
  dNormalW = normalize(dTBN * vec3(dDetail.xy, sqrt(max(.1, 1. - dot(dDetail.xy, dDetail.xy)))));
}
`;
const GLOSSINESS = /* glsl */ `
void getGlossiness() {
  dGlossiness = dSheen;
}
`;

/** 하늘이 겉면에 비친 빛입니다. 환경맵을 굽지 않고 하늘의 두 색으로 셈해, 폰에서도 거의 공짜입니다. */
const SKY_SHEEN = /* glsl */ `
uniform vec3 uSkyHigh;
uniform vec3 uSkyLow;
void getEmission() {
  float up = reflect(-dViewDirW, dNormalW).y;
  vec3 sky = mix(uSkyLow, uSkyHigh, smoothstep(0., .9, up)) * smoothstep(-.35, .25, up);
  float slant = 1. - max(0., dot(dViewDirW, dNormalW));
  dEmission = sky * dGlossiness * dGlossiness * (.05 + .6 * slant * slant * slant * slant);
}
`;

/** 가로등의 빛이 닿는 거리(m)입니다. */
const LAMP_REACH = 5.2;

/** 위를 보는 면은 하늘빛을, 아래를 보는 면은 땅에 튕긴 따뜻한 빛을 받습니다. 고르게 비추면 그늘이 잿빛이 됩니다.
 * 가로등은 엔진의 조명으로 켜면 그만큼 셰이더가 무거워져, 그림자 없는 빛으로 여기서 더합니다. */
const AMBIENT = /* glsl */ `
uniform vec3 uLamps[${VILLAGE_LAMPS.length}];
uniform vec3 uLampLight;
vec3 modifyAmbient(vec3 ambient, vec3 worldNormal) {
  vec3 light = ambient * mix(vec3(.95, .74, .56), vec3(1.05, 1.1, 1.16), worldNormal.y * .5 + .5);
  float glow = 0.;
  for (int index = 0; index < ${VILLAGE_LAMPS.length}; index++) {
    vec3 toLamp = uLamps[index] - vPositionW;
    float away = dot(toLamp, toLamp);
    float reach = max(0., 1. - away / ${(LAMP_REACH ** 2).toFixed(1)});
    glow += reach * reach * (.35 + .65 * max(0., dot(toLamp, worldNormal) / sqrt(away)));
  }
  return light + uLampLight * glow;
}
float getReflectionOcclusion() {
  return 1.;
}
`;

/** 건물과 나무입니다. 겉면의 종류를 점의 색에서 읽습니다. */
const PROP_ALBEDO = /* glsl */ `
${SAMPLE}
void getAlbedo() {
  float kind = floor(vVertexColor.a * 255. / 32. + .5);
  dDetail = readDetail(vUv0, max(0., kind - 1.)) * step(.5, kind);
  dSheen = GLOSS[int(kind)];
  dAlbedo = material_diffuse * vVertexColor.rgb * (1. + dDetail.z);
}
`;

/** 땅입니다. 풀, 흙, 돌의 자리를 그린 그림대로 세 결을 섞고, 물건 밑을 어둡게 합니다. */
const GROUND_ALBEDO = /* glsl */ `
${SAMPLE}
uniform sampler2D uPainting;
uniform sampler2D uKinds;
uniform vec3 uWalker;
void getAlbedo() {
  vec2 at = vPositionW.xz;
  vec3 grass = readDetail(at / ${SURFACE_SIZE.grass.toFixed(2)}, 0.);
  vec3 dirt = readDetail(at / ${SURFACE_SIZE.dirt.toFixed(2)}, 1.);
  vec3 stone = readDetail(at / ${SURFACE_SIZE.stone.toFixed(2)}, 2.);
  vec3 kinds = texture(uKinds, vUv0).rgb;
  /* 뛰어오르면 발밑의 그늘이 옅어집니다. */
  float foot = (1. - smoothstep(.08, .38, distance(at, uWalker.xz))) * .8 * max(0., 1. - abs(uWalker.y - vPositionW.y) * 1.6);
  dDetail = mix(mix(grass, dirt, kinds.r), stone, kinds.g);
  dAlbedo = material_diffuse * texture(uPainting, vUv0).rgb * (1. + dDetail.z) * mix(vec3(1.), vec3(.42, .4, .5), max(kinds.b, foot));
  dSheen = mix(mix(GLOSS[1], GLOSS[2], kinds.r), GLOSS[3], kinds.g);
}
`;

/** 회색으로 나란히 놓인 세 칸을 한 픽셀의 세 값으로 모읍니다. */
const readLayers = async (signal: AbortSignal) => {
  const response = await fetch(DETAIL_URL, { signal });
  if (!response.ok) throw new Error(`${DETAIL_URL}: ${response.status}`);
  const image = await createImageBitmap(await response.blob());
  const cell = image.width / 3;
  const size = cell - DETAIL_GUTTER * 2;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = cell;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('질감을 읽을 캔버스를 만들지 못했습니다.');
  const layers = DETAIL_LAYERS.map((_, layer) => {
    context.drawImage(image, 0, -layer * cell);
    const { data } = context.getImageData(0, 0, image.width, cell);
    const pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y += 1)
      for (let x = 0; x < size; x += 1) {
        const to = (y * size + x) * 4;
        [0, 1, 2].forEach(panel => {
          pixels[to + panel] =
            data[((y + DETAIL_GUTTER) * image.width + panel * cell + x + DETAIL_GUTTER) * 4];
        });
        pixels[to + 3] = 255;
      }

    return pixels;
  });
  image.close();

  return { layers, size };
};

/** 화면에 보이는 색을 셰이더가 계산하는 빛의 양으로 바꿉니다. */
const toLinear = (color: string) => {
  const { b, g, r } = new Color().fromString(color).linear();

  return [r, g, b];
};

/** 결이 없는 매끈한 한 칸입니다. */
const FLAT = { layers: DETAIL_LAYERS.map(() => Uint8Array.of(128, 128, 128, 255)), size: 1 };

/**
 * 겉면의 결을 받습니다. 받지 못해도 마을은 매끈하게 보입니다.
 *
 * @param signal 떠나면 받기를 그만둡니다.
 */
export const loadDetail = (signal: AbortSignal) => readLayers(signal).catch(() => FLAT);

export type Detail = Awaited<ReturnType<typeof loadDetail>>;

/**
 * 재질에 결을 입히는 함수를 만듭니다. 결은 한 텍스처에 층으로 담아, 겉면이 여러 종류여도 한 번에 그립니다.
 *
 * @param device 텍스처를 올릴 장치입니다.
 * @param detail 받아 둔 결입니다.
 * @param mood 겉면에 비칠 하늘과 가로등의 빛입니다.
 */
export const createDetail = (
  device: GraphicsDevice,
  { layers, size }: Detail,
  mood: VillageMood,
) => {
  const [high, , low] = mood.sky.map(toLinear);
  const lampLight = toLinear(mood.glow).map(value => value * mood.lamp);
  const lamps = VILLAGE_LAMPS.flatMap(({ x, z }) => [x, heightAt(x, z) + LAMP_HEIGHT, z]);
  const texture = new Texture(device, {
    addressU: ADDRESS_REPEAT,
    addressV: ADDRESS_REPEAT,
    anisotropy: 4,
    arrayLength: layers.length,
    format: PIXELFORMAT_RGBA8,
    height: size,
    levels: [layers],
    magFilter: FILTER_LINEAR,
    minFilter: FILTER_LINEAR_MIPMAP_LINEAR,
    mipmaps: true,
    name: 'village-detail',
    width: size,
  });
  // 노멀맵을 쓰는 재질로 알려야 엔진이 겉면의 방향 축과 텍스처 자리를 넘겨 줍니다. 값은 위의 셰이더가 정합니다.
  const flat = new Texture(device, {
    format: PIXELFORMAT_RGBA8,
    height: 1,
    levels: [Uint8Array.of(128, 128, 255, 255)],
    mipmaps: false,
    name: 'village-flat',
    width: 1,
  });

  /** `ground`를 주면 땅으로 보고, 칠한 그림 위에 겉면의 종류대로 결을 섞습니다. */
  return (material: StandardMaterial, ground?: { kinds: Texture; painting: Texture }) => {
    material.normalMap = flat;
    const chunks = material.getShaderChunks(SHADERLANGUAGE_GLSL);
    // 윤기의 밝기입니다. 0이면 엔진이 윤기를 셈하지 않습니다.
    material.specular = new Color(0.22, 0.22, 0.22);
    chunks.set('normalMapPS', NORMAL);
    chunks.set('glossPS', GLOSSINESS);
    chunks.set('emissivePS', SKY_SHEEN);
    chunks.set('ambientModifierPS', AMBIENT);
    chunks.set('diffusePS', ground ? GROUND_ALBEDO : PROP_ALBEDO);
    material.setParameter('uDetail', texture);
    material.setParameter('uSkyHigh', high);
    material.setParameter('uSkyLow', low);
    material.setParameter('uLamps[0]', lamps);
    material.setParameter('uLampLight', lampLight);
    if (ground) {
      material.setParameter('uKinds', ground.kinds);
      material.setParameter('uPainting', ground.painting);
    }
    material.update();
  };
};
