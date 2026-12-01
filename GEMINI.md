# GEMINI.md - DLSL Registrar Queueing System

## Project Summary

This repository contains a mobile-first real-time queueing web application for the De La Salle Lipa (DLSL) Registrar Office. It is built with SvelteKit 2, Svelte 5 (Runes), TypeScript (strict), Tailwind CSS v4, Zod, and Supabase (Postgres, Row Level Security, Realtime, and Google OAuth PKCE via @supabase/ssr).

## Core Architecture

- Framework: SvelteKit 2 + Svelte 5 runes ($state, $derived, $effect, $props). Do not use legacy Svelte 4 reactive declarations ($: or export let).
- Styling: Tailwind CSS v4 (@tailwindcss/vite) with semantic CSS custom properties defined in src/app.css and custom motion keyframes in src/lib/styles/motion.css.
- Validation: Shared Zod schemas in src/lib/validation/queue.ts enforced on both client forms and SvelteKit server form actions.
- Backend: Supabase Postgres with strict two-table DPA isolation:
  - public.queue_tickets: Anonymized public queue state (zero PII). Subscribed to via Supabase Realtime.
  - public.queue_ticket_students: Admin-only PII table storing student names. Strictly gated by is_registrar_admin() RLS policy. Never expose to anon or public Realtime.
  - public.admin_users: Allowlist of authorized registrar staff linked to auth.users.
- Atomic Concurrency: Queue mutations (enqueue_student, call_next_ticket, recall_ticket, update_ticket_status) execute through Postgres SECURITY DEFINER RPC functions protected by pg_advisory_xact_lock on today's Asia/Manila service date.
- Authentication: Supabase Auth with Google OAuth PKCE (/auth/callback/+server.ts) and optional email/password login (/admin/login). All server checks use locals.safeGetSession() which validates the token via supabase.auth.getUser() and checks admin_users membership.

## Directory Map

- supabase/migrations/0001_initial_schema.sql: Complete idempotent database schema, RLS policies, atomic RPCs, and Realtime publication.
- src/app.css: Tailwind CSS v4 import, light and dark CSS variables (60-30-10 DLSL palette), and @theme inline token mappings.
- src/lib/styles/motion.css: View Transitions and micro-animation keyframes with prefers-reduced-motion support.
- src/hooks.server.ts: SSR Supabase client initialization and safeGetSession helper.
- src/lib/supabase.ts: Browser singleton Supabase client for Realtime and OAuth initiation.
- src/lib/database.types.ts: Strict TypeScript definitions for Supabase tables and RPCs.
- src/lib/validation/queue.ts: Zod input validation schemas and ticket code formatter.
- src/lib/utils/queue.ts: Asia/Manila date helper, queue snapshot partitioning, and position tracking.
- src/lib/utils/alerts.ts: Haptic vibration API and Web Audio API two-tone call chime.
- src/lib/components/ui/: Reusable primitives (Button, Input, ThemeToggle, TopBar).
- src/lib/components/queue/: Student live board components (NowServingCard, TicketTracker, WaitingList).
- src/lib/components/admin/: Registrar console components (InfoDeskForm, IssuedTicketModal, AdminQueueList).
- src/routes/+page.server.ts & +page.svelte: Public anonymized live queue board with Realtime subscription.
- src/routes/admin/+page.server.ts & +page.svelte: Protected registrar console with Zod-validated server actions.
- src/routes/admin/login/: Google OAuth and email login route.
- src/routes/auth/callback/+server.ts: Isolated server endpoint for PKCE code exchange and admin allowlist verification.

## Mandatory Commands Before Committing

1. npm run test
2. npm run check
3. npm run build

All three commands must exit with code 0 and zero errors or warnings.

## Non-Negotiable Constraints

- Zero emojis, zero decorative icons, and zero pill badges in UI, documentation, and rulesets.
- Strict 60-30-10 DLSL color rule using CSS custom properties only.
- Zero hardcoded pixel or rem arbitrary values in component styles.
- Never commit .env or expose secret keys.
- Never leak student names into public queries, Realtime payloads, or anonymous server responses.
