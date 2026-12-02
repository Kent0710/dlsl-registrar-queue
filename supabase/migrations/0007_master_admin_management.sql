-- DLSL Registrar Queueing System
-- Migration: 0007_master_admin_management.sql
-- Establishes christian_kent_bayani@dlsl.edu.ph as the protected Master Supervisor
-- and adds a Supervisor-only invite/allowlist system so regular student logins
-- can never access /admin unless explicitly authorized.

-- 1. Helper: check if current user is a Registrar Supervisor
create or replace function public.is_registrar_supervisor()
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
      and role = 'supervisor'
  );
$$;

grant execute on function public.is_registrar_supervisor() to authenticated;

-- 2. Pending Admin Invites Table (Supervisor-only)
create table if not exists public.admin_invites (
  email text primary key check (position('@' in email) > 1 and email = lower(trim(email))),
  display_name text not null check (char_length(trim(display_name)) between 2 and 120),
  role text not null default 'registrar' check (role in ('registrar', 'supervisor')),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.admin_invites enable row level security;

drop policy if exists "Supervisors can manage admin invites" on public.admin_invites;
create policy "Supervisors can manage admin invites"
  on public.admin_invites
  for all
  to authenticated
  using (public.is_registrar_supervisor())
  with check (public.is_registrar_supervisor());

-- Allow supervisors to view/manage all admin_users rows
drop policy if exists "Supervisors can manage admin users" on public.admin_users;
create policy "Supervisors can manage admin users"
  on public.admin_users
  for all
  to authenticated
  using (public.is_registrar_supervisor())
  with check (public.is_registrar_supervisor());

-- 3. Bootstrap Master Account immediately if already present in auth.users
insert into public.admin_users (user_id, display_name, role)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), 'Kent Bayani (Master)'),
  'supervisor'
from auth.users u
where lower(u.email) = 'christian_kent_bayani@dlsl.edu.ph'
on conflict (user_id) do update
  set role = 'supervisor';

-- 4. RPC: Claim Admin Access on Sign-In (Master Email or Pending Invite)
create or replace function public.claim_admin_access()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_meta_name text;
  v_invite public.admin_invites%rowtype;
begin
  if v_uid is null then
    return false;
  end if;

  if exists (select 1 from public.admin_users where user_id = v_uid) then
    return true;
  end if;

  select lower(trim(u.email)), nullif(trim(u.raw_user_meta_data->>'full_name'), '')
    into v_email, v_meta_name
    from auth.users u
   where u.id = v_uid;

  if v_email is null then
    return false;
  end if;

  -- Master account is always guaranteed supervisor access
  if v_email = 'christian_kent_bayani@dlsl.edu.ph' then
    insert into public.admin_users (user_id, display_name, role)
    values (v_uid, coalesce(v_meta_name, 'Kent Bayani (Master)'), 'supervisor')
    on conflict (user_id) do update
      set role = 'supervisor';
    return true;
  end if;

  select *
    into v_invite
    from public.admin_invites ai
   where ai.email = v_email;

  if v_invite.email is not null then
    insert into public.admin_users (user_id, display_name, role)
    values (v_uid, v_invite.display_name, v_invite.role)
    on conflict (user_id) do nothing;

    delete from public.admin_invites where email = v_email;
    return true;
  end if;

  return false;
end;
$$;

grant execute on function public.claim_admin_access() to authenticated;

-- 5. RPC: List Active Admins (Supervisor-only)
create or replace function public.list_admin_directory()
returns table (
  user_id uuid,
  email text,
  display_name text,
  role text,
  created_at timestamptz,
  is_master boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_registrar_supervisor() then
    raise exception 'Unauthorized: supervisor privileges required' using errcode = '42501';
  end if;

  return query
  select
    au.user_id,
    coalesce(u.email::text, ''),
    au.display_name,
    au.role,
    au.created_at,
    (lower(coalesce(u.email, '')) = 'christian_kent_bayani@dlsl.edu.ph') as is_master
  from public.admin_users au
  left join auth.users u on u.id = au.user_id
  order by (lower(coalesce(u.email, '')) = 'christian_kent_bayani@dlsl.edu.ph') desc, au.created_at asc;
end;
$$;

grant execute on function public.list_admin_directory() to authenticated;

-- 6. RPC: Invite or Authorize Registrar Admin by Email (Supervisor-only)
create or replace function public.invite_registrar_admin(
  p_email text,
  p_display_name text,
  p_role text default 'registrar'
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_name text := regexp_replace(trim(coalesce(p_display_name, '')), '\s+', ' ', 'g');
  v_existing_uid uuid;
begin
  if not public.is_registrar_supervisor() then
    raise exception 'Unauthorized: supervisor privileges required' using errcode = '42501';
  end if;

  if position('@' in v_email) < 2 or char_length(v_email) > 160 then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Display name must be between 2 and 120 characters.' using errcode = '22023';
  end if;

  if p_role not in ('registrar', 'supervisor') then
    raise exception 'Role must be registrar or supervisor.' using errcode = '22023';
  end if;

  select u.id
    into v_existing_uid
    from auth.users u
   where lower(u.email) = v_email
   limit 1;

  if v_existing_uid is not null then
    insert into public.admin_users (user_id, display_name, role)
    values (v_existing_uid, v_name, p_role)
    on conflict (user_id) do update
      set display_name = excluded.display_name,
          role = case
            when v_email = 'christian_kent_bayani@dlsl.edu.ph' then 'supervisor'
            else excluded.role
          end;

    delete from public.admin_invites where email = v_email;
    return 'authorized';
  end if;

  insert into public.admin_invites (email, display_name, role, invited_by)
  values (v_email, v_name, p_role, auth.uid())
  on conflict (email) do update
    set display_name = excluded.display_name,
        role = excluded.role,
        invited_by = auth.uid();

  return 'invited';
end;
$$;

grant execute on function public.invite_registrar_admin(text, text, text) to authenticated;

-- 7. RPC: Revoke Registrar Admin (Protected against revoking Master or self)
create or replace function public.revoke_registrar_admin(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_email text;
begin
  if not public.is_registrar_supervisor() then
    raise exception 'Unauthorized: supervisor privileges required' using errcode = '42501';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'You cannot remove your own admin access.' using errcode = 'P0001';
  end if;

  select lower(u.email)
    into v_target_email
    from auth.users u
   where u.id = p_user_id;

  if v_target_email = 'christian_kent_bayani@dlsl.edu.ph' then
    raise exception 'The master supervisor account cannot be removed.' using errcode = 'P0001';
  end if;

  delete from public.admin_users where user_id = p_user_id;
end;
$$;

grant execute on function public.revoke_registrar_admin(uuid) to authenticated;

-- 8. RPC: Cancel Pending Admin Invite
create or replace function public.cancel_admin_invite(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_registrar_supervisor() then
    raise exception 'Unauthorized: supervisor privileges required' using errcode = '42501';
  end if;

  delete from public.admin_invites where email = lower(trim(coalesce(p_email, '')));
end;
$$;

grant execute on function public.cancel_admin_invite(text) to authenticated;
