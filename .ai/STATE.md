# AI State

## Архитектура авторизации и синхронизации зафиксирована

- **Решение**: данные живут в IndexedDB; Supabase — транзитный шлюз и авторизация владельца,
  без постоянного хранения истории. Append-only лог событий, слияние по `event_id`.
- **Шеринг**: гостевая ссылка `#share=<token>` без регистрации; метка автора («Папа») идёт в
  записи и в фильтр дневника; доступ отзывается. Создавать ссылку может только владелец.
- **Telegram-бот** (Edge Function): вход, пуши, бэкапы. Под файлом кнопка «Восстановить» →
  `bt_restore_jobs` → устройство забирает → стрим файла из Telegram → правка сообщения
  «✅/⌛». В базе только `file_id`, без содержимого; TTL 15 минут.
- **Ключи Supabase**: в новом интерфейсе вместо anon/service_role — **Publishable key**
  (`sb_publishable_…` → `PUBLIC_SUPABASE_PUBLISHABLE_KEY`) и **Secret keys**
  (`sb_secret_…` → `SUPABASE_SECRET_KEY`). Legacy-ключи доступны по кнопке «View legacy API keys»
  и отключаются в начале 2027 — берём новые.
- **Файлы**: `docs/SYNC.md`, `docs/TASKS.md`, `docs/SUPABASE.md`, `.env.example` — обновлены
  под новый интерфейс Supabase.
- **Ждём от пользователя**: `.env`-переменные Supabase (URL, ref, publishable, secret,
  DB password, access token) и Telegram (bot token, username, admin chat id).
- **Следующий шаг**: после получения ключей — миграции `bt_*` с RLS, затем outbox и канал.
