# AI State

## Supabase-проект поднят, бот отвечает

- **Ключи** в `.env` (`chmod 600`, в `.gitignore`): Supabase URL/ref, publishable/secret
  ключи, DB-пароль, access token, Telegram-бот и admin chat id, webhook secret.
- **Миграция** `supabase/migrations/20261218000000_init_sync.sql` применена: таблицы
  `bt_profiles`, `bt_children`, `bt_shares`, `bt_sync_queue`, `bt_backups`, `bt_restore_jobs`,
  RLS-политики по владельцу, `bt_cleanup_expired()` + cron-задача каждые 5 минут (pg_cron работает).
- **Edge Function** `supabase/functions/telegram/index.ts` задеплоена (`--no-verify-jwt`,
  `--use-api`): проверка секретного заголовка Telegram, ответы на `/start`, `/id`, `/help`,
  `/backup` — заглушка; callback_query — заглушка под восстановление.
- **Секреты функции** поставлены через Management API (CLI `secrets set` с `--yes` молча не
  применил): `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_ADMIN_CHAT_ID`,
  `BT_SERVICE_KEY`.
- **Webhook** бота `@AguDnevnikBot` установлен на
  `https://oqmbiglnkzhbhskiphxs.supabase.co/functions/v1/telegram`; проверено: без секрета 401,
  с секретом 200; пользователю ушло приветствие от бота.
- **Файлы**: `supabase/` (config.jsonc, migrations, functions), `docs/SUPABASE.md` (статус и
  команды), `.env.example`.
- **Следующий шаг**: клиентский слой — `@supabase/supabase-js`, авторизация владельца
  (Magic Link / Telegram), локальный outbox и транзитный канал.
