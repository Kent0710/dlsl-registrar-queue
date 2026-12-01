# DLSL Registrar Queueing System

## Overview

The DLSL Registrar Queueing System is a mobile-first web application for De La Salle Lipa enrollment operations. During peak enrollment periods, students often wait in crowded hallways and struggle to hear verbal announcements. This application replaces printed slips and shouted numbers with a real-time digital queue board.

The workflow begins at the registrar information desk. Staff members answer simple inquiries on the spot without creating a ticket. When a concern requires window service, the administrator enters the student name into the console. The system generates a sequential queue number and displays a scannable code for the student. The student tracks that number on a mobile browser and receives an immediate alert when the registrar calls it.

## System Roles and Workflow

The application supports two distinct roles with strict separation of privileges.

The student role requires no account registration or login. A student opens the live board to view the currently served number and the upcoming waiting sequence. The student enters the issued queue number or scans the desk code to pin the ticket locally. When the registrar calls that number, the mobile screen transitions to a high-contrast call view. The device triggers haptic vibration and plays a subtle two-tone audio chime if sound alerts remain active.

The administrator role is restricted to authorized registrar employees. Staff members sign in through Supabase Authentication using Google sign-in with PKCE cookie exchange or an authorized email account. The administrator console displays both the queue number and the private student name. Staff members can issue new numbers, call the next waiting student, or re-alert the active ticket. They can also mark a ticket as completed or record a no-show.

## Privacy and Security Architecture

The system enforces Philippine Data Privacy Act compliance at the database layer. Student names never appear on the public queue board and never travel through public network payloads.

The PostgreSQL schema splits ticket records into two separate tables. The public queue_tickets table stores only anonymized queue numbers, ticket codes, statuses, and call timestamps. Anonymous browsers can read today's records from queue_tickets and subscribe to Supabase Realtime updates. The private queue_ticket_students table stores student names and links them to ticket identifiers. Row Level Security policies block anonymous users from reading or modifying queue_ticket_students. Only authenticated users listed in the admin_users allowlist can access student names or execute state-changing functions.

All queue mutations run through advisory-locked PostgreSQL functions. The enqueue_student, call_next_ticket, recall_ticket, and update_ticket_status functions prevent race conditions when multiple staff members operate at the same time. Both the client interface and SvelteKit server actions validate all form inputs with Zod schemas before touching the database.

## Visual Design and Theme System

The interface follows a minimalist De La Salle Lipa aesthetic built on the 60-30-10 color rule. Sixty percent of the layout uses a calm alabaster canvas in light mode or a deep slate canvas in dark mode. Thirty percent uses clean elevated surfaces, hairline borders, and high-contrast neutral typography. Ten percent uses official La Salle Green strictly for primary actions, active serving indicators, and call alerts.

Tailwind CSS v4 powers the layout and exposes all spacing, typography, border, and color tokens as CSS custom properties. Custom semantic theme variables in src/app.css switch cleanly between light and dark modes through a data-theme attribute without hydration flashes. The interface contains no emojis, no decorative icons, and no colored status badges. Smooth page transitions use the native View Transitions API alongside reduced-motion safeguards defined in src/lib/styles/motion.css.

## Setup and Installation

The developer starts by installing project dependencies with npm install in the workspace root. Next, the developer copies .env.example to .env. The developer then sets PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY with the Supabase project values.

Before running the application in production, the administrator executes the SQL script located at supabase/migrations/0001_initial_schema.sql inside the Supabase SQL Editor. This migration creates all tables, Row Level Security policies, atomic queue functions, and the Realtime publication on queue_tickets.

To enable Google sign-in, the administrator activates the Google provider in Supabase Authentication settings. The administrator then adds /auth/callback to the allowed redirect URLs. After a staff member signs in once, a supervisor adds that user_id and display_name to public.admin_users. That entry grants access to the administrator console.

## Verification and Development Commands

The developer starts the local development server by running npm run dev. Automated unit tests for input validation and queue position logic run through npm run test using Vitest. Type checking across Svelte 5 components and SvelteKit server routes runs through npm run check. A full production bundle builds with npm run build.
