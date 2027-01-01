import {
  ADDRESS_REPEAT,
  Color,
  FILTER_LINEAR,
  FILTER_LINEAR_MIPMAP_LINEAR,
  type GraphicsDevice,
  PIXELFORMAT_RGBA8,
  ShaderChunks,
  SHADERLANGUAGE_GLSL,
  type StandardMaterial,
  Texture,
} from 'playcanvas';

import {
  DETAIL_LAYERS,
  DETAIL_URL,
  EXTERIOR_UV_SPAN,
  FINISH_START,
  SURFACE_SIZE,
  SURFACE_STRIDE,
} from '@/entities/walker/model/playcanvas/surface';
import {
  BATCH_RESPONSE,
  RESPONSE,
  SURFACE_REFLECTION,
  surfaceParams,
} from '@/entities/walker/model/playcanvas/surface-response';
import { takeFetch } from '@/shared/lib/assets/early-fetch';

/** 칸마다 둘레에 덧그려 둔 폭입니다. `scripts/build-village-detail.mjs`의 `GUTTER`와 같아야 합니다. */
const DETAIL_GUTTER = 16;

/** 엔진이 색을 먼저, 면의 방향을 나중에 구해서, 결은 색을 구할 때 한 번만 읽어 둡니다. */
const DETAIL_SAMPLE = /* glsl */ `
uniform mediump sampler2DArray uDetail;
uniform vec3 material_diffuse;
${BATCH_RESPONSE}
/* 노멀의 두 축과 밝기입니다. 모두 0이 평평한 값입니다. */
vec3 dDetail;
/* 재질의 반사와 확산광이 같은 번호를 읽습니다. */
float dSurfaceIndex;

vec3 readDetail(vec2 at, float layer) {
  return texture(uDetail, vec3(at, layer)).rgb * 2. - 1.;
}
`;
/** 방과 마을의 정점 알파를 같은 규칙으로 풉니다. 마감이 없는 돌만 이끼 농도를 넘깁니다. */
export const PROP_SAMPLE = /* glsl */ `
${DETAIL_SAMPLE}
float readSurface() {
  float code = floor(vVertexColor.a * 255. + .5);
  float kind = floor(code / ${SURFACE_STRIDE}.);
  float tag = code - kind * ${SURFACE_STRIDE}.;
  dSurfaceIndex = tag < ${FINISH_START}. ? kind : ${DETAIL_LAYERS.length + 1}. + tag - ${FINISH_START}.;
  dSurface = SURFACES[int(dSurfaceIndex)];
  dDetail = readDetail(vUv0, max(0., kind - 1.)) * step(.5, kind);
  return tag;
}
`;

const MOSS = /* glsl */ `
/* 물가에만 기존 풀 텍스처를 겹칩니다. 두 방향에서 읽어 가파른 돌에서도 결이 늘어지지 않게 합니다. */
vec3 withMoss(vec3 base, float mask) {
  if (mask < .025) return base;
  vec2 at = vPositionW.xz;
  vec2 slope = vPositionW.y * vec2(.48, .72);
  float lod = log2(max(1., distance(view_position, vPositionW) * .55));
  float grain = textureLod(uDetail, vec3((at + slope) / .81, 0.), lod).z
              + textureLod(uDetail, vec3((at - slope) / .46, 0.), lod + .8).z - 1.;
  float coverage = smoothstep(.25, .72, mask + grain * 3.);
  vec3 moss = mix(vec3(.093, .146, .032), vec3(.258, .34, .083), clamp(.45 + grain * 6., 0., 1.));
  return mix(base, moss, .83 * coverage);
}
`;
const NORMAL = /* glsl */ `
void getNormal() {
  dNormalW = normalize(dTBN * vec3(dDetail.xy, sqrt(max(.1, 1. - dot(dDetail.xy, dDetail.xy)))));
}
`;
const GLOSSINESS = /* glsl */ `
void getGlossiness() {
  dGlossiness = dSurface.x;
}
`;

/** 하늘이 겉면에 비친 빛입니다. 환경맵을 굽지 않고 하늘의 두 색으로 셈해, 폰에서도 거의 공짜입니다. */
const SKY_LIGHT = /* glsl */ `
${SURFACE_REFLECTION}
uniform vec3 uSkyHigh;
uniform vec3 uSkyLow;
vec3 skyLight(vec4 surface) {
  float up = reflect(-dViewDirW, dNormalW).y;
  vec3 sky = mix(uSkyLow, uSkyHigh, smoothstep(0., .9, up)) * smoothstep(-.35, .25, up);
  return sky * .25 * surfaceReflection(surface, dot(dViewDirW, dNormalW));
}
`;

