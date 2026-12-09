# AI State (.ai/STATE.md)
- Last commit: ai-sync v2 — full layer paths + module main file + 80-char descriptions
- Active task: navigation-friendly `.ai/MAP.md` generator (scripts/ai-sync.js)
- Next steps:
  1. `npm run ai:sync` после любых добавлений/удалений модулей
  2. Дополнить `*.schema.json` полем `description` — оно питает MAP.md
  3. При росте MAP.md > ~9 КБ снижать детализацию: `MAP_DESC_MAX=40 npm run ai:sync`
- Constraints: не менять `src/`; `.env` только в `.gitignore`; STATE ≤ 20 строк
- Map size now: 8606 bytes (5915 chars), 71 модуль + 6 роутов
