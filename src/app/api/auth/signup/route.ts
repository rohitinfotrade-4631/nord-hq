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

    const countRes = await pool.query('select count(*)::int as cnt from public.profiles');
    const role = countRes.rows[0].cnt === 0 ? 'admin' : 'member';
    const passwordHash = hashPassword(cleanPass);

    const inserted = await pool.query(
      `insert into public.profiles (email, full_name, password_hash, role)
       values ($1, $2, $3, $4)
       returning id, email, full_name, role`,
      [cleanEmail, cleanName, passwordHash, role]
    );

    const user = inserted.rows[0];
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
