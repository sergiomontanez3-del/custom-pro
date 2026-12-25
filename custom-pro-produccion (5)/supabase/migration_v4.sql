-- Custom Pro v4: nómina (solo administradores). Ejecuta una vez en el SQL Editor de Supabase.
alter table companies add column if not exists payroll jsonb not null default '{}';

create table if not exists employees(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  name text not null,
  role text,
  rate numeric not null default 0,          -- tarifa por hora
  tax_pct numeric not null default 15,      -- retención estimada de impuesto sobre la renta (%)
  ytd_gross numeric not null default 0,     -- acumulado del año antes de empezar a usar la app (opcional)
  ytd_cpp numeric not null default 0,
  ytd_ei numeric not null default 0,
  active boolean not null default true,
  created_at timestamptz default now());
-- NOTA: no guardes números de seguro social (SIN) en esta app.

create table if not exists time_entries(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  employee_id uuid not null references employees on delete cascade,
  week_start date not null,
  hours jsonb not null default '[0,0,0,0,0,0,0]',
  extra numeric not null default 0,         -- bonos / otros ingresos
  ded numeric not null default 0,           -- otras deducciones
  job text,
  updated_at timestamptz default now(),
  unique(employee_id, week_start));
create index if not exists time_entries_co on time_entries(company_id, week_start);

alter table employees enable row level security;
alter table time_entries enable row level security;
drop policy if exists emp_all on employees;
drop policy if exists te_all on time_entries;
create policy emp_all on employees for all using(company_id=my_company() and is_admin()) with check(company_id=my_company() and is_admin());
create policy te_all on time_entries for all using(company_id=my_company() and is_admin()) with check(company_id=my_company() and is_admin());

-- El administrador puede editar el nombre de su empresa y sus parámetros de nómina (no su plan ni su límite de IA).
revoke update on companies from authenticated;
grant update(name, payroll) on companies to authenticated;
