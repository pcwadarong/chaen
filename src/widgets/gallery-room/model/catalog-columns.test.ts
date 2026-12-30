import { layoutCatalogColumns } from '@/widgets/gallery-room/model/catalog-columns';

describe('layoutCatalogColumns', () => {
  it('높이가 같은 작품이면, 왼쪽부터 순서대로 놓아야 한다', () => {
    const { tiles } = layoutCatalogColumns([1, 1, 1, 1], 3);

    expect(tiles.map(({ column }) => column)).toEqual([0, 1, 2, 0]);
    expect(tiles[3]).toEqual({ column: 0, gaps: 1, height: 1 });
  });

  it('세로로 긴 작품이 있으면, 다음 작품은 가장 짧은 줄에 놓아야 한다', () => {
    const { bottoms, tiles } = layoutCatalogColumns([0.5, 2, 1], 2);

    expect(tiles.map(({ column }) => column)).toEqual([0, 1, 1]);
    expect(bottoms).toEqual([
      { gaps: 0, height: 2 },
      { gaps: 1, height: 1.5 },
    ]);
  });

  it.each([
    ['세로로 아주 긴 작품 옆에 가로 작품이 몰리면', [0.25, ...Array<number>(8).fill(2)]],
    [
      '가로 작품이 많은 묶음이 되풀이되면',
      Array.from({ length: 10 }, () => [0.5, 2, 2, 2, 2]).flat(),
    ],
  ])('%s, 틈까지 더해 모든 작품이 줄의 끝 안에 들어와야 한다', (_, aspects) => {
    const [width, gap] = [160, 8];
    const { bottoms, tiles } = layoutCatalogColumns(aspects, 2);
    const listHeight = Math.max(...bottoms.map(({ gaps, height }) => height * width + gaps * gap));
    const lastBottom = Math.max(
      ...tiles.map(({ gaps, height }, index) => (height + 1 / aspects[index]) * width + gaps * gap),
    );

    expect(listHeight).toBeCloseTo(lastBottom);
  });

  it('작품이 없으면, 높이가 0이어야 한다', () => {
    expect(layoutCatalogColumns([], 2)).toEqual({
      bottoms: [
        { gaps: 0, height: 0 },
        { gaps: 0, height: 0 },
      ],
      tiles: [],
    });
  });
});
