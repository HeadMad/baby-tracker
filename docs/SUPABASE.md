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

## 2. Ключи проекта (Project Settings → API)

В левом меню: **Project Settings → API** (или кнопка **Connect** сверху).

| Что взять | Где | Секрет? |
|---|---|---|
| `SUPABASE_URL` | Project URL, вида `https://<ref>.supabase.co` | нет (публичный) |
| `SUPABASE_PROJECT_REF` | `<ref>` из адреса проекта/URL | нет |
| `SUPABASE_ANON_KEY` | ключ **anon public** | нет (публичный, клиентский) |
| `SUPABASE_SERVICE_ROLE_KEY` | ключ **service_role** (под «Reveal») | **да, строго секретный** |

`service_role` обходит RLS — он нужен только Edge Functions и миграциям, в браузер его отдавать
нельзя.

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
SUPABASE_ANON_KEY=<anon public key>
SUPABASE_SERVICE_ROLE_KEY=<service_role key>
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
5. Добавлю в клиент `.env` (`PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`) и клиентский
   слой синхронизации.

## Заметки по бесплатному тарифу

* Лимиты: 500 МБ база, 5 ГБ egress в месяц, 50 000 MAU, 500 000 вызовов Edge Functions в месяц.
  Транзитные пакеты и `file_id`-бэкапы столько не съедят.
* **Простой проект приостанавливается после 7 дней без активности.** Для личного/семейного
  трекера при регулярном использовании это не проблема; разбуженный проект включается из
  дашборда кнопкой Restore. При необходимости позже добавим лёгкий cron-пинг.
* Бесплатных проектов — до двух одновременно; для одного трекера хватает с запасом.
