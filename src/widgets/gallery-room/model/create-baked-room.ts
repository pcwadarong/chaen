import {
  AddOperation,
  Box3,
  BoxGeometry,
  type BufferGeometry,
  Color,
  type ColorSpace,
  CubeCamera,
  type Group,
  InstancedMesh,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NoColorSpace,
  type Object3D,
  PlaneGeometry,
  RepeatWrapping,
  type Scene,
  ShaderChunk,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';

import {
  createArtGeometry,
  createFramesGeometry,
  createFrameShadowGeometry,
  createSlotMatrix,
  FRAME_SHADOW_SPREAD,
  resolveLightCells,
} from '@/widgets/gallery-room/model/create-room-frames';
import type { NamedTextures } from '@/widgets/gallery-room/model/named-textures';
import { resolveFrame } from '@/widgets/gallery-room/model/room-layout';
import type {
  RoomDecorTexturePaths,
  RoomTexturePaths,
} from '@/widgets/gallery-room/model/room-lighting';
import type {
  BakedSceneSpec,
  RoomBackdrop,
  RoomFigure,
  RoomFinish,
  RoomLamp,
  RoomLightBar,
  RoomLightGroup,
  RoomLighting,
  RoomMap,
  RoomSlot,
} from '@/widgets/gallery-room/model/room-spec';

export type BakedRoom = ReturnType<typeof createBakedRoom>;
export type RoomTextures = NamedTextures<RoomTexturePaths>;
export type RoomDecorTextures = NamedTextures<RoomDecorTexturePaths>;

type Shader = WebGLProgramParametersWithUniforms;
type ShaderPatch = { key: string; patch: (shader: Shader) => void };

/** 스탠드와 선반의 빛을 더하고, 밝은 곳이 하얗게 날아가지 않게 누릅니다. */
const ADD_LAMPS = `reflectedLight.indirectDiffuse += lampTexel.r * uLamps.x * vec3(1., .76, .47) + lampTexel.g * uLamps.y * vec3(1., .82, .54);
float peak = max(reflectedLight.indirectDiffuse.r, max(reflectedLight.indirectDiffuse.g, reflectedLight.indirectDiffuse.b));
reflectedLight.indirectDiffuse *= peak > .95 ? (.95 + (1. - exp(-(peak - .95) / .45)) * .45) / peak : 1.;`;
/** 걷어낸 가장자리가 흐려지는 폭입니다. */
const CUT_SOFTNESS = 0.15;
/** 벽에 걸린 액자와 조명이 튀어나온 깊이입니다. */
const WALL_DEPTH = 0.45;
const FLOOR_SHINE = 0.4;
const REFLECTION_SIZE = 256;
const BLANK_COLOR = '#f1eee9';

/**
 * 셰이더의 한 자리에 코드를 끼웁니다. 자리가 사라지면 효과만 조용히 빠지므로 바로 알립니다.
 */
const replaceChunk = (source: string, chunk: string, code: string) => {
  if (!source.includes(chunk)) throw new Error(`셰이더에 ${chunk} 자리가 없습니다.`);

  return source.replace(chunk, code);
};

/**
 * 셰이더에 넣을 실수입니다. 정수로 적으면 GLSL이 실수로 바꿔 주지 않아 컴파일이 깨집니다.
 */
const toGlslFloat = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(value));

/**
 * 구운 빛은 두 번째 UV에 펴 놓았습니다.
 */
const prepareLightMap = (texture: Texture, colorSpace: ColorSpace) => {
  texture.anisotropy = 4;
  texture.channel = 1;
  texture.colorSpace = colorSpace;
  texture.flipY = false;
  texture.needsUpdate = true;
};

/**
 * 무늬나 색 그림을 읽는 방법을 정합니다. 모델의 UV는 위가 0이라 뒤집지 않습니다.
 */
const prepareMap = (texture: Texture, { color, repeat }: RoomMap) => {
  texture.anisotropy = 8;
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  texture.flipY = false;
  if (repeat !== undefined) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.setScalar(repeat);
  }
};

/**
 * 메시 이름이 `<그림>__tex`처럼 끝나면 그 그림의 이름을 꺼냅니다.
 */
const resolveMapKey = (meshName: string, suffix: string) =>
  meshName.endsWith(suffix) ? meshName.slice(0, -suffix.length) : null;

/**
 * 안에 든 메시를 모두 모읍니다. 순회하는 동안 재질을 바꾸거나 물체를 더해도 되게 먼저 모읍니다.
 */
const collectMeshes = (root: Object3D) => {
  const meshes: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  root.traverse(object => {
    if (object instanceof Mesh) meshes.push(object);
  });

  return meshes;
};

/**
 * 블렌더에서 구운 빛으로 방을 조립합니다. 실행 중에 계산하는 조명이 없어, 조명을 몇 개 구웠든 비용이 같습니다.
 *
 * @param spec 그릴 방의 자리, 카메라, 빛의 값입니다.
 * @param source 모델 파일에서 읽은 방입니다. 캐시된 원본이라 복제해서 씁니다.
 * @param textures `spec.assets.textures`의 이름대로 받은 텍스처입니다.
 * @param aspects 자리마다 걸 작품의 비율입니다. 없는 자리에는 빈 액자를 겁니다.
 * @param lighting 그릴 때의 빛입니다. 켜 둔 조명이 처음부터 `lamp`의 밝기이고, 피규어는 `figureTint`로 물듭니다.
 * @returns 장면에 넣을 묶음과, 작품·장식·반사를 다루는 함수입니다.
 */
