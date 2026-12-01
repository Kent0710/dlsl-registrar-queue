# Security and Data Privacy Act Ruleset

## Data Privacy Act (DPA) Isolation

- Student names are classified as Personally Identifiable Information (PII).
- Never store student names in public.queue_tickets.
- Store student names exclusively in public.queue_ticket_students, which is protected by Row Level Security restricted to public.is_registrar_admin().
- Never add public.queue_ticket_students to the supabase_realtime publication.
- Public routes (src/routes/+page.server.ts and src/routes/+page.svelte) may only query anonymized columns from public.queue_tickets.
- Do not add public name search endpoints or allow students to query tickets by name.

## Authentication and Authorization

- Admin routes must verify identity on the server via locals.safeGetSession(), which validates the JWT through supabase.auth.getUser() and checks public.admin_users membership.
- Never trust supabase.auth.getSession() alone for authorization decisions.
- Google OAuth must use PKCE flow via @supabase/ssr with an isolated server callback at src/routes/auth/callback/+server.ts.
- Sanitize redirect targets in /auth/callback so only relative internal paths starting with a single forward slash are allowed.
- Immediately sign out authenticated Google users who are not present in public.admin_users.

## Database and Input Integrity

- Validate all user and admin inputs with Zod schemas in src/lib/validation/queue.ts on both client and server.
- Execute all queue state transitions through atomic Postgres RPC functions protected by pg_advisory_xact_lock.
- Never commit .env files or expose Supabase service role or secret keys in client bundles.
