-- =====================================================================
--  WODIA · Box conectado — instalación en Supabase
--  Cómo usarlo: Supabase › SQL Editor › New query › pega todo › «Run».
--  Se puede volver a ejecutar sin perder datos.
-- =====================================================================

-- ---------- 1. Tablas ----------

-- Cada gimnasio (box). El código es lo que el coach da a sus alumnos.
create table if not exists public.boxes (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(nombre) between 2 and 60),
  codigo      text not null unique check (codigo ~ '^[A-Z0-9]{5,20}$'),
  creado_por  uuid references auth.users(id) on delete set null,
  creado      timestamptz not null default now()
);

-- Quién está en cada box y si es coach o alumno.
create table if not exists public.miembros (
  box_id   uuid not null references public.boxes(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  rol      text not null default 'alumno' check (rol in ('coach', 'alumno')),
  nombre   text not null check (char_length(nombre) between 1 and 40),
  creado   timestamptz not null default now(),
  primary key (box_id, user_id)
);
create index if not exists miembros_user on public.miembros (user_id);

-- Los entrenos que el coach publica en el box.
create table if not exists public.wods (
  box_id       uuid not null references public.boxes(id) on delete cascade,
  id           text not null check (char_length(id) between 1 and 120),
  fecha        date not null,
  sesion       jsonb not null check (pg_column_size(sesion) < 200000),
  autor        uuid default auth.uid() references auth.users(id) on delete set null,
  actualizado  timestamptz not null default now(),
  primary key (box_id, id)
);
create index if not exists wods_fecha on public.wods (box_id, fecha);

-- El resultado de cada alumno en cada bloque de un WOD (para el ranking).
create table if not exists public.resultados (
  box_id       uuid not null,
  wod_id       text not null,
  bloque       smallint not null check (bloque between 0 and 19),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  valor        text not null check (char_length(valor) between 1 and 40),
  rx           boolean not null default true,
  actualizado  timestamptz not null default now(),
  primary key (box_id, wod_id, bloque, user_id),
  foreign key (box_id, wod_id) references public.wods (box_id, id) on delete cascade
);

-- El diario personal de cada uno (sesiones, ejercicios propios y marcas).
create table if not exists public.diario (
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  col          text not null check (col in ('sesiones', 'ejercicios', 'marcas')),
  id           text not null check (char_length(id) between 1 and 120),
  data         jsonb not null check (pg_column_size(data) < 200000),
  actualizado  timestamptz not null default now(),
  primary key (user_id, col, id)
);

-- ---------- 2. Fecha de última modificación ----------
create or replace function public.tocar_actualizado() returns trigger
language plpgsql set search_path = public as $$
begin new.actualizado := now(); return new; end $$;

drop trigger if exists wods_act on public.wods;
create trigger wods_act before update on public.wods for each row execute function public.tocar_actualizado();
drop trigger if exists resultados_act on public.resultados;
create trigger resultados_act before update on public.resultados for each row execute function public.tocar_actualizado();
drop trigger if exists diario_act on public.diario;
create trigger diario_act before update on public.diario for each row execute function public.tocar_actualizado();

-- ---------- 3. Ayudantes ----------
create or replace function public.es_miembro(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros m where m.box_id = b and m.user_id = auth.uid());
$$;
create or replace function public.es_coach(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros m where m.box_id = b and m.user_id = auth.uid() and m.rol = 'coach');
$$;
create or replace function public.wodia_codigo(t text) returns text
language sql immutable set search_path = public as $$
  select upper(regexp_replace(coalesce(t, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- ---------- 4. Quién puede ver y cambiar qué ----------
alter table public.boxes      enable row level security;
alter table public.miembros   enable row level security;
alter table public.wods       enable row level security;
alter table public.resultados enable row level security;
alter table public.diario     enable row level security;

-- Boxes y miembros: solo los ve quien está en el box. Se cambian con las funciones de abajo.
drop policy if exists boxes_ver on public.boxes;
create policy boxes_ver on public.boxes for select to authenticated using (public.es_miembro(id));
drop policy if exists miembros_ver on public.miembros;
create policy miembros_ver on public.miembros for select to authenticated using (public.es_miembro(box_id));

-- WODs: los ven los del box; solo los coaches los publican, cambian o quitan.
drop policy if exists wods_ver on public.wods;
create policy wods_ver on public.wods for select to authenticated using (public.es_miembro(box_id));
drop policy if exists wods_crear on public.wods;
create policy wods_crear on public.wods for insert to authenticated with check (public.es_coach(box_id));
drop policy if exists wods_cambiar on public.wods;
create policy wods_cambiar on public.wods for update to authenticated using (public.es_coach(box_id)) with check (public.es_coach(box_id));
drop policy if exists wods_quitar on public.wods;
create policy wods_quitar on public.wods for delete to authenticated using (public.es_coach(box_id));

-- Resultados: los ven los del box; cada uno apunta y cambia el suyo; el coach puede borrar.
drop policy if exists res_ver on public.resultados;
create policy res_ver on public.resultados for select to authenticated using (public.es_miembro(box_id));
drop policy if exists res_crear on public.resultados;
create policy res_crear on public.resultados for insert to authenticated
  with check (user_id = auth.uid() and public.es_miembro(box_id));
drop policy if exists res_cambiar on public.resultados;
create policy res_cambiar on public.resultados for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.es_miembro(box_id));
drop policy if exists res_quitar on public.resultados;
create policy res_quitar on public.resultados for delete to authenticated
  using (user_id = auth.uid() or public.es_coach(box_id));

-- Diario: cada uno solo ve y cambia el suyo.
drop policy if exists diario_mio on public.diario;
create policy diario_mio on public.diario for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- 5. Acciones del box ----------

-- Crear un box (quien lo crea queda como coach).
create or replace function public.crear_box(p_nombre text, p_codigo text, p_mi_nombre text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c text := public.wodia_codigo(p_codigo);
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'nombre_box_corto'; end if;
  if char_length(trim(coalesce(p_mi_nombre, ''))) < 1 then raise exception 'falta_nombre'; end if;
  if c !~ '^[A-Z0-9]{5,20}$' then raise exception 'codigo_no_valido'; end if;
  if exists (select 1 from public.boxes where codigo = c) then raise exception 'codigo_ocupado'; end if;
  insert into public.boxes (nombre, codigo, creado_por) values (left(trim(p_nombre), 60), c, auth.uid()) returning * into b;
  insert into public.miembros (box_id, user_id, rol, nombre) values (b.id, auth.uid(), 'coach', left(trim(p_mi_nombre), 40));
  return b;
end $$;

-- Unirse a un box con su código.
create or replace function public.unirse_box(p_codigo text, p_mi_nombre text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if char_length(trim(coalesce(p_mi_nombre, ''))) < 1 then raise exception 'falta_nombre'; end if;
  select * into b from public.boxes where codigo = public.wodia_codigo(p_codigo);
  if not found then raise exception 'codigo_no_existe'; end if;
  insert into public.miembros (box_id, user_id, rol, nombre) values (b.id, auth.uid(), 'alumno', left(trim(p_mi_nombre), 40))
  on conflict (box_id, user_id) do update set nombre = excluded.nombre;
  return b;
end $$;

-- Cambiar mi nombre en el box.
create or replace function public.mi_nombre(p_box uuid, p_nombre text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(coalesce(p_nombre, ''))) < 1 then raise exception 'falta_nombre'; end if;
  update public.miembros set nombre = left(trim(p_nombre), 40) where box_id = p_box and user_id = auth.uid();
end $$;

-- El coach hace coach (o alumno) a otro miembro. Siempre queda al menos un coach.
create or replace function public.cambiar_rol(p_box uuid, p_user uuid, p_rol text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if p_rol not in ('coach', 'alumno') then raise exception 'rol_no_valido'; end if;
  if p_rol = 'alumno' and not exists (select 1 from public.miembros where box_id = p_box and rol = 'coach' and user_id <> p_user) then
    raise exception 'ultimo_coach';
  end if;
  update public.miembros set rol = p_rol where box_id = p_box and user_id = p_user;
end $$;

-- Salir del box (uno mismo) o quitar a alguien (el coach). Siempre queda al menos un coach.
create or replace function public.quitar_miembro(p_box uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if p_user <> auth.uid() and not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if exists (select 1 from public.miembros where box_id = p_box and user_id = p_user and rol = 'coach')
     and not exists (select 1 from public.miembros where box_id = p_box and rol = 'coach' and user_id <> p_user) then
    raise exception 'ultimo_coach';
  end if;
  delete from public.resultados where box_id = p_box and user_id = p_user;
  delete from public.miembros where box_id = p_box and user_id = p_user;
end $$;

-- El coach cambia el nombre o el código del box.
create or replace function public.editar_box(p_box uuid, p_nombre text, p_codigo text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c text := public.wodia_codigo(p_codigo);
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'nombre_box_corto'; end if;
  if c !~ '^[A-Z0-9]{5,20}$' then raise exception 'codigo_no_valido'; end if;
  if exists (select 1 from public.boxes where codigo = c and id <> p_box) then raise exception 'codigo_ocupado'; end if;
  update public.boxes set nombre = left(trim(p_nombre), 60), codigo = c where id = p_box returning * into b;
  return b;
end $$;

-- Solo las personas con sesión iniciada pueden usar las acciones y las comprobaciones.
revoke execute on function public.es_miembro(uuid) from public, anon;
revoke execute on function public.es_coach(uuid) from public, anon;
grant execute on function public.es_miembro(uuid) to authenticated;
grant execute on function public.es_coach(uuid) to authenticated;
revoke execute on function public.crear_box(text, text, text) from public, anon;
revoke execute on function public.unirse_box(text, text) from public, anon;
revoke execute on function public.mi_nombre(uuid, text) from public, anon;
revoke execute on function public.cambiar_rol(uuid, uuid, text) from public, anon;
revoke execute on function public.quitar_miembro(uuid, uuid) from public, anon;
revoke execute on function public.editar_box(uuid, text, text) from public, anon;
grant execute on function public.crear_box(text, text, text) to authenticated;
grant execute on function public.unirse_box(text, text) to authenticated;
grant execute on function public.mi_nombre(uuid, text) to authenticated;
grant execute on function public.cambiar_rol(uuid, uuid, text) to authenticated;
grant execute on function public.quitar_miembro(uuid, uuid) to authenticated;
grant execute on function public.editar_box(uuid, text, text) to authenticated;

-- Listo. Si ves «Success. No rows returned», está todo instalado.
