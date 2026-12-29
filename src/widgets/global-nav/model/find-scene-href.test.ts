import { findSceneHref } from '@/widgets/global-nav/model/find-scene-href';

describe('findSceneHref', () => {
  it.each([
    ['글로 연 홈이라면, 마을을', '/', 'reading=1', '/'],
    ['글로 연 로비라면, 3D 로비를', '/gallery', 'reading=1', '/gallery'],
    ['글로 연 전시실이라면, 같은 전시실을', '/gallery/photo', 'reading=1', '/gallery/photo'],
    ['프로젝트 목록이라면, 연구실을', '/project', '', '/project?lab=1'],
    ['이력서라면, 사무실을', '/resume', '', '/resume?office=1'],
    ['이미 마을이라면, null을', '/', '', null],
    ['이미 연구실이라면, null을', '/project', 'lab=1', null],
    ['기록이라면, 돌아올 곳을 적은 연구실을', '/articles', '', '/project?lab=1&from=articles'],
    ['방명록이라면, 돌아올 곳을 적은 게시판 앞을', '/guest', '', '/?at=board&from=guest'],
    ['짝이 없는 글이라면, null을', '/articles/note', '', null],
  ])('%s 찾아야 한다', (_, pathname, query, expected) => {
    expect(findSceneHref(pathname, new URLSearchParams(query))).toBe(expected);
  });
});
