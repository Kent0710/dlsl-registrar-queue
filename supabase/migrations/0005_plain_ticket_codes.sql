-- DLSL Registrar Queueing System
-- Migration: 0005_plain_ticket_codes.sql
-- Removes leading zero padding from queue ticket codes (1, 2, 3 instead of 001, 002, 003).

alter table public.queue_tickets
  drop constraint if exists queue_tickets_ticket_code_check;

alter table public.queue_tickets
  add constraint queue_tickets_ticket_code_check
  check (char_length(ticket_code) between 1 and 8);

update public.queue_tickets
   set ticket_code = queue_number::text
 where ticket_code <> queue_number::text;

create or replace function public.enqueue_student(p_student_name text)
returns table (
  id uuid,
  service_date date,
  queue_number integer,
  ticket_code text,
  status text,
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
  v_clean_name text := regexp_replace(trim(coalesce(p_student_name, '')), '\s+', ' ', 'g');
  v_next_number integer;
  v_ticket_code text;
  v_ticket public.queue_tickets%rowtype;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  if char_length(v_clean_name) < 2 or char_length(v_clean_name) > 120 then
    raise exception 'Student name must be between 2 and 120 characters' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('dlsl_registrar_queue_' || v_today::text));

  select coalesce(max(qt.queue_number), 0) + 1
    into v_next_number
    from public.queue_tickets qt
   where qt.service_date = v_today;

  v_ticket_code := v_next_number::text;

  insert into public.queue_tickets (service_date, queue_number, ticket_code, status)
  values (v_today, v_next_number, v_ticket_code, 'waiting')
  returning * into v_ticket;

  insert into public.queue_ticket_students (ticket_id, student_name, created_by)
  values (v_ticket.id, v_clean_name, auth.uid());

  return query
  select
    v_ticket.id,
    v_ticket.service_date,
    v_ticket.queue_number,
    v_ticket.ticket_code,
    v_ticket.status,
    v_ticket.call_count,
    v_ticket.last_called_at,
    v_ticket.created_at,
    v_clean_name;
end;
$$;
