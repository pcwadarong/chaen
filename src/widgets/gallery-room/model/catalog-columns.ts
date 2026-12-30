/** 세로 줄 하나에서의 자리입니다. 높이는 줄 폭을 1로 본 값이고, `gaps`는 위에 있는 틈의 수입니다. */
type ColumnPosition = { gaps: number; height: number };

/** 작품 하나의 자리입니다. */
export type CatalogTile = ColumnPosition & { column: number };

/**
 * 비율이 다른 작품을 자르지 않고 여러 줄로 쌓습니다. 순서대로, 그때 가장 짧은 줄에 놓습니다.
 * 폭을 몰라도 계산할 수 있어 서버에서 그린 자리가 브라우저에서 바뀌지 않습니다.
 *
 * @param aspects 작품마다의 가로 ÷ 세로입니다.
 * @param columnCount 줄 수입니다.
 * @returns 작품마다의 자리와, 가장 긴 줄의 높이입니다.
 */
export const layoutCatalogColumns = (
  aspects: readonly number[],
  columnCount: number,
): { bottom: ColumnPosition; tiles: CatalogTile[] } => {
  const columns = Array.from({ length: columnCount }, () => ({ gaps: 0, height: 0 }));
  const tiles = aspects.map(aspect => {
    // 높이 차이가 거의 없으면 왼쪽부터 채워, 눈으로 읽는 순서와 맞춥니다.
    const shortest = Math.min(...columns.map(({ height }) => height));
    const column = columns.findIndex(({ height }) => height - shortest < 0.05);
    const tile = { ...columns[column], column };
    columns[column] = { gaps: tile.gaps + 1, height: tile.height + 1 / aspect };

    return tile;
  });
  const tallest = columns.reduce((left, right) => (right.height > left.height ? right : left));

  return { bottom: { gaps: Math.max(0, tallest.gaps - 1), height: tallest.height }, tiles };
};
