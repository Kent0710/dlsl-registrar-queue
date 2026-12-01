# SvelteKit and Engineering Ruleset

## Svelte 5 Standards

- Write all components using Svelte 5 runes ($props, $state, $derived, $effect).
- Do not use legacy Svelte 3 or 4 syntax (export let, $:, createEventDispatcher, on:click).
- Use native DOM event attributes (onclick, onsubmit) and snippet rendering ({@render children()}).
- Keep components modular and single-responsibility under src/lib/components/ui, src/lib/components/queue, and src/lib/components/admin.

## Data Loading and Mutations

- Use SvelteKit server load functions (+page.server.ts) for initial data fetching and route guards.
- Use SvelteKit form actions with progressive enhancement (use:enhance) for all admin mutations.
- Handle Realtime updates gracefully and resync queue state on document visibilitychange to recover from mobile background suspension.

## Quality Gates

- Maintain strict TypeScript mode with zero any casts in application logic.
- Cover all Zod validation schemas and queue calculation utilities with Vitest unit tests.
- Run npm run test, npm run check, and npm run build before every commit. All checks must pass with zero errors and zero warnings.
