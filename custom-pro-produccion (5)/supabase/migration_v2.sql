-- Custom Pro · migración v1 → v2 (conserva tus datos)
-- Pegar completo en Supabase > SQL Editor > Run. Es seguro ejecutarla una sola vez.

-- 1) Columnas nuevas
alter table profiles add column if not exists email text;
alter table tool_movements add column if not exists who text;
update profiles p set email=u.email from auth.users u where u.id=p.id and p.email is null;

-- 2) Índices
create index if not exists profiles_company_idx on profiles(company_id);
create index if not exists materials_company_idx on materials(company_id);
create index if not exists tools_company_idx on tools(company_id);
create index if not exists tool_movements_company_idx on tool_movements(company_id, created_at desc);
create index if not exists projects_company_idx on projects(company_id, updated_at desc);

-- 3) Alta de usuarios: un código de invitación inválido ahora se rechaza (antes creaba una empresa nueva con rol admin)
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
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

-- 4) Regenerar código de invitación
create or replace function rotate_invite() returns text language plpgsql security definer set search_path=public as $$
declare c text:=upper(substr(md5(random()::text||clock_timestamp()::text),1,8));
begin
  if not is_admin() then raise exception 'Solo administradores / Admins only'; end if;
  update companies set invite_code=c where id=my_company();
  return c;
end $$;

-- 5) Guardas: operadores no renombran herramientas; siempre queda al menos un admin
create or replace function tools_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() and (new.name<>old.name or new.company_id<>old.company_id) then
    raise exception 'Solo el administrador puede editar herramientas / Admins only';
  end if;
  return new;
end $$;
drop trigger if exists tools_guard on tools;
create trigger tools_guard before update on tools for each row execute function tools_guard();

create or replace function profiles_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.company_id<>old.company_id then raise exception 'No se puede cambiar de empresa / Cannot change company'; end if;
  if old.role='admin' and new.role<>'admin' and not exists(select 1 from profiles where company_id=old.company_id and role='admin' and id<>old.id) then
    raise exception 'La empresa necesita al menos un administrador / Company needs at least one admin';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on profiles;
create trigger profiles_guard before update on profiles for each row execute function profiles_guard();

-- 6) Precios solo para administradores + vista sin precios para operadores
drop policy if exists m_sel on materials;
create or replace view materials_basic as
  select id,company_id,key,sku,name_es,name_en,unit,stage from materials where company_id=my_company();
grant select on materials_basic to authenticated;

drop policy if exists p_upd on profiles;
create policy p_upd on profiles for update using(company_id=my_company() and is_admin()) with check(company_id=my_company());
