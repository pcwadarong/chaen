import {
  type GraphicsDevice,
  ShaderChunks,
  SHADERLANGUAGE_GLSL,
  StandardMaterial,
} from 'playcanvas';

import { SURFACE_REFLECTION } from '@/entities/walker/model/playcanvas/surface-response';
import {
  ROOM_DECLARATION,
  ROOM_DISCARD,
  ROOM_FADE,
} from '@/widgets/gallery-room/model/playcanvas/room-chunks';
import { CONTACT_SPAN } from '@/widgets/gallery-room/model/playcanvas/room-contact';

/**
 * 빛을 받는 재질에 더하는 조각입니다.
 * `ART`는 가까이 보면 빛에 물들지 않는 작품, `BLANK`는 빈 액자, `ONE_SIDED`는 그림자는 양면으로 드리우고 뒷면은 그리지 않는 벽입니다.
 * `FEET`는 캐릭터의 발밑에 옅은 그늘이 지는 바닥과 러그, `PRESENCE`는 작품 앞에서 사라지는 캐릭터입니다.
 * `WALLSIDE`는 옆벽에 걸린 것, `WALLTRIM`은 옆벽에 붙은 띠와 몰딩을 카메라가 그 벽 밖으로 나가면 지웁니다.
 */
export type LitPart =
  | 'APPEAR'
  | 'ART'
  | 'BLANK'
  | 'CUTAWAY'
  | 'DETAIL'
  | 'FADE'
  | 'FEET'
  | 'FIGURE_FILL'
  | 'FLOOR_SHINE'
  | 'FLOOR_TILE'
  | 'FLOOR_TINT'
  | 'ONE_SIDED'
  | 'PRESENCE'
  | 'SHEEN'
  | 'SOFTEN'
  | 'WALLSIDE'
  | 'WALLTRIM';

/** 아래 조각을 맞춰 쓴 엔진 버전입니다. 엔진을 올리면 조각이 바뀌었는지 보고 함께 올립니다. */
const CHUNKS_VERSION = '2.25';

const DECLARATION = /* glsl */ `
#ifdef FORWARD_PASS
  #define ROOM_POSITION vPositionW
  ${ROOM_DECLARATION}
  uniform float roomArtLight;
  uniform float roomShine;
  uniform vec3 roomReflectionOrigin;
  uniform vec3 roomSky;
  uniform vec3 roomGround;
  #ifdef SOFTEN
    uniform float uSoften;
  #endif
  #ifdef FEET
    uniform sampler2D roomContact;
  #endif
  #if defined(FEET) || defined(PRESENCE)
    /* 발의 x, z와 보이는 정도, 그리고 발의 높이입니다. */
    uniform vec3 roomWalker;
    uniform float roomWalkerHeight;
  #endif
  #if defined(FLOOR_TILE) || defined(FLOOR_TINT)
    uniform sampler2D uFloor;
    uniform float uTileMeters;
    float dTile;
  #endif
  #ifdef FLOOR_TINT
    uniform vec4 uWash;
  #endif
  #ifdef DETAIL
    uniform sampler2D uDetail;
    uniform vec3 uDetailScale;
  #endif
  #ifdef SHEEN
    uniform vec4 uSurface;
    ${SURFACE_REFLECTION}
  #endif

  float peakOf(vec3 color) {
    return max(color.r, max(color.g, color.b));
  }
#endif
`;

const MAIN_START = /* glsl */ `
#ifdef FORWARD_PASS
  #ifdef ONE_SIDED
    if (!gl_FrontFacing) discard;
  #endif
  ${ROOM_DISCARD}
  #ifdef PRESENCE
    if (roomWalker.z * 1.02 < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
  #endif
#endif
`;

