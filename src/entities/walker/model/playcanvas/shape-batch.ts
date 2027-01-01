import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  type Geometry,
  type GraphicsDevice,
  Mat4,
  Mesh,
  Quat,
  SphereGeometry,
  Vec3,
} from 'playcanvas';

import {
  encodeSurface,
  type Finish,
  FINISH_START,
  FINISH_TAG,
  type Surface,
  SURFACE_SIZE,
} from '@/entities/walker/model/playcanvas/surface';

type Triple = readonly [x: number, y: number, z: number];

/** 점, 면의 방향, 삼각형입니다. */
type Shape = {
  indices: number[];
  normals: number[];
  positions: number[];
  /** 깎은 모서리의 점입니다. 빛이 걸린 것처럼 조금 밝게 칠합니다. */
  rims?: ReadonlySet<number>;
  /** 잎, 돌처럼 부드러운 명암을 넣을 때 기본 모서리 밝기 대신 쓸 꼭짓점별 배율입니다. */
  shades?: readonly number[];
  /** 기본 재질에 다른 결을 섞을 비율(0~1)입니다. 재질 번호 사이의 빈 값 15칸을 씁니다. */
  surfaceMask?: readonly number[];
  /** 둥근 도형에서 겉면을 펼친 자리(m)입니다. 평평한 도형은 면의 방향으로 구합니다. */
  wrap?: number[];
  /** 열린 원호는 이음새를 맞출 필요가 없으므로 펼친 길이를 그대로 둡니다. */
  openWrap?: boolean;
  /** 원통의 분할 수입니다. 옆면의 이음새와 평평한 양 끝을 구분합니다. */
  roundSides?: number;
  /** 조명은 매끄럽게 잇되, 무늬를 투영할 때는 한 면 안에서 같은 방향을 씁니다. */
  uvNormals?: number[];
};

type Placement = {
  at?: Triple;
  /** 화면에 보이는 그대로의 색(#rrggbb)입니다. */
  color: string;
  /** 입힐 결입니다. 없으면 매끈합니다. */
  surface?: Surface;
  /** 원점에서 떨어진 목재 등 긴 축을 추정하기 어려운 경우 결이 흐르는 축을 지정합니다. */
  grainAxis?: 'x' | 'y' | 'z';
  /** 실내외에서 같은 마감 번호를 씁니다. 이끼가 있는 도형과는 구분합니다. */
  finish?: Finish;
  /** 발광 메시 전용 스위치 번호입니다. 지정하지 않으면 항상 켜집니다. */
  bulb?: number;
  /** x, y, z 축으로 돈 각도(°)입니다. */
  turn?: Triple;
  scale?: Triple | number;
};

/** 엔진이 만든 도형에서 합칠 때 쓰는 값만 꺼냅니다. */
const readGeometry = ({ indices, normals, positions }: Geometry): Shape => ({
  indices: Array.from(indices ?? []),
  normals: Array.from(normals ?? []),
  positions: Array.from(positions ?? []),
});

/** 둥근 도형입니다. 둘레와 높이에 맞춰 겉면을 펼쳐 둡니다. */
const readRound = (
  geometry: Geometry,
  around: number,
  along: number,
  roundSides?: number,
): Shape => ({
  ...readGeometry(geometry),
  roundSides,
  wrap: Array.from(geometry.uvs ?? [], (value, index) => value * (index % 2 ? along : around)),
});

/** 가운데가 원점인 공입니다. */
export const ball = (radius: number, bands = 10) =>
  readRound(
    new SphereGeometry({ latitudeBands: bands, longitudeBands: bands + 4, radius }),
    Math.PI * 2 * radius,
    Math.PI * radius,
  );

/** 가운데가 원점인, 양 끝이 둥근 기둥입니다. */
export const pill = (radius: number, height: number, sides = 14) =>
  readGeometry(new CapsuleGeometry({ height, heightSegments: 1, radius, sides }));

/** 가운데가 원점인 기둥입니다. */
export const post = (radius: number, height: number, sides = 10) =>
  readRound(
    new CylinderGeometry({ capSegments: sides, height, heightSegments: 1, radius }),
    Math.PI * 2 * radius,
    height,
    sides,
  );

/** 가운데가 원점인 원뿔입니다. 윗면을 남기면 화분처럼 됩니다. */
export const cone = (baseRadius: number, peakRadius: number, height: number, sides = 12) =>
  readRound(
    new ConeGeometry({ baseRadius, capSegments: sides, height, heightSegments: 1, peakRadius }),
    Math.PI * 2 * baseRadius,
    height,
    sides,
  );

