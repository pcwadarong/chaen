import { Color, type GraphicsDevice, StandardMaterial } from 'playcanvas';

import {
  createDetailMaps,
  type Detail,
  DETAIL_SAMPLE,
} from '@/entities/walker/model/playcanvas/create-detail';
import type { RoomLamps } from '@/entities/walker/model/playcanvas/room-lamps';
import { encodeSurface, ROOM_FINISH } from '@/entities/walker/model/playcanvas/surface';

/** 야외의 이끼 대신 점 색상의 하위 비트로 소품의 마감을 구분합니다. */
const PAINT = /* glsl */ `
${DETAIL_SAMPLE}
uniform float uNight;
float brass, cloth, glass, wood;
void getAlbedo() {
  float code = floor(vVertexColor.a * 255. + .5);
  float kind = floor(code / 32. + .5);
  float tag = code - kind * 32.;
  brass = float(tag == ${ROOM_FINISH.brass}.);
  cloth = float(tag == ${ROOM_FINISH.cloth}.);
  glass = float(tag == ${ROOM_FINISH.glass}.);
  wood = float(kind == ${encodeSurface('wood') / 32}.);
  dDetail = readDetail(vUv0, max(0., kind - 1.)) * step(.5, kind);
  dSheen = GLOSS[int(kind)] - .10 * wood + .105 * brass - .3 * cloth + .15 * glass;
  dAlbedo = material_diffuse * vVertexColor.rgb * (1. + dDetail.z);
}
`;

/** 실내의 벽과 창이 황동과 유리의 곡면에 비치는 폭을 정합니다. 천에는 약한 테두리 빛만 남깁니다. */
const BOUNCE = /* glsl */ `
void getEmission() {
  vec3 bounce = reflect(-dViewDirW, dNormalW);
  float edge = 1. - clamp(dot(dViewDirW, dNormalW), 0., 1.);
  float upstairs = smoothstep(-.2, .65, bounce.y);
  vec3 wall = mix(vec3(.50,.26,.10), vec3(.82,.76,.61), upstairs);
  vec3 tint = mix(wall, vec3(.36,.30,.32), .52 * uNight);
  float rim = edge * edge * edge;
  dEmission = tint * (.009 + .136 * rim) * (1. - .85 * cloth);
  if (brass + glass > 0.) {
    float strip = smoothstep(.50,.91,abs(dot(bounce,vec3(.91,.32,.26))));
    float glint = smoothstep(.92,1.,dot(bounce,vec3(-.76,.46,.45)));
    dEmission += brass * vec3(1.,.71,.27) * (.020 + .125*upstairs + .21*strip + .15*rim) * (1. - .32*uNight);
    dEmission += (brass + glass*.6) * glint * vec3(.49,.39,.22);
    dEmission += glass * vec3(.035,.083,.03) * (.65 + rim + strip);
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
  lamps: RoomLamps,
  night: boolean,
  intensity: number,
) => {
  const material = new StandardMaterial();
  material.diffuseVertexColor = true;
  material.vertexColorGamma = true;
  const chunks = createDetailMaps(device, detail)(material);
  chunks.set('diffusePS', PAINT);
  chunks.set(
    'specularPS',
    /* glsl */ `
    uniform vec3 material_specular;
    void getSpecularity(){
      dSpecularity = material_specular * (1. - .78*cloth - .36*wood + .23*brass + .2*glass);
    }
  `,
  );
  chunks.set('emissivePS', BOUNCE);
  chunks.set('ambientModifierPS', ambient(lamps.levels.length));
  chunks.set('combinePS', COMBINE);
  const { r, g, b } = new Color().fromString('#ffcd7b').linear();
  material.setParameter(
    'uLampLight',
    [r, g, b].map(channel => channel * intensity * (night ? 1.65 : 1.14)),
  );
  material.setParameter('uNight', Number(night));
  material.setParameter('uLamps[0]', lamps.positions);
  material.setParameter('uLevels[0]', lamps.levels);
  material.update();
  return material;
};
