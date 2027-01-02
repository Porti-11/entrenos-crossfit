-- =====================================================================
--  WODIA · Box conectado — instalación en Supabase (versión 31)
--  Cómo usarlo: Supabase › SQL Editor › New query › pega todo › «Run».
--  Se puede volver a ejecutar sin perder datos.
--
--  Quién hace qué:
--   · Administrador (el dueño de Wodia): da de alta los boxes y dice quién es coach (por correo).
--   · Coach: publica los entrenos y acepta a los alumnos que piden entrar.
--   · Alumno: pide entrar con el código del box; cuando el coach le acepta ve los entrenos.
--  Para hacerte administrador (una vez):
--     insert into public.admins (email) values ('tu@correo.com');
-- =====================================================================

-- ---------- 1. Tablas ----------

create table if not exists public.boxes (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(nombre) between 2 and 60),
  codigo      text not null unique check (codigo ~ '^[A-Z0-9]{5,20}$'),
  creado_por  uuid references auth.users(id) on delete set null,
  creado      timestamptz not null default now()
);
-- v26: el administrador puede poner un box en pausa (p. ej. si deja de pagar): sus miembros no pueden usarlo hasta que lo reactive
alter table public.boxes add column if not exists pausado boolean not null default false;
alter table public.boxes add column if not exists pausado_en timestamptz;

-- rol: coach, alumno o pendiente (ha pedido entrar y espera a que el coach le acepte)
create table if not exists public.miembros (
  box_id   uuid not null references public.boxes(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  rol      text not null default 'pendiente',
  nombre   text not null check (char_length(nombre) between 1 and 40),
  creado   timestamptz not null default now(),
  primary key (box_id, user_id)
);
alter table public.miembros drop constraint if exists miembros_rol_check;
alter table public.miembros add constraint miembros_rol_check check (rol in ('coach', 'alumno', 'pendiente'));
alter table public.miembros alter column rol set default 'pendiente';
create index if not exists miembros_user on public.miembros (user_id);

-- Administradores de Wodia (por correo)
create table if not exists public.admins (
  email  text primary key check (email = lower(email))
);

-- Coaches dados de alta por correo que todavía no han entrado
create table if not exists public.invitaciones (
  box_id  uuid not null references public.boxes(id) on delete cascade,
  email   text not null check (email = lower(email) and email like '%_@_%'),
  creado  timestamptz not null default now(),
  primary key (box_id, email)
);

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
-- Desde cuándo ven los alumnos cada entreno: 24 h antes de su primera clase (hora de España)
alter table public.wods add column if not exists visible_desde timestamptz;

-- Horario fijo de cada box: cada semana se repiten estas clases (dia 1 = lunes … 7 = domingo)
create table if not exists public.horario (
  id      uuid primary key default gen_random_uuid(),
  box_id  uuid not null references public.boxes(id) on delete cascade,
  dia     smallint not null check (dia between 1 and 7),
  disc    text not null check (char_length(disc) between 1 and 30),
  nombre  text not null default '' check (char_length(nombre) <= 40),
  inicio  time not null,
  fin     time not null check (fin > inicio),
  creado  timestamptz not null default now()
);
create index if not exists horario_box on public.horario (box_id, dia, inicio);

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
-- (v21) el resultado por casillas según cómo se puntúa el bloque (tiempo, rondas + reps, kilos…), para ordenar bien el ranking
alter table public.resultados add column if not exists det jsonb check (det is null or (jsonb_typeof(det) = 'object' and pg_column_size(det) < 600));

-- El diario personal de cada uno (sesiones, ejercicios propios y marcas).
-- (se llamaba «diario»; la versión 3 usa «entrenos»)
drop table if exists public.diario;
create table if not exists public.entrenos (
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  col          text not null check (col in ('sesiones', 'ejercicios', 'marcas', 'favoritos')),
  id           text not null check (char_length(id) between 1 and 120),
  data         jsonb not null check (pg_column_size(data) < 200000),
  actualizado  timestamptz not null default now(),
  primary key (user_id, col, id)
);
-- v25: también los ejercicios favoritos de cada uno
alter table public.entrenos drop constraint if exists entrenos_col_check;
alter table public.entrenos add constraint entrenos_col_check check (col in ('sesiones', 'ejercicios', 'marcas', 'favoritos'));

-- Perfil de cada uno: nombre, apellidos, sexo (para separar el ranking) y foto pequeña.
-- Los compañeros del box ven «Nombre I.» y la foto; los apellidos completos solo los ve su coach.
create table if not exists public.perfiles (
  user_id      uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  nombre       text not null default '' check (char_length(nombre) <= 40),
  apellidos    text not null default '' check (char_length(apellidos) <= 60),
  sexo         text not null default '' check (sexo in ('', 'f', 'm')),
  foto         text check (foto is null or (char_length(foto) < 60000 and foto like 'data:image/%')),
  actualizado  timestamptz not null default now()
);

-- ---------- 2. Fecha de última modificación ----------
create or replace function public.tocar_actualizado() returns trigger
language plpgsql set search_path = public as $$
begin new.actualizado := now(); return new; end $$;

drop trigger if exists wods_act on public.wods;
create trigger wods_act before update on public.wods for each row execute function public.tocar_actualizado();
drop trigger if exists resultados_act on public.resultados;
create trigger resultados_act before update on public.resultados for each row execute function public.tocar_actualizado();
create or replace function public.wod_visible_desde() returns trigger
language plpgsql set search_path = public as $$
declare t time;
begin
  select min(substring(x from '^\s*(\d{1,2}:\d{2})')::time) into t
  from jsonb_array_elements_text(case when jsonb_typeof(new.sesion->'horas') = 'array' then new.sesion->'horas' else '[]'::jsonb end) x
  where x ~ '^\s*\d{1,2}:\d{2}';
  new.visible_desde := ((new.fecha + coalesce(t, time '00:00')) at time zone 'Europe/Madrid') - interval '24 hours';
  return new;
end $$;
drop trigger if exists wods_visible on public.wods;
create trigger wods_visible before insert or update on public.wods for each row execute function public.wod_visible_desde();
update public.wods set fecha = fecha where visible_desde is null;
drop trigger if exists perfiles_act on public.perfiles;
create trigger perfiles_act before update on public.perfiles for each row execute function public.tocar_actualizado();
drop trigger if exists entrenos_act on public.entrenos;
create trigger entrenos_act before update on public.entrenos for each row execute function public.tocar_actualizado();

-- ---------- 3. Ayudantes ----------
create or replace function public.mi_email() returns text
language sql stable security definer set search_path = public as $$
  select lower(u.email) from auth.users u where u.id = auth.uid();
$$;
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.email = public.mi_email());
$$;
-- el box no está en pausa
create or replace function public.box_activo(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not coalesce((select x.pausado from public.boxes x where x.id = b), false);
$$;
-- miembro de verdad (coach o alumno aceptado) de un box que no está en pausa
create or replace function public.es_miembro(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros m join public.boxes x on x.id = m.box_id where m.box_id = b and m.user_id = auth.uid() and m.rol in ('coach', 'alumno') and not x.pausado);
$$;
-- en el box de cualquier forma (también si está pendiente)
create or replace function public.en_box(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros m where m.box_id = b and m.user_id = auth.uid());
$$;
create or replace function public.es_coach(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros m join public.boxes x on x.id = m.box_id where m.box_id = b and m.user_id = auth.uid() and m.rol = 'coach' and not x.pausado);
$$;
create or replace function public.wodia_codigo(t text) returns text
language sql immutable set search_path = public as $$
  select upper(regexp_replace(coalesce(t, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- ---------- 4. Quién puede ver y cambiar qué ----------
alter table public.boxes        enable row level security;
alter table public.miembros     enable row level security;
alter table public.admins       enable row level security;
alter table public.invitaciones enable row level security;
alter table public.wods         enable row level security;
alter table public.resultados   enable row level security;
alter table public.entrenos     enable row level security;
alter table public.perfiles     enable row level security;
alter table public.horario      enable row level security;
-- admins e invitaciones no tienen reglas: solo se tocan con las funciones de abajo.

-- Permisos de la app sobre cada tabla (los proyectos nuevos de Supabase no los dan solos).
-- Las reglas de arriba deciden luego qué filas ve y cambia cada persona.
grant usage on schema public to authenticated;
revoke all on public.boxes, public.miembros, public.admins, public.invitaciones, public.wods, public.resultados, public.entrenos, public.perfiles, public.horario from anon;
revoke all on public.admins, public.invitaciones from authenticated;
grant select on public.boxes, public.miembros to authenticated;
grant select, insert, update, delete on public.wods, public.resultados, public.entrenos, public.perfiles, public.horario to authenticated;

drop policy if exists boxes_ver on public.boxes;
create policy boxes_ver on public.boxes for select to authenticated using (public.en_box(id) or public.es_admin());
drop policy if exists miembros_ver on public.miembros;
create policy miembros_ver on public.miembros for select to authenticated using (public.es_miembro(box_id) or user_id = auth.uid() or public.es_admin());

-- Los alumnos ven cada entreno desde 24 h antes de su clase; el coach los ve siempre.
drop policy if exists wods_ver on public.wods;
create policy wods_ver on public.wods for select to authenticated
  using (public.es_coach(box_id) or (public.es_miembro(box_id) and coalesce(visible_desde, '-infinity'::timestamptz) <= now()));

-- Horario: lo ven los del box; solo el coach lo cambia.
drop policy if exists horario_ver on public.horario;
create policy horario_ver on public.horario for select to authenticated using (public.es_miembro(box_id));
drop policy if exists horario_crear on public.horario;
create policy horario_crear on public.horario for insert to authenticated with check (public.es_coach(box_id));
drop policy if exists horario_cambiar on public.horario;
create policy horario_cambiar on public.horario for update to authenticated using (public.es_coach(box_id)) with check (public.es_coach(box_id));
drop policy if exists horario_quitar on public.horario;
create policy horario_quitar on public.horario for delete to authenticated using (public.es_coach(box_id));
drop policy if exists wods_crear on public.wods;
create policy wods_crear on public.wods for insert to authenticated with check (public.es_coach(box_id));
drop policy if exists wods_cambiar on public.wods;
create policy wods_cambiar on public.wods for update to authenticated using (public.es_coach(box_id)) with check (public.es_coach(box_id));
drop policy if exists wods_quitar on public.wods;
create policy wods_quitar on public.wods for delete to authenticated using (public.es_coach(box_id));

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

-- Perfil: cada uno lee y cambia el suyo (los compañeros lo ven con perfiles_box).
drop policy if exists perfil_mio on public.perfiles;
create policy perfil_mio on public.perfiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists entrenos_mios on public.entrenos;
create policy entrenos_mios on public.entrenos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- 5. Acciones ----------
-- (versiones antiguas que cambian)
drop function if exists public.crear_box(text, text, text);
drop function if exists public.cambiar_rol(uuid, uuid, text);

create or replace function public.soy_admin() returns boolean
language sql stable security definer set search_path = public as $$ select public.es_admin(); $$;

-- Al entrar: si el administrador te dio de alta como coach, pasas a serlo
create or replace function public.reclamar() returns integer
language plpgsql security definer set search_path = public as $$
declare e text := public.mi_email(); n integer := 0; r record;
begin
  if auth.uid() is null or e is null then return 0; end if;
  for r in select * from public.invitaciones where email = e loop
    insert into public.miembros (box_id, user_id, rol, nombre)
    values (r.box_id, auth.uid(), 'coach', left(initcap(replace(split_part(e, '@', 1), '.', ' ')), 40))
    on conflict (box_id, user_id) do update set rol = 'coach';
    n := n + 1;
  end loop;
  delete from public.invitaciones where email = e;
  return n;
end $$;

-- Administrador: dar de alta un box con el correo de su coach
create or replace function public.crear_box(p_nombre text, p_codigo text, p_coach_email text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c text := public.wodia_codigo(p_codigo); e text := lower(trim(coalesce(p_coach_email, '')));
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'nombre_box_corto'; end if;
  if c !~ '^[A-Z0-9]{5,20}$' then raise exception 'codigo_no_valido'; end if;
  if exists (select 1 from public.boxes where codigo = c) then raise exception 'codigo_ocupado'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_no_valido'; end if;
  insert into public.boxes (nombre, codigo, creado_por) values (left(trim(p_nombre), 60), c, auth.uid()) returning * into b;
  insert into public.invitaciones (box_id, email) values (b.id, e);
  return b;
end $$;

-- Administrador: añadir otro coach (por correo) a un box
create or replace function public.admin_invitar_coach(p_box uuid, p_email text)
returns void language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email, '')));
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_no_valido'; end if;
  insert into public.invitaciones (box_id, email) values (p_box, e) on conflict do nothing;
end $$;

create or replace function public.admin_quitar_invitacion(p_box uuid, p_email text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  delete from public.invitaciones where box_id = p_box and email = lower(trim(p_email));
end $$;

-- Administrador: lista de boxes con sus coaches y cuántos alumnos tienen
create or replace function public.admin_boxes() returns json
language plpgsql stable security definer set search_path = public as $$
declare j json;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  select coalesce(json_agg(x order by x.nombre), '[]'::json) into j from (
    select b.id, b.nombre, b.codigo, b.creado, b.pausado, b.pausado_en,
      (select coalesce(json_agg(json_build_object('user_id', m.user_id, 'nombre', coalesce(nullif(trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), ''), m.nombre), 'email', lower(u.email)) order by m.nombre), '[]'::json)
         from public.miembros m join auth.users u on u.id = m.user_id left join public.perfiles p on p.user_id = m.user_id
         where m.box_id = b.id and m.rol = 'coach') as coaches,
      (select coalesce(json_agg(i.email order by i.email), '[]'::json) from public.invitaciones i where i.box_id = b.id) as invitados,
      (select count(*) from public.miembros m where m.box_id = b.id and m.rol = 'alumno') as alumnos,
      (select count(*) from public.miembros m where m.box_id = b.id and m.rol = 'pendiente') as pendientes
    from public.boxes b) x;
  return j;
end $$;

-- Nombres y fotos de la gente del box (los apellidos completos solo para el coach)
create or replace function public.perfiles_box(p_box uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare j json; coach boolean := public.es_coach(p_box); miembro boolean := public.es_miembro(p_box);
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select coalesce(json_agg(json_build_object(
      'user_id', m.user_id, 'rol', m.rol,
      'nombre', coalesce(nullif(trim(p.nombre), ''), m.nombre),
      'inicial', upper(left(trim(coalesce(p.apellidos, '')), 1)),
      'apellidos', case when coach or m.user_id = auth.uid() then coalesce(p.apellidos, '') else null end,
      'sexo', coalesce(p.sexo, ''),
      'foto', p.foto)), '[]'::json) into j
  from public.miembros m left join public.perfiles p on p.user_id = m.user_id
  where m.box_id = p_box
    and (m.user_id = auth.uid() or (miembro and (m.rol <> 'pendiente' or coach)));
  return j;
end $$;

-- Alumno: pedir entrar con el código del box (queda pendiente hasta que el coach acepta)
create or replace function public.unirse_box(p_codigo text, p_mi_nombre text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if char_length(trim(coalesce(p_mi_nombre, ''))) < 1 then raise exception 'falta_nombre'; end if;
  select * into b from public.boxes where codigo = public.wodia_codigo(p_codigo);
  if not found then raise exception 'codigo_no_existe'; end if;
  if b.pausado then raise exception 'box_en_pausa'; end if;
  insert into public.miembros (box_id, user_id, rol, nombre) values (b.id, auth.uid(), 'pendiente', left(trim(p_mi_nombre), 40))
  on conflict (box_id, user_id) do update set nombre = excluded.nombre;
  return b;
end $$;

-- Coach: aceptar a quien ha pedido entrar
create or replace function public.aceptar_miembro(p_box uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  update public.miembros set rol = 'alumno' where box_id = p_box and user_id = p_user and rol = 'pendiente';
end $$;

-- Cambiar mi nombre en el box
create or replace function public.mi_nombre(p_box uuid, p_nombre text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(coalesce(p_nombre, ''))) < 1 then raise exception 'falta_nombre'; end if;
  update public.miembros set nombre = left(trim(p_nombre), 40) where box_id = p_box and user_id = auth.uid();
end $$;

-- Salir del box (uno mismo), quitar o rechazar a un alumno (coach) o quitar a cualquiera (administrador)
create or replace function public.quitar_miembro(p_box uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r text;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select rol into r from public.miembros where box_id = p_box and user_id = p_user;
  if not found then return; end if;
  if not public.es_admin() then
    if p_user <> auth.uid() then
      if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
      if r = 'coach' then raise exception 'solo_admin'; end if;
    elsif r = 'coach' and not exists (select 1 from public.miembros where box_id = p_box and rol = 'coach' and user_id <> p_user) then
      raise exception 'ultimo_coach';
    end if;
  end if;
  delete from public.resultados where box_id = p_box and user_id = p_user;
  -- v36: sus pagos se quedan en el box (con el nombre que tenía) por si vuelve o el box los necesita para sus cuentas
  update public.pagos set nombre = m.nombre from public.miembros m
   where m.box_id = p_box and m.user_id = p_user and pagos.box_id = p_box and pagos.user_id = p_user;
  delete from public.miembros where box_id = p_box and user_id = p_user;
end $$;

-- Coach o administrador: cambiar el nombre o el código del box
create or replace function public.editar_box(p_box uuid, p_nombre text, p_codigo text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c text := public.wodia_codigo(p_codigo);
begin
  if not (public.es_coach(p_box) or public.es_admin()) then raise exception 'solo_coach'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'nombre_box_corto'; end if;
  if c !~ '^[A-Z0-9]{5,20}$' then raise exception 'codigo_no_valido'; end if;
  if exists (select 1 from public.boxes where codigo = c and id <> p_box) then raise exception 'codigo_ocupado'; end if;
  update public.boxes set nombre = left(trim(p_nombre), 60), codigo = c where id = p_box returning * into b;
  return b;
end $$;
-- Información del box que ven sus miembros en «Mi box» (la rellena el coach; vacío = no se muestra)
alter table public.boxes add column if not exists direccion text;
alter table public.boxes add column if not exists telefono text;
alter table public.boxes add column if not exists whatsapp text;
alter table public.boxes add column if not exists instagram text;
alter table public.boxes add column if not exists web text;
alter table public.boxes add column if not exists normas text;
drop function if exists public.box_info(uuid, text, text, text, text, text, text, text, text, text);  -- v42 la cambia: así se puede volver a ejecutar todo
create or replace function public.box_info(p_box uuid, p_direccion text, p_telefono text, p_whatsapp text, p_instagram text, p_web text, p_normas text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes;
begin
  if not (public.es_coach(p_box) or public.es_admin()) then raise exception 'solo_coach'; end if;
  if char_length(coalesce(p_direccion, '')) > 200 or char_length(coalesce(p_telefono, '')) > 30 or char_length(coalesce(p_whatsapp, '')) > 30
     or char_length(coalesce(p_instagram, '')) > 100 or char_length(coalesce(p_web, '')) > 200 or char_length(coalesce(p_normas, '')) > 1500 then raise exception 'info_larga'; end if;
  if coalesce(p_telefono, '') !~ '^[0-9 +()./-]*$' or coalesce(p_whatsapp, '') !~ '^[0-9 +()./-]*$' then raise exception 'telefono_no_valido'; end if;
  if coalesce(p_web, '') ~* '^\s*(javascript|data|vbscript|file):' or coalesce(p_instagram, '') ~* '^\s*(javascript|data|vbscript|file):' then raise exception 'web_no_valida'; end if;
  update public.boxes set direccion = nullif(btrim(p_direccion), ''), telefono = nullif(btrim(p_telefono), ''), whatsapp = nullif(btrim(p_whatsapp), ''),
         instagram = nullif(btrim(p_instagram), ''), web = nullif(btrim(p_web), ''), normas = nullif(btrim(p_normas), '')
  where id = p_box returning * into b;
  return b;
end $$;

-- v31: colores y logo del box (los elige su coach o el administrador). Principal: lo que se pulsa y los títulos;
-- secundario (opcional): cabecera, tarjeta del box y pantalla de la tele. Vacío = los colores de Wodia.
alter table public.boxes add column if not exists color1 text;
alter table public.boxes add column if not exists color2 text;
alter table public.boxes add column if not exists logo text;
alter table public.boxes drop constraint if exists boxes_color1_check;
alter table public.boxes add constraint boxes_color1_check check (color1 is null or color1 ~ '^#[0-9a-f]{6}$');
alter table public.boxes drop constraint if exists boxes_color2_check;
alter table public.boxes add constraint boxes_color2_check check (color2 is null or color2 ~ '^#[0-9a-f]{6}$');
alter table public.boxes drop constraint if exists boxes_logo_check;
alter table public.boxes add constraint boxes_logo_check check (logo is null or (char_length(logo) < 60000 and logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'));
create or replace function public.box_colores(p_box uuid, p_color1 text, p_color2 text, p_logo text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c1 text := lower(nullif(btrim(coalesce(p_color1, '')), '')); c2 text := lower(nullif(btrim(coalesce(p_color2, '')), ''));
  lg text := nullif(btrim(coalesce(p_logo, '')), '');
begin
  if not (public.es_coach(p_box) or public.es_admin()) then raise exception 'solo_coach'; end if;
  if (c1 is not null and c1 !~ '^#[0-9a-f]{6}$') or (c2 is not null and c2 !~ '^#[0-9a-f]{6}$') then raise exception 'color_no_valido'; end if;
  if c2 is not null and c1 is null then raise exception 'color_no_valido'; end if;
  if lg is not null and (char_length(lg) >= 60000 or lg !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$') then raise exception 'logo_no_valido'; end if;
  update public.boxes set color1 = c1, color2 = c2, logo = lg where id = p_box returning * into b;
  if not found then raise exception 'box_no_existe'; end if;
  return b;
end $$;

-- ---------- 7. Inscripciones a las clases ----------
-- Cada box decide hasta cuántas horas antes se puede borrar un alumno (por defecto 2)
alter table public.boxes add column if not exists cancelar_horas smallint not null default 2;
alter table public.boxes drop constraint if exists boxes_cancelar_horas_check;
alter table public.boxes add constraint boxes_cancelar_horas_check check (cancelar_horas between 0 and 48);
-- Plazas de cada clase del horario (vacío = sin límite)
alter table public.horario add column if not exists plazas smallint default 12;
alter table public.horario drop constraint if exists horario_plazas_check;
alter table public.horario add constraint horario_plazas_check check (plazas is null or plazas between 1 and 200);

-- ---------- 8. Avisos por correo (tablas; el envío está más abajo) ----------
-- Lo que elige cada persona en «Mi perfil → Avisos»
create table if not exists public.ajustes (
  user_id        uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  aviso_plaza    boolean not null default true,
  recordatorio_h smallint check (recordatorio_h in (1, 2, 3, 12, 24)),
  actualizado    timestamptz not null default now()
);
alter table public.ajustes enable row level security;
revoke all on public.ajustes from anon;
grant select, insert, update on public.ajustes to authenticated;
drop policy if exists ajustes_mios on public.ajustes;
create policy ajustes_mios on public.ajustes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop trigger if exists ajustes_act on public.ajustes;
create trigger ajustes_act before update on public.ajustes for each row execute function public.tocar_actualizado();
-- Cola de correos pendientes (solo la usa el servidor)
create table if not exists public.avisos (
  id        bigserial primary key,
  user_id   uuid not null references auth.users(id) on delete cascade,
  tipo      text not null check (tipo in ('plaza', 'recordatorio')),
  clase_id  uuid not null,
  fecha     date not null,
  creado    timestamptz not null default now(),
  enviado   timestamptz,
  peticion  bigint,
  intentos  smallint not null default 0,
  error     text,
  unique (user_id, tipo, clase_id, fecha)
);
alter table public.avisos enable row level security;
revoke all on public.avisos from anon, authenticated;
alter table public.avisos add column if not exists peticion_push bigint;
-- Por dónde quiere cada uno los avisos (la campanita de la app siempre)
alter table public.ajustes add column if not exists por_correo boolean not null default true;
-- v29: el alumno puede no salir con su nombre en «quién va» de las clases (sale como «Un compañero»; su coach sí lo ve)
alter table public.ajustes add column if not exists oculto_clases boolean not null default false;
-- Móviles con las notificaciones activadas (una fila por aparato)
create table if not exists public.push_subs (
  endpoint    text primary key check (endpoint like 'https://%' and char_length(endpoint) < 1000),
  user_id     uuid not null references auth.users(id) on delete cascade,
  p256dh      text not null check (char_length(p256dh) < 200),
  auth        text not null check (char_length(auth) < 100),
  actualizado timestamptz not null default now()
);
create index if not exists push_subs_user on public.push_subs (user_id);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;
-- La campanita: historial de avisos de cada uno
create table if not exists public.notificaciones (
  id      bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo    text not null,
  titulo  text not null,
  texto   text not null default '',
  fecha   date,
  creado  timestamptz not null default now(),
  leida   boolean not null default false
);
create index if not exists notificaciones_user on public.notificaciones (user_id, creado desc);
alter table public.notificaciones enable row level security;
revoke all on public.notificaciones from anon, authenticated;
grant select on public.notificaciones to authenticated;
drop policy if exists notificaciones_mias on public.notificaciones;
create policy notificaciones_mias on public.notificaciones for select to authenticated using (user_id = auth.uid());
-- Guardar / quitar las notificaciones de este aparato, y marcar la campanita como leída
create or replace function public.push_guardar(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth, actualizado = now();
end $$;
create or replace function public.push_quitar(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid();
$$;
-- ---------- 10. Coach de cada clase: fijo en el horario y cambio puntual por día ----------
alter table public.horario add column if not exists coach_id uuid references auth.users(id) on delete set null;
create table if not exists public.clase_coach (
  clase_id uuid not null references public.horario(id) on delete cascade,
  fecha    date not null,
  box_id   uuid not null references public.boxes(id) on delete cascade,
  coach_id uuid references auth.users(id) on delete cascade,  -- vacío = ese día la clase va sin coach
  primary key (clase_id, fecha)
);
alter table public.clase_coach alter column coach_id drop not null;
create index if not exists clase_coach_box on public.clase_coach (box_id, fecha);
alter table public.clase_coach enable row level security;
revoke all on public.clase_coach from anon, authenticated;
grant select on public.clase_coach to authenticated;
drop policy if exists clase_coach_ver on public.clase_coach;
create policy clase_coach_ver on public.clase_coach for select to authenticated using (public.es_miembro(box_id));
-- El coach fijo de una clase tiene que ser coach de ese box
create or replace function public.horario_coach_ok() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.coach_id is not null and not exists (select 1 from public.miembros m where m.box_id = new.box_id and m.user_id = new.coach_id and m.rol = 'coach') then
    raise exception 'coach_no_valido';
  end if;
  return new;
end $$;
drop trigger if exists horario_coach on public.horario;
create trigger horario_coach before insert or update of coach_id, box_id on public.horario for each row execute function public.horario_coach_ok();
-- Coach de una clase un día concreto (sustitución). Sin coach o el mismo del horario = vuelve al del horario.
create or replace function public.clase_coach_poner(p_clase uuid, p_fecha date, p_coach uuid) returns void
language plpgsql security definer set search_path = public as $$
declare hc public.horario;
begin
  select * into hc from public.horario where id = p_clase;
  if not found then raise exception 'clase_no_existe'; end if;
  if not public.es_coach(hc.box_id) then raise exception 'solo_coach'; end if;
  if p_fecha is null or p_fecha < current_date - 1 or p_fecha > current_date + 120 or extract(isodow from p_fecha) <> hc.dia then raise exception 'fecha_no_valida'; end if;
  if p_coach is null or p_coach is not distinct from hc.coach_id then
    delete from public.clase_coach where clase_id = p_clase and fecha = p_fecha;
    return;
  end if;
  if not exists (select 1 from public.miembros m where m.box_id = hc.box_id and m.user_id = p_coach and m.rol = 'coach') then raise exception 'coach_no_valido'; end if;
  insert into public.clase_coach (clase_id, fecha, box_id, coach_id) values (p_clase, p_fecha, hc.box_id, p_coach)
  on conflict (clase_id, fecha) do update set coach_id = excluded.coach_id;
end $$;
-- Quitar el coach de una clase solo un día: ese día va sin coach (aunque el horario tenga uno fijo) hasta que se elija otro
create or replace function public.clase_coach_quitar(p_clase uuid, p_fecha date) returns void
language plpgsql security definer set search_path = public as $$
declare hc public.horario;
begin
  select * into hc from public.horario where id = p_clase;
  if not found then raise exception 'clase_no_existe'; end if;
  if not public.es_coach(hc.box_id) then raise exception 'solo_coach'; end if;
  if p_fecha is null or p_fecha < current_date - 1 or p_fecha > current_date + 120 or extract(isodow from p_fecha) <> hc.dia then raise exception 'fecha_no_valida'; end if;
  if hc.coach_id is null then
    delete from public.clase_coach where clase_id = p_clase and fecha = p_fecha;
    return;
  end if;
  insert into public.clase_coach (clase_id, fecha, box_id, coach_id) values (p_clase, p_fecha, hc.box_id, null)
  on conflict (clase_id, fecha) do update set coach_id = null;
end $$;
-- Si alguien deja de ser coach del box (se va o cambia de rol), sus clases se quedan sin coach
create or replace function public.coach_sale() returns trigger
language plpgsql security definer set search_path = public as $$
declare b uuid; u uuid;
begin
  if tg_op = 'DELETE' then b := old.box_id; u := old.user_id;
  elsif old.rol = 'coach' and new.rol <> 'coach' then b := old.box_id; u := old.user_id;
  else return null; end if;
  if old.rol = 'coach' then
    update public.horario set coach_id = null where box_id = b and coach_id = u;
    delete from public.clase_coach where box_id = b and coach_id = u;
  end if;
  return null;
end $$;
drop trigger if exists miembros_coach_sale on public.miembros;
create trigger miembros_coach_sale after delete or update of rol on public.miembros for each row execute function public.coach_sale();
revoke execute on function public.horario_coach_ok() from public, anon, authenticated;
revoke execute on function public.coach_sale() from public, anon, authenticated;

-- ---------- 9. Tablón de anuncios del box ----------
create table if not exists public.anuncios (
  id      uuid primary key default gen_random_uuid(),
  box_id  uuid not null references public.boxes(id) on delete cascade,
  autor   uuid default auth.uid() references auth.users(id) on delete set null,
  titulo  text not null check (char_length(btrim(titulo)) between 1 and 80),
  texto   text not null check (char_length(btrim(texto)) between 1 and 1000),
  hasta   date not null,
  creado  timestamptz not null default now()
);
create index if not exists anuncios_box on public.anuncios (box_id, creado desc);
create table if not exists public.anuncios_vistos (
  anuncio_id uuid not null references public.anuncios(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visto      timestamptz not null default now(),
  primary key (anuncio_id, user_id)
);
-- Estados: borrador (lo ven y cambian los coaches), programado (sale solo a su hora) y publicado
alter table public.anuncios add column if not exists estado text not null default 'publicado';
alter table public.anuncios add column if not exists sale timestamptz;
alter table public.anuncios add column if not exists publicado timestamptz;
alter table public.anuncios add column if not exists editado timestamptz;
alter table public.anuncios add column if not exists editor uuid references auth.users(id) on delete set null;
-- Tamaño de la letra del título: s (pequeño), m (normal), l (grande), xl (muy grande)
alter table public.anuncios add column if not exists tam text not null default 'm';
update public.anuncios set publicado = creado where estado = 'publicado' and publicado is null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'anuncios_estado_ok') then
    alter table public.anuncios add constraint anuncios_estado_ok check (estado in ('borrador', 'programado', 'publicado') and (estado <> 'programado' or sale is not null));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'anuncios_tam_ok') then
    alter table public.anuncios add constraint anuncios_tam_ok check (tam in ('s', 'm', 'l', 'xl'));
  end if;
end $$;
create index if not exists anuncios_programados on public.anuncios (sale) where estado = 'programado';
alter table public.anuncios enable row level security;
alter table public.anuncios_vistos enable row level security;
revoke all on public.anuncios, public.anuncios_vistos from anon, authenticated;
grant select, insert, delete on public.anuncios to authenticated;
grant select on public.anuncios_vistos to authenticated;
-- Los del box ven los anuncios publicados (borradores y programados, solo los coaches con anuncios_box);
-- solo el coach los publica (se muestran de hoy a 3 meses como mucho) y los borra
drop policy if exists anuncios_ver on public.anuncios;
create policy anuncios_ver on public.anuncios for select to authenticated using (public.es_miembro(box_id) and estado = 'publicado');
drop policy if exists anuncios_crear on public.anuncios;
create policy anuncios_crear on public.anuncios for insert to authenticated
  with check (public.es_coach(box_id) and autor = auth.uid() and estado = 'publicado' and sale is null and editor is null
              and hasta between current_date - 1 and current_date + 91);  -- un día de margen por la zona horaria
drop policy if exists anuncios_quitar on public.anuncios;
create policy anuncios_quitar on public.anuncios for delete to authenticated using (public.es_coach(box_id));
-- Cada uno ve lo que ha leído; el coach, quién ha leído los anuncios de su box (para «visto por»)
drop policy if exists anuncios_vistos_ver on public.anuncios_vistos;
create policy anuncios_vistos_ver on public.anuncios_vistos for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.anuncios a where a.id = anuncio_id and public.es_coach(a.box_id)));
-- La campanita guarda también los anuncios (y se borran si el coach borra el anuncio)
alter table public.notificaciones add column if not exists anuncio_id uuid references public.anuncios(id) on delete cascade;
alter table public.notificaciones add column if not exists push_pend boolean not null default false;
create index if not exists notificaciones_push on public.notificaciones (push_pend) where push_pend;
-- Al pasar a publicado se apunta la hora
create or replace function public.anuncios_antes() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.estado = 'publicado' then
    if tg_op = 'INSERT' or old.estado <> 'publicado' then new.publicado := now(); new.sale := null; end if;
  else
    new.publicado := null;  -- en borradores, «sale» es la hora propuesta (si la hay)
  end if;
  return new;
end $$;
drop trigger if exists anuncios_antes on public.anuncios;
create trigger anuncios_antes before insert or update on public.anuncios for each row execute function public.anuncios_antes();
-- Al publicar: a la campanita de todos los del box (menos quien lo escribió y quien lo publica), con notificación al móvil.
-- Al dejarlo en borradores: aviso en la campanita de los otros coaches para que lo revisen.
create or replace function public.anuncios_repartir() returns trigger
language plpgsql security definer set search_path = public as $$
declare quien text;
begin
  if new.estado = 'publicado' and (tg_op = 'INSERT' or old.estado <> 'publicado') then
    delete from public.notificaciones where anuncio_id = new.id and tipo = 'borrador';
    insert into public.notificaciones (user_id, tipo, titulo, texto, anuncio_id, push_pend)
    select m.user_id, 'anuncio', new.titulo, new.texto, new.id, true
    from public.miembros m
    where m.box_id = new.box_id and m.rol in ('coach', 'alumno')
      and m.user_id is distinct from new.autor and m.user_id is distinct from auth.uid();
  elsif new.estado = 'borrador' and (tg_op = 'INSERT' or old.estado <> 'borrador') then
    select nullif(btrim(m.nombre), '') into quien from public.miembros m where m.box_id = new.box_id and m.user_id = auth.uid();
    insert into public.notificaciones (user_id, tipo, titulo, texto, anuncio_id)
    select m.user_id, 'borrador', 'Anuncio en borradores', coalesce(quien, 'Otro coach') || ' ha dejado «' || new.titulo || '» en borradores para que lo revises.', new.id
    from public.miembros m
    where m.box_id = new.box_id and m.rol = 'coach' and m.user_id is distinct from auth.uid()
      and not exists (select 1 from public.notificaciones n where n.user_id = m.user_id and n.anuncio_id = new.id and n.tipo = 'borrador' and not n.leida);
  end if;
  return null;
end $$;
drop trigger if exists anuncios_reparto on public.anuncios;
create trigger anuncios_reparto after insert or update on public.anuncios for each row execute function public.anuncios_repartir();
-- Coach: todos los anuncios de su box, también borradores y programados
create or replace function public.anuncios_box(p_box uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return coalesce((select jsonb_agg(to_jsonb(a) order by case a.estado when 'borrador' then 0 when 'programado' then 1 else 2 end, a.sale, a.publicado desc, a.creado desc)
    from (select * from public.anuncios where box_id = p_box order by creado desc limit 100) a), '[]'::jsonb);
end $$;
-- Coach: crear o cambiar un anuncio (solo mientras no ha salido) y elegir si queda en borradores, programado o se publica ya
-- p_tam: tamaño del título (s, m, l, xl); si no se manda, se queda el que tenía (o normal si es nuevo)
drop function if exists public.anuncio_guardar(uuid, uuid, text, text, date, text, timestamptz);
create or replace function public.anuncio_guardar(p_id uuid, p_box uuid, p_titulo text, p_texto text, p_hasta date, p_estado text, p_sale timestamptz, p_tam text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.anuncios; hoy date := (now() at time zone 'Europe/Madrid')::date; base date;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if p_tam is not null and p_tam not in ('s', 'm', 'l', 'xl') then raise exception 'tam_no_valido'; end if;
  if p_estado is null or p_estado not in ('borrador', 'programado', 'publicado') then raise exception 'estado_no_valido'; end if;
  if p_estado = 'programado' and p_sale is null then raise exception 'hora_no_valida'; end if;
  if p_estado <> 'publicado' and p_sale is not null then
    if p_sale < now() - interval '5 minutes' or p_sale > now() + interval '92 days' then raise exception 'hora_no_valida'; end if;
    base := (p_sale at time zone 'Europe/Madrid')::date;
  else
    base := hoy;
  end if;
  if p_hasta is null or p_hasta < base or p_hasta > base + 91 then raise exception 'fecha_no_valida'; end if;
  if p_id is null then
    if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
    insert into public.anuncios (box_id, autor, titulo, texto, hasta, estado, sale, tam)
    values (p_box, auth.uid(), btrim(p_titulo), btrim(p_texto), p_hasta, p_estado, case when p_estado <> 'publicado' then p_sale end, coalesce(p_tam, 'm'))
    returning * into a;
  else
    select * into a from public.anuncios where id = p_id for update;
    if not found then raise exception 'anuncio_no_existe'; end if;
    if not public.es_coach(a.box_id) then raise exception 'solo_coach'; end if;
    if a.estado = 'publicado' then raise exception 'ya_publicado'; end if;
    update public.anuncios set titulo = btrim(p_titulo), texto = btrim(p_texto), hasta = p_hasta, estado = p_estado,
           sale = case when p_estado <> 'publicado' then p_sale end, editado = now(), editor = auth.uid(), tam = coalesce(p_tam, a.tam)
    where id = p_id returning * into a;
  end if;
  return to_jsonb(a);
end $$;
-- Coach: borrar un anuncio en cualquier estado (se quita también de las campanitas)
create or replace function public.anuncio_borrar(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b uuid;
begin
  select box_id into b from public.anuncios where id = p_id;
  if b is null then return; end if;
  if not public.es_coach(b) then raise exception 'solo_coach'; end if;
  delete from public.anuncios where id = p_id;
end $$;
-- Cada minuto: salen los programados que ya han llegado a su hora
create or replace function public.anuncios_publicar_programados() returns integer
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.anuncios set estado = 'publicado' where estado = 'programado' and sale <= now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.anuncios_publicar_programados() from public, anon, authenticated;
-- «Entendido»: queda como visto y se marca leído en la campanita
create or replace function public.anuncio_visto(p_anuncio uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.anuncios a where a.id = p_anuncio and a.estado = 'publicado' and public.es_miembro(a.box_id)) then return; end if;
  insert into public.anuncios_vistos (anuncio_id, user_id) values (p_anuncio, auth.uid()) on conflict do nothing;
  update public.notificaciones set leida = true where user_id = auth.uid() and anuncio_id = p_anuncio and not leida;
end $$;
revoke execute on function public.anuncios_repartir() from public, anon, authenticated;

create or replace function public.notif_leidas() returns void
language sql security definer set search_path = public as $$
  update public.notificaciones set leida = true where user_id = auth.uid() and not leida;
$$;

-- estado: plaza (dentro) o espera (lista de espera, por orden de llegada)
create table if not exists public.reservas (
  box_id   uuid not null,
  clase_id uuid not null references public.horario(id) on delete cascade,
  fecha    date not null,
  user_id  uuid not null default auth.uid(),
  estado   text not null default 'plaza' check (estado in ('plaza', 'espera')),
  creado   timestamptz not null default clock_timestamp(),
  primary key (clase_id, fecha, user_id),
  foreign key (box_id, user_id) references public.miembros(box_id, user_id) on delete cascade
);
create index if not exists reservas_box_fecha on public.reservas (box_id, fecha);
alter table public.reservas enable row level security;
revoke all on public.reservas from anon;
revoke all on public.reservas from authenticated;
grant select on public.reservas to authenticated;
-- ¿Ha elegido no salir con su nombre en las clases?
create or replace function public.oculto_clases(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select a.oculto_clases from public.ajustes a where a.user_id = u), false);
$$;
-- Los del box ven quién va a cada clase (menos a quien ha elegido no salir; sus coaches sí lo ven);
-- apuntarse y borrarse solo con las acciones de abajo
drop policy if exists reservas_ver on public.reservas;
create policy reservas_ver on public.reservas for select to authenticated
  using (public.es_miembro(box_id) and (user_id = auth.uid() or public.es_coach(box_id) or not public.oculto_clases(user_id)));
-- v29: las reservas de unos días para la app: están todas (para contar plazas y la lista de espera),
-- pero sin decir quién es el que ha elegido no salir (salvo para él mismo y para los coaches del box)
create or replace function public.reservas_box(p_box uuid, p_desde date, p_hasta date)
returns table (clase_id uuid, fecha date, user_id uuid, estado text, creado timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare co boolean;
begin
  if not public.es_miembro(p_box) then raise exception 'no_miembro'; end if;
  if p_hasta < p_desde or p_hasta - p_desde > 62 then raise exception 'fechas'; end if;
  co := public.es_coach(p_box);
  return query
    select r.clase_id, r.fecha,
           case when r.user_id = auth.uid() or co or not public.oculto_clases(r.user_id) then r.user_id end,
           r.estado, r.creado
      from public.reservas r
     where r.box_id = p_box and r.fecha between p_desde and p_hasta
     order by r.creado;
end $$;

-- Las reservas de la semana se abren el domingo anterior a las 20:00 (hora de España)
create or replace function public.reserva_apertura(p_fecha date) returns timestamptz
language sql stable set search_path = public as $$
  select ((p_fecha - extract(isodow from p_fecha)::int) + time '20:00') at time zone 'Europe/Madrid';
$$;
create or replace function public.clase_inicio(p_fecha date, p_inicio time) returns timestamptz
language sql stable set search_path = public as $$
  select (p_fecha + p_inicio) at time zone 'Europe/Madrid';
$$;

-- Si queda sitio, pasan de la lista de espera a la clase por orden de llegada
create or replace function public.reservas_promover(p_clase uuid, p_fecha date) returns void
language plpgsql security definer set search_path = public as $$
declare c public.horario; n int;
begin
  select * into c from public.horario where id = p_clase for update;
  if not found then return; end if;
  if now() >= public.clase_inicio(p_fecha, c.inicio) then return; end if;
  if c.plazas is null then
    with up as (update public.reservas set estado = 'plaza' where clase_id = p_clase and fecha = p_fecha and estado = 'espera' returning user_id)
    insert into public.avisos (user_id, tipo, clase_id, fecha)
    select up.user_id, 'plaza', p_clase, p_fecha from up
    where coalesce((select a.aviso_plaza from public.ajustes a where a.user_id = up.user_id), true)
    on conflict do nothing;
    return;
  end if;
  select count(*) into n from public.reservas where clase_id = p_clase and fecha = p_fecha and estado = 'plaza';
  if n < c.plazas then
    with up as (
      update public.reservas r set estado = 'plaza'
      from (select user_id from public.reservas where clase_id = p_clase and fecha = p_fecha and estado = 'espera' order by creado limit c.plazas - n) e
      where r.clase_id = p_clase and r.fecha = p_fecha and r.user_id = e.user_id
      returning r.user_id)
    insert into public.avisos (user_id, tipo, clase_id, fecha)
    select up.user_id, 'plaza', p_clase, p_fecha from up
    where coalesce((select a.aviso_plaza from public.ajustes a where a.user_id = up.user_id), true)
    on conflict do nothing;
  end if;
end $$;
create or replace function public.reservas_al_borrar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.estado = 'plaza' then perform public.reservas_promover(old.clase_id, old.fecha); end if;
  return null;
end $$;
drop trigger if exists reservas_hueco on public.reservas;
create trigger reservas_hueco after delete on public.reservas for each row execute function public.reservas_al_borrar();
create or replace function public.horario_al_cambiar_plazas() returns trigger
language plpgsql security definer set search_path = public as $$
declare f date;
begin
  if new.plazas is distinct from old.plazas then
    for f in select distinct fecha from public.reservas where clase_id = new.id and estado = 'espera' and fecha >= current_date loop
      perform public.reservas_promover(new.id, f);
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists horario_plazas on public.horario;
create trigger horario_plazas after update of plazas on public.horario for each row execute function public.horario_al_cambiar_plazas();

-- Apuntarse: devuelve 'plaza' o 'espera'
create or replace function public.reservar(p_clase uuid, p_fecha date) returns text
language plpgsql security definer set search_path = public as $$
declare c public.horario; n int; est text;
begin
  select * into c from public.horario where id = p_clase for update;
  if not found or extract(isodow from p_fecha)::int <> c.dia then raise exception 'clase_no_existe'; end if;
  if not public.es_miembro(c.box_id) then raise exception 'no_eres_del_box'; end if;
  if now() >= public.clase_inicio(p_fecha, c.inicio) then raise exception 'clase_empezada'; end if;
  if now() < public.reserva_apertura(p_fecha) then raise exception 'reserva_no_abierta'; end if;
  select estado into est from public.reservas where clase_id = p_clase and fecha = p_fecha and user_id = auth.uid();
  if found then return est; end if;
  perform public.tarifa_permite(c.box_id, p_clase, p_fecha, auth.uid());  -- v33: tarifa y pagos del alumno
  select count(*) into n from public.reservas where clase_id = p_clase and fecha = p_fecha and estado = 'plaza';
  est := case when c.plazas is null or n < c.plazas then 'plaza' else 'espera' end;
  insert into public.reservas (box_id, clase_id, fecha, user_id, estado) values (c.box_id, p_clase, p_fecha, auth.uid(), est);
  return est;
end $$;
-- Borrarse: con plaza, solo hasta las horas que diga el box; de la lista de espera, siempre
create or replace function public.cancelar_reserva(p_clase uuid, p_fecha date) returns void
language plpgsql security definer set search_path = public as $$
declare c public.horario; r public.reservas; hh int;
begin
  select * into c from public.horario where id = p_clase;
  if not found then raise exception 'clase_no_existe'; end if;
  select * into r from public.reservas where clase_id = p_clase and fecha = p_fecha and user_id = auth.uid();
  if not found then return; end if;
  if r.estado = 'plaza' then
    select cancelar_horas into hh from public.boxes where id = c.box_id;
    if now() > public.clase_inicio(p_fecha, c.inicio) - make_interval(hours => coalesce(hh, 2)) then raise exception 'fuera_de_plazo'; end if;
  end if;
  delete from public.reservas where clase_id = p_clase and fecha = p_fecha and user_id = auth.uid();
end $$;
-- El coach puede quitar a alguien de una clase (sin límite de horas)
create or replace function public.coach_quitar_reserva(p_clase uuid, p_fecha date, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.horario;
begin
  select * into c from public.horario where id = p_clase;
  if not found then raise exception 'clase_no_existe'; end if;
  if not public.es_coach(c.box_id) then raise exception 'solo_coach'; end if;
  delete from public.reservas where clase_id = p_clase and fecha = p_fecha and user_id = p_user;
end $$;
-- Ajustes del box (por ahora: hasta cuántas horas antes se pueden borrar)
create or replace function public.box_ajustes(p_box uuid, p_cancelar_horas int) returns public.boxes
language plpgsql security definer set search_path = public as $$
declare b public.boxes;
begin
  if not (public.es_coach(p_box) or public.es_admin()) then raise exception 'solo_coach'; end if;
  if p_cancelar_horas is null or p_cancelar_horas < 0 or p_cancelar_horas > 48 then raise exception 'horas_no_validas'; end if;
  update public.boxes set cancelar_horas = p_cancelar_horas where id = p_box returning * into b;
  return b;
end $$;
revoke execute on function public.reservas_promover(uuid, date) from public, anon, authenticated;
revoke execute on function public.reservas_al_borrar() from public, anon, authenticated;
revoke execute on function public.horario_al_cambiar_plazas() from public, anon, authenticated;

-- ---------- 8b. Envío de los avisos (lo lanza cada minuto una tarea de Supabase) ----------
-- Recordatorios: a quien lo tenga activado, X horas antes de su clase (si reservó antes de ese momento)
create or replace function public.avisos_programar() returns integer
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.avisos (user_id, tipo, clase_id, fecha)
  select r.user_id, 'recordatorio', r.clase_id, r.fecha
  from public.reservas r
  join public.horario h on h.id = r.clase_id
  join public.ajustes a on a.user_id = r.user_id
  where r.estado = 'plaza' and a.recordatorio_h is not null and public.box_activo(r.box_id)
    and r.fecha between current_date - 1 and current_date + 2
    and public.clase_inicio(r.fecha, h.inicio) > now()
    and public.clase_inicio(r.fecha, h.inicio) <= now() + make_interval(hours => a.recordatorio_h)
    and r.creado < public.clase_inicio(r.fecha, h.inicio) - make_interval(hours => a.recordatorio_h)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
create or replace function public.wodia_html(t text) returns text language sql immutable as $$
  select replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
$$;
-- Manda los avisos pendientes: a la campanita, al móvil (función wodia-push) y por correo (Brevo).
-- El correo solo sale a quien no tiene activadas las notificaciones de Wodia en ningún aparato.
-- Las claves están guardadas cifradas en Vault: brevo_api_key, brevo_remitente, push_url, push_token.
create or replace function public.avisos_enviar() returns integer
language plpgsql security definer set search_path = public as $$
declare
  k text; snd text; purl text; ptok text; v record; n int := 0; req bigint; preq bigint; subs jsonb;
  hoy date := (now() at time zone 'Europe/Madrid')::date;
  v_tit text; v_cuerpo text; v_sub text; v_txt text; v_nota text; v_html text; v_clase text; v_cuando text; v_dia text; v_hola text; v_hora text;
  dias text[] := array['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  meses text[] := array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
begin
  -- móviles que ya no existen (el servicio de notificaciones dijo «ya no está»); si algo falla aquí, se sigue
  begin
    delete from public.push_subs s using (
      select jsonb_array_elements_text(rp.content::jsonb -> 'gone') as ep
      from net._http_response rp
      where rp.id in (select peticion_push from public.avisos where peticion_push is not null and creado > now() - interval '2 days')
        and rp.status_code = 200 and left(rp.content, 1) = '{'
    ) g where s.endpoint = g.ep;
  exception when others then null;
  end;
  -- los correos que fallaron vuelven a la cola (hasta 3 intentos)
  update public.avisos a set enviado = null, peticion = null, intentos = a.intentos + 1,
         error = left(coalesce(rp.error_msg, rp.status_code::text || ' ' || coalesce(rp.content, '')), 300)
  from net._http_response rp
  where a.peticion = rp.id and a.enviado is not null
    and (rp.error_msg is not null or rp.timed_out is true or rp.status_code >= 300);
  delete from public.avisos where creado < now() - interval '30 days';
  delete from public.notificaciones where creado < now() - interval '60 days';
  -- anuncios programados que ya tienen que salir (si algo falla aquí, se sigue con lo demás)
  begin
    perform public.anuncios_publicar_programados();
  exception when others then null;
  end;
  -- entrenos de mañana que siguen en borrador: aviso a los coaches la víspera a las 21:00
  begin
    perform public.borradores_avisar();
  exception when others then null;
  end;
  -- los lunes: alumnos que llevan 2 semanas sin venir (aviso a los coaches)
  begin
    perform public.inactivos_avisar();
  exception when others then null;
  end;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into snd from vault.decrypted_secrets where name = 'brevo_remitente' limit 1;
  select decrypted_secret into purl from vault.decrypted_secrets where name = 'push_url' limit 1;
  select decrypted_secret into ptok from vault.decrypted_secrets where name = 'push_token' limit 1;
  -- anuncios y entrenos individuales pendientes de notificación al móvil (uno por persona)
  for v in
    select nf.id, nf.titulo, nf.texto, nf.individual_id, nf.chat_id, b.nombre as box,
           (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) from public.push_subs s where s.user_id = nf.user_id) as subs
    from public.notificaciones nf
    left join public.anuncios an on an.id = nf.anuncio_id
    left join public.individuales iv on iv.id = nf.individual_id
    left join public.chats ch on ch.id = nf.chat_id
    join public.boxes b on b.id = coalesce(an.box_id, iv.box_id, ch.box_id)
    where nf.push_pend
    order by nf.id limit 200
  loop
    if purl is not null and ptok is not null and v.subs is not null then
      perform net.http_post(url := purl,
        body := jsonb_build_object('subs', v.subs, 'title', v.titulo, 'body', left(case when v.chat_id is not null then v.texto else v.box || ': ' || v.texto end, 280),
          'url', case when v.individual_id is not null then './#ind=' || v.individual_id::text when v.chat_id is not null then './#chat=' || v.chat_id::text else './' end,
          'tag', case when v.individual_id is not null then 'ind-' || v.individual_id::text when v.chat_id is not null then 'chat-' || v.chat_id::text else 'anuncio-' || v.id end),
        headers := jsonb_build_object('x-wodia', ptok, 'Content-Type', 'application/json'));
    end if;
    update public.notificaciones set push_pend = false where id = v.id;
  end loop;
  for v in
    select a.id, a.user_id, a.tipo, a.fecha, a.intentos, u.email, coalesce(p.nombre, '') as nombre, h.inicio, h.fin, h.nombre as hnombre, public.clase_disc(h.id, a.fecha) as disc, h.box_id,
           b.nombre as box, b.cancelar_horas, coalesce(aj.por_correo, true) as por_correo
    from public.avisos a
    join auth.users u on u.id = a.user_id
    join public.horario h on h.id = a.clase_id
    join public.boxes b on b.id = h.box_id
    left join public.perfiles p on p.user_id = a.user_id
    left join public.ajustes aj on aj.user_id = a.user_id
    where a.enviado is null and a.intentos < 3
      and public.clase_inicio(a.fecha, h.inicio) > now()
      and exists (select 1 from public.reservas r where r.clase_id = a.clase_id and r.fecha = a.fecha and r.user_id = a.user_id and r.estado = 'plaza')
    order by a.id limit 50
  loop
    req := null; preq := null;
    v_clase := coalesce(nullif(v.hnombre, ''), public.tipo_nombre(v.box_id, v.disc));
    v_hora := to_char(v.inicio, 'HH24:MI');
    v_dia := case when v.fecha = hoy then 'hoy' when v.fecha = hoy + 1 then 'mañana' else 'el ' || dias[extract(isodow from v.fecha)::int] || ' ' || extract(day from v.fecha)::int end;
    v_cuando := dias[extract(isodow from v.fecha)::int] || ' ' || extract(day from v.fecha)::int || ' de ' || meses[extract(month from v.fecha)::int]
      || ', de ' || v_hora || ' a ' || to_char(v.fin, 'HH24:MI');
    if v.tipo = 'plaza' then
      v_tit := '¡Ya tienes plaza!';
      v_cuerpo := v_clase || ' ' || v_dia || ' a las ' || v_hora || '. Has pasado de la lista de espera a la clase.';
      v_sub := '¡Ya tienes plaza! ' || v_clase || ' ' || v_dia || ' a las ' || v_hora;
    else
      v_tit := 'Recordatorio: ' || v_clase;
      v_cuerpo := 'Tienes clase ' || v_dia || ' a las ' || v_hora || ' en ' || v.box || '.';
      v_sub := 'Recordatorio: ' || v_clase || ' ' || v_dia || ' a las ' || v_hora;
    end if;
    if v.intentos = 0 then
      -- campanita
      insert into public.notificaciones (user_id, tipo, titulo, texto, fecha) values (v.user_id, v.tipo, v_tit, v_cuerpo, v.fecha);
      -- móvil
      select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into subs from public.push_subs s where s.user_id = v.user_id;
      if purl is not null and ptok is not null and subs is not null then
        select net.http_post(url := purl,
          body := jsonb_build_object('subs', subs, 'title', v_tit, 'body', v_cuerpo, 'url', './#dia=' || v.fecha::text, 'tag', v.tipo || '-' || v.fecha::text),
          headers := jsonb_build_object('x-wodia', ptok, 'Content-Type', 'application/json')) into preq;
      end if;
    end if;
    -- correo con el diseño de la app (solo si no tiene las notificaciones activadas en ningún aparato)
    if v.por_correo and k is not null and snd is not null and v.email is not null
       and not exists (select 1 from public.push_subs s where s.user_id = v.user_id) then
      v_hola := case when v.nombre <> '' then 'Hola ' || public.wodia_html(v.nombre) || ', ' else 'Hola, ' end;
      v_txt := v_hola || case when v.tipo = 'plaza' then 'alguien ha dejado su sitio y has pasado de la lista de espera a la clase.' else 'te recordamos tu próxima clase.' end;
      v_nota := 'Si al final no puedes ir, bórrate en la app ' || case when coalesce(v.cancelar_horas, 2) > 0 then 'hasta ' || v.cancelar_horas || case when v.cancelar_horas = 1 then ' hora' else ' horas' end || ' antes' else 'antes de que empiece' end || ' para dejar el sitio a otra persona.';
      v_html := '<div style="background:#16181b;padding:28px 12px;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;color:#f1efe9">'
        || '<div style="max-width:480px;margin:0 auto">'
        || '<div style="margin:0 0 16px"><img src="https://porti-11.github.io/entrenos-crossfit/icons/icon-192.png" width="40" height="40" alt="" style="border-radius:10px;vertical-align:middle">'
        || '<span style="font-weight:800;letter-spacing:.08em;font-size:20px;vertical-align:middle;margin-left:10px;color:#f1efe9">WODIA</span></div>'
        || '<div style="background:#1f2125;border:1px solid #2e3136;border-radius:16px;padding:24px 20px">'
        || '<div style="font-size:24px;line-height:1.15;font-weight:800;letter-spacing:.02em;text-transform:uppercase;margin:0 0 12px;color:#f1efe9">' || case when v.tipo = 'plaza' then '¡Ya tienes plaza!' else 'Recordatorio de tu clase' end || '</div>'
        || '<p style="font-size:15px;line-height:1.55;margin:0 0 16px;color:#d9d6cf">' || v_txt || '</p>'
        || '<div style="background:#16181b;border:1px solid #2e3136;border-left:4px solid #ff6a2b;border-radius:0 12px 12px 0;padding:14px 16px;margin:0 0 20px">'
        || '<div style="font-size:30px;line-height:1;font-weight:800;color:#ff6a2b">' || v_hora || '</div>'
        || '<div style="font-size:17px;font-weight:700;margin-top:6px;color:#f1efe9">' || public.wodia_html(v_clase) || '</div>'
        || '<div style="font-size:14px;color:#9b9ba1;margin-top:4px">' || v_cuando || '</div>'
        || '<div style="font-size:14px;color:#9b9ba1;margin-top:2px">' || public.wodia_html(v.box) || '</div></div>'
        || '<p style="text-align:center;margin:0 0 18px"><a href="https://porti-11.github.io/entrenos-crossfit/#dia=' || v.fecha::text || '" style="display:inline-block;background:#ff6a2b;color:#1a0e07;text-decoration:none;font-weight:800;font-size:16px;padding:14px 26px;border-radius:12px">Abrir Wodia</a></p>'
        || '<p style="font-size:13px;line-height:1.5;color:#9b9ba1;margin:0">' || v_nota || '</p></div>'
        || '<p style="text-align:center;font-size:12px;color:#6f6f75;margin:16px 0 0">Activa las notificaciones en Wodia → Mi perfil → Avisos y te llegarán al móvil en vez de por correo.</p></div></div>';
      select net.http_post(
        url := 'https://api.brevo.com/v3/smtp/email',
        body := jsonb_build_object('sender', jsonb_build_object('name', 'Wodia', 'email', snd), 'to', jsonb_build_array(jsonb_build_object('email', v.email)),
                                   'subject', v_sub, 'htmlContent', v_html),
        headers := jsonb_build_object('api-key', k, 'Content-Type', 'application/json', 'Accept', 'application/json')
      ) into req;
    end if;
    update public.avisos set enviado = now(), peticion = req, peticion_push = coalesce(preq, peticion_push) where id = v.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.avisos_programar() from public, anon, authenticated;
revoke execute on function public.avisos_enviar() from public, anon, authenticated;

-- ---------- 11. Entrenos individuales: el coach envía un entreno a uno o varios alumnos (una copia para cada uno) ----------
create table if not exists public.individuales (
  id          uuid primary key default gen_random_uuid(),
  box_id      uuid not null references public.boxes(id) on delete cascade,
  alumno      uuid not null references auth.users(id) on delete cascade,
  fecha       date,                                   -- vacío = cuando quiera
  sesion      jsonb not null check (pg_column_size(sesion) < 200000),
  autor       uuid default auth.uid() references auth.users(id) on delete set null,
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  hecho       timestamptz,                            -- cuándo lo marcó hecho el alumno
  resultado   jsonb not null default '{}'::jsonb check (pg_column_size(resultado) < 20000)
);
create index if not exists individuales_box on public.individuales (box_id, alumno);
create index if not exists individuales_alumno on public.individuales (alumno);
alter table public.individuales enable row level security;
revoke all on public.individuales from anon, authenticated;
grant select on public.individuales to authenticated;
-- Solo lo ven el alumno al que va y los coaches del box. Se cambia solo con las acciones de abajo.
drop policy if exists individuales_ver on public.individuales;
create policy individuales_ver on public.individuales for select to authenticated
  using (public.es_coach(box_id) or (alumno = auth.uid() and public.es_miembro(box_id)));
alter table public.notificaciones add column if not exists individual_id uuid references public.individuales(id) on delete cascade;
-- El coach lo envía (una copia por alumno) y a cada uno le llega a la campanita y al móvil
create or replace function public.individual_enviar(p_box uuid, p_alumnos uuid[], p_fecha date, p_sesion jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare ids uuid[]; quien text; v_que text; v_cuando text;
  hoy date := (now() at time zone 'Europe/Madrid')::date;
  dias text[] := array['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  meses text[] := array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if p_alumnos is null or cardinality(p_alumnos) = 0 then raise exception 'sin_alumnos'; end if;
  if cardinality(p_alumnos) > 200 then raise exception 'demasiados_alumnos'; end if;
  if p_sesion is null or jsonb_typeof(p_sesion) <> 'object' or pg_column_size(p_sesion) >= 200000 then raise exception 'entreno_no_valido'; end if;
  if p_fecha is not null and (p_fecha < hoy - 1 or p_fecha > hoy + 366) then raise exception 'fecha_no_valida'; end if;
  if exists (select 1 from unnest(p_alumnos) a(u) where u is null or not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = a.u and m.rol = 'alumno')) then
    raise exception 'alumno_no_valido';
  end if;
  with ins as (
    insert into public.individuales (box_id, alumno, fecha, sesion)
    select p_box, u, p_fecha, p_sesion from (select distinct unnest(p_alumnos) as u) a
    returning id
  ) select array_agg(id) into ids from ins;
  select nullif(btrim(m.nombre), '') into quien from public.miembros m where m.box_id = p_box and m.user_id = auth.uid();
  v_que := case when nullif(btrim(p_sesion ->> 'titulo'), '') is not null then '«' || left(btrim(p_sesion ->> 'titulo'), 80) || '»' else 'un entreno' end;
  v_cuando := case when p_fecha is null then 'para hacerlo cuando quieras'
    when p_fecha = hoy then 'para hoy' when p_fecha = hoy + 1 then 'para mañana'
    else 'para el ' || dias[extract(isodow from p_fecha)::int] || ' ' || extract(day from p_fecha)::int || ' de ' || meses[extract(month from p_fecha)::int] end;
  insert into public.notificaciones (user_id, tipo, titulo, texto, fecha, individual_id, push_pend)
  select i.alumno, 'individual', 'Nuevo entreno para ti', coalesce(quien, 'Tu coach') || ' te ha enviado ' || v_que || ' ' || v_cuando || '.', p_fecha, i.id, true
  from public.individuales i where i.id = any(ids);
  return coalesce(cardinality(ids), 0);
end $$;
-- El coach ajusta la copia de un alumno
create or replace function public.individual_editar(p_id uuid, p_sesion jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare iv public.individuales;
begin
  select * into iv from public.individuales where id = p_id;
  if not found then raise exception 'individual_no_existe'; end if;
  if not public.es_coach(iv.box_id) then raise exception 'solo_coach'; end if;
  if p_sesion is null or jsonb_typeof(p_sesion) <> 'object' or pg_column_size(p_sesion) >= 200000 then raise exception 'entreno_no_valido'; end if;
  update public.individuales set sesion = p_sesion, actualizado = now() where id = p_id;
end $$;
-- El coach le cambia el día (vacío = cuando quiera)
create or replace function public.individual_dia(p_id uuid, p_fecha date) returns void
language plpgsql security definer set search_path = public as $$
declare iv public.individuales; hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  select * into iv from public.individuales where id = p_id;
  if not found then raise exception 'individual_no_existe'; end if;
  if not public.es_coach(iv.box_id) then raise exception 'solo_coach'; end if;
  if p_fecha is not null and (p_fecha < hoy - 1 or p_fecha > hoy + 366) then raise exception 'fecha_no_valida'; end if;
  update public.individuales set fecha = p_fecha, actualizado = now() where id = p_id;
end $$;
create or replace function public.individual_borrar(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare iv public.individuales;
begin
  select * into iv from public.individuales where id = p_id;
  if not found then raise exception 'individual_no_existe'; end if;
  if not public.es_coach(iv.box_id) then raise exception 'solo_coach'; end if;
  delete from public.individuales where id = p_id;
end $$;
-- El alumno apunta el resultado de un bloque (vacío = lo quita). Apuntar un resultado lo marca hecho.
create or replace function public.individual_resultado(p_id uuid, p_bloque integer, p_valor text, p_rx boolean) returns void
language plpgsql security definer set search_path = public as $$
declare iv public.individuales; v text := btrim(regexp_replace(coalesce(p_valor, ''), '\s+', ' ', 'g'));
begin
  select * into iv from public.individuales where id = p_id;
  if not found or iv.alumno is distinct from auth.uid() or not public.es_miembro(iv.box_id) then raise exception 'individual_no_existe'; end if;
  if p_bloque is null or p_bloque < 0 or p_bloque > 19 then raise exception 'bloque_no_valido'; end if;
  if char_length(v) > 40 then raise exception 'resultado_largo'; end if;
  if v = '' then
    update public.individuales set resultado = resultado - p_bloque::text where id = p_id;
  else
    update public.individuales set resultado = resultado || jsonb_build_object(p_bloque::text, jsonb_build_object('valor', v, 'rx', coalesce(p_rx, true))),
      hecho = coalesce(hecho, now()) where id = p_id;
  end if;
end $$;
-- El alumno lo marca hecho (o lo vuelve a dejar pendiente)
create or replace function public.individual_hecho(p_id uuid, p_hecho boolean) returns void
language plpgsql security definer set search_path = public as $$
declare iv public.individuales;
begin
  select * into iv from public.individuales where id = p_id;
  if not found or iv.alumno is distinct from auth.uid() or not public.es_miembro(iv.box_id) then raise exception 'individual_no_existe'; end if;
  update public.individuales set hecho = case when coalesce(p_hecho, false) then coalesce(hecho, now()) else null end where id = p_id;
end $$;
-- Si un alumno se va del box, se borran sus entrenos individuales de ese box
create or replace function public.individuales_sale() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.individuales where box_id = old.box_id and alumno = old.user_id;
  return null;
end $$;
drop trigger if exists miembros_individuales_sale on public.miembros;
create trigger miembros_individuales_sale after delete on public.miembros for each row execute function public.individuales_sale();
revoke execute on function public.individuales_sale() from public, anon, authenticated;

-- ---------- 12. Borradores de entrenos (los ven y siguen todos los coaches del box; los alumnos nunca) ----------
-- tipo 'box': entreno del box sin publicar, o cambios a uno publicado (mismo id que en wods)
-- tipo 'individual': entreno individual que aún no se ha enviado · tipo 'ajuste': cambios a la copia de un alumno
create table if not exists public.borradores (
  box_id        uuid not null references public.boxes(id) on delete cascade,
  id            text not null check (char_length(id) between 1 and 120),
  tipo          text not null check (tipo in ('box', 'individual', 'ajuste')),
  fecha         date,
  sesion        jsonb not null check (pg_column_size(sesion) < 200000),
  individual_id uuid references public.individuales(id) on delete cascade,
  autor         uuid default auth.uid() references auth.users(id) on delete set null,
  editor        uuid default auth.uid() references auth.users(id) on delete set null,
  creado        timestamptz not null default now(),
  actualizado   timestamptz not null default now(),
  avisado       timestamptz,
  primary key (box_id, id)
);
create index if not exists borradores_fecha on public.borradores (fecha) where tipo = 'box';
alter table public.borradores enable row level security;
revoke all on public.borradores from anon, authenticated;
grant select on public.borradores to authenticated;
drop policy if exists borradores_ver on public.borradores;
create policy borradores_ver on public.borradores for select to authenticated using (public.es_coach(box_id));
-- Quién publicó o cambió por última vez cada entreno del box (solo lo enseña la app a los coaches)
alter table public.wods add column if not exists editor uuid references auth.users(id) on delete set null;
create or replace function public.wods_editor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.editor := coalesce(auth.uid(), new.editor);
  return new;
end $$;
drop trigger if exists wods_editor on public.wods;
create trigger wods_editor before insert or update on public.wods for each row execute function public.wods_editor();
revoke execute on function public.wods_editor() from public, anon, authenticated;
-- Guardar (se llama mientras se escribe): crea o cambia el borrador
create or replace function public.borrador_guardar(p_box uuid, p_id text, p_tipo text, p_fecha date, p_sesion jsonb, p_individual uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t timestamptz := now(); old public.borradores;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if p_id is null or char_length(p_id) not between 1 and 120 then raise exception 'borrador_no_valido'; end if;
  if p_tipo is null or p_tipo not in ('box', 'individual', 'ajuste') then raise exception 'borrador_no_valido'; end if;
  if p_sesion is null or jsonb_typeof(p_sesion) <> 'object' or pg_column_size(p_sesion) >= 200000 then raise exception 'entreno_no_valido'; end if;
  if p_tipo = 'box' and p_fecha is null then raise exception 'fecha_no_valida'; end if;
  if p_tipo = 'ajuste' and not exists (select 1 from public.individuales i where i.id = p_individual and i.box_id = p_box) then raise exception 'individual_no_existe'; end if;
  select * into old from public.borradores where box_id = p_box and id = p_id;
  if found and old.tipo <> p_tipo then raise exception 'borrador_no_valido'; end if;
  insert into public.borradores (box_id, id, tipo, fecha, sesion, individual_id, editor, actualizado)
  values (p_box, p_id, p_tipo, case when p_tipo = 'box' then p_fecha end, p_sesion, case when p_tipo = 'ajuste' then p_individual end, auth.uid(), t)
  on conflict (box_id, id) do update set fecha = excluded.fecha, sesion = excluded.sesion, editor = auth.uid(), actualizado = t,
    avisado = case when public.borradores.fecha is distinct from excluded.fecha then null else public.borradores.avisado end;
  return t;
end $$;
-- Descartar un borrador (el entreno publicado, si lo hay, no se toca)
create or replace function public.borrador_borrar(p_box uuid, p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  delete from public.borradores where box_id = p_box and id = p_id;
end $$;
-- Publicar: el entreno del box pasa a verse (o los cambios a la copia del alumno) y el borrador desaparece
create or replace function public.borrador_publicar(p_box uuid, p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare d public.borradores;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  select * into d from public.borradores where box_id = p_box and id = p_id;
  if not found then raise exception 'borrador_no_existe'; end if;
  if d.tipo = 'box' then
    insert into public.wods (box_id, id, fecha, sesion) values (p_box, p_id, d.fecha, d.sesion)
    on conflict (box_id, id) do update set fecha = excluded.fecha, sesion = excluded.sesion;
  elsif d.tipo = 'ajuste' then
    update public.individuales set sesion = d.sesion, actualizado = now() where id = d.individual_id and box_id = p_box;
    if not found then raise exception 'individual_no_existe'; end if;
  else
    raise exception 'borrador_no_valido';
  end if;
  delete from public.borradores where box_id = p_box and id = p_id;
end $$;
-- La víspera a las 21:00 (hora de España): a los coaches, si el entreno de mañana sigue en borrador o con cambios sin publicar.
-- Espera a que nadie lo toque en 30 minutos, para no avisar mientras alguien lo está escribiendo. Los borradores muy viejos se borran.
create or replace function public.borradores_avisar(p_ahora timestamptz default now()) returns integer
language plpgsql security definer set search_path = public as $$
declare v record; n int := 0; ahora timestamp := p_ahora at time zone 'Europe/Madrid'; manana date := (p_ahora at time zone 'Europe/Madrid')::date + 1; v_que text; v_txt text;
begin
  delete from public.borradores where tipo = 'box' and fecha < (p_ahora at time zone 'Europe/Madrid')::date - 30;
  delete from public.borradores where tipo <> 'box' and actualizado < p_ahora - interval '60 days';
  if ahora::time < time '21:00' then return 0; end if;
  for v in
    select d.box_id, d.id, d.fecha, d.sesion,
           exists (select 1 from public.wods w where w.box_id = d.box_id and w.id = d.id) as pub,
           (select min(left(x, 5)) from jsonb_array_elements_text(case when jsonb_typeof(d.sesion -> 'horas') = 'array' then d.sesion -> 'horas' else '[]'::jsonb end) x where x ~ '^\d\d:\d\d') as hora
    from public.borradores d
    where d.tipo = 'box' and d.fecha = manana and d.avisado is null and d.actualizado < p_ahora - interval '30 minutes' and public.box_activo(d.box_id)
    order by d.box_id, d.id limit 200
  loop
    v_que := 'El entreno de mañana' || coalesce(' a las ' || v.hora, '') || coalesce(' («' || left(nullif(btrim(v.sesion ->> 'titulo'), ''), 80) || '»)', '');
    v_txt := v_que || case when v.pub then ' tiene cambios sin publicar: los alumnos ven la versión anterior.' else ' sigue en borrador: los alumnos todavía no lo ven.' end;
    insert into public.notificaciones (user_id, tipo, titulo, texto, fecha)
    select m.user_id, 'entreno_borrador', 'Entreno sin publicar', v_txt, v.fecha
    from public.miembros m where m.box_id = v.box_id and m.rol = 'coach';
    update public.borradores set avisado = now() where box_id = v.box_id and id = v.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.borradores_avisar(timestamptz) from public, anon, authenticated;

-- ---------- 13. Resumen para el administrador: boxes, gente de cada box, cuentas por libre y quién la usa ----------
-- Días en que cada cuenta abre la app (para la gráfica de gente activa por semana). Solo lo lee el resumen del administrador.
create table if not exists public.actividad (
  user_id uuid not null references auth.users(id) on delete cascade,
  dia     date not null,
  primary key (user_id, dia)
);
create index if not exists actividad_dia on public.actividad (dia);
alter table public.actividad enable row level security;
revoke all on public.actividad from anon, authenticated;
-- La app lo llama una vez al día al abrirse
create or replace function public.actividad_hoy() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.actividad (user_id, dia) values (auth.uid(), (now() at time zone 'Europe/Madrid')::date) on conflict do nothing;
  if random() < 0.02 then delete from public.actividad where dia < (now() at time zone 'Europe/Madrid')::date - 400; end if;
end $$;
-- Última vez que alguien ha usado Wodia: abrir la app, entrar, apuntar o cambiar un entreno, reservar, apuntar un resultado, publicar o escribir en el chat
create or replace function public.ultima_vez(p_user uuid, p_login timestamptz) returns timestamptz
language plpgsql stable set search_path = public as $$
begin
  return greatest(p_login,
    (select case when max(ac.dia) is null then null else least(now(), (max(ac.dia) + 1)::timestamp at time zone 'Europe/Madrid' - interval '1 second') end from public.actividad ac where ac.user_id = p_user),
    (select max(e.actualizado) from public.entrenos e where e.user_id = p_user),
    (select max(r.creado) from public.reservas r where r.user_id = p_user),
    (select max(x.actualizado) from public.resultados x where x.user_id = p_user),
    (select max(w.actualizado) from public.wods w where w.editor = p_user),
    (select max(d.actualizado) from public.borradores d where d.editor = p_user),
    (select max(c.creado) from public.chat_mensajes c where c.autor = p_user));
end $$;
revoke execute on function public.ultima_vez(uuid, timestamptz) from public, anon, authenticated;
-- «Activo» = la ha usado en los últimos 30 días. Las cuentas de administrador no cuentan en nada.
create or replace function public.admin_resumen() returns json
language plpgsql stable security definer set search_path = public as $$
declare j json; corte timestamptz := now() - interval '30 days'; hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  with act as (
    select u.id, lower(u.email) as email, u.created_at as alta, public.ultima_vez(u.id, u.last_sign_in_at) as ultima
    from auth.users u where not exists (select 1 from public.admins ad where ad.email = lower(u.email))
  ), miem as (
    select m.box_id, m.user_id, m.rol from public.miembros m join act a on a.id = m.user_id where m.rol in ('coach', 'alumno')
  ), libre as (
    select a.* from act a where not exists (select 1 from miem m where m.user_id = a.id)
  ), vis as (
    select ac.user_id, ac.dia, exists (select 1 from miem m where m.user_id = ac.user_id) as en_box
    from public.actividad ac join act a on a.id = ac.user_id where ac.dia >= hoy - 84
  )
  select json_build_object(
    'cuentas', (select count(*) from act),
    'cuentas_activas', (select count(*) from act where ultima >= corte),
    'en_boxes', (select count(distinct user_id) from miem),
    'en_boxes_activos', (select count(distinct m.user_id) from miem m join act a on a.id = m.user_id where a.ultima >= corte),
    'boxes', (select coalesce(json_agg(x order by x.nombre), '[]'::json) from (
        select b.id, b.nombre, b.codigo, b.creado, b.pausado,
          (select count(*) from miem m where m.box_id = b.id and m.rol = 'coach') as coaches,
          (select count(*) from miem m where m.box_id = b.id and m.rol = 'alumno') as alumnos,
          (select count(*) from public.miembros m where m.box_id = b.id and m.rol = 'pendiente') as pendientes,
          (select count(*) from miem m join act a on a.id = m.user_id where m.box_id = b.id and a.ultima >= corte) as activos,
          greatest((select max(a.ultima) from miem m join act a on a.id = m.user_id where m.box_id = b.id),
                   (select max(w.actualizado) from public.wods w where w.box_id = b.id),
                   (select max(r.creado) from public.reservas r where r.box_id = b.id),
                   (select max(c.ultimo) from public.chats c where c.box_id = b.id)) as ultima,
          -- v30: si lo usan de verdad (entrenos, reservas, asistencia, alumnos activos, altas y bajas)
          (select count(*) from public.wods w where w.box_id = b.id and w.fecha between hoy - 6 and hoy) as wods7,
          (select count(*) from public.wods w where w.box_id = b.id and w.fecha between hoy - 13 and hoy) as wods14,
          (select count(*) from public.wods w where w.box_id = b.id and w.fecha between hoy - 29 and hoy) as wods30,
          (select max(w.fecha) from public.wods w where w.box_id = b.id and w.fecha <= hoy) as ultimo_wod,
          (select count(*) from public.reservas r where r.box_id = b.id and r.estado = 'plaza' and r.fecha between hoy - 13 and hoy) as resv14,
          (select count(*) from public.reservas r where r.box_id = b.id and r.estado = 'plaza' and r.fecha between hoy - 29 and hoy) as resv30,
          (select count(*) from public.reservas r where r.box_id = b.id and r.estado = 'plaza' and r.fecha between hoy - 29 and hoy
             and exists (select 1 from public.asistencia a where a.clase_id = r.clase_id and a.fecha = r.fecha)) as lista_res,
          (select count(*) from public.reservas r where r.box_id = b.id and r.estado = 'plaza' and r.fecha between hoy - 29 and hoy
             and exists (select 1 from public.asistencia a where a.clase_id = r.clase_id and a.fecha = r.fecha)
             and not exists (select 1 from public.asistencia a where a.clase_id = r.clase_id and a.fecha = r.fecha and a.user_id = r.user_id and not a.vino)) as lista_vino,
          (select count(*) from miem m join act a on a.id = m.user_id where m.box_id = b.id and m.rol = 'alumno' and a.ultima >= corte) as alumnos_act,
          (select count(*) from public.miembros m where m.box_id = b.id and m.rol = 'alumno' and m.creado >= corte) as altas30,
          (select count(*) from public.box_bajas x where x.box_id = b.id and x.rol = 'alumno' and x.fecha >= corte) as bajas30
        from public.boxes b) x),
    'altas', (select coalesce(json_agg(z order by z.mes), '[]'::json) from (
        select to_char(a.alta at time zone 'Europe/Madrid', 'YYYY-MM') as mes,
          count(*) filter (where exists (select 1 from miem m where m.user_id = a.id)) as box,
          count(*) filter (where not exists (select 1 from miem m where m.user_id = a.id)) as libre
        from act a where a.alta is not null
          and (a.alta at time zone 'Europe/Madrid') >= date_trunc('month', now() at time zone 'Europe/Madrid') - interval '11 months'
        group by 1) z),
    'primera_alta', (select to_char(min(a.alta at time zone 'Europe/Madrid'), 'YYYY-MM') from act a),
    'altas_hoy', (select count(*) from act a where (a.alta at time zone 'Europe/Madrid')::date = hoy),
    'altas_7', (select count(*) from act a where (a.alta at time zone 'Europe/Madrid')::date > hoy - 7),
    'altas_30', (select count(*) from act a where (a.alta at time zone 'Europe/Madrid')::date > hoy - 30),
    'semanas', (select coalesce(json_agg(w order by w.semana), '[]'::json) from (
        select to_char(date_trunc('week', v.dia), 'YYYY-MM-DD') as semana,
          count(distinct v.user_id) filter (where v.en_box) as box,
          count(distinct v.user_id) filter (where not v.en_box) as libre
        from vis v where v.dia >= date_trunc('week', hoy)::date - 77
        group by 1) w),
    'dias', (select coalesce(json_agg(d order by d.dia), '[]'::json) from (
        select to_char(v.dia, 'YYYY-MM-DD') as dia, count(*) filter (where v.en_box) as box, count(*) filter (where not v.en_box) as libre
        from vis v where v.dia > hoy - 30 group by v.dia) d),
    'visitas', json_build_object(
        'hoy', (select count(distinct v.user_id) from vis v where v.dia = hoy),
        'ayer', (select count(distinct v.user_id) from vis v where v.dia = hoy - 1),
        'semana', (select count(distinct v.user_id) from vis v where v.dia > hoy - 7),
        'mes', (select count(distinct v.user_id) from vis v where v.dia > hoy - 30)),
    'actividad_desde', (select min(dia) from public.actividad),
    'dudas_sin_leer', (select count(*) from public.dudas d where d.leida is null),
    'ej_nuevos', (select count(*) from public.ej_nuevos e where e.estado = 'nuevo'),
    'peticiones', (select count(*) from public.peticiones pt where pt.atendida is null),
    'libres_total', (select count(*) from libre),
    'libres_activos', (select count(*) from libre where ultima >= corte),
    'ultimas_altas', (select coalesce(json_agg(y order by y.alta desc), '[]'::json) from (
        select a.id, a.email, a.alta, a.ultima,
          nullif(trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), '') as nombre,
          (select coalesce(json_agg(json_build_object('box', bx.nombre, 'rol', m.rol) order by bx.nombre), '[]'::json)
             from public.miembros m join public.boxes bx on bx.id = m.box_id where m.user_id = a.id) as boxes
        from act a left join public.perfiles p on p.user_id = a.id
        order by a.alta desc limit 30) y)
  ) into j;
  return j;
end $$;

-- ---------- 14. Chat del alumno con su box (responde cualquier coach en nombre del box) ----------
-- Una conversación por alumno y box. Solo se lee y se escribe con las acciones de abajo.
create table if not exists public.chats (
  id        uuid primary key default gen_random_uuid(),
  box_id    uuid not null references public.boxes(id) on delete cascade,
  alumno    uuid not null references auth.users(id) on delete cascade,
  creado    timestamptz not null default now(),
  ultimo    timestamptz not null default now(),   -- último mensaje
  esperando boolean not null default false,       -- sin responder: el último mensaje es del alumno
  unique (box_id, alumno)
);
create index if not exists chats_box on public.chats (box_id, ultimo desc);
create index if not exists chats_alumno on public.chats (alumno);
create table if not exists public.chat_mensajes (
  id      bigserial primary key,
  chat_id uuid not null references public.chats(id) on delete cascade,
  autor   uuid references auth.users(id) on delete set null,
  de_box  boolean not null,                       -- lo escribió un coach, en nombre del box
  nombre  text not null default '',               -- cómo se llamaba en el box quien lo escribió
  texto   text not null default '' check (char_length(texto) <= 2000),
  creado  timestamptz not null default now(),
  borrado timestamptz                             -- lo borró quien lo escribió (el texto se quita)
);
create index if not exists chat_mensajes_chat on public.chat_mensajes (chat_id, id);
create index if not exists chat_mensajes_autor on public.chat_mensajes (autor, creado);
-- hasta qué mensaje ha leído cada persona cada conversación
create table if not exists public.chat_leido (
  chat_id uuid not null references public.chats(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  hasta   bigint not null default 0,
  primary key (chat_id, user_id)
);
alter table public.chats enable row level security;
alter table public.chat_mensajes enable row level security;
alter table public.chat_leido enable row level security;
revoke all on public.chats from anon, authenticated;
revoke all on public.chat_mensajes from anon, authenticated;
revoke all on public.chat_leido from anon, authenticated;
revoke all on sequence public.chat_mensajes_id_seq from anon, authenticated;
alter table public.notificaciones add column if not exists chat_id uuid references public.chats(id) on delete cascade;
-- La conversación, si quien pregunta la puede ver: los coaches del box y el propio alumno (si sigue en el box)
create or replace function public.chat_mio(p_chat uuid) returns public.chats
language plpgsql stable security definer set search_path = public as $$
declare ch public.chats;
begin
  select * into ch from public.chats where id = p_chat;
  if not found or not (public.es_coach(ch.box_id) or (ch.alumno = auth.uid() and public.box_activo(ch.box_id) and exists (select 1 from public.miembros m where m.box_id = ch.box_id and m.user_id = auth.uid() and m.rol = 'alumno'))) then
    raise exception 'chat_no_existe';
  end if;
  return ch;
end $$;
-- Manda al móvil, ya, los avisos de chat indicados (si no se puede, los manda la tarea de cada minuto)
create or replace function public.chat_push(p_ids bigint[]) returns void
language plpgsql security definer set search_path = public as $$
declare purl text; ptok text; v record;
begin
  if p_ids is null or cardinality(p_ids) = 0 then return; end if;
  select decrypted_secret into purl from vault.decrypted_secrets where name = 'push_url' limit 1;
  select decrypted_secret into ptok from vault.decrypted_secrets where name = 'push_token' limit 1;
  if purl is null or ptok is null then return; end if;
  for v in
    select nf.id, nf.titulo, nf.texto, nf.chat_id,
           (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) from public.push_subs s where s.user_id = nf.user_id) as subs
    from public.notificaciones nf where nf.id = any(p_ids) and nf.push_pend and nf.chat_id is not null
  loop
    if v.subs is not null then
      perform net.http_post(url := purl,
        body := jsonb_build_object('subs', v.subs, 'title', v.titulo, 'body', left(v.texto, 280), 'url', './#chat=' || v.chat_id::text, 'tag', 'chat-' || v.chat_id::text),
        headers := jsonb_build_object('x-wodia', ptok, 'Content-Type', 'application/json'));
    end if;
    update public.notificaciones set push_pend = false where id = v.id;
  end loop;
end $$;
-- Enviar un mensaje. El alumno escribe a su box; un coach escribe a un alumno (en nombre del box).
create or replace function public.chat_enviar(p_box uuid, p_alumno uuid, p_texto text) returns json
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid(); coach boolean; ch public.chats; quien text; bx text; mid bigint; nfs bigint[];
  v text := btrim(coalesce(p_texto, ''), E' \t\r\n');
  v_tit text; v_txt text;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  coach := public.es_coach(p_box);
  if coach then
    if p_alumno is null or not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p_alumno and m.rol = 'alumno') then raise exception 'alumno_no_valido'; end if;
  else
    if not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = yo and m.rol = 'alumno') then raise exception 'solo_miembros'; end if;
    if p_alumno is not null and p_alumno <> yo then raise exception 'alumno_no_valido'; end if;
    p_alumno := yo;
  end if;
  if v = '' then raise exception 'mensaje_vacio'; end if;
  if char_length(v) > 2000 then raise exception 'mensaje_largo'; end if;
  if (select count(*) from public.chat_mensajes x where x.autor = yo and x.creado > now() - interval '1 minute') >= 20 then raise exception 'demasiados_mensajes'; end if;
  insert into public.chats (box_id, alumno) values (p_box, p_alumno)
    on conflict (box_id, alumno) do update set ultimo = now() returning * into ch;
  select nullif(btrim(m.nombre), '') into quien from public.miembros m where m.box_id = p_box and m.user_id = yo;
  insert into public.chat_mensajes (chat_id, autor, de_box, nombre, texto) values (ch.id, yo, coach, coalesce(quien, ''), v) returning id into mid;
  update public.chats set ultimo = now(), esperando = not coach where id = ch.id;
  insert into public.chat_leido (chat_id, user_id, hasta) values (ch.id, yo, mid)
    on conflict (chat_id, user_id) do update set hasta = greatest(public.chat_leido.hasta, excluded.hasta);
  select b.nombre into bx from public.boxes b where b.id = p_box;
  -- aviso: uno por conversación y persona; si ya tenía uno sin leer, se actualiza con el último mensaje
  if coach then
    v_tit := 'Mensaje de ' || bx; v_txt := coalesce(quien, 'Tu coach') || ': ' || left(v, 140);
    -- ya está atendido: a los demás coaches se les quita el aviso de esta conversación
    update public.notificaciones set leida = true, push_pend = false where chat_id = ch.id and tipo = 'chat' and not leida and user_id <> p_alumno;
  else
    v_tit := 'Mensaje de ' || coalesce(quien, 'un alumno'); v_txt := left(v, 140);
  end if;
  with dest as (
    select p_alumno as u where coach
    union select m.user_id from public.miembros m where not coach and m.box_id = p_box and m.rol = 'coach' and m.user_id <> yo
  ), upd as (
    update public.notificaciones n set titulo = v_tit, texto = v_txt, creado = now(), push_pend = true
    from dest where n.user_id = dest.u and n.chat_id = ch.id and n.tipo = 'chat' and not n.leida
    returning n.id, n.user_id
  ), ins as (
    insert into public.notificaciones (user_id, tipo, titulo, texto, chat_id, push_pend)
    select d.u, 'chat', v_tit, v_txt, ch.id, true from dest d where not exists (select 1 from upd where upd.user_id = d.u)
    returning id
  ) select array_agg(id) into nfs from (select id from upd union all select id from ins) z;
  begin
    perform public.chat_push(nfs);
  exception when others then null;
  end;
  return json_build_object('id', mid, 'chat_id', ch.id, 'creado', now());
end $$;
-- Borrar un mensaje propio (queda «Mensaje borrado»)
create or replace function public.chat_borrar(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare m public.chat_mensajes; ch public.chats;
begin
  select * into m from public.chat_mensajes where id = p_id;
  if not found or m.autor is distinct from auth.uid() then raise exception 'mensaje_no_existe'; end if;
  ch := public.chat_mio(m.chat_id);
  if m.borrado is not null then return; end if;
  update public.chat_mensajes set borrado = now(), texto = '' where id = p_id;
  update public.chats set esperando = coalesce((select not x.de_box from public.chat_mensajes x where x.chat_id = ch.id and x.borrado is null order by x.id desc limit 1), false)
  where id = ch.id;
  -- si era el último mensaje, el aviso ya no enseña su texto
  if not exists (select 1 from public.chat_mensajes x where x.chat_id = ch.id and x.id > p_id) then
    update public.notificaciones set texto = case when m.de_box then coalesce(nullif(m.nombre, ''), 'Tu coach') || ': mensaje borrado' else 'Mensaje borrado' end
    where chat_id = ch.id and tipo = 'chat';
  end if;
end $$;
-- Marcar leída una conversación (hasta el último mensaje)
create or replace function public.chat_leer(p_chat uuid) returns void
language plpgsql security definer set search_path = public as $$
declare ch public.chats; ult bigint;
begin
  ch := public.chat_mio(p_chat);
  select coalesce(max(id), 0) into ult from public.chat_mensajes where chat_id = ch.id;
  insert into public.chat_leido (chat_id, user_id, hasta) values (ch.id, auth.uid(), ult)
    on conflict (chat_id, user_id) do update set hasta = greatest(public.chat_leido.hasta, excluded.hasta);
  update public.notificaciones set leida = true where user_id = auth.uid() and chat_id = ch.id and not leida;
end $$;
-- Un coach la da por respondida sin escribir (p. ej. el alumno solo dio las gracias)
create or replace function public.chat_atendido(p_chat uuid) returns void
language plpgsql security definer set search_path = public as $$
declare ch public.chats;
begin
  ch := public.chat_mio(p_chat);
  if not public.es_coach(ch.box_id) then raise exception 'solo_coach'; end if;
  update public.chats set esperando = false where id = ch.id;
  update public.notificaciones set leida = true, push_pend = false where chat_id = ch.id and tipo = 'chat' and not leida and user_id <> ch.alumno;
end $$;
-- Mensajes de una conversación: los últimos 60, los anteriores a p_antes, o los nuevos desde p_desde (y los borrados desde p_borr)
create or replace function public.chat_ver(p_chat uuid, p_desde bigint default 0, p_borr timestamptz default null, p_antes bigint default null) returns json
language plpgsql stable security definer set search_path = public as $$
declare ch public.chats;
begin
  ch := public.chat_mio(p_chat);
  return json_build_object('ahora', now(), 'esperando', ch.esperando, 'alumno', ch.alumno,
    'mensajes', (select coalesce(json_agg(x order by x.id), '[]'::json) from (
      select m.id, m.de_box, m.autor, m.nombre, case when m.borrado is null then m.texto else '' end as texto, m.creado, m.borrado is not null as borrado
      from public.chat_mensajes m
      where m.chat_id = ch.id and case
        when p_antes is not null then m.id < p_antes
        else m.id > coalesce(p_desde, 0) or (p_borr is not null and m.borrado > p_borr) end
      order by m.id desc
      limit case when p_antes is not null or coalesce(p_desde, 0) = 0 then 60 else 500 end) x));
end $$;
-- Las conversaciones: el coach ve todas las de su box; el alumno, la suya
create or replace function public.chat_lista(p_box uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare coach boolean := public.es_coach(p_box);
begin
  if not coach and not (public.box_activo(p_box) and exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = auth.uid() and m.rol = 'alumno')) then raise exception 'solo_miembros'; end if;
  return (select coalesce(json_agg(x order by x.esperando desc, x.ultimo desc), '[]'::json) from (
    select c.id, c.alumno, m.nombre, c.ultimo, case when coach then c.esperando else false end as esperando,
      (select json_build_object('id', u.id, 'de_box', u.de_box, 'nombre', u.nombre, 'texto', case when u.borrado is null then left(u.texto, 140) else '' end, 'borrado', u.borrado is not null, 'mio', u.autor = auth.uid())
         from public.chat_mensajes u where u.chat_id = c.id order by u.id desc limit 1) as ultimo_msg,
      (select count(*) from public.chat_mensajes u where u.chat_id = c.id and u.borrado is null and u.de_box = not coach and (u.autor is distinct from auth.uid())
         and u.id > coalesce((select l.hasta from public.chat_leido l where l.chat_id = c.id and l.user_id = auth.uid()), 0)) as sin_leer
    from public.chats c
    join public.miembros m on m.box_id = c.box_id and m.user_id = c.alumno and m.rol = 'alumno'
    where c.box_id = p_box and (coach or c.alumno = auth.uid())
    order by c.esperando desc, c.ultimo desc limit 500) x);
end $$;
-- Para el número del icono: coach = conversaciones sin responder; alumno = mensajes del box sin leer
create or replace function public.chat_resumen(p_box uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if public.es_coach(p_box) then
    return json_build_object('coach', true,
      'esperando', (select count(*) from public.chats c join public.miembros m on m.box_id = c.box_id and m.user_id = c.alumno and m.rol = 'alumno' where c.box_id = p_box and c.esperando),
      'sin_leer', (select count(*) from public.chats c join public.miembros m on m.box_id = c.box_id and m.user_id = c.alumno and m.rol = 'alumno'
         where c.box_id = p_box and exists (select 1 from public.chat_mensajes u where u.chat_id = c.id and not u.de_box and u.borrado is null
           and u.id > coalesce((select l.hasta from public.chat_leido l where l.chat_id = c.id and l.user_id = auth.uid()), 0))));
  end if;
  if public.box_activo(p_box) and exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = auth.uid() and m.rol = 'alumno') then
    return json_build_object('coach', false, 'esperando', 0,
      'sin_leer', (select count(*) from public.chats c join public.chat_mensajes u on u.chat_id = c.id
         where c.box_id = p_box and c.alumno = auth.uid() and u.de_box and u.borrado is null
           and u.id > coalesce((select l.hasta from public.chat_leido l where l.chat_id = c.id and l.user_id = auth.uid()), 0)));
  end if;
  return json_build_object('coach', false, 'esperando', 0, 'sin_leer', 0);
end $$;
-- Si un alumno se va del box, se borra su conversación; si se va un coach, sus avisos y lo que llevaba leído
create or replace function public.chats_sale() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.rol = 'alumno' then
    delete from public.chats where box_id = old.box_id and alumno = old.user_id;
  elsif old.rol = 'coach' then
    delete from public.chat_leido l using public.chats c where c.id = l.chat_id and c.box_id = old.box_id and l.user_id = old.user_id;
    delete from public.notificaciones n using public.chats c where c.id = n.chat_id and c.box_id = old.box_id and n.user_id = old.user_id;
  end if;
  return null;
end $$;
drop trigger if exists miembros_chats_sale on public.miembros;
create trigger miembros_chats_sale after delete on public.miembros for each row execute function public.chats_sale();
revoke execute on function public.chats_sale() from public, anon, authenticated;
revoke execute on function public.chat_push(bigint[]) from public, anon, authenticated;
revoke execute on function public.chat_mio(uuid) from public, anon, authenticated;

-- ---------- 15. Calendario de competiciones (las publica el administrador y las ve todo el mundo) ----------
create table if not exists public.competiciones (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(nombre) between 1 and 120),
  inicio      date not null,
  fin         date,                                   -- vacío = un solo día
  online      boolean not null default false,
  lugar       text not null default '' check (char_length(lugar) <= 120),
  modalidades text[] not null default '{}' check (modalidades <@ array['individual', 'parejas', 'trios', 'equipos']::text[]),
  enlace      text not null check (char_length(enlace) <= 500 and enlace ~* '^https?://[^[:space:]]+$'),
  notas       text not null default '' check (char_length(notas) <= 1000),
  miniatura   text check (miniatura is null or (char_length(miniatura) < 40000 and miniatura like 'data:image/%')),
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  check (fin is null or fin >= inicio)
);
create index if not exists competiciones_inicio on public.competiciones (inicio);
-- el cartel entero (se carga solo al abrir la competición)
create table if not exists public.competiciones_cartel (
  id  uuid primary key references public.competiciones(id) on delete cascade,
  img text not null check (char_length(img) < 700000 and img like 'data:image/%')
);
-- cuánta gente entra en el enlace de cada competición (solo lo ve el administrador, y solo los números)
create table if not exists public.competiciones_clics (
  comp_id uuid not null references public.competiciones(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  veces   integer not null default 1,
  primero timestamptz not null default now(),
  ultimo  timestamptz not null default now(),
  primary key (comp_id, user_id)
);
alter table public.competiciones enable row level security;
alter table public.competiciones_cartel enable row level security;
alter table public.competiciones_clics enable row level security;
revoke all on public.competiciones from anon, authenticated;
revoke all on public.competiciones_cartel from anon, authenticated;
revoke all on public.competiciones_clics from anon, authenticated;
grant select on public.competiciones to authenticated;
grant select on public.competiciones_cartel to authenticated;
drop policy if exists competiciones_ver on public.competiciones;
create policy competiciones_ver on public.competiciones for select to authenticated using (true);
drop policy if exists competiciones_cartel_ver on public.competiciones_cartel;
create policy competiciones_cartel_ver on public.competiciones_cartel for select to authenticated using (true);
-- Publicar o cambiar una competición (p_id vacío = nueva). El cartel solo se toca si p_cartel_cambia.
create or replace function public.comp_guardar(p_id uuid, p_nombre text, p_inicio date, p_fin date, p_online boolean, p_lugar text,
  p_modalidades text[], p_enlace text, p_notas text, p_miniatura text, p_cartel text, p_cartel_cambia boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_nombre text := btrim(coalesce(p_nombre, '')); v_lugar text := btrim(coalesce(p_lugar, ''));
  v_enlace text := btrim(coalesce(p_enlace, '')); v_notas text := btrim(coalesce(p_notas, '')); v_mod text[];
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if v_nombre = '' or char_length(v_nombre) > 120 then raise exception 'comp_sin_nombre'; end if;
  if p_inicio is null or p_inicio < date '2020-01-01' or p_inicio > current_date + 1100 or (p_fin is not null and (p_fin < p_inicio or p_fin > p_inicio + 60)) then raise exception 'comp_fechas'; end if;
  if not coalesce(p_online, false) and v_lugar = '' then raise exception 'comp_lugar'; end if;
  if char_length(v_lugar) > 120 or char_length(v_notas) > 1000 then raise exception 'info_larga'; end if;
  select array_agg(distinct m order by m) into v_mod from unnest(coalesce(p_modalidades, '{}'::text[])) m where m in ('individual', 'parejas', 'trios', 'equipos');
  if v_mod is null or cardinality(v_mod) = 0 then raise exception 'comp_modalidad'; end if;
  if char_length(v_enlace) > 500 or v_enlace !~* '^https?://[^[:space:]]+$' then raise exception 'comp_enlace'; end if;
  if coalesce(p_cartel_cambia, false) and p_cartel is not null and (char_length(p_cartel) >= 700000 or p_cartel not like 'data:image/%'
     or p_miniatura is null or char_length(p_miniatura) >= 40000 or p_miniatura not like 'data:image/%') then raise exception 'comp_cartel'; end if;
  if p_id is null then
    insert into public.competiciones (nombre, inicio, fin, online, lugar, modalidades, enlace, notas)
    values (v_nombre, p_inicio, p_fin, coalesce(p_online, false), v_lugar, v_mod, v_enlace, v_notas) returning id into v_id;
  else
    update public.competiciones set nombre = v_nombre, inicio = p_inicio, fin = p_fin, online = coalesce(p_online, false), lugar = v_lugar,
      modalidades = v_mod, enlace = v_enlace, notas = v_notas, actualizado = now()
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'comp_no_existe'; end if;
  end if;
  if coalesce(p_cartel_cambia, false) then
    if p_cartel is null then
      delete from public.competiciones_cartel where id = v_id;
      update public.competiciones set miniatura = null where id = v_id;
    else
      insert into public.competiciones_cartel (id, img) values (v_id, p_cartel) on conflict (id) do update set img = excluded.img;
      update public.competiciones set miniatura = p_miniatura where id = v_id;
    end if;
  end if;
  return v_id;
end $$;
create or replace function public.comp_borrar(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  delete from public.competiciones where id = p_id;
  if not found then raise exception 'comp_no_existe'; end if;
end $$;
-- Alguien abre el enlace de una competición (las del administrador no cuentan)
create or replace function public.comp_clic(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.es_admin() then return; end if;
  if not exists (select 1 from public.competiciones where id = p_id) then return; end if;
  insert into public.competiciones_clics (comp_id, user_id) values (p_id, auth.uid())
    on conflict (comp_id, user_id) do update set veces = public.competiciones_clics.veces + 1, ultimo = now();
end $$;
-- Para el administrador: cuántas personas han entrado en cada enlace y cuántas veces
create or replace function public.comp_stats() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  return (select coalesce(json_object_agg(x.comp_id, json_build_object('personas', x.personas, 'veces', x.veces, 'ultimo', x.ultimo)), '{}'::json) from (
    select c.comp_id, count(*) as personas, sum(c.veces) as veces, max(c.ultimo) as ultimo from public.competiciones_clics c group by c.comp_id) x);
end $$;

-- ---------- 16. Tiendas de CrossFit (las publica el administrador y las ve todo el mundo) ----------
create table if not exists public.tiendas (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(nombre) between 1 and 80),
  enlace      text not null check (char_length(enlace) <= 500 and enlace ~* '^https?://[^[:space:]]+$'),
  logo        text check (logo is null or (char_length(logo) < 80000 and logo like 'data:image/%')),
  codigo      text not null default '' check (char_length(codigo) <= 40),   -- código de descuento (vacío = no hay)
  descuento   text not null default '' check (char_length(descuento) <= 80), -- qué da el código, p. ej. «10 % en toda la web»
  destacada   boolean not null default false,
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
-- cuánta gente entra en cada tienda (solo lo ve el administrador, y solo los números)
create table if not exists public.tiendas_clics (
  tienda_id uuid not null references public.tiendas(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  veces     integer not null default 1,
  primero   timestamptz not null default now(),
  ultimo    timestamptz not null default now(),
  primary key (tienda_id, user_id)
);
alter table public.tiendas enable row level security;
alter table public.tiendas_clics enable row level security;
revoke all on public.tiendas from anon, authenticated;
revoke all on public.tiendas_clics from anon, authenticated;
grant select on public.tiendas to authenticated;
drop policy if exists tiendas_ver on public.tiendas;
create policy tiendas_ver on public.tiendas for select to authenticated using (true);
-- Publicar o cambiar una tienda (p_id vacío = nueva). El logo solo se toca si p_logo_cambia.
create or replace function public.tienda_guardar(p_id uuid, p_nombre text, p_enlace text, p_logo text, p_logo_cambia boolean,
  p_codigo text, p_descuento text, p_destacada boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_nombre text := btrim(coalesce(p_nombre, '')); v_enlace text := btrim(coalesce(p_enlace, ''));
  v_codigo text := btrim(coalesce(p_codigo, '')); v_desc text := btrim(coalesce(p_descuento, ''));
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if v_nombre = '' or char_length(v_nombre) > 80 then raise exception 'tienda_sin_nombre'; end if;
  if char_length(v_enlace) > 500 or v_enlace !~* '^https?://[^[:space:]]+$' then raise exception 'comp_enlace'; end if;
  if char_length(v_codigo) > 40 or char_length(v_desc) > 80 then raise exception 'info_larga'; end if;
  if coalesce(p_logo_cambia, false) and p_logo is not null and (char_length(p_logo) >= 80000 or p_logo not like 'data:image/%') then raise exception 'tienda_logo'; end if;
  if p_id is null then
    insert into public.tiendas (nombre, enlace, codigo, descuento, destacada)
    values (v_nombre, v_enlace, v_codigo, v_desc, coalesce(p_destacada, false)) returning id into v_id;
  else
    update public.tiendas set nombre = v_nombre, enlace = v_enlace, codigo = v_codigo, descuento = v_desc, destacada = coalesce(p_destacada, false), actualizado = now()
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'tienda_no_existe'; end if;
  end if;
  if coalesce(p_logo_cambia, false) then update public.tiendas set logo = p_logo where id = v_id; end if;
  return v_id;
end $$;
-- Marcar o quitar como destacada (sin abrir el formulario)
create or replace function public.tienda_destacar(p_id uuid, p_destacada boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  update public.tiendas set destacada = coalesce(p_destacada, false), actualizado = now() where id = p_id;
  if not found then raise exception 'tienda_no_existe'; end if;
end $$;
create or replace function public.tienda_borrar(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  delete from public.tiendas where id = p_id;
  if not found then raise exception 'tienda_no_existe'; end if;
end $$;
-- Alguien entra en una tienda (las entradas del administrador no cuentan)
create or replace function public.tienda_clic(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.es_admin() then return; end if;
  if not exists (select 1 from public.tiendas where id = p_id) then return; end if;
  insert into public.tiendas_clics (tienda_id, user_id) values (p_id, auth.uid())
    on conflict (tienda_id, user_id) do update set veces = public.tiendas_clics.veces + 1, ultimo = now();
end $$;
-- Para el administrador: cuántas personas han entrado en cada tienda y cuántas veces
create or replace function public.tienda_stats() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  return (select coalesce(json_object_agg(x.tienda_id, json_build_object('personas', x.personas, 'veces', x.veces, 'ultimo', x.ultimo)), '{}'::json) from (
    select c.tienda_id, count(*) as personas, sum(c.veces) as veces, max(c.ultimo) as ultimo from public.tiendas_clics c group by c.tienda_id) x);
end $$;

-- ---------- 17. Asistencia: pasar lista, alumnos que dejan de venir y progreso ----------
-- Lo que marca el coach al pasar lista. Si no marca a alguien que reservó, cuenta la reserva (vino).
create table if not exists public.asistencia (
  box_id   uuid not null references public.boxes(id) on delete cascade,
  clase_id uuid not null references public.horario(id) on delete cascade,
  fecha    date not null,
  user_id  uuid not null references auth.users(id) on delete cascade,
  vino     boolean not null,
  extra    boolean not null default false,          -- vino sin reserva
  por      uuid references auth.users(id) on delete set null,
  marcado  timestamptz not null default now(),
  primary key (clase_id, fecha, user_id)
);
create index if not exists asistencia_box_user on public.asistencia (box_id, user_id, fecha);
alter table public.asistencia enable row level security;
revoke all on public.asistencia from anon, authenticated;
-- La clase de ese día (comprueba que es del box y que ese día de la semana hay esa clase)
create or replace function public.lista_clase(p_box uuid, p_clase uuid, p_fecha date) returns public.horario
language plpgsql stable security definer set search_path = public as $$
declare h public.horario;
begin
  select * into h from public.horario where id = p_clase and box_id = p_box;
  if not found or p_fecha is null or extract(isodow from p_fecha)::int <> h.dia then raise exception 'clase_no_existe'; end if;
  return h;
end $$;
-- Quién vino de verdad: los marcados como que vinieron + los que reservaron (y no se marcaron como falta) de clases ya terminadas
create or replace function public.asist_efectiva(p_box uuid, p_desde date, p_user uuid default null)
returns table (user_id uuid, clase_id uuid, fecha date)
language sql stable security definer set search_path = public as $$
  select a.user_id, a.clase_id, a.fecha from public.asistencia a
   where a.box_id = p_box and a.vino and a.fecha >= p_desde and (p_user is null or a.user_id = p_user)
  union
  select r.user_id, r.clase_id, r.fecha from public.reservas r join public.horario h on h.id = r.clase_id
   where r.box_id = p_box and r.estado = 'plaza' and r.fecha >= p_desde and (p_user is null or r.user_id = p_user)
     and public.clase_inicio(r.fecha, h.fin) < now()
     and not exists (select 1 from public.asistencia a where a.clase_id = r.clase_id and a.fecha = r.fecha and a.user_id = r.user_id and not a.vino)
$$;
-- Pasar lista: ver la lista de una clase (coach)
create or replace function public.lista_ver(p_box uuid, p_clase uuid, p_fecha date) returns json
language plpgsql stable security definer set search_path = public as $$
declare h public.horario; abre timestamptz; cierra timestamptz;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  h := public.lista_clase(p_box, p_clase, p_fecha);
  abre := public.clase_inicio(p_fecha, h.inicio) - interval '1 hour';
  cierra := public.clase_inicio(p_fecha, h.fin) + interval '24 hours';
  return json_build_object('abre', abre, 'cierra', cierra, 'abierta', now() between abre and cierra, 'terminada', public.clase_inicio(p_fecha, h.fin) < now(),
    'guardada', (select max(a.marcado) from public.asistencia a where a.clase_id = p_clase and a.fecha = p_fecha),
    'por', (select coalesce(m.nombre, '') from public.asistencia a left join public.miembros m on m.box_id = a.box_id and m.user_id = a.por
             where a.clase_id = p_clase and a.fecha = p_fecha order by a.marcado desc limit 1),
    'gente', (select coalesce(json_agg(x order by x.orden, x.nombre), '[]'::json) from (
      select r.user_id, m.nombre, r.estado, a.vino, false as extra, case r.estado when 'plaza' then 0 else 1 end as orden
        from public.reservas r join public.miembros m on m.box_id = r.box_id and m.user_id = r.user_id
        left join public.asistencia a on a.clase_id = r.clase_id and a.fecha = r.fecha and a.user_id = r.user_id
       where r.clase_id = p_clase and r.fecha = p_fecha
      union all
      select a.user_id, m.nombre, null, a.vino, true, 2
        from public.asistencia a join public.miembros m on m.box_id = a.box_id and m.user_id = a.user_id
       where a.clase_id = p_clase and a.fecha = p_fecha
         and not exists (select 1 from public.reservas r where r.clase_id = a.clase_id and r.fecha = a.fecha and r.user_id = a.user_id)) x));
end $$;
-- Pasar lista: marcar si vino (true), si no vino (false) o quitar la marca (null)
create or replace function public.lista_marcar(p_box uuid, p_clase uuid, p_fecha date, p_user uuid, p_vino boolean) returns void
language plpgsql security definer set search_path = public as $$
declare h public.horario;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  h := public.lista_clase(p_box, p_clase, p_fecha);
  if now() < public.clase_inicio(p_fecha, h.inicio) - interval '1 hour' then raise exception 'lista_no_abierta'; end if;
  if now() > public.clase_inicio(p_fecha, h.fin) + interval '24 hours' then raise exception 'lista_cerrada'; end if;
  if not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p_user and m.rol = 'alumno') then raise exception 'alumno_no_valido'; end if;
  if p_vino is null then
    delete from public.asistencia where clase_id = p_clase and fecha = p_fecha and user_id = p_user;
    return;
  end if;
  insert into public.asistencia (box_id, clase_id, fecha, user_id, vino, extra, por)
  values (p_box, p_clase, p_fecha, p_user, p_vino,
          not exists (select 1 from public.reservas r where r.clase_id = p_clase and r.fecha = p_fecha and r.user_id = p_user and r.estado = 'plaza'), auth.uid())
  on conflict (clase_id, fecha, user_id) do update set vino = excluded.vino, extra = excluded.extra, por = excluded.por, marcado = now();
end $$;
-- Pasar lista: guardar todos los cambios de una vez (o se guardan todos o ninguno). vino: true / false / null (quitar la marca)
create or replace function public.lista_guardar(p_box uuid, p_clase uuid, p_fecha date, p_marcas jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare h public.horario; m jsonb; u uuid; v boolean; n integer := 0;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  h := public.lista_clase(p_box, p_clase, p_fecha);
  if now() < public.clase_inicio(p_fecha, h.inicio) - interval '1 hour' then raise exception 'lista_no_abierta'; end if;
  if now() > public.clase_inicio(p_fecha, h.fin) + interval '24 hours' then raise exception 'lista_cerrada'; end if;
  if p_marcas is null or jsonb_typeof(p_marcas) <> 'array' or jsonb_array_length(p_marcas) > 300 then raise exception 'lista_no_valida'; end if;
  for m in select x from jsonb_array_elements(p_marcas) x loop
    if jsonb_typeof(m) <> 'object' or coalesce(jsonb_typeof(m->'user_id'), '') <> 'string' or coalesce(jsonb_typeof(m->'vino'), 'null') not in ('boolean', 'null') then raise exception 'lista_no_valida'; end if;
    u := (m->>'user_id')::uuid;
    v := (m->>'vino')::boolean;
    if not exists (select 1 from public.miembros x where x.box_id = p_box and x.user_id = u and x.rol = 'alumno') then raise exception 'alumno_no_valido'; end if;
    if v is null then
      delete from public.asistencia where clase_id = p_clase and fecha = p_fecha and user_id = u;
    else
      insert into public.asistencia (box_id, clase_id, fecha, user_id, vino, extra, por)
      values (p_box, p_clase, p_fecha, u, v,
              not exists (select 1 from public.reservas r where r.clase_id = p_clase and r.fecha = p_fecha and r.user_id = u and r.estado = 'plaza'), auth.uid())
      on conflict (clase_id, fecha, user_id) do update set vino = excluded.vino, extra = excluded.extra, por = excluded.por, marcado = now();
    end if;
    n := n + 1;
  end loop;
  return json_build_object('cambios', n, 'guardada', now());
end $$;
-- Pasar lista: «Han venido todos» (los que tenían plaza y aún no están marcados)
create or replace function public.lista_todos(p_box uuid, p_clase uuid, p_fecha date) returns integer
language plpgsql security definer set search_path = public as $$
declare h public.horario; n integer;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  h := public.lista_clase(p_box, p_clase, p_fecha);
  if now() < public.clase_inicio(p_fecha, h.inicio) - interval '1 hour' then raise exception 'lista_no_abierta'; end if;
  if now() > public.clase_inicio(p_fecha, h.fin) + interval '24 hours' then raise exception 'lista_cerrada'; end if;
  insert into public.asistencia (box_id, clase_id, fecha, user_id, vino, extra, por)
  select p_box, p_clase, p_fecha, r.user_id, true, false, auth.uid() from public.reservas r
   where r.clase_id = p_clase and r.fecha = p_fecha and r.estado = 'plaza'
     and not exists (select 1 from public.asistencia a where a.clase_id = r.clase_id and a.fecha = r.fecha and a.user_id = r.user_id)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
-- Alumnos que llevan 2 semanas o más sin venir (o que no han venido nunca desde que entraron hace más de 2 semanas)
create or replace function public.inactivos_box(p_box uuid)
returns table (user_id uuid, nombre text, ultima date, desde date, proxima date)
language sql stable security definer set search_path = public as $$
  with hoy as (select (now() at time zone 'Europe/Madrid')::date as d),
  ult as (select e.user_id, max(e.fecha) as ultima from public.asist_efectiva(p_box, (select d from hoy) - 400) e group by e.user_id),
  prox as (select r.user_id, min(r.fecha) as proxima from public.reservas r join public.horario h on h.id = r.clase_id
            where r.box_id = p_box and r.estado = 'plaza' and public.clase_inicio(r.fecha, h.inicio) > now() group by r.user_id)
  select m.user_id, m.nombre, u.ultima, (m.creado at time zone 'Europe/Madrid')::date, p.proxima
    from public.miembros m left join ult u on u.user_id = m.user_id left join prox p on p.user_id = m.user_id
   where m.box_id = p_box and m.rol = 'alumno'
     and coalesce(u.ultima, (m.creado at time zone 'Europe/Madrid')::date) <= (select d from hoy) - 14
   order by coalesce(u.ultima, (m.creado at time zone 'Europe/Madrid')::date), m.nombre
$$;
create or replace function public.inactivos(p_box uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return (select coalesce(json_agg(json_build_object('user_id', i.user_id, 'nombre', i.nombre, 'ultima', i.ultima, 'desde', i.desde, 'proxima', i.proxima)), '[]'::json) from public.inactivos_box(p_box) i);
end $$;
-- Una vez por semana (lunes desde las 9:00) aviso en la campanita a los coaches: quién lleva 2 semanas sin venir
create or replace function public.inactivos_avisar(p_ahora timestamptz default now()) returns integer
language plpgsql security definer set search_path = public as $$
declare loc timestamp := p_ahora at time zone 'Europe/Madrid'; b record; nombres text; total integer; n integer := 0; k integer;
begin
  if extract(isodow from loc)::int <> 1 or loc::time < time '09:00' then return 0; end if;
  for b in select x.id from public.boxes x where not x.pausado loop
    select count(*), string_agg(i.nombre, ', ' order by i.ultima nulls first) filter (where i.rn <= 3)
      into total, nombres
      from (select ib.*, row_number() over (order by ib.ultima nulls first) as rn from public.inactivos_box(b.id) ib where ib.proxima is null) i;
    if total = 0 then continue; end if;
    insert into public.notificaciones (user_id, tipo, titulo, texto)
    select m.user_id, 'inactivos', 'Alumnos que no vienen',
           nombres || case when total > 3 then ' y ' || (total - 3) || ' más' else '' end || case when total = 1 then ' lleva' else ' llevan' end || ' más de 2 semanas sin venir.'
      from public.miembros m
     where m.box_id = b.id and m.rol = 'coach'
       and not exists (select 1 from public.notificaciones nf where nf.user_id = m.user_id and nf.tipo = 'inactivos' and nf.creado > p_ahora - interval '6 days');
    get diagnostics k = row_count; n := n + k;
  end loop;
  return n;
end $$;
-- Progreso de un alumno: lo ve él y los coaches de su box
create or replace function public.progreso(p_box uuid, p_user uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p_user and m.rol = 'alumno') then raise exception 'alumno_no_valido'; end if;
  if not (p_user = auth.uid() or public.es_coach(p_box)) then raise exception 'solo_coach'; end if;
  return json_build_object(
    'asist', (select coalesce(json_agg(json_build_object('fecha', e.fecha) order by e.fecha), '[]'::json) from public.asist_efectiva(p_box, hoy - 7 * 26, p_user) e),
    'desde', (select (m.creado at time zone 'Europe/Madrid')::date from public.miembros m where m.box_id = p_box and m.user_id = p_user),
    'marcas', (select coalesce(json_agg(json_build_object('id', e.id, 'data', e.data)), '[]'::json) from public.entrenos e where e.user_id = p_user and e.col = 'marcas'),
    'res', (select coalesce(json_agg(x order by x.fecha desc, x.bloque), '[]'::json) from (
      select r.wod_id, r.bloque, w.fecha, r.valor, r.rx, r.det, w.sesion->>'titulo' as titulo, w.sesion->'bloques'->r.bloque as b,
        (select json_agg(json_build_object('valor', o.valor, 'rx', o.rx, 'det', o.det, 'yo', o.user_id = p_user)) from public.resultados o
          where o.box_id = r.box_id and o.wod_id = r.wod_id and o.bloque = r.bloque) as todos
        from public.resultados r join public.wods w on w.box_id = r.box_id and w.id = r.wod_id
       where r.box_id = p_box and r.user_id = p_user and w.fecha >= hoy - 400
       order by w.fecha desc limit 200) x));
end $$;
revoke execute on function public.lista_clase(uuid, uuid, date) from public, anon, authenticated;
revoke execute on function public.asist_efectiva(uuid, date, uuid) from public, anon, authenticated;
revoke execute on function public.inactivos_box(uuid) from public, anon, authenticated;
revoke execute on function public.inactivos_avisar(timestamptz) from public, anon, authenticated;
-- Si un alumno se va del box, se borra su asistencia de ese box
create or replace function public.asistencia_sale() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.asistencia where box_id = old.box_id and user_id = old.user_id;
  return null;
end $$;
drop trigger if exists miembros_asistencia_sale on public.miembros;
create trigger miembros_asistencia_sale after delete on public.miembros for each row execute function public.asistencia_sale();
revoke execute on function public.asistencia_sale() from public, anon, authenticated;

-- ---------- 18. Administración: todas las cuentas, borrar una cuenta, poner un box en pausa y darlo de baja ----------
-- Todas las cuentas (menos las de administrador), con dónde están y cuándo la usaron por última vez
create or replace function public.admin_cuentas() returns json
language plpgsql stable security definer set search_path = public as $$
declare hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  return (select coalesce(json_agg(x order by x.ultima desc nulls last, x.alta desc), '[]'::json) from (
    select u.id, lower(u.email) as email, u.created_at as alta, u.email_confirmed_at is not null as confirmada,
      public.ultima_vez(u.id, u.last_sign_in_at) as ultima,
      nullif(trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), '') as nombre,
      (select count(*) from public.actividad ac where ac.user_id = u.id and ac.dia > hoy - 30) as dias_30,
      (select coalesce(json_agg(json_build_object('box', bx.nombre, 'rol', m.rol, 'pausado', bx.pausado) order by bx.nombre), '[]'::json)
         from public.miembros m join public.boxes bx on bx.id = m.box_id where m.user_id = u.id) as boxes
    from auth.users u left join public.perfiles p on p.user_id = u.id
    where not exists (select 1 from public.admins ad where ad.email = lower(u.email))
    limit 5000) x);
end $$;
-- Borrar una cuenta y todo lo suyo (diario, marcas, perfil, resultados, reservas, chat…). Hay que escribir su correo para confirmar.
create or replace function public.admin_borrar_cuenta(p_user uuid, p_email text) returns boolean
language plpgsql security definer set search_path = public as $$
declare em text;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  select lower(u.email) into em from auth.users u where u.id = p_user;
  if em is null then raise exception 'cuenta_no_existe'; end if;
  if p_user = auth.uid() or exists (select 1 from public.admins a where a.email = em) then raise exception 'no_borrar_admin'; end if;
  if lower(btrim(coalesce(p_email, ''))) <> em then raise exception 'confirmacion_no_valida'; end if;
  delete from auth.users where id = p_user;
  return true;
end $$;
-- Poner un box en pausa o reactivarlo
create or replace function public.admin_pausar_box(p_box uuid, p_pausa boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  update public.boxes set pausado = coalesce(p_pausa, false), pausado_en = case when coalesce(p_pausa, false) then now() else null end where id = p_box;
  if not found then raise exception 'box_no_existe'; end if;
  return coalesce(p_pausa, false);
end $$;
-- Dar de baja un box: se borra con todo lo suyo (entrenos publicados, horario, reservas, ranking, anuncios, chat…). Las cuentas de su gente no se borran. Hay que escribir el nombre del box para confirmar.
create or replace function public.admin_borrar_box(p_box uuid, p_nombre text) returns boolean
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  select b.nombre into nm from public.boxes b where b.id = p_box;
  if nm is null then raise exception 'box_no_existe'; end if;
  if lower(btrim(coalesce(p_nombre, ''))) <> lower(btrim(nm)) then raise exception 'confirmacion_no_valida'; end if;
  delete from public.boxes where id = p_box;
  return true;
end $$;

-- ---------- 19. Dudas: lo que la gente pregunta desde «Preguntas frecuentes» y le llega al administrador ----------
create table if not exists public.dudas (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  rol        text not null default 'libre' check (rol in ('alumno', 'coach', 'libre')),
  box_id     uuid references public.boxes(id) on delete set null,
  texto      text not null check (char_length(texto) between 3 and 1000),
  creado     timestamptz not null default now(),
  leida      timestamptz,
  respuesta  text check (respuesta is null or char_length(respuesta) between 1 and 2000),
  respondida timestamptz
);
create index if not exists dudas_user on public.dudas (user_id, creado desc);
create index if not exists dudas_creado on public.dudas (creado desc);
alter table public.dudas enable row level security;
revoke all on public.dudas from anon, authenticated;
-- Mandar una duda (máximo 5 al día por persona). Le llega al administrador en su campana.
create or replace function public.duda_enviar(p_texto text) returns bigint
language plpgsql security definer set search_path = public as $$
declare t text := btrim(coalesce(p_texto, '')); r text := 'libre'; bx uuid; nid bigint; quien text;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if char_length(t) < 3 or char_length(t) > 1000 then raise exception 'duda_no_valida'; end if;
  if (select count(*) from public.dudas d where d.user_id = auth.uid() and d.creado > now() - interval '1 day') >= 5 then raise exception 'demasiadas_dudas'; end if;
  select m.rol, m.box_id into r, bx from public.miembros m where m.user_id = auth.uid() and m.rol in ('coach', 'alumno')
    order by (m.rol = 'coach') desc, m.creado limit 1;
  insert into public.dudas (user_id, rol, box_id, texto) values (auth.uid(), coalesce(r, 'libre'), bx, t) returning id into nid;
  select coalesce(nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), ''), lower(u.email)) into quien
    from auth.users u left join public.perfiles p on p.user_id = u.id where u.id = auth.uid();
  insert into public.notificaciones (user_id, tipo, titulo, texto)
  select u.id, 'duda', 'Nueva duda', quien || ': ' || left(t, 200) from auth.users u join public.admins a on a.email = lower(u.email);
  return nid;
end $$;
-- Las dudas que he mandado yo, con su respuesta
create or replace function public.mis_dudas() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.creado desc), '[]'::json) from (
    select d.id, d.texto, d.creado, d.respuesta, d.respondida from public.dudas d where d.user_id = auth.uid() order by d.creado desc limit 20) x;
$$;
-- El administrador: todas las dudas, las sin leer primero
create or replace function public.admin_dudas() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  return (select coalesce(json_agg(x order by (x.leida is null) desc, x.creado desc), '[]'::json) from (
    select d.id, d.texto, d.creado, d.leida, d.respuesta, d.respondida, d.rol, lower(u.email) as email, b.nombre as box,
      nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), '') as nombre
    from public.dudas d join auth.users u on u.id = d.user_id left join public.perfiles p on p.user_id = d.user_id left join public.boxes b on b.id = d.box_id
    order by d.creado desc limit 300) x);
end $$;
create or replace function public.admin_duda_leida(p_id bigint, p_leida boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  update public.dudas set leida = case when coalesce(p_leida, true) then coalesce(leida, now()) else null end where id = p_id;
  if not found then raise exception 'duda_no_existe'; end if;
end $$;
-- Responder: la respuesta le llega a esa persona en su campana
create or replace function public.admin_duda_responder(p_id bigint, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare t text := btrim(coalesce(p_texto, '')); d public.dudas;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if char_length(t) < 1 or char_length(t) > 2000 then raise exception 'respuesta_no_valida'; end if;
  update public.dudas set respuesta = t, respondida = now(), leida = coalesce(leida, now()) where id = p_id returning * into d;
  if not found then raise exception 'duda_no_existe'; end if;
  insert into public.notificaciones (user_id, tipo, titulo, texto) values (d.user_id, 'duda_resp', 'Respuesta a tu duda', left(t, 300));
end $$;
create or replace function public.admin_duda_borrar(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  delete from public.dudas where id = p_id;
  if not found then raise exception 'duda_no_existe'; end if;
end $$;

-- ---------- 20. Ejercicios nuevos: los que la gente crea o escribe y no están en Wodia. Le llegan al administrador ----------
-- Clave para no repetir el mismo ejercicio escrito de otra forma (mayúsculas, tildes, espacios, plural)
create or replace function public.ej_clave(t text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(regexp_replace(translate(lower(coalesce(t, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'), 's\M', '', 'g'), '[^a-z0-9]+', '', 'g');
$$;
create table if not exists public.ej_nuevos (
  id       bigserial primary key,
  clave    text not null unique check (char_length(clave) between 2 and 80),
  nombre   text not null check (char_length(nombre) between 3 and 80),
  cat      text check (cat is null or char_length(cat) <= 12),
  tip      text check (tip is null or char_length(tip) <= 600),
  estado   text not null default 'nuevo' check (estado in ('nuevo', 'anadir', 'anadido', 'descartado')),
  ex_id    text check (ex_id is null or char_length(ex_id) <= 80),
  creado   timestamptz not null default now(),
  ultimo   timestamptz not null default now(),
  resuelto timestamptz
);
create index if not exists ej_nuevos_estado on public.ej_nuevos (estado, ultimo desc);
alter table public.ej_nuevos enable row level security;
revoke all on public.ej_nuevos from anon, authenticated;
-- Quién lo usa (una fila por persona), desde qué box y dónde lo puso
create table if not exists public.ej_nuevos_uso (
  ej_id   bigint not null references public.ej_nuevos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  box_id  uuid references public.boxes(id) on delete set null,
  origen  text not null default 'entreno' check (origen in ('lista', 'entreno', 'box')),
  creado  timestamptz not null default now(),
  primary key (ej_id, user_id)
);
create index if not exists ej_nuevos_uso_user on public.ej_nuevos_uso (user_id, creado desc);
alter table public.ej_nuevos_uso enable row level security;
revoke all on public.ej_nuevos_uso from anon, authenticated;
-- La campanita puede llevar a un ejercicio
alter table public.notificaciones add column if not exists ex_id text;
-- Alguien crea o escribe ejercicios que no están en Wodia (máximo 30 por vez y 40 al día por persona).
-- Si alguno es la primera vez que aparece, al administrador le llega un aviso a la campana.
create or replace function public.ej_nuevo_avisar(p_items jsonb, p_origen text default 'entreno', p_box uuid default null) returns integer
language plpgsql security definer set search_path = public as $$
declare it jsonb; nm text; k text; c text; tp text; eid bigint; n integer := 0; o text; bx uuid; bxn text; quien text; usados integer; nuevos text[] := '{}';
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if public.es_admin() then return 0; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 30 then raise exception 'ejercicios_no_validos'; end if;
  o := case when p_origen in ('lista', 'entreno', 'box') then p_origen else 'entreno' end;
  if p_box is not null and public.es_miembro(p_box) then bx := p_box;
  else
    select m.box_id into bx from public.miembros m where m.user_id = auth.uid() and m.rol in ('coach', 'alumno')
      order by (m.rol = 'coach') desc, m.creado limit 1;
  end if;
  select b.nombre into bxn from public.boxes b where b.id = bx;
  select count(*) into usados from public.ej_nuevos_uso u where u.user_id = auth.uid() and u.creado > now() - interval '1 day';
  for it in select * from jsonb_array_elements(p_items) loop
    exit when usados >= 40;
    if jsonb_typeof(it) <> 'object' then continue; end if;
    nm := btrim(regexp_replace(coalesce(it->>'n', ''), '\s+', ' ', 'g'));
    k := public.ej_clave(nm);
    if char_length(nm) < 3 or char_length(nm) > 80 or char_length(k) < 2 or k !~ '[a-z]' then continue; end if;
    c := nullif(left(btrim(coalesce(it->>'cat', '')), 12), '');
    tp := nullif(left(btrim(coalesce(it->>'tip', '')), 600), '');
    eid := null;
    insert into public.ej_nuevos (clave, nombre, cat, tip) values (k, nm, c, tp) on conflict (clave) do nothing returning id into eid;
    if eid is not null then
      nuevos := nuevos || nm;
    else
      select e.id into eid from public.ej_nuevos e where e.clave = k;
      update public.ej_nuevos set cat = coalesce(cat, c), tip = coalesce(tip, tp)
        where id = eid and ((cat is null and c is not null) or (tip is null and tp is not null));
    end if;
    insert into public.ej_nuevos_uso (ej_id, user_id, box_id, origen) values (eid, auth.uid(), bx, o) on conflict (ej_id, user_id) do nothing;
    if found then
      n := n + 1; usados := usados + 1;
      update public.ej_nuevos set ultimo = now() where id = eid;
    end if;
  end loop;
  if array_length(nuevos, 1) > 0 then
    select coalesce(nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), ''), lower(u.email)) into quien
      from auth.users u left join public.perfiles p on p.user_id = u.id where u.id = auth.uid();
    insert into public.notificaciones (user_id, tipo, titulo, texto)
    select u.id, 'ej_nuevo', case when array_length(nuevos, 1) = 1 then 'Ejercicio nuevo' else array_length(nuevos, 1) || ' ejercicios nuevos' end,
      left(quien || ' ha añadido «' || array_to_string(nuevos, '», «') || '»' || coalesce(' · ' || bxn, ''), 300)
    from auth.users u join public.admins a on a.email = lower(u.email);
  end if;
  return n;
end $$;
-- El administrador: todos, primero los nuevos, con cuánta gente los usa y desde qué boxes
create or replace function public.admin_ej_nuevos() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  return (select coalesce(json_agg(x order by x.orden, x.ultimo desc), '[]'::json) from (
    select e.id, e.nombre, e.cat, e.tip, e.estado, e.ex_id, e.creado, e.ultimo, e.resuelto,
      case e.estado when 'nuevo' then 0 when 'anadir' then 1 when 'anadido' then 2 else 3 end as orden,
      (select count(*) from public.ej_nuevos_uso u where u.ej_id = e.id) as personas,
      (select coalesce(json_agg(distinct b.nombre), '[]'::json) from public.ej_nuevos_uso u join public.boxes b on b.id = u.box_id where u.ej_id = e.id) as boxes,
      (select coalesce(json_agg(distinct u.origen), '[]'::json) from public.ej_nuevos_uso u where u.ej_id = e.id) as origenes,
      (select coalesce(nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), ''), lower(us.email))
         from public.ej_nuevos_uso u join auth.users us on us.id = u.user_id left join public.perfiles p on p.user_id = u.user_id
         where u.ej_id = e.id order by u.creado limit 1) as quien
    from public.ej_nuevos e order by orden, e.ultimo desc limit 500) x);
end $$;
-- Apuntarlo para añadir, descartarlo o devolverlo a «nuevos»
create or replace function public.admin_ej_estado(p_id bigint, p_estado text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if p_estado is null or p_estado not in ('nuevo', 'anadir', 'descartado') then raise exception 'estado_no_valido'; end if;
  update public.ej_nuevos set estado = p_estado, resuelto = case when p_estado = 'descartado' then now() end where id = p_id and estado <> 'anadido';
  if not found then raise exception 'ej_no_existe'; end if;
end $$;
-- Ya está en Wodia con su dibujo: se marca y a quien lo usa le llega un aviso. Solo el servidor y el administrador.
create or replace function public.ej_publicar(p_id bigint, p_ex text) returns integer
language plpgsql security definer set search_path = public as $$
declare e public.ej_nuevos; n integer;
begin
  if coalesce(btrim(p_ex), '') = '' or char_length(p_ex) > 80 then raise exception 'ej_no_valido'; end if;
  update public.ej_nuevos set estado = 'anadido', ex_id = btrim(p_ex), resuelto = now() where id = p_id and estado <> 'anadido' returning * into e;
  if not found then return 0; end if;
  insert into public.notificaciones (user_id, tipo, titulo, texto, ex_id)
  select u.user_id, 'ej_listo', 'Ejercicio añadido', '«' || e.nombre || '» ya está en Wodia con su dibujo.', e.ex_id
    from public.ej_nuevos_uso u where u.ej_id = e.id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.ej_publicar(bigint, text) from public, anon, authenticated;
create or replace function public.admin_ej_anadido(p_id bigint, p_ex text) returns integer
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  return public.ej_publicar(p_id, p_ex);
end $$;

-- ---------- 21. «Quiero Wodia en mi box»: quien usa Wodia sin box pide que lo pongamos en su gimnasio (v30) ----------
create table if not exists public.peticiones (
  id        bigserial primary key,
  user_id   uuid not null references auth.users(id) on delete cascade,
  box       text not null check (char_length(box) between 2 and 80),
  ciudad    text not null check (char_length(ciudad) between 2 and 60),
  rol       text not null check (rol in ('coach', 'alumno')),       -- coach (o dueño) / alumno
  contacto  text not null check (char_length(contacto) between 5 and 120),
  nota      text check (nota is null or char_length(nota) <= 500),
  creado    timestamptz not null default now(),
  atendida  timestamptz
);
create index if not exists peticiones_user on public.peticiones (user_id, creado desc);
alter table public.peticiones enable row level security;
revoke all on public.peticiones from anon, authenticated;
-- Pedirlo (máximo 3 al día por persona). Le llega al administrador en su campana.
create or replace function public.peticion_enviar(p_box text, p_ciudad text, p_rol text, p_contacto text, p_nota text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare bx text := btrim(regexp_replace(coalesce(p_box, ''), '\s+', ' ', 'g')); ci text := btrim(regexp_replace(coalesce(p_ciudad, ''), '\s+', ' ', 'g'));
  co text := btrim(coalesce(p_contacto, '')); nt text := nullif(btrim(coalesce(p_nota, '')), ''); nid bigint; quien text;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if public.es_admin() then raise exception 'solo_usuarios'; end if;
  if char_length(bx) < 2 or char_length(bx) > 80 or char_length(ci) < 2 or char_length(ci) > 60 or p_rol not in ('coach', 'alumno')
     or char_length(co) < 5 or char_length(co) > 120 or char_length(coalesce(nt, '')) > 500 then raise exception 'peticion_no_valida'; end if;
  if (select count(*) from public.peticiones x where x.user_id = auth.uid() and x.creado > now() - interval '1 day') >= 3 then raise exception 'demasiadas_peticiones'; end if;
  insert into public.peticiones (user_id, box, ciudad, rol, contacto, nota) values (auth.uid(), bx, ci, p_rol, co, nt) returning id into nid;
  select coalesce(nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), ''), lower(u.email)) into quien
    from auth.users u left join public.perfiles p on p.user_id = u.id where u.id = auth.uid();
  insert into public.notificaciones (user_id, tipo, titulo, texto)
  select u.id, 'peticion', 'Quieren Wodia en su box', left(quien || ' · ' || bx || ' (' || ci || ')' || case when p_rol = 'coach' then ' · es coach o dueño' else ' · es alumno' end, 300)
    from auth.users u join public.admins a on a.email = lower(u.email);
  return nid;
end $$;
-- Las que he mandado yo
create or replace function public.mis_peticiones() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.creado desc), '[]'::json) from (
    select x.id, x.box, x.ciudad, x.creado, x.atendida from public.peticiones x where x.user_id = auth.uid() order by x.creado desc limit 10) x;
$$;
-- El administrador: todas, las pendientes primero
create or replace function public.admin_peticiones() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  return (select coalesce(json_agg(x order by (x.atendida is null) desc, x.creado desc), '[]'::json) from (
    select x.id, x.box, x.ciudad, x.rol, x.contacto, x.nota, x.creado, x.atendida, lower(u.email) as email, x.origen, x.socios,
      coalesce(nullif(btrim(coalesce(x.nombre, '')), ''), nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), '')) as nombre
    from public.peticiones x left join auth.users u on u.id = x.user_id left join public.perfiles p on p.user_id = x.user_id
    order by x.creado desc limit 300) x);
end $$;
create or replace function public.admin_peticion_atendida(p_id bigint, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  update public.peticiones set atendida = case when coalesce(p_ok, true) then coalesce(atendida, now()) else null end where id = p_id;
  if not found then raise exception 'peticion_no_existe'; end if;
end $$;
create or replace function public.admin_peticion_borrar(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  delete from public.peticiones where id = p_id;
  if not found then raise exception 'peticion_no_existe'; end if;
end $$;
-- Bajas de cada box (para ver altas y bajas del mes): quien era coach o alumno y sale o le quitan
create table if not exists public.box_bajas (
  box_id  uuid not null references public.boxes(id) on delete cascade,
  user_id uuid not null,
  rol     text not null,
  fecha   timestamptz not null default now()
);
create index if not exists box_bajas_box on public.box_bajas (box_id, fecha);
alter table public.box_bajas enable row level security;
revoke all on public.box_bajas from anon, authenticated;
create or replace function public.miembros_al_salir() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- si se borra el box entero no se apunta nada
  if old.rol in ('coach', 'alumno') and exists (select 1 from public.boxes b where b.id = old.box_id) then
    insert into public.box_bajas (box_id, user_id, rol) values (old.box_id, old.user_id, old.rol);
  end if;
  return null;
end $$;
drop trigger if exists miembros_baja on public.miembros;
create trigger miembros_baja after delete on public.miembros for each row execute function public.miembros_al_salir();

-- ---------- v32: Wodia Plus ----------
-- Quien entrena por libre sin Plus: ve sus entrenos de los últimos 7 días; los de 7 a 29 días quedan bloqueados
-- y a los 30 días se borran (con aviso en la app y por correo unos días antes).
-- Guardan todo: quien tiene Plus, los coaches y alumnos de un box activo y el administrador.
-- Está apagado hasta que el administrador lo encienda (plus_config.activo).
create table if not exists public.plus_config (
  id           smallint primary key default 1 check (id = 1),
  activo       boolean not null default false,
  precio       numeric(6,2) check (precio is null or (precio > 0 and precio <= 999)),  -- euros al mes (lo pone el administrador)
  precio_anual numeric(6,2) check (precio_anual is null or (precio_anual > 0 and precio_anual <= 9999)),  -- euros al año
  ultima       date,
  actualizado  timestamptz not null default now()
);
alter table public.plus_config add column if not exists precio numeric(6,2) check (precio is null or (precio > 0 and precio <= 999));
alter table public.plus_config add column if not exists precio_anual numeric(6,2) check (precio_anual is null or (precio_anual > 0 and precio_anual <= 9999));
insert into public.plus_config (id) values (1) on conflict (id) do nothing;
alter table public.plus_config enable row level security;
revoke all on public.plus_config from anon, authenticated;

create table if not exists public.plus (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  hasta    date,                                   -- vacío = sin fecha de fin
  origen   text not null default 'manual' check (origen in ('manual', 'pago')),
  nota     text not null default '' check (char_length(nota) <= 200),
  creado   timestamptz not null default now()
);
alter table public.plus enable row level security;
revoke all on public.plus from anon, authenticated;

create table if not exists public.plus_avisos (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  enviado   date not null,
  peticion  bigint
);
alter table public.plus_avisos enable row level security;
revoke all on public.plus_avisos from anon, authenticated;

-- ¿Está encendido? (lo pregunta la app también sin cuenta)
create or replace function public.plus_activo() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select c.activo from public.plus_config c where c.id = 1), false);
$$;

-- ¿Esta persona guarda todo su historial?
create or replace function public.plus_guarda_todo(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.plus p where p.user_id = u and (p.hasta is null or p.hasta >= current_date))
      or exists (select 1 from public.miembros m join public.boxes b on b.id = m.box_id
                  where m.user_id = u and m.rol in ('coach', 'alumno') and not coalesce(b.pausado, false))
      or exists (select 1 from public.admins a join auth.users x on lower(x.email) = a.email where x.id = u);
$$;
revoke execute on function public.plus_guarda_todo(uuid) from public, anon, authenticated;

-- Mi situación (para la app)
create or replace function public.plus_estado() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid(); p public.plus%rowtype; bx boolean;
begin
  if u is null then return (select jsonb_build_object('activo', c.activo, 'precio', c.precio, 'precio_anual', c.precio_anual) from public.plus_config c where c.id = 1); end if;
  select * into p from public.plus where user_id = u;
  bx := exists (select 1 from public.miembros m join public.boxes b on b.id = m.box_id
                 where m.user_id = u and m.rol in ('coach', 'alumno') and not coalesce(b.pausado, false));
  return jsonb_build_object('activo', public.plus_activo(),
    'plus', p.user_id is not null and (p.hasta is null or p.hasta >= current_date),
    'hasta', p.hasta, 'box', bx, 'admin', public.es_admin(),
    'precio', (select c.precio from public.plus_config c where c.id = 1),
    'precio_anual', (select c.precio_anual from public.plus_config c where c.id = 1));
end $$;

-- Administrador: encender o apagar, ver, dar y quitar Plus
create or replace function public.plus_admin_activar(encender boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo el administrador' using errcode = '42501'; end if;
  update public.plus_config set activo = coalesce(encender, false), actualizado = now() where id = 1;
  return coalesce(encender, false);
end $$;

-- los precios que enseña la app, al mes y al año (vacío: sin ese precio)
drop function if exists public.plus_admin_precio(numeric);
create or replace function public.plus_admin_precios(mes numeric, anio numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo el administrador' using errcode = '42501'; end if;
  if mes is not null and (mes <= 0 or mes > 999) then raise exception 'Precio al mes no válido' using errcode = '22023'; end if;
  if anio is not null and (anio <= 0 or anio > 9999) then raise exception 'Precio al año no válido' using errcode = '22023'; end if;
  update public.plus_config set precio = round(mes, 2), precio_anual = round(anio, 2), actualizado = now() where id = 1;
  return jsonb_build_object('precio', round(mes, 2), 'precio_anual', round(anio, 2));
end $$;

create or replace function public.plus_admin_lista() returns table (email text, nombre text, hasta date, origen text, nota text, creado timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo el administrador' using errcode = '42501'; end if;
  return query
    select x.email::text, trim(coalesce(f.nombre, '') || ' ' || coalesce(f.apellidos, ''))::text, p.hasta, p.origen, p.nota, p.creado
      from public.plus p join auth.users x on x.id = p.user_id left join public.perfiles f on f.user_id = p.user_id
     order by p.creado desc;
end $$;

create or replace function public.plus_admin_dar(correo text, fin date, txt text) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not public.es_admin() then raise exception 'Solo el administrador' using errcode = '42501'; end if;
  select x.id into u from auth.users x where lower(x.email) = lower(trim(coalesce(correo, ''))) limit 1;
  if u is null then return 'no_existe'; end if;
  insert into public.plus (user_id, hasta, origen, nota) values (u, fin, 'manual', left(coalesce(txt, ''), 200))
    on conflict (user_id) do update set hasta = excluded.hasta, nota = excluded.nota, origen = 'manual';
  return 'ok';
end $$;

create or replace function public.plus_admin_quitar(correo text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'Solo el administrador' using errcode = '42501'; end if;
  delete from public.plus p using auth.users x where x.id = p.user_id and lower(x.email) = lower(trim(coalesce(correo, '')));
  return case when found then 'ok' else 'no_existe' end;
end $$;

-- Tarea de cada día (la lanza el servidor): borra los entrenos de 30 días o más de quien no guarda todo
-- y avisa, como mucho una vez por semana, a quien tiene entrenos que se borran en los próximos 3 días:
-- en la campanita y al móvil; por correo solo si no tiene las notificaciones activadas.
create or replace function public.plus_tarea() returns integer
language plpgsql security definer set search_path = public as $$
declare cfg public.plus_config%rowtype; n integer := 0; v record; k text; snd text; purl text; ptok text; subs jsonb; req bigint; v_html text; v_sub text; v_txt text; borra date;
begin
  select * into cfg from public.plus_config where id = 1 for update;
  if not found or not cfg.activo or cfg.ultima = current_date then return 0; end if;
  update public.plus_config set ultima = current_date where id = 1;
  delete from public.entrenos e
   where e.col = 'sesiones' and (e.data->>'fecha') ~ '^\d{4}-\d{2}-\d{2}$'
     and (e.data->>'fecha')::date <= current_date - 30
     and not public.plus_guarda_todo(e.user_id);
  get diagnostics n = row_count;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into snd from vault.decrypted_secrets where name = 'brevo_remitente' limit 1;
  select decrypted_secret into purl from vault.decrypted_secrets where name = 'push_url' limit 1;
  select decrypted_secret into ptok from vault.decrypted_secrets where name = 'push_token' limit 1;
  for v in
    select e.user_id, x.email, count(*) as cuantos, min((e.data->>'fecha')::date) as primero
      from public.entrenos e join auth.users x on x.id = e.user_id
     where e.col = 'sesiones' and (e.data->>'fecha') ~ '^\d{4}-\d{2}-\d{2}$'
       and (e.data->>'fecha')::date between current_date - 29 and current_date - 27
       and coalesce(x.email, '') <> ''
       and not public.plus_guarda_todo(e.user_id)
       and not exists (select 1 from public.plus_avisos a where a.user_id = e.user_id and a.enviado > current_date - 7)
     group by e.user_id, x.email
  loop
    borra := v.primero + 30;
    req := null;
    -- campanita y móvil
    insert into public.notificaciones (user_id, tipo, titulo, texto, fecha) values (v.user_id, 'plus',
      case when v.cuantos = 1 then 'Un entreno tuyo se borrará pronto' else v.cuantos || ' entrenos tuyos se borrarán pronto' end,
      'Se borrarán a partir del ' || to_char(borra, 'DD/MM/YYYY') || '. Sin Wodia Plus se guardan los entrenos de los últimos 30 días.', borra);
    select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into subs from public.push_subs s where s.user_id = v.user_id;
    if purl is not null and ptok is not null and subs is not null then
      perform net.http_post(url := purl,
        body := jsonb_build_object('subs', subs, 'title', case when v.cuantos = 1 then 'Un entreno tuyo se borrará pronto' else v.cuantos || ' entrenos tuyos se borrarán pronto' end,
          'body', 'A partir del ' || to_char(borra, 'DD/MM/YYYY') || '. Con Wodia Plus se guarda todo.', 'url', './#plus', 'tag', 'plus-borrar'),
        headers := jsonb_build_object('x-wodia', ptok, 'Content-Type', 'application/json'));
    end if;
    -- correo, solo si no tiene las notificaciones activadas
    if subs is null and k is not null and snd is not null then
    v_sub := case when v.cuantos = 1 then 'Un entreno tuyo se borrará pronto' else v.cuantos || ' entrenos tuyos se borrarán pronto' end;
    v_txt := case when v.cuantos = 1 then 'Tienes un entreno de hace casi un mes que se borrará' else 'Tienes ' || v.cuantos || ' entrenos de hace casi un mes que se borrarán' end
      || ' a partir del <b style="color:#f1efe9">' || to_char(borra, 'DD/MM/YYYY') || '</b>. Sin Wodia Plus, Wodia guarda los entrenos de los últimos 30 días.';
    v_html := '<div style="background:#16181b;padding:28px 12px;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;color:#f1efe9">'
      || '<div style="max-width:480px;margin:0 auto">'
      || '<div style="margin:0 0 16px"><img src="https://porti-11.github.io/entrenos-crossfit/icons/icon-192.png" width="40" height="40" alt="" style="border-radius:10px;vertical-align:middle">'
      || '<span style="font-weight:800;letter-spacing:.08em;font-size:20px;vertical-align:middle;margin-left:10px;color:#f1efe9">WODIA</span></div>'
      || '<div style="background:#1f2125;border:1px solid #2e3136;border-radius:16px;padding:24px 20px">'
      || '<div style="font-size:24px;line-height:1.15;font-weight:800;letter-spacing:.02em;text-transform:uppercase;margin:0 0 12px;color:#f1efe9">Tus entrenos se borrarán pronto</div>'
      || '<p style="font-size:15px;line-height:1.55;margin:0 0 16px;color:#d9d6cf">' || v_txt || '</p>'
      || '<p style="font-size:15px;line-height:1.55;margin:0 0 20px;color:#d9d6cf">Con <b style="color:#ff6a2b">Wodia Plus</b> se guarda todo tu historial, sin límite.</p>'
      || '<p style="text-align:center;margin:0 0 18px"><a href="https://porti-11.github.io/entrenos-crossfit/#plus" style="display:inline-block;background:#ff6a2b;color:#1a0e07;text-decoration:none;font-weight:800;font-size:16px;padding:14px 26px;border-radius:12px">Ver Wodia Plus</a></p>'
      || '<p style="font-size:13px;line-height:1.5;color:#9b9ba1;margin:0">Si entrenas en un box que usa Wodia, únete a él desde la app y se guardará todo.</p></div>'
      || '<p style="text-align:center;font-size:12px;color:#6f6f75;margin:16px 0 0">Te escribimos porque tienes cuenta en Wodia.</p></div></div>';
    select net.http_post(
      url := 'https://api.brevo.com/v3/smtp/email',
      body := jsonb_build_object('sender', jsonb_build_object('name', 'Wodia', 'email', snd), 'to', jsonb_build_array(jsonb_build_object('email', v.email)),
                                 'subject', v_sub, 'htmlContent', v_html),
      headers := jsonb_build_object('api-key', k, 'Content-Type', 'application/json', 'Accept', 'application/json')
    ) into req;
    end if;
    insert into public.plus_avisos (user_id, enviado, peticion) values (v.user_id, current_date, req)
      on conflict (user_id) do update set enviado = excluded.enviado, peticion = excluded.peticion;
  end loop;
  return n;
end $$;
revoke execute on function public.plus_tarea() from public, anon, authenticated;
revoke execute on function public.plus_activo() from public;
grant execute on function public.plus_activo() to anon, authenticated;

-- ---------- v33: Tarifas del box ----------
-- Cada box crea sus tarifas (precio al mes, días, franjas horarias y clases por semana o mes) y el coach
-- asigna una a cada alumno con su fecha de pago. Sin tarifa, el alumno reserva todo como siempre.
-- Si la cuota vence, tiene 7 días para pagar; pasados esos 7 días no puede reservar hasta que el coach marque el pago.
create table if not exists public.tarifas (
  id       uuid primary key default gen_random_uuid(),
  box_id   uuid not null references public.boxes(id) on delete cascade,
  nombre   text not null check (char_length(nombre) between 1 and 40),
  precio   numeric(7,2) check (precio is null or (precio >= 0 and precio <= 9999)),   -- euros al mes
  dias     smallint[] check (dias is null or (cardinality(dias) between 1 and 7 and dias <@ array[1,2,3,4,5,6,7]::smallint[])),  -- vacío: todos
  franjas  jsonb not null default '[]'::jsonb check (jsonb_typeof(franjas) = 'array' and jsonb_array_length(franjas) <= 6),  -- [{desde, hasta}], vacío: todo el día
  limite   smallint check (limite is null or limite between 1 and 99),  -- vacío: sin límite
  periodo  text not null default 'semana' check (periodo in ('semana', 'mes')),
  orden    smallint not null default 0,
  creado   timestamptz not null default now()
);
create index if not exists tarifas_box on public.tarifas (box_id);
alter table public.tarifas enable row level security;
revoke all on public.tarifas from anon, authenticated;
grant select on public.tarifas to authenticated;
drop policy if exists tarifas_ver on public.tarifas;
create policy tarifas_ver on public.tarifas for select to authenticated using (public.es_miembro(box_id));

-- la tarifa de cada alumno; vence: el día en que tiene que pagar (vacío: sin control de pagos)
create table if not exists public.alumno_tarifa (
  box_id     uuid not null,
  user_id    uuid not null,
  tarifa_id  uuid not null references public.tarifas(id) on delete cascade,
  vence      date,
  creado     timestamptz not null default now(),
  primary key (box_id, user_id),
  foreign key (box_id, user_id) references public.miembros(box_id, user_id) on delete cascade
);
alter table public.alumno_tarifa enable row level security;
revoke all on public.alumno_tarifa from anon, authenticated;
grant select on public.alumno_tarifa to authenticated;
drop policy if exists alumno_tarifa_ver on public.alumno_tarifa;
create policy alumno_tarifa_ver on public.alumno_tarifa for select to authenticated
  using (public.es_coach(box_id) or (user_id = auth.uid() and public.es_miembro(box_id)));

-- pagos que marca el coach (y, más adelante, los que se hagan desde la app)
create table if not exists public.pagos (
  id          bigserial primary key,
  box_id      uuid not null,
  user_id     uuid not null,
  importe     numeric(7,2) check (importe is null or importe >= 0),
  hasta       date not null,
  origen      text not null default 'coach' check (origen in ('coach', 'app')),
  marcado_por uuid references auth.users(id) on delete set null,
  creado      timestamptz not null default now(),
  nombre      text,  -- v36: el nombre del alumno en el box, para verlo aunque ya no esté
  foreign key (box_id) references public.boxes(id) on delete cascade,
  foreign key (user_id) references auth.users(id) on delete cascade
);
create index if not exists pagos_box_user on public.pagos (box_id, user_id, creado desc);
-- v36: los pagos ya no se borran cuando el alumno sale del box. Solo se borran si borra su cuenta,
-- si se borra el box o si el coach borra el historial de un antiguo alumno.
alter table public.pagos add column if not exists nombre text;
update public.pagos p set nombre = m.nombre from public.miembros m
 where p.nombre is null and m.box_id = p.box_id and m.user_id = p.user_id;
do $$
declare c text;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.pagos'::regclass and contype = 'f' and confrelid = 'public.miembros'::regclass loop
    execute 'alter table public.pagos drop constraint ' || quote_ident(c);
  end loop;
  if not exists (select 1 from pg_constraint where conrelid = 'public.pagos'::regclass and contype = 'f' and confrelid = 'public.boxes'::regclass) then
    alter table public.pagos add foreign key (box_id) references public.boxes(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.pagos'::regclass and contype = 'f' and confrelid = 'auth.users'::regclass
                    and conkey = array[(select attnum from pg_attribute where attrelid = 'public.pagos'::regclass and attname = 'user_id')]) then
    alter table public.pagos add foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end $$;
alter table public.pagos enable row level security;
revoke all on public.pagos from anon, authenticated;
grant select on public.pagos to authenticated;
drop policy if exists pagos_ver on public.pagos;
create policy pagos_ver on public.pagos for select to authenticated
  using (public.es_coach(box_id) or (user_id = auth.uid() and public.es_miembro(box_id)));

-- franjas válidas: lista de {desde, hasta} en HH:MM, desde < hasta
create or replace function public.tarifa_franjas_ok(f jsonb) returns boolean
language sql immutable set search_path = public as $$
  select jsonb_typeof(f) = 'array' and jsonb_array_length(f) <= 6 and not exists (
    select 1 from jsonb_array_elements(f) e
     where jsonb_typeof(e) <> 'object'
        or coalesce(e->>'desde', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or coalesce(e->>'hasta', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$|^24:00$'
        or (e->>'desde') >= (e->>'hasta'));
$$;

-- estado del pago: al_dia, pendiente (vencida, dentro de los 7 días) o bloqueado (más de 7 días)
create or replace function public.pago_estado(v date) returns text
language sql stable set search_path = public as $$
  select case when v is null or current_date < v then 'al_dia'
              when current_date < v + 7 then 'pendiente'
              else 'bloqueado' end;
$$;

-- ¿Le deja su tarifa reservar esa clase ese día? (lanza el motivo si no)
create or replace function public.tarifa_permite(p_box uuid, p_clase uuid, p_fecha date, p_user uuid) returns void
language plpgsql stable security definer set search_path = public as $$
declare a public.alumno_tarifa; t public.tarifas; c public.horario; n int; hi text;
begin
  if not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p_user and m.rol = 'alumno') then return; end if;
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = p_user;
  if not found then return; end if;
  if public.pago_estado(a.vence) = 'bloqueado' then raise exception 'cuota_sin_pagar'; end if;
  select * into t from public.tarifas where id = a.tarifa_id;
  select * into c from public.horario where id = p_clase;
  if t.dias is not null and not (c.dia = any (t.dias)) then raise exception 'tarifa_dia'; end if;
  if t.sedes is not null and c.sede_id is not null and not (c.sede_id = any (t.sedes)) then raise exception 'tarifa_sede'; end if;  -- v34
  if jsonb_array_length(t.franjas) > 0 then
    hi := to_char(c.inicio, 'HH24:MI');
    if not exists (select 1 from jsonb_array_elements(t.franjas) e where hi >= (e->>'desde') and hi < (e->>'hasta')) then raise exception 'tarifa_horario'; end if;
  end if;
  if t.limite is not null then
    select count(*) into n from public.reservas r
     where r.box_id = p_box and r.user_id = p_user
       and case when t.periodo = 'mes' then date_trunc('month', r.fecha::timestamp) = date_trunc('month', p_fecha::timestamp)
                else date_trunc('week', r.fecha::timestamp) = date_trunc('week', p_fecha::timestamp) end;
    if n >= t.limite then raise exception 'tarifa_limite'; end if;
  end if;
end $$;
revoke execute on function public.tarifa_permite(uuid, uuid, date, uuid) from public, anon, authenticated;

-- El coach crea o cambia una tarifa
drop function if exists public.tarifa_guardar(uuid, uuid, text, numeric, smallint[], jsonb, integer, text);
create or replace function public.tarifa_guardar(p_box uuid, p_id uuid, p_nombre text, p_precio numeric, p_dias smallint[], p_franjas jsonb, p_limite int, p_periodo text, p_sedes uuid[] default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid; nm text := btrim(coalesce(p_nombre, ''));
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if char_length(nm) < 1 or char_length(nm) > 40 then raise exception 'tarifa_nombre'; end if;
  if p_precio is not null and (p_precio < 0 or p_precio > 9999) then raise exception 'tarifa_precio'; end if;
  if p_dias is not null and (cardinality(p_dias) = 0 or not (p_dias <@ array[1,2,3,4,5,6,7]::smallint[])) then raise exception 'tarifa_dias'; end if;
  if p_franjas is null or p_franjas = '{}'::jsonb then p_franjas := '[]'::jsonb; end if;  -- lista vacía: a cualquier hora
  if not public.tarifa_franjas_ok(coalesce(p_franjas, '[]'::jsonb)) then raise exception 'tarifa_franjas'; end if;
  if p_limite is not null and (p_limite < 1 or p_limite > 99) then raise exception 'tarifa_limite_valor'; end if;
  if coalesce(p_periodo, 'semana') not in ('semana', 'mes') then raise exception 'tarifa_limite_valor'; end if;
  if p_dias is not null and cardinality(p_dias) = 7 then p_dias := null; end if;
  -- v34: sedes en las que vale (vacío o todas las del box = en todas)
  if p_sedes is not null then
    select array_agg(distinct x) into p_sedes from unnest(p_sedes) x;
    if p_sedes is null or cardinality(p_sedes) = 0 then p_sedes := null;
    elsif exists (select 1 from unnest(p_sedes) x where not exists (select 1 from public.sedes sd where sd.id = x and sd.box_id = p_box)) then raise exception 'sede_no_existe';
    elsif cardinality(p_sedes) >= (select count(*) from public.sedes where box_id = p_box) then p_sedes := null;
    end if;
  end if;
  if p_id is null then
    if (select count(*) from public.tarifas where box_id = p_box) >= 30 then raise exception 'demasiadas_tarifas'; end if;
    insert into public.tarifas (box_id, nombre, precio, dias, franjas, limite, periodo, orden, sedes)
    values (p_box, nm, round(p_precio, 2), p_dias, coalesce(p_franjas, '[]'::jsonb), p_limite, coalesce(p_periodo, 'semana'),
            coalesce((select max(orden) + 1 from public.tarifas where box_id = p_box), 0), p_sedes)
    returning id into v;
  else
    update public.tarifas set nombre = nm, precio = round(p_precio, 2), dias = p_dias, franjas = coalesce(p_franjas, '[]'::jsonb),
           limite = p_limite, periodo = coalesce(p_periodo, 'semana'), sedes = p_sedes
     where id = p_id and box_id = p_box returning id into v;
    if v is null then raise exception 'tarifa_no_existe'; end if;
  end if;
  return v;
end $$;

-- El coach borra una tarifa (quien la tenía se queda sin tarifa)
create or replace function public.tarifa_borrar(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b uuid;
begin
  select box_id into b from public.tarifas where id = p_id;
  if b is null then return; end if;
  if not public.es_coach(b) then raise exception 'solo_coach'; end if;
  delete from public.tarifas where id = p_id;
end $$;

-- El coach pone (o quita, con p_tarifa vacía) la tarifa de un alumno y su fecha de pago
create or replace function public.alumno_tarifa_poner(p_box uuid, p_user uuid, p_tarifa uuid, p_vence date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if not exists (select 1 from public.miembros where box_id = p_box and user_id = p_user and rol = 'alumno') then raise exception 'alumno_no_valido'; end if;
  if p_tarifa is null then
    delete from public.alumno_tarifa where box_id = p_box and user_id = p_user;
    return;
  end if;
  if not exists (select 1 from public.tarifas where id = p_tarifa and box_id = p_box) then raise exception 'tarifa_no_existe'; end if;
  if p_vence is not null and (p_vence < current_date - 400 or p_vence > current_date + 800) then raise exception 'fecha_pago_no_valida'; end if;
  insert into public.alumno_tarifa (box_id, user_id, tarifa_id, vence) values (p_box, p_user, p_tarifa, p_vence)
  on conflict (box_id, user_id) do update set tarifa_id = excluded.tarifa_id, vence = excluded.vence;
end $$;

-- El coach marca que un alumno ha pagado: su próximo pago pasa a ser p_hasta
create or replace function public.pago_marcar(p_box uuid, p_user uuid, p_hasta date, p_importe numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if not exists (select 1 from public.alumno_tarifa where box_id = p_box and user_id = p_user) then raise exception 'sin_tarifa'; end if;
  if p_hasta is null or p_hasta < current_date - 400 or p_hasta > current_date + 800 then raise exception 'fecha_pago_no_valida'; end if;
  if p_importe is not null and (p_importe < 0 or p_importe > 99999) then raise exception 'tarifa_precio'; end if;
  insert into public.pagos (box_id, user_id, importe, hasta, origen, marcado_por, nombre)
  values (p_box, p_user, round(p_importe, 2), p_hasta, 'coach', auth.uid(), (select m.nombre from public.miembros m where m.box_id = p_box and m.user_id = p_user));
  update public.alumno_tarifa set vence = p_hasta where box_id = p_box and user_id = p_user;
end $$;

-- Para el coach: cada alumno con su tarifa, su fecha de pago, su estado y su último pago
drop function if exists public.tarifas_alumnos(uuid);  -- v41 la cambia: así se puede volver a ejecutar todo
create or replace function public.tarifas_alumnos(p_box uuid)
returns table (user_id uuid, nombre text, tarifa_id uuid, vence date, estado text, ultimo_pago timestamptz, ultimo_importe numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return query
    select m.user_id, m.nombre, a.tarifa_id, a.vence,
           case when a.tarifa_id is null then 'sin_tarifa' else public.pago_estado(a.vence) end,
           p.creado, p.importe
      from public.miembros m
      left join public.alumno_tarifa a on a.box_id = m.box_id and a.user_id = m.user_id
      left join lateral (select x.creado, x.importe from public.pagos x where x.box_id = m.box_id and x.user_id = m.user_id order by x.creado desc limit 1) p on true
     where m.box_id = p_box and m.rol = 'alumno'
     order by m.nombre;
end $$;

-- v36: para el coach, el historial de pagos de un alumno (también de quien ya no está en el box)
drop function if exists public.pagos_historial(uuid, uuid);  -- v41 la cambia: así se puede volver a ejecutar todo
create or replace function public.pagos_historial(p_box uuid, p_user uuid)
returns table (creado timestamptz, hasta date, importe numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return query
    select x.creado, x.hasta, x.importe from public.pagos x
     where x.box_id = p_box and x.user_id = p_user
     order by x.creado desc limit 200;
end $$;

-- v36: para el coach, quienes se fueron del box y tienen pagos guardados
create or replace function public.pagos_antiguos(p_box uuid)
returns table (user_id uuid, nombre text, pagos integer, total numeric, ultimo_pago timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return query
    select x.user_id,
           coalesce((select y.nombre from public.pagos y where y.box_id = p_box and y.user_id = x.user_id and y.nombre is not null
                      order by y.creado desc limit 1), 'Antiguo alumno'),
           count(*)::integer, sum(x.importe), max(x.creado)
      from public.pagos x
     where x.box_id = p_box
       and not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = x.user_id and m.rol in ('alumno', 'coach'))
     group by x.user_id
     order by 2;
end $$;

-- v36: el coach borra el historial de pagos de alguien que ya no está en el box
create or replace function public.pagos_borrar_antiguo(p_box uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p_user and m.rol in ('alumno', 'coach')) then
    raise exception 'sigue_en_el_box';
  end if;
  delete from public.pagos where box_id = p_box and user_id = p_user;
end $$;

-- Para el alumno: su tarifa, cuándo paga, su estado y cuántas clases lleva esta semana y este mes
create or replace function public.mi_tarifa(p_box uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a public.alumno_tarifa; t public.tarifas; sem int; mes int;
begin
  if not public.es_miembro(p_box) then raise exception 'no_miembro'; end if;
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = auth.uid();
  if not found then return null; end if;
  select * into t from public.tarifas where id = a.tarifa_id;
  select count(*) filter (where date_trunc('week', r.fecha::timestamp) = date_trunc('week', current_date::timestamp)),
         count(*) filter (where date_trunc('month', r.fecha::timestamp) = date_trunc('month', current_date::timestamp))
    into sem, mes
    from public.reservas r where r.box_id = p_box and r.user_id = auth.uid();
  return jsonb_build_object('id', t.id, 'nombre', t.nombre, 'precio', t.precio, 'dias', to_jsonb(t.dias), 'franjas', t.franjas,
    'limite', t.limite, 'periodo', t.periodo, 'vence', a.vence, 'estado', public.pago_estado(a.vence),
    'semana', sem, 'mes', mes, 'sedes', to_jsonb(t.sedes));
end $$;

-- ---------- 34. Sedes: un box con varios locales. Cada clase del horario es de una sede; el entreno es el mismo ----------
create table if not exists public.sedes (
  id        uuid primary key default gen_random_uuid(),
  box_id    uuid not null references public.boxes(id) on delete cascade,
  nombre    text not null check (char_length(nombre) between 1 and 30),
  direccion text not null default '' check (char_length(direccion) <= 200),
  color     text not null default '#2f6fe4' check (color ~ '^#[0-9a-f]{6}$'),
  orden     smallint not null default 0,
  creado    timestamptz not null default now()
);
create index if not exists sedes_box on public.sedes (box_id, orden);
alter table public.sedes enable row level security;
revoke all on public.sedes from anon, authenticated;
grant select on public.sedes to authenticated;
drop policy if exists sedes_ver on public.sedes;
create policy sedes_ver on public.sedes for select to authenticated using (public.es_miembro(box_id));
-- la sede de cada clase (vacía = sin sede) y las sedes en las que vale cada tarifa (vacío = en todas)
alter table public.horario add column if not exists sede_id uuid references public.sedes(id) on delete set null;
alter table public.tarifas add column if not exists sedes uuid[];
-- la sede de una clase tiene que ser de su mismo box
create or replace function public.horario_sede_ok() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.sede_id is not null and not exists (select 1 from public.sedes s where s.id = new.sede_id and s.box_id = new.box_id) then raise exception 'sede_otro_box'; end if;
  return new;
end $$;
drop trigger if exists horario_sede on public.horario;
create trigger horario_sede before insert or update of sede_id, box_id on public.horario for each row execute function public.horario_sede_ok();
revoke execute on function public.horario_sede_ok() from public, anon, authenticated;

-- Crear o cambiar una sede (coach). La primera que se crea se queda con las clases que ya había.
create or replace function public.sede_guardar(p_box uuid, p_id uuid, p_nombre text, p_direccion text, p_color text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid; nm text := btrim(coalesce(p_nombre, '')); dir text := btrim(coalesce(p_direccion, '')); col text := lower(btrim(coalesce(p_color, '')));
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if char_length(nm) < 1 or char_length(nm) > 30 then raise exception 'sede_nombre'; end if;
  if char_length(dir) > 200 then raise exception 'sede_direccion'; end if;
  if col !~ '^#[0-9a-f]{6}$' then col := '#2f6fe4'; end if;
  if exists (select 1 from public.sedes where box_id = p_box and lower(nombre) = lower(nm) and id is distinct from p_id) then raise exception 'sede_repetida'; end if;
  if p_id is null then
    if (select count(*) from public.sedes where box_id = p_box) >= 5 then raise exception 'demasiadas_sedes'; end if;
    insert into public.sedes (box_id, nombre, direccion, color, orden)
    values (p_box, nm, dir, col, coalesce((select max(orden) + 1 from public.sedes where box_id = p_box), 0))
    returning id into v;
    if (select count(*) from public.sedes where box_id = p_box) = 1 then
      update public.horario set sede_id = v where box_id = p_box and sede_id is null;
    end if;
  else
    update public.sedes set nombre = nm, direccion = dir, color = col where id = p_id and box_id = p_box returning id into v;
    if v is null then raise exception 'sede_no_existe'; end if;
  end if;
  return v;
end $$;

-- Borrar una sede (coach): sus clases se quedan sin sede y sale de las tarifas que la tenían
create or replace function public.sede_borrar(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b uuid;
begin
  select box_id into b from public.sedes where id = p_id;
  if b is null then return; end if;
  if not public.es_coach(b) then raise exception 'solo_coach'; end if;
  update public.tarifas set sedes = nullif(array_remove(sedes, p_id), '{}'::uuid[]) where box_id = b and sedes is not null and p_id = any (sedes);
  delete from public.sedes where id = p_id;
  -- si solo queda una sede, todas las clases y tarifas son de ella: se quitan los límites por sede
  if (select count(*) from public.sedes where box_id = b) < 2 then update public.tarifas set sedes = null where box_id = b and sedes is not null; end if;
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.sede_guardar(uuid, uuid, text, text, text)', 'public.sede_borrar(uuid)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 35. Textos legales aceptados y borrar la propia cuenta ----------
-- Quién acepta qué versión de los textos (cuenta) o del contrato (box), y cuándo
create table if not exists public.aceptaciones (
  id       bigserial primary key,
  user_id  uuid references auth.users(id) on delete set null,   -- el contrato de un box se queda aunque borre su cuenta quien lo aceptó
  tipo     text not null check (tipo in ('usuario', 'box')),
  version  text not null check (char_length(version) between 1 and 20),
  box_id   uuid references public.boxes(id) on delete cascade,
  datos    jsonb,
  creado   timestamptz not null default now(),
  check ((tipo = 'box') = (box_id is not null))
);
create index if not exists aceptaciones_user on public.aceptaciones (user_id, tipo, creado desc);
create index if not exists aceptaciones_box on public.aceptaciones (box_id, creado desc);
alter table public.aceptaciones enable row level security;
revoke all on public.aceptaciones from anon, authenticated;
grant select on public.aceptaciones to authenticated;
drop policy if exists aceptaciones_ver on public.aceptaciones;
create policy aceptaciones_ver on public.aceptaciones for select to authenticated
  using (user_id = auth.uid() or (tipo = 'box' and public.es_coach(box_id)));

-- La persona acepta los textos legales (aviso, privacidad y condiciones) de una versión
create or replace function public.aceptar_textos(p_version text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if char_length(btrim(coalesce(p_version, ''))) not between 1 and 20 then raise exception 'version_no_valida'; end if;
  insert into public.aceptaciones (user_id, tipo, version) values (auth.uid(), 'usuario', btrim(p_version));
end $$;

-- Un coach acepta el contrato en nombre de su box, con los datos del box
create or replace function public.aceptar_contrato_box(p_box uuid, p_version text, p_datos jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare r text := btrim(coalesce(p_datos->>'razon', '')); n text := btrim(coalesce(p_datos->>'nif', ''));
        d text := btrim(coalesce(p_datos->>'direccion', '')); f text := btrim(coalesce(p_datos->>'firma', ''));
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if char_length(btrim(coalesce(p_version, ''))) not between 1 and 20 then raise exception 'version_no_valida'; end if;
  if char_length(r) not between 2 and 120 or char_length(n) not between 5 and 20 or char_length(d) not between 5 and 200 or char_length(f) not between 2 and 80 then raise exception 'datos_box_no_validos'; end if;
  insert into public.aceptaciones (user_id, tipo, version, box_id, datos)
  values (auth.uid(), 'box', btrim(p_version), p_box, jsonb_build_object('razon', r, 'nif', upper(n), 'direccion', d, 'firma', f));
end $$;

-- Última versión aceptada por la persona y, si se pasa un box, por ese box
create or replace function public.legal_estado(p_box uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then return null; end if;
  return jsonb_build_object(
    'usuario', (select a.version from public.aceptaciones a where a.user_id = auth.uid() and a.tipo = 'usuario' order by a.creado desc limit 1),
    'box', case when p_box is not null and public.es_miembro(p_box) then (select a.version from public.aceptaciones a where a.box_id = p_box and a.tipo = 'box' order by a.creado desc limit 1) end);
end $$;

-- Borrar la propia cuenta con todo lo suyo. Quien es el único coach de un box tiene que pasarlo antes a otro coach.
create or replace function public.borrar_mi_cuenta(p_confirma text) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); em text; bx text;
begin
  if u is null then raise exception 'sin_sesion'; end if;
  if upper(btrim(coalesce(p_confirma, ''))) <> 'BORRAR' then raise exception 'confirmacion_no_valida'; end if;
  select lower(email) into em from auth.users where id = u;
  if exists (select 1 from public.admins a where a.email = em) then raise exception 'no_borrar_admin'; end if;
  select b.nombre into bx from public.miembros m join public.boxes b on b.id = m.box_id
   where m.user_id = u and m.rol = 'coach'
     and not exists (select 1 from public.miembros o where o.box_id = m.box_id and o.rol = 'coach' and o.user_id <> u)
   limit 1;
  if bx is not null then raise exception 'unico_coach'; end if;
  delete from public.aceptaciones where user_id = u and tipo = 'usuario';
  delete from auth.users where id = u;
  return true;
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.aceptar_textos(text)', 'public.aceptar_contrato_box(uuid, text, jsonb)', 'public.legal_estado(uuid)', 'public.borrar_mi_cuenta(text)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 36. Contabilidad de Wodia: solo el administrador ----------
-- Como una hoja de cálculo: movimientos (ingresos y gastos), gastos fijos, boxes clientes y ramas.
-- Cada fila guarda sus casillas en «datos»; las sumas, el IVA y las gráficas los calcula la app.
-- Un box de Wodia puede tener su fila (box_id); si se borra el box, la fila se queda con el nombre que tenía.
create table if not exists public.conta (
  id          uuid primary key default gen_random_uuid(),
  hoja        text not null check (hoja in ('mov', 'fijo', 'box', 'rama')),
  datos       jsonb not null default '{}'::jsonb check (jsonb_typeof(datos) = 'object' and octet_length(datos::text) <= 4000),
  orden       double precision not null default 0,
  box_id      uuid references public.boxes(id) on delete set null,
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create unique index if not exists conta_box_unico on public.conta (box_id) where box_id is not null;
create index if not exists conta_hoja on public.conta (hoja, orden);
alter table public.conta enable row level security;
revoke all on public.conta from anon, authenticated;

-- Todo de una vez: las filas y los boxes de Wodia (nombre, alta, si está en pausa, su primer coach y teléfono)
create or replace function public.conta_todo() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  return json_build_object(
    'filas', (select coalesce(json_agg(json_build_object('id', c.id, 'hoja', c.hoja, 'datos', c.datos, 'orden', c.orden, 'box_id', c.box_id, 'actualizado', c.actualizado)
                order by c.hoja, c.orden, c.creado), '[]'::json) from public.conta c),
    'boxes', (select coalesce(json_agg(json_build_object('id', b.id, 'nombre', b.nombre, 'creado', b.creado, 'pausado', b.pausado, 'telefono', b.telefono,
                'coach', (select coalesce(nullif(trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), ''), m.nombre)
                            from public.miembros m left join public.perfiles p on p.user_id = m.user_id
                           where m.box_id = b.id and m.rol = 'coach' order by m.creado limit 1),
                'email', (select lower(u.email) from public.miembros m join auth.users u on u.id = m.user_id
                           where m.box_id = b.id and m.rol = 'coach' order by m.creado limit 1))
                order by b.creado), '[]'::json) from public.boxes b));
end $$;

-- Guardar una fila: sin id se crea (al final de su hoja); con id se cambian sus casillas
create or replace function public.conta_guardar(p_id uuid, p_hoja text, p_datos jsonb, p_orden double precision default null, p_box uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare r public.conta;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if p_hoja is null or p_hoja not in ('mov', 'fijo', 'box', 'rama') then raise exception 'hoja_no_valida'; end if;
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then raise exception 'datos_no_validos'; end if;
  if octet_length(p_datos::text) > 4000 then raise exception 'fila_muy_larga'; end if;
  if p_box is not null and (p_hoja <> 'box' or not exists (select 1 from public.boxes b where b.id = p_box)) then raise exception 'box_no_existe'; end if;
  if p_id is null then
    if p_box is not null then
      insert into public.conta (hoja, datos, orden, box_id) values (p_hoja, p_datos, coalesce(p_orden, 0), p_box)
      on conflict (box_id) where box_id is not null do update set datos = excluded.datos, actualizado = now()
      returning * into r;
    else
      insert into public.conta (hoja, datos, orden)
      values (p_hoja, p_datos, coalesce(p_orden, (select coalesce(max(c.orden), 0) + 1 from public.conta c where c.hoja = p_hoja)))
      returning * into r;
    end if;
  else
    update public.conta set datos = p_datos, orden = coalesce(p_orden, orden), actualizado = now()
     where id = p_id and hoja = p_hoja returning * into r;
    if r.id is null then raise exception 'fila_no_existe'; end if;
  end if;
  return json_build_object('id', r.id, 'hoja', r.hoja, 'datos', r.datos, 'orden', r.orden, 'box_id', r.box_id, 'actualizado', r.actualizado);
end $$;

create or replace function public.conta_borrar(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  delete from public.conta where id = p_id;
  return found;
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.conta_todo()', 'public.conta_guardar(uuid, text, jsonb, double precision, uuid)', 'public.conta_borrar(uuid)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 37. La tele del box: el coach le manda el entreno desde su móvil y sigue usando la app ----------
-- Una fila por box (o por sede, si el box tiene varias). La tele, abierta en «Modo pantalla» con una cuenta del box,
-- pregunta cada pocos segundos si hay algo nuevo. «Dejar de proyectar» deja la fila sin entreno.
create table if not exists public.pantallas (
  box_id  uuid not null references public.boxes(id) on delete cascade,
  clave   text not null default '',   -- '' = todo el box; si no, el id de la sede
  sesion  jsonb check (sesion is null or (jsonb_typeof(sesion) = 'object' and octet_length(sesion::text) <= 200000)),
  enviado timestamptz not null default now(),
  por     uuid references auth.users(id) on delete set null,
  primary key (box_id, clave)
);
alter table public.pantallas enable row level security;
revoke all on public.pantallas from anon, authenticated;

create or replace function public.pantalla_clave(p_box uuid, p_sede uuid) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if p_sede is null then return ''; end if;
  if not exists (select 1 from public.sedes s where s.id = p_sede and s.box_id = p_box) then raise exception 'sede_no_existe'; end if;
  return p_sede::text;
end $$;

create or replace function public.pantalla_enviar(p_box uuid, p_sede uuid, p_sesion jsonb) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare k text; t timestamptz := clock_timestamp();
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if p_sesion is null or jsonb_typeof(p_sesion) <> 'object' then raise exception 'datos_no_validos'; end if;
  if octet_length(p_sesion::text) > 200000 then raise exception 'entreno_muy_largo'; end if;
  k := public.pantalla_clave(p_box, p_sede);
  insert into public.pantallas (box_id, clave, sesion, enviado, por) values (p_box, k, p_sesion, t, auth.uid())
  on conflict (box_id, clave) do update set sesion = excluded.sesion, enviado = excluded.enviado, por = excluded.por;
  return t;
end $$;

create or replace function public.pantalla_parar(p_box uuid, p_sede uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare k text; t timestamptz := clock_timestamp();
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  k := public.pantalla_clave(p_box, p_sede);
  update public.pantallas set sesion = null, enviado = t, por = auth.uid() where box_id = p_box and clave = k;
  return t;
end $$;

-- Lo que tiene que enseñar la tele. Con p_desde solo manda el entreno si ha cambiado desde entonces.
create or replace function public.pantalla_ver(p_box uuid, p_sede uuid, p_desde timestamptz default null) returns json
language plpgsql stable security definer set search_path = public as $$
declare r public.pantallas;
begin
  if not (public.es_miembro(p_box) or public.es_coach(p_box)) then raise exception 'no_eres_del_box'; end if;
  select * into r from public.pantallas where box_id = p_box and clave = public.pantalla_clave(p_box, p_sede);
  if r.box_id is null then return json_build_object('enviado', null, 'sesion', null); end if;
  if p_desde is not null and r.enviado <= p_desde then return json_build_object('enviado', r.enviado, 'igual', true); end if;
  return json_build_object('enviado', r.enviado, 'sesion', r.sesion);
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.pantalla_clave(uuid, uuid)', 'public.pantalla_enviar(uuid, uuid, jsonb)', 'public.pantalla_parar(uuid, uuid)', 'public.pantalla_ver(uuid, uuid, timestamptz)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 38. «Quiero Wodia en mi box» también desde la web de Wodia (sin cuenta) ----------
-- El formulario «Tengo un box» de la web guarda la petición en la misma lista que las de la app,
-- y al administrador le llega a la campanita, al móvil y por correo. Sin cuenta, así que lleva frenos:
-- un campo trampa para robots, como mucho 2 al día con el mismo contacto y 20 por hora en total.
alter table public.peticiones alter column user_id drop not null;
alter table public.peticiones add column if not exists origen text not null default 'app';
alter table public.peticiones add column if not exists nombre text;
alter table public.peticiones add column if not exists socios text;
alter table public.peticiones drop constraint if exists peticiones_rol_check;
alter table public.peticiones add constraint peticiones_rol_check check (rol in ('coach', 'alumno', 'dueno'));
alter table public.peticiones drop constraint if exists peticiones_origen_check;
alter table public.peticiones add constraint peticiones_origen_check check (origen in ('app', 'web') and (origen = 'web' or user_id is not null));
alter table public.peticiones drop constraint if exists peticiones_web_check;
alter table public.peticiones add constraint peticiones_web_check check ((nombre is null or char_length(nombre) <= 80) and (socios is null or char_length(socios) <= 20));
create index if not exists peticiones_web on public.peticiones (creado desc) where origen = 'web';

create or replace function public.peticion_web(p_box text, p_ciudad text, p_nombre text, p_contacto text, p_rol text,
  p_socios text default null, p_nota text default null, p_web text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  bx text := btrim(regexp_replace(coalesce(p_box, ''), '\s+', ' ', 'g')); ci text := btrim(regexp_replace(coalesce(p_ciudad, ''), '\s+', ' ', 'g'));
  nm text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g')); co text := btrim(coalesce(p_contacto, ''));
  so text := nullif(btrim(coalesce(p_socios, '')), ''); nt text := nullif(btrim(coalesce(p_nota, '')), ''); rl text := lower(btrim(coalesce(p_rol, '')));
  es_mail boolean; nid bigint; k text; snd text; purl text; ptok text; subs jsonb; v record; v_txt text; v_html text; v_rol text;
begin
  -- el campo trampa (oculto) solo lo rellenan los robots: se hace como que se ha enviado y no se guarda nada
  if btrim(coalesce(p_web, '')) <> '' then return true; end if;
  if rl = 'dueño' then rl := 'dueno'; end if;
  if char_length(bx) < 2 or char_length(bx) > 80 or char_length(ci) < 2 or char_length(ci) > 60 or char_length(nm) < 2 or char_length(nm) > 80
     or char_length(co) < 5 or char_length(co) > 120 or rl not in ('dueno', 'coach', 'alumno')
     or char_length(coalesce(so, '')) > 20 or char_length(coalesce(nt, '')) > 500 then raise exception 'peticion_no_valida'; end if;
  es_mail := co ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$';
  if not es_mail and char_length(regexp_replace(co, '[^0-9]', '', 'g')) < 9 then raise exception 'contacto_no_valido'; end if;
  if (select count(*) from public.peticiones x where x.origen = 'web' and lower(x.contacto) = lower(co) and x.creado > now() - interval '1 day') >= 2
     or (select count(*) from public.peticiones x where x.origen = 'web' and x.creado > now() - interval '1 hour') >= 20 then
    raise exception 'demasiadas_peticiones';
  end if;
  insert into public.peticiones (user_id, origen, box, ciudad, rol, contacto, nota, nombre, socios)
  values (null, 'web', bx, ci, rl, co, nt, nm, so) returning id into nid;
  v_rol := case rl when 'dueno' then 'dueño del box' when 'coach' then 'coach' else 'alumno' end;
  v_txt := left(nm || ' (' || v_rol || ') · ' || bx || ', ' || ci || coalesce(' · ' || so || ' socios', ''), 300);
  -- campanita y móvil del administrador
  select decrypted_secret into purl from vault.decrypted_secrets where name = 'push_url' limit 1;
  select decrypted_secret into ptok from vault.decrypted_secrets where name = 'push_token' limit 1;
  for v in select u.id from auth.users u join public.admins a on a.email = lower(u.email) loop
    insert into public.notificaciones (user_id, tipo, titulo, texto) values (v.id, 'peticion', 'Un box quiere Wodia (desde la web)', v_txt);
    if purl is not null and ptok is not null then
      select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into subs from public.push_subs s where s.user_id = v.id;
      if subs is not null then
        perform net.http_post(url := purl,
          body := jsonb_build_object('subs', subs, 'title', 'Un box quiere Wodia', 'body', v_txt, 'url', './', 'tag', 'peticion-' || nid),
          headers := jsonb_build_object('x-wodia', ptok, 'Content-Type', 'application/json'));
      end if;
    end if;
  end loop;
  -- correo al administrador, con todos los datos (si contesta, le escribe directamente a quien lo pidió);
  -- solo a quien no tiene las notificaciones de Wodia activadas en ningún aparato
  select decrypted_secret into k from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into snd from vault.decrypted_secrets where name = 'brevo_remitente' limit 1;
  if k is not null and snd is not null then
    v_html := '<div style="background:#16181b;padding:28px 12px;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;color:#f1efe9">'
      || '<div style="max-width:480px;margin:0 auto">'
      || '<div style="margin:0 0 16px"><img src="https://porti-11.github.io/entrenos-crossfit/icons/icon-192.png" width="40" height="40" alt="" style="border-radius:10px;vertical-align:middle">'
      || '<span style="font-weight:800;letter-spacing:.08em;font-size:20px;vertical-align:middle;margin-left:10px;color:#f1efe9">WODIA</span></div>'
      || '<div style="background:#1f2125;border:1px solid #2e3136;border-radius:16px;padding:24px 20px">'
      || '<div style="font-size:24px;line-height:1.15;font-weight:800;letter-spacing:.02em;text-transform:uppercase;margin:0 0 12px;color:#f1efe9">Un box quiere Wodia</div>'
      || '<p style="font-size:15px;line-height:1.55;margin:0 0 16px;color:#d9d6cf">Han rellenado el formulario «Tengo un box» de la web.</p>'
      || '<div style="background:#16181b;border:1px solid #2e3136;border-left:4px solid #ff6a2b;border-radius:0 12px 12px 0;padding:14px 16px;margin:0 0 20px;font-size:15px;line-height:1.6;color:#d9d6cf">'
      || '<div style="font-size:20px;font-weight:800;color:#ff6a2b">' || public.wodia_html(bx) || '</div>'
      || '<div>' || public.wodia_html(ci) || coalesce(' · ' || public.wodia_html(so) || ' socios', '') || '</div>'
      || '<div style="margin-top:8px"><b style="color:#f1efe9">' || public.wodia_html(nm) || '</b> (' || v_rol || ')</div>'
      || '<div>Contacto: <b style="color:#f1efe9">' || public.wodia_html(co) || '</b></div>'
      || coalesce('<div style="margin-top:8px;color:#9b9ba1">«' || public.wodia_html(nt) || '»</div>', '') || '</div>'
      || '<p style="font-size:13px;line-height:1.5;color:#9b9ba1;margin:0">También la tienes en Wodia: panel de administrador, «Boxes», arriba del todo.</p></div></div></div>';
    for v in select a.email from public.admins a
             where not exists (select 1 from public.push_subs s join auth.users u on u.id = s.user_id where lower(u.email) = a.email) loop
      perform net.http_post(
        url := 'https://api.brevo.com/v3/smtp/email',
        body := jsonb_build_object('sender', jsonb_build_object('name', 'Wodia', 'email', snd), 'to', jsonb_build_array(jsonb_build_object('email', v.email)),
                                   'subject', 'Un box quiere Wodia: ' || bx, 'htmlContent', v_html)
                || case when es_mail then jsonb_build_object('replyTo', jsonb_build_object('email', co)) else '{}'::jsonb end,
        headers := jsonb_build_object('api-key', k, 'Content-Type', 'application/json', 'Accept', 'application/json'));
    end loop;
  end if;
  return true;
end $$;
revoke execute on function public.peticion_web(text, text, text, text, text, text, text, text) from public;
grant execute on function public.peticion_web(text, text, text, text, text, text, text, text) to anon, authenticated;

-- ---------- 39. Teles con nombre: varias teles en una sede, y a cada una se le puede mandar algo distinto ----------
-- Cada tele se pone nombre ella misma la primera vez («Tele del rack»). El coach puede mandar a todas las de una sede
-- (como antes) o a una sola por su nombre. Lo que se manda a una sede vale para todas sus teles y les quita lo suyo;
-- lo que se manda a una tele es solo para ella, hasta que se para o se manda algo a toda su sede.
-- En «pantallas», la clave de una tele es 't:' + su id. Si la tele está «apagada», no enseña nada aunque su sede tenga algo.
create table if not exists public.teles (
  id      uuid primary key default gen_random_uuid(),
  box_id  uuid not null references public.boxes(id) on delete cascade,
  sede_id uuid references public.sedes(id) on delete cascade,   -- null = box sin sedes
  nombre  text not null check (char_length(btrim(nombre)) between 1 and 30),
  creado  timestamptz not null default now(),
  visto   timestamptz                                            -- la última vez que preguntó si había algo
);
create unique index if not exists teles_nombre on public.teles (box_id, coalesce(sede_id::text, ''), lower(btrim(nombre)));
alter table public.teles enable row level security;
revoke all on public.teles from anon, authenticated;
grant select on public.teles to authenticated;
drop policy if exists teles_ver on public.teles;
create policy teles_ver on public.teles for select to authenticated using (public.es_miembro(box_id));

alter table public.pantallas add column if not exists apagada boolean not null default false;

-- al quitar una tele (o su sede, o el box) se borra también lo que tenía mandado
create or replace function public.teles_al_borrar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.pantallas where box_id = old.box_id and clave = 't:' || old.id::text;
  return old;
end $$;
drop trigger if exists teles_al_borrar on public.teles;
create trigger teles_al_borrar after delete on public.teles for each row execute function public.teles_al_borrar();

-- la tele de este box (y de esta sede): si no, error
create or replace function public.tele_de(p_box uuid, p_tele uuid) returns public.teles
language plpgsql stable security definer set search_path = public as $$
declare t public.teles;
begin
  select * into t from public.teles where id = p_tele and box_id = p_box;
  if t.id is null then raise exception 'tele_no_existe'; end if;
  return t;
end $$;

-- la propia tele se apunta con su nombre (si ya hay una con ese nombre en la sede, es esa)
create or replace function public.tele_crear(p_box uuid, p_sede uuid, p_nombre text) returns uuid
language plpgsql security definer set search_path = public as $$
declare n text := btrim(coalesce(p_nombre, '')); r uuid;
begin
  if not (public.es_miembro(p_box) or public.es_coach(p_box)) then raise exception 'no_eres_del_box'; end if;
  if char_length(n) < 1 or char_length(n) > 30 then raise exception 'tele_nombre_no_valido'; end if;
  perform public.pantalla_clave(p_box, p_sede);   -- comprueba que la sede es de este box
  select id into r from public.teles where box_id = p_box and coalesce(sede_id::text, '') = coalesce(p_sede::text, '') and lower(btrim(nombre)) = lower(n);
  if r is not null then return r; end if;
  if (select count(*) from public.teles where box_id = p_box) >= 30 then raise exception 'demasiadas_teles'; end if;
  insert into public.teles (box_id, sede_id, nombre, visto) values (p_box, p_sede, n, now()) returning id into r;
  return r;
end $$;

create or replace function public.tele_renombrar(p_box uuid, p_tele uuid, p_nombre text) returns void
language plpgsql security definer set search_path = public as $$
declare n text := btrim(coalesce(p_nombre, '')); t public.teles;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if char_length(n) < 1 or char_length(n) > 30 then raise exception 'tele_nombre_no_valido'; end if;
  t := public.tele_de(p_box, p_tele);
  if exists (select 1 from public.teles where box_id = p_box and id <> t.id and coalesce(sede_id::text, '') = coalesce(t.sede_id::text, '') and lower(btrim(nombre)) = lower(n)) then raise exception 'tele_repetida'; end if;
  update public.teles set nombre = n where id = t.id;
end $$;

create or replace function public.tele_borrar(p_box uuid, p_tele uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  perform public.tele_de(p_box, p_tele);
  delete from public.teles where id = p_tele;
end $$;

-- mandar a una sede (o al box sin sedes) vale para todas sus teles: se les quita lo suyo
create or replace function public.pantalla_enviar(p_box uuid, p_sede uuid, p_sesion jsonb) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare k text; t timestamptz := clock_timestamp();
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if p_sesion is null or jsonb_typeof(p_sesion) <> 'object' then raise exception 'datos_no_validos'; end if;
  if octet_length(p_sesion::text) > 200000 then raise exception 'entreno_muy_largo'; end if;
  k := public.pantalla_clave(p_box, p_sede);
  insert into public.pantallas (box_id, clave, sesion, enviado, por) values (p_box, k, p_sesion, t, auth.uid())
  on conflict (box_id, clave) do update set sesion = excluded.sesion, enviado = excluded.enviado, por = excluded.por, apagada = false;
  delete from public.pantallas p using public.teles x
   where p.box_id = p_box and x.box_id = p_box and coalesce(x.sede_id::text, '') = k and p.clave = 't:' || x.id::text;
  return t;
end $$;

create or replace function public.pantalla_parar(p_box uuid, p_sede uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare k text; t timestamptz := clock_timestamp();
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  k := public.pantalla_clave(p_box, p_sede);
  update public.pantallas set sesion = null, enviado = t, por = auth.uid() where box_id = p_box and clave = k;
  delete from public.pantallas p using public.teles x
   where p.box_id = p_box and x.box_id = p_box and coalesce(x.sede_id::text, '') = k and p.clave = 't:' || x.id::text;
  return t;
end $$;

-- mandar a una sola tele, o pararla (se queda apagada aunque su sede tenga algo)
create or replace function public.pantalla_enviar_tele(p_box uuid, p_tele uuid, p_sesion jsonb) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t timestamptz := clock_timestamp();
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if p_sesion is null or jsonb_typeof(p_sesion) <> 'object' then raise exception 'datos_no_validos'; end if;
  if octet_length(p_sesion::text) > 200000 then raise exception 'entreno_muy_largo'; end if;
  perform public.tele_de(p_box, p_tele);
  insert into public.pantallas (box_id, clave, sesion, enviado, por, apagada) values (p_box, 't:' || p_tele::text, p_sesion, t, auth.uid(), false)
  on conflict (box_id, clave) do update set sesion = excluded.sesion, enviado = excluded.enviado, por = excluded.por, apagada = false;
  return t;
end $$;

create or replace function public.pantalla_parar_tele(p_box uuid, p_tele uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t timestamptz := clock_timestamp();
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  perform public.tele_de(p_box, p_tele);
  insert into public.pantallas (box_id, clave, sesion, enviado, por, apagada) values (p_box, 't:' || p_tele::text, null, t, auth.uid(), true)
  on conflict (box_id, clave) do update set sesion = null, enviado = excluded.enviado, por = excluded.por, apagada = true;
  return t;
end $$;

-- lo que tiene que enseñar una tele con nombre: lo suyo si tiene, si no lo de su sede
create or replace function public.pantalla_ver_tele(p_box uuid, p_sede uuid, p_tele uuid, p_desde timestamptz default null) returns json
language plpgsql security definer set search_path = public as $$
declare x public.teles; g public.pantallas; m public.pantallas; e timestamptz; s jsonb;
begin
  if not (public.es_miembro(p_box) or public.es_coach(p_box)) then raise exception 'no_eres_del_box'; end if;
  x := public.tele_de(p_box, p_tele);
  if coalesce(x.sede_id::text, '') <> coalesce(p_sede::text, '') then raise exception 'tele_de_otra_sede'; end if;
  if x.visto is null or x.visto < now() - interval '2 minutes' then update public.teles set visto = now() where id = x.id; end if;
  select * into g from public.pantallas where box_id = p_box and clave = public.pantalla_clave(p_box, p_sede);
  select * into m from public.pantallas where box_id = p_box and clave = 't:' || p_tele::text;
  e := greatest(g.enviado, m.enviado);
  if e is null then return json_build_object('enviado', null, 'sesion', null); end if;
  if p_desde is not null and e <= p_desde then return json_build_object('enviado', e, 'igual', true); end if;
  s := case when m.box_id is not null and (m.sesion is not null or m.apagada) then m.sesion else g.sesion end;
  return json_build_object('enviado', e, 'sesion', s, 'propia', m.box_id is not null and m.sesion is not null);
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.tele_de(uuid, uuid)', 'public.teles_al_borrar()'] loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['public.tele_crear(uuid, uuid, text)', 'public.tele_renombrar(uuid, uuid, text)', 'public.tele_borrar(uuid, uuid)',
    'public.pantalla_enviar(uuid, uuid, jsonb)', 'public.pantalla_parar(uuid, uuid)',
    'public.pantalla_enviar_tele(uuid, uuid, jsonb)', 'public.pantalla_parar_tele(uuid, uuid)', 'public.pantalla_ver_tele(uuid, uuid, uuid, timestamptz)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 40. Tipos de clase propios de cada box (nombre y color), cambiar el tipo de una clase un solo día, y borrar un tipo desde un día ----------
-- Los tipos de Wodia (crossfit, hyrox…) siguen igual. Los del box se guardan con una clave «mi_xxxxxxxx» en el horario y en los entrenos.
create table if not exists public.tipos_clase (
  id     uuid primary key default gen_random_uuid(),
  box_id uuid not null references public.boxes(id) on delete cascade,
  clave  text not null check (clave ~ '^mi_[0-9a-f]{8}$'),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 30),
  color  text not null check (color ~ '^#[0-9a-f]{6}$'),
  hasta  date,   -- borrado: desde ese día ya no se usa (lo anterior se sigue viendo con su nombre y su color)
  creado timestamptz not null default now(),
  unique (box_id, clave)
);
create unique index if not exists tipos_clase_nombre on public.tipos_clase (box_id, lower(btrim(nombre))) where hasta is null;
alter table public.tipos_clase enable row level security;
revoke all on public.tipos_clase from anon, authenticated;
grant select on public.tipos_clase to authenticated;
drop policy if exists tipos_clase_ver on public.tipos_clase;
create policy tipos_clase_ver on public.tipos_clase for select to authenticated using (public.es_miembro(box_id));
-- Si a una clase se le cambió el tipo desde un día: hasta ese día (sin incluirlo) era «disc_antes»
alter table public.horario add column if not exists disc_antes text check (disc_antes is null or char_length(disc_antes) between 1 and 30);
alter table public.horario add column if not exists disc_hasta date;
-- Tipo de una clase un día concreto (como el coach «Solo este día»)
create table if not exists public.clase_tipo (
  clase_id uuid not null references public.horario(id) on delete cascade,
  fecha    date not null,
  box_id   uuid not null references public.boxes(id) on delete cascade,
  disc     text not null check (char_length(disc) between 1 and 30),
  primary key (clase_id, fecha)
);
create index if not exists clase_tipo_box on public.clase_tipo (box_id, fecha);
alter table public.clase_tipo enable row level security;
revoke all on public.clase_tipo from anon, authenticated;
grant select on public.clase_tipo to authenticated;
drop policy if exists clase_tipo_ver on public.clase_tipo;
create policy clase_tipo_ver on public.clase_tipo for select to authenticated using (public.es_miembro(box_id));

create or replace function public.tipo_wodia(p_disc text) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(p_disc in ('crossfit', 'hyrox', 'funcional', 'pump', 'calistenia', 'weightlifting', 'gymnastics'), false)
$$;
-- Se puede usar en una clase: uno de Wodia o uno del box que no esté borrado
create or replace function public.tipo_valido(p_box uuid, p_disc text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tipo_wodia(p_disc) or exists (select 1 from public.tipos_clase t where t.box_id = p_box and t.clave = p_disc and t.hasta is null)
$$;
-- El nombre de un tipo (para los avisos y los correos)
create or replace function public.tipo_nombre(p_box uuid, p_disc text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select t.nombre from public.tipos_clase t where t.box_id = p_box and t.clave = p_disc),
    case p_disc when 'crossfit' then 'Cross Training' when 'hyrox' then 'Hyrox' when 'funcional' then 'Funcional' when 'pump' then 'Pump'
      when 'calistenia' then 'Calistenia' when 'weightlifting' then 'Weightlifting' when 'gymnastics' then 'Gymnastics' else 'Clase' end)
$$;
-- El tipo que tiene una clase un día concreto
create or replace function public.clase_disc(p_clase uuid, p_fecha date) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select ct.disc from public.clase_tipo ct where ct.clase_id = p_clase and ct.fecha = p_fecha),
    (select case when h.disc_hasta is not null and p_fecha < h.disc_hasta and h.disc_antes is not null then h.disc_antes else h.disc end
     from public.horario h where h.id = p_clase))
$$;
-- Al crear una clase o cambiarle el tipo, tiene que ser un tipo que se pueda usar
create or replace function public.horario_tipo_ok() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.disc is distinct from old.disc or new.box_id is distinct from old.box_id) and not public.tipo_valido(new.box_id, new.disc) then
    raise exception 'tipo_no_valido';
  end if;
  return new;
end $$;
drop trigger if exists horario_tipo on public.horario;
create trigger horario_tipo before insert or update of disc, box_id on public.horario for each row execute function public.horario_tipo_ok();

create or replace function public.tipo_crear(p_box uuid, p_nombre text, p_color text) returns json
language plpgsql security definer set search_path = public as $$
declare n text := btrim(coalesce(p_nombre, '')); c text := lower(btrim(coalesce(p_color, ''))); k text; r public.tipos_clase;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if char_length(n) not between 1 and 30 then raise exception 'tipo_nombre_no_valido'; end if;
  if c !~ '^#[0-9a-f]{6}$' then raise exception 'tipo_color_no_valido'; end if;
  if lower(n) in ('cross training', 'hyrox', 'funcional', 'pump', 'calistenia', 'weightlifting', 'gymnastics')
     or exists (select 1 from public.tipos_clase t where t.box_id = p_box and t.hasta is null and lower(btrim(t.nombre)) = lower(n)) then
    raise exception 'tipo_repetido';
  end if;
  if (select count(*) from public.tipos_clase t where t.box_id = p_box and t.hasta is null) >= 30 then raise exception 'demasiados_tipos'; end if;
  loop
    k := 'mi_' || substr(md5(gen_random_uuid()::text), 1, 8);
    exit when not exists (select 1 from public.tipos_clase t where t.box_id = p_box and t.clave = k);
  end loop;
  insert into public.tipos_clase (box_id, clave, nombre, color) values (p_box, k, n, c) returning * into r;
  return json_build_object('id', r.id, 'clave', r.clave, 'nombre', r.nombre, 'color', r.color, 'hasta', r.hasta);
end $$;

create or replace function public.tipo_editar(p_tipo uuid, p_nombre text, p_color text) returns json
language plpgsql security definer set search_path = public as $$
declare n text := btrim(coalesce(p_nombre, '')); c text := lower(btrim(coalesce(p_color, ''))); t public.tipos_clase;
begin
  select * into t from public.tipos_clase where id = p_tipo;
  if not found or t.hasta is not null then raise exception 'tipo_no_existe'; end if;
  if not public.es_coach(t.box_id) then raise exception 'solo_coach'; end if;
  if char_length(n) not between 1 and 30 then raise exception 'tipo_nombre_no_valido'; end if;
  if c !~ '^#[0-9a-f]{6}$' then raise exception 'tipo_color_no_valido'; end if;
  if lower(n) in ('cross training', 'hyrox', 'funcional', 'pump', 'calistenia', 'weightlifting', 'gymnastics')
     or exists (select 1 from public.tipos_clase x where x.box_id = t.box_id and x.id <> t.id and x.hasta is null and lower(btrim(x.nombre)) = lower(n)) then
    raise exception 'tipo_repetido';
  end if;
  update public.tipos_clase set nombre = n, color = c where id = t.id returning * into t;
  -- los entrenos del box guardan el nombre y el color para quien los tenga en su diario
  update public.wods set sesion = sesion || jsonb_build_object('dx', jsonb_build_object('n', n, 'c', c))
  where box_id = t.box_id and sesion->>'disc' = t.clave;
  update public.borradores set sesion = sesion || jsonb_build_object('dx', jsonb_build_object('n', n, 'c', c))
  where box_id = t.box_id and sesion->>'disc' = t.clave;
  return json_build_object('id', t.id, 'clave', t.clave, 'nombre', t.nombre, 'color', t.color, 'hasta', t.hasta);
end $$;

-- Borrar un tipo del box desde un día. Las clases que lo tienen pasan a «p_nuevo» desde ese día (hasta entonces siguen siendo de ese tipo,
-- y lo ya pasado se sigue viendo igual). Los entrenos de esas clases desde ese día también pasan a «p_nuevo».
create or replace function public.tipo_borrar(p_tipo uuid, p_desde date, p_nuevo text) returns integer
language plpgsql security definer set search_path = public as $$
declare t public.tipos_clase; n integer; nx jsonb;
begin
  select * into t from public.tipos_clase where id = p_tipo;
  if not found or t.hasta is not null then raise exception 'tipo_no_existe'; end if;
  if not public.es_coach(t.box_id) then raise exception 'solo_coach'; end if;
  if p_desde is null or p_desde < current_date or p_desde > current_date + 366 then raise exception 'fecha_no_valida'; end if;
  select count(*) into n from public.horario h where h.box_id = t.box_id and h.disc = t.clave;
  if (n > 0 and p_nuevo is null) or (p_nuevo is not null and (p_nuevo = t.clave or not public.tipo_valido(t.box_id, p_nuevo))) then raise exception 'tipo_no_valido'; end if;
  if p_nuevo is not null then
    select case when public.tipo_wodia(p_nuevo) then '{}'::jsonb else jsonb_build_object('dx', jsonb_build_object('n', x.nombre, 'c', x.color)) end into nx
    from (select 1) z left join public.tipos_clase x on x.box_id = t.box_id and x.clave = p_nuevo;
    update public.horario h set disc_antes = t.clave, disc_hasta = p_desde, disc = p_nuevo where h.box_id = t.box_id and h.disc = t.clave;
    update public.wods set sesion = (sesion - 'dx') || jsonb_build_object('disc', p_nuevo) || nx
    where box_id = t.box_id and fecha >= p_desde and sesion->>'disc' = t.clave;
    update public.borradores set sesion = (sesion - 'dx') || jsonb_build_object('disc', p_nuevo) || nx
    where box_id = t.box_id and tipo = 'box' and fecha >= p_desde and sesion->>'disc' = t.clave;
  end if;
  delete from public.clase_tipo ct where ct.box_id = t.box_id and ct.disc = t.clave and ct.fecha >= p_desde;
  update public.tipos_clase set hasta = p_desde where id = t.id;
  return n;
end $$;

-- Cambiar el tipo de una clase solo un día. El mismo que tiene ese día en el horario = vuelve a ser como en el horario.
create or replace function public.clase_tipo_poner(p_clase uuid, p_fecha date, p_disc text) returns void
language plpgsql security definer set search_path = public as $$
declare hc public.horario; base text;
begin
  select * into hc from public.horario where id = p_clase;
  if not found then raise exception 'clase_no_existe'; end if;
  if not public.es_coach(hc.box_id) then raise exception 'solo_coach'; end if;
  if p_fecha is null or p_fecha < current_date - 1 or p_fecha > current_date + 120 or extract(isodow from p_fecha) <> hc.dia then raise exception 'fecha_no_valida'; end if;
  base := case when hc.disc_hasta is not null and p_fecha < hc.disc_hasta and hc.disc_antes is not null then hc.disc_antes else hc.disc end;
  if p_disc is null or p_disc = base then
    delete from public.clase_tipo where clase_id = p_clase and fecha = p_fecha;
    return;
  end if;
  if not public.tipo_valido(hc.box_id, p_disc) then raise exception 'tipo_no_valido'; end if;
  insert into public.clase_tipo (clase_id, fecha, box_id, disc) values (p_clase, p_fecha, hc.box_id, p_disc)
  on conflict (clase_id, fecha) do update set disc = excluded.disc;
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.horario_tipo_ok()'] loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['public.tipo_wodia(text)', 'public.tipo_valido(uuid, text)', 'public.tipo_nombre(uuid, text)', 'public.clase_disc(uuid, date)',
    'public.tipo_crear(uuid, text, text)', 'public.tipo_editar(uuid, text, text)', 'public.tipo_borrar(uuid, date, text)',
    'public.clase_tipo_poner(uuid, date, text)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 41. Bonos y días sueltos: tarifas de un número de clases (sin cuota al mes) ----------
-- Un bono es una tarifa con un número de clases (para un día suelto, 1 clase) y, si se quiere, unos días de validez.
-- El coach lo carga cuando el alumno paga; cada reserva gasta una clase y, si se borra a tiempo, la clase vuelve.
-- Se cuentan las reservas desde que empezó el bono, así que nada se descuenta a mano.
-- Las clases que sobran se suman al recargar, salvo que el bono haya caducado: entonces se empieza de cero.
alter table public.tarifas add column if not exists tipo text not null default 'cuota';
alter table public.tarifas add column if not exists clases smallint;
alter table public.tarifas add column if not exists caduca smallint;
alter table public.tarifas drop constraint if exists tarifas_tipo_check;
alter table public.tarifas add constraint tarifas_tipo_check check (tipo in ('cuota', 'bono'));
alter table public.tarifas drop constraint if exists tarifas_clases_check;
alter table public.tarifas add constraint tarifas_clases_check check (clases is null or clases between 1 and 200);
alter table public.tarifas drop constraint if exists tarifas_caduca_check;
alter table public.tarifas add constraint tarifas_caduca_check check (caduca is null or caduca between 1 and 730);

alter table public.alumno_tarifa add column if not exists bono_clases integer;       -- clases cargadas desde bono_desde
alter table public.alumno_tarifa add column if not exists bono_desde timestamptz;    -- desde cuándo se cuentan las reservas
alter table public.alumno_tarifa add column if not exists bono_caduca date;          -- último día en que se puede usar (vacío: no caduca)

alter table public.pagos add column if not exists clases smallint;                    -- si fue un bono, cuántas clases

-- clases que le quedan del bono (null si no tiene bono cargado)
create or replace function public.bono_saldo(a public.alumno_tarifa) returns integer
language sql stable security definer set search_path = public as $$
  select case when a.bono_clases is null or a.bono_desde is null then null
              else a.bono_clases - (select count(*)::integer from public.reservas r
                                     where r.box_id = a.box_id and r.user_id = a.user_id and r.creado >= a.bono_desde
                                       and (r.estado = 'plaza' or r.fecha >= current_date))
                                 -- v43: también gasta una clase venir sin reservar (el coach lo añade al pasar lista)
                                 - (select count(*)::integer from public.asistencia x
                                     where x.box_id = a.box_id and x.user_id = a.user_id and x.vino and x.extra and x.marcado >= a.bono_desde
                                       and not exists (select 1 from public.reservas r where r.clase_id = x.clase_id and r.fecha = x.fecha and r.user_id = x.user_id
                                                         and r.creado >= a.bono_desde and (r.estado = 'plaza' or r.fecha >= current_date))) end;
$$;
revoke execute on function public.bono_saldo(public.alumno_tarifa) from public, anon, authenticated;

-- ¿Le deja su tarifa reservar esa clase ese día? (lanza el motivo si no)
create or replace function public.tarifa_permite(p_box uuid, p_clase uuid, p_fecha date, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.alumno_tarifa; t public.tarifas; c public.horario; n int; hi text;
begin
  if not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p_user and m.rol = 'alumno') then return; end if;
  -- se bloquea su fila: así dos reservas a la vez no gastan la misma clase del bono
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = p_user for update;
  if not found then return; end if;
  select * into t from public.tarifas where id = a.tarifa_id;
  if t.tipo = 'bono' then
    if a.bono_caduca is not null and (p_fecha > a.bono_caduca or current_date > a.bono_caduca) then raise exception 'bono_caducado'; end if;
    if coalesce(public.bono_saldo(a), 0) <= 0 then raise exception 'bono_agotado'; end if;
  elsif public.pago_estado(a.vence) = 'bloqueado' then raise exception 'cuota_sin_pagar';
  end if;
  select * into c from public.horario where id = p_clase;
  if t.dias is not null and not (c.dia = any (t.dias)) then raise exception 'tarifa_dia'; end if;
  if t.sedes is not null and c.sede_id is not null and not (c.sede_id = any (t.sedes)) then raise exception 'tarifa_sede'; end if;
  if jsonb_array_length(t.franjas) > 0 then
    hi := to_char(c.inicio, 'HH24:MI');
    if not exists (select 1 from jsonb_array_elements(t.franjas) e where hi >= (e->>'desde') and hi < (e->>'hasta')) then raise exception 'tarifa_horario'; end if;
  end if;
  if t.limite is not null and t.tipo = 'cuota' then
    select count(*) into n from public.reservas r
     where r.box_id = p_box and r.user_id = p_user
       and case when t.periodo = 'mes' then date_trunc('month', r.fecha::timestamp) = date_trunc('month', p_fecha::timestamp)
                else date_trunc('week', r.fecha::timestamp) = date_trunc('week', p_fecha::timestamp) end;
    if n >= t.limite then raise exception 'tarifa_limite'; end if;
  end if;
end $$;
revoke execute on function public.tarifa_permite(uuid, uuid, date, uuid) from public, anon, authenticated;

-- El coach crea o cambia una tarifa (ahora también bonos: p_tipo 'bono', p_clases y p_caduca en días)
drop function if exists public.tarifa_guardar(uuid, uuid, text, numeric, smallint[], jsonb, integer, text, uuid[]);
create or replace function public.tarifa_guardar(p_box uuid, p_id uuid, p_nombre text, p_precio numeric, p_dias smallint[], p_franjas jsonb, p_limite int, p_periodo text,
  p_sedes uuid[] default null, p_tipo text default 'cuota', p_clases int default null, p_caduca int default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid; nm text := btrim(coalesce(p_nombre, '')); tp text := coalesce(p_tipo, 'cuota');
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if char_length(nm) < 1 or char_length(nm) > 40 then raise exception 'tarifa_nombre'; end if;
  if p_precio is not null and (p_precio < 0 or p_precio > 9999) then raise exception 'tarifa_precio'; end if;
  if tp not in ('cuota', 'bono') then raise exception 'tarifa_tipo'; end if;
  if tp = 'bono' then
    if p_clases is null or p_clases < 1 or p_clases > 200 then raise exception 'bono_clases'; end if;
    if p_caduca is not null and (p_caduca < 1 or p_caduca > 730) then raise exception 'bono_caduca'; end if;
    p_limite := null;
  else
    p_clases := null; p_caduca := null;
  end if;
  if p_dias is not null and (cardinality(p_dias) = 0 or not (p_dias <@ array[1,2,3,4,5,6,7]::smallint[])) then raise exception 'tarifa_dias'; end if;
  if p_franjas is null or p_franjas = '{}'::jsonb then p_franjas := '[]'::jsonb; end if;  -- lista vacía: a cualquier hora
  if not public.tarifa_franjas_ok(coalesce(p_franjas, '[]'::jsonb)) then raise exception 'tarifa_franjas'; end if;
  if p_limite is not null and (p_limite < 1 or p_limite > 99) then raise exception 'tarifa_limite_valor'; end if;
  if coalesce(p_periodo, 'semana') not in ('semana', 'mes') then raise exception 'tarifa_limite_valor'; end if;
  if p_dias is not null and cardinality(p_dias) = 7 then p_dias := null; end if;
  if p_sedes is not null then
    select array_agg(distinct x) into p_sedes from unnest(p_sedes) x;
    if p_sedes is null or cardinality(p_sedes) = 0 then p_sedes := null;
    elsif exists (select 1 from unnest(p_sedes) x where not exists (select 1 from public.sedes sd where sd.id = x and sd.box_id = p_box)) then raise exception 'sede_no_existe';
    elsif cardinality(p_sedes) >= (select count(*) from public.sedes where box_id = p_box) then p_sedes := null;
    end if;
  end if;
  if p_id is null then
    if (select count(*) from public.tarifas where box_id = p_box) >= 30 then raise exception 'demasiadas_tarifas'; end if;
    insert into public.tarifas (box_id, nombre, precio, dias, franjas, limite, periodo, orden, sedes, tipo, clases, caduca)
    values (p_box, nm, round(p_precio, 2), p_dias, coalesce(p_franjas, '[]'::jsonb), p_limite, coalesce(p_periodo, 'semana'),
            coalesce((select max(orden) + 1 from public.tarifas where box_id = p_box), 0), p_sedes, tp, p_clases, p_caduca)
    returning id into v;
  else
    -- una tarifa con alumnos no cambia de cuota a bono (ni al revés): se crea otra
    if exists (select 1 from public.tarifas where id = p_id and box_id = p_box and tipo <> tp)
       and exists (select 1 from public.alumno_tarifa where tarifa_id = p_id) then raise exception 'tarifa_tipo_en_uso'; end if;
    update public.tarifas set nombre = nm, precio = round(p_precio, 2), dias = p_dias, franjas = coalesce(p_franjas, '[]'::jsonb),
           limite = p_limite, periodo = coalesce(p_periodo, 'semana'), sedes = p_sedes, tipo = tp, clases = p_clases, caduca = p_caduca
     where id = p_id and box_id = p_box returning id into v;
    if v is null then raise exception 'tarifa_no_existe'; end if;
  end if;
  return v;
end $$;

-- El coach pone (o quita) la tarifa de un alumno. Con un bono no hay fecha de pago: se paga al cargarlo.
create or replace function public.alumno_tarifa_poner(p_box uuid, p_user uuid, p_tarifa uuid, p_vence date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if not exists (select 1 from public.miembros where box_id = p_box and user_id = p_user and rol = 'alumno') then raise exception 'alumno_no_valido'; end if;
  if p_tarifa is null then
    delete from public.alumno_tarifa where box_id = p_box and user_id = p_user;
    return;
  end if;
  if not exists (select 1 from public.tarifas where id = p_tarifa and box_id = p_box) then raise exception 'tarifa_no_existe'; end if;
  if (select tipo from public.tarifas where id = p_tarifa) = 'bono' then p_vence := null; end if;
  if p_vence is not null and (p_vence < current_date - 400 or p_vence > current_date + 800) then raise exception 'fecha_pago_no_valida'; end if;
  insert into public.alumno_tarifa (box_id, user_id, tarifa_id, vence) values (p_box, p_user, p_tarifa, p_vence)
  on conflict (box_id, user_id) do update set tarifa_id = excluded.tarifa_id, vence = excluded.vence;
end $$;

-- El coach carga un bono a un alumno que lo ha pagado: se suman sus clases (o se empieza de cero si había caducado)
create or replace function public.bono_cargar(p_box uuid, p_user uuid, p_importe numeric) returns integer
language plpgsql security definer set search_path = public as $$
declare a public.alumno_tarifa; t public.tarifas; s int; cad date;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = p_user for update;
  if not found then raise exception 'sin_tarifa'; end if;
  select * into t from public.tarifas where id = a.tarifa_id;
  if t.tipo <> 'bono' then raise exception 'no_es_bono'; end if;
  if p_importe is not null and (p_importe < 0 or p_importe > 99999) then raise exception 'tarifa_precio'; end if;
  cad := case when t.caduca is null then null else current_date + t.caduca - 1 end;
  if a.bono_desde is null or (a.bono_caduca is not null and a.bono_caduca < current_date) then
    update public.alumno_tarifa set bono_desde = clock_timestamp(), bono_clases = t.clases, bono_caduca = cad
     where box_id = p_box and user_id = p_user;
  else
    update public.alumno_tarifa set bono_clases = bono_clases + t.clases,
           bono_caduca = case when cad is null then null else greatest(cad, coalesce(bono_caduca, cad)) end
     where box_id = p_box and user_id = p_user;
  end if;
  insert into public.pagos (box_id, user_id, importe, hasta, origen, marcado_por, nombre, clases)
  values (p_box, p_user, round(p_importe, 2), coalesce(cad, current_date), 'coach', auth.uid(),
          (select m.nombre from public.miembros m where m.box_id = p_box and m.user_id = p_user), t.clases);
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = p_user;
  s := public.bono_saldo(a);
  return s;
end $$;

-- Para el coach: cada alumno con su tarifa, su fecha de pago, su estado, su último pago y, si es un bono, lo que le queda
drop function if exists public.tarifas_alumnos(uuid);
create or replace function public.tarifas_alumnos(p_box uuid)
returns table (user_id uuid, nombre text, tarifa_id uuid, vence date, estado text, ultimo_pago timestamptz, ultimo_importe numeric, saldo integer, caduca date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return query
    select m.user_id, m.nombre, a.tarifa_id, a.vence,
           case when a.tarifa_id is null then 'sin_tarifa'
                when t.tipo = 'bono' then
                  case when (a.bono_caduca is not null and a.bono_caduca < current_date) or coalesce(public.bono_saldo(a), 0) <= 0 then 'bloqueado' else 'al_dia' end
                else public.pago_estado(a.vence) end,
           p.creado, p.importe,
           case when t.tipo = 'bono' then coalesce(public.bono_saldo(a), 0) end,
           case when t.tipo = 'bono' then a.bono_caduca end
      from public.miembros m
      left join public.alumno_tarifa a on a.box_id = m.box_id and a.user_id = m.user_id
      left join public.tarifas t on t.id = a.tarifa_id
      left join lateral (select x.creado, x.importe from public.pagos x where x.box_id = m.box_id and x.user_id = m.user_id order by x.creado desc limit 1) p on true
     where m.box_id = p_box and m.rol = 'alumno'
     order by m.nombre;
end $$;

-- Para el coach, el historial de pagos de un alumno (con las clases, si fue un bono)
drop function if exists public.pagos_historial(uuid, uuid);
create or replace function public.pagos_historial(p_box uuid, p_user uuid)
returns table (creado timestamptz, hasta date, importe numeric, clases smallint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return query
    select x.creado, x.hasta, x.importe, x.clases from public.pagos x
     where x.box_id = p_box and x.user_id = p_user
     order by x.creado desc limit 200;
end $$;

-- La tarifa del alumno, para su app (con lo que le queda del bono)
create or replace function public.mi_tarifa(p_box uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a public.alumno_tarifa; t public.tarifas; sem int; mes int;
begin
  if not public.es_miembro(p_box) then raise exception 'no_miembro'; end if;
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = auth.uid();
  if not found then return null; end if;
  select * into t from public.tarifas where id = a.tarifa_id;
  select count(*) filter (where date_trunc('week', r.fecha::timestamp) = date_trunc('week', current_date::timestamp)),
         count(*) filter (where date_trunc('month', r.fecha::timestamp) = date_trunc('month', current_date::timestamp))
    into sem, mes
    from public.reservas r where r.box_id = p_box and r.user_id = auth.uid();
  return jsonb_build_object('id', t.id, 'nombre', t.nombre, 'precio', t.precio, 'dias', to_jsonb(t.dias), 'franjas', t.franjas,
    'limite', t.limite, 'periodo', t.periodo, 'vence', a.vence,
    'estado', case when t.tipo = 'bono' then 'al_dia' else public.pago_estado(a.vence) end,
    'semana', sem, 'mes', mes, 'sedes', to_jsonb(t.sedes),
    'tipo', t.tipo, 'clases', t.clases, 'caduca', t.caduca,
    'saldo', case when t.tipo = 'bono' then coalesce(public.bono_saldo(a), 0) end,
    'bono_hasta', case when t.tipo = 'bono' then a.bono_caduca end);
end $$;

-- ---------- 42. Más redes del box: TikTok, Facebook y YouTube (además de Instagram y la web) ----------
alter table public.boxes add column if not exists tiktok text;
alter table public.boxes add column if not exists facebook text;
alter table public.boxes add column if not exists youtube text;
-- Las tres nuevas: vacío ('') las quita; sin mandarlas (versiones antiguas de la app) se quedan como estaban
drop function if exists public.box_info(uuid, text, text, text, text, text, text);
create or replace function public.box_info(p_box uuid, p_direccion text, p_telefono text, p_whatsapp text, p_instagram text, p_web text, p_normas text,
  p_tiktok text default null, p_facebook text default null, p_youtube text default null)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes;
begin
  if not (public.es_coach(p_box) or public.es_admin()) then raise exception 'solo_coach'; end if;
  if char_length(coalesce(p_direccion, '')) > 200 or char_length(coalesce(p_telefono, '')) > 30 or char_length(coalesce(p_whatsapp, '')) > 30
     or char_length(coalesce(p_instagram, '')) > 100 or char_length(coalesce(p_web, '')) > 200 or char_length(coalesce(p_normas, '')) > 1500
     or char_length(coalesce(p_tiktok, '')) > 200 or char_length(coalesce(p_facebook, '')) > 200 or char_length(coalesce(p_youtube, '')) > 200 then raise exception 'info_larga'; end if;
  if coalesce(p_telefono, '') !~ '^[0-9 +()./-]*$' or coalesce(p_whatsapp, '') !~ '^[0-9 +()./-]*$' then raise exception 'telefono_no_valido'; end if;
  if concat_ws(' ', p_web, p_instagram, p_tiktok, p_facebook, p_youtube) ~* '(^|\s)(javascript|data|vbscript|file):' then raise exception 'web_no_valida'; end if;
  update public.boxes set direccion = nullif(btrim(p_direccion), ''), telefono = nullif(btrim(p_telefono), ''), whatsapp = nullif(btrim(p_whatsapp), ''),
         instagram = nullif(btrim(p_instagram), ''), web = nullif(btrim(p_web), ''), normas = nullif(btrim(p_normas), ''),
         tiktok = case when p_tiktok is null then tiktok else nullif(btrim(p_tiktok), '') end,
         facebook = case when p_facebook is null then facebook else nullif(btrim(p_facebook), '') end,
         youtube = case when p_youtube is null then youtube else nullif(btrim(p_youtube), '') end
  where id = p_box returning * into b;
  return b;
end $$;

-- ---------- 44. Matrícula del box ----------
-- El box pone el precio de su matrícula (vacío: no hay matrícula). Un alumno con tarifa la paga al entrar y otra vez si
-- pasa más de un mes sin pagar (desde que se le acabó la cuota o el bono). Mientras la tenga pendiente no puede reservar.
-- Al poner la matrícula por primera vez, los alumnos que ya tienen tarifa cuentan como que ya la han pagado.
alter table public.boxes add column if not exists matricula numeric(7,2);
alter table public.boxes drop constraint if exists boxes_matricula_check;
alter table public.boxes add constraint boxes_matricula_check check (matricula is null or (matricula >= 0 and matricula <= 9999));
alter table public.pagos add column if not exists matricula boolean not null default false;   -- este pago fue la matrícula

create table if not exists public.matriculas (
  box_id  uuid not null,
  user_id uuid not null,
  pagada  timestamptz,                       -- la última vez que la pagó
  debe    boolean not null default false,    -- tiene que volver a pagarla (pasó más de un mes sin pagar)
  primary key (box_id, user_id),
  foreign key (box_id, user_id) references public.miembros(box_id, user_id) on delete cascade
);
alter table public.matriculas enable row level security;
revoke all on public.matriculas from anon, authenticated;
grant select on public.matriculas to authenticated;
drop policy if exists matriculas_ver on public.matriculas;
create policy matriculas_ver on public.matriculas for select to authenticated
  using (public.es_coach(box_id) or (user_id = auth.uid() and public.es_miembro(box_id)));

-- hasta cuándo tiene pagado (null: lo tiene en vigor o no se llevan sus pagos)
create or replace function public.pagado_hasta(a public.alumno_tarifa) returns date
language plpgsql stable security definer set search_path = public as $$
declare t public.tarifas;
begin
  select * into t from public.tarifas where id = a.tarifa_id;
  if t.tipo is distinct from 'bono' then return a.vence; end if;
  if a.bono_desde is null then return null; end if;
  if a.bono_caduca is not null and a.bono_caduca < current_date then return a.bono_caduca; end if;
  if coalesce(public.bono_saldo(a), 0) > 0 then return null; end if;
  return greatest(a.bono_desde::date, (select max(r.fecha) from public.reservas r
                                        where r.box_id = a.box_id and r.user_id = a.user_id and r.creado >= a.bono_desde));
end $$;
revoke execute on function public.pagado_hasta(public.alumno_tarifa) from public, anon, authenticated;

-- ¿Tiene la matrícula pendiente?
create or replace function public.matricula_pend(p_box uuid, p_user uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare a public.alumno_tarifa; m public.matriculas; f date;
begin
  if (select b.matricula from public.boxes b where b.id = p_box) is null then return false; end if;
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = p_user;
  if not found then return false; end if;               -- sin tarifa reserva todo, como siempre
  select * into m from public.matriculas where box_id = p_box and user_id = p_user;
  if not found or m.pagada is null or m.debe then return true; end if;
  f := public.pagado_hasta(a);
  return f is not null and f < current_date - 30 and m.pagada < (f + 30);
end $$;
revoke execute on function public.matricula_pend(uuid, uuid) from public, anon, authenticated;

-- Antes de apuntar una cuota o un bono: si llevaba más de un mes sin pagar, se queda apuntado que debe la matrícula
create or replace function public.matricula_marcar_debe(p_box uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.matricula_pend(p_box, p_user) then
    insert into public.matriculas (box_id, user_id, debe) values (p_box, p_user, true)
    on conflict (box_id, user_id) do update set debe = true;
  end if;
end $$;
revoke execute on function public.matricula_marcar_debe(uuid, uuid) from public, anon, authenticated;

-- El coach pone (o quita, con vacío) el precio de la matrícula del box
create or replace function public.box_matricula(p_box uuid, p_precio numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if p_precio is not null and (p_precio < 0 or p_precio > 9999) then raise exception 'tarifa_precio'; end if;
  if p_precio is not null and (select matricula from public.boxes where id = p_box) is null then
    -- quien ya tiene tarifa no la paga ahora: cuenta como pagada
    insert into public.matriculas (box_id, user_id, pagada)
    select a.box_id, a.user_id, now() from public.alumno_tarifa a where a.box_id = p_box
    on conflict (box_id, user_id) do update set pagada = coalesce(public.matriculas.pagada, excluded.pagada);
  end if;
  update public.boxes set matricula = round(p_precio, 2) where id = p_box;
end $$;

-- El coach marca que un alumno ha pagado la matrícula
create or replace function public.matricula_pagar(p_box uuid, p_user uuid, p_importe numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if not exists (select 1 from public.miembros where box_id = p_box and user_id = p_user and rol = 'alumno') then raise exception 'alumno_no_valido'; end if;
  if p_importe is not null and (p_importe < 0 or p_importe > 99999) then raise exception 'tarifa_precio'; end if;
  insert into public.matriculas (box_id, user_id, pagada, debe) values (p_box, p_user, now(), false)
  on conflict (box_id, user_id) do update set pagada = now(), debe = false;
  insert into public.pagos (box_id, user_id, importe, hasta, origen, marcado_por, nombre, matricula)
  values (p_box, p_user, round(p_importe, 2), current_date, 'coach', auth.uid(),
          (select m.nombre from public.miembros m where m.box_id = p_box and m.user_id = p_user), true);
end $$;

-- ¿Le deja su tarifa reservar esa clase ese día? (ahora también mira la matrícula)
create or replace function public.tarifa_permite(p_box uuid, p_clase uuid, p_fecha date, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.alumno_tarifa; t public.tarifas; c public.horario; n int; hi text;
begin
  if not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p_user and m.rol = 'alumno') then return; end if;
  -- se bloquea su fila: así dos reservas a la vez no gastan la misma clase del bono
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = p_user for update;
  if not found then return; end if;
  if public.matricula_pend(p_box, p_user) then raise exception 'matricula_sin_pagar'; end if;
  select * into t from public.tarifas where id = a.tarifa_id;
  if t.tipo = 'bono' then
    if a.bono_caduca is not null and (p_fecha > a.bono_caduca or current_date > a.bono_caduca) then raise exception 'bono_caducado'; end if;
    if coalesce(public.bono_saldo(a), 0) <= 0 then raise exception 'bono_agotado'; end if;
  elsif public.pago_estado(a.vence) = 'bloqueado' then raise exception 'cuota_sin_pagar';
  end if;
  select * into c from public.horario where id = p_clase;
  if t.dias is not null and not (c.dia = any (t.dias)) then raise exception 'tarifa_dia'; end if;
  if t.sedes is not null and c.sede_id is not null and not (c.sede_id = any (t.sedes)) then raise exception 'tarifa_sede'; end if;
  if jsonb_array_length(t.franjas) > 0 then
    hi := to_char(c.inicio, 'HH24:MI');
    if not exists (select 1 from jsonb_array_elements(t.franjas) e where hi >= (e->>'desde') and hi < (e->>'hasta')) then raise exception 'tarifa_horario'; end if;
  end if;
  if t.limite is not null and t.tipo = 'cuota' then
    select count(*) into n from public.reservas r
     where r.box_id = p_box and r.user_id = p_user
       and case when t.periodo = 'mes' then date_trunc('month', r.fecha::timestamp) = date_trunc('month', p_fecha::timestamp)
                else date_trunc('week', r.fecha::timestamp) = date_trunc('week', p_fecha::timestamp) end;
    if n >= t.limite then raise exception 'tarifa_limite'; end if;
  end if;
end $$;
revoke execute on function public.tarifa_permite(uuid, uuid, date, uuid) from public, anon, authenticated;

-- El coach marca que un alumno ha pagado la cuota (si llevaba más de un mes sin pagar, le queda la matrícula pendiente)
create or replace function public.pago_marcar(p_box uuid, p_user uuid, p_hasta date, p_importe numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if not exists (select 1 from public.alumno_tarifa where box_id = p_box and user_id = p_user) then raise exception 'sin_tarifa'; end if;
  if p_hasta is null or p_hasta < current_date - 400 or p_hasta > current_date + 800 then raise exception 'fecha_pago_no_valida'; end if;
  if p_importe is not null and (p_importe < 0 or p_importe > 99999) then raise exception 'tarifa_precio'; end if;
  perform public.matricula_marcar_debe(p_box, p_user);
  insert into public.pagos (box_id, user_id, importe, hasta, origen, marcado_por, nombre)
  values (p_box, p_user, round(p_importe, 2), p_hasta, 'coach', auth.uid(), (select m.nombre from public.miembros m where m.box_id = p_box and m.user_id = p_user));
  update public.alumno_tarifa set vence = p_hasta where box_id = p_box and user_id = p_user;
end $$;

-- El coach carga un bono (igual que antes; si llevaba más de un mes sin pagar, le queda la matrícula pendiente)
create or replace function public.bono_cargar(p_box uuid, p_user uuid, p_importe numeric) returns integer
language plpgsql security definer set search_path = public as $$
declare a public.alumno_tarifa; t public.tarifas; s int; cad date;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = p_user for update;
  if not found then raise exception 'sin_tarifa'; end if;
  select * into t from public.tarifas where id = a.tarifa_id;
  if t.tipo <> 'bono' then raise exception 'no_es_bono'; end if;
  if p_importe is not null and (p_importe < 0 or p_importe > 99999) then raise exception 'tarifa_precio'; end if;
  perform public.matricula_marcar_debe(p_box, p_user);
  cad := case when t.caduca is null then null else current_date + t.caduca - 1 end;
  if a.bono_desde is null or (a.bono_caduca is not null and a.bono_caduca < current_date) then
    update public.alumno_tarifa set bono_desde = clock_timestamp(), bono_clases = t.clases, bono_caduca = cad
     where box_id = p_box and user_id = p_user;
  else
    update public.alumno_tarifa set bono_clases = bono_clases + t.clases,
           bono_caduca = case when cad is null then null else greatest(cad, coalesce(bono_caduca, cad)) end
     where box_id = p_box and user_id = p_user;
  end if;
  insert into public.pagos (box_id, user_id, importe, hasta, origen, marcado_por, nombre, clases)
  values (p_box, p_user, round(p_importe, 2), coalesce(cad, current_date), 'coach', auth.uid(),
          (select m.nombre from public.miembros m where m.box_id = p_box and m.user_id = p_user), t.clases);
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = p_user;
  s := public.bono_saldo(a);
  return s;
end $$;

-- Para el coach: cada alumno con su tarifa, sus pagos y si tiene la matrícula pendiente
drop function if exists public.tarifas_alumnos(uuid);
create or replace function public.tarifas_alumnos(p_box uuid)
returns table (user_id uuid, nombre text, tarifa_id uuid, vence date, estado text, ultimo_pago timestamptz, ultimo_importe numeric, saldo integer, caduca date, matricula boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return query
    select m.user_id, m.nombre, a.tarifa_id, a.vence,
           case when a.tarifa_id is null then 'sin_tarifa'
                when t.tipo = 'bono' then
                  case when (a.bono_caduca is not null and a.bono_caduca < current_date) or coalesce(public.bono_saldo(a), 0) <= 0 then 'bloqueado' else 'al_dia' end
                else public.pago_estado(a.vence) end,
           p.creado, p.importe,
           case when t.tipo = 'bono' then coalesce(public.bono_saldo(a), 0) end,
           case when t.tipo = 'bono' then a.bono_caduca end,
           a.tarifa_id is not null and public.matricula_pend(p_box, m.user_id)
      from public.miembros m
      left join public.alumno_tarifa a on a.box_id = m.box_id and a.user_id = m.user_id
      left join public.tarifas t on t.id = a.tarifa_id
      left join lateral (select x.creado, x.importe from public.pagos x where x.box_id = m.box_id and x.user_id = m.user_id order by x.creado desc limit 1) p on true
     where m.box_id = p_box and m.rol = 'alumno'
     order by m.nombre;
end $$;

-- Para el coach, el historial de pagos de un alumno (con las clases si fue un bono, y si fue la matrícula)
drop function if exists public.pagos_historial(uuid, uuid);
create or replace function public.pagos_historial(p_box uuid, p_user uuid)
returns table (creado timestamptz, hasta date, importe numeric, clases smallint, matricula boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return query
    select x.creado, x.hasta, x.importe, x.clases, x.matricula from public.pagos x
     where x.box_id = p_box and x.user_id = p_user
     order by x.creado desc limit 200;
end $$;

-- La tarifa del alumno, para su app (con lo que le queda del bono y si tiene la matrícula pendiente)
create or replace function public.mi_tarifa(p_box uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a public.alumno_tarifa; t public.tarifas; sem int; mes int;
begin
  if not public.es_miembro(p_box) then raise exception 'no_miembro'; end if;
  select * into a from public.alumno_tarifa where box_id = p_box and user_id = auth.uid();
  if not found then return null; end if;
  select * into t from public.tarifas where id = a.tarifa_id;
  select count(*) filter (where date_trunc('week', r.fecha::timestamp) = date_trunc('week', current_date::timestamp)),
         count(*) filter (where date_trunc('month', r.fecha::timestamp) = date_trunc('month', current_date::timestamp))
    into sem, mes
    from public.reservas r where r.box_id = p_box and r.user_id = auth.uid();
  return jsonb_build_object('id', t.id, 'nombre', t.nombre, 'precio', t.precio, 'dias', to_jsonb(t.dias), 'franjas', t.franjas,
    'limite', t.limite, 'periodo', t.periodo, 'vence', a.vence,
    'estado', case when t.tipo = 'bono' then 'al_dia' else public.pago_estado(a.vence) end,
    'semana', sem, 'mes', mes, 'sedes', to_jsonb(t.sedes),
    'tipo', t.tipo, 'clases', t.clases, 'caduca', t.caduca,
    'saldo', case when t.tipo = 'bono' then coalesce(public.bono_saldo(a), 0) end,
    'bono_hasta', case when t.tipo = 'bono' then a.bono_caduca end,
    'matricula', (select b.matricula from public.boxes b where b.id = p_box),
    'matricula_pend', public.matricula_pend(p_box, auth.uid()));
end $$;

-- ---------- 45. Ranking del box: puntos por entreno (de 0 a 100 según el puesto y cuántos lo han hecho) y ranking de constancia ----------
-- Puntos de cada entreno: en cada bloque con ranking, por separado RX y Escalado, y chicas y chicos, el 1.º se lleva 100 y el resto
-- baja según cuántos sois: puntos = 100 × (personas − puesto + 1) ÷ personas (con 10 personas: 100, 90, 80…; con 20: 100, 95, 90…).
-- Los empatados se llevan los mismos puntos. Constancia: 1 punto por clase (máximo 5 por semana), +2 por cada semana de racha
-- (2 o más clases esa semana y la anterior) y +3 por cada marca personal nueva (máximo 2 por semana).
alter table public.boxes add column if not exists rk_desde date;  -- desde cuándo cuenta la temporada del ranking (si no hay, el 1 de enero)

-- Un número escrito como texto, o nada si no es un número (para que un dato raro no rompa el ranking de todos)
create or replace function public.rk_num(t text) returns numeric
language sql immutable as $$
  select case when t ~ '^-?[0-9]{1,12}(\.[0-9]{1,6})?$' then t::numeric end
$$;
-- Cómo se puntúa un bloque (lo mismo que hace la app); null si no tiene ranking o el coach lo ha quitado del ranking del box
create or replace function public.rk_modo(b jsonb) returns text
language plpgsql immutable set search_path = public as $$
declare t text; d text; p text; rr text;
begin
  if b is null or jsonb_typeof(b) <> 'object' then return null; end if;
  t := b->>'tipo'; p := b->'wod'->>'punt';
  d := case t when 'fortime' then 'tiempo' when 'rft' then 'tiempo' when 'chipper' then 'tiempo' when 'escalera' then 'tiempo'
              when 'amrap' then 'rondas' when 'emom' then 'minutos' when 'deathby' then 'deathby' when 'tabata' then 'tabata'
              when 'rm' then 'kilos' when 'intervalos' then 'reps' else null end;
  if d is null then return null; end if;
  if coalesce(b->'wod'->>'noRk', '') = 'true' then return null; end if;
  if t = 'rm' then
    rr := (regexp_match(coalesce(b->'wod'->>'rmReps', ''), '([0-9]+(?:[.,][0-9]+)?)'))[1];
    if rr is not null and replace(rr, ',', '.')::numeric > 1 then return null; end if;
  end if;
  if p is not null and (p = d or p in ('tiempo', 'rondas', 'reps', 'kilos', 'minutos', 'metros', 'calorias')) then return p; end if;
  return d;
end $$;
-- Una fecha escrita como texto (AAAA-MM-DD), o nada si no es una fecha de verdad (un 30 de febrero no rompe el ranking)
create or replace function public.rk_fecha(t text) returns date
language plpgsql immutable as $$
begin
  if t is null or t !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return null; end if;
  return t::date;
exception when others then return null;
end $$;
-- Valor para ordenar un resultado (cuanto más alto, mejor), igual que en la app. Solo resultados apuntados por casillas.
create or replace function public.rk_clave(m text, d jsonb) returns numeric
language sql immutable set search_path = public as $$
  select case when d is null or jsonb_typeof(d) <> 'object' or d->>'m' is distinct from m then null
    when m = 'tiempo' then case when d->>'fin' = 'true' then 1e9 - coalesce(public.rk_num(d->>'t'), 0) else coalesce(public.rk_num(d->>'reps'), 0) end
    when m = 'rondas' then coalesce(public.rk_num(d->>'r'), 0) * 10000 + coalesce(public.rk_num(d->>'reps'), 0)
    when m = 'minutos' then coalesce(public.rk_num(d->>'ok'), 0)
    when m = 'deathby' then coalesce(public.rk_num(d->>'min'), 0) * 10000 + coalesce(public.rk_num(d->>'reps'), 0)
    when m = 'tabata' then coalesce(public.rk_num(d->>'tot'), 0)
    when m = 'kilos' then coalesce(public.rk_num(d->>'kg'), 0)
    else coalesce(public.rk_num(d->>'n'), 0) end
$$;
-- Los puntos de cada resultado de los alumnos en los entrenos del box entre dos fechas
create or replace function public.rk_puntos(p_box uuid, p_desde date, p_hasta date)
returns table (wod_id text, fecha date, bloque int, user_id uuid, rx boolean, sexo text, pos int, n int, pts int)
language sql stable security definer set search_path = public as $$
  with bl as (
    select w.id, w.fecha, (x.o - 1)::int as bloque, public.rk_modo(x.b) as modo
      from public.wods w
      cross join lateral jsonb_array_elements(case when jsonb_typeof(w.sesion->'bloques') = 'array' then w.sesion->'bloques' else '[]'::jsonb end) with ordinality as x(b, o)
     where w.box_id = p_box and w.fecha between p_desde and p_hasta),
  r as (
    select bl.id, bl.fecha, bl.bloque, re.user_id, re.rx, coalesce(pf.sexo, '') as sexo, public.rk_clave(bl.modo, re.det) as k
      from bl
      join public.resultados re on re.box_id = p_box and re.wod_id = bl.id and re.bloque = bl.bloque
      join public.miembros mm on mm.box_id = p_box and mm.user_id = re.user_id and mm.rol = 'alumno'
      left join public.perfiles pf on pf.user_id = re.user_id
     where bl.modo is not null),
  q as (
    select r.*, rank() over (partition by r.id, r.bloque, r.rx, r.sexo order by r.k desc) as ps,
           count(*) over (partition by r.id, r.bloque, r.rx, r.sexo) as nn
      from r where r.k is not null)
  select q.id, q.fecha, q.bloque, q.user_id, q.rx, q.sexo, q.ps::int, q.nn::int, round(100.0 * (q.nn - q.ps + 1) / q.nn)::int from q
$$;
-- Ranking de constancia de los alumnos entre dos fechas
create or replace function public.rk_constancia(p_box uuid, p_desde date, p_hasta date)
returns table (user_id uuid, pts int, clases int, rachas int, racha int, marcas int)
language sql stable security definer set search_path = public as $$
  with al as (select m.user_id from public.miembros m where m.box_id = p_box and m.rol = 'alumno'),
  -- clases a las que vino (una vez por clase y día), desde un año antes para poder contar la racha
  cl as (
    select distinct e.user_id, e.clase_id, e.fecha from public.asist_efectiva(p_box, p_desde - 371) e join al on al.user_id = e.user_id
     where e.fecha <= p_hasta),
  sem as (select c.user_id, date_trunc('week', c.fecha)::date as lun, count(*)::int as n from cl c group by 1, 2),
  -- puntos por clases: las del periodo, como mucho 5 por semana
  pcl as (
    select c.user_id, sum(least(c.n, 5))::int as p, sum(c.n)::int as total
      from (select x.user_id, date_trunc('week', x.fecha)::date as lun, count(*)::int as n from cl x where x.fecha between p_desde and p_hasta group by 1, 2) c
     group by 1),
  -- semanas de racha del periodo: 2 o más clases esa semana y la anterior
  rch as (
    select s.user_id, count(*)::int as n from sem s
      join sem a on a.user_id = s.user_id and a.lun = s.lun - 7 and a.n >= 2
     where s.n >= 2 and s.lun + 6 >= p_desde and s.lun <= p_hasta
     group by 1),
  -- racha de ahora (o al final del periodo): semanas seguidas con 2 o más clases, sin contar la semana en curso si todavía no llega
  ult as (
    select al.user_id, coalesce((
      select min(g) from generate_series(0, 52) g
       where coalesce((select s.n from sem s where s.user_id = al.user_id
                         and s.lun = date_trunc('week', p_hasta)::date - 7 * g
                                     - case when coalesce((select s3.n from sem s3 where s3.user_id = al.user_id and s3.lun = date_trunc('week', p_hasta)::date), 0) >= 2 then 0 else 7 end), 0) < 2), 53)::int as n
      from al),
  -- marcas personales nuevas del periodo (subir una marca que ya tenías), como mucho 2 por semana
  mk as (
    select x.user_id, x.fecha, x.kg, lag(x.kg) over (partition by x.user_id, x.id order by x.fecha, x.o) as antes
      from (
        select e.user_id, e.id, public.rk_num(h.v->>'kg') as kg, h.o, public.rk_fecha(h.v->>'fecha') as fecha
          from public.entrenos e join al on al.user_id = e.user_id
          cross join lateral (
            select v, o from jsonb_array_elements(case when jsonb_typeof(e.data->'hist') = 'array' then e.data->'hist' else '[]'::jsonb end) with ordinality as t(v, o)
            union all select jsonb_build_object('kg', e.data->'kg', 'fecha', e.data->'fecha'), 1000) h
         where e.col = 'marcas' and public.rk_fecha(h.v->>'fecha') is not null) x),
  pmk as (
    select y.user_id, sum(least(y.n, 2))::int as n
      from (select m.user_id, date_trunc('week', m.fecha)::date as lun, count(*)::int as n from mk m
             where m.fecha between p_desde and p_hasta and m.antes is not null and m.kg > m.antes group by 1, 2) y
     group by 1)
  select al.user_id,
         (coalesce(pcl.p, 0) + 2 * coalesce(rch.n, 0) + 3 * coalesce(pmk.n, 0))::int,
         coalesce(pcl.total, 0), coalesce(rch.n, 0), coalesce(ult.n, 0), coalesce(pmk.n, 0)
    from al left join pcl on pcl.user_id = al.user_id left join rch on rch.user_id = al.user_id
    left join ult on ult.user_id = al.user_id left join pmk on pmk.user_id = al.user_id
$$;
-- Lo que ve la app: el ranking por puntos (RX y Escalado), el de constancia y, para ti, tus puntos entreno a entreno
create or replace function public.ranking_box(p_box uuid, p_desde date, p_hasta date) returns json
language plpgsql stable security definer set search_path = public as $$
declare hoy date := (now() at time zone 'Europe/Madrid')::date; h date; yo uuid := auth.uid();
begin
  if not public.es_miembro(p_box) then raise exception 'solo_miembros'; end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 400 then raise exception 'fecha_no_valida'; end if;
  h := least(p_hasta, hoy);
  if h < p_desde then return json_build_object('puntos', '[]'::json, 'const', '[]'::json, 'mios', '[]'::json, 'bloques', 0); end if;
  return (with p as (select * from public.rk_puntos(p_box, p_desde, h))
    select json_build_object(
      'puntos', (select coalesce(json_agg(x), '[]'::json) from (
          select p.user_id as u, p.rx, sum(p.pts)::int as pts, count(*)::int as n, max(p.pts)::int as mejor, (count(*) filter (where p.pos = 1))::int as oros
            from p group by p.user_id, p.rx) x),
      'const', (select coalesce(json_agg(c), '[]'::json) from (
          select k.user_id as u, k.pts, k.clases, k.rachas, k.racha, k.marcas from public.rk_constancia(p_box, p_desde, h) k
           where (k.pts > 0 or k.racha > 0)
             -- quien ha elegido que no se vea a qué clases va no sale en el ranking de constancia de sus compañeros (él y los coaches sí lo ven)
             and (k.user_id = yo or public.es_coach(p_box) or not public.oculto_clases(k.user_id))) c),
      'mios', (select coalesce(json_agg(m order by m.fecha desc, m.bloque), '[]'::json) from (
          select p.wod_id, p.fecha, p.bloque, p.rx, p.pos, p.n, p.pts, w.sesion->>'titulo' as titulo,
                 w.sesion->'bloques'->p.bloque->>'nombre' as nom, w.sesion->'bloques'->p.bloque->>'tipo' as tipo
            from p join public.wods w on w.box_id = p_box and w.id = p.wod_id where p.user_id = yo) m),
      'bloques', (select count(distinct (p.wod_id, p.bloque)) from p)));
end $$;
-- El coach elige desde cuándo cuenta la temporada
create or replace function public.box_rk_desde(p_box uuid, p_desde date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if p_desde is not null and (p_desde < date '2020-01-01' or p_desde > (now() at time zone 'Europe/Madrid')::date) then raise exception 'fecha_no_valida'; end if;
  update public.boxes set rk_desde = p_desde where id = p_box;
end $$;
do $$
declare f text;
begin
  foreach f in array array['public.rk_puntos(uuid, date, date)', 'public.rk_constancia(uuid, date, date)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['public.ranking_box(uuid, date, date)', 'public.box_rk_desde(uuid, date)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 46. Resumen del año: el mensaje del box para sus alumnos y los datos del año de cada alumno ----------
-- El mensaje lo escribe un coach del box (sale en la carta del box, al final del resumen de cada alumno).
create table if not exists public.resumen_box (
  box_id      uuid not null references public.boxes(id) on delete cascade,
  anio        smallint not null check (anio between 2024 and 2100),
  mensaje     text not null default '' check (char_length(mensaje) <= 300),
  autor       uuid default auth.uid() references auth.users(id) on delete set null,
  actualizado timestamptz not null default now(),
  primary key (box_id, anio)
);
alter table public.resumen_box enable row level security;
revoke all on public.resumen_box from anon;
grant select, insert, update on public.resumen_box to authenticated;
drop policy if exists resumen_box_ver on public.resumen_box;
create policy resumen_box_ver on public.resumen_box for select to authenticated using (public.es_miembro(box_id));
drop policy if exists resumen_box_crear on public.resumen_box;
create policy resumen_box_crear on public.resumen_box for insert to authenticated with check (public.es_coach(box_id));
drop policy if exists resumen_box_cambiar on public.resumen_box;
create policy resumen_box_cambiar on public.resumen_box for update to authenticated using (public.es_coach(box_id)) with check (public.es_coach(box_id));
drop trigger if exists resumen_box_act on public.resumen_box;
create trigger resumen_box_act before update on public.resumen_box for each row execute function public.tocar_actualizado();

-- Los datos del año de quien lo pide (solo los suyos): clases a las que fue, ejercicios de los WOD de esos días,
-- sus resultados, y los números de todo el box (sin decir de quién son) con el mensaje y los coaches.
create or replace function public.resumen_ano(p_box uuid, p_anio integer) returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid(); d0 date; d1 date;
begin
  if yo is null or not public.es_miembro(p_box) then raise exception 'solo_miembros'; end if;
  if p_anio is null or p_anio < 2024 or p_anio > 2100 then raise exception 'anio_no_valido'; end if;
  d0 := make_date(p_anio, 1, 1); d1 := make_date(p_anio, 12, 31);
  return json_build_object(
    'asist', (select coalesce(json_agg(json_build_object('f', e.fecha, 'i', to_char(h.inicio, 'HH24:MI'), 'h', to_char(h.fin, 'HH24:MI'), 'd', h.disc) order by e.fecha, h.inicio), '[]'::json)
                from public.asist_efectiva(p_box, d0, yo) e join public.horario h on h.id = e.clase_id where e.fecha <= d1),
    'ej', (select coalesce(json_agg(json_build_object('f', w.fecha, 'd', w.sesion->>'disc',
              'n', (select coalesce(json_agg(x->>'nombre'), '[]'::json)
                      from jsonb_array_elements(case when jsonb_typeof(w.sesion->'bloques') = 'array' then w.sesion->'bloques' else '[]'::jsonb end) b,
                           jsonb_array_elements(case when jsonb_typeof(b->'ejercicios') = 'array' then b->'ejercicios' else '[]'::jsonb end) x
                     where coalesce(x->>'nombre', '') <> ''))), '[]'::json)
             from public.wods w
            where w.box_id = p_box and w.fecha between d0 and d1 and coalesce(w.visible_desde, '-infinity'::timestamptz) <= now()
              and w.fecha in (select e.fecha from public.asist_efectiva(p_box, d0, yo) e)),
    'res', (select coalesce(json_agg(json_build_object('f', w.fecha, 't', w.sesion->>'titulo', 'b', w.sesion->'bloques'->r.bloque->>'nombre',
              'k', coalesce(w.sesion->'bloques'->r.bloque->>'tipo', ''), 'v', r.valor)), '[]'::json)
              from public.resultados r join public.wods w on w.box_id = r.box_id and w.id = r.wod_id
             where r.box_id = p_box and r.user_id = yo and w.fecha between d0 and d1),
    'box', json_build_object(
      'plazas', (select count(*) from public.asist_efectiva(p_box, d0) e where e.fecha <= d1),
      'wods', (select count(*) from public.wods w where w.box_id = p_box and w.fecha between d0 and d1 and coalesce(w.visible_desde, '-infinity'::timestamptz) <= now()),
      'res', (select count(*) from public.resultados r join public.wods w on w.box_id = r.box_id and w.id = r.wod_id where r.box_id = p_box and w.fecha between d0 and d1),
      'mensaje', (select m.mensaje from public.resumen_box m where m.box_id = p_box and m.anio = p_anio),
      'coaches', (select coalesce(json_agg(m.nombre order by m.creado), '[]'::json) from public.miembros m where m.box_id = p_box and m.rol = 'coach')));
end $$;

-- ---------- 47. Cumpleaños: fecha de nacimiento en el perfil, felicitación al alumno y tarta para el coach ----------
-- La fecha la lee y la cambia solo cada uno (política perfil_mio). perfiles_box no la devuelve, así que los compañeros no la ven.
-- Los coaches solo saben quién cumple hoy en su box (cumples_box), con los años que cumple.
alter table public.perfiles add column if not exists nacimiento date;
alter table public.perfiles drop constraint if exists perfiles_nacimiento_check;
alter table public.perfiles add constraint perfiles_nacimiento_check check (nacimiento is null or nacimiento >= date '1900-01-01');

-- ¿Es su cumpleaños ese día? Quien nació un 29 de febrero lo celebra el 28 cuando el año no es bisiesto.
create or replace function public.cumple_hoy(p_nac date, p_hoy date) returns boolean
language sql immutable set search_path = public as $$
  select p_nac is not null and p_nac < p_hoy and (
    to_char(p_nac, 'MM-DD') = to_char(p_hoy, 'MM-DD')
    or (to_char(p_nac, 'MM-DD') = '02-29' and to_char(p_hoy, 'MM-DD') = '02-28'
        and extract(day from (make_date(extract(year from p_hoy)::int, 3, 1) - 1))::int = 28));
$$;

-- Coach (o administrador): quién del box cumple años hoy y cuántos cumple. No devuelve la fecha.
create or replace function public.cumples_box(p_box uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if not (public.es_coach(p_box) or public.es_admin()) then raise exception 'solo_coach'; end if;
  return (select coalesce(json_agg(json_build_object('user_id', m.user_id,
                 'edad', extract(year from hoy)::int - extract(year from p.nacimiento)::int)), '[]'::json)
            from public.miembros m join public.perfiles p on p.user_id = m.user_id
           where m.box_id = p_box and m.rol in ('coach', 'alumno') and public.cumple_hoy(p.nacimiento, hoy));
end $$;

-- Cada día, desde las 9:00 (hora de Madrid): felicitación en la campanita y al móvil a quien cumple años.
-- Con box: «Wodia y [box] te desean…»; sin box: «Wodia te desea…». Una sola vez al día por persona.
create or replace function public.cumples_avisar(p_ahora timestamptz default now()) returns integer
language plpgsql security definer set search_path = public as $$
declare
  loc timestamp := p_ahora at time zone 'Europe/Madrid'; hoy date := loc::date;
  desde timestamptz := hoy::timestamp at time zone 'Europe/Madrid';
  purl text; ptok text; subs jsonb; v record; quien text; v_tit text; v_txt text; n integer := 0;
begin
  if loc::time < time '09:00' then return 0; end if;
  select decrypted_secret into purl from vault.decrypted_secrets where name = 'push_url' limit 1;
  select decrypted_secret into ptok from vault.decrypted_secrets where name = 'push_token' limit 1;
  for v in
    select p.user_id, trim(p.nombre) as nombre,
           (select array_agg(b.nombre order by b.nombre) from public.miembros m join public.boxes b on b.id = m.box_id
             where m.user_id = p.user_id and m.rol in ('coach', 'alumno') and not b.pausado) as boxes
      from public.perfiles p
     where public.cumple_hoy(p.nacimiento, hoy)
       and not exists (select 1 from public.notificaciones nf where nf.user_id = p.user_id and nf.tipo = 'cumple' and nf.creado >= desde)
     limit 500
  loop
    quien := case
      when v.boxes is null or cardinality(v.boxes) = 0 then 'Wodia te desea'
      when cardinality(v.boxes) = 1 then 'Wodia y ' || v.boxes[1] || ' te desean'
      else 'Wodia, ' || array_to_string(v.boxes[1:cardinality(v.boxes) - 1], ', ') || ' y ' || v.boxes[cardinality(v.boxes)] || ' te desean' end;
    v_tit := '¡Feliz cumpleaños' || case when coalesce(v.nombre, '') <> '' then ', ' || v.nombre else '' end || '!';
    v_txt := quien || ' un día genial. ¡Que lo disfrutes!';
    insert into public.notificaciones (user_id, tipo, titulo, texto, fecha) values (v.user_id, 'cumple', v_tit, v_txt, hoy);
    select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into subs
      from public.push_subs s where s.user_id = v.user_id;
    if purl is not null and ptok is not null and subs is not null then
      begin
        perform net.http_post(url := purl,
          body := jsonb_build_object('subs', subs, 'title', v_tit, 'body', v_txt, 'url', './#cumple', 'tag', 'cumple-' || hoy::text),
          headers := jsonb_build_object('x-wodia', ptok, 'Content-Type', 'application/json'));
      exception when others then null;
      end;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.cumple_hoy(date, date)', 'public.cumples_avisar(timestamp with time zone)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated';
  end loop;
  execute 'revoke execute on function public.cumples_box(uuid) from public, anon';
  execute 'grant execute on function public.cumples_box(uuid) to authenticated';
end $$;

-- ---------- 48. Cómo me he sentido: el esfuerzo de cada clase (del 1 al 10) y la carga de cada alumno ----------
-- Quien vino a una clase la puntúa al acabar, hasta el final del día siguiente. Lo ven él y los coaches de su box.
-- Carga = esfuerzo × minutos de la clase. Se compara la de los últimos 7 días con la media por semana de las 4 semanas anteriores.
create table if not exists public.esfuerzos (
  box_id   uuid not null references public.boxes(id) on delete cascade,
  clase_id uuid not null references public.horario(id) on delete cascade,
  fecha    date not null,
  user_id  uuid not null references auth.users(id) on delete cascade,
  valor    smallint not null check (valor between 1 and 10),
  minutos  smallint not null check (minutos between 1 and 600),
  creado   timestamptz not null default now(),
  primary key (clase_id, fecha, user_id)
);
create index if not exists esfuerzos_box_user on public.esfuerzos (box_id, user_id, fecha);
alter table public.esfuerzos enable row level security;
revoke all on public.esfuerzos from anon, authenticated;
-- Avisos ya mandados al acabar cada clase (para no repetirlos)
create table if not exists public.esfuerzo_avisados (
  clase_id uuid not null references public.horario(id) on delete cascade,
  fecha    date not null,
  user_id  uuid not null references auth.users(id) on delete cascade,
  creado   timestamptz not null default now(),
  primary key (clase_id, fecha, user_id)
);
alter table public.esfuerzo_avisados enable row level security;
revoke all on public.esfuerzo_avisados from anon, authenticated;

-- Hasta cuándo se puede puntuar una clase: hasta el final del día siguiente (hora de Madrid)
create or replace function public.esfuerzo_plazo(p_fecha date) returns timestamptz
language sql stable set search_path = public as $$
  select (p_fecha + 2)::timestamp at time zone 'Europe/Madrid';
$$;

-- Alumno: las clases que puede puntuar ahora (vino, ya han terminado y aún está a tiempo)
create or replace function public.esfuerzo_pendientes() returns json
language plpgsql stable security definer set search_path = public as $$
declare hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if auth.uid() is null then return '[]'::json; end if;
  return (select coalesce(json_agg(json_build_object('box_id', x.box_id, 'box', b.nombre, 'clase_id', x.clase_id, 'fecha', x.fecha,
            'inicio', to_char(h.inicio, 'HH24:MI'), 'fin', to_char(h.fin, 'HH24:MI'),
            'nombre', coalesce(nullif(h.nombre, ''), public.tipo_nombre(x.box_id, public.clase_disc(h.id, x.fecha))))
            order by x.fecha, h.inicio), '[]'::json)
    from (select m.box_id, e.clase_id, e.fecha from public.miembros m
            cross join lateral public.asist_efectiva(m.box_id, hoy - 1, auth.uid()) e
           where m.user_id = auth.uid() and m.rol = 'alumno') x
    join public.horario h on h.id = x.clase_id
    join public.boxes b on b.id = x.box_id
   where not b.pausado and x.fecha <= hoy
     and public.clase_inicio(x.fecha, h.fin) <= now() and now() < public.esfuerzo_plazo(x.fecha)
     and not exists (select 1 from public.esfuerzos f where f.clase_id = x.clase_id and f.fecha = x.fecha and f.user_id = auth.uid()));
end $$;

-- Alumno: puntuar (o cambiar) el esfuerzo de una clase a la que vino
create or replace function public.esfuerzo_poner(p_clase uuid, p_fecha date, p_valor integer) returns void
language plpgsql security definer set search_path = public as $$
declare h public.horario;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if p_valor is null or p_valor < 1 or p_valor > 10 then raise exception 'esfuerzo_no_valido'; end if;
  select * into h from public.horario where id = p_clase;
  if not found then raise exception 'clase_no_existe'; end if;
  if now() < public.clase_inicio(p_fecha, h.fin) then raise exception 'clase_no_terminada'; end if;
  if now() >= public.esfuerzo_plazo(p_fecha) then raise exception 'fuera_de_plazo'; end if;
  if not exists (select 1 from public.asist_efectiva(h.box_id, p_fecha, auth.uid()) e where e.clase_id = p_clase and e.fecha = p_fecha) then raise exception 'no_viniste'; end if;
  insert into public.esfuerzos (box_id, clase_id, fecha, user_id, valor, minutos)
  values (h.box_id, p_clase, p_fecha, auth.uid(), p_valor, greatest(1, least(600, round(extract(epoch from (h.fin - h.inicio)) / 60)))::smallint)
  on conflict (clase_id, fecha, user_id) do update set valor = excluded.valor, creado = now();
end $$;

-- Coach: el esfuerzo de las clases de un día (media, cuántos y la nota de cada uno)
create or replace function public.esfuerzo_dia(p_box uuid, p_fecha date) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return (select coalesce(json_agg(json_build_object('clase_id', c.clase_id, 'media', c.media, 'n', c.n, 'lista', c.lista)), '[]'::json)
    from (select f.clase_id, round(avg(f.valor), 1) as media, count(*) as n,
                 json_agg(json_build_object('user_id', f.user_id, 'valor', f.valor) order by f.valor desc) as lista
            from public.esfuerzos f where f.box_id = p_box and f.fecha = p_fecha group by f.clase_id) c);
end $$;

-- Coach: la carga de un alumno por semanas (las 12 últimas, de lunes a domingo) y sus últimas clases puntuadas
create or replace function public.carga_alumno(p_box uuid, p_user uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare hoy date := (now() at time zone 'Europe/Madrid')::date; lun date;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  lun := hoy - (extract(isodow from hoy)::int - 1);
  return json_build_object(
    'semanas', (select json_agg(json_build_object('lunes', w.l, 'carga', coalesce(s.carga, 0), 'n', coalesce(s.n, 0), 'media', s.media) order by w.l)
       from (select (lun - 7 * g)::date as l from generate_series(0, 11) g) w
       left join (select (f.fecha - (extract(isodow from f.fecha)::int - 1))::date as l, sum(f.valor * f.minutos)::int as carga, count(*)::int as n, round(avg(f.valor), 1) as media
                    from public.esfuerzos f where f.box_id = p_box and f.user_id = p_user and f.fecha >= lun - 77 group by 1) s on s.l = w.l),
    'aguda', (select coalesce(sum(f.valor * f.minutos), 0)::int from public.esfuerzos f
               where f.box_id = p_box and f.user_id = p_user and f.fecha > hoy - 7),
    'cronica', (select round(coalesce(sum(f.valor * f.minutos), 0) / 4.0)::int from public.esfuerzos f
                 where f.box_id = p_box and f.user_id = p_user and f.fecha <= hoy - 7 and f.fecha > hoy - 35),
    'sem', (select count(distinct (hoy - f.fecha - 7) / 7) from public.esfuerzos f
             where f.box_id = p_box and f.user_id = p_user and f.fecha <= hoy - 7 and f.fecha > hoy - 35),
    'ultimas', (select coalesce(json_agg(x), '[]'::json) from (
        select f.fecha, f.valor, f.minutos, to_char(h.inicio, 'HH24:MI') as inicio,
               coalesce(nullif(h.nombre, ''), public.tipo_nombre(p_box, public.clase_disc(h.id, f.fecha))) as nombre
          from public.esfuerzos f join public.horario h on h.id = f.clase_id
         where f.box_id = p_box and f.user_id = p_user order by f.fecha desc, h.inicio desc limit 10) x));
end $$;

-- Coach: alumnos cuya carga de los últimos 7 días supera en más de un 50 % su media de las 4 semanas anteriores
-- (solo si han puntuado en al menos 2 de esas 4 semanas, para que la comparación tenga sentido)
create or replace function public.carga_alta(p_box uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return (select coalesce(json_agg(json_build_object('user_id', c.user_id, 'aguda', c.aguda, 'cronica', c.cronica) order by c.aguda::numeric / c.cronica desc), '[]'::json)
    from (select f.user_id,
                 coalesce(sum(f.valor * f.minutos) filter (where f.fecha > hoy - 7), 0)::int as aguda,
                 round(coalesce(sum(f.valor * f.minutos) filter (where f.fecha <= hoy - 7), 0) / 4.0)::int as cronica,
                 count(distinct (hoy - f.fecha - 7) / 7) filter (where f.fecha <= hoy - 7) as sem
            from public.esfuerzos f join public.miembros m on m.box_id = f.box_id and m.user_id = f.user_id and m.rol = 'alumno'
           where f.box_id = p_box and f.fecha > hoy - 35
           group by f.user_id) c
   where c.sem >= 2 and c.cronica > 0 and c.aguda > 1.5 * c.cronica);
end $$;

-- Cada 5 minutos: a quien acaba de terminar una clase (en la última hora) le llega «¿Qué tal la clase?»
-- en la campanita y al móvil. Una sola vez por clase; no a quien el coach marcó «no vino» ni a quien ya la puntuó.
create or replace function public.esfuerzo_avisar() returns integer
language plpgsql security definer set search_path = public as $$
declare
  hoy date := (now() at time zone 'Europe/Madrid')::date;
  purl text; ptok text; subs jsonb; v record; v_txt text; n integer := 0;
begin
  select decrypted_secret into purl from vault.decrypted_secrets where name = 'push_url' limit 1;
  select decrypted_secret into ptok from vault.decrypted_secrets where name = 'push_token' limit 1;
  for v in
    select x.user_id, x.clase_id, x.fecha, to_char(h.inicio, 'HH24:MI') as hora,
           coalesce(nullif(h.nombre, ''), public.tipo_nombre(h.box_id, public.clase_disc(h.id, x.fecha))) as clase
      from (select r.user_id, r.clase_id, r.fecha from public.reservas r where r.estado = 'plaza' and r.fecha between hoy - 1 and hoy
            union
            select a.user_id, a.clase_id, a.fecha from public.asistencia a where a.vino and a.fecha between hoy - 1 and hoy) x
      join public.horario h on h.id = x.clase_id
      join public.boxes b on b.id = h.box_id
      join public.miembros m on m.box_id = h.box_id and m.user_id = x.user_id and m.rol = 'alumno'
     where not b.pausado
       and public.clase_inicio(x.fecha, h.fin) <= now() and public.clase_inicio(x.fecha, h.fin) > now() - interval '60 minutes'
       and not exists (select 1 from public.asistencia a where a.clase_id = x.clase_id and a.fecha = x.fecha and a.user_id = x.user_id and not a.vino)
       and not exists (select 1 from public.esfuerzos f where f.clase_id = x.clase_id and f.fecha = x.fecha and f.user_id = x.user_id)
       and not exists (select 1 from public.esfuerzo_avisados z where z.clase_id = x.clase_id and z.fecha = x.fecha and z.user_id = x.user_id)
     limit 500
  loop
    insert into public.esfuerzo_avisados (clase_id, fecha, user_id) values (v.clase_id, v.fecha, v.user_id) on conflict do nothing;
    v_txt := 'Puntúa del 1 al 10 tu esfuerzo en ' || v.clase || ' de las ' || v.hora || '. Tu coach lo verá.';
    insert into public.notificaciones (user_id, tipo, titulo, texto, fecha) values (v.user_id, 'esfuerzo', '¿Qué tal la clase?', v_txt, v.fecha);
    select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into subs
      from public.push_subs s where s.user_id = v.user_id;
    if purl is not null and ptok is not null and subs is not null then
      begin
        perform net.http_post(url := purl,
          body := jsonb_build_object('subs', subs, 'title', '¿Qué tal la clase?', 'body', v_txt, 'url', './#esfuerzo', 'tag', 'esf-' || v.clase_id::text || '-' || v.fecha::text),
          headers := jsonb_build_object('x-wodia', ptok, 'Content-Type', 'application/json'));
      exception when others then null;
      end;
    end if;
    n := n + 1;
  end loop;
  delete from public.esfuerzo_avisados where fecha < hoy - 7;
  return n;
end $$;

-- Si un alumno se va del box, se borra su esfuerzo de ese box (igual que su asistencia)
create or replace function public.esfuerzos_sale() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.esfuerzos where box_id = old.box_id and user_id = old.user_id;
  return null;
end $$;
drop trigger if exists miembros_esfuerzos_sale on public.miembros;
create trigger miembros_esfuerzos_sale after delete on public.miembros for each row execute function public.esfuerzos_sale();

do $$
declare f text;
begin
  foreach f in array array['public.esfuerzo_plazo(date)', 'public.esfuerzo_avisar()', 'public.esfuerzos_sale()'] loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['public.esfuerzo_pendientes()', 'public.esfuerzo_poner(uuid, date, integer)', 'public.esfuerzo_dia(uuid, date)',
                           'public.carga_alumno(uuid, uuid)', 'public.carga_alta(uuid)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 49. Logros e insignias: se guardan con los entrenos de cada uno, y sus clases del box para contarlas ----------
-- Los logros conseguidos y las habilidades que cada uno marca van en la tabla entrenos (col «logros»), como sus marcas.
-- Solo los ve la propia persona.
alter table public.entrenos drop constraint if exists entrenos_col_check;
alter table public.entrenos add constraint entrenos_col_check check (col in ('sesiones', 'ejercicios', 'marcas', 'favoritos', 'logros'));
-- Sus boxes: desde cuándo está y, si es alumno, las clases a las que ha venido (por día) desde que entró
create or replace function public.logros_box() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then return '[]'::json; end if;
  return (select coalesce(json_agg(json_build_object('box_id', m.box_id, 'box', b.nombre, 'rol', m.rol,
            'desde', (m.creado at time zone 'Europe/Madrid')::date,
            'clases', case when m.rol = 'alumno' then (
              select coalesce(json_agg(json_build_object('f', x.fecha, 'n', x.n) order by x.fecha), '[]'::json)
                from (select e.fecha, count(*)::int as n
                        from public.asist_efectiva(m.box_id, (m.creado at time zone 'Europe/Madrid')::date, auth.uid()) e
                       group by e.fecha) x) else '[]'::json end)), '[]'::json)
    from public.miembros m join public.boxes b on b.id = m.box_id
   where m.user_id = auth.uid() and m.rol in ('alumno', 'coach'));
end $$;
revoke execute on function public.logros_box() from public, anon;
grant execute on function public.logros_box() to authenticated;

-- ---------- 50. Seguir a otros (como Instagram): pedir seguir, ver sus logros y sus marcas, aviso cuando consiguen un logro y «¡Enhorabuena!» ----------
-- «de» sigue a «a» cuando «a» lo acepta. Quien sigue ve los logros y las marcas (si no las ha ocultado) y le llegan sus avisos.
-- El otro no ve los tuyos salvo que también te siga. En el perfil de cada uno salen sus seguidores, sus seguidos y su box.
create table if not exists public.seguimientos (
  de      uuid not null references auth.users(id) on delete cascade,
  a       uuid not null references auth.users(id) on delete cascade,
  estado  text not null default 'pendiente' check (estado in ('pendiente', 'aceptado')),
  creado  timestamptz not null default now(),
  primary key (de, a),
  check (de <> a)
);
create index if not exists seguimientos_a on public.seguimientos (a, estado);
alter table public.seguimientos enable row level security;
revoke all on public.seguimientos from anon, authenticated;
-- Logros de los que ya se avisó a los seguidores (cada logro y nivel, una sola vez)
create table if not exists public.logros_avisados (
  user_id uuid not null references auth.users(id) on delete cascade,
  logro   text not null,
  creado  timestamptz not null default now(),
  primary key (user_id, logro)
);
alter table public.logros_avisados enable row level security;
revoke all on public.logros_avisados from anon, authenticated;
-- «¡Enhorabuena!»: una por persona y logro
create table if not exists public.felicitaciones (
  de      uuid not null references auth.users(id) on delete cascade,
  a       uuid not null references auth.users(id) on delete cascade,
  logro   text not null,
  creado  timestamptz not null default now(),
  primary key (de, a, logro)
);
alter table public.felicitaciones enable row level security;
revoke all on public.felicitaciones from anon, authenticated;
-- Privacidad: si se le puede encontrar y si quien le sigue ve sus marcas. Avisos: los logros de quien sigue.
alter table public.ajustes add column if not exists buscable boolean not null default true;
alter table public.ajustes add column if not exists marcas_seguidores boolean not null default true;
alter table public.ajustes add column if not exists aviso_amigos boolean not null default true;
-- En la campana: quién y de qué logro (para abrirlo al tocar el aviso)
alter table public.notificaciones add column if not exists de_user uuid references auth.users(id) on delete cascade;
alter table public.notificaciones add column if not exists logro text check (logro is null or char_length(logro) <= 60);

create or replace function public.am_nombre(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select nullif(trim(p.nombre), '') from public.perfiles p where p.user_id = u),
                  (select m.nombre from public.miembros m where m.user_id = u and m.rol in ('alumno', 'coach') order by m.creado limit 1), 'Alguien');
$$;
create or replace function public.am_inicial(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select upper(left(trim(p.apellidos), 1)) from public.perfiles p where p.user_id = u), '');
$$;
create or replace function public.am_buscable(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select a.buscable from public.ajustes a where a.user_id = u), true);
$$;
create or replace function public.am_es_admin(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a join auth.users w on lower(w.email) = a.email where w.id = u);
$$;
-- yo sigo a otro (ya aceptado)
create or replace function public.sigo_a(yo uuid, otro uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.seguimientos s where s.de = yo and s.a = otro and s.estado = 'aceptado');
$$;
-- cómo está «yo» respecto a «otro»: siguiendo, pendiente (lo he pedido) o nada
create or replace function public.seg_estado(yo uuid, otro uuid) returns text
language sql stable security definer set search_path = public as $$
  select (select case s.estado when 'aceptado' then 'siguiendo' else 'pendiente' end from public.seguimientos s where s.de = yo and s.a = otro);
$$;
create or replace function public.am_mismo_box(u1 uuid, u2 uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros a join public.miembros b on b.box_id = a.box_id
                  where a.user_id = u1 and b.user_id = u2 and a.rol in ('alumno', 'coach') and b.rol in ('alumno', 'coach'));
$$;
create or replace function public.am_norm(t text) returns text
language sql immutable set search_path = public as $$
  select translate(lower(coalesce(t, '')), 'áàäâéèëêíìïîóòöôúùüûñç', 'aaaaeeeeiiiioooouuuunc');
$$;
-- Una persona para las listas: nombre, inicial, foto, si la sigo y si me sigue
create or replace function public.am_persona(yo uuid, u uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('user_id', u, 'nombre', public.am_nombre(u), 'inicial', public.am_inicial(u),
    'foto', (select p.foto from public.perfiles p where p.user_id = u),
    'estado', public.seg_estado(yo, u), 'te_sigue', public.sigo_a(u, yo));
$$;
-- La frase de cada logro: «su primer muscle-up en barra» (para quien le sigue) o «tu primer muscle-up en barra» (para él)
create or replace function public.logro_frase(p_id text, p_n integer, p_tu boolean) returns text
language plpgsql immutable set search_path = public as $$
declare n integer := greatest(1, least(3, coalesce(p_n, 1))); s text := case when p_tu then 'tu' else 'su' end; ss text := case when p_tu then 'tus' else 'sus' end;
begin
  return case p_id
    when 'n-entrenos' then ss || ' ' || (array[100, 500, 1000])[n] || ' entrenos'
    when 'n-racha' then ss || ' ' || (array[4, 12, 52])[n] || ' semanas seguidas entrenando'
    when 'n-box' then case when n = 1 then s || ' primer año en el box' else ss || ' ' || (array[1, 3, 5])[n] || ' años en el box' end
    when 'n-records' then case when n = 1 then s || ' primer récord' else ss || ' ' || (array[1, 10, 50])[n] || ' récords' end
    when 'n-kilos' then 'entrar en el club de los ' || (array[100, 150, 200])[n] || ' kg'
    when 'h-dominada' then s || ' primera dominada'
    when 'h-chest-to-bar' then s || ' primer chest to bar'
    when 'h-toes-to-bar' then s || ' primer toes to bar'
    when 'h-bar-muscle-up' then s || ' primer muscle-up en barra'
    when 'h-ring-muscle-up' then s || ' primer muscle-up en anillas'
    when 'h-handstand-hold' then s || ' primer pino'
    when 'h-handstand-walk' then ss || ' primeros pasos en pino'
    when 'h-handstand-push-up' then s || ' primera flexión en pino'
    when 'h-pistol-squat' then s || ' primer pistol'
    when 'h-rope-climb' then s || ' primera subida a la cuerda'
    when 'h-comba' then ss || ' primeros dobles de comba'
    when 'h-l-sit' then s || ' primer L-sit'
  end;
end $$;
-- Un aviso en la campana y al móvil
create or replace function public.am_avisar(p_user uuid, p_tipo text, p_tit text, p_txt text, p_de uuid, p_logro text, p_url text) returns void
language plpgsql security definer set search_path = public as $$
declare purl text; ptok text; subs jsonb;
begin
  insert into public.notificaciones (user_id, tipo, titulo, texto, de_user, logro) values (p_user, p_tipo, p_tit, p_txt, p_de, p_logro);
  select decrypted_secret into purl from vault.decrypted_secrets where name = 'push_url' limit 1;
  select decrypted_secret into ptok from vault.decrypted_secrets where name = 'push_token' limit 1;
  select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into subs from public.push_subs s where s.user_id = p_user;
  if purl is not null and ptok is not null and subs is not null then
    begin
      perform net.http_post(url := purl,
        body := jsonb_build_object('subs', subs, 'title', p_tit, 'body', p_txt, 'url', p_url, 'tag', p_tipo || '-' || coalesce(p_de::text, '') || '-' || coalesce(p_logro, '')),
        headers := jsonb_build_object('x-wodia', ptok, 'Content-Type', 'application/json'));
    exception when others then null;
    end;
  end if;
end $$;
-- Lo mío: a quién sigo, quién me sigue, quién quiere seguirme y a quién he pedido seguir
create or replace function public.amigos_lista() returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  return json_build_object(
    'siguiendo', (select coalesce(json_agg(public.am_persona(yo, s.a) order by public.am_norm(public.am_nombre(s.a))), '[]'::json) from (select a from public.seguimientos where de = yo and estado = 'aceptado' limit 1000) s),
    'seguidores', (select coalesce(json_agg(public.am_persona(yo, s.de) order by public.am_norm(public.am_nombre(s.de))), '[]'::json) from (select de from public.seguimientos where a = yo and estado = 'aceptado' limit 1000) s),
    'solicitudes', (select coalesce(json_agg(public.am_persona(yo, s.de) order by s.creado desc), '[]'::json) from public.seguimientos s where s.a = yo and s.estado = 'pendiente'),
    'enviadas', (select coalesce(json_agg(public.am_persona(yo, s.a) order by s.creado desc), '[]'::json) from public.seguimientos s where s.de = yo and s.estado = 'pendiente'));
end $$;
-- Buscar por nombre (al menos 3 letras): solo quien tiene nombre en su perfil y no lo ha quitado en Privacidad
create or replace function public.amigos_buscar(p_q text) returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid(); q text := trim(public.am_norm(p_q));
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  q := replace(replace(replace(q, '\', ''), '%', ''), '_', '');
  if char_length(q) < 3 then return '[]'::json; end if;
  return (select coalesce(json_agg((public.am_persona(yo, r.user_id)::jsonb || jsonb_build_object('box', r.box))::json order by r.box desc, r.k), '[]'::json) from (
    select p.user_id, public.am_norm(p.nombre) as k, public.am_mismo_box(yo, p.user_id) as box
      from public.perfiles p
     where p.user_id <> yo and trim(p.nombre) <> ''
       and public.am_norm(trim(p.nombre) || ' ' || trim(p.apellidos)) like '%' || q || '%'
       and (public.am_buscable(p.user_id) or public.seg_estado(yo, p.user_id) is not null or public.sigo_a(p.user_id, yo))
       and not public.am_es_admin(p.user_id)
     limit 20) r);
end $$;
-- Los compañeros de sus boxes
create or replace function public.amigos_box() returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  return (select coalesce(json_agg(public.am_persona(yo, r.user_id) order by public.am_norm(public.am_nombre(r.user_id))), '[]'::json) from (
    select distinct b.user_id
      from public.miembros a join public.miembros b on b.box_id = a.box_id
     where a.user_id = yo and a.rol in ('alumno', 'coach') and b.rol in ('alumno', 'coach') and b.user_id <> yo
       and (public.am_buscable(b.user_id) or public.seg_estado(yo, b.user_id) is not null or public.sigo_a(b.user_id, yo))
       and not public.am_es_admin(b.user_id)
     limit 500) r);
end $$;
create or replace function public.seguir_pedir(p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); est text;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if p_user is null or p_user = yo or not exists (select 1 from auth.users w where w.id = p_user) then raise exception 'persona_no_valida'; end if;
  est := public.seg_estado(yo, p_user);
  if est is not null then return est; end if;
  if (not public.am_buscable(p_user) and not public.sigo_a(p_user, yo)) or public.am_es_admin(p_user) then raise exception 'persona_no_valida'; end if;
  if (select count(*) from public.seguimientos s where s.de = yo and s.estado = 'pendiente') >= 50 then raise exception 'demasiadas_solicitudes'; end if;
  insert into public.seguimientos (de, a) values (yo, p_user) on conflict do nothing;
  perform public.am_avisar(p_user, 'seguir', 'Quiere seguirte', public.am_nombre(yo) || ' quiere seguirte en Wodia. Si aceptas, verá tus logros y tus marcas.', yo, null, './#amigos');
  return 'pendiente';
end $$;
-- Aceptar que alguien me siga
create or replace function public.seguir_aceptar(p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  update public.seguimientos set estado = 'aceptado' where de = p_user and a = yo and estado = 'pendiente';
  if not found then
    if public.sigo_a(p_user, yo) then return 'aceptado'; end if;
    raise exception 'solicitud_no_existe';
  end if;
  delete from public.notificaciones where user_id = yo and de_user = p_user and tipo = 'seguir';
  perform public.am_avisar(p_user, 'seguir_ok', 'Ya le sigues', public.am_nombre(yo) || ' ha aceptado que le sigas. Ya ves sus logros.', yo, null, './#amigos');
  return 'aceptado';
end $$;
-- Rechazar una solicitud o quitar a alguien de mis seguidores
create or replace function public.seguidor_quitar(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  delete from public.seguimientos where de = p_user and a = yo;
  delete from public.notificaciones where user_id = yo and de_user = p_user and tipo = 'seguir';
end $$;
-- Dejar de seguir (o cancelar mi solicitud)
create or replace function public.seguir_dejar(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  delete from public.seguimientos where de = yo and a = p_user;
  delete from public.notificaciones where user_id = p_user and de_user = yo and tipo = 'seguir';
end $$;
-- El perfil de alguien: su nombre, su box (nombre, logo y colores), cuántos le siguen y a cuántos sigue.
-- Sus logros y sus marcas, solo si le sigo (o es el mío); las marcas, si no las ha ocultado.
create or replace function public.perfil_ver(p_user uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid(); veo boolean; bx record;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if p_user is null or not exists (select 1 from auth.users w where w.id = p_user) or (public.am_es_admin(p_user) and p_user <> yo) then raise exception 'persona_no_valida'; end if;
  if p_user <> yo and not (public.am_buscable(p_user) or public.seg_estado(yo, p_user) is not null or public.sigo_a(p_user, yo) or public.am_mismo_box(yo, p_user)) then raise exception 'persona_no_valida'; end if;
  veo := p_user = yo or public.sigo_a(yo, p_user);
  select b.nombre, b.logo, b.color1, b.color2 into bx
    from public.miembros m join public.boxes b on b.id = m.box_id
   where m.user_id = p_user and m.rol in ('alumno', 'coach') order by m.creado limit 1;
  return (public.am_persona(yo, p_user)::jsonb || jsonb_build_object(
    'yo', p_user = yo, 'veo', veo,
    'box', case when bx.nombre is null then null else jsonb_build_object('nombre', bx.nombre, 'logo', bx.logo, 'color1', bx.color1, 'color2', bx.color2) end,
    'seguidores', (select count(*) from public.seguimientos s where s.a = p_user and s.estado = 'aceptado'),
    'seguidos', (select count(*) from public.seguimientos s where s.de = p_user and s.estado = 'aceptado'),
    'n_logros', (select count(*) from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id <> 'ini'),
    'logros', case when veo then (select coalesce(jsonb_object_agg(e.id, e.data), '{}'::jsonb) from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id <> 'ini') end,
    'marcas', case when veo and (p_user = yo or coalesce((select a.marcas_seguidores from public.ajustes a where a.user_id = p_user), true))
              then (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'data', e.data)), '[]'::jsonb) from public.entrenos e where e.user_id = p_user and e.col = 'marcas') end,
    'marcas_ocultas', veo and p_user <> yo and not coalesce((select a.marcas_seguidores from public.ajustes a where a.user_id = p_user), true),
    'felicitados', (select coalesce(jsonb_agg(f.logro), '[]'::jsonb) from public.felicitaciones f where f.de = yo and f.a = p_user)))::json;
end $$;
create or replace function public.amigo_felicitar(p_user uuid, p_logro text) returns boolean
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); d jsonb; frase text;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if not public.sigo_a(yo, p_user) then raise exception 'no_le_sigues'; end if;
  select e.data into d from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id = p_logro;
  frase := public.logro_frase(p_logro, case when (d->>'n') ~ '^[0-9]+$' then (d->>'n')::int end, true);
  if d is null or frase is null then raise exception 'logro_no_valido'; end if;
  insert into public.felicitaciones (de, a, logro) values (yo, p_user, p_logro) on conflict do nothing;
  if not found then return false; end if;
  perform public.am_avisar(p_user, 'felicitacion', '¡Enhorabuena!', public.am_nombre(yo) || ' te felicita por ' || frase || '.', yo, p_logro, './#logros');
  return true;
end $$;
-- Cuando alguien consigue un logro nuevo (la app lo marca con «av»), se avisa a quien le sigue. Los de antes no avisan.
create or replace function public.logros_amigos_avisar() returns trigger
language plpgsql security definer set search_path = public as $$
declare n integer := 0; viejo integer := 0; clave text; frase text; nom text; r record;
begin
  if new.col <> 'logros' or coalesce(new.data->>'av', '') <> '1' then return null; end if;
  if new.id like 'n-%' then
    n := case when (new.data->>'n') ~ '^[0-9]+$' then (new.data->>'n')::int else 0 end;
    if tg_op = 'UPDATE' then viejo := case when (old.data->>'n') ~ '^[0-9]+$' then (old.data->>'n')::int else 0 end; end if;
    if n <= viejo or n < 1 or n > 3 then return null; end if;
    clave := new.id || ':' || n;
  elsif new.id like 'h-%' then
    clave := new.id;
  else return null; end if;
  frase := public.logro_frase(new.id, n, false);
  if frase is null then return null; end if;
  insert into public.logros_avisados (user_id, logro) values (new.user_id, clave) on conflict do nothing;
  if not found then return null; end if;
  nom := public.am_nombre(new.user_id);
  for r in select s.de as u from public.seguimientos s where s.a = new.user_id and s.estado = 'aceptado' limit 1000 loop
    if coalesce((select a.aviso_amigos from public.ajustes a where a.user_id = r.u), true) then
      perform public.am_avisar(r.u, 'logro_amigo', nom || ' ha conseguido un logro', upper(left(frase, 1)) || substr(frase, 2) || '. Toca para felicitarle.', new.user_id, new.id, './#amigos');
    end if;
  end loop;
  return null;
end $$;
drop trigger if exists entrenos_logros_amigos on public.entrenos;
create trigger entrenos_logros_amigos after insert or update on public.entrenos for each row when (new.col = 'logros') execute function public.logros_amigos_avisar();

do $$
declare f text;
begin
  foreach f in array array['public.am_nombre(uuid)', 'public.am_inicial(uuid)', 'public.am_buscable(uuid)', 'public.am_es_admin(uuid)', 'public.sigo_a(uuid, uuid)',
                           'public.seg_estado(uuid, uuid)', 'public.am_mismo_box(uuid, uuid)', 'public.am_norm(text)', 'public.am_persona(uuid, uuid)',
                           'public.logro_frase(text, integer, boolean)', 'public.am_avisar(uuid, text, text, text, uuid, text, text)', 'public.logros_amigos_avisar()'] loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['public.amigos_lista()', 'public.amigos_buscar(text)', 'public.amigos_box()', 'public.seguir_pedir(uuid)', 'public.seguir_aceptar(uuid)',
                           'public.seguidor_quitar(uuid)', 'public.seguir_dejar(uuid)', 'public.perfil_ver(uuid)', 'public.amigo_felicitar(uuid, text)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 51. La cuenta del box y los coachs: los logros son para los alumnos ----------
-- La cuenta del box (la marca un coach en «Mis datos») no tiene diario, ni marcas, ni logros, y nadie la puede seguir.
-- Los coachs tienen su perfil para que les sigan (con sus marcas), pero no consiguen logros.
alter table public.perfiles add column if not exists cuenta_box boolean not null default false;

create or replace function public.am_es_coach(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros m where m.user_id = u and m.rol = 'coach');
$$;
-- Cuentas que no salen en «Amigos»: las de administrador y las de un box
create or replace function public.am_oculto(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.am_es_admin(u) or (coalesce((select p.cuenta_box from public.perfiles p where p.user_id = u), false) and public.am_es_coach(u));
$$;
create or replace function public.amigos_lista() returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  return json_build_object(
    'siguiendo', (select coalesce(json_agg(public.am_persona(yo, s.a) order by public.am_norm(public.am_nombre(s.a))), '[]'::json) from (select a from public.seguimientos where de = yo and estado = 'aceptado' and not public.am_oculto(a) limit 1000) s),
    'seguidores', (select coalesce(json_agg(public.am_persona(yo, s.de) order by public.am_norm(public.am_nombre(s.de))), '[]'::json) from (select de from public.seguimientos where a = yo and estado = 'aceptado' and not public.am_oculto(de) limit 1000) s),
    'solicitudes', (select coalesce(json_agg(public.am_persona(yo, s.de) order by s.creado desc), '[]'::json) from public.seguimientos s where s.a = yo and s.estado = 'pendiente' and not public.am_oculto(s.de)),
    'enviadas', (select coalesce(json_agg(public.am_persona(yo, s.a) order by s.creado desc), '[]'::json) from public.seguimientos s where s.de = yo and s.estado = 'pendiente' and not public.am_oculto(s.a)));
end $$;
create or replace function public.amigos_buscar(p_q text) returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid(); q text := trim(public.am_norm(p_q));
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  q := replace(replace(replace(q, '\', ''), '%', ''), '_', '');
  if char_length(q) < 3 then return '[]'::json; end if;
  return (select coalesce(json_agg((public.am_persona(yo, r.user_id)::jsonb || jsonb_build_object('box', r.box))::json order by r.box desc, r.k), '[]'::json) from (
    select p.user_id, public.am_norm(p.nombre) as k, public.am_mismo_box(yo, p.user_id) as box
      from public.perfiles p
     where p.user_id <> yo and trim(p.nombre) <> ''
       and public.am_norm(trim(p.nombre) || ' ' || trim(p.apellidos)) like '%' || q || '%'
       and (public.am_buscable(p.user_id) or public.seg_estado(yo, p.user_id) is not null or public.sigo_a(p.user_id, yo))
       and not public.am_oculto(p.user_id)
     limit 20) r);
end $$;
create or replace function public.amigos_box() returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  return (select coalesce(json_agg(public.am_persona(yo, r.user_id) order by public.am_norm(public.am_nombre(r.user_id))), '[]'::json) from (
    select distinct b.user_id
      from public.miembros a join public.miembros b on b.box_id = a.box_id
     where a.user_id = yo and a.rol in ('alumno', 'coach') and b.rol in ('alumno', 'coach') and b.user_id <> yo
       and (public.am_buscable(b.user_id) or public.seg_estado(yo, b.user_id) is not null or public.sigo_a(b.user_id, yo))
       and not public.am_oculto(b.user_id)
     limit 500) r);
end $$;
create or replace function public.seguir_pedir(p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); est text;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if p_user is null or p_user = yo or not exists (select 1 from auth.users w where w.id = p_user) then raise exception 'persona_no_valida'; end if;
  est := public.seg_estado(yo, p_user);
  if est is not null then return est; end if;
  if (not public.am_buscable(p_user) and not public.sigo_a(p_user, yo)) or public.am_oculto(p_user) then raise exception 'persona_no_valida'; end if;
  if (select count(*) from public.seguimientos s where s.de = yo and s.estado = 'pendiente') >= 50 then raise exception 'demasiadas_solicitudes'; end if;
  insert into public.seguimientos (de, a) values (yo, p_user) on conflict do nothing;
  perform public.am_avisar(p_user, 'seguir', 'Quiere seguirte', public.am_nombre(yo) || ' quiere seguirte en Wodia. Si aceptas, verá ' || case when public.am_es_coach(p_user) then 'tus marcas.' else 'tus logros y tus marcas.' end, yo, null, './#amigos');
  return 'pendiente';
end $$;
create or replace function public.seguir_aceptar(p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  update public.seguimientos set estado = 'aceptado' where de = p_user and a = yo and estado = 'pendiente';
  if not found then
    if public.sigo_a(p_user, yo) then return 'aceptado'; end if;
    raise exception 'solicitud_no_existe';
  end if;
  delete from public.notificaciones where user_id = yo and de_user = p_user and tipo = 'seguir';
  perform public.am_avisar(p_user, 'seguir_ok', 'Ya le sigues', public.am_nombre(yo) || ' ha aceptado que le sigas. Ya ves ' || case when public.am_es_coach(yo) then 'sus marcas.' else 'sus logros.' end, yo, null, './#amigos');
  return 'aceptado';
end $$;
create or replace function public.perfil_ver(p_user uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid(); veo boolean; bx record; co boolean;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if p_user is null or not exists (select 1 from auth.users w where w.id = p_user) or (public.am_oculto(p_user) and p_user <> yo) then raise exception 'persona_no_valida'; end if;
  if p_user <> yo and not (public.am_buscable(p_user) or public.seg_estado(yo, p_user) is not null or public.sigo_a(p_user, yo) or public.am_mismo_box(yo, p_user)) then raise exception 'persona_no_valida'; end if;
  veo := p_user = yo or public.sigo_a(yo, p_user);
  co := public.am_es_coach(p_user);
  select b.nombre, b.logo, b.color1, b.color2 into bx
    from public.miembros m join public.boxes b on b.id = m.box_id
   where m.user_id = p_user and m.rol in ('alumno', 'coach') order by m.creado limit 1;
  return (public.am_persona(yo, p_user)::jsonb || jsonb_build_object(
    'yo', p_user = yo, 'veo', veo, 'coach', co,
    'box', case when bx.nombre is null then null else jsonb_build_object('nombre', bx.nombre, 'logo', bx.logo, 'color1', bx.color1, 'color2', bx.color2) end,
    'seguidores', (select count(*) from public.seguimientos s where s.a = p_user and s.estado = 'aceptado'),
    'seguidos', (select count(*) from public.seguimientos s where s.de = p_user and s.estado = 'aceptado'),
    'n_logros', case when co then 0 else (select count(*) from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id <> 'ini') end,
    'logros', case when veo and not co then (select coalesce(jsonb_object_agg(e.id, e.data), '{}'::jsonb) from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id <> 'ini') end,
    'marcas', case when veo and (p_user = yo or coalesce((select a.marcas_seguidores from public.ajustes a where a.user_id = p_user), true))
              then (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'data', e.data)), '[]'::jsonb) from public.entrenos e where e.user_id = p_user and e.col = 'marcas') end,
    'marcas_ocultas', veo and p_user <> yo and not coalesce((select a.marcas_seguidores from public.ajustes a where a.user_id = p_user), true),
    'felicitados', (select coalesce(jsonb_agg(f.logro), '[]'::jsonb) from public.felicitaciones f where f.de = yo and f.a = p_user)))::json;
end $$;
create or replace function public.amigo_felicitar(p_user uuid, p_logro text) returns boolean
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); d jsonb; frase text;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if not public.sigo_a(yo, p_user) then raise exception 'no_le_sigues'; end if;
  if public.am_es_coach(p_user) then raise exception 'logro_no_valido'; end if;
  select e.data into d from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id = p_logro;
  frase := public.logro_frase(p_logro, case when (d->>'n') ~ '^[0-9]+$' then (d->>'n')::int end, true);
  if d is null or frase is null then raise exception 'logro_no_valido'; end if;
  insert into public.felicitaciones (de, a, logro) values (yo, p_user, p_logro) on conflict do nothing;
  if not found then return false; end if;
  perform public.am_avisar(p_user, 'felicitacion', '¡Enhorabuena!', public.am_nombre(yo) || ' te felicita por ' || frase || '.', yo, p_logro, './#logros');
  return true;
end $$;
create or replace function public.logros_amigos_avisar() returns trigger
language plpgsql security definer set search_path = public as $$
declare n integer := 0; viejo integer := 0; clave text; frase text; nom text; r record;
begin
  if new.col <> 'logros' or coalesce(new.data->>'av', '') <> '1' then return null; end if;
  if public.am_es_coach(new.user_id) then return null; end if;  -- los logros son para los alumnos
  if new.id like 'n-%' then
    n := case when (new.data->>'n') ~ '^[0-9]+$' then (new.data->>'n')::int else 0 end;
    if tg_op = 'UPDATE' then viejo := case when (old.data->>'n') ~ '^[0-9]+$' then (old.data->>'n')::int else 0 end; end if;
    if n <= viejo or n < 1 or n > 3 then return null; end if;
    clave := new.id || ':' || n;
  elsif new.id like 'h-%' then
    clave := new.id;
  else return null; end if;
  frase := public.logro_frase(new.id, n, false);
  if frase is null then return null; end if;
  insert into public.logros_avisados (user_id, logro) values (new.user_id, clave) on conflict do nothing;
  if not found then return null; end if;
  nom := public.am_nombre(new.user_id);
  for r in select s.de as u from public.seguimientos s where s.a = new.user_id and s.estado = 'aceptado' limit 1000 loop
    if coalesce((select a.aviso_amigos from public.ajustes a where a.user_id = r.u), true) then
      perform public.am_avisar(r.u, 'logro_amigo', nom || ' ha conseguido un logro', upper(left(frase, 1)) || substr(frase, 2) || '. Toca para felicitarle.', new.user_id, new.id, './#amigos');
    end if;
  end loop;
  return null;
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.am_es_coach(uuid)', 'public.am_oculto(uuid)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['public.amigos_lista()', 'public.amigos_buscar(text)', 'public.amigos_box()', 'public.seguir_pedir(uuid)', 'public.seguir_aceptar(uuid)',
                           'public.perfil_ver(uuid)', 'public.amigo_felicitar(uuid, text)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
  execute 'revoke execute on function public.logros_amigos_avisar() from public, anon, authenticated';
end $$;

-- ---------- 52. El box añade a sus coachs con su correo. Al administrador le llega un aviso cada vez ----------
-- Cualquier coach del box puede añadir a otro. Si ya es alumno del box (o ha pedido entrar), pasa a coach al momento;
-- si no, será coach cuando entre en Wodia con ese correo. Quitar a un coach sigue siendo cosa del administrador.
create or replace function public.coach_invitar(p_box uuid, p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email, ''))); u uuid; r text; bx text; txt text; ad record;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(e) > 120 then raise exception 'correo_no_valido'; end if;
  select w.id into u from auth.users w where lower(w.email) = e limit 1;
  if u is not null then select m.rol into r from public.miembros m where m.box_id = p_box and m.user_id = u; end if;
  if r = 'coach' then raise exception 'ya_es_coach'; end if;
  if r is null and exists (select 1 from public.invitaciones i where i.box_id = p_box and i.email = e) then return 'ya_invitado'; end if;
  if r is null and (select count(*) from public.invitaciones i where i.box_id = p_box) >= 10 then raise exception 'demasiadas_invitaciones'; end if;
  if r is not null then
    update public.miembros set rol = 'coach' where box_id = p_box and user_id = u;
  else
    insert into public.invitaciones (box_id, email) values (p_box, e) on conflict do nothing;
  end if;
  select b.nombre into bx from public.boxes b where b.id = p_box;
  txt := public.am_nombre(auth.uid()) || case when r is not null then ' ha hecho coach a ' || public.am_nombre(u) || ' (' || e || '), que ya estaba en el box.'
         else ' ha añadido a ' || e || ' como coach. Lo será cuando entre en Wodia con ese correo.' end;
  for ad in select w.id from auth.users w join public.admins a on a.email = lower(w.email) loop
    perform public.am_avisar(ad.id, 'coach_nuevo', 'Nuevo coach en ' || coalesce(bx, 'un box'), left(txt, 300), auth.uid(), null, './');
  end loop;
  return case when r is not null then 'coach' else 'invitado' end;
end $$;
-- Los coachs que aún no han entrado (para verlos y cancelarlos)
create or replace function public.coach_invitaciones(p_box uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return (select coalesce(json_agg(json_build_object('email', i.email, 'creado', i.creado) order by i.creado), '[]'::json) from public.invitaciones i where i.box_id = p_box);
end $$;
create or replace function public.coach_invitacion_quitar(p_box uuid, p_email text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  delete from public.invitaciones where box_id = p_box and email = lower(trim(coalesce(p_email, '')));
end $$;
do $$
declare f text;
begin
  foreach f in array array['public.coach_invitar(uuid, text)', 'public.coach_invitaciones(uuid)', 'public.coach_invitacion_quitar(uuid, text)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------- 53. El nombre, el código, la información, los colores y el logo del box: los cambia la cuenta del box ----------
-- Si el box tiene marcada su cuenta del box, solo esa cuenta (y el administrador) los cambia. Mientras no la marque, sus coachs, como antes.
create or replace function public.box_tiene_cuenta(p_box uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros m join public.perfiles p on p.user_id = m.user_id where m.box_id = p_box and m.rol = 'coach' and p.cuenta_box);
$$;
-- ¿Puedo cambiar los datos del box? (la app lo pregunta para enseñar o no los botones)
create or replace function public.puede_datos_box(p_box uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_admin() or (public.es_coach(p_box) and (not public.box_tiene_cuenta(p_box)
    or coalesce((select p.cuenta_box from public.perfiles p where p.user_id = auth.uid()), false)));
$$;
create or replace function public.editar_box(p_box uuid, p_nombre text, p_codigo text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c text := public.wodia_codigo(p_codigo);
begin
  if not public.puede_datos_box(p_box) then
    if public.es_coach(p_box) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'nombre_box_corto'; end if;
  if c !~ '^[A-Z0-9]{5,20}$' then raise exception 'codigo_no_valido'; end if;
  if exists (select 1 from public.boxes where codigo = c and id <> p_box) then raise exception 'codigo_ocupado'; end if;
  update public.boxes set nombre = left(trim(p_nombre), 60), codigo = c where id = p_box returning * into b;
  return b;
end $$;
create or replace function public.box_info(p_box uuid, p_direccion text, p_telefono text, p_whatsapp text, p_instagram text, p_web text, p_normas text,
  p_tiktok text default null, p_facebook text default null, p_youtube text default null)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes;
begin
  if not public.puede_datos_box(p_box) then
    if public.es_coach(p_box) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  if char_length(coalesce(p_direccion, '')) > 200 or char_length(coalesce(p_telefono, '')) > 30 or char_length(coalesce(p_whatsapp, '')) > 30
     or char_length(coalesce(p_instagram, '')) > 100 or char_length(coalesce(p_web, '')) > 200 or char_length(coalesce(p_normas, '')) > 1500
     or char_length(coalesce(p_tiktok, '')) > 200 or char_length(coalesce(p_facebook, '')) > 200 or char_length(coalesce(p_youtube, '')) > 200 then raise exception 'info_larga'; end if;
  if coalesce(p_telefono, '') !~ '^[0-9 +()./-]*$' or coalesce(p_whatsapp, '') !~ '^[0-9 +()./-]*$' then raise exception 'telefono_no_valido'; end if;
  if concat_ws(' ', p_web, p_instagram, p_tiktok, p_facebook, p_youtube) ~* '(^|\s)(javascript|data|vbscript|file):' then raise exception 'web_no_valida'; end if;
  update public.boxes set direccion = nullif(btrim(p_direccion), ''), telefono = nullif(btrim(p_telefono), ''), whatsapp = nullif(btrim(p_whatsapp), ''),
         instagram = nullif(btrim(p_instagram), ''), web = nullif(btrim(p_web), ''), normas = nullif(btrim(p_normas), ''),
         tiktok = case when p_tiktok is null then tiktok else nullif(btrim(p_tiktok), '') end,
         facebook = case when p_facebook is null then facebook else nullif(btrim(p_facebook), '') end,
         youtube = case when p_youtube is null then youtube else nullif(btrim(p_youtube), '') end
  where id = p_box returning * into b;
  return b;
end $$;
create or replace function public.box_colores(p_box uuid, p_color1 text, p_color2 text, p_logo text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c1 text := lower(nullif(btrim(coalesce(p_color1, '')), '')); c2 text := lower(nullif(btrim(coalesce(p_color2, '')), ''));
  lg text := nullif(btrim(coalesce(p_logo, '')), '');
begin
  if not public.puede_datos_box(p_box) then
    if public.es_coach(p_box) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  if (c1 is not null and c1 !~ '^#[0-9a-f]{6}$') or (c2 is not null and c2 !~ '^#[0-9a-f]{6}$') then raise exception 'color_no_valido'; end if;
  if c2 is not null and c1 is null then raise exception 'color_no_valido'; end if;
  if lg is not null and (char_length(lg) >= 60000 or lg !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$') then raise exception 'logo_no_valido'; end if;
  update public.boxes set color1 = c1, color2 = c2, logo = lg where id = p_box returning * into b;
  if not found then raise exception 'box_no_existe'; end if;
  return b;
end $$;
revoke execute on function public.box_tiene_cuenta(uuid) from public, anon, authenticated;
revoke execute on function public.puede_datos_box(uuid) from public, anon;
grant execute on function public.puede_datos_box(uuid) to authenticated;

-- ---------- 54. La cuenta del box: una por box, y nunca un coach que añadió el propio box ----------
-- Los coachs que añade un box («+ Añadir coach») no pueden marcar su cuenta como la del box: solo los que da de alta el administrador.
-- Cada box tiene como mucho una cuenta del box. El administrador la puede elegir desde su panel.
alter table public.miembros add column if not exists alta_box boolean not null default false;      -- coach añadido por el propio box
alter table public.invitaciones add column if not exists por_box boolean not null default false;   -- invitación hecha por el box

create or replace function public.reclamar() returns integer
language plpgsql security definer set search_path = public as $$
declare e text := public.mi_email(); n integer := 0; r record;
begin
  if auth.uid() is null or e is null then return 0; end if;
  for r in select * from public.invitaciones where email = e loop
    insert into public.miembros (box_id, user_id, rol, nombre, alta_box)
    values (r.box_id, auth.uid(), 'coach', left(initcap(replace(split_part(e, '@', 1), '.', ' ')), 40), r.por_box)
    on conflict (box_id, user_id) do update set rol = 'coach',
      alta_box = case when public.miembros.rol = 'coach' then public.miembros.alta_box else excluded.alta_box end;
    n := n + 1;
  end loop;
  delete from public.invitaciones where email = e;
  return n;
end $$;
create or replace function public.admin_invitar_coach(p_box uuid, p_email text)
returns void language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email, '')));
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_no_valido'; end if;
  -- si ya es coach (añadido por el box), ahora cuenta como dado de alta por el administrador
  update public.miembros m set alta_box = false from auth.users w where w.id = m.user_id and lower(w.email) = e and m.box_id = p_box and m.rol = 'coach';
  if found then return; end if;
  insert into public.invitaciones (box_id, email) values (p_box, e) on conflict (box_id, email) do update set por_box = false;
end $$;
create or replace function public.coach_invitar(p_box uuid, p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email, ''))); u uuid; r text; bx text; txt text; ad record;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(e) > 120 then raise exception 'correo_no_valido'; end if;
  select w.id into u from auth.users w where lower(w.email) = e limit 1;
  if u is not null then select m.rol into r from public.miembros m where m.box_id = p_box and m.user_id = u; end if;
  if r = 'coach' then raise exception 'ya_es_coach'; end if;
  if r is null and exists (select 1 from public.invitaciones i where i.box_id = p_box and i.email = e) then return 'ya_invitado'; end if;
  if r is null and (select count(*) from public.invitaciones i where i.box_id = p_box) >= 10 then raise exception 'demasiadas_invitaciones'; end if;
  if r is not null then
    update public.miembros set rol = 'coach', alta_box = true where box_id = p_box and user_id = u;
  else
    insert into public.invitaciones (box_id, email, por_box) values (p_box, e, true) on conflict do nothing;
  end if;
  select b.nombre into bx from public.boxes b where b.id = p_box;
  txt := public.am_nombre(auth.uid()) || case when r is not null then ' ha hecho coach a ' || public.am_nombre(u) || ' (' || e || '), que ya estaba en el box.'
         else ' ha añadido a ' || e || ' como coach. Lo será cuando entre en Wodia con ese correo.' end;
  for ad in select w.id from auth.users w join public.admins a on a.email = lower(w.email) loop
    perform public.am_avisar(ad.id, 'coach_nuevo', 'Nuevo coach en ' || coalesce(bx, 'un box'), left(txt, 300), auth.uid(), null, './');
  end loop;
  return case when r is not null then 'coach' else 'invitado' end;
end $$;
create or replace function public.admin_boxes() returns json
language plpgsql stable security definer set search_path = public as $$
declare j json;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  select coalesce(json_agg(x order by x.nombre), '[]'::json) into j from (
    select b.id, b.nombre, b.codigo, b.creado, b.pausado, b.pausado_en,
      (select coalesce(json_agg(json_build_object('user_id', m.user_id, 'nombre', coalesce(nullif(trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), ''), m.nombre), 'email', lower(u.email), 'cuenta_box', coalesce(p.cuenta_box, false), 'alta_box', m.alta_box) order by m.nombre), '[]'::json)
         from public.miembros m join auth.users u on u.id = m.user_id left join public.perfiles p on p.user_id = m.user_id
         where m.box_id = b.id and m.rol = 'coach') as coaches,
      (select coalesce(json_agg(i.email order by i.email), '[]'::json) from public.invitaciones i where i.box_id = b.id) as invitados,
      (select count(*) from public.miembros m where m.box_id = b.id and m.rol = 'alumno') as alumnos,
      (select count(*) from public.miembros m where m.box_id = b.id and m.rol = 'pendiente') as pendientes
    from public.boxes b) x;
  return j;
end $$;
-- Al marcar «Esta cuenta es › Del box»: tiene que ser un coach dado de alta por el administrador y su box no puede tener ya otra
create or replace function public.perfiles_cuenta_box_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.cuenta_box or (tg_op = 'UPDATE' and old.cuenta_box) then return new; end if;
  if public.es_admin() then return new; end if;  -- el administrador la elige desde su panel
  if not exists (select 1 from public.miembros m where m.user_id = new.user_id and m.rol = 'coach' and not m.alta_box) then raise exception 'cuenta_box_no'; end if;
  if exists (select 1 from public.miembros m join public.miembros o on o.box_id = m.box_id and o.user_id <> m.user_id and o.rol = 'coach'
               join public.perfiles p on p.user_id = o.user_id and p.cuenta_box
             where m.user_id = new.user_id and m.rol = 'coach') then raise exception 'cuenta_box_ya'; end if;
  return new;
end $$;
drop trigger if exists perfiles_cuenta_box on public.perfiles;
create trigger perfiles_cuenta_box before insert or update of cuenta_box on public.perfiles
  for each row execute function public.perfiles_cuenta_box_check();

-- Para «Mis datos»: ¿puedo marcar mi cuenta como la del box? ¿cuál es la del box?
create or replace function public.cuenta_box_estado() returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid(); mia boolean; otra text;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  mia := coalesce((select p.cuenta_box from public.perfiles p where p.user_id = yo), false);
  select coalesce(nullif(trim(p.nombre), ''), o.nombre) into otra
    from public.miembros m join public.miembros o on o.box_id = m.box_id and o.user_id <> yo and o.rol = 'coach'
    join public.perfiles p on p.user_id = o.user_id and p.cuenta_box
   where m.user_id = yo and m.rol = 'coach' limit 1;
  return json_build_object('mia', mia, 'otra', otra,
    'puede', mia or (otra is null and exists (select 1 from public.miembros m where m.user_id = yo and m.rol = 'coach' and not m.alta_box)));
end $$;

-- Administrador: elegir la cuenta del box de un box (o ninguna, con p_user vacío)
create or replace function public.admin_cuenta_box(p_box uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if p_user is not null and not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p_user and m.rol = 'coach') then raise exception 'persona_no_valida'; end if;
  update public.perfiles p set cuenta_box = false
   where p.cuenta_box and p.user_id is distinct from p_user and p.user_id in (select m.user_id from public.miembros m where m.box_id = p_box and m.rol = 'coach');
  if p_user is not null then
    insert into public.perfiles (user_id, cuenta_box) values (p_user, true) on conflict (user_id) do update set cuenta_box = true;
  end if;
end $$;
revoke execute on function public.perfiles_cuenta_box_check() from public, anon, authenticated;
revoke execute on function public.cuenta_box_estado() from public, anon;
grant execute on function public.cuenta_box_estado() to authenticated;
revoke execute on function public.admin_cuenta_box(uuid, uuid) from public, anon;
grant execute on function public.admin_cuenta_box(uuid, uuid) to authenticated;

-- ---------- 55. Dar de alta un box con el correo del box: esa cuenta es la cuenta del box ----------
-- El correo que pone el administrador al dar de alta un box es el de la cuenta del box: al entrar en Wodia queda marcada sola,
-- con el nombre del box. Los boxes que ya había no cambian.
alter table public.invitaciones add column if not exists es_box boolean not null default false;   -- el correo del box (al darlo de alta)

create or replace function public.crear_box(p_nombre text, p_codigo text, p_coach_email text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c text := public.wodia_codigo(p_codigo); e text := lower(trim(coalesce(p_coach_email, '')));
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'nombre_box_corto'; end if;
  if c !~ '^[A-Z0-9]{5,20}$' then raise exception 'codigo_no_valido'; end if;
  if exists (select 1 from public.boxes where codigo = c) then raise exception 'codigo_ocupado'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_no_valido'; end if;
  insert into public.boxes (nombre, codigo, creado_por) values (left(trim(p_nombre), 60), c, auth.uid()) returning * into b;
  insert into public.invitaciones (box_id, email, es_box) values (b.id, e, true);
  return b;
end $$;
create or replace function public.reclamar() returns integer
language plpgsql security definer set search_path = public as $$
declare e text := public.mi_email(); n integer := 0; r record; bn text;
begin
  if auth.uid() is null or e is null then return 0; end if;
  for r in select * from public.invitaciones where email = e loop
    insert into public.miembros (box_id, user_id, rol, nombre, alta_box)
    values (r.box_id, auth.uid(), 'coach', left(initcap(replace(split_part(e, '@', 1), '.', ' ')), 40), r.por_box)
    on conflict (box_id, user_id) do update set rol = 'coach',
      alta_box = case when public.miembros.rol = 'coach' then public.miembros.alta_box else excluded.alta_box end;
    -- el correo con el que se dio de alta el box: su cuenta es la cuenta del box (con el nombre del box)
    if r.es_box then
      select b.nombre into bn from public.boxes b where b.id = r.box_id;
      begin
        insert into public.perfiles (user_id, nombre, cuenta_box) values (auth.uid(), left(coalesce(bn, ''), 40), true)
          on conflict (user_id) do update set cuenta_box = true, nombre = case when trim(public.perfiles.nombre) = '' then excluded.nombre else public.perfiles.nombre end;
        update public.miembros set nombre = left(coalesce(bn, nombre), 40) where box_id = r.box_id and user_id = auth.uid();
      exception when others then null;  -- (si su box ya tiene cuenta del box, se queda como coach)
      end;
    end if;
    n := n + 1;
  end loop;
  delete from public.invitaciones where email = e;
  return n;
end $$;
create or replace function public.admin_boxes() returns json
language plpgsql stable security definer set search_path = public as $$
declare j json;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  select coalesce(json_agg(x order by x.nombre), '[]'::json) into j from (
    select b.id, b.nombre, b.codigo, b.creado, b.pausado, b.pausado_en,
      (select coalesce(json_agg(json_build_object('user_id', m.user_id, 'nombre', coalesce(nullif(trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellidos, '')), ''), m.nombre), 'email', lower(u.email), 'cuenta_box', coalesce(p.cuenta_box, false), 'alta_box', m.alta_box) order by m.nombre), '[]'::json)
         from public.miembros m join auth.users u on u.id = m.user_id left join public.perfiles p on p.user_id = m.user_id
         where m.box_id = b.id and m.rol = 'coach') as coaches,
      (select coalesce(json_agg(i.email order by i.email), '[]'::json) from public.invitaciones i where i.box_id = b.id) as invitados,
      (select coalesce(json_agg(i.email order by i.email), '[]'::json) from public.invitaciones i where i.box_id = b.id and i.es_box) as invitados_box,
      (select count(*) from public.miembros m where m.box_id = b.id and m.rol = 'alumno') as alumnos,
      (select count(*) from public.miembros m where m.box_id = b.id and m.rol = 'pendiente') as pendientes
    from public.boxes b) x;
  return j;
end $$;

-- ---------- 56. Logros de levantamientos (sentadilla, peso muerto, press banca… y el CrossFit Total) ----------
-- Los kilos de cada nivel van en el propio logro («t»), porque son distintos para hombre y mujer.
create or replace function public.logro_frase2(p_id text, p_n integer, p_tu boolean, p_d jsonb) returns text
language plpgsql immutable set search_path = public as $$
declare n integer := greatest(1, least(3, coalesce(p_n, 1))); s text := case when p_tu then 'tu' else 'su' end; kg text; nom text;
begin
  nom := case p_id when 'n-sentadilla' then 'sentadilla' when 'n-pmuerto' then 'peso muerto' when 'n-banca' then 'press banca' when 'n-militar' then 'press militar'
    when 'n-frontal' then 'sentadilla frontal' when 'n-clean' then 'clean' when 'n-snatch' then 'snatch' when 'n-cyj' then 'clean & jerk' when 'n-thruster' then 'thruster'
    when 'n-ohs' then 'sentadilla overhead' when 'n-total' then 'CrossFit Total' end;
  if nom is null then return public.logro_frase(p_id, p_n, p_tu); end if;
  if jsonb_typeof(p_d->'t') <> 'array' then return null; end if;
  kg := p_d->'t'->>(n - 1);
  if kg is null or kg !~ '^[0-9]{1,3}(\.[0-9]+)?$' then return null; end if;
  return s || ' ' || nom || ' de ' || kg || ' kg';
end $$;
create or replace function public.logros_amigos_avisar() returns trigger
language plpgsql security definer set search_path = public as $$
declare n integer := 0; viejo integer := 0; clave text; frase text; nom text; r record;
begin
  if new.col <> 'logros' or coalesce(new.data->>'av', '') <> '1' then return null; end if;
  if public.am_es_coach(new.user_id) then return null; end if;  -- los logros son para los alumnos
  if new.id like 'n-%' then
    n := case when (new.data->>'n') ~ '^[0-9]+$' then (new.data->>'n')::int else 0 end;
    if tg_op = 'UPDATE' then viejo := case when (old.data->>'n') ~ '^[0-9]+$' then (old.data->>'n')::int else 0 end; end if;
    if n <= viejo or n < 1 or n > 3 then return null; end if;
    clave := new.id || ':' || n;
  elsif new.id like 'h-%' then
    clave := new.id;
  else return null; end if;
  frase := public.logro_frase2(new.id, n, false, new.data);
  if frase is null then return null; end if;
  insert into public.logros_avisados (user_id, logro) values (new.user_id, clave) on conflict do nothing;
  if not found then return null; end if;
  nom := public.am_nombre(new.user_id);
  for r in select s.de as u from public.seguimientos s where s.a = new.user_id and s.estado = 'aceptado' limit 1000 loop
    if coalesce((select a.aviso_amigos from public.ajustes a where a.user_id = r.u), true) then
      perform public.am_avisar(r.u, 'logro_amigo', nom || ' ha conseguido un logro', upper(left(frase, 1)) || substr(frase, 2) || '. Toca para felicitarle.', new.user_id, new.id, './#amigos');
    end if;
  end loop;
  return null;
end $$;
create or replace function public.amigo_felicitar(p_user uuid, p_logro text) returns boolean
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); d jsonb; frase text;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if not public.sigo_a(yo, p_user) then raise exception 'no_le_sigues'; end if;
  if public.am_es_coach(p_user) then raise exception 'logro_no_valido'; end if;
  select e.data into d from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id = p_logro;
  frase := public.logro_frase2(p_logro, case when (d->>'n') ~ '^[0-9]+$' then (d->>'n')::int end, true, d);
  if d is null or frase is null then raise exception 'logro_no_valido'; end if;
  insert into public.felicitaciones (de, a, logro) values (yo, p_user, p_logro) on conflict do nothing;
  if not found then return false; end if;
  perform public.am_avisar(p_user, 'felicitacion', '¡Enhorabuena!', public.am_nombre(yo) || ' te felicita por ' || frase || '.', yo, p_logro, './#logros');
  return true;
end $$;
revoke execute on function public.logro_frase2(text, integer, boolean, jsonb) from public, anon, authenticated;
revoke execute on function public.logros_amigos_avisar() from public, anon, authenticated;
revoke execute on function public.amigo_felicitar(uuid, text) from public, anon;
grant execute on function public.amigo_felicitar(uuid, text) to authenticated;

-- ---------- 57. Retos del box: los crea la cuenta del box (o sus coachs, si el box no tiene cuenta) y dan un parche con los colores del box ----------
-- Cuatro tipos: venir a X clases entre dos fechas, levantar X kg en un ejercicio (con su marca), lo marca el alumno o lo da el box.
create table if not exists public.retos (
  id         uuid primary key default gen_random_uuid(),
  box_id     uuid not null references public.boxes(id) on delete cascade,
  tipo       text not null check (tipo in ('clases', 'kg', 'marca', 'dado')),
  titulo     text not null check (char_length(titulo) between 2 and 20),
  texto      text not null default '' check (char_length(texto) <= 200),
  cen        text not null default 'num' check (cen in ('num', 'letras', 'dibujo')),
  letras     text check (letras is null or char_length(letras) between 1 and 4),
  ej         text check (ej is null or ej ~ '^[a-z0-9-]{1,80}$'),
  ej_nom     text check (ej_nom is null or char_length(ej_nom) between 1 and 80),
  n          integer check (n is null or n between 1 and 500),
  kg_h       numeric check (kg_h is null or (kg_h > 0 and kg_h <= 999)),
  kg_m       numeric check (kg_m is null or (kg_m > 0 and kg_m <= 999)),
  desde      date not null,
  hasta      date,
  quitado    boolean not null default false,
  creado_por uuid references auth.users(id) on delete set null,
  creado     timestamptz not null default now(),
  check (hasta is null or hasta >= desde),
  check (tipo <> 'clases' or (n is not null and hasta is not null)),
  check (tipo <> 'kg' or (ej is not null and ej_nom is not null and kg_h is not null and kg_m is not null)),
  check (cen <> 'letras' or letras is not null),
  check (cen <> 'dibujo' or ej is not null),
  check (cen <> 'num' or tipo in ('clases', 'kg'))
);
create index if not exists retos_box on public.retos (box_id, quitado);
alter table public.retos enable row level security;
revoke all on public.retos from anon, authenticated;
-- Quién ha conseguido cada reto (por: quien se lo dio, si lo da el box)
create table if not exists public.retos_hechos (
  reto_id uuid not null references public.retos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  f       timestamptz not null default now(),
  por     uuid references auth.users(id) on delete set null,
  primary key (reto_id, user_id)
);
create index if not exists retos_hechos_user on public.retos_hechos (user_id);
alter table public.retos_hechos enable row level security;
revoke all on public.retos_hechos from anon, authenticated;

create or replace function public.reto_hoy() returns date
language sql stable set search_path = public as $$ select (now() at time zone 'Europe/Madrid')::date $$;
-- «31 de enero»
create or replace function public.reto_fecha(d date) returns text
language sql immutable set search_path = public as $$
  select extract(day from d)::int || ' de ' || (array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'])[extract(month from d)::int];
$$;
create or replace function public.reto_num(x numeric) returns text
language sql immutable set search_path = public as $$ select replace(trim_scale(x)::text, '.', ',') $$;
-- Los kilos que le tocan a una persona (los de mujer si en su perfil pone mujer)
create or replace function public.reto_kg_de(u uuid, p_kg_h numeric, p_kg_m numeric) returns numeric
language sql stable security definer set search_path = public as $$
  select case when (select p.sexo from public.perfiles p where p.user_id = u) = 'f' then p_kg_m else p_kg_h end;
$$;
-- Su mejor marca en un ejercicio (la de ahora o una de antes)
create or replace function public.reto_mejor(u uuid, p_ej text) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(max(z.v), 0) from (
    select (e.data->>'kg')::numeric as v from public.entrenos e
     where e.user_id = u and e.col = 'marcas' and e.id = p_ej and (e.data->>'kg') ~ '^[0-9]{1,4}(\.[0-9]+)?$'
    union all
    select (x->>'kg')::numeric from public.entrenos e,
           jsonb_array_elements(case when jsonb_typeof(e.data->'hist') = 'array' then e.data->'hist' else '[]'::jsonb end) x
     where e.user_id = u and e.col = 'marcas' and e.id = p_ej and (x->>'kg') ~ '^[0-9]{1,4}(\.[0-9]+)?$') z;
$$;
-- Las clases a las que ha venido entre las fechas del reto
create or replace function public.reto_clases(p_box uuid, p_desde date, p_hasta date, u uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.asist_efectiva(p_box, p_desde, u) e where e.fecha <= coalesce(p_hasta, public.reto_hoy());
$$;
-- Cómo se consigue, en pocas palabras (para los avisos)
create or replace function public.reto_como(r public.retos, u uuid) returns text
language sql stable security definer set search_path = public as $$
  select case r.tipo
    when 'clases' then 'ven a ' || r.n || ' clases hasta el ' || public.reto_fecha(r.hasta)
    when 'kg' then 'levanta ' || public.reto_num(public.reto_kg_de(u, r.kg_h, r.kg_m)) || ' kg en ' || r.ej_nom
    when 'marca' then 'cuando lo consigas, márcalo tú'
    else 'te lo da el box cuando lo consigas' end
  || case when r.tipo <> 'clases' and r.hasta is not null then ' (hasta el ' || public.reto_fecha(r.hasta) || ')' else '' end;
$$;

-- Crear un reto: la cuenta del box (o sus coachs, si no tiene). A todos los alumnos les llega un aviso a la campana y al móvil.
create or replace function public.reto_crear(p_box uuid, p_tipo text, p_titulo text, p_texto text, p_cen text, p_letras text, p_ej text, p_ej_nom text,
  p_n integer, p_kg_h numeric, p_kg_m numeric, p_desde date, p_hasta date) returns uuid
language plpgsql security definer set search_path = public as $$
declare hoy date := public.reto_hoy(); r public.retos; bn text; m record;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if not public.puede_datos_box(p_box) then
    if public.es_coach(p_box) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  select b.nombre into bn from public.boxes b where b.id = p_box and not b.pausado;
  if bn is null then raise exception 'solo_coach'; end if;
  p_titulo := btrim(coalesce(p_titulo, '')); p_texto := btrim(coalesce(p_texto, '')); p_letras := nullif(upper(btrim(coalesce(p_letras, ''))), '');
  p_ej := nullif(btrim(coalesce(p_ej, '')), ''); p_ej_nom := nullif(btrim(coalesce(p_ej_nom, '')), '');
  if p_tipo not in ('clases', 'kg', 'marca', 'dado') or char_length(p_titulo) not between 2 and 20 or char_length(p_texto) > 200
     or p_cen not in ('num', 'letras', 'dibujo') or (p_cen = 'num' and p_tipo not in ('clases', 'kg'))
     or (p_cen = 'letras' and (p_letras is null or char_length(p_letras) > 4)) or (p_cen = 'dibujo' and p_ej is null)
     or (p_ej is not null and (p_ej !~ '^[a-z0-9-]{1,80}$' or p_ej_nom is null or char_length(p_ej_nom) > 80))
     or (p_tipo = 'clases' and (p_n is null or p_n not between 1 and 500 or p_hasta is null))
     or (p_tipo = 'kg' and (p_ej is null or p_kg_h is null or p_kg_m is null or p_kg_h <= 0 or p_kg_m <= 0 or p_kg_h > 999 or p_kg_m > 999))
     or p_desde is null or p_desde < hoy - 60 or p_desde > hoy + 366
     or (p_hasta is not null and (p_hasta < p_desde or p_hasta < hoy or p_hasta > p_desde + 366)) then
    raise exception 'reto_datos';
  end if;
  if (select count(*) from public.retos t where t.box_id = p_box and not t.quitado and (t.hasta is null or t.hasta >= hoy)) >= 20 then raise exception 'demasiados_retos'; end if;
  insert into public.retos (box_id, tipo, titulo, texto, cen, letras, ej, ej_nom, n, kg_h, kg_m, desde, hasta, creado_por)
  values (p_box, p_tipo, p_titulo, p_texto, p_cen, case when p_cen = 'letras' then p_letras end, p_ej, case when p_ej is not null then p_ej_nom end,
          case when p_tipo = 'clases' then p_n end, case when p_tipo = 'kg' then round(p_kg_h, 1) end, case when p_tipo = 'kg' then round(p_kg_m, 1) end, p_desde, p_hasta, auth.uid())
  returning * into r;
  for m in select x.user_id from public.miembros x where x.box_id = p_box and x.rol = 'alumno' limit 2000 loop
    perform public.am_avisar(m.user_id, 'reto_nuevo', 'Nuevo reto en ' || bn,
      '«' || r.titulo || '»: ' || public.reto_como(r, m.user_id) || '. Toca para verlo.', null, 'r-' || r.id, './#logros');
  end loop;
  return r.id;
end $$;
-- Quitar un reto: deja de salir a quien no lo tiene. Quien ya lo consiguió conserva su parche.
create or replace function public.reto_quitar(p_reto uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare b uuid;
begin
  select t.box_id into b from public.retos t where t.id = p_reto and not t.quitado;
  if b is null then raise exception 'reto_no_valido'; end if;
  if not public.puede_datos_box(b) then
    if public.es_coach(b) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  update public.retos set quitado = true where id = p_reto;
  return true;
end $$;
-- Cambiar la fecha de fin (sin fecha: solo si no es de clases)
create or replace function public.reto_fin(p_reto uuid, p_hasta date) returns boolean
language plpgsql security definer set search_path = public as $$
declare r public.retos;
begin
  select * into r from public.retos t where t.id = p_reto and not t.quitado;
  if r.id is null then raise exception 'reto_no_valido'; end if;
  if not public.puede_datos_box(r.box_id) then
    if public.es_coach(r.box_id) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  if (p_hasta is null and r.tipo = 'clases') or (p_hasta is not null and (p_hasta < r.desde or p_hasta < public.reto_hoy() or p_hasta > r.desde + 366)) then raise exception 'reto_datos'; end if;
  update public.retos set hasta = p_hasta where id = p_reto;
  return true;
end $$;
-- Dar (o quitar) un reto de los que da el box a un alumno
create or replace function public.reto_dar(p_reto uuid, p_user uuid, p_si boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare r public.retos;
begin
  select * into r from public.retos t where t.id = p_reto and not t.quitado;
  if r.id is null or r.tipo <> 'dado' then raise exception 'reto_no_valido'; end if;
  if not public.puede_datos_box(r.box_id) then
    if public.es_coach(r.box_id) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  if p_si then
    if r.desde > public.reto_hoy() then raise exception 'reto_no_empezado'; end if;
    if not exists (select 1 from public.miembros m where m.box_id = r.box_id and m.user_id = p_user and m.rol = 'alumno') then raise exception 'persona_no_valida'; end if;
    insert into public.retos_hechos (reto_id, user_id, por) values (r.id, p_user, auth.uid()) on conflict do nothing;
  else
    delete from public.retos_hechos where reto_id = r.id and user_id = p_user;
  end if;
  return p_si;
end $$;
-- El alumno marca (o desmarca) un reto de los que marca él
create or replace function public.reto_marcar(p_reto uuid, p_si boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); r public.retos; hoy date := public.reto_hoy();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  select * into r from public.retos t where t.id = p_reto;
  if r.id is null or r.tipo <> 'marca' then raise exception 'reto_no_valido'; end if;
  if p_si then
    if r.quitado or not exists (select 1 from public.miembros m join public.boxes b on b.id = m.box_id
                                 where m.box_id = r.box_id and m.user_id = yo and m.rol = 'alumno' and not b.pausado) then raise exception 'reto_no_valido'; end if;
    if r.desde > hoy then raise exception 'reto_no_empezado'; end if;
    if r.hasta is not null and r.hasta < hoy then raise exception 'reto_cerrado'; end if;
    insert into public.retos_hechos (reto_id, user_id) values (r.id, yo) on conflict do nothing;
  else
    delete from public.retos_hechos where reto_id = r.id and user_id = yo;
  end if;
  return p_si;
end $$;
-- Mis retos: los de mis boxes que siguen abiertos y los que ya he conseguido.
-- Antes, apunta como conseguidos los de clases y kilos que ya cumplo («nuevo»: para la celebración).
create or replace function public.retos_mios() returns json
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); hoy date := public.reto_hoy(); r record; nuevos uuid[] := '{}';
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  for r in select t.* from public.retos t
             join public.miembros m on m.box_id = t.box_id and m.user_id = yo and m.rol = 'alumno'
             join public.boxes b on b.id = t.box_id
            where not t.quitado and not b.pausado and t.tipo in ('clases', 'kg') and t.desde <= hoy and (t.hasta is null or t.hasta >= hoy)
              and not exists (select 1 from public.retos_hechos h where h.reto_id = t.id and h.user_id = yo) loop
    if (r.tipo = 'clases' and public.reto_clases(r.box_id, r.desde, r.hasta, yo) >= r.n)
       or (r.tipo = 'kg' and public.reto_mejor(yo, r.ej) >= public.reto_kg_de(yo, r.kg_h, r.kg_m)) then
      insert into public.retos_hechos (reto_id, user_id) values (r.id, yo) on conflict do nothing;
      if found then nuevos := nuevos || r.id; end if;
    end if;
  end loop;
  return (select coalesce(json_agg(json_build_object(
      'id', t.id, 'box_id', t.box_id, 'box', b.nombre, 'c1', b.color1, 'c2', b.color2, 'tipo', t.tipo, 'titulo', t.titulo, 'texto', t.texto,
      'cen', t.cen, 'letras', t.letras, 'ej', t.ej, 'ej_nom', t.ej_nom, 'n', t.n, 'kg', public.reto_kg_de(yo, t.kg_h, t.kg_m),
      'desde', t.desde, 'hasta', t.hasta, 'hecho', (h.f at time zone 'Europe/Madrid')::date, 'por_box', h.por is not null, 'nuevo', t.id = any(nuevos),
      'clases', case when t.tipo = 'clases' and h.f is null and t.desde <= hoy then public.reto_clases(t.box_id, t.desde, t.hasta, yo) end,
      'abierto', not t.quitado and not b.pausado and t.desde <= hoy and (t.hasta is null or t.hasta >= hoy))
      order by h.f desc nulls first, t.hasta nulls last, t.creado desc), '[]'::json)
    from public.retos t join public.boxes b on b.id = t.box_id
    left join public.retos_hechos h on h.reto_id = t.id and h.user_id = yo
   where h.f is not null
      or (not t.quitado and not b.pausado and (t.hasta is null or t.hasta >= hoy)
          and exists (select 1 from public.miembros m where m.box_id = t.box_id and m.user_id = yo and m.rol = 'alumno')));
end $$;
-- Los retos del box para sus coachs y la cuenta del box: quién los ha conseguido
create or replace function public.retos_box(p_box uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare hoy date := public.reto_hoy();
begin
  if not public.es_coach(p_box) and not public.es_admin() then raise exception 'solo_coach'; end if;
  return json_build_object('puede', public.puede_datos_box(p_box), 'retos', (select coalesce(json_agg(json_build_object(
      'id', t.id, 'tipo', t.tipo, 'titulo', t.titulo, 'texto', t.texto, 'cen', t.cen, 'letras', t.letras, 'ej', t.ej, 'ej_nom', t.ej_nom,
      'n', t.n, 'kg_h', t.kg_h, 'kg_m', t.kg_m, 'desde', t.desde, 'hasta', t.hasta, 'abierto', t.desde <= hoy and (t.hasta is null or t.hasta >= hoy),
      'hechos', (select coalesce(json_agg(json_build_object('user_id', h.user_id, 'nombre', coalesce(m.nombre, public.am_nombre(h.user_id)),
                   'f', (h.f at time zone 'Europe/Madrid')::date, 'por_box', h.por is not null) order by h.f desc), '[]'::json)
                   from public.retos_hechos h left join public.miembros m on m.box_id = t.box_id and m.user_id = h.user_id where h.reto_id = t.id))
      order by (t.hasta is not null and t.hasta < hoy), t.creado desc), '[]'::json)
    from public.retos t where t.box_id = p_box and not t.quitado));
end $$;
-- Al conseguir un reto: aviso a quien le sigue (una vez) y, si no se lo ha dado el box, a la campana del box (sin móvil)
create or replace function public.retos_hechos_avisar() returns trigger
language plpgsql security definer set search_path = public as $$
declare r public.retos; bn text; nom text; x record;
begin
  select * into r from public.retos t where t.id = new.reto_id;
  select b.nombre into bn from public.boxes b where b.id = r.box_id;
  nom := public.am_nombre(new.user_id);
  if not public.am_es_coach(new.user_id) then
    insert into public.logros_avisados (user_id, logro) values (new.user_id, 'r-' || r.id) on conflict do nothing;
    if found then
      for x in select s.de as u from public.seguimientos s where s.a = new.user_id and s.estado = 'aceptado' limit 1000 loop
        if coalesce((select a.aviso_amigos from public.ajustes a where a.user_id = x.u), true) then
          perform public.am_avisar(x.u, 'logro_amigo', nom || ' ha conseguido un logro', 'Su reto «' || r.titulo || '» de ' || bn || '. Toca para felicitarle.', new.user_id, 'r-' || r.id, './#amigos');
        end if;
      end loop;
    end if;
  end if;
  if new.por is null then
    insert into public.notificaciones (user_id, tipo, titulo, texto, de_user, logro)
    select m.user_id, 'reto_hecho', 'Reto conseguido', nom || ' ha conseguido «' || r.titulo || '».', new.user_id, 'r-' || r.id
      from public.miembros m left join public.perfiles p on p.user_id = m.user_id
     where m.box_id = r.box_id and m.rol = 'coach' and m.user_id <> new.user_id
       and (not public.box_tiene_cuenta(r.box_id) or coalesce(p.cuenta_box, false));
  end if;
  return null;
end $$;
drop trigger if exists retos_hechos_aviso on public.retos_hechos;
create trigger retos_hechos_aviso after insert on public.retos_hechos for each row execute function public.retos_hechos_avisar();
-- El perfil de otro: también sus retos conseguidos (en su vitrina)
create or replace function public.perfil_ver(p_user uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid(); veo boolean; bx record; co boolean;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if p_user is null or not exists (select 1 from auth.users w where w.id = p_user) or (public.am_oculto(p_user) and p_user <> yo) then raise exception 'persona_no_valida'; end if;
  if p_user <> yo and not (public.am_buscable(p_user) or public.seg_estado(yo, p_user) is not null or public.sigo_a(p_user, yo) or public.am_mismo_box(yo, p_user)) then raise exception 'persona_no_valida'; end if;
  veo := p_user = yo or public.sigo_a(yo, p_user);
  co := public.am_es_coach(p_user);
  select b.nombre, b.logo, b.color1, b.color2 into bx
    from public.miembros m join public.boxes b on b.id = m.box_id
   where m.user_id = p_user and m.rol in ('alumno', 'coach') order by m.creado limit 1;
  return (public.am_persona(yo, p_user)::jsonb || jsonb_build_object(
    'yo', p_user = yo, 'veo', veo, 'coach', co,
    'box', case when bx.nombre is null then null else jsonb_build_object('nombre', bx.nombre, 'logo', bx.logo, 'color1', bx.color1, 'color2', bx.color2) end,
    'seguidores', (select count(*) from public.seguimientos s where s.a = p_user and s.estado = 'aceptado'),
    'seguidos', (select count(*) from public.seguimientos s where s.de = p_user and s.estado = 'aceptado'),
    'n_logros', case when co then 0 else (select count(*) from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id <> 'ini')
                                        + (select count(*) from public.retos_hechos h where h.user_id = p_user) end,
    'logros', case when veo and not co then (select coalesce(jsonb_object_agg(e.id, e.data), '{}'::jsonb) from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id <> 'ini') end,
    'retos', case when veo and not co then (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'tipo', t.tipo, 'titulo', t.titulo, 'cen', t.cen, 'letras', t.letras,
                'ej', t.ej, 'ej_nom', t.ej_nom, 'n', t.n, 'kg', public.reto_kg_de(p_user, t.kg_h, t.kg_m), 'box', b.nombre, 'c1', b.color1, 'c2', b.color2,
                'f', (h.f at time zone 'Europe/Madrid')::date) order by h.f desc), '[]'::jsonb)
              from public.retos_hechos h join public.retos t on t.id = h.reto_id join public.boxes b on b.id = t.box_id where h.user_id = p_user) end,
    'marcas', case when veo and (p_user = yo or coalesce((select a.marcas_seguidores from public.ajustes a where a.user_id = p_user), true))
              then (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'data', e.data)), '[]'::jsonb) from public.entrenos e where e.user_id = p_user and e.col = 'marcas') end,
    'marcas_ocultas', veo and p_user <> yo and not coalesce((select a.marcas_seguidores from public.ajustes a where a.user_id = p_user), true),
    'felicitados', (select coalesce(jsonb_agg(f.logro), '[]'::jsonb) from public.felicitaciones f where f.de = yo and f.a = p_user)))::json;
end $$;
-- «¡Enhorabuena!» también por un reto
create or replace function public.amigo_felicitar(p_user uuid, p_logro text) returns boolean
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); d jsonb; frase text; tit text;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if not public.sigo_a(yo, p_user) then raise exception 'no_le_sigues'; end if;
  if public.am_es_coach(p_user) then raise exception 'logro_no_valido'; end if;
  if p_logro like 'r-%' then
    select t.titulo into tit from public.retos_hechos h join public.retos t on t.id = h.reto_id
     where h.user_id = p_user and h.reto_id::text = substr(p_logro, 3);
    if tit is null then raise exception 'logro_no_valido'; end if;
    frase := 'tu reto «' || tit || '»';
  else
    select e.data into d from public.entrenos e where e.user_id = p_user and e.col = 'logros' and e.id = p_logro;
    frase := public.logro_frase2(p_logro, case when (d->>'n') ~ '^[0-9]+$' then (d->>'n')::int end, true, d);
    if d is null or frase is null then raise exception 'logro_no_valido'; end if;
  end if;
  insert into public.felicitaciones (de, a, logro) values (yo, p_user, p_logro) on conflict do nothing;
  if not found then return false; end if;
  perform public.am_avisar(p_user, 'felicitacion', '¡Enhorabuena!', public.am_nombre(yo) || ' te felicita por ' || frase || '.', yo, p_logro, './#logros');
  return true;
end $$;
revoke execute on function public.reto_hoy() from public, anon;
revoke execute on function public.reto_fecha(date) from public, anon, authenticated;
revoke execute on function public.reto_num(numeric) from public, anon, authenticated;
revoke execute on function public.reto_kg_de(uuid, numeric, numeric) from public, anon, authenticated;
revoke execute on function public.reto_mejor(uuid, text) from public, anon, authenticated;
revoke execute on function public.reto_clases(uuid, date, date, uuid) from public, anon, authenticated;
revoke execute on function public.reto_como(public.retos, uuid) from public, anon, authenticated;
revoke execute on function public.retos_hechos_avisar() from public, anon, authenticated;
revoke execute on function public.reto_crear(uuid, text, text, text, text, text, text, text, integer, numeric, numeric, date, date) from public, anon;
revoke execute on function public.reto_quitar(uuid) from public, anon;
revoke execute on function public.reto_fin(uuid, date) from public, anon;
revoke execute on function public.reto_dar(uuid, uuid, boolean) from public, anon;
revoke execute on function public.reto_marcar(uuid, boolean) from public, anon;
revoke execute on function public.retos_mios() from public, anon;
revoke execute on function public.retos_box(uuid) from public, anon;
revoke execute on function public.perfil_ver(uuid) from public, anon;
revoke execute on function public.amigo_felicitar(uuid, text) from public, anon;
grant execute on function public.reto_hoy() to authenticated;
grant execute on function public.reto_crear(uuid, text, text, text, text, text, text, text, integer, numeric, numeric, date, date) to authenticated;
grant execute on function public.reto_quitar(uuid) to authenticated;
grant execute on function public.reto_fin(uuid, date) to authenticated;
grant execute on function public.reto_dar(uuid, uuid, boolean) to authenticated;
grant execute on function public.reto_marcar(uuid, boolean) to authenticated;
grant execute on function public.retos_mios() to authenticated;
grant execute on function public.retos_box(uuid) to authenticated;
grant execute on function public.perfil_ver(uuid) to authenticated;
grant execute on function public.amigo_felicitar(uuid, text) to authenticated;

-- ---------- 58. Objetivos personales: se guardan con los entrenos de cada uno (col «objetivos»). Solo los ve la propia persona ----------
alter table public.entrenos drop constraint if exists entrenos_col_check;
alter table public.entrenos add constraint entrenos_col_check check (col in ('sesiones', 'ejercicios', 'marcas', 'favoritos', 'logros', 'objetivos'));

-- ---------- 59. Los avisos de los logros, con los mismos nombres de ejercicio que la app (Back Squat, Pull-up, Bar Muscle-up…) ----------
create or replace function public.logro_frase(p_id text, p_n integer, p_tu boolean) returns text
language plpgsql immutable set search_path = public as $$
declare n integer := greatest(1, least(3, coalesce(p_n, 1))); s text := case when p_tu then 'tu' else 'su' end; ss text := case when p_tu then 'tus' else 'sus' end;
begin
  return case p_id
    when 'n-entrenos' then ss || ' ' || (array[100, 500, 1000])[n] || ' entrenos'
    when 'n-racha' then ss || ' ' || (array[4, 12, 52])[n] || ' semanas seguidas entrenando'
    when 'n-box' then case when n = 1 then s || ' primer año en el box' else ss || ' ' || (array[1, 3, 5])[n] || ' años en el box' end
    when 'n-records' then case when n = 1 then s || ' primer récord' else ss || ' ' || (array[1, 10, 50])[n] || ' récords' end
    when 'n-kilos' then 'entrar en el club de los ' || (array[100, 150, 200])[n] || ' kg'
    when 'h-dominada' then s || ' primer Pull-up'
    when 'h-chest-to-bar' then s || ' primer Chest-to-Bar Pull-up'
    when 'h-toes-to-bar' then s || ' primer Toes to Bar'
    when 'h-bar-muscle-up' then s || ' primer Bar Muscle-up'
    when 'h-ring-muscle-up' then s || ' primer Ring Muscle-up'
    when 'h-handstand-hold' then s || ' primer Handstand Hold'
    when 'h-handstand-walk' then s || ' primer Handstand Walk'
    when 'h-handstand-push-up' then s || ' primer Handstand Push-up'
    when 'h-pistol-squat' then s || ' primer Pistol Squat'
    when 'h-rope-climb' then s || ' primer Rope Climb'
    when 'h-comba' then s || ' primer Double Under'
    when 'h-l-sit' then s || ' primer L-sit'
  end;
end $$;
create or replace function public.logro_frase2(p_id text, p_n integer, p_tu boolean, p_d jsonb) returns text
language plpgsql immutable set search_path = public as $$
declare n integer := greatest(1, least(3, coalesce(p_n, 1))); s text := case when p_tu then 'tu' else 'su' end; kg text; nom text;
begin
  nom := case p_id when 'n-sentadilla' then 'Back Squat' when 'n-pmuerto' then 'Deadlift' when 'n-banca' then 'Bench Press' when 'n-militar' then 'Strict Press'
    when 'n-frontal' then 'Front Squat' when 'n-clean' then 'Clean' when 'n-snatch' then 'Snatch' when 'n-cyj' then 'Clean & Jerk' when 'n-thruster' then 'Thruster'
    when 'n-ohs' then 'Overhead Squat' when 'n-total' then 'CrossFit Total' end;
  if nom is null then return public.logro_frase(p_id, p_n, p_tu); end if;
  if jsonb_typeof(p_d->'t') <> 'array' then return null; end if;
  kg := p_d->'t'->>(n - 1);
  if kg is null or kg !~ '^[0-9]{1,3}(\.[0-9]+)?$' then return null; end if;
  return s || ' ' || nom || ' de ' || kg || ' kg';
end $$;
revoke execute on function public.logro_frase(text, integer, boolean) from public, anon, authenticated;
revoke execute on function public.logro_frase2(text, integer, boolean, jsonb) from public, anon, authenticated;

-- ---------- 60. Benchmarks (Fran, Grace, Murph…): lo que cada uno apunta en su diario se guarda también aparte (col «benchmarks»), para que no se borre con los entrenos viejos. Solo los ve la propia persona ----------
alter table public.entrenos drop constraint if exists entrenos_col_check;
alter table public.entrenos add constraint entrenos_col_check check (col in ('sesiones', 'ejercicios', 'marcas', 'favoritos', 'logros', 'objetivos', 'benchmarks'));

-- ---------- 61. «¡Bien!» a los compañeros: un aplauso al resultado de otro en la pizarra del día ----------
-- Lo dan los alumnos y los coaches del box. Al otro le llega un aviso: se juntan en uno («Marta y 3 más») y al móvil, como mucho uno cada hora.
-- Quitarlo y volverlo a dar no manda otro aviso. Quién te lo ha dado solo lo ves tú.
create table if not exists public.aplausos (
  box_id  uuid not null,
  wod_id  text not null,
  bloque  smallint not null check (bloque between 0 and 19),
  a       uuid not null references auth.users(id) on delete cascade,
  de      uuid not null references auth.users(id) on delete cascade,
  quitado boolean not null default false,
  creado  timestamptz not null default now(),
  primary key (box_id, wod_id, bloque, a, de),
  foreign key (box_id, wod_id) references public.wods (box_id, id) on delete cascade,
  check (a <> de)
);
create index if not exists aplausos_a on public.aplausos (a, creado desc);
alter table public.aplausos enable row level security;
revoke all on public.aplausos from anon, authenticated;
-- el aviso de cada resultado: cuál es en la campana y cuándo fue el último al móvil
create table if not exists public.aplausos_aviso (
  box_id uuid not null,
  wod_id text not null,
  bloque smallint not null,
  a      uuid not null references auth.users(id) on delete cascade,
  notif  bigint,
  push   timestamptz,
  primary key (box_id, wod_id, bloque, a),
  foreign key (box_id, wod_id) references public.wods (box_id, id) on delete cascade
);
alter table public.aplausos_aviso enable row level security;
revoke all on public.aplausos_aviso from anon, authenticated;

create or replace function public.aplauso_dar(p_box uuid, p_wod text, p_bloque integer, p_user uuid, p_si boolean) returns integer
language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); n integer; nuevo boolean := false; v text; nom text; tit text; txt text; fch date; coach boolean;
  av public.aplausos_aviso%rowtype; nid bigint; purl text; ptok text; subs jsonb; manda boolean;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if p_user is null or p_user = yo or p_bloque is null or p_bloque < 0 or p_bloque > 19 then raise exception 'no_permitido'; end if;
  if not public.es_miembro(p_box) then raise exception 'no_permitido'; end if;
  select r.valor into v from public.resultados r where r.box_id = p_box and r.wod_id = p_wod and r.bloque = p_bloque and r.user_id = p_user;
  if v is null then raise exception 'sin_resultado'; end if;
  if coalesce(p_si, false) then
    insert into public.aplausos as x (box_id, wod_id, bloque, a, de) values (p_box, p_wod, p_bloque, p_user, yo)
      on conflict (box_id, wod_id, bloque, a, de) do update set quitado = false
      returning (x.xmax = 0) into nuevo;
  else
    update public.aplausos set quitado = true where box_id = p_box and wod_id = p_wod and bloque = p_bloque and a = p_user and de = yo;
  end if;
  select count(*) into n from public.aplausos where box_id = p_box and wod_id = p_wod and bloque = p_bloque and a = p_user and not quitado;
  if nuevo then
    select coalesce(nullif(trim(w.sesion->'bloques'->p_bloque->>'nombre'), ''), nullif(trim(w.sesion->>'titulo'), ''), 'WOD'), w.fecha into tit, fch
      from public.wods w where w.box_id = p_box and w.id = p_wod;
    coach := exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = yo and m.rol = 'coach');
    nom := public.am_nombre(yo);
    txt := case when n > 1 then nom || ' y ' || (n - 1) || ' más te han dado un ¡bien! por tu ' || v || '.'
                else nom || case when coach then ', tu coach,' else '' end || ' te ha dado un ¡bien! por tu ' || v || '.' end;
    tit := left('¡Bien! por tu ' || coalesce(tit, 'WOD'), 120);
    insert into public.aplausos_aviso (box_id, wod_id, bloque, a) values (p_box, p_wod, p_bloque, p_user) on conflict do nothing;
    select * into av from public.aplausos_aviso where box_id = p_box and wod_id = p_wod and bloque = p_bloque and a = p_user for update;
    if av.notif is not null and exists (select 1 from public.notificaciones where id = av.notif and user_id = p_user) then
      update public.notificaciones set titulo = tit, texto = txt, creado = now(), leida = false, de_user = yo where id = av.notif;
      nid := av.notif;
    else
      insert into public.notificaciones (user_id, tipo, titulo, texto, fecha, de_user) values (p_user, 'aplauso', tit, txt, fch, yo) returning id into nid;
    end if;
    manda := av.push is null or av.push < now() - interval '1 hour';
    update public.aplausos_aviso set notif = nid, push = case when manda then now() else push end
      where box_id = p_box and wod_id = p_wod and bloque = p_bloque and a = p_user;
    if manda then
      select decrypted_secret into purl from vault.decrypted_secrets where name = 'push_url' limit 1;
      select decrypted_secret into ptok from vault.decrypted_secrets where name = 'push_token' limit 1;
      select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into subs from public.push_subs s where s.user_id = p_user;
      if purl is not null and ptok is not null and subs is not null then
        begin
          perform net.http_post(url := purl,
            body := jsonb_build_object('subs', subs, 'title', tit, 'body', txt, 'url', './', 'tag', 'aplauso-' || left(md5(p_box::text || p_wod || p_bloque), 16)),
            headers := jsonb_build_object('x-wodia', ptok, 'Content-Type', 'application/json'));
        exception when others then null;
        end;
      end if;
    end if;
  end if;
  return n;
end $$;

-- Los aplausos de un WOD: cuántos tiene cada resultado, si le has dado tú y, en los tuyos, quién
create or replace function public.aplausos_wod(p_box uuid, p_wod text) returns json
language plpgsql stable security definer set search_path = public as $$
declare yo uuid := auth.uid();
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if not public.es_miembro(p_box) then return '[]'::json; end if;
  return coalesce((select json_agg(json_build_object('b', x.bloque, 'u', x.a, 'n', x.n, 'yo', x.mio,
      'quien', case when x.a = yo then (select json_agg(json_build_object('u', p.de, 'c', p.creado, 'nombre', public.am_nombre(p.de),
          'coach', exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p.de and m.rol = 'coach')) order by p.creado desc)
        from public.aplausos p where p.box_id = p_box and p.wod_id = p_wod and p.bloque = x.bloque and p.a = yo and not p.quitado) end))
    from (select q.bloque, q.a, count(*)::int as n, bool_or(q.de = yo) as mio from public.aplausos q
          where q.box_id = p_box and q.wod_id = p_wod and not q.quitado group by q.bloque, q.a) x), '[]'::json);
end $$;
revoke execute on function public.aplauso_dar(uuid, text, integer, uuid, boolean) from public, anon;
revoke execute on function public.aplausos_wod(uuid, text) from public, anon;
grant execute on function public.aplauso_dar(uuid, text, integer, uuid, boolean) to authenticated;
grant execute on function public.aplausos_wod(uuid, text) to authenticated;

-- ---------- 62. Alumnos que no vienen: apartado «Llevan tiempo sin venir» en la campana de los coaches ----------
-- Sale en la app (sin aviso al móvil): quién lleva 2 semanas o más sin venir, si alguien del box ya le ha escrito,
-- quién está de vacaciones (se le vuelve a avisar 2 semanas después) y el mensaje que le dejamos preparado.
-- Sustituye al aviso de los lunes («Alumnos que no vienen»).
create table if not exists public.inactivos_vac (
  box_id  uuid not null references public.boxes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  hasta   date not null,                                   -- ese día se le vuelve a avisar si sigue sin venir
  por     uuid references auth.users(id) on delete set null,
  creado  timestamptz not null default now(),
  primary key (box_id, user_id)
);
create table if not exists public.inactivos_msg (
  box_id   uuid primary key references public.boxes(id) on delete cascade,
  texto    text not null check (char_length(texto) between 1 and 1000),
  por      uuid references auth.users(id) on delete set null,
  cambiado timestamptz not null default now()
);
alter table public.inactivos_vac enable row level security;
alter table public.inactivos_msg enable row level security;
revoke all on public.inactivos_vac from anon, authenticated;
revoke all on public.inactivos_msg from anon, authenticated;
-- Ya no hay aviso de los lunes: ahora es el apartado de la campana
create or replace function public.inactivos_avisar(p_ahora timestamptz default now()) returns integer
language plpgsql security definer set search_path = public as $$
begin
  return 0;
end $$;
revoke execute on function public.inactivos_avisar(timestamptz) from public, anon, authenticated;
-- La lista para el coach: desde cuándo sale (aviso), vacaciones y el último mensaje del box desde entonces
create or replace function public.sin_venir(p_box uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  return json_build_object(
    'lista', (select coalesce(json_agg(json_build_object('user_id', y.user_id, 'nombre', y.nombre, 'ultima', y.ultima, 'desde', y.desde, 'proxima', y.proxima,
        'aviso', y.aviso, 'vac', y.vac, 'env', y.env, 'por', y.por) order by y.ultima nulls first, y.nombre), '[]'::json)
      from (
        select x.*, m2.creado as env, m2.nombre as por
          from (
            select i.user_id, i.nombre, i.ultima, i.desde, i.proxima,
                   case when v.ok and hoy < v.hasta then v.hasta end as vac,
                   case when v.ok and hoy >= v.hasta then greatest(v.hasta, coalesce(i.ultima, i.desde) + 14) else coalesce(i.ultima, i.desde) + 14 end as aviso
              from public.inactivos_box(p_box) i
              left join lateral (select iv.hasta, (i.ultima is null or i.ultima < (iv.creado at time zone 'Europe/Madrid')::date) as ok
                                   from public.inactivos_vac iv where iv.box_id = p_box and iv.user_id = i.user_id) v on true
          ) x
          left join lateral (
            select cm.creado, cm.nombre from public.chats c join public.chat_mensajes cm on cm.chat_id = c.id
             where c.box_id = p_box and c.alumno = x.user_id and cm.de_box and cm.borrado is null
               and (cm.creado at time zone 'Europe/Madrid')::date >= x.aviso
             order by cm.id desc limit 1) m2 on true
      ) y),
    'msg', (select t.texto from public.inactivos_msg t where t.box_id = p_box));
end $$;
-- «Está de vacaciones»: no se le avisa hasta dentro de 2 semanas (si vuelve antes, se quita solo). p_si = false lo quita.
create or replace function public.sin_venir_vac(p_box uuid, p_user uuid, p_si boolean) returns date
language plpgsql security definer set search_path = public as $$
declare hoy date := (now() at time zone 'Europe/Madrid')::date; h date;
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if not exists (select 1 from public.miembros m where m.box_id = p_box and m.user_id = p_user and m.rol = 'alumno') then raise exception 'alumno_no_valido'; end if;
  if not coalesce(p_si, false) then
    delete from public.inactivos_vac where box_id = p_box and user_id = p_user;
    return null;
  end if;
  h := hoy + 14;
  insert into public.inactivos_vac (box_id, user_id, hasta, por) values (p_box, p_user, h, auth.uid())
    on conflict (box_id, user_id) do update set hasta = excluded.hasta, por = excluded.por, creado = now();
  return h;
end $$;
-- Cambiar el mensaje preparado del box (cualquier coach). Vacío = volver al nuestro.
create or replace function public.sin_venir_msg(p_box uuid, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare v text := btrim(coalesce(p_texto, ''), E' \t\r\n');
begin
  if not public.es_coach(p_box) then raise exception 'solo_coach'; end if;
  if char_length(v) > 1000 then raise exception 'mensaje_largo'; end if;
  if v = '' then
    delete from public.inactivos_msg where box_id = p_box;
  else
    insert into public.inactivos_msg (box_id, texto, por) values (p_box, v, auth.uid())
      on conflict (box_id) do update set texto = excluded.texto, por = excluded.por, cambiado = now();
  end if;
end $$;
revoke execute on function public.sin_venir(uuid) from public, anon;
revoke execute on function public.sin_venir_vac(uuid, uuid, boolean) from public, anon;
revoke execute on function public.sin_venir_msg(uuid, text) from public, anon;
grant execute on function public.sin_venir(uuid) to authenticated;
grant execute on function public.sin_venir_vac(uuid, uuid, boolean) to authenticated;
grant execute on function public.sin_venir_msg(uuid, text) to authenticated;

-- ---------- 63. Informe del mes por correo para la cuenta del box ----------
-- El día 1 (desde las 9:00, hora de Madrid) a la cuenta del box le llega el resumen del mes anterior:
-- altas, bajas, asistencia, ingresos (pagos marcados en la app), clases más llenas y alumnos en riesgo.
-- Solo a la cuenta del box; se quita en Mi perfil › Avisos. La tarea programada está en informe_activar.sql.
alter table public.ajustes add column if not exists informe_mes boolean not null default true;
create table if not exists public.informes_mes (
  box_id   uuid not null references public.boxes(id) on delete cascade,
  mes      date not null,                                  -- día 1 del mes del informe
  user_id  uuid references auth.users(id) on delete set null,
  enviado  timestamptz not null default now(),
  peticion bigint,
  error    text,
  primary key (box_id, mes)
);
alter table public.informes_mes enable row level security;
revoke all on public.informes_mes from anon, authenticated;
-- Números de un mes (p_ini = día 1). Solo cuenta a quien sigue en el box.
create or replace function public.informe_datos(p_box uuid, p_ini date) returns jsonb
language sql stable security definer set search_path = public as $$
  with fin as (select (p_ini + interval '1 month')::date as d),
  alu as (select m.user_id from public.miembros m where m.box_id = p_box and m.rol = 'alumno'),
  asi as (select e.user_id from public.asist_efectiva(p_box, p_ini) e where e.fecha < (select d from fin) and e.user_id in (select user_id from alu)),
  pg as (select count(*) as n, coalesce(sum(p.importe), 0) as t from public.pagos p
          where p.box_id = p_box and p.importe is not null
            and (p.creado at time zone 'Europe/Madrid')::date >= p_ini and (p.creado at time zone 'Europe/Madrid')::date < (select d from fin))
  select jsonb_build_object(
    'altas', (select count(*) from public.miembros m where m.box_id = p_box and m.rol = 'alumno'
               and (m.creado at time zone 'Europe/Madrid')::date >= p_ini and (m.creado at time zone 'Europe/Madrid')::date < (select d from fin)),
    'bajas', (select count(*) from public.box_bajas b where b.box_id = p_box and b.rol = 'alumno'
               and (b.fecha at time zone 'Europe/Madrid')::date >= p_ini and (b.fecha at time zone 'Europe/Madrid')::date < (select d from fin)),
    'asist', (select count(*) from asi),
    'pagos', (select n from pg),
    'ingresos', (select t from pg))
$$;
-- Flecha y color para comparar con el mes anterior
create or replace function public.informe_cambio(cur numeric, prev numeric, pct boolean, bueno_subir boolean, prev_txt text) returns text
language sql immutable as $$
  select case
    when cur = prev then '<span style="color:#9b9ba1;font-weight:700">= igual (' || prev_txt || ')</span>'
    when pct and prev = 0 then '<span style="color:#9b9ba1;font-weight:700">(' || prev_txt || ')</span>'
    else '<span style="color:' || case when (cur > prev) = bueno_subir then '#4cc27f' else '#e0605a' end || ';font-weight:700">'
      || case when cur > prev then '↑ ' else '↓ ' end
      || case when pct then round(abs(cur - prev) * 100 / prev)::text || '%'
              else abs(cur - prev)::text || case when cur > prev then ' más' else ' menos' end end
      || ' (' || prev_txt || ')</span>' end
$$;
create or replace function public.informe_num(n numeric) returns text
language sql immutable as $$ select replace(to_char(round(n), 'FM999,999,990'), ',', '.') $$;
-- El correo del informe de un box para el mes que empieza en p_ini
create or replace function public.informe_html(p_box uuid, p_ini date) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  meses text[] := array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  dias text[] := array['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  hoy date := (now() at time zone 'Europe/Madrid')::date;
  fin date := (p_ini + interval '1 month')::date;
  ant date := (p_ini - interval '1 month')::date;
  mes text := meses[extract(month from p_ini)::int]; mant text := meses[extract(month from ant)::int];
  bx text; a jsonb; b jsonb; nalu int; ult int := extract(day from (fin - 1))::int;
  celda text := 'background:#16181b;border:1px solid #2e3136;border-radius:12px;padding:12px 14px';
  lab text := 'font-size:12px;color:#9b9ba1;text-transform:uppercase;letter-spacing:.08em;font-weight:700';
  big text := 'font-size:30px;font-weight:800;color:#f1efe9;margin-top:4px';
  tit text := 'font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#f1efe9;margin:0 0 10px;border-left:4px solid #ff6a2b;padding-left:10px';
  nota text := 'font-size:13px;line-height:1.5;color:#9b9ba1;margin:0 0 20px';
  ing boolean; clases text := ''; esperas int; riesgo text := ''; nr int; v record; sedes int; h text;
begin
  select x.nombre into bx from public.boxes x where x.id = p_box;
  a := public.informe_datos(p_box, p_ini); b := public.informe_datos(p_box, ant);
  select count(*) into nalu from public.miembros m where m.box_id = p_box and m.rol = 'alumno';
  ing := (a->>'pagos')::int > 0 or (b->>'pagos')::int > 0;
  select count(*) into sedes from public.sedes s where s.box_id = p_box;
  -- clases más llenas: de media, sobre sus plazas (las que se dieron al menos 2 veces en el mes)
  for v in
    with cl as (select r.clase_id, r.fecha, count(*) filter (where r.estado = 'plaza') as pl
                  from public.reservas r where r.box_id = p_box and r.fecha >= p_ini and r.fecha < fin group by r.clase_id, r.fecha)
    select h2.dia, h2.inicio, public.tipo_nombre(p_box, h2.disc) as tipo, h2.nombre, s.nombre as sede,
           least(100, round(100.0 * sum(cl.pl) / (count(*) * h2.plazas)))::int as pct
      from cl join public.horario h2 on h2.id = cl.clase_id left join public.sedes s on s.id = h2.sede_id
     where h2.box_id = p_box and coalesce(h2.plazas, 0) > 0
     group by h2.id, s.nombre having count(*) >= 2
     order by pct desc, count(*) desc limit 3
  loop
    clases := clases || '<div style="margin:0 0 8px"><div style="font-size:15px;color:#f1efe9;font-weight:700">'
      || dias[v.dia] || ' ' || to_char(v.inicio, 'FMHH24:MI') || ' · ' || public.wodia_html(coalesce(nullif(btrim(v.nombre), ''), v.tipo))
      || case when sedes > 1 and v.sede is not null then ' · ' || public.wodia_html(v.sede) else '' end
      || ' <span style="float:right;color:#ff6a2b">' || v.pct || '%</span></div>'
      || '<div style="height:8px;background:#2e3136;border-radius:4px;margin-top:6px"><div style="width:' || greatest(v.pct, 2) || '%;height:8px;background:#ff6a2b;border-radius:4px"></div></div></div>';
  end loop;
  select count(*) into esperas from (select distinct r.clase_id, r.fecha from public.reservas r
    where r.box_id = p_box and r.estado = 'espera' and r.fecha >= p_ini and r.fecha < fin) z;
  -- en riesgo: 2 semanas o más sin venir (sin clase reservada ni de vacaciones) y los que han venido la mitad o menos que el mes anterior
  nr := 0;
  for v in
    with sv as (
      select i.user_id, i.nombre, hoy - coalesce(i.ultima, i.desde) as dias from public.inactivos_box(p_box) i
       where i.proxima is null
         and not exists (select 1 from public.inactivos_vac iv where iv.box_id = p_box and iv.user_id = i.user_id and hoy < iv.hasta
                           and (i.ultima is null or i.ultima < (iv.creado at time zone 'Europe/Madrid')::date))),
    cnt as (select e.user_id, count(*) filter (where e.fecha >= p_ini) as c, count(*) filter (where e.fecha < p_ini) as p
              from public.asist_efectiva(p_box, ant) e where e.fecha < fin group by e.user_id),
    baja as (select m.user_id, m.nombre, c.c, c.p from cnt c join public.miembros m on m.box_id = p_box and m.user_id = c.user_id and m.rol = 'alumno'
              where c.p >= 4 and c.c * 2 <= c.p and c.user_id not in (select user_id from sv))
    select 1 as k, sv.nombre, sv.dias as orden, 'Lleva ' || sv.dias || ' días sin venir' as txt from sv
    union all
    select 2, baja.nombre, baja.p - baja.c, case when baja.c = 0 then 'No ha venido en ' || mes else 'Ha venido ' || baja.c || case when baja.c = 1 then ' vez' else ' veces' end end || ' (en ' || mant || ', ' || baja.p || ')' from baja
    order by 1, 3 desc, 2
  loop
    nr := nr + 1;
    if nr <= 8 then
      riesgo := riesgo || '<div style="padding:10px 0;border-top:' || case when nr = 1 then '0' else '1px solid #2e3136' end || '"><b style="font-size:15px;color:#f1efe9">'
        || public.wodia_html(v.nombre) || '</b><div style="font-size:13px;color:#9b9ba1">' || v.txt || '</div></div>';
    end if;
  end loop;
  if nr > 8 then riesgo := riesgo || '<div style="padding:10px 0;border-top:1px solid #2e3136;font-size:13px;color:#9b9ba1">Y ' || (nr - 8) || ' más: los ves en Wodia, en la campana › «Llevan tiempo sin venir».</div>'; end if;

  h := '<div style="background:#16181b;padding:28px 12px;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;color:#f1efe9">'
    || '<div style="max-width:480px;margin:0 auto">'
    || '<div style="margin:0 0 16px"><img src="https://porti-11.github.io/entrenos-crossfit/icons/icon-192.png" width="40" height="40" alt="" style="border-radius:10px;vertical-align:middle">'
    || '<span style="font-weight:800;letter-spacing:.08em;font-size:20px;vertical-align:middle;margin-left:10px;color:#f1efe9">WODIA</span></div>'
    || '<div style="background:#1f2125;border:1px solid #2e3136;border-radius:16px;padding:24px 20px">'
    || '<div style="font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#ff6a2b;margin:0 0 6px">Informe de ' || mes || '</div>'
    || '<div style="font-size:26px;line-height:1.1;font-weight:800;letter-spacing:.02em;text-transform:uppercase;margin:0 0 10px;color:#f1efe9">Tu mes en ' || public.wodia_html(bx) || '</div>'
    || '<p style="font-size:15px;line-height:1.55;margin:0 0 18px;color:#d9d6cf">Hola, así ha ido el box del 1 al ' || ult || ' de ' || mes || '. Entre paréntesis, cómo fue ' || mant || '.</p>'
    || '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:8px;margin:0 -8px 10px"><tr>'
    || '<td style="' || celda || ';width:50%"><div style="' || lab || '">Altas</div><div style="' || big || '">' || (a->>'altas') || '</div><div style="font-size:13px">'
    || public.informe_cambio((a->>'altas')::numeric, (b->>'altas')::numeric, false, true, b->>'altas') || '</div></td>'
    || '<td style="' || celda || ';width:50%"><div style="' || lab || '">Bajas</div><div style="' || big || '">' || (a->>'bajas') || '</div><div style="font-size:13px">'
    || public.informe_cambio((a->>'bajas')::numeric, (b->>'bajas')::numeric, false, false, b->>'bajas') || '</div></td></tr><tr>'
    || '<td style="' || celda || '"' || case when ing then '' else ' colspan="2"' end || '><div style="' || lab || '">Asistencia</div><div style="' || big || '">' || public.informe_num((a->>'asist')::numeric)
    || '</div><div style="font-size:13px;color:#9b9ba1">clases · ' || public.informe_cambio((a->>'asist')::numeric, (b->>'asist')::numeric, true, true, public.informe_num((b->>'asist')::numeric)) || '</div></td>'
    || case when ing then '<td style="' || celda || '"><div style="' || lab || '">Ingresos</div><div style="' || big || '">' || public.informe_num((a->>'ingresos')::numeric) || ' €</div>'
         || '<div style="font-size:13px;color:#9b9ba1">cobrados · ' || public.informe_cambio(round((a->>'ingresos')::numeric), round((b->>'ingresos')::numeric), true, true, public.informe_num((b->>'ingresos')::numeric) || ' €') || '</div></td>' else '' end
    || '</tr></table>'
    || '<p style="' || nota || '">' || nalu || case when nalu = 1 then ' alumno' else ' alumnos' end || ' en el box a ' || ult || ' de ' || mes || '.'
    || case when nalu > 0 and (a->>'asist')::int > 0 then ' De media, cada uno vino ' || replace(to_char(round((a->>'asist')::numeric / nalu, 1), 'FM990.0'), '.', ',') || ' veces.' else '' end
    || case when ing then '' else ' Si marcáis los pagos en la app, aquí verás también los ingresos.' end || '</p>'
    || case when clases <> '' then '<div style="' || tit || '">Las clases más llenas</div>' || clases
         || '<p style="' || nota || '">Cuánto se llenaron de media, sobre sus plazas.'
         || case when esperas = 1 then ' 1 vez hubo lista de espera.' when esperas > 1 then ' ' || esperas || ' veces hubo lista de espera.' else '' end || '</p>' else '' end
    || '<div style="' || tit || '">Alumnos en riesgo' || case when nr > 0 then ' (' || nr || ')' else '' end || '</div>'
    || case when nr > 0 then '<div style="background:#16181b;border:1px solid #2e3136;border-radius:12px;padding:4px 14px;margin:0 0 8px">' || riesgo || '</div>'
         || '<p style="' || nota || '">Los que llevan 2 semanas o más sin venir y los que han venido la mitad o menos que el mes anterior.</p>'
       else '<p style="' || nota || '">Nadie en riesgo: todos siguen viniendo. 💪</p>' end
    || '<p style="text-align:center;margin:0 0 6px"><a href="https://porti-11.github.io/entrenos-crossfit/" style="display:inline-block;background:#ff6a2b;color:#1a0e07;text-decoration:none;font-weight:800;font-size:16px;padding:14px 26px;border-radius:12px">Abrir Wodia</a></p>'
    || '</div>'
    || '<p style="text-align:center;font-size:12px;line-height:1.5;color:#6f6f75;margin:16px 0 0">Te llega porque esta es la cuenta de ' || public.wodia_html(bx) || ' en Wodia. Puedes dejar de recibirlo en Wodia → Mi perfil → Avisos.</p>'
    || '</div></div>';
  return h;
end $$;
-- Manda los informes (la tarea programada lo llama cada 30 minutos; solo hace algo del día 1 a las 9:00 al día 3)
create or replace function public.informes_enviar(p_ahora timestamptz default now()) returns integer
language plpgsql security definer set search_path = public as $$
declare
  loc timestamp := p_ahora at time zone 'Europe/Madrid'; hoy date := loc::date; v_mes date; k text; snd text; b record; html text; req bigint; n int := 0;
  meses text[] := array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
begin
  if extract(day from hoy) > 3 or (extract(day from hoy) = 1 and loc::time < time '09:00') then return 0; end if;
  v_mes := (date_trunc('month', hoy) - interval '1 month')::date;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into snd from vault.decrypted_secrets where name = 'brevo_remitente' limit 1;
  if k is null or snd is null then return 0; end if;
  for b in
    select distinct on (x.id) x.id, x.nombre, m.user_id, u.email
      from public.boxes x
      join public.miembros m on m.box_id = x.id and m.rol = 'coach'
      join public.perfiles p on p.user_id = m.user_id and p.cuenta_box
      join auth.users u on u.id = m.user_id
     where not x.pausado and coalesce(u.email, '') <> ''
       and coalesce((select a.informe_mes from public.ajustes a where a.user_id = m.user_id), true)
       and not exists (select 1 from public.informes_mes i where i.box_id = x.id and i.mes = v_mes)
       and exists (select 1 from public.miembros a2 where a2.box_id = x.id and a2.rol = 'alumno')
     order by x.id, m.creado
  loop
    insert into public.informes_mes (box_id, mes, user_id) values (b.id, v_mes, b.user_id) on conflict do nothing;
    if not found then continue; end if;
    begin
      html := public.informe_html(b.id, v_mes);
      select net.http_post(
        url := 'https://api.brevo.com/v3/smtp/email',
        body := jsonb_build_object('sender', jsonb_build_object('name', 'Wodia', 'email', snd), 'to', jsonb_build_array(jsonb_build_object('email', b.email)),
                                   'subject', 'Tu informe de ' || meses[extract(month from v_mes)::int] || ' · ' || b.nombre, 'htmlContent', html),
        headers := jsonb_build_object('api-key', k, 'Content-Type', 'application/json', 'Accept', 'application/json')
      ) into req;
      update public.informes_mes set peticion = req where box_id = b.id and mes = v_mes;
      n := n + 1;
    exception when others then
      update public.informes_mes set error = left(sqlerrm, 300) where box_id = b.id and mes = v_mes;
    end;
  end loop;
  return n;
end $$;
revoke execute on function public.informe_datos(uuid, date) from public, anon, authenticated;
revoke execute on function public.informe_cambio(numeric, numeric, boolean, boolean, text) from public, anon, authenticated;
revoke execute on function public.informe_num(numeric) from public, anon, authenticated;
revoke execute on function public.informe_html(uuid, date) from public, anon, authenticated;
revoke execute on function public.informes_enviar(timestamptz) from public, anon, authenticated;

-- ---------- 64. Planes de varias semanas (para quien entrena por libre) ----------
-- Los escribe Wodia (el administrador). Quien entrena por libre con cuenta empieza uno, elige qué días entrena
-- y los entrenos se apuntan en su diario. Con Wodia Plus encendido: uno gratis y los demás con Plus.
create table if not exists public.planes (
  id         uuid primary key default gen_random_uuid(),
  titulo     text not null check (char_length(titulo) between 1 and 60),
  texto      text not null default '' check (char_length(texto) <= 1000),          -- para quién es y qué consigues
  categoria  text not null default 'crossfit' check (char_length(categoria) between 1 and 30),
  nivel      text not null default 'empezar' check (nivel in ('empezar', 'experiencia', 'todos')),
  semanas    smallint not null check (semanas between 1 and 26),
  dias       smallint not null check (dias between 1 and 7),                        -- entrenos por semana
  minutos    text not null default '' check (char_length(minutos) <= 20),
  material   text not null default '' check (char_length(material) <= 400),
  fases      jsonb not null default '[]'::jsonb check (jsonb_typeof(fases) = 'array' and jsonb_array_length(fases) <= 12),  -- [{s: '1-2', t, d}]
  orden      smallint not null default 0,
  publicado  boolean not null default false,
  creado     timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create table if not exists public.plan_sesiones (
  plan_id uuid not null references public.planes(id) on delete cascade,
  semana  smallint not null check (semana between 1 and 26),
  dia     smallint not null check (dia between 1 and 7),
  sesion  jsonb not null check (jsonb_typeof(sesion) = 'object' and octet_length(sesion::text) < 60000),
  primary key (plan_id, semana, dia)
);
-- el plan de cada persona: cuándo empezó, qué días entrena y si es su plan gratis
create table if not exists public.planes_usuario (
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.planes(id) on delete cascade,
  inicio  date not null,
  dias    smallint[] not null check (cardinality(dias) between 1 and 7 and dias <@ array[1,2,3,4,5,6,7]::smallint[]),
  estado  text not null default 'activo' check (estado in ('activo', 'acabado', 'dejado')),
  gratis  boolean not null default false,
  creado  timestamptz not null default now(),
  primary key (user_id, plan_id)
);
alter table public.planes enable row level security;
alter table public.plan_sesiones enable row level security;
alter table public.planes_usuario enable row level security;
revoke all on public.planes from anon, authenticated;
revoke all on public.plan_sesiones from anon, authenticated;
revoke all on public.planes_usuario from anon, authenticated;
-- ¿tiene Plus de verdad? (sin contar el box)
create or replace function public.plan_plus(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.plus p where p.user_id = u and (p.hasta is null or p.hasta >= current_date))
$$;
-- ¿entrena por libre? (no es coach ni alumno de ningún box)
create or replace function public.plan_libre(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.miembros m where m.user_id = u and m.rol in ('coach', 'alumno'))
$$;
create or replace function public.plan_meta(p public.planes) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object('id', p.id, 'titulo', p.titulo, 'texto', p.texto, 'categoria', p.categoria, 'nivel', p.nivel, 'semanas', p.semanas,
    'dias', p.dias, 'minutos', p.minutos, 'material', p.material, 'fases', p.fases, 'orden', p.orden, 'publicado', p.publicado,
    'n', (select count(*) from public.plan_sesiones s where s.plan_id = p.id))
$$;
-- La lista: planes publicados (el administrador ve todos), los míos y si me queda el gratis
create or replace function public.planes_ver() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid(); adm boolean := public.es_admin();
begin
  if u is null then raise exception 'sin_sesion'; end if;
  return jsonb_build_object(
    'planes', (select coalesce(jsonb_agg(public.plan_meta(p) order by p.orden, p.titulo), '[]'::jsonb) from public.planes p where p.publicado or adm),
    'mios', (select coalesce(jsonb_agg(jsonb_build_object('plan_id', x.plan_id, 'inicio', x.inicio, 'dias', x.dias, 'estado', x.estado, 'gratis', x.gratis)), '[]'::jsonb)
               from public.planes_usuario x where x.user_id = u),
    'plus', public.plan_plus(u), 'activo', public.plus_activo(), 'libre', public.plan_libre(u),
    'gratis', (select x.plan_id from public.planes_usuario x where x.user_id = u and x.gratis limit 1));
end $$;
-- Empezar un plan: devuelve sus entrenos en orden para apuntarlos en el diario
create or replace function public.plan_empezar(p_plan uuid, p_inicio date, p_dias smallint[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); p public.planes; gr uuid; es_gratis boolean := false; hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if u is null then raise exception 'sin_sesion'; end if;
  select * into p from public.planes where id = p_plan;
  if p.id is null or not (p.publicado or public.es_admin()) then raise exception 'plan_no_existe'; end if;
  if not public.plan_libre(u) and not public.es_admin() then raise exception 'solo_libre'; end if;
  if p_inicio is null or p_inicio < hoy - 1 or p_inicio > hoy + 60 then raise exception 'fecha_no_valida'; end if;
  if p_dias is null or cardinality(p_dias) <> p.dias or not (p_dias <@ array[1,2,3,4,5,6,7]::smallint[])
     or (select count(distinct d) from unnest(p_dias) d) <> p.dias then raise exception 'dias_no_validos'; end if;
  if exists (select 1 from public.planes_usuario x where x.user_id = u and x.estado = 'activo' and x.plan_id <> p_plan) then raise exception 'otro_plan'; end if;
  if public.plus_activo() and not public.plan_plus(u) and not public.es_admin() then
    select x.plan_id into gr from public.planes_usuario x where x.user_id = u and x.gratis limit 1;
    if gr is not null and gr <> p_plan then raise exception 'plan_plus'; end if;
    es_gratis := true;
  end if;
  insert into public.planes_usuario (user_id, plan_id, inicio, dias, estado, gratis) values (u, p_plan, p_inicio, p_dias, 'activo', es_gratis)
    on conflict (user_id, plan_id) do update set inicio = excluded.inicio, dias = excluded.dias, estado = 'activo', gratis = public.planes_usuario.gratis or excluded.gratis, creado = now();
  return jsonb_build_object('plan', public.plan_meta(p), 'gratis', es_gratis,
    'sesiones', (select coalesce(jsonb_agg(jsonb_build_object('s', s.semana, 'd', s.dia, 'sesion', s.sesion) order by s.semana, s.dia), '[]'::jsonb)
                   from public.plan_sesiones s where s.plan_id = p_plan));
end $$;
-- Dejar o acabar un plan
create or replace function public.plan_estado(p_plan uuid, p_estado text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if p_estado not in ('acabado', 'dejado') then raise exception 'estado_no_valido'; end if;
  update public.planes_usuario set estado = p_estado where user_id = auth.uid() and plan_id = p_plan;
end $$;
-- Administrador: ver un plan con todos sus entrenos, guardarlo, guardar un entreno y borrar
create or replace function public.plan_admin_ver(p_plan uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p public.planes;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  select * into p from public.planes where id = p_plan;
  if p.id is null then raise exception 'plan_no_existe'; end if;
  return jsonb_build_object('plan', public.plan_meta(p),
    'sesiones', (select coalesce(jsonb_agg(jsonb_build_object('s', s.semana, 'd', s.dia, 'sesion', s.sesion) order by s.semana, s.dia), '[]'::jsonb)
                   from public.plan_sesiones s where s.plan_id = p_plan),
    'siguen', (select count(*) from public.planes_usuario x where x.plan_id = p_plan and x.estado = 'activo'));
end $$;
create or replace function public.plan_admin_guardar(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare i uuid := nullif(p->>'id', '')::uuid;
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if i is null then
    insert into public.planes (titulo, texto, categoria, nivel, semanas, dias, minutos, material, fases, orden, publicado)
    values (btrim(p->>'titulo'), coalesce(p->>'texto', ''), coalesce(nullif(p->>'categoria', ''), 'crossfit'), coalesce(nullif(p->>'nivel', ''), 'empezar'),
            (p->>'semanas')::smallint, (p->>'dias')::smallint, coalesce(p->>'minutos', ''), coalesce(p->>'material', ''), coalesce(p->'fases', '[]'::jsonb),
            coalesce((p->>'orden')::smallint, 0), coalesce((p->>'publicado')::boolean, false))
    returning id into i;
  else
    update public.planes set titulo = btrim(p->>'titulo'), texto = coalesce(p->>'texto', ''), categoria = coalesce(nullif(p->>'categoria', ''), 'crossfit'),
      nivel = coalesce(nullif(p->>'nivel', ''), 'empezar'), semanas = (p->>'semanas')::smallint, dias = (p->>'dias')::smallint, minutos = coalesce(p->>'minutos', ''),
      material = coalesce(p->>'material', ''), fases = coalesce(p->'fases', '[]'::jsonb), orden = coalesce((p->>'orden')::smallint, 0),
      publicado = coalesce((p->>'publicado')::boolean, false), actualizado = now()
     where id = i;
    if not found then raise exception 'plan_no_existe'; end if;
    -- si cambian las semanas o los días, se quitan los entrenos que ya no caben
    delete from public.plan_sesiones s where s.plan_id = i and (s.semana > (p->>'semanas')::int or s.dia > (p->>'dias')::int);
  end if;
  return i;
end $$;
create or replace function public.plan_admin_sesion(p_plan uuid, p_semana smallint, p_dia smallint, p_sesion jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  if p_sesion is null then
    delete from public.plan_sesiones where plan_id = p_plan and semana = p_semana and dia = p_dia;
  else
    insert into public.plan_sesiones (plan_id, semana, dia, sesion) values (p_plan, p_semana, p_dia, p_sesion)
      on conflict (plan_id, semana, dia) do update set sesion = excluded.sesion;
  end if;
  update public.planes set actualizado = now() where id = p_plan;
end $$;
create or replace function public.plan_admin_borrar(p_plan uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.es_admin() then raise exception 'solo_admin'; end if;
  delete from public.planes where id = p_plan;
end $$;
revoke execute on function public.plan_plus(uuid) from public, anon, authenticated;
revoke execute on function public.plan_libre(uuid) from public, anon, authenticated;
revoke execute on function public.plan_meta(public.planes) from public, anon, authenticated;
revoke execute on function public.planes_ver() from public, anon;
revoke execute on function public.plan_empezar(uuid, date, smallint[]) from public, anon;
revoke execute on function public.plan_estado(uuid, text) from public, anon;
revoke execute on function public.plan_admin_ver(uuid) from public, anon;
revoke execute on function public.plan_admin_guardar(jsonb) from public, anon;
revoke execute on function public.plan_admin_sesion(uuid, smallint, smallint, jsonb) from public, anon;
revoke execute on function public.plan_admin_borrar(uuid) from public, anon;
grant execute on function public.planes_ver() to authenticated;
grant execute on function public.plan_empezar(uuid, date, smallint[]) to authenticated;
grant execute on function public.plan_estado(uuid, text) to authenticated;
grant execute on function public.plan_admin_ver(uuid) to authenticated;
grant execute on function public.plan_admin_guardar(jsonb) to authenticated;
grant execute on function public.plan_admin_sesion(uuid, smallint, smallint, jsonb) to authenticated;
grant execute on function public.plan_admin_borrar(uuid) to authenticated;

-- ---------- 65. Menos datos: las fotos de los compañeros solo se mandan si el móvil no las tiene ya ----------
-- El móvil guarda las fotos que ya ha visto y manda en p_tengo { "user_id": "versión" }.
-- La versión son 12 letras del md5 de la foto: si coincide, la foto no se vuelve a mandar.
-- perfiles_box sigue igual para quien tenga una versión antigua de la app.
create or replace function public.perfiles_box2(p_box uuid, p_tengo jsonb default '{}'::jsonb) returns json
language plpgsql stable security definer set search_path = public as $$
declare j json; coach boolean := public.es_coach(p_box); miembro boolean := public.es_miembro(p_box);
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if p_tengo is null or jsonb_typeof(p_tengo) <> 'object' then p_tengo := '{}'::jsonb; end if;
  select coalesce(json_agg(json_build_object(
      'user_id', m.user_id, 'rol', m.rol,
      'nombre', coalesce(nullif(trim(p.nombre), ''), m.nombre),
      'inicial', upper(left(trim(coalesce(p.apellidos, '')), 1)),
      'apellidos', case when coach or m.user_id = auth.uid() then coalesce(p.apellidos, '') else null end,
      'sexo', coalesce(p.sexo, ''),
      'fv', f.v,
      'foto', case when f.v is not null and (p_tengo ->> m.user_id::text) = f.v then null else p.foto end)), '[]'::json) into j
  from public.miembros m left join public.perfiles p on p.user_id = m.user_id
  cross join lateral (select case when p.foto is null then null else left(md5(p.foto), 12) end as v) f
  where m.box_id = p_box
    and (m.user_id = auth.uid() or (miembro and (m.rol <> 'pendiente' or coach)));
  return j;
end $$;

-- ---------- 66. Los datos del box (nombre, código, información, colores y logo): solo la cuenta del box ----------
-- Antes, si el box no tenía cuenta del box, los cambiaban sus coachs. Ahora solo la cuenta del box (y el administrador).
-- Los retos siguen como en el 57 (si el box no tiene cuenta del box, los crean sus coachs).
create or replace function public.puede_cambiar_box(p_box uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_admin() or (public.es_coach(p_box) and coalesce((select p.cuenta_box from public.perfiles p where p.user_id = auth.uid()), false));
$$;
revoke execute on function public.puede_cambiar_box(uuid) from public, anon, authenticated;
create or replace function public.editar_box(p_box uuid, p_nombre text, p_codigo text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c text := public.wodia_codigo(p_codigo);
begin
  if not public.puede_cambiar_box(p_box) then
    if public.es_coach(p_box) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then raise exception 'nombre_box_corto'; end if;
  if c !~ '^[A-Z0-9]{5,20}$' then raise exception 'codigo_no_valido'; end if;
  if exists (select 1 from public.boxes where codigo = c and id <> p_box) then raise exception 'codigo_ocupado'; end if;
  update public.boxes set nombre = left(trim(p_nombre), 60), codigo = c where id = p_box returning * into b;
  return b;
end $$;
create or replace function public.box_info(p_box uuid, p_direccion text, p_telefono text, p_whatsapp text, p_instagram text, p_web text, p_normas text,
  p_tiktok text default null, p_facebook text default null, p_youtube text default null)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes;
begin
  if not public.puede_cambiar_box(p_box) then
    if public.es_coach(p_box) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  if char_length(coalesce(p_direccion, '')) > 200 or char_length(coalesce(p_telefono, '')) > 30 or char_length(coalesce(p_whatsapp, '')) > 30
     or char_length(coalesce(p_instagram, '')) > 100 or char_length(coalesce(p_web, '')) > 200 or char_length(coalesce(p_normas, '')) > 1500
     or char_length(coalesce(p_tiktok, '')) > 200 or char_length(coalesce(p_facebook, '')) > 200 or char_length(coalesce(p_youtube, '')) > 200 then raise exception 'info_larga'; end if;
  if coalesce(p_telefono, '') !~ '^[0-9 +()./-]*$' or coalesce(p_whatsapp, '') !~ '^[0-9 +()./-]*$' then raise exception 'telefono_no_valido'; end if;
  if concat_ws(' ', p_web, p_instagram, p_tiktok, p_facebook, p_youtube) ~* '(^|\s)(javascript|data|vbscript|file):' then raise exception 'web_no_valida'; end if;
  update public.boxes set direccion = nullif(btrim(p_direccion), ''), telefono = nullif(btrim(p_telefono), ''), whatsapp = nullif(btrim(p_whatsapp), ''),
         instagram = nullif(btrim(p_instagram), ''), web = nullif(btrim(p_web), ''), normas = nullif(btrim(p_normas), ''),
         tiktok = case when p_tiktok is null then tiktok else nullif(btrim(p_tiktok), '') end,
         facebook = case when p_facebook is null then facebook else nullif(btrim(p_facebook), '') end,
         youtube = case when p_youtube is null then youtube else nullif(btrim(p_youtube), '') end
  where id = p_box returning * into b;
  return b;
end $$;
create or replace function public.box_colores(p_box uuid, p_color1 text, p_color2 text, p_logo text)
returns public.boxes language plpgsql security definer set search_path = public as $$
declare b public.boxes; c1 text := lower(nullif(btrim(coalesce(p_color1, '')), '')); c2 text := lower(nullif(btrim(coalesce(p_color2, '')), ''));
  lg text := nullif(btrim(coalesce(p_logo, '')), '');
begin
  if not public.puede_cambiar_box(p_box) then
    if public.es_coach(p_box) then raise exception 'solo_cuenta_box'; end if;
    raise exception 'solo_coach';
  end if;
  if (c1 is not null and c1 !~ '^#[0-9a-f]{6}$') or (c2 is not null and c2 !~ '^#[0-9a-f]{6}$') then raise exception 'color_no_valido'; end if;
  if c2 is not null and c1 is null then raise exception 'color_no_valido'; end if;
  if lg is not null and (char_length(lg) >= 60000 or lg !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$') then raise exception 'logo_no_valido'; end if;
  update public.boxes set color1 = c1, color2 = c2, logo = lg where id = p_box returning * into b;
  if not found then raise exception 'box_no_existe'; end if;
  return b;
end $$;

-- ---------- 6. Solo las personas con sesión iniciada pueden usar las acciones ----------
do $$
declare f text;
begin
  foreach f in array array[
    'public.mi_email()', 'public.es_admin()', 'public.es_miembro(uuid)', 'public.en_box(uuid)', 'public.es_coach(uuid)',
    'public.soy_admin()', 'public.reclamar()', 'public.crear_box(text, text, text)', 'public.admin_invitar_coach(uuid, text)',
    'public.admin_quitar_invitacion(uuid, text)', 'public.admin_boxes()', 'public.admin_resumen()', 'public.actividad_hoy()', 'public.unirse_box(text, text)',
    'public.aceptar_miembro(uuid, uuid)', 'public.mi_nombre(uuid, text)', 'public.perfiles_box(uuid)', 'public.quitar_miembro(uuid, uuid)', 'public.editar_box(uuid, text, text)', 'public.box_info(uuid, text, text, text, text, text, text, text, text, text)', 'public.clase_coach_poner(uuid, date, uuid)', 'public.clase_coach_quitar(uuid, date)',
    'public.individual_enviar(uuid, uuid[], date, jsonb)', 'public.individual_editar(uuid, jsonb)', 'public.individual_dia(uuid, date)', 'public.individual_borrar(uuid)',
    'public.individual_resultado(uuid, integer, text, boolean)', 'public.individual_hecho(uuid, boolean)',
    'public.borrador_guardar(uuid, text, text, date, jsonb, uuid)', 'public.borrador_borrar(uuid, text)', 'public.borrador_publicar(uuid, text)',
    'public.reservar(uuid, date)', 'public.cancelar_reserva(uuid, date)', 'public.coach_quitar_reserva(uuid, date, uuid)',
    'public.box_ajustes(uuid, integer)', 'public.reserva_apertura(date)', 'public.clase_inicio(date, time without time zone)',
    'public.push_guardar(text, text, text)', 'public.push_quitar(text)', 'public.notif_leidas()', 'public.anuncio_visto(uuid)',
    'public.anuncios_box(uuid)', 'public.anuncio_guardar(uuid, uuid, text, text, date, text, timestamp with time zone, text)', 'public.anuncio_borrar(uuid)',
    'public.chat_enviar(uuid, uuid, text)', 'public.chat_borrar(bigint)', 'public.chat_leer(uuid)', 'public.chat_atendido(uuid)',
    'public.chat_ver(uuid, bigint, timestamp with time zone, bigint)', 'public.chat_lista(uuid)', 'public.chat_resumen(uuid)',
    'public.comp_guardar(uuid, text, date, date, boolean, text, text[], text, text, text, text, boolean)', 'public.comp_borrar(uuid)', 'public.comp_clic(uuid)', 'public.comp_stats()',
    'public.tienda_guardar(uuid, text, text, text, boolean, text, text, boolean)', 'public.tienda_destacar(uuid, boolean)', 'public.tienda_borrar(uuid)', 'public.tienda_clic(uuid)', 'public.tienda_stats()',
    'public.lista_ver(uuid, uuid, date)', 'public.lista_marcar(uuid, uuid, date, uuid, boolean)', 'public.lista_guardar(uuid, uuid, date, jsonb)', 'public.lista_todos(uuid, uuid, date)', 'public.inactivos(uuid)', 'public.progreso(uuid, uuid)',
    'public.box_activo(uuid)', 'public.admin_cuentas()', 'public.admin_borrar_cuenta(uuid, text)', 'public.admin_pausar_box(uuid, boolean)', 'public.admin_borrar_box(uuid, text)',
    'public.duda_enviar(text)', 'public.mis_dudas()', 'public.admin_dudas()', 'public.admin_duda_leida(bigint, boolean)', 'public.admin_duda_responder(bigint, text)', 'public.admin_duda_borrar(bigint)',
    'public.ej_clave(text)', 'public.ej_nuevo_avisar(jsonb, text, uuid)', 'public.admin_ej_nuevos()', 'public.admin_ej_estado(bigint, text)', 'public.admin_ej_anadido(bigint, text)',
    'public.oculto_clases(uuid)', 'public.reservas_box(uuid, date, date)',
    'public.box_colores(uuid, text, text, text)',
    'public.tarifa_guardar(uuid, uuid, text, numeric, smallint[], jsonb, integer, text, uuid[], text, integer, integer)', 'public.bono_cargar(uuid, uuid, numeric)', 'public.box_matricula(uuid, numeric)', 'public.matricula_pagar(uuid, uuid, numeric)', 'public.tarifa_borrar(uuid)', 'public.alumno_tarifa_poner(uuid, uuid, uuid, date)',
    'public.pago_marcar(uuid, uuid, date, numeric)', 'public.tarifas_alumnos(uuid)', 'public.mi_tarifa(uuid)',
    'public.pagos_historial(uuid, uuid)', 'public.pagos_antiguos(uuid)', 'public.pagos_borrar_antiguo(uuid, uuid)', 'public.pago_estado(date)', 'public.tarifa_franjas_ok(jsonb)',
    'public.plus_estado()', 'public.plus_admin_activar(boolean)', 'public.plus_admin_precios(numeric, numeric)', 'public.plus_admin_lista()', 'public.plus_admin_dar(text, date, text)', 'public.plus_admin_quitar(text)',
    'public.peticion_enviar(text, text, text, text, text)', 'public.mis_peticiones()', 'public.admin_peticiones()', 'public.admin_peticion_atendida(bigint, boolean)', 'public.admin_peticion_borrar(bigint)',
    'public.resumen_ano(uuid, integer)', 'public.perfiles_box2(uuid, jsonb)'
  ] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- Listo. Si ves «Success. No rows returned», está todo instalado.
