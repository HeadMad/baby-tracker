# Supabase: настройка с нуля

Пошаговая инструкция для первого знакомства с сервисом. Понадобится один бесплатный проект.
Секреты (пароль БД, `service_role`, токены) сохраняются только в `.env` и настраиваются как
секреты Edge Functions; в git и в клиент они не попадают.

## 1. Регистрация и проект

1. Открой <https://supabase.com> и войди через GitHub (кнопка **Sign in with GitHub**).
2. Создай организацию (если предложит) — можно оставить имя по умолчанию, тариф **Free**.
3. Нажми **New project**:
   * **Name**: `baby-tracker`;
   * **Database Password**: сгенерируй надёжный пароль и сохрани его (это
     `SUPABASE_DB_PASSWORD`; пароль потом не показывается в дашборде);
   * **Region**: ближайший к пользователям — для России/Европы обычно **Frankfurt (eu-central-1)**;
   * **Pricing plan**: Free.
4. Подожди 1–2 минуты, пока проект провизионируется.

## 2. Ключи проекта (Project Settings → API Keys)

В левом меню: **Project Settings → API Keys**. В новом интерфейсе Supabase страница выглядит так:

* **Publishable key** — строка `default` со значением `sb_publishable_…` и кнопкой копирования.
  Это публичный клиентский ключ (аналог прежнего `anon`): `PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
* **Secret keys** — строка `default` со значением `sb_secret_…`, скрытым за точками. Нажми значок
  глаза (Eye), затем копирование. Это секретный серверный ключ (аналог `service_role`):
  `SUPABASE_SECRET_KEY`.
* Пугать не должно: плашка «Legacy API keys will be retired in early 2027» предлагает кнопку
  **View legacy API keys** — там прежние `anon` и `service_role` (JWT `eyJ…`). Они ещё работают,
  но лучше сразу брать новые publishable/secret, чтобы потом не мигрировать.

Отдельно понадобятся:

| Что взять | Где | Секрет? |
|---|---|---|
| `SUPABASE_URL` | **Project Settings → Data API → Project URL** (или из окна Connect) | нет (публичный) |
| `SUPABASE_PROJECT_REF` | **Project Settings → General → Reference ID** (или часть URL проекта) | нет |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | API Keys → Publishable key → Копировать | нет (публичный, клиентский) |
| `SUPABASE_SECRET_KEY` | API Keys → Secret keys → глаз → Копировать | **да, строго секретный** |

Секретный ключ обходит RLS — он нужен только Edge Functions и серверным скриптам, в браузер его
отдавать нельзя.

## 3. Персональный токен для CLI

CLI Supabase (`supabase`) с его помощью применяет миграции и деплоит функции из песочницы.

1. Нажми на аватар в правом верхнем углу → **Account Settings** → **Access Tokens**
   (или <https://supabase.com/dashboard/account/tokens>).
2. **Generate new token**, имя `baby-tracker-cli`, срок — на выбор (можно 90 дней или без
   срока), скопируй значение: это `SUPABASE_ACCESS_TOKEN`. Показывается один раз.

## 4. Telegram-бот

1. В Telegram найди **@BotFather** → `/newbot`.
2. Задай отображаемое имя (например, «Малыш») и username, заканчивающийся на `bot`.
3. BotFather пришлёт токен вида `123456789:AA...` — это `TELEGRAM_BOT_TOKEN` (**секрет**).
4. Сохрани `TELEGRAM_BOT_USERNAME` (например, `@my_baby_tracker_bot`).
5. Напиши своему боту `/start` (бот пока молчит — это нормально, вебхук подключим позже).
6. Узнай свой числовой Telegram ID: напиши **@userinfobot** — пришлёт `Id: 123456789`.
   Это пригодится, чтобы первым привязать свой чат к аккаунту.

## 5. Что прислать в чат

Пришли одним сообщением (я положу это в `.env`, `chmod 600`, файл в `.gitignore`):

```
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_PROJECT_REF=<ref>
PUBLIC_SUPABASE_PUBLISHABLE_KEY=<sb_publishable_... из шага 2>
SUPABASE_SECRET_KEY=<sb_secret_... из шага 2>
SUPABASE_DB_PASSWORD=<пароль БД из шага 1>
SUPABASE_ACCESS_TOKEN=<токен из шага 3>
TELEGRAM_BOT_TOKEN=<токен от BotFather>
TELEGRAM_BOT_USERNAME=@<username бота>
TELEGRAM_ADMIN_CHAT_ID=<ваш числовой Telegram ID>
```

Что **не нужно** присылать: пароль от аккаунта Supabase, пароль от почты, код из письма,
секреты GitHub (они уже в `.env`).

> Безопасность: сообщения чата хранятся в истории, поэтому после настройки токены можно
> перевыпустить (Supabase → Access Tokens / Rotate keys; BotFather → `/revoke`) и прислать новые
> — либо оставить как есть, если история чата приватная. Я не вывожу значения в ответах и не
> коммичу `.env`.

## 6. Что сделаю дальше я

1. Создам миграции `supabase/migrations/*.sql` с таблицами и RLS из `docs/SYNC.md`.
2. Привяжу проект (`supabase link`), применю миграции, задеплою Edge Functions.
3. Зарегистрирую webhook бота с секретным заголовком (секрет сгенерирую сам).
4. Настрою Auth: Email (Magic Link/OTP), при необходимости Google OAuth и вход через Telegram.
5. Добавлю в клиент `.env` (`SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY`) и клиентский
   слой синхронизации.

## Заметки по бесплатному тарифу

* Лимиты: 500 МБ база, 5 ГБ egress в месяц, 50 000 MAU, 500 000 вызовов Edge Functions в месяц.
  Транзитные пакеты и `file_id`-бэкапы столько не съедят.
* **Простой проект приостанавливается после 7 дней без активности.** Для личного/семейного
  трекера при регулярном использовании это не проблема; разбуженный проект включается из
  дашборда кнопкой Restore. При необходимости позже добавим лёгкий cron-пинг.
* Бесплатных проектов — до двух одновременно; для одного трекера хватает с запасом.

## Статус настройки

Проект `baby-tracker` создан и связан с репозиторием (`supabase/`):

* `supabase link` — привязан проект;
* `supabase db push` — применена миграция `20261218000000_init_sync.sql`:
  таблицы `bt_profiles`, `bt_children`, `bt_shares`, `bt_sync_queue`, `bt_backups`,
  `bt_restore_jobs`, RLS-политики, `bt_cleanup_expired()` и cron-задача
  `bt_cleanup_expired` (каждые 5 минут);
* Edge Function `telegram` задеплоена без проверки JWT (Telegram присылает свой
  секретный заголовок): <https://oqmbiglnkzhbhskiphxs.supabase.co/functions/v1/telegram>;
* секреты функции: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`,
  `TELEGRAM_ADMIN_CHAT_ID`, `BT_SERVICE_KEY` (секретный ключ Supabase);
* webhook установлен, проверка секрета работает: без заголовка — 401, с ним — 200;
* бот `@AguDnevnikBot` отвечает на `/start`, `/id`, `/help`.

Команды для обновления (из корня репозитория, с загруженным `.env`):

```bash
npx supabase@latest db push --remote --yes
npx supabase@latest functions deploy telegram --no-verify-jwt --use-api --yes
```

## Единый аккаунт (добавлено)

* Auth: `site_url = https://baby-tracker.headmad.ru`, redirects — прод, GitHub Pages и
  localhost; включено `security_manual_linking_enabled`, отключено `mailer_secure_email_change_enabled`,
  длина OTP — 6 цифр.
* Миграция `20261218010000_auth_linking.sql`: `bt_tg_codes`, триггер `bt_on_auth_user_created`
  (создаёт профиль для любого способа входа), очистка кодов в `bt_cleanup_expired()`.
* Edge Functions: `telegram-auth` (`login-start`, `login-poll`, `link-start`, `link-status`,
  `unlink`) и обновлённый бот `telegram` (`/start login_*`, `/start link_*`).
* Секрет функции: `BT_PUBLISHABLE_KEY` (публичный ключ для проверки JWT).
* Google-провайдер пока выключен: кнопка появится после `PUBLIC_AUTH_GOOGLE=1`.

## Шаринг ребёнка по ссылке

* Миграция `20261218020000_share_child.sql`: в `bt_shares` добавлены `id`, `payload jsonb`,
  `child_name`, `accepted_by`, `accepted_at`; очистка старых приглашений в `bt_cleanup_expired()`.
* Edge Function `share-child` (`--no-verify-jwt`): `create`/`list`/`revoke` — по JWT владельца,
  `peek`/`accept` — по токену из ссылки. В таблице хранится только sha256 токена; payload
  ограничен 900 КБ.
* Ссылка формируется на клиенте: `${origin}${BASE_PATH}/share/?t=<token>`.

## Журнал обновлений ребёнка

* Миграция `20261218030000_updates_journal.sql`: `bt_updates` (child_id PK, state jsonb,
  version, checksum, size_bytes, updated_at, expires_at = now() + 7 дней) и
  `bt_update_backups` (архив снимка на 90 дней). RLS включён, политик нет — только service_role.
* Миграция `20261218030001_restrict_update_rpc.sql` снимает execute с `anon`/`authenticated`
  (Supabase выдаёт его по default privileges) — RPC доступны только `service_role`.
* `bt_push_update(...)` — атомарный upsert снимка: версия растёт только при смене checksum;
  `bt_archive_stale_updates(p_days)` переносит записи старше `p_days` в бэкап и удаляет;
  `bt_cleanup_expired()` вызывает архивацию с 7 днями (pg_cron каждые 5 минут).
* Edge Function `share-child` получила `push`, `pull`, `listAll`; `peek`/`accept` читают
  актуальный снимок из `bt_updates`, старые приглашения — из `bt_shares.payload`.
