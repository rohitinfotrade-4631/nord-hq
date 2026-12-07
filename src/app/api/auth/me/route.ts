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
      `select p.id, p.email, p.full_name, coalesce(wm.role, p.role) as role,
              p.active_workspace_id, w.name as workspace_name, p.avatar_url, p.created_at
       from public.profiles p
       left join public.workspaces w on w.id = p.active_workspace_id
       left join public.workspace_members wm on wm.user_id = p.id and wm.workspace_id = p.active_workspace_id
       where p.id = $1`,
      [session.id]
    );
    return NextResponse.json({ user: res.rows[0] || session });
  } catch {
    return NextResponse.json({ user: session });
  }
}
