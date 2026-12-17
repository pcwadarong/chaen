// 두 앱을 같은 조건으로 비교하려고 만든 가짜 Supabase입니다. 운영 DB에 접속하지 않습니다.
// 쓰기는 방명록과 PDF 다운로드 기록만 메모리에 받습니다. 다시 켜면 처음 상태로 돌아갑니다.
import { randomUUID, scryptSync } from 'node:crypto';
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
// 2번은 본문 기능을 모두 쓰고, 3번은 본문이 비었고, 14번은 한국어 번역만 있습니다.
const projects = Array.from({ length: 14 }, (_, i) => ({
  created_at: articles[i].created_at,
  display_order: i + 1,
  github_url: i % 2 ? null : 'https://example.com/repo',
  id: `00000000-0000-4000-9000-${String(i + 1).padStart(12, '0')}`,
  period_end: i ? '2026-03-01' : null,
  period_start: '2025-09-01',
  publish_at: articles[i].publish_at,
  slug: `sample-project-${i + 1}`,
  thumbnail_url: '/thumbnail.png',
  updated_at: articles[i].updated_at,
  visibility: 'public',
  website_url: 'https://example.com',
}));
const projectTranslations = projects.flatMap((project, i) =>
  (i === 13 ? ['ko'] : LOCALES).map(locale => ({
    content: i === 1 ? featureContent : i === 2 ? null : content,
    description: `예시 프로젝트 ${i + 1}의 설명입니다.`,
    locale,
    project_id: project.id,
    title: `예시 프로젝트 ${i + 1} (${locale})`,
  })),
);
const techStacks = ['frontend', 'backend', 'infra', 'collaboration'].map(category => ({
  category,
  id: `stack-${category}`,
  name: `${category} 도구`,
  slug: category,
}));

const salt = '00112233445566778899aabbccddeeff';
const passwordHash = `${salt}:${scryptSync('1234', salt, 64, { N: 2 ** 14, maxmem: 64 * 1024 * 1024, p: 1, r: 8 }).toString('hex')}`;
const guest = (n, values = {}) => {
  const at = new Date(Date.UTC(2026, 10, 30, 15, 30) - n * 3_600_000).toISOString();

  return {
    author_blog_url: n === 1 ? 'https://example.com/blog' : null,
    author_name: `방문자 ${n}`,
    content: `예시 방명록 ${n}번째 글입니다.`,
    created_at: at,
    deleted_at: null,
    id: `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`,
    is_admin_author: false,
    is_secret: false,
    parent_id: null,
    password_hash: passwordHash,
    updated_at: at,
    ...values,
  };
};
// 2번은 비밀글, 4번은 답글 없는 삭제 글(안 보임), 5번은 답글 있는 삭제 글(자리만 보임)입니다.
const guestbook = Array.from({ length: 15 }, (_, i) =>
  guest(i + 1, {
    ...(i === 1 && { content: '비밀글 본문입니다.', is_secret: true }),
    ...((i === 3 || i === 4) && { deleted_at: '2026-12-01T00:00:00.000Z' }),
  }),
);
for (const [n, parent] of [
  [101, 3],
  [102, 5],
]) {
  guestbook.push(
    guest(n, {
      author_name: 'admin',
      content: `${parent}번 글에 남긴 답글입니다.`,
      is_admin_author: true,
      parent_id: guestbook[parent - 1].id,
      password_hash: null,
    }),
  );
}