/** 엔진이 반사색을 선형으로 바꾸므로 칠의 선형 반사율을 먼저 감마 색으로 돌려줍니다. */
const paintSpecular = () => {
  const { specular } = RESPONSE.paint;
  return new Color(specular, specular, specular).gamma();
};

/** 가로등의 빛이 닿는 거리(m)입니다. */
const LAMP_REACH = 5.2;

/** 위를 보는 면은 하늘빛을, 아래를 보는 면은 땅에 튕긴 따뜻한 빛을 받습니다. 고르게 비추면 그늘이 잿빛이 됩니다.
 * 가로등은 엔진의 조명으로 켜면 그만큼 셰이더가 무거워져, 그림자 없는 빛으로 여기서 더합니다. */
/** 공간에 배치한 등불 수만큼만 빛을 더합니다. */
const ambient = (count: number) => /* glsl */ `
uniform vec3 uLamps[${count}];
uniform vec3 uLampLight;
vec3 modifyAmbient(vec3 ambient, vec3 worldNormal) {
  vec3 light = ambient * mix(vec3(.95, .74, .56), vec3(1.05, 1.1, 1.16), worldNormal.y * .5 + .5);
  float glow = 0.;
  for (int index = 0; index < ${count}; index++) {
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
${PROP_SAMPLE}
${MOSS}
void getAlbedo() {
  float tag = readSurface();
  float mask = tag < ${FINISH_START}. ? tag / ${FINISH_START - 1}. : 0.;
  dAlbedo = material_diffuse * withMoss(vVertexColor.rgb, mask) * (1. + dDetail.z);
}
`;

/** 외벽의 정점 알파에는 벽등 밝기가 있으므로 두 번째 UV에 무늬와 반사율의 번호를 따로 둡니다. */
const EXTERIOR_ALBEDO = /* glsl */ `
${DETAIL_SAMPLE}
void getAlbedo() {
  vec2 slot = floor(vUv1 * 255. + .5);
  dSurfaceIndex = slot.y;
  dSurface = SURFACES[int(dSurfaceIndex)];
  vec2 uv = (vUv0 - .5) * ${EXTERIOR_UV_SPAN}.;
  dDetail = readDetail(uv, max(0., slot.x - 1.)) * step(.5, slot.x);
  dAlbedo = material_diffuse * vVertexColor.rgb * (1. + dDetail.z);
}
`;

/** 땅입니다. 풀, 흙, 돌의 자리를 그린 그림대로 세 결을 섞고, 물건 밑을 어둡게 합니다. */
const GROUND_ALBEDO = /* glsl */ `
${DETAIL_SAMPLE}
${MOSS}
uniform sampler2D uPainting;
uniform sampler2D uKinds;
uniform vec4 uWalker;
uniform vec3 uGuide;
void getAlbedo() {
  vec2 at = vPositionW.xz;
  vec3 grass = readDetail(at / ${SURFACE_SIZE.grass.toFixed(2)}, 0.);
  /* 잔 얼룩은 가까운 풀에만 남깁니다. 먼 언덕에서 반복 무늬가 드러나지 않게 합니다. */
  float closeUp = 1. - smoothstep(11., 32., distance(view_position, vPositionW));
  float fringe = readDetail(at.yx / 2.93, 0.).z;
  grass.z = (grass.z + fringe * .64) * (.18 + .82 * closeUp);
  vec3 dirt = readDetail(at / ${SURFACE_SIZE.dirt.toFixed(2)}, 1.);
  vec3 stone = readDetail(at / ${SURFACE_SIZE.stone.toFixed(2)}, 2.);
  /* 풀과 흙이 섞이는 길가만 흔듭니다. 그늘은 가구 밑에 고정합니다. */
  vec2 grassUv = vUv0 + vec2(grass.z, fringe) * .011 * closeUp;
  float dirtMask = texture(uKinds, grassUv).r;
  vec2 groundMask = texture(uKinds, vUv0).gb;
  float shade = groundMask.y;
  float plaza = vVertexColor.a;
  /* 뛰어오르면 발밑의 그늘이 옅어집니다. */
  float radius = distance(at, uWalker.xz);
  float foot = (1. - smoothstep(.08, .38, radius)) * .8 * max(0., 1. - abs(uWalker.y - vPositionW.y) * 1.6);
  /* 토끼가 있을 때만 나무 그늘 속에서도 네 발이 닿는 자리를 남깁니다. */
  if (uGuide.z > 0.) {
    vec2 delta = at - uGuide.xy;
    foot = max(foot, (1. - smoothstep(.0025, .070, dot(delta, delta))) * uGuide.z);
  }
  dDetail = mix(mix(grass, dirt, dirtMask), stone, plaza);
  /* 광장은 메시의 색, 풀과 길은 바닥 그림의 색을 씁니다. */
  vec3 base = mix(texture(uPainting, grassUv).rgb, vVertexColor.rgb, plaza);
  dAlbedo = material_diffuse * withMoss(base, groundMask.x) * (1. + dDetail.z * mix(1.42, .92, plaza)) * mix(vec3(1.), vec3(.36, .33, .38), max(shade, foot));
  /* 착장을 받는 중에도 이동을 따라가는 위치 표시를 땅에 함께 그립니다. */
  if (uWalker.w > 0.) {
    float ring = 1. - smoothstep(.012, .032, abs(radius - .23));
    float center = 1. - smoothstep(.05, .07, radius);
    dAlbedo = mix(dAlbedo, vec3(1., .92, .72), max(ring, center));
  }
  dSurfaceIndex = mix(1. + dirtMask, 3., plaza);
  dSurface = mix(mix(SURFACES[1], SURFACES[2], dirtMask), SURFACES[3], plaza);
}
`;

