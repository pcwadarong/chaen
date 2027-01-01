import { Color } from 'playcanvas';

import type { ClosetMaterial, ClosetPart } from '@/entities/character/lib/playcanvas/closet-model';
import { eyeColors, hairColors, type Look, skinColors } from '@/entities/character/model/closet';

/** 호박색 홍채의 밝기와 결을 새 색으로 옮깁니다. 어두운 동공과 흰 반사광은 원래대로 둡니다. */
export const tintIris = (
  pixels: Uint8ClampedArray,
  shade: Exclude<Look['eyeColor'], 'natural'>,
) => {
  const rgb = new Color().fromString(eyeColors[shade]).toArray();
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

const peach = new Color().fromString(skinColors.peach);

/** 원본 피부에 대한 채널별 비율로 볼의 홍조와 코 주변의 명암을 보존합니다. */
export const tintSkin = (pixels: Uint8ClampedArray, shade: Exclude<Look['skinColor'], 'peach'>) => {
  const color = new Color().fromString(skinColors[shade]);
  const r = color.r / peach.r,
    g = color.g / peach.g,
    b = color.b / peach.b;
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] *= r;
    pixels[i + 1] *= g;
    pixels[i + 2] *= b;
  }
};

// peach-honey 원본의 1024² 좌표입니다. 홍채, 흰자, 속눈썹과 함박웃음의 치아는 제외합니다.
const skinRegions = [
  [512, 0, 512, 512], // 얼굴, 눈꺼풀과 팔다리
  [128, 512, 256, 352], // 눈썹과 입술 선
  [0, 864, 128, 160], // 눈 아래 선과 쌍꺼풀. ‘오!’의 혀도 쌍꺼풀 색을 씁니다.
  [448, 864, 64, 160], // ‘오!’의 입 안
] as const;

/** 홍채와 피부는 한 아틀라스를 공유합니다. 바뀐 영역만 원본에서 다시 읽어 색이 누적되지 않게 합니다. */
const createFaceDye = (material: ClosetMaterial) => {
  const original = material.image!;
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
      for (const [left, top, sizeX, sizeY] of skinRegions) {
        const x = Math.round((width * left) / 1024),
          y = Math.round((height * top) / 1024);
        const w = Math.round((width * sizeX) / 1024),
          h = Math.round((height * sizeY) / 1024);
        context.drawImage(original, x, y, w, h, x, y, w, h);
        if (skinColor !== 'peach') {
          const region = context.getImageData(x, y, w, h);
          tintSkin(region.data, skinColor);
          context.putImageData(region, x, y);
        }
      }
      skin = skinColor;
    }
    material.dye = eye === 'natural' && skin === 'peach' ? undefined : context.canvas;
    material.dyeVersion = (material.dyeVersion ?? 0) + 1;
  };
};

/** 염색할 때 원본과 선택한 sRGB 색을 선형으로 바꿔 채널별 비율을 구합니다. */
const linear = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

const natural = new Color().fromString(hairColors.natural);

/** 머리와 눈의 원본 재질을 찾아 착장 변경 때 같은 텍스처를 다시 씁니다. */
export const createClosetColors = (parts: Pick<ClosetPart, 'node' | 'material'>[]) => {
  const hair = parts.find(p => p.node.name.startsWith('Hair_'))?.material;
  const eyes = parts.find(p => p.node.name.startsWith('Eyes_'))?.material;
  const dyeFace = eyes?.image ? createFaceDye(eyes) : undefined;
  if (!hair && !dyeFace) return;
  return ({ hairColor, eyeColor, skinColor }: Look) => {
    if (hair) {
      const color = new Color().fromString(hairColors[hairColor]);
      hair.color = [
        linear(color.r) / linear(natural.r),
        linear(color.g) / linear(natural.g),
        linear(color.b) / linear(natural.b),
      ];
    }
    dyeFace?.(eyeColor, skinColor);
  };
};
