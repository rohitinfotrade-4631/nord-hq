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
      'select id, email, full_name, role, password_hash from public.profiles where email = $1',
      [cleanEmail]
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const row = result.rows[0];
    if (!verifyPassword(cleanPass, row.password_hash)) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const user = {
      id: row.id,
      email: row.email,
      full_name: row.full_name,
      role: row.role,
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
