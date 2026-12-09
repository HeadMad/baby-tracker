# Project Map (.ai/MAP.md)

## Core JS / Utilities (`src/lib/js`)
- `src/lib/js/api` — API client and network handlers
- `src/lib/js/utils` — Common helper utilities and formatters

## Svelte State (`src/lib/svelte/state`)
- `src/lib/svelte/state/baby` — Baby profile and tracking state
- `src/lib/svelte/state/auth` — Authentication and user session state
- `src/lib/svelte/state/settings` — App configuration state

## Atomic UI Components (`src/lib/svelte/ui`)
- `src/lib/svelte/ui/button` — Reusable button component
- `src/lib/svelte/ui/card` — Reusable container card component
- `src/lib/svelte/ui/input` — Form input components
- `src/lib/svelte/ui/modal` — Modal dialog component

## Features (`src/lib/svelte/features`)
- `src/lib/svelte/features/timer` — Activity tracking timer feature
- `src/lib/svelte/features/feeding` — Feeding log feature
- `src/lib/svelte/features/sleep` — Sleep tracking feature
- `src/lib/svelte/features/diaper` — Diaper change tracking feature

## Widgets (`src/lib/svelte/widgets`)
- `src/lib/svelte/widgets/dashboard` — Main dashboard summary widget
- `src/lib/svelte/widgets/navigation` — Bottom / top nav bar widget

## Pages (`src/lib/svelte/pages`)
- `src/lib/svelte/pages/home` — Home dashboard page component
- `src/lib/svelte/pages/stats` — Statistics and charts page component
- `src/lib/svelte/pages/settings` — Settings management page component

## Routes (`src/routes`)
- `src/routes/+layout.svelte` — Root layout and global providers
- `src/routes/+page.svelte` — Root entry point route
- `src/routes/dashboard` — Dashboard route page
- `src/routes/stats` — Statistics route page
- `src/routes/settings` — Settings route page
