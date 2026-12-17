# AI State

## Единый аккаунт: почта + Telegram + Google

- **Модель**: один пользователь = один `auth.users`. Почта — `signInWithOtp`/`verifyOtp`;
  Telegram — deep-link `t.me/AguDnevnikBot?start=login_<code>`/`link_<code>` через Edge
  Function `telegram-auth` (обмен кода на сессию через `admin.generateLink` + `verifyOtp`);
  Google — `signInWithOAuth`/`linkIdentity` (выключен до `PUBLIC_AUTH_GOOGLE=1`).
- **БД**: миграция `20261218010000_auth_linking.sql` — `bt_tg_codes` (sha256, TTL 10 мин),
  триггер `bt_on_auth_user_created` → строка в `bt_profiles`, очистка в `bt_cleanup_expired`.
  `bt_profiles.telegram_chat_id` уникален; чужой чат не привязывается молча.
- **Auth-конфиг Supabase**: site_url и redirects (прод, GitHub Pages, localhost), ручная
  привязка включена, secure email change выключен, OTP 6 цифр.
- **Клиент**: `js/Auth` (supabase-js, вызовы функций, ошибки по-русски), `state/AuthState`
  (реактивный статус, методы, pending), `AuthModal` (вход почтой/Telegram, список способов с
  галочками, привязка/отвязка, добавление почты). `SettingsPage` и `+layout` переведены на
  `authState`. `vite.config.js`: `envPrefix: ['PUBLIC_','VITE_']`.
- **Переменные сборки**: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `PUBLIC_TELEGRAM_BOT_USERNAME`, `PUBLIC_AUTH_GOOGLE` — добавлены в `.env`, `.env.example`
  и шаг Build в `.github/workflows/deploy.yml`.
- **Проверено**: `npm run check` — 0 ошибок; `npm run build` — ок; Telegram-вход (код → сессия),
  привязка Telegram к email-аккаунту, повторная привязка → `already_linked`, отвязка без почты →
  `need_email`; тестовые пользователи и коды удалены.
- **Файлы**: `supabase/migrations/20261218010000_auth_linking.sql`,
  `supabase/functions/telegram-auth/index.ts`, `supabase/functions/telegram/index.ts`,
  `src/lib/js/Auth/*`, `src/lib/svelte/state/AuthState/*`, `AuthModal.svelte`,
  `SettingsPage.svelte`, `+layout.svelte`, docs.
- **Следующий шаг**: Google OAuth (нужны client id/secret), затем локальный outbox и
  транзитный канал `bt_sync_queue` (шaринг ребёнка).
