import type { GraphNode } from 'playcanvas';

/**
 * 돔은 수직축을 중심으로, 경통은 돔 안의 받침 축을 중심으로 천천히 왕복합니다.
 * 모델이 없으면 대체 건물을 정지 상태로 둡니다.
 *
 * @param root 외관을 배치한 마을 장면입니다.
 * @returns 기존 렌더 루프에서 경과 시간(초)과 동작 줄이기 설정을 받습니다.
 */
export const createObservatory = (root: GraphNode) => {
  const dome = root.findByName('lab-dome');
  const telescope = dome?.findByName('lab-telescope');
  let elapsed = 0;

  return (deltaSeconds: number, isReducedMotion: boolean) => {
    if (!dome || !telescope) return;
    if (isReducedMotion && elapsed === 0) return;

    // 탭을 다시 열었을 때 긴 공백을 한 프레임에 따라잡지 않습니다.
    elapsed = isReducedMotion ? 0 : elapsed + Math.min(deltaSeconds, 0.1);
    const phase = (elapsed * Math.PI * 2) / 36;
    dome.setLocalEulerAngles(0, 12 * Math.sin(phase), 0);
    telescope.setLocalEulerAngles(-5 * Math.sin(phase * 1.5), 0, 0);
  };
};
