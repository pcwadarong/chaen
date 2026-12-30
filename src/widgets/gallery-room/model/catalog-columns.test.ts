import { layoutCatalogColumns } from '@/widgets/gallery-room/model/catalog-columns';

describe('layoutCatalogColumns', () => {
  it('높이가 같은 작품이면, 왼쪽부터 순서대로 놓아야 한다', () => {
    const { tiles } = layoutCatalogColumns([1, 1, 1, 1], 3);

    expect(tiles.map(({ column }) => column)).toEqual([0, 1, 2, 0]);
    expect(tiles[3]).toEqual({ column: 0, gaps: 1, height: 1 });
  });

  it('세로로 긴 작품이 있으면, 다음 작품은 가장 짧은 줄에 놓아야 한다', () => {
    const { bottom, tiles } = layoutCatalogColumns([0.5, 2, 1], 2);

    expect(tiles.map(({ column }) => column)).toEqual([0, 1, 1]);
    expect(bottom).toEqual({ gaps: 0, height: 2 });
  });

  it('작품이 없으면, 높이가 0이어야 한다', () => {
    expect(layoutCatalogColumns([], 4)).toEqual({ bottom: { gaps: 0, height: 0 }, tiles: [] });
  });
});
