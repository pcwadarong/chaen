import {
  BoxGeometry,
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

type Triple = readonly [x: number, y: number, z: number];

/** 점, 면의 방향, 삼각형입니다. */
type Shape = { indices: number[]; normals: number[]; positions: number[] };

type Placement = {
  at?: Triple;
  /** 화면에 보이는 그대로의 색(#rrggbb)입니다. */
  color: string;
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

/** 바닥이 원점에 닿는 상자입니다. */
export const box = (width: number, height: number, depth: number) => {
  const shape = readGeometry(
    new BoxGeometry({ halfExtents: new Vec3(width / 2, height / 2, depth / 2) }),
  );
  shape.positions = shape.positions.map((value, index) =>
    index % 3 === 1 ? value + height / 2 : value,
  );

  return shape;
};

/** 가운데가 원점인 공입니다. */
export const ball = (radius: number, bands = 10) =>
  readGeometry(new SphereGeometry({ latitudeBands: bands, longitudeBands: bands + 4, radius }));

/** 가운데가 원점인, 양 끝이 둥근 기둥입니다. */
export const pill = (radius: number, height: number) =>
  readGeometry(new CapsuleGeometry({ height, heightSegments: 1, radius, sides: 14 }));

/** 가운데가 원점인 기둥입니다. */
export const post = (radius: number, height: number, sides = 10) =>
  readGeometry(new CylinderGeometry({ capSegments: sides, height, heightSegments: 1, radius }));

/** 가운데가 원점인 원뿔입니다. 윗면을 남기면 화분처럼 됩니다. */
export const cone = (baseRadius: number, peakRadius: number, height: number, sides = 12) =>
  readGeometry(
    new ConeGeometry({ baseRadius, capSegments: sides, height, heightSegments: 1, peakRadius }),
  );

/**
 * 앞에서 본 윤곽을 뒤로 밀어 만든 도형입니다. 박공지붕, 톱니지붕, 아치, 화살표를 만듭니다.
 *
 * @param outline 볼록한 윤곽입니다. 앞에서 볼 때 시계 반대 방향으로 적습니다.
 * @param depth 앞뒤 두께입니다. 가운데가 원점입니다.
 */
export const extrude = (outline: readonly (readonly [x: number, y: number])[], depth: number) => {
  const shape: Shape = { indices: [], normals: [], positions: [] };
  const half = depth / 2;
  /** 볼록한 면 하나를 부채꼴로 나눠 더합니다. */
  const addFace = (points: readonly Triple[], normal: Triple) => {
    const start = shape.positions.length / 3;
    points.forEach(point => {
      shape.positions.push(...point);
      shape.normals.push(...normal);
    });
    for (let index = 1; index < points.length - 1; index += 1)
      shape.indices.push(start, start + index, start + index + 1);
  };

  addFace(
    outline.map(([x, y]) => [x, y, half] as const),
    [0, 0, 1],
  );
  addFace(
    [...outline].reverse().map(([x, y]) => [x, y, -half] as const),
    [0, 0, -1],
  );
  outline.forEach(([x, y], index) => {
    const [nextX, nextY] = outline[(index + 1) % outline.length];
    const length = Math.hypot(nextX - x, nextY - y);
    addFace(
      [
        [x, y, half],
        [x, y, -half],
        [nextX, nextY, -half],
        [nextX, nextY, half],
      ],
      [(nextY - y) / length, (x - nextX) / length, 0],
    );
  });

  return shape;
};

/** 바닥이 원점에 닿는 아치의 윤곽입니다. `extrude`에 넣습니다. */
export const archOutline = (width: number, height: number) => {
  const radius = width / 2;
  const curve = Array.from({ length: 11 }, (_, index) => {
    const angle = (index / 10) * Math.PI;

    return [Math.cos(angle) * radius, height - radius + Math.sin(angle) * radius] as const;
  });

  return [[-radius, 0] as const, [radius, 0] as const, ...curve];
};

/** `#rrggbb`를 0~255 세 값으로 나눕니다. */
const readColor = (color: string) =>
  [1, 3, 5].map(start => Number.parseInt(color.slice(start, start + 2), 16));

/**
 * 여러 도형을 색까지 담아 메시 하나로 모읍니다. 건물과 나무가 몇 개든 한 번에 그립니다.
 */
export const createShapeBatch = () => {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  /** 도형 하나를 놓습니다. */
  const add = (shape: Shape, { at = [0, 0, 0], color, scale = 1, turn = [0, 0, 0] }: Placement) => {
    const size = typeof scale === 'number' ? ([scale, scale, scale] as const) : scale;
    const rotation = new Quat().setFromEulerAngles(...turn);
    const matrix = new Mat4().setTRS(new Vec3(...at), rotation, new Vec3(...size));
    const start = positions.length / 3;
    const rgb = readColor(color);
    const point = new Vec3();

    for (let index = 0; index < shape.positions.length; index += 3) {
      point.set(shape.positions[index], shape.positions[index + 1], shape.positions[index + 2]);
      matrix.transformPoint(point, point);
      positions.push(point.x, point.y, point.z);
      // 한쪽으로 늘린 도형의 면은 늘린 만큼 거꾸로 기울어야 빛이 맞습니다.
      point.set(
        shape.normals[index] / size[0],
        shape.normals[index + 1] / size[1],
        shape.normals[index + 2] / size[2],
      );
      rotation.transformVector(point, point).normalize();
      normals.push(point.x, point.y, point.z);
      colors.push(...rgb, 255);
    }
    shape.indices.forEach(index => indices.push(start + index));
  };

  return {
    add,
    /** 모은 도형을 메시로 만듭니다. */
    build: (device: GraphicsDevice) => {
      const mesh = new Mesh(device);
      mesh.setPositions(positions);
      mesh.setNormals(normals);
      mesh.setColors32(colors);
      mesh.setIndices(indices);
      mesh.update();

      return mesh;
    },
  };
};

export type ShapeBatch = ReturnType<typeof createShapeBatch>;
