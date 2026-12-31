import { Color, type Group, Mesh, MeshStandardMaterial } from 'three';

import { eyeColors, hairColors, type Look } from '@/entities/character/model/closet';

/** 호박색 홍채의 밝기와 결을 새 색으로 옮깁니다. 어두운 동공과 흰 반사광은 원래대로 둡니다. */
export const tintIris = (
  pixels: Uint8ClampedArray,
  shade: Exclude<Look['eyeColor'], 'natural'>,
) => {
  const rgb = new Color(eyeColors[shade]).convertLinearToSRGB().toArray();
  for (let i = 0; i < pixels.length; i += 4) {
    const red = pixels[i];
    const blue = pixels[i + 2];
    const amount = Math.min(1, (red - blue - 12) / 28, (red - 38) / 32, (241 - blue) / 48);
    if (amount <= 0) continue;
    const light = (red + pixels[i + 1]) / 310;
    for (let j = 0; j < 3; j++) {
      const target = rgb[j] * 255 * light + Math.max(0, light - 1) * 110;
      pixels[i + j] += (target - pixels[i + j]) * amount;
    }
  }
};

/** 기본 얼굴 아틀라스 왼쪽 위의 홍채만 고칩니다. 같은 캔버스를 재사용하고 매번 원본에서 시작합니다. */
const createEyeDye = (material: MeshStandardMaterial) => {
  const map = material.map!;
  const original = map.image as ImageBitmap;
  let context: CanvasRenderingContext2D | null = null;
  let current: Look['eyeColor'] = 'natural';
  return (shade: Look['eyeColor']) => {
    if (current === shade) return;
    if (shade === 'natural') {
      map.image = original;
    } else {
      const { width, height } = original;
      if (!context) {
        // PlayCanvas의 Texture.setSource는 HTMLCanvasElement를 텍스처 원본으로 인식합니다.
        const surface = document.createElement('canvas');
        surface.width = width;
        surface.height = height;
        context = surface.getContext('2d', { willReadFrequently: true });
        if (!context) return;
        context.drawImage(original, 0, 0);
      }
      const x = Math.round(width * 0.13),
        y = Math.round(height * 0.11);
      const w = Math.round(width * 0.24),
        h = Math.round(height * 0.28);
      context.drawImage(original, x, y, w, h, x, y, w, h);
      const iris = context.getImageData(x, y, w, h);
      tintIris(iris.data, shade);
      context.putImageData(iris, x, y);
      map.image = context.canvas;
    }
    map.needsUpdate = true;
    current = shade;
  };
};

/** 머릿결 무늬와 정점의 명암은 유지하고 기존 갈색에 대한 비율만 재질에 적용합니다. */
export const createClosetColors = (scene: Group) => {
  let tint: Color | undefined;
  scene.traverse(node => {
    if (
      node instanceof Mesh &&
      node.name.startsWith('Hair_') &&
      node.material instanceof MeshStandardMaterial
    )
      tint = node.material.color;
  });
  const eyes = scene.getObjectByName('Eyes_A_Round');
  const dyeEyes =
    eyes instanceof Mesh && eyes.material instanceof MeshStandardMaterial && eyes.material.map
      ? createEyeDye(eyes.material)
      : undefined;
  if (!tint && !dyeEyes) return;
  const base = new Color(hairColors.natural);
  return ({ hairColor, eyeColor }: Look) => {
    if (tint) {
      tint.set(hairColors[hairColor]);
      tint.setRGB(tint.r / base.r, tint.g / base.g, tint.b / base.b);
    }
    dyeEyes?.(eyeColor);
  };
};