export const createBakedRoom = (
  spec: BakedSceneSpec,
  source: Group,
  textures: RoomTextures,
  aspects: Readonly<Record<string, number>> = {},
  lighting: Pick<RoomLighting, 'figureTint' | 'lamp'> = { lamp: 1 },
) => {
  const lampLevel = lighting.lamp;
  const { bounds, fade: fadeRange, lampRange, lightBar, lightRange, slots } = spec;
  const {
    backdrop: backdropMap,
    lamp: { props: lampProps, room: lampRoom },
    light: { frames: lightFrames, props: lightProps, room: lightRoom },
    maps,
  } = textures;
  /** MeshBasicMaterial은 lightMap을 π로 나눕니다. */
  const lightMapIntensity = Math.PI * lightRange;
  const reflectionOrigin = new Vector3(...spec.reflectionOrigin);
  const frames = slots.map(slot => resolveFrame(slot, aspects[slot.id]));
  const lightMaps = { frames: lightFrames, props: lightProps, room: lightRoom };
  const lampMaps = { frames: null, props: { value: lampProps }, room: { value: lampRoom } };
  const group = source.clone(true);
  const materials: MeshBasicMaterial[] = [];
  const cube = new WebGLCubeRenderTarget(REFLECTION_SIZE, {
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  });
  const uniforms = {
    /** 작품에 방의 빛을 얼마나 입힐지입니다. 가까이 보면 0이 되어 원래 색으로 보입니다. */
    artLight: { value: 0 },
    /** 장식이 얼마나 나타났는지입니다. 늦게 도착해 갑자기 튀어나오지 않게 합니다. */
    appear: { value: 0 },
    /** 카메라에서 이 거리까지는 방을 뺀 나머지를 그리지 않습니다. */
    cut: { value: 0 },
    background: { value: new Color(spec.background).convertLinearToSRGB() },
    fade: { value: 1 },
    /** x는 스탠드, y는 선반입니다. */
    lamps: { value: new Vector2(lampLevel, lampLevel) },
    /** 피규어의 빛에 곱하는 그 때의 색입니다. */
    figureTint: { value: new Vector3(...(lighting.figureTint ?? [1, 1, 1])) },
    shine: {
      value: spec.floor.kind === 'tinted' ? FLOOR_SHINE * (spec.floor.sheen ?? 0) : FLOOR_SHINE,
    },
  };

  [lightRoom, lightProps, ...(lightFrames ? [lightFrames] : [])].forEach(map =>
    prepareLightMap(map, SRGBColorSpace),
  );
  [lampRoom, lampProps].forEach(map => prepareLightMap(map, NoColorSpace));
  Object.entries(spec.assets.maps).forEach(([key, map]) => prepareMap(maps[key], map));
  if (backdropMap) backdropMap.colorSpace = SRGBColorSpace;
  [
    lightRoom,
    lightProps,
    ...(lightFrames ? [lightFrames] : []),
    lampRoom,
    lampProps,
    ...Object.values(maps),
    ...(backdropMap ? [backdropMap] : []),
  ].forEach(texture => {
    texture.needsUpdate = true;
  });

  /**
   * 여러 셰이더 변경을 한 재질에 적용합니다. 같은 조합끼리 프로그램을 나눠 쓰고, 방끼리는 섞지 않습니다.
   */
  const patchMaterial = (material: MeshBasicMaterial, patches: ShaderPatch[]) => {
    material.onBeforeCompile = shader => patches.forEach(({ patch }) => patch(shader));
    material.customProgramCacheKey = () => `${spec.id}:${patches.map(({ key }) => key).join(':')}`;

    return material;
  };

  /** 방의 위쪽과 앞쪽 끝을 배경색으로 덮습니다. */
  const fade: ShaderPatch = {
    key: 'fade',
    patch: shader => {
      Object.assign(shader.uniforms, { uBackground: uniforms.background, uFade: uniforms.fade });
      shader.vertexShader = replaceChunk(
        replaceChunk(
          shader.vertexShader,
          '#include <common>',
          '#include <common>\nvarying vec3 vRoom;',
        ),
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 roomPosition = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          roomPosition = instanceMatrix * roomPosition;
        #endif
        vRoom = (modelMatrix * roomPosition).xyz;`,
      );
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nvarying vec3 vRoom; uniform vec3 uBackground; uniform float uFade;',
        ),
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        float clearance = (1. - smoothstep(${toGlslFloat(fadeRange.y[0])}, ${toGlslFloat(fadeRange.y[1])}, vRoom.y)) * (1. - smoothstep(${toGlslFloat(fadeRange.z[0])}, ${toGlslFloat(fadeRange.z[1])}, vRoom.z));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uBackground, (1. - clearance) * uFade);`,
      );
    },
  };

  /** 보려는 작품을 가리는 것을 점점이 걷어냅니다. 반투명으로 그리면 뒤의 그림과 순서가 엉킵니다. */
  const cutaway: ShaderPatch = {
    key: 'cutaway',
    patch: shader => {
      shader.uniforms.uCut = uniforms.cut;
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nuniform float uCut;',
        ),
        '#include <clipping_planes_fragment>',
        `float cutNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        if (1. / gl_FragCoord.w < uCut - cutNoise * ${CUT_SOFTNESS}) discard;`,
      );
    },
  };

  /** 장식을 점점이 나타나게 합니다. */
  const appear: ShaderPatch = {
    key: 'appear',
    patch: shader => {
      shader.uniforms.uAppear = uniforms.appear;
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nuniform float uAppear;',
        ),
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if (uAppear * 1.02 < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;`,
      );
    },
  };

  /**
   * 카메라가 옆벽 밖으로 나가면 벽은 뒷면이라 사라지는데, 걸린 액자는 남아 허공에 뜹니다. 함께 걷어냅니다.
   */
  const wallside: ShaderPatch = {
    key: 'wallside',
    patch: shader => {
      shader.fragmentShader = replaceChunk(
        shader.fragmentShader,
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        bool isRight = cameraPosition.x > 0.;
        float wallX = isRight ? ${bounds.right.toFixed(2)} : ${bounds.left.toFixed(2)};
        float outside = smoothstep(abs(wallX) - .5, abs(wallX), abs(cameraPosition.x));
        bool isOnPassedWall = abs(vRoom.x - wallX) < ${WALL_DEPTH.toFixed(2)};
        if (isOnPassedWall && outside > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;`,
      );
    },
  };

  /**
   * 켜고 끄는 조명의 빛입니다. R은 스탠드, G는 선반이고, 어두운 쪽의 단계를 지키려고 제곱근으로 저장했습니다.
   */
  const createLampPatch = (lampMap: { value: Texture }): ShaderPatch => ({
    key: 'lamp',
    patch: shader => {
      Object.assign(shader.uniforms, { uLamp: lampMap, uLamps: uniforms.lamps });
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nuniform sampler2D uLamp; uniform vec2 uLamps;',
        ),
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        vec2 lampTexel = texture2D(uLamp, vLightMapUv).rg;
        lampTexel *= lampTexel * ${lampRange};
        ${ADD_LAMPS}`,
      );
    },
  });

  /**
   * 탁자 위 피규어의 빛입니다. 빛 텍스처에서는 몇 칸밖에 차지하지 못할 만큼 작아, 점마다 빛을 담았습니다.
   * `color`는 켜고 끌 수 없는 빛, `uv1`은 스탠드와 선반의 빛입니다.
   */
  const figure: ShaderPatch = {
    key: 'figure',
    patch: shader => {
      Object.assign(shader.uniforms, { uFigureTint: uniforms.figureTint, uLamps: uniforms.lamps });
      shader.vertexShader = replaceChunk(
        replaceChunk(
          shader.vertexShader,
          '#include <common>',
          '#include <common>\nattribute vec3 color; attribute vec2 uv1; varying vec3 vFigureLight; varying vec2 vFigureLamp;',
        ),
        '#include <project_vertex>',
        '#include <project_vertex>\nvFigureLight = color; vFigureLamp = uv1;',
      );
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nvarying vec3 vFigureLight; varying vec2 vFigureLamp; uniform vec2 uLamps; uniform vec3 uFigureTint;',
        ),
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        vec2 lampTexel = vFigureLamp * ${lampRange};
        reflectedLight.indirectDiffuse = vFigureLight * uFigureTint * ${lightRange};
        ${ADD_LAMPS}`,
      );
    },
  };

  /** 무늬의 명암만 색에 곱합니다. 색은 재질의 색을 씁니다. `gain`은 무늬의 평균을 1로 맞추는 값입니다. */
  const createClothPatch = (gain: number): ShaderPatch => ({
    key: `cloth${gain.toFixed(2)}`,
    patch: shader => {
      shader.fragmentShader = replaceChunk(
        shader.fragmentShader,
        '#include <map_fragment>',
        `diffuseColor.rgb *= texture2D(map, vMapUv).r * ${gain.toFixed(2)};`,
      );
    },
  });

  /**
   * 칠의 결과 윤기를 더합니다. 결은 방의 좌표에 맞춰, 면이 가장 많이 향한 축의 평면에 깝니다.
   * 윤기는 바닥과 같은 찍어 둔 방을 흐려서 더합니다.
   */
  const createFinishPatch = (name: string, finish: RoomFinish): ShaderPatch => ({
    key: `finish:${name}`,
    patch: shader => {
      const { blur = 0, detail } = finish;
      if (detail) {
        const map = maps[detail.map];
        if (!map) throw new Error(`칠 ${name}의 무늬 ${detail.map}이(가) 없습니다.`);

        shader.uniforms.uDetail = { value: map };
        shader.fragmentShader = replaceChunk(
          replaceChunk(
            shader.fragmentShader,
            '#include <common>',
            '#include <common>\nuniform sampler2D uDetail;',
          ),
          '#include <map_fragment>',
          `vec3 detailFacing = abs(normalize(cross(dFdx(vRoom), dFdy(vRoom))));
          vec2 detailUv = detailFacing.y > max(detailFacing.x, detailFacing.z) ? vRoom.xz : detailFacing.x > detailFacing.z ? vRoom.zy : vRoom.xy;
          diffuseColor.rgb *= texture2D(uDetail, detailUv * ${detail.perMeter.toFixed(2)}).r * ${(spec.assets.maps[detail.map].gain ?? 1).toFixed(2)};`,
        );
      }
      if (finish.sheen)
        shader.fragmentShader = replaceChunk(
          shader.fragmentShader,
          '#include <envmap_fragment>',
          replaceChunk(
            ShaderChunk.envmap_fragment,
            'textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) )',
            `textureLod( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ), ${blur.toFixed(2)} )`,
          ),
        );
    },
  });

  /**
   * 한 번 찍어 둔 방을 벽까지의 거리에 맞춰 바닥에 되비춥니다.
   * 매 프레임 방을 뒤집어 다시 그리는 방식보다 휴대폰에서 빠릅니다. `polish`는 되비칠 곳을 고르는 식입니다.
   */
  const reflectFloor = (shader: Shader, polish: string) => {
    Object.assign(shader.uniforms, { uCube: { value: cube.texture }, uShine: uniforms.shine });
    shader.fragmentShader = replaceChunk(
      replaceChunk(
        shader.fragmentShader,
        '#include <common>',
        '#include <common>\nuniform samplerCube uCube; uniform float uShine;',
      ),
      '#include <envmap_fragment>',
      `vec3 eye = normalize(vRoom - cameraPosition);
        float fresnel = .05 + .75 * pow(1. - max(-eye.y, 0.), 3.);
        float polish = ${polish};
        float lit = clamp(dot(reflectedLight.indirectDiffuse, vec3(1.1)) + .12, 0., 1.);
        vec3 bounce = reflect(eye, vec3(0., 1., 0.));
        vec3 far = max((vec3(${bounds.right.toFixed(2)}, ${bounds.height.toFixed(2)}, 6.) - vRoom) / bounce, (vec3(${bounds.left.toFixed(2)}, 0., ${bounds.back.toFixed(2)}) - vRoom) / bounce);
        vec3 hit = vRoom + bounce * min(far.x, min(far.y, far.z)) - vec3(${reflectionOrigin
          .toArray()
          .map(value => value.toFixed(2))
          .join(', ')});
        outgoingLight += textureLod(uCube, hit, 2.4).rgb * fresnel * polish * lit * uShine * 1.9;`,
    );
  };

  /**
   * 바닥은 2미터에 명암 무늬 한 장을 놓고, 줄눈을 뺀 밝은 칸만 되비춥니다.
   */
  const createReflectiveFloorPatch = (tileMeters: number): ShaderPatch => ({
    key: 'floor',
    patch: shader => {
      shader.fragmentShader = replaceChunk(
        shader.fragmentShader,
        '#include <map_fragment>',
        `float detail = texture2D(map, vRoom.xz / ${tileMeters.toFixed(2)}).r; diffuseColor.rgb *= detail * 1.2;`,
      );
      // 줄눈만 반사에서 뺍니다. 타일 면도 0.82 언저리로 얼룩져 있어, 기준을 0.83까지 올리면 면의 3분의 1이 반쯤만 비쳐 얼룩이 됩니다.
      reflectFloor(shader, 'smoothstep(.76, .8, detail) * (.9 + (detail - .833) * 1.2)');
    },
  });

  /**
   * 색 무늬를 방의 좌표에 맞춰 깝니다. 메시마다 UV를 펴지 않아도 이음매 없이 이어집니다.
   * 왁스 칠한 나무처럼 고르게, 약하게 되비춥니다.
   */
  const createTintedFloorPatch = (
    floor: Extract<BakedSceneSpec['floor'], { kind: 'tinted' }>,
  ): ShaderPatch => ({
    key: floor.sheen ? 'tintedFloor:sheen' : 'tintedFloor',
    patch: shader => {
      const texel = `texture2D(map, vRoom.xz / ${floor.tileMeters.toFixed(2)})`;
      const wash = floor.wash
        ? `diffuseColor.rgb *= mix(${texel}.rgb, vec3(${floor.wash.color.map(value => value.toFixed(2)).join(', ')}), ${floor.wash.amount.toFixed(2)});`
        : `diffuseColor *= ${texel};`;
      shader.fragmentShader = replaceChunk(shader.fragmentShader, '#include <map_fragment>', wash);
      if (floor.sheen) reflectFloor(shader, '1.');
    },
  });

  /**
   * 그림의 색을 제 밝기의 회색 쪽으로 뺍니다. 그냥 섞으면 빨강처럼 한 채널이 센 색은 어두워져,
   * 가장 센 채널은 원래 값으로 되돌려 맑기만 줄입니다.
   */
  const createSoftenPatch = (amount: number): ShaderPatch => ({
    key: `soften${amount.toFixed(2)}`,
    patch: shader => {
      shader.fragmentShader = replaceChunk(
        shader.fragmentShader,
        '#include <map_fragment>',
        `vec4 sampledDiffuseColor = texture2D(map, vMapUv);
        float mapLuma = dot(sampledDiffuseColor.rgb, vec3(.2126, .7152, .0722));
        vec3 softened = mix(sampledDiffuseColor.rgb, vec3(mapLuma), ${amount.toFixed(2)});
        float mapPeak = max(sampledDiffuseColor.r, max(sampledDiffuseColor.g, sampledDiffuseColor.b));
        softened *= mapPeak / max(max(softened.r, max(softened.g, softened.b)), .0001);
        diffuseColor *= vec4(softened, sampledDiffuseColor.a);`,
      );
    },
  });

  /** 작품의 색은 방의 빛에 물들지 않게 따로 다룹니다. 빈 액자는 벽처럼 빛을 받습니다. */
  const createArtPatch = (isBlank: boolean): ShaderPatch => ({
    key: isBlank ? 'blank' : 'art',
    patch: shader => {
      shader.uniforms.uArt = uniforms.artLight;
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nuniform float uArt;',
        ),
        '#include <opaque_fragment>',
        `vec3 artLit = mix(vec3(1.), texture2D(lightMap, vLightMapUv).rgb * ${lightRange.toFixed(2)}, ${isBlank ? '.9' : 'uArt'});
        // 조명 바로 아래에서 밝은 색이 하얗게 날아가지 않게 합니다.
        outgoingLight = diffuseColor.rgb * artLit * min(1., 1.04 / max(artLit.r, max(artLit.g, artLit.b)));
        #include <opaque_fragment>`,
      );
    },
  });

  /**
   * 뒤에서 빛을 받는 필름입니다. 구운 빛 없이 제 빛을 내고, 상자의 조명을 끄면 함께 어두워집니다.
   */
  const createBacklitPatch = (lamp: RoomLamp): ShaderPatch => ({
    key: `backlit:${lamp}`,
    patch: shader => {
      shader.uniforms.uLamps = uniforms.lamps;
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nuniform vec2 uLamps;',
        ),
        '#include <opaque_fragment>',
        `outgoingLight *= mix(.3, 1., clamp(uLamps.${lamp === 'stand' ? 'x' : 'y'}, 0., 1.));
        #include <opaque_fragment>`,
      );
    },
  });

  /** 액자 둘레로 퍼지는 그림자입니다. */
  const shadow: ShaderPatch = {
    key: 'shadow',
    patch: shader => {
      shader.vertexShader = replaceChunk(
        replaceChunk(
          shader.vertexShader,
          '#include <common>',
          '#include <common>\nattribute vec4 shadow; varying vec4 vShadow;',
        ),
        '#include <project_vertex>',
        '#include <project_vertex>\nvShadow = shadow;',
      );
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nvarying vec4 vShadow;',
        ),
        '#include <map_fragment>',
        `float spread = min(${FRAME_SHADOW_SPREAD.toFixed(2)}, min(vShadow.z, vShadow.w) * .4);
        float away = length(max(abs(vShadow.xy) - vShadow.zw + spread * .5, 0.));
        float shade = 1. - smoothstep(0., spread * 1.4, away);
        diffuseColor.a *= shade * shade * .42;`,
      );
    },
  };

  /**
   * 빛을 구워 둔 재질을 만듭니다.
   */
  const createLitMaterial = (
    color: Color | string,
    layer: keyof typeof lightMaps,
    map: Texture | null,
    patches: ShaderPatch[] = [],
  ) => {
    const lampMap = lampMaps[layer];
    const material = patchMaterial(
      new MeshBasicMaterial({
        color,
        lightMap: lightMaps[layer],
        lightMapIntensity,
        map,
      }),
      [fade, ...patches, ...(lampMap ? [createLampPatch(lampMap)] : [])],
    );
    materials.push(material);

    return material;
  };

  /**
   * 점에 담긴 색으로 칠한, 빛을 구워 둔 재질을 만듭니다. 색이 달라도 한 번에 그립니다.
   */
  const createPaintedMaterial = (layer: keyof typeof lightMaps, patches: ShaderPatch[] = []) => {
    const material = createLitMaterial('#ffffff', layer, null, patches);
    material.vertexColors = true;

    return material;
  };

  /**
   * 점의 색에 구운 빛을 입히고 칠의 결과 윤기를 더한 재질을 만듭니다.
   */
  const createFinishedMaterial = (name: string, finish: RoomFinish) => {
    const material = createPaintedMaterial('props', [createFinishPatch(name, finish), cutaway]);
    if (finish.sheen) {
      material.envMap = cube.texture;
      material.combine = AddOperation;
      material.reflectivity = finish.sheen;
    }

    return material;
  };

  /**
   * 빛을 받지 않고 제 색을 내는 재질을 만듭니다.
   */
  const createGlowMaterial = (map: Texture | null = null, patches: ShaderPatch[] = []) => {
    const material = patchMaterial(new MeshBasicMaterial({ map }), [fade, ...patches]);
    materials.push(material);

    return material;
  };

  const blankMaterial = patchMaterial(
    new MeshBasicMaterial({ color: BLANK_COLOR, lightMap: lightFrames }),
    [fade, wallside, cutaway, createArtPatch(true)],
  );
  materials.push(blankMaterial);

  /**
   * 뒤에서 빛을 받는 자리의 재질입니다. 작품이 없으면 빈 빛 상자처럼 그 색으로 빛납니다.
   */
  const createBacklitMaterial = (
    { color, lamp }: NonNullable<RoomSlot['style']['backlit']>,
    map: Texture | null,
  ) => {
    const material = patchMaterial(new MeshBasicMaterial({ color, map }), [
      fade,
      wallside,
      cutaway,
      ...(lamp ? [createBacklitPatch(lamp)] : []),
    ]);
    materials.push(material);

    return material;
  };
  const slotById = new Map(slots.map(slot => [slot.id, slot]));
  /** 자리마다 작품이 없을 때의 재질입니다. */
  const blanks = new Map(
    slots.map(({ id, style }) => [
      id,
      style.backlit ? createBacklitMaterial(style.backlit, null) : blankMaterial,
    ]),
  );
  const lightCells = resolveLightCells(slots, spec.lightCells);
  /** 장식 메시에 작품을 입히는 자리입니다. 메시 이름으로 찾습니다. */
  const surfaceSlots = new Map(
    slots.flatMap(slot => (slot.surface ? [[slot.surface, slot] as const] : [])),
  );
  const surfaceIds = new Set([...surfaceSlots.values()].map(({ id }) => id));
  /** 놓인 장식의 메시와, 작품이 없을 때의 칠입니다. */
  const surfaces = new Map<
    string,
    { mesh: Mesh<BufferGeometry, MeshBasicMaterial>; placeholder: MeshBasicMaterial }
  >();
  /** 자리마다 받은 작품입니다. 장식보다 먼저 오면 여기 두었다가 입힙니다. */
  const surfaceArt = new Map<string, Texture | null>();
  const surfaceMaterials = new Map<string, MeshBasicMaterial>();

  /**
   * 장식 메시에 받아 둔 작품을 입힙니다. 다른 장식처럼 장식까지 구운 빛을 받아, 때마다 방과 같은 빛이 됩니다.
   * 모델 파일의 UV는 위가 0이라(블렌더에서 뒤집어 내보냄), 위가 0인 작품 텍스처를 그대로 읽습니다.
   */
  const paintSurface = (slotId: string) => {
    const surface = surfaces.get(slotId);
    if (!surface) return;

    const texture = surfaceArt.get(slotId);
    if (!texture) {
      surface.mesh.material = surface.placeholder;
      return;
    }

    const material =
      surfaceMaterials.get(slotId) ??
      createLitMaterial('#ffffff', 'props', texture, [appear, cutaway]);
    material.map = texture;
    surfaceMaterials.set(slotId, material);
    surface.mesh.material = material;
  };

  const arts = new Map<string, Mesh>();
  /** 자리마다 놓을 조명의 틀입니다. */
  const lightBarParts = new Map<string, Mesh<BufferGeometry, MeshBasicMaterial>>();
  const geometries: BufferGeometry[] = [];
  const lightBars: InstancedMesh[] = [];
  /** 바닥 반사를 찍을 때 숨기는 것입니다. */
  const unreflected: Object3D[] = [];
  const occluders: Object3D[] = [];
  const switches: {
    area: Mesh;
    lamp: RoomLamp;
    material: MeshBasicMaterial;
    off: Color;
    on: Color;
  }[] = [];

  /** 모델의 바닥색을 바탕으로 바닥 재질을 만듭니다. */
  const createFloorMaterial = (color: Color) => {
    const { floor } = spec;
    if (floor.kind === 'reflective')
      return createLitMaterial(color, 'room', maps[floor.map], [
        createReflectiveFloorPatch(floor.tileMeters),
      ]);

    const tinted = new Color(...color.toArray().map(channel => Math.min(1, channel * floor.tint)));

    return createLitMaterial(tinted, 'room', maps[floor.map], [createTintedFloorPatch(floor)]);
  };

  /**
   * 그림의 색에 점의 색을 곱하고 구운 빛을 입힌 재질을 만듭니다. 같은 그림을 여러 색으로 물들입니다.
   * `soften`이 있으면 그림의 색을 그만큼 회색 쪽으로 뺍니다.
   */
  const createTexturedMaterial = (
    map: Texture,
    soften: number | undefined,
    patches: ShaderPatch[],
  ) => {
    const material = createLitMaterial('#ffffff', 'props', map, [
      ...(soften ? [createSoftenPatch(soften)] : []),
      ...patches,
    ]);
    material.vertexColors = true;

    return material;
  };

  /** 이름이 열쇠로 시작하는 값을 찾습니다. */
  const findByPrefix = <T>(record: Readonly<Record<string, T>> | undefined, name: string) =>
    Object.entries(record ?? {}).find(([prefix]) => name.startsWith(prefix))?.[1];

  group.updateMatrixWorld(true);
  collectMeshes(group).forEach(mesh => {
    const { color, name: materialName } = mesh.material;
    const lampConfig = findByPrefix(spec.lamps, mesh.name);
    const glowColor = findByPrefix(spec.glows, mesh.name);
    const mapKey = resolveMapKey(mesh.name, '__tex');
    const finishName = mesh.name.split('__')[1];
    const finish = finishName ? spec.finishes?.[finishName] : undefined;

    if (mesh.name.startsWith('light__')) {
      lightBarParts.set(mesh.name.slice('light__'.length), mesh);
      mesh.removeFromParent();
      return;
    }

    if (materialName.endsWith('glow') && lampConfig) {
      mesh.material = createGlowMaterial();
      // 손가락으로 누르기 쉽게 실제보다 큰 자리를 둡니다.
      const area = new Mesh(
        new BoxGeometry(...lampConfig.area),
        new MeshBasicMaterial({ visible: false }),
      );
      new Box3().setFromObject(mesh).getCenter(area.position);
      area.userData.lamp = lampConfig.lamp;
      materials.push(area.material);
      group.add(area);
      area.updateMatrixWorld();
      switches.push({
        area,
        lamp: lampConfig.lamp,
        material: mesh.material,
        off: new Color(lampConfig.off),
        on: new Color(lampConfig.on),
      });
    } else if (glowColor) {
      mesh.material = createGlowMaterial();
      mesh.material.color.set(glowColor);
    } else if (mesh.name.startsWith('room__floor')) mesh.material = createFloorMaterial(color);
    else if (mesh.name.endsWith('__cloth')) {
      const clothMap = mesh.name.startsWith('rug') ? 'rug' : 'corduroy';
      mesh.material = createLitMaterial(color, 'props', maps[clothMap], [
        createClothPatch(spec.assets.maps[clothMap].gain ?? 1),
        cutaway,
      ]);
    } else if (finish && finishName) mesh.material = createFinishedMaterial(finishName, finish);
    else if (mapKey && maps[mapKey])
      mesh.material = createTexturedMaterial(maps[mapKey], spec.assets.maps[mapKey].soften, [
        cutaway,
      ]);
    else {
      const isRoom = mesh.name.startsWith('room');
      const isPartition = mesh.name.startsWith('part');
      mesh.material = createPaintedMaterial(
        isRoom || isPartition ? 'room' : 'props',
        // 방은 넓게 그려지고 앞을 가리지 않아, 픽셀마다 버릴지 묻지 않습니다.
        isRoom && !spec.cutsRoom ? [] : [cutaway],
      );
      if (isPartition) occluders.push(mesh);
    }

    if (mesh.name.startsWith('room__floor') || !mesh.name.startsWith('room'))
      unreflected.push(mesh);
  });

  /** 작품의 비율에 맞춘 액자를 걸고, 위에 조명을 답니다. */
  const addFrames = () => {
    const frameMaterial = createPaintedMaterial('frames', [wallside, cutaway]);
    frameMaterial.color.set(spec.frameColor);
    const shadowMaterial = patchMaterial(
      new MeshBasicMaterial({ color: '#000000', depthWrite: false, transparent: true }),
      [fade, shadow, wallside, cutaway],
    );
    materials.push(shadowMaterial);

    const frameMesh = new Mesh(createFramesGeometry(slots, frames, lightCells), frameMaterial);
    const shadowMesh = new Mesh(createFrameShadowGeometry(slots, frames), shadowMaterial);
    frameMesh.name = 'frames';
    shadowMesh.name = 'frame_shadows';
    group.add(frameMesh, shadowMesh);
    geometries.push(frameMesh.geometry, shadowMesh.geometry);

    slots.forEach(({ id, surface }, index) => {
      // 장식에 입히는 자리는 장식이 놓일 때 그 메시를 씁니다.
      if (surface) return;

      const art = new Mesh(
        createArtGeometry(slots, frames[index], index, lightCells),
        blanks.get(id) ?? blankMaterial,
      );
      art.name = `art_${id}`;
      arts.set(id, art);
      group.add(art);
      geometries.push(art.geometry);
    });

    if (lightBar) addLightBars(lightBar);
    group.updateMatrixWorld(true);
  };

  /**
   * 묶어서 하나만 다는 조명의 자리입니다. 맨 윗줄 액자의 위쪽 선 위, 묶음의 가운데입니다.
   * 블렌더처럼 액자의 모양 대신 자리의 정사각형으로 재서, 작품의 비율이 바뀌어도 구운 빛과 어긋나지 않습니다.
   */
  const resolveGroupLight = (
    bar: RoomLightBar,
    { maxWidth, ratio, slots: ids }: RoomLightGroup,
  ) => {
    const members = ids.map(id => {
      const slot = slots.find(candidate => candidate.id === id);
      if (!slot) throw new Error(`조명을 다는 묶음의 자리 ${id}이(가) 없습니다.`);
      return slot;
    });
    const [first] = members;
    /** 벽을 따라 오른쪽으로 잰 거리입니다. */
    const along = ({ position: [x, , z] }: RoomSlot) =>
      x * Math.cos(first.rotationY) - z * Math.sin(first.rotationY);
    const lefts = members.map(slot => along(slot) - slot.size / 2);
    const rights = members.map(slot => along(slot) + slot.size / 2);
    const left = Math.min(...lefts);
    const right = Math.max(...rights);
    const top = Math.max(...members.map(({ position, size }) => position[1] + size / 2));
    const shift = (left + right) / 2 - along(first);
    const [x, , z] = first.position;

    return {
      matrix: new Matrix4()
        .makeRotationY(first.rotationY)
        .setPosition(
          x + shift * Math.cos(first.rotationY),
          top + bar.gap,
          z - shift * Math.sin(first.rotationY),
        ),
      width: Math.min(maxWidth, (right - left) * ratio),
    };
  };

  /** 조명을 다는 액자마다, 그리고 묶음마다 하나씩 위에 조명을 답니다. 모양은 모델의 `light__*`를 씁니다. */
  const addLightBars = (bar: RoomLightBar) => {
    const lit = [
      ...slots.flatMap((slot, index) => {
        if (!slot.style.hasLight) return [];
        const frame = frames[index];

        return [
          {
            matrix: createSlotMatrix(slot).multiply(
              new Matrix4().makeTranslation(0, frame.offsetY + frame.height / 2 + bar.gap, 0),
            ),
            width: Math.min(bar.maxWidth, frame.width * bar.ratio),
          },
        ];
      }),
      ...(bar.groups ?? []).map(group => resolveGroupLight(bar, group)),
    ];
    (Object.keys(bar.colors) as (keyof RoomLightBar['colors'])[]).forEach(part => {
      const source = lightBarParts.get(part);
      if (!source) throw new Error(`모델에 조명 light__${part}이(가) 없습니다.`);

      const material = patchMaterial(
        new MeshBasicMaterial({
          color: bar.colors[part],
          // 금속에 비치는 것은 바닥에 비치는 것과 같은, 한 번 찍어 둔 방입니다.
          ...(part === 'glow'
            ? {}
            : { combine: AddOperation, envMap: cube.texture, reflectivity: 0.32 }),
        }),
        [fade, wallside, cutaway],
      );
      const bars = new InstancedMesh(source.geometry, material, lit.length);
      lit.forEach(({ matrix, width }, index) => {
        bars.setMatrixAt(
          index,
          matrix
            .clone()
            .multiply(new Matrix4().makeScale(part === 'mount' ? 1 : width / bar.maxWidth, 1, 1))
            .multiply(source.matrix),
        );
      });
      bars.name = `light_bars_${part}`;
      materials.push(material);
      lightBars.push(bars);
      group.add(bars);
      // 찍고 있는 텍스처를 읽는 재질이라 함께 그릴 수 없습니다.
      unreflected.push(bars);
    });
  };
  addFrames();

  /**
   * 창밖 그림을 벽 너머에 세웁니다. 빛을 받지 않고, 방의 끝을 덮는 어둠에도 물들지 않습니다.
   */
  const addBackdrop = (
    { height, imageHeight = height, position, rotationY, width }: RoomBackdrop,
    material: MeshBasicMaterial,
  ) => {
    const geometry = new PlaneGeometry(width, height);
    // 그림의 아래부터 판의 높이만큼만 씁니다. 판의 UV는 아래가 0, 위가 1입니다.
    const uv = geometry.getAttribute('uv');
    for (let index = 0; index < uv.count; index += 1)
      uv.setY(index, uv.getY(index) * (height / imageHeight));
    const plane = new Mesh(geometry, material);
    plane.name = 'backdrop';
    plane.position.set(...position);
    plane.rotation.y = rotationY;
    group.add(plane);
    plane.updateMatrixWorld();
    geometries.push(plane.geometry);
    unreflected.push(plane);
  };
  if (backdropMap && spec.backdrop) {
    // 창이 여럿이어도 같은 그림을 같은 재질로 나눠 씁니다.
    const backdropMaterial = new MeshBasicMaterial({ map: backdropMap });
    materials.push(backdropMaterial);
    [spec.backdrop].flat().forEach(backdrop => addBackdrop(backdrop, backdropMaterial));
  }

  const artMaterials = new Map<string, MeshBasicMaterial>();

  const state: { figure: Mesh | null; hasDecor: boolean } = { figure: null, hasDecor: false };

  /** 피규어를 누를 자리입니다. 실제 모양은 가늘어 손가락으로 누르기 어렵습니다. */
  const createFigureArea = ({ height, position, width }: RoomFigure) => {
    const [x, y, z] = position;
    const material = new MeshBasicMaterial({ visible: false });
    const area = new Mesh(new BoxGeometry(width, height, width), material);
    area.position.set(x, y + height / 2, z);
    materials.push(material);

    return area;
  };

  /** 가구와 장식이 받는 빛을 바꿉니다. */
  const setPropsLight = (light: Texture, lamp: Texture) => {
    materials.forEach(material => {
      if (material.lightMap === lightMaps.props) material.lightMap = light;
    });
    // 쓰지 않게 된 빛은 GPU에서 내립니다. 다시 쓰면 three가 다시 올립니다.
    lightMaps.props.dispose();
    lampMaps.props.value.dispose();
    lightMaps.props = light;
    lampMaps.props.value = lamp;
  };

  return {
    group,
    occluders,
    state,
    switches,
    uniforms,

    /**
     * 장식을 방에 놓습니다. 돌려받은 함수를 부르면 치웁니다.
     * 장식이 없을 때의 빛과 있을 때의 빛을 따로 구워, 장식과 함께 바꿉니다.
     * 한 벌로 구우면 장식이 오기 전에 탁자에 물건 모양의 검은 자국이 남습니다.
     */
    addDecor: (
      decorSource: Group,
      { lamp: lampDecor, light: lightDecor, maps: decorMaps }: RoomDecorTextures,
      screenTexture: Texture,
    ) => {
      const decor = decorSource.clone(true);
      const decorSpec = spec.assets.decor;

      Object.entries(decorSpec?.maps ?? {}).forEach(([key, map]) => {
        prepareMap(decorMaps[key], map);
        decorMaps[key].needsUpdate = true;
      });
      screenTexture.anisotropy = 8;
      screenTexture.colorSpace = SRGBColorSpace;
      screenTexture.flipY = false;
      screenTexture.needsUpdate = true;
      prepareLightMap(lightDecor, SRGBColorSpace);
      prepareLightMap(lampDecor, NoColorSpace);
      setPropsLight(lightDecor, lampDecor);
      collectMeshes(decor).forEach(mesh => {
        const mapKey = resolveMapKey(mesh.name, '__dtex');
        const surfaceSlot = surfaceSlots.get(mesh.name);

        if (surfaceSlot) {
          const placeholder = createPaintedMaterial('props', [appear, cutaway]);
          surfaces.set(surfaceSlot.id, { mesh, placeholder });
          arts.set(surfaceSlot.id, mesh);
          paintSurface(surfaceSlot.id);
        } else if (decorSpec?.screen && mesh.name.startsWith(decorSpec.screen))
          mesh.material = createGlowMaterial(screenTexture, [appear, cutaway]);
        else if (spec.figure && mesh.name === spec.figure.mesh) {
          mesh.material = patchMaterial(
            new MeshBasicMaterial({ map: decorMaps[spec.figure.map] }),
            [fade, figure, appear, cutaway],
          );
          materials.push(mesh.material);
          state.figure = createFigureArea(spec.figure);
          decor.add(state.figure);
        } else if (mapKey && decorMaps[mapKey])
          mesh.material = createTexturedMaterial(
            decorMaps[mapKey],
            decorSpec?.maps[mapKey]?.soften,
            [appear, cutaway],
          );
        else mesh.material = createPaintedMaterial('props', [appear, cutaway]);
      });
      group.add(decor);
      decor.updateMatrixWorld(true);
      unreflected.push(decor);
      state.hasDecor = true;

      return () => {
        group.remove(decor);
        surfaces.forEach((_, slotId) => arts.delete(slotId));
        surfaces.clear();
        unreflected.splice(unreflected.indexOf(decor), 1);
        setPropsLight(lightProps, lampProps);
        state.figure?.geometry.dispose();
        state.figure = null;
        state.hasDecor = false;
        uniforms.appear.value = 0;
      };
    },

    /**
     * 바닥에 비칠 방을 찍습니다. 가구는 벽까지의 거리로 되비추면 위치가 어긋나 빼고,
     * 바닥은 지금 찍고 있는 텍스처를 읽는 재질이라 함께 그릴 수 없어 뺍니다.
     */
    captureReflection: (renderer: WebGLRenderer, scene: Scene) => {
      const camera = new CubeCamera(0.1, 40, cube);
      camera.position.copy(reflectionOrigin);
      unreflected.forEach(object => {
        object.visible = false;
      });
      // 작품을 가까이 보는 중에 찍어도, 걷어낸 것까지 모두 비쳐야 합니다.
      const cut = uniforms.cut.value;
      uniforms.cut.value = 0;
      uniforms.fade.value = 0;
      camera.update(renderer, scene);
      uniforms.cut.value = cut;
      uniforms.fade.value = 1;
      unreflected.forEach(object => {
        object.visible = true;
      });
    },

    dispose: () => {
      materials.forEach(material => material.dispose());
      artMaterials.forEach(material => material.dispose());
      switches.forEach(({ area }) => area.geometry.dispose());
      geometries.forEach(geometry => geometry.dispose());
      lightBars.forEach(bars => bars.dispose());
      cube.dispose();
    },

    frames,

    /** 켜 둔 조명의 밝기입니다. 켜고 끌 때 이 밝기와 꺼진 사이를 오갑니다. */
    lampLevel,

    getArt: (slotId: string) => arts.get(slotId),

    /** 액자에 그림을 겁니다. 그림이 없으면 흰 액자로 돌아갑니다. */
    setArtwork: (slotId: string, texture: Texture | null) => {
      if (surfaceIds.has(slotId)) {
        // 장식이 아직 없으면 받아 두었다가 장식이 놓일 때 입힙니다.
        surfaceArt.set(slotId, texture);
        paintSurface(slotId);
        return;
      }

      const mesh = arts.get(slotId);
      if (!mesh) return;

      if (!texture) {
        mesh.material = blanks.get(slotId) ?? blankMaterial;
        return;
      }

      const backlit = slotById.get(slotId)?.style.backlit;
      const material =
        artMaterials.get(slotId) ??
        (backlit
          ? createBacklitMaterial(backlit, texture)
          : patchMaterial(new MeshBasicMaterial({ lightMap: lightFrames, map: texture }), [
              fade,
              wallside,
              cutaway,
              createArtPatch(false),
            ]));
      material.map = texture;
      artMaterials.set(slotId, material);
      mesh.material = material;
    },
  };
};
