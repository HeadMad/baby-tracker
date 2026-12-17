-- Лента обновлений ребёнка для шаринга.
--
-- Одна строка на ребёнка: актуальный JSON-снимок профиля и записей, который
-- перезаписывается при каждом изменении у владельца. Если обновлений не было
-- 7 дней, запись переезжает в bt_update_backups (бэкап) и удаляется из bt_updates.
-- Доступ к таблицам — только через Edge Function под сервисным ключом.

create table if not exists public.bt_updates (
  child_id text primary key references public.bt_children (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  state jsonb not null,
  version bigint not null default 1,
  checksum text not null,
  size_bytes integer not null default 0,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);

create index if not exists bt_updates_expires_idx on public.bt_updates (expires_at);
create index if not exists bt_updates_owner_idx on public.bt_updates (owner_id);

-- Архив: последний снимок, когда обновлений не было 7 дней. Живёт 90 дней.
create table if not exists public.bt_update_backups (
  id uuid primary key default gen_random_uuid(),
  child_id text not null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  state jsonb not null,
  version bigint not null,
  checksum text,
  size_bytes integer,
  updated_at timestamptz,
  archived_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days'
);

create index if not exists bt_update_backups_child_idx
  on public.bt_update_backups (child_id, archived_at desc);
create index if not exists bt_update_backups_expires_idx
  on public.bt_update_backups (expires_at);

alter table public.bt_updates enable row level security;
alter table public.bt_update_backups enable row level security;
-- Политик нет: клиент не читает и не пишет напрямую, только service_role.

-- Атомарная запись снимка: версия растёт только если содержимое изменилось.
create or replace function public.bt_push_update(
  p_child_id text,
  p_owner_id uuid,
  p_state jsonb,
  p_checksum text,
  p_size integer,
  p_ttl_days integer default 7
) returns table (
  version bigint,
  updated_at timestamptz,
  expires_at timestamptz,
  changed boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  cur public.bt_updates%rowtype;
begin
  select * into cur
    from public.bt_updates
   where child_id = p_child_id
   for update;

  if found then
    if cur.checksum = p_checksum and cur.expires_at > now() then
      return query select cur.version, cur.updated_at, cur.expires_at, false;
      return;
    end if;

    update public.bt_updates
       set state = p_state,
           version = cur.version + 1,
           checksum = p_checksum,
           size_bytes = p_size,
           updated_by = p_owner_id,
           updated_at = now(),
           expires_at = now() + make_interval(days => p_ttl_days)
     where child_id = p_child_id
    returning * into cur;

    return query select cur.version, cur.updated_at, cur.expires_at, true;
    return;
  end if;

  insert into public.bt_updates (
    child_id, owner_id, state, version, checksum, size_bytes,
    updated_by, updated_at, expires_at
  ) values (
    p_child_id, p_owner_id, p_state, 1, p_checksum, p_size,
    p_owner_id, now(), now() + make_interval(days => p_ttl_days)
  )
  returning * into cur;

  return query select cur.version, cur.updated_at, cur.expires_at, true;
end;
$$;

revoke all on function public.bt_push_update(text, uuid, jsonb, text, integer, integer)
  from public;
grant execute on function public.bt_push_update(text, uuid, jsonb, text, integer, integer)
  to service_role;

-- «Залежавшиеся» записи: бэкап в bt_update_backups и удаление из bt_updates.
create or replace function public.bt_archive_stale_updates(p_days integer default 7)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  moved integer := 0;
begin
  with gone as (
    delete from public.bt_updates
     where updated_at < now() - make_interval(days => p_days)
    returning child_id, owner_id, state, version, checksum, size_bytes, updated_at
  )
  insert into public.bt_update_backups (
    child_id, owner_id, state, version, checksum, size_bytes,
    updated_at, archived_at, expires_at
  )
  select child_id, owner_id, state, version, checksum, size_bytes,
         updated_at, now(), now() + interval '90 days'
    from gone;

  get diagnostics moved = row_count;

  delete from public.bt_update_backups where expires_at < now();
  return moved;
end;
$$;

revoke all on function public.bt_archive_stale_updates(integer) from public;
grant execute on function public.bt_archive_stale_updates(integer) to service_role;

create or replace function public.bt_cleanup_expired()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.bt_sync_queue where expires_at < now();
  delete from public.bt_tg_codes where expires_at < now() - interval '1 day';
  delete from public.bt_shares
   where revoked_at is not null and revoked_at < now() - interval '30 days';
  delete from public.bt_shares
   where expires_at is not null and expires_at < now() - interval '30 days';
  update public.bt_restore_jobs
     set status = 'expired'
   where status in ('pending', 'claimed') and expires_at < now();
  delete from public.bt_restore_jobs
   where expires_at < now() - interval '1 day';
  select public.bt_archive_stale_updates(7);
$$;