/** 모서리를 깎는 폭(m)입니다. 얇은 물건은 두께에 맞춰 덜 깎습니다. */
const BEVEL = 0.055;

/**
 * 앞에서 본 윤곽을 뒤로 밀어 만든 도형입니다. 상자, 박공지붕, 톱니지붕, 아치, 화살표를 만듭니다.
 * 모서리는 비스듬히 깎고 양쪽 면의 방향을 이어, 둥글게 다듬은 것처럼 보입니다.
 *
 * @param outline 볼록한 윤곽입니다. 앞에서 볼 때 시계 반대 방향으로 적습니다.
 * @param depth 앞뒤 두께입니다. 가운데가 원점입니다.
 * @param bevel 모서리를 깎는 폭(m)입니다.
 */
export const extrude = (
  outline: readonly (readonly [x: number, y: number])[],
  depth: number,
  bevel = BEVEL,
) => {
  const rims = new Set<number>();
  const uvNormals: number[] = [];
  const shape: Shape = { indices: [], normals: [], positions: [], rims, uvNormals };
  const half = depth / 2;
  const sides = outline.map(([x, y], index) => {
    const [nextX, nextY] = outline[(index + 1) % outline.length];
    const length = Math.hypot(nextX - x, nextY - y);
    const along = [(nextX - x) / length, (nextY - y) / length] as const;

    return { along, from: [x, y] as const, length, normal: [along[1], -along[0], 0] as const };
  });
  const span = [0, 1].map(axis => {
    const values = outline.map(point => point[axis]);

    return Math.max(...values) - Math.min(...values);
  });
  const cut = Math.min(bevel, depth * 0.3, span[0] * 0.3, span[1] * 0.3);

  type Corner = { normal: Triple; point: Triple };
  /** 볼록한 면 하나를 부채꼴로 나눠 더합니다. 점의 순서는 면이 보는 쪽에 맞춰 고칩니다. */
  const addFace = (corners: readonly Corner[], isRim = false) => {
    const [a, b, c] = corners.map(({ point }) => new Vec3(...point));
    const facing = new Vec3().cross(b.sub(a), c.sub(a));
    const wanted = corners.reduce((sum, { normal }) => sum.add(new Vec3(...normal)), new Vec3());
    const reverse = facing.dot(wanted) < 0;
    const ordered = reverse ? [...corners].reverse() : corners;
    if (reverse) facing.mulScalar(-1);
    const start = shape.positions.length / 3;
    ordered.forEach(({ normal, point }, index) => {
      shape.positions.push(...point);
      shape.normals.push(...normal);
      if (isRim) uvNormals.push(facing.x, facing.y, facing.z);
      else uvNormals.push(...normal);
      if (isRim) rims.add(start + index);
    });
    for (let index = 1; index < ordered.length - 1; index += 1)
      shape.indices.push(start, start + index, start + index + 1);
  };

  const caps = [1, -1].map(front =>
    sides.map(({ from, normal }, index): Corner => {
      const before = sides[(index + sides.length - 1) % sides.length].normal;
      // 양쪽 변에서 똑같이 물러난 자리입니다. 뾰족한 처마에서는 끝없이 멀어져 한도를 둡니다.
      const inset = cut / Math.max(0.12, 1 + normal[0] * before[0] + normal[1] * before[1]);

      return {
        normal: [0, 0, front],
        point: [
          from[0] - (normal[0] + before[0]) * inset,
          from[1] - (normal[1] + before[1]) * inset,
          half * front,
        ],
      };
    }),
  );
  /** 변마다 앞의 두 점과 뒤의 두 점입니다. */
  const walls = sides.map(({ along, from, length, normal }) => {
    const trim = Math.min(cut, length * 0.25);

    return [1, -1].map(front =>
      [trim, length - trim].map(
        (away): Corner => ({
          normal,
          point: [from[0] + along[0] * away, from[1] + along[1] * away, (half - cut) * front],
        }),
      ),
    );
  });

  caps.forEach(cap => addFace(cap));
  walls.forEach(([front, back], index) => {
    const next = (index + 1) % walls.length;
    addFace([front[0], front[1], back[1], back[0]]);
    addFace([front[1], walls[next][0][0], walls[next][1][0], back[1]], true);
    [front, back].forEach((edge, end) => {
      const cap = caps[end];
      addFace([edge[0], edge[1], cap[next], cap[index]], true);
      addFace([edge[1], walls[next][end][0], cap[next]], true);
    });
  });

  return shape;
};

