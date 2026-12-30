/* @vitest-environment node */

import { describe, expect, it } from 'vitest';

import { boardBirdPose } from '@/widgets/village/model/playcanvas/board-bird';

describe('방명록 지붕의 파랑새', () => {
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
