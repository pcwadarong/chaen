// 두 앱을 같은 조건으로 비교하려고 만든 읽기 전용 가짜 Supabase입니다. 운영 DB에 접속하지 않습니다.
import http from 'node:http';

const PORT = Number(process.env.MOCK_PORT ?? 54998);
const LATENCY_MS = Number(process.env.LATENCY_MS ?? 20);
const LOCALES = ['ko', 'en', 'ja', 'fr'];
const ARTICLE_COUNT = 30;

const section = n => `## ${n}. 렌더링 비용을 나눠 보기

화면이 느리다고 느낄 때는 먼저 어디에서 시간이 쓰이는지 나눠 봅니다. **서버가 글을 만드는 시간**과 \`브라우저가 그리는 시간\`은 줄이는 방법이 서로 다릅니다.

- 서버 응답이 늦으면 캐시를 봅니다
- 첫 화면이 늦으면 글꼴과 스타일을 봅니다
- 누른 뒤가 늦으면 스크립트를 봅니다

\`\`\`tsx
type CardProps = { title: string; tags: readonly string[] };

export const Card = ({ title, tags }: CardProps) => {
  const visibleTags = useMemo(() => tags.filter(tag => tag.length > 0), [tags]);

  return (
    <article className={cardClass}>
      <h2>{title}</h2>
      <ul>{visibleTags.map(tag => <li key={tag}>#{tag}</li>)}</ul>
    </article>
  );
};
\`\`\`

> 측정 조건이 다르면 숫자를 비교할 수 없습니다.

| 구간 | 전 | 후 |
| --- | --- | --- |
| 서버 | 220ms | 40ms |
| 그리기 | 180ms | 120ms |

\`\`\`bash
pnpm build && pnpm start
\`\`\`
`;
const content = Array.from({ length: 6 }, (_, i) => section(i + 1)).join('\n');

// 본문 속 기능을 모두 쓰는 글입니다. 용량 비교에 쓰는 다른 글은 그대로 둡니다.
const FEATURE_ARTICLE = 5;
const image = n => `http://127.0.0.1:${PORT}/img/${n}.svg`;
const featureContent = `첫 문단에 ||숨긴 정답|| 이 있습니다.

![첫 번째 그림](${image(1)})

:::gallery
![갤러리 하나](${image(11)})
![갤러리 둘](${image(12)})
![갤러리 셋](${image(13)})
:::

![두 번째 </script> 그림](${image(2)})

\`\`\`mermaid
graph TD
  A[시작] --> B[끝]
\`\`\`

\`\`\`mermaid
graph LR
  C[왼쪽] --> D[오른쪽]
\`\`\`

[예시 링크](http://127.0.0.1:${PORT}/page "card")

[짧은 링크](http://127.0.0.1:${PORT}/page "preview")

:::toggle ## 접힌 제목
![토글 속 그림](${image(3)})
:::

<Attachment href="http://127.0.0.1:${PORT}/file.pdf" name="예시.pdf" size="2048" type="application/pdf" />

<Math>E = mc^2</Math>
`;

const articles = Array.from({ length: ARTICLE_COUNT }, (_, i) => {
  const at = new Date(Date.UTC(2026, 10, 30) - i * 86_400_000).toISOString();

  return {
    allow_comments: true,
    created_at: at,
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    publish_at: at,
    slug: `sample-article-${i + 1}`,
    thumbnail_url: '/thumbnail.png',
    updated_at: at,
    view_count: 10 + i,
    visibility: 'public',
  };
});
const translations = articles.flatMap((article, i) =>
  LOCALES.map(locale => ({
    article_id: article.id,
    // 10번부터는 본문을 서로 다르게 해서, 저장된 본문이 있을 때와 없을 때를 나눠 잴 수 있게 합니다.
    content:
      i + 1 === FEATURE_ARTICLE
        ? featureContent
        : i < 9
          ? content
          : `${content}\n\n${i + 1}번 글 (${locale})`,
    description: `렌더링 비용을 줄인 과정을 정리한 예시 글 ${i + 1}입니다.`,
    locale,
    title: `예시 글 ${i + 1}: 첫 화면을 빠르게 만들기 (${locale})`,
  })),
);
const tags = ['react', 'performance', 'css', 'three'].map((slug, i) => ({ id: `tag-${i}`, slug }));
const tables = {
  article_comments: [],
  article_tags: articles.flatMap((article, i) => [
    { article_id: article.id, tag_id: tags[i % 4].id },
    { article_id: article.id, tag_id: tags[(i + 1) % 4].id },
  ]),
  article_translations: translations,
  articles,
  tag_translations: tags.flatMap(tag =>
    LOCALES.map(locale => ({ label: tag.slug, locale, tag_id: tag.id })),
  ),
  tags,
};

const splitTop = text => {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += char;
  }

  return [...parts, current];
};
const read = (row, column) => column.split('.').reduce((value, key) => value?.[key], row);
const test = (value, op, expected) => {
  if (op === 'eq') return String(value) === expected;
  if (op === 'neq') return String(value) !== expected;
  if (op === 'lt') return value < expected;
  if (op === 'lte') return value <= expected;
  if (op === 'gt') return value > expected;
  if (op === 'is') return expected === 'null' ? value === null || value === undefined : false;
  if (op === 'in') {
    return splitTop(expected.slice(1, -1))
      .map(v => v.replace(/^"|"$/g, ''))
      .includes(String(value));
  }
  if (op === 'ilike')
    return String(value).toLowerCase().includes(expected.replaceAll('%', '').toLowerCase());
  throw new Error(`지원하지 않는 조건: ${op}`);
};
const matches = (row, column, condition) => {
  const [op, ...rest] = condition.split('.');

  return op === 'not'
    ? !matches(row, column, rest.join('.'))
    : test(read(row, column), op, rest.join('.'));
};
const evaluate = (row, expression) => {
  if (expression.startsWith('and(')) {
    return splitTop(expression.slice(4, -1)).every(part => evaluate(row, part));
  }
  const dot = expression.indexOf('.');

  return matches(row, expression.slice(0, dot), expression.slice(dot + 1));
};

