import { NextResponse } from 'next/server';
import { getPool } from '@/lib/neon-db';
import { hashPassword, SESSION_COOKIE, signSessionToken } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const { email, password, fullName } = await req.json();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');
    const cleanName = String(fullName || '').trim() || cleanEmail.split('@')[0] || 'NORDHQ Member';

    if (!cleanEmail || cleanPass.length < 6) {
      return NextResponse.json(
        { error: 'Valid email and password (min 6 characters) are required.' },
        { status: 400 }
      );
    }

    const pool = getPool();
    const existing = await pool.query('select id from public.profiles where email = $1', [
      cleanEmail,
    ]);
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(cleanPass);

    // 1. Create isolated personal workspace for this uninvited user
    const wsRes = await pool.query(
      `insert into public.workspaces (name) values ($1) returning id`,
      [`${cleanName}'s NORDHQ`]
    );
    const workspaceId = wsRes.rows[0].id;

    // 2. Create user profile as admin of their own workspace
    const inserted = await pool.query(
      `insert into public.profiles (email, full_name, password_hash, role, active_workspace_id)
       values ($1, $2, $3, 'admin', $4)
       returning id, email, full_name, role, active_workspace_id`,
      [cleanEmail, cleanName, passwordHash, workspaceId]
    );
    const row = inserted.rows[0];

    await pool.query(
      `update public.workspaces set owner_id = $1 where id = $2`,
      [row.id, workspaceId]
    );
    await pool.query(
      `insert into public.workspace_members (workspace_id, user_id, role) values ($1, $2, 'admin')`,
      [workspaceId, row.id]
    );

    // 3. Seed default chat channels for their new workspace
    await pool.query(
      `insert into public.chat_channels (workspace_id, name, is_group, description, created_by, created_by_name)
       values
         ($1, 'general', true, 'NORDHQ announcements & daily sync', $2, $3),
         ($1, 'client-ops', true, 'Client onboarding, deliverables & feedback', $2, $3),
         ($1, 'finance-desk', true, 'Invoices, payments & expense approvals', $2, $3)`,
      [workspaceId, row.id, cleanName]
    );

    const user = {
      id: row.id,
      email: row.email,
      full_name: row.full_name,
      role: 'admin' as const,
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
      { error: err instanceof Error ? err.message : 'Signup failed' },
      { status: 500 }
    );
  }
}