/** 엔진이 고른 바탕색에 바닥의 무늬와 천의 결을 곱합니다. */
const ALBEDO = /* glsl */ `
  #ifdef SOFTEN
    /* 그냥 회색과 섞으면 한 채널이 센 색은 어두워져, 가장 센 채널은 원래 값으로 되돌립니다. */
    vec3 softened = mix(dAlbedo, vec3(dot(dAlbedo, vec3(.2126, .7152, .0722))), uSoften);
    dAlbedo = softened * peakOf(dAlbedo) / max(peakOf(softened), .0001);
  #endif
  #ifdef FLOOR_TILE
    dTile = texture2D(uFloor, vPositionW.xz / uTileMeters).r;
    /* 무광 줄눈과 밝은 타일 가장자리에만 명암을 더합니다. */
    dAlbedo *= dTile * 1.2 * mix(vec3(.75, .69, .63), vec3(1.), smoothstep(.73, .815, dTile));
  #endif
  #ifdef FLOOR_TINT
    dAlbedo *= mix(texture2D(uFloor, vPositionW.xz / uTileMeters).rgb, uWash.rgb, uWash.a);
  #endif
  #ifdef DETAIL
    /* 결은 방의 좌표에 맞춰, 면이 가장 많이 향한 축의 평면에 깝니다. */
    vec3 facing = abs(normalize(cross(dFdx(vPositionW), dFdy(vPositionW))));
    vec2 detailUv = facing.y > max(facing.x, facing.z) ? vPositionW.xz : facing.x > facing.z ? vPositionW.zy : vPositionW.xy;
    float weave = texture2D(uDetail, detailUv * uDetailScale.x).r * uDetailScale.y;
    dAlbedo *= mix(1., weave, uDetailScale.z);
  #endif
}
`;

/** 위를 보는 면은 하늘빛, 아래를 보는 면은 바닥에서 튄 빛을 받습니다. 한 색으로 채우면 그늘이 평평해집니다. */
const AMBIENT = /* glsl */ `
void addAmbient(vec3 worldNormal) {
  dDiffuseLight += mix(roomGround, roomSky, worldNormal.y * .5 + .5);
  #ifdef FIGURE_FILL
    /* 스탠드가 등 뒤에 있어, 진열대 앞쪽에서 반사된 빛으로 얼굴과 옷의 그늘을 엽니다. */
    float fill = max(0., dot(worldNormal, normalize(vec3(.45, .28, 1.))) * .75 + .25);
    dDiffuseLight += vec3(.45, .44, .42) * fill;
  #endif
}
`;

/** 엔진의 기본식은 가까운 거리의 빛을 줄입니다. 거리의 제곱으로 줄어드는 식 그대로 씁니다. */
const FALLOFF = /* glsl */ `
float getFalloffWindow(float lightRadius, vec3 lightDir) {
  return square(saturate(1. - square(dot(lightDir, lightDir) / square(lightRadius))));
}
float getFalloffInvSquared(float lightRadius, vec3 lightDir) {
  return getFalloffWindow(lightRadius, lightDir) / (dot(lightDir, lightDir) + .02);
}
`;

