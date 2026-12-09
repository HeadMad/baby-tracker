# CLAUDE.md - AI Agent Protocol & Rules

## 1. Context Economy Protocol (CRITICAL)
- **Session Start**: Read ONLY `CLAUDE.md`, `.ai/STATE.md`, `.ai/MAP.md`. Do NOT read the entire codebase.
- **Contract-First**: Use `*.schema.json` to understand API/store contracts. Open source files ONLY when editing them.
- **Documentation**: Open `docs/` files strictly one by one, only when relevant to the current task.
- **Terminal Output**: Always pipe or trim check outputs (e.g., `| tail -n 20`).

## 2. Architecture & Layering Rules (Atomic Architecture)
- **Layer Flow**: `ui` -> `features` -> `widgets` -> `pages` -> `routes`.
- **Strict Direction**: Lower layers CANNOT import higher layers. Cross-imports between sibling modules are forbidden.
- **State Management**: Use Svelte 5 runes (`$state`, `$derived`, `$effect`, `$props`) via `.svelte.js` state stores.

## 3. Svelte 5 Runes Cheat Sheet
- Reactive state: `let count = $state(0);`
- Derived values: `let doubled = $derived(count * 2);`
- Props: `let { propName } = $props();`
- Effects: `effect` is now `$effect(() => { ... });`

For full architectural deep-dive, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).