/** 바닥이 원점에 닿는 상자입니다. */
export const box = (width: number, height: number, depth: number, bevel = BEVEL) =>
  extrude(
    [
      [-width / 2, 0],
      [width / 2, 0],
      [width / 2, height],
      [-width / 2, height],
    ],
    depth,
    bevel,
  );

/** 바닥이 원점에 닿는 아치의 윤곽입니다. `extrude`에 넣습니다. */
export const archOutline = (width: number, height: number) => {
  const radius = width / 2;
  const curve = Array.from({ length: 11 }, (_, index) => {
    const angle = (index / 10) * Math.PI;

    return [Math.cos(angle) * radius, height - radius + Math.sin(angle) * radius] as const;
  });

  return [[-radius, 0] as const, [radius, 0] as const, ...curve];
};

/** 목재에서 가장 긴 축을 고릅니다. 상자는 바닥이 원점이라 높이만 절반으로 셉니다. */
const grainAxis = (positions: number[], size: Triple) => {
  let x = 0,
    y = 0,
    z = 0,
    low = 0;
  for (let i = 0; i < positions.length; i += 3) {
    x = Math.max(x, Math.abs(positions[i]));
    y = Math.max(y, Math.abs(positions[i + 1]));
    z = Math.max(z, Math.abs(positions[i + 2]));
    low = Math.min(low, positions[i + 1]);
  }
  x *= size[0];
  y *= size[1] * (low < 0 ? 1 : 0.5);
  z *= size[2];
  return x >= y && x >= z ? 'x' : y >= z ? 'y' : 'z';
};

/** 깎은 모서리를 밝게 하는 배수입니다. */
const RIM = 1.08;

/** `#rrggbb`를 0~255 세 값으로 나눕니다. */
const readColor = (color: string) =>
  [1, 3, 5].map(start => Number.parseInt(color.slice(start, start + 2), 16));

/**
 * 여러 도형을 색까지 담아 메시 하나로 모읍니다. 건물과 나무가 몇 개든 한 번에 그립니다.
 * @param modelScale 장면에 배치할 때 적용할 배율입니다. 축소한 가구에도 같은 간격으로 결을 입힙니다.
 */
