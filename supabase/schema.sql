-- ============================================================================
-- NORD BYTE LABS — Complete Supabase PostgreSQL Schema & Security Policies
-- Run this in your Supabase SQL Editor to set up tables, triggers, RLS & Storage.
-- ============================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- 1. PROFILES (extends auth.users for Role-Based Access Control)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default 'Nord Byte Member',
  role text not null default 'member' check (role in ('admin', 'member', 'viewer')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. CLIENTS (CRM)
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  business_name text not null,
  contact_name text not null,
  phone text,
  whatsapp text,
  email text,
  location text,
  website text,
  services text[] not null default '{}',
  deal_amount numeric(12,2) not null default 0 check (deal_amount >= 0),
  payment_status text not null default 'Unpaid' check (payment_status in ('Unpaid', 'Partial', 'Paid', 'Overdue')),
  joining_date date,
  deadline date,
  status text not null default 'Lead' check (status in ('Lead', 'Contacted', 'Interested', 'Active', 'Completed', 'Inactive')),
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. CLIENT COMMUNICATIONS (WhatsApp calls, meetings, manual logs)
create table if not exists public.client_communications (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  channel text not null check (channel in ('WhatsApp Call', 'WhatsApp Chat', 'Phone Call', 'Meeting', 'Email', 'Other')),
  summary text not null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 4. PROJECTS
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete set null,
  name text not null,
  description text default '',
  assigned_to uuid references public.profiles(id) on delete set null,
  assigned_name text default '',
  start_date date,
  deadline date,
  budget numeric(12,2) not null default 0 check (budget >= 0),
  status text not null default 'Not Started' check (status in ('Not Started', 'In Progress', 'Under Review', 'Completed', 'On Hold')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  subtasks jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. PAYMENTS (Client-Wise Payments & Income)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  payment_date date not null default current_date,
  payment_method text not null default 'UPI' check (payment_method in ('UPI', 'Bank Transfer', 'Cash', 'Other')),
  category text not null default 'Client Payment' check (category in (
    'Client Payment',
    'Website Development',
    'Social Media Management',
    'Local SEO',
    'Reel Editing',
    'AI Automation',
    'Other Income'
  )),
  is_advance boolean not null default false,
  invoice_number text,
  notes text default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 6. EXPENSES (Business & Client-Specific Expenses)
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  amount numeric(12,2) not null check (amount > 0),
  expense_date date not null default current_date,
  category text not null default 'Other Expenses' check (category in (
    'Hosting',
    'Domains',
    'Software Subscriptions',
    'Marketing',
    'Employee Payments',
    'Travel',
    'Other Expenses'
  )),
  notes text default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 7. NOTES (Notion-style workspace notes)
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  folder text not null default 'Business Ideas',
  title text not null,
  content text not null default '',
  checklist jsonb not null default '[]'::jsonb,
  links jsonb not null default '[]'::jsonb,
  attachments jsonb not null default '[]'::jsonb,
  is_pinned boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. CHAT CHANNELS
create table if not exists public.chat_channels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_group boolean not null default true,
  description text default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 9. CHAT MESSAGES
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  sender_name text not null,
  content text not null,
  reply_to_id uuid references public.chat_messages(id) on delete set null,
  is_pinned boolean not null default false,
  attachment_url text,
  attachment_name text,
  read_by uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 10. TASKS & REMINDERS
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High', 'Urgent')),
  due_date date,
  reminder_at timestamptz,
  completed boolean not null default false,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. DOCUMENTS (Centralized file registry backed by Supabase Storage)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  file_path text not null,
  file_url text not null,
  file_size bigint not null default 0,
  mime_type text,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- TRIGGERS & FUNCTIONS
-- ============================================================================

-- Automatically update updated_at timestamp
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_clients_updated_at on public.clients;
create trigger trg_clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_notes_updated_at on public.notes;
create trigger trg_notes_updated_at before update on public.notes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

-- Automatically create a profile on signup (first user becomes admin)
create or replace function public.handle_new_user()
returns trigger as $$
declare
  user_count integer;
  assigned_role text;
begin
  select count(*) into user_count from public.profiles;
  if user_count = 0 then
    assigned_role := 'admin';
  else
    assigned_role := 'member';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'User'), '@', 1)),
    assigned_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper function to check user role
create or replace function public.current_user_role()
returns text as $$
  select role from public.profiles where id = auth.uid();
$$ language sql security definer stable;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.client_communications enable row level security;
alter table public.projects enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.notes enable row level security;
alter table public.chat_channels enable row level security;
alter table public.chat_messages enable row level security;
alter table public.tasks enable row level security;
alter table public.documents enable row level security;

-- Profiles: authenticated users can read all team profiles; users update own; admins update any
create policy "Profiles readable by authenticated" on public.profiles
  for select to authenticated using (true);
create policy "Users can update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id);
create policy "Admins can update any profile" on public.profiles
  for update to authenticated using (public.current_user_role() = 'admin');

-- Business tables: authenticated non-viewers can read/insert/update; admins & members can delete
-- (Viewers have read-only access)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'clients', 'client_communications', 'projects', 'payments',
    'expenses', 'notes', 'chat_channels', 'chat_messages', 'tasks', 'documents'
  ] loop
    execute format('drop policy if exists "Authenticated read %I" on public.%I', tbl, tbl);
    execute format('create policy "Authenticated read %I" on public.%I for select to authenticated using (true)', tbl, tbl);

    execute format('drop policy if exists "Members insert %I" on public.%I', tbl, tbl);
    execute format('create policy "Members insert %I" on public.%I for insert to authenticated with check (public.current_user_role() in (''admin'', ''member''))', tbl, tbl);

    execute format('drop policy if exists "Members update %I" on public.%I', tbl, tbl);
    execute format('create policy "Members update %I" on public.%I for update to authenticated using (public.current_user_role() in (''admin'', ''member''))', tbl, tbl);

    execute format('drop policy if exists "Members delete %I" on public.%I', tbl, tbl);
    execute format('create policy "Members delete %I" on public.%I for delete to authenticated using (public.current_user_role() in (''admin'', ''member''))', tbl, tbl);
  end loop;
end $$;

-- ============================================================================
-- STORAGE BUCKET (nbl-files)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('nbl-files', 'nbl-files', false)
on conflict (id) do nothing;

create policy "Authenticated users can read nbl-files"
  on storage.objects for select to authenticated
  using (bucket_id = 'nbl-files');

create policy "Members can upload nbl-files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'nbl-files' and public.current_user_role() in ('admin', 'member'));

create policy "Members can delete nbl-files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'nbl-files' and public.current_user_role() in ('admin', 'member'));

-- ============================================================================
-- REALTIME PUBLICATION (for live internal chat)
-- ============================================================================
alter publication supabase_realtime add table public.chat_messages;
