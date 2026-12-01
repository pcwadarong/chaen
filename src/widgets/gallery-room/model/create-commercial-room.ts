import {
  Box3,
  BoxGeometry,
  Color,
  CubeCamera,
  type Group,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  NoColorSpace,
  type Object3D,
  RepeatWrapping,
  type Scene,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';

import { COMMERCIAL_SLOTS } from '@/widgets/gallery-room/model/commercial-room-layout';

export const COMMERCIAL_BACKGROUND = '#14151a';
export const COMMERCIAL_MODEL_PATH = '/models/commercial_room.v1.glb';
/** 순서가 `createCommercialRoom`이 받는 순서입니다. */
export const COMMERCIAL_TEXTURE_PATHS = [
  '/textures/commercial_light_room.v1.webp',
  '/textures/commercial_light_props.v1.webp',
  '/textures/commercial_light_frames.v1.webp',
  '/textures/commercial_lamp_room.v1.webp',
  '/textures/commercial_lamp_props.v1.webp',
  '/textures/commercial_corduroy.v1.webp',
  '/textures/commercial_tile.v1.webp',
];

export type CommercialLamp = 'shelf' | 'stand';
export type CommercialRoom = ReturnType<typeof createCommercialRoom>;

type Shader = WebGLProgramParametersWithUniforms;
type ShaderPatch = { key: string; patch: (shader: Shader) => void };

/** 구운 빛은 1.45까지의 밝기를 0~1에 담았습니다. 굽는 스크립트와 같은 값이어야 합니다. */
const LIGHT_RANGE = 1.45;
/** MeshBasicMaterial은 lightMap을 π로 나눕니다. */
const LIGHT_MAP_INTENSITY = Math.PI * LIGHT_RANGE;
const CORDUROY_TILE_METERS = 1.6;
const CORDUROY_UV_METERS = 3.39;
/** 걷어낸 가장자리가 흐려지는 폭입니다. */
const CUT_SOFTNESS = 0.35;
const HALF_WIDTH = 4;
/** 벽에 걸린 액자와 조명이 튀어나온 깊이입니다. */
const WALL_DEPTH = 0.45;
const FLOOR_SHINE = 0.4;
const REFLECTION_SIZE = 256;
const REFLECTION_ORIGIN = new Vector3(0, 1.3, 0.4);
const CLOTH_COLORS: Record<string, string> = { C01: '#647694', C02: '#efe8dc' };
const BLANK_COLOR = '#f1eee9';
const LAMPS = {
  C07: { area: [0.5, 0.5, 1.4], lamp: 'shelf', off: '#837c72', on: '#efdcb8' },
  C12: { area: [0.5, 0.5, 0.5], lamp: 'stand', off: '#cdc5b9', on: '#ffe6bf' },
} as const;

/**
 * 셰이더의 한 자리에 코드를 끼웁니다. 자리가 사라지면 효과만 조용히 빠지므로 바로 알립니다.
 */
const replaceChunk = (source: string, chunk: string, code: string) => {
  if (!source.includes(chunk)) throw new Error(`셰이더에 ${chunk} 자리가 없습니다.`);

  return source.replace(chunk, code);
};

/**
 * 여러 셰이더 변경을 한 재질에 적용합니다. 같은 조합끼리 프로그램을 나눠 씁니다.
 */
const patchMaterial = (material: MeshBasicMaterial, patches: ShaderPatch[]) => {
  material.onBeforeCompile = shader => patches.forEach(({ patch }) => patch(shader));
  material.customProgramCacheKey = () => `commercial:${patches.map(({ key }) => key).join(':')}`;

  return material;
};

/**
 * 블렌더에서 구운 빛으로 방을 조립합니다. 실행 중에 계산하는 조명이 없어, 조명을 몇 개 구웠든 비용이 같습니다.
 */
export const createCommercialRoom = (
  source: Group,
  textures: Texture[],
  screenTexture: Texture,
) => {
  const [lightRoom, lightProps, lightFrames, lampRoom, lampProps, corduroy, tile] = textures;
  const lightMaps = { frames: lightFrames, props: lightProps, room: lightRoom };
  const lampMaps = { frames: null, props: lampProps, room: lampRoom };
  const group = source.clone(true);
  const materials: MeshBasicMaterial[] = [];
  const cube = new WebGLCubeRenderTarget(REFLECTION_SIZE, {
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  });
  const uniforms = {
    /** 작품에 방의 빛을 얼마나 입힐지입니다. 가까이 보면 0이 되어 원래 색으로 보입니다. */
    artLight: { value: 0 },
    /** 카메라에서 이 거리까지는 방을 뺀 나머지를 그리지 않습니다. */
    cut: { value: 0 },
    background: { value: new Color(COMMERCIAL_BACKGROUND).convertLinearToSRGB() },
    fade: { value: 1 },
    /** x는 스탠드, y는 선반입니다. */
    lamps: { value: new Vector2(1, 1) },
    shine: { value: FLOOR_SHINE },
  };

  [lightRoom, lightProps, lightFrames, lampRoom, lampProps].forEach(texture => {
    texture.channel = 1;
    texture.anisotropy = 4;
    texture.flipY = false;
    texture.colorSpace = SRGBColorSpace;
  });
  [lampRoom, lampProps].forEach(texture => {
    texture.colorSpace = NoColorSpace;
  });
  [corduroy, tile].forEach(texture => {
    texture.anisotropy = 8;
    texture.colorSpace = NoColorSpace;
    texture.flipY = false;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
  });
  screenTexture.flipY = false;
  screenTexture.needsUpdate = true;
  corduroy.repeat.setScalar(CORDUROY_UV_METERS / CORDUROY_TILE_METERS);
  textures.forEach(texture => {
    texture.needsUpdate = true;
  });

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
        '#include <project_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.)).xyz;',
      );
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nvarying vec3 vRoom; uniform vec3 uBackground; uniform float uFade;',
        ),
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        float clearance = (1. - smoothstep(2.5, 3.6, vRoom.y)) * (1. - smoothstep(2.3, 4.9, vRoom.z));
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
        float outside = smoothstep(${(HALF_WIDTH - 0.5).toFixed(2)}, ${HALF_WIDTH.toFixed(2)}, abs(cameraPosition.x));
        bool isOnPassedWall = vRoom.x * sign(cameraPosition.x) > ${(HALF_WIDTH - WALL_DEPTH).toFixed(2)};
        if (isOnPassedWall && outside > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;`,
      );
    },
  };

  /**
   * 켜고 끄는 조명의 빛입니다. R은 스탠드, G는 선반이고, 어두운 쪽의 단계를 지키려고 제곱근으로 저장했습니다.
   */
  const createLampPatch = (lampMap: Texture): ShaderPatch => ({
    key: 'lamp',
    patch: shader => {
      Object.assign(shader.uniforms, { uLamp: { value: lampMap }, uLamps: uniforms.lamps });
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          shader.fragmentShader,
          '#include <common>',
          '#include <common>\nuniform sampler2D uLamp; uniform vec2 uLamps;',
        ),
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        vec2 lampTexel = texture2D(uLamp, vLightMapUv).rg;
        lampTexel *= lampTexel * 2.2;
        reflectedLight.indirectDiffuse += lampTexel.r * uLamps.x * vec3(1., .76, .47) + lampTexel.g * uLamps.y * vec3(1., .82, .54);
        float peak = max(reflectedLight.indirectDiffuse.r, max(reflectedLight.indirectDiffuse.g, reflectedLight.indirectDiffuse.b));
        reflectedLight.indirectDiffuse *= peak > .95 ? (.95 + (1. - exp(-(peak - .95) / .45)) * .45) / peak : 1.;`,
      );
    },
  });

  /** 무늬의 명암만 색에 곱합니다. 색은 재질의 색을 씁니다. */
  const cloth: ShaderPatch = {
    key: 'cloth',
    patch: shader => {
      shader.fragmentShader = replaceChunk(
        shader.fragmentShader,
        '#include <map_fragment>',
        'diffuseColor.rgb *= texture2D(map, vMapUv).r * 1.6;',
      );
    },
  };

  /**
   * 바닥은 2미터에 무늬 한 장을 놓고, 한 번 찍어 둔 방을 벽까지의 거리에 맞춰 되비춥니다.
   * 매 프레임 방을 뒤집어 다시 그리는 방식보다 휴대폰에서 빠릅니다.
   */
  const floor: ShaderPatch = {
    key: 'floor',
    patch: shader => {
      Object.assign(shader.uniforms, { uCube: { value: cube.texture }, uShine: uniforms.shine });
      shader.fragmentShader = replaceChunk(
        replaceChunk(
          replaceChunk(
            shader.fragmentShader,
            '#include <common>',
            '#include <common>\nuniform samplerCube uCube; uniform float uShine;',
          ),
          '#include <map_fragment>',
          'float detail = texture2D(map, vRoom.xz * .5).r; diffuseColor.rgb *= detail * 1.2;',
        ),
        '#include <envmap_fragment>',
        `vec3 eye = normalize(vRoom - cameraPosition);
        float fresnel = .05 + .75 * pow(1. - max(-eye.y, 0.), 3.);
        float polish = smoothstep(.79, .83, detail) * (.9 + (detail - .833) * 1.2);
        float lit = clamp(dot(reflectedLight.indirectDiffuse, vec3(1.1)) + .12, 0., 1.);
        vec3 bounce = reflect(eye, vec3(0., 1., 0.));
        vec3 far = max((vec3(4., 4.2, 6.) - vRoom) / bounce, (vec3(-4., 0., -3.25) - vRoom) / bounce);
        vec3 hit = vRoom + bounce * min(far.x, min(far.y, far.z)) - vec3(${REFLECTION_ORIGIN.toArray()
          .map(value => value.toFixed(2))
          .join(', ')});
        outgoingLight += textureLod(uCube, hit, 2.4).rgb * fresnel * polish * lit * uShine * 1.9;`,
      );
    },
  };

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
        `vec3 artLit = mix(vec3(1.), texture2D(lightMap, vLightMapUv).rgb * ${LIGHT_RANGE.toFixed(2)}, ${isBlank ? '.9' : 'uArt'});
        // 조명 바로 아래에서 밝은 색이 하얗게 날아가지 않게 합니다.
        outgoingLight = diffuseColor.rgb * artLit * min(1., 1.04 / max(artLit.r, max(artLit.g, artLit.b)));
        #include <opaque_fragment>`,
      );
    },
  });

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
        lightMapIntensity: LIGHT_MAP_INTENSITY,
        map,
      }),
      [fade, ...patches, ...(lampMap ? [createLampPatch(lampMap)] : [])],
    );
    materials.push(material);

    return material;
  };

  /**
   * 빛을 받지 않고 제 색을 내는 재질을 만듭니다.
   */
  const createGlowMaterial = (map: Texture | null = null) => {
    const material = patchMaterial(new MeshBasicMaterial({ map }), [fade]);
    materials.push(material);

    return material;
  };

  const blankMaterial = patchMaterial(
    new MeshBasicMaterial({ color: BLANK_COLOR, lightMap: lightFrames }),
    [fade, wallside, cutaway, createArtPatch(true)],
  );
  materials.push(blankMaterial);

  const arts = new Map<string, Mesh>();
  /** 바닥 반사를 찍을 때 숨기는 것입니다. */
  const unreflected: Object3D[] = [];
  const occluders: Object3D[] = [];
  const switches: {
    area: Mesh;
    lamp: CommercialLamp;
    material: MeshBasicMaterial;
    off: Color;
    on: Color;
  }[] = [];

  group.updateMatrixWorld(true);
  const meshes: Mesh<BoxGeometry, MeshBasicMaterial>[] = [];
  group.traverse(object => {
    if (object instanceof Mesh) meshes.push(object);
  });
  meshes.forEach(mesh => {
    const { color, name: materialName } = mesh.material;
    const id = mesh.name.slice(0, 3);
    const lampConfig = LAMPS[id as keyof typeof LAMPS];

    if (mesh.name.startsWith('C05_screen')) mesh.material = createGlowMaterial(screenTexture);
    else if (mesh.name.startsWith('art_')) {
      arts.set(mesh.name.slice('art_'.length), mesh);
      mesh.material = blankMaterial;
    } else if (materialName === 'glow' && lampConfig) {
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
    } else if (mesh.name.startsWith('room__floor'))
      mesh.material = createLitMaterial(color, 'room', tile, [floor]);
    else if (CLOTH_COLORS[id])
      mesh.material = createLitMaterial(CLOTH_COLORS[id], 'props', corduroy, [cloth, cutaway]);
    else {
      const layer = /^(room|part)/.test(mesh.name)
        ? 'room'
        : mesh.name.startsWith('frm')
          ? 'frames'
          : 'props';
      // 방은 넓게 그려지고 앞을 가리지 않아, 픽셀마다 버릴지 묻지 않습니다.
      mesh.material = createLitMaterial(
        color,
        layer,
        null,
        mesh.name.startsWith('room') ? [] : layer === 'frames' ? [wallside, cutaway] : [cutaway],
      );
      if (mesh.name.startsWith('part')) occluders.push(mesh);
    }

    if (mesh.name.startsWith('room__floor') || !/^(room|art|frm)/.test(mesh.name))
      unreflected.push(mesh);
  });

  const missingSlot = COMMERCIAL_SLOTS.find(({ id }) => !arts.has(id));
  if (missingSlot) throw new Error(`모델에 액자 ${missingSlot.id}이(가) 없습니다.`);

  const artMaterials = new Map<string, MeshBasicMaterial>();

  return {
    group,
    occluders,
    switches,
    uniforms,

    /**
     * 바닥에 비칠 방을 찍습니다. 가구는 벽까지의 거리로 되비추면 위치가 어긋나 빼고,
     * 바닥은 지금 찍고 있는 텍스처를 읽는 재질이라 함께 그릴 수 없어 뺍니다.
     */
    captureReflection: (renderer: WebGLRenderer, scene: Scene) => {
      const camera = new CubeCamera(0.1, 40, cube);
      camera.position.copy(REFLECTION_ORIGIN);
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
      cube.dispose();
    },

    getArt: (slotId: string) => arts.get(slotId),

    /** 액자에 그림을 겁니다. 그림이 없으면 흰 액자로 돌아갑니다. */
    setArtwork: (slotId: string, texture: Texture | null) => {
      const mesh = arts.get(slotId);
      if (!mesh) return;

      if (!texture) {
        mesh.material = blankMaterial;
        return;
      }

      const material =
        artMaterials.get(slotId) ??
        patchMaterial(new MeshBasicMaterial({ lightMap: lightFrames, map: texture }), [
          fade,
          wallside,
          cutaway,
          createArtPatch(false),
        ]);
      material.map = texture;
      artMaterials.set(slotId, material);
      mesh.material = material;
    },
  };
};
