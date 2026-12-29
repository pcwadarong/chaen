import { type AppBase, BLEND_NORMAL, Color, type Entity, Mesh, StandardMaterial } from 'playcanvas';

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
  ) => {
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
          alpha,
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
};