/** 회색으로 나란히 놓인 세 칸을 한 픽셀의 세 값으로 모읍니다. */
const readLayers = async (signal: AbortSignal) => {
  const response = await takeFetch(DETAIL_URL, signal);
  if (!response.ok) throw new Error(`${DETAIL_URL}: ${response.status}`);
  const image = await createImageBitmap(await response.blob());
  try {
    signal.throwIfAborted();
    const cell = image.width / 3;
    const size = cell - DETAIL_GUTTER * 2;
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = cell;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('질감을 읽을 캔버스를 만들지 못했습니다.');
    const stride = cell * 4;
    const layers = DETAIL_LAYERS.map((_, layer) => {
      context.drawImage(image, 0, -layer * cell);
      const { data } = context.getImageData(0, 0, image.width, cell);
      const pixels = new Uint8Array(size * size * 4);
      let to = 0;
      for (let y = 0; y < size; y += 1) {
        let from = ((y + DETAIL_GUTTER) * image.width + DETAIL_GUTTER) * 4;
        // 같은 행의 세 칸에서 명암을 읽습니다. 픽셀마다 배열과 콜백을 만들지 않습니다.
        for (let x = 0; x < size; x += 1, from += 4) {
          pixels[to++] = data[from];
          pixels[to++] = data[from + stride];
          pixels[to++] = data[from + stride * 2];
          pixels[to++] = 255;
        }
      }
      return pixels;
    });
    return { layers, size };
  } finally {
    image.close();
  }
};

/** 화면에 보이는 색을 셰이더가 계산하는 빛의 양으로 바꿉니다. */
const toLinear = (color: string) => {
  const { b, g, r } = new Color().fromString(color).linear();

  return [r, g, b];
};

/** 결이 없는 매끈한 한 칸입니다. */
const FLAT = { layers: DETAIL_LAYERS.map(() => Uint8Array.of(128, 128, 128, 255)), size: 1 };

export type Detail = Awaited<ReturnType<typeof readLayers>>;
let decoded: Detail | undefined;

/** 방을 옮겨도 한 번 푼 원본만 공유합니다. 취소나 실패는 저장하지 않아 다음 진입에 다시 받습니다. */
export const loadDetail = async (signal: AbortSignal): Promise<Detail> => {
  if (decoded) return decoded;
  try {
    decoded = await readLayers(signal);
    return decoded;
  } catch {
    return FLAT;
  }
};

/**
 * 마을과 실내에 같은 결, 노멀, 윤기 계산을 연결합니다.
 * 재질을 여러 개 묶어도 장면당 텍스처 배열은 한 번만 올립니다.
 */
