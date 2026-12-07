-- ============================================================================
-- NORD BYTE LABS — Optional Initial Seed Data
-- Run AFTER schema.sql and AFTER creating your first admin account.
-- ============================================================================

-- Default Chat Channels
insert into public.chat_channels (name, is_group, description) values
  ('general', true, 'Nord Byte Labs HQ — announcements & daily sync'),
  ('client-ops', true, 'Client onboarding, deliverables & feedback'),
  ('finance-desk', true, 'Invoices, payments & expense approvals')
on conflict do nothing;

-- Sample Clients (including ABC Dental Clinic example)
with c1 as (
  insert into public.clients (
    business_name, contact_name, phone, whatsapp, email, location, website,
    services, deal_amount, payment_status, joining_date, deadline, status, notes
  ) values (
    'ABC Dental Clinic', 'Dr. Aarav Sharma', '+91 98765 43210', '+91 98765 43210',
    'aarav@abcdental.in', 'Bengaluru, IN', 'https://abcdental.in',
    array['Website Development', 'Local SEO'], 25000, 'Partial',
    current_date - interval '25 days', current_date + interval '15 days', 'Active',
    'Priority healthcare client. Prefers WhatsApp updates every Friday.'
  ) returning id
),
c2 as (
  insert into public.clients (
    business_name, contact_name, phone, whatsapp, email, location, website,
    services, deal_amount, payment_status, joining_date, deadline, status, notes
  ) values (
    'Veloce Fitness Studio', 'Meera Nair', '+91 98111 22334', '+91 98111 22334',
    'meera@velocefit.com', 'Mumbai, IN', 'https://velocefit.com',
    array['Social Media Management', 'Reel Editing'], 42000, 'Paid',
    current_date - interval '45 days', current_date + interval '5 days', 'Active',
    'Monthly retainer for 12 reels + Instagram growth.'
  ) returning id
),
c3 as (
  insert into public.clients (
    business_name, contact_name, phone, whatsapp, email, location, website,
    services, deal_amount, payment_status, joining_date, deadline, status, notes
  ) values (
    'Kanso Architecture', 'Rohan Verma', '+91 97654 11223', '+91 97654 11223',
    'rohan@kansoarch.co', 'Pune, IN', 'https://kansoarch.co',
    array['Website Development', 'AI Automation'], 65000, 'Partial',
    current_date - interval '12 days', current_date + interval '30 days', 'Active',
    'Building portfolio site + AI lead qualification bot.'
  ) returning id
)
insert into public.payments (client_id, amount, payment_date, payment_method, category, is_advance, invoice_number, notes)
select id, 10000, current_date - interval '24 days', 'UPI', 'Website Development', true, 'NBL-2026-001', 'Advance payment' from c1
union all
select id, 5000, current_date - interval '10 days', 'Bank Transfer', 'Local SEO', false, 'NBL-2026-004', 'Second payment milestone' from c1
union all
select id, 42000, current_date - interval '40 days', 'Bank Transfer', 'Social Media Management', false, 'NBL-2026-002', 'Full retainer settled' from c2
union all
select id, 30000, current_date - interval '11 days', 'UPI', 'AI Automation', true, 'NBL-2026-003', 'Project kickoff advance' from c3;

-- Sample Expenses (including ₹3,000 for ABC Dental Clinic -> ₹22,000 net profit)
insert into public.expenses (client_id, title, amount, expense_date, category, notes)
select id, 'ABC Dental Hosting & Premium Theme', 3000, current_date - interval '20 days', 'Hosting', 'Annual cloud hosting + SSL setup'
from public.clients where business_name = 'ABC Dental Clinic' limit 1;

insert into public.expenses (title, amount, expense_date, category, notes) values
  ('Vercel Pro & Supabase Team', 4200, current_date - interval '15 days', 'Software Subscriptions', 'Monthly infrastructure'),
  ('Adobe Creative Cloud & AI Tools', 3500, current_date - interval '8 days', 'Software Subscriptions', 'Reel editing + AI automation stack'),
  ('Meta Ads Lead Gen Campaign', 5500, current_date - interval '5 days', 'Marketing', 'Nord Byte Labs inbound funnel');

-- Sample Projects
insert into public.projects (client_id, name, description, assigned_name, start_date, deadline, budget, status, progress, subtasks)
select id, 'ABC Dental Web & Local SEO', 'Modern booking website + Google Business Profile optimization.', 'Rohit', current_date - interval '20 days', current_date + interval '15 days', 25000, 'In Progress', 65,
  '[{"id":"1","title":"Wireframes & Copy","done":true},{"id":"2","title":"Next.js Build & Booking Form","done":true},{"id":"3","title":"Local SEO & Schema Markup","done":false}]'::jsonb
from public.clients where business_name = 'ABC Dental Clinic' limit 1;

insert into public.projects (client_id, name, description, assigned_name, start_date, deadline, budget, status, progress, subtasks)
select id, 'Kanso AI Lead Bot & Portfolio', 'Minimalist architecture showcase with automated WhatsApp lead capture.', 'Rohit', current_date - interval '10 days', current_date + interval '30 days', 65000, 'Under Review', 80,
  '[{"id":"1","title":"Design System","done":true},{"id":"2","title":"AI Qualification Flow","done":true},{"id":"3","title":"Client UAT Sign-off","done":false}]'::jsonb
from public.clients where business_name = 'Kanso Architecture' limit 1;

-- Sample Notes
insert into public.notes (folder, title, content, checklist, is_pinned) values
  ('Business Ideas', 'Q4 AI Automation Retainer Offer', 'Package WhatsApp AI lead qualification + CRM sync as a ₹25k/mo productized retainer for clinics and real estate agencies.', '[{"id":"n1","text":"Draft 1-page offer PDF","done":true},{"id":"n2","text":"Record 3-min Loom demo","done":false}]'::jsonb, true),
  ('Marketing Strategies', 'Inbound Content Flywheel', 'Publish 2 case studies per month from active client wins (ABC Dental, Kanso) with before/after metrics.', '[]'::jsonb, false),
  ('Meeting Notes', 'ABC Dental Weekly Sync', 'Dr. Aarav approved the homepage hero. Requested online appointment slot picker for 2 clinic branches.', '[]'::jsonb, false);

-- Sample Tasks
insert into public.tasks (title, description, priority, due_date, completed, client_id)
select 'Send second milestone invoice to Kanso Architecture', 'Prepare PDF receipt and share via email.', 'High', current_date + interval '2 days', false, id
from public.clients where business_name = 'Kanso Architecture' limit 1;

insert into public.tasks (title, description, priority, due_date, completed, client_id)
select 'Finalize Local SEO keywords for ABC Dental', 'Target Bengaluru Indiranagar & Koramangala dental keywords.', 'Urgent', current_date, false, id
from public.clients where business_name = 'ABC Dental Clinic' limit 1;
