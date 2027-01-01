import { Color, type GraphicsDevice, StandardMaterial, type Texture } from 'playcanvas';

import {
  createDetailMaps,
  type Detail,
  PROP_SAMPLE,
} from '@/entities/walker/model/playcanvas/create-detail';
import type { RoomLamps } from '@/entities/walker/model/playcanvas/room-lamps';
import { FINISH_TAG } from '@/entities/walker/model/playcanvas/surface';
import { SURFACE_REFLECTION } from '@/entities/walker/model/playcanvas/surface-response';
import { WEAVE_SAMPLE, WEAVE_SCALE } from '@/entities/walker/model/playcanvas/weave';

/** 정점 마감 중 황동과 유리에만 창과 벽의 윤곽을 더합니다. */
const PAINT = /* glsl */ `
${PROP_SAMPLE}
${WEAVE_SAMPLE}
uniform sampler2D uWeave;
uniform vec3 uWeaveScale;
uniform float uNight;
float brass, glass;
void getAlbedo() {
  float tag = readSurface();
  brass = float(tag == ${FINISH_TAG.brass}.);
  glass = float(tag == ${FINISH_TAG.glass}.);
  dAlbedo = material_diffuse * vVertexColor.rgb * (1. + dDetail.z);
  if (tag == ${FINISH_TAG.cloth}.) dAlbedo *= readWeave(uWeave, uWeaveScale, vPositionW);
}
`;

/** 실내의 벽과 창이 황동과 유리의 곡면에 비치는 폭을 정합니다. 천에는 약한 테두리 빛만 남깁니다. */
const BOUNCE = /* glsl */ `
${SURFACE_REFLECTION}
void getEmission() {
  vec3 bounce = reflect(-dViewDirW, dNormalW);
  float edge = 1. - clamp(dot(dViewDirW, dNormalW), 0., 1.);
  float upstairs = smoothstep(-.2, .65, bounce.y);
  vec3 wall = mix(vec3(.50,.26,.10), vec3(.82,.76,.61), upstairs);
  vec3 tint = mix(wall, vec3(.36,.30,.32), .52 * uNight);
  float rim = edge * edge * edge;
  dEmission = tint * .23 * surfaceReflection(dSurface, dot(dViewDirW, dNormalW));
  if (brass + glass > 0.) {
    float strip = smoothstep(.50,.91,abs(dot(bounce,vec3(.91,.32,.26))));
    float glint = smoothstep(.92,1.,dot(bounce,vec3(-.76,.46,.45)));
    dEmission += brass * vec3(1.,.71,.27) * (.09*upstairs + .21*strip + .11*rim) * (1. - .32*uNight);
    dEmission += (brass + glass*.6) * glint * vec3(.49,.39,.22);
    dEmission += glass * vec3(.035,.083,.03) * (.3 + rim + strip);
  }
}
`;

/** 첫 광원은 책상 스탠드입니다. 갓 아래 수평면에 빛을 모으고 나머지 등은 사방으로 퍼뜨립니다. */
const ambient = (count: number) => /* glsl */ `
uniform vec3 uLamps[${count}];
uniform float uLevels[${count}];
uniform vec3 uLampLight;
vec3 modifyAmbient(vec3 ambient, vec3 worldNormal) {
  vec3 light = ambient * mix(vec3(.95,.74,.56), vec3(1.05,1.1,1.16), worldNormal.y * .5 + .5);
  light *= mix(vec3(.97,.95,.94), vec3(.95,.95,1.05), uNight);
  float glow = 0.;
  for (int i = 0; i < ${count}; i++) {
    if (uLevels[i] == 0.) continue;
    vec3 toLamp = uLamps[i] - vPositionW;
    float away = dot(toLamp,toLamp);
    float facing = max(0.,dot(toLamp,worldNormal) * inversesqrt(max(.0002,away)));
    float reach = max(0., 1. - away * (i == 0 ? .157 : .105));
    float strength = .35 + .65 * facing;
    if (i == 0) {
      float beam = smoothstep(-.04,.35,toLamp.y) * smoothstep(.02,.60,worldNormal.y);
      strength = .14 + .50 * facing + 1.77 * beam;
    }
    glow += uLevels[i] * reach * reach * strength * 3.05 / (1. + 1.93 * away);
  }
  return light + uLampLight * glow;
}
float getReflectionOcclusion() { return 1.; }
`;

/** 책상 위에서 여러 빛이 겹쳐도 종이에 인쇄된 사진과 나뭇결이 하얗게 날아가지 않게 합니다. */
const COMBINE = /* glsl */ `
vec3 combineColor(vec3 albedo, vec3 sheenSpecularity, float clearcoatSpecularity) {
  float peak = max(max(dDiffuseLight.r, dDiffuseLight.g), dDiffuseLight.b);
  float high = max(0., peak - .92);
  vec3 soft = dDiffuseLight * (1. - high*high / ((high+.78) * max(peak,.001)));
  return albedo * soft * (1. - brass * .23) + dSpecularLight;
}
`;

/** 실내 전용 재질 하나를 공유하고 스위치를 누르면 빛의 세기 배열만 갱신합니다. */
export const createRoomSurface = (
  device: GraphicsDevice,
  detail: Detail,
  weave: Texture,
  lamps: RoomLamps,
  night: boolean,
  intensity: number,
) => {
  const material = new StandardMaterial();
  material.diffuseVertexColor = true;
  material.vertexColorGamma = true;
  const chunks = createDetailMaps(device, detail)(material);
  chunks.set('diffusePS', PAINT);
  chunks.set('emissivePS', BOUNCE);
  chunks.set('ambientModifierPS', ambient(lamps.levels.length));
  chunks.set('combinePS', COMBINE);
  const { r, g, b } = new Color().fromString('#ffcd7b').linear();
  material.setParameter(
    'uLampLight',
    [r, g, b].map(channel => channel * intensity * (night ? 1.65 : 1.14)),
  );
  material.setParameter('uWeave', weave);
  material.setParameter('uWeaveScale', WEAVE_SCALE);
  material.setParameter('uNight', Number(night));
  material.setParameter('uLamps[0]', lamps.positions);
  material.setParameter('uLevels[0]', lamps.levels);
  material.update();
  return material;
};
