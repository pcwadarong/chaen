'use client';

import { useCallback, useMemo } from 'react';
import type { Object3D } from 'three';

type InteractionTarget = 'camera' | 'laptop' | null;

type InteractionAction = Readonly<{
  onClick: () => void;
}>;

type UseInteractionActionsOptions = Readonly<{
  onBrowseProjects?: () => void;
  onOpenImageViewer?: () => void;
}>;

/**
 * mesh 이름별 click 액션을 현재 홈 씬 요구사항에 맞춰 조합합니다.
 * laptop은 프로젝트 뷰, camera는 이미지 뷰어로 연결합니다.
 */
export const useInteractionActions = ({
  onBrowseProjects,
  onOpenImageViewer,
}: UseInteractionActionsOptions): {
  handleMeshClick: (mesh: Object3D) => void;
} => {
  const interactionActions = useMemo<Record<Exclude<InteractionTarget, null>, InteractionAction>>(
    () => ({
      camera: {
        onClick: () => {
          onOpenImageViewer?.();
        },
      },
      laptop: {
        onClick: () => {
          onBrowseProjects?.();
        },
      },
    }),
    [onBrowseProjects, onOpenImageViewer],
  );

  /**
   * raycast로 확정된 mesh 이름을 interaction target으로 정규화한 뒤 click action을 실행합니다.
   */
  const handleMeshClick = useCallback(
    (mesh: Object3D) => {
      const target = resolveInteractionTarget(mesh);

      if (!target) return;

      interactionActions[target].onClick();
    },
    [interactionActions],
  );

  return {
    handleMeshClick,
  };
};

/**
 * 실제 mesh 이름을 interaction 액션에서 쓰는 도메인 target으로 정규화합니다.
 */
const resolveInteractionTarget = (mesh: Object3D | null): InteractionTarget => {
  if (!mesh) return null;
  if (mesh.name === 'laptop' || mesh.name === 'laptop_cover') return 'laptop';
  if (mesh.name === 'camera' || mesh.name.startsWith('camera_')) return 'camera';

  return null;
};
