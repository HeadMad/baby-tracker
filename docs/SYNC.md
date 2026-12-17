# Синхронизация, авторизация и Telegram-бот

Итоговая архитектура согласована: **данные живут на устройствах**, а Supabase работает как
дешёвый транзитный шлюз, авторизация владельца и сервер для Telegram-бота. Постоянной истории
на сервере нет — следовательно, квоты бесплатного тарифа почти не расходуются.

Ограничения бесплатного тарифа Supabase: 500 МБ базы, 5 ГБ трафика в месяц, 50 000 активных
пользователей в месяц, 500 000 вызовов Edge Functions в месяц. Этого хватит с большим запасом.

## Что решено

* **Offline-first без изменений**: база в `IndexedDB`, ключ `baby_tracker_db_v1`. Сервер не
  является источником правды и никогда не получает всю историю целиком (кроме бэкапа в Telegram
  по явному действию пользователя).
* **Синхронизация — транзитный «почтовый ящик»**: устройство кладёт непрочитанные пакеты
  изменений в канал, другие устройства забирают их и удаляют. Сервер хранит только то, что ещё
  не доставлено или ждёт TTL (по умолчанию 15 минут).
* **Append-only лог событий**: локально каждая правка — событие с уникальным `event_id`
  (UUID), `child_id`, `module`, `payload`, `created_at`, `source_label`. Слияние = объединение
  по `event_id` (идемпотентно), удаления — tombstone-события. Для настроек и раскладки —
  last-write-wins по `updatedAt`.
* **Авторизация нужна только владельцу**, чтобы делиться ребёнком, управлять доступом и
  получать бэкапы. Способы: вход по почте (Magic Link / OTP) или через Telegram-бота; Google
  OAuth — опционально. Гости по ссылке не регистрируются.
* **Шеринг ребёнка по ссылке**: авторизованный родитель генерирует токен с меткой («Папа»,
  «Бабушка») и правами (`can_write`). Второй родитель открывает ссылку и сразу пользуется
  приложением без регистрации. Записи с устройства гостя помечаются меткой из ссылки; в
  дневнике появляется фильтр по меткам источников. Доступ можно отозвать.
* **Telegram-бот** (Supabase Edge Function + webhook) отвечает за:
  * альтернативный вход в аккаунт;
  * пуш-уведомления (в том числе когда второй родитель сделал запись);
  * бэкапы: файл приходит в чат, под ним inline-кнопка «Восстановить»;
  * восстановление через `restore_jobs`: нажатие кнопки → задание в ящике → устройство
    забирает → Edge Function скачивает файл с серверов Telegram и стримит клиенту → бот правит
    сообщение («✅ применён» / «⌛ не доставлен за 15 минут»). В базе хранится только
    `file_id` и метаданные задания, содержимое бэкапа на сервере не лежит.
* **Шифрование**: канал до Supabase — TLS; содержимое пакетов и бэкапов — опционально
  шифруем E2E-ключом канала. Для бэкапа в приватном чате Telegram на MVP допускаем хранение
  без клиентского шифрования (файл доступен только пользователю и боту); если включаем E2E,
  на новом устройстве потребуется ввести парольную фразу.
* **Ссылка восстановления без регистрации**: кнопка бота может открывать приложение с
  одноразовым `restore_token`, по которому устройство получает задание без входа в аккаунт.

## Модель на сервере (минимальная)

Все таблицы с префиксом `bt_`. RLS включён везде; клиент ходит через Edge Functions/RPC,
секретный ключ (`secret` / `service_role`) живёт только на сервере и никогда не попадает в клиент.

```sql
-- профиль владельца: связка auth.users ↔ telegram
create table bt_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telegram_chat_id bigint unique,
  created_at timestamptz not null default now()
);

-- только идентификаторы и имя; история записей тут не хранится
create table bt_children (
  id text primary key,
  owner_id uuid references auth.users(id) on delete cascade,
  name text,
  created_at timestamptz not null default now()
);

-- ссылки-приглашения (гостевой доступ)
create table bt_shares (
  token_hash text primary key,            -- sha256(token), сам токен не хранится
  child_id text references bt_children(id) on delete cascade,
  created_by uuid references auth.users(id) on delete cascade,
  label text not null,                    -- «Папа», «Бабушка» — метка автора в дневнике
  can_write boolean not null default true,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- транзитный канал: пакеты удаляются после доставки всех участников или по TTL
create table bt_sync_queue (
  id uuid primary key default gen_random_uuid(),
  channel_hash text not null,             -- hash канала (производная от share/owner)
  packet jsonb not null,                  -- зашифрованная пачка событий
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes'
);
create index on bt_sync_queue (channel_hash, created_at);

-- метаданные бэкапов: без содержимого, только file_id в Telegram
create table bt_backups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  telegram_message_id bigint,
  file_id text not null,
  size_bytes bigint,
  checksum text,
  created_at timestamptz not null default now()
);

-- задания на восстановление из кнопки под бэкапом
create table bt_restore_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  backup_id uuid references bt_backups(id) on delete cascade,
  file_id text not null,
  status text not null default 'pending', -- pending | claimed | expired
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  claimed_at timestamptz
);
```

