-- DLSL Registrar Queueing System
-- Migration: 0002_multi_window_dispatch.sql
-- Adds Windows 1-4 support to the single unified queue with atomic conflict prevention
-- so two windows can never claim the same ticket.

-- 1. Add serving_window column to public.queue_tickets (zero PII)
alter table public.queue_tickets
  add column if not exists serving_window smallint
  check (serving_window is null or (serving_window between 1 and 4));

-- Enforce at most one actively serving ticket per window per day
create unique index if not exists idx_queue_tickets_one_serving_per_window
  on public.queue_tickets (service_date, serving_window)
  where status = 'serving' and serving_window is not null;

-- 2. Replace call_next_ticket to accept p_window (1..4) and serialize across all windows
drop function if exists public.call_next_ticket(boolean);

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
  v_next_id uuid;
  v_ticket public.queue_tickets%rowtype;
  v_student_name text;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  if p_window is null or p_window < 1 or p_window > 4 then
    raise exception 'Window must be between 1 and 4' using errcode = '22023';
  end if;

  -- Serialize all window dispatches for today so two windows never grab the same ticket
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

grant execute on function public.call_next_ticket(integer, boolean) to authenticated;

-- 3. Replace update_ticket_status with explicit conflict guard when another window already claimed a ticket
drop function if exists public.update_ticket_status(uuid, text);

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
    if p_window is null or p_window < 1 or p_window > 4 then
      raise exception 'Select a valid window (1 to 4) before calling a ticket' using errcode = '22023';
    end if;

    if v_existing.status = 'serving' and v_existing.serving_window is not null and v_existing.serving_window <> p_window then
      raise exception 'Ticket % is already being served at Window %.', v_existing.ticket_code, v_existing.serving_window
        using errcode = 'P0001';
    end if;

    if v_existing.status <> 'waiting' and v_existing.status <> 'serving' then
      raise exception 'Ticket % is already %.', v_existing.ticket_code, replace(v_existing.status, '_', ' ')
        using errcode = 'P0001';
    end if;

    -- Complete only this window's previous active ticket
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

grant execute on function public.update_ticket_status(uuid, text, integer) to authenticated;
