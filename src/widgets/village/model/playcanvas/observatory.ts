import { BoundingSphere, type GraphNode } from 'playcanvas';

/**
 * 돔은 수직축을 중심으로, 경통은 돔 안의 받침 축을 중심으로 천천히 왕복합니다.
 * 모델이 없으면 대체 건물을 정지 상태로 둡니다.
 *
 * @param root 외관을 배치한 마을 장면입니다.
 * @returns 시야 판정에 쓸 범위와 동작 제어 함수입니다. 돔이나 경통이 없으면 null입니다.
 */
export const createObservatory = (root: GraphNode) => {
  const dome = root.findByName('lab-dome');
  const telescope = dome?.findByName('lab-telescope');
  if (!dome || !telescope) return null;

  // village_workshops.v2.glb에서 돔 축보다 1.1m 위를 중심으로 반경 3m 안에 경통 끝까지 모든 회전 자세가 들어갑니다.
  const bounds = new BoundingSphere(dome.getPosition(), 3);
  bounds.center.y += 1.1;
  let visible = true;
  let elapsed = 0;

  /** 화면 밖에서도 돔의 그림자가 마을에 드리우므로 노드는 켜 둔 채 회전만 멈춥니다. */
  const setVisible = (inView: boolean) => {
    visible = inView;
  };

  /** 보이는 동안만 시간(초)을 쌓고, 동작 줄이기를 켜면 그림자도 한 번만 원래 자세로 되돌립니다. */
  const update = (deltaSeconds: number, isReducedMotion: boolean) => {
    if (!visible && !isReducedMotion) return;
    if (isReducedMotion && elapsed === 0) return;

    // 탭을 다시 열었을 때 긴 공백을 한 프레임에 따라잡지 않습니다.
    elapsed = isReducedMotion ? 0 : elapsed + Math.min(deltaSeconds, 0.1);
    const phase = (elapsed * Math.PI * 2) / 36;
    dome.setLocalEulerAngles(0, 12 * Math.sin(phase), 0);
    telescope.setLocalEulerAngles(-5 * Math.sin(phase * 1.5), 0, 0);
  };

  return { bounds, setVisible, update };
};
