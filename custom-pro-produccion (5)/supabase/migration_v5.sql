-- Custom Pro v5: prueba gratis + suscripciones (Stripe) + comentarios. Ejecuta una vez en el SQL Editor.

alter table companies add column if not exists payroll jsonb not null default '{}';   -- por si no ejecutaste migration_v4
alter table companies add column if not exists trial_ends_at timestamptz not null default (now() + interval '14 days');
alter table companies add column if not exists sub_status text not null default 'trialing';   -- trialing | active | past_due | canceled
alter table companies add column if not exists sub_plan text;                                   -- starter | pro
alter table companies add column if not exists stripe_customer_id text;
alter table companies add column if not exists stripe_subscription_id text;
alter table companies add column if not exists current_period_end timestamptz;
alter table companies add column if not exists cancel_at_period_end boolean not null default false;
create index if not exists companies_stripe_customer on companies(stripe_customer_id);

-- Las columnas de cobro SOLO las escribe el servidor (webhook de Stripe con service_role).
-- El admin sigue pudiendo editar únicamente el nombre y los parámetros de nómina.
revoke update on companies from authenticated;
grant update(name, payroll) on companies to authenticated;

-- ¿La empresa puede escribir datos? (prueba vigente o suscripción al día; 3 días de gracia tras vencer el periodo)
create or replace function company_ok() returns boolean language sql stable security definer set search_path=public as $$
  select coalesce((select
    (c.sub_status = 'trialing' and c.trial_ends_at > now())
    or (c.sub_status in ('active','past_due') and (c.current_period_end is null or c.current_period_end + interval '3 days' > now()))
  from companies c where c.id = my_company()), false) $$;

-- ¿Incluye nómina? (prueba o plan Pro)
create or replace function company_pro() returns boolean language sql stable security definer set search_path=public as $$
  select company_ok() and coalesce((select c.sub_status = 'trialing' or c.sub_plan = 'pro' from companies c where c.id = my_company()), false) $$;

-- Con la suscripción vencida los datos siguen visibles y descargables, pero no se pueden crear ni editar.
drop policy if exists pr_all on projects;
drop policy if exists pr_ins on projects; drop policy if exists pr_upd on projects; drop policy if exists pr_del on projects;
create policy pr_ins on projects for insert with check(company_id=my_company() and is_admin() and company_ok());
create policy pr_upd on projects for update using(company_id=my_company() and is_admin() and company_ok()) with check(company_id=my_company() and is_admin() and company_ok());
create policy pr_del on projects for delete using(company_id=my_company() and is_admin());   -- borrar siempre se permite

drop policy if exists emp_all on employees; drop policy if exists te_all on time_entries;
drop policy if exists emp_sel on employees; drop policy if exists emp_w on employees; drop policy if exists emp_u on employees; drop policy if exists emp_del on employees;
drop policy if exists te_sel on time_entries; drop policy if exists te_w on time_entries; drop policy if exists te_u on time_entries; drop policy if exists te_del on time_entries;
create policy emp_sel on employees for select using(company_id=my_company() and is_admin());
create policy emp_w on employees for insert with check(company_id=my_company() and is_admin() and company_pro());
create policy emp_u on employees for update using(company_id=my_company() and is_admin() and company_pro()) with check(company_id=my_company() and is_admin() and company_pro());
create policy emp_del on employees for delete using(company_id=my_company() and is_admin());
create policy te_sel on time_entries for select using(company_id=my_company() and is_admin());
create policy te_w on time_entries for insert with check(company_id=my_company() and is_admin() and company_pro());
create policy te_u on time_entries for update using(company_id=my_company() and is_admin() and company_pro()) with check(company_id=my_company() and is_admin() and company_pro());
create policy te_del on time_entries for delete using(company_id=my_company() and is_admin());

-- Comentarios de los usuarios durante la prueba. Solo se pueden enviar; los lees tú en el Table Editor de Supabase.
create table if not exists feedback(
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies on delete set null,
  user_id uuid references auth.users on delete set null,
  rating int check (rating between 1 and 5),
  message text check (char_length(message) <= 2000),
  tab text, lang text, created_at timestamptz default now());
alter table feedback enable row level security;
drop policy if exists fb_ins on feedback;
create policy fb_ins on feedback for insert with check(user_id=auth.uid() and company_id=my_company());