const tables = {
  article_comments: [],
  article_tags: articles.flatMap((article, i) => [
    { article_id: article.id, tag_id: tags[i % 4].id },
    { article_id: article.id, tag_id: tags[(i + 1) % 4].id },
  ]),
  article_translations: translations,
  articles,
  guestbook_entries: guestbook,
  pdf_download_logs: [],
  project_tech_stacks: projects.flatMap((project, i) =>
    techStacks.slice(0, i % 5).map(stack => ({ project_id: project.id, tech_stack_id: stack.id })),
  ),
  project_translations: projectTranslations,
  projects,
  resume_contents: LOCALES.filter(locale => locale !== 'fr').map(locale => ({
    body: `${section(1)}\n\n![이력서 그림](${image(21)})`,
    description: `이력서 설명 (${locale})`,
    locale,
    title: `이력서 제목 (${locale})`,
    updated_at: '2026-12-01T00:00:00.000Z',
  })),
  tag_translations: tags.flatMap(tag =>
    LOCALES.map(locale => ({ label: tag.slug, locale, tag_id: tag.id })),
  ),
  tags,
  tech_stacks: techStacks,
};
const initialGuestbook = structuredClone(guestbook);
const writable = ['guestbook_entries', 'pdf_download_logs'];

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
  const offset = Number(params.get('offset') ?? 0);
  const limit = Number(params.get('limit') ?? rows.length);

  return rows.slice(offset, offset + limit);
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
    const sendRows = rows => {
      // `.single()`은 배열이 아니라 한 줄을 기대합니다.
      if (!request.headers.accept?.includes('vnd.pgrst.object')) return send(200, rows);

      return rows.length === 1
        ? send(200, rows[0])
        : send(406, { code: 'PGRST116', message: 'not a single row' });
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
    // 비교할 앱을 바꾸기 전에 방명록을 처음 상태로 돌립니다.
    if (url.pathname === '/reset') {
      tables.guestbook_entries = structuredClone(initialGuestbook);
      tables.pdf_download_logs = [];

      return send(200, {});
    }
    if (url.pathname.startsWith('/auth/'))
      return send(401, { code: 401, msg: 'Auth session missing!' });
    await new Promise(resolve => setTimeout(resolve, LATENCY_MS));

    const table = url.pathname.match(/^\/rest\/v1\/(\w+)$/)?.[1];
    if (request.method === 'GET' && table) {
      return sendRows(query(table, url.searchParams) ?? []);
    }
    if (writable.includes(table)) {
      if (request.headers.authorization !== 'Bearer fake-service-role')
        return send(403, { code: '42501', message: 'permission denied' });
      const values = JSON.parse(Buffer.concat(chunks));
      if (request.method === 'POST') {
        const at = new Date().toISOString();
        const row = {
          created_at: at,
          deleted_at: null,
          id: randomUUID(),
          updated_at: at,
          ...values,
        };
        tables[table].push(row);

        return sendRows([row]);
      }
      if (request.method === 'PATCH') {
        const ids = query(table, url.searchParams).map(row => row.id);
        const rows = tables[table].filter(row => ids.includes(row.id));
        rows.forEach(row => Object.assign(row, values, { updated_at: new Date().toISOString() }));

        return sendRows(rows);
      }
    }
    const storage = url.pathname.match(/^\/storage\/v1\/object\/(list|sign)\/(.+)$/);
    if (storage?.[1] === 'list') {
      // 포트폴리오는 국문만 올라가 있는 상태입니다.
      const { search } = JSON.parse(Buffer.concat(chunks));

      return send(200, search === 'ParkChaewon-Portfolio-en.pdf' ? [] : [{ name: search }]);
    }
    if (storage && request.method === 'POST')
      return send(200, { signedURL: `/object/sign/${storage[2]}?token=fake` });
    if (storage) {
      response.writeHead(200, { 'content-type': 'application/pdf' });

      return response.end('%PDF-1.4 fake');
    }
    if (url.pathname === '/rest/v1/rpc/get_article_translation_with_fallback') {
      const { fallback_locales: chain, target_article_id: id } = JSON.parse(Buffer.concat(chunks));
      const row = chain
        .map(locale => translations.find(item => item.article_id === id && item.locale === locale))
        .find(Boolean);

      return send(200, row ? [{ ...articles.find(article => article.id === id), ...row }] : []);
    }
    if (url.pathname === '/rest/v1/rpc/get_project_translation_with_fallback') {
      const { fallback_locales: chain, target_project_id: id } = JSON.parse(Buffer.concat(chunks));
      const row = chain
        .map(locale =>
          projectTranslations.find(item => item.project_id === id && item.locale === locale),
        )
        .find(Boolean);

      return send(200, row ? [{ ...projects.find(project => project.id === id), ...row }] : []);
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
