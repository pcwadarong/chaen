import type { RoomFrame } from '@/widgets/gallery-room/model/room-layout';

/** 멀리서 볼 때의 긴 변입니다. 모두 걸어도 휴대폰이 감당할 수 있는 크기입니다. */
export const WALL_EDGE = 512;
export const FOCUSED_EDGE = 1280;
export const CONCURRENT_LOADS = 8;
/** 큰 그림을 그려 GPU에 올리는 동안 화면이 멈칫해, 카메라가 거의 도착한 뒤에 합니다. */
export const SHARPEN_DELAY_MS = 700;
const MAT_COLOR = '#f4f1ec';
const MAT_EDGE_COLOR = '#d9d4cb';

/**
 * 이미지 파일을 받습니다.
 *
 * @param src 이미지 주소입니다.
 * @param signal 떠나면 받기를 멈추는 신호입니다.
 * @returns 받은 파일입니다.
 * @throws 응답이 실패면 오류를 냅니다.
 */
export const fetchImage = async (src: string, signal: AbortSignal) => {
  const response = await fetch(src, { signal });
  if (!response.ok) throw new Error(`작품을 받지 못했습니다: ${response.status}`);

  return response.blob();
};

/**
 * 액자 안의 종이에 작품을 올려 그립니다. 작품의 비율대로 만든 액자라면 자르지 않습니다.
 *
 * @param blob 받은 이미지 파일입니다.
 * @param frame 작품을 걸 액자입니다.
 * @param edge 그림의 긴 변(픽셀)입니다.
 * @returns 여백과 작품을 그린 캔버스입니다. 위쪽이 첫 줄입니다.
 */
export const drawArtwork = async (blob: Blob, { art, opening }: RoomFrame, edge: number) => {
  const image = await createImageBitmap(blob);
  const pixelsPerMeter = edge / Math.max(opening.height, opening.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(opening.width * pixelsPerMeter);
  canvas.height = Math.round(opening.height * pixelsPerMeter);

  const context = canvas.getContext('2d');
  const width = art.width * pixelsPerMeter;
  const height = art.height * pixelsPerMeter;
  const left = (canvas.width - width) / 2;
  const top = (canvas.height - height) / 2;
  const border = edge / 320;

  if (context) {
    context.imageSmoothingQuality = 'high';
    context.fillStyle = MAT_COLOR;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = MAT_EDGE_COLOR;
    context.fillRect(left - border, top - border, width + border * 2, height + border * 2);
    // 칸의 비율이 정해진 자리는 작품의 가운데를 칸의 비율로 잘라 채웁니다. 보통 자리는 비율이 같아 자르지 않습니다.
    const scale = Math.min(image.width / width, image.height / height);
    const cropWidth = width * scale;
    const cropHeight = height * scale;
    context.drawImage(
      image,
      (image.width - cropWidth) / 2,
      (image.height - cropHeight) / 2,
      cropWidth,
      cropHeight,
      left,
      top,
      width,
      height,
    );
  }
  image.close();

  return canvas;
};