const query = (table, params) => {
  let rows = tables[table];
  if (!rows) return null;
  rows = rows.map(row => ({
    ...row,
    articles: articles.find(article => article.id === row.article_id),
    tags: tags.find(tag => tag.id === row.tag_id),
  }));
  for (const [key, value] of params) {
    if (
      ['columns', 'limit', 'offset', 'order', 'select'].includes(key) ||
      /\.(order|limit)$/.test(key)
    )
      continue;
    rows =
      key === 'or'
        ? rows.filter(row => splitTop(value.slice(1, -1)).some(part => evaluate(row, part)))
        : rows.filter(row => matches(row, key, value));
  }
  const order = (params.get('order') ?? '')
    .split(',')
    .filter(Boolean)
    .map(part => part.split('.'));
  rows.sort((a, b) => {
    for (const [column, direction] of order) {
      if (a[column] === b[column]) continue;

      return (a[column] < b[column] ? -1 : 1) * (direction === 'desc' ? -1 : 1);
    }

    return 0;
  });
  const limit = params.get('limit');

  return limit ? rows.slice(0, Number(limit)) : rows;
};

http
  .createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const url = new URL(request.url, 'http://mock');
    if (process.env.LOG) {
      const started = performance.now();
      response.on('finish', () =>
        console.log(
          `${started.toFixed(0)} ~ ${performance.now().toFixed(0)} ${request.method} ${url.pathname} ${url.search.slice(0, 110)}`,
        ),
      );
    }
    const send = (status, body) => {
      response.writeHead(status, {
        'access-control-allow-headers': '*',
        'access-control-allow-methods': '*',
        'access-control-allow-origin': '*',
        'content-type': 'application/json',
      });
      response.end(JSON.stringify(body));
    };
    if (request.method === 'OPTIONS') return send(200, {});
    const imageNumber = url.pathname.match(/^\/img\/(\d+)\.svg$/)?.[1];
    if (imageNumber) {
      response.writeHead(200, { 'content-type': 'image/svg+xml' });
      return response.end(
        `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="800" height="450" fill="hsl(${imageNumber * 40} 60% 70%)"/><text x="400" y="240" font-size="90" text-anchor="middle">${imageNumber}</text></svg>`,
      );
    }
    if (url.pathname === '/page') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return response.end(
        '<html><head><title>예시</title><meta property="og:title" content="예시 페이지 제목"><meta property="og:description" content="예시 설명"><meta property="og:image" content="/img/7.svg"></head><body>예시</body></html>',
      );
    }
    if (url.pathname === '/page-euc-kr') {
      // '한글 제목'을 EUC-KR로 적은 값입니다.
      response.writeHead(200, { 'content-type': 'text/html' });
      return response.end(
        Buffer.concat([
          Buffer.from('<html><head><meta charset="euc-kr"><title>'),
          Buffer.from('c7d1b1db20c1a6b8f1', 'hex'),
          Buffer.from('</title></head></html>'),
        ]),
      );
    }
    if (url.pathname.startsWith('/auth/'))
      return send(401, { code: 401, msg: 'Auth session missing!' });
    await new Promise(resolve => setTimeout(resolve, LATENCY_MS));

    const table = url.pathname.match(/^\/rest\/v1\/(\w+)$/)?.[1];
    if (request.method === 'GET' && table) {
      const rows = query(table, url.searchParams);

      return send(200, rows ?? []);
    }
    if (url.pathname === '/rest/v1/rpc/get_article_translation_with_fallback') {
      const { fallback_locales: chain, target_article_id: id } = JSON.parse(Buffer.concat(chunks));
      const row = chain
        .map(locale => translations.find(item => item.article_id === id && item.locale === locale))
        .find(Boolean);

      return send(200, row ? [{ ...articles.find(article => article.id === id), ...row }] : []);
    }
    // 운영 함수의 순위 계산은 레포에 없습니다. 제목 일치를 앞에 두는 것으로 화면과 다음 페이지 넘기기만 확인합니다.
    if (url.pathname === '/rest/v1/rpc/search_article_translations') {
      const input = JSON.parse(Buffer.concat(chunks));
      const word = input.search_query.toLowerCase();
      const rows = articles
        .map(article => {
          const translation = input.fallback_locales
            .map(locale =>
              translations.find(item => item.article_id === article.id && item.locale === locale),
            )
            .find(Boolean);
          const inTitle = translation.title.toLowerCase().includes(word);

          return inTitle || translation.description.toLowerCase().includes(word)
            ? { ...article, ...translation, content: undefined, search_rank: inTitle ? 2 : 1 }
            : null;
        })
        .filter(Boolean)
        .sort((a, b) => b.search_rank - a.search_rank || (a.publish_at < b.publish_at ? 1 : -1));
      const start = input.cursor_id ? rows.findIndex(row => row.id === input.cursor_id) + 1 : 0;

      return send(
        200,
        rows
          .slice(start, start + input.page_limit + 1)
          .map(row => ({ ...row, total_count: rows.length })),
      );
    }

    return send(
      request.method === 'GET' ? 200 : 403,
      request.method === 'GET' ? [] : { message: 'read only mock' },
    );
  })
  .listen(PORT, '127.0.0.1', () => console.log(`mock on ${PORT}`));
