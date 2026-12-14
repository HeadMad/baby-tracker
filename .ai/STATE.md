# AI State

## PWA: хранилище, оповещения, офлайн, обновление по запросу

- **Хранилище**: `js/Persist` — `ensurePersisted()` в `+layout.svelte` при старте просит
  `navigator.storage.persist()`, чтобы iOS/Android не чистили IndexedDB сами. Идемпотентно.
- **Бейдж**: `js/Badge` (`setAppBadge`, тихий отказ). Число ставит `NotifyState.sync(feed)`
  из `+layout.svelte` по той же ленте `buildBellFeed`, что рисует колокольчик — только при
  смене числа. iOS: только домашний экран + разрешение на уведомления.
- **Вне приложения**: `js/Push` + `NotifyState`. Раз в минуту в кэш `malysh-notify` пишется
  снимок событий на 48 ч; `sw.js` по `periodicsync` (Chromium/Android) показывает наступившее
  (окно свежести 3 ч) и ставит бейдж. Пока приложение свёрнуто — `showNotification` из окна.
  Настоящий Web Push готов в клиенте (`subscribe`, `push`, `notificationclick`), но ждёт
  сервер: `VAPID_PUBLIC_KEY` / `PUSH_ENDPOINT` в `js/Push/push.js` пусты.
- **Офлайн**: навигация в `sw.js` стала cache-first + обновление HTML в фоне + таймаут 4 с на
  первый запуск. Слабый интернет больше не держит пустой экран.
- **Обновление**: из `install` убран `skipWaiting` — воркер ждёт. `vite.config.js` подставляет
  `__BUILD_ID__` (хеш из `_app/version.json`) в `sw.js` и имя кэша, иначе браузер не увидел бы
  выкладку. `state/UpdateState`: `updatefound` → `ready`, проверка при старте/фокусе/30 мин,
  `apply()` → skip-waiting → `controllerchange` → reload (страховка 3.5 с).
- **Интерфейс**: карточка «Вышла новая версия» вверху `/settings/`; `AppTabBar` понимает
  `badges[tab] = true` (точка без числа) — точка у «Настроек» из `+layout.svelte`. Раздел
  «Уведомления» в настройках: разрешение и кнопка «Включить».
- **Файлы**: новые `js/Persist`, `js/Badge`, `js/Push`, `state/UpdateState`, `state/NotifyState`,
  `docs/PWA.md`; правились `static/sw.js`, `vite.config.js`, `+layout.svelte`, `AppTabBar`,
  `SettingsPage`, `state/index.js`, `CLAUDE.md`.
- **Проверено**: `npm run build` (BUILD_ID подставляется), `node --check` для `sw.js`,
  `npm run check` — 0 ошибок (2 старых предупреждения UiModal/UiSheet).
- **Следующий шаг**: проверить на живом устройстве — Android (бейдж + periodicsync),
  iOS (бейдж после разрешения, карточка обновления). Ветку `docs/SYNC.md` не трогали.
