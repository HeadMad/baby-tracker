-- Шаринг ребёнка по ссылке: снимок данных в bt_shares и метаданные принятия.

alter table public.bt_shares
  add column if not exists id uuid not null default gen_random_uuid(),
  add column if not exists payload jsonb not null default '{}'::jsonb,
  add column if not exists child_name text,
  add column if not exists accepted_by uuid references auth.users (id) on delete set null,
  add column if not exists accepted_at timestamptz;

create unique index if not exists bt_shares_id_uidx
  on public.bt_shares (id);

create index if not exists bt_shares_creator_idx
  on public.bt_shares (created_by, created_at desc);

-- Удаляем старые отозванные/истёкшие приглашения вместе с payload.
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
$$;
