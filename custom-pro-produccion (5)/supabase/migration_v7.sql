-- Custom Pro v7: Proveedores por provincia (con catálogos), Inventario en tiempo real y Cronograma de obra ligado a Pendientes.
-- Requiere haber corrido migration_v6.sql (o schema.sql actual). Ejecuta una vez en el SQL Editor. Es seguro repetirla.

-- ---------- Proveedores: los ve todo el equipo; solo el administrador los edita ----------
create table if not exists suppliers(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  province text not null check (province in ('AB','BC','MB','NB','NL','NS','NT','NU','ON','PE','QC','SK','YT')),
  city text check (city is null or char_length(city) <= 80),
  phone text check (phone is null or char_length(phone) <= 40),
  email text check (email is null or char_length(email) <= 120),
  website text check (website is null or char_length(website) <= 200),
  categories text check (categories is null or char_length(categories) <= 200),
  notes text check (notes is null or char_length(notes) <= 500),
  created_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now());
create index if not exists suppliers_company on suppliers(company_id, province);
alter table suppliers enable row level security;
drop policy if exists sp_sel on suppliers; drop policy if exists sp_ins on suppliers; drop policy if exists sp_upd on suppliers; drop policy if exists sp_del on suppliers;
create policy sp_sel on suppliers for select using(company_id=my_company());
create policy sp_ins on suppliers for insert with check(company_id=my_company() and is_admin() and company_ok());
create policy sp_upd on suppliers for update using(company_id=my_company() and is_admin() and company_ok()) with check(company_id=my_company());
create policy sp_del on suppliers for delete using(company_id=my_company() and is_admin());

-- Catálogos: precios por proveedor. Solo administrador (los precios no los ven los operadores).
create table if not exists supplier_items(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  supplier_id uuid not null references suppliers on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  unit text check (unit is null or char_length(unit) <= 30),
  sku text check (sku is null or char_length(sku) <= 60),
  price_cents bigint not null check (price_cents >= 0 and price_cents <= 100000000),
  updated_at timestamptz not null default now());
create index if not exists supplier_items_sup on supplier_items(supplier_id);
create index if not exists supplier_items_company on supplier_items(company_id);
alter table supplier_items enable row level security;
drop policy if exists si_sel on supplier_items; drop policy if exists si_ins on supplier_items; drop policy if exists si_upd on supplier_items; drop policy if exists si_del on supplier_items;
create policy si_sel on supplier_items for select using(company_id=my_company() and is_admin());
create policy si_ins on supplier_items for insert with check(company_id=my_company() and is_admin() and company_ok());
create policy si_upd on supplier_items for update using(company_id=my_company() and is_admin() and company_ok()) with check(company_id=my_company());
create policy si_del on supplier_items for delete using(company_id=my_company() and is_admin());

create or replace function supplier_items_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' then new.company_id:=old.company_id; new.supplier_id:=old.supplier_id; end if;
  if not exists(select 1 from suppliers where id=new.supplier_id and company_id=new.company_id) then
    raise exception 'El proveedor no pertenece a tu empresa';
  end if;
  new.updated_at:=now();
  return new;
end $$;
drop trigger if exists supplier_items_guard on supplier_items;
create trigger supplier_items_guard before insert or update on supplier_items for each row execute function supplier_items_guard();

-- ---------- Inventario ----------
-- Las existencias (qty) SOLO cambian por movimientos: así dos personas a la vez no se pisan.
create table if not exists stock_items(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  unit text check (unit is null or char_length(unit) <= 30),
  location text check (location is null or char_length(location) <= 80),   -- bodega, camión, etc.
  qty numeric(14,3) not null default 0 check (qty >= 0),
  min_qty numeric(14,3) not null default 0 check (min_qty >= 0),
  created_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now());
create index if not exists stock_items_company on stock_items(company_id);
alter table stock_items enable row level security;
drop policy if exists st_sel on stock_items; drop policy if exists st_ins on stock_items; drop policy if exists st_upd on stock_items; drop policy if exists st_del on stock_items;
create policy st_sel on stock_items for select using(company_id=my_company());
create policy st_ins on stock_items for insert with check(company_id=my_company() and is_admin() and company_ok());
create policy st_upd on stock_items for update using(company_id=my_company() and is_admin() and company_ok()) with check(company_id=my_company());
create policy st_del on stock_items for delete using(company_id=my_company() and is_admin());

create table if not exists stock_moves(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  item_id uuid not null references stock_items on delete cascade,
  delta numeric(14,3) not null check (delta <> 0),
  reason text not null check (reason in ('in','out','adjust')),
  project_id uuid references projects on delete set null,
  note text check (note is null or char_length(note) <= 200),
  created_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now());
