/** 캔버스에 텍스처를 그리는 함수입니다. 이미지 파일을 받지 않아 방이 바로 나타납니다. */
export type DrawTexture = (
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
) => void;
