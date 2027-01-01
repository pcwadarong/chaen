import {
  type AppBase,
  BoundingSphere,
  type Entity,
  Mesh,
  Quat,
  SphereGeometry,
  Vec3,
} from 'playcanvas';

import { createSpin, type RoomProp } from '@/entities/walker/model/playcanvas/room-motion';
import { mountPaintedMesh } from '@/entities/walker/model/playcanvas/room-parts';
import { lathe, polar, RAD } from '@/entities/walker/model/playcanvas/room-shapes';
import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { drawGlobeMap } from '@/widgets/project-lab/model/playcanvas/lab-globe-map';

/** 책장 곡면을 향한 테의 평면 안에서 자전축을 기울입니다. 경도만 따로 돌려도 극의 위치는 그대로입니다. */
export const globeFrame = () => {
  const angle = 122;
  const center = new Vec3(...polar(5.42, angle, 2.67));
  const facing = new Quat().setFromEulerAngles(0, angle - 180, 0);
  const hoop = facing.clone().mul(new Quat().setFromEulerAngles(90, 0, 0));
  const globe = facing
    .clone()
    .mul(new Quat().setFromEulerAngles(0, 0, -23.5))
    .mul(new Quat().setFromEulerAngles(0, -12, 0));
  const radius = 0.224;
  const innerRadius = 0.249;
  const axle = globe
    .transformVector(Vec3.UP)
    .mulScalar((radius + innerRadius) / 2)
    .add(center);
  return { center, globe, hoop, radius, innerRadius, axle };
};

/** 황동 테의 앞쪽에 긴 눈금과 짧은 눈금을 번갈아 새깁니다. 옆면이 보이지 않는 인쇄선은 두 삼각형만 씁니다. */
const graduations = () => {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  for (let i = 0; i < 60; i++) {
    const start = positions.length / 3;
    const angle = 6 * i;
    const length = i % 5 === 0 ? 0.011 : 0.006;
    const half = (i % 5 === 0 ? 0.002 : 0.0013) / (0.26 * RAD);
    for (const [r, a] of [
      [0.253, angle - half],
      [0.253 + length, angle - half],
      [0.253 + length, angle + half],
      [0.253, angle + half],
    ]) {
      positions.push(...polar(r, a, 0.0155));
      normals.push(0, 1, 0);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  return { positions, normals, indices };
};

/** 책장과 받침은 한 번에 그리고, 구에 인쇄할 지도는 방을 열 때 한 번 그립니다. */
export const addLabGlobe = (app: AppBase, parent: Entity, shelf: ShapeBatch): RoomProp => {
  const { center, globe, hoop, radius, innerRadius, axle } = globeFrame();
  const at = [center.x, center.y, center.z] as const;
  const turn = hoop.getEulerAngles();
  const ring = { at, turn: [turn.x, turn.y, turn.z] as const };
  shelf.add(
    lathe(
      [
        [innerRadius, -0.015, 0.8],
        [0.272, -0.015],
        [0.272, 0.011],
        [0.268, 0.015, 1.15],
        [0.252, 0.015],
        [innerRadius, 0.012, 0.86],
        [innerRadius, -0.015, 0.72],
      ],
      40,
    ),
    { ...ring, color: '#e9a440', finish: 'brass' },
  );
  shelf.add(graduations(), { ...ring, color: '#8f5125' });
  const axis = globe.getEulerAngles();
  const cap = lathe(
    [
      [0.012, -0.017],
      [0.012, -0.006],
      [0.02, -0.004],
      [0.02, 0.004],
      [0.012, 0.006],
      [0.012, 0.017],
    ],
    8,
  );
  for (const side of [1, -1]) {
    const pole = axle.clone().sub(center).mulScalar(side).add(center);
    shelf.add(cap, {
      at: [pole.x, pole.y, pole.z],
      turn: [axis.x, axis.y, axis.z],
      color: '#ffcc68',
      finish: 'brass',
    });
  }
  const base = [center.x, 2.329, center.z] as const;
  shelf.add(
    lathe(
      [
        [0.17, 0, 0.72],
        [0.18, 0.006],
        [0.18, 0.018],
        [0.169, 0.025],
        [0.135, 0.025],
      ],
      24,
    ),
    { at: base, color: '#97502e', surface: 'wood' },
  );
  shelf.add(
    lathe(
      [
        [0.16, 0.025],
        [0.16, 0.03],
        [0.149, 0.035],
        [0.092, 0.035],
        [0.06, 0.05],
        [0.047, 0.062],
        [0.047, 0.078],
        [0, 0.078],
      ],
      20,
    ),
    { at: base, color: '#d99d3c', finish: 'brass' },
  );

  const sphere = new SphereGeometry({ radius, latitudeBands: 18, longitudeBands: 28 });
  const mesh = Mesh.fromGeometry(app.graphicsDevice, sphere);
  const map = mountPaintedMesh(app, parent, 'globe', mesh, 512, 256, { opaque: true });
  map.entity.setLocalPosition(center);
  map.entity.setLocalRotation(globe);
  map.draw(drawGlobeMap);
  return {
    name: 'globe',
    bounds: new BoundingSphere(center, innerRadius + 0.05),
    ...createSpin(map.entity),
  };
};
