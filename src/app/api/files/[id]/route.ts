import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/neon-db';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const { id } = await context.params;
  const pool = getPool();
  const res = await pool.query(
    'select name, mime_type, file_data from public.documents where id = $1',
    [id]
  );

  if (res.rows.length === 0 || !res.rows[0].file_data) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const row = res.rows[0];
  const buf = Buffer.from(row.file_data, 'base64');
  return new NextResponse(buf, {
    headers: {
      'Content-Type': row.mime_type || 'application/octet-stream',
      'Content-Disposition': `inline; filename="${encodeURIComponent(row.name)}"`,
    },
  });
}
