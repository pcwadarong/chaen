import {
  ADDRESS_CLAMP_TO_EDGE,
  type AppBase,
  Color,
  Entity,
  type Material,
  Mesh,
  MeshInstance,
  PIXELFORMAT_SRGBA8,
  StandardMaterial,
  Texture,
} from 'playcanvas';

import { box, createShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import type { Finish } from '@/entities/walker/model/playcanvas/surface';

type Point = readonly [number, number, number];
type Draw = (context: CanvasRenderingContext2D) => void;

/**
 * 모서리 안쪽의 작은 상자를 기준으로 표면을 반지름만큼 부풀립니다.
 * 모서리의 곡면과 모퉁이의 구면이 같은 법선을 공유해 CRT의 넓은 반사광이 이어집니다.
 */
export const fillet = (size: Point, radius: number) => {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvNormals: number[] = [];
  const indices: number[] = [];
  const half = size.map(side => side / 2);
  const core = half.map(span => span - radius);
  const grid = half.map((edge, i) => [
    -edge,
    -edge + radius / 2,
    -core[i],
    core[i],
    edge - radius / 2,
    edge,
  ]);
  for (let axis = 0; axis < 3; axis += 1) {
    const a = (axis + 1) % 3;
    const b = (axis + 2) % 3;
    for (const side of [-1, 1]) {
      const stride = grid[a].length;
      for (const v of grid[b]) {
        for (const u of grid[a]) {
          const point = [0, 0, 0];
          point[axis] = half[axis] * side;
          point[a] = u * side;
          point[b] = v;
          const center = point.map((p, i) => Math.max(-core[i], Math.min(core[i], p)));
          const delta = point.map((p, i) => p - center[i]);
          const length = Math.hypot(...delta);
          const normal = delta.map(d => d / length);
          const end = positions.length / 3;
          positions.push(...normal.map((n, i) => center[i] + n * radius));
          normals.push(...normal);
          uvNormals.push(axis === 0 ? side : 0, axis === 1 ? side : 0, axis === 2 ? side : 0);
          if (u === grid[a][0] || v === grid[b][0]) continue;
          const start = end - stride - 1;
          indices.push(start, start + 1, end, start, end, end - 1);
        }
      }
    }
  }
  return { positions, normals, indices, uvNormals };
};

/** 같은 물체에 붙는 고정 장식들을 모읍니다. 좌표는 부품 한가운데 기준입니다. */
export const deskBatch = (scale = 1) => {
  const batch = createShapeBatch(scale);
  let count = 0;
  /** 꽂이의 단마다 그리기를 멈출 위치를 알 수 있도록 꼭짓점 인덱스 수를 셉니다. */
  const add: typeof batch.add = (shape, placement) => {
    batch.add(shape, placement);
    count += shape.indices.length;
  };
  /** 큰 곡면에만 정점을 더 쓰고, 가는 조각은 한 번만 모서리를 깎습니다. */
  const block = (
    at: Point,
    size: Point,
    color: string,
    radius = 0.018,
    finish: boolean | Finish = false,
  ) => {
    const [w, h, d] = size;
    const smooth = radius >= 0.065;
    const shape = smooth
      ? fillet(size, Math.min(radius, Math.min(...size) * 0.49))
      : box(w, h, d, radius);
    add(shape, {
      at: smooth ? at : [at[0], at[1] - h / 2, at[2]],
      color,
      surface: finish === true ? 'wood' : undefined,
      finish: typeof finish === 'string' ? finish : undefined,
    });
  };
  return { ...batch, add, block, indexCount: () => count };
};

export type DeskBatch = ReturnType<typeof deskBatch>;

/** 직접 만든 메시를 부모의 로컬 좌표에 붙입니다. 메시는 마지막 렌더 컴포넌트와 함께 해제됩니다. */
export const mountPart = (
  app: AppBase,
  parent: Entity,
  name: string,
  mesh: Mesh,
  material: Material,
  castShadows = true,
) => {
  const entity = new Entity(name, app);
  entity.addComponent('render', { castShadows, meshInstances: [new MeshInstance(mesh, material)] });
  parent.addChild(entity);
  return entity;
};

/** 평면 라벨과 지구본에 쓸 그림판을 메시 하나에 연결하고, 메시와 함께 텍스처를 해제합니다. */
export const mountPaintedMesh = (
  app: AppBase,
  parent: Entity,
  name: string,
  mesh: Mesh,
  width: number,
  height: number,
  { lit = false, opaque = false } = {},
) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('그림판을 만들 수 없습니다.');
  const texture = new Texture(app.graphicsDevice, {
    name,
    width,
    height,
    format: PIXELFORMAT_SRGBA8,
    addressU: ADDRESS_CLAMP_TO_EDGE,
    addressV: ADDRESS_CLAMP_TO_EDGE,
    anisotropy: 4,
    flipY: false,
  });
  const paint = new StandardMaterial();
  if (lit) {
    paint.useLighting = false;
    paint.diffuse = new Color(0, 0, 0);
    paint.emissive = new Color(1, 1, 1);
    paint.emissiveMap = texture;
  } else paint.diffuseMap = texture;
  if (!opaque) {
    paint.opacityMap = texture;
    paint.opacityMapChannel = 'a';
    paint.alphaTest = 0.45;
  }
  paint.update();

  const entity = mountPart(app, parent, name, mesh, paint, opaque);
  entity.once('destroy', () => {
    paint.destroy();
    texture.destroy();
  });
  /** 이전 글자를 지우고 새 그림을 덧씁니다. */
  const draw = (paintCanvas: Draw) => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    paintCanvas(context);
    context.restore();
    texture.setSource(canvas);
  };
  return { entity, draw };
};

/** 디스켓 라벨, 공책, 모니터에 쓸 그림판입니다. 내용이 달라질 때만 같은 텍스처를 다시 올립니다. */
export const createDecal = (
  app: AppBase,
  parent: Entity,
  name: string,
  at: Point,
  width: number,
  height: number,
  pixels: number,
  lit = false,
) => {
  const x = width / 2,
    y = height / 2;
  const mesh = new Mesh(app.graphicsDevice);
  mesh.setPositions([-x, -y, 0, x, -y, 0, x, y, 0, -x, y, 0]);
  mesh.setUvs(0, [0, 1, 1, 1, 1, 0, 0, 0]);
  mesh.setNormals([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  mesh.setIndices([0, 1, 2, 0, 2, 3]);
  mesh.update();
  const decal = mountPaintedMesh(
    app,
    parent,
    name,
    mesh,
    pixels,
    Math.round((pixels * height) / width),
    { lit },
  );
  decal.entity.setLocalPosition(...at);
  return decal;
};
