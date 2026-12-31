import type { GraphicsDevice } from 'playcanvas';

import { createLitSurface } from '@/widgets/gallery-room/model/playcanvas/lit-surface';

/**
 * 로비와 전시실에서 걷는 캐릭터는 방의 빛을 받되 문간의 어둠에는 가리지 않습니다.
 * 반사와 그림자는 한 번만 찍어 두므로 움직이는 캐릭터를 빼고 발밑 그늘만 따로 그립니다.
 */
export const createGalleryAvatarOptions = (
  device: GraphicsDevice,
  layer: number,
  parts: readonly 'PRESENCE'[],
) => {
  /** 옷을 바꿔 새로 생긴 파츠에도 같은 실내 조명과 작품 감상 효과를 적용합니다. */
  const material = () => createLitSurface(device, parts);
  const fallbackMaterial = material();
  // 기본 캐릭터의 점은 화면에 보이는 색으로 칠해 두었습니다.
  fallbackMaterial.diffuseVertexColor = true;
  fallbackMaterial.vertexColorGamma = true;
  fallbackMaterial.update();

  return {
    castShadows: false,
    fallbackMaterial,
    layer,
    material,
  };
};
