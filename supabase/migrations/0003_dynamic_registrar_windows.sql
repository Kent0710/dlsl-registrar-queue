-- DLSL Registrar Queueing System
-- Migration: 0003_dynamic_registrar_windows.sql
-- Dynamic registrar windows: admins can toggle windows Open/Offline or add new windows,
-- and students only see currently open windows in real time.

-- 1. Registrar Windows Table (Zero PII — safe for public SELECT and Realtime)
create table if not exists public.registrar_windows (
  window_number smallint primary key check (window_number between 1 and 12),
  label text not null check (char_length(trim(label)) between 2 and 40),
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_registrar_windows_updated_at on public.registrar_windows;
create trigger trg_registrar_windows_updated_at
  before update on public.registrar_windows
  for each row
  execute function public.set_updated_at();

alter table public.registrar_windows enable row level security;

drop policy if exists "Public can view registrar windows" on public.registrar_windows;
create policy "Public can view registrar windows"
  on public.registrar_windows
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can manage registrar windows" on public.registrar_windows;
create policy "Admins can manage registrar windows"
  on public.registrar_windows
  for all
  to authenticated
  using (public.is_registrar_admin())
  with check (public.is_registrar_admin());

-- Seed default Windows 1-4 (Windows 1 & 2 open by default; 3 & 4 ready to toggle on)
insert into public.registrar_windows (window_number, label, is_open)
values
  (1, 'Window 1', true),
  (2, 'Window 2', true),
  (3, 'Window 3', false),
  (4, 'Window 4', false)
on conflict (window_number) do nothing;

-- 2. Relax serving_window check on queue_tickets from 1..4 to 1..12
alter table public.queue_tickets
  drop constraint if exists queue_tickets_serving_window_check;

alter table public.queue_tickets
  add constraint queue_tickets_serving_window_check
  check (serving_window is null or (serving_window between 1 and 12));

-- 3. Admin RPC: Toggle Window Open / Offline
create or replace function public.set_window_open(p_window integer, p_is_open boolean)
returns public.registrar_windows
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := public.manila_today();
  v_active_exists boolean;
  v_row public.registrar_windows%rowtype;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  if not p_is_open then
    select exists (
      select 1
        from public.queue_tickets qt
       where qt.service_date = v_today
         and qt.status = 'serving'
         and qt.serving_window = p_window
    ) into v_active_exists;

    if v_active_exists then
      raise exception 'Complete or mark no-show for the active student at Window % before closing it.', p_window
        using errcode = 'P0001';
    end if;
  end if;

  update public.registrar_windows rw
     set is_open = p_is_open
   where rw.window_number = p_window
   returning rw.* into v_row;

  if v_row.window_number is null then
    raise exception 'Window % does not exist.', p_window using errcode = 'P0002';
  end if;

  return v_row;
end;
$$;

grant execute on function public.set_window_open(integer, boolean) to authenticated;

-- 4. Admin RPC: Add Next Registrar Window (up to 12)
create or replace function public.add_registrar_window()
returns public.registrar_windows
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next smallint;
  v_row public.registrar_windows%rowtype;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  select coalesce(max(rw.window_number), 0) + 1
    into v_next
    from public.registrar_windows rw;

  if v_next > 12 then
    raise exception 'Maximum of 12 registrar windows reached.' using errcode = '22023';
  end if;

  insert into public.registrar_windows (window_number, label, is_open)
  values (v_next, 'Window ' || v_next::text, true)
  returning * into v_row;

  return v_row;
end;
$$;

grant execute on function public.add_registrar_window() to authenticated;

-- 5. Update call_next_ticket to validate against open registrar_windows
create or replace function public.call_next_ticket(
  p_window integer default 1,
  p_complete_current boolean default true
)
returns table (
  id uuid,
  service_date date,
  queue_number integer,
  ticket_code text,
  status text,
  serving_window smallint,
  call_count integer,
  last_called_at timestamptz,
  created_at timestamptz,
  student_name text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := public.manila_today();
  v_window_open boolean;
  v_next_id uuid;
  v_ticket public.queue_tickets%rowtype;
  v_student_name text;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  select rw.is_open
    into v_window_open
    from public.registrar_windows rw
   where rw.window_number = p_window;

  if v_window_open is distinct from true then
    raise exception 'Window % is currently offline. Set it to Open before calling students.', p_window
      using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('dlsl_registrar_queue_' || v_today::text));

  if p_complete_current then
    update public.queue_tickets as qt
       set status = 'completed',
           completed_at = now()
     where qt.service_date = v_today
       and qt.status = 'serving'
       and (qt.serving_window = p_window or qt.serving_window is null);
  end if;

  select qt.id
    into v_next_id
    from public.queue_tickets qt
   where qt.service_date = v_today
     and qt.status = 'waiting'
   order by qt.queue_number asc
   limit 1
   for update skip locked;

  if v_next_id is null then
    return;
  end if;

  update public.queue_tickets as qt
     set status = 'serving',
         serving_window = p_window::smallint,
         call_count = qt.call_count + 1,
         last_called_at = now()
   where qt.id = v_next_id
   returning qt.* into v_ticket;

  select qts.student_name
    into v_student_name
    from public.queue_ticket_students qts
   where qts.ticket_id = v_ticket.id;

  return query
  select
    v_ticket.id,
    v_ticket.service_date,
    v_ticket.queue_number,
    v_ticket.ticket_code,
    v_ticket.status,
    v_ticket.serving_window,
    v_ticket.call_count,
    v_ticket.last_called_at,
    v_ticket.created_at,
    coalesce(v_student_name, '');
end;
$$;

-- 6. Update update_ticket_status to validate against open registrar_windows (1..12)
create or replace function public.update_ticket_status(
  p_ticket_id uuid,
  p_status text,
  p_window integer default null
)
returns public.queue_tickets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := public.manila_today();
  v_window_open boolean;
  v_existing public.queue_tickets%rowtype;
  v_ticket public.queue_tickets%rowtype;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  if p_status not in ('waiting', 'serving', 'completed', 'no_show', 'cancelled') then
    raise exception 'Invalid ticket status: %', p_status using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('dlsl_registrar_queue_' || v_today::text));

  select *
    into v_existing
    from public.queue_tickets qt
   where qt.id = p_ticket_id
   for update;

  if v_existing.id is null then
    raise exception 'Ticket not found' using errcode = 'P0002';
  end if;

  if p_status = 'serving' then
    select rw.is_open
      into v_window_open
      from public.registrar_windows rw
     where rw.window_number = p_window;

    if v_window_open is distinct from true then
      raise exception 'Window % is currently offline. Set it to Open before calling students.', p_window
        using errcode = 'P0001';
    end if;

    if v_existing.status = 'serving' and v_existing.serving_window is not null and v_existing.serving_window <> p_window then
      raise exception 'Ticket % is already being served at Window %.', v_existing.ticket_code, v_existing.serving_window
        using errcode = 'P0001';
    end if;

    if v_existing.status <> 'waiting' and v_existing.status <> 'serving' then
      raise exception 'Ticket % is already %.', v_existing.ticket_code, replace(v_existing.status, '_', ' ')
        using errcode = 'P0001';
    end if;

    update public.queue_tickets as qt
       set status = 'completed',
           completed_at = now()
     where qt.service_date = v_today
       and qt.status = 'serving'
       and qt.serving_window = p_window
       and qt.id <> p_ticket_id;
  end if;

  update public.queue_tickets as qt
     set status = p_status,
         serving_window = case
           when p_status = 'serving' then p_window::smallint
           when p_status = 'waiting' then null
           else qt.serving_window
         end,
         call_count = case when p_status = 'serving' then qt.call_count + 1 else qt.call_count end,
         last_called_at = case when p_status = 'serving' then now() else qt.last_called_at end,
         completed_at = case when p_status in ('completed', 'no_show', 'cancelled') then now() else null end
   where qt.id = p_ticket_id
   returning qt.* into v_ticket;

  return v_ticket;
end;
$$;

-- 7. Add registrar_windows to Realtime publication
alter table public.registrar_windows replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'registrar_windows'
  ) then
    alter publication supabase_realtime add table public.registrar_windows;
  end if;
end $$;
