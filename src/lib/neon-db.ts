import { neon } from '@neondatabase/serverless';

export interface NeonQueryResult<T = any> {
  rows: T[];
}

export interface NeonClientWrapper {
  query: <T = any>(text: string, params?: unknown[]) => Promise<NeonQueryResult<T>>;
}

export function getPool(): NeonClientWrapper {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured.');
  }
  const sql = neon(connectionString);
  return {
    async query<T = any>(text: string, params: unknown[] = []): Promise<NeonQueryResult<T>> {
      const rows = (await sql.query(text, params)) as T[];
      return { rows };
    },
  };
}
