import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/neon-db';

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role === 'viewer') {
    return NextResponse.json({ error: 'Viewer role is read-only' }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const path = String(formData.get('path') || '');
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const base64 = buf.toString('base64');
    const pool = getPool();

    // Store blob in documents-compatible file_data or return an API file URL
    const idRes = await pool.query(
      `insert into public.documents (name, file_path, file_url, file_size, mime_type, file_data, uploaded_by)
       values ($1, $2, $3, $4, $5, $6, $7)
       returning id`,
      [
        file.name,
        path || `uploads/${Date.now()}-${file.name}`,
        'pending',
        file.size,
        file.type || 'application/octet-stream',
        base64,
        session.id,
      ]
    );

    const fileId = idRes.rows[0].id;
    const fileUrl = `/api/files/${fileId}`;
    await pool.query('update public.documents set file_url = $1 where id = $2', [fileUrl, fileId]);

    return NextResponse.json({ id: fileId, path: path || file.name, url: fileUrl });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
