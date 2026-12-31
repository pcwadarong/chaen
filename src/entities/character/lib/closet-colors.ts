import { Color, type Group, Mesh, MeshStandardMaterial } from 'three';

import { eyeColors, hairColors, type Look, skinColors } from '@/entities/character/model/closet';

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

const peach = new Color(skinColors.peach).convertLinearToSRGB();

/** 원본 피부에 대한 채널별 비율로 볼의 홍조와 코 주변의 명암을 보존합니다. */
export const tintSkin = (pixels: Uint8ClampedArray, shade: Exclude<Look['skinColor'], 'peach'>) => {
  const color = new Color(skinColors[shade]).convertLinearToSRGB();
  const r = color.r / peach.r,
    g = color.g / peach.g,
    b = color.b / peach.b;
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] *= r;
    pixels[i + 1] *= g;
    pixels[i + 2] *= b;
  }
};

/** 홍채와 피부는 한 아틀라스를 공유합니다. 바뀐 영역만 원본에서 다시 읽어 색이 누적되지 않게 합니다. */
const createFaceDye = (material: MeshStandardMaterial) => {
  const map = material.map!;
  const original = map.image as ImageBitmap;
  let context: CanvasRenderingContext2D | null = null;
  let eye: Look['eyeColor'] = 'natural';
  let skin: Look['skinColor'] = 'peach';
  return (eyeColor: Look['eyeColor'], skinColor: Look['skinColor']) => {
    if (eye === eyeColor && skin === skinColor) return;
    const { width, height } = original;
    if (!context) {
      const surface = document.createElement('canvas');
      surface.width = width;
      surface.height = height;
      context = surface.getContext('2d', { willReadFrequently: true });
      if (!context) return;
      context.drawImage(original, 0, 0);
    }
    if (eye !== eyeColor) {
      const x = Math.round(width * 0.13),
        y = Math.round(height * 0.11);
      const w = Math.round(width * 0.24),
        h = Math.round(height * 0.28);
      context.drawImage(original, x, y, w, h, x, y, w, h);
      if (eyeColor !== 'natural') {
        const iris = context.getImageData(x, y, w, h);
        tintIris(iris.data, eyeColor);
        context.putImageData(iris, x, y);
      }
      eye = eyeColor;
    }
    if (skin !== skinColor) {
      // 오른쪽 위 사분면에 얼굴과 눈꺼풀, 모든 의상에서 드러나는 피부가 함께 들어 있습니다.
      const w = width / 2,
        h = height / 2;
      context.drawImage(original, w, 0, w, h, w, 0, w, h);
      if (skinColor !== 'peach') {
        const region = context.getImageData(w, 0, w, h);
        tintSkin(region.data, skinColor);
        context.putImageData(region, w, 0);
      }
      skin = skinColor;
    }
    map.image = eye === 'natural' && skin === 'peach' ? original : context.canvas;
    map.needsUpdate = true;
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
  const dyeFace =
    eyes instanceof Mesh && eyes.material instanceof MeshStandardMaterial && eyes.material.map
      ? createFaceDye(eyes.material)
      : undefined;
  if (!tint && !dyeFace) return;
  const base = new Color(hairColors.natural);
  return ({ hairColor, eyeColor, skinColor }: Look) => {
    if (tint) {
      tint.set(hairColors[hairColor]);
      tint.setRGB(tint.r / base.r, tint.g / base.g, tint.b / base.b);
    }
    dyeFace?.(eyeColor, skinColor);
  };
};
