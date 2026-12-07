import { Pool } from '@neondatabase/serverless';

declare global {
  var __neonPool: Pool | undefined;
}

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured.');
  }
  if (!globalThis.__neonPool) {
    globalThis.__neonPool = new Pool({ connectionString });
  }
  return globalThis.__neonPool;
}
