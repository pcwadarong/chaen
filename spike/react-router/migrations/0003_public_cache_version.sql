-- 공개 화면 HTML 캐시의 세대 번호입니다. Worker는 캐시 이름에 이 번호를 넣고, 공개 화면이 바뀌는 쓰기는 번호를 1 올립니다.
-- Cloudflare 캐시는 데이터센터마다 따로 있어 한 곳에서 지워도 다른 곳에 남습니다. 번호가 바뀌면 모든 곳이 옛 캐시를 더는 찾지 않습니다.
-- KV에 두면 바뀐 값이 퍼지는 데 1분 가까이 걸려, 바로 읽히는 D1에 한 행으로 둡니다.
CREATE TABLE public_cache_version (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  version INTEGER NOT NULL
);
INSERT INTO public_cache_version (id, version) VALUES (1, 0);
