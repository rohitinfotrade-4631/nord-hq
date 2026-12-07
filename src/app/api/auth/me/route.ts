import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/neon-db';

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ user: null });
  }
  try {
    const pool = getPool();
    const res = await pool.query(
      'select id, email, full_name, role, avatar_url, created_at from public.profiles where id = $1',
      [session.id]
    );
    return NextResponse.json({ user: res.rows[0] || session });
  } catch {
    return NextResponse.json({ user: session });
  }
}
