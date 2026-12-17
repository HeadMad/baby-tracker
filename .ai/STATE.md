# AI State

## Профиль родителя и шаринг ребёнка по ссылке

- **Профиль**: `/parent/profile/` без входа показывает предложение авторизоваться (кнопка
  открывает `AuthModal`, есть «Продолжить без входа»); `AppHeader` у родителя без входа пишет
  «Войти в аккаунт». После входа — герой профиля, `UiSection «Аккаунт»` (способы входа,
  «Управление аккаунтом») и дети с кнопкой шаринга.
- **Шаринг (создание)**: у каждого ребёнка кнопка `share` → `ShareChildModal` (`uiState.openShare`).
  Форма подписи → `shareCreate` → Edge Function `share-child` (JWT): сохраняет `bt_children`,
  sha256 токена и payload снимка в `bt_shares` (TTL 30 дней). Ссылка
  `${origin}${BASE_PATH}/share/?t=<token>` показывается один раз, есть копирование,
  `navigator.share` и список приглашений с отзывом.
- **Шаринг (принятие)**: `/share/` → `ShareAcceptPage`: `sharePeek` (имя, подпись, число
  записей) и `shareAccept` → `trackerState.importSharedChild`. Импорт пересоздаёт id ребёнка,
  записей и лекарств, переносит сон, кормления, подгузники, купания, симптомы, детские
  лекарства и их приёмы; новый ребёнок становится активным. Вход получателю не нужен.
- **Слой данных**: `js/Share` (`buildChildSnapshot`, `prepareShareImport`, `shareUrl`, `copyText`,
  память принятых id), `js/Auth` пополнился `shareCreate/List/Revoke/Peek/Accept` и общим
  `callFunction(fn, action, …)`; `TrackerState`: `exportChild`, `importSharedChild`;
  `UiState`: `shareChildId`, `openShare`, модалка `share` в `+layout`.
- **Сервер**: миграция `20261218020000_share_child.sql` (`bt_shares`: id, payload jsonb,
  child_name, accepted_by/at; чистка в `bt_cleanup_expired`), Edge Function `share-child`
  задеплоена (`--no-verify-jwt`, `--use-api`). Проверено curl: create/list/peek/accept/revoke,
  revoked → 403-подобный `revoked`; тестовые пользователи и приглашения удалены.
- **Проверено локально**: `npm run check` — 0 ошибок, `npm run build` — ок; юнит-прогон
  `js/Share` (снимок → импорт): новые id, ремап `medLogs`, очистка `reminderId`.
- **Файлы**: `src/lib/js/Share/*`, `src/lib/svelte/features/ShareChildModal/*`,
  `src/lib/svelte/pages/ShareAcceptPage/*`, `src/routes/share/*`,
  `supabase/functions/share-child/index.ts`, `supabase/migrations/20261218020000_share_child.sql`,
  `ParentProfilePage.svelte`, `AppHeader.svelte`, `TrackerState`, `UiState`, docs.
- **Ограничение**: это одноразовый снимок, не живая синхронизация; `can_write` хранится в
  приглашении, но пока не ограничивает правки копии.
- **Следующий шаг**: живой шаринг — outbox изменений, `bt_sync_queue` и проверка `can_write`.