create index if not exists stock_moves_item on stock_moves(item_id, created_at desc);
alter table stock_moves enable row level security;
drop policy if exists sm_sel on stock_moves; drop policy if exists sm_ins on stock_moves;
create policy sm_sel on stock_moves for select using(company_id=my_company());
create policy sm_ins on stock_moves for insert with check(company_id=my_company() and created_by=auth.uid() and company_ok());
-- (sin políticas de update/delete: el historial no se edita)

create or replace function stock_items_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then
    new.qty:=0;                       -- se crea en cero; las entradas se registran como movimiento
  else
    new.company_id:=old.company_id; new.created_by:=old.created_by; new.created_at:=old.created_at;
    if new.qty is distinct from old.qty and coalesce(current_setting('app.stock_move',true),'')<>'on' then
      raise exception 'Las existencias solo cambian con un movimiento';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists stock_items_guard on stock_items;
create trigger stock_items_guard before insert or update on stock_items for each row execute function stock_items_guard();

create or replace function stock_moves_apply() returns trigger language plpgsql security definer set search_path=public as $$
declare q numeric;
begin
  if not exists(select 1 from stock_items where id=new.item_id and company_id=new.company_id) then
    raise exception 'El artículo no pertenece a tu empresa';
  end if;
  if new.project_id is not null and not exists(select 1 from projects where id=new.project_id and company_id=new.company_id) then
    raise exception 'La obra no pertenece a tu empresa';
  end if;
  if new.reason='in' and new.delta<0 then raise exception 'Una entrada debe ser positiva'; end if;
  if new.reason='out' and new.delta>0 then raise exception 'Una salida debe ser negativa'; end if;
  if new.reason='adjust' and not is_admin() then raise exception 'Solo el administrador ajusta el inventario'; end if;
  perform set_config('app.stock_move','on',true);
  update stock_items set qty=qty+new.delta where id=new.item_id returning qty into q;   -- bloquea la fila: serializa a dos usuarios
  if q<0 then raise exception 'Existencias insuficientes'; end if;
  return new;
end $$;
drop trigger if exists stock_moves_apply on stock_moves;
create trigger stock_moves_apply before insert on stock_moves for each row execute function stock_moves_apply();

-- ---------- Cronograma: fases por obra; las tareas se ligan a una fase ----------
create table if not exists schedule_phases(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  project_id uuid not null references projects on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  start_date date not null,
  end_date date not null,
  created_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now(),
  check (end_date >= start_date));
create index if not exists schedule_phases_project on schedule_phases(project_id, start_date);
alter table schedule_phases enable row level security;
drop policy if exists ph_sel on schedule_phases; drop policy if exists ph_ins on schedule_phases; drop policy if exists ph_upd on schedule_phases; drop policy if exists ph_del on schedule_phases;
create policy ph_sel on schedule_phases for select using(company_id=my_company());
create policy ph_ins on schedule_phases for insert with check(company_id=my_company() and is_admin() and company_ok());
create policy ph_upd on schedule_phases for update using(company_id=my_company() and is_admin() and company_ok()) with check(company_id=my_company());
create policy ph_del on schedule_phases for delete using(company_id=my_company() and is_admin());

create or replace function schedule_phases_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' then new.company_id:=old.company_id; new.project_id:=old.project_id; new.created_by:=old.created_by; new.created_at:=old.created_at; end if;
  if not exists(select 1 from projects where id=new.project_id and company_id=new.company_id) then
    raise exception 'La obra no pertenece a tu empresa';
  end if;
  return new;
end $$;
drop trigger if exists schedule_phases_guard on schedule_phases;
create trigger schedule_phases_guard before insert or update on schedule_phases for each row execute function schedule_phases_guard();

alter table tasks add column if not exists phase_id uuid references schedule_phases on delete set null;
create index if not exists tasks_phase on tasks(phase_id);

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
  if new.phase_id is not null and not exists(select 1 from schedule_phases where id=new.phase_id and company_id=new.company_id and project_id is not distinct from new.project_id) then
    raise exception 'La fase no pertenece a esa obra';
  end if;
  if new.status='done' then
    if tg_op='INSERT' or old.status is distinct from 'done' then new.done_by:=coalesce(auth.uid(),new.done_by); new.done_at:=now();
    else new.done_by:=old.done_by; new.done_at:=old.done_at; end if;
  else new.done_by:=null; new.done_at:=null; end if;
  return new;
end $$;

-- ---------- Tiempo real (si la publicación existe en tu proyecto) ----------
do $$
declare t text;
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    foreach t in array array['stock_items','stock_moves','tasks','schedule_phases'] loop
      if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
