import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { drizzle } from 'drizzle-orm/sqlite-proxy';

import type { Database } from '@/shared/lib/db/client';
import * as schema from '@/shared/lib/db/schema';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../../../spike/react-router/migrations');

/**
 * 테스트마다 새 메모리 SQLite에 D1과 같은 표를 만들어 Drizzle로 감싸 돌려줍니다.
 * Supabase 쿼리 빌더를 흉내 내던 테스트와 달리 실제 SQL을 실행해, 조건이나 정렬이 틀리면 테스트가 잡습니다.
 *
 * 사용: `vi.mock('@/shared/lib/db/client', () => ({ getDb: () => database }))`
 *
 * @returns 쿼리에 쓰는 Drizzle 객체와, 상태를 직접 보거나 닫을 때 쓰는 SQLite 연결
 */
export const createTestDatabase = () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');

  readdirSync(MIGRATIONS_DIR)
    .filter(file => file.endsWith('.sql'))
    .sort()
    .forEach(file => sqlite.exec(readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8')));

  const execute = (query: string, params: unknown[], method: string) => {
    const statement = sqlite.prepare(query);
    // 조인한 표의 열 이름이 겹쳐도 값이 사라지지 않도록 행을 배열로 받습니다.
    statement.setReturnArrays(true);
    const values = params as Parameters<typeof statement.all>;

    if (method === 'run') {
      statement.run(...values);
      return { rows: [] };
    }
    if (method === 'get') {
      // 행이 없으면 undefined를 그대로 넘겨야 Drizzle이 `.get()` 결과를 undefined로 돌려줍니다.
      return { rows: statement.get(...values) as unknown as unknown[] };
    }

    return { rows: statement.all(...values) as unknown as unknown[][] };
  };

  const database = drizzle(
    async (query, params, method) => execute(query, params, method),
    // D1의 batch()처럼 묶은 문장을 한 트랜잭션으로 실행해, 하나라도 실패하면 전부 되돌립니다.
    async queries => {
      sqlite.exec('BEGIN');
      try {
        const results = queries.map(({ method, params, sql }) => execute(sql, params, method));
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    { schema },
  );

  return { database: database as unknown as Database, sqlite };
};
