import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/neon-db';

const ALLOWED_TABLES = new Set([
  'profiles',
  'clients',
  'client_communications',
  'projects',
  'payments',
  'expenses',
  'notes',
  'chat_channels',
  'chat_messages',
  'tasks',
  'documents',
  'calendar_events',
  'partnership_splits',
]);

const JSONB_COLS = new Set(['subtasks', 'checklist', 'links', 'attachments', 'costs', 'partners']);

function safeIdent(name: string): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) {
    throw new Error(`Invalid identifier: ${name}`);
  }
  return name;
}

interface DbRequest {
  table: string;
  action: 'select' | 'insert' | 'update' | 'delete';
  filters?: { col: string; op: 'eq' | 'not_is_null'; val?: unknown }[];
  orders?: { col: string; ascending: boolean }[];
  limit?: number;
  single?: boolean;
  payload?: Record<string, unknown>;
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session || !session.workspace_id) {
    return NextResponse.json({ data: null, error: { message: 'Unauthorized' } }, { status: 401 });
  }

  try {
    const body = (await req.json()) as DbRequest;
    const table = safeIdent(body.table);
    if (!ALLOWED_TABLES.has(table)) {
      return NextResponse.json({ data: null, error: { message: 'Invalid table' } }, { status: 400 });
    }

    if (body.action !== 'select' && session.role === 'viewer') {
      return NextResponse.json(
        { data: null, error: { message: 'Viewer role is read-only' } },
        { status: 403 }
      );
    }

    const pool = getPool();
    const params: unknown[] = [];
    const whereClauses: string[] = [];

    // Enforce workspace isolation
    if (table !== 'profiles') {
      params.push(session.workspace_id);
      whereClauses.push(`workspace_id = $${params.length}`);
    }

    for (const f of body.filters || []) {
      const col = safeIdent(f.col);
      if (f.op === 'not_is_null') {
        whereClauses.push(`${col} is not null`);
      } else {
        params.push(f.val);
        whereClauses.push(`${col} = $${params.length}`);
      }
    }

    const whereSql = whereClauses.length > 0 ? `where ${whereClauses.join(' and ')}` : '';

    if (body.action === 'select') {
      if (table === 'profiles') {
        // Only return members of the active workspace
        const memberRes = await pool.query(
          `select p.id, p.email, p.full_name, wm.role, p.active_workspace_id, p.avatar_url, p.created_at
           from public.workspace_members wm
           join public.profiles p on p.id = wm.user_id
           where wm.workspace_id = $1
           order by wm.joined_at asc`,
          [session.workspace_id]
        );
        const data = body.single
          ? memberRes.rows.find((r) =>
              (body.filters || []).every((f) => f.op !== 'eq' || r[f.col] === f.val)
            ) || null
          : memberRes.rows;
        return NextResponse.json({ data, error: null });
      }

      const cols =
        table === 'documents'
          ? 'id, name, file_path, file_url, file_size, mime_type, client_id, project_id, uploaded_by, created_by_name, created_at'
          : '*';

      const orderParts = (body.orders || []).map(
        (o) => `${safeIdent(o.col)} ${o.ascending ? 'asc' : 'desc'}`
      );
      const orderSql = orderParts.length > 0 ? `order by ${orderParts.join(', ')}` : '';
      const limitSql =
        typeof body.limit === 'number' && body.limit > 0 ? `limit ${Math.min(body.limit, 500)}` : '';

      const sql = `select ${cols} from public.${table} ${whereSql} ${orderSql} ${limitSql}`;
      const result = await pool.query(sql, params);
      const data = body.single ? result.rows[0] || null : result.rows;
      return NextResponse.json({ data, error: null });
    }

    if (body.action === 'insert') {
      if (table === 'profiles') {
        return NextResponse.json(
          { data: null, error: { message: 'Use /api/auth/signup' } },
          { status: 403 }
        );
      }

      const payload: Record<string, unknown> = {
        ...(body.payload || {}),
        workspace_id: session.workspace_id,
        created_by: session.id,
        created_by_name: session.full_name,
        updated_by: session.id,
        updated_by_name: session.full_name,
      };

      const insertParams: unknown[] = [];
      const cols = Object.keys(payload).map(safeIdent);
      const placeholders: string[] = [];
      for (const col of cols) {
        let val = payload[col];
        if (JSONB_COLS.has(col) && typeof val !== 'string') {
          val = JSON.stringify(val ?? []);
        }
        insertParams.push(val);
        placeholders.push(`$${insertParams.length}`);
      }
      const sql = `insert into public.${table} (${cols.join(', ')}) values (${placeholders.join(', ')}) returning *`;
      const result = await pool.query(sql, insertParams);
      const data = body.single ? result.rows[0] || null : result.rows;
      return NextResponse.json({ data, error: null });
    }

    if (body.action === 'update') {
      const payload: Record<string, unknown> = { ...(body.payload || {}) };
      if (table === 'profiles') {
        delete payload.password_hash;
        delete payload.active_workspace_id;
        if (session.role === 'admin' && payload.role) {
          const idFilter = (body.filters || []).find((f) => f.col === 'id');
          if (idFilter?.val) {
            await pool.query(
              `update public.workspace_members set role = $1 where workspace_id = $2 and user_id = $3`,
              [payload.role, session.workspace_id, idFilter.val]
            );
          }
        }
        delete payload.role;
      } else {
        delete payload.workspace_id;
        delete payload.created_by;
        delete payload.created_by_name;
        payload.updated_by = session.id;
        payload.updated_by_name = session.full_name;
      }

      const cols = Object.keys(payload).map(safeIdent);
      if (cols.length === 0) {
        return NextResponse.json({ data: null, error: null });
      }
      const sets: string[] = [];
      for (const col of cols) {
        let val = payload[col];
        if (JSONB_COLS.has(col) && typeof val !== 'string') {
          val = JSON.stringify(val ?? []);
        }
        params.push(val);
        sets.push(`${col} = $${params.length}`);
      }
      const sql = `update public.${table} set ${sets.join(', ')} ${whereSql} returning *`;
      const result = await pool.query(sql, params);
      const data = body.single ? result.rows[0] || null : result.rows;
      return NextResponse.json({ data, error: null });
    }

    if (body.action === 'delete') {
      const sql = `delete from public.${table} ${whereSql} returning id`;
      const result = await pool.query(sql, params);
      return NextResponse.json({ data: result.rows, error: null });
    }

    return NextResponse.json({ data: null, error: { message: 'Unsupported action' } }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { data: null, error: { message: err instanceof Error ? err.message : 'DB error' } },
      { status: 500 }
    );
  }
}
