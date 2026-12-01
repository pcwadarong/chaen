/** 화면에 보이는 액자의 위치와 크기입니다. 2D 감상 화면이 여기서부터 커집니다. */
export type FrameRect = { height: number; left: number; top: number; width: number };

export type MeasureFrame = (index: number) => FrameRect | null;
