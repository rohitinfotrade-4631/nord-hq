import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/neon-db';

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const pool = getPool();
  const res = await pool.query(
    `select id, workspace_id, token, invited_email, role, invited_by_name, accepted_by, accepted_at, expires_at, created_at
     from public.workspace_invites
     where workspace_id = $1
     order by created_at desc`,
    [session.workspace_id]
  );
  return NextResponse.json({ invites: res.rows });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'Only admins can invite partners.' }, { status: 403 });
  }

  try {
    const { email, role } = await req.json();
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanRole = ['admin', 'member', 'viewer'].includes(role) ? role : 'member';
    const token = crypto.randomBytes(20).toString('hex');

    const pool = getPool();
    const res = await pool.query(
      `insert into public.workspace_invites (workspace_id, token, invited_email, role, invited_by, invited_by_name, expires_at)
       values ($1, $2, $3, $4, $5, $6, now() + interval '5 days')
       returning *`,
      [session.workspace_id, token, cleanEmail, cleanRole, session.id, session.full_name]
    );

    return NextResponse.json({ invite: res.rows[0] });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create invite' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getSessionUser();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const pool = getPool();
  await pool.query(
    `delete from public.workspace_invites where id = $1 and workspace_id = $2`,
    [id, session.workspace_id]
  );
  return NextResponse.json({ ok: true });
}
