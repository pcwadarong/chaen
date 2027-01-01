'use client';

import { useEffect, useState } from 'react';

/**
 * 현재 브라우저가 WebGL2 컨텍스트를 만들 수 있는지 판별합니다. three와 PlayCanvas 모두 WebGL1로는 그리지 못합니다.
 * 3D 씬을 마운트하기 전에 지원 여부를 먼저 확인해 unsupported 브라우저에서는
 * Canvas 대신 대체 안내 UI를 안정적으로 노출하는 용도입니다.
 *
 * @returns 아직 판별 전이면 `null`, WebGL 사용 가능이면 `true`, 불가능하면 `false`
 */
export const useSceneWebglAvailability = () => {
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    // 첫 화면에서 모듈을 미리 받으며 검사했다면 임시 컨텍스트를 또 만들지 않습니다.
    const initial = window as Window & { __chaenWebgl2?: boolean };
    if (initial.__chaenWebgl2 !== undefined) {
      setIsAvailable(initial.__chaenWebgl2);
      delete initial.__chaenWebgl2;
      return;
    }
    const canvas = document.createElement('canvas');

    try {
      setIsAvailable(Boolean(canvas.getContext('webgl2')));
    } catch {
      setIsAvailable(false);
    }
  }, []);

  return isAvailable;
};
