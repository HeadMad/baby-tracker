# Синхронизация: план под Supabase

Сейчас приложение полностью офлайновое: база в `IndexedDB`, ключ `baby_tracker_db_v1`,
сети нет вообще. Задача следующего этапа — синхронизация между устройствами и между
родственниками. Ограничение: **бесплатные тарифы Supabase** (500 МБ базы, 5 ГБ трафика,
до 50 000 активных пользователей в месяц — для семейного трекера с запасом).

Ничего из этого ещё не подключено. Код формы входа и авторотация уже готовы, поэтому
меняется только слой обмена, а не экраны.

## Что уже готово под это

| Задел | Где |
|---|---|
| `id` и `updatedAt` (ISO) у каждой записи | `js/Db/db.js` |
| `childId` у всех записей ребёнка | `cleanEvent()` |
| `parents[]` и `children[]` как сущности, а не поля настроек | `defaultDb()` |
| `auth` со статусом и способом входа | `TrackerState` |
| Форма входа по коду и по почте | `AuthModal` |
| Мигратор, который чинит любую входящую структуру | `migrate()` |

## Модель на сервере

Одна таблица на сущность, все с префиксом `bt_`. Идентификаторы — те же, что локально
(UUID из `uid()`), поэтому первая загрузка не плодит дублей.

```sql
-- семья: точка сборки, к ней приглашают родственников
create table bt_families (
  id uuid primary key default gen_random_uuid(),
  name text,
  created_at timestamptz default now()
);

-- член семьи: связка auth.users ↔ семья ↔ профиль взрослого
create table bt_members (
  family_id uuid references bt_families(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  parent_id text not null,              -- id профиля в parents[]
  role text not null default 'member',  -- owner | member | viewer
  created_at timestamptz default now(),
  primary key (family_id, user_id)
);

-- дети
create table bt_children (
  id text primary key,
  family_id uuid references bt_families(id) on delete cascade,
  name text not null,
  birth_date date,
  avatar text,
  updated_at timestamptz not null,
  deleted_at timestamptz
);

-- взрослые
create table bt_parents (
  id text primary key,
  family_id uuid references bt_families(id) on delete cascade,
  name text not null,
  role text not null default 'other',
  avatar text,
  updated_at timestamptz not null,
  deleted_at timestamptz
);

-- события: одна таблица вместо десяти коллекций
create table bt_events (
  id text primary key,
  family_id uuid references bt_families(id) on delete cascade,
  child_id text,
  kind text not null,          -- sleep | feedings | diapers | ... | generic
  payload jsonb not null,      -- запись целиком, как лежит в IndexedDB
  updated_at timestamptz not null,
  deleted_at timestamptz
);
create index on bt_events (family_id, updated_at);
create index on bt_events (family_id, child_id);

-- раскладка модулей: она тоже общая, чтобы у всех был один порядок карточек
create table bt_layout (
  family_id uuid references bt_families(id) on delete cascade,
  parent_id text,              -- чья персональная раскладка; null — семейная
  layout jsonb not null,
  updated_at timestamptz not null,
  primary key (family_id, parent_id)
);
```

Черновики раскладки хранятся как есть (`layout: {child: [], parent: [], stats: []}`) —
это самый дешёвый способ пережить смену схемы модулей без миграций на сервере.

## Почему `payload jsonb`, а не колонки

Записей десять типов, и они меняются быстрее, чем что-либо ещё (в этой итерации как раз
появились `generic` и `childId`). Колонки пришлось бы править на каждом шаге. `payload`
позволяет серверу вообще не знать структуру события, а клиенту — остаться источником
правды. Если понадобятся запросы вида «средний сон за месяц», добавим генерируемые
колонки поверх `payload` — но не раньше.

## Правила доступа (RLS)

Членство проверяется одной функцией, чтобы политики не дублировали подзапрос:

```sql
create or replace function bt_is_member(f uuid)
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from bt_members m
    where m.family_id = f and m.user_id = auth.uid()
  );
$$;

alter table bt_events enable row level security;

create policy bt_events_rw on bt_events
  for all using (bt_is_member(family_id)) with check (bt_is_member(family_id));
```

Аналогично для `bt_children`, `bt_parents`, `bt_layout`. `bt_members` пишет только
владелец семьи; читают все её члены. Приглашение родственника — вставка в `bt_members`
по одноразовому токену (таблица `bt_invites`, срок 7 дней).

## Слияние: last-write-wins по `updatedAt`

Конфликт решается по времени последней записи — этого достаточно для семейных записей,
которые почти никогда не правят одновременно.

1. Клиент отправляет `upsert` пачками по 50 записей: `on conflict (id) do update ...
   where excluded.updated_at > bt_events.updated_at`.
2. Удаления — не физические: `deleted_at` ставится на сервере и клиенте, иначе запись
   вернулась бы с другого устройства.
3. Входящие записи прогоняются через `cleanEvent()` и `migrate()` перед вставкой в
   локальную базу: сервер не гарантирует, что данные пришли от той же версии приложения.

Важное следствие: **`updatedAt` обязан быть серверным временем при записи**. Часы
телефонов расходятся; при первой отправке клиент получает `updated_at` обратно и
перезаписывает им локальное значение.

## Офлайн-очередь

Приложение остаётся offline-first: запись всегда идёт сначала в локальное хранилище (IndexedDB).

```js
// js/Sync/queue.js — новая папка, пока не создана
{ op: 'upsert'|'delete', table: 'bt_events', id, updatedAt }
```

* Очередь — отдельный ключ `baby_tracker_sync_queue`, чтобы `resetAll()` её чистил.
* Отправка при `online`, при возврате фокуса и раз в 30 секунд, если очередь не пуста.
* Пустая очередь + `navigator.onLine` = кнопка «синхронизировано» в настройках.
* Ошибка 401 разлогинивает, ошибка сети оставляет очередь как есть.

## Порядок работ

1. Проект в Supabase, `bt_*` таблицы, RLS, политики членства.
2. `js/Sync/` — клиент (`@supabase/supabase-js`), очередь, `merge()`.
3. Экран настроек: семья, приглашение родственника, статус синхронизации.
4. Замена локальной заглушки в `requestCode()` и `signIn()` на реальный OTP.
5. Слияние раскладки модулей: семейная + персональные отклонения.
6. Тест: два браузера, общий ребёнок, одновременная запись.

## Чего делать не будем

* Realtime-подписки на первом шаге — хватит pull при фокусе и каждые 30 секунд.
* Хранение фото и крупных файлов в Supabase Storage — аватарки остаются эмодзи.
* Свои серверные функции — только SQL-политики и клиент, чтобы не выйти за бесплатный
  тариф по времени выполнения.