export const createDetailMaps = (device: GraphicsDevice, { layers, size }: Detail) => {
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

  /** 실내외에서 공통으로 쓰는 셰이더 조각을 먼저 붙입니다. */
  return (material: StandardMaterial) => {
    material.shaderChunksVersion = '2.25';
    material.normalMap = flat;
    const chunks = material.getShaderChunks(SHADERLANGUAGE_GLSL);
    // 윤기의 밝기입니다. 0이면 엔진이 윤기를 셈하지 않습니다.
    material.specular = paintSpecular();
    chunks.set(
      'specularPS',
      /* glsl */ `
      void getSpecularity() {
        dSpecularity = vec3(dSurface.y);
      }
    `,
    );
    chunks.set('normalMapPS', NORMAL);
    chunks.set('glossPS', GLOSSINESS);
    material.setParameter('uDetail', texture);
    return chunks;
  };
};

/**
 * 재질에 결을 입히는 함수를 만듭니다. 결은 한 텍스처에 층으로 담아, 겉면이 여러 종류여도 한 번에 그립니다.
 *
 * @param device 텍스처를 올릴 장치입니다.
 * @param detail 받아 둔 결입니다.
 * @param lamps 각 등불의 월드 좌표입니다.
 * @param mood 겉면에 비칠 하늘과 가로등의 빛입니다.
 */
export const createDetail = (
  device: GraphicsDevice,
  detail: Detail,
  mood: { sky: readonly [string, string, string]; glow: string; lamp: number },
  lamps: readonly [number, number, number][],
) => {
  const [high, , low] = mood.sky.map(toLinear);
  const lampLight = toLinear(mood.glow).map(value => value * mood.lamp);

  const applyMaps = createDetailMaps(device, detail);

  /** `ground`를 주면 땅으로 보고, 칠한 그림 위에 겉면의 종류대로 결을 섞습니다. */
  const applyDetail = (
    material: StandardMaterial,
    ground?: { kinds: Texture; painting: Texture },
  ) => {
    const chunks = applyMaps(material);
    chunks.set(
      'emissivePS',
      /* glsl */ `${SKY_LIGHT}
      void getEmission() { dEmission = skyLight(dSurface); }
    `,
    );
    chunks.set('ambientModifierPS', ambient(lamps.length));
    chunks.set('diffusePS', ground ? GROUND_ALBEDO : PROP_ALBEDO);
    material.setParameter('uSkyHigh', high);
    material.setParameter('uSkyLow', low);
    material.setParameter('uLamps[0]', lamps.flat());
    material.setParameter('uLampLight', lampLight);
    if (ground) {
      material.setParameter('uKinds', ground.kinds);
      material.setParameter('uPainting', ground.painting);
      material.setParameter('uGuide', [0, 0, 0]);
    }
    material.update();
  };

  /** 건물은 부품마다 다른 반사를 벽등의 발광에 더합니다. 게시판은 내장 그림을 그대로 읽습니다. */
  const applyExteriorPaint = (paint: StandardMaterial) => {
    const emission = ShaderChunks.get(device, SHADERLANGUAGE_GLSL).get('emissivePS')?.trimEnd();
    if (!emission?.endsWith('}')) throw new Error('엔진의 발광 조각(emissivePS)이 바뀌었습니다.');
    paint.shaderChunksVersion = '2.25';
    paint.glossInvert = false;
    paint.useMetalness = false;
    const exterior = paint.name === 'exterior';
    if (exterior) {
      /** 마감 번호를 담은 UV1은 별도 이미지가 없어도 프래그먼트 셰이더에 넘깁니다. */
      paint.onUpdateShader = options => {
        options.forceUv1 = true;
        return options;
      };
      applyMaps(paint).set('diffusePS', EXTERIOR_ALBEDO);
    } else {
      paint.gloss = RESPONSE.paint.gloss;
      paint.specular = paintSpecular();
      paint.setParameter('uSurface', surfaceParams('paint'));
    }
    paint.getShaderChunks(SHADERLANGUAGE_GLSL).set(
      'emissivePS',
      /* glsl */ `
      ${SKY_LIGHT}
      ${exterior ? '' : 'uniform vec4 uSurface;'}
      ${emission.slice(0, -1)}
        dEmission += skyLight(${exterior ? 'dSurface' : 'uSurface'});
      }
    `,
    );
    paint.setParameter('uSkyHigh', high);
    paint.setParameter('uSkyLow', low);
    paint.update();
  };
  return { applyDetail, applyExteriorPaint };
};