## Поток синхронизации между устройствами

1. Пользователь что-то записал → локально в IndexedDB + в локальный outbox
   (`event_id`, `child_id`, `module`, `payload`, `created_at`, `source_label`).
2. Фоновый воркер при `online`, возврате фокуса и раз в 30 секунд отправляет пачку в
   `bt_sync_queue` (через Edge Function, которая проверяет сессию владельца или токен шаринга).
3. Устройства-участники опрашивают свой канал, забирают пакеты, применяют события и
   подтверждают доставку. После подтверждения всеми или истечения TTL строка удаляется.
4. Применение события идемпотентно: повторный `event_id` игнорируется; удаление — событие с
   `op: delete` и временем удаления.
5. Никаких перезаписей «всей базы» между устройствами — только дельты.

## Шеринг ребёнка по ссылке

1. Владелец в настройках ребёнка жмёт «Поделиться», указывает метку («Папа») и права.
2. Клиент просит Edge Function создать приглашение; сервер генерирует 256-битный токен,
   сохраняет только `token_hash` и возвращает ссылку `https://<app>/#share=<token>`.
3. Гость открывает ссылку: приложение сохраняет токен локально, получает по нему описание
   канала и данные ребёнка, подтягивает накопленную историю из канала и дальше пишет события с
   `source_label` из приглашения.
4. Отзыв — `revoked_at`; при следующем обращении к каналу сервер отвечает 403, приложение
   переключает ребёнка в режим «только чтение» и показывает, что доступ отозван.
5. В дневнике при наличии записей из нескольких источников появляется фильтр по меткам.

### Реализовано в текущей версии

* Владелец открывает профиль родителя → у каждого ребёнка кнопка «Поделиться». Модалка
  `ShareChildModal` создаёт приглашение через Edge Function `share-child` (`create`), показывает
  ссылку `${origin}${BASE_PATH}/share/?t=<token>` один раз, даёт скопировать/отправить её и
  отозвать (`revoke`). Список приглашений — `list`.
* Ссылка ведёт на страницу `/share/` (`ShareAcceptPage`): `peek` показывает имя ребёнка, подпись
  и число записей без раскрытия payload; `accept` возвращает снимок, а
  `trackerState.importSharedChild` добавляет локальную копию (новые id, новый ребёнок
  становится активным). Вход для получателя не обязателен.
* В снимок входят только данные ребёнка: профиль, сон, кормления, подгузники, купания,
  симптомы, детские лекарства и их приёмы. Записи родителей и заметки не переносятся.
* Сервер хранит только sha256 токена и payload снимка (JSONB) в `bt_shares`; TTL — 30 дней.
  Отозванные/истёкшие приглашения чистит `bt_cleanup_expired()`.
* Это одноразовый снимок, а не постоянная синхронизация: живой обмен изменениями появится
  вместе с outbox и `bt_sync_queue`. Права `can_write` уже хранятся в приглашении.

## Telegram-бот и восстановление

* Бот — Supabase Edge Function с вебхуком. Проверяет заголовок
  `X-Telegram-Bot-Api-Secret-Token`, сверяет `from.id` с `bt_profiles.telegram_chat_id`.
* Бэкап: клиент собирает JSON (gzip), передаёт в Edge Function, та загружает файл в чат через
  `sendDocument` и сохраняет `file_id` + сообщение с кнопкой `restore:<backup_id>`.
* Клик по кнопке: валидация пользователя → задание `bt_restore_jobs` (pending, TTL 15 мин) →
  `answerCallbackQuery`. Устройство забирает задание атомарным `update ... where status =
  'pending' and expires_at > now() returning file_id`; функция вызывает `getFile`, скачивает
  файл из Telegram и стримит клиенту. Строка задания удаляется.
* После успеха функция правит сообщение на «✅ Бэкап применён на <устройство> в <время>»; по
  истечении TTL — «⌛ Не доставлен: устройство не вышло на связь за 15 минут».
