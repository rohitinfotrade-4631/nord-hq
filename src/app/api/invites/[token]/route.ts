import { NextResponse } from 'next/server';
import { getPool } from '@/lib/neon-db';
import {
  getSessionUser,
  hashPassword,
  SESSION_COOKIE,
  signSessionToken,
  verifyPassword,
} from '@/lib/auth';

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const pool = getPool();
  const res = await pool.query(
    `select i.id, i.workspace_id, i.invited_email, i.role, i.invited_by_name,
            i.accepted_at, i.expires_at, w.name as workspace_name
     from public.workspace_invites i
     join public.workspaces w on w.id = i.workspace_id
     where i.token = $1`,
    [token]
  );

  if (res.rows.length === 0) {
    return NextResponse.json({ error: 'Invite link not found or revoked.' }, { status: 404 });
  }

  const invite = res.rows[0];
  if (invite.accepted_at) {
    return NextResponse.json({ error: 'This invite link has already been used.' }, { status: 410 });
  }
  if (new Date(invite.expires_at) < new Date()) {
    return NextResponse.json({ error: 'This invite link has expired.' }, { status: 410 });
  }

  const session = await getSessionUser();
  return NextResponse.json({ invite, currentUser: session });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const pool = getPool();

  const invRes = await pool.query(
    `select * from public.workspace_invites where token = $1`,
    [token]
  );
  if (invRes.rows.length === 0) {
    return NextResponse.json({ error: 'Invite link not found or revoked.' }, { status: 404 });
  }
  const invite = invRes.rows[0];
  if (invite.accepted_at) {
    return NextResponse.json({ error: 'This invite link has already been used.' }, { status: 410 });
  }
  if (new Date(invite.expires_at) < new Date()) {
    return NextResponse.json({ error: 'This invite link has expired.' }, { status: 410 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const mode = body.mode as 'current' | 'login' | 'signup' | undefined;
    let userRow: { id: string; email: string; full_name: string } | null = null;

    const currentSession = await getSessionUser();

    if (mode === 'current' && currentSession) {
      userRow = {
        id: currentSession.id,
        email: currentSession.email,
        full_name: currentSession.full_name,
      };
    } else if (mode === 'login') {
      const cleanEmail = String(body.email || '').trim().toLowerCase();
      const cleanPass = String(body.password || '');
      const uRes = await pool.query(
        `select id, email, full_name, password_hash from public.profiles where email = $1`,
        [cleanEmail]
      );
      if (uRes.rows.length === 0 || !verifyPassword(cleanPass, uRes.rows[0].password_hash)) {
        return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
      }
      userRow = uRes.rows[0];
    } else if (mode === 'signup') {
      const cleanEmail = String(body.email || '').trim().toLowerCase();
      const cleanPass = String(body.password || '');
      const cleanName = String(body.fullName || '').trim() || cleanEmail.split('@')[0];
      if (!cleanEmail || cleanPass.length < 6) {
        return NextResponse.json(
          { error: 'Valid email and password (min 6 characters) are required.' },
          { status: 400 }
        );
      }
      const existing = await pool.query(`select id from public.profiles where email = $1`, [
        cleanEmail,
      ]);
      if (existing.rows.length > 0) {
        return NextResponse.json(
          { error: 'Account already exists — switch to Sign In & Join.' },
          { status: 409 }
        );
      }
      const inserted = await pool.query(
        `insert into public.profiles (email, full_name, password_hash, role, active_workspace_id)
         values ($1, $2, $3, $4, $5)
         returning id, email, full_name`,
        [cleanEmail, cleanName, hashPassword(cleanPass), invite.role, invite.workspace_id]
      );
      userRow = inserted.rows[0];
    } else {
      return NextResponse.json({ error: 'Invalid acceptance mode.' }, { status: 400 });
    }

    if (!userRow) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    if (invite.invited_email && invite.invited_email.toLowerCase() !== userRow.email.toLowerCase()) {
      return NextResponse.json(
        { error: `This invite was issued specifically for ${invite.invited_email}.` },
        { status: 403 }
      );
    }

    // Add user to workspace_members & switch their active_workspace_id
    await pool.query(
      `insert into public.workspace_members (workspace_id, user_id, role)
       values ($1, $2, $3)
       on conflict (workspace_id, user_id) do update set role = excluded.role`,
      [invite.workspace_id, userRow.id, invite.role]
    );
    await pool.query(`update public.profiles set active_workspace_id = $1 where id = $2`, [
      invite.workspace_id,
      userRow.id,
    ]);
    await pool.query(
      `update public.workspace_invites set accepted_by = $1, accepted_at = now() where id = $2`,
      [userRow.id, invite.id]
    );

    const sessionPayload = {
      id: userRow.id,
      email: userRow.email,
      full_name: userRow.full_name,
      role: invite.role,
      workspace_id: invite.workspace_id,
    };

    const jwt = signSessionToken(sessionPayload);
    const res = NextResponse.json({ ok: true, user: sessionPayload });
    res.cookies.set(SESSION_COOKIE, jwt, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to accept invite' },
      { status: 500 }
    );
  }
}
