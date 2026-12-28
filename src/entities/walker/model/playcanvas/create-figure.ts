import { type AppBase, Entity, type Material, MeshInstance } from 'playcanvas';

import { FIGURE } from '@/entities/walker/model/figure-dimensions';
import {
  ball,
  createShapeBatch,
  pill,
  type ShapeBatch,
} from '@/entities/walker/model/playcanvas/shape-batch';
import { speedOf, type Walker } from '@/entities/walker/model/walk';

const SKIN = '#f6d3b8';
const HAIR = '#5a4033';
const SHIRT = '#f2b66d';
const PANTS = '#5f7fa3';
const SHOES = '#f7f1e6';
const INK = '#3a2c28';

const SHOULDER = { x: 0.24, y: FIGURE.shoulder } as const;
const HEAD = 0.78;
/** 팔다리가 앞뒤로 흔들리는 가장 큰 각도(°)입니다. */
const SWING = { arm: 52, leg: 46 } as const;
const PACE_RESPONSE = 10;
const AIR_RESPONSE = 14;
const LAND_SQUASH = 0.16;

/**
 * 임시 캐릭터입니다. 도형을 이어 붙인 것이라 뼈대가 없고, 마디마다 돌립니다. 새 캐릭터가 오면 통째로 바꿉니다.
 *
 * @param app 캐릭터를 놓을 앱입니다.
 * @param material 점의 색과 겉면을 읽는 재질입니다.
 * @param runSpeed 그곳에서 뛰는 빠르기(m/s)입니다. 이 빠르기에서 팔다리가 가장 크게 흔들립니다.
 * @returns 장면에 넣을 뿌리와, 프레임마다 자세를 맞추는 `pose`입니다.
 */
export const createFigure = (app: AppBase, material: Material, runSpeed: number) => {
  const root = new Entity('walker', app);
  const body = new Entity('body', app);
  root.addChild(body);

  /** 마디 하나를 만들어 몸에 붙입니다. 원점이 도는 자리입니다. */
  const addPart = (
    name: string,
    [x, y, z]: readonly [number, number, number],
    draw: (add: ShapeBatch['add']) => void,
  ) => {
    const batch = createShapeBatch();
    draw(batch.add);
    const part = new Entity(name, app);
    part.addComponent('render', {
      castShadows: true,
      meshInstances: [new MeshInstance(batch.build(app.graphicsDevice), material)],
    });
    part.setLocalPosition(x, y, z);
    body.addChild(part);

    return part;
  };

  addPart('torso', [0, 0, 0], add => {
    add(pill(0.21, 0.56), { at: [0, 0.6, 0], color: SHIRT });
    add(ball(0.215), { at: [0, 0.4, 0], color: PANTS, scale: [1, 0.72, 1] });
  });
  const head = addPart('head', [0, HEAD, 0], add => {
    add(ball(0.33, 18), { at: [0, 0.29, 0], color: SKIN, scale: [1.04, 0.94, 1] });
    // 얼굴을 남기고 뒤와 위를 덮은 머리카락입니다.
    add(ball(0.35, 18), { at: [0, 0.36, -0.055], color: HAIR, scale: [1.05, 0.9, 1] });
    [-1, 1].forEach(side => {
      add(ball(0.034, 8), { at: [side * 0.12, 0.23, 0.315], color: INK, scale: [1, 1.35, 0.5] });
      add(ball(0.045, 8), {
        at: [side * 0.2, 0.15, 0.265],
        color: '#f2a89a',
        scale: [1, 0.6, 0.4],
      });
      add(ball(0.05, 8), { at: [side * 0.34, 0.24, 0.02], color: SKIN });
    });
  });
  const [leftArm, rightArm] = [-1, 1].map(side =>
    addPart(`arm${side}`, [side * SHOULDER.x, SHOULDER.y, 0], add => {
      add(pill(0.07, 0.34), { at: [side * 0.03, -0.12, 0], color: SHIRT });
      add(ball(0.075, 8), { at: [side * 0.04, -0.29, 0], color: SKIN });
    }),
  );
  const [leftLeg, rightLeg] = [-1, 1].map(side =>
    addPart(`leg${side}`, [side * 0.1, FIGURE.hip, 0], add => {
      add(pill(0.085, 0.36), { at: [0, -0.14, 0], color: PANTS });
      add(ball(0.1, 10), { at: [0, -0.31, 0.03], color: SHOES, scale: [0.95, 0.68, 1.35] });
    }),
  );

  let pace = 0;
  let air = 0;
  let breath = 0;

  /**
   * 걷는 사람의 상태에 자세를 맞춥니다.
   *
   * @param walker 걷는 사람입니다.
   * @param delta 지난 시간(초)입니다.
   * @param isCalm 움직임 줄이기 설정이면 눌림과 숨쉬기를 뺍니다.
   */
  const pose = (walker: Walker, delta: number, isCalm: boolean) => {
    // 멈출 때 팔다리가 툭 끊기지 않게, 빠르기와 뜬 정도를 이어 줍니다.
    pace += (speedOf(walker) / runSpeed - pace) * (1 - Math.exp(-PACE_RESPONSE * delta));
    air += ((walker.isGrounded ? 0 : 1) - air) * (1 - Math.exp(-AIR_RESPONSE * delta));
    breath += delta;

    const stride = Math.min(1, pace * 1.5) * (1 - air);
    const swing = Math.sin(walker.gait) * stride;
    leftLeg.setLocalEulerAngles(swing * SWING.leg - air * 34, 0, 0);
    rightLeg.setLocalEulerAngles(-swing * SWING.leg + air * 22, 0, 0);
    leftArm.setLocalEulerAngles(-swing * SWING.arm - air * 30, 0, -8 - air * 62);
    rightArm.setLocalEulerAngles(swing * SWING.arm - air * 30, 0, 8 + air * 62);
    head.setLocalEulerAngles(-pace * 7, 0, 0);

    const landing = isCalm
      ? 0
      : LAND_SQUASH * Math.exp(-walker.landed * 9) * Math.cos(walker.landed * 16);
    const breathing = isCalm ? 0 : Math.sin(breath * 2.4) * 0.012 * (1 - stride);
    const tall = 1 - landing + breathing;
    // 눌린 만큼 옆으로 퍼져 부피가 같아 보입니다.
    const wide = 1 / Math.sqrt(tall);
    body.setLocalScale(wide, tall, wide);
    body.setLocalPosition(0, Math.abs(Math.cos(walker.gait)) * 0.05 * stride, 0);
    body.setLocalEulerAngles(pace * 9, 0, 0);

    root.setPosition(walker.x, walker.y, walker.z);
    root.setEulerAngles(0, (walker.heading * 180) / Math.PI, 0);
  };

  return { pose, root };
};
