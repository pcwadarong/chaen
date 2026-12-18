/**
 * Supabase에서 pg_dump로 받은 schema.sql, data.sql을 읽어 D1에 넣을 INSERT 파일을 만듭니다.
 * 결과 파일에는 개인정보가 들어 있으므로 레포 밖 경로로만 내보냅니다.
 *
 * 사용: node scripts/supabase-to-d1.mjs <schema.sql> <data.sql> <출력.sql>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [schemaPath, dataPath, outPath] = process.argv.slice(2);
if (!schemaPath || !dataPath || !outPath) {
  console.error('사용: node scripts/supabase-to-d1.mjs <schema.sql> <data.sql> <출력.sql>');
  process.exit(1);
}
if (resolve(outPath).startsWith(resolve(import.meta.dirname, '../../..'))) {
  console.error('개인정보가 든 파일이라 레포 안에는 쓰지 않습니다.');
  process.exit(1);
}

// 외래 키를 만족하는 순서입니다. 같은 표 안의 답글은 아래에서 원글 뒤로 정렬합니다.
const TABLE_ORDER = [
  'articles',
  'tags',
  'tag_translations',
  'article_translations',
  'article_tags',
  'article_comments',
  'projects',
  'tech_stacks',
  'project_translations',
  'project_tech_stacks',
  'drafts',
  'guestbook_entries',
  'pdf_download_logs',
  'resume_contents',
  'resume_drafts',
];
const SKIP_COLUMNS = new Set(['fts_vector']);

/** schema.sql에서 표별 열 타입을 읽습니다. */
const readColumnTypes = sql => {
  const types = {};
  for (const match of sql.matchAll(/CREATE TABLE public\.(\w+) \(\n([\s\S]*?)\n\);/g)) {
    const columns = {};
    for (const line of match[2].split('\n')) {
      const column = line.trim().match(/^(\w+) (.+?)(?: DEFAULT| NOT NULL|,$|$)/);
      if (column && column[1] !== 'CONSTRAINT') columns[column[1]] = column[2];
    }
    types[match[1]] = columns;
  }
  return types;
};

/** COPY 텍스트 형식의 역슬래시 이스케이프를 풉니다. */
const unescapeCopy = value =>
  value.replace(/\\(?:([0-7]{1,3})|x([0-9a-fA-F]{1,2})|(.))/g, (_, octal, hex, char) => {
    if (octal) return String.fromCharCode(parseInt(octal, 8));
    if (hex) return String.fromCharCode(parseInt(hex, 16));
    return { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' }[char] ?? char;
  });

/** '2025-03-01 12:34:56.123456+00' 같은 Postgres 시각을 toISOString() 모양으로 바꿉니다. */
const toIso = value => {
  const match = value.match(
    /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.(\d+))?([+-]\d{2})(?::?(\d{2}))?$/,
  );
  if (!match) throw new Error(`시각 형식을 읽지 못했습니다: ${value}`);
  const [, date, time, fraction = '0', hours, minutes = '00'] = match;
  const ms = fraction.padEnd(3, '0').slice(0, 3);
  const iso = new Date(`${date}T${time}.${ms}${hours}:${minutes}`).toISOString();
  if (iso.startsWith('Invalid')) throw new Error(`잘못된 시각입니다: ${value}`);
  return iso;
};

const sqlString = value => `'${value.replaceAll("'", "''")}'`;

/** 한 칸의 값을 열 타입에 맞는 SQLite 리터럴로 바꿉니다. */
const toLiteral = (raw, type) => {
  if (raw === '\\N') return 'NULL';
  const value = unescapeCopy(raw);
  if (type.startsWith('timestamp')) return sqlString(toIso(value));
  if (type === 'boolean') return value === 't' ? '1' : '0';
  if (type === 'bigint' || type === 'integer') return String(Number(value));
  if (type === 'uuid[]') {
    const items = value === '{}' ? [] : value.slice(1, -1).split(',');
    return sqlString(JSON.stringify(items));
  }
  if (type === 'jsonb') return sqlString(JSON.stringify(JSON.parse(value)));
  return sqlString(value);
};

const columnTypes = readColumnTypes(readFileSync(schemaPath, 'utf8'));
const tables = {};
let current = null;
for (const line of readFileSync(dataPath, 'utf8').split('\n')) {
  if (current) {
    if (line === '\\.') current = null;
    else current.rows.push(line.split('\t'));
    continue;
  }
  const copy = line.match(/^COPY public\.(\w+) \((.+)\) FROM stdin;$/);
  if (copy) {
    current = { columns: copy[2].split(', ').map(name => name.replaceAll('"', '')), rows: [] };
    tables[copy[1]] = current;
  }
}

const unknown = Object.keys(tables).filter(name => !TABLE_ORDER.includes(name));
if (unknown.length) throw new Error(`순서가 정해지지 않은 표가 있습니다: ${unknown.join(', ')}`);

/** 답글이 원글보다 먼저 들어가지 않게 원글을 앞에 둡니다. */
const parentsFirst = table => {
  const parentIndex = table.columns.indexOf('parent_id');
  const createdIndex = table.columns.indexOf('created_at');
  if (parentIndex < 0) return table.rows;
  return [...table.rows].sort(
    (a, b) =>
      Number(a[parentIndex] !== '\\N') - Number(b[parentIndex] !== '\\N') ||
      a[createdIndex].localeCompare(b[createdIndex]),
  );
};

const statements = [];
const counts = {};
for (const name of TABLE_ORDER) {
  const table = tables[name];
  if (!table) continue;
  const types = columnTypes[name];
  const kept = table.columns
    .map((column, index) => [column, index])
    .filter(([column]) => !SKIP_COLUMNS.has(column));
  for (const [column] of kept)
    if (!types[column]) throw new Error(`${name}.${column}의 타입을 찾지 못했습니다.`);
  for (const row of parentsFirst(table)) {
    if (row.length !== table.columns.length) throw new Error(`${name}의 열 개수가 맞지 않습니다.`);
    const values = kept.map(([column, index]) => toLiteral(row[index], types[column]));
    statements.push(
      `INSERT INTO ${name} (${kept.map(([column]) => column).join(', ')}) VALUES (${values.join(', ')});`,
    );
  }
  counts[name] = table.rows.length;
}

writeFileSync(outPath, `${statements.join('\n')}\n`, { mode: 0o600 });
console.log(JSON.stringify(counts));
