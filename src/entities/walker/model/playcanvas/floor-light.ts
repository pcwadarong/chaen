import {
  type AppBase,
  BLEND_NORMAL,
  Color,
  type Entity,
  Mesh,
  SHADERLANGUAGE_GLSL,
  StandardMaterial,
} from 'playcanvas';

import { mountPart } from '@/entities/walker/model/playcanvas/room-parts';

/** 고정 가구 아래의 그늘과 창살 사이로 비친 빛을 한 메시에 담습니다. 가장자리로 갈수록 투명해집니다. */
export const addFloorLight = (
  app: AppBase,
  room: Entity,
  night: boolean,
  draw: (
    patch: (
      x: number,
      z: number,
      w: number,
      d: number,
      opacity: number,
      sun?: boolean,
      height?: number,
      wall?: boolean,
      bulb?: number,
    ) => void,
  ) => void,
) => {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  /** 모서리가 둥근 사각형을 여러 겹 연결해 마루의 나뭇결이 비치게 합니다. */
  const patch = (
    x: number,
    z: number,
    w: number,
    d: number,
    opacity: number,
    sun = false,
    height = 0.009,
    wall = false,
    bulb?: number,
  ) => {
    // 정점의 실수 알파에 [0, 1]은 고정 그림자와 햇살, 이후 두 칸마다 전구 한 개를 담습니다.
    // 삼각형의 세 꼭짓점이 같은 번호를 써서 보간해도 옆 전구와 섞이지 않습니다.
    const offset = bulb === undefined ? 0 : 2 * (bulb + 1);
    const segments = sun ? 24 : 20;
    for (const [i, scale] of [0, 0.56, 0.81, 1].entries()) {
      const alpha = opacity * [1, 0.83, 0.32, 0][i];
      const start = positions.length / 3;
      for (let j = 0; j < segments; j++) {
        const angle = (j * Math.PI * 2) / segments;
        const project = (v: number) =>
          scale * Math.sign(v) * Math.pow(Math.abs(v), wall ? 1 : sun ? 0.32 : 0.72);
        const dz = d * project(Math.cos(angle));
        if (wall) positions.push(x + w * project(Math.sin(angle)), height - dz, z);
        else
          positions.push(x + w * project(Math.sin(angle)) - (sun ? dz * 0.38 : 0), height, z + dz);
        colors.push(
          ...(wall && sun
            ? [1, 0.65, 0.15]
            : sun
              ? night
                ? [0.57, 0.71, 1]
                : [1, 0.72, 0.24]
              : [0.054, 0.016, 0.004]),
          offset + alpha,
        );
        if (i === 0) continue;
        const a = start + j,
          b = start + ((j + 1) % segments);
        indices.push(a - segments, a, b);
        if (i > 1) indices.push(b, b - segments, a - segments);
      }
    }
  };
  draw(patch);
  const mesh = new Mesh(app.graphicsDevice);
  mesh.setPositions(positions);
  mesh.setColors(colors);
  mesh.setIndices(indices);
  mesh.update();
  const paint = new StandardMaterial();
  paint.useLighting = false;
  paint.diffuse = new Color(0, 0, 0);
  paint.emissive = new Color(1, 1, 1);
  paint.emissiveVertexColor = true;
  paint.opacityVertexColor = true;
  paint.opacityVertexColorChannel = 'a';
  paint.blendType = BLEND_NORMAL;
  paint.depthWrite = false;
  paint.update();
  mountPart(app, room, 'window-light', mesh, paint, false).once('destroy', () => paint.destroy());

  /** 벽등이 있는 방은 같은 밝기 배열을 한 번만 연결합니다. 켜고 끌 때 정점 버퍼를 다시 올리지 않습니다. */
  return (levels: Float32Array) => {
    paint.shaderChunksVersion = '2.25';
    paint.getShaderChunks(SHADERLANGUAGE_GLSL).set(
      'opacityPS',
      /* glsl */ `
      uniform float uLevels[${levels.length}];
      void getOpacity() {
        float slot = floor((vVertexColor.a + .5) * .5);
        dAlpha = clamp(vVertexColor.a - slot * 2., 0., 1.);
        if (slot > 0.) dAlpha *= uLevels[int(slot) - 1];
      }
    `,
    );
    paint.setParameter('uLevels[0]', levels);
    paint.update();
  };
};
