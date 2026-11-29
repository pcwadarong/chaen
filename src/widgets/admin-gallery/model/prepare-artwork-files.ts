'use client';

const FULL_MAX_EDGE = 2400;
const WALL_MAX_EDGE = 1024;
/** 같은 용량에서 WebP 인코딩은 JPEG보다 10배 넘게 느려, 여러 장을 올릴 때 화면이 멈춥니다. */
const JPEG_QUALITY = 0.92;

/**
 * 긴 변을 줄여 JPEG로 저장합니다.
 * 다시 그리면서 EXIF의 위치 정보가 사라지고, 투명한 부분은 흰 바탕이 됩니다.
 */
const encodeResized = async (image: ImageBitmap, maxEdge: number) => {
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  try {
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('이미지를 변환하지 못했습니다.');

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob | null>(resolve => {
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY);
    });
    if (!blob) throw new Error('이미지를 변환하지 못했습니다.');

    return { blob, height, width };
  } finally {
    // Safari는 캔버스 크기를 줄여야 메모리를 돌려줍니다.
    canvas.width = 0;
    canvas.height = 0;
  }
};

/**
 * 원본을 감상용과 벽용 두 크기로 바꿉니다.
 */
export const prepareArtworkFiles = async (file: File) => {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });

  try {
    const full = await encodeResized(image, FULL_MAX_EDGE);
    const wall = await encodeResized(image, WALL_MAX_EDGE);

    return { full: full.blob, height: full.height, wall: wall.blob, width: full.width };
  } finally {
    image.close();
  }
};
