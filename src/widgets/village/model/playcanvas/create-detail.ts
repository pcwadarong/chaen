import {
  ADDRESS_REPEAT,
  FILTER_LINEAR,
  FILTER_LINEAR_MIPMAP_LINEAR,
  type GraphicsDevice,
  PIXELFORMAT_RGBA8,
  SHADERLANGUAGE_GLSL,
  type StandardMaterial,
  Texture,
} from 'playcanvas';

const DETAIL_URL = '/textures/village_detail.v1.webp';
/** 순서는 `scripts/build-village-detail.mjs`의 텍스처와 같아야 합니다. */
const DETAIL_LAYERS = ['grass', 'dirt', 'stone', 'plaster', 'wood', 'roof'] as const;

/** 결을 입힐 겉면의 종류입니다. */
export type Surface = (typeof DETAIL_LAYERS)[number];

/** 텍스처 한 장이 덮는 길이(m)입니다. */
export const SURFACE_SIZE: Record<Surface, number> = {
  dirt: 2.6,
  grass: 2.4,
  plaster: 2.2,
  roof: 2.4,
  stone: 2,
  wood: 1.1,
};

/** 점의 색에서 남는 네 번째 값에 겉면의 종류를 적습니다. 없으면 매끈합니다. */
export const encodeSurface = (surface?: Surface) =>
  surface ? (DETAIL_LAYERS.indexOf(surface) + 1) * 32 : 0;

/** 결의 밝고 어두운 폭과, 요철의 세기입니다. */
const TONE = 0.62;
const BUMP = 0.75;

/** 엔진이 색을 먼저, 면의 방향을 나중에 구해서, 결은 색을 구할 때 한 번만 읽어 둡니다. */
const SAMPLE = /* glsl */ `
uniform mediump sampler2DArray uDetail;
uniform float uTone;
uniform float uBump;
uniform vec3 material_diffuse;
/* 노멀의 두 축과 밝기입니다. 모두 0이 평평한 값입니다. */
vec3 dDetail;

vec3 readDetail(vec2 at, float layer) {
  return texture(uDetail, vec3(at, layer)).rgb * 2. - 1.;
}
`;
const NORMAL = /* glsl */ `
void getNormal() {
  dNormalW = normalize(dTBN * normalize(vec3(dDetail.xy * uBump, 1.)));
}
`;

/** 건물과 나무입니다. 겉면의 종류를 점의 색에서 읽습니다. */
const PROP_ALBEDO = /* glsl */ `
${SAMPLE}
void getAlbedo() {
  float kind = floor(vVertexColor.a * 255. / 32. + .5);
  dDetail = readDetail(vUv0, max(0., kind - 1.)) * step(.5, kind);
  dAlbedo = material_diffuse * vVertexColor.rgb * (1. + dDetail.z * uTone);
}
`;

/** 땅입니다. 풀, 흙, 돌의 자리를 그린 그림대로 세 결을 섞습니다. */
const GROUND_ALBEDO = /* glsl */ `
${SAMPLE}
uniform sampler2D uPainting;
uniform sampler2D uKinds;
void getAlbedo() {
  vec2 at = vPositionW.xz;
  vec3 grass = readDetail(at / ${SURFACE_SIZE.grass.toFixed(2)}, 0.);
  vec3 dirt = readDetail(at / ${SURFACE_SIZE.dirt.toFixed(2)}, 1.);
  vec3 stone = readDetail(at / ${SURFACE_SIZE.stone.toFixed(2)}, 2.);
  vec2 kinds = texture(uKinds, vUv0).rg;
  dDetail = mix(mix(grass, dirt, kinds.r), stone, kinds.g);
  dAlbedo = material_diffuse * texture(uPainting, vUv0).rgb * (1. + dDetail.z * uTone);
}
`;

/** 회색으로 나란히 놓인 세 칸을 한 픽셀의 세 값으로 모읍니다. */
const readLayers = async (signal: AbortSignal) => {
  const response = await fetch(DETAIL_URL, { signal });
  if (!response.ok) throw new Error(`${DETAIL_URL}: ${response.status}`);
  const image = await createImageBitmap(await response.blob());
  const size = image.width / 3;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('질감을 읽을 캔버스를 만들지 못했습니다.');
  const layers = DETAIL_LAYERS.map((_, layer) => {
    context.drawImage(image, 0, -layer * size);
    const { data } = context.getImageData(0, 0, image.width, size);
    const pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y += 1)
      for (let x = 0; x < size; x += 1) {
        const to = (y * size + x) * 4;
        [0, 1, 2].forEach(panel => {
          pixels[to + panel] = data[(y * image.width + panel * size + x) * 4];
        });
        pixels[to + 3] = 255;
      }

    return pixels;
  });
  image.close();

  return { layers, size };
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
 * 재질에 결을 입히는 함수를 만듭니다. 결은 한 텍스처에 층으로 담아, 겉면이 여섯 종류여도 한 번에 그립니다.
 *
 * @param device 텍스처를 올릴 장치입니다.
 * @param detail 받아 둔 결입니다.
 */
export const createDetail = (device: GraphicsDevice, { layers, size }: Detail) => {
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
    chunks.set('normalMapPS', NORMAL);
    chunks.set('diffusePS', ground ? GROUND_ALBEDO : PROP_ALBEDO);
    material.setParameter('uDetail', texture);
    material.setParameter('uTone', TONE);
    material.setParameter('uBump', BUMP);
    if (ground) {
      material.setParameter('uKinds', ground.kinds);
      material.setParameter('uPainting', ground.painting);
    }
    material.update();
  };
};
