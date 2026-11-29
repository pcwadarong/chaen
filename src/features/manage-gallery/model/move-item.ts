/**
 * 배열의 한 항목을 다른 항목의 자리로 옮깁니다. 범위를 벗어나거나 같은 자리면 그대로 돌려줍니다.
 */
export const moveItem = <T>(items: readonly T[], from: number, to: number): readonly T[] => {
  if (from === to || !(from in items) || !(to in items)) return items;

  const moved = [...items];
  moved.splice(to, 0, ...moved.splice(from, 1));

  return moved;
};
