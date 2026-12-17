-- Синхронизация, шеринг и Telegram-бот: базовая схема.
-- Данные приложения живут на устройствах; здесь только учёт владельцев,
-- гостевые приглашения, транзитный канал и метаданные бэкапов.

create table if not exists public.bt_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  telegram_chat_id bigint unique,
  created_at timestamptz not null default now()
);

create table if not exists public.bt_children (
  id text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text,
  created_at timestamptz not null default now()
);

create table if not exists public.bt_shares (
  token_hash text primary key,
  child_id text not null references public.bt_children (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  label text not null,
  can_write boolean not null default true,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists bt_shares_child_idx on public.bt_shares (child_id);

-- Транзитный канал: пакет удаляется после доставки или по TTL.
create table if not exists public.bt_sync_queue (
  id uuid primary key default gen_random_uuid(),
  channel_hash text not null,
  packet jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes'
);

create index if not exists bt_sync_queue_channel_idx
  on public.bt_sync_queue (channel_hash, created_at);

-- Бэкап в Telegram: содержимое не храним, только file_id.
create table if not exists public.bt_backups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  telegram_message_id bigint,
  file_id text not null,
  size_bytes bigint,
  checksum text,
  created_at timestamptz not null default now()
);

-- Задание на восстановление из кнопки под сообщением с бэкапом.
create table if not exists public.bt_restore_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  backup_id uuid references public.bt_backups (id) on delete set null,
  file_id text not null,
  status text not null default 'pending'
    check (status in ('pending', 'claimed', 'expired', 'done')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  claimed_at timestamptz
);

create index if not exists bt_restore_jobs_pending_idx
  on public.bt_restore_jobs (user_id, status, expires_at);

-- Очистка: устаревшие пакеты удаляем, задания помечаем и через сутки удаляем.
create or replace function public.bt_cleanup_expired()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.bt_sync_queue where expires_at < now();
  update public.bt_restore_jobs
     set status = 'expired'
   where status in ('pending', 'claimed') and expires_at < now();
  delete from public.bt_restore_jobs
   where expires_at < now() - interval '1 day';
$$;

-- RLS: владелец видит только своё; транзитный канал закрыт от клиента,
-- с ним работает только Edge Function со служебным ключом.
alter table public.bt_profiles enable row level security;
alter table public.bt_children enable row level security;
alter table public.bt_shares enable row level security;
alter table public.bt_sync_queue enable row level security;
alter table public.bt_backups enable row level security;
alter table public.bt_restore_jobs enable row level security;

drop policy if exists bt_profiles_self on public.bt_profiles;
create policy bt_profiles_self on public.bt_profiles
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists bt_children_owner on public.bt_children;
create policy bt_children_owner on public.bt_children
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists bt_shares_owner on public.bt_shares;
create policy bt_shares_owner on public.bt_shares
  for all to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

drop policy if exists bt_backups_owner on public.bt_backups;
create policy bt_backups_owner on public.bt_backups
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists bt_restore_jobs_owner on public.bt_restore_jobs;
create policy bt_restore_jobs_owner on public.bt_restore_jobs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Планировщик: pg_cron есть в Supabase, но если не включён — не валим миграцию.
do $$
begin
  execute 'create extension if not exists pg_cron';
  execute $cron$
    select cron.schedule(
      'bt_cleanup_expired',
      '*/5 * * * *',
      $job$select public.bt_cleanup_expired();$job$
    )
  $cron$;
exception when others then
  raise notice 'pg_cron недоступен, очистка будет ленивой: %', sqlerrm;
end
$$;
