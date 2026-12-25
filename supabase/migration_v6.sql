-- Custom Pro v6: Pendientes (trabajo por terminar, materiales por llevar y por comprar) y Cobros (clientes por cobrar).
-- Ejecuta una vez en el SQL Editor de Supabase. Es seguro repetirla.

-- ---------- Pendientes: los usa todo el equipo de la empresa ----------
create table if not exists tasks(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  project_id uuid references projects on delete set null,
  project_name text,                                   -- nombre de la obra al crear (se conserva si la obra se borra)
  kind text not null check (kind in ('work','deliver','buy')),   -- trabajo por terminar | material por llevar | material por comprar
  title text not null check (char_length(title) between 1 and 200),
  qty numeric check (qty is null or qty >= 0),
  unit text,
  material_key text,
  due_date date,
  assigned_to uuid references auth.users on delete set null,     -- null = todo el equipo
  notes text check (notes is null or char_length(notes) <= 1000),
  status text not null default 'open' check (status in ('open','done')),
  created_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now(),
  done_by uuid references auth.users,
  done_at timestamptz);
create index if not exists tasks_company_status on tasks(company_id, status, due_date);
alter table tasks enable row level security;
drop policy if exists tk_sel on tasks; drop policy if exists tk_ins on tasks; drop policy if exists tk_upd on tasks; drop policy if exists tk_del on tasks;
create policy tk_sel on tasks for select using(company_id=my_company());
create policy tk_ins on tasks for insert with check(company_id=my_company() and created_by=auth.uid() and company_ok());
create policy tk_upd on tasks for update using(company_id=my_company() and company_ok()) with check(company_id=my_company());
create policy tk_del on tasks for delete using(company_id=my_company() and (is_admin() or created_by=auth.uid()));

-- ---------- Cobros: dinero, solo administradores ----------
create table if not exists receivables(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  project_id uuid references projects on delete set null,
  project_name text,
  client text not null check (char_length(client) between 1 and 200),
  contact text check (contact is null or char_length(contact) <= 200),    -- correo o teléfono para el recordatorio (opcional)
  concept text check (concept is null or char_length(concept) <= 200),
  amount numeric(12,2) not null check (amount >= 0),
  due_date date,
  payments jsonb not null default '[]',               -- [{date:'2026-12-20', amount:500, note:''}]
  note text check (note is null or char_length(note) <= 1000),
  created_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now());
create index if not exists receivables_company on receivables(company_id, due_date);
alter table receivables enable row level security;
drop policy if exists rc_sel on receivables; drop policy if exists rc_ins on receivables; drop policy if exists rc_upd on receivables; drop policy if exists rc_del on receivables;
create policy rc_sel on receivables for select using(company_id=my_company() and is_admin());
create policy rc_ins on receivables for insert with check(company_id=my_company() and is_admin() and company_ok());
create policy rc_upd on receivables for update using(company_id=my_company() and is_admin() and company_ok()) with check(company_id=my_company() and is_admin());
create policy rc_del on receivables for delete using(company_id=my_company() and is_admin());

-- ---------- v6.1: blindaje de Pendientes y Cobros (no confiar solo en la pantalla) ----------
-- Nadie puede cambiar de empresa ni de autor una tarea; la obra y la persona asignada deben ser de la misma
-- empresa; y quién completó y cuándo lo pone el servidor, no el navegador.
create or replace function tasks_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' then
    new.company_id:=old.company_id; new.created_by:=old.created_by; new.created_at:=old.created_at;
  end if;
  if new.project_id is not null and not exists(select 1 from projects where id=new.project_id and company_id=new.company_id) then
    raise exception 'La obra no pertenece a tu empresa';
  end if;
  if new.assigned_to is not null and not exists(select 1 from profiles where id=new.assigned_to and company_id=new.company_id) then
    raise exception 'La persona asignada no pertenece a tu empresa';
  end if;
  if new.status='done' then
    if tg_op='INSERT' or old.status is distinct from 'done' then new.done_by:=coalesce(auth.uid(),new.done_by); new.done_at:=now();
    else new.done_by:=old.done_by; new.done_at:=old.done_at; end if;
  else new.done_by:=null; new.done_at:=null; end if;
  return new;
end $$;
drop trigger if exists tasks_guard on tasks;
create trigger tasks_guard before insert or update on tasks for each row execute function tasks_guard();

create or replace function receivables_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' then new.company_id:=old.company_id; new.created_by:=old.created_by; new.created_at:=old.created_at; end if;
  if new.project_id is not null and not exists(select 1 from projects where id=new.project_id and company_id=new.company_id) then
    raise exception 'La obra no pertenece a tu empresa';
  end if;
  if jsonb_typeof(new.payments)<>'array' or jsonb_array_length(new.payments)>500 then raise exception 'Pagos inválidos'; end if;
  return new;
end $$;
drop trigger if exists receivables_guard on receivables;
create trigger receivables_guard before insert or update on receivables for each row execute function receivables_guard();
