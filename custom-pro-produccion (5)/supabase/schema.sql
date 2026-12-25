-- Custom Pro · esquema v2 (instalación nueva)
-- Pegar completo en Supabase > SQL Editor > Run.
-- ¿Ya tenías la v1 en uso? Ejecuta mejor supabase/migration_v2.sql (conserva tus datos).

create extension if not exists pgcrypto;

create table companies(
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'free',
  invite_code text unique default upper(substr(md5(random()::text||clock_timestamp()::text),1,8)),
  created_at timestamptz default now());

create table profiles(
  id uuid primary key references auth.users on delete cascade,
  company_id uuid not null references companies on delete cascade,
  full_name text,
  email text,
  role text not null default 'operator' check(role in('admin','operator')),
  created_at timestamptz default now());

create table materials(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  key text not null, sku text, name_es text not null, name_en text not null,
  unit text, supplier text, price numeric(10,2) default 0, stage int default 0,
  unique(company_id,key));

create table tools(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  name text not null, status text default 'in' check(status in('in','out')),
  holder text, updated_at timestamptz default now());

create table tool_movements(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  tool_id uuid references tools on delete cascade,
  user_id uuid references auth.users,
  who text,
  action text check(action in('in','out')),
  created_at timestamptz default now());

create table projects(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  name text not null, data jsonb default '{}',
  created_by uuid references auth.users,
  updated_at timestamptz default now());

create table budgets(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  project_id uuid references projects on delete cascade,
  province text, labor_pct numeric, margin_pct numeric, subtotal numeric, total numeric,
  lines jsonb, created_at timestamptz default now());

create index on profiles(company_id);
create index on materials(company_id);
create index on tools(company_id);
create index on tool_movements(company_id, created_at desc);
create index on projects(company_id, updated_at desc);

-- ---------- Funciones auxiliares ----------
create function my_company() returns uuid language sql stable security definer set search_path=public as
$$select company_id from profiles where id=auth.uid()$$;

create function is_admin() returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from profiles where id=auth.uid() and role='admin')$$;

-- Alta automática:
--  · sin invite_code  → crea una empresa nueva y el usuario es admin
--  · con invite_code  → se une como operador; si el código NO existe, el registro se rechaza
--    (en la v1 un código mal escrito creaba por error una empresa nueva con permisos de admin)
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare cid uuid; r text:='operator'; code text:=nullif(trim(new.raw_user_meta_data->>'invite_code'),'');
begin
  if code is not null then
    select id into cid from companies where upper(invite_code)=upper(code);
    if cid is null then raise exception 'Código de invitación inválido / Invalid invite code'; end if;
  else
    insert into companies(name) values(coalesce(nullif(trim(new.raw_user_meta_data->>'company_name'),''),'Mi empresa')) returning id into cid;
    r:='admin';
  end if;
  insert into profiles(id,company_id,role,full_name,email)
    values(new.id,cid,r,nullif(trim(new.raw_user_meta_data->>'full_name'),''),new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- El admin puede invalidar el código actual y generar uno nuevo.
create function rotate_invite() returns text language plpgsql security definer set search_path=public as $$
declare c text:=upper(substr(md5(random()::text||clock_timestamp()::text),1,8));
begin
  if not is_admin() then raise exception 'Solo administradores / Admins only'; end if;
  update companies set invite_code=c where id=my_company();
  return c;
end $$;

-- Los operadores pueden retirar/devolver herramientas, pero no renombrarlas ni moverlas de empresa.
create function tools_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() and (new.name<>old.name or new.company_id<>old.company_id) then
    raise exception 'Solo el administrador puede editar herramientas / Admins only';
  end if;
  return new;
end $$;
create trigger tools_guard before update on tools for each row execute function tools_guard();

-- Nadie puede quitarse el rol de admin a sí mismo ni dejar la empresa sin administrador.
create function profiles_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.company_id<>old.company_id then raise exception 'No se puede cambiar de empresa / Cannot change company'; end if;
  if old.role='admin' and new.role<>'admin' and not exists(select 1 from profiles where company_id=old.company_id and role='admin' and id<>old.id) then
    raise exception 'La empresa necesita al menos un administrador / Company needs at least one admin';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on profiles for each row execute function profiles_guard();

-- ---------- Seguridad por filas (RLS) ----------
alter table companies enable row level security; alter table profiles enable row level security;
alter table materials enable row level security; alter table tools enable row level security;
alter table tool_movements enable row level security; alter table projects enable row level security;
alter table budgets enable row level security;

create policy c_sel on companies for select using(id=my_company());
create policy c_upd on companies for update using(id=my_company() and is_admin());
create policy p_sel on profiles for select using(company_id=my_company());
create policy p_upd on profiles for update using(company_id=my_company() and is_admin()) with check(company_id=my_company());

-- Materiales CON precios: solo administradores (en la v1 los operadores podían leer los precios por la API).
create policy m_all on materials for all using(company_id=my_company() and is_admin()) with check(company_id=my_company() and is_admin());

-- Vista para operadores: el mismo catálogo, sin precio ni proveedor.
create view materials_basic as
  select id,company_id,key,sku,name_es,name_en,unit,stage from materials where company_id=my_company();
grant select on materials_basic to authenticated;

create policy t_sel on tools for select using(company_id=my_company());
create policy t_ins on tools for insert with check(company_id=my_company() and is_admin());
create policy t_upd on tools for update using(company_id=my_company()) with check(company_id=my_company());
create policy t_del on tools for delete using(company_id=my_company() and is_admin());
create policy tm_sel on tool_movements for select using(company_id=my_company());
create policy tm_ins on tool_movements for insert with check(company_id=my_company() and user_id=auth.uid());
create policy pr_sel on projects for select using(company_id=my_company());
create policy pr_all on projects for all using(company_id=my_company() and is_admin()) with check(company_id=my_company() and is_admin());
create policy b_all on budgets for all using(company_id=my_company() and is_admin()) with check(company_id=my_company() and is_admin());

-- Los admins solo pueden editar el nombre de su empresa (no su plan):
revoke update on companies from authenticated;
grant update(name) on companies to authenticated;

-- ---------- Nómina (v4) ----------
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

-- El administrador puede editar el nombre de su empresa y sus parámetros de nómina (no su plan).
revoke update on companies from authenticated;
grant update(name, payroll) on companies to authenticated;

-- ---------- Suscripciones, prueba gratis y comentarios (v5) ----------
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


-- ===== v6: Pendientes y Cobros =====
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
