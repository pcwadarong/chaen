'use client';

const FULL_MAX_EDGE = 2400;
const WALL_MAX_EDGE = 1024;
/** Vercel 함수는 요청 본문을 4.5MB까지만 받습니다. 두 크기의 합이 4MB를 넘지 않게 나눕니다. */
const FULL_MAX_BYTES = 3.2 * 1024 * 1024;
const WALL_MAX_BYTES = 0.7 * 1024 * 1024;
const QUALITIES = [0.92, 0.85, 0.75, 0.6, 0.45];

type OutputType = 'image/jpeg' | 'image/webp';

/**
 * 캔버스를 이미지로 바꿉니다. 브라우저가 형식을 지원하지 않으면 `null`입니다.
 */
const encodeCanvas = (canvas: HTMLCanvasElement, type: OutputType, quality: number) =>
  new Promise<Blob | null>(resolve => {
    canvas.toBlob(blob => resolve(blob?.type === type ? blob : null), type, quality);
  });

/**
 * 긴 변을 줄여 흰 바탕에 그립니다. JPEG로 저장될 때 투명 영역이 검게 변하는 것을 막습니다.
 */
const drawResized = (image: ImageBitmap, maxEdge: number) => {
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('이미지를 변환하지 못했습니다.');

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return canvas;
};

/**
 * 용량 제한에 들어갈 때까지 품질을 낮춰 저장합니다.
 */
const encodeWithin = async (canvas: HTMLCanvasElement, type: OutputType, maxBytes: number) => {
  for (const quality of QUALITIES) {
    const blob = await encodeCanvas(canvas, type, quality);
    if (blob && blob.size <= maxBytes) return blob;
  }

  return null;
};

/**
 * 원본을 감상용과 벽용 두 크기로 바꿉니다. 다시 그리면서 EXIF의 위치 정보도 사라집니다.
 */
export const prepareArtworkFiles = async (file: File) => {
  const image = await createImageBitmap(file);
  const fullCanvas = drawResized(image, FULL_MAX_EDGE);
  const wallCanvas = drawResized(image, WALL_MAX_EDGE);
  image.close();

  for (const type of ['image/webp', 'image/jpeg'] as const) {
    const full = await encodeWithin(fullCanvas, type, FULL_MAX_BYTES);
    const wall = await encodeWithin(wallCanvas, type, WALL_MAX_BYTES);

    if (full && wall) {
      return {
        full: new File([full], 'full', { type }),
        height: fullCanvas.height,
        wall: new File([wall], 'wall', { type }),
        width: fullCanvas.width,
      };
    }
  }

  throw new Error('이미지를 변환하지 못했습니다.');
};
