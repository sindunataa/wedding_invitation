import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type * as schema from './schema';

/** Injection token for the shared pg.Pool. */
export const PG_POOL = Symbol('PG_POOL');
/** Injection token for the Drizzle client. */
export const DRIZZLE = Symbol('DRIZZLE');

export type Database = NodePgDatabase<typeof schema>;
