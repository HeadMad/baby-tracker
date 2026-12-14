# AI State

## Сделано (переезд с localStorage на IndexedDB)

- **Новый слой** `js/Idb`: одно хранилище `kv` в базе `baby_tracker` (v1), API `idbGet/idbSet/idbDel/idbKeys/idbClear`;
  вне браузера no-op, соединение кэшируется на страницу.
- **`js/Storage`** переписан: синхронный фасад (кэш в памяти) + очередь записи на каждый ключ, чтобы серия
  мутаций не перезаписывала свежие данные старыми. `readJson/readText/writeJson` остались синхронными.
- **Перенос данных**: `migrateLegacyStorage()` при первом старте копирует все ключи `baby_tracker_*` из
  localStorage в IndexedDB как есть, пишет метку `baby_tracker_meta_v1` и больше не повторяется. Старые
  ключи в localStorage остаются как страховка на откат версии.
- **Загрузка**: `routes/+layout.js` → `load()` ждёт `hydrateStorage()`, затем `trackerState.hydrate()` и
  `noiseState.hydrate()`. Load идёт до первой отрисовки, поэтому дефолт не мелькает и не затирает базу.
- `TrackerState`: `bootstrap()` заменён на `hydrate()`, `persist()` пишет в IndexedDB; `Fold` не менялся —
  читает через тот же синхронный `readJson`.
- Тексты и доки переведены на IndexedDB: `SettingsPage`, `CLAUDE.md`, `docs/ARCHITECTURE|PROFILES|SYNC.md`, `README.md`.

## Проверено

`svelte-check` — 0 ошибок (2 старых a11y в UiModal), `vite build` — ok. Playwright (390px): профиль со старой
localStorage → имя ребёнка и настройки шума на месте, база в IndexedDB, метка записана; перезагрузка после
`localStorage.clear()` → данные поднимаются из IndexedDB; чистый профиль без ошибок; свёрнутость карточки
пишется в IDB и переживает перезагрузку.

## Следующий шаг

Проверить перенос на реальном устройстве с заполненной базой (iOS Safari: квота и закрытые вкладки).
Затем `docs/SYNC.md` — очередь синхронизации поверх IndexedDB вместо localStorage.
