# CLAUDE.md - AI Agent Protocol & Rules

## 1. Context Economy Protocol (CRITICAL)
- **Session Start**: Read ONLY `CLAUDE.md`, `.ai/STATE.md`, `.ai/MAP.md`. Do NOT run `find`, `ls -R`, or read `package-lock.json` / `static/`.
- **Contract-First**: Read `*.schema.json` to understand API/store/component contracts. Open `.js`/`.svelte` source files ONLY when editing them.
- **Documentation**: Open `docs/` files strictly one by one, only when relevant (`MODULES.md`, `DIARY.md`, `HEADER.md`, `PROFILES.md`, `SYNC.md`, `TASKS.md`, `PWA.md`, `ARCHITECTURE.md`).
- **Terminal & Git**: Run `npm run ai:sync && npm run check | tail -n 20` before commit. Update `.ai/STATE.md` before pushing.

## 2. Atomic Architecture & Layering Rules
- **Layer Flow**: `js` / `state` -> `ui` -> `features` -> `widgets` -> `pages` -> `routes`.
- **Strict Direction**: Lower layers CANNOT import higher layers. Cross-imports between sibling folders in the same layer are FORBIDDEN (import only through barrel `index.js` of lower layers).
- **Module Structure**: Every new module/component MUST live in its own folder with 3 files: `<Name>.svelte` (or `<name>.js`), `<Name>.schema.json`, and `index.js` (re-export).
- **Schema Sync**: When changing public props, exports, or store methods, ALWAYS update the corresponding `*.schema.json` in the same commit.

## 3. Svelte 5 & SvelteKit Rules
- **Runes Only**: Legacy Svelte 4 syntax (`export let`, `$:`, `createEventDispatcher`) is FORBIDDEN. Use `$state`, `$derived`, `$effect`, `$props()`, `$bindable()`.
- **Static Paths**: App builds with `adapter-static` and `BASE_PATH`. Never hardcode root URLs (`/icon.png`); always prefix static assets with `base` from `$app/paths`.
- **Local-First**: All user data lives in IndexedDB (`js/Idb` + `Storage` facade) via `Db` / `TrackerState`. Do not add external network calls unless implementing `docs/SYNC.md`.

For full architectural patterns and examples, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).
