// 완성된 HTML 캐시에 없는 글의 첫 바이트를 잽니다. 주소에 값을 붙이면 HTML 캐시는 비껴가고 저장된 본문만 씁니다.
// Node의 기본 이름은 검색 봇으로 분류되어, 앱이 본문 아래 목록까지 다 만든 뒤에 응답합니다. 방문자와 같은 이름을 씁니다.
const headers = {
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
};
const median = list => list.sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)].toFixed(0);
const time = async url => {
  const started = performance.now();
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const first = performance.now() - started;
  await response.text();

  return [first, performance.now() - started];
};
const stamp = Date.now();
for (const [label, port, suffix] of [
  ['RR 본문 저장 전', 4310, n => `?fresh=${stamp}-${n}`],
  ['RR 본문 저장 후', 4310, n => `?stored=${stamp}-${n}`],
  ['Next 첫 방문', 4311, () => ''],
]) {
  const rows = [];
  for (let n = 10; n < 25; n += 1)
    rows.push(
      await time(
        `http://127.0.0.1:${port}/${process.env.LOCALE ?? 'en'}/articles/sample-article-${n}${suffix(n)}`,
      ),
    );
  console.log(
    `${label} n=${rows.length} 첫 바이트 ${median(rows.map(row => row[0]))}ms, 끝 ${median(rows.map(row => row[1]))}ms`,
  );
}
