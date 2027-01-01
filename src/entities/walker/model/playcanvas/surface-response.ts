import {
  DETAIL_LAYERS,
  type Finish,
  FINISHES,
  type Surface,
} from '@/entities/walker/model/playcanvas/surface';

type Response = {
  gloss: number;
  specular: number;
  sheen: number;
  rim: number;
};

export type MaterialKind = 'paint' | Surface | Finish;

/**
 * 같은 물체가 놓인 장소에 따라 재질이 바뀌지 않게 합니다.
 * 직접광의 광택과 선형 반사율, 주변을 되비추는 정면과 가장자리의 세기 순서입니다.
 */
export const RESPONSE = {
  paint: { gloss: 0.46, specular: 0.036, sheen: 0.05, rim: 0.12 },
  grass: { gloss: 0.12, specular: 0.036, sheen: 0.003, rim: 0.03 },
  dirt: { gloss: 0.1, specular: 0.036, sheen: 0.002, rim: 0.02 },
  stone: { gloss: 0.34, specular: 0.036, sheen: 0.05, rim: 0.09 },
  plaster: { gloss: 0.2, specular: 0.023, sheen: 0.018, rim: 0.06 },
  wood: { gloss: 0.48, specular: 0.023, sheen: 0.07, rim: 0.1 },
  rawWood: { gloss: 0.16, specular: 0.012, sheen: 0.009, rim: 0.028 },
  roof: { gloss: 0.62, specular: 0.036, sheen: 0.08, rim: 0.14 },
  brass: { gloss: 0.61, specular: 0.045, sheen: 0.52, rim: 0.14 },
  iron: { gloss: 0.56, specular: 0.041, sheen: 0.2, rim: 0.12 },
  glass: { gloss: 0.65, specular: 0.043, sheen: 0.27, rim: 0.23 },
  cloth: { gloss: 0.2, specular: 0.008, sheen: 0.008, rim: 0.018 },
  leaf: { gloss: 0.39, specular: 0.026, sheen: 0.045, rim: 0.08 },
} as const satisfies Record<MaterialKind, Response>;

/** 한 메시가 한 칠을 쓰면 균일 변수로, 여러 칠을 쓰면 아래의 정점별 표로 전달합니다. */
export const surfaceParams = (kind: MaterialKind) => {
  const { gloss, specular, sheen, rim } = RESPONSE[kind];
  return [gloss, specular, sheen, rim];
};

/** 반사할 주변빛은 각 공간에서 얻고, 시선 각도에 따른 반사율은 공통으로 계산합니다. */
export const SURFACE_REFLECTION = /* glsl */ `
float surfaceReflection(vec4 surface, float facing) {
  float edge = 1. - clamp(abs(facing), 0., 1.);
  return surface.z + surface.w * edge * edge * edge;
}
`;

const kinds = ['paint', ...DETAIL_LAYERS, ...FINISHES] as const;

/** 도형을 묶어서 그릴 때도 다른 텍스처를 읽지 않고 마감과 결의 번호로 같은 표를 찾습니다. */
export const BATCH_RESPONSE = /* glsl */ `
const vec4 SURFACES[${kinds.length}] = vec4[${kinds.length}](
  ${kinds.map(kind => 'vec4(' + surfaceParams(kind).join(', ') + ')').join(',\n  ')}
);
vec4 dSurface;
`;
