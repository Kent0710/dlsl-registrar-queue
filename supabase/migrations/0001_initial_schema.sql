-- DLSL Registrar Queueing System
-- Migration: 0001_initial_schema.sql
-- DPA-compliant two-table architecture with strict Row Level Security (RLS),
-- advisory-locked atomic queue RPCs, and Realtime publication on public state only.

-- 1. Helper function for Asia/Manila service date
create or replace function public.manila_today()
returns date
language sql
stable
as $$
  select (timezone('Asia/Manila', now()))::date;
$$;

-- 2. Admin Allowlist Table (Registrar Staff)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 2 and 120),
  role text not null default 'registrar' check (role in ('registrar', 'supervisor')),
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

drop policy if exists "Admins can view own profile" on public.admin_users;
create policy "Admins can view own profile"
  on public.admin_users
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 3. Security-definer admin role check
create or replace function public.is_registrar_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

grant execute on function public.is_registrar_admin() to authenticated;

-- 4. Public Queue Tickets Table (Zero PII — safe for public SELECT and Realtime)
create table if not exists public.queue_tickets (
  id uuid primary key default gen_random_uuid(),
  service_date date not null default public.manila_today(),
  queue_number integer not null check (queue_number > 0 and queue_number <= 9999),
  ticket_code text not null check (char_length(ticket_code) between 3 and 8),
  status text not null default 'waiting' check (status in ('waiting', 'serving', 'completed', 'no_show', 'cancelled')),
  call_count integer not null default 0 check (call_count >= 0),
  last_called_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint queue_tickets_service_date_number_key unique (service_date, queue_number),
  constraint queue_tickets_service_date_code_key unique (service_date, ticket_code)
);

create index if not exists idx_queue_tickets_today_status
  on public.queue_tickets (service_date, status, queue_number);

-- Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_queue_tickets_updated_at on public.queue_tickets;
create trigger trg_queue_tickets_updated_at
  before update on public.queue_tickets
  for each row
  execute function public.set_updated_at();

alter table public.queue_tickets enable row level security;

drop policy if exists "Public can view today queue tickets" on public.queue_tickets;
create policy "Public can view today queue tickets"
  on public.queue_tickets
  for select
  to anon, authenticated
  using (service_date = public.manila_today());

drop policy if exists "Admins can insert queue tickets" on public.queue_tickets;
create policy "Admins can insert queue tickets"
  on public.queue_tickets
  for insert
  to authenticated
  with check (public.is_registrar_admin());

drop policy if exists "Admins can update queue tickets" on public.queue_tickets;
create policy "Admins can update queue tickets"
  on public.queue_tickets
  for update
  to authenticated
  using (public.is_registrar_admin())
  with check (public.is_registrar_admin());

drop policy if exists "Admins can delete queue tickets" on public.queue_tickets;
create policy "Admins can delete queue tickets"
  on public.queue_tickets
  for delete
  to authenticated
  using (public.is_registrar_admin());

-- 5. Private Student PII Table (Strictly Admin-Only — Philippine DPA Compliance)
create table if not exists public.queue_ticket_students (
  ticket_id uuid primary key references public.queue_tickets(id) on delete cascade,
  student_name text not null check (char_length(trim(student_name)) between 2 and 120),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.queue_ticket_students enable row level security;

drop policy if exists "Admins can manage student PII" on public.queue_ticket_students;
create policy "Admins can manage student PII"
  on public.queue_ticket_students
  for all
  to authenticated
  using (public.is_registrar_admin())
  with check (public.is_registrar_admin());

-- 6. Atomic RPC: Enqueue Student (Information Desk)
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

  -- Serialize daily queue number generation to prevent concurrent collisions
  perform pg_advisory_xact_lock(hashtext('dlsl_registrar_queue_' || v_today::text));

  select coalesce(max(qt.queue_number), 0) + 1
    into v_next_number
    from public.queue_tickets qt
   where qt.service_date = v_today;

  v_ticket_code := lpad(v_next_number::text, 3, '0');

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

grant execute on function public.enqueue_student(text) to authenticated;

-- 7. Atomic RPC: Call Next Waiting Ticket
create or replace function public.call_next_ticket(p_complete_current boolean default true)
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
  v_next_id uuid;
  v_ticket public.queue_tickets%rowtype;
  v_student_name text;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('dlsl_registrar_queue_' || v_today::text));

  if p_complete_current then
    update public.queue_tickets as qt
       set status = 'completed',
           completed_at = now()
     where qt.service_date = v_today
       and qt.status = 'serving';
  end if;

  select qt.id
    into v_next_id
    from public.queue_tickets qt
   where qt.service_date = v_today
     and qt.status = 'waiting'
   order by qt.queue_number asc
   limit 1;

  if v_next_id is null then
    return;
  end if;

  update public.queue_tickets as qt
     set status = 'serving',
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
    v_ticket.call_count,
    v_ticket.last_called_at,
    v_ticket.created_at,
    coalesce(v_student_name, '');
end;
$$;

grant execute on function public.call_next_ticket(boolean) to authenticated;

-- 8. Atomic RPC: Recall Currently Serving Ticket (Re-triggers Realtime Student Alert)
create or replace function public.recall_ticket(p_ticket_id uuid)
returns public.queue_tickets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ticket public.queue_tickets%rowtype;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  update public.queue_tickets
     set call_count = call_count + 1,
         last_called_at = now()
   where id = p_ticket_id
     and status = 'serving'
   returning * into v_ticket;

  if v_ticket.id is null then
    raise exception 'Ticket is not currently being served' using errcode = 'P0002';
  end if;

  return v_ticket;
end;
$$;

grant execute on function public.recall_ticket(uuid) to authenticated;

-- 9. Atomic RPC: Update Ticket Status
create or replace function public.update_ticket_status(p_ticket_id uuid, p_status text)
returns public.queue_tickets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := public.manila_today();
  v_ticket public.queue_tickets%rowtype;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  if p_status not in ('waiting', 'serving', 'completed', 'no_show', 'cancelled') then
    raise exception 'Invalid ticket status: %', p_status using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('dlsl_registrar_queue_' || v_today::text));

  if p_status = 'serving' then
    update public.queue_tickets
       set status = 'completed',
           completed_at = now()
     where service_date = v_today
       and status = 'serving'
       and id <> p_ticket_id;
  end if;

  update public.queue_tickets
     set status = p_status,
         call_count = case when p_status = 'serving' then call_count + 1 else call_count end,
         last_called_at = case when p_status = 'serving' then now() else last_called_at end,
         completed_at = case when p_status in ('completed', 'no_show', 'cancelled') then now() else null end
   where id = p_ticket_id
   returning * into v_ticket;

  if v_ticket.id is null then
    raise exception 'Ticket not found' using errcode = 'P0002';
  end if;

  return v_ticket;
end;
$$;

grant execute on function public.update_ticket_status(uuid, text) to authenticated;

-- 10. Realtime Publication Setup (ONLY public.queue_tickets — NEVER queue_ticket_students)
alter table public.queue_tickets replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'queue_tickets'
  ) then
    alter publication supabase_realtime add table public.queue_tickets;
  end if;
end $$;