const END = /* glsl */ `
  /* 등 가까이와 겹친 볕이 하얗게 날아가지 않게 누릅니다. */
  float lightPeak = peakOf(dDiffuseLight);
  dDiffuseLight *= lightPeak > .8 ? (.8 + (1. - exp(-(lightPeak - .8) / .6)) * .5) / lightPeak : 1.;

  #ifdef ART
    /* 작품의 색은 방의 빛에 물들지 않게 따로 다룹니다. 가까이 보면 원래 색입니다. */
    #ifdef BLANK
      vec3 artLight = mix(vec3(1.), dDiffuseLight, .9);
    #else
      vec3 artLight = mix(vec3(1.), dDiffuseLight, roomArtLight);
    #endif
    gl_FragColor.rgb = litArgs_albedo * artLight * min(1., 1.04 / max(peakOf(artLight), .0001));
  #else
    /* 바닥에 닿는 벽과 가구 아래쪽은 반사광이 적습니다. 작품은 이 계산에서 제외합니다. */
    float base = (1. - smoothstep(.0, .38, abs(vPositionW.y))) * (1. - abs(litArgs_worldNormal.y));
    vec2 toWalls = abs(vPositionW.xx - roomBounds.xy);
    float side = min(toWalls.x, toWalls.y);
    float back = abs(vPositionW.z - roomBounds.z);
    float corner = 1. - smoothstep(0., .82, max(side, back));
    gl_FragColor.rgb = litArgs_albedo * dDiffuseLight * (1. - vec3(.22,.26,.3) * max(base, corner));
  #endif

  #ifdef FLOOR_SHINE
    /* 한 번 찍어 둔 방을 벽까지의 거리에 맞춰 되비춥니다. */
    vec3 eye = normalize(vPositionW - view_position);
    float fresnel = .05 + .75 * pow(1. - max(-eye.y, 0.), 3.);
    #ifdef FLOOR_TILE
      /* 줄눈만 반사에서 뺍니다. 기준을 0.83까지 올리면 타일 면의 3분의 1이 반쯤만 비쳐 얼룩이 됩니다. */
      float polish = smoothstep(.76, .8, dTile) * (.9 + (dTile - .833) * 1.2);
    #else
      float polish = 1.;
    #endif
    float lit = clamp(dot(gl_FragColor.rgb, vec3(1.1)) + .12, 0., 1.);
    vec3 bounce = reflect(eye, vec3(0., 1., 0.));
    vec3 far = max((vec3(roomBounds.y, roomBounds.w, 6.) - vPositionW) / bounce, (vec3(roomBounds.x, 0., roomBounds.z) - vPositionW) / bounce);
    vec3 hit = vPositionW + bounce * min(far.x, min(far.y, far.z)) - roomReflectionOrigin;
    gl_FragColor.rgb += textureLod(roomCube, hit, 2.4).rgb * fresnel * polish * lit * roomShine * 1.9;
  #endif
  #ifdef SHEEN
    /* 둥근 모서리에는 방의 빛이 조금 더 비칩니다. */
    vec3 gaze = normalize(vPositionW - view_position);
    float blur = mix(4., 1.5, smoothstep(.42, .61, uSurface.x));
    vec3 sheen = textureLod(roomCube, reflect(gaze, litArgs_worldNormal), blur).rgb;
    gl_FragColor.rgb += sheen * surfaceReflection(uSurface, dot(gaze, litArgs_worldNormal));
  #endif

  #if defined(FEET) && !defined(ART)
    /* 가구의 그늘은 1층 바닥과 러그에만 남기고 계단과 2층에서는 없앱니다. */
    float contact = texture2D(roomContact, vPositionW.xz / ${CONTACT_SPAN.toFixed(1)} + .5).r;
    contact *= smoothstep(roomCut, roomCut + .35, 1. / gl_FragCoord.w);
    float edge = 1. - smoothstep(0., .46, min(side, back));
    float nearFloor = (1. - smoothstep(.04, .16, abs(vPositionW.y))) * max(0., litArgs_worldNormal.y);
    gl_FragColor.rgb *= 1. - vec3(.48, .53, .57) * max(contact, .52 * edge) * nearFloor;
    gl_FragColor.rgb *= 1. - .45 * roomWalker.z * (1. - smoothstep(.05, .34, distance(vPositionW.xz, roomWalker.xy)))
      * (1. - smoothstep(.1, .4, abs(vPositionW.y - roomWalkerHeight)));
  #endif

  gl_FragColor.rgb = gammaCorrectOutput(min(gl_FragColor.rgb, vec3(1.)));
`;

/**
 * 실시간 빛을 받는 재질을 만듭니다. 조명과 그림자 계산은 엔진에 맡기고, 방에만 있는 효과만 더합니다.
 * 윤기는 엔진의 반사 대신 한 번 찍어 둔 방을 되비춰, 조명마다 반사를 계산하지 않습니다.
 *
 * @param device 그래픽 장치입니다. 엔진의 기본 조각을 읽습니다.
 * @param parts 켤 조각입니다. 켠 조각이 같은 재질끼리 프로그램 하나를 나눠 씁니다.
 * @returns 바탕색을 정하고 `update()`를 부르면 쓸 수 있는 재질입니다.
 * @throws 엔진을 올려 바탕색 조각의 모양이 바뀌면 오류를 냅니다. 그냥 두면 바닥 무늬가 조용히 사라집니다.
 */
export const createLitSurface = (device: GraphicsDevice, parts: readonly LitPart[]) => {
  const diffuse = ShaderChunks.get(device, SHADERLANGUAGE_GLSL).get('diffusePS')?.trimEnd();
  if (!diffuse?.endsWith('}')) throw new Error('엔진의 바탕색 조각(diffusePS)이 바뀌었습니다.');

  const material = new StandardMaterial();
  material.useFog = false;
  material.useSkybox = false;
  material.useTonemap = false;
  parts.forEach(part => material.setDefine(part, true));
  material.shaderChunksVersion = CHUNKS_VERSION;
  const chunks = material.getShaderChunks(SHADERLANGUAGE_GLSL);
  chunks.set('litUserDeclarationPS', DECLARATION);
  chunks.set('litUserMainStartPS', MAIN_START);
  chunks.set('diffusePS', `${diffuse.slice(0, -1)}${ALBEDO}`);
  chunks.set('ambientPS', AMBIENT);
  chunks.set('falloffInvSquaredPS', FALLOFF);
  chunks.set('endPS', END);
  chunks.set('litUserMainEndPS', `#ifdef FORWARD_PASS\n${ROOM_FADE}\n#endif`);

  return material;
};