export const createShapeData = (modelScale = 1) => {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  /** 도형 하나를 놓습니다. */
  const add = (
    shape: Shape,
    {
      at = [0, 0, 0],
      color,
      scale = 1,
      surface,
      grainAxis: grain,
      finish,
      bulb,
      turn = [0, 0, 0],
    }: Placement,
  ) => {
    const size = typeof scale === 'number' ? ([scale, scale, scale] as const) : scale;
    const rotation = new Quat().setFromEulerAngles(...turn);
    const matrix = new Mat4().setTRS(new Vec3(...at), rotation, new Vec3(...size));
    const start = positions.length / 3;
    const rgb = readColor(color);
    if (shape.surfaceMask && finish) throw new Error('이끼와 마감을 한 도형에 겹칠 수 없습니다.');
    const code =
      bulb !== undefined ? bulb + 1 : encodeSurface(surface) + (finish ? FINISH_TAG[finish] : 0);
    const point = new Vec3();
    const projection = new Vec3();
    const local = new Vec3();
    const tile = surface ? SURFACE_SIZE[surface] / modelScale : 1;
    // 같은 결이 나란히 되풀이되지 않게, 도형마다 다른 자리에서 시작합니다.
    const shift = (start * 0.618) % 1;
    // 나뭇결은 가장 긴 쪽으로 흐릅니다. 결 텍스처에서는 가로 방향입니다.
    const axis = surface === 'wood' ? (grain ?? grainAxis(shape.positions, size)) : undefined;
    const across = new Vec3(),
      along = new Vec3();
    let girth = 0;
    if (shape.wrap && !shape.openWrap)
      for (let i = 0; i < shape.wrap.length; i += 2) girth = Math.max(girth, shape.wrap[i]);
    const wrapped = girth * Math.max(size[0], size[2]);
    const around = girth
      ? (Math.max(1, Math.round(wrapped / tile)) * tile) / girth
      : Math.max(size[0], size[2]);
    // 가는 봉에 한 장을 강제로 감으면 결이 촘촘해집니다. 반대쪽 꼭짓점에서 되접어
    // 시작점으로 돌아옵니다. 홀수 각기둥도 한 면 한가운데서 무늬가 접히지 않습니다.
    const sides = shape.roundSides;
    const uvNormals = shape.uvNormals ?? shape.normals;
    const fold =
      sides && girth && axis === 'y' && wrapped < (tile * 2) / 3
        ? Math.floor(sides / 2) / sides
        : 0;

    for (let index = 0; index < shape.positions.length; index += 3) {
      point.set(shape.positions[index], shape.positions[index + 1], shape.positions[index + 2]);
      local.set(point.x * size[0], point.y * size[1], point.z * size[2]);
      matrix.transformPoint(point, point);
      positions.push(point.x, point.y, point.z);
      // 한쪽으로 늘린 도형의 면은 늘린 만큼 거꾸로 기울어야 빛이 맞습니다.
      point.set(
        shape.normals[index] / size[0],
        shape.normals[index + 1] / size[1],
        shape.normals[index + 2] / size[2],
      );
      point.normalize();
      const vertex = index / 3;
      let wide: number, tall: number, isTurned: boolean;
      if (sides && uvNormals[index] === 0 && uvNormals[index + 2] === 0) {
        // 원탁 상판은 두께나 둘레와 관계없이 판재와 같은 간격으로 결을 입힙니다.
        wide = local.x;
        tall = -point.y * local.z;
        isTurned = axis === 'z';
      } else if (shape.wrap) {
        // 둘레에 결이 딱 맞게 들어가야 뒤쪽에 이어 붙인 줄이 생기지 않습니다.
        wide = shape.wrap[vertex * 2] * around;
        if (fold) {
          const t = shape.wrap[vertex * 2] / girth;
          wide = Math.min(t / fold, (1 - t) / (1 - fold)) * wrapped * 0.5;
        }
        tall = shape.wrap[vertex * 2 + 1] * size[1];
        isTurned = axis === 'y';
      } else {
        // 경사를 따라 펼칩니다. 꼭짓점마다 벡터를 새로 만들지 않습니다.
        const face = shape.uvNormals;
        const normal =
          face && surface
            ? projection
                .set(face[index] / size[0], face[index + 1] / size[1], face[index + 2] / size[2])
                .normalize()
            : point;
        if (Math.abs(normal.y) > 0.95) across.set(1, 0, 0);
        else across.set(normal.z, 0, -normal.x).normalize();
        along.cross(normal, across);
        if (Math.abs(normal.y) > 0.95) {
          along.normalize();
          across.cross(along, normal);
        }
        wide = local.dot(across);
        tall = local.dot(along);
        isTurned = axis !== undefined && Math.abs(along[axis]) > Math.abs(across[axis]);
      }
      uvs.push((isTurned ? tall : wide) / tile + shift, (isTurned ? wide : tall) / tile + shift);
      rotation.transformVector(point, point);
      normals.push(point.x, point.y, point.z);
      const lift = shape.shades?.[vertex] ?? (shape.rims?.has(vertex) ? RIM : 1);
      const mask = shape.surfaceMask
        ? Math.round(shape.surfaceMask[vertex] * (FINISH_START - 1))
        : 0;
      colors.push(
        Math.min(255, rgb[0] * lift),
        Math.min(255, rgb[1] * lift),
        Math.min(255, rgb[2] * lift),
        code + mask,
      );
    }
    shape.indices.forEach(index => indices.push(start + index));
  };

  const data = { positions, normals, colors, uvs, indices };
  /** 워커에서는 복사 없이 소유권을 넘길 수 있도록 모은 값을 한 번만 변환합니다. */
  const pack = () => ({
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Uint8Array(colors),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
  });
  return { add, data, pack };
};

type ShapeData = ReturnType<typeof createShapeData>;

/** 워커에서 받은 배열과 장면에서 직접 만든 배열을 같은 방식으로 올립니다. */
export const buildShapeMesh = (
  device: GraphicsDevice,
  { positions, normals, colors, uvs, indices }: ShapeData['data'] | ReturnType<ShapeData['pack']>,
) => {
  const mesh = new Mesh(device);
  mesh.setPositions(positions);
  mesh.setNormals(normals);
  mesh.setColors32(colors);
  mesh.setUvs(0, uvs);
  mesh.setIndices(indices);
  mesh.update();
  return mesh;
};

/** 즉시 그릴 소품은 배열 변환 없이 장면에서 메시로 만듭니다. */
export const createShapeBatch = (modelScale = 1) => {
  const { add, data } = createShapeData(modelScale);
  return { add, build: (device: GraphicsDevice) => buildShapeMesh(device, data) };
};

export type ShapeBatch = ReturnType<typeof createShapeBatch>;
