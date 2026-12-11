import knex from 'knex';
import config from '../knexfile.js';

/** One connection pool per process (survives Next.js dev hot reloads). */
const g = globalThis;
const db = g.__swarnaDb || (g.__swarnaDb = knex(config));
export default db;

const RETRYABLE = new Set(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT']);

/**
 * Run fn inside knex.transaction(); retried on deadlock. Everything fn writes is
 * rolled back if it throws, so a refused operation leaves no rows behind.
 */
export async function withTransaction(conn, fn, retries = 3) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await conn.transaction(fn);
    } catch (e) {
      if (RETRYABLE.has(e?.code) && attempt < retries) continue;
      throw e;
    }
  }
}
