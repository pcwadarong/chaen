import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';

import * as schema from '@/shared/lib/db/schema';

import 'server-only';

export type Database = ReturnType<typeof createDatabase>;

const createDatabase = () => drizzle(env.DB, { schema });

let database: Database | undefined;

/**
 * Worker에 묶인 D1을 Drizzle로 감싸 돌려줍니다.
 * 바인딩은 Worker가 살아 있는 동안 바뀌지 않아 한 번 만든 객체를 다시 씁니다.
 */
export const getDb = (): Database => {
  database ??= createDatabase();
  return database;
};
