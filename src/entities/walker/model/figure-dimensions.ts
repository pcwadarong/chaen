/** 기본 배율에서 발바닥부터 관절까지의 높이입니다. 머리 장식과 무관하게 몸통을 기준으로 가구를 맞춥니다. */
export const FIGURE = { hip: 0.38, shoulder: 0.72 } as const;

/** 마을 벤치의 널 윗면을 기준으로 한 좌판과, 앉은 자세에서 손이 닿는 상판 높이입니다. */
export const SEAT_HEIGHT = FIGURE.hip + 0.08;
export const DESK_HEIGHT = SEAT_HEIGHT + (FIGURE.shoulder - FIGURE.hip) + 0.08;
