import { NextResponse } from 'next/server';
import { getSessionUser, SESSION_COOKIE, signSessionToken } from '@/lib/auth';
import { getPool } from '@/lib/neon-db';

export async function GET() {
  const session = await getSessionUser();
  if (!session || !session.workspace_id) {
    return NextResponse.json({ workspaces: [] });
  }
  const pool = getPool();
  const res = await pool.query(
    `select w.id, w.name, wm.role, (w.id = $2) as is_active
     from public.workspace_members wm
     join public.workspaces w on w.id = wm.workspace_id
     where wm.user_id = $1
     order by wm.joined_at asc`,
    [session.id, session.workspace_id]
  );
  return NextResponse.json({ workspaces: res.rows });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session || !session.workspace_id) {
    return NextResponse.json({ workspaces: [] });
  }
  const { workspace_id } = await req.json();
  const pool = getPool();

  const mem = await pool.query(
    `select role from public.workspace_members where workspace_id = $1 and user_id = $2`,
    [workspace_id, session.id]
  );
  if (mem.rows.length === 0) {
    return NextResponse.json({ error: 'You are not a member of this workspace.' }, { status: 403 });
  }

  await pool.query(`update public.profiles set active_workspace_id = $1 where id = $2`, [
    workspace_id,
    session.id,
  ]);

  const nextUser = {
    ...session,
    role: mem.rows[0].role,
    workspace_id,
  };
  const token = signSessionToken(nextUser);
  const res = NextResponse.json({ ok: true, user: nextUser });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
