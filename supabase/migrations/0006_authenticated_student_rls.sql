-- DLSL Registrar Queueing System
-- Migration: 0006_authenticated_student_rls.sql
-- Requires Supabase authentication for student access to the live board,
-- windows, and system status while preserving strict admin-only PII isolation.

-- 1. Restrict queue_tickets SELECT to authenticated users (students + admins)
drop policy if exists "Public can view today queue tickets" on public.queue_tickets;
drop policy if exists "Authenticated users can view today queue tickets" on public.queue_tickets;
create policy "Authenticated users can view today queue tickets"
  on public.queue_tickets
  for select
  to authenticated
  using (service_date = public.manila_today());

-- 2. Restrict registrar_windows SELECT to authenticated users
drop policy if exists "Public can view registrar windows" on public.registrar_windows;
drop policy if exists "Authenticated users can view registrar windows" on public.registrar_windows;
create policy "Authenticated users can view registrar windows"
  on public.registrar_windows
  for select
  to authenticated
  using (true);

-- 3. Restrict registrar_status SELECT to authenticated users
drop policy if exists "Public can view registrar status" on public.registrar_status;
drop policy if exists "Authenticated users can view registrar status" on public.registrar_status;
create policy "Authenticated users can view registrar status"
  on public.registrar_status
  for select
  to authenticated
  using (true);
