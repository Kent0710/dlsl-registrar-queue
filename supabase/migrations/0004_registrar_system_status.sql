-- DLSL Registrar Queueing System
-- Migration: 0004_registrar_system_status.sql
-- Adds a global Realtime-synced registrar_status table so admins can set the
-- system to Open, Lunch Break, or Closed for the Day with a custom notice.

create table if not exists public.registrar_status (
  id smallint primary key default 1 check (id = 1),
  mode text not null default 'open' check (mode in ('open', 'lunch_break', 'closed')),
  notice_message text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_registrar_status_updated_at on public.registrar_status;
create trigger trg_registrar_status_updated_at
  before update on public.registrar_status
  for each row
  execute function public.set_updated_at();

alter table public.registrar_status enable row level security;

drop policy if exists "Public can view registrar status" on public.registrar_status;
create policy "Public can view registrar status"
  on public.registrar_status
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can update registrar status" on public.registrar_status;
create policy "Admins can update registrar status"
  on public.registrar_status
  for all
  to authenticated
  using (public.is_registrar_admin())
  with check (public.is_registrar_admin());

insert into public.registrar_status (id, mode, notice_message)
values (1, 'open', '')
on conflict (id) do nothing;

create or replace function public.set_registrar_status(p_mode text, p_notice text default '')
returns public.registrar_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_notice text := trim(coalesce(p_notice, ''));
  v_row public.registrar_status%rowtype;
begin
  if not public.is_registrar_admin() then
    raise exception 'Unauthorized: registrar admin privileges required' using errcode = '42501';
  end if;

  if p_mode not in ('open', 'lunch_break', 'closed') then
    raise exception 'Invalid registrar mode: %', p_mode using errcode = '22023';
  end if;

  if char_length(v_clean_notice) > 200 then
    raise exception 'Notice message must not exceed 200 characters' using errcode = '22023';
  end if;

  insert into public.registrar_status (id, mode, notice_message, updated_by)
  values (1, p_mode, v_clean_notice, auth.uid())
  on conflict (id) do update
    set mode = excluded.mode,
        notice_message = excluded.notice_message,
        updated_by = excluded.updated_by
  returning * into v_row;

  return v_row;
end;
$$;

grant execute on function public.set_registrar_status(text, text) to authenticated;

alter table public.registrar_status replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'registrar_status'
  ) then
    alter publication supabase_realtime add table public.registrar_status;
  end if;
end $$;
