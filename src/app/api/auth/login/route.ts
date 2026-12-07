import { NextResponse } from 'next/server';
import { getPool } from '@/lib/neon-db';
import { SESSION_COOKIE, signSessionToken, verifyPassword } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');

    if (!cleanEmail || !cleanPass) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const pool = getPool();
    const result = await pool.query(
      `select p.id, p.email, p.full_name, p.password_hash, p.active_workspace_id,
              coalesce(wm.role, p.role) as effective_role
       from public.profiles p
       left join public.workspace_members wm
         on wm.user_id = p.id and wm.workspace_id = p.active_workspace_id
       where p.email = $1`,
      [cleanEmail]
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const row = result.rows[0];
    if (!verifyPassword(cleanPass, row.password_hash)) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    let workspaceId = row.active_workspace_id;
    if (!workspaceId) {
      const ws = await pool.query(
        `insert into public.workspaces (name, owner_id) values ($1, $2) returning id`,
        [`${row.full_name}'s NORDHQ`, row.id]
      );
      workspaceId = ws.rows[0].id;
      await pool.query(
        `insert into public.workspace_members (workspace_id, user_id, role) values ($1, $2, 'admin') on conflict do nothing`,
        [workspaceId, row.id]
      );
      await pool.query(
        `update public.profiles set active_workspace_id = $1 where id = $2`,
        [workspaceId, row.id]
      );
    }

    const user = {
      id: row.id,
      email: row.email,
      full_name: row.full_name,
      role: row.effective_role,
      workspace_id: workspaceId,
    };

    const token = signSessionToken(user);
    const res = NextResponse.json({ user });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Login failed' },
      { status: 500 }
    );
  }
}
