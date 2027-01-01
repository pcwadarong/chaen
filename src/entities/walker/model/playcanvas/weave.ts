import { INTERIOR_MAPS, WEAVE_DETAIL } from '@/entities/scene/model/interior-maps';

/** 가구와 러그의 실제 크기를 기준으로 짜임의 간격과 밝기를 맞춥니다. */
export const WEAVE_SCALE = [WEAVE_DETAIL.perMeter, INTERIOR_MAPS.weave.gain, WEAVE_DETAIL.strength];

/** 각 면과 가장 가까운 좌표 평면을 골라 등받이와 좌판에 같은 밀도로 천을 입힙니다. */
export const WEAVE_SAMPLE = /* glsl */ `
float readWeave(sampler2D cloth, vec3 scale, vec3 position) {
  vec3 facing = abs(cross(dFdx(position), dFdy(position)));
  vec2 uv = facing.y > max(facing.x, facing.z) ? position.xz : facing.x > facing.z ? position.zy : position.xy;
  float thread = texture2D(cloth, uv * scale.x).r * scale.y;
  return mix(1., thread, scale.z);
}
`;
