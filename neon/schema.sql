-- ============================================================================
-- NORDHQ — Neon Lakebase Postgres Schema
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES / AUTH USERS
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  full_name text not null default 'NORDHQ Member',
  password_hash text not null,
  role text not null default 'member' check (role in ('admin', 'member', 'viewer')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. CLIENTS (CRM)
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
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

-- 3. CLIENT COMMUNICATIONS
create table if not exists public.client_communications (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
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
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. PAYMENTS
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
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 6. EXPENSES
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
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 7. NOTES
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  folder text not null default 'Business Ideas',
  title text not null,
  content text not null default '',
  checklist jsonb not null default '[]'::jsonb,
  links jsonb not null default '[]'::jsonb,
  attachments jsonb not null default '[]'::jsonb,
  is_pinned boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. CHAT CHANNELS
create table if not exists public.chat_channels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_group boolean not null default true,
  description text default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 9. CHAT MESSAGES
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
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
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. DOCUMENTS & FILE BLOBS
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  file_path text not null,
  file_url text not null,
  file_size bigint not null default 0,
  mime_type text,
  file_data text,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Seed default chat channels if empty
insert into public.chat_channels (name, is_group, description)
select 'general', true, 'NORDHQ announcements & daily sync'
where not exists (select 1 from public.chat_channels where name = 'general');

insert into public.chat_channels (name, is_group, description)
select 'client-ops', true, 'Client onboarding, deliverables & feedback'
where not exists (select 1 from public.chat_channels where name = 'client-ops');

insert into public.chat_channels (name, is_group, description)
select 'finance-desk', true, 'Invoices, payments & expense approvals'
where not exists (select 1 from public.chat_channels where name = 'finance-desk');
