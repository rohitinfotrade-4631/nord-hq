import { NextResponse } from 'next/server';
import { getSessionUser, hashPassword } from '@/lib/auth';
import { getPool } from '@/lib/neon-db';

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: 'Please sign in to update your password.' },
      { status: 401 }
    );
  }
  try {
    const { password } = await req.json();
    if (!password || String(password).length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }
    const pool = getPool();
    await pool.query('update public.profiles set password_hash = $1 where id = $2', [
      hashPassword(String(password)),
      session.id,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Password update failed' },
      { status: 500 }
    );
  }
}
