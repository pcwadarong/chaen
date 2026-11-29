'use client';

import { useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { SRGBColorSpace, type Texture, TextureLoader } from 'three';

/**
 * 가까운 작품의 텍스처만 올리고, 멀어지면 GPU 메모리에서 내립니다.
 */
export const useWallTexture = (src: string | undefined, isNearby: boolean): Texture | null => {
  const invalidate = useThree(state => state.invalidate);
  const [texture, setTexture] = useState<Texture | null>(null);

  useEffect(() => {
    if (!src || !isNearby) return;

    let isActive = true;
    const loadingTexture = new TextureLoader().load(src, loadedTexture => {
      if (!isActive) return loadedTexture.dispose();

      loadedTexture.colorSpace = SRGBColorSpace;
      loadedTexture.anisotropy = 4;
      setTexture(loadedTexture);
      invalidate();
    });

    return () => {
      isActive = false;
      loadingTexture.dispose();
      setTexture(null);
    };
  }, [invalidate, isNearby, src]);

  return texture;
};
