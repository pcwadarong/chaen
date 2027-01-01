/* @vitest-environment node */

import {
  AppBase,
  AppOptions,
  CameraComponentSystem,
  Entity,
  LAYERID_WORLD,
  NullGraphicsDevice,
  RenderComponentSystem,
  StandardMaterial,
} from 'playcanvas';
import { describe, expect, it, vi } from 'vitest';

import { boardBirdPose, createBoardBird } from '@/widgets/village/model/playcanvas/board-bird';
import { createVillageView } from '@/widgets/village/model/playcanvas/village-view';
import { BOARD_PERCH } from '@/widgets/village/model/village-map';

describe('방명록 지붕의 파랑새', () => {
  it('화면 밖에서는 새와 그림자, 음량 분석이 멈추고 다시 보이는 첫 프레임에 현재 울음을 따라야 한다', () => {
    const canvas = { width: 640, height: 480 } as HTMLCanvasElement;
    const app = new AppBase(canvas);
    const options = new AppOptions();
    options.graphicsDevice = new NullGraphicsDevice(canvas);
    options.componentSystems = [CameraComponentSystem, RenderComponentSystem];
    app.init(options);
    const paint = new StandardMaterial();
    try {
      const view = new Entity('camera', app);
      app.root.addChild(view);
      view.addComponent('camera');
      const camera = view.camera!.camera;
      const bird = createBoardBird(app, paint);
      const updateView = createVillageView(bird);
      const world = app.scene.layers.getLayerById(LAYERID_WORLD)!;
      const body = app.root.findByName('board-bird')!;
      const feet = app.root.findByName('bird-feet')!;
      const beak = body.findByName('bird-beak')!;
      const { x, y, z } = body.getPosition();
      const level = vi.fn(() => 0);
      view.setPosition(x, y, z + 5);
      // 설정을 연 채 화면을 돌리면 동작을 재생하기 전에 새가 처음 보일 수 있습니다.
      view.setEulerAngles(0, 180, 0);
      updateView(camera);
      bird.update(0.01, false, false, level);
      view.setEulerAngles(0, 0, 0);
      updateView(camera);
      expect(body.enabled).toBe(true);
      expect(body.getLocalScale().x).toBeCloseTo(BOARD_PERCH.scale);
      expect(body.getLocalEulerAngles().y).toBeCloseTo(boardBirdPose(0, 0, false).yaw);
      expect(level).not.toHaveBeenCalled();

      bird.update(0.01, false, false, level);
      expect(level).toHaveBeenCalledOnce();
      const rest = body.getLocalRotation().clone();

      view.setEulerAngles(0, 180, 0);
      updateView(camera);
      level.mockReturnValue(1);
      for (let i = 0; i < 120; i++) bird.update(1 / 60, false, false, level);
      expect(body.enabled).toBe(false);
      expect(feet.enabled).toBe(body.enabled);
      expect(beak.enabled).toBe(false);
      expect(world.shadowCasters.some(mesh => mesh.node === body)).toBe(false);
      expect(body.getLocalRotation()).toEqual(rest);
      expect(level).toHaveBeenCalledOnce();

      view.setEulerAngles(0, 0, 0);
      updateView(camera);
      bird.update(0.01, false, false, level);
      expect(feet.enabled).toBe(body.enabled);
      expect(beak.enabled).toBe(true);
      expect(world.shadowCasters.some(mesh => mesh.node === body)).toBe(true);
      expect(beak.getLocalEulerAngles().x).toBeCloseTo(boardBirdPose(0.02, 1, false).beak);
      expect(body.getLocalEulerAngles().y).toBeCloseTo(boardBirdPose(0.02, 1, false).yaw);
      expect(level).toHaveBeenCalledTimes(2);
    } finally {
      app.destroy();
      paint.destroy();
    }
  });

  it('새소리가 들릴 때만 부리를 벌리고 고개를 들어야 한다', () => {
    const silent = boardBirdPose(1, 0, false);
    const song = boardBirdPose(1, 1, false);
    expect(silent.beak).toBe(0);
    expect(song.beak).toBeGreaterThan(boardBirdPose(1, 0.3, false).beak);
    expect(song.pitch).toBeLessThan(silent.pitch);
  });

  it('음소거 중에도 낮에는 여럿으로 끊어 지저귀고 가끔 눈을 깜빡여야 한다', () => {
    const poses = Array.from({ length: 600 }, (_, i) => boardBirdPose(i / 60, null, false));
    const notes = poses.filter((pose, i) => pose.beak > 0 && poses[i - 1]?.beak === 0);
    expect(notes.length).toBeGreaterThanOrEqual(3);
    expect(poses.some(pose => pose.eyes < 0.2)).toBe(true);
    expect(poses.filter(pose => pose.eyes === 1).length).toBeGreaterThan(500);
  });

  it('저녁에는 지저귀지 않고 동작 줄이기를 켜면 소리에 관계없이 기본 자세여야 한다', () => {
    for (const level of [null, 0, 1]) {
      expect(boardBirdPose(1, level, true).beak).toBe(0);
      expect(boardBirdPose(1, level, false, true)).toEqual(boardBirdPose(0, 0, false));
    }
  });
});
