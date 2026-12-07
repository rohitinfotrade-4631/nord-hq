-- ============================================================================
-- NORDHQ — Multi-Workspace, Invites & Author Attribution Migration
-- ============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'NORDHQ Workspace',
  owner_id uuid,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists active_workspace_id uuid references public.workspaces(id) on delete set null;

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member', 'viewer')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  token text unique not null,
  invited_email text,
  role text not null default 'member' check (role in ('admin', 'member', 'viewer')),
  invited_by uuid references public.profiles(id) on delete set null,
  invited_by_name text,
  accepted_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now()
);

-- Add workspace_id + author attribution columns to all business tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'clients', 'client_communications', 'projects', 'payments',
    'expenses', 'notes', 'chat_channels', 'chat_messages', 'tasks', 'documents'
  ] loop
    execute format('alter table public.%I add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade', tbl);
    execute format('alter table public.%I add column if not exists created_by uuid references public.profiles(id) on delete set null', tbl);
    execute format('alter table public.%I add column if not exists created_by_name text', tbl);
    execute format('alter table public.%I add column if not exists updated_by uuid references public.profiles(id) on delete set null', tbl);
    execute format('alter table public.%I add column if not exists updated_by_name text', tbl);
  end loop;
end $$;

-- Backfill existing profiles & records into a default workspace if needed
do $$
declare
  first_user record;
  ws_id uuid;
  tbl text;
begin
  select id, full_name into first_user from public.profiles order by created_at asc limit 1;
  if first_user.id is not null then
    select active_workspace_id into ws_id from public.profiles where id = first_user.id;
    if ws_id is null then
      insert into public.workspaces (name, owner_id)
      values (first_user.full_name || '''s NORDHQ', first_user.id)
      returning id into ws_id;

      insert into public.workspace_members (workspace_id, user_id, role)
      values (ws_id, first_user.id, 'admin')
      on conflict do nothing;

      update public.profiles set active_workspace_id = ws_id where active_workspace_id is null;
    end if;

    foreach tbl in array array[
      'clients', 'client_communications', 'projects', 'payments',
      'expenses', 'notes', 'chat_channels', 'chat_messages', 'tasks', 'documents'
    ] loop
      execute format('update public.%I set workspace_id = $1 where workspace_id is null', tbl) using ws_id;
    end loop;
  end if;
end $$;
