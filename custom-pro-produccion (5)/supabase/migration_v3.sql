-- Custom Pro · migración v2 → v3 (lector de planos con IA)
-- Ejecuta en Supabase > SQL Editor. Después despliega la función (ver README).

alter table companies add column if not exists plan text not null default 'free';
alter table companies add column if not exists ai_monthly_limit int not null default 5; -- lecturas de IA por mes

create table if not exists ai_usage(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  user_id uuid references auth.users,
  model text, input_tokens int, output_tokens int,
  created_at timestamptz default now());
create index if not exists ai_usage_company_idx on ai_usage(company_id, created_at desc);
alter table ai_usage enable row level security;
drop policy if exists ai_sel on ai_usage;
create policy ai_sel on ai_usage for select using(company_id=my_company() and is_admin());
-- Solo la función (service role) inserta; los usuarios no pueden alterar su consumo.

-- Los admins no deben poder subirse su propio límite ni plan desde la API:
-- Los admins solo pueden editar el nombre de su empresa (no su plan ni su límite de IA):
revoke update on companies from authenticated;
grant update(name) on companies to authenticated;
