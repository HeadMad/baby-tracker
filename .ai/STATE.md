# AI State

## Журнал обновлений ребёнка (`bt_updates`) и шаринг

- **Таблица**: миграция `20261218030000_updates_journal.sql` — `bt_updates` (child_id PK,
  `state jsonb`, `version`, `checksum`, `size_bytes`, `updated_at`, `expires_at` = now+7d)
  и `bt_update_backups` (архив снимка на 90 дней). RLS включён, политик нет.
- **SQL**: `bt_push_update(...)` — атомарный upsert, версия растёт только при смене sha256
  (без учёта `exportedAt`); `bt_archive_stale_updates(p_days)` — бэкап в `bt_update_backups`
  и удаление из `bt_updates`; `bt_cleanup_expired()` вызывает архивацию с 7 днями (pg_cron
  5 мин). Доступ к RPC только у `service_role`: миграция `20261218030001_restrict_update_rpc.sql`
  делает `revoke ... from anon, authenticated` — проверено: anon получает `permission denied`, edge push работает.
- **Edge Function `share-child`**: новые действия `push` (JWT владельца, проверяет
  `bt_children.owner_id` и активные приглашения; без приглашений удаляет запись),
  `pull` (по токену, `since` → `unchanged`), `listAll`. `peek`/`accept` читают актуальный
  снимок из `bt_updates` (старые приглашения — из `bt_shares.payload`), ошибка `no_data`
  если запись ушла в архив. `create` пишет снимок в `bt_updates`, в `bt_shares.payload` — `{}`.
  `revoke` при отсутствии активных приглашений удаляет строку `bt_updates`.
- **Клиент**: `js/Share` → `snapshotFingerprint`; `js/Auth` → `sharePush`, `shareListAll`,
  `sharePull` + тексты `no_data`, `child_not_found`; `TrackerState` — счётчик `revision`
  (растёт в `persist()`); новый `state/ShareSyncState` (debounce 4 с, localStorage
  `bt_share_child_ids`, слушает online/visibility, не шлёт одинаковый снимок); `+layout`
  инициализирует и дергает `tick` по `revision`/`authState.user`; `ShareChildModal` после
  create/revoke зовёт `shareSyncState.refresh()` и показывает версию/дату/TTL; `ShareAcceptPage`
  показывает дату обновления.
- **Проверено**: curl-сценарий create → push same (`changed:false`, version 1) → push new
  (`changed:true`, version 2) → pull since 1 (payload) → pull since 2 (`unchanged`) → accept
  (version 2, total 2) → list/listAll → simulate stale 8д → peek `no_data`, строка в
  `bt_update_backups` (version 2, total 2), `bt_updates` пуст → recreate → revoke.
  `bt_cleanup_expired` RPC — 204. Тестовые данные удалены. `npm run check` 0 ошибок, build ок.
- **Не сделано**: автоматическое применение обновлений на устройстве получателя
  (нужен маппинг id при импорте) и соблюдение `can_write`; `bt_update_backups` — серверный
  бэкап, не Telegram-экспорт.
- **Файлы**: `supabase/migrations/20261218030000_updates_journal.sql`,
  `20261218030001_restrict_update_rpc.sql`,
  `supabase/functions/share-child/index.ts`, `src/lib/svelte/state/ShareSyncState/*`,
  `state/index.js`, `routes/+layout.svelte`, `TrackerState`, `js/Share`, `js/Auth`,
  `ShareChildModal`, `ShareAcceptPage`, docs/SYNC.md, docs/SUPABASE.md, docs/TASKS.md.
- **Следующий шаг**: гостевой pull/merge по сохранённому токену и проверка `can_write`.
