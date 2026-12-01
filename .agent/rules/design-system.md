# Design System Ruleset

## Color Architecture (60-30-10 Rule)

All UI surfaces must adhere strictly to the De La Salle Lipa 60-30-10 semantic palette defined in src/app.css:

- 60 percent dominant canvas: bg-canvas (--theme-canvas)
- 30 percent secondary structure: bg-surface (--theme-surface), bg-surface-subtle (--theme-surface-subtle), border-line (--theme-border), text-ink (--theme-ink), text-ink-secondary (--theme-ink-secondary), text-ink-muted (--theme-ink-muted)
- 10 percent brand accent: bg-primary and text-primary (--theme-primary, official La Salle Green #00703C in light mode and #1FA362 in dark mode)

Reserve primary green strictly for primary actions, active serving focus, and called-ticket alerts.

## CSS Variables and Units

- Use Tailwind CSS v4 utilities and semantic theme utilities exclusively.
- Never write arbitrary hardcoded pixel or rem values (such as w-[240px], p-[13px], or text-[15px]) in Svelte components.
- Every color, typography, spacing, border, radius, and motion token must resolve to a CSS custom property.
- Both light and dark themes must remain legible and WCAG AA compliant when toggled via the data-theme attribute.

## Visual Restraint

- Do not use emojis anywhere in the application UI, error messages, or documentation.
- Do not use pill badges or multicolored status chips. Communicate state through typography, tabular numerals (tabular-nums), hairline borders, and structural hierarchy.
- Keep layouts mobile-first with minimum touch target heights of min-h-11 for primary controls.

## Motion and Transitions

- Use View Transitions API in root navigation (onNavigate) with graceful fallback.
- Define custom keyframes only in src/lib/styles/motion.css using CSS variable durations and easings.
- Always honor prefers-reduced-motion: reduce.