* Восстановление применяется как **слияние** (дедуп по `event_id`), полная замена — только по
  явному подтверждению в приложении.
* Ограничения Telegram Bot API: файл для `getFile` — до 20 МБ; при превышении — делим бэкап
  на части с манифестом. `callback_data` — до 64 байт.

## Единый аккаунт и связывание способов входа

Один пользователь = одна запись `auth.users`. Способы входа — это лишь способы доказать,
что вы тот же человек; они не создают отдельных аккаунтов и не дублируют данные.

| Способ | Как устроен | Привязка к существующему аккаунту |
|---|---|---|
| Почта | `signInWithOtp` + переход по ссылке или код (`verifyOtp`) | `updateUser({ email })` — письмо-подтверждение (secure email change отключён, чтобы Telegram-аккаунт мог добавить почту без старого ящика) |
| Google | OAuth-провайдер Supabase (`signInWithOAuth`) | `linkIdentity({ provider: 'google' })`; включено `security_manual_linking_enabled`, одинаковые подтверждённые почты связываются автоматически |
| Telegram | бот + одноразовый deep-link `t.me/<bot>?start=login_<code>`; вход обменивается на сессию через `admin.generateLink('magiclink')` → `verifyOtp({ token_hash })` | deep-link `?start=link_<code>`, выпущенный из уже вошедшего приложения; чат пишется в `bt_profiles.telegram_chat_id` того же `user_id` |

Правила и защита от раздвоения аккаунта:

* `bt_profiles.user_id` — первичный ключ, `telegram_chat_id` уникален. Если чат уже привязан к
  другому `user_id`, привязка отклоняется («Telegram уже привязан к другому аккаунту») —
  молча сливать аккаунты нельзя.
* Вход через Telegram для неизвестного чата создаёт аккаунт со служебной почтой
  `tg-<chat_id>@users.noreply.baby-tracker.ru` и сразу привязывает `telegram_chat_id`.
  Пользователь может добавить настоящую почту — это тот же `user_id`.
* Пока у Telegram-аккаунта нет настоящей почты, отвязка Telegram запрещена (`need_email`),
  иначе войти будет нечем.
* При создании пользователя (любым способом) триггер `bt_on_auth_user_created` создаёт строку
  в `bt_profiles`; коды привязки хранятся только как `sha256` в `bt_tg_codes` с TTL 10 минут.
* Клиент: `js/Auth` (supabase-js + вызовы Edge Function) и `state/AuthState` (реактивный
  статус, привязанные способы, ожидающий вход/привязка). UI — `AuthModal`: после входа
  показывает список способов с галочками и кнопками привязки.
* Edge Function `telegram-auth` (действия `login-start`, `login-poll`, `link-start`,
  `link-status`, `unlink`) и бот `telegram` (`/start login_*`, `/start link_*`) работают под
  секретным ключом; клиентские JWT проверяются через `/auth/v1/user`.
* Google включается переменной `PUBLIC_AUTH_GOOGLE=1` после заведения OAuth-клиента в
  Google Cloud и включения провайдера в Supabase.

## Этапы работ

1. **Supabase-проект и ключи** — создать проект, положить ключи в `.env`, подключить CLI.
2. **SQL-схема и RLS** — таблицы выше, функции `resolve_share`, RPC для канала, cron-очистка
   `bt_sync_queue` и `bt_restore_jobs` по TTL.
3. **Авторизация владельца** — Magic Link / OTP через Supabase Auth; Telegram-вход; экран
   профиля и привязки Telegram.
4. **Локальный outbox и формат событий** — `event_id`, `source_label`, tombstone-удаления.
5. **Транзитный канал** — отправка/приём пакетов, подтверждения, очистка, индикатор статуса.
6. **Гостевые ссылки** — генерация, `/join`, отзыв, метки и фильтр в дневнике.
7. **Edge Function для Telegram** — webhook, `/start`, бэкап с кнопкой, `restore_jobs`,
   редактирование сообщения.
8. **Тесты** — два браузера, гость без регистрации, офлайн-запись, восстановление из Telegram.

## Чего не делаем

* Не держим на сервере постоянную историю записей и не строим по ней аналитику.
* Не используем Supabase Storage под фото/аватары (эмодзи остаются локально).
* Не делаем Realtime-подписки на первом шаге — хватит опроса при фокусе и раз в 30 секунд.
* Не храним секреты в клиенте: секретный ключ и токен бота — только в Edge Functions.
